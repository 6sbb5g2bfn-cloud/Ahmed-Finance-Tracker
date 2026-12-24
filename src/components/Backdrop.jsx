import { memo, useId } from "react";

/* What's drawn behind the page: thin lines in one colour, like the engraving on a banknote.
   It stays put while the page scrolls over it. Drawn once, on a 390 by 844 phone. */
const W = 390, H = 844, f = (v) => Math.round(v * 10) / 10, many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const line = (fn, step = 13) => { let d = ""; for (let x = -6; x <= W + 12; x += step) d += `${d ? "L" : "M"}${f(x)} ${f(fn(x))}`; return d; };
const circle = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
const star = (x, y, r) => { const q = r * 0.7654; return many(16, (i) => { const a = (i * Math.PI) / 8, d = i % 2 ? q : r; return `${i ? "L" : "M"}${f(x + d * Math.cos(a))} ${f(y + d * Math.sin(a))}`; }).join("") + "Z"; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const SKY = many(96, () => [f(rnd() * W), f(rnd() * H), f(0.5 + rnd() ** 3 * 1.5), 0.45 + rnd() * 0.55]);
const PLOUGH = [[92, 206], [128, 190], [161, 197], [194, 212], [206, 246], [252, 252], [262, 214]];
const dune = (y, a, w, s) => (x) => y + a * Math.sin((x + s) / w) + a * 0.35 * Math.sin((x - s) / (w * 0.43));
const DUNES = [dune(150, 34, 92, 30), dune(360, 46, 118, 210), dune(585, 40, 104, 60), dune(790, 38, 128, 300)];

const DRAWN = {
  // ten long ellipses turned round one centre: the app's own seal, as large as the screen
  seal: () => many(10, (i) => <ellipse key={i} cx="195" cy="430" rx="470" ry="138" transform={`rotate(${i * 18} 195 430)`} />),
  silk: () => <path d={many(34, (i) => line((x) => i * 27 - 20 + 15 * Math.sin(x / 58 + i * 0.27) + 7 * Math.sin(x / 31 - i * 0.19))).join("")} />,
  // eight-pointed stars that touch at their tips and leave crosses between them
  star8: (u, own) => <><defs><pattern id={`${u}s`} width="78" height="78" patternUnits="userSpaceOnUse"><path d={star(39, 39, 39) + star(39, 39, 23)} fill="none" {...own} /></pattern></defs><rect width={W} height={H} fill={`url(#${u}s)`} stroke="none" /></>,
  dunes: (u) => DUNES.map((top, i) => { const end = DUNES[i + 1] || (() => H + 40); return <g key={i}><clipPath id={`${u}d${i}`}><path d={`${line(top)}L${W + 12} ${f(end(W + 12))}${many(33, (k) => `L${f(W + 12 - k * 13)} ${f(end(W + 12 - k * 13))}`).join("")}Z`} /></clipPath>
    <path clipPath={`url(#${u}d${i})`} d={many(20, (k) => line((x) => top(x) + k * (9 + k * 0.55) + k * 0.9 * Math.sin((x + i * 80) / 70))).join("")} /></g>; }),
  arches: (u, own) => <><defs><pattern id={`${u}a`} width="84" height="132" patternUnits="userSpaceOnUse"><path fill="none" {...own} d={[[0, 0], [42, 66], [-42, 66], [0, 132], [42, -66], [-42, -66]].flatMap(([x, y]) => [39, 30, 21, 12].map((r) => { const s = 74 - r * 0.32; return `M${42 - r + x} ${132 + y}V${f(s + y)}C${42 - r + x} ${f(s - r * 0.72 + y)} ${f(42 - r * 0.34 + x)} ${f(s - r * 1.05 + y)} ${42 + x} ${f(s - r * 1.42 + y)}C${f(42 + r * 0.34 + x)} ${f(s - r * 1.05 + y)} ${42 + r + x} ${f(s - r * 0.72 + y)} ${42 + r + x} ${f(s + y)}V${132 + y}`; })).slice(0, 4).join("")} /></pattern></defs><rect width={W} height={H} fill={`url(#${u}a)`} stroke="none" /></>,
  rise: () => <path d={many(61, (i) => { const a = Math.PI + (i / 60) * Math.PI, r = i % 2 ? 330 : 250; return `M${f(195 + r * Math.cos(a))} ${f(900 + r * Math.sin(a))}L${f(195 + 1300 * Math.cos(a))} ${f(900 + 1300 * Math.sin(a))}`; }).join("") + [236, 208, 180, 152].map((r) => circle(195, 900, r)).join("")} />,
  rules: () => <><path d={many(31, (i) => `M0 ${64 + i * 27}H${W}`).join("")} /><path d="M40 0V844M44 0V844M352 0V844" strokeOpacity=".8" /></>,
  orbits: () => <path d={many(26, (i) => circle(66, 190, 16 + i * 26) + circle(330, 690, 16 + i * 26)).join("")} />,
  stars: (u, { strokeWidth: w }) => <><g stroke="none" fill="currentColor">{SKY.map(([x, y, r, o], i) => <circle key={i} cx={x} cy={y} r={f(r * (0.4 + w * 0.75))} fillOpacity={o} />)}{PLOUGH.map(([x, y]) => <circle key={x} cx={x} cy={y} r={f(1.6 + w)} />)}</g><path d={`M${PLOUGH.map((p) => p.join(" ")).join("L")}L194 212`} strokeOpacity=".8" /></>,
  none: () => null,
};
export const DRAWINGS = [["seal", ["Seal", "الختم"]], ["silk", ["Silk", "حرير"]], ["star8", ["Tiles", "نجوم إسلامية"]], ["arches", ["Arches", "أقواس"]], ["dunes", ["Dunes", "كثبان"]], ["rise", ["Sunrise", "شروق"]], ["orbits", ["Rings", "دواير"]], ["stars", ["Stars", "سما بنجوم"]], ["rules", ["Notebook", "كراسة"]], ["none", ["Plain", "سادة"]]];

export const Drawing = memo(function Drawing({ id, color, weight = 1.1, box = `0 0 ${W} ${H}` }) {
  const u = "dr" + useId().replace(/:/g, "");
  return <svg width="100%" height="100%" viewBox={box} preserveAspectRatio="xMidYMid slice" fill="none" stroke={color} strokeWidth={weight} style={{ display: "block", color }}>{(DRAWN[id] || DRAWN.seal)(u, { stroke: color, strokeWidth: weight })}</svg>;
});
export function Backdrop({ t }) {
  return <div className="fixed inset-0 pointer-events-none" aria-hidden="true" style={{ background: t.sky }}><Drawing id={t.drawing || "seal"} color={t.drawing === "stars" ? `rgba(255,255,255,${t.dark ? 0.5 : 0.85})` : t.web} weight={t.drawing === "star8" || t.drawing === "arches" ? 1 : 1.1} /></div>;
}
