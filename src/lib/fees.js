import { L } from "./i18n";

/* What a transfer cost. The fee is an expense of its own on the account the money left, so every
   balance and report already counts it; `feeFor` ties it to its transfer: edit or delete the
   transfer, and its fee follows. */

const AUTO = /^(Transfer fee to |رسوم تحويل لـ )/;
const SAID = /transfer fee|instapay fee|رسوم (ال)?تحويل/i; // the ones written by hand before this
const OTHER = /^(أخرى|اخرى|other|others|misc|miscellaneous)$/i;
const nameOf = (state, id) => state.accounts.find((a) => a.id === id)?.name || "";
const newest = (list) => list.reduce((a, b) => (!a || b.date > a.date ? b : a), null);

export const feeOf = (state, id) => (id && state.transactions.find((x) => x.feeFor === id && x.type === "expense")) || null;

// The last one paid between the same two accounts.
export function lastFee(state, from, to) {
  if (!from || !to) return 0;
  const moves = new Set(state.transactions.filter((x) => x.type === "transfer" && x.accountId === from && x.toAccountId === to).map((x) => x.id));
  return newest(state.transactions.filter((x) => x.type === "expense" && moves.has(x.feeFor)))?.amount || 0;
}

// Where you put the last one, or "Other".
export function feeCategory(state) {
  const has = new Set(state.categories.map((c) => c.id));
  const last = newest(state.transactions.filter((x) => x.type === "expense" && has.has(x.categoryId) && (x.feeFor || SAID.test(x.notes || ""))));
  return last?.categoryId || state.categories.find((c) => c.type === "expense" && OTHER.test(c.name.trim()))?.id || null;
}

// The fee's own entry, for a transfer about to be saved. `was` is the one it already had.
export function feeEntry(state, tx, was) {
  const notes = L("Transfer fee to ", "رسوم تحويل لـ ") + nameOf(state, tx.toAccountId);
  return {
    ...(was || { type: "expense", toAccountId: null, categoryId: feeCategory(state) }),
    amount: tx.fee, accountId: tx.accountId, date: tx.date, notes: !was || AUTO.test(was.notes || "") ? notes : was.notes,
  };
}

// New entries, each transfer that cost something followed by its fee.
export const withFees = (state, list) => list.flatMap((tx) => {
  if (tx.type !== "transfer" || !(tx.fee > 0)) return [tx];
  const newId = crypto.randomUUID();
  return [{ ...tx, newId }, { ...feeEntry(state, tx), feeFor: newId }];
});
