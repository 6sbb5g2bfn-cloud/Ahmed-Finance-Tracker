import { useState, useRef, useMemo } from "react";
import { Languages, ChevronRight, Wallet, Tag, FileDown, FileUp, RotateCcw, Trash2, Check, Pencil, Plus, LogOut, Mail, ScanFace, Bell, Palette, MessageSquareText, Compass, Copy, Smartphone } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, CURRENCIES } from "../lib/constants";
import { Screen, SectionTitle, Card, Row, Sheet, ConfirmDialog, SelectPills, TextInput, IconBadge, CategoryIcon } from "../components/ui";
import { plain } from "../components/Ledger";
import { faceIdSupported } from "../lib/webauthn";
import { pushSupported } from "../lib/push";
import { L } from "../lib/i18n";
import { FONTS, THEMES, NUMBER_STYLES, ensureFontLoaded, themeOf } from "../lib/appearance";
import { CARD_STYLES, CARD_FAMILIES, cardStyle } from "../lib/cardStyles";
import { scriptableCode } from "../lib/widget";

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

/* iPhone Shortcuts setup: a personal key + the steps to make an automation that
   sends each bank SMS to /api/quick-add, and a Back Tap shortcut for quick adds. */
function AutoLogSetup({ hasApiToken, onCreateApiToken }) {
  const t = useTheme();
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const url = `${origin}/api/quick-add`;
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 1500); } catch { /* ignore */ } };
  const make = async () => { setBusy(true); try { setToken(await onCreateApiToken()); } finally { setBusy(false); } };
  const Box = ({ label, value, what }) => (
    <div className="mt-2 rounded-xl p-3 flex items-center gap-2" style={{ background: t.bgAlt, border: `1px solid ${t.line}` }}>
      <div className="min-w-0 flex-1"><div className="text-[11px]" style={{ color: t.textSoft }}>{label}</div><div className="text-[12px] break-all" style={{ fontFamily: "ui-monospace, monospace" }}>{value}</div></div>
      <button onClick={() => copy(value, what)} className="p-2 rounded-lg shrink-0" aria-label={`Copy ${label}`}>{copied === what ? <Check size={15} color={t.green} /> : <Copy size={15} color={t.textSoft} />}</button>
    </div>
  );
  const Step = ({ n, children }) => (
    <div className="flex gap-3 mt-3"><span className="rounded-full flex items-center justify-center shrink-0 text-[12px] font-semibold" style={{ width: 22, height: 22, background: t.ink, color: t.bg }}>{n}</span><div className="text-[13px] leading-relaxed">{children}</div></div>
  );
  return (
    <div className="pb-2">
      <div className="text-[13px]" style={{ color: t.textSoft }}>When your bank texts you about a payment, your iPhone sends the message to Mega Ledger, which reads it and adds the transaction: amount, account and category.</div>
      <div className="mt-4 text-[13px] font-semibold">1. Your personal key</div>
      {token ? (
        <>
          <Box label="Key (copy it now, it won't show again)" value={token} what="key" />
          <Box label="Address" value={url} what="url" />
        </>
      ) : (
        <div className="mt-2">
          <button onClick={make} disabled={busy} className="w-full py-3 rounded-2xl text-[14px] font-medium" style={{ background: t.ink, color: t.bg }}>{busy ? "Making…" : hasApiToken ? "Make a new key (the old one stops working)" : "Make my key"}</button>
        </div>
      )}
      <div className="mt-5 text-[13px] font-semibold">2. The automation in the Shortcuts app</div>
      <Step n="1">Open <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Message</b>.</Step>
      <Step n="2"><b>Sender</b>: pick your bank (e.g. AlRajhiBank). <b>Message contains</b>: a word every payment SMS has, e.g. <b>SAR</b> or <b>مبلغ</b>. Choose <b>Run Immediately</b>.</Step>
      <Step n="3">Add the action <b>Get Contents of URL</b>: paste the address, <b>Method</b> POST, <b>Request Body</b> JSON with two text fields: <b>token</b> = your key, <b>text</b> = <i>Shortcut Input</i> (the message).</Step>
      <Step n="4">Optional: add <b>Get Dictionary Value</b> for <b>message</b> and <b>Show Notification</b> with it, so you see "Added 45 SAR · Coffee".</Step>
      <div className="mt-5 text-[13px] font-semibold">3. Back Tap for a quick add (optional)</div>
      <Step n="1">Make a shortcut with one action <b>Open URLs</b>: <span className="break-all">{origin}/?add=expense</span></Step>
      <Step n="2">iPhone <b>Settings → Accessibility → Touch → Back Tap → Double Tap</b> → pick that shortcut. Double-tap the back of your phone and the add screen opens.</Step>
      <div className="mt-4 text-[11px] flex items-start gap-1.5" style={{ color: t.textFaint }}><Smartphone size={13} className="shrink-0 mt-0.5" />Messages that aren't payments (codes, offers) are skipped. Anyone with your key can add transactions to your account, so keep it private, and make a new one if it leaks.</div>
    </div>
  );
}

export default function SettingsScreen({
  state, darkMode, setDarkMode, onSetCurrency, onAddCategory, onRenameCategory, onDeleteCategory, onSetCategoryParent, onSetCategoryExcluded,
  onExport, onImport, onResetDemo, onClearAll, onManageAccounts, userEmail, onSignOut,
  remindersEnabled, setRemindersEnabled,
  pushEnabled, setPushEnabled,
  faceIdEnabled, setFaceIdEnabled,
  hasApiToken, onCreateApiToken, onReplayTour,
  expectSalary, setExpectSalary, fridayLetter, setFridayLetter,
  appearance, onSetAppearance, shareSection,
}) {
  const t = useTheme();
  const [catOpen, setCatOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const fileRef = useRef(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);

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
        <Row noBorder left={<div className="flex items-center gap-2.5"><Mail size={16} color={t.textSoft} /><span className="text-[14px]" data-no-tr>{L("Friday letter", "جواب الجمعة")}</span></div>}
          right={
            <button onClick={() => setFridayLetter(!fridayLetter)} aria-pressed={fridayLetter} aria-label={L("Friday letter", "جواب الجمعة")} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: fridayLetter ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: fridayLetter ? 22 : 2 }} />
            </button>
          } />
      </Card></div>
      <div className="px-4 mt-2 text-[11px]" style={{ color: t.textFaint }}>
        A daily email before anything's due: 1 day ahead for monthly bills and installments, 3 days for quarterly and debts, a week for yearly.
        {pushSupported() && " Push notifications cover the same reminders, plus a nightly spending summary."}
        <span data-no-tr>{" "}{L("The Friday letter is a few lines about your week, every Friday morning.", "جواب الجمعة كام سطر عن أسبوعك، كل جمعة الصبح.")}</span>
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
        <Row onClick={() => setAutoOpen(true)} left={<div className="flex items-center gap-2.5"><MessageSquareText size={16} color={t.textSoft} /><span className="text-[14px]">Log bank SMS automatically</span></div>} right={<span className="flex items-center gap-1 text-[12px]" style={{ color: t.textSoft }}>{hasApiToken ? "On" : "Set up"}<ChevronRight size={15} color={t.textSoft} /></span>} />
        <Row onClick={() => setWidgetOpen(true)} left={<div className="flex items-center gap-2.5"><Smartphone size={16} color={t.textSoft} /><span className="text-[14px]">iPhone home-screen widget</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
        <Row noBorder onClick={onReplayTour} left={<div className="flex items-center gap-2.5"><Compass size={16} color={t.textSoft} /><span className="text-[14px]">Take the app tour again</span></div>} right={<ChevronRight size={15} color={t.textSoft} />} />
      </Card></div>
      <Sheet open={lookOpen} onClose={() => setLookOpen(false)} title="Theme and font">
        {lookOpen && <AppearancePicker appearance={appearance} onSet={onSetAppearance} darkMode={darkMode} setDarkMode={setDarkMode} />}
      </Sheet>
      <Sheet open={widgetOpen} onClose={() => setWidgetOpen(false)} title="iPhone home-screen widget">
        {widgetOpen && <WidgetSetup hasApiToken={hasApiToken} />}
      </Sheet>
      <Sheet open={autoOpen} onClose={() => setAutoOpen(false)} title="Log bank SMS automatically">
        {autoOpen && <AutoLogSetup hasApiToken={hasApiToken} onCreateApiToken={onCreateApiToken} />}
      </Sheet>

      {shareSection && <><SectionTitle>Share an account</SectionTitle><div className="px-4"><Card className="p-4">{shareSection}</Card></div></>}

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

/* The iPhone widget runs in Scriptable (free) with the same personal key as the SMS automation. */
function WidgetSetup({ hasApiToken }) {
  const t = useTheme();
  const [key, setKey] = useState("");
  const [copied, setCopied] = useState(false);
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}/api/widget`;
  const code = scriptableCode(url, key.trim());
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };
  const Step = ({ n, children }) => (
    <div className="flex gap-3 mt-3"><span className="rounded-full flex items-center justify-center shrink-0 text-[12px] font-semibold" style={{ width: 22, height: 22, background: t.ink, color: t.bg }}>{n}</span><div className="text-[13px] leading-relaxed">{children}</div></div>
  );
  return (
    <div className="pb-2">
      <div className="text-[13px]" style={{ color: t.textSoft }}>Shows what you can spend today, what's left of your limit and the next payments on your home screen. It updates every time you open Mega Ledger.</div>
      {!hasApiToken && <div className="mt-3 text-[12.5px] rounded-xl p-3" style={{ background: t.bgAlt }}>You need your personal key first: Settings → <b>Log bank SMS automatically</b> → Make my key.</div>}
      <Step n="1">Install <b>Scriptable</b> from the App Store (free).</Step>
      <Step n="2">Paste your personal key here (the same one the SMS shortcut uses):
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="your key" className="mt-2 w-full px-3 py-2.5 rounded-xl text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}`, fontFamily: "ui-monospace, monospace" }} />
      </Step>
      <Step n="3"><button onClick={copy} className="px-3 py-1.5 rounded-full text-[12.5px] font-semibold" style={{ background: t.ink, color: "#fff" }}>{copied ? "Copied ✓" : "Copy the widget script"}</button> then in Scriptable tap <b>+</b>, paste, and name it <b>Mega Ledger</b>.</Step>
      <Step n="4">Long-press your home screen → <b>+</b> → <b>Scriptable</b> → pick a size → tap the widget → Script: <b>Mega Ledger</b>.</Step>
      <div className="mt-4 text-[11px]" style={{ color: t.textFaint }}>Lost your key? Make a new one from the SMS setup, then paste it into both the SMS shortcut and here.</div>
    </div>
  );
}
