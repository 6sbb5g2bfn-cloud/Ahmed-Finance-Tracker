import { every } from "./_rows.js";
import { fetchRate } from "./_rates.js";
import { mapAccount, mapAsset, mapBudget, mapCategory, mapDebt, mapInstallment, mapReceiptItem, mapRecurring, mapTransaction } from "../src/lib/rows.js";

/* One person's numbers on the server, in the shape the app itself uses, so the notifications and
   the widget say exactly what the app says. */

const kept = {}; // a rate is good for three hours
async function rateOf(from, to) {
  const k = from + to, had = kept[k];
  if (had && Date.now() - had.at < 3 * 36e5) return had.rate;
  const rate = await fetchRate(from, to).catch(() => null);
  if (rate) kept[k] = { rate, at: Date.now() };
  return rate || had?.rate || null;
}

// `row` is their user_settings row: user_id, currency, fx_overrides, extras (and emergency_fund for the widget).
export async function loadState(supabase, row) {
  const id = row.user_id, from = (t) => supabase.from(t).select("*").eq("user_id", id);
  const all = (t) => every((o) => supabase.from(t).select("*", o).eq("user_id", id).order("id"));
  const [acc, cat, tx, rec, ins, deb, bud, ass, items] = await Promise.all([from("accounts"), from("categories"), all("transactions"), from("recurring_payments"), from("installments"), from("debts"), from("budgets"), from("assets"), all("receipt_items")]);
  for (const r of [acc, cat, tx, rec, ins, deb, bud, ass, items]) if (r.error) throw new Error(r.error.message);
  const main = row.currency || "EGP";
  const state = {
    meta: { currency: main, extras: row.extras || {}, emergencyFund: row.emergency_fund || null, fxOverrides: row.fx_overrides || {} },
    accounts: acc.data.map(mapAccount), categories: cat.data.map(mapCategory), transactions: tx.data.map(mapTransaction), recurringPayments: rec.data.map(mapRecurring),
    installments: ins.data.map(mapInstallment), debts: deb.data.map(mapDebt), budgets: bud.data.map(mapBudget), assets: ass.data.map(mapAsset), receiptItems: items.data.map(mapReceiptItem), savingsGoals: [],
  };
  const fx = {};
  await Promise.all([...new Set(state.accounts.filter((a) => a.status === "active" && a.currency && a.currency !== main).map((a) => a.currency))].map(async (cur) => {
    const typed = Number(row.fx_overrides?.[cur]), rate = typed > 0 ? typed : await rateOf(cur, main);
    if (rate) fx[cur] = rate;
  }));
  return { state, fx, main, rateOf };
}

/* Runs `work` with today being the day where they are: after midnight in Riyadh it's still yesterday
   on the server. `work` must not wait for anything, so two people's days can't mix. */
export function onTheirDay(tz, work) {
  const was = process.env.TZ;
  let ok = tz || "Asia/Riyadh";
  try { new Date().toLocaleDateString("en-CA", { timeZone: ok }); } catch { ok = "Asia/Riyadh"; }
  process.env.TZ = ok;
  try { return work(); } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
}
