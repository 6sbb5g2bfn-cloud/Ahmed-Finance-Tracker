import { todayISO, addDaysISO, addMonthsISO, occurrencesInRange, nextUnpostedOccurrence, nextOccurrenceAmountDue } from "./utils.js";
import { accountValue } from "./calculations.js";
import { L } from "./i18n.js";
import { HUE, cardLook, sceneLooks } from "./scenes.js";

/* =========================================================================
   POTS (الصناديق) — what your money is for. Saved in extras.funds, in the
   order they show on the Pots page:
   {
     id, name: [en, ar], look, medal,
     kind: "goal" | "safety" | "invest" | "living",
     goal, by: "2028-12", since: "2026-12", note: [en, ar],     // goal pots
     items: [
       { name, accountId, account, amount }      a set part of an account the pots share
       { name, accountId, account, rest: true }  whatever is left in that account
       { name, accountId, account }              the whole account
       { name, fixed, currency }                 money kept outside your accounts
     ]                                           // + target, monthly, thndr (its name in Thndr)
   }
   An account split between pots always adds up to its balance: each part has
   its own amount and one pot takes the rest, so what you spend from the
   account comes off that pot by itself.
   Big payments you plan one by one: extras.potBills = { ids, by: { "id|date": payer } }.
   ========================================================================= */

export const POT_LOOKS = {
  mauve: { from: "#ECE3F3", to: "#D3C4E2", ink: "#3B2357", sub: "#5E467C", line: "#8A6CB0" },
  blue: { from: "#DFE8F7", to: "#BFD0EC", ink: "#16305C", sub: "#3B5480", line: "#5E7FB8" },
  sage: { from: "#E0EADB", to: "#C3D5BE", ink: "#1F3A24", sub: "#3F5B43", line: "#5F8A65" },
  sand: { from: "#F6EAD0", to: "#EAD7AE", ink: "#4A3512", sub: "#6B5224", line: "#9A7836" },
  rose: { from: "#F9E4EA", to: "#EFC3CF", ink: "#5C1F36", sub: "#7D4158", line: "#B8698A" },
  teal: { from: "#D9EDE8", to: "#B4DAD1", ink: "#0F3F37", sub: "#2F5D55", line: "#4C9184" },
  peach: { from: "#FBE6DC", to: "#F3CBB8", ink: "#5A2413", sub: "#7A4433", line: "#B4694D" },
  sky: { from: "#DCEBF4", to: "#B9D6E6", ink: "#123B52", sub: "#35596E", line: "#4F86A3" },
  iris: { from: "#E3E3F5", to: "#C6C8EA", ink: "#26285C", sub: "#474A7E", line: "#6A6EB4" },
  gold: { from: "#F8EDCB", to: "#EAD48F", ink: "#4B3806", sub: "#6C5418", line: "#9A7A1E" },
};
// The Mist theme wears the same ten colours, greyed down until they sit together on its background.
const PLAIN_LOOKS = Object.fromEntries(Object.entries(POT_LOOKS).map(([k, v]) => [k, { ...v }]));
const MIST_LOOKS = {
  mauve: { from: "#E9E5EE", to: "#CFC7D9", ink: "#33264A", sub: "#584B6B", line: "#85779A" },
  blue: { from: "#E1E7EF", to: "#C0CCDB", ink: "#1A2D49", sub: "#40546E", line: "#6F84A1" },
  sage: { from: "#E3E9E0", to: "#C4D0C0", ink: "#23372A", sub: "#465949", line: "#708773" },
  sand: { from: "#EDE8DC", to: "#D7CDB7", ink: "#3F3320", sub: "#61543A", line: "#94835F" },
  rose: { from: "#ECE3E6", to: "#D5C2C9", ink: "#462431", sub: "#684855", line: "#9B7B87" },
  teal: { from: "#DEE9E7", to: "#B9CFCA", ink: "#143833", sub: "#395852", line: "#638B83" },
  peach: { from: "#EDE5DF", to: "#D9C8BD", ink: "#46291E", sub: "#6A5044", line: "#A17F6D" },
  sky: { from: "#DFE8EC", to: "#BACCD5", ink: "#16303D", sub: "#3A5460", line: "#688795" },
  iris: { from: "#E3E5EE", to: "#C5C9DA", ink: "#292C4F", sub: "#4D5070", line: "#7A7EA1" },
  gold: { from: "#EEE8D5", to: "#D8CAA2", ink: "#403311", sub: "#62532B", line: "#937E44" },
};
/* The ten colours as they are now: POT_LOOKS is their print on the pages' sheets (and the pots' doors),
   CARD_LOOKS their print on the coloured cards, made the way that's picked in Settings. */
export const CARD_LOOKS = {};
export function setLooks(theme, dark, card = "soft") {
  const base = theme?.vivid ? sceneLooks(theme, dark) : theme?.mist ? MIST_LOOKS : PLAIN_LOOKS, lit = dark && !theme?.vivid ? sceneLooks({}, true) : null;
  for (const k of Object.keys(POT_LOOKS)) {
    const own = base[k].own || { ink: base[k].ink, sub: base[k].sub, line: base[k].line }, look = { ...base[k], h: HUE[k], own };
    Object.assign(POT_LOOKS[k], look, lit ? { ink: lit[k].ink, sub: lit[k].sub, line: lit[k].line } : null);
    CARD_LOOKS[k] = cardLook(card, look, dark); CARD_LOOKS[k].kind = card;
  }
}
setLooks(null, false);
const KIND_LOOK = { goal: ["sage", "arches"], safety: ["blue", "rosette"], invest: ["mauve", "rise"], living: ["sand", "waves"] };
const SPARE_LOOKS = ["rose", "teal", "peach", "iris", "gold", "sky"];

export const tr = (n) => (Array.isArray(n) ? L(n[0], n[1] || n[0]) : n || "");
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

export const savedPots = (state) => (Array.isArray(state.meta?.extras?.funds) ? state.meta.extras.funds : []);
export const potsOn = (state) => savedPots(state).length > 0;
export const potKind = (p) => p.kind || (p.id === "emergency" ? "safety" : p.id === "invest" ? "invest" : "goal");

const activeAccounts = (state) => state.accounts.filter((a) => a.status === "active");
export function itemAccount(state, it) {
  if (!it.accountId && !it.account) return null;
  const list = activeAccounts(state);
  return list.find((a) => a.id === it.accountId) || list.find((a) => a.name === it.account) || null;
}
const isPart = (it) => it.amount != null || !!it.rest;

/* Every pot with what it holds now. Values are in the item's own currency,
   `main` and the pot's `held` in the main one. */
export function computePots(state, fxRates = {}, funds = savedPots(state)) {
  const cur = state.meta.currency;
  const toMain = (v, c) => (c === cur ? v : v * (fxRates[c] || 1));
  const byAcc = new Map(); // account id → { acc, balance, uses: [{ pot, it }] }
  funds.forEach((pot) => pot.items.forEach((it) => {
    const acc = itemAccount(state, it);
    if (!acc) return;
    if (!byAcc.has(acc.id)) byAcc.set(acc.id, { acc, balance: accountValue(state, acc.id), uses: [] });
    byAcc.get(acc.id).uses.push({ pot, it });
  }));
  const value = new Map(), splits = [];
  for (const g of byAcc.values()) {
    const parts = g.uses.filter((u) => isPart(u.it));
    if (parts.length) {
      const set = parts.filter((u) => !u.it.rest), rest = parts.filter((u) => u.it.rest);
      const inSet = set.reduce((s, u) => s + num(u.it.amount), 0);
      set.forEach((u) => value.set(u.it, num(u.it.amount)));
      const left = r2(g.balance - inSet);
      rest.forEach((u, i) => value.set(u.it, i === 0 ? left : 0));
      splits.push({ acc: g.acc, balance: g.balance, free: rest.length ? 0 : left });
    } else if (g.uses.length === 1) value.set(g.uses[0].it, g.balance);
    else { // saved before pots had their own amounts: fill by priority, each up to its target
      let left = g.balance;
      [...g.uses].sort((a, b) => (a.pot.priority || 9) - (b.pot.priority || 9)).forEach((u) => {
        const take = Math.max(0, Math.min(left, num(u.it.target))); value.set(u.it, take); left -= take;
      });
      splits.push({ acc: g.acc, balance: g.balance, free: r2(left) });
    }
  }
  const taken = new Set(funds.map((p) => p.look).filter((k) => POT_LOOKS[k]));
  const lookFor = (pot, own) => {
    const k = POT_LOOKS[pot.look] ? pot.look : [own, ...SPARE_LOOKS].find((x) => !taken.has(x)) || own;
    taken.add(k); return k;
  };
  const list = funds.map((pot) => {
    const kind = potKind(pot);
    const items = pot.items.map((it, i) => {
      const acc = itemAccount(state, it);
      const currency = acc ? acc.currency || cur : it.currency || cur;
      const v = acc ? value.get(it) || 0 : num(it.fixed);
      return { ...it, key: `${pot.id}:${i}`, acc, part: isPart(it) && !!acc, currency, value: v, main: toMain(v, currency), missing: !acc && !!(it.accountId || it.account) };
    });
    const held = items.reduce((s, it) => s + it.main, 0);
    const itemsTarget = items.reduce((s, it) => s + toMain(num(it.target), it.currency), 0);
    // An emergency pot is full when each part is: its target is what the parts add up to,
    // and what's over in one of them doesn't make up for another.
    const byParts = kind === "safety" && itemsTarget > 0;
    const goal = byParts ? itemsTarget : kind === "safety" && num(state.meta.emergencyFund?.target) > 0 ? num(state.meta.emergencyFund.target) : num(pot.goal) || itemsTarget;
    const counts = byParts ? items.reduce((s, it) => s + Math.min(it.main, toMain(num(it.target), it.currency)), 0) : held;
    const [look, medal] = KIND_LOOK[kind] || KIND_LOOK.goal;
    return { ...pot, kind, items, held, goal, byParts, pct: goal > 0 ? counts / goal : null,
      look: lookFor(pot, look), medal: pot.medal || medal };
  });
  return { list, splits, total: list.reduce((s, p) => s + p.held, 0) };
}

// The account your pots are parts of (Thndr Clouds), if there is one.
export const splitAccount = (state) => computePots(state).splits[0]?.acc || null;

/* An account split between pots counts, among the money you spend from, only for the
   pot you live on. → { [accountId]: { name, value, aside } }, in the account's currency. */
export function livingParts(state) {
  const all = {};
  for (const p of computePots(state).list) for (const it of p.items) {
    if (!it.part) continue;
    const o = (all[it.acc.id] = all[it.acc.id] || { name: "", value: 0, aside: 0 });
    if (p.kind === "living") { o.name = o.name || tr(p.name); o.value += it.value; } else o.aside = r2(o.aside + it.value);
  }
  return Object.fromEntries(Object.entries(all).filter(([, o]) => o.name));
}
// …and what the other pots keep aside in those accounts, in the main currency.
export function setAside(state, fxRates = {}, parts = livingParts(state)) {
  const cur = state.meta.currency;
  return Object.entries(parts).reduce((s, [id, o]) => {
    const c = state.accounts.find((a) => a.id === id)?.currency || cur;
    return s + (c === cur ? o.aside : o.aside * (fxRates[c] || 1));
  }, 0);
}

// The emergency pot, once it has an amount of its own.
export function safetyPot(state, fxRates = {}) {
  if (!savedPots(state).some((p) => potKind(p) === "safety" && p.items.some(isPart))) return null;
  return computePots(state, fxRates).list.find((p) => p.kind === "safety") || null;
}

/* ---------- moving money between pots ---------- */
export function patchItem(funds, key, fn) {
  const [id, i] = [key.slice(0, key.lastIndexOf(":")), Number(key.slice(key.lastIndexOf(":") + 1))];
  return funds.map((p) => (p.id === id ? { ...p, items: p.items.map((it, k) => (k === i ? fn(it) : it)) } : p));
}
// Adds to one part (or takes from it). The pot that holds the rest needs no change: it follows by itself.
export const addToPart = (funds, key, delta) => patchItem(funds, key, (it) => (it.rest ? it : it.amount != null ? { ...it, amount: r2(num(it.amount) + delta) } : { ...it, fixed: r2(num(it.fixed) + delta) }));

// A return on the shared account belongs to every pot in it, by size.
export function shareReturn(state, funds, accId, amount) {
  const g = computePots(state, {}, funds);
  const parts = g.list.flatMap((p) => p.items).filter((it) => it.part && it.acc.id === accId);
  const total = parts.reduce((s, it) => s + Math.max(0, it.value), 0);
  if (!(total > 0)) return funds;
  return parts.filter((it) => !it.rest).reduce((f, it) => addToPart(f, it.key, (amount * Math.max(0, it.value)) / total), funds);
}

/* ---------- a goal with a date ---------- */
export function goalPlan(pot, state, fxRates = {}, today = todayISO()) {
  const cur = state.meta.currency;
  const monthly = pot.items.filter((it) => num(it.monthly) > 0).map((it) => ({ amount: num(it.monthly), currency: it.currency }));
  const perMonth = monthly.reduce((s, m) => s + (m.currency === cur ? m.amount : m.amount * (fxRates[m.currency] || 1)), 0);
  const now = today.slice(0, 7), left = Math.max(0, pot.goal - pot.held);
  const deposits = perMonth > 0 ? Math.ceil(left / perMonth - 1e-9) : null;
  const monthsLeft = pot.by ? monthsBetween(now, pot.by) : null;
  const since = pot.since && pot.since <= now ? pot.since : now;
  const span = pot.by ? Math.max(1, monthsBetween(since, pot.by) + 1) : 0;
  const count = Math.min(31, span), done = span ? Math.min(count, Math.max(1, Math.round(((monthsBetween(since, now) + 1) / span) * count))) : 0;
  return { monthly, perMonth, left, deposits, monthsLeft, since, dots: { count, done },
    reach: deposits != null ? addMonthsISO(`${now}-01`, deposits).slice(0, 7) : null,
    onTime: deposits != null && (monthsLeft == null || deposits <= monthsLeft),
    need: monthsLeft > 0 ? left / monthsLeft : null };
}

/* ---------- the pot you live on ---------- */
export const billIds = (state) => state.meta?.extras?.potBills?.ids || [];

// What's already spoken for in the next 30 days, and the day the pot runs out at your monthly limit.
export function livingPlan(state, value, today = todayISO()) {
  const cur = state.meta.currency, skip = new Set(billIds(state));
  const income = new Set(state.categories.filter((c) => c.type === "income").map((c) => c.id));
  const mine = (state.recurringPayments || []).filter((r) => r.active !== false && !skip.has(r.id) && !income.has(r.categoryId)
    && (state.accounts.find((a) => a.id === r.accountId)?.currency || cur) === cur);
  const due = (to) => mine.flatMap((r) => occurrencesInRange(r, today, to).map((o) => ({ date: o.date, amount: o.amountDue })));
  const soon = due(addDaysISO(today, 30));
  const booked = soon.reduce((s, o) => s + o.amount, 0);
  const months = [...new Set(soon.map((o) => o.date.slice(0, 7)))];
  const perMonth = num(state.meta?.extras?.monthCard?.limit);
  let until = null;
  if (perMonth > 0 || soon.length) {
    const DAYS = 1100, byDate = {};
    for (const o of due(addDaysISO(today, DAYS))) byDate[o.date] = (byDate[o.date] || 0) + o.amount;
    let left = value;
    for (let i = 0, d = today; i <= DAYS; i++, d = addDaysISO(d, 1)) {
      const inMonth = new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate();
      left -= (byDate[d] || 0) + (i ? perMonth / inMonth : 0);
      if (left < 0) { until = i ? addDaysISO(d, -1) : d; break; } // the last day it still covers
    }
  }
  return { booked, month: months.length === 1 ? months[0] : null, free: value - booked, perMonth, until };
}

/* ---------- big payments planned one by one ---------- */
export function nextBills(state) {
  const by = state.meta?.extras?.potBills?.by || {};
  return billIds(state).map((id) => (state.recurringPayments || []).find((r) => r.id === id)).filter(Boolean).map((rec) => {
    const date = nextUnpostedOccurrence(rec);
    return date ? { rec, date, amount: nextOccurrenceAmountDue(rec), key: `${rec.id}|${date}`, by: by[`${rec.id}|${date}`] || null } : null;
  }).filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/* ---------- reading the pots off a Thndr screenshot ---------- */
const norm = (s) => String(s || "").toLowerCase().replace(/shariah|cloud|clouds|كلاود|الشريعة/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
// Puts each pot on the picture next to the pot it is here. What isn't recognised comes back in `extra`.
export function matchReading(state, accId, pots) {
  const parts = computePots(state).list.flatMap((p) => p.items.filter((it) => it.part && it.acc.id === accId).map((it) => ({ key: it.key, names: [it.thndr, ...[].concat(p.name)].map(norm).filter(Boolean) })));
  const values = {}, extra = [];
  for (const x of pots || []) {
    const n = norm(x.name);
    const hit = parts.find((p) => !(p.key in values) && p.names.includes(n)) || (n && parts.find((p) => !(p.key in values) && p.names.some((m) => m.includes(n) || n.includes(m))));
    if (hit) values[hit.key] = x.value; else extra.push(x);
  }
  return { values, extra };
}
// The most a cash fund like this could have earned since its last recorded return (a wide margin over 17.5% a year).
export function likelyReturn(state, accId, balance, today = todayISO()) {
  const last = state.transactions.filter((t) => t.accountId === accId || t.toAccountId === accId).reduce((d, t) => (t.date > d ? t.date : d), "");
  const days = Math.min(60, Math.max(1, last ? Math.round((new Date(today) - new Date(last)) / 86400000) : 30) + 2);
  return (balance * 0.3 * days) / 365;
}
