import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { Tile, sceneTile } from "../components/LookPicker";
import { Seal, skin } from "../components/Wallet";
import { THEMES, themeOf } from "../lib/appearance";
import { CURRENCIES } from "../lib/constants";
import { L, isAr } from "../lib/i18n";
import { Main, Page, Quiet } from "./Page";

/* The first thing a new account shows: the language, the main currency and the look, all on one page
   that changes as you pick. Then the tour, or straight in. */
const NAMES = { EGP: ["Egyptian pound", "جنيه مصري"], SAR: ["Saudi riyal", "ريال سعودي"], USD: ["US dollar", "دولار"], EUR: ["Euro", "يورو"], GBP: ["British pound", "جنيه إسترليني"], AED: ["UAE dirham", "درهم إماراتي"], KWD: ["Kuwaiti dinar", "دينار كويتي"] };

export default function Welcome({ appearance, onSet, currency, onStart }) {
  const t = useTheme(), [cur, setCur] = useState(currency), [busy, setBusy] = useState(false), row = useRef(null), now = themeOf(appearance), lang = isAr() ? "ar" : "en";
  useEffect(() => { // it opens in the phone's language
    if (!appearance.lang && /^ar\b/i.test(navigator.language || "")) onSet({ lang: "ar" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { row.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" }); }, [lang]);
  const go = async (tour) => { setBusy(true); await onStart({ tour, currency: cur }); setBusy(false); };
  const line = (label, field, i) => <div className="flex items-center justify-between" style={{ minHeight: 56, gap: 16, borderTop: i ? `1px solid ${t.line}` : "none", fontSize: 15.5 }}><span className="shrink-0">{label}</span>{field}</div>;
  return (
    <Page>
      <div className="relative" aria-hidden="true" style={{ height: 172, marginTop: -28 }}>{[["teal", "moire", L("My money", "فلوسي")], ["peach", "sun", L("This month", "الشهر ده")], ["sky", "bank", L("To spend", "في إيدك")]].map(([look, seal, name], i) => (
        <div key={look} className="absolute inset-x-0" style={{ ...skin(look, { lift: true, cut: "60px" }), top: i * 38, height: i === 2 ? 96 : 60, padding: "10px 18px" }}>
          <span className="font-semibold" style={{ fontSize: 15 }}>{name}</span>{i === 2 && <span className="absolute" style={{ insetInlineEnd: 14, top: 12 }}><Seal kind={seal} color="var(--c-line)" size={72} /></span>}
        </div>))}</div>
      <h1 id="tour-title" style={{ fontSize: 28, lineHeight: "38px", letterSpacing: isAr() ? 0 : -0.6, fontWeight: 400, marginTop: 24 }}>{L("Welcome to Mega Ledger", "أهلًا بيك في Mega Ledger")}</h1>
      <p style={{ fontSize: 15, lineHeight: "24px", color: t.textSoft, marginTop: 4 }}>{L("Set it up your way. You can change all of this later, in Settings.", "ظبّطه على مزاجك. وكل ده تقدر تغيّره بعدين من الإعدادات.")}</p>

      <div className="l-card" style={{ marginTop: 18, background: t.card, padding: t.lux ? undefined : "0 16px" }}>
        {line(L("Language", "اللغة"), <span className="shrink-0 flex" style={{ borderRadius: 12, padding: 3, background: t.bgAlt }}>{[["en", "English"], ["ar", "العربية"]].map(([k, l]) => <button key={k} onClick={() => onSet({ lang: k })} aria-pressed={lang === k} style={{ minHeight: 38, padding: "0 14px", borderRadius: 9, fontSize: 14, background: lang === k ? t.card : "transparent", color: lang === k ? t.text : t.textSoft, fontWeight: lang === k ? 500 : 400 }}>{l}</button>)}</span>, 0)}
        {line(L("Main currency", "العملة الأساسية"), <span className="relative flex items-center min-w-0"><select value={cur} onChange={(e) => setCur(e.target.value)} aria-label={L("Main currency", "العملة الأساسية")} className="appearance-none bg-transparent outline-none text-end truncate" style={{ height: 48, fontSize: 15.5, color: t.blue, paddingInlineEnd: 22, border: 0 }}>{CURRENCIES.map((c) => <option key={c} value={c}>{L(...NAMES[c])}</option>)}</select><ChevronDown size={16} color={t.blue} className="absolute pointer-events-none" style={{ insetInlineEnd: 0 }} /></span>, 1)}
      </div>

      <div ref={row} className="flex overflow-x-auto" role="group" aria-label={L("The look", "الشكل")} style={{ gap: 12, margin: "20px -20px 0", padding: "4px 20px 8px", scrollbarWidth: "none" }}>
        {THEMES.filter((x) => x.lux).map((s) => <div key={s.id} className="shrink-0" style={{ width: 74 }}><Tile on={now.id === s.id} onPick={() => onSet({ theme: s.id, drawing: null })} name={L(...s.name)}>{sceneTile(s)}</Tile></div>)}
      </div>

      <div style={{ marginTop: "auto", paddingTop: 18, opacity: busy ? 0.5 : 1, pointerEvents: busy ? "none" : "auto" }}>
        <Main on={() => go(true)}>{L("Take the tour, 5 minutes", "خد جولة، 5 دقايق")}</Main>
        <Quiet on={() => go(false)}>{L("I’ll look around myself", "هتفرّج لوحدي")}</Quiet>
      </div>
    </Page>);
}
