import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FREQUENCIES, COMMITMENT_TYPES } from "../lib/constants";
import { uid, todayISO } from "../lib/utils";
import { FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";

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
        })}>{initial ? "Save changes" : "Add recurring payment"}</PrimaryButton>
      </div>
    </div>
  );
}

