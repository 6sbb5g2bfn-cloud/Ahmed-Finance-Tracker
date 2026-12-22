import { addDaysISO, todayISO, uid } from "./utils";
import { comingUp } from "./plan";

/* =========================================================================
   MY PLANS — a place to think. Your own words, and lines that add up.
   Nothing here is recorded anywhere or changes a balance.
   Saved in extras.plans, latest first:
   [{ id, title, note, at, lines: [{ id, in: bool, text, amount, cur, ref? }] }]
   `drawn`: the plan has a drawing too, kept in plan_sketches and loaded with its page.
   `ref` marks a line brought in from Coming up, so it isn't added twice.
   ========================================================================= */

export const savedPlans = (state) => (Array.isArray(state.meta?.extras?.plans) ? state.meta.extras.plans : []);
export const newLine = (isIn, cur) => ({ id: uid(), in: isIn, text: "", amount: "", cur });
export const blankPlan = (id, cur) => ({ id, title: "", note: "", lines: [newLine(true, cur), newLine(false, cur)] });
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) ? n : 0; };

export const isBlank = (p) => !p.drawn && !p.title.trim() && !p.note.trim() && !p.lines.some((l) => l.text.trim() || num(l.amount));

// What comes in, what goes out and what's left, in the main currency; plus the same in the other one you wrote most in.
export function planTotals(plan, main, fxRates = {}) {
  let inn = 0, out = 0; const count = {};
  for (const l of plan.lines) {
    const v = num(l.amount), c = l.cur || main;
    if (!v) continue;
    const m = c === main ? v : v * (fxRates[c] || 0);
    if (l.in) inn += m; else out += m;
    if (c !== main) count[c] = (count[c] || 0) + 1;
  }
  const other = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || null;
  return { in: inn, out, left: inn - out, other, leftOther: other && fxRates[other] ? (inn - out) / fxRates[other] : null, any: inn > 0 || out > 0 };
}

// Lines for what's due in the next month and isn't in the plan yet.
export function dueLines(state, plan, fxRates = {}, today = todayISO()) {
  const have = new Set(plan.lines.map((l) => l.ref).filter(Boolean));
  const until = addDaysISO(today, 31);
  return comingUp(state, fxRates, 31).filter((u) => !u.income && u.date <= until)
    .map((u) => ({ ...newLine(false, u.cur), text: u.name, amount: String(u.amount), ref: `${u.ref?.id || u.name}|${u.date}` })).filter((l) => !have.has(l.ref));
}
