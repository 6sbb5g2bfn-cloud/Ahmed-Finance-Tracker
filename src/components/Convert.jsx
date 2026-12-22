import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_NUM } from "../lib/constants";
import { L } from "../lib/i18n";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";

/* Money that changes currency on the way. You type what really arrived and the
   rate follows, or the other way round. Until you do, it shows the market rate
   less whatever your last one like it lost (extras.fxGap). */

// Only to pick the way round a rate reads best: 1 SAR = 14.35 EGP, never 1 EGP = 0.07 SAR.
const WORTH = { KWD: 3.2, GBP: 1.3, EUR: 1.1, USD: 1, AED: 0.272, SAR: 0.267, EGP: 0.02 };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return n > 0 ? n : 0; };
const short = (n) => String(Number(n.toPrecision(6)));

export function useConversion({ on, kind, from, to, amount, saved, gaps }) {
  const inverse = (WORTH[from] || 1) < (WORTH[to] || 1); // the rate is shown as 1 `to` = x `from`
  const pair = on ? `${kind}:${from}>${to}` : "";
  const gap = gaps?.[pair] || 0;
  const [by, setBy] = useState(saved > 0 ? "arrived" : "rate"); // which of the two was typed
  const [arrived, setArrived] = useState(saved > 0 ? String(r2(saved)) : "");
  const [rate, setRate] = useState("");
  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const last = useRef(pair);

  const show = (m) => short(inverse ? 1 / m : m);
  const load = async (fill) => {
    setLoading(true); setFailed(false);
    try {
      const resp = await fetch(`/api/exchange-rate?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
      const data = await resp.json();
      if (!resp.ok || !(data.rate > 0)) throw new Error("no rate");
      if (last.current !== pair) return; // the accounts changed meanwhile
      setMarket(data.rate);
      if (fill != null) { setBy("rate"); setRate(show(data.rate * (1 - fill))); }
    } catch { setFailed(true); } finally { setLoading(false); }
  };
  useEffect(() => {
    if (!pair) { last.current = pair; return; }
    const same = last.current === pair; last.current = pair;
    if (!same) { setBy("rate"); setArrived(""); setRate(""); setMarket(null); }
    load(same && by === "arrived" ? null : gap); // a saved one keeps its own rate
  }, [pair]); // eslint-disable-line react-hooks/exhaustive-deps

  const a = num(amount);
  const typed = num(rate) ? (inverse ? 1 / num(rate) : num(rate)) : 0; // `to` for 1 `from`
  const got = by === "arrived" ? num(arrived) : r2(a * typed);
  const real = by === "arrived" ? (a ? got / a : 0) : typed;
  return {
    on, from, to, inverse, market, loading, failed, gap, by, pair, got, rate: real,
    arrivedText: by === "arrived" ? arrived : got ? String(got) : "",
    rateText: by === "rate" ? rate : real ? show(real) : "",
    setArrived: (v) => { setBy("arrived"); setArrived(v); },
    setRate: (v) => { setBy("rate"); setRate(v); },
    useMarket: () => load(0), marketText: market ? show(market) : "",
    ok: !on || (got > 0 && real > 0),
  };
}

export function ConvertBox({ c, label, hint, change }) {
  const t = useTheme();
  const [pad, setPad] = useState(false);
  const off = c.market && c.rate ? 1 - c.rate / c.market : 0;
  const pct = `${Math.abs(off * 100).toFixed(1)}%`;
  const note = c.failed ? L("Couldn’t get the market rate. Type what arrived, or the rate.", "مقدرتش أجيب سعر السوق. اكتب اللي وصل، أو السعر.")
    : !c.market || !c.rate ? hint
    : Math.abs(off) < 0.0005 ? change
    : c.by === "rate" && c.gap && Math.abs(off - c.gap) < 0.0005 ? (off > 0 ? L(`${pct} under the market, like your last one`, `أقل من السوق بـ ${pct}، زي آخر مرة`) : L(`${pct} over the market, like your last one`, `أعلى من السوق بـ ${pct}، زي آخر مرة`))
    : off > 0 ? L(`${pct} under the market rate`, `أقل من سعر السوق بـ ${pct}`) : L(`${pct} over the market rate`, `أعلى من سعر السوق بـ ${pct}`);
  const line = { borderTop: `1px solid ${t.line}` };
  return (
    <div data-no-tr className={t.lux ? "mt-6" : "mt-3 rounded-[18px] px-4 pt-3"} style={t.lux ? { borderBottom: `1px solid ${t.line}` } : { background: t.card, border: `1px solid ${t.line}` }}>
      <label className="block text-[12.5px]" style={{ color: t.textSoft }} htmlFor="ml-arrived">{label}</label>
      <div className="flex items-center gap-2">
        <AmountInput id="ml-arrived" placeholder="0" value={c.arrivedText} onChange={c.setArrived}
          className="flex-1 min-w-0 bg-transparent outline-none py-1" style={{ fontFamily: FONT_NUM, fontSize: t.lux ? 32 : 26, fontWeight: t.lux ? 300 : 600, letterSpacing: t.lux ? -0.8 : 0, color: t.text }} />
        <span className="text-[13px]" style={{ color: t.textSoft }}>{c.to}</span>
        <CalcToggle open={pad} onClick={() => setPad(!pad)} />
      </div>
      {pad && <div className="pb-3"><CalcPad value={c.arrivedText} onChange={c.setArrived} onDone={() => setPad(false)} /></div>}
      <div className="flex items-center justify-between gap-3 text-[13px]" style={{ ...line, minHeight: 46 }}>
        <label dir="ltr" className="flex items-center gap-1.5 min-w-0">
          <span className="shrink-0" style={{ color: t.textSoft }}>1 {c.inverse ? c.to : c.from} =</span>
          <AmountInput placeholder="0.00" value={c.rateText} onChange={c.setRate} aria-label={L("Rate", "السعر")}
            className="bg-transparent outline-none font-semibold py-2" style={{ width: `calc(${Math.max(4, c.rateText.length)}ch + 4px)`, color: t.text }} />
          <span className="shrink-0" style={{ color: t.textSoft }}>{c.inverse ? c.from : c.to}</span>
        </label>
        <button type="button" onClick={c.useMarket} className="shrink-0 flex items-center gap-1.5 active:opacity-60" style={{ minHeight: 44, color: t.ink }}>
          {c.loading ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}{L("Market", "السوق")}{c.marketText ? <bdi dir="ltr">{c.marketText}</bdi> : null}
        </button>
      </div>
      <div className="text-[12px] py-2.5" style={{ ...line, color: c.failed ? t.gold : t.textSoft }}>{note}</div>
    </div>
  );
}
