import { FONT_UI } from "../lib/constants";
import { POT_LOOKS } from "../lib/pots";
import { L, isAr } from "../lib/i18n";
import { Num, Seal, sealPath } from "./Wallet";

/* Pieces of the ledger look (Settings → Theme → Ledger): a page opens as the
   card it belongs to, lists are ruled lines on paper, and a total sits on a
   double line. The plain styling is in ledger.css. */

// What sits between two facts on one line. (Arabic keeps the dot: its translations are matched with it.)
export const dot = (t) => (t.lux && !isAr() ? ", " : " · ");
// The same for a line that arrives already written; the older looks' tick marks go too.
export const plain = (t, s) => (t.lux && typeof s === "string" ? s.replace(/^✓ | ✓$/g, "").replace(/ · /g, dot(t)).replace(/(^|\s)-(?=\d)/g, "$1\u2212") : s);

/* One line of an index: name, dotted leaders, figure. */
export function IndexRow({ id, name, value, note, onClick }) {
  return (
    <button data-id={id} onClick={onClick} className="w-full flex items-baseline gap-2 text-start active:opacity-60" style={{ minHeight: 44, paddingTop: 11 }}>
      <span className="shrink-0 text-[15.5px] truncate" style={{ maxWidth: "68%" }}><bdi>{name}</bdi></span>
      {value != null && value !== "" && <span className="flex-1 l-leader" aria-hidden="true" />}
      {value != null && value !== "" && <span className="shrink-0 text-[14px] l-soft"><bdi>{value}</bdi>{note && <span className="text-[12px]"> {note}</span>}</span>}
    </button>
  );
}

/* The last line of a list: what it adds up to, on a double line. */
export function Total({ label = L("Total", "الإجمالي"), value, cur }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pt-3" data-no-tr>
      <span className="text-[14px] l-soft">{label}</span>
      <span className="l-total text-[16px] font-semibold"><Num>{value}</Num>{cur && <span className="text-[12px] font-medium l-soft"> {cur}</span>}</span>
    </div>
  );
}

/* Figures side by side, with a line between them. */
export function Strip({ items }) {
  return (
    <div className="l-strip grid" data-no-tr style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((x) => {
        const T = x.onClick ? "button" : "div";
        return <T key={x.label} onClick={x.onClick} className={`min-w-0 flex flex-col justify-between text-start ${x.onClick ? "active:opacity-60" : ""}`}>
          <span className="text-[12px] l-soft" style={{ lineHeight: "16px" }}>{x.label}</span>
          <span className="block text-[16px] font-semibold truncate" style={{ lineHeight: "22px", marginTop: 3, color: x.color }}><Num>{x.value}</Num></span>
        </T>;
      })}
    </div>
  );
}

/* What a figure is made of: one line in the parts' colours, then each part. */
export function Parts({ parts, h = 6 }) {
  const all = parts.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
  return <div className="flex overflow-hidden" style={{ height: h, gap: 2 }}>{parts.map((p, i) => p.v > 0 && <div key={i} style={{ flex: `${p.v / all} 1 0`, minWidth: 2, background: p.color }} />)}</div>;
}
export const Dot = ({ color }) => <span className="inline-block shrink-0 rounded-full" style={{ width: 8, height: 8, background: color, marginInlineEnd: 9 }} />;

/* An icon you can tap, without a box around it. */
export function IconBtn({ label, onClick, disabled, children, ...rest }) {
  return <button onClick={onClick} disabled={disabled} aria-label={label} className="l-icon flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44, opacity: disabled ? 0.3 : 1 }} {...rest}>{children}</button>;
}

/* Achievements are struck as seals. */
const BADGE_SEALS = { first10: ["rise", "sage"], tx100: ["moire", "teal"], tx1000: ["bank", "sky"], streak7: ["days", "peach", { n: 7, done: 7 }], streak30: ["days", "rose", { n: 30, done: 30 }], receipts10: ["waves", "sand"],
  underbudget: ["sun", "gold"], saver20: ["arches", "sage"], ef50: ["rosette", "sky"], ef100: ["rosette", "blue"], zakat: ["moon", "iris"], debtfree: ["house", "rose"] };
export function BadgeSeal({ id, earned = true, size = 64, faint }) {
  const [kind, look, arg] = BADGE_SEALS[id] || ["rosette", "blue"];
  return <Seal kind={kind} arg={arg} size={size} color={earned ? POT_LOOKS[look].line : faint} />;
}

/* While your numbers load, the seal engraves itself. */
export function SealLoader({ t }) {
  return (
    <div className="flex flex-col items-center justify-center" style={{ minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FONT_UI }} role="status" aria-label={L("Loading", "بيحمّل")}>
      <svg className="l-draw" width="116" height="116" viewBox="0 0 96 96" fill="none" stroke="currentColor" strokeWidth=".9" aria-hidden="true">
        <path d={sealPath("rosette")} /><circle cx="48" cy="48" r="41" /><circle cx="48" cy="48" r="45.5" />
      </svg>
      <div className="mt-6 text-[17px]" data-no-tr>Mega Ledger</div>
    </div>
  );
}

/* The add button: a coin, with a milled edge. */
const EDGE = Array.from({ length: 72 }, (_, i) => { const a = (i * 5 * Math.PI) / 180, p = (r) => `${(28 + r * Math.cos(a)).toFixed(2)} ${(28 + r * Math.sin(a)).toFixed(2)}`; return `M${p(23.2)}L${p(26.6)}`; }).join("");
export function Coin({ ink, paper, size = 58 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true" style={{ display: "block" }}>
      <path d={EDGE} stroke={ink} strokeWidth=".9" /><circle cx="28" cy="28" r="27.4" stroke={ink} strokeWidth=".8" />
      <circle cx="28" cy="28" r="22" fill={ink} /><circle cx="28" cy="28" r="19.4" stroke={paper} strokeOpacity=".45" strokeWidth=".7" />
      <path d="M28 20.5V35.5M20.5 28H35.5" stroke={paper} strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
