import { monthIncome, monthSaved, categorySpend, debtRemaining } from "./calculations";
import { spendIncludingChildren } from "./categories";
import { emergencyConfig, isEmergencyConfigured, fundBalance } from "./emergency";
import { addDaysISO, addMonthsISO, todayISO } from "./utils";
import { zakatConfig } from "./zakat";

/* Logging streak and badges, all worked out from the data you already have. */

export function streaks(state, today = todayISO()) {
  const days = new Set(state.transactions.map((t) => t.date));
  let cur = 0;
  let d = days.has(today) ? today : addDaysISO(today, -1); // today not logged yet doesn't break it
  while (days.has(d)) { cur++; d = addDaysISO(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const x of [...days].filter((x) => x <= today).sort()) {
    run = prev && addDaysISO(prev, 1) === x ? run + 1 : 1;
    best = Math.max(best, run); prev = x;
  }
  return { current: cur, best: Math.max(best, cur), loggedToday: days.has(today) };
}

export function achievements(state, fxRates = {}) {
  const txCount = state.transactions.length;
  const receipts = state.transactions.filter((t) => t.receiptPath).length;
  const st = streaks(state);
  const lastMonth = addMonthsISO(`${todayISO().slice(0, 7)}-01`, -1).slice(0, 7);
  const lmSpend = categorySpend(state, lastMonth, fxRates);
  const budgets = state.budgets || [];
  const underBudget = budgets.length > 0 && Object.keys(lmSpend).length > 0
    && budgets.every((b) => spendIncludingChildren(state.categories, lmSpend, b.categoryId) <= b.amount);
  const inc = monthIncome(state, lastMonth, fxRates), saved = monthSaved(state, lastMonth, fxRates);
  const efCfg = emergencyConfig(state);
  const efPct = isEmergencyConfigured(state) && efCfg.target > 0 ? fundBalance(state, fxRates, efCfg) / efCfg.target : 0;
  const zk = zakatConfig(state);
  const zakatPaid = Object.values(zk.paid || {}).some((p) => p && (p.done || p.amount));
  const debtsCleared = (state.debts || []).filter((d) => d.payments?.length && debtRemaining(d) <= 0).length;
  const P = (n, of) => Math.min(1, n / of);
  return [
    { id: "first10", icon: "Sparkles", title: "First steps", text: "Log 10 transactions", progress: P(txCount, 10) },
    { id: "tx100", icon: "Receipt", title: "Century", text: "Log 100 transactions", progress: P(txCount, 100) },
    { id: "tx1000", icon: "Trophy", title: "Record keeper", text: "Log 1,000 transactions", progress: P(txCount, 1000) },
    { id: "streak7", icon: "Flame", title: "On a roll", text: "Log something 7 days in a row", progress: P(st.best, 7) },
    { id: "streak30", icon: "Flame", title: "Habit formed", text: "Log something 30 days in a row", progress: P(st.best, 30) },
    { id: "receipts10", icon: "ScanLine", title: "Receipt reader", text: "Scan 10 receipts", progress: P(receipts, 10) },
    { id: "underbudget", icon: "Target", title: "Under budget", text: "Finish a month within every budget", progress: underBudget ? 1 : 0 },
    { id: "saver20", icon: "PiggyBank", title: "Saver", text: "Put aside 20% of a month's income", progress: inc > 0 ? P(saved / inc, 0.2) : 0 },
    { id: "ef50", icon: "Shield", title: "Halfway safe", text: "Emergency fund at 50%", progress: P(efPct, 0.5) },
    { id: "ef100", icon: "ShieldCheck", title: "Fully covered", text: "Emergency fund at 100%", progress: P(efPct, 1) },
    { id: "zakat", icon: "Moon", title: "Purified", text: "Pay your zakat", progress: zakatPaid ? 1 : 0 },
    { id: "debtfree", icon: "HandCoins", title: "Square", text: "Settle a debt in full", progress: debtsCleared ? 1 : 0 },
  ].map((a) => ({ ...a, earned: a.progress >= 1 }));
}
