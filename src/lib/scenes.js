import { fade, mix, ok } from "./color.js";

/* The three things you choose about how the app looks (Settings, Look): what's behind everything
   (a scene), what's drawn on it (a drawing), and how the coloured cards are made (a card).
   A scene is a few numbers; its inks, lines, sheets and ten card colours are worked out from them.

   h: the hue its greys lean to, ih: the hue of its ink, sky: the background from top to bottom,
   vivid: how colourful its cards are, drawing: the one it comes with, night: it has no light side. */
export const SCENES = [
  { id: "fajr", name: ["Dawn", "فجر"], h: 340, ih: 318, sky: ["#EADCD6", "#DACDD8", "#BFBCD2"], vivid: 1.25, drawing: "rise" },
  { id: "sea", name: ["Sea", "بحر"], h: 200, ih: 210, sky: ["#D5E5E1", "#B8D5D4", "#98C0C5"], vivid: 1.2, drawing: "silk" },
  { id: "sama", name: ["Sky", "سما"], h: 250, ih: 256, sky: ["#DDE8F2", "#C3D6EA", "#A6C0DD"], vivid: 1.25, drawing: "orbits" },
  { id: "raml", name: ["Dunes", "رمل"], h: 80, ih: 62, sky: ["#E9E1D1", "#DBCFB8", "#C6B598"], vivid: 1.1, drawing: "dunes" },
  { id: "zatoon", name: ["Olive", "زيتون"], h: 125, ih: 140, sky: ["#E0E4D3", "#CBD2B8", "#B4BFA0"], vivid: 1.1, drawing: "arches" },
  { id: "ward", name: ["Rose", "ورد"], h: 5, ih: 2, sky: ["#EFE0E1", "#E1CACF", "#CAADB7"], vivid: 1.2, drawing: "star8" },
  { id: "ghoroob", name: ["Sunset", "غروب"], h: 30, ih: 345, sky: ["#EFD9C6", "#DDBFBC", "#C0B5CF"], vivid: 1.35, drawing: "rise" },
  { id: "leil", name: ["Night", "ليل"], h: 268, ih: 262, sky: ["#22304F", "#17213A", "#0D1426"], vivid: 1.15, drawing: "stars", night: true },
  { id: "zomorrod", name: ["Emerald", "زمرد"], h: 170, ih: 168, sky: ["#17392F", "#102A23", "#0A1B17"], vivid: 1.15, drawing: "star8", night: true },
  { id: "oud", name: ["Oud", "عود"], h: 45, ih: 70, sky: ["#33271F", "#241B16", "#17110E"], vivid: 1.1, drawing: "arches", night: true },
  { id: "fahm", name: ["Coal", "فحم"], h: 260, ih: 250, sky: ["#2B2D31", "#1E2023", "#131416"], vivid: 0.9, drawing: "seal", night: true },
];

const INKS = { green: [0.44, 0.075, 165], red: [0.46, 0.14, 15], gold: [0.48, 0.085, 80], blue: [0.43, 0.075, 245], plum: [0.43, 0.075, 305], teal: [0.43, 0.055, 185] };
const LIT = { green: [0.78, 0.085, 165], red: [0.76, 0.1, 10], gold: [0.79, 0.095, 85], blue: [0.79, 0.05, 235], plum: [0.76, 0.055, 305], teal: [0.77, 0.045, 190] };
const day = ({ h, ih, sky }) => {
  const g = (l, c) => ok(l, c, h), all = Object.fromEntries(Object.entries(INKS).map(([k, v]) => [k, ok(...v)]));
  return { lux: true, mist: true, ink: ok(0.39, 0.06, ih), hero: ok(0.39, 0.06, ih), heroText: g(0.975, 0.005), bg: g(0.957, 0.007), bgAlt: g(0.905, 0.014), card: g(0.974, 0.005), navBg: g(0.974, 0.005), text: g(0.245, 0.022), textSoft: g(0.4, 0.024), textFaint: g(0.45, 0.022),
    line: g(0.883, 0.013), lineStrong: g(0.765, 0.022), cardShadow: "none", cardBorder: "transparent", ...all, greenSoft: ok(0.915, 0.025, 165), redSoft: ok(0.915, 0.02, 15), goldSoft: ok(0.93, 0.025, 85), blueSoft: ok(0.925, 0.014, 240),
    sky: `linear-gradient(170deg, ${sky[0]} 0%, ${sky[1]} 48%, ${sky[2]} 100%)`, top: sky[0], web: "rgba(255,255,255,.36)", glass: fade(g(0.982, 0.004), 0.76), glassEdge: "rgba(255,255,255,.8)" };
};
const night = ({ h, ih, sky: s, night: own }) => {
  const sky = own ? s : [ok(0.315, 0.026, h), ok(0.265, 0.022, h), ok(0.215, 0.018, h)], g = (l, c) => ok(l, c, h), all = Object.fromEntries(Object.entries(LIT).map(([k, v]) => [k, ok(...v)]));
  return { lux: true, mist: true, dark: true, ink: ok(0.6, 0.06, ih), hero: ok(0.39, 0.06, ih), heroText: g(0.95, 0.006), bg: g(0.255, 0.018), bgAlt: g(0.31, 0.02), card: g(0.285, 0.019), navBg: g(0.285, 0.019), text: g(0.95, 0.007), textSoft: g(0.8, 0.014), textFaint: g(0.72, 0.016),
    line: g(0.38, 0.022), lineStrong: g(0.49, 0.024), cardShadow: "none", cardBorder: "transparent", ...all, greenSoft: ok(0.3, 0.035, 165), redSoft: ok(0.3, 0.045, 10), goldSoft: ok(0.31, 0.035, 85), blueSoft: ok(0.32, 0.035, 240),
    sky: `linear-gradient(170deg, ${sky[0]} 0%, ${sky[1]} 50%, ${sky[2]} 100%)`, top: sky[0], web: fade(ok(0.86, 0.03, h), 0.12), glass: fade(g(0.32, 0.02), 0.78), glassEdge: fade(ok(0.86, 0.03, h), 0.14) };
};
export const sceneTheme = (s) => ({ id: s.id, label: s.name[0], name: s.name, swatch: s.sky[1], sky: s.sky, lux: true, mist: true, drawing: s.drawing, vivid: s.vivid, ...(s.night ? { forceDark: true } : {}), light: day(s), dark: night(s) });

/* ---------- the ten card colours, made to sit on a scene ---------- */
export const HUE = { mauve: 308, blue: 262, sage: 142, sand: 84, rose: 2, teal: 182, peach: 45, sky: 231, iris: 284, gold: 94 };
const DIM = { gold: 1.5, sand: 1.05, rose: 1.05 };
// what's printed on paper: names, bars and seals on the pages' own sheets
const onSheet = (h, v, dark) => (dark ? { ink: ok(0.9, 0.035 * v, h), sub: ok(0.79, 0.035 * v, h), line: ok(0.68, 0.06 * v, h) } : { ink: ok(0.3, 0.05 * v, h), sub: ok(0.425, 0.048 * v, h), line: ok(0.585, 0.062 * v, h) });
export function sceneLooks(theme, dark) {
  const v = theme.vivid || 1, mid = theme.sky?.[1], out = {};
  for (const [k, h] of Object.entries(HUE)) {
    const c = v * (DIM[k] || 1), tint = (x) => (mid && !theme.forceDark && !dark ? mix(x, mid, 0.12) : x);
    out[k] = { h, from: tint(ok(dark ? 0.885 : 0.94, 0.018 * c, h)), to: tint(ok(dark ? 0.785 : 0.845, 0.042 * c, h)), ...onSheet(h, v, dark), own: { ink: ok(dark ? 0.27 : 0.29, 0.05 * v, h), sub: ok(dark ? 0.385 : 0.42, 0.048 * v, h), line: ok(dark ? 0.53 : 0.57, 0.062 * v, h) } };
  }
  return out;
}

/* ---------- how a card is made ---------- */
export const CARDS = [["soft", ["Soft", "ناعم"]], ["glass", ["Glass", "زجاج"]], ["deep", ["Deep", "غامق"]], ["frame", ["Framed", "إطار"]], ["note", ["Banknote", "ورق عملة"]], ["ticket", ["Ticket", "تذكرة"]]];
export const CARD_R = { soft: 24, glass: 28, deep: 20, frame: 14, note: 9, ticket: 18 };
export const SHEET_R = { soft: 20, glass: 24, deep: 18, frame: 12, note: 8, ticket: 14 };
const wave = (color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='10' fill='none' stroke='${color}' stroke-width='.7'><path d='M0 5q6-7 12 0t12 0 12 0 12 0M0 5q6 7 12 0t12 0 12 0 12 0'/></svg>`)}")`;
// Each colour's print on that card, and its background. `k` is the colour as it is on this scene.
export function cardLook(kind, k, dark) {
  const h = k.h, own = k.own || k, light = { ink: own.ink, sub: own.sub, line: own.line, bad: "#A3202F" };
  if (kind === "deep") { const a = ok(0.425, 0.068, h), b = ok(0.3, 0.055, h); return { from: a, to: b, ink: ok(0.97, 0.012, h), sub: ok(0.865, 0.03, h), line: ok(0.74, 0.07, h), bad: "#FFB3A8", bg: `radial-gradient(130% 120% at 100% 0%, ${ok(0.49, 0.075, h)}, transparent 58%), linear-gradient(140deg, ${a}, ${b})` }; }
  if (kind === "frame") { const p = dark ? ok(0.29, 0.02, h) : ok(0.978, 0.008, h), ink = dark ? { ink: ok(0.94, 0.03, h), sub: ok(0.81, 0.04, h), line: ok(0.7, 0.075, h), bad: "#FFB3A8" } : { ...light, line: ok(0.56, 0.085, h) }; return { from: p, to: p, ...ink, bg: p }; }
  if (kind === "glass") return { from: k.from, to: k.to, ...light, bg: `linear-gradient(180deg, rgba(255,255,255,.62) 0%, rgba(255,255,255,.08) 46%, rgba(255,255,255,.2) 100%), radial-gradient(110% 130% at 100% 100%, ${ok(dark ? 0.76 : 0.82, 0.075, h + 34)}, transparent 62%), radial-gradient(90% 120% at 0% 100%, ${ok(dark ? 0.78 : 0.84, 0.07, h - 30)}, transparent 60%), ${k.from}` };
  if (kind === "note") { const a = mix(k.from, k.to, 0.25), b = mix(k.from, k.to, 0.9); return { from: a, to: b, ...light, bg: `${wave(fade(light.line, 0.3))}, linear-gradient(115deg, ${a}, ${b})` }; }
  if (kind === "ticket") { const p = mix(k.from, k.to, 0.62); return { from: p, to: p, ...light, bg: p }; }
  return { from: k.from, to: k.to, ...light, bg: `linear-gradient(115deg, ${k.from}, ${k.to})` };
}
