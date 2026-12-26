import { useState, useMemo } from "react";
import { ChevronDown, Plus, CreditCard, Users, User, Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { L } from "../lib/i18n";
import { dot, plain } from "../components/Ledger";
import { FONT_DISPLAY, CURRENCIES, isStart } from "../lib/constants";
import { uid, todayISO, fmtDate, fmtNum } from "../lib/utils";
import { debtRemaining as _debtRemaining } from "../lib/calculations";
import { installmentRemaining, debtRemaining } from "../lib/calculations";
import { PayFee } from "../components/Fee";
import { Screen, Card, Amount, ProgressBar, EmptyState, IconBadge, FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";

export function InstallmentForm({ state, initial, onSave, onCancel, onDelete }) {
  const t = useTheme();
  const [name, setName] = useState(initial?.name || "");
  const [totalAmount, setTotalAmount] = useState(initial ? String(initial.totalAmount) : "");
  const [numberOfPayments, setNumberOfPayments] = useState(initial ? String(initial.numberOfPayments) : "12");
  const [monthlyPayment, setMonthlyPayment] = useState(initial ? String(initial.monthlyPayment) : "");
  const [startDate, setStartDate] = useState(initial?.startDate || todayISO());
  const [accountId, setAccountId] = useState(initial?.accountId || state.accounts[0]?.id);
  const selectedAccount = state.accounts.find((a) => a.id === accountId);
  const currency = selectedAccount?.currency || state.meta.currency;
  const debtCat = state.categories.find((c) => isStart(c.name, "Debt Payment"));

  const autoMonthly = () => {
    const tot = parseFloat(totalAmount), n = parseInt(numberOfPayments);
    if (tot > 0 && n > 0) setMonthlyPayment(String(Math.round((tot / n) * 100) / 100));
  };

  const canSave = name.trim() && parseFloat(totalAmount) > 0 && parseInt(numberOfPayments) > 0 && parseFloat(monthlyPayment) > 0 && accountId;

  return (
    <div>
      <FieldLabel>Item name</FieldLabel>
      <TextInput value={name} onChange={setName} placeholder="e.g. iPhone 15" autoFocus />
      <div className="mt-5"><FieldLabel>Total amount ({currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" step="0.01" value={totalAmount} onChange={(v) => { setTotalAmount(v); }} onBlur={autoMonthly} placeholder="0.00" /></div>
      <div className="mt-5"><FieldLabel>Number of payments</FieldLabel>
        <TextInput type="number" inputMode="numeric" value={numberOfPayments} onChange={setNumberOfPayments} placeholder="12" /></div>
      <div className="mt-2"><button onClick={autoMonthly} className="text-[12px] font-medium" style={{ color: t.blue }}>Auto-calculate monthly payment</button></div>
      <div className="mt-3"><FieldLabel>Monthly payment ({currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" step="0.01" value={monthlyPayment} onChange={setMonthlyPayment} placeholder="0.00" /></div>
      <div className="mt-5"><FieldLabel>Start date</FieldLabel>
        <TextInput type="date" value={startDate} onChange={setStartDate} /></div>
      <div className="mt-5"><FieldLabel>Account</FieldLabel>
        <SelectPills options={state.accounts.filter((a) => a.status === "active")} value={accountId} onChange={setAccountId} getLabel={(a) => a.name} /></div>
      <div className="mt-6 flex gap-2">
        {initial && onDelete && <button onClick={onDelete} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}><Trash2 size={18} color={t.red} /></button>}
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          id: initial?.id || uid(), name: name.trim(), totalAmount: parseFloat(totalAmount), numberOfPayments: parseInt(numberOfPayments),
          monthlyPayment: parseFloat(monthlyPayment), startDate, accountId, categoryId: debtCat?.id || null, payments: initial?.payments || [],
        })}>{initial ? "Save changes" : "Add installment"}</PrimaryButton>
      </div>
    </div>
  );
}

export function DebtForm({ state, initial, onSave, onCancel, onDelete }) {
  const t = useTheme();
  const [direction, setDirection] = useState(initial?.direction || "owe");
  const [person, setPerson] = useState(initial?.person || "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [currency, setCurrency] = useState(initial?.currency || state.meta.currency);
  const [date, setDate] = useState(initial?.date || todayISO());
  const [hasDue, setHasDue] = useState(!!initial?.dueDate);
  const [dueDate, setDueDate] = useState(initial?.dueDate || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const canSave = person.trim() && parseFloat(amount) > 0;
  return (
    <div>
      <FieldLabel>Direction</FieldLabel>
      <SelectPills value={direction} onChange={setDirection} options={[{ id: "owe", label: "I owe them" }, { id: "owed", label: "They owe me" }]} />
      <div className="mt-5"><FieldLabel>Person</FieldLabel><TextInput value={person} onChange={setPerson} placeholder="e.g. Ahmed" autoFocus /></div>
      <div className="mt-5">
        <FieldLabel>Amount</FieldLabel>
        <div className="mb-2">
          <SelectPills options={CURRENCIES.map((c) => ({ id: c, label: c }))} value={currency} onChange={setCurrency} getLabel={(o) => o.label} />
        </div>
        <TextInput type="number" inputMode="decimal" step="0.01" value={amount} onChange={setAmount} placeholder="0.00" />
      </div>
      <div className="mt-5"><FieldLabel>Date</FieldLabel><TextInput type="date" value={date} onChange={setDate} /></div>
      <div className="mt-5 flex items-center justify-between">
        <FieldLabel>Has a due date</FieldLabel>
        <button onClick={() => setHasDue(!hasDue)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: hasDue ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.line }}>
          <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: hasDue ? 22 : 2 }} />
        </button>
      </div>
      {hasDue && <div className="mt-3"><TextInput type="date" value={dueDate} onChange={setDueDate} /></div>}
      <div className="mt-5"><FieldLabel>Notes (optional)</FieldLabel><TextInput value={notes} onChange={setNotes} placeholder="What's this for?" /></div>
      <div className="mt-6 flex gap-2">
        {initial && onDelete && <button onClick={onDelete} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}><Trash2 size={18} color={t.red} /></button>}
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          id: initial?.id || uid(), direction, person: person.trim(), amount: parseFloat(amount), currency, date,
          dueDate: hasDue ? dueDate : null, notes, status: initial?.status || "open", payments: initial?.payments || [],
        })}>{initial ? "Save changes" : "Add debt"}</PrimaryButton>
      </div>
    </div>
  );
}

export function RecordPaymentForm({ state, defaultAmount, defaultAccountId, defaultDate, label, accountLabel, forceCurrency, onSave, onCancel, offsetOption, withFee, hint }) {
  const [amount, setAmount] = useState(defaultAmount ? String(defaultAmount) : "");
  const [date, setDate] = useState(defaultDate || todayISO());
  const activeAccounts = state.accounts.filter((a) => a.status === "active");
  const matchingAccounts = forceCurrency ? activeAccounts.filter((a) => (a.currency || state.meta.currency) === forceCurrency) : activeAccounts;
  const accountOptions = matchingAccounts.length > 0 ? matchingAccounts : activeAccounts;
  const [accountId, setAccountId] = useState(
    (defaultAccountId && accountOptions.some((a) => a.id === defaultAccountId)) ? defaultAccountId : accountOptions[0]?.id
  );
  const selectedAccount = state.accounts.find((a) => a.id === accountId);
  const currency = forceCurrency || selectedAccount?.currency || state.meta.currency;
  const [fee, setFee] = useState("");
  const [offset, setOffset] = useState(false);   // settled without money moving (e.g. taken off an allowance)
  const canSave = parseFloat(amount) > 0 && (accountId || offset);
  return (
    <div>
      <FieldLabel>{label || "Amount"} ({currency})</FieldLabel>
      <TextInput type="number" inputMode="decimal" step="0.01" value={amount} onChange={setAmount} autoFocus calc />
      <div data-no-tr className="mt-1.5 text-[12px]" style={{ color: "#8A9289" }}>{hint || L("Paid a different amount, or a part? Change the figure.", "دفعت مبلغ مختلف أو جزء؟ غيّر الرقم.")}</div>
      <div className="mt-5"><FieldLabel>Date</FieldLabel><TextInput type="date" value={date} onChange={setDate} /></div>
      {offsetOption && (
        <button onClick={() => setOffset(!offset)} className="l-option mt-5 w-full flex items-start gap-3 text-left p-3 rounded-2xl"
          style={{ background: offset ? "color-mix(in srgb, var(--ml-ink, #5B4BDB) 12%, transparent)" : "transparent", border: `1px solid ${offset ? "var(--ml-ink, #5B4BDB)" : "rgba(128,128,128,0.25)"}` }}>
          <span className="mt-0.5 rounded-md flex items-center justify-center shrink-0" style={{ width: 18, height: 18, background: offset ? "var(--ml-ink, #5B4BDB)" : "transparent", border: offset ? "none" : "1.5px solid #8A9289", color: "#fff", fontSize: 12 }}>{offset ? "✓" : ""}</span>
          <span>
            <span className="block text-[14px] font-medium">{offsetOption}</span>
            <span className="block text-[11px] mt-0.5" style={{ color: "#8A9289" }}>Closes the debt without recording any money in or out.</span>
          </span>
        </button>
      )}
      {!offset && <div className="mt-5"><FieldLabel>{accountLabel || "Account"}</FieldLabel>
        <SelectPills options={accountOptions} value={accountId} onChange={setAccountId} getLabel={(a) => a.name} />
        {forceCurrency && matchingAccounts.length === 0 && (
          <div className="mt-1.5 text-[11px]" style={{ color: "#8A9289" }}>No {forceCurrency} account yet. Picking one below records this in that account's own currency.</div>
        )}
      </div>}
      {withFee && !offset && <PayFee state={state} account={selectedAccount} amount={parseFloat(amount) || 0} value={fee} onChange={setFee} />}
      <div className="mt-6"><PrimaryButton full disabled={!canSave} onClick={() => onSave(parseFloat(amount), date, offset ? null : accountId, { offset, fee: withFee && !offset ? Math.round((parseFloat(fee) || 0) * 100) / 100 : 0 })}>Confirm</PrimaryButton></div>
    </div>
  );
}

/* Paying a recurring item (e.g. an allowance) and taking off what that person owes you. */
export function RecurringPayForm({ state, fxRates = {}, item, occurrenceDate, due, onSave }) {
  const t = useTheme();
  const main = state.meta.currency;
  const accCur = state.accounts.find((a) => a.id === item.accountId)?.currency || main;
  const owed = state.debts.filter((d) => d.direction === "owed" && _debtRemaining(d) > 0);
  const key = `ml-deduct-${item.id}`;
  const remembered = (() => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } })();
  // debt id -> amount to take off now (in the debt's own currency; full by default, can be part)
  const [picked, setPicked] = useState(() => Object.fromEntries(owed.filter((d) => remembered.includes(d.person)).map((d) => [d.id, String(_debtRemaining(d))])));
  const [offOpen, setOffOpen] = useState(() => Object.keys(picked).length > 0);
  const takeOf = (d) => Math.min(_debtRemaining(d), Math.max(0, parseFloat(picked[d.id]) || 0));
  // an amount owed, in this item's currency
  const inAcc = (d, amt = _debtRemaining(d)) => {
    const cur = d.currency || main;
    const r = amt;
    if (cur === accCur) return r;
    const toMain = cur === main ? r : r * (fxRates[cur] || 1);
    return accCur === main ? toMain : toMain / (fxRates[accCur] || 1);
  };
  const chosen = owed.filter((d) => picked[d.id] != null);
  const takenOff = useMemo(() => Math.round(chosen.reduce((s, d) => s + inAcc(d, takeOf(d)), 0) * 100) / 100, [picked]); // eslint-disable-line
  const net = Math.max(0, Math.round((due - takenOff) * 100) / 100);
  const toggle = (d) => setPicked((p) => { const n = { ...p }; if (n[d.id] != null) delete n[d.id]; else n[d.id] = String(_debtRemaining(d)); return n; });
  return (
    <div>
      {owed.length > 0 && (
        <div className="mb-5">
          <button data-no-tr onClick={() => setOffOpen(!offOpen)} aria-expanded={offOpen} className="w-full flex items-center justify-between gap-3 text-start active:opacity-60" style={{ minHeight: 46, fontSize: 14.5 }}>
            <span className="shrink-0">{L("Take off what they owe you", "اخصم اللي ليك عندهم")}</span><span className="flex items-center gap-1 min-w-0" style={{ color: "#8A9289" }}>{!offOpen && <span className="truncate text-[13px]">{[...new Set(owed.map((d) => d.person))].map((x) => `\u2068${x}\u2069`).join(L(", ", "، "))}</span>}<ChevronDown size={16} className="shrink-0" style={{ transform: offOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} /></span></button>
          {offOpen && <div className="l-options mt-1 space-y-2">
            {owed.map((d) => {
              const on = picked[d.id] != null;
              return (
                <div key={d.id}>
                <button onClick={() => toggle(d)} className="l-option w-full flex items-center gap-3 text-left p-3 rounded-2xl"
                  style={{ background: on ? "color-mix(in srgb, var(--ml-ink, #5B4BDB) 12%, transparent)" : "transparent", border: `1px solid ${on ? "var(--ml-ink, #5B4BDB)" : "rgba(128,128,128,0.25)"}` }}>
                  <span className="rounded-md flex items-center justify-center shrink-0" style={{ width: 18, height: 18, background: on ? "var(--ml-ink, #5B4BDB)" : "transparent", border: on ? "none" : "1.5px solid #8A9289", color: "#fff", fontSize: 12 }}>{on ? "✓" : ""}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium truncate"><bdi>{d.person}</bdi>{d.notes ? <>{dot(t)}<bdi>{d.notes}</bdi></> : ""}</span>
                    <span className="block text-[11px]" style={{ color: "#8A9289" }}>owes {fmtNum(_debtRemaining(d))} {d.currency || main}{(d.currency || main) !== accCur ? ` ≈ ${fmtNum(inAcc(d))} ${accCur}` : ""}</span>
                  </span>
                </button>
                {on && (
                  <div className="mt-1.5 ml-9 flex items-center gap-2">
                    <span className="text-[12px] shrink-0" style={{ color: "#8A9289" }}>Take off</span>
                    <input type="number" inputMode="decimal" value={picked[d.id]} onChange={(e) => setPicked((p) => ({ ...p, [d.id]: e.target.value }))}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl text-[14px] outline-none" style={{ border: "1px solid rgba(128,128,128,0.3)", background: "transparent", color: "inherit" }} />
                    <span className="text-[12px] shrink-0" style={{ color: "#8A9289" }}>{d.currency || main}</span>
                  </div>
                )}
                </div>
              );
            })}
          </div>}
          {takenOff > 0 && <div className="mt-2 text-[12px]" style={{ color: "#8A9289" }}>{fmtNum(due)} − {fmtNum(takenOff)} taken off = {fmtNum(net)} to pay. What you take off comes off those debts; anything left stays owed.</div>}
        </div>
      )}
      <RecordPaymentForm key={net} state={state} defaultAmount={net} defaultAccountId={item.accountId} defaultDate={occurrenceDate} label="Amount paid" withFee
        onSave={(amount, date, accountId, { fee }) => {
          const persons = chosen.map((d) => d.person);
          try { localStorage.setItem(key, JSON.stringify([...new Set(persons)])); } catch { /* ignore */ }
          onSave(amount, date, accountId, { fee, takenOff, debts: chosen.filter((d) => takeOf(d) > 0).map((d) => ({ debt: d, amount: takeOf(d) })) });
        }} />
    </div>
  );
}

function DebtCard({ d, mainCurrency, onEdit, onPay }) {
  const t = useTheme();
  const remaining = debtRemaining(d);
  const pct = ((d.amount - remaining) / d.amount) * 100;
  const settled = remaining <= 0;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between" onClick={onEdit}>
        <div className="flex items-center gap-3 min-w-0">
          <IconBadge bg={t.bgAlt}><User size={16} color={t.text} /></IconBadge>
          <div className="min-w-0">
            <div className="text-[14px] font-medium">{d.person}</div>
            {d.notes && <div dir="auto" className="l-cut text-[12.5px]" style={{ overflowWrap: "anywhere" }}>{d.notes}</div>}
            <div className="text-[12px]" style={{ color: t.textSoft }}>{d.dueDate ? "Due " + fmtDate(d.dueDate) : d.notes ? fmtDate(d.date) : "No due date"}</div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <Amount value={remaining} size="sm" tone={settled ? undefined : d.direction === "owed" ? "pos" : "neg"} />
          <div className="text-[11px]" style={{ color: t.textFaint }}>
            of {fmtNum(d.amount)}{d.currency && d.currency !== mainCurrency ? ` ${d.currency}` : ""}
          </div>
        </div>
      </div>
      <div className="mt-3"><ProgressBar pct={pct} color={d.direction === "owed" ? t.green : t.gold} /></div>
      {!settled ? (
        <button onClick={onPay} className="mt-2.5 w-full py-2 rounded-full text-[12px] font-medium" style={{ background: t.bgAlt, color: t.text }}>
          {d.direction === "owe" ? "Record payment" : "Record receipt"}
        </button>
      ) : (
        <div className="mt-2.5 text-[12px] font-medium" style={{ color: t.green }}>{plain(t, "Settled ✓")}</div>
      )}
    </Card>
  );
}

export default function InstallmentsDebtsScreen({ state, onAddInstallment, onEditInstallment, onPayInstallment, onAddDebt, onEditDebt, onPayDebt }) {
  const t = useTheme();
  const [tab, setTab] = useState(() => (state.installments.length || !state.debts.length ? "installments" : "debts"));
  const owe = state.debts.filter((d) => d.direction === "owe");
  const owed = state.debts.filter((d) => d.direction === "owed");

  return (
    <Screen>
      <div className="l-head px-4 pt-6 flex items-center justify-between">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>{t.lux ? L("Debts and installments", "الأقساط والديون") : "Installments & debts"}</div>
        <button onClick={() => tab === "installments" ? onAddInstallment() : onAddDebt()} className="l-round p-2.5 rounded-full active:opacity-60" style={{ background: t.card, border: `1px solid ${t.line}` }}>
          <Plus size={17} color={t.text} />
        </button>
      </div>
      <div className="px-4 mt-3">
        <SelectPills value={tab} onChange={setTab} options={[{ id: "installments", label: "Installments" }, { id: "debts", label: "Debts" }]} />
      </div>

      {tab === "installments" ? (
        state.installments.length === 0 ? (
          <EmptyState icon={<CreditCard size={34} strokeWidth={1.3} />} title="No installments yet" subtitle="Track a purchase you're paying off over time." actionLabel="Add installment" onAction={onAddInstallment} />
        ) : (
          <div className="l-list px-4 mt-4 flex flex-col gap-3">
            {state.installments.map((inst) => {
              const { remaining, periodsCovered, nextDate, nextAmount, complete } = installmentRemaining(inst);
              const pct = ((inst.totalAmount - remaining) / inst.totalAmount) * 100;
              return (
                <Card key={inst.id} className="p-4">
                  <div className="flex items-center justify-between" onClick={() => onEditInstallment(inst)}>
                    <div className="flex items-center gap-3">
                      <IconBadge bg={t.bgAlt}><CreditCard size={16} color={t.text} /></IconBadge>
                      <div>
                        <div className="text-[14px] font-medium">{inst.name}</div>
                        <div className="text-[12px]" style={{ color: t.textSoft }}>{periodsCovered}/{inst.numberOfPayments} paid</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <Amount value={remaining} size="sm" tone={complete ? undefined : "neg"} />
                      <div className="text-[11px]" style={{ color: t.textFaint }}>remaining</div>
                    </div>
                  </div>
                  <div className="mt-3"><ProgressBar pct={pct} color={t.green} /></div>
                  {!complete ? (
                    <div className="flex items-center justify-between mt-2.5">
                      <span className="text-[12px]" style={{ color: t.textSoft }}>Next: {fmtDate(nextDate)}{dot(t)}{fmtNum(nextAmount)} due</span>
                      <button onClick={() => onPayInstallment(inst)} className="px-3.5 py-1.5 rounded-full text-[12px] font-medium" style={{ background: t.greenSoft, color: t.green }}>Record payment</button>
                    </div>
                  ) : (
                    <div className="mt-2.5 text-[12px] font-medium" style={{ color: t.green }}>{plain(t, "Paid off ✓")}</div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="px-4 mt-4">
          {owe.length === 0 && owed.length === 0 ? (
            <EmptyState icon={<Users size={34} strokeWidth={1.3} />} title="No debts tracked" subtitle="Track money you owe or money owed to you." actionLabel="Add debt" onAction={onAddDebt} />
          ) : (
            <>
              {owe.length > 0 && <>
                <div className="text-[12px] font-medium mb-1.5" style={{ color: t.textSoft }}>Money I owe</div>
                <div className="l-list flex flex-col gap-3 mb-5">
                  {owe.map((d) => <DebtCard key={d.id} d={d} mainCurrency={state.meta.currency} onEdit={() => onEditDebt(d)} onPay={() => onPayDebt(d)} />)}
                </div>
              </>}
              {owed.length > 0 && <>
                <div className="text-[12px] font-medium mb-1.5" style={{ color: t.textSoft }}>Owed to me</div>
                <div className="l-list flex flex-col gap-3">
                  {owed.map((d) => <DebtCard key={d.id} d={d} mainCurrency={state.meta.currency} onEdit={() => onEditDebt(d)} onPay={() => onPayDebt(d)} />)}
                </div>
              </>}
            </>
          )}
        </div>
      )}
    </Screen>
  );
}
