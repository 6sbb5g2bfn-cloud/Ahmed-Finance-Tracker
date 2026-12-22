import { useMemo, useState, useEffect, useRef } from "react";
import {
  Search, Gem, Landmark, TrendingUp, ShieldCheck, Receipt, Moon, Home, Repeat, RefreshCw, Target, PieChart, CalendarRange, CalendarClock, Flag, HandCoins, Building2, ArrowLeftRight,
  Hourglass, SlidersHorizontal, GalleryVerticalEnd, GalleryHorizontalEnd, NotebookPen, FileText, ListChecks, Sparkles, Settings as SettingsIcon, FileUp, BarChart3, Tag, X, Mail, MessageSquareText,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { accountValue } from "../lib/calculations";
import { salaryExpected } from "../lib/home";
import { L } from "../lib/i18n";
import { Screen } from "../components/ui";
import { Item, Box, Sec, commas } from "./Hub";

/* Every screen in one place, laid out like a phone's own home screen: an icon and a short
   name each, no figures. The search also finds your accounts, assets and categories.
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

export default function MenuScreen({ state, onOpen, focus }) {
  const t = useTheme();
  const [q, setQ] = useState("");
  const ref = useRef(null);
  useEffect(() => { if (focus) setTimeout(() => ref.current?.focus(), 250); }, [focus]);
  const G = groups(salaryExpected(state));
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    const out = [];
    for (const [g, items] of G) for (const [id, name, I, c, full] of items) if (`${name} ${full || ""}`.toLowerCase().includes(s)) out.push({ key: "s" + id, title: full || name, sub: g, icon: <I size={17} color={c} />, bg: c + "1C", go: () => onOpen(id) });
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

  if (t.lux) return (
    <Screen>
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
      ) : G.map(([g, items]) => (
        <section key={g} className="px-4 mt-6" data-no-tr>
          <h2 className="text-[14px] mb-3" style={{ color: t.textSoft }}>{g}</h2>
          <div className="grid grid-cols-4" style={{ gap: "16px 6px" }}>
            {items.map(([id, name, I]) => (
              <button key={id} data-id={id} onClick={() => onOpen(id)} className="flex flex-col items-center active:opacity-60" style={{ gap: 7 }}>
                <span className="l-tile flex items-center justify-center" style={{ color: t.dark ? t.text : t.ink }}><I size={25} /></span>
                <span className="text-[12px] text-center" style={{ lineHeight: "15px" }}>{name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </Screen>
  );
  return (
    <Screen>
      <div className="px-4 pt-6"><div className="text-[22px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{L("Menu", "القائمة")}</div>
        <div className="text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{L("Every screen in one place", "كل الشاشات في مكان واحد")}</div></div>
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
      ) : G.map(([g, items]) => (
        <div key={g}>
          <Sec>{g}</Sec>
          <Box>{items.map(([id, name, I, c], i) => <Item key={id} last={i === items.length - 1} icon={<I size={17} color={c} />} bg={c + "1C"} title={name} onClick={() => onOpen(id)} />)}</Box>
        </div>
      ))}
    </Screen>
  );
}
