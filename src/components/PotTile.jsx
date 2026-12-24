import { useEffect, useId, useState } from "react";
import { FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { POT_LOOKS, tr } from "../lib/pots";
import { isAr } from "../lib/i18n";
import { Num, money, sealPath } from "./Wallet";

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * p).toString(16).padStart(2, "0")).join("")}`; };
const hasGoal = (p) => p.pct != null && p.kind !== "invest" && p.kind !== "living";
const arc = (r, f) => { const a = Math.min(0.9999, Math.max(0, f)) * 2 * Math.PI - Math.PI / 2; return `M48 ${48 - r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${(48 + r * Math.cos(a)).toFixed(2)} ${(48 + r * Math.sin(a)).toFixed(2)}`; };

/* The pot's seal; its rim fills as the pot gets nearer its goal. */
export function RimSeal({ kind, size, line, rim, track, pct, plate }) {
  const id = "rs" + useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
      <defs><clipPath id={id}><circle cx="48" cy="48" r="38" /></clipPath></defs>
      {plate && <circle cx="48" cy="48" r="42" fill={plate} />}
      <g stroke={line} strokeWidth={size < 70 ? 1.35 : 1.1}><path d={sealPath(kind)} clipPath={`url(#${id})`} /><circle cx="48" cy="48" r="38" /></g>
      <circle cx="48" cy="48" r="45" stroke={track} strokeWidth="3.4" />
      {pct != null && <path d={arc(45, Math.max(0.015, pct))} stroke={rim} strokeWidth="3.4" strokeLinecap="round" />}
    </svg>
  );
}

function Words({ name, line, sub, mid }) {
  return (
    <span className="block min-w-0">
      <span className="block font-semibold" style={{ fontSize: mid ? 14.5 : 13.5, lineHeight: "19px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}><bdi>{name}</bdi></span>
      {line && <span className="block text-[12.5px]" style={{ lineHeight: "17px", marginTop: 2, color: sub }}>{line}</span>}
    </span>
  );
}
const Figure = ({ v, w, low, big, color }) => <Num className="block truncate" style={{ color, textAlign: isAr() ? "right" : "left", fontFamily: FONT_NUM, fontWeight: big || w > 130 ? NUM_WEIGHT : 500, fontSize: low ? 18 : big ? 31 : w > 130 ? 25 : w > 104 ? 18.5 : 16, lineHeight: 1.25, letterSpacing: big ? -0.8 : -0.2 }}>{money(v)}</Num>;

/* What each way of drawing them wears. */
export function tileWear(p, style) {
  const k = POT_LOOKS[p.look];
  if (style === 2) return { bg: `linear-gradient(150deg, ${mix(k.ink, k.line, 0.42)}, ${k.ink} 78%)`, ink: "#FBF7EC", sub: mix(k.ink, k.from, 0.8), line: "#D8BC7F", rim: "#F0D79B", track: "rgba(240,215,155,.24)", shadow: `inset 0 0 0 1px rgba(240,215,155,.28), 0 10px 22px -14px ${k.ink}`, radius: 20 };
  if (style === 3) return { bg: `linear-gradient(168deg, ${mix(k.from, "#FFFFFF", 0.55)}, ${mix(k.to, k.line, 0.12)} 62%, ${mix(k.to, k.line, 0.34)})`, ink: k.ink, sub: k.sub, line: k.line, rim: k.ink, track: k.ink + "24", shadow: `inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 ${k.ink}40, inset 0 0 0 1px ${k.ink}26, 0 1px 1px ${k.ink}30, 0 8px 14px -8px ${k.ink}80`, radius: 14 };
  return { bg: `linear-gradient(150deg, ${mix(k.from, "#FFFFFF", 0.35)}, ${mix(k.to, k.line, 0.1)})`, ink: k.ink, sub: k.sub, line: k.line, rim: k.ink, track: k.line + "38", shadow: `inset 0 1px 0 rgba(255,255,255,.9), 0 10px 20px -16px ${k.ink}`, radius: 20 };
}

/* 3: the door of a deposit box — an inner panel, two hinges, and the seal as its dial */
export function Door({ look }) {
  const k = POT_LOOKS[look], hinge = (at) => <span className="absolute" style={{ insetInlineStart: 2.5, ...at, width: 5, height: "13%", maxHeight: 28, borderRadius: 2.5, background: `linear-gradient(90deg, ${mix(k.to, k.ink, 0.45)}, ${mix(k.from, "#FFFFFF", 0.6)} 45%, ${mix(k.to, k.ink, 0.55)})` }} />;
  return <><span className="absolute" style={{ inset: 7, insetInlineStart: 11, borderRadius: 9, boxShadow: `inset 0 1px 1px ${k.ink}3A, inset 0 0 0 .75px ${k.ink}2E, 0 1px 0 rgba(255,255,255,.85)` }} />{hinge({ top: "15%" })}{hinge({ bottom: "15%" })}</>;
}
function Dial({ kind, size, k, pct, turn }) {
  const id = "d" + useId().replace(/:/g, ""), n = size > 80 ? 60 : 40;
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true" style={{ display: "block", overflow: "visible", filter: `drop-shadow(0 ${size / 30}px ${size / 24}px ${k.ink}55)` }}>
      <defs>
        <linearGradient id={id + "a"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".5" stopColor={mix(k.from, k.to, 0.5)} /><stop offset="1" stopColor={mix(k.to, k.ink, 0.35)} /></linearGradient>
        <linearGradient id={id + "b"} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor={mix(k.to, k.line, 0.25)} /></linearGradient>
        <clipPath id={id + "c"}><circle cx="48" cy="48" r="38" /></clipPath>
      </defs>
      <circle cx="48" cy="48" r="47" fill={`url(#${id}a)`} />
      {Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2, on = pct != null && i / n < pct, r0 = 38, x = Math.cos(a), y = Math.sin(a); return <path key={i} d={`M${(48 + r0 * x).toFixed(1)} ${(48 + r0 * y).toFixed(1)}L${(48 + 44 * x).toFixed(1)} ${(48 + 44 * y).toFixed(1)}`} stroke={k.ink} strokeOpacity={on ? 1 : 0.22} strokeWidth={on ? 1.9 : 1.2} strokeLinecap="round" />; })}
      <circle cx="48" cy="48" r="33.5" fill={`url(#${id}b)`} stroke={k.ink} strokeOpacity=".22" strokeWidth=".8" />
      <g stroke={k.line} strokeWidth="1" style={{ transformOrigin: "48px 48px", transform: turn ? "rotate(120deg)" : "none", transition: "transform .24s cubic-bezier(.3,.1,.3,1)" }}><g transform="translate(48 48) scale(.76) translate(-48 -48)"><path d={sealPath(kind)} clipPath={`url(#${id}c)`} /></g></g>
    </svg>
  );
}

// The deep look as a set of card colours, for what's printed on the card (dots, bars, small lines).
export const deepOf = (look) => {
  const id = `${look}~`, k = POT_LOOKS[look], c = tileWear({ look }, 2);
  Object.defineProperty(POT_LOOKS, id, { configurable: true, enumerable: false, value: { from: k.ink, to: k.ink, ink: c.rim, sub: c.sub, line: c.line } });
  return id;
};
export const potPct = (p) => (hasGoal(p) ? Math.min(1, p.pct) : null);
export function PotArt({ p, size, style, turn }) {
  const c = tileWear(p, style);
  return style === 3 ? <Dial kind={p.medal} size={size} k={POT_LOOKS[p.look]} pct={potPct(p)} turn={turn} /> : <RimSeal kind={p.medal} size={size} line={c.line} rim={c.rim} track={c.track} pct={potPct(p)} />;
}
// TRIAL ONLY: which of the looks to draw. Goes once one is chosen.
export function usePotStyle() {
  const [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); window.addEventListener("potstyle", f); return () => window.removeEventListener("potstyle", f); }, []);
  return Number(window.__potStyle || 3);
}

export function TileInside({ p, w, h, line, style, wear: c, turn }) {
  const mid = w > 104, low = h < 106, big = w > 168 && h > 120, inner = w - (mid ? 28 : 22);
  const words = <Words name={tr(p.name)} line={low ? "" : line} sub={c.sub} mid={mid} />, fig = <Figure v={p.held} w={w} low={low} big={big} color={c.ink} />;
  const art = (s) => <PotArt p={p} size={s} style={style} turn={turn} />;
  if (w > 168 && h < 186) { // wide: the seal at the end, as tall as the tile when the figure leaves it room
    const figW = money(p.held).length * (big ? 18 : w > 130 ? 14.5 : 11), nameW = Math.min(tr(p.name).length * 8.2, 92), tall = Math.min(h - 28, inner - Math.max(figW, nameW, line ? Math.min(line.length * 6.8, 140) : 0) - 10, 118), beside = Math.min(h - 28 - 48, inner - 88, 116);
    const full = tall >= beside, s = Math.floor(Math.max(tall, beside)), show = s >= 44;
    return <>{style === 3 && <Door look={p.look} />}<span className="relative block w-full" style={{ paddingInlineEnd: show ? s + 8 : 0 }}>{words}</span><span className="relative block w-full" style={{ paddingInlineEnd: show && full ? s + 8 : 0 }}>{fig}</span>
      {show && <span className="absolute" style={{ insetInlineEnd: 14, top: full ? (h - s) / 2 : 14 }}>{art(s)}</span>}</>;
  }
  const lines = tr(p.name).length * 7.6 > inner ? 2 : 1, room = h - 28 - lines * 19 - (line ? 19 : 0) - (line && line.length * 6.4 > inner ? 17 : 0) - (big ? 40 : 34) - 14, s = Math.min(inner - 4, room, 132);
  return <>{style === 3 && <Door look={p.look} />}<span className="relative block w-full">{words}</span>{!low && s >= 40 && <span className="relative flex w-full justify-center">{art(s)}</span>}<span className="relative block w-full">{fig}</span></>;
}
