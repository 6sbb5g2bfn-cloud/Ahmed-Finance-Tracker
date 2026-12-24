/* Colours worked out instead of typed in: OKLCH keeps two colours of the same lightness
   looking equally light, whatever their hue, so ten cards sit together on any background. */
const gamma = (x) => { const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0"); };
export function ok(l, c, h) {
  const r = (h * Math.PI) / 180, a = c * Math.cos(r), b = c * Math.sin(r);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return `#${gamma(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z)}${gamma(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z)}${gamma(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z)}`;
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * p).toString(16).padStart(2, "0")).join("")}`; };
export const fade = (h, a) => `rgba(${rgb(h).join(",")},${a})`;
