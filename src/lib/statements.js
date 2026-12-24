import { addMonthsISO, todayISO } from "./utils.js";

/* Per-account monthly statement, and credit-card billing cycles. */

// signed effect of one transaction on an account (in that account's currency)
export function effectOn(t, accountId) {
  if (t.type === "income" && t.accountId === accountId) return t.amount;
  if (t.type === "expense" && t.accountId === accountId) return -t.amount;
  if (t.type === "transfer") {
    let v = 0;
    if (t.accountId === accountId) v -= t.amount;
    if (t.toAccountId === accountId) v += t.toAmount != null ? t.toAmount : t.amount;
    return v;
  }
  return 0;
}

export function balanceAt(state, accountId, isoInclusive) {
  const acc = state.accounts.find((a) => a.id === accountId);
  let bal = acc?.initialBalance || 0;
  for (const t of state.transactions) if (t.date <= isoInclusive) bal += effectOn(t, accountId);
  return bal;
}

export function monthStatement(state, accountId, key) {
  const start = `${key}-01`;
  const end = addMonthsISO(start, 1);
  const prevDay = new Date(Date.parse(start) - 86400000).toISOString().slice(0, 10);
  const opening = balanceAt(state, accountId, prevDay);
  const rows = state.transactions.filter((t) => t.date >= start && t.date < end && (t.accountId === accountId || t.toAccountId === accountId))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const s = { opening, moneyIn: 0, moneyOut: 0, transfersIn: 0, transfersOut: 0, rows };
  for (const t of rows) {
    const v = effectOn(t, accountId);
    if (t.type === "transfer") { if (v >= 0) s.transfersIn += v; else s.transfersOut += -v; }
    else if (v >= 0) s.moneyIn += v; else s.moneyOut += -v;
  }
  s.closing = opening + s.moneyIn - s.moneyOut + s.transfersIn - s.transfersOut;
  return s;
}

const clampDay = (y, m, d) => Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
const dateOn = (y, m, d) => new Date(Date.UTC(y, m, clampDay(y, m, d))).toISOString().slice(0, 10);

// Credit card: last statement, what it said you owe, what's still to pay and by when.
export function cardCycle(state, accountId, cycle, today = todayISO()) {
  const S = Number(cycle?.statementDay), D = Number(cycle?.dueDay);
  if (!(S >= 1 && S <= 31 && D >= 1 && D <= 31)) return null;
  const [y, m] = today.split("-").map(Number);
  let stmt = dateOn(y, m - 1, S);
  if (stmt > today) stmt = dateOn(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, S);
  const [sy, sm] = stmt.split("-").map(Number);
  let due = dateOn(sy, sm - 1, D);
  if (due <= stmt) due = dateOn(sm === 12 ? sy + 1 : sy, sm === 12 ? 0 : sm, D);
  const nextStmt = dateOn(sm === 12 ? sy + 1 : sy, sm === 12 ? 0 : sm, S);
  const owedAtStatement = Math.max(0, -balanceAt(state, accountId, stmt));
  let paidSince = 0, cycleSpend = 0;
  for (const t of state.transactions) {
    if (t.date <= stmt) continue;
    const v = effectOn(t, accountId);
    if (v > 0) paidSince += v; else cycleSpend += -v;
  }
  const leftToPay = Math.max(0, Math.round((owedAtStatement - paidSince) * 100) / 100);
  return { statementDate: stmt, dueDate: due, nextStatement: nextStmt, owedAtStatement, paidSince, leftToPay, cycleSpend };
}
