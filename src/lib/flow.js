import { categorySpend, categorySaved, monthIncome, txInMonth, isNotSpending, txAmountConverted } from "./calculations";
import { monthCardConfig } from "./home";
import { rollUp } from "./categories";
import { addMonthsISO, thisMonthKey } from "./utils";

/* Where a month's income went: installments & savings, fixed commitments,
   flexible spending, and what was left (or what came from your balance). */

export const FLOW_COLORS = { inst: "#6E5BD6", fixed: "#3B82B0", flex: "#E08A3C", left: "#2E9E78", deficit: "#C2364F", income: "#1B1D2A" };

const catName = (state, id) => state.categories.find((c) => c.id === id)?.name || "Other";

// Spending split into commitments (fixed) and the rest (flexible), using the
// month card's commitments list.
export function splitSpending(state, key, fxRates = {}) {
  const cfg = monthCardConfig(state);
  const out = new Set(cfg.exclude);
  const fixed = {}, flex = {};
  for (const [cid, v] of Object.entries(categorySpend(state, key, fxRates))) {
    const c = state.categories.find((x) => x.id === cid);
    (out.has(cid) || (c?.parentId && out.has(c.parentId)) ? fixed : flex)[cid] = v;
  }
  return { fixed, flex, limit: cfg.limit };
}

const sum = (m) => Object.values(m).reduce((s, v) => s + v, 0);
function topItems(state, map, n) {
  const rows = Object.entries(map).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, n).map(([id, v]) => ({ id, name: catName(state, id), v }));
  const rest = rows.slice(n).reduce((s, [, v]) => s + v, 0);
  if (rest > 0.5) top.push({ id: "other", name: "Other", v: rest });
  return top;
}

export function salaryFlow(state, key, fxRates = {}) {
  const income = monthIncome(state, key, fxRates);
  const saved = categorySaved(state, key, fxRates);
  const { fixed, flex } = splitSpending(state, key, fxRates);
  const groups = [
    { id: "inst", name: "Installments & savings", c: FLOW_COLORS.inst, v: sum(saved), items: topItems(state, saved, 4) },
    { id: "fixed", name: "Fixed", c: FLOW_COLORS.fixed, v: sum(fixed), items: topItems(state, fixed, 3) },
    { id: "flex", name: "Flexible", c: FLOW_COLORS.flex, v: sum(flex), items: topItems(state, rollUp(state.categories, flex), 4) },
  ].filter((g) => g.v > 0.5);
  const outTotal = groups.reduce((s, g) => s + g.v, 0);
  const left = income - outTotal;
  if (left > 0.5) groups.push({ id: "left", name: "Left over", c: FLOW_COLORS.left, v: left, items: [{ id: "left", name: "Left over", v: left }] });
  const sources = [{ id: "income", name: "Income", v: income, c: FLOW_COLORS.income }];
  if (left < -0.5) sources.push({ id: "deficit", name: "From your balance", v: -left, c: FLOW_COLORS.deficit });
  return { key, income, outTotal, left, groups, sources, total: Math.max(income, outTotal) };
}

// The month to show by default: this month once the salary is in, else last month.
export function defaultFlowMonth(state, fxRates = {}) {
  const k = thisMonthKey();
  return monthIncome(state, k, fxRates) > 0 ? k : addMonthsISO(`${k}-01`, -1).slice(0, 7);
}

// Spending per day of a month (savings & installments not included).
export function dailySpending(state, key, fxRates = {}) {
  const days = {};
  for (const t of txInMonth(state, key)) {
    if (t.type !== "expense" || isNotSpending(state, t.categoryId)) continue;
    const d = Number(t.date.slice(8, 10));
    (days[d] = days[d] || { total: 0, items: [] });
    const v = txAmountConverted(state, t, fxRates);
    days[d].total += v; days[d].items.push({ tx: t, v });
  }
  return days;
}

// Figures for closing a month.
export function monthReview(state, key, fxRates = {}) {
  const { flex, limit } = splitSpending(state, key, fxRates);
  const flexSpent = sum(flex);
  const savedTotal = sum(categorySaved(state, key, fxRates));
  const income = monthIncome(state, key, fxRates);
  const groups = Object.entries(rollUp(state.categories, flex)).sort((a, b) => b[1] - a[1]);
  const top = groups[0] ? { name: catName(state, groups[0][0]), v: groups[0][1], share: flexSpent > 0 ? groups[0][1] / flexSpent : 0 } : null;
  let streak = 0;
  if (limit > 0) {
    for (let i = 0; i < 12; i++) {
      const k = addMonthsISO(`${key}-01`, -i).slice(0, 7);
      const f = sum(splitSpending(state, k, fxRates).flex);
      if (f > 0 && f <= limit) streak++; else break;
    }
  }
  const spentAll = flexSpent + sum(splitSpending(state, key, fxRates).fixed) + savedTotal;
  return { key, flexSpent, limit, underLimit: limit > 0 ? flexSpent <= limit : null, savedTotal, income, net: income - spentAll, top, streak };
}
