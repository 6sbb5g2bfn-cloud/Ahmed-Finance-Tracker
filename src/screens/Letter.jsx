import { useEffect, useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { accountBalance, txCategoryParts } from "../lib/calculations";
import { FONT_DISPLAY } from "../lib/constants";
import { about, fridayOf, weekBefore, weekFacts } from "../lib/letter";
import { comingUp } from "../lib/plan";
import { addDaysISO, daysBetween, fmtDate, fmtNum, todayISO } from "../lib/utils";
import { L, isAr } from "../lib/i18n";
import { Num, Seal, money } from "../components/Wallet";
import { Screen } from "../components/ui";

const bookOf = (state, fx) => ({ main: state.meta.currency, accounts: state.accounts, categories: state.categories, transactions: state.transactions, rate: (cur) => fx[cur], partsOf: (tx) => txCategoryParts(state, tx, fx) });
const weekday = (iso) => fmtDate(iso, { weekday: "long" });
const fullDay = (iso) => fmtDate(iso, { weekday: "long", day: "numeric", month: "long" }).replace("،", "");

const B = ({ n, cur }) => <Num><b style={{ fontWeight: useTheme().lux ? 500 : 700 }}>{fmtNum(Math.abs(n) >= 100 ? Math.round(n) : n)}{cur ? `\u00A0${cur}` : ""}</b></Num>;
const N = ({ children }) => <bdi>{children}</bdi>;
const tags = (list) => list.map((name, i) => <N key={i}>{name}</N>);
function P({ children, top = 20 }) {
  const t = useTheme();
  return <p className={t.lux ? "text-[18px]" : "text-[17px]"} style={{ marginTop: top, lineHeight: t.lux ? "31px" : "29px", fontWeight: t.lux ? 300 : 400, textWrap: "pretty" }}>{children}</p>;
}
function Link({ onClick, children }) {
  const t = useTheme();
  return <button onClick={onClick} className="block text-[15px] font-semibold active:opacity-60" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}>{children}</button>;
}
const Go = ({ size = 18 }) => <ChevronRight size={size} className="shrink-0" style={isAr() ? { transform: "scaleX(-1)" } : undefined} />;
// "A, B and C". `long` when the parts have commas or days of their own: "A on Monday, and B on Friday".
const join = (list, long) => list.map((x, i) => <span key={i}>{i > 0 && (i < list.length - 1 ? L(", ", "، ") : long ? L(", and ", "، و\u2009") : L(" and ", " و\u2009"))}{x}</span>);

/* A line on the home page, from Friday morning until you open the letter (or Saturday ends). */
export function LetterLine({ state, fxRates, onOpen }) {
  const t = useTheme(), today = todayISO(), friday = fridayOf(today);
  const due = daysBetween(friday, today) <= 1 && state.meta.extras?.letterSeen !== friday && state.meta.extras?.letterOff !== true;
  const f = useMemo(() => (due ? weekFacts(bookOf(state, fxRates), friday) : null), [due, state, fxRates, friday]);
  if (!f?.entries) return null;
  return (
    <div className={`px-4 mt-3${t.lux ? " mb-4" : ""}`} data-no-tr>
      <button onClick={onOpen} className="w-full flex items-center gap-3 text-start active:opacity-60" style={t.lux ? { minHeight: 56, borderTop: `1px solid ${t.lineStrong}`, borderBottom: `1px solid ${t.line}` } : { minHeight: 56, padding: "0 14px", borderRadius: 18, background: t.card, border: `1px solid ${t.cardBorder || t.line}`, boxShadow: t.cardShadow }}>
        <span className="shrink-0"><Seal kind="mark" color={t.ink} size={34} /></span>
        <span className="flex-1 min-w-0 text-[15.5px] truncate">{L("Your Friday letter", "جواب الجمعة وصل")}</span>
        <Go size={19} />
      </button>
    </div>
  );
}

// The gold in your assets, at the price of a day (the app keeps the last weeks' prices).
function goldAt(state, iso) {
  const h = state.meta.extras?.goldHistory || {}, d = Object.keys(h).filter((k) => k <= iso && daysBetween(k, iso) <= 3 && h[k]?.p24 > 0).sort().pop();
  return d ? (state.assets || []).filter((a) => a.type === "gold" && a.weightGrams > 0).reduce((s, a) => s + (a.weightGrams * (parseInt(a.karat, 10) || 24) / 24) * h[d].p24, 0) : 0;
}

/* The letter itself. `date` is a Friday; without it, the latest one. */
export default function LetterScreen({ state, fxRates, date, onSeen, onOpenTx, onNav }) {
  const t = useTheme(), today = todayISO(), main = state.meta.currency;
  const last = fridayOf(today), friday = date || last, now = friday === last;
  const f = useMemo(() => weekFacts(bookOf(state, fxRates), friday), [state, fxRates, friday]);
  useEffect(() => { if (now && f.entries && state.meta.extras?.letterSeen !== friday) onSeen(friday); }, [now, friday]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- what you spent, and what made it so ---- */
  const usual = fmtNum(about(f.usual));
  const spent = !(f.spent > 0) ? L("You didn’t spend anything this week.", "ماصرفتش حاجة الأسبوع ده.")
    : <>{L("You spent ", "صرفت ")}<B n={f.spent} />{f.mood === "same" ? L(" this week, about the same as usual.", " الأسبوع ده، زي المعتاد تقريبًا.")
      : f.mood === "less" ? L(<> this week. A usual week is about <Num>{usual}</Num>, so this was a quiet one.</>, <> الأسبوع ده. الأسبوع العادي عندك حوالي <Num>{usual}</Num>، يعني كان أسبوع هادي.</>)
        : f.mood === "more" ? L(<> this week. A usual week is about <Num>{usual}</Num>.</>, <> الأسبوع ده. الأسبوع العادي عندك حوالي <Num>{usual}</Num>.</>)
          : L(" this week.", " الأسبوع ده.")}</>;
  const pay = (x) => <>{x.what ? L(<><B n={x.amount} cur={x.cur} /> for <N>{x.what}</N> on {weekday(x.tx.date)}</>, <><B n={x.amount} cur={x.cur} /> على <N>{x.what}</N> يوم {weekday(x.tx.date)}</>)
    : L(<><B n={x.amount} cur={x.cur} /> on {weekday(x.tx.date)}</>, <><B n={x.amount} cur={x.cur} /> يوم {weekday(x.tx.date)}</>)}</>;
  const [a, b] = f.top, u = f.unsaid, share = (x) => (x ? x.amount / f.spent : 0);
  const why = f.big.length ? <>{f.big.length === 1 ? L("One payment made the difference: ", "اللي فرّق مبلغ واحد: ") : f.big.length === 2 ? L("Two payments made the difference: ", "اللي فرّق مبلغين: ") : L("Three payments made the difference: ", "اللي فرّق تلات مبالغ: ")}{join(f.big.map(pay), true)}.</>
    : !a?.name || a.name === u?.under ? null
      : share(a) > 0.97 ? L(<>All of it went to <N>{a.name}</N>.</>, <>كله راح على <N>{a.name}</N>.</>)
        : b?.name && share(b) >= 0.12 ? L(<>{share(a) + share(b) > 0.5 ? "Most of it went to " : "The biggest parts went to "}<N>{a.name}</N>, <B n={a.amount} />, and <N>{b.name}</N>, <B n={b.amount} />.</>, <>أكتر حاجة راحت على <N>{a.name}</N>، <B n={a.amount} />، وبعدها <N>{b.name}</N>، <B n={b.amount} />.</>)
          : L(<>{share(a) > 0.5 ? "Most of it went to " : "The biggest part went to "}<N>{a.name}</N>, <B n={a.amount} />.</>, <>أكتر حاجة راحت على <N>{a.name}</N>، <B n={a.amount} />.</>);
  const asks = u && (u.main > f.spent * 0.5 ? L(<>Most of it was one payment, <B n={u.amount} cur={u.cur} /> on {weekday(u.tx.date)}, and it doesn’t say what it was for.</>, <>أغلبه مبلغ واحد، <B n={u.amount} cur={u.cur} /> يوم {weekday(u.tx.date)}، ومش مكتوب كان على إيه.</>)
    : L(<>One payment doesn’t say what it was for: <B n={u.amount} cur={u.cur} /> on {weekday(u.tx.date)}.</>, <>فيه مبلغ مش مكتوب كان على إيه: <B n={u.amount} cur={u.cur} /> يوم {weekday(u.tx.date)}.</>));

  /* ---- what your money did ---- */
  const e = f.earned, earned = !e.length ? null : e.length > 2 ? L(<>Your savings earned you <B n={e.reduce((s, x) => s + x.main, 0)} />.</>, <>مدخراتك كسّبتك <B n={e.reduce((s, x) => s + x.main, 0)} />.</>)
    : <>{join(e.map((x, i) => L(<><N>{x.name}</N>{i ? " " : " earned you "}<B n={x.amount} cur={x.cur} /></>, <><N>{x.name}</N>{i ? " " : " كسّبك "}<B n={x.amount} cur={x.cur} /></>)))}.</>;
  const g0 = goldAt(state, addDaysISO(friday, -8)), g1 = goldAt(state, addDaysISO(friday, -1)), dg = g0 && g1 ? g1 - g0 : 0;
  const gold = Math.abs(dg) < g0 * 0.01 || !dg ? null : L(<>Your gold is worth <B n={Math.abs(dg)} /> {dg > 0 ? "more" : "less"} than a week before.</>, <>دهبك {dg > 0 ? "زاد" : "نزل"} <B n={Math.abs(dg)} /> عن الأسبوع اللي قبله.</>);
  const came = f.came.filter((x) => x.main >= 0.1 * (f.usual || f.spent)).slice(0, 2).map((x) => (/salary|مرتب|راتب/i.test(x.category)
    ? L(<>Your salary came in on {weekday(x.tx.date)}, <B n={x.amount} cur={x.cur} />.</>, <>المرتب نزل يوم {weekday(x.tx.date)}، <B n={x.amount} cur={x.cur} />.</>)
    : L(<><B n={x.amount} cur={x.cur} /> came in on {weekday(x.tx.date)}.</>, <>دخلك <B n={x.amount} cur={x.cur} /> يوم {weekday(x.tx.date)}.</>)));

  /* ---- what's next, and whether the money for it is there (only while this is the latest letter) ---- */
  const cur = (c) => (c && c !== main ? c : "");
  const due = !now ? [] : comingUp(state, fxRates, 7, today).filter((x) => !x.income && x.kind !== "salary" && x.date >= today);
  const when = (iso) => { const n = daysBetween(today, iso); return n === 0 ? L("today", "النهارده") : n === 1 ? L("tomorrow", "بكرة") : n < 7 ? L(`on ${weekday(iso)}`, `يوم ${weekday(iso)}`) : L(`on ${fullDay(iso)}`, `يوم ${fullDay(iso)}`); };
  const names = (list) => join(list.length > 3 ? [...tags(list.slice(0, 2).map((x) => x.name)), L(`${list.length - 2} more`, `${list.length - 2} تانيين`)] : tags(list.map((x) => x.name)));
  const total = (list) => { const one = list.every((x) => x.cur === list[0].cur); return <B n={one ? list.reduce((s, x) => s + x.amount, 0) : about(list.reduce((s, x) => s + x.main, 0))} cur={one ? cur(list[0].cur) : ""} />; };
  const first = due.filter((x) => x.date === due[0].date), then = due.filter((x) => x.date !== due[0].date), end = then[then.length - 1]?.date;
  const next = !due.length ? null : <>
    {first.length === 1 ? L(<>Next is {names(first)}, {total(first)} {when(first[0].date)}.</>, <>الجاي {names(first)}، {total(first)} {when(first[0].date)}.</>)
      : L(<>Next are {names(first)}, {total(first)} in all {when(first[0].date)}.</>, <>الجاي {names(first)}، {total(first)} في المجموع {when(first[0].date)}.</>)}
    {then.length > 0 && L(<> Then {total(then)} {then[0].date === end ? when(end) : `by ${weekday(end)}`} for {names(then)}.</>, <> وبعد كده {total(then)} {then[0].date === end ? when(end) : `لحد ${weekday(end)}`}: {names(then)}.</>)}
  </>;
  const pays = [...new Set(due.map((x) => x.ref?.accountId))].map((id) => state.accounts.find((c) => c.id === id)).filter(Boolean).map((acc) => {
    const c = acc.currency || main, n = due.filter((x) => x.ref?.accountId === acc.id).reduce((s, x) => s + (x.cur === c ? x.amount : x.main / (c === main ? 1 : fxRates[c] || 1)), 0);
    return { acc, n, has: accountBalance(state, acc.id), card: acc.type === "credit" };
  });
  const short = pays.filter((x) => !x.card && x.has < x.n), many = short.length > 1;
  const holds = (x) => {
    const n = <Num>{money(x.has)}{cur(x.acc.currency) && `\u00A0${x.acc.currency}`}</Num>;
    return Math.round(x.has) === 0 ? L(<><N>{x.acc.name}</N> is empty</>, <><N>{x.acc.name}</N> فاضي</>) : L(<><N>{x.acc.name}</N> holds {n}</>, <><N>{x.acc.name}</N> فيه {n}</>);
  };
  const ready = !due.length || !pays.length ? null
    : short.length > 2 ? L(<> {short.length} accounts need a transfer first: {join(tags(short.map((x) => x.acc.name)))}.</>, <> {short.length} حسابات محتاجة تحويل الأول: {join(tags(short.map((x) => x.acc.name)))}.</>)
      : short.length ? <> {join(short.map(holds))}{many ? L(", so both need a transfer first.", "، فالاتنين محتاجين تحويل الأول.") : L(", so it needs a transfer first.", "، فمحتاج تحويل الأول.")}</>
        : pays.length && due.every((x) => x.ref?.accountId) ? (due.length === 1 ? L(" The money for it is already there.", " وفلوسه موجودة.") : L(" The money for them is already there.", " وفلوسهم موجودة.")) : null;

  /* ---- the balances ---- */
  const matched = Object.values(state.meta.extras?.matched || {}).sort().pop(), stale = now && f.usual > 0 && (!matched || daysBetween(matched, today) >= 21);
  const before = weekBefore(friday), older = state.transactions.some((x) => x.date < f.from);

  return (
    <Screen>
      <article className="px-4" data-no-tr style={{ paddingTop: t.lux ? 8 : 24 }}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[14px]" style={{ color: t.textSoft, lineHeight: "20px" }}>{fullDay(friday)}</div>
            <h1 className="truncate" style={{ marginTop: 14, fontSize: 30, lineHeight: "40px", letterSpacing: isAr() ? 0 : -0.5, fontWeight: t.lux ? 400 : 700, fontFamily: t.lux ? undefined : FONT_DISPLAY }}>{state.meta.extras?.displayName ? L(`${state.meta.extras.displayName},`, `${state.meta.extras.displayName}،`) : L("Hello,", "أهلًا،")}</h1>
          </div>
          <span className="l-stamp shrink-0" aria-hidden="true"><Seal kind="mark" color={t.ink} size={78} /></span>
        </div>
        {!f.entries ? <P top={22}>{L(`Nothing was written down between ${fmtDate(f.from, { day: "numeric", month: "long" })} and ${fmtDate(f.to, { day: "numeric", month: "long" })}, so there’s no letter for that week.`, `مفيش حاجة متسجلة من ${fmtDate(f.from, { day: "numeric", month: "long" })} لحد ${fmtDate(f.to, { day: "numeric", month: "long" })}، فمفيش جواب للأسبوع ده.`)}</P> : <>
          <P top={22}>{spent}</P>
          {why && <P>{why}</P>}
          {asks && <><P>{asks}</P><Link onClick={() => onOpenTx(u.tx)}>{L("Say what it was", "اكتب كان على إيه")}</Link></>}
          {came.length > 0 && <P>{came.map((x, i) => <span key={i}>{x} </span>)}</P>}
          {(earned || gold) && <P>{earned}{earned && gold && " "}{gold}</P>}
          {next && <P>{next}{ready}</P>}
          {stale && <><P>{matched ? L(`You last matched your balances on ${fmtDate(matched, { day: "numeric", month: "long" })}.`, `آخر مرة طابقت الأرصدة كانت يوم ${fmtDate(matched, { day: "numeric", month: "long" })}.`) : L("You haven’t matched your balances with your real accounts yet.", "لسه ما طابقتش الأرصدة مع حساباتك الحقيقية.")}</P><Link onClick={() => onNav("match")}>{L("Match them now", "طابقهم دلوقتي")}</Link></>}
        </>}
        <p lang="ar" dir="rtl" className="text-[18px]" style={{ marginTop: 30, lineHeight: "30px", textAlign: isAr() ? "start" : "end" }}>جمعة مباركة</p>
        <div style={{ width: 96, borderBottom: `4px double ${t.text}`, marginTop: 14 }} />
        {older && <div className="mt-9" style={{ borderTop: `1px solid ${t.line}` }}><button onClick={() => onNav("letter", { date: before, name: fmtDate(before, { day: "numeric", month: "long" }) })} className="w-full flex items-center justify-between text-start text-[14.5px] active:opacity-60" style={{ minHeight: 52, color: t.textSoft }}>
          <span>{L("The letter before this one", "الجواب اللي قبله")}</span><span className="flex items-center gap-1.5">{fmtDate(before, { day: "numeric", month: "long" })}<Go /></span></button></div>}
      </article>
    </Screen>
  );
}
