/* The small calculator behind the amount fields: + − × ÷ and %.
   A percent after + or − is of what came before it (14500 − 1% = 14355).
   Returns null while there's nothing to work out yet. */
export function calc(expr) {
  const s = String(expr ?? "").replace(/[,\s]/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/[+\-*/.]+$/, "");
  const tok = s.match(/\d*\.?\d+%?|[+\-*/]/g);
  if (!tok) return null;
  const val = (x) => parseFloat(x) / (x.endsWith("%") ? 100 : 1);
  let i = 0, sign = 1, total = 0;
  if (tok[0] === "-") { sign = -1; i = 1; }
  for (let first = true; i < tok.length; first = false) {
    const start = tok[i++];
    let v = val(start), alone = true;
    while (tok[i] === "*" || tok[i] === "/") { const op = tok[i++], n = tok[i++]; v = op === "*" ? v * val(n) : v / val(n); alone = false; }
    if (alone && !first && start.endsWith("%")) v *= total;
    total += sign * v;
    sign = tok[i++] === "-" ? -1 : 1;
  }
  return Number.isFinite(total) ? Math.round((total + Number.EPSILON) * 100) / 100 : null;
}

// What pressing a key does to the sum so far.
export function press(expr, key) {
  const e = String(expr ?? "");
  if (key === "C") return "";
  if (key === "⌫") return e.slice(0, -1);
  const last = e.slice(-1), op = /[+−×÷]/;
  if (op.test(key)) return !e ? "" : op.test(last) || last === "." ? e.slice(0, -1) + key : e + key;
  if (key === "%") return /\d/.test(last) ? e + key : e;
  if (last === "%") return e; // after a percent only a sign makes sense
  if (key === ".") return /(^|[+−×÷])\d*$/.test(e) ? e + (/\d/.test(last) ? "." : "0.") : e;
  return /(^|[+−×÷])0$/.test(e) ? e.slice(0, -1) + key : e + key;
}
