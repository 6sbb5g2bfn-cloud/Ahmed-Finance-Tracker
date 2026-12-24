import { L } from "./i18n";

/* What it cost to pay or move money. The fee is an expense of its own on the account the money left, so
   every balance and report already counts it; `feeFor` ties it to the payment or transfer it was for:
   edit or delete that, and its fee follows. */

const AUTO = /^(Transfer fee to |Fee for |رسوم تحويل لـ |رسوم دفع )/;
const SAID = /transfer fee|instapay fee|رسوم (ال)?تحويل/i; // the ones written by hand before this
const OTHER = /^(أخرى|اخرى|other|others|misc|miscellaneous)$/i;
const nameOf = (state, id) => state.accounts.find((a) => a.id === id)?.name || "";
const newest = (list) => list.reduce((a, b) => (!a || b.date > a.date ? b : a), null);

export const feeOf = (state, id) => (id && state.transactions.find((x) => x.feeFor === id && x.type === "expense")) || null;

// InstaPay's own price since April 2025: 0.1% of the amount, never under 0.50 or over 20 pounds.
export const instaFee = (amount) => (amount > 0 ? Math.round(Math.min(20, Math.max(0.5, amount * 0.001)) * 100) / 100 : 0);
const inPounds = (account, main) => !!account && (account.currency || main) === "EGP";
// Out of an Egyptian bank account or wallet, to anything but cash in your hand.
export const paysByInsta = (from, to, main) => inPounds(from, main) && (from.type === "bank" || from.type === "wallet") && (!to || (inPounds(to, main) && to.type !== "cash"));

// The last one paid between the same two accounts, or on a payment from this one.
export function lastFee(state, from, to) {
  if (!from) return 0;
  const moves = new Set(state.transactions.filter((x) => x.accountId === from && !x.feeFor && (to ? x.type === "transfer" && x.toAccountId === to : x.type === "expense")).map((x) => x.id));
  return newest(state.transactions.filter((x) => x.type === "expense" && moves.has(x.feeFor)))?.amount || 0;
}

// Where you put the last one, or "Other".
export function feeCategory(state) {
  const has = new Set(state.categories.map((c) => c.id));
  const last = newest(state.transactions.filter((x) => x.type === "expense" && has.has(x.categoryId) && (x.feeFor || SAID.test(x.notes || ""))));
  return last?.categoryId || state.categories.find((c) => c.type === "expense" && OTHER.test(c.name.trim()))?.id || null;
}

// The figure to offer in one tap: InstaPay's fee where it applies (it follows the amount), or the last one.
export function feeHint(state, from, to, amount) {
  if (paysByInsta(from, to, state.meta.currency)) return { follow: true, quick: { label: L("InstaPay, ", "انستا باي، "), value: instaFee(amount) } };
  const last = from ? lastFee(state, from.id, to?.id) : 0;
  return { follow: false, quick: last > 0 ? { label: L("Like last time, ", "زي آخر مرة، "), value: last } : null };
}

// The fee's own entry, for a payment or transfer about to be saved. `was` is the one it already had.
export function feeEntry(state, tx, was) {
  const what = (tx.notes || "").replace(/^(→|Payment to)\s*/, "").replace(/\s*\((SMS|recurring|installment payment)\).*$/, "").trim() || state.categories.find((c) => c.id === tx.categoryId)?.name || L("a payment", "مصروف");
  const notes = tx.type === "transfer" ? L("Transfer fee to ", "رسوم تحويل لـ ") + nameOf(state, tx.toAccountId) : L("Fee for ", "رسوم دفع ") + what.slice(0, 80);
  return {
    ...(was || { type: "expense", toAccountId: null, categoryId: feeCategory(state) }),
    amount: tx.fee, accountId: tx.accountId, date: tx.date, notes: !was || AUTO.test(was.notes || "") ? notes : was.notes,
  };
}

// New entries, each one that cost something followed by its fee.
export const withFees = (state, list) => list.flatMap((tx) => {
  if (tx.type === "income" || tx.feeFor || !(tx.fee > 0)) return [tx];
  const newId = crypto.randomUUID();
  return [{ ...tx, newId }, { ...feeEntry(state, tx), feeFor: newId }];
});
