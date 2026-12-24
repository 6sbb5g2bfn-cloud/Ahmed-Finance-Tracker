import { useMemo, useRef, useState, useEffect } from "react";
import {
  Settings as SettingsIcon, Eye, EyeOff, ScanLine, Plus, ArrowLeftRight, ChevronRight, CalendarClock,
  AlertTriangle, CreditCard, TrendingUp, SlidersHorizontal, RefreshCw, ChevronUp, ChevronDown, Moon, ShieldCheck, Sparkles,
  Search, Landmark, Gem, Users, BarChart3,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { categoryHue, categoryPath } from "../lib/categories";
import { fmtNum, fmtDate, todayISO, daysBetween, addMonthsISO, thisMonthKey } from "../lib/utils";
import { totalBalance, totalAssetsValue, assetGain, accountValue, frequentTransactions, upcomingPayments, totalOwed, investAccountsList, investValueTotal } from "../lib/calculations";
import { LiquidGlass, Screen, Card, CategoryIcon, Odometer, Sheet } from "../components/ui";
import BrandLogo from "../components/BrandLogo";
import { brandOf } from "../lib/brands";
import { monthCard, monthCardConfig, committedCategories, topGroups, homeAlerts, homeLayout, HOME_SECTIONS } from "../lib/home";
import { cardStyle, cardSkin } from "../lib/cardStyles";
import { salaryFlow, defaultFlowMonth, dailySpending } from "../lib/flow";
import { lastSalary, comingUp } from "../lib/plan";
import { HouseholdCard, houseMonth, sharedOwners } from "../components/Shared";
import { SalaryBar } from "../components/SalaryFlow";
import { WalletStack, cardBg } from "../components/Wallet";
import { plain } from "../components/Ledger";
import { walletCards, QuickRow, NextUp } from "../components/HomeWallet";
import { isNotSpending } from "../lib/calculations";
import { emergencyConfig, isEmergencyConfigured, fundGoal, fundCoverageMonths } from "../lib/emergency";
import { zakatConfig, zakatDate, computeZakat, paidInfo } from "../lib/zakat";
import { L, isAr, dateLocale } from "../lib/i18n";
import { LetterLine } from "./Letter";
import { BankLine } from "./Bank";

const greeting = () => { const h = new Date().getHours(); return h < 12 ? L("Good morning", "صباح الخير") : h < 18 ? L("Good afternoon", "مساء الخير") : L("Good evening", "مساء النور"); };
const hijriToday = () => { try { return new Intl.DateTimeFormat(isAr() ? "ar-SA-u-ca-islamic-umalqura-nu-latn" : "en-GB-u-ca-islamic-umalqura", { day: "numeric", month: "long" }).format(new Date()); } catch { return ""; } };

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
      <span className="flex-1 text-[13px] truncate" style={{ opacity: show ? 1 : 0, transition: "opacity .2s" }}>{plain(t, a.text)}</span>
      {items.length > 1 && <span className="text-[11px] shrink-0" style={{ color: t.textFaint }}>{(i % items.length) + 1}/{items.length}</span>}
    </button>
  );
}

export default function Dashboard({ state, onNav, onOpenOccurrence, onRepeat, currency, fxRates, moneyHidden, onToggleMoney, onAdd, onOpenTx, onSaveLayout, onSaveName, onRefresh, onSaveHomeAccounts, onSaveMonthCard, onReviewMonth, cardStyleId, onAsk, onPayday, shared, onOpenHousehold, onSaveCardOrder, onSearch, onSaveExtras, onThndr, motion = true }) {
  const t = useTheme();
  const look = cardStyle(cardStyleId);
  const wallet = t.lux || look.family === "wallet"; // the ledger look comes with its own cards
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
  const whole = homeLayout(state), old = (s) => HOME_SECTIONS.find((h) => h.id === s.id)?.old;
  const layout = t.lux ? whole.filter((s) => !old(s)) : whole; // what the wallet already shows isn't offered twice
  const saveLayout = (l) => onSaveLayout(l && t.lux ? [...l, ...whole.filter(old)] : l);

  const mc = useMemo(() => monthCard(state, fxRates), [state, fxRates]);
  const bal = totalBalance(state, fxRates);
  const assetsVal = totalAssetsValue(state, fxRates);
  const gold = state.assets.filter((a) => a.type === "gold").reduce((s, a) => s + (a.currentValue || 0), 0);
  const owed = totalOwed(state);
  const netW = bal + assetsVal - owed;
  const alerts = useMemo(() => homeAlerts(state, fxRates), [state, fxRates]);
  const groups = useMemo(() => topGroups(state, fxRates, 4), [state, fxRates]);
  const frequent = useMemo(() => frequentTransactions(state, 4), [state]);
  const accounts = state.accounts.filter((a) => a.status === "active");
  const picked = (state.meta.extras?.homeAccounts || []).map((id) => accounts.find((a) => a.id === id)).filter(Boolean);
  const cardAccounts = picked.length ? picked.slice(0, 6) : accounts.slice(0, 4);

  // ---- the cards ---- (the wallet has its own; the ones below are for the other card styles)
  const cards = wallet ? walletCards({ state, fxRates, mc, bal, assetsVal, gold, owed, cardAccounts, shared, onSetLimit: () => setMonthOpen(true) }) : [];
  const monthName = new Date().toLocaleDateString(dateLocale(), { month: "long" });
  if (!wallet) cards.push({ id: "month", nav: "reports", label: "This month", bg: t.hero, body: (
    <div>
      <div className="flex justify-between text-[12px]" style={{ color: look.sub }}><span className="truncate">{L(`${monthName} spending · without commitments`, `صرفك في ${monthName} · من غير الالتزامات`)}</span><span>{mc.daysToPayday != null ? L(`${mc.daysToPayday} days to payday`, `${mc.daysToPayday} يوم على المرتب`) : ""}</span></div>
      <div className="flex items-center gap-4 mt-3">
        <Ring pct={mc.pct} label={mc.plan > 0 ? `${Math.round(mc.pct * 100)}%` : "—"} color={mc.over ? look.neg : look.ring} track={look.track} />
        <div className="min-w-0">
          <div className="text-[12px]" style={{ color: look.sub }}>{L("Spent", "صرفت")}</div>
          <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 30, lineHeight: 1.1 }}><Odometer value={mc.spent} /></div>
          <div className="text-[12px]" style={{ color: look.sub }}>{mc.plan > 0 ? L(`of ${fmtNum(mc.plan)} ${currency}`, `من ${fmtNum(mc.plan)} ${currency}`) : currency}</div>
        </div>
      </div>
      <div className="mt-3.5 rounded-xl px-3 py-2 text-[13px]" style={{ background: look.chip }}
        onClick={mc.plan > 0 ? undefined : (e) => { e.stopPropagation(); setMonthOpen(true); }}>
        {mc.plan <= 0 ? <span>{L("Set a limit for the month →", "حدد ليميت للشهر ←")}</span>
          : mc.over ? <span>{L("Over the limit by", "عديت الليميت بـ")} <b>{fmtNum(mc.over)}</b></span>
          : <span>{L("You can spend", "تقدر تصرف")} <b>{fmtNum(mc.perDay)}</b> {L("a day", "في اليوم")} {mc.payday ? L("until payday", "لحد المرتب") : L("until month end", "لآخر الشهر")}</span>}
      </div>
    </div>) });
  if (!wallet) cards.push({ id: "worth", nav: "assets", label: "Net worth", bg: "#0F6E56", body: (
    <div>
      <div className="text-[12px]" style={{ color: look.sub }}>{L("Net worth", "صافي الثروة")}</div>
      <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}><Odometer value={netW} /> <span className="text-[13px] opacity-80">{currency}</span></div>
      {netW > 0 && <div className="flex rounded-full overflow-hidden mt-4" style={{ height: 9, gap: 2 }}>
        <div style={{ flex: Math.max(0, bal), background: look.ring }} /><div style={{ flex: gold, background: "#E2B85C" }} /><div style={{ flex: Math.max(0, assetsVal - gold), background: look.accent2 }} />
      </div>}
      <div className="grid grid-cols-3 gap-2 mt-3 text-[11px]">
        <div><div className="opacity-75">{L("Cash", "كاش")}</div><div className="text-[14px] font-bold">{fmtNum(bal)}</div></div>
        <div><div className="opacity-75">{L("Gold", "دهب")}</div><div className="text-[14px] font-bold">{fmtNum(gold)}</div></div>
        <div><div className="opacity-75">{L("Other assets", "أصول تانية")}</div><div className="text-[14px] font-bold">{fmtNum(assetsVal - gold)}</div></div>
      </div>
    </div>) });
  if (!wallet) cards.push({ id: "accounts", nav: "accounts", label: "Accounts", bg: "#1B1D2A", body: (
    <div>
      <div className="flex justify-between text-[12px]" style={{ color: look.sub }}><span>{L("Accounts", "الحسابات")}</span><span className="flex items-center">{L("All", "الكل")} {accounts.length} <ChevronRight size={13} /></span></div>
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
  if (!wallet && isEmergencyConfigured(state)) {
    const { have: fb, target, pct } = fundGoal(state, fxRates);
    const months = fundCoverageMonths(fb, emergencyConfig(state));
    cards.push({ id: "ef", nav: "emergency", label: "Emergency fund", bg: "#B4441C", body: (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px]" style={{ color: look.sub }}><ShieldCheck size={14} /> {L("Emergency fund", "صندوق الطوارئ")}</div>
          <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 34, lineHeight: 1.1 }}>{Math.round(pct * 100)}%</div>
          <div className="text-[13px] mt-3 opacity-95">{fmtNum(fb)} {L("of", "من")} {fmtNum(target)}</div>
          {months != null && <div className="text-[12px] mt-1" style={{ color: look.sub }}>{L(`Lasts ${months.toFixed(1)} months`, `يكفي ${months.toFixed(1)} شهور`)}</div>}
        </div>
        <LiquidGlass pct={pct} width={84} height={130} top={months != null ? months.toFixed(1) : null} bottom={months != null ? "months" : null}
          color={look.accent2 || "#7FB8CC"} color2={look.ring} glass={look.chip} stroke={look.track} ink={look.text} />
      </div>) });
  }
  if (!wallet) {
    // Gold: today's price per gram updates the value every morning (App.jsx).
    const golds = (state.assets || []).filter((a) => a.type === "gold" && a.weightGrams > 0);
    const ga = state.meta.extras?.goldAuto;
    if (golds.length && ga?.p24) {
      const grams = golds.reduce((s2, a) => s2 + a.weightGrams, 0);
      const val = golds.reduce((s2, a) => s2 + (a.currentValue || 0), 0);
      const bought = golds.filter((a) => assetGain(a) != null), gain = bought.reduce((s2, a) => s2 + assetGain(a), 0); // gifts have no gain
      const hist = Object.entries(state.meta.extras?.goldHistory || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, v]) => v.p24).filter((v) => v > 0);
      const prev = hist.length > 1 ? hist[hist.length - 2] : null;
      const chPct = prev ? (ga.p24 - prev) / prev : null;
      const ch = chPct != null ? val - val / (1 + chPct) : null;
      const W = 260, H = 34, mn = Math.min(...hist), mx = Math.max(...hist);
      const spark = hist.length > 1 ? hist.map((v, i) => `${(i * W) / (hist.length - 1)},${H - 3 - ((v - mn) / Math.max(1, mx - mn)) * (H - 6)}`).join(" ") : null;
      cards.push({ id: "gold", nav: "assets", label: "Gold", bg: "#8A6414", body: (
        <div>
          <div className="flex justify-between items-center text-[12px]" style={{ color: look.sub }}>
            <span>{L("Gold", "الدهب")} · {fmtNum(grams)} {L("g", "جرام")}</span>
            {chPct != null && <span className="px-2 py-0.5 rounded-full font-bold" style={{ background: look.chip, color: chPct >= 0 ? look.ring : look.neg }}>{chPct >= 0 ? "▲" : "▼"} {Math.abs(chPct * 100).toFixed(1)}%</span>}
          </div>
          <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 30, lineHeight: 1.1 }}><Odometer value={val} /> <span className="text-[13px] opacity-80">{currency}</span></div>
          <div className="text-[12px] mt-1" style={{ color: look.sub }}>{ch != null ? `${ch >= 0 ? "+" : "−"}${fmtNum(Math.abs(ch))} ${L("since yesterday", "من امبارح")} · ` : ""}{bought.length ? `${gain >= 0 ? "+" : "−"}${fmtNum(Math.abs(gain))} ${bought.length < golds.length ? L("on what you bought", "على اللي اشتريته") : L("since you bought", "من الشرا")}` : ""}</div>
          {spark && <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="mt-2" preserveAspectRatio="none"><polyline points={spark} fill="none" stroke={look.ring} strokeWidth="2" strokeLinejoin="round" /></svg>}
          <div className="flex justify-between text-[11.5px] mt-1.5" style={{ color: look.sub }}>
            <span>24 · {fmtNum(ga.p24)}/{L("g", "ج")}</span>{ga.p21 ? <span>21 · {fmtNum(ga.p21)}/{L("g", "ج")}</span> : null}<span>{new Date(ga.at || Date.now()).toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit" })}</span>
          </div>
        </div>) });
    }
  }
  if (!wallet) {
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
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: look.sub }}><Moon size={14} /> {L(`Zakat · 1 Shaʿban ${Z.hijriYear}`, `الزكاة · ١ شعبان ${Z.hijriYear}`)}</div>
            <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, lineHeight: 1.1 }}>{fmtNum(shown)} <span className="text-[13px] opacity-80">{currency}</span></div>
            <div className="text-[13px] mt-3 opacity-95">{paid?.total > 0 ? L("Left to pay", "فاضل تدفعه") : days > 0 ? L(`${days} days left`, `فاضل ${days} يوم`) : L("Due", "مستحقة")}</div>
          </div>) });
      }
    }
  }

  // ---- sections ----
  const today = todayISO();
  const rowsPref = state.meta.extras?.homeRows ?? 5; // 3, 5 or 0 = all
  const nRows = rowsPref > 0 ? rowsPref : 1000;
  const tabRows = tab === "today"
    ? state.transactions.filter((x) => x.date === today).slice(0, nRows).map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: x.notes || "", brand: x.type !== "transfer" ? brandOf(x) : null, amount: x.type === "income" ? x.amount : -x.amount, tap: () => onOpenTx(x) }))
    : tab === "upcoming"
      ? upcomingPayments(state, rowsPref > 0 ? 30 : 45).slice(0, nRows).map((u, i) => ({ key: `u${i}`, title: u.name, sub: fmtDate(u.date) + (u.date < today ? " · overdue" : ""), amount: u.amount, upcoming: true, tap: () => onOpenOccurrence(u) }))
      : [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || ""))).slice(0, nRows)
          .map((x) => ({ key: x.id, title: x.type === "transfer" ? "Transfer" : categoryPath(state.categories, x.categoryId) || "—", sub: `${fmtDate(x.date)}${x.notes ? " · " + x.notes : ""}`, brand: x.type !== "transfer" ? brandOf(x) : null, amount: x.type === "income" ? x.amount : x.type === "transfer" ? x.amount : -x.amount, tap: () => onOpenTx(x) }));

  // Card order: yours if set, else accounts first
  const savedOrder = state.meta.extras?.cardOrder || ["accounts", "month", "home", "worth", "ef", "gold", "zakat"];
  const rank = (id) => { const i = savedOrder.indexOf(id); return i < 0 ? 99 : i; };
  cards.sort((a, b) => rank(a.id) - rank(b.id));
  const moveCard = (i, d) => {
    const ids = cards.map((c) => c.id); const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onSaveCardOrder?.([...ids, ...savedOrder.filter((x) => !ids.includes(x))]);
  };

  // ---- the "tap to go deeper" home: every number opens its own page ----
  const nowKey = thisMonthKey();
  const dayTotals = useMemo(() => dailySpending(state, nowKey, fxRates), [state, nowKey, fxRates]);
  const nDays = new Date(Number(nowKey.slice(0, 4)), Number(nowKey.slice(5, 7)), 0).getDate();
  const todayN = Number(todayISO().slice(8, 10));
  const bars = Array.from({ length: nDays }, (_, i) => dayTotals[i + 1]?.total || 0);
  const maxBar = Math.max(1, ...bars);
  const next = useMemo(() => comingUp(state, fxRates, 45).filter((u) => !u.income || u.kind === "salary"), [state, fxRates]);
  const owners = shared ? sharedOwners(shared) : [];
  const house = owners.length ? houseMonth(shared, owners[0].id, nowKey) : null;
  const invList = investAccountsList(state);
  const efOn = isEmergencyConfigured(state);
  const ef = efOn ? fundGoal(state, fxRates) : null;
  const R = (n) => fmtNum(Math.abs(n) >= 100 ? Math.round(n) : n);
  const Tile = ({ icon: I, color, label, value, valueColor, sub, go }) => (
    <Card className="p-3.5 flex flex-col" style={{ minHeight: 118 }} onClick={() => onNav(go)}>
      <span className="rounded-xl flex items-center justify-center" style={{ width: 32, height: 32, background: color + "1F" }}><I size={16} color={color} strokeWidth={2} /></span>
      <div className="text-[12px] mt-2.5" style={{ color: t.textSoft }}>{label}</div>
      <div className="text-[17px] font-bold leading-tight tabular-nums truncate" style={{ color: valueColor || t.text }}><bdi>{value}</bdi></div>
      {sub && <div className="text-[11.5px] mt-0.5 truncate" style={{ color: t.textSoft }}><bdi>{sub}</bdi></div>}
    </Card>
  );
  const nextOut = next.find((u) => u.kind !== "salary");
  const sal = next.find((u) => u.kind === "salary");
  const dIn = (iso) => { const d = daysBetween(todayISO(), iso); return d <= 0 ? L("today", "النهارده") : d === 1 ? L("tomorrow", "بكرة") : L(`in ${d} days`, `بعد ${d} يوم`); };
  const TILE_DEFS = {
    household: house && { icon: Users, color: "#D9488B", label: L("Home money", "مصروف البيت"), value: L(`${R(house.balance)} left`, `فاضل ${R(house.balance)}`), valueColor: house.balance >= 0 ? t.green : t.red, sub: L(`spent ${R(house.spent)} of ${R(house.pot)}`, `اتصرف ${R(house.spent)} من ${R(house.pot)}`), go: "household" },
    accounts: { icon: Landmark, color: "#2E6FD8", label: L("Accounts", "الحسابات"), value: R(bal), sub: L(`${accounts.length} accounts`, `${accounts.length} حساب`), go: "accounts" },
    upcoming: { icon: CalendarClock, color: "#0E8F9A", label: L("Coming up", "الجاي"), value: sal ? L("Payday", "المرتب") : nextOut ? nextOut.name : L("Nothing due", "مفيش حاجة"), sub: sal ? `${dIn(sal.date)}${nextOut ? L(` · then ${nextOut.name}`, ` · وبعده ${nextOut.name}`) : ""}` : nextOut ? `${dIn(nextOut.date)} · ${R(nextOut.amount)}${nextOut.cur !== currency ? " " + nextOut.cur : ""}` : "", go: "upcoming" },
    emergency: efOn && { icon: ShieldCheck, color: t.green, label: L("Emergency fund", "محفظة الطوارئ"), value: R(ef.have), sub: ef.target > 0 ? (ef.pct >= 1 ? L(`target ${R(ef.target)} ✓`, `الهدف ${R(ef.target)} ✓`) : L(`${Math.round(ef.pct * 100)}% of ${R(ef.target)}`, `${Math.round(ef.pct * 100)}% من ${R(ef.target)}`)) : "", go: "emergency" },
    investments: invList.length > 0 && { icon: TrendingUp, color: "#7C5CD6", label: L("Investments", "الاستثمارات"), value: R(investValueTotal(state, fxRates)), sub: invList.map((a) => a.name).join(" · "), go: "investments" },
    assets: { icon: Gem, color: "#B7791F", label: L("Assets", "الأصول"), value: R(assetsVal), sub: L("gold, property…", "دهب، عقارات…"), go: "assets" },
    reports: { icon: BarChart3, color: "#5B4BDB", label: L("Reports", "التقارير"), value: L("Trends", "المقارنات"), sub: L("month by month", "شهر بشهر"), go: "reports" },
  };
  const TILE_NAMES = { household: L("Home money", "مصروف البيت"), accounts: L("Accounts", "الحسابات"), upcoming: L("Coming up", "الجاي"), emergency: L("Emergency fund", "محفظة الطوارئ"), investments: L("Investments", "الاستثمارات"), assets: L("Assets", "الأصول"), reports: L("Reports", "التقارير") };
  const autoTiles = [house ? "household" : "accounts", "upcoming", efOn ? "emergency" : "reports", invList.length ? "investments" : "assets"];
  const tileIds = Array.isArray(state.meta.extras?.homeTiles) ? state.meta.extras.homeTiles : autoTiles;
  const tiles = tileIds.map((id) => TILE_DEFS[id]).filter(Boolean);
  const recent = [...state.transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || ""))).slice(0, rowsPref > 0 ? rowsPref : 1000);

  const SECTION = {
    hero: (
      <div data-tour="hero" data-grow="" onClick={() => onNav("wealth")} className="rounded-[24px] p-5 cursor-pointer active:opacity-90 relative overflow-hidden"
        style={{ background: "radial-gradient(120% 140% at 100% 0%, #7C6CF0 0%, #4F46E5 42%, #312E81 100%)", color: "#fff", boxShadow: "0 14px 30px -16px rgba(49,46,129,.7)" }}>
        <span className="absolute rounded-full pointer-events-none" style={{ width: 190, height: 190, background: "rgba(255,255,255,.08)", insetInlineEnd: -60, bottom: -90 }} />
        <div className="flex justify-between items-center text-[12.5px]"><span className="opacity-80">{L("Net worth", "صافي الثروة")}</span><span className="flex items-center gap-0.5 opacity-85">{L("Details", "التفاصيل")}<ChevronRight size={14} /></span></div>
        <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 32, letterSpacing: -0.8, lineHeight: 1.15 }}><Odometer value={Math.round(netW)} /> <span className="text-[13px] opacity-75">{currency}</span></div>
        <div className="grid grid-cols-3 gap-2 mt-3.5 relative">
          {[[L("Cash", "كاش"), bal, "accounts"], [L("Assets", "أصول"), assetsVal, "assets"], [L("You owe", "عليك"), owed, "debts"]].map(([l, v, go]) => (
            <button key={go} onClick={(e) => { e.stopPropagation(); onNav(go); }} className="rounded-xl px-2.5 py-2 text-start active:opacity-70" style={{ background: "rgba(255,255,255,.14)" }}>
              <div className="text-[11px] opacity-80">{l}</div><div className="text-[14px] font-bold tabular-nums truncate">{R(v)}</div>
            </button>
          ))}
        </div>
      </div>
    ),
    month: (
      <Card className="p-4" onClick={() => onNav("month")}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] truncate" style={{ color: t.textSoft }}>{L(`${monthName} · flexible spending`, `${monthName} · المصروف المرن`)}</span>
          {mc.plan > 0 ? <span className="text-[11.5px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: mc.over ? t.red + "1F" : t.green + "1F", color: mc.over ? t.red : t.green }}>{mc.over ? L(`Over by ${R(mc.over)}`, `زيادة ${R(mc.over)}`) : L(`${R(mc.perDay)} a day left`, `${R(mc.perDay)} في اليوم`)}</span>
            : <button onClick={(e) => { e.stopPropagation(); setMonthOpen(true); }} className="text-[11.5px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ background: t.bgAlt, color: t.ink }}>{L("Set a limit", "حدد ليميت")}</button>}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5"><span style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 26, letterSpacing: -0.5 }}><Odometer value={Math.round(mc.spent)} /></span><span className="text-[12.5px]" style={{ color: t.textSoft }}>{mc.plan > 0 ? L(`of ${R(mc.plan)}`, `من ${R(mc.plan)}`) : currency}</span></div>
        {mc.plan > 0 && <div className="mt-2 rounded-full overflow-hidden" style={{ height: 6, background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, mc.pct * 100)}%`, background: mc.over ? t.red : t.ink }} /></div>}
        <svg viewBox={`0 0 ${nDays * 10} 46`} width="100%" height="46" preserveAspectRatio="none" className="mt-2.5" style={{ transform: isAr() ? "scaleX(-1)" : "none" }}>
          {bars.map((v, i) => { const h = v ? Math.max(3, (v / maxBar) * 42) : 2; return <rect key={i} x={i * 10 + 1.5} y={46 - h} width="7" height={h} rx="2" fill={i + 1 > todayN ? t.line : "#F08A4B"} opacity={v ? 0.92 : 0.4} />; })}
        </svg>
        <div className="flex items-center gap-0.5 text-[12px] mt-1.5" style={{ color: t.ink }}>{L("See where it went", "شوف راحت فين")}<ChevronRight size={13} /></div>
      </Card>
    ),
    tiles: tiles.length > 0 && <div className="grid grid-cols-2 gap-2.5">{tiles.map((x, i) => <div key={x.go} className={tiles.length % 2 && i === tiles.length - 1 ? "col-span-2" : ""}><Tile {...x} /></div>)}</div>,
    recent: (
      <Card className="py-1">
        <div className="flex items-center justify-between px-4 pt-2.5 pb-1"><span className="text-[13px] font-bold">{L("Recent", "آخر المعاملات")}</span>
          <button onClick={() => onNav("transactions")} className="flex items-center gap-0.5 text-[12.5px] font-semibold" style={{ color: t.ink }}>{L("See all", "الكل")}<ChevronRight size={13} /></button></div>
        {recent.length === 0 && <div className="py-5 text-center text-[13px]" style={{ color: t.textFaint }}>{L("No transactions yet", "مفيش معاملات لسه")}</div>}
        {recent.map((x, i) => {
          const acc = state.accounts.find((a) => a.id === x.accountId);
          const c = acc?.currency || currency;
          const title = x.type === "transfer" ? `${acc?.name || ""} → ${state.accounts.find((a) => a.id === x.toAccountId)?.name || ""}` : (x.notes || categoryPath(state.categories, x.categoryId));
          const sub = `${fmtDate(x.date)} · ${x.type === "transfer" ? L("Transfer", "تحويل") : (x.notes ? categoryPath(state.categories, x.categoryId) : acc?.name || "")}`;
          const br = x.type !== "transfer" ? brandOf(x) : null;
          const hue = categoryHue(state.categories, x.categoryId);
          const cat = state.categories.find((cc) => cc.id === x.categoryId);
          return (
            <button key={x.id} onClick={() => onOpenTx(x)} className="w-full flex items-center gap-3 px-4 py-2.5 text-start active:opacity-60" style={{ borderTop: i === 0 ? "none" : `1px solid ${t.line}` }}>
              {br ? <BrandLogo brand={br} size={34} radius={11} /> : <span className="rounded-xl flex items-center justify-center shrink-0" style={{ width: 34, height: 34, background: (x.type === "transfer" ? t.ink : hue) + "1F" }}>{x.type === "transfer" ? <ArrowLeftRight size={15} color={t.ink} /> : <CategoryIcon category={cat} color={hue} size={15} />}</span>}
              <div className="flex-1 min-w-0"><div className="text-[13.5px] font-semibold truncate"><bdi>{title}</bdi></div><div className="text-[11.5px] truncate" style={{ color: t.textSoft }}><bdi>{plain(t, sub)}</bdi></div></div>
              <div className="text-end shrink-0"><div className="text-[13.5px] font-bold tabular-nums" style={{ color: x.type === "income" ? t.green : t.text }}>{x.type === "income" ? "+" : x.type === "transfer" ? "" : "−"}{R(x.amount)}</div>{c !== currency && <div className="text-[10.5px]" style={{ color: t.textSoft }}>{c}</div>}</div>
            </button>
          );
        })}
      </Card>
    ),
    // the wallet already holds a home money card
    household: shared?.withMe?.length > 0 && !(wallet && layout.some((s) => s.id === "cards" && s.on)) ? <HouseholdCard shared={shared} onOpen={onOpenHousehold} /> : null,
    cards: wallet ? <WalletStack cards={cards} onOpen={onNav} /> : <div><CardStack key={cards.map((c) => c.id).join()} cards={cards} onOpen={onNav} look={look} motion={motion} /></div>,
    flow: (() => { const fl = salaryFlow(state, defaultFlowMonth(state, fxRates), fxRates); return fl.total > 0 ? (
      <Card className="p-4"><SalaryBar flow={fl} currency={currency} />
        <button onClick={() => onNav("reports")} className="mt-1 text-[12px] font-semibold" style={{ color: t.ink }}>{t.lux ? "See the full flow" : "See the full flow →"}</button></Card>) : null; })(),
    alerts: alerts.length ? <AlertStrip items={alerts} onTap={(a) => (a.ref ? onOpenOccurrence(a.ref) : a.nav && onNav(a.nav))} /> : null,
    next: <NextUp state={state} fxRates={fxRates} rows={nRows} onOpen={onOpenOccurrence} onPayday={onPayday} onAll={() => onNav("upcoming")} />,
    quick: wallet ? <QuickRow onThndr={onThndr} onAdd={onAdd} onSendHome={shared && !shared.self && shared.withMe?.length ? () => onNav("household", { send: true }) : null} /> : (
      <div>
        <div className="flex gap-2">
          {[["scan", L("Scan receipt", "صوّر فاتورة"), ScanLine, true], ["expense", L("Expense", "مصروف"), Plus], ["transfer", L("Transfer", "تحويل"), ArrowLeftRight]].map(([k, l, I, main]) => (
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
        <div className="flex justify-between items-center px-1 mb-2"><span className="text-[13px] font-bold">{L("Top 4 this month", "أكتر ٤ فئات الشهر ده")}</span><ChevronRight size={15} color={t.textSoft} /></div>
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
          {[["today", L("Today", "النهارده")], ["upcoming", L("Coming up", "الجاي")], ["recent", L("Recent", "آخر المعاملات")]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="flex-1 py-1.5 rounded-lg text-[12.5px]"
              style={{ background: tab === k ? t.card : "transparent", fontWeight: tab === k ? 700 : 500, color: tab === k ? t.text : t.textSoft }}>{l}</button>
          ))}
        </div>
        <div className="mt-1">
          {tabRows.length === 0 && <div className="py-5 text-center text-[13px]" style={{ color: t.textFaint }}>{tab === "today" ? L("Nothing recorded today yet", "مفيش معاملات النهارده لسه") : tab === "upcoming" ? L("Nothing due this month", "مفيش حاجة مستحقة الشهر ده") : L("No transactions yet", "مفيش معاملات لسه")}</div>}
          {tabRows.map((r, i) => (
            <button key={r.key} onClick={r.tap} className="w-full flex items-center justify-between px-2 py-2.5 text-left" style={{ borderBottom: i === tabRows.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <div className="flex items-center gap-2.5 min-w-0">{r.brand && <BrandLogo brand={r.brand} size={30} radius={9} />}<div className="min-w-0"><div className="text-[13px] font-semibold truncate">{r.title}</div>{r.sub && <div className="text-[11px] truncate" style={{ color: t.textSoft }}>{plain(t, r.sub)}</div>}</div></div>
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
    [next[i], next[j]] = [next[j], next[i]]; saveLayout(next);
  };

  return (
    <Screen><div onTouchStart={onPullStart} onTouchMove={onPullMove} onTouchEnd={onPullEnd} style={{ animation: "ml-fadein .3s ease" }}>
      <style>{`@keyframes ml-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="flex justify-center items-center gap-1.5 text-[12px] overflow-hidden" style={{ height: pull, opacity: Math.min(1, pull / 50), color: t.ink, transition: pullStart.current == null ? "height .3s ease" : "none" }}>
        <RefreshCw size={16} style={{ transform: refreshing ? undefined : `rotate(${pull * 4}deg)`, animation: refreshing ? "ml-spin .8s linear infinite" : "none" }} />
        <span>{refreshing ? L("Refreshing…", "بيحدّث…") : pull > 60 ? L("Release to refresh", "سيب للتحديث") : L("Pull to refresh", "اسحب للتحديث")}</span>
      </div>
      <style>{`@keyframes ml-fadein{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
      {wallet && t.lux ? (
        <div className="px-5 pt-1 flex items-center justify-between gap-2" data-no-tr style={{ minHeight: 60 }}>
          <div className="min-w-0">
            <h1 className="truncate" style={{ fontSize: "min(21px, 5.3vw)", lineHeight: "28px", letterSpacing: isAr() ? 0 : -0.3 }}>{new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })}</h1>
            <div className="text-[13px] truncate" style={{ lineHeight: "18px", color: t.textSoft }}>{hijriToday()}</div>
          </div>
          <div className="flex shrink-0" style={{ marginInlineEnd: -12 }}>
            {onSearch && <button onClick={onSearch} aria-label={L("Search or ask", "دوّر أو اسأل")} className="flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44 }}><Search size={22} /></button>}
            <button data-tour="hide" onClick={onToggleMoney} aria-label={moneyHidden ? L("Show amounts", "اظهر الأرقام") : L("Hide amounts", "اخفي الأرقام")} aria-pressed={moneyHidden} className="flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44 }}>{moneyHidden ? <EyeOff size={22} /> : <Eye size={22} />}</button>
          </div>
        </div>
      ) : wallet ? (
        <div className="px-4 pt-2 flex items-center justify-between gap-2" data-no-tr>
          <div className="min-w-0">
            <div className="text-[12.5px] truncate" style={{ lineHeight: "17px", color: t.textSoft }}>{new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })} · {hijriToday()}</div>
            <h1 className="font-bold truncate" style={{ fontFamily: FONT_DISPLAY, fontSize: "min(20px, 5.05vw)", lineHeight: "27px", marginTop: 2, letterSpacing: isAr() ? 0 : -0.3 }}>{greeting()}{state.meta.extras?.displayName ? L(`, ${state.meta.extras.displayName}`, ` يا ${state.meta.extras.displayName}`) : ""}</h1>
          </div>
          <div className="flex gap-2 shrink-0">
            {onSearch && <button onClick={onSearch} aria-label={L("Search or ask", "دوّر أو اسأل")} className="rounded-full flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44, background: t.card, border: `1px solid ${t.line}` }}><Search size={18} color={t.text} /></button>}
            <button data-tour="hide" onClick={onToggleMoney} aria-label={moneyHidden ? L("Show amounts", "اظهر الأرقام") : L("Hide amounts", "اخفي الأرقام")} className="rounded-full flex items-center justify-center active:opacity-60"
              style={{ width: 44, height: 44, background: moneyHidden ? t.ink : t.card, border: `1px solid ${moneyHidden ? t.ink : t.line}` }}>{moneyHidden ? <EyeOff size={18} color="#fff" /> : <Eye size={18} color={t.text} />}</button>
          </div>
        </div>
      ) : (
      <div className="px-4 pt-6 flex items-center justify-between">
        <div className="min-w-0">
          <div className="text-[12px]" style={{ color: t.textSoft }}>{new Date().toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long" })} · {hijriToday()}</div>
          <div className="text-[21px] font-bold mt-0.5" style={{ fontFamily: FONT_DISPLAY }}>{greeting()}{state.meta.extras?.displayName ? L(`, ${state.meta.extras.displayName}`, ` يا ${state.meta.extras.displayName}`) : ""}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onAsk && <button onClick={onAsk} aria-label="Ask" className="flex items-center gap-1 px-2.5 rounded-full text-[12px] font-bold"
            style={{ height: 36, background: `linear-gradient(135deg, ${t.ink}, ${t.ink}bb)`, color: "#fff" }}><Sparkles size={14} />{L("Ask", "اسأل")}</button>}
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
      )}

      {onSearch && !wallet && (
        <div className="px-4 mt-3">
          <button onClick={onSearch} className="w-full flex items-center gap-2 rounded-2xl px-3.5 text-start active:opacity-70" style={{ height: 44, background: t.card, border: `1px solid ${t.line}`, color: t.textFaint }}>
            <Search size={16} /><span className="text-[14px] truncate">{L("Search or jump to any screen…", "دوّر أو روح لأي شاشة…")}</span>
          </button>
        </div>
      )}
      <div className="l-lines">
        <LetterLine state={state} fxRates={fxRates} onOpen={() => onNav("letter")} />
        <BankLine state={state} onOpen={() => onNav("bank")} />
      </div>
      {(() => {
        const sal = onPayday && lastSalary(state);
        if (!sal || state.meta.extras?.payday?.done?.[sal.id] || daysBetween(sal.date, todayISO()) > 7) return null;
        return (
          <div className="px-4 mt-3">
            <button onClick={onPayday} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 text-start"
              style={t.lux ? { background: t.ink, color: "#fff" } : { background: "linear-gradient(135deg, #0F8A63, #2E9E78)", color: "#fff", boxShadow: "0 10px 24px -14px rgba(10,80,60,.6)" }}>
              <span><span className="block text-[14px] font-bold">{t.lux ? L("Your salary is in", "المرتب نزل") : L("Salary’s in 🎉 Split it", "المرتب نزل 🎉 قسّمه")}</span><span className="block text-[12px] opacity-85">{L("Every part goes to its place in one tap", "كل جزء يروح مكانه في لمسة واحدة")}</span></span>
              {t.lux ? <ChevronRight size={19} /> : <span className="text-[18px]">›</span>}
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
        const nm = new Date(prev + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "long" });
        return (
          <div className="px-4 mt-3">
            <button onClick={() => onReviewMonth(prev)} className="w-full flex items-center justify-between rounded-2xl px-4 py-3 text-start"
              style={t.lux ? { background: t.ink, color: "#fff" } : { background: `linear-gradient(135deg, ${t.ink}, ${t.ink}cc)`, color: "#fff", boxShadow: "0 10px 24px -14px rgba(20,20,60,.6)" }}>
              <span><span className="block text-[14px] font-bold">{L(`Close ${nm}`, `قفّل شهر ${nm}`)}</span><span className="block text-[12px] opacity-80">{L("See how the month went, in a second", "شوف الشهر عدّى إزاي في ثانية")}</span></span>
              {t.lux ? <ChevronRight size={19} /> : <span className="text-[18px]">✓</span>}
            </button>
          </div>
        );
      })()}
      {layout.filter((s) => s.on && SECTION[s.id]).map((s) => <div key={s.id} className={`${t.lux && s.id === "cards" ? "px-3.5" : "px-4"} ${t.lux ? (s.id === "cards" ? "mt-2.5" : "mt-5") : wallet ? "mt-3.5" : "mt-3"}`}>{SECTION[s.id]}</div>)}

      <div className="px-4 mt-4 flex justify-center">
        <button onClick={() => setEditOpen(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium" style={{ color: t.textSoft, border: t.lux ? "none" : `1px solid ${t.line}`, minHeight: t.lux ? 44 : undefined }}>
          {!t.lux && <SlidersHorizontal size={13} />} {L("Edit home", "تخصيص الصفحة")}
        </button>
      </div>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit home">
        <button data-no-tr onClick={() => { setEditOpen(false); onNav("settings", { open: "look" }); }} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 50, fontSize: 15, marginBottom: 14, borderBottom: `1px solid ${t.line}` }}>{L("Background and cards", "الخلفية والكروت")}<ChevronRight size={17} color={t.textSoft} /></button>
        <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>{t.lux ? L("Your name, for the monthly report", "اسمك، علشان الريبورت الشهري") : "Your name (for the greeting)"}</div>
        <input defaultValue={state.meta.extras?.displayName || ""} placeholder={L("Your name", "اسمك")} onBlur={(e) => onSaveName(e.target.value.trim())}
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
              <span className="flex-1 text-[14px]">{plain(t, meta?.label)}</span>
              <button onClick={() => saveLayout(layout.map((x) => (x.id === s.id ? { ...x, on: !x.on } : x)))} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: s.on ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
                <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: s.on ? 22 : 2 }} />
              </button>
            </div>
          );
        })}
        <button onClick={() => onSaveLayout(null)} className="mt-3 text-[13px]" style={{ color: t.ink }}>Reset to default</button>
        {!t.lux && <>
        <div className="text-[13px] font-semibold mt-6">{L("Shortcut tiles", "المربعات")}</div>
        <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>{L("Pick which tiles show, in the order you tap them.", "اختار المربعات اللي تظهر، بالترتيب اللي تدوس بيه.")}</div>
        <div className="flex flex-wrap gap-2">
          {Object.keys(TILE_NAMES).map((id) => {
            const on = tileIds.includes(id); const n = tileIds.indexOf(id) + 1; const avail = !!TILE_DEFS[id];
            return (
              <button key={id} disabled={!avail} onClick={() => onSaveExtras?.({ homeTiles: on ? tileIds.filter((x) => x !== id) : [...tileIds, id] })}
                className="px-3 py-1.5 rounded-full text-[12.5px] font-medium flex items-center gap-1.5" style={{ background: on ? t.ink : t.bgAlt, color: on ? "#fff" : t.text, opacity: avail ? 1 : 0.4 }}>
                {on && <span className="text-[10.5px] font-bold rounded-full flex items-center justify-center" style={{ width: 16, height: 16, background: "rgba(255,255,255,.25)" }}>{n}</span>}{TILE_NAMES[id]}
              </button>
            );
          })}
        </div>
        <button onClick={() => onSaveExtras?.({ homeTiles: null })} className="mt-2 text-[12.5px]" style={{ color: t.ink }}>{L("Automatic tiles", "مربعات تلقائية")}</button>
        </>}
        <div className="text-[13px] font-semibold mt-6">{L("Rows in lists", "عدد الصفوف في القوايم")}</div>
        <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>{t.lux ? L("For Coming up and Recent activity.", "في الجاي وآخر المعاملات.") : L("For Today · Coming up · Recent and Recent activity.", "في النهارده · الجاي · الأخير وآخر المعاملات.")}</div>
        <div className="flex gap-2">
          {[[3, "3"], [5, "5"], [0, L("All", "الكل")]].map(([v, lbl]) => (
            <button key={v} onClick={() => onSaveExtras?.({ homeRows: v })} className="flex-1 py-2 rounded-xl text-[13px] font-semibold" style={{ background: rowsPref === v ? t.ink : t.bgAlt, color: rowsPref === v ? "#fff" : t.text }}>{lbl}</button>
          ))}
        </div>
        <div className="text-[13px] font-semibold mt-6">{L("Card order", "ترتيب الكروت")}</div>
        <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>{L("The top one shows first.", "اللي فوق هو اللي يظهر في الوش.")}</div>
        {cards.map((c, i) => (
          <div key={c.id} className="flex items-center gap-2 py-2" style={{ borderBottom: `1px solid ${t.line}` }}>
            <div className="flex flex-col">
              <button onClick={() => moveCard(i, -1)} disabled={i === 0} aria-label="Move up" className="p-0.5" style={{ opacity: i === 0 ? 0.3 : 1 }}><ChevronUp size={16} /></button>
              <button onClick={() => moveCard(i, 1)} disabled={i === cards.length - 1} aria-label="Move down" className="p-0.5" style={{ opacity: i === cards.length - 1 ? 0.3 : 1 }}><ChevronDown size={16} /></button>
            </div>
            <span className="rounded-md shrink-0" style={{ width: 22, height: 15, background: c.look ? cardBg(c.look) : c.bg }} />
            <span className="flex-1 text-[14px]">{t.lux ? c.name : c.label}</span>
            {i === 0 && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: t.bgAlt, color: t.ink }}>{L("On top", "في الوش")}</span>}
          </div>
        ))}
        <button onClick={() => { setEditOpen(false); setMonthOpen(true); }} className="mt-6 w-full flex items-center justify-between px-3 py-3 rounded-xl text-[14px]" style={{ background: t.bgAlt }}>
          <span>{L("Month card: limit and commitments", "كارت الشهر: الليميت والالتزامات")}</span><ChevronRight size={16} />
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
    <Sheet open={open} onClose={onClose} title={L("Month card", "كارت الشهر")}>
      <div className="text-[12px] mb-1" style={{ color: t.textSoft }}>{L(`Your limit for the month (${currency})`, `الليميت بتاعك للشهر (${currency})`)}</div>
      <div className="flex gap-2">
        <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={L("e.g. 15000", "مثلاً 15000")}
          className="flex-1 px-3 py-2.5 rounded-xl text-[15px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
        <button onClick={() => { onSave({ limit: Number(limit) || 0, exclude: cfg.exclude }); onClose(); }} className="px-4 rounded-xl text-[14px] font-semibold" style={{ background: t.ink, color: "#fff" }}>{L("Save", "حفظ")}</button>
      </div>
      {!hideTotals && <div className="text-[12px] mt-2" style={{ color: t.textSoft }}>{L(`This month: spent ${fmtNum(spent)} · not counted ${fmtNum(skipped)} commitments`, `الشهر ده: صرفت ${fmtNum(spent)} · ومش محسوب ${fmtNum(skipped)} التزامات`)}</div>}

      <div className="text-[13px] font-semibold mt-5">{L("Commitments (not counted on the card)", "الالتزامات (مش بتتحسب في الكارت)")}</div>
      <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>{L("Tap a category to add or remove it. Dark = not counted.", "دوس على أي فئة تشيلها أو تضيفها. الغامق = مش محسوب.")}</div>
      {groups.map((g) => {
        const kids = state.categories.filter((c) => c.parentId === g.id);
        const hue = categoryHue(state.categories, g.id);
        const gOn = ex.has(g.id);
        return (
          <div key={g.id} className="rounded-2xl p-2.5 mb-2" style={{ border: `1px solid ${t.line}` }}>
            <button onClick={() => toggle(g.id)} className="flex items-center justify-between w-full text-[13px] font-semibold">
              <span style={{ color: hue }}>{g.name}</span>
              <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: gOn ? t.ink : t.bgAlt, color: gOn ? "#fff" : t.textSoft }}>{gOn ? L("Whole group not counted", "المجموعة كلها مش محسوبة") : L("Whole group", "المجموعة كلها")}</span>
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
      {cfg.custom && <button onClick={() => onSave({ limit: cfg.limit, exclude: committedCategories(state) })} className="mt-2 text-[13px]" style={{ color: t.ink }}>{L("Reset commitments to default (installments and recurring)", "رجّع الالتزامات للافتراضي (الأقساط والمصاريف المتكررة)")}</button>}
    </Sheet>
  );
}
