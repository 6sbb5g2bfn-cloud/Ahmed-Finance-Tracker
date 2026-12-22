import { useEffect, useLayoutEffect, useState } from "react";
import { useTheme } from "../context/ThemeContext";

/* First-run guided tour: dims the screen, spotlights one part of the app at a
   time and explains it. Targets are elements with data-tour="…". */
export const TOUR_STEPS = [
  { title: "Welcome to Mega Ledger", text: "A quick tour of where everything lives. It takes about a minute. You can skip it and replay it from Settings any time." },
  { target: "hero", title: "Your money at a glance", text: "Net worth is cash plus assets, minus what you owe. Cash and assets are split below it, with what you can still spend this month." },
  { target: "wallet", title: "Your cards", text: "Every card keeps its number in view. Tap one to bring it to the front, then tap it again to open its page." },
  { target: "hide", title: "Hide amounts", text: "Showing the app to someone? Tap the eye and every number turns into dots. Tap again to bring them back." },
  { target: "add", title: "Add or scan", text: "Add an expense, income or transfer, or scan a receipt (photos or a PDF). The reader lists the items and files each one under the right category." },
  { target: "nav-transactions", title: "Activity", text: "Everything you've recorded. Search, filter and sort; a receipt split across categories shows one row per category." },
  { target: "nav-wealth", title: "Net worth", text: "Everything you own and owe. Tap any number to go deeper: accounts, assets, investments, the emergency fund." },
  { target: "nav-funds", title: "Pots", text: "What your money is for: each pot shows what it holds and how far it has to go. Move money between them, or update them from a screenshot." },
  { target: "nav-menu", title: "Menu", text: "Every screen in one place, with a search that also finds your accounts, assets and categories." },
  { target: "settings", title: "Settings", text: "Categories, currency, notifications, Face ID, and logging bank SMS automatically from your iPhone." },
  { title: "You're set", text: "Start by adding an account and your first transaction. Your recap arrives at the start of each month." },
];

export default function Tour({ onDone, steps: all = TOUR_STEPS }) {
  const t = useTheme();
  const [steps] = useState(() => all.filter((s) => !s.target || document.querySelector(`[data-tour="${s.target}"]`))); // only what's on this home page
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const s = steps[i];

  useLayoutEffect(() => {
    const el = s.target ? document.querySelector(`[data-tour="${s.target}"]`) : null;
    if (!el) { setRect(null); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const measure = () => { const r = el.getBoundingClientRect(); setRect({ x: r.left, y: r.top, w: r.width, h: r.height }); };
    const id = setTimeout(measure, 350);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { clearTimeout(id); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [i]); // eslint-disable-line

  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  const pad = 8;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const below = rect ? rect.y + rect.h / 2 < vh / 2 : false;
  const cardStyle = rect
    ? (below ? { top: Math.min(rect.y + rect.h + pad + 14, vh - 230) } : { bottom: Math.max(vh - rect.y + pad + 14, 16) })
    : { top: "50%", transform: "translateY(-50%)" };

  return (
    <div className="fixed inset-0 z-[90]" style={{ pointerEvents: "auto" }}>
      {rect ? (
        <div style={{ position: "fixed", left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2, borderRadius: 22,
          boxShadow: "0 0 0 9999px rgba(10,10,20,0.68)", border: "2px solid rgba(255,255,255,0.85)", transition: "all .35s ease", pointerEvents: "none" }} />
      ) : <div className="fixed inset-0" style={{ background: "rgba(10,10,20,0.68)" }} />}
      <div className="fixed left-3 right-3 mx-auto rounded-[22px] p-5" style={{ maxWidth: 460, background: t.card, color: t.text, boxShadow: "0 12px 40px rgba(0,0,0,.35)", transition: "all .35s ease", ...cardStyle }}>
        <div className="flex items-center justify-between">
          <span className="text-[13px]" style={{ color: t.textSoft }}>{i + 1} of {steps.length}</span>
          {i < steps.length - 1 && <button onClick={onDone} className="text-[14px] font-medium" style={{ color: t.ink }}>Skip</button>}
        </div>
        <div className="text-[20px] font-bold mt-1.5">{s.title}</div>
        <div className="text-[14px] mt-1.5 leading-relaxed" style={{ color: t.textSoft }}>{s.text}</div>
        <div className="flex gap-2 mt-4">
          {i > 0 && <button onClick={() => setI(i - 1)} className="px-5 py-3 rounded-2xl text-[15px] font-medium" style={{ border: `1px solid ${t.line}` }}>Previous</button>}
          <button onClick={() => (i < steps.length - 1 ? setI(i + 1) : onDone())} className="flex-1 py-3 rounded-2xl text-[15px] font-semibold" style={{ background: t.ink, color: "#fff" }}>
            {i < steps.length - 1 ? (i === 0 ? "Show me" : "Next") : "Let's go"}
          </button>
        </div>
        <div className="flex justify-center gap-1.5 mt-4">
          {steps.map((_, j) => <span key={j} className="rounded-full" style={{ width: j === i ? 16 : 6, height: 6, background: j === i ? t.ink : t.line, transition: "width .25s" }} />)}
        </div>
      </div>
    </div>
  );
}
