import { useMemo, useState } from "react";
import { ChevronRight, ChevronLeft, Landmark, Gem, TrendingUp, ShieldCheck, Receipt, Moon, Hourglass, Repeat, CalendarRange, NotebookPen } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, thisMonthKey, addMonthsISO, daysBetween } from "../lib/utils";
import {
  totalBalance, totalAssetsValue, totalOwed, investAccountsList, investValueTotal, investPutInTotal, accountValue, accountBalance,
  categorySpend, categorySaved, monthIncome, txInMonth, txAmountConverted,
} from "../lib/calculations";
import { rollUp, categoryHue, categoryPath, childrenOf } from "../lib/categories";
import { splitSpending, dailySpending } from "../lib/flow";
import { isEmergencyConfigured, fundGoal } from "../lib/emergency";
import { zakatConfig, zakatDate, zakatOn } from "../lib/zakat";
import { comingUp } from "../lib/plan";
import { L, dateLocale } from "../lib/i18n";
import { Screen, CategoryIcon } from "../components/ui";
import { Bar, Two, money } from "../components/Wallet";
import { IconBtn, Strip, Total } from "../components/Ledger";

/* "Tap to go deeper": every page here opens from a number somewhere else and
   leads on to more detail. Same layout everywhere: big number → picture → list. */

const fr = (n) => fmtNum(Math.abs(n) >= 100 ? Math.round(n) : n);
const sum = (m) => Object.values(m).reduce((s, v) => s + v, 0);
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
export function Item({ icon, bg, title, sub, value, valueSub, tone, onClick, last }) {
  const t = useTheme();
  const color = tone === "pos" ? t.green : tone === "neg" ? t.red : t.text;
  if (t.lux) return (
    <div onClick={onClick} data-grow={onClick ? "" : undefined} className={`flex items-center justify-between gap-4 ${onClick ? "cursor-pointer active:opacity-60" : ""}`} style={{ minHeight: 54, padding: "11px 0", borderBottom: last ? "none" : `1px solid ${t.line}` }}>
      <div className="min-w-0">
        <div dir="auto" className="l-cut text-[15px] font-semibold truncate">{title}</div>
        {sub && <div dir="auto" className="l-cut text-[12.5px] truncate mt-0.5" style={{ color: t.textSoft }}>{commas(sub, true)}</div>}
      </div>
      {value != null ? (
        <div className="text-end shrink-0">
          <div className="text-[15px] font-semibold" style={{ color }}>{value}</div>
          {valueSub && <div className="text-[12px]" style={{ color: t.textSoft }}>{valueSub}</div>}
        </div>
      ) : onClick && <ChevronRight size={18} color={t.textFaint} className="shrink-0" />}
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
export function MonthScreen({ state, fxRates, onNav, initialKey }) {
  const t = useTheme();
  const [k, setK] = useState(initialKey || thisMonthKey());
  const cur = state.meta.currency;
  const { fixed, flex, limit } = useMemo(() => splitSpending(state, k, fxRates), [state, k, fxRates]);
  const flexSpent = sum(flex), fixedSpent = sum(fixed);
  const saved = useMemo(() => sum(categorySaved(state, k, fxRates)), [state, k, fxRates]);
  const income = useMemo(() => monthIncome(state, k, fxRates), [state, k, fxRates]);
  const days = useMemo(() => dailySpending(state, k, fxRates), [state, k, fxRates]);
  const [y, m] = k.split("-").map(Number);
  const nDays = new Date(y, m, 0).getDate();
  const isNow = k === thisMonthKey();
  const lastDay = isNow ? Number(todayISO().slice(8, 10)) : nDays;
  const bars = Array.from({ length: nDays }, (_, i) => days[i + 1]?.total || 0);
  const maxBar = Math.max(1, ...bars);
  const groups = useMemo(() => Object.entries(rollUp(state.categories, categorySpend(state, k, fxRates))).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]), [state, k, fxRates]);
  const allSpent = groups.reduce((s, [, v]) => s + v, 0);
  const over = limit > 0 ? flexSpent - limit : 0;
  const pct = limit > 0 ? Math.min(1, flexSpent / limit) : 0;
  const W = 320, H = 70, bw = W / nDays;
  if (t.lux) return (
    <Screen band={{ look: "peach", seal: "days", sealArg: { n: nDays, done: lastDay }, right: <MonthSwitch k={k} setK={setK} />, name: isNow ? L("This month", "الشهر ده") : monthLabel(k), amount: flexSpent,
      sub: limit > 0 ? L(`${cur} spent, limit ${fr(limit)}`, `${cur} مصروف، والليميت ${fr(limit)}`) : L(`${cur} spent, bills not counted`, `${cur} مصروف، من غير الالتزامات`),
      foot: limit > 0 ? <><Bar look="peach" h={6} parts={over > 0 ? [[(limit / flexSpent) * 100, "#5A2413"], [(over / flexSpent) * 100, "#C2402F"]] : [[pct * 100, "#5A2413"]]} />
        <Two look="peach" start={over > 0 ? L(`${fr(over)} over the limit`, `زيادة ${fr(over)} عن الليميت`) : L(`${fr(-over)} left`, `فاضل ${fr(-over)}`)} end={isNow ? L(`Day ${lastDay} of ${nDays}`, `يوم ${lastDay} من ${nDays}`) : ""} /></> : null }}>
      <div className="px-4 mt-6"><Strip items={[
        { label: L("Fixed bills", "الالتزامات الثابتة"), value: fr(fixedSpent), onClick: () => onNav("recurring") },
        { label: L("Savings and installments", "ادخار وأقساط"), value: fr(saved) },
        { label: L("Income", "الدخل"), value: fr(income), onClick: () => onNav("transactions") }]} /></div>
      <Sec>{L("Day by day", "يوم بيوم")}</Sec>
      <div className="px-4" style={{ paddingTop: 6 }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H + 14} preserveAspectRatio="none" style={{ display: "block", borderBottom: `1px solid ${t.lineStrong}`, transform: document.documentElement.dir === "rtl" ? "scaleX(-1)" : "none" }}>
          {bars.map((v, i) => v > 0 && <rect key={i} x={i * bw + 2.5} y={H - Math.max(2, (v / maxBar) * (H - 4))} width={Math.max(1, bw - 5)} height={Math.max(2, (v / maxBar) * (H - 4))} fill="#B4694D" />)}
        </svg>
        <div className="flex justify-between text-[12px] mt-1.5" style={{ color: t.textFaint }}><span>1</span><span>{Math.ceil(nDays / 2)}</span><span>{nDays}</span></div>
      </div>
      <Sec>{L("Where it went", "راحت فين")}</Sec>
      <Box>
        {groups.length ? groups.map(([id, v], i) => {
          const c = state.categories.find((x) => x.id === id), hue = categoryHue(state.categories, id);
          return (
            <button key={id} onClick={() => onNav("category", { id, key: k, name: c?.name || "Other" })} className="w-full flex items-center gap-3 text-start active:opacity-60" style={{ minHeight: 60, borderBottom: i === groups.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <span className="shrink-0" style={{ width: 24 }}><CategoryIcon category={c} color={hue} size={20} /></span>
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold truncate"><bdi>{c?.name || L("Other", "أخرى")}</bdi></span>
                <span className="block mt-1.5" style={{ height: 3, width: `${Math.max(2, (v / groups[0][1]) * 100)}%`, background: hue }} /></span>
              <span className="text-end shrink-0" style={{ minWidth: 72 }}><span className="block text-[15px] font-semibold">{fr(v)}</span><span className="block text-[12px]" style={{ color: t.textSoft }}>{Math.round((v / Math.max(1, allSpent)) * 100)}%</span></span>
            </button>
          );
        }) : <div className="py-4 text-[14px]" style={{ color: t.textSoft }}>{L("Nothing spent yet this month.", "مفيش مصاريف لسه الشهر ده.")}</div>}
      </Box>
      {groups.length > 0 && <div className="px-4"><Total value={fr(allSpent)} cur={cur} /></div>}
    </Screen>
  );
  return (
    <Screen>
      <Head title={isNow ? L("This month", "الشهر ده") : monthLabel(k)} sub={isNow ? `${monthLabel(k)} · ${L(`day ${lastDay} of ${nDays}`, `يوم ${lastDay} من ${nDays}`)}` : ""} right={<MonthSwitch k={k} setK={setK} />} />
      <Box className="p-4 mt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Flexible spending", "المصروف المرن")}{limit > 0 ? ` · ${L("limit", "الليميت")} ${fr(limit)}` : ""}</div>
          {limit > 0 && <span className="text-[11.5px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: over > 0 ? t.red + "1F" : t.green + "1F", color: over > 0 ? t.red : t.green }}>{over > 0 ? L(`Over by ${fr(over)}`, `زيادة ${fr(over)}`) : L(`${fr(-over)} left`, `فاضل ${fr(-over)}`)}</span>}
        </div>
        <div className="mt-1"><BigNum value={flexSpent} cur={cur} /></div>
        {limit > 0 && <div className="mt-2.5 rounded-full overflow-hidden" style={{ height: 10, background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: over > 0 ? t.red : t.ink, transition: "width .6s" }} /></div>}
        <div className="grid grid-cols-3 gap-2 mt-3">
          {[[L("Fixed bills", "الالتزامات الثابتة"), fixedSpent, () => onNav("recurring")], [L("Savings & installments", "ادخار وأقساط"), saved, null], [L("Income", "الدخل"), income, () => onNav("transactions")]].map(([lb, v, go], i) => (
            <button key={i} onClick={go || undefined} className="rounded-xl p-2.5 text-start" style={{ background: t.bgAlt, cursor: go ? "pointer" : "default" }}>
              <div className="text-[11px] leading-tight" style={{ color: t.textSoft }}>{lb}</div>
              <div className="text-[14px] font-bold tabular-nums mt-0.5">{fr(v)}</div>
            </button>
          ))}
        </div>
      </Box>

      <Box className="p-4 mt-3">
        <div className="text-[12.5px] mb-2" style={{ color: t.textSoft }}>{L("Day by day", "يوم بيوم")}</div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" style={{ transform: document.documentElement.dir === "rtl" ? "scaleX(-1)" : "none" }}>
          {bars.map((v, i) => { const h = v ? Math.max(3, (v / maxBar) * (H - 4)) : 2; return <rect key={i} x={i * bw + 1.5} y={H - h} width={Math.max(1, bw - 3)} height={h} rx="2.5" fill={i + 1 > lastDay ? t.line : "#F08A4B"} opacity={v ? 0.92 : 0.35} />; })}
        </svg>
        <div className="flex justify-between text-[10.5px] mt-1" style={{ color: t.textFaint }}><span>1</span><span>{Math.ceil(nDays / 2)}</span><span>{nDays}</span></div>
      </Box>

      <Sec right={fr(allSpent)}>{L("Where it went", "راحت فين")}</Sec>
      <Box>
        {groups.length ? groups.map(([id, v], i) => {
          const c = state.categories.find((x) => x.id === id);
          const hue = categoryHue(state.categories, id);
          return (
            <div key={id} onClick={() => onNav("category", { id, key: k, name: c?.name || "Other" })} className="flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-60" style={{ borderBottom: i === groups.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <span className="shrink-0 rounded-xl flex items-center justify-center" style={{ width: 34, height: 34, background: hue + "22" }}><CategoryIcon category={c} color={hue} size={16} /></span>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold truncate"><bdi>{c?.name || L("Other", "أخرى")}</bdi></div>
                <div className="mt-1.5 rounded-full overflow-hidden" style={{ height: 6, background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${(v / groups[0][1]) * 100}%`, background: hue }} /></div>
              </div>
              <div className="text-end shrink-0"><div className="text-[14px] font-bold tabular-nums">{fr(v)}</div><div className="text-[11px]" style={{ color: t.textSoft }}>{Math.round((v / Math.max(1, allSpent)) * 100)}%</div></div>
              <ChevronRight size={16} color={t.textFaint} className="shrink-0" />
            </div>
          );
        }) : <div className="p-5 text-[13px] text-center" style={{ color: t.textSoft }}>{L("Nothing spent yet this month.", "مفيش مصاريف لسه الشهر ده.")}</div>}
      </Box>
    </Screen>
  );
}

/* ================= One category ================= */
export function CategoryScreen({ state, fxRates, params, onOpenTx }) {
  const t = useTheme();
  const [k, setK] = useState(params.key || thisMonthKey());
  const cat = state.categories.find((c) => c.id === params.id);
  const kids = childrenOf(state.categories, params.id);
  const ids = new Set([params.id, ...kids.map((c) => c.id)]);
  const pick = (key) => txInMonth(state, key).filter((x) => x.type === "expense" && ids.has(x.categoryId));
  const txs = pick(k).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || "")));
  const tot = txs.reduce((s, x) => s + txAmountConverted(state, x, fxRates), 0);
  const prev = pick(shiftKey(k, -1)).reduce((s, x) => s + txAmountConverted(state, x, fxRates), 0);
  const bySub = kids.map((c) => [c, txs.filter((x) => x.categoryId === c.id).reduce((s, x) => s + txAmountConverted(state, x, fxRates), 0)]).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
  const hue = categoryHue(state.categories, params.id);
  if (t.lux) {
    const [y, m] = k.split("-").map(Number), n = new Date(y, m, 0).getDate(), cur = state.meta.currency;
    return (
      <Screen band={{ look: "peach", seal: "days", sealArg: { n, done: k === thisMonthKey() ? Number(todayISO().slice(8, 10)) : n }, right: <MonthSwitch k={k} setK={setK} />, name: cat?.name || params.name || L("Category", "الكاتيجوري"), amount: tot,
        sub: L(`${cur} in ${monthLabel(k)}`, `${cur} في ${monthLabel(k)}`), foot: prev > 0 ? L(`${fr(prev)} the month before, ${tot >= prev ? "up" : "down"} ${Math.round(Math.abs(tot / prev - 1) * 100)}%`, `الشهر اللي قبله ${fr(prev)}، ${tot >= prev ? "زاد" : "قلّ"} ${Math.round(Math.abs(tot / prev - 1) * 100)}%`) : null }}>
        {bySub.length > 0 && <>
          <Sec>{L("Inside it", "جواها")}</Sec>
          <Box>{bySub.map(([c, v], i) => <Item key={c.id} last={i === bySub.length - 1} title={c.name} value={fr(v)} valueSub={`${Math.round((v / Math.max(1, tot)) * 100)}%`} />)}</Box>
        </>}
        <Sec>{L("Payments", "المدفوعات")}</Sec>
        <Box>
          {txs.length ? txs.map((x, i) => {
            const acc = state.accounts.find((a) => a.id === x.accountId), c = acc?.currency || cur;
            return <Item key={x.id} last={i === txs.length - 1} title={x.notes || categoryPath(state.categories, x.categoryId)} sub={[fmtDate(x.date), acc?.name, x.notes && categoryPath(state.categories, x.categoryId)].filter(Boolean).join(L(", ", "، "))} value={fr(x.amount)} valueSub={c !== cur ? c : ""} onClick={() => onOpenTx(x)} />;
          }) : <div className="py-4 text-[14px]" style={{ color: t.textSoft }}>{L("No payments in this month.", "مفيش مدفوعات في الشهر ده.")}</div>}
        </Box>
        {txs.length > 1 && <div className="px-4"><Total value={fr(tot)} cur={cur} /></div>}
      </Screen>
    );
  }
  return (
    <Screen>
      <Head title={cat?.name || params.name || L("Category", "الكاتيجوري")} sub={monthLabel(k)} right={<MonthSwitch k={k} setK={setK} />} />
      <Box className="p-4 mt-4">
        <div className="text-[12.5px]" style={{ color: t.textSoft }}>{L("Spent", "اتصرف")}</div>
        <BigNum value={tot} cur={state.meta.currency} />
        <div className="text-[12.5px] mt-1" style={{ color: t.textSoft }}>{L("Last month", "الشهر اللي فات")} {fr(prev)}{prev > 0 ? ` · ${tot >= prev ? "▲" : "▼"} ${Math.round(Math.abs(tot / prev - 1) * 100)}%` : ""}</div>
      </Box>
      {bySub.length > 0 && <>
        <Sec>{L("Inside it", "جواها")}</Sec>
        <Box>{bySub.map(([c, v], i) => <Item key={c.id} last={i === bySub.length - 1} icon={<CategoryIcon category={c} color={hue} size={15} />} bg={hue + "22"} title={c.name} value={fr(v)} valueSub={`${Math.round((v / Math.max(1, tot)) * 100)}%`} />)}</Box>
      </>}
      <Sec right={txs.length ? String(txs.length) : ""}>{L("Payments", "المدفوعات")}</Sec>
      <Box>
        {txs.length ? txs.map((x, i) => {
          const acc = state.accounts.find((a) => a.id === x.accountId);
          const c = acc?.currency || state.meta.currency;
          return <Item key={x.id} last={i === txs.length - 1} title={x.notes || categoryPath(state.categories, x.categoryId)} sub={`${fmtDate(x.date)} · ${acc?.name || ""}${x.notes ? " · " + categoryPath(state.categories, x.categoryId) : ""}`}
            value={fr(x.amount)} valueSub={c !== state.meta.currency ? c : ""} onClick={() => onOpenTx(x)} />;
        }) : <div className="p-5 text-[13px] text-center" style={{ color: t.textSoft }}>{L("No payments in this month.", "مفيش مدفوعات في الشهر ده.")}</div>}
      </Box>
    </Screen>
  );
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
