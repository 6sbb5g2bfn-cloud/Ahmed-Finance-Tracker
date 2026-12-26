import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FREQUENCIES, COMMITMENT_TYPES } from "../lib/constants";
import { addMonthsISO, fmtDate, fmtNum, uid, todayISO } from "../lib/utils";
import { isCircle, paidInAll, payoutsOf } from "../lib/circles";
import { L, WORDS, count } from "../lib/i18n";
import { FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";

const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) && n > 0 ? n : 0; };

/* What a savings circle gives back: a day and an amount for each payout. One already received stays as it was recorded. */
function Payouts({ list, setList, bill, currency }) {
  const t = useTheme(), all = paidInAll(bill), set = (id, patch) => setList(list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  return (
    <div className="mt-3">
      {list.map((p, i) => (
        <div key={p.id} className="mb-3">
          {list.length > 1 && <div className="flex items-center justify-between" style={{ minHeight: 40, fontSize: 13.5, color: t.textSoft }}>{L(`Payout ${i + 1}`, `القبض ${i + 1}`)}
            {!p.in && <button type="button" onClick={() => setList(list.filter((x) => x.id !== p.id))} aria-label={L("Remove this payout", "شيل القبض ده")} className="flex items-center justify-end active:opacity-60" style={{ width: 44, height: 40 }}><X size={17} /></button>}</div>}
          {p.in ? <div style={{ fontSize: 15, lineHeight: "24px" }}>{L(`Received ${fmtNum(num(p.amount))} on ${fmtDate(p.date, { day: "numeric", month: "long", year: "numeric" })}`, `قبضت ${fmtNum(num(p.amount))} يوم ${fmtDate(p.date, { day: "numeric", month: "long", year: "numeric" })}`)}</div>
            : <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0"><FieldLabel>{L("On", "يوم")}</FieldLabel><TextInput type="date" value={p.date} onChange={(v) => set(p.id, { date: v })} /></div>
              <div className="min-w-0"><FieldLabel>{L(`You get (${currency})`, `هتقبض (${currency})`)}</FieldLabel><TextInput type="number" inputMode="decimal" step="0.01" value={p.amount} onChange={(v) => set(p.id, { amount: v })} placeholder={i === 0 && all ? String(all.sum) : "0"} /></div>
            </div>}
        </div>))}
      <button type="button" onClick={() => { const last = list[list.length - 1]; setList([...list, { id: uid(), date: last?.date ? addMonthsISO(last.date, 1) : "", amount: "" }]); }} className="flex items-center gap-1.5 active:opacity-60" style={{ minHeight: 44, fontSize: 14.5, color: t.lux ? t.blue : t.ink }}><Plus size={16} />{list.length ? L("Another payout", "ميعاد قبض تاني") : L("Add a payout", "ضيف ميعاد قبض")}</button>
      {all && <div style={{ fontSize: 13, lineHeight: "19px", color: t.textSoft }}>{L(`You pay in ${fmtNum(all.sum)} in all, over ${count(all.times, "payment", WORDS.payment)}.`, `هتدفع فيها ${fmtNum(all.sum)} في الإجمالي، على ${count(all.times, "payment", WORDS.payment)}.`)}</div>}
    </div>);
}

export function RecurringForm({ state, initial, onSave, onCancel, onDelete }) {
  const t = useTheme();
  const [name, setName] = useState(initial?.name || "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [frequency, setFrequency] = useState(initial?.frequency || "monthly");
  const [commitmentType, setCommitmentType] = useState(initial?.commitmentType || "subscription");
  const [categoryId, setCategoryId] = useState(initial?.categoryId || state.categories.find((c) => c.type === "expense")?.id);
  const [accountId, setAccountId] = useState(initial?.accountId || state.accounts[0]?.id);
  const selectedAccount = state.accounts.find((a) => a.id === accountId);
  const currency = selectedAccount?.currency || state.meta.currency;
  const [startDate, setStartDate] = useState(initial?.startDate || todayISO());
  const [hasEnd, setHasEnd] = useState(!!initial?.endDate);
  const [endDate, setEndDate] = useState(initial?.endDate || "");
  const [active, setActive] = useState(initial?.active !== false);
  const had = initial?.id ? payoutsOf(state, initial.id) : [];
  const [circle, setCircle] = useState(null); // null: not touched, so it goes by the name and the category
  const [payouts, setPayouts] = useState(() => (had.length ? had.map((p) => ({ ...p, amount: String(p.amount) })) : [{ id: uid(), date: "", amount: "" }]));
  const circleOn = circle ?? (had.length > 0 || isCircle(state, { name, categoryId }));
  const expenseCats = state.categories.filter((c) => c.type === "expense");
  const canSave = name.trim() && parseFloat(amount) > 0 && categoryId && accountId && startDate;

  return (
    <div>
      <FieldLabel>Name</FieldLabel>
      <TextInput value={name} onChange={setName} placeholder="e.g. Netflix" autoFocus />
      <div className="mt-5"><FieldLabel>Amount ({currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" step="0.01" value={amount} onChange={setAmount} placeholder="0.00" /></div>
      <div className="mt-5"><FieldLabel>Type</FieldLabel>
        <SelectPills options={COMMITMENT_TYPES} value={commitmentType} onChange={setCommitmentType} getLabel={(o) => o.label} /></div>
      <div className="mt-5"><FieldLabel>Frequency</FieldLabel>
        <SelectPills options={FREQUENCIES} value={frequency} onChange={setFrequency} getLabel={(o) => o.label} /></div>
      <div className="mt-5"><FieldLabel>Category</FieldLabel>
        <SelectPills options={expenseCats} value={categoryId} onChange={setCategoryId} getLabel={(c) => c.name} /></div>
      <div className="mt-5"><FieldLabel>Account</FieldLabel>
        <SelectPills options={state.accounts.filter((a) => a.status === "active")} value={accountId} onChange={setAccountId} getLabel={(a) => a.name} /></div>
      <div className="mt-5"><FieldLabel>Start / first due date</FieldLabel>
        <TextInput type="date" value={startDate} onChange={setStartDate} /></div>
      {frequency !== "once" && (
        <>
          <div className="mt-5 flex items-center justify-between">
            <FieldLabel>Has an end date</FieldLabel>
            <button onClick={() => setHasEnd(!hasEnd)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: hasEnd ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: hasEnd ? 22 : 2 }} />
            </button>
          </div>
          {hasEnd && <div className="mt-3"><TextInput type="date" value={endDate} onChange={setEndDate} /></div>}
        </>
      )}
      <div className="mt-5" data-no-tr data-tour="bill-circle">
        <div className="flex items-center justify-between">
          <FieldLabel>{L("A savings circle that pays me back", "جمعية وهقبضها")}</FieldLabel>
          <button type="button" role="switch" aria-checked={circleOn} aria-label={L("A savings circle that pays me back", "جمعية وهقبضها")} onClick={() => setCircle(!circleOn)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: circleOn ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
            <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: circleOn ? 22 : 2 }} />
          </button>
        </div>
        {circleOn && <Payouts list={payouts} setList={setPayouts} currency={currency} bill={{ amount: parseFloat(amount) || 0, frequency, startDate, endDate: frequency !== "once" && hasEnd ? endDate : null }} />}
      </div>
      <div className="mt-5 flex items-center justify-between">
        <FieldLabel>Active</FieldLabel>
        <button onClick={() => setActive(!active)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: active ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
          <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: active ? 22 : 2 }} />
        </button>
      </div>
      <div className="mt-6 flex gap-2">
        {initial && onDelete && <button onClick={onDelete} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}><Trash2 size={18} color={t.red} /></button>}
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          id: initial?.id || uid(), name: name.trim(), amount: parseFloat(amount), frequency, commitmentType,
          categoryId, accountId, startDate, endDate: (frequency !== "once" && hasEnd) ? endDate : null, active, postedDates: initial?.postedDates || [],
          payouts: circleOn ? payouts.filter((p) => p.date && num(p.amount)).map((p) => ({ id: p.id, date: p.date, amount: num(p.amount), ...(p.got ? { got: p.got } : {}) })) : [],
        })}>{initial ? "Save changes" : "Add recurring payment"}</PrimaryButton>
      </div>
    </div>
  );
}

