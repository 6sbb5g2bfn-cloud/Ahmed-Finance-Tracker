import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Calculator } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { calc, press } from "../lib/calc";
import { L } from "../lib/i18n";

/* An amount that groups its thousands while you type (14,350). `value` and what
   onChange gets stay plain ("14350"), so nothing else has to know. */
const plain = (s) => {
  const x = String(s ?? "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g, ".").replace(/[^\d.]/g, "");
  const i = x.indexOf(".");
  return i < 0 ? x : x.slice(0, i + 1) + x.slice(i + 1).replace(/\./g, "");
};
const grouped = (s) => { const [a, b] = s.split("."); return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b != null ? `.${b}` : ""); };
export function AmountInput({ value, onChange, className = "", style, ...rest }) {
  const el = useRef(null), at = useRef(null); // how many characters of the plain number sit before the cursor
  const text = grouped(plain(value));
  useLayoutEffect(() => {
    if (at.current == null || !el.current) return;
    let n = at.current, i = 0;
    while (i < text.length && n > 0) { if (text[i] !== ",") n--; i++; }
    el.current.setSelectionRange(i, i); at.current = null;
  }, [text]);
  return (
    <input {...rest} ref={el} type="text" inputMode="decimal" autoComplete="off" value={text} className={className} style={{ fontVariantNumeric: "tabular-nums", ...style }}
      onChange={(e) => { at.current = plain(e.target.value.slice(0, e.target.selectionStart ?? undefined)).length; onChange(plain(e.target.value)); }} />
  );
}

/* A calculator that opens under an amount field. The field shows the answer
   as you go; the sum itself stays on the line above the keys. */

const KEYS = [["C", "⌫", "%", "÷"], ["7", "8", "9", "×"], ["4", "5", "6", "−"], ["1", "2", "3", "+"], ["0", ".", "ok"]];
const pretty = (e) => e.replace(/\d+(\.\d*)?/g, (n) => { const [a, b] = n.split("."); return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b != null ? `.${b}` : ""); }).replace(/([+−×÷])/g, " $1 ").trim();

export function CalcToggle({ open, onClick, color }) {
  const t = useTheme();
  return (
    <button type="button" onClick={() => { document.activeElement?.blur?.(); onClick(); }} aria-pressed={open} aria-label={L("Calculator", "آلة حاسبة")}
      className="shrink-0 flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44, marginInlineEnd: -8, color: color || (open ? t.ink : t.textSoft) }}>
      <Calculator size={21} strokeWidth={1.6} />
    </button>
  );
}

export function CalcPad({ value, onChange, onDone }) {
  const t = useTheme();
  const [expr, setExpr] = useState(String(value ?? ""));
  const sent = useRef(String(value ?? ""));
  // typed in the field itself, or changed by the form: start again from that
  useEffect(() => { const v = String(value ?? ""); if (v !== sent.current) { sent.current = v; setExpr(v); } }, [value]);
  const hit = (k) => {
    if (k === "ok") return onDone();
    const next = press(expr, k), v = calc(next);
    setExpr(next); sent.current = v == null ? "" : String(v);
    return onChange(sent.current);
  };
  const sum = /\d[+−×÷%]/.test(expr);
  return (
    <div dir="ltr" data-no-tr className="mt-2 rounded-[18px] overflow-hidden" style={{ background: t.card, border: `1px solid ${t.line}` }}>
      <div className="flex items-baseline justify-between gap-3 px-4 text-[14px] tabular-nums" style={{ height: 38, lineHeight: "38px", color: t.textSoft }}>
        <span className="truncate" style={{ direction: "rtl" }}><bdi dir="ltr">{pretty(expr) || "0"}</bdi></span>
        {sum && calc(expr) != null && <span className="shrink-0 font-semibold" style={{ color: t.text }}>= {pretty(String(calc(expr)).replace("-", "−"))}</span>}
      </div>
      {KEYS.map((row, r) => (
        <div key={r} className="grid grid-cols-4" style={{ borderTop: `1px solid ${t.line}` }}>
          {row.map((k) => {
            const op = "÷×−+%".includes(k), done = k === "ok";
            return (
              <button type="button" key={k} onClick={() => hit(k)} aria-label={k === "⌫" ? L("Delete the last one", "امسح آخر رقم") : k === "C" ? L("Clear", "امسح الكل") : undefined}
                className={`active:opacity-50 ${done ? "col-span-2" : ""}`}
                style={{ height: 48, fontSize: done ? 15 : 20, fontWeight: done ? 600 : 400, background: done ? t.ink : "transparent", color: done ? "#fff" : op ? t.ink : k === "C" || k === "⌫" ? t.textSoft : t.text, borderInlineStart: k === row[0] ? "none" : `1px solid ${t.line}` }}>
                {done ? L("Done", "تمام") : k}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
