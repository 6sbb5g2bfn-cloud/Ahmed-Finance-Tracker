import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight, NotebookPen, PenLine, Plus, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtDate, uid } from "../lib/utils";
import { L, WORDS, count, isAr } from "../lib/i18n";
import { savedPlans, blankPlan, newLine, isBlank, planTotals, dueLines } from "../lib/plans";
import { POT_LOOKS } from "../lib/pots";
import { Screen, EmptyState, ConfirmDialog } from "../components/ui";
import { AmountInput } from "../components/Calc";
import { cardBg, money, Num } from "../components/Wallet";
import { More } from "../places/ideas";
import SketchBoard, { SketchView } from "../components/Sketch";

/* خططي — a place to think out loud: write freely, add what may come in and go
   out, and see what's left. It never touches your real numbers. */

const LOOKS = ["sand", "sage", "mauve", "blue", "rose", "teal"];
const lookOf = (id) => LOOKS[[...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) % LOOKS.length];
const leftLabel = (T) => (T.in > 0 ? (T.left >= 0 ? L("Left", "الباقي") : L("Short by", "ناقص")) : L("Going out", "خارج"));
const leftValue = (T) => (T.in > 0 ? Math.abs(T.left) : T.out);

export default function PlansScreen({ state, fxRates, onOpen, onWhatIf }) {
  const t = useTheme();
  const plans = savedPlans(state), main = state.meta.currency;
  const add = () => onOpen(uid(), ""), draw = () => onOpen(uid(), "", true);
  const drawBtn = <button onClick={draw} className="flex-1 flex items-center justify-center gap-2 rounded-[18px] text-[15px] font-semibold active:opacity-70" style={{ minHeight: 52, color: t.text, border: `1px solid ${t.lineStrong}` }}><PenLine size={18} /> {L("Draw", "ارسم")}</button>;
  return (
    <Screen band={{ look: "sand", seal: "rise", name: L("Plans", "الخطط"), text: plans.length ? count(plans.length, "plan", WORDS.plan) : L("A blank page", "ورقة فاضية"), sub: L("Room to think it through", "مساحة تفكّر فيها براحتك") }}>
      {t.lux ? <div style={{ height: 8 }} /> : <div className="px-4 pt-3 pb-1" data-no-tr>
        <h1 className="text-[24px] font-bold" style={{ fontFamily: FONT_DISPLAY, lineHeight: "30px" }}>{L("My plans", "خططي")}</h1>
        <div className="text-[13px] mt-1" style={{ color: t.textSoft, lineHeight: "19px" }}>{L("A place to think. Nothing here is recorded or changes your numbers.", "مساحة للتفكير. مفيش حاجة هنا بتتسجل أو بتغيّر أرقامك.")}</div>
      </div>}
      {!plans.length ? <>
        {t.lux ? <div className="px-5" data-no-tr style={{ marginTop: 18 }}><div style={{ fontSize: 16, fontWeight: 500, lineHeight: "24px" }}>{L("What are you thinking about?", "بتفكر في إيه؟")}</div>
          <div style={{ fontSize: 14, lineHeight: "22px", color: t.textSoft, marginTop: 5 }}>{L("The next salary and where it could go, a trip, a big buy. Write it down and it adds up for you.", "المرتب الجاي وممكن يروح فين، سفرية، حاجة كبيرة عايز تشتريها. اكتبها وهي تتجمع لوحدها.")}</div></div>
        : <EmptyState icon={<NotebookPen size={34} strokeWidth={1.3} />} title={L("What are you thinking about?", "بتفكر في إيه؟")}
          subtitle={L("The next salary and where it could go, a trip, a big buy. Write it down and it adds up for you.", "المرتب الجاي وممكن يروح فين، سفرية، حاجة كبيرة عايز تشتريها. اكتبها وهي تتجمع لوحدها.")}
          actionLabel={L("New plan", "خطة جديدة")} onAction={add} />}
        <div className="px-4 flex gap-2.5 mt-5" data-no-tr>{t.lux && <button onClick={add} className="flex-1 flex items-center justify-center gap-2 rounded-[18px] text-[15px] font-semibold active:opacity-80" style={{ minHeight: 52, background: t.ink, color: "#fff" }}><Plus size={18} /> {L("New plan", "خطة جديدة")}</button>}{drawBtn}</div>
      </> : (
        <div className="px-4 mt-4 flex flex-col gap-3" data-no-tr>
          {plans.map((p) => {
            const T = planTotals(p, main, fxRates), k = POT_LOOKS[lookOf(p.id)];
            const words = p.note.trim() || p.lines.filter((l) => l.text.trim()).map((l) => l.text.trim()).join(L(", ", "، ")) || (p.drawn ? L("A drawing", "رسمة") : "");
            return (
              <button key={p.id} onClick={() => onOpen(p.id, p.title.trim())} className="w-full rounded-[22px] text-start active:opacity-80" style={{ background: cardBg(lookOf(p.id)), color: k.ink, padding: "16px 18px" }}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[16px] font-semibold truncate"><bdi>{p.title.trim() || L("Untitled", "من غير اسم")}</bdi></span>
                  <span className="shrink-0 flex items-center gap-1.5 text-[12px]" style={{ color: k.sub }}>{p.drawn && <PenLine size={14} aria-label={L("Has a drawing", "فيها رسمة")} />}{fmtDate(p.at.slice(0, 10))}</span>
                </span>
                {words && <span dir="auto" className="l-cut block text-[13px] mt-1 truncate" style={{ color: k.sub }}>{words.split("\n")[0]}</span>}
                {T.any && <span className="flex items-baseline justify-between gap-3 mt-3 pt-3 text-[13px]" style={{ borderTop: `1px solid ${k.ink}1F` }}>
                  <span>{leftLabel(T)}</span><Num className="text-[17px] font-bold">{money(leftValue(T))} <span className="text-[12px] font-medium" style={{ color: k.sub }}>{main}</span></Num></span>}
              </button>
            );
          })}
          <div className="flex gap-2.5"><button onClick={add} className="flex-1 flex items-center justify-center gap-2 rounded-[18px] text-[15px] font-semibold active:opacity-80" style={{ minHeight: 52, background: t.ink, color: "#fff" }}><Plus size={18} /> {L("New plan", "خطة جديدة")}</button>{drawBtn}</div>
        </div>
      )}
      {t.lux && <More p={{ more: [{ id: "whatif", label: L("What if I spent less?", "ماذا لو صرفت أقل؟"), on: onWhatIf }] }} />}
    </Screen>
  );
}

function Grow({ value, onChange, placeholder, style }) { // a note that grows with what you write
  const ref = useRef(null);
  useLayoutEffect(() => { const e = ref.current; if (e) { e.style.height = "0"; e.style.height = `${Math.max(96, e.scrollHeight)}px`; } }, [value]);
  return <textarea ref={ref} dir="auto" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="block w-full bg-transparent outline-none resize-none text-[16px]" style={{ lineHeight: "26px", ...style }} />;
}

export function PlanPage({ state, fxRates, id, onSave, onDelete, draw, loadSketch, saveSketch }) {
  const t = useTheme();
  const main = state.meta.currency;
  const curs = [...new Set([main, ...state.accounts.filter((a) => a.status === "active").map((a) => a.currency).filter(Boolean)])];
  const usual = curs.find((c) => c !== main) || main; // salary usually comes in the other currency
  const [plan, setPlan] = useState(() => savedPlans(state).find((p) => p.id === id) || { ...blankPlan(id, main), lines: [newLine(true, usual), newLine(false, main)] });
  const [status, setStatus] = useState(""); // "" | "saving" | "saved"
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const [fresh, setFresh] = useState(null); // the line just added gets the cursor
  // the drawing: null while it loads, "failed" if it couldn't
  const [strokes, setStrokes] = useState(plan.drawn ? null : []), [board, setBoard] = useState(!!draw && !plan.drawn);
  const fetchSketch = () => { setStrokes(null); loadSketch().then(setStrokes, () => setStrokes("failed")); };
  useEffect(() => { if (plan.drawn) fetchSketch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const keepSketch = async (list) => { const ok = await saveSketch(list); if (ok && !!latest.current.drawn !== list.length > 0) change({ ...latest.current, drawn: list.length > 0 }); return ok; };
  const latest = useRef(plan), timer = useRef(null), dirty = useRef(false), gone = useRef(false), put = useRef(onSave);
  put.current = onSave;
  const flush = async () => {
    clearTimeout(timer.current);
    if (!dirty.current || gone.current) return;
    dirty.current = false;
    if (isBlank(latest.current)) return;
    setStatus("saving");
    await put.current({ ...latest.current, at: new Date().toISOString() });
    setStatus((s) => (s === "saving" ? "saved" : s));
  };
  const change = (next) => { latest.current = next; dirty.current = true; setPlan(next); setStatus("saving"); clearTimeout(timer.current); timer.current = setTimeout(flush, 900); };
  useEffect(() => { // leaving the page, or the app, saves at once
    const hide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); flush(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (lid, patch) => change({ ...plan, lines: plan.lines.map((l) => (l.id === lid ? { ...l, ...patch } : l)) });
  const add = (isIn) => { const l = newLine(isIn, isIn ? usual : main); setFresh(l.id); change({ ...plan, lines: [...plan.lines, l] }); };
  const drop = (lid) => change({ ...plan, lines: plan.lines.filter((l) => l.id !== lid) });
  const bring = () => {
    const more = dueLines(state, plan, fxRates);
    if (!more.length) { setNote(L("Everything due in the next 31 days is already here.", "كل المستحق في الـ31 يوم الجايين موجود هنا.")); return; }
    setNote("");
    change({ ...plan, lines: [...plan.lines.filter((l) => l.in || l.text.trim() || l.amount), ...more] });
  };
  const T = planTotals(plan, main, fxRates), look = lookOf(id), k = POT_LOOKS[look];
  const rows = (isIn) => plan.lines.filter((l) => l.in === isIn);
  const Line = (l) => (
    <div key={l.id} className="flex items-center gap-2" style={{ minHeight: 48, borderBottom: `1px solid ${t.line}` }}>
      <input dir="auto" autoFocus={fresh === l.id} value={l.text} onChange={(e) => set(l.id, { text: e.target.value })} placeholder={l.in ? L("Salary I expect", "المرتب المتوقع") : L("What for", "على إيه")}
        className="flex-1 min-w-0 bg-transparent outline-none text-[15px] py-3" style={{ color: t.text, textAlign: isAr() ? "right" : "left" }} />
      <AmountInput value={l.amount} onChange={(v) => set(l.id, { amount: v })} placeholder="0" aria-label={L("Amount", "المبلغ")} dir="ltr"
        className="bg-transparent outline-none text-[15px] font-semibold py-3 text-end" style={{ width: 88, color: t.text }} />
      <button onClick={() => set(l.id, { cur: curs[(curs.indexOf(l.cur) + 1) % curs.length] })} aria-label={L(`Currency: ${l.cur}`, `العملة: ${l.cur}`)} className="shrink-0 text-[12px] font-medium active:opacity-60" style={{ width: 34, height: 44, color: curs.length > 1 ? t.ink : t.textSoft }}>{l.cur}</button>
      <button onClick={() => drop(l.id)} aria-label={L("Remove this line", "احذف السطر")} className="shrink-0 flex items-center justify-center active:opacity-60" style={{ width: 28, height: 44, marginInlineEnd: -6 }}><X size={15} color={t.textFaint} /></button>
    </div>
  );
  const link = "text-[14px] font-semibold active:opacity-60 flex items-center gap-1.5";
  return (
    <Screen>
      <div className="px-4 pt-2" data-no-tr>
        <div className="flex items-center gap-3">
          <input dir="auto" value={plan.title} onChange={(e) => change({ ...plan, title: e.target.value })} placeholder={L("Name this plan", "اسم الخطة")} aria-label={L("Plan name", "اسم الخطة")}
            className="flex-1 min-w-0 bg-transparent outline-none text-[24px] font-bold py-1" style={{ fontFamily: FONT_DISPLAY, color: t.text, textAlign: isAr() ? "right" : "left" }} />
          <span className="shrink-0 text-[12px]" style={{ color: t.textFaint }}>{status === "saving" ? L("Saving…", "بيحفظ…") : status === "saved" ? L("Saved", "اتحفظ") : ""}</span>
        </div>
        <div className="mt-2"><Grow value={plan.note} onChange={(v) => change({ ...plan, note: v })} placeholder={L("Write whatever you’re thinking…", "اكتب اللي بتفكر فيه براحتك…")} style={{ color: t.text }} /></div>

        {strokes === null ? <div className="mt-3 text-[14px]" style={{ color: t.textSoft, minHeight: 46 }}>{L("Loading your drawing…", "بيفتح رسمتك…")}</div>
          : strokes === "failed" ? <button onClick={fetchSketch} className={link} style={{ minHeight: 46, color: t.red }}>{L("The drawing didn’t load. Try again", "الرسمة ما فتحتش. جرّب تاني")}</button>
          : strokes.length ? <button onClick={() => setBoard(true)} aria-label={L("Open your drawing", "افتح رسمتك")} className="block w-full mt-3 active:opacity-80" style={{ background: t.bg, border: `1px solid ${t.line}`, borderRadius: 20, padding: 12 }}><SketchView strokes={strokes} /></button>
          : <button onClick={() => setBoard(true)} className="w-full mt-3 flex items-center justify-center gap-2 text-[15px] font-semibold active:opacity-70" style={{ minHeight: 52, borderRadius: 16, border: `1px solid ${t.lineStrong}`, color: t.text }}><PenLine size={19} /> {L("Draw with your finger", "ارسم بإيدك")}</button>}

        <div className="mt-6 text-[13px] font-semibold" style={{ color: t.textSoft }}>{L("Coming in", "داخل")}</div>
        {rows(true).map(Line)}
        <button onClick={() => add(true)} className={link} style={{ minHeight: 46, color: t.ink }}><Plus size={16} /> {L("Add", "ضيف")}</button>

        <div className="mt-3 text-[13px] font-semibold" style={{ color: t.textSoft }}>{L("Going out", "خارج")}</div>
        {rows(false).map(Line)}
        <div className="flex items-center justify-between gap-3">
          <button onClick={() => add(false)} className={link} style={{ minHeight: 46, color: t.ink }}><Plus size={16} /> {L("Add", "ضيف")}</button>
          <button onClick={bring} className={link} style={{ minHeight: 46, color: t.ink }}>{L("Bring in what’s due", "هات المستحق عليّ")} <ChevronRight size={15} className="rtl:rotate-180" /></button>
        </div>
        {note && <div className="text-[12.5px]" style={{ color: t.textSoft }}>{note}</div>}

        {T.any && (
          <div className="mt-4 rounded-[22px]" style={{ background: cardBg(look), color: k.ink, padding: "16px 18px" }}>
            {T.in > 0 && <div className="flex justify-between text-[13px]" style={{ color: k.sub }}><span>{L("Coming in", "داخل")}</span><Num>{money(T.in)}</Num></div>}
            {T.in > 0 && <div className="flex justify-between text-[13px] mt-1.5" style={{ color: k.sub }}><span>{L("Going out", "خارج")}</span><Num>{T.out > 0 ? "−" : ""}{money(T.out)}</Num></div>}
            <div className="flex items-end justify-between gap-3" style={T.in > 0 ? { marginTop: 12, paddingTop: 12, borderTop: `1px solid ${k.ink}1F` } : undefined}>
              <span className="text-[14px] font-semibold" style={{ lineHeight: "28px" }}>{leftLabel(T)}</span>
              <span className="text-end"><Num className="block" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 28, lineHeight: "32px", letterSpacing: -0.6 }}>{money(leftValue(T))} <span style={{ fontSize: 13, fontWeight: 500, letterSpacing: 0, color: k.sub }}>{main}</span></Num>
                {T.leftOther != null && <Num className="block text-[12.5px] mt-0.5" style={{ color: k.sub }}>≈ {money(T.in > 0 ? Math.abs(T.leftOther) : -T.leftOther)} {T.other}</Num>}</span>
            </div>
          </div>
        )}
        <div className="mt-4 text-[12px]" style={{ color: t.textFaint, lineHeight: "18px" }}>{L("Only a plan: nothing here is recorded or changes your numbers.", "خطة بس: مفيش حاجة هنا بتتسجل أو بتغيّر أرقامك.")}</div>
        {savedPlans(state).some((p) => p.id === id) && <button onClick={() => setConfirm(true)} className="mt-2 text-[14px] font-medium active:opacity-60" style={{ minHeight: 46, color: t.red }}>{L("Delete this plan", "احذف الخطة")}</button>}
      </div>
      {board && Array.isArray(strokes) && <SketchBoard initial={strokes} onSave={keepSketch} onClose={(list) => { setStrokes(list); setBoard(false); }} />}
      <ConfirmDialog open={confirm} title={L("Delete this plan?", "تحذف الخطة؟")} message={L("What you wrote here goes for good. Your numbers aren’t affected.", "اللي كتبته هنا هيتمسح نهائي. أرقامك مش هتتأثر.")} confirmLabel={L("Delete", "احذف")}
        onCancel={() => setConfirm(false)} onConfirm={() => { gone.current = true; clearTimeout(timer.current); setConfirm(false); onDelete(id); }} />
    </Screen>
  );
}
