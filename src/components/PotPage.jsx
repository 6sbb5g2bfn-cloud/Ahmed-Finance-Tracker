import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Pencil } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, thisMonthKey, uid } from "../lib/utils";
import { L } from "../lib/i18n";
import { accountValue } from "../lib/calculations";
import { POT_LOOKS, addToPart, goalPlan, patchItem, savedPots, tr } from "../lib/pots";
import { depositsIn, historyOf, isDepositAccount, logged, monthOf, monthsOn, partnersOf, setMonthly, usualTerm } from "../lib/potmoves";
import { splitSpending } from "../lib/flow";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";
import { ConfirmDialog, FieldLabel, PrimaryButton, Sheet } from "./ui";
import { ComesBack } from "../screens/Transactions";
import { FeeBox } from "./Fee";
import { feeHint } from "../lib/fees";
import { Bar, Num, money } from "./Wallet";
import { Dial, Door, doorInk, doorOf } from "./PotTile";

/* One pot, opened: what it holds, adding to it or taking out without leaving the page, and its
   details: where the money is, how the plan goes, and everything that went in and out. */

const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : 0; };
const STEPS = { EGP: [1000, 5000, 10000], SAR: [100, 500, 1000], USD: [50, 100, 500] };

function Choice({ on, onClick, name, sub, bad }) {
  const t = useTheme();
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="min-w-0 text-start active:opacity-70" style={{ minHeight: 58, padding: "9px 14px", borderRadius: 16, background: on ? t.ink : "transparent", color: on ? (t.dark ? t.bg : "#fff") : t.text, border: `1px solid ${on ? t.ink : t.lineStrong}` }}>
      <span className="block text-[14.5px] font-medium truncate"><bdi>{name}</bdi></span>
      {sub != null && <span className="block text-[12.5px] truncate" style={{ lineHeight: "17px", marginTop: 1, opacity: on ? 0.8 : 1, color: on ? "inherit" : bad ? t.gold : t.textSoft }}>{sub}</span>}
    </button>
  );
}

/* ---------- add to it, or take out ---------- */
function MoveBox({ pot, pots, state, fxRates, place, setPlace, onFunds, onEntry, onSpend }) {
  const t = useTheme(), main = state.meta.currency;
  const [dir, setDir] = useState("in"), [amt, setAmt] = useState(""), [who, setWho] = useState(null), [all, setAll] = useState(false), [pad, setPad] = useState(false);
  const [typed, setTyped] = useState(null), [fee, setFee] = useState(""), [back, setBack] = useState(null), [busy, setBusy] = useState(false);
  const places = pot.items.filter((it) => !it.missing), at = places.find((it) => it.key === place) || places[0], into = dir === "in", v = num(amt);
  const cur = at.currency, loose = !at.acc, { accounts, others } = useMemo(() => partnersOf(state, pot, at, pots), [state, pots, at?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const acc = accounts.find((a) => a.id === who), mate = others.find((o) => o.pot.id === who);
  // the other side is in another currency: what leaves it (or reaches it), filled in from today's rate
  const otherCur = acc ? acc.currency || main : mate && !mate.same ? mate.item.currency : cur, rate = (c) => (c === main ? 1 : fxRates[c] || 0), differs = otherCur !== cur;
  const guess = differs && rate(otherCur) ? cents((v * rate(cur)) / rate(otherCur)) : 0, other = differs ? (typed != null ? num(typed) : guess) : v;
  const deposit = into && at.acc && !at.part && isDepositAccount(state, at.acc), term = deposit && back == null ? usualTerm(state, at.acc.id) : null, backOn = back ?? (term ? monthsOn(todayISO(), term) : "");
  const real = !loose && (acc || (mate && !mate.same)); // money really moves between two accounts
  const potShort = into ? mate && other > Math.max(0, mate.item.value) + 0.005 : v > Math.max(0, at.value) + 0.005, accShort = into && acc && acc.type !== "credit" && other > accountValue(state, acc.id) + 0.005;
  const ready = v > 0 && !busy && !potShort && (loose || who === "new" || who === "spent" || acc || mate) && (!differs || other > 0);
  const step = STEPS[cur] || [100, 500, 1000], monthly = into && at.monthly > 0 ? at.monthly : 0, quick = [...new Set([...(monthly ? [monthly] : []), ...step])].slice(0, 3);
  const clear = () => { window.scrollTo({ top: 0, behavior: "smooth" }); setAmt(""); setWho(null); setTyped(null); setFee(""); setBack(null); setPad(false); setAll(false); };
  const flip = (d) => { setDir(d); setWho(null); setTyped(null); };
  const after = pot.held + (into ? 1 : -1) * v * (cur === main ? 1 : rate(cur));

  const save = async () => {
    const funds = savedPots(state), name = tr(pot.name), said = `${fmtNum(v)}${cur === main ? "" : ` ${cur}`}`;
    const done = into ? L(`${said} added to ${name}`, `اتضاف ${said} لـ ${name}`) : L(`${said} taken out of ${name}`, `اتسحب ${said} من ${name}`);
    if (who === "spent") return onSpend({ item: at, amount: v, pot });
    if (loose) { onFunds(patchItem(funds, at.key, (it) => ({ ...it, fixed: Math.max(0, cents(num(it.fixed) + (into ? v : -v))) })), logged(state, [{ id: uid(), [into ? "to" : "from"]: pot.id, amount: v, cur }]), done); return clear(); }
    if (mate?.same) {
      const [a, b] = into ? [mate.item, at] : [at, mate.item];
      onFunds(addToPart(addToPart(funds, a.key, -v), b.key, v), logged(state, [{ id: uid(), from: into ? mate.pot.id : pot.id, to: into ? pot.id : mate.pot.id, amount: v, cur, acc: at.acc.id }]), done);
      return clear();
    }
    setBusy(true);
    const there = acc || mate?.item.acc, mine = at.part ? pot.id : null, theirs = mate?.item.part ? mate.pot.id : null, base = { id: uid(), date: todayISO(), createdAt: todayISO(), notes: "", say: done };
    const ok = await onEntry(who === "new" ? { ...base, type: "income", notes: L("New money", "فلوس جديدة"), amount: v, accountId: at.acc.id, toAccountId: null, pots: mine ? { in: mine } : null }
      : { ...base, type: "transfer", categoryId: null, amount: into ? other : v, accountId: into ? there.id : at.acc.id, toAccountId: into ? at.acc.id : there.id, toAmount: differs ? (into ? v : other) : null, exchangeRate: differs ? Number(((into ? v / other : other / v) || 0).toPrecision(10)) : null,
        fee: cents(num(fee)), pots: { in: into ? mine : theirs, out: into ? theirs : mine }, back: deposit ? backOn || null : undefined });
    setBusy(false);
    if (ok) clear();
  };

  // the part of the account you spend from sits with your accounts, not with the pots
  const mates = (spend) => others.filter((o) => (o.pot.kind === "living") === spend), mateChoice = (o) => <Choice key={o.pot.id} on={who === o.pot.id} onClick={() => { setWho(o.pot.id); setTyped(null); }} name={tr(o.pot.name)} sub={val(o.item.value, o.item.currency)} />;
  const shown = all ? accounts : accounts.slice(0, 4), val = (n, c) => `${money(n)}${c === main ? "" : ` ${c}`}`;
  const tab = (d, label) => <button type="button" onClick={() => flip(d)} aria-pressed={dir === d} className="flex-1 text-[15px] font-medium active:opacity-70" style={{ minHeight: 46, borderRadius: 23, background: dir === d ? t.ink : "transparent", color: dir === d ? (t.dark ? t.bg : "#fff") : t.text }}>{label}</button>;
  return (
    <section className="rounded-[24px]" style={{ background: t.card, border: `1px solid ${t.line}`, padding: 18 }}>
      <div className="flex rounded-full" style={{ border: `1px solid ${t.lineStrong}`, padding: 2 }}>{tab("in", L("Add money", "ضيف فلوس"))}{tab("out", L("Take out", "اسحب"))}</div>

      <div className="flex items-center gap-2 mt-4" style={{ borderBottom: `1px solid ${t.lineStrong}` }}>
        <AmountInput value={amt} onChange={setAmt} placeholder="0" aria-label={L("Amount", "المبلغ")} className="flex-1 min-w-0 bg-transparent outline-none py-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 38, lineHeight: "48px", color: t.text }} />
        <span className="text-[14px]" style={{ color: t.textSoft }}>{cur}</span><CalcToggle open={pad} onClick={() => setPad(!pad)} />
      </div>
      {pad ? <CalcPad value={amt} onChange={setAmt} onDone={() => setPad(false)} />
        : <div data-tour="pot-quick" className="grid grid-cols-3 gap-2 mt-3">{quick.map((q) => <button key={q} type="button" onClick={() => setAmt(String(cents(v + q)))} className="rounded-full text-[14px] active:opacity-60" style={{ minHeight: 38, border: `1px solid ${t.lineStrong}`, color: t.text }}><Num>+{fmtNum(q)}</Num></button>)}</div>}

      {v > 0 && <>
        {places.length > 1 && <div className="mt-5"><FieldLabel>{into ? L("Goes into", "هيتحط في") : L("Comes out of", "هيتسحب من")}</FieldLabel>
          <div className="grid grid-cols-2 gap-2 mt-1">{places.map((it) => <Choice key={it.key} on={it.key === at.key} onClick={() => { setPlace(it.key); setWho(null); setTyped(null); }} name={tr(it.name)} sub={val(it.value, it.currency)} />)}</div></div>}

        {loose ? <div className="mt-4 text-[13.5px]" style={{ color: t.textSoft, lineHeight: "20px" }}>{L("This part isn’t kept in one of your accounts, so only its amount changes.", "الجزء ده مش في حساب من حساباتك، فالرقم بتاعه بس اللي هيتغيّر.")}</div> : <>
          <div className="mt-5" data-tour="pot-from"><FieldLabel>{into ? L("From an account", "من حساب") : L("To an account", "لحساب")}</FieldLabel>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {mates(true).map(mateChoice)}
              {shown.map((a) => <Choice key={a.id} on={who === a.id} onClick={() => { setWho(a.id); setTyped(null); }} name={a.name} sub={val(accountValue(state, a.id), a.currency || main)} />)}
              {!all && accounts.length > 4 && <Choice onClick={() => setAll(true)} name={L("More accounts", "حسابات تانية")} sub={L(`${accounts.length - 4} more`, `${accounts.length - 4} كمان`)} />}
              {into ? <Choice on={who === "new"} onClick={() => setWho("new")} name={L("New money", "فلوس جديدة")} sub={L("from outside", "من برّه حساباتي")} />
                : <Choice on={who === "spent"} onClick={() => setWho("spent")} name={L("I spent it", "صرفتهم")} sub={L("then say on what", "وتختار على إيه")} />}
            </div></div>
          {mates(false).length > 0 && <div className="mt-5" data-tour="pot-mates"><FieldLabel>{pot.kind === "living" ? (into ? L("Or from a pot", "أو من صندوق") : L("Or to a pot", "أو لصندوق")) : into ? L("Or from another pot", "أو من صندوق تاني") : L("Or to another pot", "أو لصندوق تاني")}</FieldLabel>
            <div className="grid grid-cols-2 gap-2 mt-1">{mates(false).map(mateChoice)}</div></div>}

          {differs && <div className="mt-5"><FieldLabel>{into ? L(`Leaves ${acc?.name || tr(mate.pot.name)}`, `هيخرج من ${acc?.name || tr(mate.pot.name)}`) : L(`Reaches ${acc?.name || tr(mate.pot.name)}`, `هيوصل ${acc?.name || tr(mate.pot.name)}`)}</FieldLabel>
            <div className="flex items-center gap-2" style={{ borderBottom: `1px solid ${t.lineStrong}` }}><AmountInput value={typed ?? (guess ? String(guess) : "")} onChange={setTyped} placeholder="0" aria-label={L("Amount on the other side", "المبلغ في الحساب التاني")} className="flex-1 min-w-0 bg-transparent outline-none py-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 26, color: t.text }} /><span className="text-[14px]" style={{ color: t.textSoft }}>{otherCur}</span></div>
            <div className="mt-1.5 text-[12.5px]" style={{ color: t.textSoft }}>{L("At today’s rate. Change it to what it really was.", "بسعر النهارده. غيّره للرقم اللي حصل فعلًا.")}</div></div>}
          {deposit && who && <ComesBack value={backOn} onChange={setBack} date={todayISO()} />}
          {real && <FeeBox key={who + dir} value={fee} onChange={setFee} amount={into ? other : v} arrives={into ? v : other} category={null} {...feeHint(state, into ? acc || mate.item.acc : at.acc, into ? at.acc : acc || mate.item.acc, into ? other : v)}
            from={into ? { name: acc?.name || mate.item.acc.name, currency: otherCur } : { name: at.acc.name, currency: cur }} to={into ? { name: at.acc.name, currency: cur } : { name: acc?.name || mate.item.acc.name, currency: otherCur }} />}
        </>}

        <div className="mt-5 text-[13.5px]" style={{ lineHeight: "20px", color: potShort ? t.red : accShort ? t.gold : t.textSoft }}>
          {potShort ? (into ? L(`There’s only ${val(Math.max(0, mate.item.value), mate.item.currency)} in ${tr(mate.pot.name)}.`, `${tr(mate.pot.name)} فيه ${val(Math.max(0, mate.item.value), mate.item.currency)} بس.`) : L(`There’s only ${val(Math.max(0, at.value), cur)} in ${tr(at.name)}.`, `${tr(at.name)} فيه ${val(Math.max(0, at.value), cur)} بس.`))
            : accShort ? L(`${acc.name} shows less than that. You can still save it.`, `${acc.name} مكتوب فيه أقل من كده. تقدر تحفظ عادي.`)
            : L(<><bdi>{tr(pot.name)}</bdi> goes from <Num>{money(pot.held)}</Num> to <b style={{ color: t.text }}><Num>{money(after)}</Num></b>.</>, <><bdi>{tr(pot.name)}</bdi> هيبقى <b style={{ color: t.text }}><Num>{money(after)}</Num></b> بدل <Num>{money(pot.held)}</Num>.</>)}</div>
        <div className="mt-3"><PrimaryButton full disabled={!ready} onClick={save}>{who === "spent" ? L("Continue", "كمّل") : !ready && !who && !loose ? (into ? L("Choose where it comes from", "اختار جاية منين") : L("Choose where it goes", "اختار رايحة فين")) : into ? L("Add", "ضيف") : L("Take out", "اسحب")}{who !== "spent" && (who || loose) && v > 0 ? <Num> {fmtNum(v)}</Num> : null}</PrimaryButton></div>
      </>}
    </section>
  );
}

function Part({ title, end, children }) {
  const t = useTheme();
  return <section className="mt-4 rounded-[24px]" style={{ background: t.card, border: `1px solid ${t.line}`, padding: "14px 18px 12px" }}><div className="flex items-center justify-between gap-3 mb-1" style={{ minHeight: 32 }}><h2 className="text-[16px] font-semibold">{title}</h2>{end}</div>{children}</section>;
}

/* ---------- what it should get each month, and how this month is going ---------- */
function MonthPart({ pot, plan, state, fxRates, onFunds }) {
  const t = useTheme(), main = state.meta.currency, k = POT_LOOKS[pot.look], [edit, setEdit] = useState(null);
  const m = useMemo(() => monthOf(state, pot, fxRates), [state, pot, fxRates]), month = fmtDate(todayISO(), { month: "long" }), val = (n, c) => `${money(n)}${c === main ? "" : ` ${c}`}`;
  const small = { color: t.textSoft, fontSize: 13, lineHeight: "18px" }, open = () => setEdit(Object.fromEntries(pot.items.map((it) => [it.key, it.monthly > 0 ? String(it.monthly) : ""])));
  const change = (label) => <button onClick={open} className="shrink-0 text-[14px] active:opacity-60" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}>{label}</button>;
  const head = (v, side, got, of, start, end) => (<>
    <div className="flex items-end justify-between gap-3"><Num style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: "38px", letterSpacing: -0.8 }}>{money(v)}<span style={{ fontSize: 13, letterSpacing: 0, color: t.textSoft }}> {main}</span></Num>{side && <span className="text-end" style={{ ...small, paddingBottom: 5 }}>{side}</span>}</div>
    <div style={{ marginTop: 10 }}><Bar look={pot.look} h={7} parts={[[of > 0 ? Math.min(1, got / of) * 100 : 0, k.line]]} /></div>
    <div className="flex justify-between gap-3" style={{ ...small, marginTop: 7 }}><span>{start}</span><span className="shrink-0">{end}</span></div></>);

  if (pot.kind === "living" && !m) { // the pot you live on: what goes out of your limit, not what goes in
    const { flex, limit } = splitSpending(state, thisMonthKey(), fxRates), spent = Object.values(flex).reduce((s, v) => s + v, 0);
    return limit > 0 && <Part title={L("Monthly limit", "ليميت الشهر")}><div className="pb-2" data-tour="pot-month">{head(limit, null, spent, limit, L(`${money(spent)} spent in ${month}`, `اتصرف ${money(spent)} في ${month}`), spent > limit ? L(`${money(spent - limit)} over`, `زيادة ${money(spent - limit)}`) : L(`${money(limit - spent)} left`, `فاضل ${money(limit - spent)}`))}</div></Part>;
  }
  const full = pot.goal > 0 && pot.pct >= 1, short = m && plan?.need > m.target + 1, sum = edit && pot.items.reduce((s, it) => s + num(edit[it.key]) * (it.currency === main ? 1 : fxRates[it.currency] || 0), 0);
  return (<>
    {m ? <Part title={L("Monthly target", "هدف الشهر")} end={change(L("Change", "غيّره"))}><div className="pb-2" data-tour="pot-month">
      {head(m.target, L(`${money(m.year)} a year`, `${money(m.year)} في السنة`), m.got, m.target, L(`${month} so far: ${money(m.got)}`, `دخل ${money(m.got)} في ${month}`), m.left < 1 ? <span className="flex items-center gap-1" style={{ color: t.green }}><Check size={14} />{L("done", "تم")}</span> : L(`${money(m.left)} to go`, `باقي ${money(m.left)}`))}
      {m.parts.length > 1 && <div style={{ marginTop: 10 }}>{m.parts.map((p, i) => <div key={p.key} className="flex items-center justify-between gap-3 text-[14px]" style={{ minHeight: 38, borderTop: i ? `1px solid ${t.line}` : "none" }}><bdi className="truncate">{tr(p.name)}</bdi>
        <span className="shrink-0 flex items-center gap-1.5">{p.got >= p.target && <Check size={14} color={t.green} />}<span style={{ color: t.textSoft }}>{L(<><Num style={{ color: t.text }}>{money(p.got)}</Num> of <Num>{val(p.target, p.cur)}</Num></>, <><Num style={{ color: t.text }}>{money(p.got)}</Num> من <Num>{val(p.target, p.cur)}</Num></>)}</span></span></div>)}</div>}
      {short && !full && <div className="text-[13.5px]" style={{ marginTop: 8, lineHeight: "20px", color: t.gold }}>{L(`To be ready by ${fmtDate(`${pot.by}-01`, { month: "short", year: "numeric" })} it needs ${money(plan.need)} a month.`, `عشان يلحق ${fmtDate(`${pot.by}-01`, { month: "long", year: "numeric" })} محتاج ${money(plan.need)} في الشهر.`)}</div>}
    </div></Part> : !full && <Part title={L("Monthly target", "هدف الشهر")} end={change(L("Set it", "حدده"))}><div className="pb-2 text-[14px]" data-tour="pot-month" style={{ color: t.textSoft, lineHeight: "20px" }}>{plan?.need ? L(`Not set yet. To be ready in time it needs ${money(plan.need)} a month.`, `لسه متحددش. عشان يلحق ميعاده محتاج ${money(plan.need)} في الشهر.`) : L("Not set yet. Say how much goes in each month, and you’ll see here how the month is going.", "لسه متحددش. قول هتحط فيه كام كل شهر، وهتشوف هنا الشهر ماشي إزاي.")}</div></Part>}
    <Sheet open={!!edit} onClose={() => setEdit(null)} title={L("Monthly target", "هدف الشهر")}>{edit && <div data-no-tr>
      {pot.items.map((it) => <div key={it.key} className="mb-4"><FieldLabel>{pot.items.length > 1 ? <bdi>{tr(it.name)}</bdi> : L("Each month", "كل شهر")}</FieldLabel><div className="flex items-center gap-2" style={{ borderBottom: `1px solid ${t.lineStrong}` }}><AmountInput value={edit[it.key]} onChange={(v) => setEdit({ ...edit, [it.key]: v })} placeholder="0" aria-label={tr(it.name)} className="flex-1 min-w-0 bg-transparent outline-none py-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 28, color: t.text }} /><span className="text-[14px]" style={{ color: t.textSoft }}>{it.currency}</span></div></div>)}
      <div className="text-[14px]" style={{ color: t.textSoft, lineHeight: "20px" }}>{L(<><b style={{ color: t.text }}><Num>{money(sum)}</Num></b> {main} a month, <Num>{money(sum * 12)}</Num> a year.</>, <><b style={{ color: t.text }}><Num>{money(sum)}</Num></b> {main} في الشهر، <Num>{money(sum * 12)}</Num> في السنة.</>)}</div>
      <div className="mt-4"><PrimaryButton full onClick={() => { onFunds(setMonthly(savedPots(state), pot, Object.fromEntries(Object.entries(edit).map(([id, v]) => [id, num(v)]))), undefined, L("Monthly target saved", "هدف الشهر اتحفظ")); setEdit(null); }}>{L("Save", "احفظ")}</PrimaryButton></div></div>}</Sheet>
  </>);
}

export default function PotPage({ pot, pots, state, fxRates, sub, children, onEdit, onFunds, onEntry, onSpend, onOpenTx, inside }) {
  const t = useTheme(), main = state.meta.currency, k = doorInk(pot.look), plain = pot.kind === "living"; // what you spend from is an account, not a pot
  const [place, setPlace] = useState(() => (pot.items.find((it) => it.part) || pot.items[0])?.key), [more, setMore] = useState(false), [undo, setUndo] = useState(null);
  const rows = useMemo(() => historyOf(state, pot), [state, pot]), rate = (c) => (c === main ? 1 : fxRates[c] || 0), plan = pot.kind === "goal" && pot.goal > 0 ? goalPlan(pot, state, fxRates) : null;
  const month = thisMonthKey(), inNow = rows.filter((r) => r.date.startsWith(month) && r.amount > 0).reduce((s, r) => s + r.amount * rate(r.cur), 0), outNow = rows.filter((r) => r.date.startsWith(month) && r.amount < 0).reduce((s, r) => s - r.amount * rate(r.cur), 0);
  const potName = (id) => tr(pots.find((p) => p.id === id)?.name) || L("a deleted pot", "صندوق اتمسح"), accName = (id) => state.accounts.find((a) => a.id === id)?.name || "", catName = (id) => state.categories.find((c) => c.id === id)?.name || "";
  const what = (r) => r.log ? (r.log.ret ? L("Return", "عائد") : r.into ? (r.log.from ? L(`From ${potName(r.log.from)}`, `من ${potName(r.log.from)}`) : L("Added", "إضافة")) : r.log.to ? L(`To ${potName(r.log.to)}`, `لـ ${potName(r.log.to)}`) : L("Taken out", "سحب"))
    : r.tx.type === "transfer" ? (r.into ? L(`From ${accName(r.tx.accountId)}`, `من ${accName(r.tx.accountId)}`) : L(`To ${accName(r.tx.toAccountId)}`, `لـ ${accName(r.tx.toAccountId)}`)) : r.tx.notes || catName(r.tx.categoryId) || (r.into ? L("Money in", "دخل") : L("Spent", "مصروف"));
  const val = (n, c) => `${money(n)}${c === main ? "" : ` ${c}`}`, line = { borderTop: `1px solid ${t.line}` }, shown = more ? rows.slice(0, 60) : rows.slice(0, 6);
  const fig = (label, value, tone) => <div className="min-w-0"><div className="text-[13px]" style={{ color: t.textSoft, lineHeight: "18px" }}>{label}</div><div className="text-[17px] font-medium truncate" style={{ lineHeight: "24px", color: tone || t.text }}><Num>{value}</Num></div></div>;
  const undoIt = () => { const r = undo.log, side = (id, d, f) => { const i = pots.find((p) => p.id === id)?.items.findIndex((it) => (r.acc ? it.part && it.acc.id === r.acc : !it.acc && it.currency === r.cur)); return i >= 0 ? addToPart(f, `${id}:${i}`, d) : f; };
    let f = savedPots(state); if (r.from) f = side(r.from, r.amount, f); if (r.to) f = side(r.to, -r.amount, f);
    onFunds(f, (state.meta.extras?.potLog || []).filter((x) => x.id !== r.id), L("Undone", "اترجعت")); setUndo(null); };

  return (
    <div className={`px-4 pb-6 ${inside ? "l-inside" : ""}`} data-no-tr>
      <div className="flex items-center justify-between gap-3" style={{ minHeight: 54 }}>
        <h1 className="l-title text-[24px] font-bold truncate"><bdi>{tr(pot.name)}</bdi></h1>
        <button onClick={onEdit} className="shrink-0 flex items-center gap-1.5 text-[14px] active:opacity-60" style={{ minHeight: 44, color: t.textSoft }}><Pencil size={16} />{L("Edit", "عدّل")}</button>
      </div>
      <div data-tour="pot" className="relative mt-2" style={plain ? { background: t.card, border: `1px solid ${t.line}`, borderRadius: 24, padding: 18 } : { ...doorOf(pot.look), borderRadius: 18, padding: 20, paddingInlineStart: 26 }}>
        {!plain && <Door look={pot.look} />}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0"><div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 40, lineHeight: "46px", letterSpacing: -1 }}><Num>{money(pot.held)}</Num></div>
            <div className="text-[13.5px]" style={{ lineHeight: "19px", marginTop: 4, color: plain ? t.textSoft : k.sub }}>{sub}</div></div>
          {!plain && <div className="shrink-0"><Dial p={pot} size={84} turn={inside ? null : "rest"} /></div>}
        </div>
        {children && <div className="relative" style={{ marginTop: 16 }}>{children}</div>}
      </div>

      <MonthPart pot={pot} plan={plan} state={state} fxRates={fxRates} onFunds={onFunds} />

      <div className="mt-4"><MoveBox pot={pot} pots={pots} state={state} fxRates={fxRates} place={place} setPlace={setPlace} onFunds={onFunds} onEntry={onEntry} onSpend={onSpend} /></div>

      {plan && <Part title={L("The plan", "الخطة")}>
        <div className="grid gap-3 pb-2" style={{ gridTemplateColumns: "1fr 1fr auto" }}>{fig(L("Still to go", "باقي"), money(plan.left))}{plan.need ? fig(L("Monthly need", "محتاج شهريًا"), money(plan.need)) : fig(L("Goal", "الهدف"), money(pot.goal))}{pot.by ? fig(L("By", "لحد"), fmtDate(`${pot.by}-01`, { month: "short", year: "numeric" })) : fig(L("Reached", "وصل"), `${Math.round((pot.pct || 0) * 100)}%`)}</div></Part>}

      <Part title={L("This month", "الشهر ده")} end={<span className="text-[13px]" style={{ color: t.textSoft }}>{fmtDate(todayISO(), { month: "long" })}</span>}>
      <div className="grid gap-3 pb-2" style={{ gridTemplateColumns: "1fr 1fr auto" }}>{fig(L("Went in", "دخل"), money(inNow), inNow ? t.green : null)}{fig(L("Went out", "خرج"), money(outNow))}{fig(L("Change", "الفرق"), `${inNow - outNow > 0 ? "+" : ""}${money(inNow - outNow)}`)}</div></Part>

      <Part title={L("Where it is", "الفلوس فين")}>
      {pot.items.map((it, i) => { const deps = it.acc && !it.part && isDepositAccount(state, it.acc) ? depositsIn(state, it.acc.id) : [], yearly = it.monthly > 0 && it.target === it.monthly * 12, full = it.target > 0 && !yearly && it.value >= it.target; return (
        <div key={it.key} style={i ? line : null}>
          <div className="flex items-center justify-between gap-3" style={{ minHeight: 60 }}>
            <span className="min-w-0"><span className="block text-[15px] truncate"><bdi>{tr(it.name)}</bdi></span>
              <span className="flex items-center gap-1 text-[13px]" style={{ color: t.textSoft, lineHeight: "18px" }}>{it.missing ? L("its account is gone", "حسابه مش موجود") : yearly ? L(`${val(it.monthly, it.currency)} a month, ${money(it.target)} a year`, `${val(it.monthly, it.currency)} في الشهر، ${money(it.target)} في السنة`) : it.target > 0 ? <>{L(`of ${val(it.target, it.currency)}`, `من ${val(it.target, it.currency)}`)}{full && <Check size={14} color={t.green} />}</> : it.acc && it.acc.name !== tr(it.name) ? <bdi>{it.acc.name}</bdi> : it.monthly > 0 ? L(`${val(it.monthly, it.currency)} a month`, `${val(it.monthly, it.currency)} في الشهر`) : it.acc ? L("in its own account", "في حساب لوحده") : L("outside your accounts", "برّه حساباتك")}</span></span>
            <Num className="shrink-0 text-[16px] font-medium">{val(it.value, it.currency)}</Num>
          </div>
          {deps.map((d) => { const late = d.until && d.until <= todayISO(); return (
            <button key={d.tx.id} onClick={() => onOpenTx(d.tx)} className="w-full flex items-center justify-between gap-3 text-start text-[13.5px] active:opacity-60" style={{ minHeight: 44, paddingInlineStart: 14, borderInlineStart: `2px solid ${t.lineStrong}`, marginBottom: 6 }}>
              <span style={{ color: late || !d.until ? t.gold : t.textSoft }}>{!d.until ? L("Set the day it comes back", "حدد هترجع إمتى") : late ? L(`Came back on ${fmtDate(d.until)}. Renewed?`, `رجعت ${fmtDate(d.until)}. جددتها؟`) : L(`Back on ${fmtDate(d.until, { day: "numeric", month: "short", year: "numeric" })}`, `هترجع ${fmtDate(d.until, { day: "numeric", month: "short", year: "numeric" })}`)}</span><Num>{val(d.amount, it.currency)}</Num></button>); })}
        </div>); })}</Part>

      <Part title={L("In and out", "الداخل والخارج")} end={rows.length > 6 && <button onClick={() => setMore(!more)} className="text-[14px] active:opacity-60" style={{ minHeight: 40, color: t.lux ? t.blue : t.ink }}>{more ? L("Show less", "أقل") : L("See all", "الكل")}</button>}>
      {!rows.length && <div className="text-[14px] py-2" style={{ color: t.textSoft, lineHeight: "20px" }}>{L("Nothing yet. What you add or take out from now on shows here.", "لسه مفيش. اللي هتضيفه أو تسحبه من دلوقتي هيظهر هنا.")}</div>}
      {shown.map((r, i) => (
        <button key={r.id} onClick={() => (r.log ? !r.log.ret && setUndo(r) : onOpenTx(r.tx))} className="w-full flex items-center gap-3 text-start active:opacity-60" style={{ minHeight: 60, ...(i ? line : {}) }}>
          <span className="shrink-0 rounded-full flex items-center justify-center" style={{ width: 34, height: 34, background: r.amount > 0 ? t.green + "1C" : t.bgAlt }}>{r.amount > 0 ? <ArrowDownLeft size={17} color={t.green} /> : <ArrowUpRight size={17} color={t.textSoft} />}</span>
          <span className="flex-1 min-w-0"><span className="block text-[14.5px] truncate"><bdi>{what(r)}</bdi></span><span className="block text-[13px] truncate" style={{ color: t.textSoft, lineHeight: "18px" }}>{fmtDate(r.date)}{r.place && pot.items.length > 1 ? <>{L(", ", "، ")}<bdi>{tr(r.place.name)}</bdi></> : null}</span></span>
          <Num className="shrink-0 text-[15px] font-medium" style={{ color: r.amount > 0 ? t.green : t.text }}>{r.amount > 0 ? "+" : "−"}{val(Math.abs(r.amount), r.cur)}</Num>
        </button>
      ))}</Part>
      <ConfirmDialog open={!!undo} title={L("Undo this move?", "ترجّع النقلة دي؟")} message={undo ? L(`${val(Math.abs(undo.amount), undo.cur)} goes back to where it was. No money moves in your accounts.`, `${val(Math.abs(undo.amount), undo.cur)} هترجع مكانها. مفيش فلوس بتتحرك في حساباتك.`) : ""} confirmLabel={L("Undo", "رجّعها")} onCancel={() => setUndo(null)} onConfirm={undoIt} />
    </div>
  );
}
