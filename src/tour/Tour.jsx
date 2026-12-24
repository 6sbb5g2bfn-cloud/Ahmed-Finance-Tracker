import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, List, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { IconBtn } from "../components/Ledger";
import { Seal } from "../components/Wallet";
import { FONT_UI } from "../lib/constants";
import { L, WORDS, count } from "../lib/i18n";
import { CARD_LOOKS, POT_LOOKS } from "../lib/pots";
import { BASICS, CHAPTERS } from "./chapters";
import { Main, Page, Quiet } from "./Page";

/* The tour: the real pages, on an example, with one part lit at a time and a card that says what it's
   for. Each step names its page, so going back, jumping to a chapter or tapping ahead always lands
   right. On some steps you do the thing yourself: the lit part takes the tap. */

const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (at) => (at[0] === "$" ? `[data-sec="${at.slice(1)}"]` : /^[\w-]+$/.test(at) ? `[data-tour="${at}"]` : at);
const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
const find = (at) => [].concat(at || []).map((a) => [...document.querySelectorAll(css(a))].find(seen)).filter(Boolean);
const around = (els) => els.map((e) => e.getBoundingClientRect()).reduce((a, r) => ({ x: Math.min(a.x, r.left), y: Math.min(a.y, r.top), x2: Math.max(a.x2, r.right), y2: Math.max(a.y2, r.bottom) }), { x: 1e5, y: 1e5, x2: -1e5, y2: -1e5 });
const press = (el) => (el?.matches("button") ? el : el?.querySelector("button"))?.click();
// what scrolls the part: a pop-up's own page, or the window (null)
function scroller(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 4) return p;
  return null;
}
const window4 = ({ x, y, x2, y2, r }) => `M${x + r} ${y}H${x2 - r}A${r} ${r} 0 0 1 ${x2} ${y + r}V${y2 - r}A${r} ${r} 0 0 1 ${x2 - r} ${y2}H${x + r}A${r} ${r} 0 0 1 ${x} ${y2 - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/* One step: the page, the light on it, and the card. */
function Step({ show, chapter, n, currency, onNext, onBack, onList, onClose, next, first }) {
  const t = useTheme(), step = chapter.steps[n], key = `${chapter.id}${n}`, text = typeof step.x === "function" ? step.x(currency) : step.x;
  const root = useRef(null), card = useRef(null), dark = useRef(null), hole = useRef(null), ring = useRef(null), finger = useRef(null), box = useRef(null), go = useRef(onNext), going = useRef(false);
  go.current = onNext;

  // The page for this step, and anything it needs first.
  useLayoutEffect(() => { show(typeof step.on === "function" ? step.on() : step.on, step.over || null); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0, last = 0, els = [], placed = false, over = false, quiet = 0, where = "", pane = null, edge = 14, top = 10, foot = 12, ch = 0;
    const born = performance.now(), slow = still();
    const setUp = () => {
      const [what, id] = step.set || [];
      if (what === "front") { const c = document.querySelector(`[data-tour="card-${id}"]`); if (c && !c.hasAttribute("data-front")) press(c.querySelector(`[data-tour="strip-${id}"]`)); }
      if (what === "fill" && !document.querySelector('[data-tour="pot-from"]')) press(document.querySelector('[data-tour="pot-quick"]'));
      // a pop-up the page opened itself: there for the step that's about it, gone for the others
      const pops = document.querySelectorAll(".l-sheet");
      if (what === "open") { if (!pops.length) press(find("section[data-sec] button")[0]); }
      else if (pops.length > (step.over ? 1 : 0)) pops[0].querySelector(".l-sheet-head button")?.click();
    };
    const ready = setTimeout(setUp, 60);
    // where the card goes, and how far to scroll so the part shows beside it
    const place = () => {
      const pads = getComputedStyle(root.current), H = window.innerHeight;
      top = parseFloat(pads.paddingTop) + 10; foot = parseFloat(pads.paddingBottom) + 12; ch = card.current.offsetHeight; pane = els.length ? scroller(els[0]) : null;
      edge = step.round ? 99 : els.length === 1 ? parseFloat(getComputedStyle(els[0]).borderTopLeftRadius) || 14 : 18;
      let up = false;
      if (els.length) {
        const r = around(els), h = r.y2 - r.y, bar = !pane && !!els[0].closest("nav, .l-sheet"); // it stays where it is
        const room = H - foot - ch - 18; // the card sits under this line
        const least = pane ? -pane.scrollTop : -window.scrollY, most = pane ? pane.scrollHeight - pane.clientHeight - pane.scrollTop : Math.max(0, document.documentElement.scrollHeight - H - window.scrollY);
        const roof = pane ? Math.max(top, pane.getBoundingClientRect().top + 6) : top; // a pop-up's title stays over its page
        const fit = (lo, hi) => Math.max(least, Math.min(most, r.y - (h + 20 <= hi - lo ? lo + (hi - lo - h) * 0.4 : lo + 8)));
        const shows = (d, lo, hi) => Math.min(r.y2 - d, hi) - Math.max(r.y - d, lo); // how much of it is left in view
        let by = bar ? 0 : fit(roof, room);
        const by2 = bar ? 0 : fit(Math.max(roof, top + ch + 18), H - foot);
        if (shows(by, roof, room) < h * 0.8 && shows(by2, top + ch + 9, H) > shows(by, roof, room) + 12) { up = true; by = by2; }
        if (Math.abs(by) > 2) (pane || window).scrollTo({ top: (pane ? pane.scrollTop : window.scrollY) + by, behavior: slow ? "auto" : "smooth" });
      }
      over = up;
      card.current.style.transform = `translateY(${up ? top : H - foot - ch}px)`;
      card.current.style.opacity = 1;
    };
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const W = window.innerWidth, H = window.innerHeight, dt = Math.min(50, now - (last || now)); last = now;
      if (!els.length || els.some((e) => !e.isConnected)) els = find(step.at);
      if (!placed) { // once the part is there and has stopped moving: a page comes in, a pop-up slides up
        const r = els.length ? around(els) : null, at = r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.y2)}` : "";
        if (at !== where) { where = at; quiet = now; }
        if (r ? now - quiet > 110 || now - born > 1400 : now - born > 1400) { placed = true; place(); }
      }
      let to = null;
      if (els.length && placed) {
        const r = around(els), pad = step.at === "head" ? 0 : step.round ? 2 : 7, p = pane?.getBoundingClientRect();
        if (p) { r.y = Math.max(r.y, p.top + pad); r.y2 = Math.min(r.y2, p.bottom - pad); }
        to = { x: Math.max(5, r.x - pad), y: Math.max(5, r.y - pad), x2: Math.min(W - 5, r.x2 + pad), y2: Math.min(H - 5, r.y2 + pad) };
        if (over) to.y = Math.max(to.y, top + ch + 9); else to.y2 = Math.min(to.y2, H - foot - ch - 9); // never under the card
        if (to.y2 - to.y < 12) to = null; else to.r = Math.max(8, Math.min(edge + pad, step.round ? 99 : 30, (to.x2 - to.x) / 2, (to.y2 - to.y) / 2));
      }
      const was = box.current;
      let b = was;
      if (to) {
        const k = slow || !was ? 1 : 1 - Math.exp(-dt / 75);
        b = !was ? to : Object.fromEntries(Object.keys(to).map((q) => [q, was[q] + (to[q] - was[q]) * k]));
        if (!was && !slow) { const cx = (to.x + to.x2) / 2, cy = (to.y + to.y2) / 2; b = { x: cx - 8, y: cy - 8, x2: cx + 8, y2: cy + 8, r: 8 }; } // the light opens from the middle of it
      } else if (placed || now - born > 1400) b = null;
      box.current = b;
      const cut = b ? window4({ ...b, r: Math.min(b.r, (b.x2 - b.x) / 2, (b.y2 - b.y) / 2) }) : "";
      dark.current.setAttribute("d", `M0 0H${W}V${H}H0Z${cut}`);
      hole.current.setAttribute("d", cut || "M0 0");
      Object.assign(ring.current.style, b ? { opacity: 1, transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.x2 - b.x}px`, height: `${b.y2 - b.y}px`, borderRadius: `${b.r}px` } : { opacity: 0 });
      if (step.drag && placed && finger.current && !slow) {
        const [p, q] = step.drag.map((id) => find(id)[0]?.getBoundingClientRect());
        if (p && q) {
          const c = ((now - born) % 2600) / 2600, m = Math.max(0, Math.min(1, (c - 0.22) / 0.46)), s = m < 0.5 ? 2 * m * m : 1 - (2 - 2 * m) ** 2 / 2, mid = (r) => [r.left + r.width / 2, r.top + r.height / 2], [ax, ay] = mid(p), [bx, by] = mid(q);
          Object.assign(finger.current.style, { opacity: c < 0.08 ? c / 0.08 : c > 0.86 ? Math.max(0, (1 - c) / 0.14) : 1, transform: `translate(${ax + (bx - ax) * s - 23}px, ${ay + (by - ay) * s - 23}px) scale(${c > 0.12 && c < 0.72 ? 0.86 : 1})` });
        }
      }
    };
    raf = requestAnimationFrame(draw);
    const again = () => { where = ""; placed = false; };
    window.addEventListener("resize", again);
    // you do it yourself: a tap on the lit part does what it does, and the tour goes on
    let gone = 0;
    going.current = false;
    const tapped = (e) => { if (step.tap && !going.current && find(step.at).some((x) => x.contains(e.target)) && e.target.closest("button")) { going.current = true; gone = setTimeout(() => go.current(), 420); } };
    document.addEventListener("click", tapped, true);
    card.current?.focus({ preventScroll: true });
    return () => { cancelAnimationFrame(raf); clearTimeout(ready); clearTimeout(gone); window.removeEventListener("resize", again); document.removeEventListener("click", tapped, true); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const forward = useCallback(() => { if (going.current) return; if (step.tap) press(find(step.at)[0]); if (!going.current) onNext(); }, [key, onNext]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); else if (e.key === (L("r", "l") === "r" ? "ArrowRight" : "ArrowLeft")) forward(); else if (e.key === (L("r", "l") === "r" ? "ArrowLeft" : "ArrowRight") && !first) onBack(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [forward, onBack, onClose, first]);
  useEffect(() => { // the page under the tour doesn't scroll by itself
    const el = root.current, stop = (e) => { if (!card.current?.contains(e.target)) e.preventDefault(); };
    el.addEventListener("touchmove", stop, { passive: false }); el.addEventListener("wheel", stop, { passive: false });
    return () => { el.removeEventListener("touchmove", stop); el.removeEventListener("wheel", stop); };
  }, []);

  const k = POT_LOOKS[chapter.look];
  return (
    <div ref={root} className="fixed inset-0 z-[90]" data-no-tr style={{ pointerEvents: "none", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)", fontFamily: FONT_UI }}>
      <svg className="absolute inset-0 w-full h-full" aria-hidden="true" style={{ touchAction: "none" }}>
        <path ref={dark} fill={t.dark ? "rgba(0,0,0,.72)" : "rgba(10,16,26,.62)"} fillRule="evenodd" style={{ pointerEvents: "fill" }} />
        <path ref={hole} fill="transparent" onClick={step.tap ? undefined : onNext} style={{ pointerEvents: step.tap ? "none" : "fill" }} />
      </svg>
      <span ref={ring} aria-hidden="true" className={`absolute top-0 left-0 ${step.tap ? "tour-tap" : ""}`} style={{ opacity: 0, boxSizing: "border-box", border: "1.5px solid rgba(255,255,255,.9)", pointerEvents: "none" }} />
      {step.drag && <span ref={finger} aria-hidden="true" className="absolute top-0 left-0 rounded-full" style={{ opacity: 0, width: 46, height: 46, background: "rgba(255,255,255,.42)", border: "2px solid #fff", boxShadow: "0 6px 18px rgba(8,14,24,.4)" }} />}
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} className="absolute top-0 mx-auto outline-none" style={{ insetInline: 12, maxWidth: 456, opacity: 0, pointerEvents: "auto", background: t.bg, color: t.text, borderRadius: 24, padding: "14px 20px 16px", boxShadow: "0 18px 44px -14px rgba(6,12,22,.6)", transition: still() ? "none" : "transform .42s cubic-bezier(.2,.8,.2,1), opacity .25s" }}>
        <div className="flex items-center justify-between" style={{ marginInlineEnd: -10, minHeight: 40 }}>
          <span className="flex items-center min-w-0" style={{ gap: 9, fontSize: 13.5, color: t.textSoft }}><span className="shrink-0"><Seal kind={chapter.seal} color={k.line} size={30} /></span><span className="truncate">{L(...chapter.name)}</span></span>
          <span className="shrink-0 flex"><IconBtn label={L("All the parts", "كل الأجزاء")} onClick={onList}><List size={21} color={t.textSoft} /></IconBtn><IconBtn label={L("Close the tour", "اقفل الجولة")} onClick={onClose}><X size={22} color={t.textSoft} /></IconBtn></span>
        </div>
        <div className="flex" role="img" aria-label={L(`Step ${n + 1} of ${chapter.steps.length}`, `خطوة ${n + 1} من ${chapter.steps.length}`)} style={{ gap: 4, marginTop: 6 }}>{chapter.steps.map((_, i) => <span key={i} className="flex-1" style={{ height: 3, borderRadius: 2, background: i <= n ? k.line : t.line, transition: "background .3s" }} />)}</div>
        <div key={key} className="tour-in" aria-live="polite">
          <h2 id="tour-title" style={{ fontSize: 20, lineHeight: "28px", fontWeight: 500, marginTop: 14 }}>{L(...step.t)}</h2>
          <p style={{ fontSize: 15, lineHeight: "24px", color: t.textSoft, marginTop: 4 }}>{L(...text)}</p>
        </div>
        <div className="flex items-center" style={{ gap: 10, marginTop: 16 }}>
          {!first && <button onClick={onBack} className="shrink-0 active:opacity-60" style={{ minHeight: 48, padding: "0 16px", marginInlineStart: -16, fontSize: 15, color: t.textSoft }}>{L("Back", "رجوع")}</button>}
          <button onClick={forward} className="l-btn flex-1 active:opacity-80" style={step.tap ? { minHeight: 48, border: `1px solid ${t.lineStrong}`, color: t.text } : { minHeight: 48, background: t.ink, color: "#fff" }}>{next}</button>
        </div>
      </div>
    </div>);
}

function Parts({ done, at, onPick, onClose }) {
  const t = useTheme(), some = done.length > 0, left = CHAPTERS.find((c) => !done.includes(c.id));
  return (
    <Page onClose={onClose} title={L("The tour", "جولة في التطبيق")}>
      <p style={{ fontSize: 15, lineHeight: "24px", color: t.textSoft, marginTop: 4 }}>{L("On an example, so nothing in it touches your account. Take all of it, or the part you want.", "على أرقام مثال، فمفيش حاجة فيها بتلمس حسابك. خدها كلها، أو الجزء اللي عايزه.")}</p>
      <div className="l-card" style={{ marginTop: 20, background: t.card }}>{CHAPTERS.map((c, i) => (
        <button key={c.id} onClick={() => onPick(i)} aria-current={at === i ? "step" : undefined} className="w-full flex items-center text-start active:opacity-60" style={{ gap: 14, minHeight: 60, padding: t.lux ? 0 : "0 16px", borderTop: i ? `1px solid ${t.line}` : "none" }}>
          <span className="shrink-0"><Seal kind={c.seal} color={POT_LOOKS[c.look].line} size={40} /></span>
          <span className="flex-1 min-w-0"><span className="block truncate" style={{ fontSize: 15.5, lineHeight: "22px" }}>{L(...c.name)}</span><span className="block truncate" style={{ fontSize: 13, lineHeight: "18px", color: t.textSoft }}>{L(...c.about)}</span></span>
          {done.includes(c.id) ? <Check size={18} color={t.green} aria-label={L("Seen", "شفته")} /> : <span className="shrink-0" style={{ fontSize: 13, color: t.textSoft }}>{count(c.steps.length, "step", WORDS.step)}</span>}
        </button>))}</div>
      <div style={{ flex: "1 0 20px" }} /><div className="sticky" style={{ bottom: 0, margin: "0 -20px calc(-20px - env(safe-area-inset-bottom))", padding: "14px 20px calc(env(safe-area-inset-bottom) + 18px)", background: t.mist ? `color-mix(in srgb, ${t.bg} 55%, transparent)` : t.bg, backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderTop: `1px solid ${t.mist ? t.glassEdge : t.line}` }}><Main on={() => onPick(left ? CHAPTERS.indexOf(left) : 0)}>{!some || !left ? L("Start from the beginning", "ابدأ من الأول") : L(`Carry on with ${left.name[0]}`, `كمّل من ${left.name[1]}`)}</Main></div>
    </Page>);
}
function Stop({ look, seal, title, text, main, onMain, quiet, onQuiet, onClose }) {
  const t = useTheme();
  return (
    <Page onClose={onClose}>
      <div className="flex-1 flex flex-col justify-center" style={{ paddingBottom: 28 }}>
        <span className="l-stamp"><Seal kind={seal} color={t.dark ? CARD_LOOKS[look].line : POT_LOOKS[look].line} size={112} /></span>
        <h1 id="tour-title" style={{ fontSize: 30, lineHeight: "40px", fontWeight: 400, marginTop: 26 }}>{title}</h1>
        <p style={{ fontSize: 16, lineHeight: "26px", color: t.textSoft, marginTop: 8 }}>{text}</p>
      </div>
      <Main on={onMain}>{main}</Main><Quiet on={onQuiet}>{quiet}</Quiet>
    </Page>);
}

/* `first`: you've just made your account. Opened from Settings, it starts at the list of parts. */
export default function Tour({ show, first, currency, seen: before = [], onLeave }) {
  const [view, setView] = useState(first ? "step" : "list"), [[c, n], setAt] = useState([0, 0]), [done, setDone] = useState(before);
  const chapter = CHAPTERS[c], lastStep = n === chapter.steps.length - 1, lastPart = c === CHAPTERS.length - 1;
  const leave = (add) => onLeave({ seen: done, add: !!add });
  const start = (i) => { setAt([i, 0]); setView("step"); };
  const next = () => {
    if (!lastStep) return setAt([c, n + 1]);
    setDone((d) => (d.includes(chapter.id) ? d : [...d, chapter.id]));
    if (lastPart) return setView("end");
    if (first && c === BASICS - 1) return setView("basics");
    return setAt([c + 1, 0]);
  };
  const back = () => (n ? setAt([c, n - 1]) : c && setAt([c - 1, CHAPTERS[c - 1].steps.length - 1]));

  if (view === "list") return <Parts done={done} at={c} onPick={start} onClose={() => leave()} />;
  if (view === "basics") return <Stop look="gold" seal="sun" title={L("That’s enough to start", "كده تقدر تبدأ")} text={L("What’s left is pots, bills, home money, zakat and your phone: another four minutes. Or take it later, from Settings.", "فاضل الصناديق والفواتير ومصروف البيت والزكاة وموبايلك: حوالي 4 دقايق كمان. أو خدها بعدين من الإعدادات.")}
    main={L("Carry on", "كمّل")} onMain={() => start(BASICS)} quiet={L("Start with my account", "ابدأ بحسابي")} onQuiet={() => leave(true)} onClose={() => leave()} />;
  if (view === "end") return first
    ? <Stop look="sky" seal="mark" title={L("Now yours", "دلوقتي دورك")} text={L("Start with your accounts: what’s in the bank and what’s in your pocket today. Everything else follows from them.", "ابدأ بحساباتك: في البنك كام، وفي جيبك كام النهارده. وكل حاجة بعد كده بتتبني عليهم.")}
      main={L("Add my first account", "ضيف أول حساب")} onMain={() => leave(true)} quiet={L("Later", "بعدين")} onQuiet={() => leave()} />
    : <Stop look="sky" seal="mark" title={L("That’s all of it", "كده شفت كل حاجة")} text={L("Any part of the tour is in Settings whenever you want it again.", "أي جزء من الجولة موجود في الإعدادات وقت ما تحتاجه.")}
      main={L("Back to my account", "ارجع لحسابي")} onMain={() => leave()} quiet={L("See the parts again", "شوف الأجزاء تاني")} onQuiet={() => setView("list")} />;
  return <Step show={show} chapter={chapter} n={n} currency={currency} first={!c && !n} onNext={next} onBack={back} onList={() => setView("list")} onClose={() => leave()}
    next={!lastStep ? L("Next", "التالي") : lastPart ? L("Finish", "خلصنا") : first && c === BASICS - 1 ? L("Next", "التالي") : L(`Next: ${CHAPTERS[c + 1].name[0]}`, `الجاي: ${CHAPTERS[c + 1].name[1]}`)} />;
}
