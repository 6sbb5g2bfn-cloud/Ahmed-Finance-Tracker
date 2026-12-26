import { POT_LOOKS } from "../lib/pots";
import { mix } from "../lib/color";

/* What's kept in a pot's safe, drawn on its shelves: cash and gold in the emergency one, coins and share
   certificates in the investing one, and what a goal is for in its own (a house, a car, a suitcase).
   There's more of it the nearer the pot is to its goal.

   A thing is { w, h, draw(g) }: its size, and its drawing standing on 0 with its left side at 0.
   g = the ids of the gradients, and the pot's own colours. */

const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const bars = (cols, rows) => ({ w: cols * 25 - 3, h: rows * 11, draw: (g) => times(rows, (r) => times(cols - r, (i) => { const x = r * 12.5 + i * 25, y = -r * 11; return (
  <g key={`${r}${i}`}><path d={`M${x} ${y}L${x + 3.4} ${y - 10}H${x + 18.6}L${x + 22} ${y}Z`} fill={`url(#${g.id}gold)`} stroke="#6B4C10" strokeOpacity=".55" strokeWidth=".5" strokeLinejoin="round" /><path d={`M${x + 4} ${y - 9.3}H${x + 18}`} stroke="#FFF6D8" strokeWidth=".9" strokeOpacity=".85" /></g>); })) });

// bundles of notes, each with its paper band
const NOTES = [["#B9CDB0", "#6F8F6A"], ["#E3C9B4", "#A9795C"], ["#C2CDE0", "#7488A8"]];
const cash = (cols, rows, first = 0) => ({ w: cols * 30 - 3, h: rows * 8.4, draw: () => times(cols, (c) => times(Math.max(1, rows - (c % 2)), (r) => { const x = c * 30 + (r % 2 ? 0.9 : 0), y = -r * 8.4, [a, b] = NOTES[(first + c) % NOTES.length]; return (
  <g key={`${c}${r}`}><rect x={x} y={y - 8} width="27" height="8" rx="1.2" fill={a} stroke={mix(b, "#000000", 0.35)} strokeWidth=".5" />{[2.2, 4, 5.8].map((l) => <path key={l} d={`M${x + 0.6} ${y - 8 + l}H${x + 26.4}`} stroke={b} strokeWidth=".55" strokeOpacity=".8" />)}
    <rect x={x + 10} y={y - 8.3} width="7" height="8.5" fill="#FBF6E9" /><path d={`M${x + 10} ${y - 8.3}V${y + 0.1}M${x + 17} ${y - 8.3}V${y + 0.1}`} stroke={b} strokeOpacity=".5" strokeWidth=".5" /></g>); })) });

// piles of coins, one taller than the last
const coins = (heights) => ({ w: heights.length * 17 - 2, h: Math.max(...heights) * 3.3 + 5, draw: (g) => heights.map((n, c) => { const x = c * 17; return (
  <g key={c}>{times(n, (i) => <path key={i} d={`M${x} ${-2.4 - i * 3.3}v-3.3a7.5 2.4 0 0 1 15 0v3.3a7.5 2.4 0 0 1 -15 0Z`} fill={`url(#${g.id}${(c + 1) % 3 ? "coin" : "steel"})`} stroke={(c + 1) % 3 ? "#7A5816" : "#4C5763"} strokeOpacity=".6" strokeWidth=".45" />)}
    <ellipse cx={x + 7.5} cy={-2.4 - n * 3.3} rx="7.5" ry="2.4" fill={(c + 1) % 3 ? "#F8E7B0" : "#EDF1F5"} stroke={(c + 1) % 3 ? "#B78B2C" : "#8C98A5"} strokeWidth=".5" /><ellipse cx={x + 7.5} cy={-2.4 - n * 3.3} rx="4.8" ry="1.4" fill="none" stroke={(c + 1) % 3 ? "#B78B2C" : "#8C98A5"} strokeWidth=".45" /></g>); }) });

// a share certificate standing against the back, its line going up
const paper = () => ({ w: 40, h: 32, draw: (g) => <g><path d="M2 0L4 -32H40L38 0Z" fill="#FBF5E4" stroke="#8D7A4C" strokeWidth=".6" /><path d="M5.2 -3L6.8 -29H36.8L35.2 -3Z" fill="none" stroke={g.k.line} strokeWidth=".7" />
  <path d="M10 -25H26M10.2 -22H21" stroke="#8D7A4C" strokeOpacity=".7" strokeWidth=".9" /><path d="M10 -8L16 -12L20.5 -10L27 -17L33 -21" fill="none" stroke={g.k.line} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="29.5" cy="-7.6" r="3" fill={`url(#${g.id}gold)`} stroke="#7A5816" strokeWidth=".4" /></g> });

const house = () => ({ w: 56, h: 46, draw: (g) => { const wall = mix(g.k.from, "#FFFFFF", 0.55), roof = mix(g.k.line, g.k.ink, 0.25), pane = (x, y) => <g key={`${x}${y}`}><rect x={x} y={y} width="8" height="8.5" rx=".8" fill="#FFE3A0" stroke={roof} strokeWidth=".8" /><path d={`M${x + 4} ${y}v8.5M${x} ${y + 4.2}h8`} stroke={roof} strokeWidth=".6" /></g>; return (
  <g><rect x="40" y="-43" width="6" height="14" fill={mix(roof, "#000000", 0.2)} /><rect x="6" y="-27" width="44" height="27" fill={wall} /><rect x="38" y="-27" width="12" height="27" fill="#000" fillOpacity=".07" />
    <path d="M1 -25L28 -46L55 -25L52.4 -22.4L28 -41.2L3.6 -22.4Z" fill={roof} strokeLinejoin="round" /><path d="M6 -24.6L28 -41.5L50 -24.6V-22H6Z" fill={wall} /><path d="M1 -25L28 -46L55 -25L52.4 -22.4L28 -41.2L3.6 -22.4Z" fill={roof} />
    <circle cx="28" cy="-31" r="3" fill="#FFE3A0" stroke={roof} strokeWidth=".8" /><rect x="23.5" y="-15" width="9" height="15" rx=".8" fill={roof} /><circle cx="30.6" cy="-7.4" r=".9" fill="#F3DC98" />{pane(11, -18)}{pane(37, -18)}</g>); } });

const car = () => ({ w: 66, h: 26, draw: (g) => { const paint = mix(g.k.line, "#FFFFFF", 0.15), dark = mix(g.k.ink, "#000000", 0.3); return (
  <g><path d="M3 -6V-12Q3.5 -15 8 -15.6L16 -16.4L24 -24Q25.6 -25.6 28.5 -25.6H41Q44 -25.6 46 -23.8L53 -16.6L60 -15Q63.6 -14 63.6 -10.5V-6Q63.6 -4.6 62 -4.6H4.6Q3 -4.6 3 -6Z" fill={paint} stroke={dark} strokeWidth=".6" />
    <path d="M20 -16.2L26 -22.2Q26.8 -23 28.4 -23H33.4V-16.2ZM35.6 -16.2V-23H40.6Q42.6 -23 43.8 -21.9L49.4 -16.2Z" fill="#E9F2F6" fillOpacity=".92" /><path d="M5 -11.6H62" stroke="#fff" strokeOpacity=".45" strokeWidth=".8" /><rect x="60" y="-13" width="3.2" height="3" rx="1" fill="#FFE3A0" /><rect x="3.2" y="-13" width="2.4" height="3" rx=".8" fill="#C4574A" />
    {[16, 50].map((x) => <g key={x}><circle cx={x} cy="-5.6" r="5.6" fill="#1E2328" /><circle cx={x} cy="-5.6" r="2.9" fill={`url(#${g.id}steel)`} /></g>)}</g>); } });

const suitcase = () => ({ w: 42, h: 34, draw: (g) => { const hide = mix(g.k.line, "#6B3F22", 0.45), dark = mix(hide, "#000000", 0.4); return (
  <g><path d="M15 -27V-31.5Q15 -33.4 17 -33.4H25Q27 -33.4 27 -31.5V-27" fill="none" stroke={dark} strokeWidth="2" /><rect x="0" y="-27.4" width="42" height="27.4" rx="3.2" fill={hide} stroke={dark} strokeWidth=".6" /><rect x="0" y="-27.4" width="42" height="9" rx="3.2" fill="#fff" fillOpacity=".13" />
    {[8, 30].map((x) => <g key={x}><rect x={x} y="-27.4" width="4.4" height="27.4" fill={dark} fillOpacity=".75" /><rect x={x - 0.6} y="-17" width="5.6" height="4.4" rx=".8" fill={`url(#${g.id}gold)`} /></g>)}<path d="M0 -14H42" stroke={dark} strokeOpacity=".5" strokeWidth=".6" /></g>); } });

// what the pot is for, by its kind, then by its name
const HOME = /elite|apart|\bhome\b|house|flat|finish|شق[ةه]|بيت|[إا]يليت|تشطيب|عقار/i, CAR = /\bcars?\b|عربي[ةه]|سيار/i, TRIP = /trip|travel|holiday|umrah|hajj|عمر[ةه]|حج|سفر|رحل/i;
function shelves(p, level) {
  const name = [p.name, p.note].flat().filter(Boolean).join(" "), more = Math.min(3, level);
  if (p.kind === "invest") return [[coins([2, 4, 6, 9].map((n) => Math.ceil((n * (level + 1)) / 4))), paper()], [bars(more, Math.min(2, more))]];
  if (p.kind === "safety") return [[cash(2, 1 + level), bars(Math.max(2, more), more)], [coins([4, 3]), cash(1, more, 2)]];
  if (HOME.test(name)) return [[cash(1, 1 + level), house(), coins([level + 2, level])], [bars(more, Math.min(2, more))]];
  if (CAR.test(name)) return [[car(), cash(1, 1 + level)], [bars(more, Math.min(2, more)), coins([level + 1])]];
  if (TRIP.test(name)) return [[suitcase(), cash(2, 1 + more)], [coins([level + 1, level])]];
  return [[cash(2, 1 + more), coins([level + 1, level + 3, level])], [bars(more, Math.min(2, more))]];
}

export default function SafeThings({ p, w, h, pct, id }) {
  const g = { id, k: POT_LOOKS[p.look] }, tall = h > 190, slim = w < 118, floor = h - 17, set = shelves(p, 1 + Math.round(pct * 3));
  // one shelf, two in a tall one; a tall narrow one gives each thing a shelf of its own
  const all = !tall ? [set[0]] : slim ? set.flat().slice(0, h > 210 ? 3 : 2).map((x) => [x]) : set, step = (h - 30) / all.length;
  // each shelf is as big as its room lets it be, with the same gap between its things
  const shelf = (things, y, room) => {
    const gap = 9, wide = things.reduce((s, x) => s + x.w, 0) + gap * (things.length - 1), high = Math.max(...things.map((x) => x.h)), s = Math.min((w - (slim ? 34 : 46)) / wide, room / high, tall ? 1.55 : 1.9);
    let x = 0;
    return <g key={y} transform={`translate(${(w - wide * s) / 2} ${y}) scale(${s})`}>{things.map((a, i) => { const at = x; x += a.w + gap; return <g key={i} transform={`translate(${at} 0)`}>{a.draw(g)}</g>; })}</g>;
  };
  const ledge = (y) => <rect key={`l${y}`} x="13" y={y} width={w - 26} height="3.5" rx="1.75" fill={`url(#${id}steel)`} />;
  return <>
    <defs>
      <linearGradient id={`${id}gold`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F3DC98" /><stop offset=".45" stopColor="#D2A94B" /><stop offset="1" stopColor="#97701F" /></linearGradient>
      <linearGradient id={`${id}coin`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#A87C27" /><stop offset=".4" stopColor="#F0D58A" /><stop offset="1" stopColor="#99701F" /></linearGradient>
      <linearGradient id={`${id}steel`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8E9AA6" /><stop offset=".4" stopColor="#EEF2F5" /><stop offset="1" stopColor="#7F8B97" /></linearGradient>
    </defs>
    {all.map((things, i) => { const y = Math.round(floor - i * step); return <g key={i}>{shelf(things, y, step - 16)}{ledge(y)}</g>; })}
  </>;
}
