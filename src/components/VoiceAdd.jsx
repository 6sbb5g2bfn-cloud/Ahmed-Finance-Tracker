import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Mic } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { todayISO } from "../lib/utils";
import { L, speech } from "../lib/i18n";
import * as db from "../lib/db";

/* Say (or type) what you paid. One thing, "دفعت ٢٠٠ بنزين من الراجحي", fills the form;
   a whole day, "تاكسي ٢٥ كاش، سوبر ماركت ٨٧، وقهوة ١٢", becomes a list to check (onMany).
   Hold the mic to talk; where the browser has no speech recognition, the keyboard's own
   dictation works in the text box. */
export default function VoiceAdd({ onFill, onMany, more }) {
  const t = useTheme(), ar = speech() !== "en";
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const rec = useRef(null), box = useRef(null);
  const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  useLayoutEffect(() => { // the box grows with what's in it
    const el = box.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 168)}px`; }
  }, [text]);

  const parse = async (said) => {
    const s = (said ?? text).trim();
    if (!s || busy) return;
    setBusy(true); setErr(null);
    try {
      const token = await db.accessToken();
      const resp = await fetch("/api/parse-text", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ text: s, today: todayISO() }) });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(resp.status === 422 ? L("I found no amount in that. Try: taxi 25, lunch 40", "ملقتش مبلغ في الكلام. جرّب: تاكسي ٢٥، غدا ٤٠") : data.error || L("Couldn’t read that. Try again.", "مقدرتش أقراه. جرّب تاني."));
      const list = data.entries || [data];
      if (onMany && (list.length > 1 || list[0].arrived || !onFill)) onMany(list, s); else onFill(list[0]);
      setText("");
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const start = (e) => {
    e.preventDefault();
    if (!SR || listening || busy) return;
    const r = new SR();
    r.lang = speech() === "en" ? "en-US" : "ar-EG"; r.interimResults = true; r.continuous = true;
    let final = "";
    r.onresult = (ev) => { let s = ""; for (const res of ev.results) s += res[0].transcript; final = s; setText(s); };
    r.onerror = () => setListening(false);
    r.onend = () => { setListening(false); if (final.trim()) parse(final); };
    rec.current = r; setErr(null); setText(""); setListening(true);
    navigator.vibrate?.(10);
    try { r.start(); } catch { setListening(false); }
  };
  const stop = () => { if (rec.current && listening) rec.current.stop(); };

  return (
    <div className="mb-5" data-tour="say" data-no-tr>
      <div className={t.lux ? "l-field flex items-center gap-1" : "rounded-2xl p-2.5 flex items-center gap-2"} style={t.lux ? { minHeight: 48 } : { background: t.bgAlt, border: `1px solid ${t.line}` }}>
        {SR && (
          <button onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} aria-label={L("Hold to talk", "اضغط مطوّل واتكلم")}
            className="l-keep rounded-full flex items-center justify-center shrink-0 select-none self-start" style={{ width: 42, height: 42, marginTop: t.lux ? 3 : 0, background: listening ? t.red : t.lux ? "transparent" : t.ink, touchAction: "none",
              boxShadow: listening ? `0 0 0 6px ${t.red}33` : "none", transition: "all .2s", marginInlineStart: t.lux ? -10 : 0 }}>
            <Mic size={t.lux ? 23 : 18} color={t.lux && !listening ? t.text : "#fff"} />
          </button>
        )}
        <textarea ref={box} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); parse(); } }} dir={ar ? "rtl" : "auto"} enterKeyHint="go"
          aria-label={L("Say or type what you paid", "قول أو اكتب اللي دفعته")}
          placeholder={listening ? (ar ? "بسمعك…" : "Listening…") : more ? (ar ? "وإيه كمان؟" : "And what else?") : ar ? "اكتب حاجة أو اليوم كله: تاكسي ٢٥، غدا ٤٠" : "One thing or your whole day: taxi 25, lunch 40"}
          className="flex-1 min-w-0 bg-transparent outline-none text-[15px] resize-none" style={{ color: t.text, lineHeight: "24px", padding: "12px 0" }} />
        {text.trim() && !listening && (
          <button onClick={() => parse()} disabled={busy} aria-label={L("Read it", "اقراه")} className="l-keep rounded-full flex items-center justify-center shrink-0 self-end active:opacity-70" style={{ width: 36, height: 36, marginBottom: 6, background: t.ink }}>
            {busy ? <Loader2 size={18} color="#fff" className="animate-spin" /> : <ArrowUp size={19} color="#fff" />}
          </button>
        )}
      </div>
      {err && <div className="mt-2 text-[13px]" role="alert" style={{ color: t.red }}>{err}</div>}
    </div>
  );
}
