import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONTS, NUMBER_STYLES, THEMES, ensureFontLoaded, themeOf } from "../lib/appearance";
import { CARDS, cardLook, sceneLooks } from "../lib/scenes";
import { CARD_LOOKS, POT_LOOKS } from "../lib/pots";
import { L } from "../lib/i18n";
import { DRAWINGS, Drawing } from "./Backdrop";
import { Num, Seal, skinOf } from "./Wallet";
import { Switch } from "../places/Statement";

/* How the app looks: what's behind it, what's drawn there, how its cards are made, and its letters.
   A pick changes everything at once; the small page on top shows it while this sheet is open. */
const Tick = ({ on }) => on ? <span className="absolute flex items-center justify-center rounded-full" style={{ insetInlineEnd: 7, top: 7, width: 22, height: 22, background: "#fff", boxShadow: "0 1px 4px rgba(0,0,0,.25)" }}><Check size={13} color="#17232B" style={{ strokeWidth: 2.6 }} /></span> : null;
export const Tile = ({ on, onPick, name, children, h = 84 }) => {
  const t = useTheme();
  return <button onClick={onPick} aria-pressed={on} className="block w-full min-w-0 text-center active:opacity-70"><span className="block relative overflow-hidden" style={{ height: h, borderRadius: 16, boxShadow: on ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.ink}` : `inset 0 0 0 1px ${t.line}` }}>{children}<Tick on={on} /></span><span className="block truncate" style={{ fontSize: 13, lineHeight: "18px", marginTop: 8, color: on ? t.text : t.textSoft, fontWeight: on ? 500 : 400 }}>{name}</span></button>;
};
const gradient = (sky) => `linear-gradient(170deg, ${sky.join(", ")})`;

// A background in small, with its drawing (the paper one has its lines).
export const sceneTile = (s) => <><span className="absolute inset-0" style={{ background: s.sky ? gradient(s.sky) : s.light.bg }} />{s.sky ? <span className="absolute inset-0"><Drawing id={s.drawing} color={s.forceDark ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.62)"} weight={3} box="60 260 270 300" /></span> : <span className="absolute" style={{ inset: "18px 14px", background: `repeating-linear-gradient(${s.light.lineStrong} 0 1px, transparent 1px 12px)` }} />}</>;

/* A page in small: the scene, its drawing, two cards one behind the other, and a line on a sheet. */
function Preview() {
  const t = useTheme(), face = (look, name, sum, seal, style) => { const c = CARD_LOOKS[look]; return <div className="absolute" style={{ ...skinOf(c, { lift: true, cut: "34px" }), ...style, padding: "9px 14px" }}><div className="flex justify-between" style={{ fontSize: 13.5, fontWeight: 500 }}><span>{name}</span>{!seal && <Num>{sum}</Num>}</div>{seal && <><div style={{ fontFamily: "var(--ml-font-num)", fontWeight: "var(--ml-num-weight)", fontSize: 27, lineHeight: "36px", letterSpacing: -0.8, marginTop: 3 }}><Num>{sum}</Num></div><span className="absolute" style={{ insetInlineEnd: 13, top: 10 }}><Seal kind={seal} color="var(--c-line)" size={62} /></span></>}</div>; };
  return (
    <div className="relative overflow-hidden" data-no-tr aria-hidden="true" style={{ height: 196, borderRadius: 20, background: t.sky || t.bg, border: `1px solid ${t.line}` }}>
      {t.mist && <span className="absolute inset-0"><Drawing id={t.drawing} color={t.web} weight={1.3} box="0 190 390 200" /></span>}
      {face("peach", L("This month", "الشهر ده"), "40,616", null, { insetInline: 16, top: 14, height: 90 })}
      {face("teal", L("My money", "فلوسي"), "3,411,721", "moire", { insetInline: 16, top: 50, height: 82 })}
      <div className="absolute flex items-center" style={{ insetInline: 16, bottom: 12, height: 42, gap: 9, padding: t.mist ? "0 14px" : 0, fontSize: 13.5, borderRadius: "calc(var(--ml-r) * .7)", background: t.mist ? t.glass : "transparent", border: t.mist ? `1px solid ${t.glassEdge}` : 0, borderTop: t.mist ? undefined : `1px solid ${t.lineStrong}`, color: t.text }}><span className="rounded-full" style={{ width: 8, height: 8, background: POT_LOOKS.sky.line }} />{L("To spend", "في إيدك")}<span className="flex-1" style={{ borderBottom: `1px dotted ${t.lineStrong}`, transform: "translateY(5px)" }} /><Num>260,634</Num></div>
    </div>);
}

export default function LookPicker({ appearance, onSet, darkMode, setDarkMode, oldCards, start = "scene" }) {
  const t = useTheme(), a = appearance || {}, now = themeOf(a), [tab, setTab] = useState(start), [old, setOld] = useState(!now.lux), card = a.card || "soft", name = (x) => (x.name ? L(...x.name) : x.label);
  useState(() => { FONTS.forEach(ensureFontLoaded); return 0; });
  const looks = now.vivid ? sceneLooks(now, darkMode) : POT_LOOKS, scenes = THEMES.filter((x) => x.lux), sky = now.sky && !darkMode ? now.sky : null;
  return (
    <div className="pb-3" data-no-tr>
      <div className="sticky z-10" style={{ top: -16, margin: "-4px -4px 0", padding: "4px 4px 12px", background: t.bg }}><Preview /></div>
      <div className="flex" role="tablist" style={{ gap: 2, borderBottom: `1px solid ${t.line}` }}>{[["scene", L("Background", "الخلفية")], ["drawing", L("Drawing", "الرسمة")], ["card", L("Cards", "الكروت")], ["font", L("Letters", "الخط")]].map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className="flex-1 relative active:opacity-60" style={{ minHeight: 46, fontSize: 14.5, color: tab === id ? t.text : t.textSoft, fontWeight: tab === id ? 500 : 400 }}>{l}{tab === id && <span className="absolute" style={{ insetInline: "18%", bottom: -1, height: 2, background: t.text }} />}</button>)}</div>
      <div style={{ minHeight: 330, paddingTop: 18 }}>
        {tab === "scene" && <>
          <div className="grid grid-cols-4" style={{ gap: "16px 11px" }}>{scenes.map((s) => <Tile key={s.id} on={now.id === s.id} onPick={() => onSet({ theme: s.id, drawing: null })} name={name(s)}>{sceneTile(s)}</Tile>)}</div>
          <div className="flex items-center justify-between" style={{ minHeight: 52, marginTop: 14, borderTop: `1px solid ${t.line}`, fontSize: 15 }}><span>{now.forceDark ? L("This one is always dark", "دي غامقة على طول") : L("Dark mode", "الوضع الليلي")}</span>{!now.forceDark && <Switch on={darkMode} onChange={setDarkMode} label={L("Dark mode", "الوضع الليلي")} />}</div>
          <button onClick={() => setOld(!old)} aria-expanded={old} className="w-full flex items-center justify-between active:opacity-60" style={{ minHeight: 48, borderTop: `1px solid ${t.line}`, fontSize: 14.5, color: t.textSoft }}>{L("The older look", "الشكل القديم")}<ChevronDown size={17} style={{ transform: old ? "rotate(180deg)" : "none", transition: "transform .2s" }} /></button>
          {old && <div className="grid grid-cols-4" style={{ gap: "14px 11px", paddingBottom: 8 }}>{THEMES.filter((x) => !x.lux).map((s) => <Tile key={s.id} h={52} on={now.id === s.id} onPick={() => onSet({ theme: s.id })} name={s.label}><span className="absolute inset-0" style={{ background: s.swatch }} /></Tile>)}</div>}
        </>}
        {tab === "drawing" && (now.mist
          ? <div className="grid grid-cols-3" style={{ gap: "16px 11px" }}>{DRAWINGS.map(([id, n]) => <Tile key={id} h={104} on={t.drawing === id} onPick={() => onSet({ drawing: id })} name={L(...n)}><span className="absolute inset-0" style={{ background: sky ? gradient(sky) : t.sky }} /><span className="absolute inset-0"><Drawing id={id} color={t.dark ? "rgba(255,255,255,.34)" : "rgba(255,255,255,.72)"} weight={2.1} box="30 150 300 290" /></span></Tile>)}</div>
          : <div style={{ fontSize: 15, lineHeight: "24px", color: t.textSoft, padding: "8px 0" }}>{L("Paper stays plain. Pick another background and its drawings show here.", "الورق بيفضل سادة. اختار خلفية تانية والرسومات بتاعتها هتظهر هنا.")}</div>)}
        {tab === "card" && !now.lux && oldCards}
        {tab === "card" && now.lux && <div className="grid grid-cols-2" style={{ gap: "18px 13px" }}>{CARDS.map(([id, n], i) => { const look = ["teal", "sky", "iris", "sage", "sand", "rose"][i], c = { ...cardLook(id, looks[look].h ? looks[look] : { ...looks[look], h: 200 }, darkMode), kind: id }, on = card === id; return (
          <button key={id} onClick={() => onSet({ card: id })} aria-pressed={on} className="block text-center active:opacity-70"><span className="block relative text-start" style={{ height: 96, padding: "12px 14px", ...skinOf(c, { cut: "52px" }) }}><span className="block" style={{ fontSize: 12.5, fontWeight: 500 }}>{L("My money", "فلوسي")}</span><span className="block absolute" style={{ insetInlineStart: 14, bottom: 9, fontFamily: "var(--ml-font-num)", fontWeight: "var(--ml-num-weight)", fontSize: 21, letterSpacing: -0.5 }}><Num>341,720</Num></span><span className="absolute" style={{ insetInlineEnd: 11, top: 10 }}><Seal kind="rosette" color="var(--c-line)" size={42} /></span></span>
            <span className="flex items-center justify-center" style={{ gap: 6, fontSize: 13.5, lineHeight: "18px", marginTop: 9, color: on ? t.text : t.textSoft, fontWeight: on ? 500 : 400 }}>{on && <Check size={14} style={{ strokeWidth: 2.4 }} />}{L(...n)}</span></button>); })}</div>}
        {tab === "font" && <>
          <div className="grid grid-cols-3" style={{ gap: 10 }}>{FONTS.map((f) => { const on = (a.font || "classic") === f.id; return <button key={f.id} onClick={() => onSet({ font: f.id })} aria-pressed={on} className="text-center active:opacity-70" style={{ padding: "12px 4px 10px", borderRadius: 14, border: `1.5px solid ${on ? t.ink : t.line}`, fontFamily: `${f.family}, 'IBM Plex Sans Arabic', sans-serif` }}><span className="block" style={{ fontSize: 16 }}>أحمد 123</span><span className="block" style={{ fontSize: 12.5, marginTop: 3, color: t.textSoft }}>{f.label}</span></button>; })}</div>
          <div style={{ fontSize: 14, color: t.textSoft, margin: "20px 0 9px" }}>{L("Big figures", "الأرقام الكبيرة")}</div>
          <div className="grid grid-cols-2" style={{ gap: 10 }}>{NUMBER_STYLES.map((n) => { const on = (a.numbers || "same") === n.id; return <button key={n.id} onClick={() => onSet({ numbers: n.id })} aria-pressed={on} className="text-center active:opacity-70" style={{ padding: "11px 4px 10px", borderRadius: 14, border: `1.5px solid ${on ? t.ink : t.line}` }}><span className="block" style={{ fontFamily: n.id === "serif" ? "'Instrument Serif', serif" : "var(--ml-font)", fontWeight: n.id === "serif" ? 400 : t.lux ? 300 : 700, fontSize: 25 }}>4,039</span><span className="block" style={{ fontSize: 12.5, color: t.textSoft }}>{n.id === "serif" ? L("With serifs", "كلاسيك") : L("Like the text", "زي الكلام")}</span></button>; })}</div></>}
      </div>
    </div>);
}
