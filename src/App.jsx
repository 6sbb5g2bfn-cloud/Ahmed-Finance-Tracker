import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "./lib/supabaseClient";
import { LIGHT, DARK, FONT_UI, isStart, setHues } from "./lib/constants";
import { debtRemaining, goalRequiredMonthly, installmentRemaining, RETURN_CATEGORY, accountBalance, accountValue, isInvestAccount } from "./lib/calculations";
import { todayISO, postedAmountForDate, isMoneyHidden, setMoneyHidden, fmtNum, uid } from "./lib/utils";
import * as db from "./lib/db";
import { ThemeCtx } from "./context/ThemeContext";
import { Sheet, Toast, HomeSkeleton, NavCtx } from "./components/ui";
import { SealLoader } from "./components/Ledger";
import { Backdrop } from "./components/Backdrop";
import BottomNav from "./components/BottomNav";
import MenuScreen from "./screens/Menu";
import { MonthListScreen, CategoryScreen } from "./screens/Hub";
import { setLang, setSpeech, L } from "./lib/i18n";
import { startTranslator, stopTranslator } from "./lib/phrasebook";
import Auth from "./screens/Auth";
import Dashboard, { MonthCardSheet } from "./screens/Dashboard";
import TransactionsScreen, { TransactionForm } from "./screens/Transactions";
import { AccountForm, AccountPage } from "./screens/Accounts";
import AskPanel from "./components/Ask";
import DayAdd from "./components/DayAdd";
import StatementImport from "./screens/StatementImport";
import SubscriptionsScreen from "./screens/Subscriptions";
import FxWatch from "./screens/FxWatch";
import WhatIf from "./screens/WhatIf";
import { PaydayPlan, FreedomScreen } from "./components/Plan";
import MonthlyReport from "./components/MonthlyReport";
import { HouseholdScreen, ShareSettings, ownerHousehold } from "./components/Shared";
import { widgetSnapshot } from "./lib/widget";
import { switched, waiting, wants } from "./lib/alerts";
import { sounds, setSoundsEnabled } from "./lib/sound";
import { MonthClose } from "./components/SalaryFlow";
import { monthReview } from "./lib/flow";
import AssetsScreen, { AssetForm, SellAssetForm, AssetPage } from "./screens/Assets";
import BudgetsScreen, { BudgetForm } from "./screens/Budgets";
import { RecurringForm } from "./screens/Recurring";
import InstallmentsDebtsScreen, { InstallmentForm, DebtForm, RecordPaymentForm, RecurringPayForm } from "./screens/InstallmentsDebts";
import SavingsGoalsScreen, { SavingsGoalForm } from "./screens/SavingsGoals";
import ReportsScreen from "./screens/Reports";
import SettingsScreen from "./screens/Settings";
import EmergencyFundScreen, { EmergencyFundSetupForm } from "./screens/EmergencyFund";
import ZakatScreen from "./screens/Zakat";
import PotsScreen from "./screens/Pots";
import PlansScreen, { PlanPage } from "./screens/Plans";
import MatchScreen from "./screens/Match";
import LetterScreen from "./screens/Letter";
import BankScreen from "./screens/Bank";
import { fromBank, learnCard } from "./lib/bank";
import { feeEntry, feeOf, instaFee, withFees } from "./lib/fees";
import { adjustCategory } from "./lib/match";
import { placeFor } from "./lib/places";
import PlaceScreen from "./places/PlaceScreen";
import { savedPlans } from "./lib/plans";
import ThndrUpdate from "./components/ThndrUpdate";
import { potPatch, deposits, logged, movedFor, returnRows } from "./lib/potmoves";
import { patchItem, safetyPot, savedPots, setLooks, shareReturn, thndrAccount, tr } from "./lib/pots";
import { salaryExpected } from "./lib/home";
import WrappedStory from "./components/WrappedStory";
import { loadAppearance, saveAppearanceLocal, applyFonts, themeTokens, themeForcesDark, themeOf, isLux } from "./lib/appearance";
import { buildWrapped, lastMonthKey } from "./lib/wrapped";
import LockScreen from "./components/LockScreen";
import TourRoom from "./tour/TourRoom";
import Welcome from "./tour/Welcome";
import { closeOpening } from "./lib/opening";
import { onLink } from "./lib/links";
import { registerFaceId } from "./lib/webauthn";
import { enablePush, disablePush } from "./lib/push";

// Page names for the trail on top (Home › Wealth › Accounts).
const TITLES = {
  dashboard: ["Home", "الرئيسية"], transactions: ["Activity", "المعاملات"], wealth: ["Wealth", "الثروة"], menu: ["Menu", "القائمة"],
  accounts: ["Accounts", "الحسابات"], assets: ["Assets", "الأصول"], investments: ["Investments", "الاستثمارات"], emergency: ["Emergency fund", "محفظة الطوارئ"], funds: ["Pots", "الصناديق"],
  debts: ["Debts & installments", "الأقساط والديون"], zakat: ["Zakat", "الزكاة"], month: ["This month", "الشهر ده"], upcoming: ["Coming up", "الجاي"],
  household: ["Home money", "مصروف البيت"], budgets: ["Budgets", "الميزانيات"], recurring: ["Recurring & bills", "المتكرر والفواتير"],
  subscriptions: ["Subscriptions", "الاشتراكات"], goals: ["Savings goals", "أهداف الادخار"], whatif: ["What if…", "ماذا لو…"], fx: ["Rate watch", "سعر الصرف"],
  plans: ["My plans", "خططي"], plan: ["Plan", "خطة"], match: ["Match my balances", "طابق الأرصدة"], letter: ["Friday letter", "جواب الجمعة"], bank: ["Bank messages", "رسايل البنك"],
  freedom: ["Freedom timeline", "الالتزامات لحد ما تخلص"], reports: ["Reports", "التقارير"],
  import: ["Import a statement", "استيراد كشف حساب"], settings: ["Settings", "الإعدادات"],
};
const routeTitle = (r) => r.params?.name || (TITLES[r.id] ? L(...TITLES[r.id]) : r.id);

/* =========================================================================
   ROOT — decides Auth vs the signed-in app based on the Supabase session.
   ========================================================================= */
export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still checking, null = signed out
  // The tour: the same app, opened on an example instead of your account. Yours isn't on screen (or
  // running) meanwhile. { data: what it held, to be there at once on the way back, …how it was opened }
  const [tour, setTour] = useState(null), after = useRef(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session === null) { after.current = null; closeOpening(); } }, [session]);

  if (session === undefined) {
    const mine = loadAppearance();
    if (isLux(mine)) return <SealLoader t={themeTokens(themeForcesDark(mine) ? DARK : LIGHT, mine, themeForcesDark(mine))} />;
    return (
      <div className="flex items-center justify-center" style={{ minHeight: "100vh", background: LIGHT.bg, fontFamily: FONT_UI }}>
        <Loader2 size={22} className="animate-spin" color={LIGHT.textSoft} />
      </div>
    );
  }

  if (!session) return <Auth />;

  if (tour && tour.id === session.user.id) return <TourRoom App={FinanceApp} {...tour} onLeave={(end) => { after.current = { ...end, id: tour.id, data: tour.data }; setTour(null); }} />;

  // key forces a full remount (fresh data load) if the signed-in user changes
  return <FinanceApp key={session.user.id} userId={session.user.id} userEmail={session.user.email} onTour={(how) => setTour({ ...how, id: session.user.id })} back={after.current?.id === session.user.id ? after.current : null} />;
}

/* =========================================================================
   FINANCE APP — everything below is the same shape/behavior as the
   original artifact; only the persistence layer changed from
   window.storage to real per-user Supabase tables.
   ========================================================================= */
// `guide`: this is the tour's copy, on the example: it draws the tour over the page.
// `back`: you've just left the tour: { data, seen, add }.
function FinanceApp({ userId, userEmail, onTour, back, guide }) {
  const [appState, setAppState] = useState(back?.data || null);
  const [fxRates, setFxRates] = useState({});
  const [loading, setLoading] = useState(!back?.data);
  const [loadError, setLoadError] = useState("");
  // Where you are: a trail of pages (Home › Wealth › Accounts › …). The last one is on screen.
  const [nav, setNav] = useState([{ id: "dashboard" }]);
  const route = nav[nav.length - 1];
  const activeTab = route.id;
  const spots = useRef([]), depth = useRef(1); // how far down each page of the trail was left
  const navigate = useCallback((to, more = {}) => { spots.current[depth.current - 1] = window.scrollY; setNav((n) => {
    const [id, params] = placeFor(to, more);
    const top = n[n.length - 1];
    if (top.id === id && JSON.stringify(top.params || {}) === JSON.stringify(params)) return n;
    return [...n, { id, params }];
  }); }, []);
  const setActiveTab = navigate;
  const goTab = useCallback((id) => setNav([{ id }]), []);
  const goBack = useCallback(() => setNav((n) => (n.length > 1 ? n.slice(0, -1) : n)), []);
  useLayoutEffect(() => { const back = nav.length < depth.current && nav.length > 1; depth.current = nav.length; window.scrollTo(0, back ? spots.current[nav.length - 1] || 0 : 0); }, [nav]);
  const [wrapped, setWrapped] = useState(null); // monthly recap story being shown

  const [txSheet, setTxSheet] = useState(null);
  const tourSheet = useRef(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false); // false, or { q } — a question typed in the menu's search
  const [thndr, setThndr] = useState(null); // { file } while bringing the pots in line with Thndr
  const thndrInput = useRef(null);
  const [paydayOpen, setPaydayOpen] = useState(false);
  const [reportKey, setReportKey] = useState(null);
  const [shared, setShared] = useState(undefined); // accounts others share with you (and yours you share)
  const loadShared = useCallback(async () => { try { setShared(await db.fetchShared(userId)); } catch { /* keep the last one */ } }, [userId]);
  useEffect(() => {
    if (!appState) return;
    loadShared();
    const onVis = () => { if (document.visibilityState === "visible") loadShared(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [!!appState]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // keep the home money fresh while you're looking at it
    if (!shared?.withMe?.length || !["dashboard", "household"].includes(activeTab)) return;
    const id = setInterval(loadShared, 60000);
    return () => clearInterval(id);
  }, [activeTab, shared?.withMe?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [monthCloseKey, setMonthCloseKey] = useState(null);
  const [accSheet, setAccSheet] = useState(null);
  const [assetSheet, setAssetSheet] = useState(null);
  const [budgetSheet, setBudgetSheet] = useState(null);
  const [recSheet, setRecSheet] = useState(null);
  const [instSheet, setInstSheet] = useState(null);
  const [debtSheet, setDebtSheet] = useState(null);
  const [goalSheet, setGoalSheet] = useState(null);
  const [efSetupOpen, setEfSetupOpen] = useState(false);

  const [payRecurringTarget, setPayRecurringTarget] = useState(null); // {item, occurrenceDate}
  const [payoutTarget, setPayoutTarget] = useState(null); // {item, payout}: a savings circle paid you
  const [payInstTarget, setPayInstTarget] = useState(null);
  const [payDebtTarget, setPayDebtTarget] = useState(null);
  const [contributeTarget, setContributeTarget] = useState(null);
  const [sellAssetTarget, setSellAssetTarget] = useState(null);

  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);
  const toast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 1800);
  }, []);
  const errorToast = useCallback((e) => toast(e?.message || "Something went wrong. Please try again"), [toast]);

  // Face ID lock: null = not yet determined (still shows the loading spinner,
  // never a flash of real content), true = locked, false = unlocked/not enabled.
  const [locked, setLocked] = useState(null);

  useEffect(() => {
    if (back?.data) return; // just back from the tour: it's all here, and brought up to date below
    (async () => {
      try {
        const data = await db.fetchAllData(userId);
        setAppState(data);
      } catch (e) {
        setLoadError(e.message || "Failed to load your data");
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  // A new account opens on the welcome page (language, look, currency), which leads to the tour.
  const isNew = !guide && !back && !!appState && !appState.meta.extras?.tourDone && !appState.accounts.length && !appState.transactions.length;
  const openTour = async (how = {}) => {
    await extrasQueue.current; // nothing of yours is left waiting to be saved
    const data = how.data || latest.current;
    onTour({ ...how, data, appearance, dark: data.meta.theme === "dark", currency: data.meta.currency, speech: data.meta.extras?.speech, seen: data.meta.extras?.tour || [] });
  };
  // Leaving the welcome page: its choices are saved, and the starting categories take its language.
  const startOut = async ({ tour, currency }) => {
    try {
      let data = appState;
      if (currency !== data.meta.currency) { await db.setCurrency(userId, currency); data = { ...data, meta: { ...data.meta, currency } }; }
      if (appearance.lang === "ar") { const names = await db.startInArabic(userId, data.categories); data = { ...data, categories: data.categories.map((c) => (names[c.id] ? { ...c, name: names[c.id] } : c)) }; }
      setAppState(data);
      const mine = { appearance, speech: appearance.lang === "ar" ? "ar" : "en" };
      handleSaveExtras(tour ? mine : { ...mine, tourDone: true }, true);
      if (tour) await openTour({ first: true, data: { ...data, meta: { ...data.meta, extras: { ...data.meta.extras, ...mine } } } });
    } catch (e) { errorToast(e); }
  };
  useEffect(() => { // back from the tour: remember what was seen, and go on to the first account
    if (!back || !appState || locked !== false) return;
    if (!back.saved) { back.saved = true; handleSaveExtras({ tourDone: true, tour: back.seen }, true); setTimeout(() => reload().catch(() => { /* offline: keep what's here */ }), 1500); }
    if (back.add) { back.add = false; setAccSheet({ mode: "add", data: null }); }
  }, [!!appState, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bring everything in again, quietly: what a bank message added, or another phone. If something
  // was changed here in the meantime, what's on screen is the newer one and stays.
  const latest = useRef(null); latest.current = appState;
  const loadedAt = useRef(Date.now());
  const reload = useCallback(async () => {
    const before = latest.current;
    await extrasQueue.current;
    const data = await db.fetchAllData(userId);
    loadedAt.current = Date.now();
    if (latest.current === before) setAppState(data);
    return data;
  }, [userId]);
  useEffect(() => {
    const quietly = () => { if (latest.current) reload().catch(() => { /* offline: keep what's here */ }); };
    const back = () => { if (document.visibilityState === "visible" && Date.now() - loadedAt.current > 60000) quietly(); };
    const told = (e) => { if (e.data?.changed) quietly(); }; // an entry was just saved on the server (public/sw.js)
    document.addEventListener("visibilitychange", back);
    navigator.serviceWorker?.addEventListener("message", told);
    return () => { document.removeEventListener("visibilitychange", back); navigator.serviceWorker?.removeEventListener("message", told); };
  }, [reload]);

  // a tapped notification, or the Back Tap shortcut: go to its page once the app is open and unlocked
  const [link, setLink] = useState("");
  useEffect(() => (guide ? undefined : onLink(setLink)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!link || !appState || locked !== false) return;
    const p = new URLSearchParams(link), id = p.get("tx");
    setLink("");
    if (p.get("add")) setTxSheet({ mode: "add", data: null });
    if (p.get("open") === "wrapped") { setTxSheet(null); goTab("dashboard"); openWrapped(false); }
    if (["letter", "bank", "upcoming", "month", "transactions", "funds"].includes(p.get("open"))) { setTxSheet(null); const [id, params] = placeFor(p.get("open")); setNav([{ id: "dashboard" }, { id, params }]); }
    if (id) (async () => {
      const find = (st) => st.transactions.find((x) => x.id === id);
      const tx = find(appState) || find(await reload().catch(() => appState));
      if (tx && fromBank(tx)) handleSaveExtras({ bankRead: new Date().toISOString() }, true); // you came from its notification
      if (tx) setTxSheet({ mode: "edit", data: tx }); else goTab("transactions");
    })();
  }, [link, !!appState, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  // first week of a month: show last month's recap once
  useEffect(() => {
    if (!appState || locked || guide || isNew) return;
    if (Number(todayISO().slice(8, 10)) > 7) return;
    let seen = true;
    try { seen = localStorage.getItem(`ml-wrapped-${lastMonthKey()}`) === "1"; } catch { /* private mode */ }
    if (!seen) { const id = setTimeout(() => openWrapped(true), 1200); return () => clearTimeout(id); }
  }, [!!appState, locked]); // eslint-disable-line

  useEffect(() => {
    if (appState && locked === null) setLocked(!!appState.meta.faceIdEnabled);
  }, [appState, locked]);
  useEffect(() => { if (locked !== null || loadError) closeOpening(); }, [locked, loadError]); // the first page is there: lift the opening sheet

  // Fetch a live rate for every distinct foreign-currency account, once, whenever
  // the set of currencies in use changes - not on every appState update, so this
  // doesn't refetch on every transaction edit. Manual overrides (set in Settings)
  // are checked first and never overwritten by a live fetch.
  const foreignCurrencies = appState
    ? [...new Set(appState.accounts.filter((a) => a.status === "active" && a.currency && a.currency !== appState.meta.currency).map((a) => a.currency))].sort().join(",")
    : "";
  useEffect(() => {
    if (!appState || !foreignCurrencies) return;
    const mainCurrency = appState.meta.currency;
    const overrides = appState.meta.fxOverrides || {};
    const currencies = foreignCurrencies.split(",");
    (async () => {
      const entries = await Promise.all(currencies.map(async (cur) => {
        if (overrides[cur] != null) return [cur, Number(overrides[cur])];
        try {
          const resp = await fetch(`/api/exchange-rate?from=${encodeURIComponent(cur)}&to=${encodeURIComponent(mainCurrency)}`);
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "rate fetch failed");
          return [cur, data.rate];
        } catch (e) {
          return [cur, null];
        }
      }));
      setFxRates(Object.fromEntries(entries.filter(([, rate]) => rate != null)));
    })();
    // eslint-disable-next-line
  }, [foreignCurrencies, appState?.meta.currency]);

  // Re-lock the instant the app is backgrounded (covers both "require Face ID
  // on return" and "don't show real data in the iOS app-switcher preview").
  useEffect(() => {
    if (!appState?.meta?.faceIdEnabled) return;
    const handler = () => {
      if (document.visibilityState === "hidden") setLocked(true);
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [appState?.meta?.faceIdEnabled]);

  const [appearance, setAppearance] = useState(() => { const a = loadAppearance(); applyFonts(a); return a; });
  // Language (Settings → Language). Older English screens are translated on screen in Arabic.
  const lang = appearance.lang === "ar" ? "ar" : "en";
  setLang(lang);
  setSpeech(appState?.meta.extras?.speech);
  useLayoutEffect(() => {
    if (lang !== "ar") return undefined;
    startTranslator(document.body);
    return () => stopTranslator();
  }, [lang]);
  useEffect(() => { setSoundsEnabled(appearance.sounds !== false); }, [appearance.sounds]);
  useEffect(() => { // the account's saved choice wins once loaded
    const saved = appState?.meta?.extras?.appearance;
    if (saved) { const a = loadAppearance(saved); setAppearance(a); saveAppearanceLocal(a); }
  }, [!!appState]); // eslint-disable-line
  useLayoutEffect(() => { applyFonts(appearance); }, [appearance.font, appearance.numbers, appearance.theme, appearance.card]); // eslint-disable-line react-hooks/exhaustive-deps
  const darkMode = appState?.meta?.theme === "dark" || themeForcesDark(appearance);
  setHues(isLux(appearance), darkMode);
  setLooks(themeOf(appearance), darkMode, appearance.card);
  const [moneyHidden, setMoneyHiddenState] = useState(isMoneyHidden());
  const toggleMoneyHidden = () => { setMoneyHidden(!moneyHidden, !guide); setMoneyHiddenState(!moneyHidden); };
  const toggleRef = useRef(null);
  toggleRef.current = () => { const v = !isMoneyHidden(); setMoneyHidden(v, !guide); setMoneyHiddenState(v); sounds.added(); };
  // Shake the phone: every amount hides (shake again to show them)
  useEffect(() => {
    if (!appearance.shake || typeof window === "undefined") return;
    let last = null, hits = [], quietUntil = 0;
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      const now = Date.now();
      if (last) {
        const d = Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
        if (d > 26 && now > quietUntil) {
          hits = hits.filter((x) => now - x < 800); hits.push(now);
          if (hits.length >= 3) { hits = []; quietUntil = now + 1500; toggleRef.current?.(); }
        }
      }
      last = { x: a.x, y: a.y, z: a.z };
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [appearance.shake]);
  const theme = themeTokens(darkMode ? DARK : LIGHT, appearance, darkMode);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    for (const [k, v] of [["ink", theme.ink], ["paper", theme.top || theme.bg], ["text", theme.text], ["soft", theme.textSoft], ["line", theme.line], ["line-strong", theme.lineStrong], ["glass", theme.glass || theme.card], ["glass-edge", theme.glassEdge || theme.line]]) root.setProperty(`--ml-${k}`, v);
  }, [theme.ink, theme.bg]); // eslint-disable-line react-hooks/exhaustive-deps

  const replaceIn = (key, row) => setAppState((prev) => {
    const list = prev[key];
    const idx = list.findIndex((x) => x.id === row.id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? row : x)) : [...list, row];
    return { ...prev, [key]: next };
  });
  const removeFrom = (key, id) => setAppState((prev) => ({ ...prev, [key]: prev[key].filter((x) => x.id !== id) }));

  /* ---- transactions ---- */
  const openAddTx = () => setTxSheet({ mode: "add", data: null });
  const openEditTx = (tx) => setTxSheet({ mode: "edit", data: tx });

  const handleSaveTransaction = async (tx) => {
    const isEdit = appState.transactions.some((t) => t.id === tx.id);
    try {
      const [saved, itsFee] = isEdit ? [await db.updateTransaction(userId, tx)] : tx.fee > 0 ? await db.createTransactions(userId, withFees(appState, [tx])) : [await db.createTransaction(userId, tx)];
      if (itsFee) replaceIn("transactions", itsFee);
      if (isEdit) await syncFee(tx);
      const learned = isEdit && learnCard(appState, appState.transactions.find((x) => x.id === tx.id), saved);
      if (learned) handleSaveExtras(learned, true);
      replaceIn("transactions", saved);
      // receipt items: replace whatever this transaction had before
      const hadItems = (appState.receiptItems || []).some((it) => it.transactionId === saved.id);
      if (tx.receiptItems && (tx.receiptItems.length || hadItems)) {
        try {
          const clean = tx.receiptItems.filter((it) => it.name && Number.isFinite(Number(it.amount))).map((it) => ({ ...it, amount: Number(it.amount) }));
          const savedItems = await db.replaceReceiptItems(userId, saved.id, clean);
          setAppState((p) => ({ ...p, receiptItems: [...(p.receiptItems || []).filter((it) => it.transactionId !== saved.id), ...savedItems] }));
          const linked = (appState.debts || []).some((d) => d.transactionId === saved.id);
          if (tx.owed?.length || linked) await syncOwed(saved, (tx.owed || []).map((o) => ({ ...o, what: [saved.notes, ...clean.filter((it) => it.owedBy === o.person).map((it) => it.name)].filter(Boolean).join(L(", ", "، ")).slice(0, 160) })), linked);
        } catch (e) { errorToast(e); }
      }
      const was = isEdit ? appState.transactions.find((x) => x.id === tx.id) : null;
      followPots([was?.feeFor ? feeInPot(was, saved.amount) : { was, now: saved, pick: tx.pots, fee: tx.fee || 0, back: tx.back }]);
      // how far under (or over) the market it really was: the next one like it starts from there
      if (!isEdit && tx.learn && Math.abs(tx.learn.gap) <= 0.08) {
        const old = appState.meta.extras?.fxGap || {};
        if (Math.abs((old[tx.learn.pair] || 0) - tx.learn.gap) > 0.0002) handleSaveExtras({ fxGap: { ...old, [tx.learn.pair]: Math.round(tx.learn.gap * 1e5) / 1e5 } }, true);
      }
      setTxSheet(null);
      if (!isEdit) { sounds.added(); notifyShared(saved); }
      toast(tx.say || (isEdit ? "Transaction updated" : "Transaction added"));
      return true;
    } catch (e) { errorToast(e); return false; }
  };
  // Added to a pot on its own page: saved right there. New money goes under "Other" income.
  const handlePotEntry = (tx) => {
    const other = tx.type === "income" && appState.categories.find((c) => c.type === "income" && /^(أخرى|اخرى|دخل تاني|دخل آخر|others?( income)?)$/i.test(c.name.trim()));
    return handleSaveTransaction(tx.type === "income" ? { ...tx, categoryId: other?.id || null } : tx);
  };
  // Only a fee was changed or deleted: the pot its payment came out of gives (or gets back) the difference.
  const feeInPot = (feeTx, amount) => {
    const of = appState.transactions.find((x) => x.id === feeTx.feeFor), said = of && movedFor(appState, of.id);
    return said ? { was: of, now: of, pick: { out: said.out?.[0], in: said.in?.[0] }, fee: amount, back: deposits(appState)[of.id] } : { was: feeTx, now: null };
  };
  // The pots follow what was recorded, changed or deleted; a deposit keeps the day it comes back.
  const followPots = (changes) => {
    const patch = potPatch(appState, changes) || {}, days = { ...deposits(appState) };
    let dated = false;
    for (const { was, now, back } of changes) {
      const id = (now || was).id, next = !now ? null : back === undefined ? (was && days[id] ? null : undefined) : back;
      if (next === undefined || (next || undefined) === days[id]) continue;
      if (next) days[id] = next; else delete days[id];
      dated = true;
    }
    if (dated) patch.deposits = days;
    if (Object.keys(patch).length) handleSaveExtras(patch, true);
  };
  // A bill, an instalment or a debt was paid, and the bank took something for it.
  const addFee = async (tx, fee) => { if (fee > 0) replaceIn("transactions", await db.createTransaction(userId, { ...feeEntry(appState, { ...tx, fee }), feeFor: tx.id })); };
  // A payment or transfer was changed: its fee follows it, or goes.
  const syncFee = async (tx) => {
    const was = feeOf(appState, tx.id);
    if (tx.fee > 0) { const f = feeEntry(appState, tx, was); replaceIn("transactions", was ? await db.updateTransaction(userId, f) : await db.createTransaction(userId, { ...f, feeFor: tx.id })); }
    else if (was) { await db.deleteTransaction(userId, was.id); removeFrom("transactions", was.id); }
  };
  // Tell whoever you share this account with (push on their phone). Never blocks anything.
  const notifyShared = async (tx) => {
    if (!tx || !shared?.mine?.some((s) => s.account_id === tx.accountId || s.account_id === tx.toAccountId)) return;
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      if (token) fetch("/api/share-notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ txId: tx.id }) }).catch(() => {});
    } catch { /* offline */ }
  };
  // Home money: lands in the shared account on her side, and as your expense here.
  const handleSendHome = async ({ to, from, amount, fromAmount, categoryId, note, date, fee = 0 }) => {
    try {
      const theirId = await db.sendToShared(to, amount, date, note || "مصروف البيت");
      const accName = shared?.accounts?.find((a) => a.id === to)?.name || "";
      const rows = await db.createTransactions(userId, withFees(appState, [{ type: "expense", amount: fromAmount, categoryId, accountId: from, toAccountId: null, date, notes: `→ ${accName}${note ? ` · ${note}` : ""}`, fee }]));
      rows.forEach((r) => replaceIn("transactions", r));
      handleSaveExtras({ houseSend: { to, from, cat: categoryId, ...(fee > 0 && fee === instaFee(fromAmount) ? { insta: true } : {}) } }, true); // sent by InstaPay: its fee is ready next time too
      try {
        const token = (await supabase.auth.getSession()).data.session?.access_token;
        if (token) fetch("/api/share-notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ txId: theirId }) }).catch(() => {});
      } catch { /* offline */ }
      await loadShared();
      sounds.added(); toast("Sent ✓");
      return true;
    } catch (e) { errorToast(e); return false; }
  };
  // A payment on an account shared with you, moved to another of its owner's categories.
  const handleFixShared = async (txId, categoryId) => {
    try { await db.fixSharedCategory(txId, categoryId); await loadShared(); toast(L("Category changed", "التصنيف اتغيّر")); return true; } catch (e) { errorToast(e); return false; }
  };
  // Part of a purchase is on someone's tab: keep one debt per person in step with it. One that has been
  // paid (even partly) is never removed, and a removed line only takes its own debt with it.
  const syncOwed = async (tx, owed, wasOwed) => {
    const have = (appState.debts || []).filter((d) => d.transactionId === tx.id);
    for (const o of owed) {
      const d = have.find((x) => x.person === o.person);
      if (!d) replaceIn("debts", await db.createDebt(userId, { direction: "owed", person: o.person, amount: o.amount, currency: o.currency, date: tx.date, notes: o.what || tx.notes, transactionId: tx.id }));
      else if (Math.abs(d.amount - o.amount) > 0.005 || (d.currency || "") !== (o.currency || "")) replaceIn("debts", await db.updateDebt(userId, { ...d, amount: o.amount, currency: o.currency }));
    }
    if (wasOwed) for (const d of have) if (!d.payments.length && !owed.some((o) => o.person === d.person)) { await db.deleteDebt(userId, d.id); removeFrom("debts", d.id); }
  };
  // A return on cash that keeps growing (Thndr Clouds…): income on the same account,
  // in "عائد استثمار", which is left out of the month's income.
  const recordReturn = async (acc, amount) => {
      let cat = appState.categories.find((c) => c.type === "income" && c.name === RETURN_CATEGORY);
      if (!cat) {
        cat = await db.createCategory(userId, RETURN_CATEGORY, "income");
        cat = await db.setCategoryExcluded(userId, cat.id, true);
        replaceIn("categories", cat);
      }
      const saved = await db.createTransaction(userId, { type: "income", amount, categoryId: cat.id, accountId: acc.id, toAccountId: null, date: todayISO(), notes: "Return" });
      replaceIn("transactions", saved);
  };
  const handleAddReturn = async (acc, amount) => {
    try {
      await recordReturn(acc, amount);
      const pots = savedPots(appState), shares = shareReturn(appState, pots, acc.id, amount); // every pot in that account earned its part
      if (shares !== pots) handleSaveExtras({ funds: shares, potLog: logged(appState, returnRows(appState, acc.id, amount)) }, true);
      sounds.added(); toast(`+${fmtNum(amount)} return added`);
    } catch (e) { errorToast(e); }
  };
  // Pots → the amounts Thndr shows. The growth goes in as one return; anything else that moved is recorded next.
  const pickThndr = () => thndrInput.current?.click();
  const handleThndrSave = async ({ acc, diff, as, parts, fresh, stock, date }) => {
    try {
      let funds = savedPots(appState);
      for (const x of parts) funds = patchItem(funds, x.key, (it) => ({ ...it, ...(x.rest ? {} : { amount: x.amount }), ...(x.thndr ? { thndr: x.thndr } : {}) }));
      for (const x of fresh) funds = [{ id: uid(), kind: "goal", name: [x.name, x.name], items: [{ name: [acc.name, acc.name], accountId: acc.id, account: acc.name, amount: x.value, thndr: x.name }] }, ...funds];
      const patch = { funds };
      if (stock) patch.investAccounts = { ...(appState.meta.extras?.investAccounts || {}), [stock.id]: { value: stock.value, ledger: accountBalance(appState, stock.id), date } };
      if (as === "return") { await recordReturn(acc, diff); patch.potLog = logged(appState, returnRows(appState, acc.id, diff)); }
      await handleSaveExtras(patch);
      setThndr(null); sounds.added();
      if (as === "out") setTxSheet({ mode: "add", data: { type: "expense", accountId: acc.id, amount: -diff, date, notes: "" } });
      else if (as === "added") setTxSheet({ mode: "add", data: { type: "transfer", accountId: partnerOf(acc, "in"), toAccountId: acc.id, amount: diff, date, notes: "" } });
      toast(as === "return" ? L(`Pots updated, +${fmtNum(diff)} return`, `الصناديق اتحدّثت، +${fmtNum(diff)} عائد`) : L("Pots updated", "الصناديق اتحدّثت"));
    } catch (e) { errorToast(e); }
  };
  const handleDeleteTransaction = async (id) => {
    try {
      for (const d of (appState.debts || []).filter((x) => x.transactionId === id && !x.payments.length)) { await db.deleteDebt(userId, d.id); removeFrom("debts", d.id); } // it was for this purchase
      await db.deleteTransaction(userId, id);
      const gone = appState.transactions.find((x) => x.id === id);
      if (gone) followPots([gone.feeFor ? feeInPot(gone, 0) : { was: gone, now: null }]);
      setAppState((p) => ({ ...p, transactions: p.transactions.filter((x) => x.id !== id && x.feeFor !== id) })); // its fee goes with it
      setAppState((p) => ({ ...p, receiptItems: (p.receiptItems || []).filter((it) => it.transactionId !== id) }));
      setTxSheet(null);
      toast("Transaction deleted");
    } catch (e) { errorToast(e); }
  };
  const handleRepeat = async (sample) => {
    try {
      const saved = await db.createTransaction(userId, {
        type: sample.type, amount: sample.amount, categoryId: sample.categoryId, accountId: sample.accountId,
        toAccountId: null, date: todayISO(), notes: sample.notes || "",
      });
      replaceIn("transactions", saved);
      notifyShared(saved);
      toast("Added");
    } catch (e) { errorToast(e); }
  };

  // A whole day said in one sentence: checked in a list, saved together.
  const handleSaveDay = async (said) => {
    try {
      const list = withFees(appState, said);
      const rows = await db.createTransactions(userId, list);
      setAppState((p) => ({ ...p, transactions: [...p.transactions, ...rows] }));
      setTxSheet(null); sounds.added(); rows.forEach(notifyShared);
      followPots(list.map((tx, i) => ({ now: rows[i], pick: tx.pots, fee: tx.fee || 0, back: tx.back || undefined })));
      for (const [i, tx] of list.entries()) if (tx.receiptItems?.length && rows[i]) { // a receipt scanned while changing one of them
        const items = await db.replaceReceiptItems(userId, rows[i].id, tx.receiptItems.filter((it) => it.name && Number.isFinite(Number(it.amount))).map((it) => ({ ...it, amount: Number(it.amount) })));
        setAppState((p) => ({ ...p, receiptItems: [...(p.receiptItems || []), ...items] }));
        if (tx.owed?.length) await syncOwed(rows[i], tx.owed, false);
      }
      toast(L(rows.length === 1 ? "1 entry saved" : `${rows.length} entries saved`, `اتسجّل ${rows.length}`));
    } catch (e) { errorToast(e); }
  };
  // Several transactions at once (statement import). Returns how many were saved.
  const handleAddMany = async (list) => {
    let n = 0;
    for (const tx of list) {
      try { const saved = await db.createTransaction(userId, tx); replaceIn("transactions", saved); notifyShared(saved); n++; } catch (e) { errorToast(e); break; }
    }
    if (n) { sounds.added(); toast(`${n} transactions added`); }
    return n;
  };
  // Match my balances: each difference becomes a correction on its account, kept out of your spending.
  const addDifference = (acc, gap) => setTxSheet({ mode: "add", data: { type: gap.diff < 0 ? "expense" : "income", accountId: acc.id, amount: Math.abs(gap.diff), date: todayISO(), notes: "" } });
  const handleMatch = async (off, ids, stay) => {
    try {
      const cats = {}, rows = off.filter((x) => !x.gap.back), kind = (x) => (x.gap.diff < 0 ? "expense" : "income");
      for (const type of new Set(rows.map(kind))) {
        let cat = adjustCategory(appState, type);
        if (!cat) {
          cat = await db.setCategoryExcluded(userId, (await db.createCategory(userId, L("Balance corrections", "تسويات"), type)).id, true);
          replaceIn("categories", cat);
        }
        cats[type] = cat.id;
      }
      if (rows.length) {
        const saved = await db.createTransactions(userId, rows.map((x) => ({ type: kind(x), amount: Math.abs(x.gap.diff), categoryId: cats[kind(x)], accountId: x.acc.id, toAccountId: null, date: todayISO(), notes: L("Balance matched", "مطابقة الرصيد") })));
        setAppState((p) => ({ ...p, transactions: [...p.transactions, ...saved] }));
      }
      for (const x of off) if (x.gap.back) await handleAddReturn(x.acc, x.gap.diff);
      handleSaveExtras({ matched: { ...(appState.meta.extras?.matched || {}), ...Object.fromEntries(ids.map((id) => [id, todayISO()])) } }, true);
      sounds.added(); if (!stay) goBack();
      toast(!off.length ? L("Everything matches", "كله مظبوط") : off.length === 1 ? L("1 difference saved", "اتسجّل فرق واحد") : L(`${off.length} differences saved`, `اتسجّل ${off.length} فروق`));
      return true;
    } catch (e) { errorToast(e); return false; }
  };
  // A found subscription → a monthly recurring payment, so it gets reminders.
  const handleTrackSubscription = async (s) => {
    try {
      const saved = await db.createRecurring(userId, { name: s.name, commitmentType: "subscription", amount: s.amount, frequency: "monthly",
        startDate: s.next, endDate: null, categoryId: s.last.categoryId, accountId: s.last.accountId, active: true, postedDates: [] });
      replaceIn("recurringPayments", saved);
      toast(`${s.name} added to Recurring. You'll get a reminder`);
    } catch (e) { errorToast(e); }
  };

  /* ---- accounts ---- */
  const handleSaveAccount = async (acc, cycle, invest = false, earns = false) => {
    const isEdit = appState.accounts.some((a) => a.id === acc.id);
    const cycles = { ...(appState.meta.extras?.cardCycles || {}) };
    const had = !!cycles[acc.id];
    if (cycle) cycles[acc.id] = cycle; else delete cycles[acc.id];
    const invs = { ...(appState.meta.extras?.investAccounts || {}) };
    const wasInv = !!invs[acc.id];
    if (invest && !wasInv) invs[acc.id] = { value: null };
    if (!invest && wasInv) delete invs[acc.id];
    const patch = {};
    if (cycle || had) patch.cardCycles = cycles;
    if (invest !== wasInv) patch.investAccounts = invs;
    const ys = { ...(appState.meta.extras?.yieldAccounts || {}) };
    if (earns !== !!ys[acc.id]) { if (earns) ys[acc.id] = true; else delete ys[acc.id]; patch.yieldAccounts = ys; }
    if (Object.keys(patch).length) handleSaveExtras(patch, true);
    try {
      const saved = isEdit ? await db.updateAccount(userId, acc) : await db.createAccount(userId, acc);
      replaceIn("accounts", saved);
      setAccSheet(null);
      toast(isEdit ? "Account updated" : "Account added");
    } catch (e) { errorToast(e); }
  };
  const handleArchiveAccount = async (id) => {
    if (!window.confirm("Archive this account? Its balance will stop counting toward your total, but its history is kept.")) return;
    try {
      const acc = appState.accounts.find((a) => a.id === id);
      const saved = await db.updateAccount(userId, { ...acc, status: "archived" });
      replaceIn("accounts", saved);
      setAccSheet(null);
      toast("Account archived");
    } catch (e) { errorToast(e); }
  };

  const handleRestoreAccount = async (id) => {
    try {
      const acc = appState.accounts.find((a) => a.id === id);
      const saved = await db.updateAccount(userId, { ...acc, status: "active" });
      replaceIn("accounts", saved);
      toast("Account restored");
    } catch (e) { errorToast(e); }
  };

  /* ---- assets ---- */
  const handleSaveAsset = async (a, links) => {
    const isEdit = appState.assets.some((x) => x.id === a.id);
    if (links) {
      const cur = { ...(appState.meta.extras?.assetLinks || {}) };
      for (const [pid, aid] of Object.entries(cur)) if (aid === a.id && !links.includes(pid)) delete cur[pid];
      for (const pid of links) cur[pid] = a.id;
      if (JSON.stringify(cur) !== JSON.stringify(appState.meta.extras?.assetLinks || {})) handleSaveExtras({ assetLinks: cur }, true);
    }
    try {
      const saved = isEdit ? await db.updateAsset(userId, a) : await db.createAsset(userId, a);
      replaceIn("assets", saved);
      setAssetSheet(null);
      toast(isEdit ? "Asset updated" : "Asset added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteAsset = async (id) => {
    if (!window.confirm("Delete this asset?")) return;
    try {
      await db.deleteAsset(userId, id);
      removeFrom("assets", id);
      setAssetSheet(null);
      toast("Asset deleted");
    } catch (e) { errorToast(e); }
  };
  const handleSellAsset = async ({ proceeds, fraction, date, accountId, isFullSale }) => {
    const asset = sellAssetTarget;
    const fallbackCat = appState.categories.find((c) => isStart(c.name, "Other Income"));
    try {
      const { asset: updated, transaction } = await db.sellAsset(userId, asset, {
        proceeds, fraction, date, accountId, categoryId: fallbackCat?.id || null, isFullSale,
      });
      if (isFullSale) removeFrom("assets", asset.id);
      else replaceIn("assets", updated);
      replaceIn("transactions", transaction);
      setSellAssetTarget(null);
      toast(isFullSale ? "Asset sold" : "Partial sale recorded");
    } catch (e) { errorToast(e); }
  };

  /* ---- budgets ---- */
  const handleSaveBudget = async (b) => {
    const isEdit = appState.budgets.some((x) => x.id === b.id);
    try {
      const saved = isEdit ? await db.updateBudget(userId, b) : await db.createBudget(userId, b);
      replaceIn("budgets", saved);
      setBudgetSheet(null);
      toast(isEdit ? "Budget updated" : "Budget added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteBudget = async (id) => {
    if (!window.confirm("Delete this budget?")) return;
    try {
      await db.deleteBudget(userId, id);
      removeFrom("budgets", id);
      setBudgetSheet(null);
      toast("Budget deleted");
    } catch (e) { errorToast(e); }
  };

  /* ---- recurring payments ---- */
  // what a savings circle gives back is kept apart from the bill itself (lib/circles.js)
  const savePayouts = (billId, list) => {
    const all = { ...(appState.meta.extras?.circles || {}) };
    if (JSON.stringify(all[billId] || []) === JSON.stringify(list)) return;
    if (list.length) all[billId] = list; else delete all[billId];
    handleSaveExtras({ circles: all });
  };
  const handleSaveRecurring = async ({ payouts, ...r }) => {
    const isEdit = appState.recurringPayments.some((x) => x.id === r.id);
    try {
      const saved = isEdit ? await db.updateRecurring(userId, r) : await db.createRecurring(userId, r);
      replaceIn("recurringPayments", saved);
      if (payouts) savePayouts(saved.id, payouts);
      setRecSheet(null);
      toast(isEdit ? "Recurring payment updated" : "Recurring payment added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteRecurring = async (id) => {
    if (!window.confirm("Delete this recurring payment?")) return;
    try {
      await db.deleteRecurring(userId, id);
      removeFrom("recurringPayments", id);
      savePayouts(id, []);
      setRecSheet(null);
      toast("Recurring payment deleted");
    } catch (e) { errorToast(e); }
  };
  // The circle paid out: money in, under a category left out of the month's income (you paid it in yourself).
  const handleGotPayout = async (amount, date, accountId) => {
    const { item, payout } = payoutTarget;
    try {
      let cat = appState.categories.find((c) => c.type === "income" && c.excludeFromSpending && /جمعي|circle|jam.{0,3}iy/i.test(c.name));
      if (!cat) {
        cat = await db.setCategoryExcluded(userId, (await db.createCategory(userId, L("Savings circle payouts", "قبض جمعيات"), "income")).id, true);
        replaceIn("categories", cat);
      }
      const saved = await db.createTransaction(userId, { type: "income", amount, categoryId: cat.id, accountId, toAccountId: null, date, notes: L(`Payout of ${item.name}`, `قبض ${item.name}`) });
      replaceIn("transactions", saved);
      savePayouts(item.id, (appState.meta.extras?.circles?.[item.id] || []).map((p) => (p.id === payout.id ? { ...p, date, amount, got: saved.id } : p)));
      setPayoutTarget(null);
      sounds.added(); toast(L(`+${fmtNum(amount)} recorded`, `+${fmtNum(amount)} اتسجلت`));
    } catch (e) { errorToast(e); }
  };
  // A payment linked to an asset (its installments) adds to that asset's cost and value.
  const growLinkedAsset = async (paymentId, amt) => {
    const amount = Number(amt);
    const aid = appState.meta.extras?.assetLinks?.[paymentId];
    const asset = aid && appState.assets.find((x) => x.id === aid);
    if (!asset || !(amount > 0)) return false;
    const saved = await db.updateAsset(userId, { ...asset, costBasis: (asset.costBasis || 0) + amount, currentValue: (asset.currentValue || 0) + amount });
    replaceIn("assets", saved);
    return asset.name;
  };
  const handleMarkRecurringPaid = async (amount, date, accountId, opts = {}) => {
    const { item, occurrenceDate } = payRecurringTarget;
    const takenOff = opts.takenOff || 0;
    try {
      const { recurring, transaction } = await db.markRecurringPaid(userId, item, occurrenceDate, amount, date, accountId, takenOff);
      replaceIn("recurringPayments", recurring);
      replaceIn("transactions", transaction);
      await addFee(transaction, opts.fee);
      for (const { debt: d, amount: off } of opts.debts || []) {
        const saved = await db.offsetDebt(userId, d, off, date);
        replaceIn("debts", saved);
      }
      const grew = await growLinkedAsset(item.id, amount);
      setPayRecurringTarget(null);
      toast(takenOff ? "Paid, and what you took off came off her debts" : grew ? `Paid. ${grew} went up by ${amount.toLocaleString()}` : "Marked as paid");
    } catch (e) { errorToast(e); }
  };

  /* ---- installments ---- */
  const handleSaveInstallment = async (i) => {
    const isEdit = appState.installments.some((x) => x.id === i.id);
    try {
      const saved = isEdit ? await db.updateInstallment(userId, i) : await db.createInstallment(userId, i);
      replaceIn("installments", saved);
      setInstSheet(null);
      toast(isEdit ? "Installment updated" : "Installment added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteInstallment = async (id) => {
    if (!window.confirm("Delete this installment? Its payment history will be lost.")) return;
    try {
      await db.deleteInstallment(userId, id);
      removeFrom("installments", id);
      setInstSheet(null);
      toast("Installment deleted");
    } catch (e) { errorToast(e); }
  };
  const handlePayInstallment = async (amount, date, accountId, opts = {}) => {
    try {
      const { installment, transaction } = await db.payInstallment(userId, payInstTarget, amount, date, accountId);
      replaceIn("installments", installment);
      replaceIn("transactions", transaction);
      await addFee(transaction, opts.fee);
      const grew = await growLinkedAsset(payInstTarget.id, amount);
      setPayInstTarget(null);
      toast(grew ? `Payment recorded. ${grew} went up by ${amount.toLocaleString()}` : "Payment recorded");
    } catch (e) { errorToast(e); }
  };

  /* ---- debts ---- */
  const handleSaveDebt = async (d) => {
    const isEdit = appState.debts.some((x) => x.id === d.id);
    try {
      const saved = isEdit ? await db.updateDebt(userId, d) : await db.createDebt(userId, d);
      replaceIn("debts", saved);
      setDebtSheet(null);
      toast(isEdit ? "Debt updated" : "Debt added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteDebt = async (id) => {
    if (!window.confirm("Delete this debt record?")) return;
    try {
      await db.deleteDebt(userId, id);
      removeFrom("debts", id);
      setDebtSheet(null);
      toast("Debt deleted");
    } catch (e) { errorToast(e); }
  };
  const handlePayDebt = async (amount, date, accountId, opts = {}) => {
    const debt = payDebtTarget;
    const isOwe = debt.direction === "owe";
    if (opts.offset) {
      try {
        const saved = await db.offsetDebt(userId, debt, amount, date);
        replaceIn("debts", saved);
        setPayDebtTarget(null);
        toast("Settled, no money recorded");
      } catch (e) { errorToast(e); }
      return;
    }
    try {
      // money that comes back isn't income: it goes under a category kept out of the month's totals
      let fallbackCat = isOwe ? appState.categories.find((c) => isStart(c.name, "Debt Payment")) : appState.categories.find((c) => c.type === "income" && c.excludeFromSpending && /debt|loan|دين|ديون|سلف/i.test(c.name));
      if (!isOwe && !fallbackCat) {
        fallbackCat = await db.setCategoryExcluded(userId, (await db.createCategory(userId, L("Debts paid back", "ديون رجعت"), "income")).id, true);
        replaceIn("categories", fallbackCat);
      }
      const { debt: saved, transaction } = await db.payDebt(userId, debt, amount, date, accountId, fallbackCat?.id || null);
      replaceIn("debts", saved);
      replaceIn("transactions", transaction);
      if (isOwe) await addFee(transaction, opts.fee);
      setPayDebtTarget(null);
      toast(isOwe ? "Payment recorded" : "Receipt recorded");
    } catch (e) { errorToast(e); }
  };

  /* ---- savings goals ---- */
  const handleSaveGoal = async (g) => {
    const isEdit = appState.savingsGoals.some((x) => x.id === g.id);
    try {
      const saved = isEdit ? await db.updateGoal(userId, g) : await db.createGoal(userId, g);
      replaceIn("savingsGoals", saved);
      setGoalSheet(null);
      toast(isEdit ? "Goal updated" : "Goal added");
    } catch (e) { errorToast(e); }
  };
  const handleDeleteGoal = async (id) => {
    if (!window.confirm("Delete this savings goal?")) return;
    try {
      await db.deleteGoal(userId, id);
      removeFrom("savingsGoals", id);
      setGoalSheet(null);
      toast("Goal deleted");
    } catch (e) { errorToast(e); }
  };
  const handleContribute = async (amount, date, sourceAccountId) => {
    try {
      const { goal, transaction } = await db.contributeToGoal(userId, contributeTarget, amount, date, sourceAccountId);
      replaceIn("savingsGoals", goal);
      if (transaction) replaceIn("transactions", transaction);
      setContributeTarget(null);
      toast("Contribution added");
    } catch (e) { errorToast(e); }
  };

  /* ---- small settings: tour, card cycles ---- */
  const extrasQueue = useRef(Promise.resolve()); // one save at a time, so two quick ones both stay
  const handleSaveExtras = async (patch, silent = false) => {
    setAppState((p) => ({ ...p, meta: { ...p.meta, extras: { ...(p.meta.extras || {}), ...patch } } }));
    const job = extrasQueue.current.then(() => db.patchExtras(userId, patch));
    extrasQueue.current = job.catch(() => {});
    try { await job; } catch (e) { if (!silent && !patch.tourDone) errorToast(e); }
  };
  // Gold values itself: once a day, today's price per gram → every gold asset that has a weight.
  const goldTried = useRef(false);
  useEffect(() => {
    if (!appState || !userId || goldTried.current) return;
    const ex = appState.meta.extras || {};
    const golds = (appState.assets || []).filter((a) => a.type === "gold" && a.weightGrams > 0);
    const today = todayISO();
    if (ex.goldAuto?.off || !golds.length || ex.goldAuto?.date === today) return;
    goldTried.current = true;
    (async () => {
      try {
        const resp = await fetch(`/api/gold-price?currency=${encodeURIComponent(appState.meta.currency)}`);
        const p = await resp.json();
        const p24 = Number(p.price_gram_24k);
        if (!resp.ok || !(p24 > 0)) return;
        for (const a of golds) {
          const per = Number(p[`price_gram_${a.karat || "24k"}`]);
          if (!(per > 0)) continue;
          const v = Math.round(per * a.weightGrams);
          if (Math.abs(v - (a.currentValue || 0)) >= 1) replaceIn("assets", await db.updateAsset(userId, { ...a, currentValue: v }));
        }
        const hist = { ...(ex.goldHistory || {}), [today]: { p24, p21: Number(p.price_gram_21k) || null } };
        const keep = Object.keys(hist).sort().slice(-45);
        handleSaveExtras({ goldAuto: { date: today, p24, p21: Number(p.price_gram_21k) || null, at: new Date().toISOString() }, goldHistory: Object.fromEntries(keep.map((k) => [k, hist[k]])) }, true);
      } catch { /* offline or the price service is down: try again next time */ }
    })();
  }, [appState, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Where you are, for whatever the server dates: a payment at 1 am in Riyadh is today's, not yesterday's.
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (appState && tz && appState.meta.extras?.tz !== tz) handleSaveExtras({ tz }, true);
  }, [!!appState]); // eslint-disable-line react-hooks/exhaustive-deps

  // The number on the app's icon: payments late or due by tomorrow.
  const badge = appState && wants(appState.meta.extras, "badge") ? waiting(appState) : 0;
  useEffect(() => { if (appState && !guide && navigator.setAppBadge) (badge ? navigator.setAppBadge(badge) : navigator.clearAppBadge()).catch(() => { /* not allowed */ }); }, [badge, !!appState]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the iPhone widget's numbers fresh (saved a few seconds after anything changes).
  useEffect(() => {
    if (!appState) return;
    const id = setTimeout(() => {
      const snap = widgetSnapshot(appState, fxRates);
      const { at, ...prev } = appState.meta.extras?.widget || {}; // eslint-disable-line no-unused-vars
      if (JSON.stringify(prev) !== JSON.stringify(snap)) handleSaveExtras({ widget: { ...snap, at: new Date().toISOString() } }, true);
    }, 4000);
    return () => clearTimeout(id);
  }, [appState, fxRates]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreateApiToken = async () => {
    try {
      return await db.createApiToken(userId);
    } catch (e) { errorToast(e); return null; }
  };
  const handleMyKey = () => db.myKey(userId);

  /* ---- monthly recap ---- */
  const openWrapped = (auto) => {
    const key = lastMonthKey();
    const w = buildWrapped(appState, key, fxRates);
    if (!w) { if (!auto) toast("Nothing recorded last month yet"); return; }
    try { localStorage.setItem(`ml-wrapped-${key}`, "1"); } catch { /* private mode */ }
    setWrapped(w);
  };

  /* ---- zakat ---- */
  const handleSaveZakat = async (config) => {
    const prev = appState.meta.zakat;
    setAppState((p) => ({ ...p, meta: { ...p.meta, zakat: config } }));
    try { await db.setZakat(userId, config); }
    catch (e) { setAppState((p) => ({ ...p, meta: { ...p.meta, zakat: prev } })); errorToast(e); }
  };
  const openZakatPayment = (amount, hijriYear) => {
    const cat = appState.categories.find((c) => c.type !== "income" && /زكا/.test(c.name)) || null;
    const acc = appState.accounts.find((a) => a.status === "active" && a.type !== "credit" && (a.currency || appState.meta.currency) === appState.meta.currency);
    setTxSheet({ mode: "add", data: { type: "expense", amount: Math.round(amount * 100) / 100, categoryId: cat?.id || null, accountId: acc?.id || null, date: todayISO(), notes: `زكاة ${hijriYear}` } });
  };

  /* ---- emergency fund ---- */
  // Optimistic: the picker toggles feel instant; on failure we roll back.
  const handleSaveEmergency = async (config, { closeSetup } = {}) => {
    const prev = appState.meta.emergencyFund;
    setAppState((p) => ({ ...p, meta: { ...p.meta, emergencyFund: config } }));
    try {
      await db.setEmergencyFund(userId, config);
      if (closeSetup) { setEfSetupOpen(false); toast("Emergency fund saved"); }
    } catch (e) {
      setAppState((p) => ({ ...p, meta: { ...p.meta, emergencyFund: prev } }));
      errorToast(e);
    }
  };
  const openEmergencyTopUp = (fundAccountId) => {
    const pot = safetyPot(appState, fxRates);
    if (pot) return navigate("funds", { open: pot.id });
    const fundIds = appState.meta.emergencyFund?.accountIds || [];
    const source = appState.accounts.find((a) => a.status === "active" && !fundIds.includes(a.id) && a.type !== "credit");
    setTxSheet({ mode: "add", data: {
      type: "transfer", accountId: source?.id || null, toAccountId: fundAccountId || null,
      amount: appState.meta.emergencyFund?.monthlyContribution || "", date: todayISO(), notes: "Emergency fund top-up",
    } });
  };

  // The account money for `acc` comes from (or goes to): the last one used, else the fullest one.
  // Same currency when there is one, so the amount means the same on both sides.
  const partnerOf = (acc, dir) => {
    const pool = appState.accounts.filter((a) => a.status === "active" && a.id !== acc.id && a.type !== "credit" && !isInvestAccount(appState, a.id));
    const same = pool.filter((a) => (a.currency || cur) === (acc.currency || cur));
    const list = same.length ? same : pool;
    const [here, there] = dir === "in" ? ["toAccountId", "accountId"] : ["accountId", "toAccountId"];
    const last = appState.transactions.filter((x) => x.type === "transfer" && x[here] === acc.id && list.some((a) => a.id === x[there])).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return last?.[there] || list.sort((a, b) => accountValue(appState, b.id) - accountValue(appState, a.id))[0]?.id || null;
  };
  // A pot's money that comes from, or goes to, another account: the normal add form, filled in.
  const openPotForm = ({ item, dir, amount, spent, pot }) => {
    const acc = item.acc, name = tr(pot.name), other = partnerOf(acc, dir);
    const base = { amount, date: todayISO() };
    if (item.part) base.pots = { [dir]: pot.id };
    setTxSheet({ mode: "add", data: spent ? { ...base, type: "expense", accountId: acc.id, notes: "" }
      : { ...base, type: "transfer", accountId: dir === "in" ? other : acc.id, toAccountId: dir === "in" ? acc.id : other, notes: dir === "in" ? L(`To ${name}`, `لصندوق ${name}`) : L(`From ${name}`, `من صندوق ${name}`) } });
  };

  // Two pots that don't share an account: the money really moves, so it's a transfer.
  const openPotTransfer = ({ from, to, amount }) => setTxSheet({ mode: "add", data: { type: "transfer", amount, date: todayISO(), accountId: from.acc.id, toAccountId: to.acc.id, notes: "", pots: { ...(from.part ? { out: from.potId } : {}), ...(to.part ? { in: to.potId } : {}) } } });

  /* ---- categories ---- */
  const handleAddCategory = async (name, type, parentId = null) => {
    try {
      const saved = await db.createCategory(userId, name, type, parentId);
      replaceIn("categories", saved);
      toast("Category added");
    } catch (e) { errorToast(e); }
  };
  const handleRenameCategory = async (id, name) => {
    try {
      const saved = await db.renameCategory(userId, id, name);
      replaceIn("categories", saved);
      toast("Category renamed");
    } catch (e) { errorToast(e); }
  };
  const handleSetCategoryParent = async (id, parentId) => {
    try {
      const saved = await db.setCategoryParent(userId, id, parentId);
      replaceIn("categories", saved);
      toast(parentId ? "Moved" : "Made a main category");
    } catch (e) { errorToast(e); }
  };
  const handleSetCategoryExcluded = async (id, excluded) => {
    try {
      const saved = await db.setCategoryExcluded(userId, id, excluded);
      replaceIn("categories", saved);
    } catch (e) { errorToast(e); }
  };
  const handleDeleteCategory = async (id) => {
    const inUse = appState.transactions.some((t) => t.categoryId === id) || appState.recurringPayments.some((r) => r.categoryId === id) ||
      appState.budgets.some((b) => b.categoryId === id) || appState.installments.some((i) => i.categoryId === id);
    if (inUse) { toast("Category is in use"); return; }
    if (!window.confirm("Delete this category?")) return;
    try {
      await db.deleteCategory(userId, id);
      setAppState((p) => ({ ...p, categories: p.categories.filter((c) => c.id !== id).map((c) => (c.parentId === id ? { ...c, parentId: null } : c)) }));
      toast("Category deleted");
    } catch (e) { errorToast(e); }
  };

  /* ---- settings ---- */
  const handleSetCurrency = async (c) => {
    try {
      await db.setCurrency(userId, c);
      setAppState((prev) => ({ ...prev, meta: { ...prev.meta, currency: c } }));
      toast(`Currency set to ${c}`);
    } catch (e) { errorToast(e); }
  };
  const handleSetDarkMode = async (v) => {
    const theme = v ? "dark" : "light";
    setAppState((prev) => ({ ...prev, meta: { ...prev.meta, theme } })); // instant, no need to wait on this one
    try { await db.setTheme(userId, theme); } catch (e) { errorToast(e); }
  };
  const handleSetRemindersEnabled = async (v) => {
    setAppState((prev) => ({ ...prev, meta: { ...prev.meta, remindersEnabled: v } }));
    try { await db.setRemindersEnabled(userId, v); toast(v ? L("Email reminders on", "التذكير بالإيميل اشتغل") : L("Email reminders off", "التذكير بالإيميل اتقفل")); } catch (e) { errorToast(e); }
  };
  // Must be called directly from a button's onClick (a real user gesture) - see webauthn.js.
  const handleSetFaceIdEnabled = async (v) => {
    if (!v) {
      setAppState((prev) => ({ ...prev, meta: { ...prev.meta, faceIdEnabled: false, faceIdCredentialId: null } }));
      try { await db.setFaceIdEnabled(userId, false, null); toast("Face ID lock off"); } catch (e) { errorToast(e); }
      return;
    }
    try {
      const credentialId = await registerFaceId(userId, userEmail);
      setAppState((prev) => ({ ...prev, meta: { ...prev.meta, faceIdEnabled: true, faceIdCredentialId: credentialId } }));
      await db.setFaceIdEnabled(userId, true, credentialId);
      toast("Face ID lock on");
    } catch (e) {
      errorToast({ message: "Couldn't set up Face ID: " + (e.message || "try again") });
    }
  };
  // Must be called directly from a button's onClick (a real user gesture) - see push.js.
  const handleSetPushEnabled = async (v) => {
    if (!v) {
      setAppState((prev) => ({ ...prev, meta: { ...prev.meta, pushEnabled: false } }));
      try { await disablePush(userId); await db.setPushEnabled(userId, false); toast("Push notifications off"); } catch (e) { errorToast(e); }
      return;
    }
    try {
      await enablePush(userId);
      setAppState((prev) => ({ ...prev, meta: { ...prev.meta, pushEnabled: true } }));
      await db.setPushEnabled(userId, true);
      toast(L("Notifications on", "الإشعارات اشتغلت"));
    } catch (e) {
      errorToast({ message: "Couldn't enable push notifications: " + (e.message || "try again") });
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `finance-data-${todayISO()}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Data exported");
  };
  const handleImport = (file) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) throw new Error("That file doesn't look like a finance export");
        if (!window.confirm("Import this file? It will replace your current data.")) return;
        setLoading(true);
        const data = await db.replaceAllData(userId, parsed);
        setAppState(data);
        setLoading(false);
        toast("Data imported");
      } catch (e) {
        setLoading(false);
        toast(e.message || "Could not read that file");
      }
    };
    reader.readAsText(file);
  };
  const handleResetDemo = async () => {
    try {
      setLoading(true);
      const data = await db.seedDemoData(userId);
      setAppState(data);
      setLoading(false);
      toast("Sample data loaded");
    } catch (e) { setLoading(false); errorToast(e); }
  };
  const handleClearAll = async () => {
    try {
      setLoading(true);
      const data = await db.clearAllData(userId);
      setAppState(data);
      setLoading(false);
      toast("All data cleared");
    } catch (e) { setLoading(false); errorToast(e); }
  };
  const handleSignOut = () => supabase.auth.signOut();

  if ((loading || !appState) && !loadError) return theme.lux ? <SealLoader t={theme} /> : <HomeSkeleton t={darkMode ? DARK : LIGHT} />;
  if (loading || !appState) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 text-center" style={{ minHeight: "100vh", background: LIGHT.bg, fontFamily: FONT_UI }}>
        {loadError ? (
          <div className="text-[13px]" style={{ color: LIGHT.red }}>{loadError}</div>
        ) : null}
      </div>
    );
  }

  if (locked === null) {
    return (
      <div className="flex items-center justify-center" style={{ minHeight: "100vh", background: LIGHT.bg }}>
        <Loader2 size={22} className="animate-spin" color={LIGHT.textSoft} />
      </div>
    );
  }
  if (locked) {
    return <LockScreen t={theme} credentialId={appState.meta.faceIdCredentialId} onUnlock={() => setLocked(false)} />;
  }

  const wear = (patch) => { const a = { ...appearance, ...patch }; setAppearance(a); saveAppearanceLocal(a); handleSaveExtras({ appearance: a }, true); };
  if (isNew) return (
    <ThemeCtx.Provider value={theme}>
      <Welcome appearance={appearance} onSet={wear} currency={appState.meta.currency} onStart={startOut} />
      <Toast message={toastMsg} />
    </ThemeCtx.Provider>);

  const cur = appState.meta.currency;
  const openFromMenu = (id, params) => {
    if (id === "wrapped") return openWrapped(false);
    if (id === "ask") return setAskOpen({ q: params?.q || "" });
    if (id === "payday") return setPaydayOpen(true);
    if (id === "report") return setReportKey(lastMonthKey());
    return navigate(id, params || {});
  };
  // Everything a place's lines can lead to: a page, or a sheet (the ones with a +).
  const goPlace = (id, x = {}) => {
    if (id === "+account") return setAccSheet({ mode: "add", data: null });
    if (id === "+asset") return setAssetSheet({ mode: "add", data: null });
    if (id === "+bill") return setRecSheet({ mode: x.edit ? "edit" : "add", data: x.edit || null });
    if (id === "+debt") return setDebtSheet({ mode: "add", data: null });
    if (id === "+inst") return setInstSheet({ mode: "add", data: null });
    if (id === "+add") return openAddTx();
    if (id === "+limit") return setLimitOpen(true);
    if (id === "+restore") return handleRestoreAccount(x.id);
    if (id === "+tx") return openEditTx(x.tx);
    if (id === "+pay") return setPayRecurringTarget({ item: x.item, occurrenceDate: x.date });
    if (id === "+got") return setPayoutTarget({ item: x.item, payout: x.payout });
    if (id === "+payinst") return setPayInstTarget(x.item);
    if (id === "+paydebt") return setPayDebtTarget(x.item);
    if (["wrapped", "report", "payday"].includes(id)) return openFromMenu(id);
    return navigate(id, x);
  };
  // The tour asks for a page, and for what's open over it.
  const show = (trail, over = null) => {
    if (JSON.stringify(trail) !== JSON.stringify(nav)) setNav(trail);
    if (tourSheet.current === over) return;
    tourSheet.current = over;
    setTxSheet(over === "add" ? { mode: "add", data: null, k: over } : over === "transfer" ? { mode: "add", data: { type: "transfer" }, k: over } : null);
    const bill = over === "pay" ? appState.recurringPayments.filter((r) => r.active).sort((a, b) => (a.startDate < b.startDate ? -1 : 1))[0] : null; // the next one due
    setPayRecurringTarget(bill ? { item: bill, occurrenceDate: bill.startDate } : null);
  };
  const navValue = { trail: nav.map(routeTitle), onBack: goBack, onJump: (i) => setNav((n) => n.slice(0, i + 1)) };

  return (
    <ThemeCtx.Provider value={theme}>
      <div className={darkMode ? "dark-scheme" : ""} style={{ minHeight: "100vh", background: theme.mist ? "transparent" : theme.bg }}>
        {theme.mist && <Backdrop t={theme} />}
        <NavCtx.Provider value={navValue}>
        <div key={lang} className="relative mx-auto" style={{ maxWidth: 480, minHeight: "100vh", background: theme.mist ? "transparent" : theme.bg }}>
          {activeTab === "dashboard" && <Dashboard state={appState} onNav={navigate} onSearch={() => navigate("menu", { focus: true })} fxRates={fxRates} moneyHidden={moneyHidden} onToggleMoney={toggleMoneyHidden}
            onOpenOccurrence={(u) => { if (u.kind === "recurring") setPayRecurringTarget({ item: u.ref, occurrenceDate: u.date }); else if (u.kind === "installment") setPayInstTarget(u.ref); else if (u.kind === "debt") setPayDebtTarget(u.ref); else if (u.kind === "payout") setPayoutTarget({ item: u.ref, payout: u.payout }); }}
            onRepeat={handleRepeat} currency={cur}
            onAdd={(type) => setTxSheet({ mode: "add", data: type === "transfer" ? { type: "transfer" } : null })}
            onOpenTx={openEditTx}
            onSaveLayout={(l) => handleSaveExtras({ homeLayout3: l }, true)}
            onSaveExtras={(patch) => handleSaveExtras(patch, true)}
            onSaveName={(n) => handleSaveExtras({ displayName: n || null }, true)}
            onRefresh={async () => { try { await reload(); } catch (e) { errorToast(e); } }}
            onSaveHomeAccounts={(ids) => handleSaveExtras({ homeAccounts: ids }, true)}
            onAsk={() => setAskOpen({ q: "" })} onThndr={thndrAccount(appState) ? pickThndr : null}
            onPayday={salaryExpected(appState) ? () => setPaydayOpen(true) : null}
            shared={shared?.withMe?.length ? shared : ownerHousehold(appState, shared)} onOpenHousehold={() => setActiveTab("household")}
            onSaveCardOrder={(o) => handleSaveExtras({ cardOrder: o }, true)}
            onReviewMonth={setMonthCloseKey}
            onSaveMonthCard={(m) => handleSaveExtras({ monthCard: m }, true)}
            cardStyleId={appearance.cards} motion={appearance.motion !== false} />}
          {activeTab === "transactions" && <TransactionsScreen state={appState} onEdit={openEditTx} onAdd={openAddTx} onDelete={handleDeleteTransaction} onRepeat={handleRepeat} />}
          {activeTab === "account" && <AccountPage state={appState} accountId={route.params?.id}
              onSavePots={(id, list) => handleSaveExtras({ pots: { ...(appState.meta.extras?.pots || {}), [id]: list } }, true)}
              onMatch={(acc, gap) => handleMatch(gap.diff ? [{ acc, gap }] : [], [acc.id], true)} onAdd={addDifference} onOpenPots={(id) => navigate("funds", { open: id })}
              onUpdateValue={(id, value, ledger) => { handleSaveExtras({ investAccounts: { ...(appState.meta.extras?.investAccounts || {}), [id]: { value, ledger, date: todayISO() } } }); toast("Value updated"); }}
              onEdit={() => { const a = appState.accounts.find((x) => x.id === route.params?.id); if (a) setAccSheet({ mode: "edit", data: a }); }} onOpenTx={openEditTx} />}
          {activeTab === "place" && <PlaceScreen key={route.params.id} id={route.params.id} start={route.params.start} month={route.params.month} state={appState} fxRates={fxRates} go={goPlace} />}
          {activeTab === "asset" && <AssetPage state={appState} assetId={route.params?.id} onEdit={(a) => setAssetSheet({ mode: "edit", data: a })} onSell={(a) => setSellAssetTarget(a)} />}
          {activeTab === "category" && <CategoryScreen key={route.params?.id} state={appState} fxRates={fxRates} params={route.params || {}} onOpenTx={openEditTx} onNav={navigate} />}
          {activeTab === "monthlist" && <MonthListScreen key={route.params?.kind} state={appState} fxRates={fxRates} params={route.params || {}} onOpenTx={openEditTx} />}
          {activeTab === "menu" && <MenuScreen key={route.params?.focus ? "f" : "n"} fxRates={fxRates} shared={shared?.withMe?.length ? shared : ownerHousehold(appState, shared)} state={appState} focus={!!route.params?.focus} onOpen={openFromMenu} />}
          {activeTab === "assets" && <AssetsScreen state={appState} fxRates={fxRates} onToggleGoldAuto={(on) => { goldTried.current = !on; handleSaveExtras({ goldAuto: { ...(appState.meta.extras?.goldAuto || {}), off: !on, date: on ? null : appState.meta.extras?.goldAuto?.date } }, true); }} onAdd={() => setAssetSheet({ mode: "add", data: null })} onEdit={(a) => setAssetSheet({ mode: "edit", data: a })} onSell={(a) => setSellAssetTarget(a)}
            onOpen={(a) => navigate("asset", { id: a.id, name: a.name })} onOpenAccount={(a) => navigate("account", { id: a.id, name: a.name })} />}
          {activeTab === "budgets" && <BudgetsScreen state={appState} fxRates={fxRates} onAdd={() => setBudgetSheet({ mode: "add", data: null })} onEdit={(b) => setBudgetSheet({ mode: "edit", data: b })} />}
          {activeTab === "debts" && <InstallmentsDebtsScreen state={appState}
            onAddInstallment={() => setInstSheet({ mode: "add", data: null })} onEditInstallment={(i) => setInstSheet({ mode: "edit", data: i })} onPayInstallment={(i) => setPayInstTarget(i)}
            onAddDebt={() => setDebtSheet({ mode: "add", data: null })} onEditDebt={(d) => setDebtSheet({ mode: "edit", data: d })} onPayDebt={(d) => setPayDebtTarget(d)} />}
          {activeTab === "goals" && <SavingsGoalsScreen state={appState} onAdd={() => setGoalSheet({ mode: "add", data: null })} onEdit={(g) => setGoalSheet({ mode: "edit", data: g })} onContribute={(g) => setContributeTarget(g)} />}
          {activeTab === "reports" && <ReportsScreen onOpenReport={setReportKey} onRecap={() => openWrapped(false)} state={appState} fxRates={fxRates} currency={cur} onSaveMonthCard={(m) => handleSaveExtras({ monthCard: m }, true)} onOpenTx={openEditTx} onReviewMonth={setMonthCloseKey} />}
          {activeTab === "emergency" && <EmergencyFundScreen state={appState} fxRates={fxRates}
            onEditSetup={() => setEfSetupOpen(true)} onAddMoney={openEmergencyTopUp}
            onSaveConfig={(cfg) => handleSaveEmergency(cfg)} onOpenTx={openEditTx} />}
          {activeTab === "funds" && <PotsScreen key={route.params?.open || "all"} openId={route.params?.open} state={appState} fxRates={fxRates} onForm={openPotForm} onBetween={openPotTransfer} onOpenTx={openEditTx} onEntry={handlePotEntry} onOpen={(id) => navigate("funds", { open: id, name: tr(savedPots(appState).find((x) => x.id === id)?.name) })}
            onSave={(f, msg, log) => { handleSaveExtras({ funds: f, ...(log ? { potLog: log } : {}) }); toast(msg); }} onSaveBills={(b) => handleSaveExtras({ potBills: b }, true)}
            {...(thndrAccount(appState) ? { onThndr: pickThndr, onTypeThndr: () => setThndr({ file: null }) } : {})} />}
          {activeTab === "plans" && <PlansScreen onWhatIf={() => navigate("whatif")} state={appState} fxRates={fxRates} onOpen={(id, name, draw) => navigate("plan", { id, ...(name ? { name } : {}), ...(draw ? { draw: true } : {}) })} />}
          {activeTab === "plan" && <PlanPage key={route.params?.id} state={appState} fxRates={fxRates} id={route.params?.id} draw={!!route.params?.draw}
            loadSketch={() => db.loadSketch(userId, route.params?.id)}
            saveSketch={async (strokes) => { try { await db.saveSketch(userId, route.params?.id, strokes); return true; } catch (e) { errorToast(e); return false; } }}
            onSave={(p) => handleSaveExtras({ plans: [p, ...savedPlans(appState).filter((x) => x.id !== p.id)] })}
            onDelete={(id) => { handleSaveExtras({ plans: savedPlans(appState).filter((x) => x.id !== id) }); db.saveSketch(userId, id, []).catch(() => { /* a leftover drawing shows nowhere */ }); goBack(); toast(L("Plan deleted", "الخطة اتحذفت")); }} />}
          {activeTab === "match" && <MatchScreen state={appState} fxRates={fxRates} onSave={handleMatch} onThndr={thndrAccount(appState) ? pickThndr : null}
            onAdd={addDifference} />}
          {activeTab === "letter" && <LetterScreen key={route.params?.date || "now"} state={appState} fxRates={fxRates} date={route.params?.date}
            onSeen={(d) => handleSaveExtras({ letterSeen: d }, true)} onOpenTx={openEditTx} onNav={navigate} />}
          {activeTab === "bank" && <BankScreen state={appState} onKey={handleMyKey} onNewKey={handleCreateApiToken} pushOn={!!appState.meta.pushEnabled} onPush={() => handleSetPushEnabled(true)}
            onSeen={() => handleSaveExtras({ bankRead: new Date().toISOString() }, true)} onOpenTx={openEditTx} onNav={navigate} />}
          {activeTab === "import" && <StatementImport state={appState} onAddMany={handleAddMany} />}
          {activeTab === "subscriptions" && <SubscriptionsScreen state={appState} fxRates={fxRates} onTrack={handleTrackSubscription} onHide={(k) => handleSaveExtras({ subsHidden: [...(appState.meta.extras?.subsHidden || []), k] }, true)} />}
          {activeTab === "fx" && <FxWatch state={appState} onSaveAlert={(a) => { handleSaveExtras({ fxAlert: a }, true); toast(a ? "Alert saved" : "Alert off"); }} />}
          {activeTab === "whatif" && <WhatIf state={appState} fxRates={fxRates} />}
          {activeTab === "freedom" && <FreedomScreen state={appState} fxRates={fxRates} />}
          {activeTab === "household" && (shared?.withMe?.length || !ownerHousehold(appState, shared)
            ? <HouseholdScreen key={shared ? "s" : "n"} onShare={() => navigate("settings", { open: "share" })} shared={shared || { withMe: [], accounts: [], categories: [], transactions: [] }} onRefresh={loadShared} myState={appState} fxRates={fxRates} onSend={handleSendHome} onFix={handleFixShared} startSending={!!route.params?.send} />
            : <HouseholdScreen key="own" shared={ownerHousehold(appState, shared)} onRefresh={loadShared} onOpenOwn={openEditTx} />)}
          {activeTab === "zakat" && <ZakatScreen state={appState} fxRates={fxRates} onSaveConfig={handleSaveZakat} onPay={openZakatPayment} />}
          {activeTab === "settings" && <SettingsScreen open={route.params?.open} state={appState} darkMode={darkMode} setDarkMode={handleSetDarkMode} onSetCurrency={handleSetCurrency}
            onAddCategory={handleAddCategory} onRenameCategory={handleRenameCategory} onDeleteCategory={handleDeleteCategory} onSetCategoryParent={handleSetCategoryParent} onSetCategoryExcluded={handleSetCategoryExcluded}
            onExport={handleExport} onImport={handleImport}
            onResetDemo={handleResetDemo} onClearAll={handleClearAll}
            onManageAccounts={() => setActiveTab("accounts")} userEmail={userEmail} onSignOut={handleSignOut}
            remindersEnabled={!!appState.meta.remindersEnabled} setRemindersEnabled={handleSetRemindersEnabled}
            pushEnabled={!!appState.meta.pushEnabled} setPushEnabled={handleSetPushEnabled}
            faceIdEnabled={!!appState.meta.faceIdEnabled} setFaceIdEnabled={handleSetFaceIdEnabled}
            onNotify={(id, on) => handleSaveExtras(switched(appState.meta.extras, id, on), true)}
            expectSalary={salaryExpected(appState)} setExpectSalary={(on) => handleSaveExtras({ expectSalary: on }, true)}
            onKey={handleMyKey} onCreateApiToken={handleCreateApiToken} onBank={() => navigate("bank")} onTool={(id) => navigate(id)} onReplayTour={() => openTour()}
            shareSection={<ShareSettings state={appState} shared={shared}
              onShare={async (acc, email) => { try { await db.shareAccount(acc, email, appState.meta.extras?.displayName || userEmail.split("@")[0]); await loadShared(); toast("Shared ✓"); return true; } catch (e) { errorToast(e); return false; } }}
              onCanFix={async (id, on) => { try { await db.setShareCanFix(id, on); await loadShared(); } catch (e) { errorToast(e); } }}
              onUnshare={async (id) => { try { await db.unshareAccount(id); await loadShared(); toast("Stopped sharing"); } catch (e) { errorToast(e); } }} />}
            appearance={appearance} onSetAppearance={wear} />}

          <BottomNav active={nav[0].id} onNav={goTab} onAdd={openAddTx} />
          <input ref={thndrInput} type="file" accept="image/*" className="hidden" aria-hidden="true" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setThndr({ file: f }); }} />
          <Sheet open={!!thndr} onClose={() => setThndr(null)} title={L("Update from Thndr", "تحديث من ثاندر")}>
            {thndr && <ThndrUpdate state={appState} file={thndr.file} onPick={pickThndr} onSave={handleThndrSave} />}
          </Sheet>
          {wrapped && <WrappedStory wrapped={wrapped} onClose={() => setWrapped(null)} />}
          <MonthCardSheet open={limitOpen} onClose={() => setLimitOpen(false)} state={appState} currency={cur} spent={0} skipped={0} hideTotals onSave={(m) => handleSaveExtras({ monthCard: m }, true)} />
          <Sheet open={paydayOpen} onClose={() => setPaydayOpen(false)} title="Payday plan">
            {paydayOpen && <PaydayPlan state={appState} fxRates={fxRates}
              onSaveRows={(p) => { handleSaveExtras({ payday: p }, true); toast("Plan saved"); }}
              onSplit={async (txs, p) => { if (txs.length && !(await handleAddMany(txs))) return; await handleSaveExtras({ payday: p }, true); sounds.closed(); if (!txs.length) toast("Planned ✓"); }} />}
          </Sheet>
          {reportKey && <MonthlyReport state={appState} fxRates={fxRates} initialKey={reportKey} name={appState.meta.extras?.displayName} onClose={() => setReportKey(null)} />}
          <Sheet open={!!askOpen} onClose={() => setAskOpen(false)} title={L("Ask Mega Ledger", "اسأل Mega Ledger")}>
            {askOpen && <AskPanel state={appState} fxRates={fxRates} first={askOpen.q} />}
          </Sheet>
          <Sheet open={!!monthCloseKey} onClose={() => setMonthCloseKey(null)} title="Close the month">
            {monthCloseKey && <MonthClose key={monthCloseKey} review={monthReview(appState, monthCloseKey, fxRates)} currency={cur}
              closed={(appState.meta.extras?.closedMonths || []).includes(monthCloseKey)}
              onClose={(k) => sounds.closed() || handleSaveExtras({ closedMonths: [...new Set([...(appState.meta.extras?.closedMonths || []), k])] }, true)} />}
          </Sheet>
          <Sheet open={!!txSheet} onClose={() => setTxSheet(null)} title={txSheet?.mode === "day" ? L("Add the whole day", "ضيف اليوم كله") : txSheet?.mode === "edit" ? "Edit transaction" : "Add transaction"}>
            {txSheet?.mode === "day" && <DayAdd state={appState} fxRates={fxRates} userId={userId} first={txSheet.day} onSave={handleSaveDay} />}
            {txSheet && txSheet.mode !== "day" && <TransactionForm key={txSheet.k === "transfer" ? "t" : "f"} still={!!guide} onMany={txSheet.data?.pots ? null : (entries, said) => setTxSheet({ mode: "day", day: { entries, said } })} state={appState} fxRates={fxRates} userId={userId} initial={txSheet.data} isNew={txSheet.mode === "add"} onSave={handleSaveTransaction} onDelete={handleDeleteTransaction} onCancel={() => setTxSheet(null)} />}
          </Sheet>

          <Sheet open={!!accSheet} onClose={() => setAccSheet(null)} title={accSheet?.mode === "edit" ? "Edit account" : "Add account"}>
            {accSheet && <AccountForm state={appState} initial={accSheet.data} cycle={accSheet.data ? appState.meta.extras?.cardCycles?.[accSheet.data.id] : null} onSave={handleSaveAccount} onCancel={() => setAccSheet(null)} onArchive={accSheet.mode === "edit" ? () => handleArchiveAccount(accSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={!!assetSheet} onClose={() => setAssetSheet(null)} title={assetSheet?.mode === "edit" ? "Edit asset" : "Add asset"}>
            {assetSheet && <AssetForm state={appState} initial={assetSheet.data} onSave={handleSaveAsset} onCancel={() => setAssetSheet(null)}
              onDelete={assetSheet.mode === "edit" ? () => handleDeleteAsset(assetSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={!!budgetSheet} onClose={() => setBudgetSheet(null)} title={budgetSheet?.mode === "edit" ? "Edit budget" : "Add budget"}>
            {budgetSheet && <BudgetForm state={appState} initial={budgetSheet.data} onSave={handleSaveBudget} onCancel={() => setBudgetSheet(null)}
              onDelete={budgetSheet.mode === "edit" ? () => handleDeleteBudget(budgetSheet.data.id) : null}
              usedCategoryIds={appState.budgets.filter((b) => b.id !== budgetSheet?.data?.id).map((b) => b.categoryId)} />}
          </Sheet>

          <Sheet open={!!recSheet} onClose={() => setRecSheet(null)} title={recSheet?.mode === "edit" ? "Edit recurring payment" : "Add recurring payment"}>
            {recSheet && <RecurringForm state={appState} initial={recSheet.data} onSave={handleSaveRecurring} onCancel={() => setRecSheet(null)}
              onDelete={recSheet.mode === "edit" ? () => handleDeleteRecurring(recSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={!!instSheet} onClose={() => setInstSheet(null)} title={instSheet?.mode === "edit" ? "Edit installment" : "Add installment"}>
            {instSheet && <InstallmentForm state={appState} initial={instSheet.data} onSave={handleSaveInstallment} onCancel={() => setInstSheet(null)}
              onDelete={instSheet.mode === "edit" ? () => handleDeleteInstallment(instSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={!!debtSheet} onClose={() => setDebtSheet(null)} title={debtSheet?.mode === "edit" ? "Edit debt" : "Add debt"}>
            {debtSheet && <DebtForm state={appState} initial={debtSheet.data} onSave={handleSaveDebt} onCancel={() => setDebtSheet(null)}
              onDelete={debtSheet.mode === "edit" ? () => handleDeleteDebt(debtSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={!!goalSheet} onClose={() => setGoalSheet(null)} title={goalSheet?.mode === "edit" ? "Edit goal" : "Add savings goal"}>
            {goalSheet && <SavingsGoalForm state={appState} initial={goalSheet.data} onSave={handleSaveGoal} onCancel={() => setGoalSheet(null)}
              onDelete={goalSheet.mode === "edit" ? () => handleDeleteGoal(goalSheet.data.id) : null} />}
          </Sheet>

          <Sheet open={efSetupOpen} onClose={() => setEfSetupOpen(false)} title="Emergency fund">
            {efSetupOpen && <EmergencyFundSetupForm state={appState} onSave={(cfg) => handleSaveEmergency(cfg, { closeSetup: true })} />}
          </Sheet>

          <Sheet open={!!payRecurringTarget} onClose={() => setPayRecurringTarget(null)} title={payRecurringTarget ? `Mark "${payRecurringTarget.item.name}" as paid` : ""}>
            {payRecurringTarget && <RecurringPayForm state={appState} fxRates={fxRates} item={payRecurringTarget.item} occurrenceDate={payRecurringTarget.occurrenceDate}
              due={Math.max(0, Math.round((payRecurringTarget.item.amount - postedAmountForDate(payRecurringTarget.item.postedDates, payRecurringTarget.occurrenceDate).sum) * 100) / 100)}
              onSave={handleMarkRecurringPaid} />}
          </Sheet>

          <Sheet open={!!payoutTarget} onClose={() => setPayoutTarget(null)} title={payoutTarget ? L(`You got ${payoutTarget.item.name}`, `قبضت ${payoutTarget.item.name}`) : ""}>
            {payoutTarget && <RecordPaymentForm state={appState} defaultAmount={payoutTarget.payout.amount} defaultAccountId={payoutTarget.item.accountId} defaultDate={payoutTarget.payout.date < todayISO() ? payoutTarget.payout.date : todayISO()}
              forceCurrency={appState.accounts.find((a) => a.id === payoutTarget.item.accountId)?.currency || appState.meta.currency} label={L("Amount you got", "قبضت كام")} accountLabel={L("It went into", "دخلت على")} hint={L("Got a different amount? Change the figure.", "قبضت رقم مختلف؟ غيّره.")} onSave={handleGotPayout} />}
          </Sheet>

          <Sheet open={!!payInstTarget} onClose={() => setPayInstTarget(null)} title={payInstTarget ? `Record payment: ${payInstTarget.name}` : ""}>
            {payInstTarget && <RecordPaymentForm state={appState} defaultAmount={installmentRemaining(payInstTarget).nextAmount} defaultAccountId={payInstTarget.accountId} label="Payment amount" withFee onSave={handlePayInstallment} />}
          </Sheet>

          <Sheet open={!!payDebtTarget} onClose={() => setPayDebtTarget(null)} title={payDebtTarget ? `${payDebtTarget.direction === "owe" ? "Pay" : "Collect from"} ${payDebtTarget.person}` : ""}>
            {payDebtTarget && <RecordPaymentForm state={appState} defaultAmount={debtRemaining(payDebtTarget)} forceCurrency={payDebtTarget.currency || appState.meta.currency} label="Amount" withFee={payDebtTarget.direction === "owe"} onSave={handlePayDebt}
              offsetOption={payDebtTarget.direction === "owe" ? "Offset, no money changed hands" : `Taken off what I give ${payDebtTarget.person}, no money came in`} />}
          </Sheet>

          <Sheet open={!!contributeTarget} onClose={() => setContributeTarget(null)} title={contributeTarget ? `Contribute to ${contributeTarget.name}` : ""}>
            {contributeTarget && <RecordPaymentForm state={appState} defaultAmount={Math.round(goalRequiredMonthly(contributeTarget))} accountLabel="From account" label="Contribution amount" onSave={handleContribute} />}
          </Sheet>

          <Sheet open={!!sellAssetTarget} onClose={() => setSellAssetTarget(null)} title={sellAssetTarget ? `Sell ${sellAssetTarget.name}` : ""}>
            {sellAssetTarget && <SellAssetForm state={appState} asset={sellAssetTarget} onSave={handleSellAsset} onCancel={() => setSellAssetTarget(null)} />}
          </Sheet>

          <Toast message={toastMsg} />
        </div>
        </NavCtx.Provider>
        {guide?.({ show })}
      </div>
    </ThemeCtx.Provider>
  );
}
