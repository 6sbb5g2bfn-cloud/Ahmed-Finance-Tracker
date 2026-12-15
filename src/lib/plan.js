import { todayISO, addDaysISO, addMonthsISO, thisMonthKey, generateOccurrences, occurrencesInRange } from "./utils";
import { accountBalance, installmentRemaining, debtRemaining } from "./calculations";
import { emergencyConfig, monthlyEquivalent } from "./emergency";
import { monthCardConfig } from "./home";

/* Payday plan and the freedom timeline. Amounts are in the main currency
   unless a field says otherwise. fxRates[CUR] = main-currency units per 1 CUR. */

const rateOf = (state, cur, fxRates) => (!cur || cur === state.meta.currency ? 1 : fxRates[cur] || null);
const accCur = (state, id) => state.accounts.find((a) => a.id === id)?.currency || state.meta.currency;
const isIncomeCat = (state, id) => state.categories.find((c) => c.id === id)?.type === "income";
const r2 = (n) => Math.round(n * 100) / 100;

// The salary: the latest income filed under a "salary" category; else the biggest income of the last 45 days.
export function lastSalary(state, today = todayISO()) {
  const sal = new Set(state.categories.filter((c) => c.type === "income" && /salary|مرتب|راتب/i.test(c.name)).map((c) => c.id));
  const inc = state.transactions.filter((t) => t.type === "income" && t.date <= today);
  const bySal = inc.filter((t) => sal.has(t.categoryId)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (bySal) return bySal;
  return inc.filter((t) => t.date >= addDaysISO(today, -45)).sort((a, b) => b.amount - a.amount)[0] || null;
}

// What the salary should cover until the next one, grouped by the account that pays it.
export function paydayPlan(state, fxRates = {}, salaryTx = lastSalary(state)) {
  if (!salaryTx) return null;
  const main = state.meta.currency;
  const sCur = accCur(state, salaryTx.accountId);
  const sRate = rateOf(state, sCur, fxRates);
  if (!sRate) return null;
  const start = salaryTx.date, end = addDaysISO(addMonthsISO(salaryTx.date, 1), -1);
  const saved = state.meta.extras?.payday || {};
  const over = saved.rows || {};

  const byAcc = {};
  for (const r of state.recurringPayments || []) {
    if (r.active === false || isIncomeCat(state, r.categoryId)) continue;
    for (const o of occurrencesInRange(r, start, end)) {
      const cur = accCur(state, r.accountId), rate = rateOf(state, cur, fxRates) || 1;
      const g = (byAcc[r.accountId] = byAcc[r.accountId] || { items: [], native: 0, cur });
      g.items.push({ name: r.name, date: o.date, native: o.amountDue, main: o.amountDue * rate });
      g.native += o.amountDue;
    }
  }
  const rows = [];
  for (const [accId, g] of Object.entries(byAcc)) {
    const acc = state.accounts.find((a) => a.id === accId);
    const rate = rateOf(state, g.cur, fxRates) || 1;
    rows.push({ id: `acc:${accId}`, kind: "commitments", name: `Commitments · ${acc?.name || "account"}`, suggested: g.native * rate, toAccountId: accId,
      items: g.items.sort((a, b) => (a.date < b.date ? -1 : 1)), hasAlready: acc ? accountBalance(state, accId) : 0, cur: g.cur });
  }
  rows.sort((a, b) => b.suggested - a.suggested);
  const ef = emergencyConfig(state);
  rows.push({ id: "ef", kind: "ef", name: "Emergency fund", suggested: ef.monthlyContribution || 0, toAccountId: ef.accountIds?.[0] || null });
  const lim = monthCardConfig(state).limit;
  rows.push({ id: "limit", kind: "limit", name: "Month limit (flexible spending)", suggested: lim || 0, toAccountId: null });
  for (const c of saved.custom || []) rows.push({ id: c.id, kind: "custom", name: c.name, suggested: Number(c.amount) || 0, toAccountId: c.toAccountId || null });

  for (const r of rows) {
    const o = over[r.id] || {};
    r.amount = o.amount != null ? Number(o.amount) : r.suggested;
    if (o.toAccountId !== undefined) r.toAccountId = o.toAccountId;
    r.off = !!o.off;
  }
  const salaryMain = salaryTx.amount * sRate;
  const used = rows.filter((r) => !r.off).reduce((s, r) => s + r.amount, 0);
  return { salary: salaryTx, salaryCur: sCur, salaryRate: sRate, salaryMain, start, end, rows, left: salaryMain - used, main,
    done: !!saved.done?.[salaryTx.id] };
}

// Transfers that carry out the plan: one per destination account.
export function paydayTransfers(state, plan, fxRates = {}, date = todayISO()) {
  const to = {};
  for (const r of plan.rows) {
    if (r.off || !(r.amount > 0) || !r.toAccountId || r.toAccountId === plan.salary.accountId) continue;
    (to[r.toAccountId] = to[r.toAccountId] || { main: 0, names: [] });
    to[r.toAccountId].main += r.amount; to[r.toAccountId].names.push(r.kind === "commitments" ? "commitments" : r.name);
  }
  return Object.entries(to).map(([accId, g]) => {
    const tCur = accCur(state, accId), tRate = rateOf(state, tCur, fxRates) || 1;
    const amount = r2(g.main / plan.salaryRate);
    const tx = { type: "transfer", amount, accountId: plan.salary.accountId, toAccountId: accId, categoryId: null, date, notes: `Payday plan · ${g.names.join(", ")}` };
    if (tCur !== plan.salaryCur) { tx.toAmount = r2(g.main / tRate); tx.exchangeRate = r2(tx.toAmount / amount * 10000) / 10000; }
    return tx;
  });
}

/* ---------- freedom timeline ---------- */
const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

export function freedomTimeline(state, fxRates = {}, today = todayISO()) {
  const nowKey = thisMonthKey();
  const items = [], ongoing = [], oneOffs = [];
  for (const r of state.recurringPayments || []) {
    if (r.active === false || isIncomeCat(state, r.categoryId)) continue;
    const rate = rateOf(state, accCur(state, r.accountId), fxRates) || 1;
    if (r.frequency === "once") {
      if (r.startDate >= today) oneOffs.push({ id: r.id, name: r.name, date: r.startDate, main: r.amount * rate });
      continue;
    }
    const monthly = monthlyEquivalent(r) * rate;
    if (!r.endDate) { ongoing.push({ id: r.id, name: r.name, monthly, startKey: r.startDate.slice(0, 7) }); continue; }
    const occ = generateOccurrences(r, r.startDate, r.endDate);
    const last = occ[occ.length - 1];
    if (!last || last < today) continue;
    const left = occ.filter((d) => d >= today).length;
    items.push({ id: r.id, name: r.name, monthly, startKey: r.startDate.slice(0, 7), endKey: last.slice(0, 7), last, paymentsLeft: left, leftTotal: left * r.amount * rate, frequency: r.frequency });
  }
  items.sort((a, b) => (a.last < b.last ? -1 : 1));
  const lastKey = items.length ? items[items.length - 1].endKey : nowKey;
  const span = Math.max(12, monthsBetween(nowKey, lastKey) + 2);
  const curve = [];
  for (let i = 0; i <= span; i++) {
    const k = addMonthsISO(`${nowKey}-01`, i).slice(0, 7);
    const v = [...items, ...ongoing].filter((x) => x.startKey <= k && (!x.endKey || x.endKey >= k)).reduce((s, x) => s + x.monthly, 0);
    curve.push({ key: k, v });
  }
  const at = (k) => curve.find((c) => c.key === k)?.v ?? curve[curve.length - 1].v;
  for (const it of items) {
    const after = addMonthsISO(`${it.endKey}-01`, 1).slice(0, 7);
    it.afterKey = after; it.after = at(after); it.lessThanNow = curve[0].v - it.after;
  }
  return { items, ongoing, oneOffs: oneOffs.sort((a, b) => (a.date < b.date ? -1 : 1)), curve, now: curve[0].v, startKey: nowKey, endKey: curve[curve.length - 1].key };
}

/* ---------- pots inside an account ---------- */
export const potsOf = (state, accId) => state.meta.extras?.pots?.[accId] || [];
export const potsTotal = (state, accId) => potsOf(state, accId).reduce((s, p) => s + (Number(p.amount) || 0), 0);

/* ---------- coming up ---------- */
// Everything due from today to `days` ahead, in date order: unpaid recurring payments,
// installment and debt dates, and the next salary (expected a month after the last one).
export function comingUp(state, fxRates = {}, days = 45, today = todayISO()) {
  const end = addDaysISO(today, days);
  const out = [];
  for (const r of state.recurringPayments || []) {
    if (r.active === false) continue;
    const income = isIncomeCat(state, r.categoryId);
    for (const o of occurrencesInRange(r, today, end)) {
      if (!(o.amountDue > 0)) continue;
      const cur = accCur(state, r.accountId);
      out.push({ kind: "recurring", ref: r, date: o.date, name: r.name, amount: o.amountDue, cur, main: o.amountDue * (rateOf(state, cur, fxRates) || 1), income });
    }
  }
  for (const i of state.installments || []) {
    const x = installmentRemaining(i);
    if (!x.complete && x.nextDate && x.nextDate >= today && x.nextDate <= end) out.push({ kind: "installment", ref: i, date: x.nextDate, name: i.name, amount: x.nextAmount, cur: state.meta.currency, main: x.nextAmount });
  }
  for (const d of state.debts || []) {
    const rem = debtRemaining(d);
    if (rem > 0 && d.dueDate && d.dueDate <= end) out.push({ kind: "debt", ref: d, date: d.dueDate, name: d.person, amount: rem, cur: state.meta.currency, main: rem, income: d.direction !== "owe" });
  }
  const sal = lastSalary(state, today);
  if (sal) {
    const next = addMonthsISO(sal.date, 1);
    if (next >= today && next <= end) {
      const cur = accCur(state, sal.accountId);
      out.push({ kind: "salary", date: next, name: "Salary", amount: sal.amount, cur, main: sal.amount * (rateOf(state, cur, fxRates) || 1), income: true, expected: true });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
