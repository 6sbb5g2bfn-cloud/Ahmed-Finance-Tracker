import { monthExpense, monthIncome, monthSaved, categorySpend, txInMonth, isNotSpending, txAmountConverted } from "./calculations";
import { rollUp, categoryPath } from "./categories";
import { addMonthsISO, todayISO } from "./utils";
import { dateLocale } from "./i18n";

/* Monthly recap ("Wrapped"): the story cards for one month, from live data.
   Spending follows the same rules as everywhere else (receipt splits, groups
   kept out of spending). */

export const prevMonthKey = (key) => addMonthsISO(`${key}-01`, -1).slice(0, 7);
export const lastMonthKey = () => prevMonthKey(todayISO().slice(0, 7));

export function monthName(key, locale = dateLocale()) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(locale, { month: "long" });
}

export function buildWrapped(state, key, fxRates = {}) {
  const cats = state.categories;
  const name = (id) => cats.find((c) => c.id === id)?.name || "Other";
  const txs = txInMonth(state, key).filter((t) => t.type !== "transfer");
  if (!txs.length) return null;
  const spent = monthExpense(state, key, fxRates);
  const income = monthIncome(state, key, fxRates);
  const saved = monthSaved(state, key, fxRates);
  const prevSpent = monthExpense(state, prevMonthKey(key), fxRates);
  const bySub = categorySpend(state, key, fxRates);
  const byGroup = rollUp(cats, bySub);
  const topGroup = Object.entries(byGroup).sort((a, b) => b[1] - a[1])[0];
  const leaves = Object.entries(bySub).filter(([id]) => cats.find((c) => c.id === id)?.parentId).sort((a, b) => b[1] - a[1]);
  const topSub = leaves[0];
  let biggest = null;
  for (const t of txs) {
    if (t.type !== "expense" || isNotSpending(state, t.categoryId)) continue;
    const v = txAmountConverted(state, t, fxRates);
    if (!biggest || v > biggest.v) biggest = { t, v };
  }
  // most-bought thing on scanned receipts
  const ids = new Set(txs.map((t) => t.id));
  const counts = {};
  for (const it of state.receiptItems || []) {
    if (!ids.has(it.transactionId) || !(it.amount > 0)) continue;
    const k = (it.name || "").trim();
    if (!k) continue;
    counts[k] = (counts[k] || 0) + (Number(it.quantity) || 1);
  }
  const topItem = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  // days with no spending
  const [y, m] = key.split("-").map(Number);
  const days = key === todayISO().slice(0, 7) ? Number(todayISO().slice(8, 10)) : new Date(y, m, 0).getDate();
  const spendDays = new Set(txs.filter((t) => t.type === "expense" && !isNotSpending(state, t.categoryId)).map((t) => t.date));
  const noSpend = Math.max(0, days - spendDays.size);

  const cards = [];
  cards.push({ tone: "teal", kicker: "Your month", value: txs.length, unit: "", text: "transactions logged", title: monthName(key) });
  cards.push({
    tone: "purple", kicker: "You spent", value: spent, unit: state.meta.currency, title: "إجمالي المصاريف",
    text: prevSpent > 0 ? `${spent <= prevSpent ? "↓" : "↑"} ${Math.abs(Math.round((spent / prevSpent - 1) * 100))}% vs ${monthName(prevMonthKey(key))}` : "your first full month",
  });
  if (topGroup) cards.push({ tone: "coral", kicker: "Where most of it went", value: topGroup[1], unit: state.meta.currency, title: name(topGroup[0]),
    text: topSub ? `led by ${name(topSub[0])}` : `${Math.round((topGroup[1] / (spent || 1)) * 100)}% of your spending` });
  if (biggest) cards.push({ tone: "blue", kicker: "Biggest purchase", value: biggest.v, unit: state.meta.currency, title: categoryPath(cats, biggest.t.categoryId),
    text: biggest.t.notes || `on ${biggest.t.date.slice(8)} ${monthName(key)}` });
  if (topItem && topItem[1] > 1) cards.push({ tone: "pink", kicker: "Most bought (from receipts)", value: topItem[1], unit: "×", title: topItem[0], text: "your shopping-list regular" });
  if (noSpend > 0) cards.push({ tone: "amber", kicker: "No-spend days", value: noSpend, unit: "days", title: "أيام من غير مصاريف", text: `out of ${days}` });
  if (saved > 0) cards.push({ tone: "teal", kicker: "Put aside", value: saved, unit: state.meta.currency, title: "ادخار واستثمار", text: income > 0 ? `${Math.round((saved / income) * 100)}% of what came in` : "savings, investments and jamʿiyat" });
  cards.push({ tone: "teal", kicker: "That’s a wrap", end: true, title: "شهر موفق", text: `See you in ${monthName(addMonthsISO(`${key}-01`, 1).slice(0, 7))}` });
  return { key, cards };
}
