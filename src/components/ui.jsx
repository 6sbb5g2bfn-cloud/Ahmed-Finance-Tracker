import { Plus, X, Tag } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useEffect, useRef, useState } from "react";
import { FONT_DISPLAY, FONT_UI, FONT_NUM, NUM_WEIGHT, ICONS } from "../lib/constants";
import { fmtNum, clamp } from "../lib/utils";

export function CategoryIcon({ category, size = 16, color }) {
  const t = useTheme();
  const Cmp = (category && ICONS[category.icon]) || Tag;
  return <Cmp size={size} color={color || t.text} strokeWidth={1.8} />;
}

export function IconBadge({ children, bg, size = 34 }) {
  return (
    <div className="flex items-center justify-center rounded-xl shrink-0" style={{ width: size, height: size, background: bg }}>
      {children}
    </div>
  );
}

export function Screen({ children }) {
  const t = useTheme();
  return (
    <div className="min-h-full pb-28" style={{ background: t.bg, color: t.text, fontFamily: FONT_UI, paddingTop: "env(safe-area-inset-top)" }}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }) {
  const t = useTheme();
  return (
    <div className="flex items-center justify-between px-4 mt-6 mb-2">
      <h2 className="text-[15px] font-bold" style={{ color: t.text }}>{children}</h2>
      {right}
    </div>
  );
}

export function Card({ children, className = "", style = {}, onClick }) {
  const t = useTheme();
  return (
    <div onClick={onClick} className={"rounded-[22px] " + (onClick ? "active:opacity-80 " : "") + className} style={{ background: t.card, border: `1px solid ${t.cardBorder || t.line}`, boxShadow: t.cardShadow || "none", ...style }}>
      {children}
    </div>
  );
}

export function Row({ left, right, onClick, className = "", noBorder }) {
  const t = useTheme();
  return (
    <div onClick={onClick} className={"flex items-center justify-between gap-3 px-4 py-3 " + (onClick ? "active:opacity-60 " : "") + className}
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
    <span className={sizeClass} style={{ fontFamily: hero ? FONT_NUM : FONT_DISPLAY, fontVariantNumeric: "tabular-nums", color, fontWeight: hero ? NUM_WEIGHT : 700, ...(hero ? { fontSize: size === "xxl" ? 42 : 34, letterSpacing: -0.5 } : {}) }}>
      {prefix}{hero ? <Odometer value={value} /> : fmtNum(value)}
    </span>
  );
}

export function ProgressBar({ pct, color, bg, height = 8 }) {
  const t = useTheme();
  const p = clamp(pct, 0, 100);
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height, background: bg || t.bgAlt }}>
      <div className="h-full rounded-full" style={{ width: `${p}%`, background: color || t.green, transition: "width .4s ease" }} />
    </div>
  );
}

export function EmptyState({ icon, title, subtitle, actionLabel, onAction }) {
  const t = useTheme();
  return (
    <div className="flex flex-col items-center text-center px-8 py-12">
      <div className="mb-3" style={{ color: t.textFaint }}>{icon}</div>
      <div className="text-[15px] font-medium mb-1" style={{ color: t.text }}>{title}</div>
      {subtitle && <div className="text-[13px] mb-4" style={{ color: t.textSoft }}>{subtitle}</div>}
      {actionLabel && (
        <button onClick={onAction} className="flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium" style={{ background: t.ink, color: t.bg }}>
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
      className={"flex items-center justify-center gap-1.5 rounded-full text-[14px] font-medium px-5 py-3 active:opacity-70 " + (full ? "w-full" : "")}
      style={{ background: disabled ? t.textFaint : t.ink, color: "#FFFFFF", fontWeight: 600, opacity: disabled ? 0.5 : 1, ...style }}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, full, danger }) {
  const t = useTheme();
  return (
    <button onClick={onClick} className={"flex items-center justify-center gap-1.5 rounded-full text-[14px] font-medium px-5 py-3 active:opacity-60 " + (full ? "w-full" : "")}
      style={{ background: "transparent", color: danger ? t.red : t.text, border: `1px solid ${danger ? t.red : t.lineStrong}` }}>
      {children}
    </button>
  );
}

export function FieldLabel({ children }) {
  const t = useTheme();
  return <div className="text-[12px] font-medium mb-1.5" style={{ color: t.textSoft }}>{children}</div>;
}

export function TextInput({ value, onChange, placeholder, type = "text", inputMode, autoFocus, step, onBlur }) {
  const t = useTheme();
  return (
    <input autoFocus={autoFocus} type={type} step={step} inputMode={inputMode} value={value}
      onChange={(e) => onChange(e.target.value)} onBlur={onBlur} placeholder={placeholder}
      className="w-full px-3.5 py-3 rounded-2xl text-[15px] outline-none"
      style={{ background: t.card, color: t.text, border: `1px solid ${t.line}`, fontFamily: FONT_UI }} />
  );
}

export function SelectPills({ options, value, onChange, getLabel, getId }) {
  const t = useTheme();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const id = getId ? getId(opt) : opt.id;
        const label = getLabel ? getLabel(opt) : opt.label;
        const active = value === id;
        return (
          <button key={id} onClick={() => onChange(id)} className="px-3.5 py-2 rounded-full text-[13px] font-medium active:opacity-70"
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
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" style={{ maxWidth: 480, margin: "0 auto" }}>
      <div className="absolute inset-0" style={{ background: "rgba(10,14,12,0.5)" }} onClick={onClose} />
      <div className="relative rounded-t-3xl flex flex-col" style={{ background: t.bg, maxHeight: "88vh", boxShadow: "0 -8px 30px rgba(0,0,0,0.25)" }}>
        <div className="flex items-center justify-between px-4 pt-4 pb-3" style={{ borderBottom: `1px solid ${t.line}` }}>
          <div className="text-[17px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{title}</div>
          <button onClick={onClose} className="p-1.5 rounded-full active:opacity-60" style={{ background: t.bgAlt }}>
            <X size={16} color={t.text} />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="px-4 py-3" style={{ borderTop: `1px solid ${t.line}`, background: t.bg }}>{footer}</div>}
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
        <span className="truncate" style={{ opacity: open ? 1 : 0, transition: "opacity .2s .15s" }}>{shown}</span>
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
