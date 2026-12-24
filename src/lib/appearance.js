/* Appearance: the font and colour theme the user picks in Settings.
   Fonts are applied through CSS variables (FONT_UI / FONT_DISPLAY / FONT_NUM
   read them), so every screen follows without being re-rendered. */

import { CARD_R, SCENES, SHEET_R, sceneTheme } from "./scenes";

const FALLBACK = "'IBM Plex Sans Arabic', -apple-system, 'Segoe UI', sans-serif";

export const FONTS = [
  { id: "classic", label: "Classic", family: "'Plus Jakarta Sans'", google: null },
  { id: "cairo", label: "Cairo", family: "'Cairo'", google: "Cairo:wght@400;500;600;700" },
  { id: "tajawal", label: "Tajawal", family: "'Tajawal'", google: "Tajawal:wght@400;500;700" },
  { id: "readex", label: "Readex", family: "'Readex Pro'", google: "Readex+Pro:wght@400;500;600;700" },
  { id: "alexandria", label: "Alexandria", family: "'Alexandria'", google: "Alexandria:wght@300;400;500;600;700" },
  { id: "rubik", label: "Rubik", family: "'Rubik'", google: "Rubik:wght@400;500;600;700" },
  { id: "almarai", label: "Almarai", family: "'Almarai'", google: "Almarai:wght@400;700" },
  { id: "kufi", label: "Kufi", family: "'Noto Kufi Arabic'", google: "Noto+Kufi+Arabic:wght@400;500;600;700" },
  { id: "plex", label: "Plex", family: "'IBM Plex Sans Arabic'", google: null },
];

export const NUMBER_STYLES = [
  { id: "same", label: "Same as text" },
  { id: "serif", label: "Elegant serif" },
];

// light / dark overrides on top of the base LIGHT / DARK tokens.
// `lux` is the ledger look: paper, ruled lines and the wallet's own cards
// instead of white boxes (see ledger.css and components/Ledger.jsx).
export const THEMES = [
  { id: "ledger", label: "Ledger", name: ["Paper", "ورق"], swatch: "#1C2C54", lux: true,
    light: { lux: true, ink: "#1C2C54", hero: "#1C2C54", heroText: "#FAFBF8", bg: "#FAFBF8", bgAlt: "#F0F3EE", card: "#FAFBF8", navBg: "#FAFBF8", text: "#151A24", textSoft: "#565F6B", textFaint: "#6C7480",
      line: "#DCE2D9", lineStrong: "#BCC6BA", cardShadow: "none", cardBorder: "transparent", green: "#1C6A4B", greenSoft: "#E6F0E9", red: "#A1223C", redSoft: "#F7E9EB",
      gold: "#8A6210", goldSoft: "#F5EEDD", blue: "#31508C", blueSoft: "#E9EDF5", plum: "#5E467C", teal: "#2F5D55" },
    dark: { lux: true, dark: true, ink: "#5573B5", hero: "#1C2C54", heroText: "#ECEFE9", bg: "#0F141F", bgAlt: "#1A2130", card: "#0F141F", navBg: "#0F141F", text: "#ECEFE9", textSoft: "#A9B1BC", textFaint: "#838C99",
      line: "#28303F", lineStrong: "#434D5F", cardShadow: "none", cardBorder: "transparent", green: "#6FBF9A", greenSoft: "#18302A", red: "#E08A98", redSoft: "#371C25",
      gold: "#D3AE5C", goldSoft: "#332A16", blue: "#93ABDB", blueSoft: "#1C2740", plum: "#B7A1D3", teal: "#86BDB2" } },
  // Mist: the ledger look on a soft grey-blue sky with the seal's lines drawn large behind it. Pages sit
  // on frosted sheets. `bg` stays a plain colour (sheets, forms); `sky` and `web` are the background.
  { id: "mist", label: "Mist", name: ["Mist", "ضباب"], swatch: "#A9B8BE", sky: ["#D3DBD8", "#C4CED0", "#B1BFC7"], lux: true, mist: true, drawing: "seal",
    light: { lux: true, mist: true, ink: "#28495A", hero: "#28495A", heroText: "#F4F7F6", bg: "#EEF2F1", bgAlt: "#DDE5E5", card: "#F4F7F6", navBg: "#F4F7F6", text: "#17232B", textSoft: "#43525B", textFaint: "#55646D",
      line: "#D0DADB", lineStrong: "#A9B8BD", cardShadow: "none", cardBorder: "transparent", green: "#1B5F49", greenSoft: "#DCEAE4", red: "#972B40", redSoft: "#F0E0E3",
      gold: "#76581A", goldSoft: "#EEE7D6", blue: "#28536F", blueSoft: "#DFE8EE", plum: "#584970", teal: "#2A5A55",
      sky: "linear-gradient(170deg, #D3DBD8 0%, #C4CED0 48%, #B1BFC7 100%)", top: "#D3DBD8", web: "rgba(255,255,255,.34)", glass: "rgba(247,250,249,.74)", glassEdge: "rgba(255,255,255,.8)" },
    dark: { lux: true, mist: true, dark: true, ink: "#5E8699", hero: "#28495A", heroText: "#E9EFEE", bg: "#1A242B", bgAlt: "#26323A", card: "#212C34", navBg: "#212C34", text: "#E9EFEE", textSoft: "#B0BDC3", textFaint: "#93A2A9",
      line: "#35434C", lineStrong: "#4E5F69", cardShadow: "none", cardBorder: "transparent", green: "#7DC3A6", greenSoft: "#1C332D", red: "#E3939F", redSoft: "#3A232A",
      gold: "#D2B36B", goldSoft: "#353020", blue: "#9DBFD3", blueSoft: "#213541", plum: "#B9A9CE", teal: "#8EBFB9",
      sky: "linear-gradient(170deg, #26333B 0%, #1C272E 50%, #141C22 100%)", top: "#26333B", web: "rgba(190,212,220,.10)", glass: "rgba(38,50,58,.78)", glassEdge: "rgba(190,212,220,.12)" } },
  ...SCENES.map(sceneTheme),
  { id: "indigo", label: "Indigo", swatch: "#5B4BDB", light: {}, dark: {} },
  { id: "teal", label: "Teal", swatch: "#14857A",
    light: { ink: "#14857A", hero: "#0F6E56", bg: "#F1F7F5", bgAlt: "#E4EFEC", line: "#E0EAE7" },
    dark: { ink: "#1F9E88", hero: "#0F6E56", bg: "#0E1614", bgAlt: "#16211E", card: "#18231F", line: "#24332E", cardBorder: "#24332E", navBg: "#18231F" } },
  { id: "ocean", label: "Ocean", swatch: "#2B6FD6",
    light: { ink: "#2B6FD6", hero: "#1D3F9E", bg: "#F2F6FC", bgAlt: "#E5ECF7", line: "#E1E8F3" },
    dark: { ink: "#3B7FE0", hero: "#1D3F9E", bg: "#0D1220", bgAlt: "#151C2E", card: "#172033", line: "#243049", cardBorder: "#243049", navBg: "#172033" } },
  { id: "rose", label: "Rose", swatch: "#D4537E",
    light: { ink: "#C2456F", hero: "#993556", bg: "#FBF3F6", bgAlt: "#F5E6EC", line: "#F0E2E8" },
    dark: { ink: "#D9577F", hero: "#7A2846", bg: "#170E12", bgAlt: "#22151B", card: "#24161D", line: "#3A2530", cardBorder: "#3A2530", navBg: "#24161D" } },
  { id: "forest", label: "Forest", swatch: "#3B7D22",
    light: { ink: "#3B7D22", hero: "#27500A", bg: "#F4F7EF", bgAlt: "#E8EEDD", line: "#E3E9D8" },
    dark: { ink: "#4E9A2C", hero: "#27500A", bg: "#0F140B", bgAlt: "#171F11", card: "#1A2313", line: "#28351F", cardBorder: "#28351F", navBg: "#1A2313" } },
  { id: "sunset", label: "Sunset", swatch: "#E8642A",
    light: { ink: "#D9561F", hero: "#B4441C", bg: "#FFF6F0", bgAlt: "#FBE9DD", line: "#F5E4D8" },
    dark: { ink: "#E8642A", hero: "#8A3414", bg: "#17100C", bgAlt: "#221812", card: "#251A13", line: "#3A2a20", cardBorder: "#3A2A20", navBg: "#251A13" } },
  { id: "graphite", label: "Graphite", swatch: "#1B1D2A",
    light: { ink: "#1B1D2A", hero: "#1B1D2A", bg: "#F4F4F2", bgAlt: "#E9E9E6", line: "#E4E4E0" },
    dark: { ink: "#4A4D5A", hero: "#2A2C36", bg: "#000000", bgAlt: "#111114", card: "#141417", line: "#26262B", cardBorder: "#26262B", navBg: "#141417" } },
  { id: "midnight", label: "Midnight gold", swatch: "#C9A227", forceDark: true,
    light: {},
    dark: { ink: "#A8841C", hero: "#1B2547", heroText: "#F5E7B8", bg: "#0B0F1C", bgAlt: "#121830", card: "#141B33", line: "#232C4A", cardBorder: "#232C4A", navBg: "#141B33", gold: "#E5C25A" } },
];

export const themeOf = (a) => THEMES.find((x) => x.id === a?.theme) || THEMES[0];

/* The ledger look is what every account starts on. A choice saved before it came
   (no `v`) keeps its language, sounds and own font, and moves to it once; what's
   picked in Settings from then on is saved with the `v` and stays. */
const KEY = "ml-appearance", LOOK = 2;
const NOW = { font: "alexandria", numbers: "same", theme: "ledger", cards: "wallet", v: LOOK };
const upTo = (a) => {
  if (!a || a.v >= LOOK) return a || {};
  const { theme, cards, numbers, font, ...rest } = a; // eslint-disable-line no-unused-vars
  return { ...rest, ...NOW, font: font && font !== "classic" ? font : NOW.font };
};
export function loadAppearance(fromAccount) {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { /* private mode */ }
  return { ...NOW, ...upTo(local), ...upTo(fromAccount) };
}
export function saveAppearanceLocal(a) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode */ }
}

const loaded = new Set();
export function ensureFontLoaded(font) {
  if (!font?.google || loaded.has(font.id) || typeof document === "undefined") return;
  loaded.add(font.id);
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
  document.head.appendChild(l);
}

export const isLux = (a) => !!themeOf(a).lux;

export function applyFonts(a) {
  if (typeof document === "undefined") return;
  const lux = isLux(a);
  document.documentElement.classList.toggle("lux", lux);
  document.documentElement.classList.toggle("mist", !!themeOf(a).mist);
  const font = FONTS.find((f) => f.id === a.font) || FONTS[0];
  ensureFontLoaded(font);
  const stack = `${font.family}, ${FALLBACK}`;
  const root = document.documentElement.style;
  root.setProperty("--ml-font", stack);
  root.setProperty("--ml-font-num", a.numbers === "serif" ? `'Instrument Serif', ${stack}` : stack);
  root.setProperty("--ml-r", `${SHEET_R[a.card] || SHEET_R.soft}px`);
  root.setProperty("--ml-cr", `${CARD_R[a.card] || CARD_R.soft}px`);
  root.setProperty("--ml-num-weight", a.numbers === "serif" ? "400" : lux ? "300" : "700");
}

export function themeTokens(base, a, dark) {
  const th = themeOf(a);
  return { ...base, ...(dark ? th.dark : th.light), ...(th.mist ? { drawing: a.drawing || th.drawing || "seal" } : {}) };
}
export const themeForcesDark = (a) => !!themeOf(a).forceDark;
