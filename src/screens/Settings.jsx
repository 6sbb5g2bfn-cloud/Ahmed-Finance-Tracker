import { useState, useRef, useMemo, useEffect } from "react";
import { Languages, ChevronRight, Wallet, Tag, FileDown, FileUp, RotateCcw, Trash2, Check, Pencil, Plus, LogOut, Mail, ScanFace, Bell, Palette, MessageSquareText, Compass, Smartphone, ListChecks, Zap, Moon, Coins, Users } from "lucide-react";
import { GroupPage, PlaceView, Switch } from "../places/ideas";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, CURRENCIES } from "../lib/constants";
import { Screen, SectionTitle, Card, Row, Sheet, ConfirmDialog, SelectPills, TextInput, IconBadge, CategoryIcon } from "../components/ui";
import { plain } from "../components/Ledger";
import { faceIdSupported } from "../lib/webauthn";
import { pushSupported } from "../lib/push";
import { L, WORDS as W, count } from "../lib/i18n";
import { FONTS, THEMES, NUMBER_STYLES, ensureFontLoaded, themeOf } from "../lib/appearance";
import { CARD_STYLES, CARD_FAMILIES, cardStyle } from "../lib/cardStyles";
import { scriptableCode } from "../lib/widget";
import { KINDS, wants } from "../lib/alerts";

function CategoryRow({ cat, count, onRename, onDelete, parents, onSetParent, indent, onToggleExcluded }) {
  const t = useTheme();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cat.name);
  if (editing) {
    return (
      <Row noBorder={false} left={
        <div className="flex items-center gap-2 flex-1">
          <IconBadge bg={t.bgAlt} size={28}><CategoryIcon category={cat} size={14} /></IconBadge>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)}
            className="flex-1 bg-transparent outline-none text-[14px] border-b" style={{ color: t.text, borderColor: t.line }} />
        </div>
      } right={
        <button onClick={() => { if (name.trim()) onRename(name.trim()); setEditing(false); }} className="p-1.5 rounded-full" style={{ background: t.greenSoft }}>
          <Check size={14} color={t.green} />
        </button>
      } />
    );
  }
  return (
    <Row left={
      <div className="flex items-center gap-2.5 min-w-0" style={{ paddingLeft: indent ? 22 : 0 }}>
        <IconBadge bg={indent ? "transparent" : t.bgAlt} size={28}><CategoryIcon category={cat} size={14} /></IconBadge>
        <div className="min-w-0">
          <div className="text-[14px] truncate" style={{ fontWeight: indent ? 400 : 600 }}>{cat.name}</div>
          {parents && (
            <select value={cat.parentId || ""} onChange={(e) => onSetParent(e.target.value || null)}
              className="bg-transparent outline-none text-[11px]" style={{ color: t.textSoft, maxWidth: 170 }} aria-label={`Group for ${cat.name}`}>
              <option value="">Main category</option>
              {parents.filter((p) => p.id !== cat.id).map((p) => <option key={p.id} value={p.id}>Under {p.name}</option>)}
            </select>
          )}
          {!indent && onToggleExcluded && (
            <button onClick={() => onToggleExcluded(!cat.excludeFromSpending)} className="block text-[11px] font-medium mt-0.5"
              style={{ color: cat.excludeFromSpending ? t.green : t.textFaint }}>
              {cat.excludeFromSpending ? plain(t, "✓ Not counted as spending") : "Counted as spending"}
            </button>
          )}
        </div>
      </div>
    } right={
      <div className="flex items-center gap-1">
        <button onClick={() => setEditing(true)} className="p-1.5 rounded-full active:opacity-60"><Pencil size={14} color={t.textSoft} /></button>
        <button onClick={onDelete} disabled={count > 0} className="p-1.5 rounded-full active:opacity-60" style={{ opacity: count > 0 ? 0.3 : 1 }}><Trash2 size={14} color={t.red} /></button>
      </div>
    } />
  );
}

export function CategoriesManager({ state, onAddCategory, onRenameCategory, onDeleteCategory, onSetCategoryParent, onSetCategoryExcluded }) {
  const t = useTheme();
  const [type, setType] = useState("expense");
  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState("");
  const usage = useMemo(() => {
    const m = {};
    for (const tx of state.transactions) if (tx.categoryId) m[tx.categoryId] = (m[tx.categoryId] || 0) + 1;
    for (const r of state.recurringPayments) if (r.categoryId) m[r.categoryId] = (m[r.categoryId] || 0) + 1;
    for (const b of state.budgets) if (b.categoryId) m[b.categoryId] = (m[b.categoryId] || 0) + 1;
    return m;
  }, [state]);
  const cats = state.categories.filter((c) => c.type === type);
  const exists = (id) => cats.some((c) => c.id === id);
  const tops = cats.filter((c) => !c.parentId || !exists(c.parentId));
  // only categories with no children of their own can be moved under another (one level deep)
  const parentChoices = tops;
  const ordered = tops.flatMap((p) => [{ c: p, indent: false }, ...cats.filter((c) => c.parentId === p.id).map((c) => ({ c, indent: true }))]);

  return (
    <div>
      <SelectPills value={type} onChange={setType} options={[{ id: "expense", label: "Expense" }, { id: "income", label: "Income" }]} />
      <Card className="mt-4">
        {ordered.map(({ c, indent }) => {
          const hasKids = cats.some((x) => x.parentId === c.id);
          return (
            <CategoryRow key={c.id} cat={c} indent={indent} count={(usage[c.id] || 0) + (hasKids ? 1 : 0)}
              parents={onSetCategoryParent && !hasKids ? parentChoices : null}
              onSetParent={(pid) => onSetCategoryParent(c.id, pid)}
              onToggleExcluded={onSetCategoryExcluded ? (v) => onSetCategoryExcluded(c.id, v) : null}
              onRename={(name) => onRenameCategory(c.id, name)}
              onDelete={() => onDeleteCategory(c.id)} />
          );
        })}
      </Card>
      <div className="mt-3 flex gap-2">
        <TextInput value={newName} onChange={setNewName} placeholder={`New ${type} category`} />
        <select value={newParent} onChange={(e) => setNewParent(e.target.value)} aria-label="Group for the new category"
          className="rounded-2xl px-2 text-[12px] outline-none" style={{ background: t.card, color: t.text, border: `1px solid ${t.line}`, maxWidth: 120 }}>
          <option value="">Main</option>
          {parentChoices.map((p) => <option key={p.id} value={p.id}>Under {p.name}</option>)}
        </select>
        <button onClick={() => { if (newName.trim()) { onAddCategory(newName.trim(), type, newParent || null); setNewName(""); } }}
          className="px-4 rounded-xl active:opacity-70" style={{ background: t.ink }}>
          <Plus size={18} color={t.bg} />
        </button>
      </div>
      <div className="text-[11px] mt-2" style={{ color: t.textFaint }}>Categories in use can't be deleted. Rename them instead, or stop using them first.</div>
    </div>
  );
}

/* Theme and font: everything changes live behind the sheet. */
function AppearancePicker({ appearance, onSet, darkMode, setDarkMode }) {
  const t = useTheme();
  useState(() => { FONTS.forEach(ensureFontLoaded); return 0; });
  const a = appearance || {};
  return (
    <div className="pb-2">
      <div className="rounded-[22px] p-4" style={{ background: t.hero, color: t.heroText }}>
        <div className="text-[12px] opacity-80">Net worth · صافي الثروة</div>
        <div className="text-[30px] mt-0.5" style={{ fontFamily: "var(--ml-font-num)", fontWeight: "var(--ml-num-weight, 700)", letterSpacing: -0.5 }}>1,234,567 <span className="text-[13px] opacity-80">EGP</span></div>
        <div className="text-[13px] mt-1 opacity-90">البيت › سوبر ماركت وتموين · 594.41</div>
      </div>

      {[["motion", "Cards move with your phone", "Tilt and a soft light on the home cards"], ["sounds", "Sounds", "A soft sound when you add something or close a month"]].filter(([k]) => k !== "motion" || !(t.lux || a.cards === "wallet")).map(([k, l, d]) => {
        const on = a[k] !== false;
        return (
          <button key={k} onClick={() => onSet({ [k]: !on })} className="l-option mt-3 w-full flex items-center justify-between rounded-xl px-3 py-3 text-start" style={{ background: t.bgAlt }}>
            <span><span className="block text-[14px] font-medium">{l}</span><span className="block text-[11px]" style={{ color: t.textSoft }}>{d}</span></span>
            <span className="shrink-0 ms-3 rounded-full relative" style={{ width: 42, height: 24, background: on ? t.ink : t.line }}><span className="absolute top-[3px] rounded-full bg-white" style={{ width: 18, height: 18, left: on ? 21 : 3, transition: "left .2s" }} /></span>
          </button>
        );
      })}

      {(() => {
        const on = a.shake === true;
        const toggle = async () => {
          if (!on) {
            const req = window.DeviceMotionEvent?.requestPermission;
            if (req) { try { if ((await req.call(window.DeviceMotionEvent)) !== "granted") return; } catch { return; } }
          }
          onSet({ shake: !on });
        };
        return (
          <button onClick={toggle} className="l-option mt-3 w-full flex items-center justify-between rounded-xl px-3 py-3 text-start" style={{ background: t.bgAlt }}>
            <span><span className="block text-[14px] font-medium">Shake to hide amounts</span><span className="block text-[11px]" style={{ color: t.textSoft }}>Shake the phone and every number hides; shake again to show</span></span>
            <span className="shrink-0 ms-3 rounded-full relative" style={{ width: 42, height: 24, background: on ? t.ink : t.line }}><span className="absolute top-[3px] rounded-full bg-white" style={{ width: 18, height: 18, left: on ? 21 : 3, transition: "left .2s" }} /></span>
          </button>
        );
      })()}

      <div className="mt-5 text-[13px] font-semibold">Theme</div>
      <div className="grid grid-cols-4 gap-2 mt-2">
        {THEMES.map((th) => {
          const on = themeOf(a).id === th.id;
          return (
            <button key={th.id} onClick={() => onSet({ theme: th.id })} className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl"
              style={{ border: `1.5px solid ${on ? t.ink : t.line}`, background: on ? t.bgAlt : "transparent" }}>
              <span className="rounded-full flex items-center justify-center" style={{ width: 30, height: 30, background: th.swatch, boxShadow: th.forceDark ? "inset 0 0 0 3px #141B33" : "none" }}>{on && <Check size={15} color="#fff" />}</span>
              <span className="text-[11px]" style={{ color: on ? t.text : t.textSoft }}>{th.label}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-3 px-1">
        <span className="text-[13px]">Dark mode</span>
        <button onClick={() => setDarkMode(!darkMode)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: darkMode ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
          <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: darkMode ? 22 : 2 }} />
        </button>
      </div>

      {!t.lux && <HomeCardPicker value={a.cards} onPick={(id) => onSet({ cards: id })} />}

      <div className="mt-5 text-[13px] font-semibold">Font</div>
      <div className="grid grid-cols-3 gap-2 mt-2">
        {FONTS.map((f) => {
          const on = (a.font || "classic") === f.id;
          return (
            <button key={f.id} onClick={() => onSet({ font: f.id })} className="py-2.5 px-2 rounded-2xl text-center"
              style={{ border: `1.5px solid ${on ? t.ink : t.line}`, background: on ? t.bgAlt : "transparent", fontFamily: `${f.family}, 'IBM Plex Sans Arabic', sans-serif` }}>
              <div className="text-[15px] font-bold">أحمد 123</div>
              <div className="text-[11px] mt-0.5" style={{ color: t.textSoft }}>{f.label}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 text-[13px] font-semibold">Big numbers</div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        {NUMBER_STYLES.map((n) => {
          const on = (a.numbers || "same") === n.id;
          return (
            <button key={n.id} onClick={() => onSet({ numbers: n.id })} className="py-3 rounded-2xl"
              style={{ border: `1.5px solid ${on ? t.ink : t.line}`, background: on ? t.bgAlt : "transparent" }}>
              <div style={{ fontFamily: n.id === "serif" ? "'Instrument Serif', serif" : "var(--ml-font)", fontWeight: n.id === "serif" ? 400 : t.lux ? 300 : 700, fontSize: 22 }}>4,039</div>
              <div className="text-[11px]" style={{ color: t.textSoft }}>{n.label}</div>
            </button>
          );
        })}
      </div>
      <div className="mt-3 text-[11px]" style={{ color: t.textFaint }}>Saved on your account, so it looks the same on every device.</div>
    </div>
  );
}

// A numbered step of the short iPhone guides.
function Step({ n, children }) {
  const t = useTheme();
  return <div className="flex gap-3 mt-3"><span className="rounded-full flex items-center justify-center shrink-0 text-[12px] font-semibold" style={{ width: 22, height: 22, background: t.ink, color: t.bg }}>{n}</span><div className="text-[13px] leading-relaxed">{children}</div></div>;
}

/* Double-tap the back of the iPhone and the add screen opens. */
function BackTapSetup() {
  const t = useTheme(), origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="pb-2">
      <div className="text-[13px]" style={{ color: t.textSoft }}>Double-tap the back of your phone and the add screen opens.</div>
      <Step n="1">Make a shortcut with one action <b>Open URLs</b>: <span className="break-all">{origin}/?add=expense</span></Step>
      <Step n="2">iPhone <b>Settings → Accessibility → Touch → Back Tap → Double Tap</b> → pick that shortcut. Double-tap the back of your phone and the add screen opens.</Step>
    </div>
  );
}

export default function SettingsScreen({
  state, darkMode, setDarkMode, onSetCurrency, onAddCategory, onRenameCategory, onDeleteCategory, onSetCategoryParent, onSetCategoryExcluded,
  onExport, onImport, onResetDemo, onClearAll, onManageAccounts, userEmail, onSignOut,
  remindersEnabled, setRemindersEnabled,
  pushEnabled, setPushEnabled,
  faceIdEnabled, setFaceIdEnabled,
  onKey, onCreateApiToken, onBank, onTool, onReplayTour,
  expectSalary, setExpectSalary, onNotify,
  appearance, onSetAppearance, shareSection, group, onGroup,
}) {
  const t = useTheme();
  const [catOpen, setCatOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const fileRef = useRef(null);
  const [tapOpen, setTapOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [kindsOpen, setKindsOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const pops = <>
      <Sheet open={lookOpen} onClose={() => setLookOpen(false)} title="Theme and font">
        {lookOpen && <AppearancePicker appearance={appearance} onSet={onSetAppearance} darkMode={darkMode} setDarkMode={setDarkMode} />}
      </Sheet>
      <Sheet open={kindsOpen} onClose={() => setKindsOpen(false)} title={L("What to notify me about", "إشعارات إيه اللي توصلني")}>
        <div className="pb-2" data-no-tr>
          {!pushEnabled && <div className="mb-3 text-[13.5px]" style={{ color: t.gold, lineHeight: "20px" }}>{L("Push notifications are off, so none of these reach this phone yet.", "الإشعارات مقفولة، فمفيش حاجة من دي هتوصلك دلوقتي.")}</div>}
          {KINDS.map((k, i) => { const on = wants(state.meta.extras, k.id); return (
            <button key={k.id} onClick={() => onNotify(k.id, !on)} role="switch" aria-checked={on} className="w-full flex items-center justify-between gap-4 text-start" style={{ padding: "13px 0", borderTop: i ? `1px solid ${t.line}` : "none" }}>
              <span className="min-w-0"><span className="block text-[15px]" style={{ color: t.text }}>{L(...k.name)}</span><span className="block text-[13px]" style={{ color: t.textSoft, marginTop: 2, lineHeight: "19px" }}>{L(...k.when)}</span></span>
              <span className="w-11 h-6 rounded-full relative shrink-0" dir="ltr" style={{ background: on ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}><span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: on ? 22 : 2 }} /></span>
            </button>); })}
        </div>
      </Sheet>
      <Sheet open={quickOpen} onClose={() => setQuickOpen(false)} title={L("Add without opening the app", "سجّل من غير ما تفتح التطبيق")}>
        {quickOpen && <QuickSetup onKey={onKey} onNewKey={onCreateApiToken} />}
      </Sheet>
      <Sheet open={widgetOpen} onClose={() => setWidgetOpen(false)} title={L("iPhone widgets", "الـ widgets على الآيفون")}>
        {widgetOpen && <WidgetSetup onKey={onKey} onNewKey={onCreateApiToken} />}
      </Sheet>
      <Sheet open={tapOpen} onClose={() => setTapOpen(false)} title={L("Add with a tap on the back", "سجّل بضغطة على ضهر الموبايل")}>
        {tapOpen && <BackTapSetup />}
      </Sheet>

      <Sheet open={currencyOpen} onClose={() => setCurrencyOpen(false)} title="Currency">
        <div className="flex flex-col gap-1">
          {CURRENCIES.map((c) => (
            <Row key={c} onClick={() => { onSetCurrency(c); setCurrencyOpen(false); }}
              left={<span className="text-[14px]">{c}</span>} right={state.meta.currency === c ? <Check size={16} color={t.green} /> : null} />
          ))}
        </div>
      </Sheet>

      <Sheet open={catOpen} onClose={() => setCatOpen(false)} title="Categories">
        <CategoriesManager state={state} onAddCategory={onAddCategory} onRenameCategory={onRenameCategory} onDeleteCategory={onDeleteCategory} onSetCategoryParent={onSetCategoryParent} onSetCategoryExcluded={onSetCategoryExcluded} />
      </Sheet>

      <ConfirmDialog open={confirmClear} title="Clear all data?" message="This permanently removes every account, transaction, budget, and goal. This can't be undone."
        onCancel={() => setConfirmClear(false)} onConfirm={() => { setConfirmClear(false); onClearAll(); }} confirmLabel="Clear everything" />
      <ConfirmDialog open={confirmDemo} title="Load sample data?" message="This replaces your current data with realistic sample data so you can explore the app." danger={false} confirmLabel="Load sample data"
        onCancel={() => setConfirmDemo(false)} onConfirm={() => { setConfirmDemo(false); onResetDemo(); }} />
      <ConfirmDialog open={confirmSignOut} title="Sign out?" message="You'll need your email and password to sign back in." danger={false} confirmLabel="Sign out"
        onCancel={() => setConfirmSignOut(false)} onConfirm={() => { setConfirmSignOut(false); onSignOut(); }} />
  </>;
  const kinds = KINDS.filter((k) => wants(state.meta.extras, k.id)).length, cats = state.categories.length, accs = state.accounts.filter((x) => x.status === "active").length, ico = (I, bad) => <I size={18} color={bad ? t.red : undefined} strokeWidth={1.6} />;
  const lang = appearance?.lang === "ar" ? "ar" : "en", flip = (on, set, label) => <Switch on={on} onChange={set} label={label} />;
  if (t.lux) {
    const langs = <span data-no-tr className="shrink-0 flex" style={{ borderRadius: 12, padding: 3, background: t.bgAlt }}>{[["en", "English"], ["ar", "العربية"]].map(([k, l]) => <button key={k} onClick={() => onSetAppearance({ lang: k })} aria-pressed={lang === k} style={{ minHeight: 34, padding: "0 12px", borderRadius: 9, fontSize: 13.5, background: lang === k ? t.card : "transparent", color: lang === k ? t.text : t.textSoft, fontWeight: lang === k ? 500 : 400 }}>{l}</button>)}</span>;
    const groups = [
      { id: "look", name: L("Look and language", "الشكل واللغة"), ask: L("What does it look like?", "شكله إيه؟"), answer: themeOf(appearance).label, sub: `${lang === "ar" ? "العربية" : "English"}${L(", ", "، ")}${state.meta.currency}`, look: "iris", seal: "rosette", total: null, rows: [
        { id: "lang", icon: ico(Languages), title: L("Language", "اللغة"), right: langs },
        { id: "theme", icon: ico(Palette), title: L("Theme and font", "الثيم والخط"), sub: (FONTS.find((f) => f.id === appearance?.font) || FONTS[0]).label, on: () => setLookOpen(true) },
        { id: "dark", icon: ico(Moon), title: L("Dark mode", "الوضع الليلي"), right: flip(darkMode, setDarkMode, L("Dark mode", "الوضع الليلي")) },
        { id: "cur", icon: ico(Coins), title: L("Main currency", "العملة الأساسية"), value: state.meta.currency, on: () => setCurrencyOpen(true) }] },
      { id: "notif", name: L("Notifications", "الإشعارات"), ask: L("What reaches me?", "إيه اللي بيوصلني؟"), answer: pushEnabled ? L(`${kinds} of ${KINDS.length}`, `${kinds} من ${KINDS.length}`) : L("Off", "مقفولة"), sub: pushEnabled ? L(`On, ${kinds} of ${KINDS.length} kinds`, `شغالة، ${count(kinds, "", W.kind)} من ${KINDS.length}`) : L("Off on this phone", "مقفولة على الموبايل ده"), look: "peach", seal: "waves", total: null, rows: [
        pushSupported() && { id: "push", icon: ico(Bell), title: L("On this phone", "على الموبايل ده"), right: flip(pushEnabled, setPushEnabled, L("On this phone", "على الموبايل ده")) },
        ...(pushEnabled || !pushSupported() ? KINDS.map((k) => ({ id: k.id, icon: <span />, title: L(...k.name), right: flip(wants(state.meta.extras, k.id), (on) => onNotify(k.id, on), L(...k.name)) })) : []),
        { id: "mail", icon: ico(Mail), title: L("Reminders by email", "تذكير بالإيميل"), right: flip(remindersEnabled, setRemindersEnabled, L("Reminders by email", "تذكير بالإيميل")) }].filter(Boolean) },
      { id: "fast", name: L("Adding faster", "تسجيل أسرع"), ask: L("How can I add faster?", "أسجّل أسرع إزاي؟"), answer: L("4 ways", "4 طرق"), sub: L("From outside the app", "من بره التطبيق"), look: "sage", seal: "arches", total: null, rows: [
        { id: "wid", icon: ico(Smartphone), title: L("iPhone widgets", "الـ widgets على الآيفون"), on: () => setWidgetOpen(true) },
        { id: "quick", icon: ico(Zap), title: L("Add without opening the app", "سجّل من غير ما تفتح التطبيق"), on: () => setQuickOpen(true) },
        { id: "tap", icon: ico(Plus), title: L("A tap on the back", "ضغطة على ضهر الموبايل"), on: () => setTapOpen(true) },
        { id: "bank", icon: ico(MessageSquareText), title: L("Bank messages", "رسايل البنك"), on: onBank }] },
      { id: "sort", name: L("Accounts and categories", "الحسابات والفئات"), ask: L("What do I keep in order?", "إيه اللي بنظّمه؟"), answer: count(cats, "category", W.category), sub: `${count(accs, "account", W.account)}${L(", ", "، ")}${count(cats, "category", W.category)}`, look: "sand", seal: "bank", total: null, rows: [
        { id: "cats", icon: ico(Tag), title: L("Categories", "الفئات"), value: String(cats), on: () => setCatOpen(true) },
        { id: "accs", icon: ico(Wallet), title: L("Accounts", "الحسابات"), value: String(accs), on: onManageAccounts },
        shareSection && { id: "share", icon: ico(Users), title: L("Share an account", "شارك حساب"), on: () => setShareOpen(true) },
        { id: "import", icon: ico(FileUp), title: L("Add from a statement", "ضيف من كشف حساب"), on: () => onTool("import") },
        { id: "pay", icon: ico(ListChecks), title: L("Expected salary, payday plan", "المرتب المتوقع وخطة القبض"), right: flip(expectSalary, setExpectSalary, L("Expected salary", "المرتب المتوقع")) }].filter(Boolean) },
      faceIdSupported() && { id: "safe", name: L("Lock", "القفل"), ask: L("Who can open it?", "مين يقدر يفتحه؟"), answer: faceIdEnabled ? L("Only your face", "وشّك بس") : L("Anyone with your phone", "أي حد معاه موبايلك"), sub: faceIdEnabled ? L("Face ID is on", "Face ID شغال") : L("Face ID is off", "Face ID مقفول"), look: "rose", seal: "house", total: null, rows: [
        { id: "face", icon: ico(ScanFace), title: L("Face ID to open the app", "افتح التطبيق بـ Face ID"), right: flip(faceIdEnabled, setFaceIdEnabled, "Face ID") }], note: L("It locks this phone only.", "بيقفل الموبايل ده بس.") },
      { id: "data", name: L("Your data", "بياناتك"), ask: L("Where is my data?", "بياناتي فين؟"), answer: L("In your account", "على حسابك"), sub: L("A copy, bringing one back, clearing", "نسخة، ترجيعها، ومسح"), look: "blue", seal: "moire", total: null, rows: [
        { id: "out", icon: ico(FileDown), title: L("Save a copy", "احفظ نسخة"), on: onExport }, { id: "in", icon: ico(RotateCcw), title: L("Bring a copy back", "رجّع نسخة"), on: () => fileRef.current?.click() },
        { id: "clear", icon: ico(Trash2, true), tone: "bad", title: L("Clear everything", "امسح كل حاجة"), on: () => setConfirmClear(true) }] },
    ].filter(Boolean);
    const p = { id: "settings", look: "sky", seal: "mark", name: L("Settings", "الإعدادات"), ask: L("Settings", "الإعدادات"), text: "Mega Ledger", sub: userEmail, groups, more: [{ id: "tour", label: L("Take the app tour again", "جولة في التطبيق"), on: onReplayTour }, { id: "bye", label: L("Sign out", "تسجيل خروج"), on: () => setConfirmSignOut(true) }] }, g = group && groups.find((x) => x.id === group);
    return <>{g ? <GroupPage g={g} /> : <PlaceView p={p} onOpen={onGroup} />}{pops}
      <Sheet open={shareOpen} onClose={() => setShareOpen(false)} title={L("Share an account", "شارك حساب")}>{shareOpen && shareSection}</Sheet>
      <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} /></>;
  }
  return (
    <Screen><div className="l-settings">
      <div className="l-head px-4 pt-6"><div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Settings</div></div>

      <SectionTitle>Preferences</SectionTitle>
      <div className="px-4"><Card>
        <Row left={<div className="flex items-center gap-2.5"><Languages size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{appearance?.lang === "ar" ? "اللغة" : "Language"}</span></div>}
          right={
            <div className="flex rounded-xl p-[3px] gap-[3px] shrink-0" style={{ background: t.bgAlt }} data-no-tr>
              {[["en", "English"], ["ar", "العربية"]].map(([k, l]) => {
                const on = (appearance?.lang === "ar" ? "ar" : "en") === k;
                return <button key={k} onClick={() => onSetAppearance({ lang: k })} className="px-3 py-1.5 rounded-[9px] text-[13px] font-semibold" style={{ background: on ? t.card : "transparent", color: on ? t.text : t.textSoft, boxShadow: on ? "0 1px 3px rgba(0,0,0,.12)" : "none" }}>{l}</button>;
              })}
            </div>
          } />
        <Row onClick={() => setLookOpen(true)} left={<div className="flex items-center gap-2.5"><Palette size={16} color={t.textSoft} /><span className="text-[14px]">Theme and font</span></div>}
          right={<div className="flex items-center gap-1.5" style={{ color: t.textSoft }}><span className="rounded-full" style={{ width: 12, height: 12, background: themeOf(appearance).swatch }} /><span className="text-[13px]">{(FONTS.find((f) => f.id === appearance?.font) || FONTS[0]).label}</span><ChevronRight size={15} /></div>} />
        <Row left={<span className="text-[14px]">Currency</span>} onClick={() => setCurrencyOpen(true)}
          right={<div className="flex items-center gap-1" style={{ color: t.textSoft }}><span className="text-[13px]">{state.meta.currency}</span><ChevronRight size={15} /></div>} />
        <Row left={<span className="text-[14px]">Dark mode</span>}
          right={
            <button onClick={() => setDarkMode(!darkMode)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: darkMode ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: darkMode ? 22 : 2 }} />
            </button>
          } />
        <Row noBorder left={<span className="text-[14px]">Expected salary and payday plan</span>}
          right={
            <button onClick={() => setExpectSalary(!expectSalary)} aria-pressed={expectSalary} aria-label="Expected salary and payday plan" className="w-11 h-6 rounded-full relative shrink-0" style={{ background: expectSalary ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: expectSalary ? 22 : 2 }} />
            </button>
          } />
      </Card></div>

      <SectionTitle>Notifications</SectionTitle>
      <div className="px-4"><Card>
        <Row left={<div className="flex items-center gap-2.5"><Mail size={16} color={t.textSoft} /><span className="text-[14px]">Email reminders</span></div>}
          right={
            <button onClick={() => setRemindersEnabled(!remindersEnabled)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: remindersEnabled ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: remindersEnabled ? 22 : 2 }} />
            </button>
          } />
        {pushSupported() && (
          <Row left={<div className="flex items-center gap-2.5"><Bell size={16} color={t.textSoft} /><span className="text-[14px]">Push notifications</span></div>}
            right={
              <button onClick={() => setPushEnabled(!pushEnabled)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: pushEnabled ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
                <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: pushEnabled ? 22 : 2 }} />
              </button>
            } />
        )}
        <Row noBorder onClick={() => setKindsOpen(true)} left={<div className="flex items-center gap-2.5"><ListChecks size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("What to notify me about", "إشعارات إيه اللي توصلني")}</span></div>}
          right={<div className="flex items-center gap-1" style={{ color: t.textSoft }} data-no-tr><span className="text-[13px]">{L(`${KINDS.filter((k) => wants(state.meta.extras, k.id)).length} of ${KINDS.length}`, `${KINDS.filter((k) => wants(state.meta.extras, k.id)).length} من ${KINDS.length}`)}</span><ChevronRight size={15} /></div>} />
      </Card></div>
      <div className="px-4 mt-2 text-[11px]" style={{ color: t.textFaint }}>
        A daily email before anything's due: 1 day ahead for monthly bills and installments, 3 days for quarterly and debts, a week for yearly.
        {pushSupported() && <span data-no-tr>{" "}{L("What comes as a notification is up to you, one by one.", "واللي يوصلك كإشعار تختاره بنفسك، واحد واحد.")}</span>}
      </div>

      {faceIdSupported() && (
        <>
          <SectionTitle>Security</SectionTitle>
          <div className="px-4"><Card>
            <Row noBorder left={<div className="flex items-center gap-2.5"><ScanFace size={16} color={t.textSoft} /><span className="text-[14px]">Face ID lock</span></div>}
              right={
                <button onClick={() => setFaceIdEnabled(!faceIdEnabled)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: faceIdEnabled ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
                  <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: faceIdEnabled ? 22 : 2 }} />
                </button>
              } />
          </Card></div>
          <div className="px-4 mt-2 text-[11px]" style={{ color: t.textFaint }}>
            Require Face ID to open the app. It locks this phone only: your account stays signed in.
          </div>
        </>
      )}

      <SectionTitle>Automation</SectionTitle>
      <div className="px-4"><Card>
        <Row onClick={onBank} left={<div className="flex items-center gap-2.5"><MessageSquareText size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("Bank messages", "رسايل البنك")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row onClick={() => setTapOpen(true)} left={<div className="flex items-center gap-2.5"><Plus size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("Add with a tap on the back", "سجّل بضغطة على ضهر الموبايل")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row onClick={() => setQuickOpen(true)} left={<div className="flex items-center gap-2.5"><Zap size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("Add without opening the app", "سجّل من غير ما تفتح التطبيق")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row onClick={() => setWidgetOpen(true)} left={<div className="flex items-center gap-2.5"><Smartphone size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("iPhone widgets", "الـ widgets على الآيفون")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row noBorder onClick={onReplayTour} left={<div className="flex items-center gap-2.5"><Compass size={16} color={t.textSoft} /><span className="text-[14px]">Take the app tour again</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
      </Card></div>
      {shareSection && <><SectionTitle>Share an account</SectionTitle><div className="px-4"><Card className="p-4">{shareSection}</Card></div></>}

      <div data-no-tr><SectionTitle>{L("Tools", "أدوات")}</SectionTitle></div>
      <div className="px-4" data-no-tr><Card>
        <Row onClick={() => onTool("match")} left={<div className="flex items-center gap-2.5"><ListChecks size={16} color={t.textSoft} /><span className="text-[14px]">{L("Match my balances", "طابق الأرصدة")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row noBorder onClick={() => onTool("import")} left={<div className="flex items-center gap-2.5"><FileUp size={16} color={t.textSoft} /><span className="text-[14px]">{L("Import a statement", "استيراد كشف حساب")}</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
      </Card></div>

      <SectionTitle>Manage</SectionTitle>
      <div className="px-4"><Card>
        <Row onClick={onManageAccounts} left={<div className="flex items-center gap-2.5"><Wallet size={16} color={t.textSoft} /><span className="text-[14px]">Accounts</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row noBorder onClick={() => setCatOpen(true)} left={<div className="flex items-center gap-2.5"><Tag size={16} color={t.textSoft} /><span className="text-[14px]">Categories</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
      </Card></div>

      <SectionTitle>Data</SectionTitle>
      <div className="px-4"><Card>
        <Row onClick={onExport} left={<div className="flex items-center gap-2.5"><FileDown size={16} color={t.textSoft} /><span className="text-[14px]">Export data (JSON)</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row onClick={() => fileRef.current?.click()} left={<div className="flex items-center gap-2.5"><FileUp size={16} color={t.textSoft} /><span className="text-[14px]">Import data</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row onClick={() => setConfirmDemo(true)} left={<div className="flex items-center gap-2.5"><RotateCcw size={16} color={t.textSoft} /><span className="text-[14px]">Load sample data</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row noBorder onClick={() => setConfirmClear(true)} left={<div className="flex items-center gap-2.5"><Trash2 size={16} color={t.red} /><span className="text-[14px]" style={{ color: t.red }}>Clear all data</span></div>} />
      </Card></div>
      <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />

      <SectionTitle>Account</SectionTitle>
      <div className="px-4"><Card>
        <Row noBorder left={<span className="text-[14px]" style={{ color: t.textSoft }}>{userEmail}</span>}
          right={<button onClick={() => setConfirmSignOut(true)} className="flex items-center gap-1.5 text-[13px] font-medium" style={{ color: t.red }}><LogOut size={14} /> Sign out</button>} />
      </Card></div>
      <div className="px-4 mt-3 text-[11px]" style={{ color: t.textFaint }}>
        Everything here is private to your account. Only the accounts you choose to share can be seen, and only by the person you share them with.
      </div>

      {pops}
    </div></Screen>
  );
}

/* Home card look: pick a family, then a colour set. */
function HomeCardPicker({ value, onPick }) {
  const t = useTheme();
  const cur = cardStyle(value);
  const [fam, setFam] = useState(cur.family);
  const tileBg = (st) => st.classic ? `linear-gradient(135deg,${st.swatch.join(",")})` : st.glass ? `linear-gradient(135deg,${st.blobs.join(",")})` : st.front;
  return (
    <div>
      <div className="mt-5 text-[13px] font-semibold">Home cards</div>
      <div className="flex gap-1.5 mt-2 flex-wrap">
        {CARD_FAMILIES.map((f) => (
          <button key={f.id} onClick={() => setFam(f.id)} className="px-3 py-1.5 rounded-full text-[12px] font-semibold"
            style={{ background: fam === f.id ? t.ink : "transparent", color: fam === f.id ? "#fff" : t.textSoft, border: `1px solid ${fam === f.id ? t.ink : t.line}` }}>{f.name}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        {CARD_STYLES.filter((st) => st.family === fam).map((st) => {
          const on = cur.id === st.id;
          return (
            <button key={st.id} onClick={() => onPick(st.id)} className="relative rounded-2xl overflow-hidden text-start"
              style={{ height: 70, background: tileBg(st), outline: on ? `2.5px solid ${t.ink}` : "none", outlineOffset: 2, border: st.border ? `1px solid ${st.border}` : "none" }}>
              {st.glass && <div className="absolute inset-2 rounded-xl" style={{ background: st.front, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", border: `1px solid ${st.border}` }} />}
              <div className="absolute bottom-2 start-3 text-[12px] font-semibold" style={{ color: st.text }}>{st.name}</div>
              <div className="absolute top-2 end-2 flex gap-1">{st.swatch.slice(0, 4).map((c, i) => <span key={i} className="rounded-full" style={{ width: 9, height: 9, background: c, border: "1px solid rgba(255,255,255,.4)" }} />)}</div>
              {on && <span className="absolute top-2 start-2 rounded-full flex items-center justify-center" style={{ width: 18, height: 18, background: t.ink }}><Check size={12} color="#fff" /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Your personal key, and a button that copies something made with it.
function useKey(onKey, onNewKey) {
  const t = useTheme(), [key, setKey] = useState(""), [done, setDone] = useState(false);
  useEffect(() => { onKey().then((k) => setKey(k || "")).catch(() => { /* offline */ }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const btn = (go, label) => <button onClick={go} className="px-4 rounded-full text-[13.5px] font-semibold active:opacity-70" style={{ minHeight: 40, background: t.ink, color: t.dark ? t.bg : "#fff" }}>{label}</button>;
  const copy = (make, label) => (key ? btn(async () => { try { await navigator.clipboard.writeText(make(key)); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* not allowed */ } }, done ? L("Copied", "اتنسخ") : label)
    : btn(async () => setKey((await onNewKey()) || ""), L("Make my key", "اعمل مفتاحي")));
  return copy;
}
const Bar = ({ children }) => <b style={{ fontWeight: 600 }}><bdi>{children}</bdi></b>;

/* The iPhone widgets run in Scriptable (free), with your personal key already in their script. */
function WidgetSetup({ onKey, onNewKey }) {
  const t = useTheme(), copy = useKey(onKey, onNewKey), soft = { color: t.textSoft, lineHeight: "21px" };
  return (
    <div className="pb-2" data-no-tr>
      <div className="text-[14px]" style={soft}>{L("Small shows what’s left for today, medium shows the payments coming up, and on the Lock Screen there’s a circle for the limit and a box for the next payment. They update by themselves.", "الصغير فيه باقي كام النهارده، والمتوسط فيه الدفعات الجاية، وعلى شاشة القفل دايرة لليميت ومربع للدفعة الجاية. وبيتحدّثوا لوحدهم.")}</div>
      <Step n="1">{L(<>Install <Bar>Scriptable</Bar> from the App Store. It’s free.</>, <>نزّل <Bar>Scriptable</Bar> من الـ App Store، وهو مجاني.</>)}</Step>
      <Step n="2">{L("Copy the script.", "انسخ السكريبت.")}<div className="mt-2">{copy((k) => scriptableCode(`${window.location.origin}/api/widget`, k), L("Copy the script", "انسخ السكريبت"))}</div></Step>
      <Step n="3">{L(<>In Scriptable tap <Bar>+</Bar>, paste it, tap the name on top and call it <Bar>Mega Ledger</Bar>. If you had an older one, paste over it.</>, <>في Scriptable اضغط <Bar>+</Bar> والصقه، واضغط الاسم اللي فوق وسمّيه <Bar>Mega Ledger</Bar>. لو عندك واحد قديم، الصق مكانه.</>)}</Step>
      <Step n="4">{L(<>Hold your Home Screen, <Bar>Edit</Bar>, <Bar>Add Widget</Bar>, <Bar>Scriptable</Bar>, and pick small or medium. Then hold the widget, <Bar>Edit Widget</Bar>, and choose <Bar>Mega Ledger</Bar> as its script.</>, <>اضغط مطوّل على الشاشة الرئيسية، <Bar>Edit</Bar>، <Bar>Add Widget</Bar>، <Bar>Scriptable</Bar>، واختار الصغير أو المتوسط. بعدها اضغط مطوّل عليه، <Bar>Edit Widget</Bar>، واختار <Bar>Mega Ledger</Bar> في الـ Script.</>)}</Step>
      <Step n="5">{L(<>For the Lock Screen: hold it, <Bar>Customize</Bar>, <Bar>Lock Screen</Bar>, tap under the clock, <Bar>Scriptable</Bar>. Add the circle and the box, and tap each to choose <Bar>Mega Ledger</Bar>.</>, <>ولشاشة القفل: اضغط مطوّل عليها، <Bar>Customize</Bar>، <Bar>Lock Screen</Bar>، اضغط تحت الساعة، <Bar>Scriptable</Bar>. ضيف الدايرة والمربع، واضغط على كل واحد واختار <Bar>Mega Ledger</Bar>.</>)}</Step>
      <div className="mt-5 text-[13px]" style={soft}>{L("Your personal key is inside the script, so don’t share it. The Lock Screen ones show amounts to anyone who sees your phone.", "مفتاحك الشخصي جوه السكريبت، فماتبعتوش لحد. وبتوع شاشة القفل بيبيّنوا مبالغ لأي حد يشوف موبايلك.")}</div>
    </div>
  );
}

/* A shortcut that asks what you spent and sends it: "taxi 25, lunch 40". */
function QuickSetup({ onKey, onNewKey }) {
  const t = useTheme(), copy = useKey(onKey, onNewKey), soft = { color: t.textSoft, lineHeight: "21px" };
  return (
    <div className="pb-2" data-no-tr>
      <div className="text-[14px]" style={soft}>{L("Tap it, write “taxi 25, lunch 40”, and it’s saved. A notification tells you how, and a tap on it lets you change it.", "تضغط عليه، تكتب “تاكسي 25، غدا 40”، ويتسجل. وهيجيلك إشعار باللي اتسجل، والضغطة عليه تعدّله.")}</div>
      <Step n="1">{L(<>Open <Bar>Shortcuts</Bar> and tap <Bar>+</Bar>. Add the action <Bar>Ask for Input</Bar>. If you’d rather speak, add <Bar>Dictate Text</Bar> instead.</>, <>افتح <Bar>Shortcuts</Bar> (الاختصارات) واضغط <Bar>+</Bar>. ضيف أمر <Bar>Ask for Input</Bar>. ولو عايز تتكلم بدل ما تكتب، ضيف <Bar>Dictate Text</Bar>.</>)}</Step>
      <Step n="2">{L(<>Add the action <Bar>Get Contents of URL</Bar> and paste your address in it.</>, <>ضيف أمر <Bar>Get Contents of URL</Bar> والصق فيه عنوانك.</>)}<div className="mt-2">{copy((k) => `${window.location.origin}/api/quick-add?key=${k}`, L("Copy my address", "انسخ عنواني"))}</div></Step>
      <Step n="3">{L(<>Tap the small arrow next to it. <Bar>Method</Bar>: <Bar>POST</Bar>. <Bar>Request Body</Bar>: <Bar>JSON</Bar>.</>, <>اضغط السهم الصغير جنبه. <Bar>Method</Bar>: <Bar>POST</Bar>. <Bar>Request Body</Bar>: <Bar>JSON</Bar>.</>)}</Step>
      <Step n="4">{L(<>Tap <Bar>Add new field</Bar>, then <Bar>Text</Bar>. Its key is <Bar>say</Bar>, and its value is what you typed: pick <Bar>Ask for Input</Bar> (or <Bar>Dictated Text</Bar>) from the row above the keyboard.</>, <>اضغط <Bar>Add new field</Bar> وبعدها <Bar>Text</Bar>. في الـ Key اكتب <Bar>say</Bar>، وفي القيمة اختار <Bar>Ask for Input</Bar> (أو <Bar>Dictated Text</Bar>) من الصف اللي فوق الكيبورد.</>)}</Step>
      <Step n="5">{L(<>Name it <Bar>Quick add</Bar>, then put it on your Home Screen from its menu: <Bar>Add to Home Screen</Bar>. It also works from the Back Tap, the Action button, and “Siri, Quick add”.</>, <>سمّيه <Bar>Quick add</Bar>، ومن قايمته اختار <Bar>Add to Home Screen</Bar>. وينفع كمان مع ضغطة ضهر الموبايل، وزرار الـ Action، و“Siri, Quick add”.</>)}</Step>
      <div className="mt-5 text-[13px]" style={soft}>{L("Your personal key is inside the address, so don’t share the shortcut.", "مفتاحك الشخصي جوه العنوان، فماتشاركش الاختصار مع حد.")}</div>
    </div>
  );
}
