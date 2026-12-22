import { useMemo, useState, useEffect, useRef } from "react";
import {
  Search, Gem, Landmark, TrendingUp, ShieldCheck, Receipt, Moon, Users, Repeat, Target, PieChart, CalendarRange, CalendarClock,
  Hourglass, SlidersHorizontal, GalleryVerticalEnd, NotebookPen, FileText, Sparkles, Trophy, Settings as SettingsIcon, FileUp, BarChart3, Wallet, Tag, X,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { accountValue } from "../lib/calculations";
import { salaryExpected } from "../lib/home";
import { L } from "../lib/i18n";
import { Screen } from "../components/ui";
import { Item, Box, Sec } from "./Hub";

/* Every screen in one place, grouped, with a search that also finds your
   accounts, assets and categories. Replaces the old "More" list. */

const groups = (salary) => [
  [L("Money", "الفلوس"), [
    ["funds", L("Pots", "الصناديق"), GalleryVerticalEnd, "#17A67A"],
    ["wealth", L("Wealth", "الثروة"), Gem, "#5B4BDB"],
    ["accounts", L("Accounts", "الحسابات"), Landmark, "#2E6FD8"],
    ["assets", L("Assets", "الأصول"), Wallet, "#B7791F"],
    ["investments", L("Investments", "الاستثمارات"), TrendingUp, "#7C5CD6"],
    ["emergency", L("Emergency fund", "محفظة الطوارئ"), ShieldCheck, "#0F8A63"],
    ["debts", L("Debts & installments", "الأقساط والديون"), Receipt, "#C2364F"],
    ["zakat", L("Zakat", "الزكاة"), Moon, "#5B4BDB"],
  ]],
  [L("Spending", "المصروف"), [
    ["transactions", L("Activity", "المعاملات"), BarChart3, "#2E6FD8"],
    ["month", L("This month", "الشهر ده"), PieChart, "#E07A2F"],
    ["budgets", L("Budgets & limit", "الميزانيات والليميت"), Target, "#E07A2F"],
    ["household", L("Home money", "مصروف البيت"), Users, "#D9488B"],
    ["recurring", L("Recurring & bills", "المتكرر والفواتير"), Repeat, "#B7791F"],
    ["subscriptions", L("Subscriptions", "الاشتراكات"), Repeat, "#7C5CD6"],
  ]],
  [L("Plan", "التخطيط"), [
    ["plans", L("My plans", "خططي"), NotebookPen, "#B7791F"],
    ["upcoming", L("Coming up", "الجاي"), CalendarClock, "#0E8F9A"],
    ...(salary ? [["payday", L("Payday plan", "خطة المرتب"), CalendarRange, "#0F8A63"]] : []),
    ["freedom", L("Freedom timeline", "الالتزامات لحد ما تخلص"), Hourglass, "#5B4BDB"],
    ["goals", L("Savings goals", "أهداف الادخار"), Target, "#0F8A63"],
    ["whatif", L("What if…", "ماذا لو…"), SlidersHorizontal, "#B7791F"],
    ["fx", L("Rate watch", "سعر الصرف"), TrendingUp, "#2E6FD8"],
  ]],
  [L("Insights", "التقارير"), [
    ["ask", L("Ask Mega Ledger", "اسأل Mega Ledger"), Sparkles, "#2E6FD8"],
    ["reports", L("Reports", "التقارير"), BarChart3, "#5B4BDB"],
    ["report", L("Monthly report (PDF)", "الريبورت الشهري (PDF)"), FileText, "#7C5CD6"],
    ["wrapped", L("Monthly recap", "ملخص الشهر"), Sparkles, "#D9488B"],
    ["achievements", L("Achievements", "الإنجازات"), Trophy, "#B7791F"],
  ]],
  [L("App", "الأبلكيشن"), [
    ["settings", L("Settings", "الإعدادات"), SettingsIcon, "#6B6E7E"],
    ["import", L("Import a statement", "استيراد كشف حساب"), FileUp, "#6B6E7E"],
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
    for (const [g, items] of G) for (const [id, name, I, c] of items) if (name.toLowerCase().includes(s)) out.push({ key: "s" + id, title: name, sub: g, icon: <I size={17} color={c} />, bg: c + "1C", go: () => onOpen(id) });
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
