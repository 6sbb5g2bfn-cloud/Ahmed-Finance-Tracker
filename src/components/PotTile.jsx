import { useId } from "react";
import { FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { POT_LOOKS, tr } from "../lib/pots";
import { mix } from "../lib/color";
import { isAr } from "../lib/i18n";
import { Num, money, sealPath } from "./Wallet";

export const doorInk = (look) => { const k = POT_LOOKS[look]; return { from: k.from, to: k.to, ...(k.own || k) }; };
const hasGoal = (p) => p.pct != null && p.kind !== "invest" && p.kind !== "living";
function Words({ name, line, sub, mid }) {
  return (
    <span className="block min-w-0">
      <span className="block font-semibold" style={{ fontSize: mid ? 14.5 : 13.5, lineHeight: "19px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}><bdi>{name}</bdi></span>
      {line && <span className="block text-[12.5px]" style={{ lineHeight: "17px", marginTop: 2, color: sub }}>{line}</span>}
    </span>
  );
}
const Figure = ({ v, w, low, big, color }) => <Num className="block truncate" style={{ color, textAlign: isAr() ? "right" : "left", fontFamily: FONT_NUM, fontWeight: big || w > 130 ? NUM_WEIGHT : 500, fontSize: low ? 18 : big ? 31 : w > 130 ? 25 : w > 104 ? 18.5 : 16, lineHeight: 1.25, letterSpacing: big ? -0.8 : -0.2 }}>{money(v)}</Num>;

// The wheel turns, the door swings open, and then the pot's page comes in: how long before it does.
export const OPEN_MS = 720;

/* A pot is drawn as the door of a deposit box: an inner panel, two hinges, and its seal as the dial.
   The marks round the dial fill as the pot gets nearer its goal. */
export function doorOf(look) {
  const k = doorInk(look);
  return { background: `linear-gradient(168deg, ${mix(k.from, "#FFFFFF", 0.55)}, ${mix(k.to, k.line, 0.12)} 62%, ${mix(k.to, k.line, 0.34)})`, color: k.ink, borderRadius: 14,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 ${k.ink}40, inset 0 0 0 1px ${k.ink}26, 0 1px 1px ${k.ink}30, 0 8px 14px -8px ${k.ink}80` };
}
export function Door({ look }) {
  const k = doorInk(look), hinge = (at) => <span className="absolute" style={{ insetInlineStart: 2.5, ...at, width: 5, height: "13%", maxHeight: 28, borderRadius: 2.5, background: `linear-gradient(90deg, ${mix(k.to, k.ink, 0.45)}, ${mix(k.from, "#FFFFFF", 0.6)} 45%, ${mix(k.to, k.ink, 0.55)})` }} />;
  return <><span className="absolute" style={{ inset: 7, insetInlineStart: 11, borderRadius: 9, boxShadow: `inset 0 1px 1px ${k.ink}3A, inset 0 0 0 .75px ${k.ink}2E, 0 1px 0 rgba(255,255,255,.85)` }} />{hinge({ top: "15%" })}{hinge({ bottom: "15%" })}</>;
}
// turn: "open" while its door opens, "shut" while it closes again, "rest" on a page that opened without its door.
export function Dial({ p, size, turn }) {
  const kind = p.medal, k = doorInk(p.look), pct = hasGoal(p) ? Math.min(1, p.pct) : null;
  const id = "d" + useId().replace(/:/g, ""), n = size > 80 ? 60 : 40;
  const wheel = { className: turn ? `l-wheel-${turn}` : undefined, style: { transformOrigin: "48px 48px" } }; // the light on the metal stays where it is
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true" style={{ display: "block", overflow: "visible", filter: `drop-shadow(0 ${size / 30}px ${size / 24}px ${k.ink}55)` }}>
      <defs>
        <linearGradient id={id + "a"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor={mix(k.from, k.to, 0.5)} /><stop offset="1" stopColor={mix(k.to, k.ink, 0.35)} /></linearGradient>
        <linearGradient id={id + "b"} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor={mix(k.to, k.line, 0.25)} /></linearGradient>
        <clipPath id={id + "c"}><circle cx="48" cy="48" r="38" /></clipPath>
      </defs>
      <circle cx="48" cy="48" r="47" fill={`url(#${id}a)`} />
      <g {...wheel}>{Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2, on = pct != null && i / n < pct, r0 = 38, x = Math.cos(a), y = Math.sin(a); return <path key={i} d={`M${(48 + r0 * x).toFixed(1)} ${(48 + r0 * y).toFixed(1)}L${(48 + 44 * x).toFixed(1)} ${(48 + 44 * y).toFixed(1)}`} stroke={k.ink} strokeOpacity={on ? 1 : 0.22} strokeWidth={on ? 1.9 : 1.2} strokeLinecap="round" />; })}</g>
      <circle cx="48" cy="48" r="33.5" fill={`url(#${id}b)`} stroke={k.ink} strokeOpacity=".22" strokeWidth=".8" />
      <g stroke={k.line} strokeWidth="1" {...wheel}><g transform="translate(48 48) scale(.76) translate(-48 -48)"><path d={sealPath(kind)} clipPath={`url(#${id}c)`} /></g></g>
    </svg>
  );
}

/* What's behind the door: a dark steel box, a little light from above, and gold bars on its shelf,
   more of them the nearer the pot is to its goal. */
function Inside({ p, w, h }) {
  const k = doorInk(p.look), id = "i" + useId().replace(/:/g, ""), pct = hasGoal(p) ? Math.min(1, p.pct) : 0.5;
  const b = Math.max(22, Math.min(38, w / 6)), t = b * 0.44, floor = h - 17, tall = h > 190, cols = Math.max(2, Math.min(5, Math.floor((w - 44) / (b + 3)))), rows = Math.max(1, Math.min(cols, Math.floor(((tall ? h / 2 : h) - 50) / (t + 1.5)), 1 + Math.round(pct * 2)));
  const pile = (y, n, up) => Array.from({ length: up }, (_, r) => Array.from({ length: n - r }, (_, i) => [w / 2 + (i - (n - r - 1) / 2) * (b + 3), y - r * (t + 1.5)])).flat();
  const shelf = Math.round(h * 0.5), bars = [...pile(floor, cols, rows), ...(tall ? pile(shelf, Math.max(1, cols - 1), Math.max(1, rows - 1)) : [])]; // a tall one has a second shelf
  return (
    <svg className="absolute inset-0" width={w} height={h} aria-hidden="true" style={{ borderRadius: 14, background: `linear-gradient(170deg, ${mix(k.ink, "#000000", 0.5)}, ${mix(k.ink, "#000000", 0.15)})`, boxShadow: `inset 0 0 0 1px ${k.ink}` }}>
      <defs>
        <radialGradient id={id + "l"} cx=".5" cy="0" r=".95"><stop offset="0" stopColor="#FFEFC2" stopOpacity=".5" /><stop offset="1" stopColor="#FFEFC2" stopOpacity="0" /></radialGradient>
        <linearGradient id={id + "g"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3DC98" /><stop offset=".45" stopColor="#D2A94B" /><stop offset="1" stopColor="#97701F" /></linearGradient>
        <linearGradient id={id + "m"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mix(k.from, "#FFFFFF", 0.4)} /><stop offset="1" stopColor={mix(k.to, k.ink, 0.45)} /></linearGradient>
      </defs>
      <rect x="9" y="9" width={w - 18} height={h - 18} rx="8" fill={`url(#${id}l)`} stroke="#000" strokeOpacity=".35" strokeWidth="1.5" />
      <path d={`M9 9 L22 21 V${h - 26} L9 ${h - 9} M${w - 9} 9 L${w - 22} 21 V${h - 26} L${w - 9} ${h - 9} M22 21 H${w - 22}`} stroke="#fff" strokeOpacity=".1" fill="none" />
      {bars.map(([x, y], i) => <g key={i}><path d={`M${x - b / 2} ${y} L${x - b / 2 + 4} ${y - t} H${x + b / 2 - 4} L${x + b / 2} ${y} Z`} fill={`url(#${id}g)`} stroke="#6B4C10" strokeOpacity=".55" strokeWidth=".6" strokeLinejoin="round" /><path d={`M${x - b / 2 + 4.6} ${y - t + 0.8} H${x + b / 2 - 4.6}`} stroke="#FFF6D8" strokeWidth="1" strokeOpacity=".85" /></g>)}
      {[floor, ...(tall ? [shelf] : [])].map((y) => <rect key={y} x="13" y={y} width={w - 26} height="3.5" rx="1.75" fill={`url(#${id}m)`} />)}
      <rect x="3" y="3" width={w - 6} height={h - 6} rx="11.5" fill="none" stroke={`url(#${id}m)`} strokeWidth="6" />
    </svg>);
}
// The other side of the door: a plain plate with its bolts drawn back.
function BackPlate({ look }) {
  const k = doorInk(look), steel = `linear-gradient(90deg, ${mix(k.to, k.ink, 0.2)}, ${mix(k.from, "#FFFFFF", 0.35)} 50%, ${mix(k.to, k.ink, 0.3)})`;
  return <span className="absolute inset-0" style={{ borderRadius: 14, background: `linear-gradient(200deg, ${mix(k.to, k.ink, 0.12)}, ${mix(k.to, k.ink, 0.42)})`, boxShadow: `inset 0 0 0 1px ${k.ink}55`, transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
    <span className="absolute" style={{ inset: 12, borderRadius: 8, boxShadow: `inset 0 0 0 1px ${k.ink}40, 0 1px 0 rgba(255,255,255,.35)` }} />
    {["22%", "50%", "78%"].map((top) => <span key={top} className="absolute" style={{ insetInlineEnd: 6, top, width: 26, height: 8, marginTop: -4, borderRadius: 4, background: steel, boxShadow: `0 1px 2px ${k.ink}80` }} />)}
  </span>;
}
/* The whole tile. at: "open" = just tapped, "shut" = you've come back from it. The door hangs on the side a line starts from. */
export function SafeTile({ p, w, h, line, at, ring }) {
  const k = doorInk(p.look), rtl = isAr(), face = { ...doorOf(p.look), ...(ring ? { boxShadow: ring } : {}) };
  return <>
    {at && <Inside p={p} w={w} h={h} />}
    <span className={`absolute inset-0 ${at ? `l-door-${at}` : ""}`} style={at ? { transformStyle: "preserve-3d", transformOrigin: rtl ? "100% 50%" : "0 50%", "--swing": rtl ? "106deg" : "-106deg" } : undefined}>
      <span className="absolute inset-0 flex flex-col justify-between" style={{ padding: w > 104 ? 14 : 11, paddingInlineStart: w > 104 ? 20 : 17, ...face, transition: "box-shadow .2s", ...(at ? { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" } : {}) }}><TileInside p={p} w={w - 6} h={h} line={line} turn={at} /></span>
      {at && <><span className="absolute" style={{ insetInlineEnd: 0, top: 5, bottom: 5, width: 9, background: `linear-gradient(180deg, ${mix(k.from, "#FFFFFF", 0.5)}, ${mix(k.to, k.ink, 0.35)})`, transformOrigin: rtl ? "0 50%" : "100% 50%", transform: `rotateY(${rtl ? 90 : -90}deg)` }} /><BackPlate look={p.look} /></>}
    </span></>;
}

export function TileInside({ p, w, h, line, turn }) {
  const k = doorInk(p.look), mid = w > 104, low = h < 106, big = w > 168 && h > 120, inner = w - (mid ? 28 : 22);
  const words = <Words name={tr(p.name)} line={low ? "" : line} sub={k.sub} mid={mid} />, fig = <Figure v={p.held} w={w} low={low} big={big} color={k.ink} />;
  const art = (s) => <Dial p={p} size={s} turn={turn} />;
  if (w > 168 && h < 186) { // wide: the seal at the end, as tall as the tile when the figure leaves it room
    const figW = money(p.held).length * (big ? 18 : w > 130 ? 14.5 : 11), nameW = Math.min(tr(p.name).length * 8.2, 92), tall = Math.min(h - 28, inner - Math.max(figW, nameW, line ? Math.min(line.length * 6.8, 140) : 0) - 10, 118), beside = Math.min(h - 28 - 48, inner - 88, 116);
    const full = tall >= beside, s = Math.floor(Math.max(tall, beside)), show = s >= 44;
    return <><Door look={p.look} /><span className="relative block w-full" style={{ paddingInlineEnd: show ? s + 8 : 0 }}>{words}</span><span className="relative block w-full" style={{ paddingInlineEnd: show && full ? s + 8 : 0 }}>{fig}</span>
      {show && <span className="absolute" style={{ insetInlineEnd: 14, top: full ? (h - s) / 2 : 14 }}>{art(s)}</span>}</>;
  }
  const lines = tr(p.name).length * 7.6 > inner ? 2 : 1, room = h - 28 - lines * 19 - (line ? 19 : 0) - (line && line.length * 6.4 > inner ? 17 : 0) - (big ? 40 : 34) - 14, s = Math.min(inner - 4, room, 132);
  return <><Door look={p.look} /><span className="relative block w-full">{words}</span>{!low && s >= 40 && <span className="relative flex w-full justify-center">{art(s)}</span>}<span className="relative block w-full">{fig}</span></>;
}
