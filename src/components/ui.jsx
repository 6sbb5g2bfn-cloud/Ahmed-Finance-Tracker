import { Plus, X, Tag, ChevronLeft } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FONT_DISPLAY, FONT_UI, FONT_NUM, NUM_WEIGHT, ICONS } from "../lib/constants";
import { fmtNum, clamp } from "../lib/utils";
import { L } from "../lib/i18n";
import { statusColor } from "../lib/opening";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";
import { Face, cardBg } from "./Wallet";
import { POT_LOOKS } from "../lib/pots";

/* Where the last tap happened: a sheet opened right after it grows out of
   that card or row instead of just appearing. Anything with data-grow counts. */
let lastOrigin = null;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => {
    const el = e.target?.closest?.("[data-grow]");
    lastOrigin = el ? { rect: el.getBoundingClientRect(), t: Date.now() } : null;
  }, true);
}
const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function CategoryIcon({ category, size = 16, color }) {
  const t = useTheme();
  const Cmp = (category && ICONS[category.icon]) || Tag;
  return <Cmp size={size} color={color || t.text} strokeWidth={1.8} />;
}

export function IconBadge({ children, bg, size = 34 }) {
  return (
    <div className="l-badge flex items-center justify-center rounded-xl shrink-0" style={{ width: size, height: size, background: bg }}>
      {children}
    </div>
  );
}

/* Where you are: App fills this with the trail of pages you opened
   (Home › Wealth › Accounts). Every page shows it on top, with a back button. */
export const NavCtx = createContext(null);

// The pages next to this one, in the place the menu keeps them. They take the trail's line.
function Tabs({ nav, ink, soft }) {
  const box = useRef(null), [more, setMore] = useState([false, false]); // tabs hidden before, and after
  const see = () => { const el = box.current; if (!el) return; const x = Math.abs(el.scrollLeft), max = el.scrollWidth - el.clientWidth; setMore((m) => (m[0] === x > 3 && m[1] === x < max - 3 ? m : [x > 3, x < max - 3])); };
  const fade = `linear-gradient(to ${L("right", "left")}, ${more[0] ? "transparent, #000 26px" : "#000, #000"}, ${more[1] ? "#000 calc(100% - 34px), transparent" : "#000, #000"})`;
  useEffect(() => { const el = box.current, on = el?.querySelector("[aria-current]"); if (on) el.scrollLeft += on.getBoundingClientRect().left + on.offsetWidth / 2 - el.getBoundingClientRect().left - el.offsetWidth / 2; see(); }, [nav.at]);
  return (
    <div ref={box} onScroll={see} className="flex-1 min-w-0 flex overflow-x-auto" style={{ gap: 20, scrollbarWidth: "none", maskImage: fade, WebkitMaskImage: fade }}>
      {nav.tabs.map(([id, name]) => { const on = id === nav.at; return (
        <button key={id} onClick={() => !on && nav.onTab(id)} aria-current={on ? "page" : undefined} className="relative shrink-0 text-[14.5px] active:opacity-60" style={{ minHeight: 44, color: on ? ink : soft, fontWeight: on ? 600 : 400 }}>{name}{on && <span className="absolute inset-x-0" style={{ bottom: 8, height: 1.5, borderRadius: 1, background: ink }} />}</button>); })}
    </div>
  );
}

export function NavTrail({ look, right }) {
  const t = useTheme();
  const nav = useContext(NavCtx);
  const deep = !!nav && nav.trail.length > 1;
  if (t.lux) {
    // The page's own name is printed right under this, so the trail stops at the page before it.
    if (!deep && !right && !nav?.tabs) return <div style={{ height: 14 }} />;
    const ink = look ? POT_LOOKS[look].ink : t.text, soft = look ? POT_LOOKS[look].sub : t.textSoft;
    return (
      <div className="px-5 flex items-center justify-between gap-3" data-no-tr style={{ minHeight: 52, color: ink }}>
        <div className={`flex items-center min-w-0 ${nav?.tabs ? "flex-1" : ""}`}>
          {deep && <button onClick={nav.onBack} aria-label={L("Back", "رجوع")} className="shrink-0 flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44, marginInlineStart: -15 }}><ChevronLeft size={24} /></button>}
          {nav?.tabs ? <Tabs nav={nav} ink={ink} soft={soft} /> : deep && nav.trail.slice(0, -1).map((c, i) => (
            <button key={i} onClick={() => nav.onJump(i)} className="text-[14px] truncate active:opacity-60" style={{ color: soft, maxWidth: nav.trail.length > 3 ? 110 : 210, minHeight: 44 }}>{i > 0 && <span className="mx-1.5">{L("›", "‹")}</span>}<bdi>{c}</bdi></button>
          ))}
        </div>
        {right && <div className="shrink-0 flex items-center" style={{ marginInlineEnd: -12 }}>{right}</div>}
      </div>
    );
  }
  if (!deep && !nav?.tabs) return null;
  if (nav.tabs) return (
    <div className="px-4 pt-3 flex items-center gap-3" data-no-tr>
      {deep && <button onClick={nav.onBack} aria-label="Back" className="shrink-0 rounded-full flex items-center justify-center active:opacity-60" style={{ width: 36, height: 36, background: t.card, border: `1px solid ${t.line}` }}><ChevronLeft size={18} color={t.text} /></button>}
      <Tabs nav={nav} ink={t.text} soft={t.textSoft} />
    </div>
  );
  return (
    <div className="px-4 pt-3 flex items-center gap-2.5" data-no-tr>
      <button onClick={nav.onBack} aria-label="Back" className="shrink-0 rounded-full flex items-center justify-center active:opacity-60"
        style={{ width: 36, height: 36, background: t.card, border: `1px solid ${t.line}` }}>
        <ChevronLeft size={18} color={t.text} />
      </button>
      <div className="flex items-center flex-wrap gap-x-1 gap-y-0.5 text-[12px] min-w-0">
        {nav.trail.map((c, i) => {
          const last = i === nav.trail.length - 1;
          return (
            <span key={i} className="flex items-center gap-1 min-w-0">
              {i > 0 && <span style={{ color: t.textFaint }}>{L("›", "‹")}</span>}
              {last ? <span className="font-semibold truncate" style={{ color: t.text, maxWidth: 160 }}><bdi>{c}</bdi></span>
                : <button onClick={() => nav.onJump(i)} className="font-semibold truncate active:opacity-60" style={{ color: t.ink, maxWidth: 130 }}><bdi>{c}</bdi></button>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* `band` is the card this page belongs to: in the ledger look the page opens as that card. */
export function Screen({ children, band }) {
  const t = useTheme();
  const top = t.lux && band;
  useEffect(() => { // the phone's status bar carries on the colour of the page's top
    statusColor(top ? POT_LOOKS[band.look].from : t.top || (t.lux ? t.bg : "#F4F5FA"));
  }, [top ? band.look : "", t.bg]); // eslint-disable-line react-hooks/exhaustive-deps
  if (top) return (
    <div className="min-h-full pb-28" style={{ background: t.mist ? "transparent" : t.bg, color: t.text, fontFamily: FONT_UI }}>
      <header style={{ background: cardBg(band.look), paddingTop: "env(safe-area-inset-top)", borderRadius: "0 0 24px 24px" }}>
        <NavTrail look={band.look} right={band.right} />
        <Face {...band} />
      </header>
      {children}
    </div>
  );
  return (
    <div className="min-h-full pb-28" style={{ background: t.mist ? "transparent" : t.bg, color: t.text, fontFamily: FONT_UI, paddingTop: "env(safe-area-inset-top)" }}>
      <NavTrail />
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }) {
  const t = useTheme();
  return (
    <div className="l-sec flex items-center justify-between px-4 mt-6 mb-2">
      <h2 className="text-[15px] font-bold" style={{ color: t.text }}>{children}</h2>
      {right}
    </div>
  );
}

export function Card({ children, className = "", style = {}, onClick }) {
  const t = useTheme();
  return (
    <div onClick={onClick} data-grow={onClick ? "" : undefined} className={"l-card rounded-[22px] " + (onClick ? "active:opacity-80 " : "") + className} style={{ background: t.card, border: `1px solid ${t.cardBorder || t.line}`, boxShadow: t.cardShadow || "none", ...style }}>
      {children}
    </div>
  );
}

export function Row({ left, right, onClick, className = "", noBorder }) {
  const t = useTheme();
  return (
    <div onClick={onClick} data-grow={onClick ? "" : undefined} className={"l-row flex items-center justify-between gap-3 px-4 py-3 " + (onClick ? "active:opacity-60 " : "") + className}
      style={{ borderBottom: noBorder ? "none" : `1px solid ${t.line}` }}>
      {left}
      {right}
    </div>
  );
}

// A number that glides to its new value (and counts up the first time it shows).
export function CountUp({ value, duration = 900 }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    let raf; const start = from.current, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / duration), e = 1 - Math.pow(1 - p, 3);
      const cur = start + (value - start) * e; setV(cur); from.current = cur;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{fmtNum(v)}</>;
}

export function Amount({ value, size = "base", tone, prefix = "" }) {
  const t = useTheme();
  const color = tone === "pos" ? t.green : tone === "neg" ? t.red : tone === "gold" ? t.gold : t.text;
  const sizeClass = { xs: "text-xs", sm: "text-sm", base: "text-base", lg: "text-xl", xl: "text-3xl", xxl: "text-4xl" }[size];
  const hero = size === "xl" || size === "xxl";
  return (
    <span className={sizeClass} style={{ fontFamily: hero ? FONT_NUM : FONT_DISPLAY, fontVariantNumeric: "tabular-nums", color, fontWeight: hero ? NUM_WEIGHT : t.lux ? 500 : 700, ...(hero ? { fontSize: size === "xxl" ? 42 : 34, letterSpacing: -0.5 } : {}) }}>
      {t.lux && prefix === "-" ? "−" : prefix}{hero ? <Odometer value={value} /> : fmtNum(value)}
    </span>
  );
}

export function ProgressBar({ pct, color, bg, height = 8 }) {
  const t = useTheme();
  const p = clamp(pct, 0, 100);
  return (
    <div className="l-bar w-full rounded-full overflow-hidden" style={{ height, background: bg || t.bgAlt }}>
      <div className="h-full rounded-full" style={{ width: `${p}%`, background: t.lux && (!color || color === t.green) ? t.ink : color || t.green, transition: "width .4s ease" }} />
    </div>
  );
}

export function EmptyState({ icon, title, subtitle, actionLabel, onAction }) {
  const t = useTheme();
  return (
    <div className="l-empty flex flex-col items-center text-center px-8 py-12">
      <div className="l-empty-icon mb-3" style={{ color: t.textFaint }}>{icon}</div>
      <div className="text-[15px] font-medium mb-1" style={{ color: t.text }}>{title}</div>
      {subtitle && <div className="text-[13px] mb-4" style={{ color: t.textSoft }}>{subtitle}</div>}
      {actionLabel && (
        <button onClick={onAction} className="l-btn flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium" style={{ background: t.ink, color: t.lux ? "#fff" : t.bg }}>
          <Plus size={15} /> {actionLabel}
        </button>
      )}
    </div>
  );
}

export function PrimaryButton({ children, onClick, full, disabled, style = {} }) {
  const t = useTheme();
  return (
    <button onClick={onClick} disabled={disabled}
      className={"l-btn flex items-center justify-center gap-1.5 rounded-full text-[14px] font-medium px-5 py-3 active:opacity-70 " + (full ? "w-full" : "")}
      style={{ background: disabled ? t.textFaint : t.ink, color: "#FFFFFF", fontWeight: t.lux ? 500 : 600, opacity: disabled ? 0.5 : 1, ...style }}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, full, danger }) {
  const t = useTheme();
  return (
    <button onClick={onClick} className={"l-btn flex items-center justify-center gap-1.5 rounded-full text-[14px] font-medium px-5 py-3 active:opacity-60 " + (full ? "w-full" : "")}
      style={{ background: "transparent", color: danger ? t.red : t.text, border: `1px solid ${danger ? t.red : t.lineStrong}` }}>
      {children}
    </button>
  );
}

export function FieldLabel({ children }) {
  const t = useTheme();
  return <div className="l-label text-[12px] font-medium mb-1.5" style={{ color: t.textSoft }}>{children}</div>;
}

// `calc` puts a calculator next to the field.
export function TextInput({ value, onChange, placeholder, type = "text", inputMode, autoFocus, step, onBlur, calc }) {
  const t = useTheme();
  const [pad, setPad] = useState(false);
  const look = { background: t.card, color: t.text, border: `1px solid ${t.line}`, fontFamily: FONT_UI };
  if (!calc) return (
    <input autoFocus={autoFocus} type={type} step={step} inputMode={inputMode} value={value}
      onChange={(e) => onChange(e.target.value)} onBlur={onBlur} placeholder={placeholder}
      className="l-field w-full px-3.5 py-3 rounded-2xl text-[15px] outline-none" style={look} />
  );
  return (
    <div>
      <div className="l-field flex items-center rounded-2xl ps-3.5 pe-2" style={look}>
        <AmountInput autoFocus={autoFocus} value={value} onChange={onChange} onBlur={onBlur} placeholder={placeholder} className="flex-1 min-w-0 py-3 text-[15px] outline-none bg-transparent" style={{ color: t.text }} />
        <CalcToggle open={pad} onClick={() => setPad(!pad)} />
      </div>
      {pad && <CalcPad value={value} onChange={onChange} onDone={() => setPad(false)} />}
    </div>
  );
}

/* The ledger look's choices. A few short ones share one ruled strip; a long list
   keeps to a line or two, yours first, with the rest behind "More". */
function Choice({ options, value, onChange, idOf, labelOf, rank, rows = 1 }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [lead, setLead] = useState(value); // what the short version starts with
  const mine = useRef(value);
  useEffect(() => { if (value !== mine.current) { mine.current = value; setLead(value); } }, [value]); // filled in by a scan, or your voice
  const pick = (id) => { mine.current = id; if (open) { setLead(id); setOpen(false); } onChange(id); };
  const room = (Math.min(window.innerWidth, 480) - 40 - options.length * 16) / 7.9; // letters that fit on one strip
  if (options.length < 5 && options.reduce((s, o) => s + String(labelOf(o)).length, 0) <= room) return (
    <div className="l-seg flex">
      {options.map((o) => { const id = idOf(o), on = value === id; return <button key={id} type="button" onClick={() => pick(id)} aria-pressed={on} className="flex-auto px-2 text-[14px] whitespace-nowrap active:opacity-70" style={{ minHeight: 44, background: on ? t.ink : "transparent", color: on ? "#fff" : t.text }}>{labelOf(o)}</button>; })}
    </div>
  );
  const long = options.length > 6, short = long && !open;
  const list = short ? [...options].sort((a, b) => (idOf(b) === lead) - (idOf(a) === lead) || (rank ? (rank(idOf(b)) || 0) - (rank(idOf(a)) || 0) : 0)) : options;
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1 min-w-0 flex flex-wrap gap-2 overflow-hidden" style={{ maxHeight: short ? rows * 42 + (rows - 1) * 8 + 2 : "none", padding: 1, margin: -1 }}>
        {list.map((o) => { const id = idOf(o), on = value === id; return <button key={id} type="button" onClick={() => pick(id)} aria-pressed={on} className="l-chip text-[14px] active:opacity-70 truncate" style={{ height: 42, maxWidth: "100%", padding: "0 13px", borderRadius: 10, background: on ? t.ink : "transparent", color: on ? "#fff" : t.text, border: `1px solid ${on ? t.ink : t.lineStrong}` }}>{labelOf(o)}</button>; })}
      </div>
      {long && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="shrink-0 text-[14px] active:opacity-60" data-no-tr style={{ height: 42, color: t.blue }}>{open ? L("Less", "أقل") : L("More", "أكتر")}</button>}
    </div>
  );
}

export function SelectPills({ options, value, onChange, getLabel, getId, rank, rows }) {
  const t = useTheme();
  if (t.lux) return <Choice options={options} value={value} onChange={onChange} rank={rank} rows={rows} idOf={getId || ((o) => o.id)} labelOf={getLabel || ((o) => o.label)} />;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const id = getId ? getId(opt) : opt.id;
        const label = getLabel ? getLabel(opt) : opt.label;
        const active = value === id;
        return (
          <button key={id} onClick={() => onChange(id)} className="l-chip px-3.5 py-2 rounded-full text-[13px] font-medium active:opacity-70"
            style={{ background: active ? t.ink : t.card, color: active ? "#FFFFFF" : t.text, border: `1px solid ${active ? t.ink : t.line}` }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Sheet({ open, onClose, title, children, footer }) {
  const t = useTheme();
  const panel = useRef(null), shade = useRef(null), body = useRef(null);
  // Opening: grow out of the card/row that was just tapped (FLIP), or slide up.
  useLayoutEffect(() => {
    if (!open || !panel.current || reduceMotion() || !panel.current.animate) return;
    const p = panel.current, pr = p.getBoundingClientRect();
    const o = lastOrigin && Date.now() - lastOrigin.t < 700 ? lastOrigin.rect : null;
    lastOrigin = null;
    const ease = "cubic-bezier(.2,.85,.25,1)";
    shade.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    if (o && o.width > 40) {
      const sx = o.width / pr.width, sy = Math.max(0.05, o.height / pr.height);
      const dx = o.left + o.width / 2 - (pr.left + pr.width / 2), dy = o.top + o.height / 2 - (pr.top + pr.height / 2);
      p.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: "18px", opacity: 0.9 },
        { transform: "none", borderRadius: "24px 24px 0 0", opacity: 1 },
      ], { duration: 380, easing: ease });
      body.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    } else {
      p.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 340, easing: ease });
    }
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ maxWidth: 480, margin: "0 auto" }}>
      <div ref={shade} className="absolute inset-0" style={{ background: "rgba(10,14,12,0.5)" }} onClick={onClose} />
      <div ref={panel} className="l-sheet relative rounded-t-3xl flex flex-col" style={{ background: t.bg, color: t.text, maxHeight: "88vh", boxShadow: "0 -8px 30px rgba(0,0,0,0.25)", transformOrigin: "center" }}>
        <div ref={body} className="flex flex-col min-h-0">
        <div className="l-sheet-head flex items-center justify-between px-4 pt-4 pb-3" style={{ borderBottom: `1px solid ${t.line}` }}>
          <div className="text-[17px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{title}</div>
          <button onClick={onClose} aria-label={t.lux ? L("Close", "اقفل") : undefined} className="l-round p-1.5 rounded-full active:opacity-60" style={{ background: t.bgAlt }}>
            <X size={t.lux ? 22 : 16} color={t.text} />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="px-4 py-3" style={{ borderTop: `1px solid ${t.line}`, background: t.bg }}>{footer}</div>}
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, onCancel, onConfirm, confirmLabel = "Delete", danger = true }) {
  const t = useTheme();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-6" style={{ maxWidth: 480, margin: "0 auto" }}>
      <div className="absolute inset-0" style={{ background: "rgba(10,14,12,0.55)" }} onClick={onCancel} />
      <div className="relative rounded-2xl p-5 w-full" style={{ background: t.card, border: `1px solid ${t.line}` }}>
        <div className="text-[15px] font-medium mb-1.5">{title}</div>
        <div className="text-[13px] mb-4" style={{ color: t.textSoft }}>{message}</div>
        <div className="flex gap-2">
          <GhostButton onClick={onCancel} full>Cancel</GhostButton>
          <PrimaryButton onClick={onConfirm} full style={danger ? { background: t.red } : {}}>{confirmLabel}</PrimaryButton>
        </div>
      </div>
    </div>
  );
}

// Island-style toast: a black pill that grows out of the top of the screen, then shrinks away.
export function Toast({ message }) {
  const t = useTheme();
  const [shown, setShown] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (message) { setShown(message); const id = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(id); }
    setOpen(false);
    const id = setTimeout(() => setShown(null), 380);
    return () => clearTimeout(id);
  }, [message]);
  if (!shown) return null;
  const bad = /wrong|couldn|failed|error|run supabase|isn't|not /i.test(shown);
  return (
    <div className="fixed left-0 right-0 z-[95] flex justify-center pointer-events-none" style={{ top: "calc(env(safe-area-inset-top) + 8px)" }}>
      <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-[13px] font-medium"
        style={{ background: "#000", color: "#fff", borderRadius: 26, height: open ? 46 : 30, maxWidth: open ? 360 : 110, width: "auto",
          padding: open ? "0 18px" : "0 12px", opacity: open ? 1 : 0.85, transition: "all .42s cubic-bezier(.2,.8,.2,1)", boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: bad ? "#FF6B8A" : "#5DCAA5", flexShrink: 0 }} />
        <span className="truncate" style={{ opacity: open ? 1 : 0, transition: "opacity .2s .15s" }}>{t.lux ? shown.replace(/\s*✓$/, "") : shown}</span>
      </div>
    </div>
  );
}

// Digits that roll into place like an odometer (falls back to dots when amounts are hidden).
export function Odometer({ value }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const id = setTimeout(() => setShown(value), 60); return () => clearTimeout(id); }, [value]);
  const text = fmtNum(shown);
  if (!/\d/.test(text)) return <>{text}</>;
  return (
    <span style={{ display: "inline-flex", direction: "ltr" }}>
      {[...text].map((ch, i) => /\d/.test(ch) ? (
        <span key={i} style={{ display: "inline-block", height: "1.1em", overflow: "hidden", lineHeight: "1.1em" }}>
          <span style={{ display: "block", transform: `translateY(-${Number(ch) * 10}%)`, transition: `transform ${0.7 + (i % 4) * 0.08}s cubic-bezier(.2,.8,.2,1)` }}>
            {"0123456789".split("").map((d) => <span key={d} style={{ display: "block", height: "1.1em" }}>{d}</span>)}
          </span>
        </span>
      ) : <span key={i}>{ch}</span>)}
    </span>
  );
}

// Grey outline of the home page while data loads.
export function HomeSkeleton({ t }) {
  const blk = (h, w = "100%", r = 14, mt = 10) => <div style={{ height: h, width: w, borderRadius: r, marginTop: mt, background: t.line, animation: "ml-pulse 1.1s ease-in-out infinite" }} />;
  return (
    <div style={{ minHeight: "100vh", background: t.bg, padding: "calc(env(safe-area-inset-top) + 24px) 16px 0", maxWidth: 480, margin: "0 auto" }}>
      <style>{`@keyframes ml-pulse{0%,100%{opacity:.5}50%{opacity:1}}`}</style>
      <div style={{ display: "flex", justifyContent: "space-between" }}><div style={{ flex: 1 }}>{blk(12, "45%", 6, 0)}{blk(22, "65%", 8, 8)}</div>{blk(36, 36, 18, 0)}</div>
      {blk(206, "100%", 26, 30)}
      {blk(44, "100%", 16, 18)}
      <div style={{ display: "flex", gap: 8 }}>{blk(62, "33%")}{blk(62, "33%")}{blk(62, "33%")}</div>
      {blk(120, "100%", 18, 14)}
    </div>
  );
}


/* A glass that fills with gently moving liquid up to `pct` (0–1). */
export function LiquidGlass({ pct = 0, width = 120, height = 150, top, bottom, color = "#4F6BEA", color2 = "#3B3FB6", glass = "rgba(255,255,255,.14)", stroke = "rgba(255,255,255,.35)", ink = "#fff" }) {
  const id = useRef("lg" + Math.random().toString(36).slice(2, 8)).current;
  const p = Math.max(0, Math.min(1, pct));
  const inner = height - 8, y = 4 + inner * (1 - p) - 6;
  const wave = (yy, amp) => `M0 ${yy} Q ${width / 4} ${yy - amp} ${width / 2} ${yy} T ${width} ${yy} T ${width * 1.5} ${yy} T ${width * 2} ${yy} V ${height + 40} H 0 Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <clipPath id={id + "c"}><rect x="3" y="3" width={width - 6} height={height - 6} rx={Math.min(28, width / 4)} /></clipPath>
        <linearGradient id={id + "g"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color2} /></linearGradient>
        <style>{`@keyframes ${id}a{from{transform:translateX(0)}to{transform:translateX(-${width}px)}}@keyframes ${id}b{from{transform:translateX(-${width}px)}to{transform:translateX(0)}}`}</style>
      </defs>
      <rect x="3" y="3" width={width - 6} height={height - 6} rx={Math.min(28, width / 4)} fill={glass} />
      <g clipPath={`url(#${id}c)`}>
        <g style={{ transform: `translateY(${y}px)`, transition: "transform 1.2s cubic-bezier(.3,.8,.3,1)" }}>
          <path d={wave(10, -8)} fill={color} opacity=".45" style={{ animation: `${id}b 3.4s linear infinite` }} />
          <path d={wave(12, 8)} fill={`url(#${id}g)`} style={{ animation: `${id}a 2.5s linear infinite` }} />
        </g>
      </g>
      <rect x="3" y="3" width={width - 6} height={height - 6} rx={Math.min(28, width / 4)} fill="none" stroke={stroke} strokeWidth="1.5" />
      {top != null && <text x={width / 2} y={height / 2 - 2} textAnchor="middle" fontSize={Math.round(width / 5)} fontWeight="800" fill={p > 0.55 ? "#fff" : ink} style={{ fontFamily: FONT_NUM }}>{top}</text>}
      {bottom != null && <text x={width / 2} y={height / 2 + 16} textAnchor="middle" fontSize="10.5" fill={p > 0.45 ? "rgba(255,255,255,.85)" : ink} opacity=".8">{bottom}</text>}
    </svg>
  );
}

/* A row you can swipe: right = repeat, left = reveal delete. Press and hold = menu. */
export function SwipeRow({ children, onRepeat, onDelete, onLongPress }) {
  const t = useTheme();
  const front = useRef(null);
  const st = useRef({ x0: null, y0: 0, dx: 0, moved: false, timer: null, open: false, horiz: null });
  const [bg, setBg] = useState("transparent");
  const set = (x, anim = true) => { if (!front.current) return; front.current.style.transition = anim ? "transform .25s ease" : "none"; front.current.style.transform = x ? `translateX(${x}px)` : ""; };
  const down = (e) => {
    const s = st.current; s.x0 = e.clientX; s.y0 = e.clientY; s.dx = 0; s.moved = false; s.horiz = null;
    clearTimeout(s.timer);
    if (onLongPress) s.timer = setTimeout(() => { if (!s.moved) { s.x0 = null; s.suppress = true; navigator.vibrate?.(12); onLongPress(front.current?.getBoundingClientRect()); } }, 480);
  };
  const move = (e) => {
    const s = st.current; if (s.x0 == null) return;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    if (s.horiz == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { s.horiz = Math.abs(dx) > Math.abs(dy); s.moved = true; clearTimeout(s.timer); }
    if (!s.horiz) return;
    s.dx = (s.open ? -88 : 0) + dx;
    const x = Math.max(onDelete ? -120 : 0, Math.min(onRepeat ? 110 : 0, s.dx));
    setBg(x > 0 ? t.green : x < 0 ? t.red : "transparent");
    set(x, false);
  };
  const up = () => {
    const s = st.current; clearTimeout(s.timer);
    if (s.x0 == null) return; s.x0 = null;
    if (!s.horiz) return;
    s.suppress = true;
    if (s.dx > 70 && onRepeat) { set(110); navigator.vibrate?.(10); setTimeout(() => { set(0); setBg("transparent"); onRepeat(); }, 260); s.open = false; }
    else if (s.dx < -60 && onDelete) { set(-88); s.open = true; }
    else { set(0); s.open = false; setTimeout(() => setBg("transparent"), 250); }
  };
  const clickCapture = (e) => {
    const s = st.current;
    if (s.suppress) { s.suppress = false; e.stopPropagation(); e.preventDefault(); return; }
    if (s.open) { e.stopPropagation(); s.open = false; set(0); setTimeout(() => setBg("transparent"), 250); }
  };
  return (
    <div className="relative overflow-hidden" style={{ touchAction: "pan-y" }}>
      <div className="absolute inset-0 flex items-center justify-between px-4 text-[12px] font-bold" style={{ background: bg, color: "#fff", visibility: bg === "transparent" ? "hidden" : undefined }}>
        <span>{t.lux ? "Repeat today" : "↻ Repeat today"}</span>
        <button onClick={(e) => { e.stopPropagation(); st.current.open = false; set(0); onDelete?.(); }} className="h-full px-2 font-bold" style={{ color: "#fff" }}>Delete</button>
      </div>
      <div ref={front} style={{ background: t.mist && bg === "transparent" ? "transparent" : t.card, position: "relative", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={clickCapture} onContextMenu={(e) => onLongPress && e.preventDefault()}>
        {children}
      </div>
    </div>
  );
}

/* Long-press menu: blurred page, the pressed row lifted, actions under it. */
export function QuickMenu({ open, rect, preview, actions, onClose }) {
  const t = useTheme();
  if (!open) return null;
  const top = rect ? Math.min(Math.max(rect.top, 70), window.innerHeight - 80 - actions.length * 46 - (rect.height || 60)) : 120;
  return (
    <div className="fixed inset-0 z-[70]" style={{ maxWidth: 480, margin: "0 auto", background: "rgba(10,12,20,.18)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", animation: "ml-fadein .18s ease" }} onClick={onClose}>
      <div className="absolute left-4 right-4" style={{ top }}>
        <div className="rounded-2xl overflow-hidden" style={{ background: t.card, boxShadow: "0 20px 44px -14px rgba(0,0,0,.4)", transform: "scale(1.03)", transition: "transform .2s" }}>{preview}</div>
        <div className="mt-2 rounded-2xl overflow-hidden" style={{ background: t.card, boxShadow: "0 16px 36px -16px rgba(0,0,0,.4)", width: "70%" }}>
          {actions.map((a, i) => (
            <button key={a.label} onClick={(e) => { e.stopPropagation(); onClose(); a.onClick(); }} className="w-full flex items-center justify-between px-4 py-3 text-[14px]"
              style={{ borderTop: i ? `1px solid ${t.line}` : "none", color: a.danger ? t.red : t.text }}>{a.label}{a.icon}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
