import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight, Share } from "lucide-react";
import { monthReport, monthName } from "../lib/report";
import { thisMonthKey, addMonthsISO, fmtDate } from "../lib/utils";
import { brandLogo } from "../lib/brands";
import { dateLocale, isAr } from "../lib/i18n";
import { useTheme } from "../context/ThemeContext";
import { Seal } from "./Wallet";
import { dot } from "./Ledger";

/* A two-page monthly report, laid out for A4. "Save PDF / Share" opens the
   phone's print sheet, which saves it as a PDF or shares it straight away. */

const BRIGHT = { ink: "#4338CA", text: "#1B1D2A", soft: "#62667E", faint: "#9599AE", line: "#E7E8F0", bg: "#F5F6FA", green: "#13866B", red: "#C93563", inst: "#6E5BD6", fixed: "#3B82B0", flex: "#E08A3C", left: "#2E9E78", bar: "#1B1D2A", day: "67,56,202" };
// the ledger look: printed in the wallet's inks, ruled instead of boxed
const INKS = { ink: "#1C2C54", text: "#151A24", soft: "#565F6B", faint: "#6C7480", line: "#DCE2D9", bg: "#EEF1EC", green: "#1C6A4B", red: "#A1223C", inst: "#5D62A8", fixed: "#4F86A3", flex: "#B4694D", left: "#3F8577", bar: "#1C2C54", day: "28,44,84" };
const C = { ...BRIGHT };
const f = (n) => Math.round(n || 0).toLocaleString("en-US");
const k = (n) => { const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1e3 ? Math.round(n / 1e3) + "k" : f(n); };
const shift = (key, n) => addMonthsISO(`${key}-01`, n).slice(0, 7);

const css = () => `
#ml-print{position:fixed;inset:0;z-index:200;background:#E4E6EE;overflow:auto;-webkit-overflow-scrolling:touch;font-family:system-ui,-apple-system,'Segoe UI','IBM Plex Sans Arabic',sans-serif;color:${C.text}}
#ml-print .rp-page{background:#fff;max-width:794px;margin:14px auto;padding:30px 28px;border-radius:6px;box-shadow:0 12px 30px -18px rgba(20,20,50,.45)}
#ml-print .rp-h{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${C.faint};margin:22px 0 8px}
#ml-print .rp-grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
#ml-print .rp-two{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
#ml-print .rp-tile{background:${C.bg};border-radius:12px;padding:11px 12px}
#ml-print table{width:100%;border-collapse:collapse;font-size:12px}
#ml-print td,#ml-print th{padding:5px 4px;border-bottom:1px solid ${C.line};text-align:left;vertical-align:middle}
#ml-print th{font-size:10px;color:${C.faint};font-weight:600;text-transform:uppercase;letter-spacing:.05em}
#ml-print .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
#ml-print .bdi{unicode-bidi:plaintext}
@media print{
  @page{size:A4;margin:11mm}
  html,body{background:#fff!important}
  body>*:not(#ml-print){display:none!important}
  #ml-print{position:static;overflow:visible;background:#fff}
  #ml-print .no-print{display:none!important}
  #ml-print .rp-page{box-shadow:none;margin:0;padding:0;max-width:none;border-radius:0}
  #ml-print .rp-break{break-before:page}
  #ml-print .rp-keep{break-inside:avoid}
  #ml-print *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`;

function Delta({ now, before, good = "up" }) {
  if (!(before > 0)) return <span style={{ color: C.faint }}>—</span>;
  const d = now / before - 1, plain = C.ink === INKS.ink;
  if (Math.abs(d) < 0.005) return <span style={{ color: C.faint }}>same</span>;
  const better = good === "up" ? d > 0 : d < 0;
  return <span style={{ color: better ? C.green : C.red, fontWeight: 600 }}>{plain ? (d > 0 ? "+" : "−") : d > 0 ? "▲ " : "▼ "}{Math.round(Math.abs(d) * 100)}%</span>;
}

function Kpi({ label, v, prev, good, color, sub }) {
  return (
    <div className="rp-tile">
      <div style={{ fontSize: 10.5, color: C.soft }}>{label}</div>
      <div style={{ fontSize: 21, fontWeight: 800, color: color || C.text, fontVariantNumeric: "tabular-nums", marginTop: 2 }}>{f(v)}</div>
      <div style={{ fontSize: 10.5, marginTop: 2 }}>{prev != null ? <><Delta now={Math.abs(v)} before={Math.abs(prev)} good={good} /> <span style={{ color: C.faint }}>vs last month</span></> : <span style={{ color: C.faint }}>{sub}</span>}</div>
    </div>
  );
}

function Trend({ data }) {
  const W = 330, H = 130, max = Math.max(1, ...data.flatMap((m) => [m.income, m.spent + m.saved]));
  const bw = W / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} width="100%">
      {[0.5, 1].map((p) => <line key={p} x1="0" x2={W} y1={H - p * (H - 6)} y2={H - p * (H - 6)} stroke={C.line} strokeDasharray="2 3" />)}
      {data.map((m, i) => {
        const x = i * bw + bw * 0.16, w = bw * 0.32, hI = (m.income / max) * (H - 6), hS = (m.spent / max) * (H - 6), hV = (m.saved / max) * (H - 6);
        return (
          <g key={m.key}>
            <rect x={x} y={H - hI} width={w} height={hI} rx="3" fill={C.bar} opacity={i === data.length - 1 ? 1 : 0.55} />
            <rect x={x + w + 2} y={H - hS} width={w} height={hS} rx="0" fill={C.flex} opacity={i === data.length - 1 ? 1 : 0.6} />
            <rect x={x + w + 2} y={H - hS - hV} width={w} height={hV} rx="0" fill={C.inst} opacity={i === data.length - 1 ? 1 : 0.6} />
            <text x={i * bw + bw / 2} y={H + 13} fontSize="9.5" textAnchor="middle" fill={i === data.length - 1 ? C.text : C.faint} fontWeight={i === data.length - 1 ? 700 : 400}>{new Date(`${m.key}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "short" })}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Calendar({ r }) {
  const [y, m] = r.key.split("-").map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 1) % 7;
  const max = Math.max(1, ...Object.values(r.days).map((d) => d.total));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 3 }}>
      {["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"].map((h) => <div key={h} style={{ fontSize: 8.5, color: C.faint, textAlign: "center", fontWeight: 600 }}>{h}</div>)}
      {Array.from({ length: lead }).map((_, i) => <div key={"e" + i} />)}
      {Array.from({ length: r.nDays }).map((_, i) => {
        const d = i + 1, v = r.days[d]?.total || 0, a = v ? 0.15 + 0.85 * Math.sqrt(v / max) : 0;
        return (
          <div key={d} style={{ aspectRatio: "1.25", borderRadius: 5, background: v ? `rgba(${C.day},${a})` : C.bg, color: a > 0.5 ? "#fff" : C.text, fontSize: 8.5, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.15 }}>
            <span style={{ fontWeight: 700 }}>{d}</span>{v ? <span style={{ fontSize: 7.5, opacity: 0.85 }}>{k(v)}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

const LUX = `
#ml-print{background:#E9ECE7;font-family:var(--ml-font),sans-serif}
#ml-print .rp-page{border-radius:0;box-shadow:0 1px 0 #D3DAD0,0 18px 40px -30px rgba(28,44,84,.5);padding:34px 30px}
#ml-print .rp-h{font-size:12px;font-weight:400;letter-spacing:0;text-transform:none;color:#565F6B;border-bottom:1px solid #BCC6BA;padding-bottom:6px;margin:28px 0 10px}
#ml-print .rp-tile{background:transparent!important;color:#151A24!important;border-radius:0;border-top:1px solid #BCC6BA;padding:9px 0 6px}
#ml-print th{font-weight:400;font-size:11px;text-transform:none;letter-spacing:0}
#ml-print b,#ml-print [style*="font-weight: 700"],#ml-print [style*="font-weight: 600"]{font-weight:500!important}
#ml-print [style*="font-weight: 800"]{font-weight:400!important}
#ml-print .n{font-variant-numeric:proportional-nums}
#ml-print td [style*="height: 7px"]{height:4px!important;border-radius:0!important}
@media print{
  #ml-print{background:#fff}
  #ml-print .rp-page{box-shadow:none;padding:0}
  #ml-print .rp-h{margin:15px 0 6px;padding-bottom:4px}
  #ml-print .rp-tile{padding:6px 0 0}
  #ml-print td,#ml-print th{padding-top:3.5px;padding-bottom:3.5px}
}`;

export default function MonthlyReport({ state, fxRates, initialKey, name, onClose }) {
  const lux = !!useTheme().lux;
  Object.assign(C, lux ? INKS : BRIGHT);
  const [key, setKey] = useState(initialKey || shift(thisMonthKey(), -1));
  const r = useMemo(() => monthReport(state, key, fxRates), [state, key, fxRates]);
  const cur = r.currency, sep = dot({ lux });
  useEffect(() => {
    const old = document.title;
    document.title = `Mega Ledger ${monthName(key)}`;
    return () => { document.title = old; };
  }, [key]);

  const fl = r.flow, flowTotal = Math.max(1, fl.total);
  const kept = r.cur.income - r.cur.spent;
  const ef = r.stand.ef;
  const maxG = Math.max(1, ...r.groups.map((g) => g.v));
  const spentAll = r.groups.reduce((s, g) => s + g.v, 0);
  const rest = r.groups.slice(7);
  const groupRows = rest.length > 1 ? [...r.groups.slice(0, 7), { id: "rest", name: `${rest.length} more groups`, color: C.faint, top: [], v: rest.reduce((s, g) => s + g.v, 0), prev: rest.reduce((s, g) => s + g.prev, 0), avg3: rest.reduce((s, g) => s + g.avg3, 0) }] : r.groups;

  return createPortal(
    <div id="ml-print" dir="ltr">
      <style>{css() + (lux ? LUX : "")}</style>
      <div className="no-print" style={{ position: "sticky", top: 0, zIndex: 2, background: lux ? "rgba(233,236,231,.94)" : "rgba(228,230,238,.92)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", padding: "calc(env(safe-area-inset-top) + 8px) 12px 8px", display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={onClose} aria-label="Close" style={{ width: 36, height: 36, borderRadius: 18, border: 0, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <button onClick={() => setKey(shift(key, -1))} aria-label="Previous month" style={{ border: 0, background: "transparent", padding: 6 }}><ChevronLeft size={18} /></button>
          <b style={{ fontSize: 14, minWidth: 110, textAlign: "center" }}>{monthName(key)}</b>
          <button disabled={key >= thisMonthKey()} onClick={() => setKey(shift(key, 1))} aria-label="Next month" style={{ border: 0, background: "transparent", padding: 6, opacity: key >= thisMonthKey() ? 0.3 : 1 }}><ChevronRight size={18} /></button>
        </div>
        <button onClick={() => window.print()} style={{ display: "flex", alignItems: "center", gap: 6, border: 0, borderRadius: lux ? 10 : 18, padding: "9px 14px", background: C.ink, color: "#fff", fontWeight: 700, fontSize: 13 }}><Share size={15} /> PDF</button>
      </div>

      {/* ---------- page 1 ---------- */}
      <div className="rp-page">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: lux ? `4px double ${C.text}` : `2px solid ${C.text}`, paddingBottom: 10 }}>
          {lux ? <div style={{ display: "flex", alignItems: "center", gap: 14 }}><Seal kind="days" arg={{ n: r.nDays, done: r.nDays }} color="#B4694D" size={52} /><div style={{ fontSize: 24, fontWeight: 400, letterSpacing: -0.5, whiteSpace: "nowrap" }}>{monthName(key)}</div></div> : <div>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: ".1em", color: C.ink, textTransform: "uppercase" }}>Monthly report</div>
            <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.5, marginTop: 2 }}>{monthName(key)}</div>
          </div>}
          <div style={{ textAlign: "right", fontSize: 10.5, color: C.soft, lineHeight: 1.5 }}>
            <b style={{ color: C.text, fontSize: 12 }} className="bdi">{name || "Mega Ledger"}</b><br />
            Amounts in {cur}{key === thisMonthKey() ? `${sep}so far (to ${fmtDate(new Date().toISOString().slice(0, 10))})` : ""}
          </div>
        </div>

        <div className="rp-grid" style={{ marginTop: 14 }}>
          <Kpi label="Income" v={r.cur.income} prev={r.prev.income} good="up" />
          <Kpi label="Living costs (fixed + flexible)" v={r.cur.spent} prev={r.prev.spent} good="down" />
          <Kpi label="Installments & savings" v={r.cur.saved} prev={r.prev.saved} good="up" color={C.inst} />
          <Kpi label={r.cur.net >= 0 ? "Left over" : "Taken from balance"} v={Math.abs(r.cur.net)} color={r.cur.net >= 0 ? C.green : C.red}
            sub={r.cur.income > 0 ? (kept >= 0 ? `Kept ${Math.round((kept / r.cur.income) * 100)}% after living costs` : "Living costs were above income") : ""} />
        </div>

        {r.notes.length > 0 && lux && (
          <div className="rp-keep"><div className="rp-h">In short</div>{r.notes.map((n, i) => <div key={i} dir={isAr() ? "rtl" : "ltr"} style={{ fontSize: 12.5, lineHeight: 1.65, textAlign: "left" }}>{n}</div>)}</div>
        )}
        {r.notes.length > 0 && !lux && (
          <div className="rp-keep" style={{ marginTop: 12, borderRadius: 12, padding: "11px 14px", background: "#EEF0FF", borderLeft: `3px solid ${C.ink}` }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: C.ink, letterSpacing: ".06em", textTransform: "uppercase", marginBottom: 4 }}>In short</div>
            {r.notes.map((n, i) => <div key={i} dir={isAr() ? "rtl" : "ltr"} style={{ fontSize: 12, lineHeight: 1.6, textAlign: "left" }}>• {n}</div>)}
          </div>
        )}

        <div className="rp-h">Where the income went</div>
        <div style={{ display: "flex", height: lux ? 22 : 26, borderRadius: lux ? 0 : 7, overflow: "hidden", gap: 2 }}>
          {fl.groups.map((g) => <div key={g.id} style={{ flex: g.v / flowTotal, background: g.c, color: "#fff", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", paddingLeft: 6, whiteSpace: "nowrap", overflow: "hidden" }}>{g.v / flowTotal > 0.08 ? `${Math.round((g.v / flowTotal) * 100)}%` : ""}</div>)}
          {fl.left < -0.5 && <div style={{ flex: -fl.left / flowTotal, background: `repeating-linear-gradient(45deg, ${C.red}, ${C.red} 4px, ${lux ? "#C9748A" : "#E46A8E"} 4px, ${lux ? "#C9748A" : "#E46A8E"} 8px)` }} />}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 7, fontSize: 11 }}>
          {fl.groups.map((g) => <span key={g.id}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: g.c, marginRight: 5 }} />{g.name} <b>{f(g.v)}</b></span>)}
          {fl.left < -0.5 && <span style={{ color: C.red }}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: C.red, marginRight: 5 }} />From your balance <b>{f(-fl.left)}</b></span>}
        </div>

        <div className="rp-two" style={{ marginTop: 4 }}>
          <div className="rp-keep">
            <div className="rp-h">Last {r.trend.length} months</div>
            <Trend data={r.trend} />
            <div style={{ display: "flex", gap: 12, fontSize: 10, color: C.soft }}>
              <span><i style={{ display: "inline-block", width: 8, height: 8, background: C.bar, borderRadius: 2, marginRight: 4 }} />Income</span>
              <span><i style={{ display: "inline-block", width: 8, height: 8, background: C.flex, borderRadius: 2, marginRight: 4 }} />Living costs</span>
              <span><i style={{ display: "inline-block", width: 8, height: 8, background: C.inst, borderRadius: 2, marginRight: 4 }} />Installments & savings</span>
            </div>
          </div>
          <div className="rp-keep">
            <div className="rp-h">Flexible spending vs your limit</div>
            {r.limit > 0 ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><span>{f(r.flexSpent)} of {f(r.limit)}</span><b style={{ color: r.flexSpent <= r.limit ? C.green : C.red }}>{r.flexSpent <= r.limit ? `${f(r.limit - r.flexSpent)} to spare` : `${f(r.flexSpent - r.limit)} over`}</b></div>
                <div style={{ position: "relative", height: 12, borderRadius: 6, background: C.bg, marginTop: 6, overflow: "hidden" }}>
                  <div style={{ position: "absolute", inset: 0, width: `${Math.min(100, (r.flexSpent / Math.max(r.flexSpent, r.limit)) * 100)}%`, background: r.flexSpent <= r.limit ? C.left : C.red, borderRadius: 6 }} />
                  {r.flexSpent > r.limit && <div style={{ position: "absolute", top: -2, bottom: -2, left: `${(r.limit / r.flexSpent) * 100}%`, width: 2, background: C.text }} />}
                </div>
              </>
            ) : <div style={{ fontSize: 12, color: C.soft }}>No monthly limit set.</div>}
            <div className="rp-grid" style={{ marginTop: 12, gridTemplateColumns: "1fr 1fr 1fr" }}>
              <div className="rp-tile"><div style={{ fontSize: 10, color: C.soft }}>Crossed the limit</div><b style={{ fontSize: 15 }}>{r.limit > 0 ? (r.crossed ? `Day ${r.crossed}` : "Never") : "—"}</b></div>
              <div className="rp-tile"><div style={{ fontSize: 10, color: C.soft }}>No-spend days</div><b style={{ fontSize: 15 }}>{r.noSpendDays}</b></div>
              <div className="rp-tile"><div style={{ fontSize: 10, color: C.soft }}>Biggest day</div><b style={{ fontSize: 15 }}>{!r.bigDay ? "—" : sep === ", " ? `${k(r.bigDay.v)}, day ${r.bigDay.day}` : `${r.bigDay.day} · ${k(r.bigDay.v)}`}</b></div>
            </div>
            <div style={{ fontSize: 10.5, color: C.soft, marginTop: 8 }}>3-month average of flexible spending: <b>{f(r.avg.flex)}</b>{`${sep}this month `}<Delta now={r.flexSpent} before={r.avg.flex} good="down" /></div>
          </div>
        </div>

        <div className="rp-h">Where it went, by group</div>
        <table>
          <thead><tr><th>Group</th><th style={{ width: "28%" }} /><th className="n">Amount</th><th className="n">Share</th><th className="n">vs last month</th><th className="n">vs average</th></tr></thead>
          <tbody>
            {groupRows.map((g) => (
              <tr key={g.id}>
                <td><div style={{ fontWeight: 600 }}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: g.color, marginRight: 6 }} /><bdi>{g.name}</bdi></div>{g.top.length > 0 && <div style={{ fontSize: 10, color: C.faint, marginLeft: 14 }}>{g.top.map((x, i) => <span key={i}>{i ? sep : ""}<bdi>{x.name}</bdi> {k(x.v)}</span>)}</div>}</td>
                <td><div style={{ height: 7, borderRadius: 4, background: C.bg }}><div style={{ height: 7, borderRadius: 4, width: `${(g.v / maxG) * 100}%`, background: g.color }} /></div></td>
                <td className="n" style={{ fontWeight: 700 }}>{f(g.v)}</td>
                <td className="n" style={{ color: C.soft }}>{Math.round((g.v / Math.max(1, spentAll)) * 100)}%</td>
                <td className="n"><Delta now={g.v} before={g.prev} good="down" /></td>
                <td className="n"><Delta now={g.v} before={g.avg3} good="down" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ---------- page 2 ---------- */}
      <div className="rp-page rp-break">
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: C.faint, borderBottom: `1px solid ${C.line}`, paddingBottom: 6 }}><span>{lux ? "" : "Monthly report · "}{monthName(key)}</span><span>Page 2</span></div>

        <div className="rp-two">
          <div className="rp-keep">
            <div className="rp-h">Day by day</div>
            <Calendar r={r} />
          </div>
          <div className="rp-keep">
            <div className="rp-h">Biggest payments</div>
            <table><tbody>
              {r.biggest.map((b) => (
                <tr key={b.id}>
                  <td style={{ width: 22 }}>{b.brand ? <img src={brandLogo(b.brand, 64)} alt="" width="18" height="18" style={{ borderRadius: 5, display: "block" }} /> : <span style={{ display: "block", width: 18, height: 18, borderRadius: 5, background: C.bg }} />}</td>
                  <td><div style={{ fontWeight: 600 }}><bdi>{b.cat}</bdi></div><div style={{ fontSize: 10, color: C.faint }}>{fmtDate(b.date)}{b.note ? <>{sep}<bdi>{b.note.slice(0, 40)}</bdi></> : ""}</div></td>
                  <td className="n" style={{ fontWeight: 700 }}>{f(b.v)}</td>
                </tr>
              ))}
            </tbody></table>
            {r.topShops.length > 0 && (
              <>
                <div className="rp-h">Shops & apps</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {r.topShops.map((s) => (
                    <div key={s.brand.id} style={{ display: "flex", alignItems: "center", gap: 6, background: C.bg, borderRadius: 10, padding: "5px 9px", fontSize: 11 }}>
                      <img src={brandLogo(s.brand, 64)} alt="" width="16" height="16" style={{ borderRadius: 4 }} /><b>{s.brand.name}</b><span style={{ color: C.soft }}>{f(s.v)}{sep}{s.n}×</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="rp-h">Where you stand today</div>
        <div className="rp-grid">
          <div className="rp-tile" style={{ background: "#1B1D2A", color: "#fff" }}><div style={{ fontSize: 10.5, opacity: 0.7 }}>Net worth</div><div style={{ fontSize: 21, fontWeight: 800 }}>{f(r.stand.net)}</div></div>
          <div className="rp-tile"><div style={{ fontSize: 10.5, color: C.soft }}>Cash & accounts</div><div style={{ fontSize: 17, fontWeight: 800 }}>{f(r.stand.cash)}</div></div>
          <div className="rp-tile"><div style={{ fontSize: 10.5, color: C.soft }}>Assets (gold, property…)</div><div style={{ fontSize: 17, fontWeight: 800 }}>{f(r.stand.assets)}</div></div>
          {r.stand.debts > 0 && <div className="rp-tile"><div style={{ fontSize: 10.5, color: C.soft }}>You owe</div><div style={{ fontSize: 17, fontWeight: 800, color: C.red }}>{f(r.stand.debts)}</div></div>}
        </div>
        {ef.target > 0 && (
          <div className="rp-keep" style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}><b>Emergency fund</b><span>{f(ef.have)} of {f(ef.target)}{sep}<b>{Math.round(Math.min(1, ef.pct) * 100)}%</b>{ef.essential > 0 ? `${sep}covers ${(ef.have / ef.essential).toFixed(1)} months` : ""}</span></div>
            <div style={{ height: 10, borderRadius: 5, background: C.bg, marginTop: 5 }}><div style={{ height: 10, borderRadius: 5, width: `${Math.min(100, ef.pct * 100)}%`, background: C.left }} /></div>
          </div>
        )}

        <div className="rp-two">
          <div className="rp-keep">
            <div className="rp-h">Due in {monthName(r.nextKey)}</div>
            {r.nextDue.length ? (
              <table><tbody>
                {r.nextDue.map((d, i) => <tr key={i}><td className="bdi">{d.name}</td><td style={{ color: C.soft, fontSize: 11 }}>{fmtDate(d.date)}</td><td className="n">{f(d.v)}</td></tr>)}
                <tr><td colSpan="2" style={{ fontWeight: 700 }}>Total</td><td className="n" style={{ fontWeight: 800 }}>{f(r.nextDueTotal)}</td></tr>
              </tbody></table>
            ) : <div style={{ fontSize: 12, color: C.soft }}>Nothing scheduled.</div>}
          </div>
          <div className="rp-keep">
            <div className="rp-h">Commitments ending</div>
            <table><tbody>
              {r.free.items.slice(0, 7).map((it) => <tr key={it.id}><td className="bdi">{it.name}</td><td style={{ color: C.soft, fontSize: 11 }}>{new Date(`${it.endKey}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "short", year: "numeric" })}</td><td className="n" style={{ color: C.green }}>+{f(it.monthly)}/mo</td></tr>)}
            </tbody></table>
            <div style={{ fontSize: 10.5, color: C.soft, marginTop: 6 }}>Commitments today: <b>{f(r.free.now)}</b> a month.</div>
          </div>
        </div>

        <div style={{ marginTop: 22, paddingTop: 8, borderTop: `1px solid ${C.line}`, fontSize: 9.5, color: C.faint, display: "flex", justifyContent: "space-between" }}>
          <span>{lux ? "Mega Ledger, made" : "Mega Ledger · made"} {fmtDate(new Date().toISOString().slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>
          <span>Foreign amounts converted to {cur} at today's rates</span>
        </div>
      </div>
      <div className="no-print" style={{ height: 40 }} />
    </div>,
    document.body,
  );
}
