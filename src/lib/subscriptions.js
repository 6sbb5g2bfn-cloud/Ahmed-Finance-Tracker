import { brandOf } from "./brands";
import { txAmountConverted } from "./calculations";
import { addDaysISO, addMonthsISO, todayISO } from "./utils";

/* Subscriptions radar: payments to the same place, for about the same amount,
   in at least 3 of the last 6 months. */
const keyOf = (t) => {
  const b = brandOf(t);
  if (b) return { key: "b:" + b.id, name: b.name, brand: b };
  const n = (t.notes || "").replace(/\((SMS|recurring)\)/gi, "").replace(/[\d.,]+/g, "").trim().toLowerCase();
  return n.length >= 3 ? { key: "n:" + n, name: (t.notes || "").replace(/\((SMS|recurring)\)/gi, "").trim().slice(0, 30) } : null;
};
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export function findSubscriptions(state, fxRates = {}) {
  const since = addDaysISO(todayISO(), -190);
  const groups = {};
  for (const t of state.transactions) {
    if (t.type !== "expense" || t.date < since || /\(recurring\)/i.test(t.notes || "")) continue;
    const k = keyOf(t);
    if (!k) continue;
    (groups[k.key] = groups[k.key] || { ...k, txs: [] }).txs.push(t);
  }
  const out = [];
  for (const g of Object.values(groups)) {
    // same place, about the same amount (within 5%) — e.g. Claude 85.57 / 85.61
    const clusters = [];
    for (const t of g.txs.slice().sort((a, b) => a.amount - b.amount)) {
      const c = clusters.find((x) => Math.abs(t.amount - x.ref) <= x.ref * 0.05);
      if (c) c.txs.push(t); else clusters.push({ ref: t.amount, txs: [t] });
    }
    for (const c of clusters) {
      const months = [...new Set(c.txs.map((t) => t.date.slice(0, 7)))];
      if (months.length < 2 || c.txs.length > months.length + 1) continue;
      const amts = c.txs.map((t) => t.amount), med = median(amts);
      if (months.length === 2 && amts.some((v) => Math.abs(v - med) > med * 0.03)) continue;
      const last = c.txs.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      const monthly = txAmountConverted(state, { ...last, amount: med }, fxRates);
      const tracked = state.recurringPayments.some((r) => r.active !== false && (r.name || "").toLowerCase().includes(g.name.toLowerCase().slice(0, 6)));
      out.push({ key: g.key + ":" + Math.round(med), name: g.name, brand: g.brand || null, amount: med, monthly, currency: state.accounts.find((a) => a.id === last.accountId)?.currency || state.meta.currency,
        months: months.length, last, next: addMonthsISO(last.date, 1), tracked });
    }
  }
  return out.sort((a, b) => b.monthly - a.monthly);
}
