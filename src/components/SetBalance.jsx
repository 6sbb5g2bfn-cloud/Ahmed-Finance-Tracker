import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { gapOf } from "../lib/match";
import { bankSaid } from "../lib/bank";
import { accountBalance } from "../lib/calculations";
import { fmtDate, fmtNum, todayISO } from "../lib/utils";
import { L } from "../lib/i18n";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";
import { Num } from "./Wallet";
import { FieldLabel, PrimaryButton } from "./ui";

const neg = (n) => fmtNum(n).replace("-", "−"), cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* On an account's own page: write what it shows now, and the difference is saved for you — as a
   correction kept out of your spending, or as a return on money that earns. */
export function SetBalance({ state, account, onSave, onAdd }) {
  const t = useTheme(), bal = cents(accountBalance(state, account.id)), cur = account.currency || state.meta.currency, link = { color: t.lux ? t.blue : t.ink };
  const [typed, setTyped] = useState(""), [flip, setFlip] = useState(false), [pad, setPad] = useState(false), [busy, setBusy] = useState(false);
  const can = account.type === "credit" || bal < 0, owes = (account.type === "credit" ? bal <= 0 : bal < 0) !== flip; // a card, or an account below zero
  const gap = gapOf(state, { acc: account, bal }, typed, owes), said = !gap && bankSaid(state, account.id), at = state.meta.extras?.matched?.[account.id];
  const n = gap && <b style={{ color: gap.diff > 0 ? t.green : t.red }}><Num>{gap.diff > 0 ? "+" : "−"}{fmtNum(Math.abs(gap.diff))}</Num> {cur}</b>;
  const save = async () => { setBusy(true); try { if (await onSave(gap)) { setTyped(""); setFlip(false); setPad(false); } } finally { setBusy(false); } };
  return (
    <div data-tour="balance" data-no-tr className="l-block mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
      <FieldLabel>{owes ? L("What do you owe on it now?", "عليك فيه كام دلوقتي؟") : L("What does it show now?", "فيه كام دلوقتي؟")}</FieldLabel>
      <div className="flex items-center gap-2" style={{ borderBottom: `1px solid ${t.lineStrong}` }}>
        {can && <button type="button" onClick={() => setFlip(!flip)} className="shrink-0 text-[13px] active:opacity-60" style={{ minHeight: 44, ...link }}>{owes ? L("You owe", "عليك") : L("You have", "ليك")}</button>}
        <AmountInput value={typed} onChange={setTyped} placeholder={fmtNum(Math.abs(bal))} aria-label={L("What it shows now", "الرصيد الظاهر دلوقتي")} className="flex-1 min-w-0 bg-transparent outline-none py-1" style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: t.lux ? 300 : 600, color: t.text }} />
        <span className="text-[13px]" style={{ color: t.textSoft }}>{cur}</span><CalcToggle open={pad} onClick={() => setPad(!pad)} />
      </div>
      {pad && <CalcPad value={typed} onChange={setTyped} onDone={() => setPad(false)} />}
      <div className="mt-2 text-[13px]" style={{ color: t.textSoft, lineHeight: "20px" }}>
        {!gap ? <>{L("The app writes the difference down by itself.", "التطبيق هيسجّل الفرق لوحده.")}{at && <> {at === todayISO() ? L("Matched today.", "اتطابق النهارده.") : L(`Last matched ${fmtDate(at)}.`, `آخر مطابقة ${fmtDate(at)}.`)}</>}</>
          : !gap.diff ? <span className="inline-flex items-center gap-1" style={{ color: t.green }}><Check size={15} />{L("Matches the app", "مظبوط زي التطبيق")}</span>
          : gap.back ? L(<>{n} saved as a return on it, kept out of your income.</>, <>{n} هتتسجّل عائد عليه، ومش هتتحسب في دخلك.</>)
          : L(<>{n} saved as a correction, kept out of your {gap.diff < 0 ? "spending" : "income"}.</>, <>{n} هتتسجّل تسوية، ومش هتتحسب في {gap.diff < 0 ? "مصاريفك" : "دخلك"}.</>)}</div>
      {said && <button type="button" onClick={() => { setFlip((account.type === "credit" ? bal <= 0 : bal < 0) !== said.n < 0); setTyped(String(Math.abs(said.n))); }} className="block text-[13.5px] text-start active:opacity-60" style={{ minHeight: 40, ...link }}>{L(<>Your bank wrote <Num>{neg(said.n)}</Num> on {fmtDate(said.at.slice(0, 10))}</>, <>البنك كتب <Num>{neg(said.n)}</Num> يوم {fmtDate(said.at.slice(0, 10))}</>)}</button>}
      {gap && <div className="mt-3"><PrimaryButton full disabled={busy} onClick={save}>{busy ? <Loader2 size={18} className="animate-spin" /> : gap.diff ? L("Save the difference", "سجّل الفرق") : L("Done", "تمام")}</PrimaryButton>
        {gap.diff !== 0 && !gap.back && <button type="button" onClick={() => onAdd(account, gap)} className="w-full mt-1 text-[13.5px] active:opacity-60" style={{ minHeight: 44, ...link }}>{L("It’s something I forgot to add", "دي حاجة نسيت أسجّلها")}</button>}</div>}
    </div>
  );
}
