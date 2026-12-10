import { useMemo, useRef, useState, useEffect } from "react";
import {
  Settings as SettingsIcon, Eye, EyeOff, Flame, ScanLine, Plus, ArrowLeftRight, ChevronRight, CalendarClock,
  AlertTriangle, CreditCard, TrendingUp, SlidersHorizontal, ChevronUp, ChevronDown, Moon, ShieldCheck,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { categoryHue, categoryPath } from "../lib/categories";
import { fmtNum, fmtDate, todayISO, daysBetween } from "../lib/utils";
import { totalBalance, totalAssetsValue, accountBalance, frequentTransactions, upcomingPayments } from "../lib/calculations";
import { Screen, Card, CategoryIcon, CountUp, Sheet } from "../components/ui";
import { streaks } from "../lib/achievements";
import { monthCard, topGroups, homeAlerts, homeLayout, HOME_SECTIONS } from "../lib/home";
import { emergencyConfig, isEmergencyConfigured, fundBalance, fundCoverageMonths } from "../lib/emergency";
import { zakatConfig, zakatDate, computeZakat, paidInfo } from "../lib/zakat";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "صباح الخير" : h < 18 ? "مساء الخير" : "مساء النور"; };
const hijriToday = () => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long" }).format(new Date()); } catch { return ""; } };

function Ring({ pct, size = 84, stroke = 9, label }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${c * Math.min(1, pct)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dasharray .8s ease" }} />
      <text x="50%" y="54%" textAnchor="middle" fill="#fff" fontSize={size / 5.2} fontWeight="700">{label}</text>
    </svg>
  );
}

/* Summary cards stacked like a wallet: tap the card or swipe to move to the next, tap a dot to jump. */
function CardStack({ cards }) {
  const [top, setTop] = useState(0);
  const start = useRef(null);
  const n = cards.length;
  const go = (d) => setTop((x) => (x + d + n) % n);
  if (!n) return null;
  return (
    <div>
      <div className="relative" style={{ height: 232 }}
        onTouchStart={(e) => { start.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (start.current == null) return; const dx = e.changedTouches[0].clientX - start.current; start.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
        {cards.map((c, i) => {
          const depth = (i - top + n) % n;
          if (depth > 2) return null;
          return (
            <div key={c.id} onClick={() => (depth === 0 ? go(1) : setTop(i))}
              className="absolute left-0 right-0 rounded-[26px] cursor-pointer select-none"
              style={{ top: 22, height: 206, background: c.bg, color: "#fff", zIndex: 10 - depth, padding: depth === 0 ? 18 : 0,
                transform: `translateY(${-depth * 11}px) scale(${1 - depth * 0.05})`, transformOrigin: "top center",
                opacity: depth === 0 ? 1 : 0.95, transition: "transform .35s ease, opacity .35s ease", boxShadow: depth === 0 ? "0 10px 24px rgba(20,20,40,.18)" : "none" }}>
              {depth === 0 && <div style={{ animation: "ml-fadein .35s ease" }}>{c.body}</div>}
            </div>
          );
        })}
      </div>
      <div className="flex justify-center gap-1.5 mt-2.5">
        {cards.map((c, i) => <button key={c.id} onClick={() => setTop(i)} aria-label={c.label} className="rounded-full" style={{ width: i === top ? 18 : 6, height: 6, background: i === top ? "var(--ml-ink)" : "rgba(128,128,128,.35)", transition: "width .25s" }} />)}
      </div>
    </div>
  );
}

/* Alerts strip: one line at a time, changes every few seconds. */
function AlertStrip({ items, onTap }) {
  const t = useTheme();
  const [i, setI] = useState(0);
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (items.length < 2) return;
    const id = setInterval(() => { setShow(false); setTimeout(() => { setI((x) => (x + 1) % items.length); setShow(true); }, 220); }, 3600);
    return () => clearInterval(id);
  }, [items.length]);
  if (!items.length) return null;
  const a = items[i % items.length];
  const color = a.tone === "red" ? t.red : a.tone === "green" ? t.green : t.gold;
  const Icon = a.kind === "card" ? CreditCard : a.kind === "budget" ? AlertTriangle : a.kind === "insight" ? TrendingUp : CalendarClock;
  return (
    <button onClick={() => onTap(a)} className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-2xl text-left"
      style={{ background: t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
      <Icon size={17} color={color} className="shrink-0" />
      <span className="flex-1 text-[13px] truncate" style={{ opacity: show ? 1 : 0, transition: "opacity .2s" }}>{a.text}</span>
      {items.length > 1 && <span className="text-[11px] shrink-0" style={{ color: t.textFaint }}>{(i % items.length) + 1}/{items.length}</span>}
    </button>
  );
}

export default function Dashboard({ state, onNav, onOpenOccurrence, onRepeat, currency, fxRates, moneyHidden, onToggleMoney, onAdd, onOpenTx, onSaveLayout, onSaveName }) {
  const t = useTheme();
  const [tab, setTab] = useState("upcoming");
  const [editOpen, setEditOpen] = useState(false);
  const layout = homeLayout(state);
  const st = streaks(state);

  const mc = useMemo(() => monthCard(state, fxRates), [state, fxRates]);
  const bal = totalBalance(state, fxRates);
  const assetsVal = totalAssetsValue(state);
  const gold = state.assets.filter((a) => a.type === "gold").reduce((s, a) => s + (a.currentValue || 0), 0);
  const netW = bal + assetsVal;
  const alerts = useMemo(() => homeAlerts(state, fxRates), [state, fxRates]);
  const groups = useMemo(() => topGroups(state, fxRates, 4), [state, fxRates]);
  const frequent = useMemo(() => frequentTransactions(state, 4), [state]);
  const accounts = state.accounts.filter((a) => a.status === "active");

  // ---- the cards ----
  const cards = [];
  const monthName = new Date().toLocaleDateString("ar-EG", { month: "long" });
  cards.push({ id: "month", label: "This month", bg: t.hero, body: (
    <div onClick={(e) => { e.stopPropagation(); onNav("reports"); }}>
      <div className="flex justify-between text-[12px] opacity-85"><span>مصاريف {monthName}</span><span>{mc.daysToPayday != null ? `${mc.daysToPayday} يوم على المرتب` : ""}</span></div>
      <div className="flex items-center gap-4 mt-3">
        <Ring pct={mc.pct} label={mc.plan > 0 ? `${Math.round(mc.pct * 100)}%` : "—"} />
        <div className="min-w-0">
          <div className="text-[12px] opacity-85">صرفت</div>
          <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 30, lineHeight: 1.1 }}><CountUp value={mc.spent} /></div>
          <div className="text-[12px] opacity-85">{mc.plan > 0 ? `من ${fmtNum(mc.plan)} ${currency}${mc.basis === "average" ? " (متوسطك)" : ""}` : currency}</div>
        </div>
      </div>
      {mc.plan > 0 && (
        <div className="mt-3.5 rounded-xl px-3 py-2 text-[13px]" style={{ background: "rgba(255,255,255,.16)" }}>
          تقدر تصرف <b>{fmtNum(mc.perDay)}</b> في اليوم {mc.payday ? "لحد المرتب" : "لآخر الشهر"}
        </div>
      )}
    </div>) });
  cards.push({ id: "worth", label: "Net worth", bg: "#0F6E56", body: (
    <div onClick={(e) => { e.stopPropagation(); onNav("assets"); }}>
      <div className="text-[12px] opacity-85">صافي الثروة</div>
      <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}><CountUp value={netW} /> <span className="text-[13px] opacity-80">{currency}</span></div>
      {netW > 0 && <div className="flex rounded-full overflow-hidden mt-4" style={{ height: 9, gap: 2 }}>
        <div style={{ flex: Math.max(0, bal), background: "#fff" }} /><div style={{ flex: gold, background: "#FAC775" }} /><div style={{ flex: Math.max(0, assetsVal - gold), background: "#5DCAA5" }} />
      </div>}
      <div className="grid grid-cols-3 gap-2 mt-3 text-[11px]">
        <div><div className="opacity-75">كاش</div><div className="text-[14px] font-bold">{fmtNum(bal)}</div></div>
        <div><div className="opacity-75">دهب</div><div className="text-[14px] font-bold">{fmtNum(gold)}</div></div>
        <div><div className="opacity-75">أصول تانية</div><div className="text-[14px] font-bold">{fmtNum(assetsVal - gold)}</div></div>
      </div>
    </div>) });
  cards.push({ id: "accounts", label: "Accounts", bg: "#1B1D2A", body: (
    <div onClick={(e) => { e.stopPropagation(); onNav("accounts"); }}>
      <div className="flex justify-between text-[12px] opacity-85"><span>الحسابات</span><span className="flex items-center">الكل {accounts.length} <ChevronRight size={13} /></span></div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {accounts.slice(0, 4).map((a) => {
          const b = accountBalance(state, a.id);
          return (
            <div key={a.id} className="rounded-2xl px-3 py-2.5" style={{ background: "rgba(255,255,255,.1)" }}>
              <div className="text-[11px] opacity-75 truncate">{a.name}</div>
              <div className="text-[15px] font-bold truncate" style={{ color: b < 0 ? "#F4C0D1" : "#fff" }}>{fmtNum(b)} <span className="text-[10px] opacity-70">{a.currency || currency}</span></div>
            </div>
          );
        })}
      </div>
    </div>) });
  if (isEmergencyConfigured(state)) {
    const cfg = emergencyConfig(state);
    const fb = fundBalance(state, fxRates, cfg);
    const pct = cfg.target > 0 ? fb / cfg.target : 0;
    const months = fundCoverageMonths(fb, cfg);
    cards.push({ id: "ef", label: "Emergency fund", bg: "#B4441C", body: (
      <div onClick={(e) => { e.stopPropagation(); onNav("emergency"); }}>
        <div className="flex items-center gap-1.5 text-[12px] opacity-85"><ShieldCheck size={14} /> صندوق الطوارئ</div>
        <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 34, lineHeight: 1.1 }}>{Math.round(pct * 100)}%</div>
        <div className="rounded-full mt-3" style={{ height: 9, background: "rgba(255,255,255,.25)" }}><div className="rounded-full h-full" style={{ width: `${Math.min(100, pct * 100)}%`, background: "#fff", transition: "width .8s ease" }} /></div>
        <div className="text-[13px] mt-3 opacity-95">{fmtNum(fb)} من {fmtNum(cfg.target)}{months != null ? ` · يكفي ${months.toFixed(1)} شهور` : ""}</div>
      </div>) });
  }
  {
    const zc = zakatConfig(state);
    const Z = zakatDate(zc);
    if (Z) {
      const days = daysBetween(todayISO(), Z.iso);
      const paid = paidInfo(zc, Z.hijriYear);
      if (days <= 60 && !paid?.done) {
        const res = computeZakat(state, fxRates, zc, Z.iso);
        const shown = paid?.total > 0 ? Math.max(0, paid.due - paid.total) : res.zakat;
        cards.push({ id: "zakat", label: "Zakat", bg: "#26215C", body: (
          <div onClick={(e) => { e.stopPropagation(); onNav("zakat"); }}>
            <div className="flex items-center gap-1.5 text-[12px] opacity-85"><Moon size={14} /> الزكاة · ١ شعبان {Z.hijriYear}</div>
            <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}>{fmtNum(shown)} <span className="text-[13px] opacity-80">{currency}</span></div>
            <div className="text-[13px] mt-3 opacity-95">{paid?.total > 0 ? "فاضل تدفعه" : days > 0 ? `فاضل ${days} يوم` : "مستحقة"}</div>
          </div>) });
      }
    }
  }

  // ---- sections ----
  const today = todayISO();
  const tabRows = tab === "today"
    ? state.transactions.filter((x) => x.date === today).slice(0, 6).map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: x.notes || "", amount: x.type === "income" ? x.amount : -x.amount, tap: () => onOpenTx(x) }))
    : tab === "upcoming"
      ? upcomingPayments(state, 30).slice(0, 5).map((u, i) => ({ key: `u${i}`, title: u.name, sub: fmtDate(u.date) + (u.date < today ? " · overdue" : ""), amount: u.amount, upcoming: true, tap: () => onOpenOccurrence(u) }))
      : [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || ""))).slice(0, 5)
          .map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: `${fmtDate(x.date)}${x.notes ? " · " + x.notes : ""}`, amount: x.type === "income" ? x.amount : x.type === "transfer" ? x.amount : -x.amount, tap: () => onOpenTx(x) }));

  const SECTION = {
    cards: <div data-tour="hero"><CardStack cards={cards} /></div>,
    alerts: alerts.length ? <AlertStrip items={alerts} onTap={(a) => (a.ref ? onOpenOccurrence(a.ref) : a.nav && onNav(a.nav))} /> : null,
    quick: (
      <div>
        <div className="flex gap-2">
          {[["scan", "صوّر فاتورة", ScanLine, true], ["expense", "مصروف", Plus], ["transfer", "تحويل", ArrowLeftRight]].map(([k, l, I, main]) => (
            <button key={k} onClick={() => onAdd(k === "transfer" ? "transfer" : "expense")} className="flex-1 flex flex-col items-center gap-1 py-2.5 rounded-2xl active:opacity-70"
              style={{ background: main ? t.ink : t.card, color: main ? "#fff" : t.text, boxShadow: main ? "none" : t.cardShadow, border: main ? "none" : `1px solid ${t.cardBorder}` }}>
              <I size={19} /><span className="text-[12px] font-medium">{l}</span>
            </button>
          ))}
        </div>
        {frequent.length > 0 && (
          <div className="grid grid-cols-4 gap-2 mt-2">
            {frequent.map((f) => {
              const cat = state.categories.find((c) => c.id === f.categoryId);
              const hue = categoryHue(state.categories, f.categoryId);
              return (
                <button key={f.id} onClick={() => onRepeat(f)} className="flex flex-col items-center py-2 px-1 rounded-2xl active:opacity-70" style={{ background: t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
                  <span className="rounded-xl flex items-center justify-center" style={{ width: 30, height: 30, background: hue + "22" }}><CategoryIcon category={cat} color={hue} size={16} /></span>
                  <span className="text-[11px] mt-1 truncate w-full text-center">{cat?.name || "—"}</span>
                  <span className="text-[12px] font-bold">{fmtNum(f.amount)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    ),
    groups: groups.items.length ? (
      <Card className="px-3 py-3" onClick={() => onNav("reports")}>
        <div className="flex justify-between items-center px-1 mb-2"><span className="text-[13px] font-bold">أكتر ٤ فئات الشهر ده</span><ChevronRight size={15} color={t.textSoft} /></div>
        <div className="flex justify-around items-end">
          {groups.items.map((g) => {
            const hue = categoryHue(state.categories, g.id);
            const s = 38 + Math.round(g.pct * 40);
            return (
              <div key={g.id} className="flex flex-col items-center gap-1 min-w-0" style={{ maxWidth: 80 }}>
                <span className="rounded-full flex items-center justify-center text-[12px] font-bold" style={{ width: s, height: s, background: hue + "24", color: hue }}>{Math.round(g.pct * 100)}%</span>
                <span className="text-[11px] truncate max-w-full">{g.cat?.name || "Other"}</span>
                <span className="text-[11px] font-semibold" style={{ color: t.textSoft }}>{fmtNum(g.v)}</span>
              </div>
            );
          })}
        </div>
      </Card>
    ) : null,
    tabs: (
      <Card className="p-2.5">
        <div className="flex gap-1 rounded-xl p-1" style={{ background: t.bgAlt }}>
          {[["today", "النهارده"], ["upcoming", "الجاي"], ["recent", "آخر المعاملات"]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="flex-1 py-1.5 rounded-lg text-[12.5px]"
              style={{ background: tab === k ? t.card : "transparent", fontWeight: tab === k ? 700 : 500, color: tab === k ? t.text : t.textSoft }}>{l}</button>
          ))}
        </div>
        <div className="mt-1">
          {tabRows.length === 0 && <div className="py-5 text-center text-[13px]" style={{ color: t.textFaint }}>{tab === "today" ? "مفيش معاملات النهارده لسه" : tab === "upcoming" ? "مفيش حاجة مستحقة الشهر ده" : "مفيش معاملات لسه"}</div>}
          {tabRows.map((r, i) => (
            <button key={r.key} onClick={r.tap} className="w-full flex items-center justify-between px-2 py-2.5 text-left" style={{ borderBottom: i === tabRows.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <div className="min-w-0"><div className="text-[13px] font-semibold truncate">{r.title}</div>{r.sub && <div className="text-[11px] truncate" style={{ color: t.textSoft }}>{r.sub}</div>}</div>
              <span className="text-[13px] font-bold shrink-0 ml-3" style={{ color: r.upcoming ? t.text : r.amount < 0 ? t.red : t.green, fontVariantNumeric: "tabular-nums" }}>{r.upcoming ? "" : r.amount < 0 ? "−" : "+"}{fmtNum(Math.abs(r.amount))}</span>
            </button>
          ))}
        </div>
      </Card>
    ),
  };

  const move = (i, d) => {
    const next = [...layout]; const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]]; onSaveLayout(next);
  };

  return (
    <Screen><div style={{ animation: "ml-fadein .3s ease" }}>
      <style>{`@keyframes ml-fadein{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
      <div className="px-4 pt-6 flex items-center justify-between">
        <div className="min-w-0">
          <div className="text-[12px]" style={{ color: t.textSoft }}>{new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })} · {hijriToday()}</div>
          <div className="text-[21px] font-bold mt-0.5" style={{ fontFamily: FONT_DISPLAY }}>{greeting()}{state.meta.extras?.displayName ? ` يا ${state.meta.extras.displayName}` : ""}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => onNav("achievements")} className="flex items-center gap-1 px-2.5 rounded-full text-[12px] font-bold" style={{ height: 36, background: st.current ? "rgba(242,166,0,0.15)" : t.card, color: st.current ? t.gold : t.textSoft }}>
            <Flame size={14} />{st.current}
          </button>
          <button data-tour="hide" onClick={onToggleMoney} aria-label={moneyHidden ? "Show amounts" : "Hide amounts"} className="rounded-full flex items-center justify-center"
            style={{ width: 36, height: 36, background: moneyHidden ? t.ink : t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
            {moneyHidden ? <EyeOff size={16} color="#fff" /> : <Eye size={16} color={t.text} />}
          </button>
          <button data-tour="settings" onClick={() => onNav("settings")} aria-label="Settings" className="rounded-full flex items-center justify-center"
            style={{ width: 36, height: 36, background: t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
            <SettingsIcon size={16} color={t.text} />
          </button>
        </div>
      </div>

      {layout.filter((s) => s.on && SECTION[s.id]).map((s) => <div key={s.id} className="px-4 mt-3">{SECTION[s.id]}</div>)}

      <div className="px-4 mt-4 flex justify-center">
        <button onClick={() => setEditOpen(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium" style={{ color: t.textSoft, border: `1px solid ${t.line}` }}>
          <SlidersHorizontal size={13} /> تخصيص الصفحة
        </button>
      </div>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit home">
        <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>Your name (for the greeting)</div>
        <input defaultValue={state.meta.extras?.displayName || ""} placeholder="أحمد" onBlur={(e) => onSaveName(e.target.value.trim())}
          className="w-full px-3 py-2.5 rounded-xl text-[14px] outline-none mb-4" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
        <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>Show, hide and reorder what's on your home page.</div>
        {layout.map((s, i) => {
          const meta = HOME_SECTIONS.find((h) => h.id === s.id);
          return (
            <div key={s.id} className="flex items-center gap-2 py-2.5" style={{ borderBottom: `1px solid ${t.line}` }}>
              <div className="flex flex-col">
                <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="p-0.5" style={{ opacity: i === 0 ? 0.3 : 1 }}><ChevronUp size={16} /></button>
                <button onClick={() => move(i, 1)} disabled={i === layout.length - 1} aria-label="Move down" className="p-0.5" style={{ opacity: i === layout.length - 1 ? 0.3 : 1 }}><ChevronDown size={16} /></button>
              </div>
              <span className="flex-1 text-[14px]">{meta?.label}</span>
              <button onClick={() => onSaveLayout(layout.map((x) => (x.id === s.id ? { ...x, on: !x.on } : x)))} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: s.on ? t.green : t.line }}>
                <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: s.on ? 22 : 2 }} />
              </button>
            </div>
          );
        })}
        <button onClick={() => onSaveLayout(null)} className="mt-3 text-[13px]" style={{ color: t.ink }}>Reset to default</button>
      </Sheet>
    </div></Screen>
  );
}
