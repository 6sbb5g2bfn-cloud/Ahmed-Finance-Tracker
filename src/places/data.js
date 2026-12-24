import {
  accountBalance, accountValue, isInvestAccount, netWorth, debtRemaining, installmentRemaining, isNotSpending, txInMonth, txAmountConverted,
} from "../lib/calculations";
import { computePots, tr } from "../lib/pots";
import { monthShares, splitSpending } from "../lib/flow";
import { monthCardConfig } from "../lib/home";
import { freedomTimeline } from "../lib/plan";
import { rootOf } from "../lib/categories";
import { receiptItemStats } from "../lib/receipts";
import { addDaysISO, addMonthsISO, daysBetween, fmtDate, fmtNum, nextOccurrenceAmountDue, nextUnpostedOccurrence, occurrencesInRange, thisMonthKey, todayISO } from "../lib/utils";
import { L, WORDS as W, count, dateLocale } from "../lib/i18n";
import { money } from "../components/Wallet";

/* What each place in the menu holds, as one short list of groups. Every page of a place is drawn from
   this, so they all have the same shape, and everything you have shows in exactly one group.

   place = { id, look, seal, sealArg, name, ask, amount, text, sub, foot, groups, more }
   group = { id, name, ask, answer, look, seal, total, sub, rows | body, outside }
   row   = { id, title, sub, value, cur, note, tone, on, act } */

const sum = (list, f = (x) => x.main) => list.reduce((s, x) => s + f(x), 0);
export const fig = (n) => (Math.abs(n) >= 100 ? money(n) : fmtNum(Math.round(n * 100) / 100).replace("-", "−"));
// a name keeps its own direction inside a sentence of the other language
export const nm = (s) => `\u2068${s}\u2069`;
// the first names that fit on one line of a phone, then how many are left
export const names = (list) => { let n = 1; const len = (k) => list.slice(0, k).reduce((s, x) => s + x.title.length + 2, 0); while (n < list.length && len(n + 1) <= (n + 1 === list.length ? 30 : 18)) n++; const rest = list.length - n; return list.slice(0, n).map((x) => nm(x.title)).join(L(", ", "، ")) + (rest > 0 ? L(`, ${rest} more`, `، و${rest} كمان`) : ""); };
export const monthName = (k, year = false) => new Date(`${k}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "long", ...(year ? { year: "numeric" } : {}) });
const inDays = (iso) => { const d = daysBetween(todayISO(), iso); return d < 0 ? L(`${count(-d, "day", W.day)} late`, `متأخرة ${count(-d, "day", W.day)}`) : d === 0 ? L("today", "النهارده") : d === 1 ? L("tomorrow", "بكرة") : L(`in ${d} days`, `بعد ${count(d, "day", W.day)}`); };

/* ---------- my money: every account, pot and thing you own, once ---------- */
export function moneyPlace(state, fx, go) {
  const main = state.meta.currency, toMain = (v, c) => (!c || c === main ? v : v * (fx[c] || 1)), pots = computePots(state, fx).list;
  const open = (a) => () => go("account", { id: a.id, name: a.name });
  const spend = [], aside = {}, cards = [], inv = [], empty = [];
  const keep = (p, v, where) => { const g = (aside[p.id] = aside[p.id] || { id: p.id, title: tr(p.name), look: p.look, seal: p.medal, main: 0, at: [], on: () => go("funds", { open: p.id, name: tr(p.name) }) }); g.main += v; g.at.push(where); };
  for (const a of state.accounts.filter((x) => x.status === "active")) {
    const v = accountValue(state, a.id), m = toMain(v, a.currency), row = { id: a.id, title: a.name, value: fig(v), cur: a.currency && a.currency !== main ? a.currency : "", main: m, on: open(a) };
    const uses = pots.flatMap((p) => p.items.filter((it) => it.acc?.id === a.id).map((it) => ({ p, it })));
    if (isInvestAccount(state, a.id)) {
      const gain = v - accountBalance(state, a.id);
      if (Math.abs(v) < 0.5) empty.push(row);
      else inv.push({ ...row, gain: toMain(gain, a.currency), sub: Math.abs(gain) >= 0.5 ? L(`${gain > 0 ? "Up" : "Down"} ${fig(Math.abs(gain))}`, `${gain > 0 ? "زاد" : "قلّ"} ${fig(Math.abs(gain))}`) : uses[0] ? L(`For ${nm(tr(uses[0].p.name))}`, `لـ ${nm(tr(uses[0].p.name))}`) : "" });
    } else if (Math.abs(v) < 0.5) empty.push(row);
    else if (a.type === "credit") cards.push({ ...row, tone: v < 0 ? "neg" : "" });
    else if (uses.length) {
      let left = v;
      for (const { p, it } of uses) {
        left -= it.value;
        if (p.kind === "living") spend.push({ ...row, id: `${a.id}:${p.id}`, title: tr(p.name), sub: L(`In ${nm(a.name)}`, `في ${nm(a.name)}`), value: fig(it.value), main: toMain(it.value, a.currency), on: () => go("funds", { open: p.id, name: tr(p.name) }) });
        else if (Math.abs(it.value) >= 0.5) keep(p, toMain(it.value, a.currency), a.name);
      }
      if (Math.abs(left) >= 0.5) spend.push({ ...row, value: fig(left), main: toMain(left, a.currency) });
    } else spend.push(row);
  }
  const kept = Object.values(aside).map((g) => ({ ...g, value: fig(g.main), sub: L(`In ${g.at.map(nm).join(", ")}`, `في ${g.at.map(nm).join("، ")}`) }));
  // gold is one thing, however many pieces it's in
  const own = [], gold = (state.assets || []).filter((x) => x.type === "gold"), grams = gold.reduce((s, x) => s + (Number(x.weightGrams) || 0), 0);
  if (gold.length) { const v = gold.reduce((s, x) => s + (x.currentValue || 0), 0); own.push({ id: "gold", title: L("Gold", "الدهب"), sub: grams ? L(`${fmtNum(grams)} g`, `${fmtNum(grams)} جرام`) : "", value: fig(v), main: v, on: () => go("assets") }); }
  for (const x of (state.assets || []).filter((y) => y.type !== "gold")) own.push({ id: x.id, title: x.name, sub: "", value: fig(x.currentValue || 0), main: x.currentValue || 0, on: () => go("asset", { id: x.id, name: x.name }) });
  const owe = [...cards], by = {};
  for (const i of state.installments || []) { const r = installmentRemaining(i); if (r.remaining > 0.5) owe.push({ id: i.id, title: i.name, value: `−${fig(r.remaining)}`, tone: "neg", main: -r.remaining, on: () => go("debts") }); }
  for (const d of state.debts || []) {
    const r = debtRemaining(d), m = toMain(r, d.currency); if (!(r > 0.5)) continue;
    if (d.direction === "owe") owe.push({ id: d.id, title: d.person, value: `−${fig(r)}`, cur: d.currency && d.currency !== main ? d.currency : "", tone: "neg", main: -m, on: () => go("debts") });
    else { const g = (by[d.person] = by[d.person] || { id: `p:${d.person}`, title: d.person, main: 0, n: 0, why: "", on: () => go("debts") }); g.main += m; g.n++; g.why = g.why || (d.notes || "").split("\n")[0]; }
  }
  const owed = Object.values(by).map((g) => ({ ...g, value: fig(g.main), sub: g.n > 1 ? count(g.n, "time", W.time) : "" }));
  const big = (l) => l.sort((a, b) => Math.abs(b.main) - Math.abs(a.main)), gain = sum(inv, (x) => x.gain);
  const groups = [
    spend.length && { id: "spend", name: L("To spend", "في إيدك"), ask: L("How much can I spend?", "معايا كام أصرفه؟"), look: "sky", seal: "bank", total: sum(spend), rows: big(spend) },
    kept.length && { id: "aside", name: L("Set aside", "متشال"), ask: L("How much is set aside?", "متشال كام؟"), look: "blue", seal: "rosette", total: sum(kept), rows: big(kept) },
    inv.length && { id: "inv", name: L("Invested", "مستثمر"), ask: L("What’s invested, and did it grow?", "مستثمر كام، وكسب؟"), look: "mauve", seal: "rise", total: sum(inv), rows: big(inv),
      sub: Math.abs(gain) >= 1 ? L(`${gain > 0 ? "Up" : "Down"} ${fig(Math.abs(gain))} so far`, `${gain > 0 ? "كسب" : "خسر"} ${fig(Math.abs(gain))} لحد دلوقتي`) : "" },
    own.length && { id: "own", name: L("What you own", "أملاكك"), ask: L("What do I own?", "بملك إيه؟"), look: "gold", seal: "sun", total: sum(own), rows: big(own) },
    owe.length && { id: "owe", name: L("You owe", "عليك"), ask: L("What do I owe?", "عليا كام؟"), look: "peach", seal: "waves", total: sum(owe), rows: big(owe), tone: "neg" },
    owed.length && { id: "owed", name: L("Owed to you", "ليك عند الناس"), ask: L("Who owes me?", "مين عليه فلوس ليا؟"), look: "sage", seal: "arches", total: sum(owed), rows: big(owed), outside: true, note: L("Not in the total", "مش محسوبة في الإجمالي") },
  ].filter(Boolean).map((g) => ({ ...g, sub: g.sub || names(g.rows) }));
  const kept0 = state.accounts.filter((a) => a.status === "archived"), net = netWorth(state, fx), pos = groups.filter((g) => !g.outside && g.total > 0), all = sum(pos, (g) => g.total) || 1;
  return { id: "money", look: "teal", seal: "moire", name: L("My money", "فلوسي"), ask: L("How much do I have in all?", "معايا كام في الإجمالي؟"), amount: net, whole: true, total: [L("In all", "الإجمالي"), money(net), main], sub: L(`${main} in all`, `${main} في الإجمالي`),
    parts: pos.map((g) => [(g.total / all) * 100, g.look, g.name]), groups,
    more: [
      empty.length && { id: "empty", label: count(empty.length, "empty account", W.empty), rows: empty },
      kept0.length && { id: "old", label: L(`${kept0.length} archived`, `${kept0.length} في الأرشيف`), rows: kept0.map((a) => ({ id: a.id, title: a.name, value: "0", main: 0, on: open(a) })) },
      { id: "match", label: L("Match my balances", "طابق الأرصدة"), on: () => go("match") },
      { id: "fx", label: L("Exchange rates", "سعر الصرف"), on: () => go("fx") },
    ].filter(Boolean), add: [[L("An account", "حساب"), () => go("+account")], [L("Something you own", "حاجة بتملكها"), () => go("+asset")], [L("A debt", "دين"), () => go("+debt")]] };
}

/* ---------- this month: where it went ---------- */
export function spentPlace(state, fx, go, k = thisMonthKey()) {
  const main = state.meta.currency, limit = monthCardConfig(state).limit, shares = monthShares(state, k, fx), of = (kind) => shares.filter((p) => p.kind === kind), amt = (l) => l.reduce((s, p) => s + p.amount, 0);
  const flex = of("flex"), spent = amt(flex), [y, m] = k.split("-").map(Number), days = new Date(y, m, 0).getDate(), now = k === thisMonthKey(), last = now ? Number(todayISO().slice(8, 10)) : days, over = limit > 0 ? spent - limit : 0;
  const cat = (id) => state.categories.find((c) => c.id === id), by = {};
  for (const p of flex) { const r = rootOf(state.categories, p.categoryId); by[r] = (by[r] || 0) + p.amount; }
  const went = Object.entries(by).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, cat: cat(id), title: cat(id)?.name || L("Other", "أخرى"), value: fig(v), main: v, share: spent > 0 ? v / spent : 0, on: () => go("category", { id, key: k, scope: "flex", name: cat(id)?.name || "Other" }) }));
  const top = (list) => { const o = {}; for (const p of list) o[p.categoryId] = (o[p.categoryId] || 0) + p.amount; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => cat(id)?.name).filter(Boolean).map(nm).join(L(", ", "، ")); };
  const list = (kind, title) => () => go("monthlist", { kind, key: k, name: title });
  const out = [["fixed", L("Rent and fixed bills", "الإيجار والالتزامات الثابتة")], ["saved", L("Savings and installments", "ادخار وأقساط")], ["owed", L("Paid for someone else", "دفعته عن حد")]]
    .map(([kind, title]) => ({ id: kind, title, main: amt(of(kind)), sub: kind === "owed" ? [...new Set(of(kind).map((p) => p.owedBy))].map(nm).join(L(", ", "، ")) : top(of(kind)), on: list(kind, title) })).filter((x) => x.main > 0.5).map((x) => ({ ...x, value: fig(x.main) }));
  const incomes = {}; for (const x of txInMonth(state, k)) if (x.type === "income" && !isNotSpending(state, x.categoryId)) incomes[x.categoryId] = (incomes[x.categoryId] || 0) + txAmountConverted(state, x, fx);
  const came = Object.entries(incomes).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, title: cat(id)?.name || L("Other", "أخرى"), value: `+${fig(v)}`, tone: "pos", main: v, on: list("income", L("Money in", "فلوس دخلت")) }));
  const bars = Array.from({ length: days }, (_, i) => ({ d: i + 1, v: 0, list: [] })); for (const p of flex) { const b = bars[Number(p.tx.date.slice(8, 10)) - 1]; if (b) { b.v += p.amount; b.list.push({ id: `${p.tx.id}${p.categoryId}`, title: (p.tx.notes || "").split("\n")[0] || cat(p.categoryId)?.name || L("Other", "أخرى"), sub: p.tx.notes ? nm(cat(p.categoryId)?.name || L("Other", "أخرى")) : "", value: fig(p.amount), main: p.amount, on: () => go("+tx", { tx: p.tx }) }); } } bars.forEach((b) => b.list.sort((x, y) => y.main - x.main));
  const peak = bars.reduce((a, b) => (b.v > a.v ? b : a), bars[0]), day = (d) => fmtDate(`${k}-${String(d).padStart(2, "0")}`, { day: "numeric", month: "short" });
  const upTo = k >= addMonthsISO(`${thisMonthKey()}-01`, -5).slice(0, 7) ? thisMonthKey() : k, months = Array.from({ length: 6 }, (_, i) => addMonthsISO(`${upTo}-01`, i - 5).slice(0, 7)).map((key) => ({ key, v: key === k ? spent : Object.values(splitSpending(state, key, fx).flex).reduce((s, v) => s + v, 0) })).filter((x, i, a) => x.v > 0 || a.slice(0, i).some((b) => b.v > 0));
  const before = months.filter((x) => x.key < k && x.v > 0), usual = before.length ? before.reduce((s, x) => s + x.v, 0) / before.length : 0, diff = spent - usual;
  const got = receiptItemStats(state, k);
  const groups = [
    { id: "went", name: L("Where it went", "راحت فين"), ask: L("Where did most of it go?", "أكتر حاجة راحت فين؟"), answer: went[0]?.title, look: "peach", seal: "days", sealArg: { n: days, done: last }, total: spent, rows: went, sub: names(went), askSub: went[0] ? L(`${went[0].value}, then ${went.slice(1, 3).map((x) => nm(x.title)).join(" and ")}`, `${went[0].value}، وبعدها ${went.slice(1, 3).map((x) => nm(x.title)).join(" و")}`) : "" },
    out.length && { id: "out", name: L("Outside the limit", "بره الليميت"), ask: L("What went on bills and savings?", "دفعت كام فواتير وادخار؟"), look: "blue", seal: "arches", total: sum(out), rows: out, sub: L("Rent, bills, savings", "إيجار وأقساط وادخار") },
    came.length && { id: "came", name: L("Came in", "دخل"), ask: L("What came in?", "دخل كام؟"), look: "sage", seal: "rise", total: sum(came), plus: true, rows: came, sub: names(came), tone: "pos" },
    peak.v > 0 && { id: "days", name: L("Day by day", "يوم بيوم"), ask: L("Which day was the biggest?", "أكتر يوم صرفت فيه؟"), answer: day(peak.d), look: "sand", seal: "sun", total: null, chart: "days", bars, peak: peak.d, day: (d) => fmtDate(`${k}-${String(d).padStart(2, "0")}`, { weekday: "long", day: "numeric", month: "long" }), sub: L(`Most on ${day(peak.d)}, ${fig(peak.v)}`, `الأكتر ${day(peak.d)}، ${fig(peak.v)}`), askSub: L(`${fig(peak.v)} in one day`, `${fig(peak.v)} في يوم واحد`) },
    got.count > 0 && { id: "got", name: L("From your receipts", "من الإيصالات"), ask: L("What did I buy most of?", "أكتر حاجة اشتريتها؟"), answer: got.topItems[0]?.name, askSub: got.topItems[0] ? `${fig(got.topItems[0].total)}${got.topItems[0].times > 1 ? `${L(", ", "، ")}${count(got.topItems[0].times, "time", W.time)}` : ""}` : "", look: "teal", seal: "moire", total: got.total,
      sub: L(`${count(got.itemCount, "thing", W.thing)} on ${count(got.count, "receipt", W.receipt)}`, `${count(got.itemCount, "thing", W.thing)} في ${count(got.count, "receipt", W.receipt)}`), rows: got.topItems.map((x) => ({ id: x.name, title: x.name, sub: x.times > 1 ? count(x.times, "time", W.time) : "", value: fig(x.total), main: x.total })) },
    months.length > 1 && { id: "before", name: L("Compared with before", "مقارنة باللي فات"), ask: L("Is that more than usual?", "ده أكتر من العادي؟"), answer: Math.abs(diff) < usual * 0.05 ? L("About the same", "زي العادي") : diff > 0 ? L("Yes", "أيوه") : L("No, less", "لأ، أقل"), look: "mauve", seal: "waves", total: null, chart: "months", months, limit, at: k, pick: (key) => go("=month", { key }), sub: !usual ? L("The first month here", "أول شهر هنا") : L(`${fig(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than usual`, `${diff > 0 ? "زيادة" : "أقل"} ${fig(Math.abs(diff))} عن العادي`) },
  ].filter(Boolean);
  return { id: "spent", look: "peach", seal: "days", sealArg: { n: days, done: last }, name: now ? L("This month", "الشهر ده") : monthName(k, true), month: k, ask: L("How much did I spend?", "صرفت كام؟"), amount: spent,
    sub: limit > 0 ? L(`${main} spent, limit ${fig(limit)}`, `${main} مصروف، والليميت ${fig(limit)}`) : L(`${main} spent`, `${main} مصروف`), limit, over, spent,
    ends: limit > 0 ? [over > 0 ? L(`${fig(over)} over the limit`, `زيادة ${fig(over)} عن الليميت`) : L(`${fig(-over)} left`, `فاضل ${fig(-over)}`), now ? L(`Day ${last} of ${days}`, `يوم ${last} من ${days}`) : ""] : null, groups,
    more: [{ id: "letter", label: L("Friday letter", "جواب الجمعة"), on: () => go("letter") }, { id: "recap", label: L("Month recap", "ملخص الشهر"), on: () => go("wrapped") }, { id: "pdf", label: L("Report as a PDF", "تقرير PDF"), on: () => go("report") }] };
}

/* ---------- bills: each one once, by when it's due ---------- */
export function billsPlace(state, fx, go) {
  const main = state.meta.currency, today = todayISO(), cur = (id) => state.accounts.find((a) => a.id === id)?.currency || main, toMain = (v, c) => (c === main ? v : v * (fx[c] || 1));
  const income = new Set(state.categories.filter((c) => c.type === "income").map((c) => c.id)), recs = (state.recurringPayments || []).filter((r) => !income.has(r.categoryId)), live = recs.filter((r) => r.active !== false);
  const OFTEN = { once: L("Once", "مرة واحدة"), daily: L("Every day", "كل يوم"), weekly: L("Every week", "كل أسبوع"), monthly: L("Every month", "كل شهر"), quarterly: L("Every 3 months", "كل 3 شهور"), every4months: L("Every 4 months", "كل 4 شهور"), yearly: L("Every year", "كل سنة") };
  const horizon = addDaysISO(addMonthsISO(`${today.slice(0, 7)}-01`, 3), -1), due = [];
  const add = (r, date, amount) => due.push({ id: `${r.id}|${date}`, title: r.name, date, main: toMain(amount, cur(r.accountId)), value: fig(amount), cur: cur(r.accountId) === main ? "" : cur(r.accountId), sub: `${fmtDate(date)}${L(", ", "، ")}${(OFTEN[r.frequency] || "").toLowerCase()}`,
    on: () => go("+bill", { edit: r }), act: { label: L("Mark paid", "سجّل الدفع"), on: () => go("+pay", { item: r, date }) } });
  for (const r of live) {
    const next = nextUnpostedOccurrence(r);
    if (next && next < today) add(r, next, nextOccurrenceAmountDue(r));
    for (const o of occurrencesInRange(r, today, horizon)) if (o.amountDue > 0) add(r, o.date, o.amountDue);
  }
  for (const i of state.installments || []) { const x = installmentRemaining(i); if (!x.complete && x.nextDate && x.nextDate <= horizon) due.push({ id: i.id, title: i.name, date: x.nextDate, main: x.nextAmount, value: fig(x.nextAmount), sub: fmtDate(x.nextDate), on: () => go("debts"), act: { label: L("Mark paid", "سجّل الدفع"), on: () => go("+payinst", { item: i }) } }); }
  for (const d of state.debts || []) { const r = debtRemaining(d); if (d.direction === "owe" && r > 0 && d.dueDate && d.dueDate <= horizon) due.push({ id: d.id, title: d.person, date: d.dueDate, main: toMain(r, d.currency || main), value: fig(r), sub: L(`${fmtDate(d.dueDate)}, a debt`, `${fmtDate(d.dueDate)}، دين`), on: () => go("debts"), act: { label: L("Mark paid", "سجّل الدفع"), on: () => go("+paydebt", { item: d }) } }); }
  due.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.main - a.main));
  const late = due.filter((x) => x.date < today), soon = due.filter((x) => x.date >= today), keys = [...new Set(soon.map((x) => x.date.slice(0, 7)))].slice(0, 2), shown = new Set(soon.filter((x) => keys.includes(x.date.slice(0, 7))).map((x) => x.id.split("|")[0]));
  const months = keys.map((k, i) => { const rows = soon.filter((x) => x.date.slice(0, 7) === k), big = [...rows].sort((a, b) => b.main - a.main)[0]; return { id: k, name: monthName(k), ask: i ? L(`And in ${monthName(k)}?`, `وفي ${monthName(k)}؟`) : L(`How much in ${monthName(k)}?`, `عليا كام في ${monthName(k)}؟`), look: i ? "iris" : "sky", seal: "days", sealArg: { n: rows.length > 3 ? rows.length * 3 : 12, done: i ? 4 : 8 }, total: sum(rows), rows,
    sub: big.main > sum(rows) * 0.45 ? L(`${rows.length} due, one is ${fig(big.main)}`, `${count(rows.length, "payment", W.payment)}، ${rows.length > 1 ? "أكبرهم " : ""}${fig(big.main)}`) : L(`${count(rows.length, "payment", W.payment)}, ${rows.length > 1 ? "first " : ""}on ${fmtDate(rows[0].date)}`, `${count(rows.length, "payment", W.payment)}، ${rows.length > 1 ? "أولهم " : ""}${fmtDate(rows[0].date)}`) }; });
  const later = live.filter((r) => !shown.has(r.id)).map((r) => ({ r, next: nextUnpostedOccurrence(r) })).filter((x) => x.next && x.next >= today).sort((a, b) => (a.next < b.next ? -1 : 1))
    .map(({ r, next }) => ({ id: `l:${r.id}`, title: r.name, main: toMain(nextOccurrenceAmountDue(r), cur(r.accountId)), value: fig(nextOccurrenceAmountDue(r)), cur: cur(r.accountId) === main ? "" : cur(r.accountId), sub: L(`From ${fmtDate(next, { month: "long", year: "numeric" })}`, `من ${fmtDate(next, { month: "long", year: "numeric" })}`), on: () => go("+bill", { edit: r }) }));
  const T = freedomTimeline(state, fx), ends = T.items.map((x) => ({ id: `e:${x.id}`, title: x.name, main: x.monthly, value: fmtDate(x.last, { month: "short", year: "numeric" }), color: "#5E8468", share: Math.max(0.02, daysBetween(today, x.last) / Math.max(1, daysBetween(today, T.items.at(-1).last))), sub: x.paymentsLeft === 1 ? L(`1 left, frees ${fig(x.monthly)}`, `فاضل دفعة، وبتوفر ${fig(x.monthly)}`) : L(`${x.paymentsLeft} left, frees ${fig(x.monthly)}`, `فاضل ${count(x.paymentsLeft, "", W.payment)}، وبتوفر ${fig(x.monthly)}`), on: () => go("+bill", { edit: recs.find((r) => r.id === x.id) }) }));
  const lastEnd = T.items.at(-1), firstEnd = T.items[0], next = late[0] || soon[0], first = months[0], stopped = recs.filter((r) => r.active === false || !nextUnpostedOccurrence(r));
  const groups = [
    late.length && { id: "late", name: L("Late", "متأخرة"), ask: L("Is anything late?", "فيه حاجة متأخرة؟"), look: "rose", seal: "days", sealArg: { n: 12, done: 12 }, total: sum(late), rows: late, sub: names(late), tone: "neg" }, ...months,
    later.length && { id: "later", name: L("Further ahead", "لقدام"), ask: L("What’s further ahead?", "وإيه اللي لسه بعيد؟"), answer: later[0].title, look: "sand", seal: "waves", total: null, rows: later, sub: names(later) },
    ends.length && { id: "ends", name: L("When they end", "بتخلص إمتى"), ask: L("When am I done with all of it?", "هخلص منهم كلهم إمتى؟"), answer: fmtDate(lastEnd.last, { month: "long", year: "numeric" }), look: "sage", seal: "rise", total: null, rows: ends, note: L("What it frees is a month’s worth.", "اللي بيتوفر محسوب في الشهر."), sub: L(`First is ${nm(firstEnd.name)}, ${fmtDate(firstEnd.last, { month: "short" })}`, `أول واحدة ${nm(firstEnd.name)}، ${fmtDate(firstEnd.last, { month: "long" })}`) },
  ].filter(Boolean);
  return { id: "bills", look: "blue", seal: "bank", name: L("Bills", "الفواتير"), ask: next ? L("What’s due next?", "الجاي إيه؟") : L("What’s due?", "عليا إيه؟"), amount: first?.total || 0, sub: first ? L(`${main} in ${first.name}, ${count(first.rows.length, "payment", W.payment)}`, `${main} في ${first.name}، ${count(first.rows.length, "payment", W.payment)}`) : L("Nothing due", "مفيش حاجة مستحقة"),
    answer: next?.title, month: first?.name, when: soon[0] ? inDays(soon[0].date) : "", ends: next ? [L(`Next: ${nm(next.title)}`, `الجاي: ${nm(next.title)}`), inDays(next.date)] : null, groups,
    more: [stopped.length && { id: "stopped", label: L(`${stopped.length} stopped`, stopped.length === 1 ? "واحدة متوقفة" : stopped.length === 2 ? "اتنين متوقفين" : `${stopped.length} متوقفين`), rows: stopped.map((r) => ({ id: r.id, title: r.name, value: fig(r.amount), main: 0, on: () => go("+bill", { edit: r }) })) },
      { id: "subs", label: L("Subscriptions it noticed", "اشتراكات لاحظها"), on: () => go("subscriptions") }].filter(Boolean), add: [[L("A bill", "فاتورة"), () => go("+bill")]] };
}
