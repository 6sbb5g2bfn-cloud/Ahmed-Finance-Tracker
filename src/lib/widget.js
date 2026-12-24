import { monthCard } from "./home.js";
import { coming } from "./alerts.js";
import { emergencyConfig, fundGoal, fundCoverageMonths } from "./emergency.js";

/* The few numbers the iPhone widgets show. /api/widget works them out each time a widget asks. The
   app also saves them when it's open (extras.widget), for when that can't be done. */
export function widgetSnapshot(state, fxRates = {}) {
  const mc = monthCard(state, fxRates);
  const next = coming(state, 60).slice(0, 5).map((r) => ({ name: r.name, date: r.date, amount: Math.round(r.amount), cur: r.cur, account: r.account, short: r.short, covered: r.covered, late: r.late }));
  const cfg = emergencyConfig(state);
  const ef = fundGoal(state, fxRates, cfg);
  const gold = (state.assets || []).filter((a) => a.type === "gold").reduce((s, a) => s + (a.currentValue || 0), 0);
  return {
    currency: state.meta.currency,
    perDay: Math.round(mc.perDay || 0), left: Math.round(mc.left || 0), limit: Math.round(mc.plan || 0), spent: Math.round(mc.spent || 0), over: Math.round(mc.over || 0),
    pct: mc.plan > 0 ? Math.round((mc.spent / mc.plan) * 100) : null, daysToPayday: mc.daysToPayday,
    next, emergencyPct: ef.target > 0 ? Math.round(ef.pct * 100) : null,
    emergencyMonths: (() => { const m = fundCoverageMonths(ef.have, cfg); return m != null ? Math.round(m * 10) / 10 : null; })(),
    gold: Math.round(gold),
  };
}

/* One script for Scriptable (a free iPhone app) that draws them all: the small widget is what's left
   for today, the medium one the payments ahead, and on the Lock Screen a circle for the month's limit
   and a box for the next payment. */
export function scriptableCode(url, key) {
  return `// Mega Ledger widgets. Paste this into a new Scriptable script named Mega Ledger.
// Small: left today. Medium: coming up. Lock Screen: a circle for your limit, a box for the next payment.
const KEY = "${key || "PASTE_YOUR_KEY_HERE"}";
const HOME = "${url.replace(/\/api\/widget$/, "")}";

const files = FileManager.local(), saved = files.joinPath(files.documentsDirectory(), "mega-ledger.json");
let d;
try {
  const r = new Request("${url}?token=" + encodeURIComponent(KEY)); r.timeoutInterval = 12;
  d = await r.loadJSON();
  if (d.ok) files.writeString(saved, JSON.stringify(d));
} catch (e) { // offline: the last numbers it had
  d = files.fileExists(saved) ? JSON.parse(files.readString(saved)) : { ok: false, message: "No connection" };
}

const ar = d.lang === "ar", L = (en, a) => (ar ? a : en), size = config.widgetFamily || "medium";
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("en-US"), money = (x) => fmt(x.amount) + (x.cur && x.cur !== d.currency ? " " + x.cur : "");
const C = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const ink = C("#17232B", "#E9EFEE"), soft = C("#55646D", "#A9B7BD"), line = C("#D0DADB", "#35434C"), paper = C("#F4F7F6", "#212C34"), red = C("#972B40", "#E3939F"), green = C("#1B5F49", "#7DC3A6");
const navy = new Color("#1B2B52"), cream = new Color("#F4F1E6"), pale = new Color("#B9C1D6"), gold = new Color("#D8BC73"), white = Color.white(), dim = new Color("#FFFFFF", 0.3);

const put = (box, text, font, color, lines) => { const t = box.addText((ar ? "\\u200F" : "") + text); t.font = font; t.textColor = color; t.lineLimit = lines || 1; t.minimumScaleFactor = 0.6; if (ar) t.rightAlignText(); return t; };
const cut = (s) => (s.length > 18 ? s.slice(0, 17).trim() + "…" : s); // a long name never pushes the amount out
const regular = (n) => Font.regularSystemFont(n), medium = (n) => Font.mediumSystemFont(n), semi = (n) => Font.semiboldSystemFont(n), light = (n) => Font.lightSystemFont(n);

// Days between now and a date, and how to say it.
const away = (iso) => { const [y, m, g] = iso.split("-").map(Number), n = new Date(); return Math.round((Date.UTC(y, m - 1, g) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); };
function when(iso, long) {
  const n = away(iso), f = new DateFormatter(); f.locale = ar ? "ar_EG@numbers=latn" : "en_GB";
  if (n < 0) return L("Late", "متأخرة");
  if (n === 0) return L("Today", "النهارده");
  if (n === 1) return L("Tomorrow", "بكرة");
  const [y, m, g] = iso.split("-").map(Number); f.dateFormat = n < 7 ? (long || ar ? "EEEE" : "EEE") : "d MMM";
  return f.string(new Date(y, m - 1, g));
}
const state = (x, name) => (x.covered === true ? [L("Covered", "مغطّاة"), green] : x.covered === false ? [name ? L(x.account + " is " + fmt(x.short) + " short", x.account + " ناقصه " + fmt(x.short)) : L(fmt(x.short) + " short", "ناقص " + fmt(x.short)), red] : ["", soft]);

// A ring that fills as the limit is spent.
function ring(px, wide, part, full, empty) {
  const c = new DrawContext(), k = 3, s = px * k, w = wide * k, r = (s - w) / 2, mid = s / 2; c.size = new Size(s, s); c.opaque = false; c.respectScreenScale = false;
  c.setLineWidth(w); c.setStrokeColor(empty); c.strokeEllipse(new Rect(w / 2, w / 2, s - w, s - w));
  const p = Math.max(0, Math.min(1, part)); if (!p) return c.getImage();
  const at = (a) => new Point(mid + r * Math.sin(a), mid - r * Math.cos(a)), path = new Path(), end = 2 * Math.PI * p, n = Math.max(2, Math.ceil(120 * p));
  path.move(at(0)); for (let i = 1; i <= n; i++) path.addLine(at((end * i) / n));
  c.addPath(path); c.setStrokeColor(full); c.strokePath(); c.setFillColor(full);
  if (p < 1) for (const a of [0, end]) { const q = at(a); c.fillEllipse(new Rect(q.x - w / 2, q.y - w / 2, w, w)); }
  return c.getImage();
}

function leftToday(w) {
  w.backgroundColor = navy; w.setPadding(16, 16, 16, 16);
  const top = w.addStack(); top.centerAlignContent();
  put(top, d.over ? L("Over the limit", "فوق الليميت") : L("Left today", "باقي النهارده"), regular(12), pale); top.addSpacer();
  if (d.limit) { const i = top.addImage(ring(30, 4, d.pct / 100, gold, new Color("#3A4B78"))); i.imageSize = new Size(30, 30); }
  w.addSpacer();
  if (!d.limit) return put(w, L("Set a monthly limit in Mega Ledger", "حدد ليميت الشهر في Mega Ledger"), medium(14), cream, 3);
  put(w, fmt(d.over || d.perDay), light(34), cream); w.addSpacer(2);
  put(w, d.over ? L(fmt(d.spent) + " of " + fmt(d.limit), fmt(d.spent) + " من " + fmt(d.limit)) : L(fmt(d.left) + " of " + fmt(d.limit) + " left", "فاضل " + fmt(d.left) + " من " + fmt(d.limit)), regular(12), pale);
}

function comingUp(w, rows) {
  w.backgroundColor = paper; w.setPadding(14, 16, 12, 16);
  put(w, L("Coming up", "الجاي"), regular(12), soft); w.addSpacer(6);
  const list = d.next.slice(0, rows);
  if (!list.length) { w.addSpacer(); put(w, L("Nothing due in the next two months", "مفيش دفعات الشهرين الجايين"), medium(14), ink, 2); return w.addSpacer(); }
  for (const x of list) {
    const rule = w.addStack(); rule.backgroundColor = line; rule.size = new Size(0, 1); rule.addSpacer(); w.addSpacer();
    const r = w.addStack(), [say, tone] = state(x); r.centerAlignContent();
    const bits = [() => put(r, cut(x.name), medium(14), ink), () => r.addSpacer(6), () => put(r, when(x.date), regular(12), x.late ? red : soft), () => r.addSpacer(), () => say && put(r, say, regular(12), tone), () => r.addSpacer(10), () => { put(r, money(x), medium(14), ink); }];
    for (const b of ar ? bits.reverse() : bits) b();
    w.addSpacer();
  }
}

function limitCircle(w) {
  w.addAccessoryWidgetBackground = true;
  const box = w.addStack(), img = ring(58, 6, (d.pct || 0) / 100, white, dim); box.size = new Size(58, 58); box.backgroundImage = img; box.centerAlignContent(); box.layoutHorizontally();
  box.addSpacer(); put(box, d.limit ? d.pct + "%" : "–", semi(14), white); box.addSpacer();
}
function nextBox(w) {
  const x = d.next[0]; if (!x) return put(w, L("No payments coming", "مفيش دفعات جاية"), medium(13), white, 2);
  const [say] = state(x, true);
  put(w, cut(x.name) + (ar ? "، " : ", ") + when(x.date, true), semi(14), white); put(w, money(x) + (x.cur === d.currency ? " " + d.currency : ""), regular(13), white); if (say) put(w, say, regular(13), white);
}

const w = new ListWidget();
if (!d.ok) { w.backgroundColor = navy; if (!size.startsWith("accessory")) w.setPadding(16, 16, 16, 16); put(w, d.message || "Open Mega Ledger once", medium(13), cream, 4); }
else if (size === "accessoryCircular") limitCircle(w);
else if (size === "accessoryRectangular") nextBox(w);
else if (size === "accessoryInline") put(w, L(fmt(d.perDay) + " left today", "باقي النهارده " + fmt(d.perDay)), regular(13), white);
else if (size === "small") leftToday(w);
else comingUp(w, size === "medium" ? 3 : 5);
w.url = HOME;
w.refreshAfterDate = new Date(Date.now() + 20 * 60000);
Script.setWidget(w);
if (config.runsInApp) await (size === "small" ? w.presentSmall() : w.presentMedium());
Script.complete();`;
}
