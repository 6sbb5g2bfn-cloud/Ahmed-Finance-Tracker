import { accessToken } from "./db";
import { L } from "./i18n";

/* Bank messages: what api/quick-add.js keeps in extras.bank ({ at, seen: [{ id, at, d }], said }),
   and what you do about it here: extras.bankRead (when you last looked), extras.bankCards (which card
   is which account, from your corrections). */

const bankOf = (state) => state.meta.extras?.bank || {};
export const fromBank = (tx) => /\(SMS\)$/.test(tx?.notes || "");
export const plainNote = (tx) => (tx.notes || "").replace(/\s*\((SMS|recurring)\)$/, "");
export const lastMessage = (state) => bankOf(state).at || "";

// The entries messages made (or were matched with), newest first.
export function madeByBank(state) {
  const byId = new Map(state.transactions.map((x) => [x.id, x])), had = new Set();
  return [...(bankOf(state).seen || [])].reverse().filter((s) => s.id && byId.has(s.id) && !had.has(s.id) && had.add(s.id)).map((s) => ({ tx: byId.get(s.id), at: s.at }));
}
export const newFromBank = (state) => { const read = state.meta.extras?.bankRead || ""; return madeByBank(state).filter((x) => x.at > read); };

// The balance the bank wrote in its last message about an account, if it's newer than your last match.
export function bankSaid(state, accId) {
  const s = bankOf(state).said?.[accId], matched = state.meta.extras?.matched?.[accId] || "";
  return s && s.at.slice(0, 10) >= matched ? s : null;
}

// You moved an entry to another account: from now on that card means that account.
export function learnCard(state, before, after) {
  const d = before.accountId !== after.accountId && (bankOf(state).seen || []).find((s) => s.id === after.id)?.d;
  return d ? { bankCards: { ...(state.meta.extras?.bankCards || {}), [d]: after.accountId } } : null;
}

// The same payment already came in from the bank: typing it again would count it twice.
export const alreadyFromBank = (state, d) => state.transactions.find((x) => fromBank(x) && x.type === d.type && x.accountId === d.accountId && Math.abs(x.amount - d.amount) < 0.005 && Math.abs(new Date(x.date) - new Date(d.date)) <= 864e5);

// How a message would be saved. Nothing is saved.
export async function tryMessage(text) {
  const resp = await fetch("/api/quick-add", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken()}` }, body: JSON.stringify({ text, try: true }) });
  let r = {};
  try { r = await resp.json(); } catch { /* an error page */ }
  if (!r.ok) throw new Error(r.message || L("Couldn’t read it right now. Try again in a minute.", "ماقدرتش أقراها دلوقتي. جرّب كمان دقيقة."));
  return r;
}
