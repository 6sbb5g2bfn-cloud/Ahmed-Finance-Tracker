/* =========================================================================
   HOME CARD STYLES — the look of the stacked cards on the home page.
   Four families (mesh, glass, luxe, aurora) with a few colour sets each,
   plus "wallet" (soft cards, all in view) and "classic" (the old solid
   colours, one per card). Picked in
   Settings → Theme and font, saved with the rest of the appearance.
   ========================================================================= */

const DARK_TEXT = { text: "#fff", sub: "rgba(255,255,255,.72)", track: "rgba(255,255,255,.18)", chip: "rgba(255,255,255,.12)", tile: "rgba(255,255,255,.1)", neg: "#F4C0D1" };

const mesh = (id, name, [base, a, b, c], ring, back1, back2, accent2) => ({
  id, family: "mesh", name, swatch: [base, a, b, ring],
  front: `radial-gradient(110% 90% at 0% 0%,${a} 0%,transparent 55%),radial-gradient(90% 90% at 100% 100%,${b} 0%,transparent 55%),radial-gradient(80% 70% at 100% 0%,${c} 0%,transparent 60%),${base}`,
  solid: base, back: [back1, back2], ring, accent2, ...DARK_TEXT,
});

const luxe = (id, name, [from, to], metal, metalLight, text, back1, back2) => ({
  id, family: "luxe", name, swatch: [to, from, metal, metalLight],
  front: `radial-gradient(120% 80% at 100% 0%,${metal}29 0%,transparent 50%),linear-gradient(160deg,${from},${to})`,
  edge: `linear-gradient(135deg,${metalLight},${metal}1f 45%,${metal}1a 60%,${metal})`,
  solid: to, back: [back1, back2], ring: metalLight, accent2: metal,
  text, sub: text + "99", track: metalLight + "2e", chip: metalLight + "17", tile: metalLight + "12", neg: "#F4A3B5",
});

const glass = (id, name, blobs, dark) => ({
  id, family: "glass", name, swatch: [...blobs.slice(0, 3), dark ? "#0E1220" : "#F6F3EC"], blobs, glass: true,
  front: dark ? "rgba(18,22,38,.55)" : "rgba(255,255,255,.5)",
  solid: dark ? "#161B2E" : "#F4F1EA",
  back: dark ? ["rgba(18,22,38,.35)", "rgba(18,22,38,.45)"] : ["rgba(255,255,255,.35)", "rgba(255,255,255,.45)"],
  border: dark ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.75)",
  ...(dark
    ? { text: "#F2F2F6", sub: "rgba(242,242,246,.62)", ring: "#E9D29A", accent2: "#7FC7D4", track: "rgba(255,255,255,.14)", chip: "rgba(255,255,255,.09)", tile: "rgba(255,255,255,.08)", neg: "#F4A3B5" }
    : { text: "#26283A", sub: "rgba(38,40,58,.6)", ring: blobs[3], accent2: blobs[4], track: blobs[3] + "26", chip: "rgba(255,255,255,.55)", tile: "rgba(255,255,255,.5)", neg: "#B4234A" }),
});

const aurora = (id, name, [base, a, b], ink, text) => ({
  id, family: "aurora", name, swatch: [base, a, b, ink],
  front: `radial-gradient(90% 90% at 0% 0%,${a} 0%,transparent 60%),radial-gradient(90% 90% at 100% 100%,${b} 0%,transparent 60%),${base}`,
  solid: base, back: [a, base], border: ink + "2e",
  text, sub: text + "8c", ring: ink, accent2: ink + "88", track: ink + "24", chip: ink + "14", tile: ink + "10", neg: "#B4234A",
});

export const CARD_STYLES = [
  // One colour per card, all of them in view (components/Wallet.jsx draws it).
  { id: "wallet", family: "wallet", name: "Wallet", swatch: [],
    front: "linear-gradient(180deg,#D5D6EF 0 17%,#F1E1B0 17% 34%,#F7D8CA 34% 51%,#CBE0ED 51%)", solid: "#DCEBF4", back: ["#C6C8EA", "#EAD48F"],
    text: "#123B52", sub: "#35596E", ring: "#4F86A3", accent2: "#5F8A65", track: "#123B5224", chip: "#123B5214", tile: "#123B5210", neg: "#A3202F" },
  { id: "classic", family: "classic", name: "Classic", swatch: ["#4F46E5", "#0F6E56", "#1B1D2A", "#B4441C"], classic: true, ring: "#fff", accent2: "#5DCAA5", ...DARK_TEXT, track: "rgba(255,255,255,.25)", chip: "rgba(255,255,255,.16)" },

  mesh("mesh-ocean", "Deep ocean", ["#0B2545", "#1F6F8B", "#3E8DA8", "#13315C"], "#BEE3EF", "#4E7F95", "#24476B", "#7FB8CC"),
  mesh("mesh-plum", "Plum & rose gold", ["#2B1530", "#B76E79", "#5A2A4E", "#7A3B63"], "#F3D5CB", "#C99A92", "#6E3A5E", "#D49A9F"),
  mesh("mesh-emerald", "Emerald", ["#0D2B22", "#2E8B6E", "#1F6F57", "#14503F"], "#C8EBD7", "#6FAF95", "#1C5A47", "#7CC4A4"),
  mesh("mesh-graphite", "Graphite", ["#16171B", "#4A4D59", "#33353F", "#22242B"], "#E6E7EC", "#8A8D98", "#3A3C45", "#9EA2AE"),

  glass("glass-sage", "Sage & sand", ["#A7BFA3", "#E4D3B5", "#C9B8D6", "#4F6B4B", "#B08A57"], false),
  glass("glass-dusk", "Dusk", ["#8F89C9", "#E3A4B8", "#F3C9A1", "#5B4F9C", "#C0708C"], false),
  glass("glass-night", "Night glass", ["#3A3F8F", "#1F7A8C", "#7A4E8C"], true),

  luxe("luxe-gold", "Midnight & gold", ["#1C2238", "#0B0F1C"], "#C9A227", "#F5D77A", "#F5E7B8", "#2A2F45", "#151A2B"),
  luxe("luxe-platinum", "Black & platinum", ["#1E1E22", "#0A0A0B"], "#A9ADB5", "#F2F4F8", "#ECEEF2", "#2C2C31", "#151517"),
  luxe("luxe-forest", "Forest & champagne", ["#1D3A2E", "#0E1F18"], "#C7AE84", "#F1DFBF", "#F4EBD9", "#2C4A3D", "#132820"),
  luxe("luxe-burgundy", "Burgundy & gold", ["#4A1424", "#22090F"], "#C9A227", "#F5D77A", "#F7E6D0", "#5E2433", "#2E0E16"),

  aurora("aurora-champagne", "Champagne", ["#FFFBF4", "#F6E3C7", "#F3D9C9"], "#A57F4F", "#3B2E1E"),
  aurora("aurora-mist", "Mist", ["#F8FAFC", "#DCE6F0", "#D7E7E1"], "#3E6A8A", "#22313E"),
  aurora("aurora-blush", "Blush", ["#FFFAFA", "#F7DADF", "#E9DDF2"], "#9C5A7A", "#3B2230"),
];

export const CARD_FAMILIES = [
  { id: "wallet", name: "Wallet" },
  { id: "classic", name: "Classic" }, { id: "mesh", name: "Mesh" }, { id: "glass", name: "Glass" },
  { id: "luxe", name: "Luxe" }, { id: "aurora", name: "Aurora" },
];

export const DEFAULT_CARD_STYLE = "mesh-ocean";

export const cardStyle = (id) => CARD_STYLES.find((s) => s.id === id) || CARD_STYLES.find((s) => s.id === DEFAULT_CARD_STYLE);

// Background for one card in the stack. Classic keeps each card's own colour.
export function cardSkin(style, classicBg, depth) {
  if (style.classic) return { background: classicBg, solid: classicBg };
  if (depth === 0) return { background: style.front, solid: style.solid };
  return { background: style.back[Math.min(depth, 2) - 1], solid: style.solid };
}
