import { PotsSection } from "../components/Plan";
import { computePots, tr, POT_LOOKS } from "../lib/pots";
import { money, Num } from "../components/Wallet";
import { IconBtn, dot } from "../components/Ledger";
import { SetBalance } from "../components/SetBalance";
import { L } from "../lib/i18n";
import { useState } from "react";
import { Trash2, ChevronLeft, ChevronRight, Pencil, CalendarClock, TrendingUp } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, ACCOUNT_TYPES, CURRENCIES } from "../lib/constants";
import { todayISO, uid, fmtNum, fmtDate, fmtDateLong, addMonthsISO } from "../lib/utils";
import { monthStatement, cardCycle } from "../lib/statements";
import { categoryPath } from "../lib/categories";
import { accountBalance, accountValue, isInvestAccount, isYieldAccount, accountReturns } from "../lib/calculations";
import { Screen, Amount, FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";
import { dateLocale } from "../lib/i18n";

export function AccountForm({ state, initial, onSave, onCancel, onArchive, cycle }) {
  const t = useTheme();
  const [name, setName] = useState(initial?.name || "");
  const [type, setType] = useState(initial?.type || "bank");
  const [initialBalance, setInitialBalance] = useState(initial ? String(initial.initialBalance) : "0");
  const [currency, setCurrency] = useState(initial?.currency || state.meta.currency);
  const [stmtDay, setStmtDay] = useState(cycle?.statementDay ? String(cycle.statementDay) : "");
  const [dueDay, setDueDay] = useState(cycle?.dueDay ? String(cycle.dueDay) : "");
  const [invest, setInvest] = useState(initial ? isInvestAccount(state, initial.id) : false);
  const [earns, setEarns] = useState(initial ? isYieldAccount(state, initial.id) : false);
  const canSave = name.trim().length > 0;
  return (
    <div>
      <FieldLabel>Account name</FieldLabel>
      <TextInput value={name} onChange={setName} placeholder="e.g. Main Bank" autoFocus />
      <div className="mt-5"><FieldLabel>Type</FieldLabel>
        <SelectPills value={type} onChange={setType} options={ACCOUNT_TYPES} getLabel={(o) => o.label} />
      </div>
      <div className="mt-5"><FieldLabel>Currency</FieldLabel>
        <SelectPills value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ id: c, label: c }))} getLabel={(o) => o.label} />
        {currency !== state.meta.currency && (
          <div className="mt-2 text-[11px]" style={{ color: t.textFaint }}>
            This account's balance is in {currency}. It'll convert to {state.meta.currency} for your net worth total.
          </div>
        )}
      </div>
      <div className="mt-5">
        <FieldLabel>{initial ? "Initial balance" : "Starting balance"}</FieldLabel>
        <TextInput type="number" inputMode="decimal" step="0.01" value={initialBalance} onChange={setInitialBalance} placeholder="0.00" />
      </div>
      {type !== "credit" && (
        <>
        <button onClick={() => { setEarns(!earns); if (!earns) setInvest(false); }} className="l-option mt-5 w-full flex items-center justify-between rounded-xl px-3 py-3 text-start" style={{ background: t.bgAlt }}>
          <span>
            <span className="block text-[14px] font-medium">Earns a return (stays cash)</span>
            <span className="block text-[11px]" style={{ color: t.textSoft }}>For money that grows a little every day and keeps the gain, like Thndr Clouds. Update its value and the growth is added as a return.</span>
          </span>
          <span className="shrink-0 ms-3 rounded-full relative" style={{ width: 42, height: 24, background: earns ? t.ink : t.lux ? t.lineStrong : t.line, transition: "background .2s" }}>
            <span className="absolute top-[3px] rounded-full bg-white" style={{ width: 18, height: 18, left: earns ? 21 : 3, transition: "left .2s" }} />
          </span>
        </button>
        <button onClick={() => { setInvest(!invest); if (!invest) setEarns(false); }} className="l-option mt-2 w-full flex items-center justify-between rounded-xl px-3 py-3 text-start" style={{ background: t.bgAlt }}>
          <span>
            <span className="block text-[14px] font-medium">Investment account (counts as an asset)</span>
            <span className="block text-[11px]" style={{ color: t.textSoft }}>For stocks and investments whose value goes up and down. Leave it off for money you spend from (a cash fund like Thndr Clouds stays cash).</span>
          </span>
          <span className="shrink-0 ms-3 rounded-full relative" style={{ width: 42, height: 24, background: invest ? t.ink : t.lux ? t.lineStrong : t.line, transition: "background .2s" }}>
            <span className="absolute top-[3px] rounded-full bg-white" style={{ width: 18, height: 18, left: invest ? 21 : 3, transition: "left .2s" }} />
          </span>
        </button>
        </>
      )}
      {type === "credit" && (
        <div className="mt-5">
          <FieldLabel>Billing cycle (optional)</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            <div><div className="text-[11px] mb-1" style={{ color: t.textSoft }}>Statement day</div><TextInput type="number" inputMode="numeric" value={stmtDay} onChange={setStmtDay} placeholder="e.g. 25" /></div>
            <div><div className="text-[11px] mb-1" style={{ color: t.textSoft }}>Payment due day</div><TextInput type="number" inputMode="numeric" value={dueDay} onChange={setDueDay} placeholder="e.g. 20" /></div>
          </div>
          <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>Day of the month. You'll see what the last statement says you owe, what's left and a reminder before the due date.</div>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        {initial && onArchive && (
          <button onClick={onArchive} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}>
            <Trash2 size={18} color={t.red} />
          </button>
        )}
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          id: initial?.id || uid(), name: name.trim(), type, initialBalance: parseFloat(initialBalance || "0"),
          status: initial?.status || "active", currency, createdAt: initial?.createdAt || todayISO(),
        }, type === "credit" && parseInt(stmtDay) && parseInt(dueDay) ? { statementDay: parseInt(stmtDay), dueDay: parseInt(dueDay) } : null, type !== "credit" && invest, type !== "credit" && earns)}>{initial ? "Save changes" : "Add account"}</PrimaryButton>
      </div>
    </div>
  );
}

/* One account: its billing cycle (cards) and a monthly statement. */
export function AccountDetail({ state, account, onEdit, onOpenTx, onUpdateValue, onSavePots, onMatch, onAdd, onOpenPots }) {
  const t = useTheme();
  const inv = isInvestAccount(state, account.id);
  const [newVal, setNewVal] = useState("");
  const [key, setKey] = useState(todayISO().slice(0, 7));
  const cur = account.currency || state.meta.currency;
  const st = monthStatement(state, account.id, key);
  const cy = account.type === "credit" ? cardCycle(state, account.id, state.meta.extras?.cardCycles?.[account.id]) : null;
  const shift = (n) => setKey(addMonthsISO(`${key}-01`, n).slice(0, 7));
  const label = new Date(`${key}-01T00:00:00`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });
  const Line = ({ k, v, strong, tone }) => (
    <div className="flex justify-between py-1.5 text-[13px]" style={strong ? { fontWeight: 700, borderTop: `1px solid ${t.line}`, marginTop: 4, paddingTop: 8 } : {}}>
      <span style={{ color: strong ? t.text : t.textSoft }}>{k}</span><span style={{ color: tone || t.text, fontVariantNumeric: "tabular-nums" }}>{v}</span>
    </div>
  );
  return (
    <div className="pb-2">
      {!t.lux && <div className="flex items-center justify-between">
        <div><div className="text-[12px]" style={{ color: t.textSoft }}>{inv ? "Value now" : "Balance now"}</div><Amount value={inv ? accountValue(state, account.id) : monthStatement(state, account.id, todayISO().slice(0, 7)).closing} size="xl" /> <span className="text-[12px]" style={{ color: t.textSoft }}>{cur}</span></div>
        <button onClick={onEdit} className="flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-medium" style={{ border: `1px solid ${t.line}` }}><Pencil size={14} /> Edit</button>
      </div>}

      {inv && (() => {
        const put = accountBalance(state, account.id), val = accountValue(state, account.id), g = val - put;
        const pct = put > 0 ? (g / put) * 100 : 0;
        const at = state.meta.extras?.investAccounts?.[account.id]?.date;
        return (
          <div className="l-block mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold"><TrendingUp size={15} /> Investment</div>
            <Line k="You put in (net)" v={`${fmtNum(put)} ${cur}`} />
            <Line k={`Value${at ? ` (updated ${fmtDate(at)})` : ""}`} v={`${fmtNum(val)} ${cur}`} />
            <Line k="Gain" v={`${g >= 0 ? "+" : "−"}${fmtNum(Math.abs(g))} (${g >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%)`} strong tone={g >= 0 ? t.green : t.red} />
            {onUpdateValue && (
              <div className="flex gap-2 mt-3">
                <TextInput type="number" inputMode="decimal" step="0.01" value={newVal} onChange={setNewVal} placeholder="Value today" />
                <button disabled={!(parseFloat(newVal) >= 0)} onClick={() => { onUpdateValue(account.id, parseFloat(newVal), put); setNewVal(""); }}
                  className="px-4 rounded-xl text-[14px] font-semibold shrink-0" style={{ background: t.ink, color: "#fff", opacity: parseFloat(newVal) >= 0 ? 1 : 0.5 }}>Update</button>
              </div>
            )}
            <div className="text-[11px] mt-1.5" style={{ color: t.textFaint }}>Copy the value from the app it lives in. Deposits and withdrawals you record here move it automatically.</div>
          </div>
        );
      })()}

      {!inv && onMatch && account.status === "active" && <SetBalance key={account.id} state={state} account={account} onSave={(gap) => onMatch(account, gap)} onAdd={onAdd} />}

      {isYieldAccount(state, account.id) && (() => {
        const bal = accountBalance(state, account.id), r = accountReturns(state, account.id);
        return (
          <div className="l-block mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold"><TrendingUp size={15} /> Return</div>
            <Line k="Balance now" v={`${fmtNum(bal)} ${cur}`} />
            <Line k="Returns this month" v={`+${fmtNum(r.month)}`} tone={t.green} />
            <Line k="Returns so far" v={`+${fmtNum(r.total)}`} strong tone={t.green} />
          </div>
        );
      })()}

      {(() => { // split on the Pots page: show the parts, and open them there
        const parts = onOpenPots ? computePots(state).list.flatMap((p) => p.items.filter((it) => it.part && it.acc.id === account.id).map((it) => ({ ...it, pot: p }))) : [];
        if (!parts.length) return account.type !== "credit" && onSavePots ? <PotsSection state={state} account={account} onSave={onSavePots} /> : null;
        return (
          <div className="l-block mt-4 rounded-2xl px-4 py-2" style={{ background: t.bgAlt }} data-no-tr>
            <div className="text-[13px] font-semibold py-1.5">{L("In your pots", "في صناديقك")}</div>
            {parts.map((x) => (
              <button key={x.key} onClick={() => onOpenPots(x.pot.id)} className="w-full flex items-center gap-2.5 text-start active:opacity-60" style={{ minHeight: 44, borderTop: `1px solid ${t.line}` }}>
                <span className="rounded-full shrink-0" style={{ width: 10, height: 10, background: POT_LOOKS[x.pot.look].line }} />
                <span className="flex-1 text-[13.5px] truncate"><bdi>{tr(x.pot.name)}</bdi></span>
                <Num className="text-[13.5px] font-semibold">{money(x.value)}</Num><ChevronRight size={15} color={t.textFaint} />
              </button>
            ))}
          </div>
        );
      })()}

      {account.type === "credit" && (
        <div className="l-block mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
          <div className="flex items-center gap-1.5 text-[13px] font-semibold"><CalendarClock size={15} /> Billing cycle</div>
          {cy ? (
            <>
              <Line k={`Statement ${fmtDate(cy.statementDate)} said you owe`} v={`${fmtNum(cy.owedAtStatement)} ${cur}`} />
              <Line k="Paid since" v={fmtNum(cy.paidSince)} tone={t.green} />
              <Line k={`Left to pay by ${fmtDateLong(cy.dueDate)}`} v={`${fmtNum(cy.leftToPay)} ${cur}`} strong tone={cy.leftToPay > 0 ? t.red : t.green} />
              <Line k={`Spent this cycle (next statement ${fmtDate(cy.nextStatement)})`} v={fmtNum(cy.cycleSpend)} />
            </>
          ) : <div className="text-[12px] mt-1" style={{ color: t.textSoft }}>Add the statement and due days (Edit) to see what you owe and when it's due.</div>}
        </div>
      )}

      <div className="mt-5 flex items-center justify-between">
        <button onClick={() => shift(-1)} className="l-round p-2 rounded-full" style={{ border: `1px solid ${t.line}` }} aria-label="Previous month"><ChevronLeft size={t.lux ? 22 : 16} /></button>
        <div className="text-[14px] font-semibold">{label}</div>
        <button onClick={() => shift(1)} className="l-round p-2 rounded-full" style={{ border: `1px solid ${t.line}` }} aria-label="Next month"><ChevronRight size={t.lux ? 22 : 16} /></button>
      </div>
      <div className="l-block mt-3 rounded-2xl p-4" style={{ border: `1px solid ${t.line}` }}>
        <Line k="Opening balance" v={fmtNum(st.opening)} />
        <Line k="Money in" v={`+${fmtNum(st.moneyIn)}`} tone={t.green} />
        <Line k={account.type === "credit" ? "Card charges" : "Money out"} v={`−${fmtNum(st.moneyOut)}`} tone={t.red} />
        <Line k="Transfers in" v={`+${fmtNum(st.transfersIn)}`} />
        <Line k="Transfers out" v={`−${fmtNum(st.transfersOut)}`} />
        <Line k="Closing balance" v={`${fmtNum(st.closing)} ${cur}`} strong />
      </div>
      <div className="mt-4 text-[12px] font-semibold" style={{ color: t.textSoft }}>{st.rows.length} transactions</div>
      <div className="mt-1">
        {st.rows.map((r) => {
          const v = r.type === "transfer" ? (r.accountId === account.id ? -r.amount : (r.toAmount ?? r.amount)) : (r.type === "income" ? r.amount : -r.amount);
          const other = r.type === "transfer" ? state.accounts.find((a) => a.id === (r.accountId === account.id ? r.toAccountId : r.accountId))?.name : null;
          return (
            <button key={r.id} onClick={() => onOpenTx && onOpenTx(r)} className="w-full flex items-center justify-between py-2.5 text-left" style={{ borderBottom: `1px solid ${t.line}` }}>
              <div className="min-w-0">
                <div className="text-[13px] truncate">{r.type === "transfer" ? `${v < 0 ? "To" : "From"} ${other || "account"}` : categoryPath(state.categories, r.categoryId) || "Uncategorized"}</div>
                <div className="text-[11px] truncate" style={{ color: t.textSoft }}>{fmtDate(r.date)}{r.notes ? `${dot(t)}${r.notes}` : ""}</div>
              </div>
              <span className="text-[13px] font-semibold shrink-0 ml-3" style={{ color: v < 0 ? (t.lux ? t.text : t.red) : t.green, fontVariantNumeric: "tabular-nums" }}>{v < 0 ? "−" : "+"}{fmtNum(Math.abs(v))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* The account as its own page (opened from Accounts, Wealth, Menu or a search). */
export function AccountPage({ state, accountId, ...props }) {
  const t = useTheme();
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return <Screen><div className="px-4 pt-6 text-[14px]" style={{ color: t.textSoft }}>This account isn't there any more.</div></Screen>;
  const meta = ACCOUNT_TYPES.find((tp) => tp.id === account.type) || ACCOUNT_TYPES[0];
  const kind = isInvestAccount(state, account.id) ? "Investment · counted in assets" : isYieldAccount(state, account.id) ? `${meta.label} · earns a return` : meta.label;
  if (t.lux) {
    const v = accountValue(state, account.id), cur = account.currency || state.meta.currency;
    const what = isInvestAccount(state, account.id) ? L("counted in your assets", "محسوب في أصولك") : isYieldAccount(state, account.id) ? L("earns a return", "بيجيب عائد") : "";
    return (
      <Screen band={{ look: "sky", seal: "bank", name: account.name, text: Math.abs(v) >= 100000 ? money(v) : fmtNum(v).replace("-", "−"), right: <IconBtn label={L("Edit", "تعديل")} onClick={props.onEdit}><Pencil size={20} /></IconBtn>,
        sub: [cur, account.status === "archived" ? L("archived", "في الأرشيف") : what].filter(Boolean).join(L(", ", "، ")) }}>
        <div className="px-4 pt-1"><AccountDetail state={state} account={account} {...props} /></div>
      </Screen>
    );
  }
  return (
    <Screen>
      <div className="px-4 pt-5">
        <div className="text-[22px] font-bold leading-tight" style={{ fontFamily: FONT_DISPLAY }}><bdi data-no-tr>{account.name}</bdi></div>
        <div className="text-[12.5px] mt-1" style={{ color: t.textSoft }}>{kind}{account.status === "archived" ? " · Archived" : ""}</div>
      </div>
      <div className="px-4"><AccountDetail state={state} account={account} {...props} /></div>
    </Screen>
  );
}
