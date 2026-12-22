import { PotsSection } from "../components/Plan";
import { computePots, livingParts, setAside, tr, POT_LOOKS } from "../lib/pots";
import { money, Num } from "../components/Wallet";
import { IconBtn, Total, dot } from "../components/Ledger";
import { Box, Item, Sec } from "./Hub";
import { L } from "../lib/i18n";
import { useState } from "react";
import { Plus, Wallet, Trash2, ChevronLeft, ChevronRight, Pencil, CalendarClock, TrendingUp } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, ACCOUNT_TYPES, CURRENCIES } from "../lib/constants";
import { todayISO, uid, fmtNum, fmtDate, fmtDateLong, addMonthsISO, daysBetween } from "../lib/utils";
import { monthStatement, cardCycle } from "../lib/statements";
import { categoryPath } from "../lib/categories";
import { accountBalance, totalBalance, accountValue, accountGain, isInvestAccount, investValueTotal, isYieldAccount, accountReturns } from "../lib/calculations";
import { Screen, Card, Amount, EmptyState, IconBadge, FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";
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

export default function AccountsScreen({ state, onAdd, onEdit, onOpen, onRestore, onMatch, fxRates }) {
  const t = useTheme();
  const active = state.accounts.filter((a) => a.status === "active");
  const archived = state.accounts.filter((a) => a.status === "archived");
  const [showArchived, setShowArchived] = useState(false);
  const total = totalBalance(state, fxRates);
  const live = livingParts(state), aside = setAside(state, fxRates, live); // accounts split between pots
  const [showIdle, setShowIdle] = useState(false);
  // Grouped so it reads at a glance: spendable money, cards, investments (assets), and empty/unused accounts tucked away.
  const toMainV = (a, v) => { const c = a.currency || state.meta.currency; return c === state.meta.currency ? v : v * (fxRates[c] || 1); };
  const since = addMonthsISO(todayISO(), -2);
  const idle = (a) => Math.abs(accountValue(state, a.id)) < 0.5 && !state.transactions.some((x) => (x.accountId === a.id || x.toAccountId === a.id) && x.date >= since);
  const groups = [
    { id: "cash", label: "Cash & banks", list: active.filter((a) => a.type !== "credit" && !isInvestAccount(state, a.id) && !idle(a)) },
    { id: "cards", label: "Credit cards", list: active.filter((a) => a.type === "credit" && !idle(a)) },
    { id: "inv", label: "Investments", note: "Counted in your assets, not cash. Transfers in and out move their value.", list: active.filter((a) => isInvestAccount(state, a.id)) },
    { id: "idle", label: "Empty & unused", list: active.filter((a) => !isInvestAccount(state, a.id) && idle(a)) },
  ].map((g) => ({ ...g, total: g.list.reduce((s2, a) => s2 + toMainV(a, accountValue(state, a.id)), 0) }));
  if (t.lux) {
    const main = state.meta.currency, names = { cash: L("Cash and banks", "الكاش والبنوك"), cards: L("Credit cards", "الكروت"), inv: L("Investments, counted in your assets", "الاستثمارات، محسوبة في الأصول") };
    const row = (a, i, all) => {
      const bal = accountValue(state, a.id), gain = isInvestAccount(state, a.id) ? accountGain(state, a.id) : 0;
      const cy = a.type === "credit" ? cardCycle(state, a.id, state.meta.extras?.cardCycles?.[a.id]) : null;
      return <Item key={a.id} last={i === all.length - 1} title={a.name} value={fmtNum(bal).replace("-", "−")} valueSub={a.currency && a.currency !== main ? a.currency : ""} tone={bal < 0 ? "neg" : undefined} onClick={() => (onOpen ? onOpen(a) : onEdit(a))}
        sub={live[a.id] ? `${live[a.id].name} ${money(live[a.id].value)}` : cy && cy.leftToPay > 0 ? L(`${fmtNum(cy.leftToPay)} due ${fmtDate(cy.dueDate)}`, `${fmtNum(cy.leftToPay)} مستحقة ${fmtDate(cy.dueDate)}`) : Math.abs(gain) >= 0.5 ? L(`${gain > 0 ? "Up" : "Down"} ${fmtNum(Math.abs(gain))}`, `${gain > 0 ? "زاد" : "قلّ"} ${fmtNum(Math.abs(gain))}`) : ""} />;
    };
    const idles = groups.find((g) => g.id === "idle").list;
    const fold = (open, set, label) => <button onClick={() => set(!open)} aria-expanded={open} className="w-full flex items-center justify-between px-4 mt-6 text-[14px]" style={{ minHeight: 48, color: t.textSoft }}><span>{label}</span><ChevronRight size={18} style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .2s" }} /></button>;
    return (
      <Screen band={{ look: "sky", seal: "bank", name: L("Accounts", "الحسابات"), amount: total - aside, right: <IconBtn label={L("Add account", "ضيف حساب")} onClick={onAdd}><Plus size={24} /></IconBtn>,
        sub: aside >= 1 ? L(`${main}, without what’s set aside`, `${main} من غير اللي متشال`) : L(`${main} in all`, `${main} في الإجمالي`),
        foot: aside >= 1 ? L(`${money(total)} with the ${money(aside)} in your pots`, `${money(total)} مع الـ ${money(aside)} اللي في الصناديق`) : null }}>
        <div data-no-tr>
          {active.length === 0 && <EmptyState title={L("No accounts yet", "مفيش حسابات لسه")} subtitle={L("Add a bank, cash, or card account to start tracking.", "ضيف بنك أو كاش أو كارت علشان تبدأ.")} actionLabel={L("Add account", "ضيف حساب")} onAction={onAdd} />}
          {groups.filter((g) => g.id !== "idle" && g.list.length).map((g, i) => (
            <div key={g.id}><Sec right={i === 0 && onMatch && <button onClick={onMatch} className="active:opacity-60" style={{ color: t.blue, padding: "6px 0" }}>{L("Match my balances", "طابق الأرصدة")}</button>}>{names[g.id]}</Sec><Box>{g.list.map(row)}</Box>{g.list.length > 1 && <div className="px-4"><Total value={money(g.total)} cur={main} /></div>}</div>
          ))}
          {idles.length > 0 && <>{fold(showIdle, setShowIdle, L(`Empty and unused, ${idles.length}`, `فاضية ومش مستخدمة، ${idles.length}`))}{showIdle && <Box>{idles.map(row)}</Box>}</>}
          {archived.length > 0 && onRestore && <>{fold(showArchived, setShowArchived, L(`Archived, ${archived.length}`, `في الأرشيف، ${archived.length}`))}
            {showArchived && <Box>{archived.map((a, i) => (
              <div key={a.id} className="flex items-center justify-between gap-3" style={{ minHeight: 56, borderBottom: i === archived.length - 1 ? "none" : `1px solid ${t.line}` }}>
                <span className="text-[15px] truncate" style={{ color: t.textSoft }}><bdi>{a.name}</bdi></span>
                <span className="flex items-center gap-3 shrink-0"><span className="text-[14px]" style={{ color: t.textSoft }}>{fmtNum(accountBalance(state, a.id))} {a.currency || main}</span>
                  <button onClick={() => onRestore(a.id)} className="text-[14px] font-semibold" style={{ minHeight: 44, color: t.ink }}>{L("Restore", "رجّعه")}</button></span>
              </div>))}</Box>}</>}
        </div>
      </Screen>
    );
  }
  return (
    <Screen>
      <div className="l-head px-4 pt-6 flex items-center justify-between">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Accounts</div>
        <button onClick={onAdd} className="l-round p-2.5 rounded-full active:opacity-60" style={{ background: t.card, border: `1px solid ${t.line}` }}>
          <Plus size={17} color={t.text} />
        </button>
      </div>
      <div className="px-4 mt-3">
        <div className="text-[12px]" style={{ color: t.textSoft }}>Cash across your accounts</div>
        <div className="mt-1"><Amount value={total} size="xxl" /> <span className="text-[13px]" style={{ color: t.textSoft }}>{state.meta.currency}</span></div>
        {aside >= 1 && <div className="text-[12px] mt-0.5" style={{ color: t.textSoft }} data-no-tr>{L(`${money(aside)} of it is set aside in pots, ${money(total - aside)} left`, `منها ${money(aside)} متشالة في الصناديق، وفاضل ${money(total - aside)}`)}</div>}
        {investValueTotal(state, fxRates) > 0 && <div className="text-[12px] mt-0.5" style={{ color: t.textSoft }}>+ {fmtNum(investValueTotal(state, fxRates))} in stocks & funds (counted under Assets)</div>}
      </div>

      {active.length === 0 ? (
        <EmptyState icon={<Wallet size={34} strokeWidth={1.3} />} title="No accounts yet" subtitle="Add a bank, cash, or card account to start tracking." actionLabel="Add account" onAction={onAdd} />
      ) : (
        <div className="px-4 mt-5">
          {onMatch && <button data-no-tr onClick={onMatch} className="mb-4 text-[13px] font-semibold active:opacity-60" style={{ color: t.ink }}>{L("Match my balances", "طابق الأرصدة")}</button>}
          {groups.map((g) => g.list.length > 0 && (
            <div key={g.id} className="mb-5">
              <button onClick={() => g.id === "idle" && setShowIdle(!showIdle)} className="w-full flex items-baseline justify-between mb-2 text-start">
                <span className="text-[13px] font-semibold">{g.label}{g.id === "idle" ? ` (${g.list.length}) ${showIdle ? "▴" : "▾"}` : ""}</span>
                {g.id !== "idle" && <span className="text-[12px] tabular-nums" style={{ color: t.textSoft }}>{fmtNum(g.total)} {state.meta.currency}</span>}
              </button>
              {g.note && <div className="text-[11.5px] -mt-1 mb-2" style={{ color: t.textFaint }}>{g.note}</div>}
              {(g.id !== "idle" || showIdle) && <div className="l-list flex flex-col gap-3">
              {g.list.map((a) => {
            const meta = ACCOUNT_TYPES.find((tp) => tp.id === a.type) || ACCOUNT_TYPES[0];
            const Icon = meta.icon;
            const bal = accountValue(state, a.id);
            const inv = isInvestAccount(state, a.id);
            const gain = inv ? accountGain(state, a.id) : 0;
            return (
              <Card key={a.id} className="p-4 flex items-center justify-between" onClick={() => (onOpen ? onOpen(a) : onEdit(a))}>
                <div className="flex items-center gap-3">
                  <IconBadge bg={t.bgAlt} size={40}><Icon size={18} color={t.text} strokeWidth={1.7} /></IconBadge>
                  <div>
                    <div className="text-[14px] font-medium">{a.name}</div>
                    <div className="text-[12px]" style={{ color: t.textSoft }}>{meta.label}{(() => {
                      const cy = a.type === "credit" ? cardCycle(state, a.id, state.meta.extras?.cardCycles?.[a.id]) : null;
                      return cy && cy.leftToPay > 0 ? <span style={{ color: daysBetween(todayISO(), cy.dueDate) <= 3 ? t.red : t.gold }}> · {fmtNum(cy.leftToPay)} due {fmtDate(cy.dueDate)}</span> : null;
                    })()}</div>
                    {live[a.id] && <div className="text-[12px]" style={{ color: t.textSoft }} data-no-tr>{live[a.id].name}: <Num>{money(live[a.id].value)}</Num></div>}
                  </div>
                </div>
                <div className="text-right">
                  <Amount value={bal} size="base" tone={bal < 0 ? "neg" : undefined} />
                  {inv && Math.abs(gain) >= 0.5 && <div className="text-[11px] font-medium" style={{ color: gain >= 0 ? t.green : t.red }}>{gain >= 0 ? "+" : "−"}{fmtNum(Math.abs(gain))} gain</div>}
                  {a.currency && a.currency !== state.meta.currency && (
                    <div className="text-[11px]" style={{ color: t.textFaint }}>{a.currency}</div>
                  )}
                </div>
              </Card>
            );
              })}
              </div>}
            </div>
          ))}
        </div>
      )}
      {archived.length > 0 && onRestore && (
        <div className="px-4 mt-6">
          <button onClick={() => setShowArchived(!showArchived)} className="text-[13px] font-medium" style={{ color: t.textSoft }}>
            Archived ({archived.length}) {showArchived ? "▴" : "▾"}
          </button>
          {showArchived && (
            <div className="mt-2 flex flex-col gap-2">
              {archived.map((a) => (
                <Card key={a.id} className="p-3.5 flex items-center justify-between">
                  <div><div className="text-[14px] font-medium" style={{ color: t.textSoft }}>{a.name}</div><div className="text-[11px]" style={{ color: t.textFaint }}>{fmtNum(accountBalance(state, a.id))} {a.currency || state.meta.currency}</div></div>
                  <button onClick={() => onRestore(a.id)} className="px-3 py-1.5 rounded-full text-[12px] font-semibold" style={{ border: `1px solid ${t.line}`, color: t.ink }}>Restore</button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </Screen>
  );
}

/* One account: its billing cycle (cards) and a monthly statement. */
export function AccountDetail({ state, account, onEdit, onOpenTx, onUpdateValue, onSavePots, onAddReturn, onOpenPots }) {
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

      {isYieldAccount(state, account.id) && (() => {
        const bal = accountBalance(state, account.id), r = accountReturns(state, account.id);
        const v = parseFloat(String(newVal).replace(/,/g, ""));
        const diff = v - bal;
        return (
          <div className="l-block mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold"><TrendingUp size={15} /> Return</div>
            <Line k="Balance now" v={`${fmtNum(bal)} ${cur}`} />
            <Line k="Returns this month" v={`+${fmtNum(r.month)}`} tone={t.green} />
            <Line k="Returns so far" v={`+${fmtNum(r.total)}`} strong tone={t.green} />
            {onAddReturn && (
              <div className="flex gap-2 mt-3">
                <TextInput type="number" inputMode="decimal" step="0.01" value={newVal} onChange={setNewVal} placeholder="Value today (from the app)" />
                <button disabled={!(diff > 0)} onClick={() => { onAddReturn(account, Math.round(diff * 100) / 100); setNewVal(""); }}
                  className="px-4 rounded-xl text-[14px] font-semibold shrink-0" style={{ background: t.ink, color: "#fff", opacity: diff > 0 ? 1 : 0.5 }}>Update</button>
              </div>
            )}
            <div className="text-[11px] mt-1.5" style={{ color: v > 0 && diff <= 0 ? t.red : t.textFaint }}>{v > 0 && diff <= 0 ? "That's not more than the balance. If you took money out, record it as a transfer or expense." : v > 0 ? `Adds +${fmtNum(diff)} as a return on this account. It stays here, and doesn't count as income in your month.` : "Type the value shown in the fund's app; the growth is added here as a return."}</div>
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
