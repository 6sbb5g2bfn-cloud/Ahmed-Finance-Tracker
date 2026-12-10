import { monthCard } from "./home";
import { upcomingPayments } from "./calculations";
import { emergencyConfig, fundBalance, fundCoverageMonths } from "./emergency";

/* The few numbers the iPhone widget shows. The app saves them every time it
   opens (extras.widget) and /api/widget hands them to the widget by key. */
export function widgetSnapshot(state, fxRates = {}) {
  const mc = monthCard(state, fxRates);
  const next = upcomingPayments(state, 60).slice(0, 3).map((u) => ({ name: u.name, date: u.date, amount: Math.round(u.amount || 0) }));
  const cfg = emergencyConfig(state);
  const fb = fundBalance(state, fxRates, cfg);
  const gold = (state.assets || []).filter((a) => a.type === "gold").reduce((s, a) => s + (a.currentValue || 0), 0);
  return {
    currency: state.meta.currency,
    perDay: Math.round(mc.perDay || 0), left: Math.round(mc.left || 0), limit: Math.round(mc.plan || 0), spent: Math.round(mc.spent || 0),
    pct: mc.plan > 0 ? Math.round((mc.spent / mc.plan) * 100) : null, daysToPayday: mc.daysToPayday,
    next, emergencyPct: cfg.target > 0 ? Math.round((fb / cfg.target) * 100) : null,
    emergencyMonths: (() => { const m = fundCoverageMonths(fb, cfg); return m != null ? Math.round(m * 10) / 10 : null; })(),
    gold: Math.round(gold),
  };
}

// A Scriptable (free iPhone app) script that draws the widget.
export function scriptableCode(url, key) {
  return `// Mega Ledger widget — paste into a new Scriptable script, then add a Scriptable widget and pick this script.
const KEY = "${key || "PASTE_YOUR_KEY_HERE"}";
const URL_ = "${url}?token=" + encodeURIComponent(KEY);
const d = await new Request(URL_).loadJSON();
const w = new ListWidget();
const g = new LinearGradient(); g.colors = [new Color("#1F2A6B"), new Color("#4338CA")]; g.locations = [0, 1]; w.backgroundGradient = g;
w.setPadding(14, 14, 14, 14);
const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const t1 = w.addText("تقدر تصرف النهارده"); t1.font = Font.mediumSystemFont(11); t1.textColor = new Color("#ffffff", 0.75);
const t2 = w.addText(d.ok ? fmt(d.perDay) : "—"); t2.font = Font.boldRoundedSystemFont(30); t2.textColor = Color.white();
if (d.ok && d.limit) { const t3 = w.addText("فاضل " + fmt(d.left) + " من " + fmt(d.limit)); t3.font = Font.systemFont(11); t3.textColor = new Color("#BEE3EF"); }
w.addSpacer(6);
if (d.ok && d.next && d.next[0] && config.widgetFamily !== "small") {
  for (const n of d.next.slice(0, config.widgetFamily === "large" ? 3 : 1)) {
    const r = w.addText(n.name + " · " + n.date.slice(5) + " · " + fmt(n.amount)); r.font = Font.systemFont(11); r.textColor = new Color("#ffffff", 0.85);
  }
}
if (!d.ok) { const e = w.addText(d.message || "Open Mega Ledger once"); e.font = Font.systemFont(10); e.textColor = Color.white(); }
w.url = "${url.replace(/\/api\/widget$/, "")}";
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
Script.setWidget(w); Script.complete();
if (config.runsInApp) await w.presentMedium();`;
}
