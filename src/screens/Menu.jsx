import { useMemo, useState, useEffect, useRef } from "react";
import {
  Search, Gem, Landmark, TrendingUp, ShieldCheck, Receipt, Moon, Home, Repeat, RefreshCw, Target, PieChart, CalendarRange, CalendarClock, Flag, HandCoins, Building2, ArrowLeftRight,
  Hourglass, SlidersHorizontal, GalleryVerticalEnd, GalleryHorizontalEnd, NotebookPen, FileText, ListChecks, Sparkles, Settings as SettingsIcon, FileUp, BarChart3, Tag, X, Mail, MessageSquareText,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { daysBetween, fmtNum, todayISO } from "../lib/utils";
import { placeOf, placesOf } from "../lib/places";
import { POT_LOOKS } from "../lib/pots";
import { Bar, Foot, Num, Seal, Two, WalletStack, cardBg, money } from "../components/Wallet";
import { Cells, Moons, NextUp } from "../components/HomeWallet";
import { houseMonth, sharedOwners } from "../components/Shared";
import { savedPlans } from "../lib/plans";
import { computeZakat, paidInfo, zakatConfig, zakatDate } from "../lib/zakat";
import { billsPlace, moneyPlace, spentPlace } from "../places/data";
import { PickBar, forgetOpen } from "../places/ideas";
import { accountValue } from "../lib/calculations";
import { salaryExpected } from "../lib/home";
import { L, WORDS, count, dateLocale } from "../lib/i18n";
import { Screen } from "../components/ui";
import { Item, Box, commas } from "./Hub";

/* The menu: a few places, each with everything about one thing inside it (see lib/places.js), and
   no figures. The search finds every screen by name, and your accounts, assets and categories.
   [id, name, icon, colour, name on the page itself when it's longer] */

const groups = (salary) => [
  [L("Money", "الفلوس"), [
    ["accounts", L("Accounts", "الحسابات"), Landmark, "#2E6FD8"],
    ["funds", L("Pots", "الصناديق"), GalleryVerticalEnd, "#17A67A"],
    ["investments", L("Investing", "الاستثمار"), TrendingUp, "#7C5CD6", L("Investments", "الاستثمارات")],
    ["wealth", L("Net worth", "صافي الثروة"), Gem, "#5B4BDB", L("Wealth", "الثروة")],
    ["assets", L("Assets", "الأصول"), Building2, "#B7791F"],
    ["emergency", L("Emergency", "الطوارئ"), ShieldCheck, "#0F8A63", L("Emergency fund", "محفظة الطوارئ")],
    ["debts", L("Debts", "الديون"), HandCoins, "#C2364F", L("Debts and installments", "الأقساط والديون")],
    ["zakat", L("Zakat", "الزكاة"), Moon, "#5B4BDB"],
  ]],
  [L("Spending", "المصروف"), [
    ["month", L("This month", "الشهر ده"), PieChart, "#E07A2F"],
    ["transactions", L("Activity", "المعاملات"), Receipt, "#2E6FD8"],
    ["household", L("Home money", "مصروف البيت"), Home, "#D9488B"],
    ["budgets", L("Budgets", "الميزانيات"), Target, "#E07A2F", L("Budgets and limit", "الميزانيات والليميت")],
    ["recurring", L("Bills", "الفواتير"), Repeat, "#B7791F", L("Recurring and bills", "المتكرر والفواتير")],
    ["subscriptions", L("Subscriptions", "الاشتراكات"), RefreshCw, "#7C5CD6"],
  ]],
  [L("Planning", "التخطيط"), [
    ["upcoming", L("Coming up", "الجاي"), CalendarClock, "#0E8F9A"],
    ["plans", L("My plans", "خططي"), NotebookPen, "#B7791F"],
    ...(salary ? [["payday", L("Payday", "المرتب"), CalendarRange, "#0F8A63", L("Payday plan", "خطة المرتب")]] : []),
    ["goals", L("Goals", "الأهداف"), Flag, "#0F8A63", L("Savings goals", "أهداف الادخار")],
    ["freedom", L("Pay-off dates", "نهاية الالتزامات"), Hourglass, "#5B4BDB", L("Freedom timeline", "الالتزامات لحد ما تخلص")],
    ["whatif", L("What if", "ماذا لو"), SlidersHorizontal, "#B7791F"],
    ["fx", L("Rates", "سعر الصرف"), ArrowLeftRight, "#2E6FD8", L("Rate watch, exchange rate", "سعر الصرف")],
  ]],
  [L("Reports", "التقارير"), [
    ["ask", L("Ask", "اسأل"), Sparkles, "#2E6FD8", L("Ask Mega Ledger", "اسأل Mega Ledger")],
    ["reports", L("Charts", "الرسوم"), BarChart3, "#5B4BDB", L("Reports", "التقارير")],
    ["report", L("Month PDF", "ريبورت PDF"), FileText, "#7C5CD6", L("Monthly report (PDF)", "الريبورت الشهري (PDF)")],
    ["letter", L("Friday letter", "جواب الجمعة"), Mail, "#B7791F"],
    ["wrapped", L("Recap", "ملخص الشهر"), GalleryHorizontalEnd, "#D9488B", L("Monthly recap", "ملخص الشهر")],
  ]],
  [L("Tools", "أدوات"), [
    ["match", L("Match balances", "طابق الأرصدة"), ListChecks, "#2E6FD8", L("Match my balances", "طابق الأرصدة")],
    ["bank", L("Bank messages", "رسايل البنك"), MessageSquareText, "#6B6E7E"],
    ["import", L("Import", "استيراد"), FileUp, "#6B6E7E", L("Import a statement", "استيراد كشف حساب")],
    ["settings", L("Settings", "الإعدادات"), SettingsIcon, "#6B6E7E"],
  ]],
];

/* What each place says about itself today, for the cards that carry a figure. */
function figuresOf(state, fx, shared) {
  const no = () => {}, m = moneyPlace(state, fx, no), s = spentPlace(state, fx, no), b = billsPlace(state, fx, no), out = {}, plans = savedPlans(state).length, left = (n) => (n === 0 ? L("today", "النهارده") : n === 1 ? L("tomorrow", "بكرة") : L(`in ${n} days`, `بعد ${count(n, "", WORDS.day)}`));
  out.money = [money(m.amount), L("In all", "في الإجمالي")];
  out.spent = [money(s.amount), s.limit > 0 ? (s.over > 0 ? L(`${money(s.over)} over the limit`, `زيادة ${money(s.over)} عن الليميت`) : L(`${money(-s.over)} left`, `فاضل ${money(-s.over)}`)) : L("Spent", "مصروف")];
  out.bills = [money(b.amount), b.when ? L(`${b.month}, first ${b.when}`, `${b.month}، أولهم ${b.when}`) : L("Nothing due", "مفيش حاجة مستحقة")];
  const who = sharedOwners(shared || { accounts: [], withMe: [] })[0]; if (who) out.home = [money(houseMonth(shared, who.id, todayISO().slice(0, 7)).balance), L(`Left, with \u2068${who.name}\u2069`, `فاضل مع \u2068${who.name}\u2069`)];
  const cfg = zakatConfig(state), Z = zakatDate(cfg); if (Z) { const paid = paidInfo(cfg, Z.hijriYear), n = daysBetween(todayISO(), Z.iso); out.zakat = [money(paid?.done ? 0 : Math.max(0, (paid?.total > 0 ? paid.due - paid.total : computeZakat(state, fx, cfg, Z.iso).zakat))), paid?.done ? L("Paid in full", "اتدفعت كلها") : n >= 0 ? L(`Due ${left(n)}`, `ميعادها ${left(n)}`) : L("Past due", "عدّى ميعادها")]; }
  out.plan = plans ? [String(plans), plans === 1 ? L("One you’re on", "خطة بتفكر فيها") : L("You’re thinking about", "خطط بتفكر فيها")] : [L("Blank page", "ورقة فاضية"), L("Think it through", "فكّر فيها براحتك"), true];
  return out;
}
/* TRIAL: the home page's own cards as the places, so no menu is needed. */
function HomeAsMenu({ state, fxRates, shared, onOpen }) {
  const t = useTheme(), no = () => {}, f = figuresOf(state, fxRates, shared), m = moneyPlace(state, fxRates, no), s = spentPlace(state, fxRates, no), b = billsPlace(state, fxRates, no), P = placesOf().filter((p) => p.id !== "settings"), today = todayISO();
  const cfg = zakatConfig(state), Z = zakatDate(cfg), days = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const body = {
    money: <Cells look="teal" items={m.groups.slice(0, 6).map((g) => ({ name: g.name, v: g.total }))} />,
    spent: <>{s.limit > 0 && <Bar look="peach" parts={s.over > 0 ? [[(s.limit / s.spent) * 100, POT_LOOKS.peach.ink], [(s.over / s.spent) * 100, "#B5402F"]] : [[(s.spent / s.limit) * 100, POT_LOOKS.peach.ink]]} />}{s.ends && <Two look="peach" start={s.ends[0]} end={s.ends[1]} />}</>,
    bills: <Cells look="blue" items={(b.groups[0]?.rows || []).slice(0, 6).map((r) => ({ name: r.title, v: r.main }))} />, home: <Foot top={0}>{f.home?.[1]}</Foot>, plan: <Foot top={0}>{f.plan[1]}</Foot>,
    zakat: Z && <Moons from={today} to={Z.iso} color="#26285C" />,
  };
  const cards = ["money", "spent", "bills", "home", "zakat", "plan"].map((id) => P.find((p) => p.id === id)).filter((p) => f[p.id] && !f[p.id][2]).map((p) => ({ id: p.id, nav: p.id, look: p.look, seal: p.seal, sealArg: p.seal === "days" ? { n: days, done: Number(today.slice(8, 10)) } : undefined, name: p.name, amount: Number(String(f[p.id]?.[0] || 0).replace(/[^0-9.]/g, "")) * (/^[−-]/.test(f[p.id]?.[0] || "") ? -1 : 1), stat: p.id === "money" ? "" : f[p.id]?.[1], sub: p.id === "money" ? m.sub : p.id === "spent" ? s.sub : p.id === "bills" ? b.sub : f[p.id]?.[1] || "", body: body[p.id] }));
  const icon = (I, label, on) => <button onClick={on} aria-label={label} className="flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44 }}><I size={22} strokeWidth={1.7} /></button>;
  return <div data-no-tr>
    <div className="px-5 pt-1 flex items-center justify-between gap-2" style={{ minHeight: 60 }}><h1 className="truncate" style={{ fontSize: 21, lineHeight: "28px" }}>{new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })}</h1><span className="flex shrink-0" style={{ marginInlineEnd: -12 }}>{icon(Search, L("Search", "دوّر"), no)}{icon(SettingsIcon, L("Settings", "الإعدادات"), () => onOpen("settings"))}</span></div>
    <div className="px-3.5 mt-2.5"><WalletStack cards={cards} onOpen={(id) => { const p = P.find((x) => x.id === id); onOpen(p.open[0], { ...p.open[1], name: p.name }); }} /></div>
    <div className="px-4 mt-6"><NextUp state={state} fxRates={fxRates} rows={3} onOpen={no} onPayday={no} onAll={() => onOpen("upcoming")} /></div>
    <div style={{ color: t.textSoft, fontSize: 13, lineHeight: "20px", textAlign: "center", padding: "18px 30px 60px" }}>{L("In this idea the last button at the bottom isn’t a menu any more.", "في الفكرة دي آخر زرار تحت مابيبقاش قائمة.")}</div>
  </div>;
}
function Places({ state, fxRates, shared, onOpen, look }) {
  const day = Number(todayISO().slice(8, 10)), fig = useMemo(() => (look === 2 ? figuresOf(state, fxRates, shared) : {}), [state, fxRates, shared, look]);
  return <><div data-no-tr className="grid grid-cols-2 px-4 mt-4" style={{ gap: 11 }}>{placesOf().map((p) => { const k = POT_LOOKS[p.look], wide = p.id === "settings", f = fig[p.id], seal = <Seal kind={p.seal} arg={p.seal === "days" ? { n: 31, done: day } : undefined} color={k.line} size={wide ? 48 : f ? 50 : 60} />; return (
    <button key={p.id} data-id={p.id} onClick={() => onOpen(p.open[0], { ...p.open[1], name: p.name })} className={`relative text-start flex active:opacity-80 ${wide ? "col-span-2 items-center gap-4" : "flex-col justify-between"}`} style={{ minHeight: wide ? 76 : 152, padding: wide ? "12px 16px" : 15, borderRadius: 20, background: cardBg(p.look), color: k.ink, boxShadow: "inset 0 1px 0 rgba(255,255,255,.75)" }}>
      {f ? <><span className="flex items-start justify-between w-full" style={{ gap: 8 }}><span className="text-[16px] font-semibold min-w-0" style={{ lineHeight: "22px" }}>{p.name}</span><span className="shrink-0" style={{ margin: "-4px -4px 0 0" }}>{seal}</span></span>
        <span className="block w-full min-w-0"><span className="block truncate" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: f[2] ? 19 : 25, lineHeight: "32px", letterSpacing: f[2] ? 0 : -0.6 }}>{f[2] ? f[0] : <Num>{f[0]}</Num>}</span><span className="block truncate text-[12.5px]" style={{ lineHeight: "17px", color: k.sub }}>{f[1]}</span></span></>
      : <><span className="block">{seal}</span>
        <span className="block min-w-0"><span className="block text-[16.5px] font-semibold" style={{ lineHeight: "22px" }}>{p.name}</span><span className="block text-[12.5px]" style={{ lineHeight: "17px", marginTop: 2, color: k.sub }}>{p.about}</span></span></>}
    </button>); })}</div>
  </>;
}

export default function MenuScreen({ state, fxRates, shared, onOpen, focus }) {
  const t = useTheme();
  const [q, setQ] = useState(""), [look, setLook] = useState(window.__menuLook || 1);
  const ref = useRef(null);
  useEffect(() => { if (focus) setTimeout(() => ref.current?.focus(), 250); }, [focus]);
  useEffect(forgetOpen, []);
  const G = groups(salaryExpected(state)), P = placesOf();
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    const out = [];
    for (const [g, items] of G) for (const [id, name, I, c, full] of items) if (`${name} ${full || ""}`.toLowerCase().includes(s)) out.push({ key: "s" + id, title: full || name, sub: P.find((x) => x.id === placeOf(id))?.name || g, icon: <I size={17} color={c} />, bg: c + "1C", go: () => onOpen(id) });
    for (const a of state.accounts.filter((x) => x.status === "active")) if (a.name.toLowerCase().includes(s))
      out.push({ key: "a" + a.id, title: a.name, sub: L("Account", "حساب") + " · " + fmtNum(Math.round(accountValue(state, a.id))) + (a.currency && a.currency !== state.meta.currency ? " " + a.currency : ""), icon: <Landmark size={17} color="#2E6FD8" />, bg: "#2E6FD81C", go: () => onOpen("account", { id: a.id, name: a.name }) });
    for (const a of state.assets || []) if (a.name.toLowerCase().includes(s))
      out.push({ key: "x" + a.id, title: a.name, sub: L("Asset", "أصل") + " · " + fmtNum(Math.round(a.currentValue || 0)), icon: <Gem size={17} color="#B7791F" />, bg: "#E0A52622", go: () => onOpen("asset", { id: a.id, name: a.name }) });
    for (const c of state.categories.filter((x) => x.type !== "income")) if (c.name.toLowerCase().includes(s)) {
      const p = c.parentId ? state.categories.find((x) => x.id === c.parentId) : null;
      out.push({ key: "c" + c.id, title: c.name, sub: L("Category", "كاتيجوري") + (p ? " · " + p.name : ""), icon: <Tag size={16} color="#E07A2F" />, bg: "#E07A2F1C", go: () => onOpen("category", { id: c.id, name: c.name }) });
    }
    // no screen by that name, or it reads like a question: hand it to Ask
    const ask = { key: "ask", title: L(`Ask: ${q.trim()}`, `اسأل: ${q.trim()}`), sub: L("Answered from your own numbers", "الإجابة من أرقامك"), icon: <Sparkles size={17} color="#2E6FD8" />, bg: "#2E6FD81C", go: () => onOpen("ask", { q: q.trim() }) };
    return /[?؟]|\s\S+\s/.test(s) ? [ask, ...out.slice(0, 30)] : [...out.slice(0, 30), ask];
  }, [q, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = !!window.__trial && <PickBar list={[[1, "كروت", "أ"], [2, "بأرقام", "ب"], [3, "من غير قائمة", "ج"]]} at={look} onPick={(n) => { window.__menuLook = n; setLook(n); window.scrollTo(0, 0); }} all />;
  if (t.lux && look === 3) return <Screen><HomeAsMenu state={state} fxRates={fxRates} shared={shared} onOpen={onOpen} />{pick}</Screen>;
  if (t.lux) return (
    <Screen>{pick}
      <div className="l-head px-4" data-no-tr><h1 className="l-title">{L("Menu", "القائمة")}</h1></div>
      <div className="l-field mx-4 mt-3 flex items-center gap-3" style={{ height: 50 }}>
        <Search size={21} color={t.textSoft} />
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("Search, or ask about your money", "دوّر، أو اسأل عن فلوسك")} className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" style={{ color: t.text }} />
        {q && <button onClick={() => setQ("")} aria-label={L("Clear", "امسح")} className="flex items-center justify-center" style={{ width: 44, height: 44, marginInlineEnd: -12 }}><X size={20} color={t.textSoft} /></button>}
      </div>
      {hits ? (
        <div className="px-4 mt-2" data-no-tr>
          {hits.map((h, i) => (
            <button key={h.key} onClick={h.go} className="w-full flex items-center justify-between gap-4 text-start active:opacity-60" style={{ minHeight: 52, borderBottom: i === hits.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <span className="text-[15.5px] truncate"><bdi>{h.title}</bdi></span><span className="shrink-0 text-[13px]" style={{ color: t.textSoft }}>{commas(h.sub, true)}</span>
            </button>
          ))}
        </div>
      ) : <Places state={state} fxRates={fxRates} shared={shared} onOpen={onOpen} look={look} />}
    </Screen>
  );
  return (
    <Screen>
      <div className="px-4 pt-6"><div className="text-[22px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{L("Menu", "القائمة")}</div>
        <div className="text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{L("Everything, by what it’s about", "كل حاجة حسب موضوعها")}</div></div>
      <div className="mx-4 mt-3 flex items-center gap-2 rounded-2xl px-3.5" style={{ height: 46, background: t.card, border: `1.5px solid ${q ? t.ink : t.line}` }}>
        <Search size={17} color={t.textSoft} />
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("Search, or ask about your money…", "دوّر، أو اسأل عن فلوسك…")}
          className="flex-1 min-w-0 bg-transparent outline-none text-[15px]" style={{ color: t.text }} />
        {q && <button onClick={() => setQ("")} aria-label="Clear" className="p-1"><X size={16} color={t.textSoft} /></button>}
      </div>
      {hits ? (
        <Box className="mt-3">
          {hits.length ? hits.map((h, i) => <Item key={h.key} last={i === hits.length - 1} icon={h.icon} bg={h.bg} title={h.title} sub={h.sub} onClick={h.go} />)
            : <div className="p-5 text-[13px] text-center" style={{ color: t.textSoft }}>{L("Nothing found", "مفيش نتايج")}</div>}
        </Box>
      ) : <Places state={state} fxRates={fxRates} shared={shared} onOpen={onOpen} look={look} />}
    </Screen>
  );
}
