import { generateOccurrences, todayISO } from "./utils.js";

/* What a savings circle (jamʿiya) gives back, and when. Paying into it is a bill like any other; its
   payouts are kept in extras.circles = { [billId]: [{ id, date, amount, got }] }. One circle can have
   more than one (two shares of it, or a turn split in half). `got` is the income it was recorded as:
   delete that income and the payout is waiting again. */

const CIRCLE = /جمعي[ةه]|جمعيات|jam.{0,3}iy|gam.{0,2}[ei]y|savings circle/i;

export function payoutsOf(state, billId) {
  const list = state.meta?.extras?.circles?.[billId];
  return (Array.isArray(list) ? list : []).filter((p) => p?.date && Number(p.amount) > 0)
    .map((p) => ({ ...p, amount: Number(p.amount), in: !!p.got && state.transactions.some((t) => t.id === p.got) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
// Looks like one by its name or its category, or already has a payout.
export function isCircle(state, bill) {
  if (!bill) return false;
  return payoutsOf(state, bill.id).length > 0 || CIRCLE.test(bill.name || "") || CIRCLE.test(state.categories.find((c) => c.id === bill.categoryId)?.name || "");
}
// Everything you put in it from the first payment to the last, when it has a last one.
export function paidInAll(bill) {
  if (!bill.endDate || !(bill.amount > 0) || !bill.startDate) return null;
  const times = generateOccurrences(bill, bill.startDate, bill.endDate).length;
  return times ? { times, sum: Math.round(times * bill.amount * 100) / 100 } : null;
}
// Still to come, soonest first: [{ bill, payout, cur }]. One whose day has passed stays until it's recorded.
export function payoutsAhead(state) {
  const curOf = (id) => state.accounts.find((a) => a.id === id)?.currency || state.meta.currency;
  return (state.recurringPayments || []).filter((r) => r.active !== false)
    .flatMap((bill) => payoutsOf(state, bill.id).filter((p) => !p.in).map((payout) => ({ bill, payout, cur: curOf(bill.accountId) })))
    .sort((a, b) => (a.payout.date < b.payout.date ? -1 : a.payout.date > b.payout.date ? 1 : 0));
}
// What it will have given you by a day. A payout whose day passed without being recorded isn't counted on.
export function receivedBy(state, billId, day, today = todayISO()) {
  const list = payoutsOf(state, billId), had = list.filter((p) => p.date <= day && (p.in || p.date >= today));
  return { any: list.length > 0, all: list.length > 0 && had.length === list.length, sum: had.reduce((s, p) => s + p.amount, 0) };
}
