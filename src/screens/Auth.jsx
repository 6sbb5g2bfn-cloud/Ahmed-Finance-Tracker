import { useLayoutEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { LIGHT, FONT_UI } from "../lib/constants";
import { applyFonts, isLux, loadAppearance, themeTokens } from "../lib/appearance";
import { L, setLang } from "../lib/i18n";
import { PrimaryButton, FieldLabel, TextInput } from "../components/ui";
import { Seal } from "../components/Wallet";
import { ThemeCtx } from "../context/ThemeContext";

/* The door to the app wears the ledger look for everyone: nobody's own theme is known yet. */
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
      <main className="min-h-screen flex flex-col justify-center px-6 py-10" data-no-tr style={{ background: t.bg, color: t.text, fontFamily: FONT_UI }}>
        <form onSubmit={submit} className="w-full mx-auto" style={{ maxWidth: 380 }}>
          <Seal kind="rosette" color="#5E7FB8" size={104} />
          <h1 className="l-title mt-6">Mega Ledger</h1>

          <div className="mt-10"><FieldLabel>{L("Email", "الإيميل")}</FieldLabel>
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
