import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, addDaysISO, todayISO } from "../lib/utils";
import { Screen, Card } from "../components/ui";
import { plain } from "../components/Ledger";

/* Your salary's currency → your main currency: the last 30 days, an alert
   rate (push when it's reached), and how much a transfer gives you today. */
const cacheKey = (d, a, b) => `ml-fx-${d}-${a}-${b}`;
async function rateOn(date, from, to) {
  const k = cacheKey(date, from, to);
  try { const c = localStorage.getItem(k); if (c) return Number(c); } catch { /* private mode */ }
  const tag = date === todayISO() ? "latest" : date;
  const urls = [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/${from}.json`, `https://${tag}.currency-api.pages.dev/v1/currencies/${from}.json`];
  for (const u of urls) {
    try {
      const r = await fetch(u); if (!r.ok) continue;
      const j = await r.json(); const v = Number(j?.[from]?.[to]);
      if (v > 0) { if (date !== todayISO()) try { localStorage.setItem(k, String(v)); } catch { /* full */ } return v; }
    } catch { /* next */ }
  }
  return null;
}

export default function FxWatch({ state, onSaveAlert }) {
  const t = useTheme();
  const to = (state.meta.currency || "EGP").toLowerCase();
  const from = (state.accounts.find((a) => a.status === "active" && a.currency && a.currency !== state.meta.currency)?.currency || "USD").toLowerCase();
  const [pts, setPts] = useState(null);
  const [sel, setSel] = useState(null);
  const saved = state.meta.extras?.fxAlert;
  const [alert, setAlert] = useState(saved?.above || null);
  const [amount, setAmount] = useState("10000");
  const svgRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const days = Array.from({ length: 30 }, (_, i) => addDaysISO(todayISO(), i - 29));
    Promise.all(days.map((d) => rateOn(d, from, to).then((v) => (v ? { d, v } : null)))).then((r) => { if (alive) setPts(r.filter(Boolean)); });
    return () => { alive = false; };
  }, [from, to]);

  const W = 340, H = 140;
  const geo = useMemo(() => {
    if (!pts || pts.length < 2) return null;
    const vs = pts.map((p) => p.v), lo = Math.min(...vs, alert || Infinity), hi = Math.max(...vs, alert || -Infinity);
    const pad = (hi - lo) * 0.15 || 0.05, mn = lo - pad, mx = hi + pad;
    const X = (i) => 6 + (i * (W - 12)) / (pts.length - 1), Y = (v) => H - 8 - ((v - mn) / (mx - mn)) * (H - 16);
    return { X, Y, d: pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(" "), hi: Math.max(...vs), lo: Math.min(...vs) };
  }, [pts, alert]);
  const cur = pts && pts.length ? pts[pts.length - 1].v : null;
  const shown = sel != null && pts ? pts[sel] : pts && pts[pts.length - 1];
  const move = (e) => {
    if (!geo || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W;
    setSel(Math.max(0, Math.min(pts.length - 1, Math.round(((x - 6) * (pts.length - 1)) / (W - 12)))));
  };
  const amt = parseFloat(String(amount).replace(/,/g, "")) || 0;
  const F = from.toUpperCase(), T = to.toUpperCase();
  const alertDirty = alert && Number(alert) !== Number(saved?.above);

  return (
    <Screen>
      <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>{t.lux ? "Rate watch" : `${F} → ${T}`}</div>
      <div className="px-4 mt-3">
        <Card className="p-4">
          {!pts ? <div className="py-10 text-center text-[13px]" style={{ color: t.textSoft }}>Loading the last 30 days…</div> : !geo ? <div className="py-10 text-center text-[13px]" style={{ color: t.textSoft }}>Couldn't load rates right now.</div> : (
            <>
              <div className="flex justify-between items-end">
                <div><div className="text-[12px]" style={{ color: t.textSoft }}>{sel == null || sel === pts.length - 1 ? "Today" : shown.d}</div><div className="l-fig text-[28px] font-extrabold tabular-nums">{shown.v.toFixed(2)}</div></div>
                <div className="text-end text-[11.5px]" style={{ color: t.textSoft }}><div>30-day high <b style={{ color: t.text }}>{geo.hi.toFixed(2)}</b></div><div>30-day low <b style={{ color: t.text }}>{geo.lo.toFixed(2)}</b></div></div>
              </div>
              <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width="100%" className="mt-2" style={{ touchAction: "none", display: "block" }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && move(e)} onPointerLeave={() => setSel(null)}>
                <path d={`${geo.d} L${geo.X(pts.length - 1)},${H} L${geo.X(0)},${H} Z`} fill={t.ink} opacity=".1" />
                <path d={geo.d} fill="none" stroke={t.ink} strokeWidth="2.4" strokeLinejoin="round" />
                {alert && <><line x1="0" x2={W} y1={geo.Y(alert)} y2={geo.Y(alert)} stroke={t.green} strokeDasharray="4 4" strokeWidth="1.5" /><text x={W - 4} y={geo.Y(alert) - 4} textAnchor="end" fontSize="10" fill={t.green} fontWeight="700">alert {Number(alert).toFixed(2)}</text></>}
                <circle cx={geo.X(sel ?? pts.length - 1)} cy={geo.Y(shown.v)} r="5" fill={t.card} stroke={t.ink} strokeWidth="3" />
              </svg>
              <div className="mt-3 flex justify-between text-[13px]"><span>Alert me when it's above</span><b className="tabular-nums">{alert ? Number(alert).toFixed(2) : "—"}</b></div>
              <input type="range" min={(geo.lo * 0.97).toFixed(2)} max={(geo.hi * 1.03).toFixed(2)} step="0.01" value={alert || cur} onChange={(e) => setAlert(Number(e.target.value))} className="w-full" style={{ accentColor: t.ink }} />
              <div className="flex gap-2 mt-1">
                <button disabled={!alertDirty} onClick={() => onSaveAlert({ from: F, to: T, above: Number(alert), lastAbove: cur >= Number(alert) })} className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold" style={{ background: t.ink, color: "#fff", opacity: alertDirty ? 1 : 0.5 }}>{saved?.above && !alertDirty ? plain(t, "Alert on ✓") : "Save alert"}</button>
                {saved?.above && <button onClick={() => { onSaveAlert(null); setAlert(null); }} className="px-4 rounded-xl text-[13px]" style={{ border: `1px solid ${t.line}` }}>Turn off</button>}
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: t.textFaint }}>Checked every evening; you get a notification the day it goes above.</div>
            </>
          )}
        </Card>
        {cur && (
          <Card className="p-4 mt-3">
            <div className="flex items-center gap-2"><input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="flex-1 px-3 py-2.5 rounded-xl text-[15px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} /><span className="text-[13px]" style={{ color: t.textSoft }}>{F} =</span></div>
            <div className="l-fig text-[24px] font-extrabold tabular-nums mt-2">{fmtNum(amt * cur)} {T}</div>
            {geo && geo.hi > cur && <div className="text-[12px]" style={{ color: t.textSoft }}>At the 30-day high ({geo.hi.toFixed(2)}) you'd get {fmtNum(amt * (geo.hi - cur))} more.</div>}
          </Card>
        )}
      </div>
    </Screen>
  );
}
