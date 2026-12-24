import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, thisMonthKey, addMonthsISO } from "../lib/utils";
import { txInMonth, txAmountConverted, isNotSpending } from "../lib/calculations";
import { childrenOf } from "../lib/categories";
import { monthShares } from "../lib/flow";
import { L, dateLocale } from "../lib/i18n";
import { Screen } from "../components/ui";
import { IconBtn } from "../components/Ledger";

/* "Tap to go deeper": every page here opens from a number somewhere else and
   leads on to more detail. Same layout everywhere: big number → picture → list. */

const fr = (n) => fmtNum(Math.abs(n) >= 100 ? Math.round(n) : n);
const shiftKey = (k, n) => addMonthsISO(`${k}-01`, n).slice(0, 7);
const monthLabel = (k, long = true) => new Date(`${k}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: long ? "long" : "short", year: "numeric" });

// "a · b" reads as "a, b" in the ledger look.
export const commas = (s, on) => (on && typeof s === "string" ? s.replace(/ · /g, L(", ", "، ")) : s);
// `note` marks a subtitle that only explains the page: the ledger look leaves it out.
export function Head({ title, sub, right, note }) {
  const t = useTheme();
  return (
    <div className="l-head px-4 pt-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="l-title text-[22px] font-bold leading-tight" style={{ fontFamily: FONT_DISPLAY }}><bdi>{title}</bdi></div>
        {sub && <div className={`${note ? "l-note " : ""}text-[12.5px] mt-1`} style={{ color: t.textSoft }}>{commas(sub, t.lux)}</div>}
      </div>
      {right}
    </div>
  );
}
export function Sec({ children, right }) {
  const t = useTheme();
  return (
    <div className="l-sec px-5 mt-6 mb-2 flex items-baseline justify-between gap-2 text-[11.5px] font-bold uppercase tracking-wider" style={{ color: t.textFaint }}>
      <span>{children}</span>{right && <span className="normal-case tracking-normal font-semibold">{right}</span>}
    </div>
  );
}
export function Box({ children, className = "", style }) {
  const t = useTheme();
  return <div className={`l-card mx-4 rounded-[22px] ${className}`} style={{ background: t.card, border: `1px solid ${t.cardBorder || t.line}`, boxShadow: t.cardShadow || "none", ...style }}>{children}</div>;
}
// `chevron`: the line opens a page of its own even though it ends with a figure.
export function Item({ icon, bg, title, sub, value, valueSub, tone, onClick, last, chevron }) {
  const t = useTheme();
  const color = tone === "pos" ? t.green : tone === "neg" ? t.red : t.text;
  if (t.lux) return (
    <div onClick={onClick} data-grow={onClick ? "" : undefined} className={`flex items-center justify-between gap-4 ${onClick ? "cursor-pointer active:opacity-60" : ""}`} style={{ minHeight: 54, padding: "11px 0", borderBottom: last ? "none" : `1px solid ${t.line}` }}>
      <div className="flex-1 min-w-0">
        <div dir="auto" className="l-cut text-[15px] font-semibold truncate">{title}</div>
        {sub && <div dir="auto" className="l-cut text-[12.5px] truncate mt-0.5" style={{ color: t.textSoft }}>{commas(sub, true)}</div>}
      </div>
      {value != null ? (
        <div className="text-end shrink-0">
          <div className="text-[15px] font-semibold" style={{ color }}>{value}</div>
          {valueSub && <div className="text-[12px]" style={{ color: t.textSoft }}>{valueSub}</div>}
        </div>
      ) : null}
      {(value == null || chevron) && onClick && <ChevronRight size={18} color={t.textFaint} className="shrink-0" style={{ marginInlineStart: chevron ? -6 : 0 }} />}
    </div>
  );
  return (
    <div onClick={onClick} data-grow={onClick ? "" : undefined} className={`flex items-center gap-3 px-4 py-3 ${onClick ? "cursor-pointer active:opacity-60" : ""}`} style={{ borderBottom: last ? "none" : `1px solid ${t.line}` }}>
      {icon && <span className="shrink-0 rounded-xl flex items-center justify-center" style={{ width: 36, height: 36, background: bg || t.bgAlt }}>{icon}</span>}
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold truncate"><bdi>{title}</bdi></div>
        {sub && <div className="text-[11.5px] truncate mt-0.5" style={{ color: t.textSoft }}>{sub}</div>}
      </div>
      {value != null && (
        <div className="text-end shrink-0">
          <div className="text-[14px] font-bold tabular-nums" style={{ color }}>{value}</div>
          {valueSub && <div className="text-[11px]" style={{ color: t.textSoft }}>{valueSub}</div>}
        </div>
      )}
      {onClick && <ChevronRight size={16} color={t.textFaint} className="shrink-0" />}
    </div>
  );
}

/* ================= This month ================= */
const add = (list) => list.reduce((s, x) => s + x.amount, 0);
// The biggest few names in a list of shares: "Rent, Allowance, Gym".
function topNames(state, list, n = 3) {
  const by = {};
  for (const p of list) by[p.categoryId] = (by[p.categoryId] || 0) + p.amount;
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => state.categories.find((c) => c.id === id)?.name).filter(Boolean).join(L(", ", "، "));
}
const incomeOf = (state, key, fx) => txInMonth(state, key).filter((x) => x.type === "income" && !isNotSpending(state, x.categoryId))
  .map((tx) => ({ tx, categoryId: tx.categoryId, amount: txAmountConverted(state, tx, fx), own: tx.amount, items: [] })).sort((a, b) => (a.tx.date < b.tx.date ? 1 : -1));

/* What left the month without touching the limit, each kind with a page of its own payments. */
const KINDS = {
  fixed: () => [L("Rent and fixed bills", "الإيجار والالتزامات الثابتة"), L("Paid every month. Not part of your limit.", "بتتدفع كل شهر، ومش محسوبة في الليميت.")],
  saved: () => [L("Savings and installments", "ادخار وأقساط"), L("Jam’iyas, savings and property installments. Still yours, so not spending.", "جمعيات وادخار وأقساط عقار. لسه فلوسك، فمش مصروف.")],
  owed: () => [L("Paid for someone else", "دفعته عن حد"), L("They owe you this back. It’s in Debts.", "هيرجعلك، ومتسجل في الديون.")],
  income: () => [L("Money in", "فلوس دخلت"), L("What came in this month.", "اللي دخل الشهر ده.")],
};

function BigNum({ value, cur, size = 30 }) {
  const t = useTheme();
  return <span style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: size, letterSpacing: -0.6, fontVariantNumeric: "tabular-nums" }}>{fr(value)} <span className="text-[13px] font-semibold" style={{ color: t.textSoft }}>{cur}</span></span>;
}

function MonthSwitch({ k, setK }) {
  const t = useTheme();
  const now = thisMonthKey();
  if (t.lux) return <>
    <IconBtn label={L("Previous month", "الشهر اللي قبله")} onClick={() => setK(shiftKey(k, -1))}><ChevronLeft size={24} /></IconBtn>
    <IconBtn label={L("Next month", "الشهر اللي بعده")} disabled={k >= now} onClick={() => setK(shiftKey(k, 1))}><ChevronRight size={24} /></IconBtn>
  </>;
  const btn = { width: 34, height: 34, border: `1px solid ${t.line}`, background: t.card };
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button onClick={() => setK(shiftKey(k, -1))} aria-label="Previous month" className="rounded-full flex items-center justify-center" style={btn}><ChevronLeft size={16} /></button>
      <button disabled={k >= now} onClick={() => setK(shiftKey(k, 1))} aria-label="Next month" className="rounded-full flex items-center justify-center" style={{ ...btn, opacity: k >= now ? 0.35 : 1 }}><ChevronRight size={16} /></button>
    </div>
  );
}

/* One line for one payment, always in the main currency, so a list adds up to its total.
   What was really paid (another currency, or the whole order it was part of) is the small print. */
function PayLine({ state, p, last, onOpenTx, tone, sign = "" }) {
  const main = state.meta.currency, x = p.tx, acc = state.accounts.find((a) => a.id === x.accountId), c = acc?.currency || main;
  const note = (x.notes || "").replace(/^→\s*/, "").trim(), cat = state.categories.find((k) => k.id === p.categoryId)?.name || L("Other", "أخرى");
  const things = p.split ? p.items.map((it) => it.name).join(L(", ", "، ")) : "";
  return <Item last={last} title={things || note || cat} sub={[fmtDate(x.date), acc?.name, p.split && note].filter(Boolean).join(L(", ", "، "))}
    value={sign + fr(p.amount)} valueSub={p.split ? L(`of ${fr(x.amount)} ${c}`, `من ${fr(x.amount)} ${c}`) : c !== main ? `${fr(x.amount)} ${c}` : ""} tone={tone} onClick={() => onOpenTx(x)} />;
}

/* The payments behind one line of This month: fixed bills, savings, what others owe you, money in. */
export function MonthListScreen({ state, fxRates, params, onOpenTx }) {
  const t = useTheme();
  const [k, setK] = useState(params.key || thisMonthKey());
  const kind = KINDS[params.kind] ? params.kind : "fixed", [title, about] = KINDS[kind](), cur = state.meta.currency;
  const rows = useMemo(() => (kind === "income" ? incomeOf(state, k, fxRates) : monthShares(state, k, fxRates).filter((p) => p.kind === kind)), [state, k, fxRates, kind]);
  const tot = add(rows), when = L(`${cur} in ${monthLabel(k)}`, `${cur} في ${monthLabel(k)}`), sw = <MonthSwitch k={k} setK={setK} />;
  const list = <div className="mt-6"><Box>
    {rows.length ? rows.map((p, i) => <PayLine key={i} state={state} p={p} last={i === rows.length - 1} onOpenTx={onOpenTx} tone={kind === "income" ? "pos" : undefined} sign={kind === "income" ? "+" : ""} />)
      : <div className={`py-4 text-[14px] ${t.lux ? "" : "px-4"}`} style={{ color: t.textSoft }}>{L("Nothing in this month.", "مفيش حاجة في الشهر ده.")}</div>}
  </Box></div>;
  if (t.lux) return <Screen band={{ look: kind === "income" ? "sage" : kind === "saved" ? "teal" : kind === "owed" ? "iris" : "sky", seal: kind === "income" ? "rise" : "waves", right: sw, name: title, amount: tot, sub: when, foot: about }}>{list}</Screen>;
  return <Screen><Head title={title} sub={monthLabel(k)} right={sw} /><Box className="p-4 mt-4"><BigNum value={tot} cur={cur} /><div className="text-[12.5px] mt-1" style={{ color: t.textSoft }}>{about}</div></Box>{list}</Screen>;
}

/* ================= One category =================
   Opened from This month it holds exactly what that line said (scope "flex"): only this
   category's share of each order, and no fixed bills. Each sub-category sits with its own payments. */
export function CategoryScreen({ state, fxRates, params, onOpenTx, onNav }) {
  const t = useTheme();
  const [k, setK] = useState(params.key || thisMonthKey());
  const cat = state.categories.find((c) => c.id === params.id), cur = state.meta.currency;
  const ids = new Set([params.id, ...childrenOf(state.categories, params.id).map((c) => c.id)]);
  const pick = (key) => monthShares(state, key, fxRates).filter((p) => p.kind !== "owed" && ids.has(p.categoryId));
  const all = pick(k), mine = (p) => params.scope !== "flex" || p.kind === "flex";
  const rows = all.filter(mine), aside = all.filter((p) => !mine(p));
  const tot = add(rows), prev = add(pick(shiftKey(k, -1)).filter(mine));
  const by = {};
  for (const p of rows) (by[p.categoryId] = by[p.categoryId] || []).push(p);
  const subs = Object.entries(by).sort((a, b) => add(b[1]) - add(a[1]));
  const vs = prev > 0.5 ? L(`${fr(prev)} the month before`, `الشهر اللي قبله ${fr(prev)}`) : null, sw = <MonthSwitch k={k} setK={setK} />;
  const title = cat?.name || params.name || L("Category", "الكاتيجوري");
  const body = <>
    {subs.map(([id, list]) => (
      <div key={id}>
        <Sec right={subs.length > 1 ? fr(add(list)) : ""}>{id === params.id ? (subs.length > 1 ? L("Not in a sub-category", "من غير تصنيف فرعي") : L("Payments", "المدفوعات")) : state.categories.find((c) => c.id === id)?.name}</Sec>
        <Box>{list.map((p, i) => <PayLine key={p.tx.id + i} state={state} p={p} last={i === list.length - 1} onOpenTx={onOpenTx} />)}</Box>
      </div>
    ))}
    {!rows.length && <Box className="p-4 mt-6"><div className="text-[14px]" style={{ color: t.textSoft }}>{L("No payments in this month.", "مفيش مدفوعات في الشهر ده.")}</div></Box>}
    {aside.length > 0 && <>
      <Sec>{L("Not counted here", "مش محسوب هنا")}</Sec>
      <Box>{["fixed", "saved", "adjust"].map((kind) => [kind, aside.filter((p) => p.kind === kind)]).filter(([, l]) => l.length).map(([kind, l], i, a) =>
        <Item key={kind} last={i === a.length - 1} title={topNames(state, l)} sub={KINDS[kind]?.()[0]} value={fr(add(l))} chevron={!!KINDS[kind]} onClick={KINDS[kind] ? () => onNav("monthlist", { kind, key: k, name: KINDS[kind]()[0] }) : undefined} />)}</Box>
    </>}
  </>;
  if (t.lux) {
    const [y, m] = k.split("-").map(Number), n = new Date(y, m, 0).getDate();
    return <Screen band={{ look: "peach", seal: "days", sealArg: { n, done: k === thisMonthKey() ? Number(todayISO().slice(8, 10)) : n }, right: sw, name: title, amount: tot, sub: L(`${cur} in ${monthLabel(k)}`, `${cur} في ${monthLabel(k)}`), foot: vs }}>{body}</Screen>;
  }
  return <Screen><Head title={title} sub={monthLabel(k)} right={sw} /><Box className="p-4 mt-4"><div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Spent", "اتصرف")}</div><BigNum value={tot} cur={cur} />{vs && <div className="text-[12.5px] mt-1" style={{ color: t.textSoft }}>{vs}</div>}</Box>{body}</Screen>;
}

