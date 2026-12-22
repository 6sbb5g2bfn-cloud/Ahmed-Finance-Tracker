import { useEffect, useRef, useState } from "react";
import { Eraser, Redo2, Undo2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_UI } from "../lib/constants";
import { L } from "../lib/i18n";

/* A sheet of paper to draw and write on with a finger. One finger draws; two fingers move the
   paper and zoom, and there's always more paper below. The paper is 1,000 units wide on any phone.
   A drawing is a list of strokes: { c: colour, w: width, p: [x, y, x, y, …] }. Colours are kept by
   name, so a drawing made in the light theme can still be read in the dark one. */

const WIDE = 1000, COLOURS = ["text", "blue", "red", "green", "gold"], WIDTHS = [5, 10, 20];
const NAMES = { text: ["Black", "أسود"], blue: ["Blue", "أزرق"], red: ["Red", "أحمر"], green: ["Green", "أخضر"], gold: ["Gold", "دهبي"] };
const bottomOf = (strokes) => { let b = 0; for (const s of strokes) for (let i = 1; i < s.p.length; i += 2) if (s.p[i] > b) b = s.p[i]; return b; };

// The same smooth line for the screen (a canvas path) and for the picture on the plan's page (SVG).
function trace(p, move, curve, line) {
  move(p[0], p[1]);
  if (p.length < 5) { line(p[p.length - 2] + 0.1, p[p.length - 1]); return; }
  for (let i = 2; i < p.length - 2; i += 2) curve(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  line(p[p.length - 2], p[p.length - 1]);
}
const svgPath = (p) => { let d = ""; trace(p, (x, y) => { d += `M${x} ${y}`; }, (a, b, x, y) => { d += `Q${a} ${b} ${x} ${y}`; }, (x, y) => { d += `L${x} ${y}`; }); return d; };
function ink(ctx, s, t) {
  ctx.strokeStyle = t[s.c] || t.text; ctx.lineWidth = s.w; ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath(); trace(s.p, (x, y) => ctx.moveTo(x, y), (a, b, x, y) => ctx.quadraticCurveTo(a, b, x, y), (x, y) => ctx.lineTo(x, y)); ctx.stroke();
}
// How far a point is from a stroke.
function gap(p, x, y) {
  let best = Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], bx = p[i + 2] ?? ax, by = p[i + 3] ?? ay, dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy;
    const k = n ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / n)) : 0;
    best = Math.min(best, Math.hypot(x - ax - k * dx, y - ay - k * dy));
  }
  return best;
}

export function SketchView({ strokes, maxHeight = 360 }) {
  const t = useTheme();
  let top = Infinity; for (const s of strokes) for (let i = 1; i < s.p.length; i += 2) if (s.p[i] < top) top = s.p[i];
  const y = Math.max(0, top - 40), h = Math.max(160, bottomOf(strokes) + 40 - y);
  return (
    <svg viewBox={`0 ${y} ${WIDE} ${h}`} width="100%" preserveAspectRatio="xMidYMin meet" fill="none" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={L("Your drawing", "رسمتك")} style={{ display: "block", maxHeight }}>
      {strokes.map((s, i) => <path key={i} d={svgPath(s.p)} stroke={t[s.c] || t.text} strokeWidth={s.w} />)}
    </svg>
  );
}

/* The full-screen board. `onSave(strokes)` answers true once it's kept. Zoomed in, the pen gets finer
   with it, so small writing stays small. */
export default function SketchBoard({ initial, onSave, onClose }) {
  const t = useTheme();
  const [strokes, setStrokes] = useState(initial || []);
  const [past, setPast] = useState([]), [next, setNext] = useState([]);
  const [colour, setColour] = useState("text"), [width, setWidth] = useState(1), [rub, setRub] = useState(false);
  const [status, setStatus] = useState(""); // "" | "saving" | "saved" | "failed"
  const paper = useRef(null), wet = useRef(null), box = useRef({ w: 0, h: 0 });
  const view = useRef({ z: 1, x: 0, y: 0 }), hands = useRef(new Map()), live = useRef(null), pinch = useRef(null), frame = useRef(0);
  const now = useRef({}); now.current = { strokes, colour, width, rub, t };
  const kept = useRef(initial || []), timer = useRef(null), put = useRef(onSave); put.current = onSave;

  /* ---- drawing on the screen ---- */
  const scale = () => (box.current.w / WIDE) * view.current.z;
  const setUp = (c) => { const ctx = c.getContext("2d"), r = window.devicePixelRatio || 1, k = scale(), v = view.current; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.setTransform(r * k, 0, 0, r * k, -v.x * r * k, -v.y * r * k); return ctx; };
  const paint = () => {
    if (!paper.current || !box.current.w) return;
    const ctx = setUp(paper.current), k = scale(), v = view.current, { t: th, strokes: all } = now.current;
    ctx.fillStyle = th.lineStrong; // faint dots, to keep a line straight by eye
    for (let y = Math.ceil(v.y / 50) * 50; y < v.y + box.current.h / k; y += 50) for (let x = 25; x < WIDE; x += 50) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    for (const s of all) ink(ctx, s, th);
  };
  const paintLive = () => { if (!wet.current) return; const ctx = setUp(wet.current); if (live.current?.p) ink(ctx, live.current, now.current.t); };
  const soon = (what) => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(what); };
  useEffect(() => { paint(); paintLive(); }, [strokes, t]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = paper.current.parentElement;
    const fit = () => {
      const r = window.devicePixelRatio || 1, w = el.clientWidth, h = el.clientHeight;
      box.current = { w, h };
      for (const c of [paper.current, wet.current]) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
      paint(); paintLive();
    };
    const ro = new ResizeObserver(fit); ro.observe(el); fit();
    const stop = (e) => e.preventDefault(); // the page behind stays where it is, and nothing gets selected
    el.addEventListener("touchstart", stop, { passive: false }); el.addEventListener("touchmove", stop, { passive: false });
    return () => { ro.disconnect(); cancelAnimationFrame(frame.current); el.removeEventListener("touchstart", stop); el.removeEventListener("touchmove", stop); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- keeping it ---- */
  const flush = async () => {
    clearTimeout(timer.current);
    const list = now.current.strokes;
    if (list === kept.current) return true;
    setStatus("saving");
    const ok = await put.current(list);
    if (ok) kept.current = list;
    setStatus(ok ? (now.current.strokes === list ? "saved" : "saving") : "failed");
    return ok;
  };
  const change = (list) => { setPast((p) => [...p.slice(-60), now.current.strokes]); setNext([]); setStrokes(list); };
  useEffect(() => { if (strokes === kept.current) return undefined; setStatus("saving"); clearTimeout(timer.current); timer.current = setTimeout(flush, 1200); return undefined; }, [strokes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); flush(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const undo = () => { if (!past.length) return; setNext((n) => [strokes, ...n]); setStrokes(past[past.length - 1]); setPast(past.slice(0, -1)); };
  const redo = () => { if (!next.length) return; setPast((p) => [...p, strokes]); setStrokes(next[0]); setNext(next.slice(1)); };
  const done = async () => { if (await flush()) onClose(now.current.strokes); };

  /* ---- fingers ---- */
  const at = (e) => { const r = paper.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onPaper = (q) => { const k = scale(); return [Math.round(q.x / k + view.current.x), Math.round(q.y / k + view.current.y)]; };
  const wipe = (x, y) => { const g = live.current, reach = 14 / scale(), left = g.list.filter((s) => gap(s.p, x, y) > reach + s.w / 2); if (left.length !== g.list.length) { g.list = left; now.current.strokes = left; soon(paint); } };
  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    hands.current.set(e.pointerId, at(e));
    if (hands.current.size === 1 && !pinch.current) {
      const [x, y] = onPaper(at(e));
      if (now.current.rub) { live.current = { list: now.current.strokes, was: now.current.strokes }; wipe(x, y); }
      else { live.current = { c: now.current.colour, w: Math.max(1.5, Math.round((WIDTHS[now.current.width] / view.current.z) * 10) / 10), p: [x, y] }; soon(paintLive); }
    } else if (hands.current.size === 2) { // a second finger: this was a move, not a line
      if (live.current?.was) { now.current.strokes = live.current.was; soon(() => { paint(); paintLive(); }); }
      live.current = null; paintLive();
      const [a, b] = [...hands.current.values()], k = scale(), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      pinch.current = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), z: view.current.z, on: { x: m.x / k + view.current.x, y: m.y / k + view.current.y } };
    }
  };
  const moved = (e) => {
    if (!hands.current.has(e.pointerId)) return;
    hands.current.set(e.pointerId, at(e));
    if (pinch.current) {
      if (hands.current.size < 2) return;
      const [a, b] = [...hands.current.values()], g = pinch.current, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const z = Math.max(1, Math.min(5, g.z * (Math.hypot(a.x - b.x, a.y - b.y) / g.d))), k = (box.current.w / WIDE) * z;
      view.current = { z, x: Math.max(0, Math.min(WIDE - WIDE / z, g.on.x - m.x / k)), y: Math.max(0, Math.min(Math.max(0, bottomOf(now.current.strokes) - 60), g.on.y - m.y / k)) };
      soon(() => { paint(); paintLive(); });
      return;
    }
    const g = live.current; if (!g) return;
    const many = e.nativeEvent.getCoalescedEvents?.() || [];
    for (const q of many.length ? many : [e]) {
      const [x, y] = onPaper(at(q));
      if (g.list) wipe(x, y);
      else if (Math.hypot(x - g.p[g.p.length - 2], y - g.p[g.p.length - 1]) * scale() > 1.5) g.p.push(x, y);
    }
    if (g.p) soon(paintLive);
  };
  const up = (e) => {
    if (!hands.current.delete(e.pointerId)) return;
    if (hands.current.size) return;
    pinch.current = null;
    const g = live.current; live.current = null;
    if (!g) return;
    if (g.list) { now.current.strokes = g.was; if (g.list !== g.was) change(g.list); }
    else change([...now.current.strokes, g]);
  };

  const tool = "flex items-center justify-center active:opacity-60", bar = { background: t.bg, color: t.text };
  return (
    <div className="fixed inset-0 z-[80] flex flex-col select-none" data-no-tr role="dialog" aria-label={L("Draw", "ارسم")} style={{ ...bar, fontFamily: FONT_UI, maxWidth: 480, margin: "0 auto", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div className="flex items-center justify-between gap-3 px-4" style={{ paddingTop: "env(safe-area-inset-top)", borderBottom: `1px solid ${t.line}` }}>
        {status === "failed" ? <button onClick={() => { const last = kept.current; kept.current = now.current.strokes; onClose(last); }} className="text-[15px] active:opacity-60" style={{ minHeight: 52, textAlign: "start", color: t.red }}>{L("Leave", "اخرج")}</button>
        : <button onClick={() => strokes.length && change([])} disabled={!strokes.length} className="text-[15px] active:opacity-60" style={{ minHeight: 52, minWidth: 64, textAlign: "start", color: t.red, opacity: strokes.length ? 1 : 0.35 }}>{L("Clear", "امسح الكل")}</button>}
        <span className="text-[13px] text-center" role="status" style={{ color: status === "failed" ? t.red : t.textSoft }}>{status === "saving" ? L("Saving…", "بيحفظ…") : status === "saved" ? L("Saved", "اتحفظ") : status === "failed" ? L("Not saved. Done tries again, Leave drops it", "ما اتحفظش. تم = جرّب تاني، اخرج = من غير حفظ") : ""}</span>
        <button onClick={done} className="text-[15px] font-semibold active:opacity-60" style={{ minHeight: 52, minWidth: 64, textAlign: "end", color: t.blue }}>{L("Done", "تم")}</button>
      </div>
      <div className="relative flex-1 min-h-0 overflow-hidden" style={{ touchAction: "none", cursor: "crosshair" }} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up}>
        <canvas ref={paper} className="absolute inset-0 w-full h-full" /><canvas ref={wet} className="absolute inset-0 w-full h-full" />
        {!strokes.length && <p className="absolute inset-x-0 text-center text-[14px] pointer-events-none px-8" style={{ top: "42%", color: t.textSoft, lineHeight: "22px" }}>{L("Draw or write with one finger. Use two to move the paper or zoom in.", "ارسم أو اكتب بصباع واحد. وبصباعين حرّك الورقة أو قرّب.")}</p>}
      </div>
      <div className="flex items-center justify-between px-3" dir="ltr" style={{ borderTop: `1px solid ${t.line}`, paddingTop: 6, paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}>
        {COLOURS.map((c) => { const on = !rub && colour === c; return (
          <button key={c} onClick={() => { setColour(c); setRub(false); }} aria-label={L(...NAMES[c])} aria-pressed={on} className={`l-keep rounded-full ${tool}`} style={{ width: 38, height: 46 }}>
            <span className="rounded-full flex items-center justify-center" style={{ width: 32, height: 32, border: `2px solid ${on ? t.text : "transparent"}` }}><span className="rounded-full" style={{ width: 22, height: 22, background: t[c] }} /></span></button>); })}
        <button onClick={() => { setWidth((width + 1) % 3); setRub(false); }} aria-label={L("Pen width", "سُمك القلم")} className={tool} style={{ width: 44, height: 46 }}><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M4 18C9 6 15 22 22 8" fill="none" stroke={t.text} strokeWidth={[1.6, 3.2, 6][width]} strokeLinecap="round" /></svg></button>
        <button onClick={() => setRub(!rub)} aria-label={L("Eraser", "أستيكة")} aria-pressed={rub} className={tool} style={{ width: 44, height: 46, borderRadius: 12, background: rub ? t.ink : "transparent", color: rub ? "#fff" : t.text }}><Eraser size={22} /></button>
        <button onClick={undo} disabled={!past.length} aria-label={L("Undo", "ارجع خطوة")} className={tool} style={{ width: 42, height: 46, opacity: past.length ? 1 : 0.3 }}><Undo2 size={22} /></button>
        <button onClick={redo} disabled={!next.length} aria-label={L("Redo", "رجّعها")} className={tool} style={{ width: 42, height: 46, opacity: next.length ? 1 : 0.3 }}><Redo2 size={22} /></button>
      </div>
    </div>
  );
}
