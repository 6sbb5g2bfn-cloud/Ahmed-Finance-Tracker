import { useLayoutEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { LIGHT, FONT_UI } from "../lib/constants";
import { applyFonts, isLux, loadAppearance, themeTokens } from "../lib/appearance";
import { L, setLang } from "../lib/i18n";
import { PrimaryButton, FieldLabel, TextInput } from "../components/ui";
import { closeOpening, INK_SHEET, sealTop, statusColor } from "../lib/opening";
import { ThemeCtx } from "../context/ThemeContext";

/* The door to the app: the opening sheet with its gold seal, and the form on paper. It wears
   the ledger look for everyone, as nobody's own theme is known yet. */
const t = themeTokens(LIGHT, { theme: "ledger" }, false);

export default function Auth() {
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mine] = useState(loadAppearance); // the last look used on this phone: its font and language
  setLang(mine.lang === "ar" ? "ar" : "en");
  useLayoutEffect(() => {
    applyFonts(mine);
    const root = document.documentElement;
    root.classList.add("lux");
    return () => { root.classList.toggle("lux", isLux(mine)); };
  }, [mine]);
  // the seal glides up from where the opening page had it, and the paper comes up under it
  const seal = useRef(null), paper = useRef(null);
  useLayoutEffect(() => {
    const was = document.getElementById("opening") && sealTop();
    statusColor(INK_SHEET); closeOpening(true);
    if (!was || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !seal.current?.animate) return;
    const y = typeof was === "number" ? was : window.innerHeight * 0.475, box = seal.current.getBoundingClientRect(), ease = "cubic-bezier(.2,.8,.2,1)";
    seal.current.animate([{ transform: `translateY(${y - 105 - box.top}px)` }, { transform: "none" }], { duration: 700, easing: ease });
    paper.current.animate([{ transform: "translateY(60%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 700, easing: ease });
  }, []);

  const joining = mode === "signup";
  const canSubmit = email.trim().length > 3 && password.length >= 6 && !busy;

  const submit = async (e) => {
    e?.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error } = joining ? await supabase.auth.signUp({ email: email.trim(), password }) : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      if (joining) setNotice(L("Account created. If you get an email asking you to confirm, do that first, then sign in.", "الحساب اتعمل. لو وصلك إيميل تأكيد، أكّده الأول وبعدين ادخل."));
    } catch (err) {
      setError(err.message || L("Something went wrong. Try again.", "حصلت مشكلة. جرّب تاني."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ThemeCtx.Provider value={t}>
      <main className="ink-sheet min-h-screen flex flex-col overflow-hidden" data-no-tr style={{ fontFamily: FONT_UI, paddingTop: "env(safe-area-inset-top)" }}>
        <h1 className="flex-1 flex items-center justify-center" style={{ minHeight: 300 }}><img ref={seal} src="/launch/seal.webp" alt="Mega Ledger" width="230" height="300" style={{ width: 230, height: 300, marginTop: 14 }} /></h1>
        <form ref={paper} onSubmit={submit} className="w-full mx-auto px-6 pt-9" style={{ maxWidth: 480, background: t.bg, color: t.text, borderRadius: "24px 24px 0 0", paddingBottom: "calc(env(safe-area-inset-bottom) + 28px)" }}>
          <div><FieldLabel>{L("Email", "الإيميل")}</FieldLabel>
            <TextInput value={email} onChange={setEmail} placeholder="you@example.com" type="email" autoFocus /></div>
          <div className="mt-6"><FieldLabel>{L("Password", "كلمة السر")}</FieldLabel>
            <TextInput value={password} onChange={setPassword} placeholder={L("At least 6 characters", "6 حروف على الأقل")} type="password" /></div>

          {error && <div role="alert" className="mt-4 text-[14px]" style={{ color: t.red }}>{error}</div>}
          {notice && <div role="status" className="mt-4 text-[14px]" style={{ color: t.green }}>{notice}</div>}

          <div className="mt-9">
            <PrimaryButton full disabled={!canSubmit} onClick={submit}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : joining ? L("Create account", "اعمل حساب") : L("Sign in", "ادخل")}
            </PrimaryButton>
          </div>
          <button type="button" onClick={() => { setMode(joining ? "signin" : "signup"); setError(""); setNotice(""); }} className="mt-3 w-full text-[14px] active:opacity-60" style={{ minHeight: 44, color: t.blue }}>
            {joining ? L("I already have an account", "عندي حساب") : L("Create an account", "اعمل حساب جديد")}
          </button>
        </form>
      </main>
    </ThemeCtx.Provider>
  );
}
