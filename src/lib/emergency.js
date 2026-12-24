import { todayISO, addMonthsISO, monthKeyOf, generateOccurrences } from "./utils.js";
import { accountBalance, accountValue } from "./calculations.js";
import { safetyPot } from "./pots.js";

/* =========================================================================
   EMERGENCY FUND — everything here is derived from `state` plus one small
   config object stored in user_settings.emergency_fund (jsonb):

   {
     accountIds: [uuid],          // accounts that make up the fund (cash at home, savings…)
     target: number,              // fund target, in the main currency
     monthlyContribution: number, // planned monthly top-up
     essentialMonthly: number,    // lean "survival" living cost per month
     includeOtherCash: bool,      // job-loss calc: also count every other active account
     recurringIds: [uuid],        // job-loss calc: commitments you'd keep paying
     assetIds: [uuid],            // job-loss calc: assets you'd sell if needed
     extraSources: [{id, name, amount}] // job-loss calc: one-off money (end-of-service, etc.)
   }
   ========================================================================= */

export const DEFAULT_EMERGENCY_CONFIG = {
  accountIds: [],
  target: 0,
  monthlyContribution: 0,
  essentialMonthly: 0,
  includeOtherCash: true,
  recurringIds: [],
  assetIds: [],
  extraSources: [],
};

export function emergencyConfig(state) {
  return { ...DEFAULT_EMERGENCY_CONFIG, ...(state.meta.emergencyFund || {}) };
}

export function isEmergencyConfigured(state) {
  const c = state.meta.emergencyFund;
  return !!(c && ((c.accountIds && c.accountIds.length) || c.target > 0));
}

// Converts an amount held in an account's own currency into the main currency.
export function toMain(state, amount, accountId, fxRates = {}) {
  const acc = state.accounts.find((a) => a.id === accountId);
  const currency = acc?.currency || state.meta.currency;
  if (currency === state.meta.currency) return amount;
  const rate = fxRates[currency];
  return rate ? amount * rate : amount;
}

export function accountBalanceMain(state, accountId, fxRates = {}) {
  return toMain(state, accountValue(state, accountId), accountId, fxRates);
}

export function fundAccounts(state, cfg = emergencyConfig(state)) {
  return state.accounts.filter((a) => a.status === "active" && cfg.accountIds.includes(a.id));
}

// With an emergency pot (Pots page), the fund is that pot — not the whole account it sits in.
export function fundBalance(state, fxRates = {}, cfg = emergencyConfig(state)) {
  const pot = safetyPot(state, fxRates);
  if (pot) return pot.held;
  return fundAccounts(state, cfg).reduce((s, a) => s + accountBalanceMain(state, a.id, fxRates), 0);
}

// The fund against its target: the one typed on the Emergency fund page, or — when the
// parts of the emergency pot have their own — what those add up to.
export function fundGoal(state, fxRates = {}, cfg = emergencyConfig(state)) {
  const pot = safetyPot(state, fxRates), have = fundBalance(state, fxRates, cfg);
  const target = pot?.byParts ? pot.goal : cfg.target || 0;
  const pct = target > 0 ? (pot?.byParts ? pot.pct : have / target) : 0;
  return { have, target: Math.round(target), pct, left: Math.max(0, target * (1 - pct)) };
}

// Money moving into / out of the fund: transfers between a fund account and a
// non-fund account, plus any income/expense booked directly on a fund account.
// Transfers between two fund accounts are internal and skipped.
export function fundMovements(state, fxRates = {}, cfg = emergencyConfig(state), limit = 15) {
  const inFund = (id) => cfg.accountIds.includes(id);
  const rows = [];
  for (const t of state.transactions) {
    if (t.type === "transfer") {
      const from = inFund(t.accountId), to = inFund(t.toAccountId);
      if (from === to) continue;
      if (to) rows.push({ id: t.id, date: t.date, notes: t.notes, direction: "in", amount: toMain(state, t.toAmount != null ? t.toAmount : t.amount, t.toAccountId, fxRates), tx: t });
      else rows.push({ id: t.id, date: t.date, notes: t.notes, direction: "out", amount: toMain(state, t.amount, t.accountId, fxRates), tx: t });
    } else if (inFund(t.accountId)) {
      rows.push({ id: t.id, date: t.date, notes: t.notes, direction: t.type === "income" ? "in" : "out", amount: toMain(state, t.amount, t.accountId, fxRates), tx: t });
    }
  }
  rows.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return rows.slice(0, limit);
}

// When the target is reached at the planned monthly contribution, with `left` to go.
export function fundEta(left, cfg) {
  if (!(left > 0)) return { done: true, months: 0, date: null };
  if (!(cfg.monthlyContribution > 0)) return { done: false, months: null, date: null };
  const months = Math.ceil(left / cfg.monthlyContribution);
  return { done: false, months, date: addMonthsISO(todayISO(), months) };
}

/* -------------------------------------------------------------------------
   "WHAT IF MY JOB STOPS" — a month-by-month simulation, not a flat average,
   so commitments that end (a loan finishing in February), start later, or
   only hit every quarter/year are counted in the month they really fall.
   ------------------------------------------------------------------------- */
const MAX_MONTHS = 60;

function monthEnd(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

// Every unpaid occurrence of a recurring payment in [fromISO, toISO].
function recurringDueBetween(item, fromISO, toISO) {
  if (!item.active) return [];
  const occ = item.frequency === "once"
    ? (item.startDate >= fromISO && item.startDate <= toISO ? [item.startDate] : [])
    : generateOccurrences(item, item.startDate, toISO).filter((d) => d >= fromISO);
  return occ.map((date) => {
    let paid = 0, legacyFull = false;
    for (const p of item.postedDates || []) {
      if (typeof p === "string") { if (p === date) legacyFull = true; }
      else if (p && p.date === date) paid += Number(p.amount) || 0;
    }
    return { date, amount: legacyFull ? 0 : Math.max(0, item.amount - paid) };
  }).filter((o) => o.amount > 0);
}

export function jobLossResources(state, fxRates = {}, cfg = emergencyConfig(state)) {
  const items = [];
  const fund = fundBalance(state, fxRates, cfg);
  items.push({ key: "fund", label: "Emergency fund", amount: fund });
  if (cfg.includeOtherCash) {
    const pot = safetyPot(state, fxRates);
    const inFund = pot ? pot.items.filter((it) => it.acc).reduce((s, it) => s + it.main, 0) : fund;
    const other = state.accounts.filter((a) => a.status === "active")
      .reduce((s, a) => s + accountBalanceMain(state, a.id, fxRates), 0) - inFund;
    items.push({ key: "cash", label: "Other accounts (net of cards)", amount: other });
  }
  for (const a of state.assets || []) {
    if (cfg.assetIds.includes(a.id)) items.push({ key: `asset-${a.id}`, label: a.name, amount: a.currentValue || 0 });
  }
  for (const x of cfg.extraSources || []) {
    if (Number(x.amount) > 0) items.push({ key: `extra-${x.id}`, label: x.name || "Other", amount: Number(x.amount) });
  }
  const total = items.reduce((s, i) => s + i.amount, 0);
  return { items, total };
}

export function jobLossRunway(state, fxRates = {}, cfg = emergencyConfig(state)) {
  const { total, items } = jobLossResources(state, fxRates, cfg);
  const selected = state.recurringPayments.filter((r) => cfg.recurringIds.includes(r.id));
  const essential = Math.max(0, Number(cfg.essentialMonthly) || 0);
  const today = todayISO();

  let left = total;
  let months = 0;
  let runsOutDate = null;
  const schedule = [];
  let cursorKey = monthKeyOf(today);

  for (let i = 0; i < MAX_MONTHS; i++) {
    const from = i === 0 ? today : `${cursorKey}-01`;
    const to = monthEnd(cursorKey);
    // first month: only the days that are left of it
    const daysInMonth = Number(to.slice(8, 10));
    const share = i === 0 ? (daysInMonth - Number(today.slice(8, 10)) + 1) / daysInMonth : 1;
    const living = essential * share;
    let commitments = 0;
    for (const r of selected) {
      for (const o of recurringDueBetween(r, from, to)) commitments += toMain(state, o.amount, r.accountId, fxRates);
    }
    const out = living + commitments;
    schedule.push({ month: cursorKey, living, commitments, out, startBalance: left });
    if (out > 0 && left - out < 0) {
      // runs out part-way through this month
      months += left > 0 ? (left / out) * share : 0;
      const dayFrac = left > 0 ? left / out : 0;
      const startDay = i === 0 ? Number(today.slice(8, 10)) : 1;
      const day = Math.min(daysInMonth, Math.max(1, Math.round(startDay + dayFrac * (daysInMonth - startDay))));
      runsOutDate = `${cursorKey}-${String(day).padStart(2, "0")}`;
      left -= out;
      break;
    }
    left -= out;
    months += share;
    cursorKey = monthKeyOf(addMonthsISO(`${cursorKey}-01`, 1));
  }

  const firstFull = schedule.slice(1, 4);
  const avgBurn = firstFull.length ? firstFull.reduce((s, m) => s + m.out, 0) / firstFull.length : (schedule[0]?.out || 0);
  return {
    resources: total,
    resourceItems: items,
    months: Math.round(months * 10) / 10,
    capped: !runsOutDate,
    noCost: !essential && !selected.length, // nothing to spend set yet, so there's no answer to give
    runsOutDate,
    avgMonthlyBurn: avgBurn,
    schedule,
  };
}

// Simple "fund alone covers N months of essentials" figure for the dashboard card.
export function fundCoverageMonths(balance, cfg) {
  return cfg.essentialMonthly > 0 ? balance / cfg.essentialMonthly : null;
}

// Monthly-equivalent of a recurring payment, for labelling in the picker.
export function monthlyEquivalent(item) {
  const f = { daily: 30, weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, every4months: 1 / 4, yearly: 1 / 12, once: 0 }[item.frequency];
  return item.amount * (f ?? 1);
}
