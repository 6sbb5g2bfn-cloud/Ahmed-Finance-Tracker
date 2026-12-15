import { addMonthsISO, todayISO } from "./utils";
import { monthIncome, categorySpend, categorySaved, txInMonth, txAmountConverted, isNotSpending, totalBalance, totalAssetsValue, monthUpcomingRecurring, investGainTotal, debtRemaining } from "./calculations";
import { rollUp, categoryPath, categoryHue } from "./categories";
import { splitSpending, salaryFlow, dailySpending } from "./flow";
import { emergencyConfig, fundBalance } from "./emergency";
import { brandOf } from "./brands";
import { freedomTimeline } from "./plan";
import { dateLocale } from "./i18n";

/* Everything the monthly report shows, for one month. Main currency throughout. */

const sum = (m) => Object.values(m).reduce((s, v) => s + v, 0);
const shift = (key, n) => addMonthsISO(`${key}-01`, n).slice(0, 7);
const nameOf = (state, id) => state.categories.find((c) => c.id === id)?.name || "Other";
const iso = (x) => `\u2068${x}\u2069`; // keeps Arabic names from flipping an English sentence

function monthTotals(state, key, fx) {
  const { fixed, flex } = splitSpending(state, key, fx);
  const income = monthIncome(state, key, fx);
  const saved = sum(categorySaved(state, key, fx));
  const f = sum(fixed), x = sum(flex);
  return { key, income, fixed: f, flex: x, saved, spent: f + x, net: income - f - x - saved };
}

export function monthReport(state, key, fxRates = {}) {
  const fx = fxRates;
  const cur = monthTotals(state, key, fx);
  const prev = monthTotals(state, shift(key, -1), fx);
  const last3 = [1, 2, 3].map((i) => monthTotals(state, shift(key, -i), fx)).filter((m) => m.income > 0 || m.spent > 0);
  const avg = (f) => (last3.length ? last3.reduce((s, m) => s + m[f], 0) / last3.length : 0);
  const trend = [-5, -4, -3, -2, -1, 0].map((i) => monthTotals(state, shift(key, i), fx));
  while (trend.length > 1 && trend[0].income === 0 && trend[0].spent === 0) trend.shift();

  // spending by group, with last month and the 3-month average
  const groupsOf = (k) => rollUp(state.categories, categorySpend(state, k, fx));
  const g = groupsOf(key), gp = groupsOf(shift(key, -1));
  const g3 = {}, n3 = Math.max(1, last3.length);
  for (const mm of last3) for (const [id, v] of Object.entries(groupsOf(mm.key))) g3[id] = (g3[id] || 0) + v / n3;
  const groups = Object.entries(g).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({
    id, name: nameOf(state, id), v, prev: gp[id] || 0, avg3: g3[id] || 0, color: categoryHue(state.categories, id),
    top: Object.entries(categorySpend(state, key, fx)).filter(([cid]) => cid !== id && state.categories.find((c) => c.id === cid)?.parentId === id).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([cid, cv]) => ({ name: nameOf(state, cid), v: cv })),
  }));

  // limit: when (if ever) the flexible spending crossed it
  const { flex, limit } = splitSpending(state, key, fx);
  const flexSpent = sum(flex);
  const days = dailySpending(state, key, fx);
  const [y, m] = key.split("-").map(Number);
  const nDays = new Date(y, m, 0).getDate();
  const isNow = key === todayISO().slice(0, 7);
  const lastDay = isNow ? Number(todayISO().slice(8, 10)) : nDays;
  let crossed = null;
  if (limit > 0) {
    const flexIds = new Set(Object.keys(flex));
    let run = 0;
    for (let d = 1; d <= nDays && !crossed; d++) {
      for (const it of days[d]?.items || []) if (flexIds.has(it.tx.categoryId)) run += it.v;
      if (run > limit) crossed = d;
    }
  }
  const noSpendDays = Array.from({ length: lastDay }, (_, i) => i + 1).filter((d) => !days[d]).length;
  const bigDay = Object.entries(days).sort((a, b) => b[1].total - a[1].total)[0];

  // biggest single payments and the shops you used most
  const txs = txInMonth(state, key).filter((t) => t.type === "expense" && !isNotSpending(state, t.categoryId));
  const biggest = txs.map((t) => ({ t, v: txAmountConverted(state, t, fx) })).sort((a, b) => b.v - a.v).slice(0, 6)
    .map(({ t, v }) => ({ id: t.id, date: t.date, v, cat: categoryPath(state.categories, t.categoryId) || "Uncategorized", note: t.notes || "", brand: brandOf(t) }));
  const shops = {};
  for (const t of txs) { const b = brandOf(t); if (!b) continue; (shops[b.id] = shops[b.id] || { brand: b, v: 0, n: 0 }); shops[b.id].v += txAmountConverted(state, t, fx); shops[b.id].n++; }
  const topShops = Object.values(shops).sort((a, b) => b.v - a.v).slice(0, 5);

  // where you stand (today's figures)
  const cash = totalBalance(state, fx), assets = totalAssetsValue(state, fx);
  const debts = (state.debts || []).filter((d) => d.status !== "closed" && d.direction === "owe").reduce((s, d) => s + debtRemaining(d), 0);
  const ef = emergencyConfig(state), efHave = fundBalance(state, fx, ef);

  // next month's commitments
  const nk = shift(key, 1);
  const nextDue = monthUpcomingRecurring(state, nk).filter((r) => state.categories.find((c) => c.id === r.categoryId)?.type !== "income").map((r) => {
    const acc = state.accounts.find((a) => a.id === r.ref.accountId); const c = acc?.currency || state.meta.currency;
    return { name: r.name, date: r.date, v: c === state.meta.currency ? r.amount : r.amount * (fx[c] || 1) };
  }).sort((a, b) => (a.date < b.date ? -1 : 1));
  const free = freedomTimeline(state, fx);
  const nextFree = free.items.find((i) => i.endKey >= nk) || null;

  // a few plain sentences
  const notes = [];
  if (cur.income > 0) {
    const kept = cur.income - cur.spent;
    notes.push(kept >= 0 ? `You kept ${pct(kept / cur.income)} of the income after living costs.` : `Living costs were ${fmt(-kept)} more than the income.`);
  }
  if (limit > 0) notes.push(flexSpent <= limit ? `Flexible spending stayed under the ${fmt(limit)} limit, with ${fmt(limit - flexSpent)} to spare.` : `Flexible spending passed the ${fmt(limit)} limit${crossed ? ` on day ${crossed}` : ""}, by ${fmt(flexSpent - limit)}.`);
  const jump = groups.filter((x) => x.avg3 > 1000 && x.v > x.avg3 * 1.25).sort((a, b) => (b.v - b.avg3) - (a.v - a.avg3))[0];
  if (jump) notes.push(`${iso(jump.name)} was ${pct(jump.v / jump.avg3 - 1)} above your 3-month average (${fmt(jump.v)} vs ${fmt(jump.avg3)}).`);
  const drop = groups.filter((x) => x.avg3 > 1000 && x.v < x.avg3 * 0.8).sort((a, b) => (b.avg3 - b.v) - (a.avg3 - a.v))[0];
  if (drop) notes.push(`${iso(drop.name)} came down ${pct(1 - drop.v / drop.avg3)} from your average.`);
  if (noSpendDays >= 3) notes.push(`${noSpendDays} days with no spending at all.`);
  if (nextFree) notes.push(`${iso(nextFree.name)} ends ${monthName(nextFree.endKey)}, freeing about ${fmt(nextFree.monthly)} a month.`);

  return {
    key, cur, prev, avg: { spent: avg("spent"), flex: avg("flex"), income: avg("income") }, trend, groups,
    flow: salaryFlow(state, key, fx), days, nDays, lastDay, limit, flexSpent, crossed, noSpendDays, bigDay: bigDay ? { day: Number(bigDay[0]), v: bigDay[1].total } : null,
    biggest, topShops,
    stand: { cash, assets, debts, net: cash + assets - debts, invest: investGainTotal(state, fx), ef: { have: efHave, target: ef.target || 0, essential: ef.essentialMonthly || 0 } },
    nextDue, nextDueTotal: nextDue.reduce((s, r) => s + r.v, 0), nextKey: nk, free, notes, currency: state.meta.currency,
  };
}

const fmt = (n) => Math.round(n).toLocaleString("en-US");
const pct = (x) => `${Math.round(x * 100)}%`;
export const monthName = (key, long = true) => new Date(`${key}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: long ? "long" : "short", year: "numeric" });
