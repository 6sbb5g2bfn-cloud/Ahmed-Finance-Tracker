import {
  todayISO, addDaysISO, addMonthsISO, monthKeyOf, thisMonthKey, daysBetween, fmtNum,
  occurrencesInRange, nextUnpostedOccurrence, nextOccurrenceAmountDue,
} from "./utils.js";
import { ASSET_KINDS } from "./kinds.js";

/* =========================================================================
   Everything here is computed from the raw records in `state`
   (accounts, transactions, recurringPayments, installments, debts,
   budgets, savingsGoals, assets). Nothing is stored twice, so edits or
   deletes anywhere automatically keep every total correct.
   ========================================================================= */
export function accountBalance(state, accountId) {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  let bal = acc.initialBalance || 0;
  for (const t of state.transactions) {
    if (t.type === "income" && t.accountId === accountId) bal += t.amount;
    else if (t.type === "expense" && t.accountId === accountId) bal -= t.amount;
    else if (t.type === "transfer") {
      if (t.accountId === accountId) bal -= t.amount;
      // toAmount is set only for cross-currency transfers (the destination-side
      // converted figure); same-currency transfers fall back to amount, unchanged.
      if (t.toAccountId === accountId) bal += (t.toAmount != null ? t.toAmount : t.amount);
    }
  }
  return bal;
}

// fxRates: resolved { CURRENCY_CODE: rate_to_main_currency } map, built once at
// the app level (see App.jsx) so this stays a plain synchronous calculation -
// no network calls happen inside here. Accounts already in the main currency,
// or with no rate available yet, are simply added unconverted.
// Investment accounts (Thndr Clouds, Darahim…): the ledger balance is what you
// put in (net); their market value is updated by hand. Stored in
// extras.investAccounts[accId] = { value, ledger, date } — `ledger` is the
// balance when the value was set, so later deposits/withdrawals still move it.
export const isInvestAccount = (state, id) => !!state.meta?.extras?.investAccounts?.[id];
// Cash that earns a return and keeps it (money-market funds like Thndr Clouds, savings at a return):
// stays cash; "Update" records the growth as a return on the same account. extras.yieldAccounts[accId] = true
export const isYieldAccount = (state, id) => !!state.meta?.extras?.yieldAccounts?.[id];
export const RETURN_CATEGORY = "عائد استثمار";
export function accountReturns(state, id) {
  const cat = state.categories.find((c) => c.type === "income" && c.name === RETURN_CATEGORY);
  if (!cat) return { total: 0, month: 0, list: [] };
  const list = state.transactions.filter((t) => t.type === "income" && t.accountId === id && t.categoryId === cat.id);
  const key = new Date().toISOString().slice(0, 7);
  return { total: list.reduce((s, t) => s + t.amount, 0), month: list.filter((t) => t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0), list };
}
export function accountValue(state, id) {
  const bal = accountBalance(state, id);
  const v = state.meta?.extras?.investAccounts?.[id];
  if (!v || v.value == null) return bal;
  return v.value + (bal - (v.ledger ?? bal));
}
export function accountGain(state, id) {
  return accountValue(state, id) - accountBalance(state, id);
}
// Total gain of all investment accounts, in the main currency.
export function investGainTotal(state, fxRates = {}) {
  return state.accounts.filter((a) => a.status === "active" && isInvestAccount(state, a.id)).reduce((s, a) => {
    const g = accountGain(state, a.id);
    const cur = a.currency || state.meta.currency;
    return s + (cur === state.meta.currency ? g : g * (fxRates[cur] || 1));
  }, 0);
}

// Cash in your accounts. Investment accounts are left out here: they count as
// assets ("Stocks & funds"), see totalAssetsValue.
export function totalBalance(state, fxRates = {}) {
  return state.accounts.filter((a) => a.status === "active" && !isInvestAccount(state, a.id)).reduce((s, a) => {
    const bal = accountValue(state, a.id);
    const currency = a.currency || state.meta.currency;
    if (currency === state.meta.currency) return s + bal;
    const rate = fxRates[currency];
    return s + (rate ? bal * rate : bal);
  }, 0);
}

// Investment accounts (Thndr, Darahim…) as assets: value now, and what you put in.
const toMain = (state, a, v, fxRates) => { const c = a.currency || state.meta.currency; return c === state.meta.currency ? v : v * (fxRates[c] || 1); };
export function investAccountsList(state) {
  return state.accounts.filter((a) => a.status === "active" && isInvestAccount(state, a.id));
}
export function investValueTotal(state, fxRates = {}) {
  return investAccountsList(state).reduce((s, a) => s + toMain(state, a, accountValue(state, a.id), fxRates), 0);
}
export function investPutInTotal(state, fxRates = {}) {
  return investAccountsList(state).reduce((s, a) => s + toMain(state, a, accountBalance(state, a.id), fxRates), 0);
}
export function totalAssetsValue(state, fxRates = {}) {
  return (state.assets || []).reduce((s, a) => s + (a.currentValue || 0), 0) + investValueTotal(state, fxRates);
}
export function totalAssetsCost(state, fxRates = {}) {
  return (state.assets || []).reduce((s, a) => s + (a.costBasis || 0), 0) + investPutInTotal(state, fxRates);
}
// Gain on one asset; null when no price was paid (a gift) — its value isn't a profit.
export const assetGain = (a) => ((a.costBasis || 0) > 0 ? (a.currentValue || 0) - a.costBasis : null);
export function totalAssetsGain(state, fxRates = {}) {
  return (state.assets || []).reduce((s, a) => s + (assetGain(a) || 0), 0) + investValueTotal(state, fxRates) - investPutInTotal(state, fxRates);
}
// What you still owe: open debts you owe + what's left on installment plans.
export function totalOwed(state) {
  const debts = (state.debts || []).filter((d) => d.status !== "closed" && d.direction === "owe").reduce((s, d) => s + Math.max(0, debtRemaining(d)), 0);
  const inst = (state.installments || []).reduce((s, i) => { const r = installmentRemaining(i); return s + (r.complete ? 0 : Math.max(0, r.remaining || 0)); }, 0);
  return debts + inst;
}
export function netWorth(state, fxRates = {}) {
  return totalBalance(state, fxRates) + totalAssetsValue(state, fxRates) - totalOwed(state);
}
export function assetsByType(state, fxRates = {}) {
  const byType = {};
  for (const a of state.assets || []) {
    byType[a.type] = (byType[a.type] || 0) + (a.currentValue || 0);
  }
  const inv = investValueTotal(state, fxRates);
  if (inv) byType.stocks = (byType.stocks || 0) + inv;
  return ASSET_KINDS.map((tp) => ({ type: tp.id, label: tp.label, value: byType[tp.id] || 0 })).filter((r) => r.value > 0);
}

export function txInMonth(state, key) {
  return state.transactions.filter((t) => monthKeyOf(t.date) === key);
}

// Converts a transaction's amount from its account's own currency into the
// main currency, using the resolved fxRates map. Falls back to the raw amount
// if no rate is available yet (better than hiding data while a rate loads).
export function txAmountConverted(state, t, fxRates) {
  const account = state.accounts.find((a) => a.id === t.accountId);
  const currency = account?.currency || state.meta.currency;
  if (currency === state.meta.currency) return t.amount;
  const rate = fxRates[currency];
  return rate ? t.amount * rate : t.amount;
}

// Categories (or whole groups) marked "not spending" — savings, installments on
// assets, currency adjustments, jam'iya payouts — are kept out of income and
// spending totals so those show real living costs.
export function isNotSpending(state, categoryId) {
  if (!categoryId) return false;
  const c = state.categories.find((x) => x.id === categoryId);
  if (!c) return false;
  if (c.excludeFromSpending) return true;
  const p = c.parentId ? state.categories.find((x) => x.id === c.parentId) : null;
  return !!(p && p.excludeFromSpending);
}
// Receipt items can carry their own category (tissues → Home, castor oil →
// Pharmacy) — the purchase is then split across those categories. Item amounts
// are scaled to the transaction's (converted) amount so totals always match.
const _itemsByTx = new WeakMap();
function itemsByTx(state) {
  const arr = state.receiptItems || [];
  let m = _itemsByTx.get(arr);
  if (!m) {
    m = new Map();
    for (const it of arr) {
      if (!m.has(it.transactionId)) m.set(it.transactionId, []);
      m.get(it.transactionId).push(it);
    }
    _itemsByTx.set(arr, m);
  }
  return m;
}
// Each share: { categoryId, amount, items, own, owedBy }. `items` are the lines it's made of, `own` is the
// amount in the account's currency. A line someone else owes you for (item.owedBy) is a share of its own:
// that money comes back, so it isn't counted as your spending anywhere.
export function txCategoryParts(state, t, fxRates = {}) {
  const total = txAmountConverted(state, t, fxRates);
  const its = t.type === "expense" ? itemsByTx(state).get(t.id) : null;
  const whole = [{ categoryId: t.categoryId, amount: total, own: t.amount, items: its || [], owedBy: null }];
  if (!its || !its.some((it) => it.owedBy || (it.categoryId && it.categoryId !== t.categoryId))) return whole;
  // discount lines (negative) aren't a category of their own: scaling the
  // positive lines down to the amount paid spreads the discount over them
  const sum = its.reduce((s, it) => s + Math.max(0, Number(it.amount) || 0), 0);
  if (!(sum > 0)) return whole;
  const parts = {};
  for (const it of its) {
    const a = Number(it.amount);
    if (!(a > 0)) continue;
    const categoryId = it.categoryId || t.categoryId, key = it.owedBy ? `owed:${it.owedBy}` : categoryId;
    const p = (parts[key] = parts[key] || { categoryId, amount: 0, own: 0, items: [], owedBy: it.owedBy || null });
    p.amount += a * (total / sum); p.own += a * (t.amount / sum); p.items.push(it);
  }
  return Object.values(parts);
}
// What a purchase cost you: all of it, less what someone owes you for.
export const txOwnCost = (state, t, fxRates = {}) => txCategoryParts(state, t, fxRates).reduce((s, p) => s + (p.owedBy ? 0 : p.amount), 0);
function expenseParts(state, txs, fxRates, wantNotSpending) {
  const out = [];
  for (const t of txs) {
    if (t.type !== "expense") continue;
    for (const p of txCategoryParts(state, t, fxRates)) {
      if (!p.owedBy && isNotSpending(state, p.categoryId) === wantNotSpending) out.push(p);
    }
  }
  return out;
}

export function monthIncome(state, key, fxRates = {}) {
  return txInMonth(state, key).filter((t) => t.type === "income" && !isNotSpending(state, t.categoryId)).reduce((s, t) => s + txAmountConverted(state, t, fxRates), 0);
}
export function monthExpense(state, key, fxRates = {}) {
  return expenseParts(state, txInMonth(state, key), fxRates, false).reduce((s, p) => s + p.amount, 0);
}
// Money that left as savings/investment/asset installments this month.
export function monthSaved(state, key, fxRates = {}) {
  return expenseParts(state, txInMonth(state, key), fxRates, true).reduce((s, p) => s + p.amount, 0);
}

// Money that went to savings, jamʿiyas and asset installments this month, by category.
export function categorySaved(state, key, fxRates = {}) {
  const map = {};
  for (const p of expenseParts(state, txInMonth(state, key), fxRates, true)) map[p.categoryId] = (map[p.categoryId] || 0) + p.amount;
  return map;
}

export function categorySpend(state, key, fxRates = {}) {
  const map = {};
  for (const p of expenseParts(state, txInMonth(state, key), fxRates, false)) map[p.categoryId] = (map[p.categoryId] || 0) + p.amount;
  return map;
}

// Same category breakdown as categorySpend, but across every expense ever
// recorded - no month filter at all.
export function allTimeCategorySpend(state, fxRates = {}) {
  const map = {};
  for (const p of expenseParts(state, state.transactions, fxRates, false)) map[p.categoryId] = (map[p.categoryId] || 0) + p.amount;
  return map;
}

/* All active recurring items due within this calendar month, unposted */
export function monthUpcomingRecurring(state, key) {
  const [y, m] = key.split("-").map(Number);
  const start = `${key}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const rows = [];
  for (const r of state.recurringPayments) {
    for (const o of occurrencesInRange(r, start, end)) {
      rows.push({ kind: "recurring", ref: r, date: o.date, name: r.name, amount: o.amountDue, categoryId: r.categoryId });
    }
  }
  return rows;
}

export function installmentRemaining(inst) {
  const paidSum = inst.payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, Math.round((inst.totalAmount - paidSum) * 100) / 100);
  // How many FULL periods the cumulative amount paid actually covers - not the
  // raw count of payment records, so two partial payments that add up to one
  // full installment correctly count as one period, and a single partial
  // payment correctly leaves the current period still open (not skipped).
  const periodsCovered = inst.monthlyPayment > 0 ? Math.floor((paidSum + 1e-9) / inst.monthlyPayment) : inst.payments.length;
  const remainingCount = Math.max(0, inst.numberOfPayments - periodsCovered);
  const complete = remainingCount === 0 || remaining <= 0;
  const nextDate = !complete ? addMonthsISO(inst.startDate, periodsCovered + 1) : null;
  // What's actually still owed to finish the upcoming period, after crediting
  // whatever's already been paid toward it - not just the flat monthly figure.
  const nextAmount = !complete
    ? Math.max(0, Math.round((Math.min(inst.totalAmount, inst.monthlyPayment * (periodsCovered + 1)) - paidSum) * 100) / 100)
    : 0;
  return { paidSum, remaining, paidCount: inst.payments.length, periodsCovered, remainingCount, nextDate, nextAmount, complete };
}

export function monthInstallmentsDue(state, key) {
  const rows = [];
  for (const inst of state.installments) {
    const { nextDate, nextAmount, complete } = installmentRemaining(inst);
    if (!complete && nextDate && monthKeyOf(nextDate) === key) {
      rows.push({ kind: "installment", ref: inst, date: nextDate, name: inst.name, amount: nextAmount });
    }
  }
  return rows;
}

export function debtRemaining(debt) {
  const paidSum = debt.payments.reduce((s, p) => s + p.amount, 0);
  return Math.max(0, Math.round((debt.amount - paidSum) * 100) / 100);
}

export function monthDebtsDue(state, key) {
  const rows = [];
  for (const d of state.debts) {
    const remaining = debtRemaining(d);
    if (remaining > 0 && d.dueDate && monthKeyOf(d.dueDate) === key) {
      rows.push({ kind: "debt", ref: d, date: d.dueDate, name: `${d.direction === "owe" ? "Pay" : "Collect from"} ${d.person}`, amount: remaining });
    }
  }
  return rows;
}

export function upcomingPayments(state, horizonDays = 30) {
  const today = todayISO();
  const end = addDaysISO(today, horizonDays);
  const rows = [];
  for (const r of state.recurringPayments) {
    const d = nextUnpostedOccurrence(r);
    if (d && d <= end) rows.push({ kind: "recurring", ref: r, date: d, name: r.name, amount: nextOccurrenceAmountDue(r), categoryId: r.categoryId });
  }
  for (const inst of state.installments) {
    const { nextDate, nextAmount, complete } = installmentRemaining(inst);
    if (!complete && nextDate && nextDate <= end) rows.push({ kind: "installment", ref: inst, date: nextDate, name: inst.name, amount: nextAmount });
  }
  for (const d of state.debts) {
    const remaining = debtRemaining(d);
    if (remaining > 0 && d.dueDate && d.dueDate <= end) {
      rows.push({ kind: "debt", ref: d, date: d.dueDate, name: `${d.direction === "owe" ? "Pay" : "Collect from"} ${d.person}`, amount: remaining, direction: d.direction });
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}

export function monthFixedCommitmentsTotal(state, key) {
  let paidThisMonth = 0;
  for (const r of state.recurringPayments) {
    for (const p of r.postedDates || []) {
      if (typeof p === "string") {
        if (monthKeyOf(p) === key) paidThisMonth += r.amount; // legacy entry: full amount, by definition
      } else if (p && p.date && monthKeyOf(p.date) === key) {
        paidThisMonth += Number(p.amount) || 0;
      }
    }
  }
  return monthUpcomingRecurring(state, key).reduce((s, r) => s + r.amount, 0) + paidThisMonth;
}

export function monthInstallmentsTotal(state, key) {
  let sum = 0;
  for (const inst of state.installments) {
    const paidThisMonth = inst.payments.filter((p) => monthKeyOf(p.date) === key).reduce((s, p) => s + p.amount, 0);
    const { nextDate, nextAmount, complete } = installmentRemaining(inst);
    const dueThisMonth = !complete && nextDate && monthKeyOf(nextDate) === key;
    if (paidThisMonth > 0) sum += paidThisMonth;
    else if (dueThisMonth) sum += nextAmount;
  }
  return sum;
}

export function goalContributed(goal) {
  return (goal.contributions || []).reduce((s, c) => s + c.amount, 0);
}
export function goalRequiredMonthly(goal) {
  const remaining = Math.max(0, goal.target - goalContributed(goal));
  if (!goal.targetDate) return remaining;
  const months = Math.max(1, Math.ceil(daysBetween(todayISO(), goal.targetDate) / 30));
  return remaining / months;
}

export function frequentTransactions(state, n = 3) {
  const cutoff = addDaysISO(todayISO(), -60);
  const recent = state.transactions.filter((t) => t.type === "expense" && t.date >= cutoff);
  const map = {};
  for (const t of recent) {
    const key = `${t.categoryId}|${t.accountId}|${t.amount}`;
    if (!map[key]) map[key] = { count: 0, sample: t };
    map[key].count++;
  }
  return Object.values(map).filter((x) => x.count >= 2).sort((a, b) => b.count - a.count).slice(0, n).map((x) => x.sample);
}

export function last6Months() {
  const arr = [];
  for (let i = 5; i >= 0; i--) arr.push(monthKeyOf(addMonthsISO(todayISO(), -i)));
  return arr;
}

export function financialInsights(state, fxRates = {}) {
  const insights = [];
  const key = thisMonthKey();
  const prevKey = monthKeyOf(addMonthsISO(todayISO(), -1));
  const catNow = categorySpend(state, key, fxRates);
  const catPrev = categorySpend(state, prevKey, fxRates);
  let biggestDelta = null;
  for (const cid of Object.keys(catNow)) {
    const now = catNow[cid], prev = catPrev[cid] || 0;
    if (prev > 50) {
      const pct = ((now - prev) / prev) * 100;
      if (!biggestDelta || Math.abs(pct) > Math.abs(biggestDelta.pct)) biggestDelta = { cid, pct, now, prev };
    }
  }
  if (biggestDelta && Math.abs(biggestDelta.pct) >= 10) {
    const cat = state.categories.find((c) => c.id === biggestDelta.cid);
    const dir = biggestDelta.pct > 0 ? "more" : "less";
    insights.push({
      icon: biggestDelta.pct > 0 ? "up" : "down",
      text: `You spent ${Math.abs(Math.round(biggestDelta.pct))}% ${dir} on ${cat ? cat.name.toLowerCase() : "this category"} than last month.`,
    });
  }
  const upcoming = upcomingPayments(state, 30).reduce((s, r) => s + r.amount, 0);
  if (upcoming > 0) {
    insights.push({ icon: "calendar", text: `You have ${fmtNum(upcoming)} ${state.meta.currency} of upcoming commitments in the next 30 days.` });
  }
  const endOfMonth = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth() + 1, 0)).toISOString().slice(0, 10);
  const daysLeftInMonth = Math.max(1, daysBetween(todayISO(), endOfMonth));
  const disposable = totalBalance(state, fxRates) - upcomingPayments(state, daysLeftInMonth).reduce((s, r) => s + r.amount, 0);
  insights.push({ icon: "sparkle", text: `Your estimated disposable amount this month is ${fmtNum(Math.max(0, disposable))} ${state.meta.currency}.` });
  return insights.slice(0, 3);
}

export function chartPalette(t) {
  return [t.green, t.gold, t.blue, t.red, t.plum, t.teal, t.textSoft, t.lineStrong];
}
