import { useMemo, useRef, useState, useEffect } from "react";
import {
  Settings as SettingsIcon, Eye, EyeOff, Flame, ScanLine, Plus, ArrowLeftRight, ChevronRight, CalendarClock,
  AlertTriangle, CreditCard, TrendingUp, SlidersHorizontal, RefreshCw, ChevronUp, ChevronDown, Moon, ShieldCheck, Sparkles,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { categoryHue, categoryPath } from "../lib/categories";
import { fmtNum, fmtDate, todayISO, daysBetween, addMonthsISO, thisMonthKey } from "../lib/utils";
import { totalBalance, totalAssetsValue, accountBalance, accountValue, frequentTransactions, upcomingPayments } from "../lib/calculations";
import { LiquidGlass, Screen, Card, CategoryIcon, Odometer, Sheet } from "../components/ui";
import BrandLogo from "../components/BrandLogo";
import { brandOf } from "../lib/brands";
import { streaks } from "../lib/achievements";
import { monthCard, monthCardConfig, committedCategories, topGroups, homeAlerts, homeLayout, HOME_SECTIONS } from "../lib/home";
import { cardStyle, cardSkin } from "../lib/cardStyles";
import { salaryFlow, defaultFlowMonth } from "../lib/flow";
import { lastSalary } from "../lib/plan";
import { HouseholdCard } from "../components/Shared";
import { SalaryBar } from "../components/SalaryFlow";
import { isNotSpending } from "../lib/calculations";
import { emergencyConfig, isEmergencyConfigured, fundBalance, fundCoverageMonths } from "../lib/emergency";
import { zakatConfig, zakatDate, computeZakat, paidInfo } from "../lib/zakat";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "صباح الخير" : h < 18 ? "مساء الخير" : "مساء النور"; };
const hijriToday = () => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long" }).format(new Date()); } catch { return ""; } };

function Ring({ pct, size = 84, stroke = 9, label, color = "#fff", track = "rgba(255,255,255,.25)" }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${c * Math.min(1, pct)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dasharray .8s ease" }} />
      <text x="50%" y="54%" textAnchor="middle" fill={color} fontSize={size / 5.2} fontWeight="700">{label}</text>
    </svg>
  );
}

/* Summary cards stacked like a wallet: tap the card or swipe to move to the next, tap a dot to jump.
   Their look (mesh, glass, luxe, aurora or classic) comes from Settings → Theme and font. */
function CardStack({ cards, onOpen, look, motion = true }) {
  const [top, setTop] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [grow, setGrow] = useState(null); // card growing into its page
  const start = useRef(null);
  const topRef = useRef(null);
  const n = cards.length;
  const go = (d) => setTop((x) => (x + d + n) % n);
  if (!n) return null;
  const open = (c) => {
    const r = topRef.current?.getBoundingClientRect();
    if (!r || !c.nav) return;
    setGrow({ bg: cardSkin(look, c.bg, 0).solid, from: r, expanded: false });
    requestAnimationFrame(() => requestAnimationFrame(() => setGrow((g) => g && { ...g, expanded: true })));
    setTimeout(() => { onOpen(c.nav); setTimeout(() => setGrow(null), 120); }, 360);
  };
  const onMove = (e) => {
    const r = topRef.current?.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e;
    if (!r || !p) return;
    setTilt({ x: ((p.clientX - r.left) / r.width - 0.5) * 8, y: ((p.clientY - r.top) / r.height - 0.5) * -8 });
  };
  // Tilt with the phone: iOS asks once (on the first tap of a card).
  const motionOn = useRef(false);
  const startMotion = () => {
    if (!motion || motionOn.current || typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
    const listen = () => {
      motionOn.current = true;
      let sx = 0, sy = 0;
      window.addEventListener("deviceorientation", (e) => {
        if (e.gamma == null || e.beta == null) return;
        const tx = Math.max(-1, Math.min(1, e.gamma / 25)) * 7, ty = Math.max(-1, Math.min(1, (e.beta - 50) / 25)) * -7;
        sx += (tx - sx) * 0.25; sy += (ty - sy) * 0.25;
        setTilt({ x: sx, y: sy });
      });
    };
    const req = window.DeviceOrientationEvent?.requestPermission;
    if (typeof req === "function") req().then((p) => p === "granted" && listen()).catch(() => {}); else listen();
  };
  useEffect(() => { if (motion && !window.DeviceOrientationEvent?.requestPermission) startMotion(); }, [motion]); // eslint-disable-line react-hooks/exhaustive-deps
  const glassFx = look.glass ? { backdropFilter: "blur(22px) saturate(160%)", WebkitBackdropFilter: "blur(22px) saturate(160%)" } : {};
  return (
    <div>
      <div className="relative" style={{ height: 232, perspective: 800 }}
        onTouchStart={(e) => { start.current = e.touches[0].clientX; onMove(e); }}
        onTouchMove={onMove}
        onMouseMove={onMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        onTouchEnd={(e) => { setTilt({ x: 0, y: 0 }); if (start.current == null) return; const dx = e.changedTouches[0].clientX - start.current; start.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
        {look.blobs && look.blobs.slice(0, 3).map((b, i) => (
          <div key={i} className="absolute rounded-full pointer-events-none" style={{ background: b, width: 150 - i * 12, height: 150 - i * 12, filter: "blur(26px)", opacity: 0.9,
            ...[{ left: 0, top: 50 }, { right: 0, top: 6 }, { right: 70, bottom: -8 }][i] }} />
        ))}
        {cards.map((c, i) => {
          const depth = (i - top + n) % n;
          if (depth > 2) return null;
          const skin = cardSkin(look, c.bg, depth);
          const border = look.border ? `1px solid ${look.border}` : "none";
          const shadow = depth !== 0 ? "none" : look.family === "aurora" ? "0 16px 32px -18px rgba(40,30,20,.35)" : look.glass ? "0 18px 40px -16px rgba(20,20,30,.35)" : "0 18px 36px -14px rgba(10,10,25,.5)";
          return (
            <div key={c.id} ref={depth === 0 ? topRef : null} onClick={() => { startMotion(); depth === 0 ? open(c) : setTop(i); }}
              className="absolute left-0 right-0 rounded-[26px] cursor-pointer select-none overflow-hidden"
              style={{ top: 22, height: 206, background: skin.background, color: look.text, zIndex: 10 - depth, padding: depth === 0 ? 18 : 0, border, ...glassFx,
                transform: depth === 0 ? `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)` : `translateY(${-depth * 11}px) scale(${1 - depth * 0.05})`, transformOrigin: depth === 0 ? "center" : "top center",
                transition: "transform .3s ease, background .4s ease", boxShadow: shadow }}>
              {depth === 0 && look.edge && <div className="absolute inset-0 pointer-events-none rounded-[26px]" style={{ padding: 1.2, background: look.edge,
                WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)", WebkitMaskComposite: "xor", mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)", maskComposite: "exclude" }} />}
              {depth === 0 && motion && <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(60% 50% at ${50 + tilt.x * 6}% ${30 - tilt.y * 6}%, rgba(255,255,255,.16), transparent 70%)` }} />}
              {depth === 0 && <div className="relative" style={{ animation: "ml-fadein .35s ease" }}>{c.body}</div>}
            </div>
          );
        })}
      </div>
      {grow && (
        <div className="fixed z-[60]" style={{ background: grow.bg,
          left: grow.expanded ? 0 : grow.from.left, top: grow.expanded ? 0 : grow.from.top,
          width: grow.expanded ? "100vw" : grow.from.width, height: grow.expanded ? "100vh" : grow.from.height,
          borderRadius: grow.expanded ? 0 : 26, transition: "all .36s cubic-bezier(.2,.8,.2,1)" }} />
      )}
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

export default function Dashboard({ state, onNav, onOpenOccurrence, onRepeat, currency, fxRates, moneyHidden, onToggleMoney, onAdd, onOpenTx, onSaveLayout, onSaveName, onRefresh, onSaveHomeAccounts, onSaveMonthCard, onReviewMonth, cardStyleId, onAsk, onPayday, shared, onOpenHousehold, onSaveCardOrder, motion = true }) {
  const look = cardStyle(cardStyleId);
  const t = useTheme();
  const [tab, setTab] = useState("upcoming");
  const [editOpen, setEditOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  // pull down to refresh (only when the page is scrolled to the top)
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullStart = useRef(null);
  const onPullStart = (e) => { pullStart.current = (window.scrollY || document.documentElement.scrollTop) <= 0 ? e.touches[0].clientY : null; };
  const onPullMove = (e) => { if (pullStart.current == null || refreshing) return; const dy = e.touches[0].clientY - pullStart.current; setPull(dy > 0 ? Math.min(90, dy * 0.5) : 0); };
  const onPullEnd = async () => {
    if (pullStart.current == null) return; pullStart.current = null;
    if (pull > 60 && onRefresh) { setRefreshing(true); setPull(48); try { await onRefresh(); } finally { setRefreshing(false); setPull(0); } }
    else setPull(0);
  };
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
  const picked = (state.meta.extras?.homeAccounts || []).map((id) => accounts.find((a) => a.id === id)).filter(Boolean);
  const cardAccounts = picked.length ? picked.slice(0, 6) : accounts.slice(0, 4);

  // ---- the cards ----
  const cards = [];
  const monthName = new Date().toLocaleDateString("ar-EG", { month: "long" });
  cards.push({ id: "month", nav: "reports", label: "This month", bg: t.hero, body: (
    <div>
      <div className="flex justify-between text-[12px]" style={{ color: look.sub }}><span className="truncate">صرفك في {monthName} · من غير الالتزامات</span><span>{mc.daysToPayday != null ? `${mc.daysToPayday} يوم على المرتب` : ""}</span></div>
      <div className="flex items-center gap-4 mt-3">
        <Ring pct={mc.pct} label={mc.plan > 0 ? `${Math.round(mc.pct * 100)}%` : "—"} color={mc.over ? look.neg : look.ring} track={look.track} />
        <div className="min-w-0">
          <div className="text-[12px]" style={{ color: look.sub }}>صرفت</div>
          <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 30, lineHeight: 1.1 }}><Odometer value={mc.spent} /></div>
          <div className="text-[12px]" style={{ color: look.sub }}>{mc.plan > 0 ? `من ${fmtNum(mc.plan)} ${currency}` : currency}</div>
        </div>
      </div>
      <div className="mt-3.5 rounded-xl px-3 py-2 text-[13px]" style={{ background: look.chip }}
        onClick={mc.plan > 0 ? undefined : (e) => { e.stopPropagation(); setMonthOpen(true); }}>
        {mc.plan <= 0 ? <span>حدد ليميت للشهر ←</span>
          : mc.over ? <span>عديت الليميت بـ <b>{fmtNum(mc.over)}</b></span>
          : <span>تقدر تصرف <b>{fmtNum(mc.perDay)}</b> في اليوم {mc.payday ? "لحد المرتب" : "لآخر الشهر"}</span>}
      </div>
    </div>) });
  cards.push({ id: "worth", nav: "assets", label: "Net worth", bg: "#0F6E56", body: (
    <div>
      <div className="text-[12px]" style={{ color: look.sub }}>صافي الثروة</div>
      <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}><Odometer value={netW} /> <span className="text-[13px] opacity-80">{currency}</span></div>
      {netW > 0 && <div className="flex rounded-full overflow-hidden mt-4" style={{ height: 9, gap: 2 }}>
        <div style={{ flex: Math.max(0, bal), background: look.ring }} /><div style={{ flex: gold, background: "#E2B85C" }} /><div style={{ flex: Math.max(0, assetsVal - gold), background: look.accent2 }} />
      </div>}
      <div className="grid grid-cols-3 gap-2 mt-3 text-[11px]">
        <div><div className="opacity-75">كاش</div><div className="text-[14px] font-bold">{fmtNum(bal)}</div></div>
        <div><div className="opacity-75">دهب</div><div className="text-[14px] font-bold">{fmtNum(gold)}</div></div>
        <div><div className="opacity-75">أصول تانية</div><div className="text-[14px] font-bold">{fmtNum(assetsVal - gold)}</div></div>
      </div>
    </div>) });
  cards.push({ id: "accounts", nav: "accounts", label: "Accounts", bg: "#1B1D2A", body: (
    <div>
      <div className="flex justify-between text-[12px]" style={{ color: look.sub }}><span>الحسابات</span><span className="flex items-center">الكل {accounts.length} <ChevronRight size={13} /></span></div>
      <div className={`grid ${cardAccounts.length > 4 ? "grid-cols-3" : "grid-cols-2"} gap-2 mt-3`}>
        {cardAccounts.map((a) => {
          const b = accountValue(state, a.id);
          const small = cardAccounts.length > 4;
          return (
            <div key={a.id} className={`rounded-2xl ${small ? "px-2.5 py-2" : "px-3 py-2.5"}`} style={{ background: look.tile }}>
              <div className="text-[11px] truncate" style={{ color: look.sub }}>{a.name}</div>
              <div className={`${small ? "text-[13px]" : "text-[15px]"} font-bold truncate`} style={{ color: b < 0 ? look.neg : look.text }}>{fmtNum(b)}</div>
              <div className="text-[10px]" style={{ color: look.sub }}>{a.currency || currency}</div>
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
    cards.push({ id: "ef", nav: "emergency", label: "Emergency fund", bg: "#B4441C", body: (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px]" style={{ color: look.sub }}><ShieldCheck size={14} /> صندوق الطوارئ</div>
          <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 34, lineHeight: 1.1 }}>{Math.round(pct * 100)}%</div>
          <div className="text-[13px] mt-3 opacity-95">{fmtNum(fb)} من {fmtNum(cfg.target)}</div>
          {months != null && <div className="text-[12px] mt-1" style={{ color: look.sub }}>يكفي {months.toFixed(1)} شهور</div>}
        </div>
        <LiquidGlass pct={pct} width={84} height={130} top={months != null ? months.toFixed(1) : null} bottom={months != null ? "months" : null}
          color={look.accent2 || "#7FB8CC"} color2={look.ring} glass={look.chip} stroke={look.track} ink={look.text} />
      </div>) });
  }
  {
    // Gold: today's price per gram updates the value every morning (App.jsx).
    const golds = (state.assets || []).filter((a) => a.type === "gold" && a.weightGrams > 0);
    const ga = state.meta.extras?.goldAuto;
    if (golds.length && ga?.p24) {
      const grams = golds.reduce((s2, a) => s2 + a.weightGrams, 0);
      const val = golds.reduce((s2, a) => s2 + (a.currentValue || 0), 0);
      const cost = golds.reduce((s2, a) => s2 + (a.costBasis || 0), 0);
      const hist = Object.entries(state.meta.extras?.goldHistory || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, v]) => v.p24).filter((v) => v > 0);
      const prev = hist.length > 1 ? hist[hist.length - 2] : null;
      const chPct = prev ? (ga.p24 - prev) / prev : null;
      const ch = chPct != null ? val - val / (1 + chPct) : null;
      const W = 260, H = 34, mn = Math.min(...hist), mx = Math.max(...hist);
      const spark = hist.length > 1 ? hist.map((v, i) => `${(i * W) / (hist.length - 1)},${H - 3 - ((v - mn) / Math.max(1, mx - mn)) * (H - 6)}`).join(" ") : null;
      cards.push({ id: "gold", nav: "assets", label: "Gold", bg: "#8A6414", body: (
        <div>
          <div className="flex justify-between items-center text-[12px]" style={{ color: look.sub }}>
            <span>الدهب · {fmtNum(grams)} جرام</span>
            {chPct != null && <span className="px-2 py-0.5 rounded-full font-bold" style={{ background: look.chip, color: chPct >= 0 ? look.ring : look.neg }}>{chPct >= 0 ? "▲" : "▼"} {Math.abs(chPct * 100).toFixed(1)}%</span>}
          </div>
          <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 30, lineHeight: 1.1 }}><Odometer value={val} /> <span className="text-[13px] opacity-80">{currency}</span></div>
          <div className="text-[12px] mt-1" style={{ color: look.sub }}>{ch != null ? `${ch >= 0 ? "+" : "−"}${fmtNum(Math.abs(ch))} من امبارح · ` : ""}{cost > 0 ? `${val - cost >= 0 ? "+" : "−"}${fmtNum(Math.abs(val - cost))} من الشرا` : ""}</div>
          {spark && <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="mt-2" preserveAspectRatio="none"><polyline points={spark} fill="none" stroke={look.ring} strokeWidth="2" strokeLinejoin="round" /></svg>}
          <div className="flex justify-between text-[11.5px] mt-1.5" style={{ color: look.sub }}>
            <span>24 · {fmtNum(ga.p24)}/ج</span>{ga.p21 ? <span>21 · {fmtNum(ga.p21)}/ج</span> : null}<span>{new Date(ga.at || Date.now()).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })}</span>
          </div>
        </div>) });
    }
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
        cards.push({ id: "zakat", nav: "zakat", label: "Zakat", bg: "#26215C", body: (
          <div>
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: look.sub }}><Moon size={14} /> الزكاة · ١ شعبان {Z.hijriYear}</div>
            <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}>{fmtNum(shown)} <span className="text-[13px] opacity-80">{currency}</span></div>
            <div className="text-[13px] mt-3 opacity-95">{paid?.total > 0 ? "فاضل تدفعه" : days > 0 ? `فاضل ${days} يوم` : "مستحقة"}</div>
          </div>) });
      }
    }
  }

  // ---- sections ----
  const today = todayISO();
  const tabRows = tab === "today"
    ? state.transactions.filter((x) => x.date === today).slice(0, 6).map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: x.notes || "", brand: x.type !== "transfer" ? brandOf(x) : null, amount: x.type === "income" ? x.amount : -x.amount, tap: () => onOpenTx(x) }))
    : tab === "upcoming"
      ? upcomingPayments(state, 30).slice(0, 5).map((u, i) => ({ key: `u${i}`, title: u.name, sub: fmtDate(u.date) + (u.date < today ? " · overdue" : ""), amount: u.amount, upcoming: true, tap: () => onOpenOccurrence(u) }))
      : [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || ""))).slice(0, 5)
          .map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: `${fmtDate(x.date)}${x.notes ? " · " + x.notes : ""}`, brand: x.type !== "transfer" ? brandOf(x) : null, amount: x.type === "income" ? x.amount : x.type === "transfer" ? x.amount : -x.amount, tap: () => onOpenTx(x) }));

  // Card order: yours if set, else accounts first
  const savedOrder = state.meta.extras?.cardOrder || ["accounts", "month", "worth", "ef", "gold", "zakat"];
  const rank = (id) => { const i = savedOrder.indexOf(id); return i < 0 ? 99 : i; };
  cards.sort((a, b) => rank(a.id) - rank(b.id));
  const moveCard = (i, d) => {
    const ids = cards.map((c) => c.id); const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onSaveCardOrder?.([...ids, ...savedOrder.filter((x) => !ids.includes(x))]);
  };

  const SECTION = {
    cards: <div data-tour="hero"><CardStack key={cards.map((c) => c.id).join()} cards={cards} onOpen={onNav} look={look} motion={motion} /></div>,
    flow: (() => { const fl = salaryFlow(state, defaultFlowMonth(state, fxRates), fxRates); return fl.total > 0 ? (
      <Card className="p-4"><SalaryBar flow={fl} currency={currency} />
        <button onClick={() => onNav("reports")} className="mt-1 text-[12px] font-semibold" style={{ color: t.ink }}>See the full flow →</button></Card>) : null; })(),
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
                  {brandOf(f) ? <BrandLogo brand={brandOf(f)} size={30} radius={10} /> : <span className="rounded-xl flex items-center justify-center" style={{ width: 30, height: 30, background: hue + "22" }}><CategoryIcon category={cat} color={hue} size={16} /></span>}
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
              <div className="flex items-center gap-2.5 min-w-0">{r.brand && <BrandLogo brand={r.brand} size={30} radius={9} />}<div className="min-w-0"><div className="text-[13px] font-semibold truncate">{r.title}</div>{r.sub && <div className="text-[11px] truncate" style={{ color: t.textSoft }}>{r.sub}</div>}</div></div>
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
    <Screen><div onTouchStart={onPullStart} onTouchMove={onPullMove} onTouchEnd={onPullEnd} style={{ animation: "ml-fadein .3s ease" }}>
      <style>{`@keyframes ml-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="flex justify-center items-center gap-1.5 text-[12px] overflow-hidden" style={{ height: pull, opacity: Math.min(1, pull / 50), color: t.ink, transition: pullStart.current == null ? "height .3s ease" : "none" }}>
        <RefreshCw size={16} style={{ transform: refreshing ? undefined : `rotate(${pull * 4}deg)`, animation: refreshing ? "ml-spin .8s linear infinite" : "none" }} />
        <span>{refreshing ? "بيحدّث…" : pull > 60 ? "سيب للتحديث" : "اسحب للتحديث"}</span>
      </div>
      <style>{`@keyframes ml-fadein{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
      <div className="px-4 pt-6 flex items-center justify-between">
        <div className="min-w-0">
          <div className="text-[12px]" style={{ color: t.textSoft }}>{new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })} · {hijriToday()}</div>
          <div className="text-[21px] font-bold mt-0.5" style={{ fontFamily: FONT_DISPLAY }}>{greeting()}{state.meta.extras?.displayName ? ` يا ${state.meta.extras.displayName}` : ""}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onAsk && <button onClick={onAsk} aria-label="Ask" className="flex items-center gap-1 px-2.5 rounded-full text-[12px] font-bold"
            style={{ height: 36, background: `linear-gradient(135deg, ${t.ink}, ${t.ink}bb)`, color: "#fff" }}><Sparkles size={14} />اسأل</button>}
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

      {shared?.withMe?.length > 0 && <div className="px-4 mt-3"><HouseholdCard shared={shared} onOpen={onOpenHousehold} /></div>}
      {(() => {
        const sal = onPayday && lastSalary(state);
        if (!sal || state.meta.extras?.payday?.done?.[sal.id] || daysBetween(sal.date, todayISO()) > 7) return null;
        return (
          <div className="px-4 mt-3">
            <button onClick={onPayday} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 text-start"
              style={{ background: "linear-gradient(135deg, #0F8A63, #2E9E78)", color: "#fff", boxShadow: "0 10px 24px -14px rgba(10,80,60,.6)" }}>
              <span><span className="block text-[14px] font-bold">المرتب نزل 🎉 قسّمه</span><span className="block text-[12px] opacity-85">كل جزء يروح مكانه في لمسة واحدة</span></span>
              <span className="text-[18px]">›</span>
            </button>
          </div>
        );
      })()}
      {(() => {
        const prev = addMonthsISO(`${thisMonthKey()}-01`, -1).slice(0, 7);
        const day = Number(todayISO().slice(8, 10));
        const closedList = state.meta.extras?.closedMonths || [];
        const had = state.transactions.some((x) => x.date.startsWith(prev));
        if (!onReviewMonth || day > 10 || closedList.includes(prev) || !had) return null;
        const nm = new Date(prev + "-01T12:00:00").toLocaleDateString("ar-EG", { month: "long" });
        return (
          <div className="px-4 mt-3">
            <button onClick={() => onReviewMonth(prev)} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 text-start"
              style={{ background: `linear-gradient(135deg, ${t.ink}, ${t.ink}cc)`, color: "#fff", boxShadow: "0 10px 24px -14px rgba(20,20,60,.6)" }}>
              <span><span className="block text-[14px] font-bold">قفّل شهر {nm}</span><span className="block text-[12px] opacity-80">شوف الشهر عدّى إزاي في ثانية</span></span>
              <span className="text-[18px]">✓</span>
            </button>
          </div>
        );
      })()}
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
        <div className="text-[13px] font-semibold mt-6">ترتيب الكروت</div>
        <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>اللي فوق هو اللي يظهر في الوش.</div>
        {cards.map((c, i) => (
          <div key={c.id} className="flex items-center gap-2 py-2" style={{ borderBottom: `1px solid ${t.line}` }}>
            <div className="flex flex-col">
              <button onClick={() => moveCard(i, -1)} disabled={i === 0} aria-label="Move up" className="p-0.5" style={{ opacity: i === 0 ? 0.3 : 1 }}><ChevronUp size={16} /></button>
              <button onClick={() => moveCard(i, 1)} disabled={i === cards.length - 1} aria-label="Move down" className="p-0.5" style={{ opacity: i === cards.length - 1 ? 0.3 : 1 }}><ChevronDown size={16} /></button>
            </div>
            <span className="rounded-md shrink-0" style={{ width: 22, height: 15, background: c.bg }} />
            <span className="flex-1 text-[14px]">{c.label}</span>
            {i === 0 && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: t.bgAlt, color: t.ink }}>في الوش</span>}
          </div>
        ))}
        <button onClick={() => { setEditOpen(false); setMonthOpen(true); }} className="mt-6 w-full flex items-center justify-between px-3 py-3 rounded-xl text-[14px]" style={{ background: t.bgAlt }}>
          <span>كارت الشهر: الليميت والالتزامات</span><ChevronRight size={16} />
        </button>
        <div className="text-[13px] font-semibold mt-6">Accounts on the accounts card</div>
        <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>Pick up to 6, in the order you tap them. None picked = your first 4.</div>
        <div className="flex flex-wrap gap-2">
          {accounts.map((a) => {
            const ids = state.meta.extras?.homeAccounts || [];
            const idx = ids.indexOf(a.id);
            const on = idx >= 0;
            return (
              <button key={a.id} onClick={() => onSaveHomeAccounts(on ? ids.filter((x) => x !== a.id) : ids.length >= 6 ? ids : [...ids, a.id])}
                className="flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px]"
                style={{ border: `1.5px solid ${on ? t.ink : t.line}`, background: on ? t.bgAlt : "transparent", opacity: !on && ids.length >= 6 ? 0.45 : 1 }}>
                {on && <span className="rounded-full flex items-center justify-center text-[10px] font-bold" style={{ width: 17, height: 17, background: t.ink, color: "#fff" }}>{idx + 1}</span>}
                {a.name}
              </button>
            );
          })}
        </div>
      </Sheet>
      <MonthCardSheet open={monthOpen} onClose={() => setMonthOpen(false)} state={state} currency={currency} spent={mc.spent} skipped={mc.skipped} onSave={onSaveMonthCard} />
    </div></Screen>
  );
}

/* Month card settings: your own monthly limit, and which categories are
   commitments (not counted). Starts with your recurring payments and installments. */
export function MonthCardSheet({ open, onClose, state, currency, spent, skipped, onSave, hideTotals }) {
  const t = useTheme();
  const cfg = monthCardConfig(state);
  const [limit, setLimit] = useState("");
  useEffect(() => { if (open) setLimit(cfg.limit ? String(cfg.limit) : ""); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const ex = new Set(cfg.exclude);
  const toggle = (id) => { const n = new Set(ex); n.has(id) ? n.delete(id) : n.add(id); onSave({ limit: cfg.limit, exclude: [...n] }); };
  const groups = state.categories.filter((c) => !c.parentId && (c.type === "expense" || c.type === "both") && !isNotSpending(state, c.id));
  return (
    <Sheet open={open} onClose={onClose} title="كارت الشهر">
      <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>الليميت بتاعك للشهر ({currency})</div>
      <div className="flex gap-2">
        <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="مثلاً 15000"
          className="flex-1 px-3 py-2.5 rounded-xl text-[15px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
        <button onClick={() => { onSave({ limit: Number(limit) || 0, exclude: cfg.exclude }); onClose(); }} className="px-4 rounded-xl text-[14px] font-semibold" style={{ background: t.ink, color: "#fff" }}>حفظ</button>
      </div>
      {!hideTotals && <div className="text-[12px] mt-2" style={{ color: t.textSoft }}>الشهر ده: صرفت {fmtNum(spent)} · ومش محسوب {fmtNum(skipped)} التزامات</div>}

      <div className="text-[13px] font-semibold mt-5">الالتزامات (مش بتتحسب في الكارت)</div>
      <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>دوس على أي فئة تشيلها أو تضيفها. الغامق = مش محسوب.</div>
      {groups.map((g) => {
        const kids = state.categories.filter((c) => c.parentId === g.id);
        const hue = categoryHue(state.categories, g.id);
        const gOn = ex.has(g.id);
        return (
          <div key={g.id} className="rounded-2xl p-2.5 mb-2" style={{ border: `1px solid ${t.line}` }}>
            <button onClick={() => toggle(g.id)} className="flex items-center justify-between w-full text-[13px] font-semibold">
              <span style={{ color: hue }}>{g.name}</span>
              <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: gOn ? t.ink : t.bgAlt, color: gOn ? "#fff" : t.textSoft }}>{gOn ? "المجموعة كلها مش محسوبة" : "المجموعة كلها"}</span>
            </button>
            {kids.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">
              {kids.map((k) => {
                const on = gOn || ex.has(k.id);
                return (
                  <button key={k.id} disabled={gOn} onClick={() => toggle(k.id)} className="px-2.5 py-1.5 rounded-full text-[12px]"
                    style={{ background: on ? hue : "transparent", color: on ? "#fff" : t.text, border: `1px solid ${on ? hue : t.line}`, opacity: gOn ? 0.6 : 1 }}>{k.name}</button>
                );
              })}
            </div>}
          </div>
        );
      })}
      {cfg.custom && <button onClick={() => onSave({ limit: cfg.limit, exclude: committedCategories(state) })} className="mt-2 text-[13px]" style={{ color: t.ink }}>رجّع الالتزامات للافتراضي (الأقساط والمصاريف المتكررة)</button>}
    </Sheet>
  );
}
