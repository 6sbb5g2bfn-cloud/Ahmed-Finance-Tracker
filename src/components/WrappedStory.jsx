import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { FONT_UI, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { useTheme } from "../context/ThemeContext";
import { CARD_LOOKS } from "../lib/pots";
import { Seal, cardBg } from "./Wallet";

const TONES = { teal: "#085041", purple: "#26215C", coral: "#712B13", blue: "#0C447C", pink: "#72243E", amber: "#633806" };
const CONFETTI = ["#FAC775", "#9FE1CB", "#F4C0D1", "#B5D4F4", "#FFFFFF"];
const CARDS = { teal: ["teal", "moire"], purple: ["mauve", "rosette"], coral: ["peach", "sun"], blue: ["sky", "bank"], pink: ["rose", "house"], amber: ["gold", "waves"] }; // the ledger look
const DURATION = 4800;

function CountTo({ value }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf; const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1100); setV(value * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{fmtNum(v)}</>;
}

export default function WrappedStory({ wrapped, onClose }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const timer = useRef();
  const cards = wrapped.cards;
  const c = cards[i];
  const lux = useTheme().lux, [look, seal] = CARDS[c.tone] || CARDS.teal, k = lux ? CARD_LOOKS[look] : null;

  useEffect(() => {
    setShown(false);
    const a = setTimeout(() => setShown(true), 60);
    clearTimeout(timer.current);
    if (!c.end) timer.current = setTimeout(() => setI((x) => Math.min(x + 1, cards.length - 1)), DURATION);
    return () => { clearTimeout(a); clearTimeout(timer.current); };
  }, [i]); // eslint-disable-line

  const tap = (e) => {
    const x = e.clientX / window.innerWidth;
    if (x < 0.3) setI((v) => Math.max(0, v - 1));
    else if (c.end) onClose();
    else setI((v) => Math.min(cards.length - 1, v + 1));
  };

  return (
    <div onClick={tap} className="fixed inset-0 z-[80] select-none" style={{ background: k ? cardBg(look) : TONES[c.tone] || TONES.teal, color: k ? k.ink : "#F1EFE8", fontFamily: FONT_UI, transition: "background .5s ease" }}>
      <style>{`@keyframes ml-fall{to{transform:translateY(110vh) rotate(600deg);opacity:0}} @keyframes ml-fill{from{width:0}to{width:100%}}`}</style>
      <div className="absolute left-3 right-3 flex gap-1" style={{ top: "calc(env(safe-area-inset-top) + 10px)" }}>
        {cards.map((_, j) => (
          <div key={j} className="flex-1 rounded-full overflow-hidden" style={{ height: k ? 2 : 3, background: k ? k.ink + "30" : "rgba(255,255,255,.3)" }}>
            <div key={`${j}-${i}`} style={{ height: "100%", background: k ? k.ink : "#fff", width: j < i ? "100%" : 0, animation: j === i && !c.end ? `ml-fill ${DURATION}ms linear forwards` : j === i ? "none" : undefined, ...(j === i && c.end ? { width: "100%" } : {}) }} />
          </div>
        ))}
      </div>
      <div className="absolute left-4 right-4 flex items-center justify-between" style={{ top: "calc(env(safe-area-inset-top) + 22px)" }}>
        <span className="text-[12px]" style={{ opacity: k ? 1 : 0.75, color: k?.sub }}>{k ? "Mega Ledger" : "Mega Ledger · Monthly recap"}</span>
        <button onClick={(e) => { e.stopPropagation(); onClose(); }} aria-label="Close" className="p-2 -mr-2"><X size={k ? 24 : 20} color={k ? k.ink : "#fff"} /></button>
      </div>
      {k && <div className="absolute" style={{ insetInlineStart: 24, top: "calc(env(safe-area-inset-top) + 96px)" }}><Seal kind={seal} color={k.line} size={148} /></div>}
      {c.end && !k && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {Array.from({ length: 46 }).map((_, k) => {
            const s = 5 + ((k * 37) % 7);
            return <span key={k} style={{ position: "absolute", top: -14, left: `${(k * 53) % 100}%`, width: s, height: s * 1.6, borderRadius: 2, background: CONFETTI[k % 5],
              animation: `ml-fall ${1.6 + ((k * 13) % 14) / 10}s ${((k * 7) % 6) / 10}s ease-in forwards` }} />;
          })}
        </div>
      )}
      <div className="absolute left-6 right-6" style={{ bottom: "calc(env(safe-area-inset-bottom) + 56px)", opacity: shown ? 1 : 0, transform: shown ? "none" : "translateY(16px)", transition: "opacity .45s ease, transform .45s ease" }}>
        <div className="text-[22px] font-medium mb-1.5" dir="auto">{c.title}</div>
        <div className="text-[14px] mb-3" style={{ opacity: k ? 1 : 0.75, color: k?.sub }}>{c.kicker}</div>
        {c.end
          ? <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 64, lineHeight: 1 }}>Well done</div>
          : <div><span style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 64, lineHeight: 1, letterSpacing: -1, fontVariantNumeric: "tabular-nums" }}>{k ? fmtNum(Math.round(c.value)) : <CountTo key={i} value={c.value} />}</span> <span className="text-[16px]" style={{ opacity: 0.75 }}>{c.unit}</span></div>}
        <div className="text-[15px] mt-4 leading-relaxed" style={{ opacity: 0.88 }} dir="auto">{c.text}</div>
        <div className="text-[11px] mt-8" style={{ opacity: 0.55 }}>{c.end ? "Tap to close" : k ? "Tap for the next one" : "Tap for next · tap left to go back"}</div>
      </div>
    </div>
  );
}
