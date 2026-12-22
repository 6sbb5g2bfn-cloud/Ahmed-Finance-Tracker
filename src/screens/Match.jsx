import { useState } from "react";
import { Check, ChevronRight, Loader2, ScanLine } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { gapOf, matchAccounts } from "../lib/match";
import { bankSaid } from "../lib/bank";
import { splitAccount } from "../lib/pots";
import { fmtDate, fmtNum, todayISO } from "../lib/utils";
import { L } from "../lib/i18n";
import { AmountInput } from "../components/Calc";
import { Num, money } from "../components/Wallet";
import { Total } from "../components/Ledger";
import { PrimaryButton, Screen } from "../components/ui";

const neg = (n) => fmtNum(n).replace("-", "−");

/* Go through your accounts once: type what each one shows, and whatever is off is written
   down as a correction (or, on money that earns, as its return). Nothing changes until you save. */
export default function MatchScreen({ state, fxRates, onSave, onThndr, onAdd }) {
  const t = useTheme();
  const main = state.meta.currency, { main: shown, rest } = matchAccounts(state);
  const [typed, setTyped] = useState({});
  const [flip, setFlip] = useState({}); // a card with money in it, or an account below zero
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const split = onThndr ? splitAccount(state)?.id : null, seen = state.meta.extras?.matched || {};
  const owes = (x) => (x.acc.type === "credit" ? x.bal <= 0 : x.bal < 0) !== !!flip[x.acc.id];
  const rows = [...shown, ...rest].map((x) => ({ ...x, gap: x.acc.id === split ? null : gapOf(state, x, typed[x.acc.id], owes(x)) }));
  const done = rows.filter((x) => x.gap), off = done.filter((x) => x.gap.diff);
  const sum = off.reduce((s, x) => s + x.gap.diff * (x.acc.currency && x.acc.currency !== main ? fxRates[x.acc.currency] || 0 : 1), 0);

  const line = (x, i, all) => {
    const { acc, bal, gap } = x, said = !gap && acc.id !== split && bankSaid(state, acc.id), cur = acc.currency && acc.currency !== main ? acc.currency : "", owe = owes(x), can = acc.type === "credit" || bal < 0;
    const n = gap && fmtNum(Math.abs(gap.diff));
    const word = !gap ? "" : gap.back ? L(`${n} return`, `عائد ${n}`) : owe ? (gap.diff < 0 ? L(`${n} more to pay`, `عليك ${n} زيادة`) : L(`${n} less to pay`, `عليك أقل بـ ${n}`)) : gap.diff < 0 ? L(`${n} less`, `أقل بـ ${n}`) : L(`${n} more`, `أكتر بـ ${n}`);
    return (
      <div key={acc.id} className="flex items-start justify-between gap-3" style={{ padding: "13px 0 12px", minHeight: 76, borderBottom: i === all.length - 1 ? "none" : `1px solid ${t.line}` }}>
        <label htmlFor={`m-${acc.id}`} className="min-w-0 flex-1 cursor-pointer">
          <span className="block text-[15px] font-semibold truncate" style={{ lineHeight: "24px" }}><bdi>{acc.name}</bdi></span>
          <span className="block text-[13px]" style={{ color: t.textSoft, lineHeight: "19px" }}>{L("In the app", "في الأبلكيشن")} <Num>{neg(bal)}</Num></span>
          {said ? <button onClick={() => { setFlip({ ...flip, [acc.id]: bal < 0 !== said.n < 0 }); setTyped({ ...typed, [acc.id]: String(Math.abs(said.n)) }); }} className="block text-[13px] text-start active:opacity-60" style={{ color: t.lux ? t.blue : t.ink, lineHeight: "19px", padding: "3px 0 5px" }}>{L(<>Your bank wrote <Num>{neg(said.n)}</Num> on {fmtDate(said.at.slice(0, 10))}</>, <>البنك كتب <Num>{neg(said.n)}</Num> يوم {fmtDate(said.at.slice(0, 10))}</>)}</button>
            : !gap && seen[acc.id] && <span className="block text-[13px]" style={{ color: t.textSoft, lineHeight: "19px" }}>{seen[acc.id] === todayISO() ? L("Matched today", "اتطابق النهارده") : L(`Matched ${fmtDate(seen[acc.id])}`, `اتطابق ${fmtDate(seen[acc.id])}`)}</span>}
        </label>
        {acc.id === split ? (
          <button onClick={onThndr} className="shrink-0 flex items-center gap-2 text-[14px] active:opacity-60" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}><ScanLine size={19} />{L("From a screenshot", "من سكرين شوت")}</button>
        ) : (
          <div className="shrink-0 text-end" style={{ width: 148 }}>
            <div className="flex items-baseline gap-1.5" style={{ borderBottom: `1px solid ${gap ? t.text : t.lineStrong}` }}>
              {can && <button onClick={() => setFlip({ ...flip, [acc.id]: !flip[acc.id] })} className="shrink-0 text-[12px] active:opacity-60" style={{ color: t.textSoft, minHeight: 30 }}>{owe ? L("You owe", "عليك") : L("You have", "ليك")}</button>}
              <AmountInput id={`m-${acc.id}`} value={typed[acc.id] || ""} onChange={(v) => setTyped({ ...typed, [acc.id]: v })} aria-label={L(`What ${acc.name} shows`, `الرصيد الظاهر في ${acc.name}`)}
                className="flex-1 min-w-0 bg-transparent outline-none text-[18px] text-end" style={{ color: t.text, height: 30 }} />
              {cur && <span className="text-[12px]" style={{ color: t.textSoft }}>{cur}</span>}
            </div>
            <div style={{ minHeight: 22, lineHeight: "22px", marginTop: 2 }} className="text-[13px]">
              {!gap && <button onClick={() => setTyped({ ...typed, [acc.id]: String(owe ? -bal : bal) })} className="active:opacity-60" style={{ color: t.lux ? t.blue : t.ink, paddingBottom: 4, paddingInlineStart: 16 }}>{L("Same", "زي ما هو")}</button>}
              {gap && !gap.diff && <span className="inline-flex items-center gap-1" style={{ color: t.green }}><Check size={14} />{L("Matches", "مظبوط")}</span>}
              {gap && gap.diff !== 0 && <button onClick={() => onAdd(acc, gap)} disabled={gap.back} className="active:opacity-60" style={{ color: gap.diff > 0 ? t.green : t.red, textDecoration: gap.back ? "none" : "underline", textUnderlineOffset: 3, textDecorationThickness: 1 }}>{word}</button>}
            </div>
          </div>
        )}
      </div>
    );
  };
  const save = async () => {
    setSaving(true);
    try { if (await onSave(off, done.map((x) => x.acc.id))) setTyped({}); } finally { setSaving(false); }
  };

  return (
    <Screen>
      <div data-no-tr>
        <div className="l-head px-4 pt-6"><h1 className="l-title text-[20px] font-medium">{L("Match my balances", "طابق الأرصدة")}</h1>
          <p className="mt-2 text-[14px]" style={{ color: t.textSoft, lineHeight: "21px" }}>{L("Type what each one shows now. The app writes the difference down by itself.", "اكتب الرصيد الظاهر دلوقتي في كل حساب، والأبلكيشن يسجّل الفرق لوحده.")}</p></div>
        <div className="px-4 mt-6">
          <div className="flex justify-between text-[14px] pb-2" style={{ color: t.textSoft, borderBottom: `1px solid ${t.lineStrong}` }}><span>{L("Account", "الحساب")}</span><span>{L("Shows now", "الرصيد الظاهر")}</span></div>
          {rows.slice(0, shown.length).map(line)}
          {rest.length > 0 && <button onClick={() => setMore(!more)} aria-expanded={more} className="w-full flex items-center justify-between text-[14px]" style={{ minHeight: 52, color: t.textSoft, borderTop: `1px solid ${t.line}` }}>
            <span>{L(`${rest.length} more at zero`, `${rest.length} تانيين بصفر`)}</span><ChevronRight size={18} style={{ transform: more ? "rotate(90deg)" : "none", transition: "transform .2s" }} /></button>}
          {more && rows.slice(shown.length).map(line)}
          {off.length > 0 && <div style={{ borderTop: `1px solid ${t.lineStrong}` }}><Total label={off.length === 1 ? L("1 difference", "فرق واحد") : L(`${off.length} differences`, `${off.length} فروق`)} value={`${Math.round(sum) > 0 ? "+" : ""}${money(sum)}`} cur={main} /></div>}
          {off.some((x) => !x.gap.back) && <p className="mt-5 text-[14px]" style={{ color: t.textSoft, lineHeight: "21px" }}>{L("If it’s something you forgot to add, tap the difference and add it properly.", "لو ده حاجة نسيت تسجّلها، اضغط على الفرق وسجّلها عادي.")}</p>}
          <div className="mt-6 pb-4"><PrimaryButton full disabled={!done.length || saving} onClick={save}>{saving ? <Loader2 size={18} className="animate-spin" /> : off.length ? (off.length === 1 ? L("Save the difference", "سجّل الفرق") : L("Save the differences", "سجّل الفروق")) : done.length ? L("All good, done", "كله مظبوط، تمام") : L("Save the differences", "سجّل الفروق")}</PrimaryButton></div>
        </div>
      </div>
    </Screen>
  );
}
