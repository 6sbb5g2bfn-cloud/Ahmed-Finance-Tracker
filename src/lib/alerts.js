import { accountValue, upcomingPayments } from "./calculations.js";
import { flexSpent, monthCard, monthCardConfig } from "./home.js";
import { deposits } from "./potmoves.js";
import { addMonthsISO, daysBetween, fmtNum, parseISO, thisMonthKey, todayISO } from "./utils.js";

/* What's worth telling you about, worked out from your own numbers. The server sends these
   (api/_watch.js), the widget shows some of them, and Settings turns each kind on or off:
   extras.notify = { short: true, week: false, … }. */

// The kinds, in the order Settings lists them. `on` = without having been asked for.
export const KINDS = [
  { id: "due", on: true, name: ["A payment is due", "دفعة جه ميعادها"], when: ["The day before, then every morning it’s late", "قبلها بيوم، وكل يوم الصبح لو اتأخرت"] },
  { id: "short", name: ["An account won’t cover a payment", "الحساب مش هيكفّي دفعة"], when: ["Up to 3 days before, with how much to move", "قبلها بـ3 أيام، ومعاها تحوّل كام"] },
  { id: "deposit", on: true, name: ["A deposit comes back", "وديعة هترجع"], when: ["Three days before", "قبلها بـ3 أيام"] },
  { id: "week", name: ["The week’s payments", "دفعات الأسبوع"], when: ["Saturday morning", "السبت الصبح"] },
  { id: "limit", name: ["Close to the month’s limit", "قرّبت من ليميت الشهر"], when: ["In the evening, at 50%, 80% and 100%", "بالليل، عند 50% و80% و100%"] },
  { id: "day", on: true, name: ["Today’s spending", "مصروف النهارده"], when: ["In the evening, if you spent anything", "بالليل، لو صرفت حاجة"] },
  { id: "letter", on: true, name: ["Friday letter", "جواب الجمعة"], when: ["Friday morning", "الجمعة الصبح"] },
  { id: "month", name: ["The month is over", "الشهر خلص"], when: ["The 1st, with last month against your limit", "يوم 1، والشهر اللي فات قصاد الليميت"] },
  { id: "badge", name: ["Number on the icon", "رقم على الأيقونة"], when: ["Payments late or due by tomorrow", "الدفعات المتأخرة أو اللي ميعادها لحد بكرة"] },
];
export const wants = (extras, id) => (id === "letter" ? extras?.letterOff !== true : (extras?.notify?.[id] ?? !!KINDS.find((k) => k.id === id)?.on));
// What to save when one is switched (the letter had its own switch first).
export const switched = (extras, id, on) => (id === "letter" ? { letterOff: !on } : { notify: { ...(extras?.notify || {}), [id]: on } });

const whole = (n) => fmtNum(Math.round(n)).replace(/^-/, "−");

/* The payments ahead, soonest first, and whether the account each one comes from will have enough
   once the payments before it have gone out. `covered` is null when that can't be said: it's late,
   on a credit card, or not tied to an account. Money coming in isn't counted on. */
export function coming(state, days, ar = false) {
  const today = todayISO(), main = state.meta.currency, gone = {};
  return upcomingPayments(state, days).flatMap((u) => {
    if (u.direction === "owed" || !(u.amount > 0) || state.categories.find((c) => c.id === u.categoryId)?.type === "income") return [];
    const acc = state.accounts.find((a) => a.id === u.ref.accountId), late = u.date < today;
    const row = { id: u.ref.id, kind: u.kind, date: u.date, amount: u.amount, late, account: acc?.name || "", covered: null, short: 0, left: 0, first: true,
      name: u.kind === "debt" ? (ar ? `دين ${u.ref.person}` : `Pay ${u.ref.person}`) : u.name, cur: (u.kind === "debt" ? u.ref.currency : acc?.currency) || main };
    if (!acc || acc.type === "credit" || late) return [row];
    const before = gone[acc.id] || 0, left = accountValue(state, acc.id) - before;
    const short = Math.max(0, u.amount - left);
    gone[acc.id] = before + u.amount - short; // what's missing is asked for once, not again with the payment after it
    return [{ ...row, first: !before, left, short: short < 1 ? 0 : Math.ceil(short), covered: short < 1 }];
  });
}
export const waiting = (state) => coming(state, 1).length;

const dayName = (iso, ar) => { const d = daysBetween(todayISO(), iso); return d === 0 ? (ar ? "النهارده" : "today") : d === 1 ? (ar ? "بكرة" : "tomorrow") : parseISO(iso).toLocaleDateString(ar ? "ar-EG" : "en-GB", { weekday: "long", timeZone: "UTC" }); };
const onDay = (iso, ar) => { const w = dayName(iso, ar); return ar || w === "today" || w === "tomorrow" ? w : `on ${w}`; };
const daysAr = (n) => (n === 1 ? "يوم" : n === 2 ? "يومين" : n <= 10 ? `${n} أيام` : `${n} يوم`);
const withCur = (state) => (n, cur) => `${whole(n)}${cur && cur !== state.meta.currency ? ` ${cur}` : ""}`;

// Payments in the next three days that their account can't pay. Each is told once (`log`).
export function shortAlert(state, ar, told = () => false) {
  const rows = coming(state, 3, ar).filter((r) => r.covered === false && !told(r)), sum = withCur(state);
  if (!rows.length) return null;
  const out = { url: "/?open=upcoming", tag: "short", log: rows };
  if (rows.length > 1) { // by account: how much to move into it, and for what
    const and = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(ar ? "، " : ", ") + (ar ? " و" : " and ") + l[l.length - 1]);
    const byAcc = [...new Set(rows.map((r) => r.account))].map((name) => { const mine = rows.filter((r) => r.account === name); return { name, mine, need: sum(mine.reduce((n, r) => n + r.short, 0), mine[0].cur) }; });
    const oneDay = rows.every((r) => r.date === rows[0].date), what = (l) => and(l.map((r) => (oneDay ? r.name : ar ? `${r.name} ${dayName(r.date, ar)}` : `${r.name} ${onDay(r.date)}`))), day = oneDay ? (ar ? ` ${dayName(rows[0].date, ar)}` : ` ${onDay(rows[0].date)}`) : "";
    if (byAcc.length === 1) return { ...out, title: ar ? `${byAcc[0].name} محتاج ${byAcc[0].need} كمان` : `${byAcc[0].name} needs ${byAcc[0].need} more`, body: ar ? `عشان ${what(rows)}${day}.` : `For ${what(rows)}${day}.` };
    return { ...out, title: ar ? `${byAcc.length === 2 ? "حسابين" : `${byAcc.length} حسابات`} محتاجين فلوس` : `${byAcc.length} accounts need money`, body: byAcc.map((a) => (ar ? `${a.name}: ${a.need} عشان ${what(a.mine)}` : `${a.name}: ${a.need} for ${what(a.mine)}`)).join(". ") + `${day}.` };
  }
  const [r] = rows, soon = r.date === todayISO();
  return { ...out, title: ar ? `ميعاد ${r.name} ${dayName(r.date, ar)}` : `${r.name} is due ${dayName(r.date)}`,
    body: ar ? `${r.account} ${r.first ? `فيه ${sum(r.left, r.cur)}` : `هيبقى فيه ${sum(r.left, r.cur)} بعد الدفعات اللي قبلها`}، والمطلوب ${sum(r.amount, r.cur)}. حوّل ${sum(r.short, r.cur)} ${soon ? "النهارده" : "قبلها"}.`
      : `${r.account} ${r.first ? `has ${sum(r.left, r.cur)} and` : `will have ${sum(r.left, r.cur)} after the payments before it, and`} needs ${sum(r.amount, r.cur)}. Move ${sum(r.short, r.cur)} ${soon ? "today" : "before then"}.` };
}

// Money put away until a date, three days before it comes back. Each is told once (`log`).
export function depositAlert(state, ar, told = () => false) {
  const today = todayISO(), days = deposits(state), sum = withCur(state);
  const rows = state.transactions.filter((x) => /^\d{4}-/.test(days[x.id] || "") && days[x.id] >= today && daysBetween(today, days[x.id]) <= 3).map((x) => {
    const acc = state.accounts.find((a) => a.id === x.toAccountId);
    return { id: x.id, date: days[x.id], amount: x.toAmount ?? x.amount, cur: acc?.currency || state.meta.currency, account: acc?.name || "" };
  }).filter((r) => !told(r)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!rows.length) return null;
  const say = (r) => (ar ? `${sum(r.amount, r.cur)} من ${r.account} ${dayName(r.date, ar)}` : `${sum(r.amount, r.cur)} from ${r.account} ${onDay(r.date)}`), out = { url: "/?open=funds", tag: "deposit", log: rows };
  if (rows.length === 1) return { ...out, title: ar ? `وديعتك هترجع ${dayName(rows[0].date, ar)}` : `Your deposit comes back ${onDay(rows[0].date)}`, body: ar ? `${sum(rows[0].amount, rows[0].cur)} في ${rows[0].account}. جددها أو حوّلها.` : `${sum(rows[0].amount, rows[0].cur)} in ${rows[0].account}. Renew it or move it.` };
  return { ...out, title: ar ? `${rows.length === 2 ? "وديعتين" : `${rows.length} ودايع`} هيرجعوا قريب` : `${rows.length} deposits come back soon`, body: `${rows.slice(0, 4).map(say).join(ar ? "، " : ", ")}.` };
}

// 50%, 80% and 100% of the month's limit: only the highest one passed, and never one below it later.
export function limitAlert(state, fx, ar, sent = new Set()) {
  const m = monthCard(state, fx);
  if (!(m.plan > 0)) return null;
  const level = [100, 80, 50].find((l) => m.pct * 100 >= l);
  if (!level || [50, 80, 100].some((l) => l >= level && sent.has(l))) return null;
  const of = ar ? `${whole(m.spent)} من ${whole(m.plan)}` : `${whole(m.spent)} of ${whole(m.plan)}`, d = m.daysLeft, days = ar ? daysAr(d) : `${d} day${d === 1 ? "" : "s"}`;
  const out = { level, month: `${thisMonthKey()}-01`, url: "/?open=month", tag: "limit" };
  if (level === 100) return { ...out, title: ar ? "ليميت الشهر خلص" : "This month’s limit is used up", body: ar ? `${of}${m.over >= 1 ? `، يعني زيادة ${whole(m.over)}` : ""}، ولسه ${days} في الشهر.` : `${of}${m.over >= 1 ? `, ${whole(m.over)} over` : ""}, with ${days} to go.` };
  const pct = Math.floor(m.pct * 100);
  return { ...out, title: ar ? `صرفت ${pct}% من ليميت الشهر` : `${pct}% of your limit is spent`, body: ar ? `${of}. فاضل ${whole(m.perDay)} في اليوم لمدة ${days}.` : `${of}. That leaves ${whole(m.perDay)} a day for ${days}.` };
}

// The next seven days, on a Saturday.
export function weekAlert(state, fx, ar) {
  const rows = coming(state, 6, ar).filter((r) => !r.late), main = state.meta.currency;
  if (!rows.length) return null;
  const inMain = rows.map((r) => (r.cur === main ? r.amount : r.amount * (fx[r.cur] || NaN))), total = inMain.reduce((s, v) => s + v, 0), n = rows.length;
  const out = { url: "/?open=upcoming", tag: "week" }, say = (r) => (ar ? `${r.name} ${dayName(r.date, ar)}` : `${r.name} ${onDay(r.date)}`);
  if (n === 1) return { ...out, title: ar ? "دفعة واحدة الأسبوع ده" : "One payment this week", body: `${say(rows[0])}${ar ? "، " : ", "}${whole(rows[0].amount)} ${rows[0].cur}.` };
  const names = rows.slice(0, 4).map(say).join(ar ? "، " : ", ") + (n > 4 ? (ar ? `، و${n - 4} كمان` : `, and ${n - 4} more`) : "");
  return { ...out, title: ar ? `الأسبوع ده: ${n === 2 ? "دفعتين" : n <= 10 ? `${n} دفعات` : `${n} دفعة`}` : `This week: ${n} payments`,
    body: `${Number.isFinite(total) ? (ar ? `الإجمالي ${whole(total)} ${main}. ` : `${whole(total)} ${main} in all. `) : ""}${names}.` };
}

// On the 1st: how the month that ended went.
export function monthAlert(state, fx, ar) {
  const key = addMonthsISO(`${thisMonthKey()}-01`, -1).slice(0, 7), before = addMonthsISO(`${key}-01`, -1).slice(0, 7);
  const { spent } = flexSpent(state, key, fx), { limit } = monthCardConfig(state), cur = state.meta.currency;
  if (spent < 1) return null;
  const name = (k) => parseISO(`${k}-01`).toLocaleDateString(ar ? "ar-EG" : "en-GB", { month: "long", timeZone: "UTC" });
  const out = { url: "/?open=wrapped", tag: "month", title: ar ? `${name(key)} خلص` : `${name(key)} is over` };
  const gap = (diff, more, less) => (diff > 0 ? more : less).replace("#", whole(Math.abs(diff)));
  if (limit > 0) { const d = Math.round(spent - limit); return { ...out, body: ar ? `صرفت ${whole(spent)} من ${whole(limit)}. ${d ? gap(d, "زيادة # عن الليميت.", "أقل من الليميت بـ#.") : "على قد الليميت بالظبط."}` : `${whole(spent)} spent of ${whole(limit)}. ${d ? gap(d, "That is # over your limit.", "That is # under your limit.") : "Exactly your limit."}` }; }
  const d = Math.round(spent - flexSpent(state, before, fx).spent), had = state.transactions.some((x) => x.date.startsWith(before));
  return { ...out, body: ar ? `صرفت ${whole(spent)} ${cur}.${had && d ? ` ${gap(d, "أكتر من", "أقل من")} ${name(before)} بـ${whole(Math.abs(d))}.` : ""}` : `${whole(spent)} ${cur} spent.${had && d ? ` That is ${gap(d, "# more", "# less")} than ${name(before)}.` : ""}` };
}
export const isSaturday = (iso) => parseISO(iso).getUTCDay() === 6;
