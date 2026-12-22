import { useMemo, useState } from "react";
import { ChevronRight, ChevronLeft, Landmark, Gem, TrendingUp, ShieldCheck, Receipt, Moon, Hourglass, Repeat, CalendarRange, NotebookPen } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, thisMonthKey, addMonthsISO, daysBetween } from "../lib/utils";
import {
  totalBalance, totalAssetsValue, totalOwed, investAccountsList, investValueTotal, investPutInTotal, accountValue, accountBalance,
  txInMonth, txAmountConverted, isNotSpending,
} from "../lib/calculations";
import { categoryHue, childrenOf, rootOf } from "../lib/categories";
import { monthShares } from "../lib/flow";
import { monthCardConfig } from "../lib/home";
import { isEmergencyConfigured, fundGoal } from "../lib/emergency";
import { zakatConfig, zakatDate, zakatOn } from "../lib/zakat";
import { comingUp } from "../lib/plan";
import { L, dateLocale } from "../lib/i18n";
import { Screen, CategoryIcon } from "../components/ui";
import { Bar, Two, money } from "../components/Wallet";
import { POT_LOOKS } from "../lib/pots";
import { IconBtn, Total } from "../components/Ledger";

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

/* ================= Wealth ================= */
export function WealthScreen({ state, fxRates, onNav }) {
  const t = useTheme();
  const cur = state.meta.currency;
  const cash = totalBalance(state, fxRates), assets = totalAssetsValue(state, fxRates), owed = totalOwed(state);
  const net = cash + assets - owed;
  const pos = Math.max(1, Math.max(0, cash) + Math.max(0, assets));
  const cashPct = Math.max(0, cash) / pos;
  const inv = investAccountsList(state);
  const efOn = isEmergencyConfigured(state);
  const ef = efOn ? fundGoal(state, fxRates) : null;
  const Z = zakatDate(zakatConfig(state)), zakat = Z && zakatOn(state, fxRates);
  const ic = (I, c) => <I size={17} color={c} strokeWidth={1.9} />;
  if (t.lux) return (
    <Screen band={{ look: "teal", seal: "moire", name: L("Net worth", "صافي الثروة"), amount: net, sub: owed > 0 ? L(`${cur}, after ${money(owed)} you owe`, `${cur} بعد ${money(owed)} عليك`) : L(`${cur} in all`, `${cur} في الإجمالي`),
      foot: <><Bar look="teal" h={6} parts={[[cashPct * 100, "#0F3F37"], [(1 - cashPct) * 100, "#C79A2B"]]} /><Two look="teal" start={L(`Cash ${Math.round(cashPct * 100)}%`, `كاش ${Math.round(cashPct * 100)}%`)} end={L(`Assets ${Math.round((1 - cashPct) * 100)}%`, `أصول ${Math.round((1 - cashPct) * 100)}%`)} /></> }}>
      <Sec>{L("What you own", "اللي تملكه")}</Sec>
      <Box>
        <Item title={L("Cash and accounts", "الكاش والحسابات")} value={fr(cash)} onClick={() => onNav("accounts")} />
        <Item last title={L("Assets", "الأصول")} value={fr(assets)} onClick={() => onNav("assets")} />
      </Box>
      <div className="px-4"><Total value={fr(cash + assets)} cur={cur} /></div>
      {(inv.length > 0 || efOn) && <>
        <Sec>{L("Counted in it", "محسوب جواها")}</Sec>
        <Box>
          {inv.length > 0 && <Item last={!efOn} title={L("Investments", "الاستثمارات")} sub={inv.map((a) => a.name).join(L(", ", "، "))} value={fr(investValueTotal(state, fxRates))} onClick={() => onNav("investments")} />}
          {efOn && <Item last title={L("Emergency fund", "محفظة الطوارئ")} sub={ef.target > 0 ? (ef.pct >= 1 ? L("Target reached", "وصلت للهدف") : `${Math.min(99, Math.round(ef.pct * 100))}% ${L("of target", "من الهدف")}`) : ""} value={fr(ef.have)} onClick={() => onNav("emergency")} />}
        </Box>
      </>}
      <Sec>{L("What you owe", "اللي عليك")}</Sec>
      <Box>
        <Item last={!zakat} title={L("Debts and installments", "الأقساط والديون")} value={fr(owed)} tone={owed > 0 ? "neg" : undefined} onClick={() => onNav("debts")} />
        {zakat && <Item last title={L("Zakat", "الزكاة")} sub={Z ? L(`Due ${fmtDate(Z.iso, { day: "numeric", month: "long", year: "numeric" })}`, `مستحقة ${fmtDate(Z.iso, { day: "numeric", month: "long", year: "numeric" })}`) : ""} onClick={() => onNav("zakat")} />}
      </Box>
    </Screen>
  );
  return (
    <Screen>
      <Head title={L("Wealth", "الثروة")} sub={L("Everything you own, minus what you owe", "كل اللي تملكه، ناقص اللي عليك")} />
      <Box className="p-4 mt-4">
        <div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Net worth", "صافي الثروة")}</div>
        <div className="mt-0.5"><BigNum value={net} cur={cur} size={32} /></div>
        <div className="flex rounded-full overflow-hidden mt-3" style={{ height: 10, gap: 2, background: t.bgAlt }}>
          <div style={{ flex: cashPct, background: t.ink }} /><div style={{ flex: 1 - cashPct, background: "#E0A526" }} />
        </div>
        <div className="flex justify-between text-[12px] mt-2" style={{ color: t.textSoft }}>
          <span><b style={{ color: t.ink }}>●</b> {L("Cash", "كاش")} {Math.round(cashPct * 100)}%</span>
          <span><b style={{ color: "#E0A526" }}>●</b> {L("Assets", "أصول")} {Math.round((1 - cashPct) * 100)}%</span>
        </div>
      </Box>

      <Sec>{L("What you own", "اللي تملكه")}</Sec>
      <Box>
        <Item icon={ic(Landmark, t.ink)} bg={t.ink + "1A"} title={L("Cash & accounts", "الكاش والحسابات")} sub={L("Banks, cash, cards, cash funds", "بنوك، كاش، كروت، صناديق نقدية")} value={fr(cash)} onClick={() => onNav("accounts")} />
        <Item last icon={ic(Gem, "#B7791F")} bg="#E0A52622" title={L("Assets", "الأصول")} sub={L("Property, gold, car, stocks", "عقارات، دهب، عربية، أسهم")} value={fr(assets)} onClick={() => onNav("assets")} />
      </Box>

      {(inv.length > 0 || efOn) && <>
        <Sec>{L("Look closer", "بص أقرب")}</Sec>
        <Box>
          {inv.length > 0 && <Item last={!efOn} icon={ic(TrendingUp, "#7C5CD6")} bg="#7C5CD61F" title={L("Investments", "الاستثمارات")} sub={L("Part of your assets", "جزء من أصولك") + " · " + inv.map((a) => a.name).join(", ")} value={fr(investValueTotal(state, fxRates))} onClick={() => onNav("investments")} />}
          {efOn && <Item last icon={ic(ShieldCheck, t.green)} bg={t.green + "1F"} title={L("Emergency fund", "محفظة الطوارئ")}
            sub={L("Part of your cash", "جزء من الكاش") + (ef.target > 0 ? ` · ${ef.pct >= 1 ? L("target reached", "وصلت للهدف") : `${Math.min(99, Math.round(ef.pct * 100))}% ${L("of target", "من الهدف")}`}` : "")}
            value={fr(ef.have)} onClick={() => onNav("emergency")} />}
        </Box>
      </>}

      <Sec>{L("What you owe", "اللي عليك")}</Sec>
      <Box>
        <Item icon={ic(Receipt, t.red)} bg={t.red + "1A"} title={L("Debts & installments", "الأقساط والديون")} sub={owed > 0 ? L("Still to pay", "لسه هتدفعه") : L("Nothing owed right now", "مفيش عليك حاجة دلوقتي")} value={fr(owed)} tone={owed > 0 ? "neg" : undefined} onClick={() => onNav("debts")} />
        <Item last icon={ic(Moon, "#5B4BDB")} bg="#5B4BDB1A" title={L("Zakat", "الزكاة")} sub={Z ? L(`Due ${fmtDate(Z.iso, { day: "numeric", month: "short", year: "numeric" })}`, `مستحقة ${fmtDate(Z.iso, { day: "numeric", month: "short", year: "numeric" })}`) : ""} onClick={() => onNav("zakat")} />
      </Box>
    </Screen>
  );
}

/* ================= Investments ================= */
export function InvestmentsScreen({ state, fxRates, onNav }) {
  const t = useTheme();
  const list = investAccountsList(state);
  const val = investValueTotal(state, fxRates), put = investPutInTotal(state, fxRates), g = val - put;
  if (t.lux) return (
    <Screen band={{ look: "mauve", seal: "rise", name: L("Investments", "الاستثمارات"), amount: val, sub: L(`${state.meta.currency}, part of your assets`, `${state.meta.currency}، جزء من أصولك`),
      foot: Math.abs(g) >= 0.5 ? L(`You put in ${fr(put)}, ${g > 0 ? "up" : "down"} ${fr(Math.abs(g))} (${put > 0 ? ((Math.abs(g) / put) * 100).toFixed(1) : 0}%)`, `حطيت ${fr(put)}، ${g > 0 ? "زادت" : "قلّت"} ${fr(Math.abs(g))} (${put > 0 ? ((Math.abs(g) / put) * 100).toFixed(1) : 0}%)`) : L(`You put in ${fr(put)}`, `حطيت ${fr(put)}`) }}>
      <div className="h-7" />
      {list.length ? <Box>{list.map((a, i) => {
        const v = accountValue(state, a.id), p = accountBalance(state, a.id), gg = v - p;
        return <Item key={a.id} last={i === list.length - 1} title={a.name} sub={Math.abs(gg) >= 0.5 ? L(`${gg > 0 ? "Up" : "Down"} ${fr(Math.abs(gg))} on ${fr(p)}`, `${gg > 0 ? "زاد" : "قلّ"} ${fr(Math.abs(gg))} على ${fr(p)}`) : L(`You put in ${fr(p)}`, `حطيت ${fr(p)}`)}
          value={fr(v)} valueSub={a.currency && a.currency !== state.meta.currency ? a.currency : ""} onClick={() => onNav("account", { id: a.id, name: a.name })} />;
      })}</Box> : <div className="px-4 text-[14px]" style={{ color: t.textSoft }}>{L("No investment accounts yet. Open an account, then Edit, then Investment account.", "مفيش حسابات استثمار لسه. افتح حساب، وبعدين تعديل، وبعدين حساب استثمار.")}</div>}
    </Screen>
  );
  return (
    <Screen>
      <Head title={L("Investments", "الاستثمارات")} sub={L("Counted in your assets. Transfers in and out move their value.", "محسوبة في أصولك. التحويل ليها ومنها بيغيّر قيمتها.")} />
      <Box className="p-4 mt-4">
        <div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Value now", "القيمة دلوقتي")}</div>
        <BigNum value={val} cur={state.meta.currency} />
        <div className="text-[12.5px] mt-1" style={{ color: Math.abs(g) < 0.5 ? t.textSoft : g > 0 ? t.green : t.red }}>
          {L("You put in", "حطيت")} {fr(put)}{Math.abs(g) >= 0.5 ? ` · ${g > 0 ? "+" : "−"}${fr(Math.abs(g))} (${put > 0 ? ((g / put) * 100).toFixed(1) : 0}%)` : ` · ${L("update the value to see your gain", "حدّث القيمة علشان تشوف المكسب")}`}
        </div>
      </Box>
      <Box className="mt-3">
        {list.length ? list.map((a, i) => {
          const v = accountValue(state, a.id), p = accountBalance(state, a.id), gg = v - p;
          return <Item key={a.id} last={i === list.length - 1} icon={<TrendingUp size={17} color="#7C5CD6" />} bg="#7C5CD61F" title={a.name}
            sub={Math.abs(gg) >= 0.5 ? `${gg > 0 ? "+" : "−"}${fr(Math.abs(gg))} ${L("gain", "مكسب")}` : L("Put in", "حطيت") + " " + fr(p)}
            value={fr(v)} valueSub={a.currency && a.currency !== state.meta.currency ? a.currency : ""} onClick={() => onNav("account", { id: a.id, name: a.name })} />;
        }) : <div className="p-5 text-[13px] text-center" style={{ color: t.textSoft }}>{L("No investment accounts yet. Open an account → Edit → Investment account.", "مفيش حسابات استثمار لسه. افتح حساب ← تعديل ← حساب استثمار.")}</div>}
      </Box>
    </Screen>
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

export function MonthScreen({ state, fxRates, onNav, initialKey }) {
  const t = useTheme();
  const [k, setK] = useState(initialKey || thisMonthKey());
  const cur = state.meta.currency, limit = monthCardConfig(state).limit;
  const shares = useMemo(() => monthShares(state, k, fxRates), [state, k, fxRates]);
  const of = (kind) => shares.filter((p) => p.kind === kind);
  const flex = of("flex"), flexSpent = add(flex);
  const income = useMemo(() => incomeOf(state, k, fxRates), [state, k, fxRates]);
  const [y, m] = k.split("-").map(Number);
  const nDays = new Date(y, m, 0).getDate();
  const isNow = k === thisMonthKey();
  const lastDay = isNow ? Number(todayISO().slice(8, 10)) : nDays;
  // the chart and the list are the same money as the big figure on top
  const bars = Array.from({ length: nDays }, () => 0);
  for (const p of flex) bars[Number(p.tx.date.slice(8, 10)) - 1] += p.amount;
  const maxBar = Math.max(1, ...bars);
  const groups = useMemo(() => {
    const by = {};
    for (const p of shares) if (p.kind === "flex") { const r = rootOf(state.categories, p.categoryId); by[r] = (by[r] || 0) + p.amount; }
    return Object.entries(by).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
  }, [shares, state.categories]);
  const over = limit > 0 ? flexSpent - limit : 0;
  const pct = limit > 0 ? Math.min(1, flexSpent / limit) : 0;
  const others = ["fixed", "saved", "owed"].map((kind) => [kind, of(kind)]).filter(([, list]) => list.length);
  const W = 320, H = 70, bw = W / nDays;
  const name = isNow ? L("This month", "الشهر ده") : monthLabel(k);
  const list = (kind) => onNav("monthlist", { kind, key: k, name: KINDS[kind]()[0] });
  const body = <>
    <Sec>{L("Where it went", "راحت فين")}</Sec>
    <Box>
      {groups.length ? groups.map(([id, v], i) => {
        const c = state.categories.find((x) => x.id === id), hue = categoryHue(state.categories, id);
        return (
          <button key={id} onClick={() => onNav("category", { id, key: k, scope: "flex", name: c?.name || "Other" })} className={`w-full flex items-center gap-3 text-start active:opacity-60 ${t.lux ? "" : "px-4"}`} style={{ minHeight: 60, borderBottom: i === groups.length - 1 ? "none" : `1px solid ${t.line}` }}>
            <span className="shrink-0" style={{ width: 24 }}><CategoryIcon category={c} color={hue} size={20} /></span>
            <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold truncate"><bdi>{c?.name || L("Other", "أخرى")}</bdi></span>
              <span className="block mt-1.5" style={{ height: 3, borderRadius: 3, width: `${Math.max(2, (v / groups[0][1]) * 100)}%`, background: hue }} /></span>
            <span className="text-end shrink-0 text-[15px] font-semibold" style={{ minWidth: 64 }}>{fr(v)}</span>
            <ChevronRight size={17} color={t.textFaint} className="shrink-0" />
          </button>
        );
      }) : <div className={`py-4 text-[14px] ${t.lux ? "" : "px-4"}`} style={{ color: t.textSoft }}>{L("Nothing spent yet this month.", "مفيش مصاريف لسه الشهر ده.")}</div>}
      {groups.length > 0 && <div className={`l-sum ${t.lux ? "" : "px-4 pb-3"}`}><Total value={fr(flexSpent)} cur={cur} /></div>}
    </Box>
    {flexSpent > 0 && <>
      <Sec>{L("Day by day", "يوم بيوم")}</Sec>
      <Box className="p-4">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H + 14} preserveAspectRatio="none" style={{ display: "block", borderBottom: `1px solid ${t.lineStrong}`, transform: document.documentElement.dir === "rtl" ? "scaleX(-1)" : "none" }}>
          {bars.map((v, i) => v > 0 && <rect key={i} x={i * bw + 2.5} y={H - Math.max(2, (v / maxBar) * (H - 4))} width={Math.max(1, bw - 5)} height={Math.max(2, (v / maxBar) * (H - 4))} fill={t.lux ? POT_LOOKS.peach.line : "#F08A4B"} />)}
        </svg>
        <div className="flex justify-between text-[12px] mt-1.5" style={{ color: t.textFaint }}><span>1</span><span>{Math.ceil(nDays / 2)}</span><span>{nDays}</span></div>
      </Box>
    </>}
    {others.length > 0 && <>
      <Sec>{L("Also paid, outside your limit", "اتدفع كمان، بره الليميت")}</Sec>
      <Box>{others.map(([kind, rows], i) => <Item key={kind} last={i === others.length - 1} title={KINDS[kind]()[0]} sub={kind === "owed" ? [...new Set(rows.map((p) => p.owedBy))].join(L(", ", "، ")) : topNames(state, rows)} value={fr(add(rows))} chevron onClick={() => list(kind)} />)}</Box>
    </>}
    {income.length > 0 && <>
      <Sec>{L("Came in", "دخل")}</Sec>
      <Box><Item last title={KINDS.income()[0]} sub={topNames(state, income)} value={`+${fr(add(income))}`} tone="pos" chevron onClick={() => list("income")} /></Box>
    </>}
  </>;
  if (t.lux) return (
    <Screen band={{ look: "peach", seal: "days", sealArg: { n: nDays, done: lastDay }, right: <MonthSwitch k={k} setK={setK} />, name, amount: flexSpent,
      sub: limit > 0 ? L(`${cur} spent, limit ${fr(limit)}`, `${cur} مصروف، والليميت ${fr(limit)}`) : L(`${cur} spent, bills not counted`, `${cur} مصروف، من غير الالتزامات`),
      foot: limit > 0 ? <><Bar look="peach" h={6} parts={over > 0 ? [[(limit / flexSpent) * 100, POT_LOOKS.peach.ink], [(over / flexSpent) * 100, "#B5402F"]] : [[pct * 100, POT_LOOKS.peach.ink]]} />
        <Two look="peach" start={over > 0 ? L(`${fr(over)} over the limit`, `زيادة ${fr(over)} عن الليميت`) : L(`${fr(-over)} left`, `فاضل ${fr(-over)}`)} end={isNow ? L(`Day ${lastDay} of ${nDays}`, `يوم ${lastDay} من ${nDays}`) : ""} /></> : null }}>{body}</Screen>
  );
  return (
    <Screen>
      <Head title={name} sub={isNow ? `${monthLabel(k)} · ${L(`day ${lastDay} of ${nDays}`, `يوم ${lastDay} من ${nDays}`)}` : ""} right={<MonthSwitch k={k} setK={setK} />} />
      <Box className="p-4 mt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Spent", "اتصرف")}{limit > 0 ? ` · ${L("limit", "الليميت")} ${fr(limit)}` : ""}</div>
          {limit > 0 && <span className="text-[11.5px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: over > 0 ? t.red + "1F" : t.green + "1F", color: over > 0 ? t.red : t.green }}>{over > 0 ? L(`Over by ${fr(over)}`, `زيادة ${fr(over)}`) : L(`${fr(-over)} left`, `فاضل ${fr(-over)}`)}</span>}
        </div>
        <div className="mt-1"><BigNum value={flexSpent} cur={cur} /></div>
        {limit > 0 && <div className="mt-2.5 rounded-full overflow-hidden" style={{ height: 10, background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: over > 0 ? t.red : t.ink, transition: "width .6s" }} /></div>}
      </Box>
      {body}
    </Screen>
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

/* ================= Coming up ================= */
export function UpcomingScreen({ state, fxRates, onNav, onOpenOccurrence, onPayday }) {
  const t = useTheme();
  const items = useMemo(() => comingUp(state, fxRates, 45), [state, fxRates]);
  const today = todayISO();
  const byMonth = [];
  for (const u of items) { const mk = u.date.slice(0, 7); let g = byMonth.find((x) => x.k === mk); if (!g) byMonth.push((g = { k: mk, list: [] })); g.list.push(u); }
  const main = state.meta.currency;
  return (
    <Screen>
      <Head note title={L("Coming up", "الجاي")} sub={L("Everything that comes in or goes out in the next 45 days", "كل اللي داخل وخارج في الـ٤٥ يوم الجايين")} />
      {byMonth.length === 0 && <Box className="p-5 mt-4"><div className="text-[13px] text-center" style={{ color: t.textSoft }}>{L("Nothing due in the next 45 days.", "مفيش حاجة مستحقة في الـ٤٥ يوم الجايين.")}</div></Box>}
      {byMonth.map((g) => {
        const out = g.list.filter((u) => !u.income).reduce((s, u) => s + u.main, 0);
        const go = (u) => (u.kind === "salary" ? onPayday : u.kind === "recurring" || u.kind === "installment" || u.kind === "debt" ? () => onOpenOccurrence(u) : undefined);
        if (t.lux) return (
          <div key={g.k}>
            <Sec>{g.k === today.slice(0, 7) ? L("Rest of this month", "باقي الشهر ده") : monthLabel(g.k)}</Sec>
            <Box>{g.list.map((u, i) => {
              const d = daysBetween(today, u.date), tap = go(u), again = i > 0 && g.list[i - 1].date === u.date;
              return (
                <button key={i} disabled={!tap} onClick={tap} className="w-full flex items-center gap-2 text-start active:opacity-60" style={{ minHeight: 48, borderBottom: i === g.list.length - 1 ? "none" : `1px solid ${t.line}` }}>
                  <span className="shrink-0 text-[13px]" style={{ width: L(64, 80), color: t.textSoft }}>{again ? "" : d === 0 ? L("Today", "النهارده") : d === 1 ? L("Tomorrow", "بكرة") : fmtDate(u.date)}</span>
                  <span dir="auto" className="l-cut flex-1 min-w-0 text-[15px] font-semibold truncate">{u.kind === "salary" ? L("Salary (expected)", "المرتب (متوقع)") : u.name}</span>
                  <span className="shrink-0 text-[15px] font-semibold" style={{ color: u.income ? t.green : t.text }}><bdi dir="ltr">{u.income ? "+" : ""}{fr(u.amount)}{u.cur !== main && <span className="text-[12px] font-medium" style={{ color: t.textSoft }}> {u.cur}</span>}</bdi></span>
                </button>
              );
            })}</Box>
            {out > 0 && <div className="px-4"><Total label={L("Going out", "خارج")} value={fr(out)} cur={main} /></div>}
          </div>
        );
        return (
          <div key={g.k}>
            <Sec right={out > 0 ? `${L("Going out", "خارج")} ${fr(out)}` : ""}>{g.k === today.slice(0, 7) ? L("Rest of this month", "باقي الشهر ده") : monthLabel(g.k)}</Sec>
            <div className="mx-4 relative" style={{ paddingInlineStart: 18 }}>
              <div className="absolute top-2 bottom-2" style={{ insetInlineStart: 6, width: 2, background: t.line }} />
              {g.list.map((u, i) => {
                const d = daysBetween(today, u.date);
                const when = `${new Date(u.date + "T12:00:00").toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" })}${d === 0 ? " · " + L("today", "النهارده") : d === 1 ? " · " + L("tomorrow", "بكرة") : ""}`;
                const name = u.kind === "salary" ? L("Salary (expected)", "المرتب (متوقع)") : u.name;
                const tap = u.kind === "salary" ? onPayday : u.kind === "recurring" || u.kind === "installment" || u.kind === "debt" ? () => onOpenOccurrence(u) : undefined;
                return (
                  <div key={i} onClick={tap} className={`relative rounded-2xl px-3.5 py-2.5 mb-2 flex items-center justify-between gap-3 ${tap ? "cursor-pointer active:opacity-70" : ""}`} style={{ background: t.card, border: `1px solid ${t.cardBorder || t.line}` }}>
                    <span className="absolute rounded-full" style={{ insetInlineStart: -17, top: 16, width: 10, height: 10, background: u.income ? t.green : t.ink, border: `2px solid ${t.bg}` }} />
                    <div className="min-w-0"><div className="text-[13.5px] font-semibold truncate"><bdi>{name}</bdi></div><div className="text-[11.5px]" style={{ color: t.textSoft }}>{when}</div></div>
                    <div className="text-[13.5px] font-bold tabular-nums shrink-0" style={{ color: u.income ? t.green : t.text }}>{u.income ? "+" : ""}{fr(u.amount)}{u.cur !== main ? ` ${u.cur}` : ""}</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <Sec>{L("Plan ahead", "خطط لقدام")}</Sec>
      <Box>
        <Item icon={<NotebookPen size={17} color="#B7791F" />} bg="#E0A52622" title={L("My plans", "خططي")} sub={L("Write down what you’re thinking", "اكتب اللي بتفكر فيه")} onClick={() => onNav("plans")} />
        {onPayday && <Item icon={<CalendarRange size={17} color={t.green} />} bg={t.green + "1F"} title={L("Payday plan", "خطة المرتب")} sub={L("Split the salary when it lands", "قسّم المرتب لما ينزل")} onClick={onPayday} />}
        <Item icon={<Hourglass size={17} color={t.ink} />} bg={t.ink + "1A"} title={L("Freedom timeline", "الالتزامات لحد ما تخلص")} sub={L("When each commitment ends", "كل التزام بيخلص إمتى")} onClick={() => onNav("freedom")} />
        <Item last icon={<Repeat size={17} color="#B7791F" />} bg="#E0A52622" title={L("Recurring & bills", "المتكرر والفواتير")} sub={L("Everything that repeats", "كل اللي بيتكرر")} onClick={() => onNav("recurring")} />
      </Box>
    </Screen>
  );
}
