import {
  accountBalance, accountValue, isInvestAccount, netWorth, debtRemaining, installmentRemaining, isNotSpending, txInMonth, txAmountConverted,
} from "../lib/calculations";
import { computePots, potsOn, tr } from "../lib/pots";
import { isEmergencyConfigured } from "../lib/emergency";
import { cardCycle } from "../lib/statements";
import { monthShares, splitSpending } from "../lib/flow";
import { monthCardConfig, salaryExpected } from "../lib/home";
import { freedomTimeline } from "../lib/plan";
import { payoutsAhead } from "../lib/circles";
import { rootOf } from "../lib/categories";
import { receiptItemStats } from "../lib/receipts";
import { addDaysISO, addMonthsISO, daysBetween, fmtDate, fmtNum, nextOccurrenceAmountDue, nextUnpostedOccurrence, occurrencesInRange, thisMonthKey, todayISO } from "../lib/utils";
import { L, WORDS as W, count, dateLocale } from "../lib/i18n";
import { money } from "../components/Wallet";

/* What each place in the menu holds, as one short list of parts. Everything you have shows in exactly
   one of them. Statement.jsx prints it.

   place = { id, look, seal, sealArg, name, amount, sub, foot | parts | ends, groups, more, add }
   part  = { id, name, look, total | side, rows, show, chart, body, note } or { id, sum: [label, value, currency], lines }
   row   = { id, title, value, cur, main, lead, mini, tone, tick, right, on, act, detail } (see Row) */

const sum = (list, f = (x) => x.main) => list.reduce((s, x) => s + f(x), 0);
export const fig = (n) => (Math.abs(n) >= 100 ? money(n) : fmtNum(Math.round(n * 100) / 100).replace("-", "−"));
// a name keeps its own direction inside a sentence of the other language
export const nm = (s) => `\u2068${s}\u2069`;
export const monthName = (k, year = false) => new Date(`${k}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "long", ...(year ? { year: "numeric" } : {}) });
export const inDays = (iso) => { const d = daysBetween(todayISO(), iso); return d < 0 ? L(`${count(-d, "day", W.day)} late`, `متأخرة ${count(-d, "day", W.day)}`) : d === 0 ? L("today", "النهارده") : d === 1 ? L("tomorrow", "بكرة") : L(`in ${d} days`, `بعد ${count(d, "day", W.day)}`); };
const big = (l) => l.sort((a, b) => Math.abs(b.main) - Math.abs(a.main));
const dayNo = (iso) => String(Number(iso.slice(8, 10)));

/* ---------- my money: every account, pot and thing you own ---------- */
export function moneyPlace(state, fx, go) {
  const main = state.meta.currency, toMain = (v, c) => (!c || c === main ? v : v * (fx[c] || 1)), pots = computePots(state, fx).list;
  const open = (a) => () => go("account", { id: a.id, name: a.name });
  const spend = [], aside = {}, owe = [], inv = [], empty = [], potted = []; // potted: accounts the pots are in, with all they hold
  const invPots = pots.filter((p) => p.kind === "invest").length;
  const keep = (p, v) => { const g = (aside[p.id] = aside[p.id] || { id: p.id, title: tr(p.name), main: 0, on: () => go("funds", { open: p.id, name: tr(p.name) }) }); g.main += v; };
  for (const a of state.accounts.filter((x) => x.status === "active")) {
    const v = accountValue(state, a.id), m = toMain(v, a.currency), row = { id: a.id, title: a.name, own: v, value: fig(v), cur: a.currency && a.currency !== main ? a.currency : "", main: m, on: open(a) };
    const uses = pots.flatMap((p) => p.items.filter((it) => it.acc?.id === a.id).map((it) => ({ p, it })));
    if (Math.abs(v) < 0.5) empty.push(row);
    else if (isInvestAccount(state, a.id)) {
      const gain = v - accountBalance(state, a.id), other = uses.find((u) => u.p.kind !== "invest"); // put aside for another pot: its name says so
      inv.push({ ...row, ...(Math.abs(gain) >= 0.5 ? { mini: `${gain > 0 ? "+" : "−"}${fig(Math.abs(gain))}`, miniTone: gain > 0 ? "pos" : "neg" } : other ? { mini: tr(other.p.name) } : {}) });
    } else if (a.type === "credit") {
      const cy = cardCycle(state, a.id, state.meta.extras?.cardCycles?.[a.id]);
      owe.push({ ...row, tone: v < 0 ? "neg" : "", mini: cy?.leftToPay > 0 ? L(`due ${fmtDate(cy.dueDate)}`, `ميعادها ${fmtDate(cy.dueDate)}`) : "" });
    } else if (uses.length) {
      let left = v;
      potted.push(row);
      for (const { p, it } of uses) {
        left -= it.value;
        if (p.kind === "living") spend.push({ ...row, id: `${a.id}:${p.id}`, title: tr(p.name), own: it.value, value: fig(it.value), main: toMain(it.value, a.currency), on: () => go("funds", { open: p.id, name: tr(p.name) }) });
        else if (Math.abs(it.value) < 0.5) continue;
        else if (p.kind === "invest") inv.push({ ...row, id: `${a.id}:${p.id}`, mini: invPots > 1 ? tr(p.name) : "", own: it.value, value: fig(it.value), main: toMain(it.value, a.currency), on: () => go("funds", { open: p.id, name: tr(p.name) }) });
        else keep(p, toMain(it.value, a.currency));
      }
      if (Math.abs(left) >= 0.5) spend.push({ ...row, own: left, value: fig(left), main: toMain(left, a.currency) });
    } else spend.push(row);
  }
  const kept = Object.values(aside).map((g) => ({ ...g, value: fig(g.main) }));
  // gold is one thing, however many pieces it's in
  const own = [], gold = (state.assets || []).filter((x) => x.type === "gold"), grams = gold.reduce((s, x) => s + (Number(x.weightGrams) || 0), 0);
  if (gold.length) { const v = gold.reduce((s, x) => s + (x.currentValue || 0), 0); own.push({ id: "gold", title: L("Gold", "الدهب"), mini: grams ? L(`${fmtNum(grams)} g`, `${fmtNum(grams)} جرام`) : "", value: fig(v), main: v, on: () => go("assets") }); }
  for (const x of (state.assets || []).filter((y) => y.type !== "gold")) own.push({ id: x.id, title: x.name, value: fig(x.currentValue || 0), main: x.currentValue || 0, on: () => go("asset", { id: x.id, name: x.name }) });
  const by = {};
  for (const i of state.installments || []) { const r = installmentRemaining(i); if (r.remaining > 0.5) owe.push({ id: i.id, title: i.name, value: `−${fig(r.remaining)}`, tone: "neg", main: -r.remaining, on: () => go("debts") }); }
  for (const d of state.debts || []) {
    const r = debtRemaining(d), m = toMain(r, d.currency); if (!(r > 0.5)) continue;
    if (d.direction === "owe") owe.push({ id: d.id, title: d.person, value: `−${fig(r)}`, cur: d.currency && d.currency !== main ? d.currency : "", tone: "neg", main: -m, on: () => go("debts") });
    else { const g = (by[d.person] = by[d.person] || { id: `p:${d.person}`, title: d.person, main: 0, n: 0, on: () => go("debts") }); g.main += m; g.n++; }
  }
  const owed = Object.values(by).map((g) => ({ ...g, value: fig(g.main), mini: g.n > 1 ? count(g.n, "time", W.time) : "" }));
  const parts = [
    spend.length && { id: "spend", name: L("To spend", "في إيدك"), look: "sky", rows: big(spend) },
    kept.length && { id: "aside", name: L("Set aside", "متشال"), look: "blue", rows: big(kept) },
    inv.length && { id: "inv", name: L("Investing", "الاستثمار"), look: "mauve", rows: big(inv) },
    own.length && { id: "own", name: L("What you own", "أملاكك"), look: "gold", rows: big(own) },
    owe.length && { id: "owe", name: L("You owe", "عليك"), look: "peach", rows: big(owe), tone: "neg" },
  ].filter(Boolean).map((g) => ({ ...g, total: sum(g.rows) }));
  const net = netWorth(state, fx), pos = parts.filter((g) => g.total > 0), all = sum(pos, (g) => g.total) || 1, old = state.accounts.filter((a) => a.status === "archived");
  return { id: "money", look: "teal", seal: "moire", name: L("My money", "فلوسي"), amount: net, sub: L(`${main} in all`, `${nm(main)} في الإجمالي`), parts: pos.map((g) => [(g.total / all) * 100, g.look]),
    groups: [...parts, parts.length && { id: "sum", sum: [L("In all", "الإجمالي"), money(net), main] },
      owed.length && { id: "owed", name: L("Owed to you", "ليك عند الناس"), look: "sage", total: sum(owed), rows: big(owed), note: L("Not in the total above.", "مش محسوبة في الإجمالي اللي فوق.") }].filter(Boolean),
    empty: { title: L("Where is your money?", "فلوسك فين؟"), text: L("Add your bank, your cash or your card with what’s in it today. From then on every payment and transfer keeps it right by itself.", "ضيف البنك أو الكاش أو الكارت باللي فيه النهارده. وبعد كدا كل مصروف وتحويل بيظبطه لوحده."), act: L("Add an account", "ضيف حساب"), on: () => go("+account"), also: L("Something you own", "حاجة بتملكها"), onAlso: () => go("+asset") },
    more: [
      potted.length && { id: "potted", label: L("The accounts your pots are in", "الحسابات اللي فيها صناديقك"), rows: big(potted) },
      empty.length && { id: "empty", label: count(empty.length, "empty account", W.empty), rows: empty },
      old.length && { id: "old", label: L(`${old.length} archived`, `${old.length} في الأرشيف`), rows: old.map((a) => ({ id: a.id, title: a.name, value: fig(accountBalance(state, a.id)), main: 0, act: { label: L("Restore", "رجّعه"), on: () => go("+restore", { id: a.id }) } })) },
      { id: "match", label: L("Match my balances", "طابق الأرصدة"), on: () => go("match") }, { id: "debts", label: L("Debts and installments", "الديون والأقساط"), on: () => go("debts") },
      isEmergencyConfigured(state) && !potsOn(state) && { id: "ef", label: L("Emergency fund", "محفظة الطوارئ"), on: () => go("emergency") },
      { id: "fx", label: L("Exchange rates", "سعر الصرف"), on: () => go("fx") },
    ].filter(Boolean), add: [[L("An account", "حساب"), () => go("+account")], [L("Something you own", "حاجة بتملكها"), () => go("+asset")], [L("A debt", "دين"), () => go("+debt")], [L("Something in installments", "حاجة بالتقسيط"), () => go("+inst")]] };
}

/* ---------- this month: where it went ---------- */
export function spentPlace(state, fx, go, k = thisMonthKey()) {
  const main = state.meta.currency, limit = monthCardConfig(state).limit, shares = monthShares(state, k, fx), of = (kind) => shares.filter((p) => p.kind === kind), amt = (l) => l.reduce((s, p) => s + p.amount, 0);
  const flex = of("flex"), spent = amt(flex), [y, m] = k.split("-").map(Number), days = new Date(y, m, 0).getDate(), now = k === thisMonthKey(), last = now ? Number(todayISO().slice(8, 10)) : days, over = limit > 0 ? spent - limit : 0;
  const cat = (id) => state.categories.find((c) => c.id === id), nameOf = (id) => cat(id)?.name || L("Other", "أخرى"), by = {};
  for (const p of flex) { const r = rootOf(state.categories, p.categoryId); by[r] = (by[r] || 0) + p.amount; }
  const went = Object.entries(by).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, title: nameOf(id), mini: `${Math.max(1, Math.round((v / spent) * 100))}%`, value: fig(v), main: v, on: () => go("category", { id, key: k, scope: "flex", name: cat(id)?.name || "Other" }) }));
  const list = (kind, title) => () => go("monthlist", { kind, key: k, name: title });
  const out = [["fixed", L("Rent and fixed bills", "الإيجار والالتزامات الثابتة")], ["saved", L("Savings and installments", "ادخار وأقساط")], ["owed", L("Paid for someone else", "دفعته عن حد")]]
    .map(([kind, title]) => ({ id: kind, title, main: amt(of(kind)), on: list(kind, title) })).filter((x) => x.main > 0.5).map((x) => ({ ...x, value: fig(x.main) }));
  const incomes = {}; for (const x of txInMonth(state, k)) if (x.type === "income" && !isNotSpending(state, x.categoryId)) incomes[x.categoryId] = (incomes[x.categoryId] || 0) + txAmountConverted(state, x, fx);
  const came = Object.entries(incomes).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, title: nameOf(id), value: `+${fig(v)}`, tone: "pos", main: v, on: list("income", L("Money in", "فلوس دخلت")) }));
  const bars = Array.from({ length: days }, (_, i) => ({ d: i + 1, v: 0, list: [] }));
  for (const p of flex) { const b = bars[Number(p.tx.date.slice(8, 10)) - 1]; if (b) { b.v += p.amount; b.list.push({ id: `${p.tx.id}${p.categoryId}`, title: (p.tx.notes || "").split("\n")[0] || nameOf(p.categoryId), value: fig(p.amount), main: p.amount, on: () => go("+tx", { tx: p.tx }) }); } }
  bars.forEach((b) => b.list.sort((x, z) => z.main - x.main));
  const peak = bars.reduce((a, b) => (b.v > a.v ? b : a), bars[0]), day = (d) => `${k}-${String(d).padStart(2, "0")}`;
  const upTo = k >= addMonthsISO(`${thisMonthKey()}-01`, -5).slice(0, 7) ? thisMonthKey() : k, months = Array.from({ length: 6 }, (_, i) => addMonthsISO(`${upTo}-01`, i - 5).slice(0, 7)).map((key) => ({ key, v: key === k ? spent : Object.values(splitSpending(state, key, fx).flex).reduce((s, v) => s + v, 0) })).filter((x, i, a) => x.v > 0 || a.slice(0, i).some((b) => b.v > 0));
  const before = months.filter((x) => x.key < k && x.v > 0), usual = before.length ? before.reduce((s, x) => s + x.v, 0) / before.length : 0, diff = spent - usual, got = receiptItemStats(state, k), left = sum(came) - spent - sum(out);
  const groups = [
    went.length && { id: "went", name: L("Where it went", "راحت فين"), look: "peach", total: spent, rows: went, show: 8 },
    out.length && { id: "out", name: L("Outside the limit", "بره الليميت"), look: "blue", total: sum(out), rows: out },
    came.length && { id: "came", name: L("Came in", "دخل"), look: "sage", total: sum(came), plus: true, rows: came, tone: "pos" },
    came.length && { id: "sum", sum: [left >= 0 ? L("Left of what came in", "فضل من اللي دخل") : L("More went out than came in", "خرج أكتر من اللي دخل بـ"), money(Math.abs(left)), main] },
    peak.v > 0 && { id: "days", name: L("Day by day", "يوم بيوم"), look: "sand", side: L(`Most on ${fmtDate(day(peak.d))}`, `الأكتر ${fmtDate(day(peak.d))}`), chart: "days", at: k, bars, peak: peak.d, day: (d) => fmtDate(day(d), { weekday: "long", day: "numeric", month: "long" }) },
    months.length > 1 && { id: "before", name: L("Other months", "الشهور التانية"), look: "mauve", side: !usual ? "" : Math.abs(diff) < usual * 0.05 ? L("About the usual", "زي العادي") : L(`${fig(Math.abs(diff))} ${diff > 0 ? "above" : "below"} usual`, `${diff > 0 ? "زيادة" : "أقل"} ${fig(Math.abs(diff))} عن العادي`), chart: "months", months, at: k, pick: (key) => go("=month", { key }) },
    got.count > 0 && { id: "got", name: L("From your receipts", "من الإيصالات"), look: "teal", total: got.total, show: 4, rows: got.topItems.map((x) => ({ id: x.name, title: x.name, mini: x.times > 1 ? count(x.times, "time", W.time) : "", value: fig(x.total), main: x.total })),
      note: L(`${count(got.itemCount, "thing", W.thing)} on ${count(got.count, "receipt", W.receipt)}, the biggest ones here.`, `${count(got.itemCount, "thing", W.thing)} في ${count(got.count, "receipt", W.receipt)}، وهنا أكبرهم.`) },
  ].filter(Boolean);
  return { id: "spent", look: "peach", seal: "days", sealArg: { n: days, done: last }, name: now ? L("This month", "الشهر ده") : monthName(k, true), amount: spent, limit, over, spent,
    sub: limit > 0 ? L(`${main} spent, limit ${fig(limit)}`, `${nm(main)} مصروف، والليميت ${fig(limit)}`) : L(`${main} spent, bills not counted`, `${nm(main)} مصروف، من غير الالتزامات`),
    ends: limit > 0 ? [over > 0 ? L(`${fig(over)} over the limit`, `زيادة ${fig(over)} عن الليميت`) : L(`${fig(-over)} left`, `فاضل ${fig(-over)}`), now ? L(`Day ${last} of ${days}`, `يوم ${last} من ${days}`) : ""] : null, groups,
    empty: { title: now ? L("Nothing recorded yet this month", "لسه مفيش حاجة متسجلة الشهر ده") : L("Nothing recorded that month", "مفيش حاجة متسجلة في الشهر ده"), text: L("Record what you pay as you go, or photograph the receipt. Here you’ll see where it went, day by day.", "سجّل اللي بتدفعه أول بأول، أو صوّر الفاتورة. وهنا هتشوف راحت فين، يوم بيوم."), act: L("Add an expense", "سجّل مصروف"), on: () => go("+add"), also: L("Set a limit", "حدد ليميت"), onAlso: () => go("+limit") },
    more: [{ id: "limit", label: limit > 0 ? L("Change the limit, and what’s outside it", "غيّر الليميت، واللي بره منه") : L("Set a limit for the month", "حدد ليميت للشهر"), on: () => go("+limit") }, { id: "letter", label: L("Friday letter", "جواب الجمعة"), on: () => go("letter") }, { id: "recap", label: L("Month recap", "ملخص الشهر"), on: () => go("wrapped") }, { id: "pdf", label: L("Report as a PDF", "تقرير PDF"), on: () => go("report") }, { id: "charts", label: L("More charts", "رسوم أكتر"), on: () => go("reports") }] };
}

/* ---------- bills: each payment once, by when it's due ---------- */
const OFTEN = () => ({ once: L("Once", "مرة واحدة"), daily: L("Every day", "كل يوم"), weekly: L("Every week", "كل أسبوع"), monthly: L("Every month", "كل شهر"), quarterly: L("Every 3 months", "كل 3 شهور"), every4months: L("Every 4 months", "كل 4 شهور"), yearly: L("Every year", "كل سنة") });
export function billsPlace(state, fx, go) {
  const main = state.meta.currency, today = todayISO(), cur = (id) => state.accounts.find((a) => a.id === id)?.currency || main, toMain = (v, c) => (c === main ? v : v * (fx[c] || 1)), often = OFTEN();
  const income = new Set(state.categories.filter((c) => c.type === "income").map((c) => c.id)), recs = (state.recurringPayments || []).filter((r) => !income.has(r.categoryId)), live = recs.filter((r) => r.active !== false);
  const T = freedomTimeline(state, fx), endOf = (id) => T.items.find((x) => x.id === id), horizon = addDaysISO(addMonthsISO(`${today.slice(0, 7)}-01`, 3), -1), due = [], back = payoutsAhead(state), full = { day: "numeric", month: "long", year: "numeric" };
  const detail = (r, date, amount) => { const e = endOf(r.id); return { big: fig(amount), cur: cur(r.accountId), lines: [
    [L("Due", "ميعادها"), `${fmtDate(date, { day: "numeric", month: "long", year: "numeric" })}${L(", ", "، ")}${inDays(date)}`], [L("Repeats", "بتتكرر"), often[r.frequency] || ""],
    state.accounts.some((a) => a.id === r.accountId) && [L("Paid from", "بتتدفع من"), nm(state.accounts.find((a) => a.id === r.accountId).name)],
    e && [L("Ends", "بتخلص"), L(`${fmtDate(e.last, { month: "long", year: "numeric" })}, ${e.paymentsLeft} left`, `${fmtDate(e.last, { month: "long", year: "numeric" })}، فاضل ${count(e.paymentsLeft, "", W.payment)}`)],
    ...back.filter((x) => x.bill.id === r.id).map((x, i) => [i ? L("Then", "وبعدها") : L("You get back", "هتقبض"), L(`${fig(x.payout.amount)} on ${fmtDate(x.payout.date, full)}`, `${fig(x.payout.amount)} يوم ${fmtDate(x.payout.date, full)}`)]).slice(0, 2),
  ].filter(Boolean), acts: [{ label: L("Record the payment", "سجّل الدفع"), on: () => go("+pay", { item: r, date }) }, { label: L("Edit", "عدّلها"), on: () => go("+bill", { edit: r }) }] }; };
  const add = (r, date, amount) => due.push({ id: `${r.id}|${date}`, title: r.name, date, main: toMain(amount, cur(r.accountId)), value: fig(amount), cur: cur(r.accountId) === main ? "" : cur(r.accountId), mini: ["monthly", "weekly", "daily"].includes(r.frequency) ? "" : (often[r.frequency] || "").toLowerCase(), detail: detail(r, date, amount) });
  for (const r of live) {
    const next = nextUnpostedOccurrence(r);
    if (next && next < today) add(r, next, nextOccurrenceAmountDue(r));
    for (const o of occurrencesInRange(r, today, horizon)) if (o.amountDue > 0) add(r, o.date, o.amountDue);
  }
  for (const i of state.installments || []) { const x = installmentRemaining(i); if (!x.complete && x.nextDate && x.nextDate <= horizon) due.push({ id: i.id, title: i.name, date: x.nextDate, main: x.nextAmount, value: fig(x.nextAmount), mini: L("installment", "قسط"), on: () => go("+payinst", { item: i }) }); }
  for (const d of state.debts || []) { const r = debtRemaining(d); if (d.direction === "owe" && r > 0 && d.dueDate && d.dueDate <= horizon) due.push({ id: d.id, title: d.person, date: d.dueDate, main: toMain(r, d.currency || main), value: fig(r), cur: d.currency && d.currency !== main ? d.currency : "", mini: L("debt", "دين"), on: () => go("+paydebt", { item: d }) }); }
  due.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.main - a.main));
  const led = (rows) => rows.map((x, i) => ({ ...x, lead: i && rows[i - 1].date === x.date ? "" : dayNo(x.date) }));
  const late = due.filter((x) => x.date < today), soon = due.filter((x) => x.date >= today), keys = [...new Set(soon.map((x) => x.date.slice(0, 7)))].slice(0, 2), shown = new Set([...late, ...soon.filter((x) => keys.includes(x.date.slice(0, 7)))].map((x) => x.id.split("|")[0]));
  const months = keys.map((k, i) => { const rows = led(soon.filter((x) => x.date.slice(0, 7) === k)); return { id: k, name: k === today.slice(0, 7) ? L("Rest of this month", "باقي الشهر ده") : monthName(k), look: i ? "iris" : "sky", total: sum(rows), rows }; });
  const later = live.filter((r) => !shown.has(r.id)).map((r) => ({ r, next: nextUnpostedOccurrence(r) })).filter((x) => x.next && x.next >= today).sort((a, b) => (a.next < b.next ? -1 : 1))
    .map(({ r, next }) => { const a = nextOccurrenceAmountDue(r); return { id: `l:${r.id}`, title: r.name, main: toMain(a, cur(r.accountId)), value: fig(a), cur: cur(r.accountId) === main ? "" : cur(r.accountId), mini: fmtDate(next, { month: "short", year: "numeric" }), detail: detail(r, next, a) }; });
  // what your savings circles give back
  const comes = back.map(({ bill: r, payout: p, cur: c }) => { const e = endOf(r.id), gone = p.date < today; return { id: `b:${r.id}:${p.id}`, title: r.name, main: toMain(p.amount, c), value: `+${fig(p.amount)}`, cur: c === main ? "" : c, tone: "pos", mini: gone ? inDays(p.date) : fmtDate(p.date, { day: "numeric", month: "short", ...(p.date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) }), miniTone: gone ? "bad" : "",
    detail: { big: `+${fig(p.amount)}`, cur: c, lines: [[L("You get it", "هتقبضها"), `${fmtDate(p.date, full)}${L(", ", "، ")}${inDays(p.date)}`], [L("You pay in", "بتدفع فيها"), L(`${fig(r.amount)} ${(often[r.frequency] || "").toLowerCase()}`, `${fig(r.amount)} ${often[r.frequency] || ""}`)],
      e && [L("Payments left", "فاضل عليك"), count(e.paymentsLeft, "payment", W.payment)]].filter(Boolean), acts: [{ label: L("I got it", "قبضتها"), on: () => go("+got", { item: r, payout: p }) }, { label: L("Edit", "عدّلها"), on: () => go("+bill", { edit: r }) }] } }; });
  const ends = T.items.map((x) => ({ id: `e:${x.id}`, title: x.name, main: x.monthly, value: fmtDate(x.last, { month: "short", year: "numeric" }), mini: L(`${x.paymentsLeft} left`, `فاضل ${count(x.paymentsLeft, "", W.payment)}`), on: () => go("+bill", { edit: recs.find((r) => r.id === x.id) }) }));
  const next = late[0] || soon[0], first = months[0], stopped = recs.filter((r) => r.active === false || !nextUnpostedOccurrence(r));
  const groups = [
    late.length && { id: "late", name: L("Late", "متأخرة"), look: "rose", total: sum(late), tone: "neg", rows: late.map((x) => ({ ...x, mini: fmtDate(x.date) })) }, ...months,
    comes.length && { id: "back", name: L("Coming back to you", "هتقبض"), look: "teal", total: sum(comes), plus: true, tone: "pos", rows: comes, show: 5 },
    later.length && { id: "later", name: L("Further ahead", "لقدام"), look: "sand", side: "", rows: later, show: 5 },
    ends.length && { id: "ends", name: L("When they end", "بتخلص إمتى"), look: "sage", side: L(`The last in ${fmtDate(T.items.at(-1).last, { month: "short", year: "numeric" })}`, `آخرهم ${fmtDate(T.items.at(-1).last, { month: "long", year: "numeric" })}`), rows: ends, show: 4 },
  ].filter(Boolean);
  return { id: "bills", look: "blue", seal: "bank", name: L("Bills", "الفواتير"), amount: first?.total || 0, sub: first ? L(`${main} in ${monthName(keys[0])}, ${count(first.rows.length, "payment", W.payment)}`, `${nm(main)} في ${monthName(keys[0])}، ${count(first.rows.length, "payment", W.payment)}`) : L("Nothing due", "مفيش حاجة مستحقة"),
    month: keys[0] ? monthName(keys[0]) : "", when: soon[0] ? inDays(soon[0].date) : "", late: late.length, ends: next ? [L(`Next: ${nm(next.title)}`, `الجاي: ${nm(next.title)}`), inDays(next.date)] : null, groups,
    empty: { title: L("What do you pay again and again?", "إيه اللي بتدفعه كل مرة؟"), text: L("Rent, a savings circle, an installment, a subscription. Add each one once, and you’ll see what’s due and when it ends, with a reminder before it.", "إيجار، جمعية، قسط، اشتراك. ضيف كل واحد مرة واحدة، وهتشوف عليك إيه وبيخلص إمتى، وييجيلك تذكير قبله."), act: L("Add a bill", "ضيف فاتورة"), on: () => go("+bill"), also: L("In installments", "حاجة بالتقسيط"), onAlso: () => go("+inst") },
    more: [stopped.length && { id: "stopped", label: L(`${stopped.length} stopped`, stopped.length === 1 ? "واحدة متوقفة" : stopped.length === 2 ? "اتنين متوقفين" : `${stopped.length} متوقفين`), rows: stopped.map((r) => ({ id: r.id, title: r.name, value: fig(r.amount), main: 0, on: () => go("+bill", { edit: r }) })) },
      T.items.length > 1 && { id: "line", label: L("The way down to zero", "الطريق لحد الصفر"), on: () => go("freedom") }, salaryExpected(state) && { id: "payday", label: L("Payday plan", "خطة المرتب"), on: () => go("payday") }, { id: "subs", label: L("Subscriptions it noticed", "اشتراكات لاحظها"), on: () => go("subscriptions") }].filter(Boolean), add: [[L("A bill", "فاتورة"), () => go("+bill")]] };
}
