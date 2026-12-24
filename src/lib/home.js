import { monthExpense, categorySpend, upcomingPayments, financialInsights, accountBalance, isNotSpending } from "./calculations.js";
import { rollUp } from "./categories.js";
import { addDaysISO, addMonthsISO, todayISO, thisMonthKey, daysBetween, generateOccurrences, fmtNum } from "./utils.js";
import { cardCycle } from "./statements.js";
import { spendIncludingChildren } from "./categories.js";

/* Figures for the home page: the month card, payday, and the alert strip. */

// The salary: the latest income filed under a "salary" category; else the biggest ordinary
// income of the last 45 days (selling an asset or moving money around isn't one).
export function lastSalary(state, today = todayISO()) {
  const sal = new Set(state.categories.filter((c) => c.type === "income" && /salary|مرتب|راتب/i.test(c.name)).map((c) => c.id));
  const inc = state.transactions.filter((t) => t.type === "income" && t.date <= today);
  const bySal = inc.filter((t) => sal.has(t.categoryId)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (bySal) return bySal;
  return inc.filter((t) => t.date >= addDaysISO(today, -45) && !isNotSpending(state, t.categoryId)).sort((a, b) => b.amount - a.amount)[0] || null;
}

// The next salary is only a guess (a month after the last one, for the same amount).
// Off in Settings → no salary in Coming up, no payday countdown and no payday plan.
export const salaryExpected = (state) => state.meta.extras?.expectSalary !== false;

// Next salary: a recurring item filed under an income category, else a month after the last one.
export function nextPayday(state, today = todayISO()) {
  if (!salaryExpected(state)) return null;
  const incomeCats = new Set(state.categories.filter((c) => c.type === "income").map((c) => c.id));
  let best = null;
  for (const r of state.recurringPayments) {
    if (r.active === false || !incomeCats.has(r.categoryId)) continue;
    const d = generateOccurrences(r, today, addDaysISO(today, 400)).find((x) => x >= today);
    if (d && (!best || d < best)) best = d;
  }
  if (best) return best;
  const sal = lastSalary(state, today);
  const d = sal ? addMonthsISO(sal.date, 1) : null;
  return d && d >= today ? d : null;
}

export function monthPlan(state, fxRates = {}) {
  const budgets = state.budgets.reduce((s, b) => s + (b.amount || 0), 0);
  if (budgets > 0) return { plan: budgets, basis: "budgets" };
  const key = thisMonthKey();
  const prev = [1, 2, 3].map((n) => monthExpense(state, addMonthsISO(`${key}-01`, -n).slice(0, 7), fxRates)).filter((v) => v > 0);
  return prev.length ? { plan: prev.reduce((s, v) => s + v, 0) / prev.length, basis: "average" } : { plan: 0, basis: null };
}

// Commitments = anything you pay on a schedule: recurring payments
// (bills, rent, allowances, subscriptions) and installments.
export function committedCategories(state) {
  const s = new Set();
  for (const r of state.recurringPayments || []) if (r.active !== false && r.categoryId) s.add(r.categoryId);
  for (const i of state.installments || []) if (i.categoryId) s.add(i.categoryId);
  return [...s];
}

// Month card settings: a limit you set yourself, and which categories don't
// count (default = your commitments). Nothing here is estimated.
export function monthCardConfig(state) {
  const c = state.meta?.extras?.monthCard || {};
  return { limit: Number(c.limit) > 0 ? Number(c.limit) : 0, exclude: Array.isArray(c.exclude) ? c.exclude : committedCategories(state), custom: Array.isArray(c.exclude) };
}

// What a month's limit counts: its spending without the categories left out above.
export function flexSpent(state, key, fxRates = {}) {
  const out = new Set(monthCardConfig(state).exclude);
  let spent = 0, skipped = 0;
  for (const [cid, v] of Object.entries(categorySpend(state, key, fxRates))) {
    const c = state.categories.find((x) => x.id === cid);
    if (out.has(cid) || (c?.parentId && out.has(c.parentId))) skipped += v; else spent += v;
  }
  return { spent, skipped };
}

export function monthCard(state, fxRates = {}) {
  const today = todayISO();
  const { spent, skipped } = flexSpent(state, thisMonthKey(), fxRates);
  const plan = monthCardConfig(state).limit;
  const payday = nextPayday(state, today);
  const monthEnd = addDaysISO(addMonthsISO(`${thisMonthKey()}-01`, 1), -1);
  const until = payday && payday <= addDaysISO(today, 40) ? payday : monthEnd;
  const daysLeft = Math.max(1, daysBetween(today, until));
  const left = Math.max(0, plan - spent);
  return { spent, skipped, plan, over: plan > 0 && spent > plan ? spent - plan : 0, pct: plan > 0 ? spent / plan : 0, left, daysLeft, perDay: left / daysLeft, payday, daysToPayday: payday ? daysBetween(today, payday) : null };
}

export function topGroups(state, fxRates = {}, n = 4) {
  const spend = rollUp(state.categories, categorySpend(state, thisMonthKey(), fxRates));
  const total = Object.values(spend).reduce((s, v) => s + v, 0);
  return { total, items: Object.entries(spend).sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([id, v]) => ({ id, v, pct: total ? v / total : 0, cat: state.categories.find((c) => c.id === id) })) };
}

// One strip of the things worth knowing today, most urgent first.
export function homeAlerts(state, fxRates = {}) {
  const today = todayISO();
  const out = [];
  for (const a of state.accounts.filter((x) => x.type === "credit" && x.status === "active")) {
    const cy = cardCycle(state, a.id, state.meta.extras?.cardCycles?.[a.id]);
    if (cy && cy.leftToPay > 0 && daysBetween(today, cy.dueDate) <= 10) out.push({ kind: "card", tone: "red", text: `${a.name}: ${fmtNum(cy.leftToPay)} ${a.currency || state.meta.currency} due ${cy.dueDate.slice(8)}/${cy.dueDate.slice(5, 7)}`, nav: "accounts" });
  }
  for (const u of upcomingPayments(state, 7).slice(0, 3)) {
    const d = daysBetween(today, u.date);
    out.push({ kind: "upcoming", tone: d < 0 ? "red" : "gold", text: `${u.name} · ${fmtNum(u.amount)} ${d < 0 ? "overdue" : d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`}`, ref: u });
  }
  const catSpend = categorySpend(state, thisMonthKey(), fxRates);
  for (const b of state.budgets) {
    const spent = spendIncludingChildren(state.categories, catSpend, b.categoryId);
    const pct = b.amount > 0 ? spent / b.amount : 0;
    if (pct >= 0.8) out.push({ kind: "budget", tone: pct >= 1 ? "red" : "gold", text: `${state.categories.find((c) => c.id === b.categoryId)?.name || "Budget"} budget at ${Math.round(pct * 100)}%`, nav: "budgets" });
  }
  for (const i of financialInsights(state, fxRates).slice(0, 1)) out.push({ kind: "insight", tone: "green", text: i.text, nav: "reports" });
  return out;
}

// The home page: the cards, the things done most, and what's coming up. The rest is
// there to switch on in Edit home.
export const HOME_SECTIONS = [
  { id: "cards", label: "Cards" },
  { id: "quick", label: "Quick actions" },
  { id: "next", label: "Coming up" },
  { id: "recent", label: "Recent activity" },
  { id: "alerts", label: "Alerts strip" },
  { id: "groups", label: "Top 4 categories" },
  { id: "flow", label: "Where the income went (bar)" },
  { id: "tabs", label: "Today · Upcoming · Recent" },
  { id: "household", label: "Home money (shared)", old: true }, // these four are cards in the wallet already
  { id: "hero", label: "Net worth", old: true },
  { id: "month", label: "This month", old: true },
  { id: "tiles", label: "Shortcuts (4 tiles)", old: true },
];
const ON_BY_DEFAULT = new Set(["cards", "quick", "next"]);
export const DEFAULT_LAYOUT = HOME_SECTIONS.map((s) => ({ id: s.id, on: ON_BY_DEFAULT.has(s.id) }));
// extras.homeLayout3: layouts saved for the earlier home pages aren't carried over
export function homeLayout(state) {
  const saved = state.meta.extras?.homeLayout3;
  if (!Array.isArray(saved)) return DEFAULT_LAYOUT;
  const known = saved.filter((s) => HOME_SECTIONS.some((h) => h.id === s.id));
  // a section added later goes right after the one it follows by default
  HOME_SECTIONS.forEach((h, i) => {
    if (known.some((s) => s.id === h.id)) return;
    const after = i > 0 ? known.findIndex((s) => s.id === HOME_SECTIONS[i - 1].id) : -1;
    known.splice(after + 1, 0, { id: h.id, on: ON_BY_DEFAULT.has(h.id) });
  });
  return known;
}
export { accountBalance };
