import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { buildAskContext, askLedger } from "../lib/ask";
import * as db from "../lib/db";
import { fmtNum } from "../lib/utils";
import { L, isAr } from "../lib/i18n";

const SUGGEST = () => [
  L("How much did I spend on the home in the last 3 months?", "صرفت كام على البيت آخر 3 شهور؟"),
  L("Where did I spend the most this month?", "أكتر فئة صرفت فيها الشهر ده؟"),
  L("How much is left of my limit?", "فاضلي كام من الليميت؟"),
  L("Compare this month with last month", "قارن مصروفي الشهر ده بالشهر اللي فات"),
];

// **bold** → <b>
const rich = (s) => String(s).split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>));

function Bars({ chart }) {
  const t = useTheme();
  const max = Math.max(1, ...chart.values.map((v) => Math.abs(v)));
  return (
    <div className="mt-3">
      {chart.title && <div className="text-[11px] mb-1" style={{ color: t.textSoft }}>{chart.title}</div>}
      <div className="flex items-end gap-2" style={{ height: 96 }}>
        {chart.values.map((v, i) => (
          <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1 h-full min-w-0">
            <span className="text-[10.5px] font-bold tabular-nums">{fmtNum(v)}</span>
            <div className="w-full rounded-t-lg rounded-b" style={{ height: `${(Math.abs(v) / max) * 62}px`, background: t.ink, animation: "ml-grow-bar .6s cubic-bezier(.2,.8,.2,1)", transformOrigin: "bottom" }} />
            <span className="text-[10px] truncate w-full text-center" style={{ color: t.textSoft }}>{chart.labels[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Ask Mega Ledger: questions in Arabic, answers from your own numbers. */
export default function AskPanel({ state, fxRates, first }) {
  const t = useTheme();
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]); // { q, a?, chart?, error?, loading }
  const busy = items.some((x) => x.loading);
  const context = useMemo(() => buildAskContext(state, fxRates), [state, fxRates]);
  const inputRef = useRef(null);
  const ask = async (text) => {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    setQ("");
    const history = items.filter((x) => x.a).slice(-4).map((x) => ({ q: x.q, a: x.a }));
    setItems((p) => [...p, { q: question, loading: true }]);
    try {
      const token = await db.accessToken();
      const res = await askLedger(question, context, history, token);
      setItems((p) => p.map((x, i) => (i === p.length - 1 ? { q: question, a: res.answer, chart: res.chart } : x)));
    } catch (e) {
      setItems((p) => p.map((x, i) => (i === p.length - 1 ? { q: question, error: e.message } : x)));
    }
  };
  const asked = useRef(false); // a question handed over from the search is asked once
  useEffect(() => { if (first && !asked.current) { asked.current = true; ask(first); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <style>{`@keyframes ml-grow-bar{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes ml-blink{0%,80%,100%{opacity:.25}40%{opacity:1}}`}</style>
      <div className="l-field flex items-center gap-2 rounded-2xl ps-3 pe-1.5 py-1.5" style={{ background: t.card, border: `1px solid ${t.line}` }}>
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} dir="auto" placeholder={L("Ask about your money…", "اسأل عن فلوسك…")}
          className="flex-1 bg-transparent outline-none text-[14px]" style={{ color: t.text }} />
        <button onClick={() => ask()} disabled={!q.trim() || busy} className="rounded-xl flex items-center justify-center" style={{ width: 36, height: 36, background: t.ink, opacity: !q.trim() || busy ? 0.5 : 1 }}>
          <ArrowUp size={17} color="#fff" />
        </button>
      </div>
      {items.length === 0 && t.lux && <div className="mt-2" data-no-tr>{SUGGEST().map((s, i, all) => <button key={s} onClick={() => ask(s)} className="w-full text-[15px] text-start active:opacity-60" style={{ minHeight: 50, padding: "8px 0", borderBottom: i === all.length - 1 ? "none" : `1px solid ${t.line}` }}>{s}</button>)}</div>}
      {items.length === 0 && !t.lux && (
        <div className="flex flex-wrap gap-1.5 mt-2.5" dir={isAr() ? "rtl" : "ltr"}>
          {SUGGEST().map((s) => <button key={s} onClick={() => ask(s)} className="px-3 py-1.5 rounded-full text-[12.5px]" style={{ border: `1px solid ${t.line}`, background: t.card }}>{s}</button>)}
        </div>
      )}
      <div className="flex flex-col gap-3 mt-3">
        {items.slice().reverse().map((x, i) => (
          <div key={items.length - i} className="l-block rounded-2xl p-3.5" style={{ background: t.card, border: `1px solid ${t.line}` }}>
            <div className="text-[12.5px] font-semibold" dir="auto" style={{ color: t.textSoft }}>{x.q}</div>
            {x.loading ? (
              <div className="mt-2 flex gap-1">{[0, 1, 2].map((k) => <span key={k} className="rounded-full" style={{ width: 6, height: 6, background: t.textFaint, animation: `ml-blink 1s ${k * 0.15}s infinite` }} />)}</div>
            ) : x.error ? (
              <div className="mt-1.5 text-[13px]" style={{ color: t.red }}>{x.error}</div>
            ) : (
              <>
                <div className="mt-1.5 text-[14.5px] leading-7" dir="auto">{rich(x.a)}</div>
                {x.chart && <Bars chart={x.chart} />}
              </>
            )}
          </div>
        ))}
      </div>
      <div className="text-[11px] mt-3 text-center" style={{ color: t.textFaint }}>Answers come from your own numbers in the app, read by Claude. Check big decisions yourself.</div>
    </div>
  );
}
