import { addDaysISO, todayISO, uid } from "./utils.js";

/* A whole day in one sentence: what the reader understood (api/parse-text) → entries
   ready to check and save, in the same shape as a transaction. Whatever wasn't said is
   filled in from how you usually do it. */

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const curOf = (state, id) => state.accounts.find((a) => a.id === id)?.currency || state.meta.currency;
const active = (state) => state.accounts.filter((a) => a.status === "active");

// The account you most likely mean: the last one used for that category, else the one used most this month.
export function likelyAccount(state, { type, categoryId, currency, toAccountId }) {
  const pool = active(state).filter((a) => a.id !== toAccountId && (!currency || (a.currency || state.meta.currency) === currency));
  const list = pool.length ? pool : active(state).filter((a) => a.id !== toAccountId), ids = new Set(list.map((a) => a.id));
  const txs = state.transactions.filter((x) => x.type === type && ids.has(x.accountId)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const same = txs.find((x) => (type === "transfer" ? x.toAccountId === toAccountId : categoryId && x.categoryId === categoryId));
  if (same) return same.accountId;
  const since = addDaysISO(todayISO(), -30), uses = {};
  for (const x of txs) if (x.date >= since) uses[x.accountId] = (uses[x.accountId] || 0) + 1;
  return Object.entries(uses).sort((a, b) => b[1] - a[1])[0]?.[0] || list[0]?.id || null;
}

// What 1 `from` is in `to`, from the rates the app already has, else the market's.
async function rateOf(state, fx, from, to) {
  const v = (c) => (c === state.meta.currency ? 1 : Number(fx?.[c]) || 0);
  if (v(from) && v(to)) return v(from) / v(to);
  try {
    const resp = await fetch(`/api/exchange-rate?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    const d = await resp.json();
    return resp.ok && d.rate > 0 ? d.rate : null;
  } catch { return null; }
}

export async function toDraft(state, fx, e) {
  const type = e.type || "expense", said = e.currency || null;
  const toAccountId = type === "transfer" ? e.toAccountId : null;
  const accountId = e.accountId || likelyAccount(state, { type, categoryId: e.categoryId, currency: said, toAccountId });
  const own = curOf(state, accountId), gaps = state.meta.extras?.fxGap || {};
  const d = { id: uid(), type, amount: e.amount, categoryId: type === "transfer" ? null : e.categoryId || null, accountId, toAccountId,
    date: e.date || todayISO(), notes: e.note || "", createdAt: todayISO(), originalAmount: null, originalCurrency: null, exchangeRate: null, toAmount: null };
  // said in another currency than the account's, or sent to an account in another one
  const [from, to, kind] = type === "transfer" ? [own, toAccountId ? curOf(state, toAccountId) : own, "t"] : [said || own, own, type === "income" ? "i" : "e"];
  if (from === to) return d;
  let rate = e.arrived ? e.arrived / e.amount : await rateOf(state, fx, from, to);
  if (rate && !e.arrived) rate *= 1 - (gaps[`${kind}:${from}>${to}`] || 0); // less what your last one like it lost
  if (type !== "transfer") Object.assign(d, { originalAmount: e.amount, originalCurrency: from, amount: rate ? r2(e.amount * rate) : null });
  else d.toAmount = e.arrived || (rate ? r2(e.amount * rate) : null);
  d.exchangeRate = rate ? Number(rate.toPrecision(10)) : null;
  d.noRate = !rate; // can't be saved before the rate is typed
  return d;
}

// What still has to be picked before it can be saved.
export const missing = (d) => (d.type === "transfer" && !d.toAccountId ? "account" : d.noRate ? "rate" : null);

// The same amount from the same account on the same day is already in the app.
export const twin = (state, d) => state.transactions.some((x) => x.type === d.type && x.accountId === d.accountId && x.date === d.date && Math.abs(Number(x.amount) - d.amount) < 0.005);
