import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { addMonthsISO, thisMonthKey } from "../lib/utils";
import { categoryHue } from "../lib/categories";
import { POT_LOOKS } from "../lib/pots";
import { tiles } from "../lib/potmoves";
import { L, isAr } from "../lib/i18n";
import { CategoryIcon, Screen, Sheet as Popup } from "../components/ui";
import { Bar, Num, Seal, Two, cardBg, money } from "../components/Wallet";
import { Dot, IconBtn, Total } from "../components/Ledger";
import { Box } from "../screens/Hub";
import { billsPlace, fig, moneyPlace, monthName, spentPlace } from "./data";

/* TRIAL ONLY: six ways of laying out the same place. One stays once it's chosen. */
export function useIdea() {
  const [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); window.addEventListener("idea", f); return () => window.removeEventListener("idea", f); }, []);
  return Number(window.__idea || 1);
}
export const IDEAS = [[1, "سطور بتتفتح"], [2, "كروت جوه كروت"], [3, "سؤال وجواب"], [4, "مربعات"], [5, "كارت بتقلبه"], [6, "كشف حساب"]];
export const IdeaBar = () => <PickBar list={IDEAS} at={useIdea()} onPick={(n) => { window.__idea = n; window.dispatchEvent(new Event("idea")); window.scrollTo(0, 0); }} />;
export function PickBar({ list, at, onPick, all }) {
  const t = useTheme();
  return (
    <div className="fixed z-20 left-3 right-3" data-no-tr dir="rtl" style={{ bottom: "calc(max(10px, env(safe-area-inset-bottom) - 8px) + 76px)", maxWidth: 456, margin: "0 auto" }}>
      <div className="flex items-center" style={{ gap: 4, padding: 4, borderRadius: 22, background: t.ink, boxShadow: "0 10px 24px -12px rgba(10,25,40,.7)" }}>
        {list.map(([n, name, mark = n]) => { const on = n === at; return <button key={n} onClick={() => onPick(n)} aria-pressed={on} aria-label={name} className="l-keep flex items-center justify-center text-[14px]" style={{ flex: all ? "1 1 auto" : on ? "1 1 auto" : "0 0 42px", height: 38, borderRadius: 19, background: on ? "#fff" : "transparent", color: on ? t.ink : "rgba(255,255,255,.88)", fontWeight: on ? 600 : 400 }}>{on || all ? `${mark}. ${name}` : n}</button>; })}
      </div>
    </div>
  );
}

/* ---------- pieces every idea uses ---------- */
const EASE = "cubic-bezier(.2,.8,.2,1)";
const big = (size) => ({ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: size, letterSpacing: size > 24 ? -0.8 : -0.3 });
const total = (g) => (g.total == null ? null : `${g.plus ? "+" : ""}${money(g.total)}`);
const toneOf = (t, tone) => (tone === "neg" ? t.red : tone === "pos" ? t.green : t.text);

export function Switch({ on, onChange, label }) {
  const t = useTheme();
  return <button onClick={() => onChange(!on)} role="switch" aria-checked={on} aria-label={label} className="shrink-0 flex items-center" style={{ height: 44, paddingInlineStart: 4 }}><span dir="ltr" className="block rounded-full relative" style={{ width: 44, height: 26, background: on ? t.ink : t.lineStrong, transition: "background .2s" }}><span className="absolute rounded-full" style={{ top: 3, left: on ? 21 : 3, width: 20, height: 20, background: "#fff", transition: "left .2s" }} /></span></button>;
}
export function Fold({ open, children }) {
  return <div style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", transition: `grid-template-rows .32s ${EASE}` }}><div style={{ overflow: "hidden", minHeight: 0, visibility: open ? "visible" : "hidden", transition: "visibility .32s" }}>{children}</div></div>;
}
export const Mini = ({ g, size = 42 }) => <span className="shrink-0 rounded-full" style={{ background: cardBg(g.look) }}><Seal kind={g.seal} arg={g.sealArg} color={POT_LOOKS[g.look].line} size={size} /></span>;

function Line({ r, last, line, cats }) {
  const t = useTheme(), hue = r.cat && cats ? categoryHue(cats, r.id) : null;
  return (
    <div className="flex items-center gap-3" style={{ minHeight: r.sub || r.act ? 60 : 50, padding: r.right ? "4px 0" : "8px 0", borderBottom: last ? "none" : `1px solid ${line || t.line}` }}>
      <button onClick={r.on} disabled={!r.on} className="flex-1 min-w-0 flex items-center gap-3 text-start active:opacity-60">
        {hue && <span className="shrink-0" style={{ width: 22 }}><CategoryIcon category={r.cat} color={hue} size={19} /></span>}
        {r.icon && <span className="shrink-0" style={{ width: 22, color: line ? "inherit" : t.textSoft }}>{r.icon}</span>}
        <span className="flex-1 min-w-0">
          <span dir="auto" className="l-cut block truncate" style={{ fontSize: 15, lineHeight: "21px", color: r.tone === "bad" ? t.red : r.dim ? t.textSoft : t.text }}>{r.title}</span>
          {r.sub && <span className="block truncate" style={{ fontSize: 12.5, lineHeight: "18px", color: t.textSoft }}>{r.sub}</span>}
          {r.color && <span className="block" style={{ height: 3, marginTop: 5, borderRadius: 3, width: `${Math.max(2, r.share * 100)}%`, background: r.color }} />}
          {hue && <span className="block" style={{ height: 3, marginTop: 5, borderRadius: 3, width: `${Math.max(2, r.share * 100)}%`, background: hue }} />}
        </span>
        {!r.act && r.value != null && <Value r={r} />}
        {r.on && r.value == null && !r.right && !r.act && <ChevronRight size={17} color={t.textSoft} className="shrink-0" />}
      </button>
      {r.act && <span className="shrink-0 text-end"><Value r={r} />{<button onClick={r.act.on} className="block ms-auto text-[13px] active:opacity-60" style={{ color: t.lux ? t.blue : t.ink, padding: "5px 0 5px 14px", margin: "-1px 0 -5px" }}>{r.act.label}</button>}</span>}
      {r.right}
    </div>
  );
}
const Value = ({ r }) => { const t = useTheme(); return <span className="block shrink-0 text-end" style={{ fontSize: 15, lineHeight: "21px", fontWeight: 500, color: r.dim ? t.textSoft : toneOf(t, r.tone), textDecoration: r.dim ? "line-through" : "none" }}><Num>{r.value}</Num>{r.cur && <span style={{ fontSize: 12, fontWeight: 400, color: t.textSoft }}> {r.cur}</span>}</span>; };

export function Chart({ g }) {
  const t = useTheme(), k = POT_LOOKS[g.look], ref = useRef(null), [day, setDay] = useState(g.peak);
  if (g.chart === "days") {
    const n = g.bars.length, top = Math.max(1, ...g.bars.map((b) => b.v)), b = g.bars[day - 1] || g.bars[0], at = (e) => { const r = ref.current.getBoundingClientRect(); setDay(Math.max(1, Math.min(n, Math.floor(((e.clientX - r.left) / r.width) * n) + 1))); };
    return (
      <div style={{ padding: "14px 0 6px" }}>
        <div ref={ref} dir="ltr" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }} onPointerMove={(e) => e.buttons && at(e)} role="slider" tabIndex={0} aria-label={L("Day of the month", "يوم الشهر")} aria-valuemin={1} aria-valuemax={n} aria-valuenow={day} onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) setDay((x) => Math.max(1, Math.min(n, x + d))); }}
          className="flex items-end" style={{ height: 96, gap: 3, borderBottom: `1px solid ${t.lineStrong}`, touchAction: "pan-y", cursor: "pointer" }}>{g.bars.map((x) => <span key={x.d} className="flex-1 flex items-end" style={{ height: "100%", background: x.d === day ? `${k.line}2E` : "transparent", borderRadius: "3px 3px 0 0" }}><span className="block w-full" style={{ height: x.v > 0 ? Math.max(2, (x.v / top) * 92) : 0, background: x.d === day ? k.ink : k.line, borderRadius: "2px 2px 0 0" }} /></span>)}</div>
        <div className="flex justify-between" dir="ltr" style={{ fontSize: 12, lineHeight: "20px", color: t.textSoft }}><span>1</span><span>{Math.ceil(n / 2)}</span><span>{n}</span></div>
        <div className="flex items-baseline justify-between" style={{ marginTop: 8, paddingBottom: 5, borderBottom: `1px solid ${k.line}55`, fontSize: 15, fontWeight: 500 }}><span>{g.day(day)}</span><span><Num>{money(b.v)}</Num></span></div>
        {b.list.length ? b.list.map((r, i) => <Line key={r.id} r={r} last={i === b.list.length - 1} line={k.line + "38"} />) : <div style={{ fontSize: 14, color: t.textSoft, padding: "13px 0" }}>{L("Nothing spent that day.", "مفيش مصاريف في اليوم ده.")}</div>}
      </div>);
  }
  const top = Math.max(1, g.limit || 0, ...g.months.map((m) => m.v));
  return (
    <div style={{ padding: "14px 0 8px" }}><div className="flex items-end" style={{ gap: 12 }}>{g.months.map((m) => { const on = m.key === g.at; return <button key={m.key} onClick={() => g.pick(m.key)} aria-pressed={on} className="flex-1 text-center min-w-0 active:opacity-70">
      <span className="block" style={{ fontSize: 12, lineHeight: "17px", color: on ? t.text : t.textSoft, fontWeight: on ? 500 : 400 }}><Num>{Math.round(m.v / 1000)}k</Num></span>
      <span className="block" style={{ height: Math.max(3, (m.v / top) * 84), marginTop: 3, borderRadius: "4px 4px 0 0", background: on ? k.ink : k.line + "99" }} />
      <span className="block truncate" style={{ fontSize: 12, lineHeight: "20px", color: t.textSoft, borderTop: `1px solid ${t.lineStrong}` }}>{monthName(m.key).slice(0, isAr() ? 9 : 3)}</span></button>; })}</div></div>);
}
// What's inside a group, whatever it is.
export function Inside({ g, line, cats, n }) {
  const t = useTheme(), rows = n ? g.rows?.slice(0, n) : g.rows;
  return <>{g.chart && <Chart g={g} />}{g.body}{rows?.map((r, i) => <Line key={r.id} r={r} cats={cats} line={line} last={i === rows.length - 1} />)}{g.note && <div style={{ fontSize: 12.5, lineHeight: "18px", color: t.textSoft, padding: "2px 0 10px" }}>{g.note}</div>}</>;
}

function MonthArrows({ k, setK }) {
  const go = (n) => setK(addMonthsISO(`${k}-01`, n).slice(0, 7));
  return <span className="shrink-0 flex" style={{ color: POT_LOOKS.peach.ink, marginInlineStart: 2 }}><IconBtn label={L("Previous month", "الشهر اللي قبله")} onClick={() => go(-1)}><ChevronLeft size={22} /></IconBtn><IconBtn label={L("Next month", "الشهر اللي بعده")} disabled={k >= thisMonthKey()} onClick={() => go(1)}><ChevronRight size={22} /></IconBtn></span>;
}
// The top of every place: its card, with one figure.
export function bandOf(p, asked, k, setK) {
  const c = POT_LOOKS[p.look], foot = p.foot || (p.parts ? <Bar look={p.look} h={6} parts={p.parts.map(([w, look]) => [w, POT_LOOKS[look].line])} />
    : p.ends ? <>{p.limit > 0 && <Bar look={p.look} h={6} parts={p.over > 0 ? [[(p.limit / p.spent) * 100, c.ink], [(p.over / p.spent) * 100, "#B5402F"]] : [[(p.spent / p.limit) * 100, c.ink]]} />}<Two look={p.look} start={p.ends[0]} end={p.ends[1]} /></> : null);
  return { look: p.look, seal: p.seal, sealArg: p.sealArg, name: asked && p.ask ? p.ask : p.name, aside: k && !asked ? <MonthArrows k={k} setK={setK} /> : null, amount: p.amount, text: p.text, sub: p.sub, foot, right: p.add ? <AddBtn p={p} /> : null };
}

function AddBtn({ p }) {
  const t = useTheme(), [open, setOpen] = useState(false);
  if (!p.add) return null;
  return <><IconBtn label={L("Add", "ضيف")} onClick={() => (p.add.length > 1 ? setOpen(true) : p.add[0][1]())}><Plus size={24} /></IconBtn>
    <Popup open={open} onClose={() => setOpen(false)} title={L("What do you want to add?", "عايز تضيف إيه؟")}><div data-no-tr>{open && p.add.map(([label, on], i) => <button key={label} onClick={() => { setOpen(false); on(); }} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 56, fontSize: 16, color: t.text, borderTop: i ? `1px solid ${t.line}` : "none" }}>{label}<ChevronRight size={18} color={t.textSoft} /></button>)}</div></Popup></>;
}

/* Things you rarely need, one quiet line each. */
export function More({ p }) {
  const t = useTheme(), [open, setOpen] = useState(null);
  if (!p.more?.length) return null;
  return (
    <div className="px-5" data-no-tr style={{ marginTop: 22, paddingBottom: 60 }}>{p.more.map((m, i) => (
      <div key={m.id} style={{ borderTop: i ? `1px solid ${t.line}` : "none" }}>
        <button onClick={m.rows ? () => setOpen(open === m.id ? null : m.id) : m.on} aria-expanded={m.rows ? open === m.id : undefined} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 48, fontSize: 14.5, color: t.textSoft }}><span>{m.label}</span><ChevronRight size={17} style={{ transform: m.rows && open === m.id ? "rotate(90deg)" : "none", transition: "transform .25s" }} /></button>
        {m.rows && <Fold open={open === m.id}>{m.rows.map((r, j) => <Line key={r.id} r={r} last={j === m.rows.length - 1} />)}</Fold>}
      </div>))}</div>
  );
}

/* What was open stays open when you come back from a page inside it; from the menu a place starts closed. */
const LEFT = {};
export const forgetOpen = () => { for (const k of Object.keys(LEFT)) delete LEFT[k]; };
const useOpen = (id, start = null) => { const [open, set] = useState(() => LEFT[id] ?? start); return [open, (v) => { LEFT[id] = v; set(v); }]; };

/* ---------- 1: lines that open where they are ---------- */
export function Lines({ id = "", groups, cats, start = null }) {
  const t = useTheme(), [open, setOpen] = useOpen(`l${id}`, start);
  return (
    <Box>{groups.map((g, i) => { const on = open === g.id, k = POT_LOOKS[g.look]; return (
      <section key={g.id} data-no-tr style={{ borderTop: i ? `1px solid ${t.line}` : "none" }}>
        <button onClick={() => (g.on ? g.on() : setOpen(on ? null : g.id))} aria-expanded={on} className="w-full flex items-center text-start active:opacity-70" style={{ gap: 13, minHeight: 72, padding: "11px 0" }}>
          <Mini g={g} />
          <span className="flex-1 min-w-0"><span className="block truncate" style={{ fontSize: 16, lineHeight: "22px", fontWeight: 500 }}>{g.name}</span>{g.sub && <span className="block truncate" style={{ fontSize: 13, lineHeight: "18px", color: t.textSoft }}>{g.sub}</span>}</span>
          {total(g) && <span className="shrink-0" style={{ fontSize: 16, fontWeight: 500, color: toneOf(t, g.tone) }}><Num>{total(g)}</Num></span>}
          <ChevronRight size={17} color={t.textSoft} className="shrink-0" style={{ marginInlineStart: -5, transform: on ? "rotate(90deg)" : "none", transition: "transform .25s" }} />
        </button>
        <Fold open={on}><div style={{ background: `color-mix(in srgb, ${k.from} 62%, transparent)`, borderRadius: 14, padding: "2px 14px", marginBottom: 14 }}><Inside g={g} cats={cats} line={k.line + "38"} /></div></Fold>
      </section>); })}</Box>
  );
}

/* ---------- 2: cards inside the card ---------- */
function Cards({ groups, onOpen }) {
  const odd = groups.length % 2 === 1;
  return (
    <div data-no-tr className="grid grid-cols-2 px-4" style={{ gap: 11 }}>{groups.map((g, i) => { const k = POT_LOOKS[g.look], wide = odd && i === 0; return (
      <button key={g.id} onClick={() => onOpen(g)} className={`relative flex flex-col justify-between text-start active:opacity-80 ${wide ? "col-span-2" : ""}`} style={{ minHeight: wide ? 116 : 142, padding: 15, borderRadius: 20, background: cardBg(g.look), color: k.ink, boxShadow: "inset 0 1px 0 rgba(255,255,255,.75)" }}>
        <span className="flex items-start justify-between w-full" style={{ gap: 8 }}><span className="min-w-0" style={{ fontSize: 15, lineHeight: "20px", fontWeight: 500 }}>{g.name}</span><span className="shrink-0" style={{ margin: "-4px -4px 0 0" }}><Seal kind={g.seal} arg={g.sealArg} color={k.line} size={wide ? 58 : 48} /></span></span>
        <span className="block w-full min-w-0">{total(g) ? <span className="block truncate" style={{ ...big(wide ? 30 : 23), lineHeight: wide ? "36px" : "30px" }}><Num>{total(g)}</Num></span> : g.answer && <span dir="auto" className="l-cut block truncate" style={{ fontSize: 16, lineHeight: "26px" }}>{g.answer}</span>}
          <span className="block truncate" style={{ fontSize: 12.5, lineHeight: "18px", color: k.sub }}>{g.sub}</span></span>
      </button>); })}</div>
  );
}
export function GroupPage({ g, cats }) {
  return (
    <Screen band={{ look: g.look, seal: g.seal, sealArg: g.sealArg, name: g.name, ...(g.total == null ? { text: g.answer || g.name } : { amount: g.total }), sub: g.sub }}>
      <div style={{ height: 22 }} /><Box><Inside g={g} cats={cats} /></Box><div style={{ height: 80 }} />
    </Screen>
  );
}

/* ---------- 3: questions and their answers ---------- */
function Ask({ id, groups, cats, start }) {
  const t = useTheme(), [open, setOpen] = useOpen(`a${id}`, start);
  return (
    <div data-no-tr className="px-5">{groups.map((g, i) => { const on = open === g.id, k = POT_LOOKS[g.look]; return (
      <section key={g.id} style={{ borderTop: i ? `1px solid ${t.lineStrong}` : "none" }}>
        <button onClick={() => setOpen(on ? null : g.id)} aria-expanded={on} className="w-full flex items-center text-start active:opacity-70" style={{ gap: 12, padding: "15px 0 14px" }}>
          <span className="flex-1 min-w-0"><span className="block" style={{ fontSize: 14.5, lineHeight: "20px", color: t.textSoft }}>{g.ask}</span>
            <span dir="auto" className="l-cut block truncate" style={{ ...big(28), lineHeight: "38px", color: g.tone ? toneOf(t, g.tone) : t.text }}>{g.answer || <Num>{total(g)}</Num>}</span>
            <span className="block truncate" style={{ fontSize: 13.5, lineHeight: "19px", color: t.textSoft }}>{g.askSub || g.sub}</span></span>
          <ChevronRight size={19} color={t.textSoft} className="shrink-0" style={{ transform: on ? "rotate(90deg)" : "none", transition: "transform .25s" }} />
        </button>
        <Fold open={on}><div style={{ background: `color-mix(in srgb, ${k.from} 78%, transparent)`, borderRadius: 16, padding: "2px 14px", marginBottom: 16 }}><Inside g={g} cats={cats} line={k.line + "38"} /></div></Fold>
      </section>); })}</div>
  );
}

/* ---------- 4: tiles, each as big as what's in it ---------- */
const SHADES = ["peach", "sand", "rose", "mauve", "blue", "teal", "sage", "iris"];
function Board({ p, cats }) {
  const t = useTheme(), box = useRef(null), [w, setW] = useState(353), even = p.groups.every((g) => g.total == null), whole = even || p.whole, src = whole ? p.groups.filter((g) => even || g.total != null) : p.groups.find((g) => g.rows)?.rows || [];
  const [on, setOn] = useOpen(`b${p.id}`, whole ? p.start || src[0]?.id : null);
  useEffect(() => { const f = () => setW(box.current?.clientWidth || 353); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const list = whole ? src : [...src.slice(0, src.length > 6 ? 5 : 6), ...(src.length > 6 ? [{ id: "rest", title: L(`${src.length - 5} more`, `${src.length - 5} كمان`), main: src.slice(5).reduce((s, x) => s + x.main, 0) }] : [])], H = even ? 300 : 344;
  const at = tiles(list.map((x) => ({ id: x.id, size: even ? 1 : Math.max(Math.abs(whole ? x.total : x.main), 1) ** 0.62 })), w, H, 9), g = whole && p.groups.find((x) => x.id === on), rest = whole ? p.groups.filter((x) => !even && x.total == null) : p.groups.filter((x) => x.rows !== src);
  return <>
    <div className="px-4" data-no-tr><div ref={box} className="relative" style={{ height: H }}>{list.map((x, i) => { const r = at[x.id], look = whole ? x.look : SHADES[i % SHADES.length], k = POT_LOOKS[look], sel = whole && on === x.id, room = r.h > 116 && r.w > 128, low = r.h < 72; return (
      <button key={x.id} onClick={() => (whole ? setOn(x.id) : x.on?.())} aria-pressed={whole ? sel : undefined} className="absolute flex flex-col text-start active:opacity-80 justify-between" style={{ left: r.x, top: r.y, width: r.w, height: r.h, padding: low ? "6px 11px" : r.w > 104 ? 13 : 10, borderRadius: 18, background: cardBg(look), color: k.ink, boxShadow: sel ? `0 0 0 2px ${k.ink}` : "inset 0 1px 0 rgba(255,255,255,.75)" }}>
        <span className="flex items-start justify-between min-w-0 w-full" style={{ gap: 6 }}><span dir="auto" className="l-cut min-w-0" style={{ fontSize: low ? 13 : 13.5, lineHeight: "18px", fontWeight: 500, display: "-webkit-box", WebkitLineClamp: low ? 1 : 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{whole ? x.name : x.title}</span>{room && whole && <span className="shrink-0" style={{ margin: "-3px -3px 0 0" }}><Seal kind={x.seal} arg={x.sealArg} color={k.line} size={r.h > 150 ? 54 : 40} /></span>}</span>
        <span className="block truncate w-full" style={{ ...big(low ? 15.5 : r.w > 150 ? 25 : r.w > 104 ? 19 : 15.5), lineHeight: 1.3 }}>{even ? <span dir="auto" className="l-cut block truncate" style={{ fontSize: 15, letterSpacing: 0 }}>{x.answer}</span> : <Num>{money(whole ? x.total : x.main)}</Num>}</span>
      </button>); })}</div></div>
    {g && <div data-no-tr key={g.id} className="l-inside"><div className="px-5 flex items-baseline justify-between" style={{ marginTop: 22, marginBottom: 9 }}><span style={{ fontSize: 16, fontWeight: 500 }}>{g.name}</span><span style={{ fontSize: 13, color: t.textSoft }}>{g.id === "inv" || g.outside ? g.sub : ""}</span></div><Box><Inside g={g} cats={cats} /></Box></div>}
    {rest.length > 0 && <div style={{ marginTop: 20 }}><Lines id={`${p.id}-rest`} groups={rest} cats={cats} /></div>}
  </>;
}

/* ---------- 5: one card at a time, side by side ---------- */
function Swipe({ p, cats, k, setK }) {
  const t = useTheme(), box = useRef(null), all = [{ ...p, whole: true }, ...p.groups], [i, setI] = useOpen(`s${p.id}`, Math.max(0, p.groups.findIndex((x) => x.id === p.start) + 1)), g = all[i] || all[0];
  useEffect(() => { const el = box.current; if (i) el.scrollLeft = (isAr() ? -1 : 1) * i * (el.firstChild.offsetWidth + 10); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const see = () => { const el = box.current, step = el.firstChild.offsetWidth + 10; setI(Math.max(0, Math.min(all.length - 1, Math.round(Math.abs(el.scrollLeft) / step)))); };
  const to = (n) => { const el = box.current; el.scrollTo({ left: (isAr() ? -1 : 1) * n * (el.firstChild.offsetWidth + 10), behavior: "smooth" }); };
  return (
    <div data-no-tr>
      <div ref={box} onScroll={see} className="flex overflow-x-auto" style={{ gap: 10, padding: "6px 20px 0", scrollSnapType: "x mandatory", scrollPaddingInline: 20, scrollbarWidth: "none" }}>
        {all.map((c) => { const q = POT_LOOKS[c.look], f = c.whole ? bandOf(p, false, null).foot : null; return (
          <section key={c.whole ? "the whole" : c.id} className="relative shrink-0" style={{ width: "calc(100% - 26px)", height: 186, scrollSnapAlign: "start", borderRadius: 24, padding: "17px 19px", background: cardBg(c.look), color: q.ink, boxShadow: "inset 0 1px 0 rgba(255,255,255,.75)" }}>
            <span className="absolute" style={{ insetInlineEnd: 17, top: 15 }}><Seal kind={c.seal} arg={c.sealArg} color={q.line} size={84} /></span>
            <span className="flex items-center" style={{ height: 24, fontSize: 16.5, fontWeight: 500 }}>{c.name}{c.whole && k && <MonthArrows k={k} setK={setK} />}</span>
            <span className="block truncate" style={{ ...big((c.whole ? c.text : c.total == null) ? 27 : 38), lineHeight: "50px", paddingInlineEnd: 92 }}>{c.whole ? <Num>{c.text ?? money(c.amount)}</Num> : total(c) ? <Num>{total(c)}</Num> : c.answer}</span>
            <span className="block" style={{ fontSize: 13.5, lineHeight: "19px", color: q.sub, paddingInlineEnd: 92, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{c.sub}</span>
            {f && <span className="absolute" style={{ insetInline: 19, bottom: 16 }}>{f}</span>}
          </section>); })}
      </div>
      <div className="flex justify-center" style={{ gap: 7, padding: "14px 0 4px" }}>{all.map((c, n) => <button key={n} onClick={() => to(n)} aria-label={c.name} className="l-keep" style={{ width: n === i ? 22 : 8, height: 8, borderRadius: 8, background: n === i ? POT_LOOKS[c.look].line : t.lineStrong, transition: "width .25s, background .25s" }} />)}</div>
      <div style={{ marginTop: 14 }}><Box key={i}>{g.whole
        ? p.groups.map((x, n) => <button key={x.id} onClick={() => to(n + 1)} className="w-full flex items-center text-start active:opacity-60" style={{ minHeight: 52, gap: 10, borderTop: n ? `1px solid ${t.line}` : "none" }}><Dot color={POT_LOOKS[x.look].line} /><span className="flex-1 truncate" style={{ fontSize: 15 }}>{x.name}</span><span dir="auto" style={{ fontSize: 15, fontWeight: 500, color: toneOf(t, x.tone) }}>{total(x) ? <Num>{total(x)}</Num> : x.answer}</span></button>)
        : <Inside g={g} cats={cats} />}</Box></div>
    </div>
  );
}

/* ---------- 6: the whole place as one printed statement ---------- */
function Sheet({ p, cats }) {
  const t = useTheme();
  return (
    <Box><div data-no-tr style={{ padding: "4px 0 18px" }}>{p.groups.map((g) => (
      <section key={g.id} style={{ paddingTop: 18 }}>
        <div className="flex items-center justify-between" style={{ paddingBottom: 6, borderBottom: `1px solid ${t.lineStrong}` }}><span className="flex items-center" style={{ fontSize: 15, fontWeight: 500 }}><Dot color={POT_LOOKS[g.look].line} />{g.name}</span>{total(g) && <span style={{ fontSize: 15, fontWeight: 500, color: toneOf(t, g.tone) }}><Num>{total(g)}</Num></span>}</div>
        {g.chart ? <Chart g={g} /> : g.body ? <div>{g.body}</div> : g.rows.filter((r) => !r.dim).map((r) => r.value == null || r.icon ? <div key={r.id} style={{ paddingInlineStart: 17 }}><Line r={{ ...r, icon: null }} last /></div> : <button key={r.id} onClick={r.on} className="w-full flex items-center text-start active:opacity-60" style={{ minHeight: 37, gap: 8, paddingInlineStart: 17 }}>
          <span dir="auto" className="l-cut truncate" style={{ fontSize: 14, maxWidth: "62%" }}>{r.title}</span><span className="flex-1" style={{ borderBottom: `1px dotted ${t.lineStrong}`, transform: "translateY(5px)" }} />
          <span className="shrink-0" style={{ fontSize: 14, color: toneOf(t, r.tone) }}><Num>{r.value}</Num>{r.cur && <span style={{ fontSize: 11.5, color: t.textSoft }}> {r.cur}</span>}</span></button>)}
      </section>))}
      {p.total && <div style={{ marginTop: 14, borderTop: `1px solid ${t.lineStrong}` }}><Total label={p.total[0]} value={p.total[1]} cur={p.total[2]} /></div>}</div></Box>
  );
}

/* ---------- a place, drawn the way that's picked ---------- */
export function PlaceView({ p, cats, onOpen, k, setK, action, idea: fixed }) {
  const picked = useIdea(), idea = fixed || picked;
  if (idea === 5) return <Screen>{<><Swipe key={p.id} p={p} cats={cats} k={k} setK={setK} />{action && <div style={{ marginTop: 20 }}>{action}</div>}<More p={p} /></>}</Screen>;
  return (
    <Screen band={bandOf(p, idea === 3, k, setK)}>
      <div style={{ height: idea === 3 && !action ? 8 : 20 }} />{action}
      {idea === 1 && <Lines key={p.id} id={p.id} groups={p.groups} cats={cats} start={p.start} />}
      {idea === 2 && <Cards groups={p.groups} onOpen={onOpen} />}
      {idea === 3 && <Ask key={p.id} id={p.id} groups={p.groups} cats={cats} start={p.start} />}
      {idea === 4 && <Board key={p.id} p={p} cats={cats} />}
      {idea === 6 && <Sheet p={p} cats={cats} />}
      <More p={p} />
    </Screen>
  );
}

export default function PlaceScreen({ id, group, start, state, fxRates, go, month }) {
  const [k, setK] = useState(month || thisMonthKey());
  const p = useMemo(() => (id === "money" ? moneyPlace(state, fxRates, go) : id === "bills" ? billsPlace(state, fxRates, go) : spentPlace(state, fxRates, (to, x) => (to === "=month" ? setK(x.key) : go(to, x)), k)), [id, state, fxRates, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = group && p.groups.find((x) => x.id === group);
  if (g) return <GroupPage g={g} cats={state.categories} />;
  return <PlaceView p={{ ...p, start }} cats={state.categories} k={id === "spent" ? k : null} setK={setK} onOpen={(x) => go("place", { id, group: x.id, month: k, name: x.name })} />;
}
export { fig };
