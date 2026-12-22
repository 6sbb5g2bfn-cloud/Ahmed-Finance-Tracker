import { accountBalance, isInvestAccount, isYieldAccount } from "./calculations";
import { addDaysISO, todayISO } from "./utils";

/* Match my balances: what each account really shows, against what the app says. */
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Which accounts to go through: the ones with money in them or used in the last two weeks, then
// the rest. Investments are left out (their value is updated on their own page).
export function matchAccounts(state) {
  const since = addDaysISO(todayISO(), -14), used = new Set();
  for (const x of state.transactions) if (x.date >= since) { used.add(x.accountId); used.add(x.toAccountId); }
  const list = state.accounts.filter((a) => a.status === "active" && !isInvestAccount(state, a.id)).map((a) => ({ acc: a, bal: r2(accountBalance(state, a.id)) }));
  const full = (x) => Math.abs(x.bal) >= 0.5, live = (x) => full(x) || (x.acc.type !== "savings" && used.has(x.acc.id));
  return { main: list.filter(live).sort((a, b) => full(b) - full(a)), rest: list.filter((x) => !live(x)) };
}

// typed: what it shows (a card's or an overdrawn account's is what's owed, so it counts below zero).
export function gapOf(state, { acc, bal }, typed, owes) {
  const v = parseFloat(String(typed ?? "").replace(/,/g, ""));
  if (!Number.isFinite(v)) return null;
  const real = owes ? -v : v;
  let diff = r2(real - bal);
  if (Number.isInteger(v) && Math.abs(diff) < 1 && Math.round(Math.abs(bal)) === v) diff = 0; // typed without the piasters
  if (Math.abs(diff) < 0.005) diff = 0;
  return { diff, back: diff > 0 && isYieldAccount(state, acc.id) }; // money that grew by itself is a return
}

// Where corrections go: the category you already use for them, a sub-category before its group.
export function adjustCategory(state, type) {
  const list = state.categories.filter((c) => c.type === type && /تسوي|فروق|adjust|correction/i.test(c.name)), uses = {};
  for (const x of state.transactions) if (x.categoryId) uses[x.categoryId] = (uses[x.categoryId] || 0) + 1;
  return list.sort((a, b) => (uses[b.id] || 0) - (uses[a.id] || 0) || (b.parentId ? 1 : 0) - (a.parentId ? 1 : 0))[0] || null;
}
