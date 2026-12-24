import { memo, useId, useRef, useState } from "react";
import { FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { CARD_LOOKS, POT_LOOKS } from "../lib/pots";
import { CARD_R } from "../lib/scenes";
import { mix } from "../lib/color";
import { isMoneyHidden, fmtNum } from "../lib/utils";
import { L, isAr } from "../lib/i18n";
import { useTheme } from "../context/ThemeContext";

/* The wallet look: soft banknote-coloured cards, one behind the other, each
   with its own engraved seal. Used by the home page and by the Pots page. */

export const cardBg = (look) => CARD_LOOKS[look].bg;
// The colour at a card's top corner, for the phone's status bar above it.
export const cardTop = (look) => { const c = CARD_LOOKS[look]; return c.kind === "glass" ? mix(c.from, "#FFFFFF", 0.62) : c.from; };
const half = (side, cut) => `radial-gradient(circle 9px at ${side} ${cut}, transparent 8.6px, #000 9.2px)`;
const EDGES = {
  soft: () => "inset 0 1px 0 rgba(255,255,255,.75)", ticket: () => "inset 0 1px 0 rgba(255,255,255,.6)",
  glass: (c) => `inset 0 0 0 1px rgba(255,255,255,.6), inset 0 1.5px 0 rgba(255,255,255,.95), 0 12px 20px -18px ${c.ink}`,
  deep: () => "inset 0 1px 0 rgba(255,255,255,.24), inset 0 0 0 1px rgba(255,255,255,.07)",
  frame: (c) => `inset 0 0 0 1.25px ${c.line}, inset 0 0 0 4.25px ${c.from}, inset 0 0 0 5px ${c.line}73`,
  note: (c) => `inset 0 0 0 1px ${c.line}A6, inset 0 0 0 5px ${c.from}, inset 0 0 0 5.75px ${c.line}8C`,
};
/* A coloured card, made the way that's picked in Settings. Everything printed on it takes its inks
   from here (--c-ink and the rest), so a card can be light or deep without its contents knowing.
   band: it's the top of a page. cut: where a ticket is notched. lift: it lies over the card behind it. */
export const skin = (look, o) => skinOf(CARD_LOOKS[look], o);
export function skinOf(c, { band, r, cut = "50%", lift } = {}) {
  const R = r ?? CARD_R[c.kind], ticket = c.kind === "ticket";
  const s = { background: c.bg, color: c.ink, "--c-ink": c.ink, "--c-sub": c.sub, "--c-line": c.line, "--c-bad": c.bad };
  if (band) {
    const teeth = "radial-gradient(circle 5px at 50% 100%, transparent 4.6px, #000 5.2px) 50% 100% / 14px 100% repeat-x";
    return ticket ? { ...s, WebkitMask: teeth, mask: teeth } : { ...s, borderRadius: `0 0 ${R}px ${R}px`, ...(c.kind === "frame" || c.kind === "note" ? { boxShadow: `inset 0 -1.25px 0 ${c.line}` } : {}) };
  }
  const edge = `${lift ? "0 -10px 22px -16px rgba(27,39,66,.45), " : ""}${EDGES[c.kind](c)}`;
  if (!ticket) return { ...s, borderRadius: R, boxShadow: edge };
  const mask = `${half("0", cut)} 0 0 / 51% 100% no-repeat, ${half("100%", cut)} 100% 0 / 51% 100% no-repeat`;
  return { ...s, background: `repeating-linear-gradient(90deg, ${c.line}99 0 4px, transparent 4px 9px) 50% ${cut} / calc(100% - 36px) 1px no-repeat, ${c.bg}`, borderRadius: R, boxShadow: edge, WebkitMask: mask, mask };
}
export const EASE = "cubic-bezier(.2,.8,.2,1)";

const whole = (n) => Math.round(n || 0) + 0; // + 0: never "-0"
export const money = (n) => { const v = whole(n); return `${v < 0 && !isMoneyHidden() ? "−" : ""}${fmtNum(Math.abs(v))}`; };

/* Numbers stay left-to-right inside Arabic text. */
export const Num = ({ children, className = "", style }) => <bdi dir="ltr" className={className} style={style}>{children}</bdi>;

export const ltr = (s) => `\u2066${s}\u2069`; // the same for text that isn't JSX: keeps "+5,000" from turning into "5,000+"

/* ---------- seals, 96 × 96, drawn like the small medallions on a banknote ---------- */
const f1 = (v) => Math.round(v * 10) / 10;
const circle = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
const pt = (r, a) => `${f1(48 + r * Math.cos(a))} ${f1(48 + r * Math.sin(a))}`;
const ray = (r0, r1, a) => `M${pt(r0, a)}L${pt(r1, a)}`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const SEALS = {
  waves: () => times(12, (i) => `M-4 ${f1(8 + i * 7.3)}${`q6 ${f1(-(3 + i * 0.32))} 12 0t12 0`.repeat(5)}`),
  arches: () => times(6, (i) => { const r = f1(5 + i * 6.2); return `M${f1(48 - r)} 92V56a${r} ${r} 0 0 1 ${f1(2 * r)} 0V92`; }) + "M4 78H96",
  rosette: () => times(10, (i) => { const a = (i * 18 * Math.PI) / 180, x = 39 * Math.cos(a), y = 39 * Math.sin(a); return `M${f1(48 - x)} ${f1(48 - y)}a39 13 ${i * 18} 1 0 ${f1(2 * x)} ${f1(2 * y)}a39 13 ${i * 18} 1 0 ${f1(-2 * x)} ${f1(-2 * y)}`; }),
  // the app's own: the gold seal on the icon, as a line drawing
  mark: () => times(10, (i) => { const a = (i * 18 * Math.PI) / 180, x = 39 * Math.cos(a), y = 39 * Math.sin(a); return `M${f1(48 - x)} ${f1(48 - y)}a39 25 ${i * 18} 1 0 ${f1(2 * x)} ${f1(2 * y)}a39 25 ${i * 18} 1 0 ${f1(-2 * x)} ${f1(-2 * y)}`; })
    + "M32.7 34.1L38.8 34.1L48 52.3L57.2 34.1L63.3 34.1L63.3 61.9L58.4 61.9L58.4 41.5L49.7 59.1L46.3 59.1L37.6 41.5L37.6 61.9L32.7 61.9Z",
  rise: () => times(11, (i) => `M2 ${f1(84 - i * 0.6)}C38 ${f1(83 - i * 1.2)} 62 ${f1(80 - i * 4.4)} 94 ${f1(84 - i * 8.4)}`),
  bank: () => [31, 23, 15].map((w) => `M${48 - w} 38L48 ${f1(38 - w * 0.52)}L${48 + w} 38Z`).join("") + "M15 42H81M17 45.5H79"
    + [22, 35, 48, 61, 74].flatMap((x) => [-3, 0, 3].map((o) => `M${x + o} 45.5V68`)).join("") + "M17 68H79M14 72H82M10 76H86",
  days: ({ n = 31, done = 0 }) => times(n, (i) => ray(i < done ? 20 : 31, 38, (i / n) * 2 * Math.PI - Math.PI / 2)) + circle(48, 48, 14) + circle(48, 48, 10),
  moire: () => [34, 62].flatMap((c) => [5, 11, 17, 23, 29, 35, 41, 47].map((r) => circle(c, 48, r))).join(""),
  sun: () => times(44, (i) => ray(18, i % 2 ? 30 : 38, (i / 44) * 2 * Math.PI)) + [14, 10, 6].map((r) => circle(48, 48, r)).join(""),
  moon: () => times(9, (i) => circle(48 + i * 2.7, 48 - i * 1.1, 33 - i * 2.9)),
  house: () => times(6, (i) => { const w = 5 + i * 6.2, y = 60 - i * 1.6; return `M${f1(48 - w)} 92V${f1(y)}L48 ${f1(y - w * 0.78)}L${f1(48 + w)} ${f1(y)}V92`; }) + "M4 78H96",
};
const drawn = {};
export const sealPath = (kind, arg) => { const k = kind + JSON.stringify(arg || 0); return (drawn[k] = drawn[k] || (SEALS[kind] || SEALS.rosette)(arg || {})); };

export const Seal = memo(function Seal({ kind, arg, color, size = 84 }) {
  const id = "seal" + useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" stroke={color} strokeWidth="1.15" aria-hidden="true" style={{ display: "block" }}>
      <defs><clipPath id={id}><circle cx="48" cy="48" r="41" /></clipPath></defs>
      <path d={sealPath(kind, arg)} clipPath={`url(#${id})`} />
      <circle cx="48" cy="48" r="41" /><circle cx="48" cy="48" r="45.5" />
    </svg>
  );
});

/* ---------- small pieces that go inside a card ---------- */
export function Bar({ parts, look, h = 8 }) {
  return (
    <div className="flex overflow-hidden" style={{ gap: 2, height: h, borderRadius: h, background: `color-mix(in srgb, var(--c-ink, ${POT_LOOKS[look].ink}) 15%, transparent)` }}>
      {parts.map(([w, c], i) => w > 0 && <div key={i} style={{ width: `${Math.min(100, w)}%`, background: c, transition: "width .6s" }} />)}
    </div>
  );
}
export function Two({ look, start, end, top = 8 }) {
  return <div className="flex justify-between gap-3 text-[12px] leading-4" style={{ marginTop: top, color: `var(--c-sub, ${POT_LOOKS[look].sub})` }}><span className="truncate">{start}</span><span className="shrink-0">{end}</span></div>;
}
export const Foot = ({ children, top = 8 }) => <div className="text-[12.5px] font-medium truncate" style={{ lineHeight: "18px", marginTop: top }}>{children}</div>;

/* What's printed on a card and on the top of its page: name, figure, a line under it, and the seal. */
export function Face({ seal, sealArg, name, aside, amount, text, sub, foot, children }) {
  return (
    <div className="relative px-5 pb-6" data-no-tr>
      <div className="absolute" style={{ insetInlineEnd: 20, top: 0 }}><Seal kind={seal} arg={sealArg} color="var(--c-line)" size={96} /></div>
      <div className="flex items-center" style={{ height: 24, paddingInlineEnd: 112 }}><h1 className="text-[17px] font-semibold truncate" style={{ lineHeight: "24px" }}><bdi>{name}</bdi></h1>{aside}</div>
      <div className="truncate" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 40, lineHeight: "50px", letterSpacing: -1.2, marginTop: 2, paddingInlineEnd: 104 }}><Num>{text ?? money(amount)}</Num></div>
      {sub && <div className="text-[13.5px]" style={{ lineHeight: "19px", marginTop: 2, color: "var(--c-sub)", paddingInlineEnd: 112 }}>{sub}</div>}
      {foot && <div className="text-[13.5px]" style={{ lineHeight: "19px", marginTop: 14 }}>{foot}</div>}
      {children}
    </div>
  );
}

/* The ledger look: a tapped card slides up and becomes the top of its page. */
function Opening({ c, from, on, paper }) {
  const move = (what) => what.split(" ").map((p) => `${p} .34s ${EASE}`).join(", "), small = 0.87; // the card's print is a little smaller than the page's
  return (
    <div className="fixed inset-0 z-30" aria-hidden="true">
      <div className="absolute inset-0" style={{ background: paper, opacity: on ? 1 : 0, transition: "opacity .26s" }} />
      <div className="absolute overflow-hidden" style={{ ...skin(c.look, { band: true }), left: on ? 0 : from.left, top: on ? 0 : from.top, width: on ? "100vw" : from.width, height: on ? "calc(env(safe-area-inset-top) + 214px)" : from.height, borderRadius: on ? "0 0 var(--ml-cr) var(--ml-cr)" : "var(--ml-cr)", transition: move("left top width height border-radius") }}>
        <div className="absolute top-0" style={{ insetInlineStart: 0, width: on ? "100vw" : from.width / small, transformOrigin: isAr() ? "top right" : "top left", transform: on ? "translateY(calc(env(safe-area-inset-top) + 52px))" : `translateY(12px) scale(${small})`, transition: move("transform width") }}>
          <Face seal={c.seal} sealArg={c.sealArg} name={c.name} amount={c.amount} sub={c.sub} />
        </div>
      </div>
    </div>
  );
}

/* ---------- the stack on the home page ----------
   Every card shows its name and number all the time. Tap one to bring it to
   the front; tap the one in front to open its page (it grows into it). */
const STEP = 44, FRONT = 194;
export function WalletStack({ cards, onOpen }) {
  const t = useTheme();
  const [picked, setPicked] = useState([]); // brought forward, latest first
  const [grow, setGrow] = useState(null);
  const refs = useRef({});
  const ids = cards.map((c) => c.id);
  const order = [...picked.filter((id) => ids.includes(id)), ...ids.filter((id) => !picked.includes(id))];
  const n = cards.length;
  if (!n) return null;
  const open = (c) => {
    if (c.tap) return c.tap();
    if (!c.nav) return undefined;
    const r = refs.current[c.id]?.getBoundingClientRect();
    if (!r || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return onOpen(c.nav);
    setGrow({ c, bg: cardBg(c.look), from: r, on: false });
    requestAnimationFrame(() => requestAnimationFrame(() => setGrow((g) => g && { ...g, on: true })));
    setTimeout(() => { onOpen(c.nav); setGrow(null); }, 340);
    return undefined;
  };
  return (
    <div className="relative" data-tour="wallet" data-no-tr style={{ height: (n - 1) * STEP + FRONT }}>
      {cards.map((c) => {
        const i = order.indexOf(c.id), front = i === 0, short = !front && CARD_LOOKS[c.look].kind === "ticket"; // a ticket's notch shows the page, not the card behind it
        const fade = (on) => ({ opacity: on ? 1 : 0, transition: "opacity .3s" });
        return (
          <section key={c.id} data-tour={`card-${c.id}`} data-front={front ? "" : undefined} ref={(el) => { refs.current[c.id] = el; }} onClick={front ? () => open(c) : undefined}
            className="absolute inset-x-0 top-0 motion-reduce:!transition-none"
            style={{ ...skin(c.look, { lift: true, cut: "105px" }), height: short ? STEP + 60 : FRONT, transform: `translateY(${(n - 1 - i) * STEP}px)`, zIndex: n - i, transition: `transform .45s ${EASE}, height .45s ${EASE}`, cursor: "pointer", visibility: t.lux && grow?.c.id === c.id ? "hidden" : undefined }}>
            <div className="absolute" style={{ insetInlineEnd: 16, top: 13, ...fade(front) }}><Seal kind={c.seal} arg={c.sealArg} color="var(--c-line)" /></div>
            <button data-tour={`strip-${c.id}`} onClick={(e) => { if (front) return; e.stopPropagation(); setPicked((p) => [c.id, ...p.filter((x) => x !== c.id)]); }}
              aria-label={front ? L(`Open ${c.name}`, `افتح ${c.name}`) : L(`Bring ${c.name} to the front`, `هات ${c.name} قدام`)}
              className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 text-start" style={{ height: STEP, padding: "0 18px" }}>
              <span className="flex-1 min-w-0 flex items-baseline gap-2"><span className="shrink-0 max-w-full truncate text-[15px] font-semibold">{c.name}</span>
                {c.stat && <span className="min-w-0 truncate text-[12px] font-medium" style={{ color: "var(--c-sub)", ...fade(!front) }}>{c.stat}</span>}</span>
              <Num className="text-[16px] font-bold shrink-0" style={fade(!front)}>{money(c.amount)}</Num>
            </button>
            <div className="absolute" aria-hidden={!front} style={{ insetInline: 18, top: 41, pointerEvents: "none", ...fade(front) }}>
              <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 34, lineHeight: "38px", letterSpacing: -1 }}><Num>{money(c.amount)}</Num></div>
              <div className="text-[13px] truncate" style={{ lineHeight: "18px", marginTop: 2, color: "var(--c-sub)", maxWidth: "calc(100% - 92px)" }}>{c.sub}</div>
              <div style={{ marginTop: 11 }}>{c.body}</div>
            </div>
          </section>
        );
      })}
      {grow && t.lux && <Opening {...grow} paper={t.bg} />}
      {grow && !t.lux && <div className="fixed z-[60]" style={{ background: grow.bg, left: grow.on ? 0 : grow.from.left, top: grow.on ? 0 : grow.from.top, width: grow.on ? "100vw" : grow.from.width, height: grow.on ? "100vh" : grow.from.height, borderRadius: grow.on ? 0 : 24, transition: `all .34s ${EASE}` }} />}
    </div>
  );
}
