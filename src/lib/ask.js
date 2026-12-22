import { categorySpend, categorySaved, monthIncome, accountValue, txAmountConverted, debtRemaining, isNotSpending, txCategoryParts } from "./calculations";
import { categoryPath } from "./categories";
import { monthCardConfig, nextPayday } from "./home";
import { addMonthsISO, addDaysISO, thisMonthKey, todayISO } from "./utils";
import { computePots, potsOn } from "./pots";

/* A compact text picture of the user's money, sent with a question to
   /api/ask so Claude can answer from their own numbers. Amounts are in the
   main currency, rounded. Nothing here leaves the app except with a question. */
export function buildAskContext(state, fxRates = {}) {
  const cur = state.meta.currency;
  const r = (n) => Math.round(n);
  const path = (id) => categoryPath(state.categories, id) || "Uncategorized";
  const lines = [];
  const today = todayISO();
  lines.push(`Today: ${today}. Main currency: ${cur}. Next payday: ${nextPayday(state) || "unknown"}.`);
  const cfg = monthCardConfig(state);
  lines.push(`Monthly limit for flexible spending (spending without commitments): ${cfg.limit ? r(cfg.limit) : "not set"}.`);
  lines.push(`Commitment categories (not counted as flexible): ${cfg.exclude.map(path).join("; ") || "none"}.`);

  lines.push("\nMONTHS (newest first). spending = by category; saved = savings, jamʿiyas and asset installments (not spending).");
  for (let i = 0; i < 6; i++) {
    const key = addMonthsISO(`${thisMonthKey()}-01`, -i).slice(0, 7);
    const spend = Object.entries(categorySpend(state, key, fxRates)).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]);
    const saved = Object.entries(categorySaved(state, key, fxRates)).filter(([, v]) => v >= 1);
    const out = new Set(cfg.exclude);
    const flexTotal = spend.filter(([id]) => { const c = state.categories.find((x) => x.id === id); return !(out.has(id) || (c?.parentId && out.has(c.parentId))); }).reduce((s, x) => s + x[1], 0);
    lines.push(`\n${key}${i === 0 ? " (this month, so far)" : ""}: income ${r(monthIncome(state, key, fxRates))}, spending ${r(spend.reduce((s, x) => s + x[1], 0))} (flexible ${r(flexTotal)}), saved ${r(saved.reduce((s, x) => s + x[1], 0))}`);
    if (spend.length) lines.push("  spending: " + spend.map(([id, v]) => `${path(id)} ${r(v)}`).join("; "));
    if (saved.length) lines.push("  saved: " + saved.map(([id, v]) => `${path(id)} ${r(v)}`).join("; "));
  }

  lines.push("\nACCOUNTS (balance in own currency):");
  for (const a of state.accounts.filter((x) => x.status === "active")) lines.push(`  ${a.name} (${a.type}, ${a.currency || cur}): ${r(accountValue(state, a.id))}`);
  if (potsOn(state)) {
    lines.push(`POTS (what the money is for; parts of the accounts above, in ${cur}):`);
    for (const p of computePots(state, fxRates).list) lines.push(`  ${[].concat(p.name)[0]}: ${r(p.held)}${p.goal > 0 ? ` of ${r(p.goal)}` : ""}${p.by ? ` by ${p.by}` : ""} (${p.items.map((it) => `${[].concat(it.name)[0]} ${r(it.value)} ${it.currency}`).join(", ")})`);
  }
  if ((state.assets || []).length) {
    lines.push("ASSETS (value / cost):");
    for (const a of state.assets) lines.push(`  ${a.name} (${a.type}${a.weightGrams ? `, ${a.weightGrams} g ${a.karat || ""}` : ""}): ${r(a.currentValue)} / ${r(a.costBasis)}`);
  }
  const debts = (state.debts || []).filter((d) => d.status !== "settled" && debtRemaining(d) > 0);
  if (debts.length) {
    lines.push("DEBTS:");
    for (const d of debts) lines.push(`  ${d.direction === "owe" ? "I owe" : "Owed to me by"} ${d.person}: ${r(debtRemaining(d))} ${d.currency || cur}`);
  }
  if ((state.budgets || []).length) lines.push("BUDGETS (monthly): " + state.budgets.map((b) => `${path(b.categoryId)} ${r(b.amount)}`).join("; "));
  const rec = state.recurringPayments.filter((x) => x.active !== false);
  if (rec.length) lines.push("RECURRING: " + rec.map((x) => `${x.name} ${r(x.amount)} ${x.frequency}${x.endDate ? ` until ${x.endDate}` : ""}`).join("; "));

  lines.push("\nTRANSACTIONS, last 60 days (date | amount | type | category | account | notes):");
  const from = addDaysISO(today, -60);
  const txs = state.transactions.filter((t) => t.date >= from).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 350);
  const accName = (id) => state.accounts.find((a) => a.id === id)?.name || "";
  const owedNote = (t) => txCategoryParts(state, t, fxRates).filter((p) => p.owedBy).map((p) => ` [${r(p.amount)} of it is owed back by ${p.owedBy}, not my spending]`).join("");
  for (const t of txs) {
    const kind = t.type === "transfer" ? "transfer" : t.type === "income" ? "income" : isNotSpending(state, t.categoryId) ? "saved" : "spent";
    lines.push(`${t.date} | ${r(txAmountConverted(state, t, fxRates))} | ${kind} | ${t.type === "transfer" ? `${accName(t.accountId)} → ${accName(t.toAccountId)}` : path(t.categoryId)} | ${accName(t.accountId)} | ${(t.notes || "").slice(0, 60)}${owedNote(t)}`);
  }
  return lines.join("\n").slice(0, 60000);
}

export async function askLedger(question, context, history, token) {
  const resp = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ question, context, history }),
  });
  let data = {};
  try { data = await resp.json(); } catch { /* non-JSON */ }
  if (!resp.ok) throw new Error(data.error || `Couldn't get an answer (${resp.status})`);
  return data; // { answer, chart?: { title, labels, values } }
}
