import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { addMonthsISO, fmtNum, thisMonthKey } from "../lib/utils";
import { CARD_LOOKS, POT_LOOKS } from "../lib/pots";
import { L, isAr } from "../lib/i18n";
import { Screen, Sheet } from "../components/ui";
import { Bar, Num, Two, money } from "../components/Wallet";
import { Dot, IconBtn, Total } from "../components/Ledger";
import { Box } from "../screens/Hub";
import { fig, monthName } from "./data";

/* Every place in the menu opens as one statement: its card on top with a single figure, then a ruled
   sheet with everything it holds, once, in a few parts with their totals. The parts come from
   data.js, zakat.jsx, Settings and Home money; this file only prints them. */

/* What you unfolded stays that way when you come back from a page inside; from the menu it starts folded. */
const KEPT = {};
export const forgetFolds = () => { for (const k of Object.keys(KEPT)) delete KEPT[k]; };
const useKept = (id, first) => { const [v, set] = useState(() => KEPT[id] ?? first); return [v, (x) => { KEPT[id] = x; set(x); }]; };

export function Switch({ on, onChange, label }) {
  const t = useTheme();
  return <button onClick={() => onChange(!on)} role="switch" aria-checked={on} aria-label={label} className="shrink-0 flex items-center" style={{ height: 44, paddingInlineStart: 4 }}><span dir="ltr" className="block rounded-full relative" style={{ width: 44, height: 26, background: on ? t.ink : t.lineStrong, transition: "background .2s" }}><span className="absolute rounded-full" style={{ top: 3, left: on ? 21 : 3, width: 20, height: 20, background: "#fff", transition: "left .2s" }} /></span></button>;
}
const toneOf = (t, tone) => (tone === "neg" || tone === "bad" ? t.red : tone === "pos" ? t.green : t.text);

/* ---------- one line ----------
   lead: a day in front of it. mini: a word after its name. tick: counted or not (zakat).
   Without a value it's a setting, or a way to somewhere else. */
export function Row({ r, onTap }) {
  const t = useTheme(), tap = r.detail ? () => onTap(r) : r.on, off = r.tick === false;
  const name = <><span dir="auto" className="l-cut truncate" style={{ minWidth: 0 }}>{r.title}</span>{r.mini && <span className="shrink-0" style={{ fontSize: 12.5, color: r.miniTone ? toneOf(t, r.miniTone) : t.textSoft }}><bdi>{r.mini}</bdi></span>}</>;
  if (r.right || r.value == null) return (
    <div className="flex items-center gap-3" style={{ minHeight: 46 }}>
      <button onClick={tap} disabled={!tap} className="flex-1 min-w-0 flex items-center text-start active:opacity-60" style={{ minHeight: 44, gap: 8, fontSize: 14.5, color: r.add ? t.blue : toneOf(t, r.tone) }}>{r.add && <Plus size={16} className="shrink-0" />}{name}</button>
      {r.right || (tap && !r.add && <ChevronRight size={17} color={t.textSoft} className="shrink-0" />)}
    </div>);
  return (
    <button onClick={tap} disabled={!tap} role={r.tick == null ? undefined : "checkbox"} aria-checked={r.tick == null ? undefined : r.tick} className="w-full flex items-center text-start active:opacity-60" style={{ minHeight: 40, gap: 8, fontSize: 14.5, color: off ? t.textSoft : t.text }}>
      {r.tick != null && <span className="shrink-0 flex items-center justify-center rounded-full" style={{ width: 18, height: 18, background: off ? "transparent" : t.ink, border: `1.5px solid ${off ? t.lineStrong : t.ink}` }}>{!off && <Check size={11} color="#fff" style={{ strokeWidth: 3 }} />}</span>}
      {r.lead != null && <span className="shrink-0" style={{ width: 19, fontSize: 13, color: t.textSoft }}><Num>{r.lead}</Num></span>}
      <span className="flex items-baseline" style={{ flex: "0 1 auto", minWidth: 0, gap: 7 }}>{name}</span>
      <span style={{ flex: "1 1 10px", minWidth: 10, borderBottom: `1px dotted ${t.lineStrong}`, transform: "translateY(5px)" }} />
      <span className="shrink-0" style={{ color: off ? t.textSoft : toneOf(t, r.tone), textDecoration: off ? "line-through" : "none" }}><Num>{r.value}</Num>{r.cur && <span style={{ fontSize: 12, color: t.textSoft }}> {r.cur}</span>}</span>
      {r.act && <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); r.act.on(); }} onKeyDown={(e) => e.key === "Enter" && r.act.on()} className="shrink-0 flex items-center" style={{ minHeight: 40, paddingInlineStart: 6, fontSize: 13.5, color: t.blue }}>{r.act.label}</span>}
    </button>);
}

/* ---------- the two small charts ---------- */
export function Chart({ g }) {
  const t = useTheme(), k = POT_LOOKS[g.look], ref = useRef(null), [day, setDay] = useState(g.peak), [open, setOpen] = useState(false);
  if (g.chart === "days") { // slide along the days; the one you stop at shows what was paid
    const n = g.bars.length, top = Math.max(1, ...g.bars.map((b) => b.v)), b = g.bars[day - 1] || g.bars[0], set = (d) => { setDay(Math.max(1, Math.min(n, d))); setOpen(true); }, at = (e) => { const r = ref.current.getBoundingClientRect(); set(Math.floor(((e.clientX - r.left) / r.width) * n) + 1); };
    return (
      <div style={{ padding: "14px 0 4px" }}>
        <div ref={ref} dir="ltr" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }} onPointerMove={(e) => e.buttons && at(e)} role="slider" tabIndex={0} aria-label={L("Day of the month", "يوم الشهر")} aria-valuemin={1} aria-valuemax={n} aria-valuenow={day} onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) set(day + d); }}
          className="flex items-end" style={{ height: 88, gap: 3, borderBottom: `1px solid ${t.lineStrong}`, touchAction: "pan-y", cursor: "pointer" }}>{g.bars.map((x) => <span key={x.d} className="flex-1 flex items-end" style={{ height: "100%", background: x.d === day ? `${k.line}2E` : "transparent", borderRadius: "3px 3px 0 0" }}><span className="block w-full" style={{ height: x.v > 0 ? Math.max(2, (x.v / top) * 84) : 0, background: x.d === day ? k.ink : k.line, borderRadius: "2px 2px 0 0" }} /></span>)}</div>
        <div className="flex justify-between" dir="ltr" style={{ fontSize: 12, lineHeight: "20px", color: t.textSoft }}><span>1</span><span>{Math.ceil(n / 2)}</span><span>{n}</span></div>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center justify-between active:opacity-60" style={{ minHeight: 42, fontSize: 14.5 }}><span className="flex items-center" style={{ gap: 5 }}>{g.day(day)}<ChevronDown size={15} color={t.textSoft} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} /></span><Num>{money(b.v)}</Num></button>
        {open && <div style={{ borderInlineStart: `2px solid ${k.line}66`, paddingInlineStart: 12, marginBottom: 6 }}>{b.list.length ? b.list.map((r) => <Row key={r.id} r={r} />) : <div style={{ fontSize: 14, color: t.textSoft, padding: "8px 0" }}>{L("Nothing spent that day.", "مفيش مصاريف في اليوم ده.")}</div>}</div>}
      </div>);
  }
  const top = Math.max(1, ...g.months.map((m) => m.v));
  return (
    <div style={{ padding: "14px 0 6px" }}><div className="flex items-end" style={{ gap: 12 }}>{g.months.map((m) => { const on = m.key === g.at; return <button key={m.key} onClick={() => g.pick(m.key)} aria-pressed={on} className="flex-1 text-center min-w-0 active:opacity-70">
      <span className="block" style={{ fontSize: 12, lineHeight: "17px", color: on ? t.text : t.textSoft, fontWeight: on ? 500 : 400 }}><Num>{fmtNum(Math.round(m.v / 1000))}{L("k", " ألف")}</Num></span>
      <span className="block" style={{ height: Math.max(3, (m.v / top) * 78), marginTop: 3, borderRadius: "4px 4px 0 0", background: on ? k.ink : k.line + "99" }} />
      <span className="block truncate" style={{ fontSize: 12, lineHeight: "20px", color: t.textSoft, borderTop: `1px solid ${t.lineStrong}` }}>{monthName(m.key).slice(0, isAr() ? 9 : 3)}</span></button>; })}</div></div>);
}

/* ---------- a part of the statement ---------- */
function Part({ g, id, onTap }) {
  const t = useTheme(), [all, setAll] = useKept(id, false);
  if (g.sum) return <div data-sec={g.id} style={{ marginTop: 16, borderTop: `1px solid ${t.lineStrong}`, paddingTop: 2 }}>{g.lines?.map(([l, v]) => <div key={l} className="flex items-baseline justify-between" style={{ paddingTop: 10, fontSize: 14.5 }}><span style={{ color: t.textSoft }}>{l}</span><Num>{v}</Num></div>)}<Total label={g.sum[0]} value={g.sum[1]} cur={g.sum[2]} /></div>;
  const rows = g.rows || [], n = g.show && rows.length > g.show + 1 ? g.show : rows.length, rest = rows.slice(n), side = g.total == null ? g.side : null;
  return (
    <section data-sec={g.id} style={{ paddingTop: 22 }}>
      <div className="flex items-baseline justify-between" style={{ gap: 12, paddingBottom: 7, marginBottom: 3, borderBottom: `1px solid ${t.lineStrong}` }}><h2 className="flex items-center shrink-0" style={{ fontSize: 15.5, lineHeight: "22px", fontWeight: 500 }}><Dot color={POT_LOOKS[g.look].line} />{g.name}</h2>
        {g.total != null ? <span className="shrink-0" style={{ fontSize: 15.5, fontWeight: 500, color: toneOf(t, g.tone) }}><Num>{g.plus ? "+" : ""}{money(g.total)}</Num></span> : side && <span className="truncate" style={{ fontSize: 13, color: t.textSoft }}>{side}</span>}</div>
      {g.chart && <Chart key={g.at || ""} g={g} />}{g.body}
      {(all ? rows : rows.slice(0, n)).map((r) => <Row key={r.id} r={r} onTap={onTap} />)}
      {rest.length > 0 && <button onClick={() => setAll(!all)} aria-expanded={all} className="w-full flex items-center text-start active:opacity-60" style={{ minHeight: 40, gap: 5, fontSize: 14, color: t.blue }}>{all ? L("Show less", "اعرض أقل") : L(`${rest.length} more`, `كمان ${rest.length}`)}<ChevronDown size={15} style={{ transform: all ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
        {!all && g.total != null && <><span className="flex-1" /><Num style={{ color: t.textSoft }}>{fig(rest.reduce((s, r) => s + (r.main || 0), 0))}</Num></>}</button>}
      {g.note && <div style={{ fontSize: 12.5, lineHeight: "18px", color: t.textSoft, padding: "5px 0 2px" }}>{g.note}</div>}
    </section>);
}

/* What a line holds, when it has more to say than its figure, and what can be done with it. */
function Detail({ r, onClose }) {
  const t = useTheme();
  return (
    <div data-no-tr className="pb-2">
      {r.detail.big && <div style={{ fontFamily: "var(--ml-font-num)", fontWeight: "var(--ml-num-weight)", fontSize: 34, lineHeight: "42px", letterSpacing: -0.9, marginBottom: 8 }}><Num>{r.detail.big}</Num>{r.detail.cur && <span style={{ fontSize: 14, letterSpacing: 0, color: t.textSoft }}> {r.detail.cur}</span>}</div>}
      {r.detail.lines.map(([l, v], i) => <div key={l} className="flex items-baseline justify-between" style={{ gap: 16, padding: "11px 0", fontSize: 15, borderTop: i ? `1px solid ${t.line}` : "none" }}><span className="shrink-0" style={{ color: t.textSoft }}>{l}</span><span className="text-end">{v}</span></div>)}
      <div className="flex gap-2.5" style={{ marginTop: 18 }}>{r.detail.acts.map((a, i) => <button key={a.label} onClick={() => { onClose(); a.on(); }} className="l-btn flex-1" style={i ? { border: `1px solid ${t.lineStrong}`, color: t.text } : { background: t.ink, color: "#fff" }}>{a.label}</button>)}</div>
    </div>);
}

/* ---------- round the statement ---------- */
function MonthArrows({ k, setK }) {
  const go = (n) => setK(addMonthsISO(`${k}-01`, n).slice(0, 7));
  return <span className="shrink-0 flex" style={{ marginInlineStart: 2 }}><IconBtn label={L("Previous month", "الشهر اللي قبله")} onClick={() => go(-1)}><ChevronLeft size={22} /></IconBtn><IconBtn label={L("Next month", "الشهر اللي بعده")} disabled={k >= thisMonthKey()} onClick={() => go(1)}><ChevronRight size={22} /></IconBtn></span>;
}
function AddBtn({ add }) {
  const t = useTheme(), [open, setOpen] = useState(false);
  return <><IconBtn label={L("Add", "ضيف")} onClick={() => (add.length > 1 ? setOpen(true) : add[0][1]())}><Plus size={24} /></IconBtn>
    <Sheet open={open} onClose={() => setOpen(false)} title={L("What do you want to add?", "عايز تضيف إيه؟")}><div data-no-tr>{open && add.map(([label, on], i) => <button key={label} onClick={() => { setOpen(false); on(); }} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 56, fontSize: 16, color: t.text, borderTop: i ? `1px solid ${t.line}` : "none" }}>{label}<ChevronRight size={18} color={t.textSoft} /></button>)}</div></Sheet></>;
}
/* Rarely needed, so one quiet line each, under the sheet. */
export function More({ list }) {
  const t = useTheme(), [open, setOpen] = useState(null);
  if (!list?.length) return null;
  return (
    <div className="px-5" data-no-tr style={{ marginTop: 20 }}>{list.map((m, i) => (
      <div key={m.id} data-more={m.id} style={{ borderTop: i ? `1px solid ${t.line}` : "none" }}>
        <button onClick={m.rows ? () => setOpen(open === m.id ? null : m.id) : m.on} aria-expanded={m.rows ? open === m.id : undefined} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 48, fontSize: 14.5, color: t.textSoft }}><span>{m.label}</span><ChevronRight size={17} style={{ transform: m.rows && open === m.id ? "rotate(90deg)" : "none", transition: "transform .2s" }} /></button>
        {m.rows && open === m.id && <div style={{ paddingBottom: 10 }}>{m.rows.map((r) => <Row key={r.id} r={r} />)}</div>}
      </div>))}</div>);
}

/* A place with nothing in it yet: what it will show, and the way to start. */
export function Empty({ title, text, act, on, also, onAlso }) {
  const t = useTheme();
  return (
    <div className="px-5" data-no-tr style={{ marginTop: 6 }}>
      <div style={{ fontSize: 17, lineHeight: "26px", fontWeight: 500 }}>{title}</div><div style={{ fontSize: 14.5, lineHeight: "23px", color: t.textSoft, marginTop: 5 }}>{text}</div>
      <div className="flex gap-2.5" style={{ marginTop: 18 }}><button onClick={on} className="l-btn flex-1" style={{ background: t.ink, color: "#fff" }}>{act}</button>{also && <button onClick={onAlso} className="l-btn flex-1" style={{ border: `1px solid ${t.lineStrong}`, color: t.text }}>{also}</button>}</div>
    </div>);
}

/* p: { id, look, seal, sealArg, name, amount | text, sub, foot | parts | ends, groups, empty, more, add } */
export function Place({ p, k, setK, action, start }) {
  const t = useTheme(), [shown, setShown] = useState(null), box = useRef(null);
  useEffect(() => { // opened at one of its parts
    if (!start || p.groups[0]?.id === start) return undefined;
    const id = setTimeout(() => { const el = box.current?.querySelector(`[data-sec="${start}"]`); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 6, behavior: "smooth" }); }, 120);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const foot = p.foot || (p.parts ? <Bar look={p.look} h={6} parts={p.parts.map(([w, look]) => [w, CARD_LOOKS[look].line])} />
    : p.ends ? <>{p.limit > 0 && <Bar look={p.look} h={6} parts={p.over > 0 ? [[(p.limit / p.spent) * 100, "var(--c-ink)"], [(p.over / p.spent) * 100, "var(--c-bad)"]] : [[(p.spent / p.limit) * 100, "var(--c-ink)"]]} />}<Two look={p.look} start={p.ends[0]} end={p.ends[1]} /></> : null);
  return (
    <Screen band={{ every: true, look: p.look, seal: p.seal, sealArg: p.sealArg, name: p.name, aside: k ? <MonthArrows k={k} setK={setK} /> : null, amount: p.amount, text: p.text, sub: p.sub, foot, right: p.add ? <AddBtn add={p.add} /> : null }}>
      <div style={{ height: 20 }} />{action}
      {p.empty && !p.groups.length && <Empty {...p.empty} />}
      {p.groups.length > 0 && <div ref={box}><Box><div data-no-tr style={{ paddingBottom: 18, marginTop: -4, paddingInline: t.lux ? 0 : 16 }}>{p.groups.map((g) => <Part key={`${g.id}${k || ""}`} id={`${p.id}:${g.id}`} g={g} onTap={setShown} />)}</div></Box></div>}
      <More list={p.more} /><div style={{ height: 56 }} />
      <Sheet open={!!shown} onClose={() => setShown(null)} title={shown?.title || ""}>{shown && <Detail r={shown} onClose={() => setShown(null)} />}</Sheet>
    </Screen>);
}
