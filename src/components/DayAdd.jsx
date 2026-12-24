import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { TransactionForm } from "../screens/Transactions";
import { categoryPath } from "../lib/categories";
import { missing, toDraft, twin } from "../lib/day";
import { fmtDate, fmtNum, addDaysISO, todayISO } from "../lib/utils";
import { L } from "../lib/i18n";
import { Num } from "./Wallet";
import { Total } from "./Ledger";
import { PrimaryButton } from "./ui";
import VoiceAdd from "./VoiceAdd";

const dayWord = (d) => (d === todayISO() ? L("today", "النهارده") : d === addDaysISO(todayISO(), -1) ? L("yesterday", "امبارح") : fmtDate(d));

/* Several entries said in one go: each on its own line, checked here and saved together.
   Tap a line to change it (the normal form opens in its place); say more and it adds up. */
export default function DayAdd({ state, fxRates, userId, first, onSave }) {
  const t = useTheme();
  const [list, setList] = useState([]);
  const [said, setSaid] = useState([]);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  const add = async (entries, text) => {
    if (text) setSaid((s) => [...s, text]);
    const drafts = await Promise.all(entries.map((e) => toDraft(state, fxRates, e)));
    setList((l) => [...l, ...drafts]);
  };
  useEffect(() => { if (!started.current) { started.current = true; add(first.entries, first.said); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const acc = (id) => state.accounts.find((a) => a.id === id);
  const curOf = (id) => acc(id)?.currency || state.meta.currency;
  const one = editing && list.find((d) => d.id === editing);
  if (one) return (
    <div>
      <button data-no-tr onClick={() => setEditing(null)} className="flex items-center gap-2 text-[14px] mb-3 active:opacity-60" style={{ minHeight: 44, color: t.textSoft }}><ChevronLeft size={21} color={t.text} style={{ marginInlineStart: -6 }} />{L("Back to the list", "ارجع للقايمة")}</button>
      <TransactionForm key={one.id} state={state} fxRates={fxRates} userId={userId} initial={one} isNew={false} onCancel={() => setEditing(null)}
        onSave={(tx) => { setList(list.map((d) => (d.id === one.id ? { ...tx, id: one.id, noRate: false } : d))); setEditing(null); }}
        onDelete={() => { setList(list.filter((d) => d.id !== one.id)); setEditing(null); }} />
    </div>
  );

  const days = [...new Set(list.map((d) => d.date))], day = days.length === 1 ? days[0] : null;
  const out = list.filter((d) => d.type === "expense" && d.amount > 0), curs = [...new Set(out.map((d) => curOf(d.accountId)))];
  const inMain = (d) => { const c = curOf(d.accountId); return c === state.meta.currency ? d.amount : d.amount * (fxRates[c] || 0); };
  const total = curs.length === 1 ? out.reduce((s, d) => s + d.amount, 0) : out.reduce((s, d) => s + inMain(d), 0);
  const waiting = list.filter(missing).length;
  const save = async () => {
    setSaving(true);
    try { await onSave(list.map(({ noRate, ...d }) => d)); } finally { setSaving(false); } // eslint-disable-line no-unused-vars
  };

  return (
    <div data-no-tr style={{ color: t.text }}>
      <VoiceAdd more onMany={add} />
      {said.length > 0 && <p dir="auto" className="text-[14px] -mt-2" style={{ color: t.textSoft, lineHeight: "22px" }}>{said.join(L(", ", "، "))}</p>}
      <div className="flex items-center justify-between gap-3 mt-5 text-[14px]" style={{ minHeight: 40, color: t.textSoft, borderBottom: `1px solid ${t.lineStrong}` }}>
        <span>{L(`${list.length} ${list.length === 1 ? "entry" : "entries"}`, `${list.length} معاملات`)}{day ? L(` for ${dayWord(day)}`, `، ${dayWord(day)}`) : ""}</span>
        <label className="relative overflow-hidden" style={{ color: t.lux ? t.blue : t.ink, padding: "9px 0" }}>{L("Another day", "يوم تاني")}
          <input type="date" max={todayISO()} value={day || ""} aria-label={L("The day of all of them", "يوم المعاملات كلها")} onClick={(e) => { try { e.target.showPicker?.(); } catch { /* it opens by itself */ } }}
            onChange={(e) => e.target.value && setList(list.map((d) => ({ ...d, date: e.target.value })))} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" /></label>
      </div>
      {list.map((d, i) => {
        const move = d.type === "transfer", foreign = d.originalAmount != null;
        const sub = [move ? null : acc(d.accountId)?.name, day ? null : dayWord(d.date), move && d.fee > 0 ? L(`fee ${fmtNum(d.fee)}`, `رسوم ${fmtNum(d.fee)}`) : null, d.notes].filter(Boolean).join(L(", ", "، ")).replace(/^[a-z]/, (c) => c.toUpperCase());
        const gap = missing(d), check = gap === "account" ? L("Tap to pick the account", "اضغط واختار الحساب") : gap === "rate" ? L("Tap to set the rate", "اضغط واكتب السعر") : !move && !d.categoryId ? L("Tap to pick a category", "اضغط واختار الفئة") : twin(state, d) ? L("You already have one like it", "عندك واحدة زيها") : "";
        return (
          <button key={d.id} onClick={() => setEditing(d.id)} className="w-full flex items-center justify-between gap-3 text-start active:opacity-60 py-2" style={{ minHeight: 64, borderBottom: i === list.length - 1 ? "none" : `1px solid ${t.line}` }}>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold truncate"><bdi>{move ? `${acc(d.accountId)?.name || "?"} ${L("to", "لـ")} ${acc(d.toAccountId)?.name || "?"}` : d.categoryId ? categoryPath(state.categories, d.categoryId).split(" › ").pop() : d.notes || L("Something", "حاجة")}</bdi></span>
              {sub && <span className="block text-[13px] truncate" style={{ color: t.textSoft }}><bdi>{sub}</bdi></span>}
              {check && <span className="block text-[13px]" style={{ color: t.gold }}>{check}</span>}
            </span>
            <span className="shrink-0 text-end">
              <span className="block text-[16px] font-semibold" style={{ color: d.type === "income" ? t.green : t.text }}><Num>{d.type === "income" ? "+" : ""}{fmtNum(foreign ? d.originalAmount : d.amount)}<span className="text-[12px] font-medium" style={{ color: t.textSoft }}> {foreign ? d.originalCurrency : curOf(d.accountId)}</span></Num></span>
              {(foreign ? d.amount : d.toAmount) > 0 && <span className="block text-[13px]" style={{ color: t.textSoft }}><Num>{fmtNum(foreign ? d.amount : d.toAmount)} {curOf(move ? d.toAccountId : d.accountId)}</Num></span>}
            </span>
          </button>
        );
      })}
      {out.length > 1 && <div style={{ borderTop: `1px solid ${t.lineStrong}` }}><Total label={L("Spent", "المصروف")} value={fmtNum(total)} cur={curs.length === 1 ? curs[0] : state.meta.currency} /></div>}
      <p className="mt-5 text-[14px]" style={{ color: t.textSoft }}>{L("Tap a line to change it.", "اضغط على أي سطر لو عايز تغيّره.")}</p>
      <div className="mt-6"><PrimaryButton full disabled={!list.length || waiting > 0 || saving} onClick={save}>{saving ? <Loader2 size={18} className="animate-spin" /> : L(`Save ${list.length} ${list.length === 1 ? "entry" : "entries"}`, `احفظ الـ${list.length}`)}</PrimaryButton></div>
    </div>
  );
}
