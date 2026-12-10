/* Appearance: the font and colour theme the user picks in Settings.
   Fonts are applied through CSS variables (FONT_UI / FONT_DISPLAY / FONT_NUM
   read them), so every screen follows without being re-rendered. */

const FALLBACK = "'IBM Plex Sans Arabic', -apple-system, 'Segoe UI', sans-serif";

export const FONTS = [
  { id: "classic", label: "Classic", family: "'Plus Jakarta Sans'", google: null },
  { id: "cairo", label: "Cairo", family: "'Cairo'", google: "Cairo:wght@400;500;600;700" },
  { id: "tajawal", label: "Tajawal", family: "'Tajawal'", google: "Tajawal:wght@400;500;700" },
  { id: "readex", label: "Readex", family: "'Readex Pro'", google: "Readex+Pro:wght@400;500;600;700" },
  { id: "alexandria", label: "Alexandria", family: "'Alexandria'", google: "Alexandria:wght@400;500;600;700" },
  { id: "rubik", label: "Rubik", family: "'Rubik'", google: "Rubik:wght@400;500;600;700" },
  { id: "almarai", label: "Almarai", family: "'Almarai'", google: "Almarai:wght@400;700" },
  { id: "kufi", label: "Kufi", family: "'Noto Kufi Arabic'", google: "Noto+Kufi+Arabic:wght@400;500;600;700" },
  { id: "plex", label: "Plex", family: "'IBM Plex Sans Arabic'", google: null },
];

export const NUMBER_STYLES = [
  { id: "same", label: "Same as text" },
  { id: "serif", label: "Elegant serif" },
];

// light / dark overrides on top of the base LIGHT / DARK tokens
export const THEMES = [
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

const KEY = "ml-appearance";
export function loadAppearance(fromAccount) {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { /* private mode */ }
  return { font: "classic", numbers: "same", theme: "indigo", ...local, ...(fromAccount || {}) };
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

export function applyFonts(a) {
  if (typeof document === "undefined") return;
  const font = FONTS.find((f) => f.id === a.font) || FONTS[0];
  ensureFontLoaded(font);
  const stack = `${font.family}, ${FALLBACK}`;
  const root = document.documentElement.style;
  root.setProperty("--ml-font", stack);
  root.setProperty("--ml-font-num", a.numbers === "serif" ? `'Instrument Serif', ${stack}` : stack);
  root.setProperty("--ml-num-weight", a.numbers === "serif" ? "400" : "700");
}

export function themeTokens(base, a, dark) {
  const th = THEMES.find((x) => x.id === a.theme) || THEMES[0];
  return { ...base, ...(dark ? th.dark : th.light) };
}
export const themeForcesDark = (a) => !!(THEMES.find((x) => x.id === a.theme) || {}).forceDark;
