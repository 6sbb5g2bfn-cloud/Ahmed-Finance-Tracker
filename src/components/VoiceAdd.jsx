import { useRef, useState } from "react";
import { Mic } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import * as db from "../lib/db";

/* Say (or type) the transaction — "دفعت ٢٠٠ بنزين من الراجحي" — and the
   form fills itself. Hold the mic to talk; where the browser has no speech
   recognition, the keyboard's own dictation works in the text box. */
export default function VoiceAdd({ onFill }) {
  const t = useTheme();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const rec = useRef(null);
  const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  const parse = async (said) => {
    const s = (said ?? text).trim();
    if (!s) return;
    setBusy(true); setErr(null);
    try {
      const token = await db.accessToken();
      const resp = await fetch("/api/parse-text", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ text: s }) });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't read that");
      onFill(data); setText("");
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const start = (e) => {
    e.preventDefault();
    if (!SR || listening) return;
    const r = new SR();
    r.lang = "ar-EG"; r.interimResults = true; r.continuous = true;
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
    <div className={t.lux ? "l-field mb-5 flex items-center gap-1" : "mb-4 rounded-2xl p-2.5 flex items-center gap-2"} style={t.lux ? { minHeight: 48 } : { background: t.bgAlt, border: `1px solid ${t.line}` }}>
      {SR && (
        <button onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} aria-label="Hold to talk"
          className="l-keep rounded-full flex items-center justify-center shrink-0 select-none" style={{ width: 42, height: 42, background: listening ? t.red : t.lux ? "transparent" : t.ink, touchAction: "none",
            boxShadow: listening ? `0 0 0 6px ${t.red}33` : "none", transition: "all .2s", marginInlineStart: t.lux ? -10 : 0 }}>
          <Mic size={t.lux ? 23 : 18} color={t.lux && !listening ? t.text : "#fff"} />
        </button>
      )}
      <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && parse()} dir="rtl"
        placeholder={listening ? "بسمعك…" : SR ? "اضغط مطوّل واتكلم، أو اكتب: دفعت ٢٠٠ بنزين" : "اكتب أو استخدم مايك الكيبورد: دفعت ٢٠٠ بنزين"}
        className="flex-1 min-w-0 bg-transparent outline-none text-[13.5px]" style={{ color: t.text }} />
      {(text.trim() && !listening) && <button onClick={() => parse()} disabled={busy} className="px-3 py-2 rounded-xl text-[12.5px] font-semibold shrink-0" style={{ background: t.ink, color: "#fff", opacity: busy ? 0.6 : 1 }}>{busy ? "…" : "املأ"}</button>}
      {err && <div className="text-[11px]" style={{ color: t.red }}>{err}</div>}
    </div>
  );
}
