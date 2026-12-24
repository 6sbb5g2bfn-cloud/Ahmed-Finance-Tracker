import { useState, useEffect, useMemo } from "react";
import { HandCoins, Search, Plus, SlidersHorizontal, Receipt, ArrowLeftRight, Trash2, ScanLine, Image as ImageIcon, Loader2, X } from "lucide-react";
import { topLevel, childrenOf, rootOf, categoryPath, categoryHue, ownIcon } from "../lib/categories";
import { txCategoryParts } from "../lib/calculations";
import { prepareReceiptFile, blobToBase64, scanReceipt, MAX_RECEIPT_FILES, MAX_TOTAL_BYTES } from "../lib/receipts";
import * as db from "../lib/db";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, CURRENCIES } from "../lib/constants";
import { fmtDate, fmtNum, todayISO, uid, addMonthsISO, addDaysISO, thisMonthKey } from "../lib/utils";
import { BRANDS, brandOf, usedBrands, lastCategoryFor } from "../lib/brands";
import BrandLogo from "../components/BrandLogo";
import VoiceAdd from "../components/VoiceAdd";
import { ConvertBox, useConversion } from "../components/Convert";
import { AmountInput, CalcPad, CalcToggle } from "../components/Calc";
import { IconBtn, dot, plain } from "../components/Ledger";
import { alreadyFromBank, plainNote } from "../lib/bank";
import { feeCategory, feeOf, lastFee } from "../lib/fees";
import { tr } from "../lib/pots";
import { deposits, isDepositAccount, monthsOn, movedFor, ownerOf, partsIn, usualPot, usualTerm } from "../lib/potmoves";
import { dateLocale, L } from "../lib/i18n";
import {
  Screen, Card, Row, Amount, EmptyState, IconBadge, CategoryIcon, Sheet, FieldLabel, SelectPills,
  GhostButton, PrimaryButton, TextInput, ConfirmDialog, SwipeRow, QuickMenu,
} from "../components/ui";

// How often each account and category came up in the last four months: the forms and the filter start with those.
function usesOf(state) {
  const acc = {}, cat = {}, since = addDaysISO(todayISO(), -120), up = (m, k) => { if (k) m[k] = (m[k] || 0) + 1; };
  for (const x of state.transactions) if (x.date >= since) {
    up(acc, x.accountId); up(acc, x.toAccountId); up(cat, x.categoryId);
    const root = x.categoryId && rootOf(state.categories, x.categoryId);
    if (root !== x.categoryId) up(cat, root);
  }
  return { acc, cat };
}

/* Whose is this line of the order? Yours, or it goes on someone's tab. */
function OwedPick({ it, people, onPick }) {
  const t = useTheme();
  const [typing, setTyping] = useState(false), [name, setName] = useState("");
  if (typing) return <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim()) onPick(name.trim()); setTyping(false); }} onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
    placeholder={L("Their name", "اسمه")} className="block w-full bg-transparent outline-none text-[12px]" style={{ color: t.text, borderBottom: `1px solid ${t.lineStrong}` }} />;
  return (
    <select value={it.owedBy || ""} onChange={(e) => (e.target.value === "+" ? setTyping(true) : onPick(e.target.value || null))} data-no-tr aria-label={L(`Who pays for ${it.name}`, `على مين ${it.name}`)}
      className="block bg-transparent outline-none text-[12px] max-w-full" style={{ color: it.owedBy ? t.ink : t.textSoft, fontWeight: it.owedBy ? 600 : 400, minHeight: 26 }}>
      <option value="">{L("On me", "عليّا")}</option>
      {people.map((p) => <option key={p} value={p}>{L(`${p} owes me for it`, `دين على ${p}`)}</option>)}
      <option value="+">{L("Someone else owes me for it…", "دين على حد تاني…")}</option>
    </select>
  );
}

const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
/* Part of a purchase is someone else's: who, and how much of it. (Kept on the purchase's lines, as owedBy.) */
function OwedAsk({ people, max, currency, onAdd, onClose }) {
  const t = useTheme();
  const [who, setWho] = useState(people[0] || "+"), [name, setName] = useState(""), [amt, setAmt] = useState("");
  const person = who === "+" ? name.trim() : who, v = parseFloat(amt) || 0;
  return (
    <div className="mt-3 pb-3" data-no-tr>
      <SelectPills options={[...people.map((p) => ({ id: p, label: p })), { id: "+", label: L("Someone else", "حد تاني") }]} value={who} onChange={setWho} />
      {who === "+" && <div className="mt-3"><TextInput value={name} onChange={setName} placeholder={L("Name", "الاسم")} /></div>}
      <div className="mt-4"><FieldLabel>{L(`Their part (${currency})`, `نصيبه (${currency})`)}</FieldLabel><TextInput value={amt} onChange={setAmt} placeholder="0" calc /></div>
      {v > max && max > 0 && <div className="mt-2 text-[13px]" style={{ color: t.red }}>{L(`More than the payment (${fmtNum(max)})`, `أكتر من المبلغ كله (${fmtNum(max)})`)}</div>}
      <div className="mt-4 flex gap-2"><GhostButton full onClick={onClose}>{L("Cancel", "إلغاء")}</GhostButton><PrimaryButton full disabled={!person || !(v > 0) || !(max > 0) || v > max} onClick={() => onAdd(person, v)}>{L("Add", "ضيف")}</PrimaryButton></div>
    </div>
  );
}

/* What the bank took to move the money. It goes on top of the amount. */
export function TransferFee({ value, onChange, amount, arrives, from, to, last, category }) {
  const t = useTheme();
  const [open, setOpen] = useState(!!value), [pad, setPad] = useState(false);
  const cur = from.currency, fee = parseFloat(value) || 0;
  const line = { borderBlock: `1px solid ${t.line}` };
  if (!open) return (
    <div data-no-tr className="mt-5 flex items-center justify-between gap-3" style={line}>
      <button type="button" onClick={() => setOpen(true)} className="flex-1 flex items-center gap-2.5 text-start text-[14px] font-semibold active:opacity-60" style={{ minHeight: 52, color: t.text }}><Plus size={19} color={t.text} />{L("Add a transfer fee", "ضيف رسوم التحويل")}</button>
      {last > 0 && <button type="button" onClick={() => { onChange(String(last)); setOpen(true); }} className="shrink-0 text-[13.5px] active:opacity-60" style={{ minHeight: 52, color: t.lux ? t.blue : t.ink }}>{L("Like last time, ", "زي آخر مرة، ")}<bdi>{fmtNum(last)}</bdi></button>}
    </div>
  );
  return (
    <div data-no-tr className="mt-5">
      <FieldLabel>{L("Transfer fee", "رسوم التحويل")}</FieldLabel>
      <div className="flex items-center gap-2" style={{ borderBottom: `1px solid ${t.lineStrong}` }}>
        <AmountInput autoFocus={!value} placeholder="0" value={value} onChange={onChange} aria-label={L("Transfer fee", "رسوم التحويل")} className="flex-1 min-w-0 bg-transparent outline-none py-1"
          style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: t.lux ? 300 : 600, color: t.text }} />
        <span className="text-[13px]" style={{ color: t.textSoft }}>{cur}</span>
        <CalcToggle open={pad} onClick={() => setPad(!pad)} />
        <button type="button" onClick={() => { onChange(""); setOpen(false); }} aria-label={L("No fee", "من غير رسوم")} className="shrink-0 flex items-center justify-center active:opacity-60" style={{ width: 40, height: 44, marginInlineEnd: -8 }}><X size={20} color={t.textSoft} /></button>
      </div>
      {pad && <CalcPad value={value} onChange={onChange} onDone={() => setPad(false)} />}
      {fee > 0 && amount > 0 && <div className="mt-2 text-[13px]" style={{ color: t.textSoft, lineHeight: "20px" }}>
        <div>{L(<><bdi>{from.name}</bdi> goes down by <b style={{ color: t.text }}><bdi>{fmtNum(cents(amount + fee))} {cur}</bdi></b></>, <>هينقص من <bdi>{from.name}</bdi> <b style={{ color: t.text }}><bdi>{fmtNum(cents(amount + fee))} {cur}</bdi></b></>)}
          {arrives > 0 && to && L(<>, and <bdi>{to.name}</bdi> gets <bdi>{fmtNum(arrives)} {to.currency}</bdi></>, <>، وهيوصل <bdi>{to.name}</bdi> <bdi>{fmtNum(arrives)} {to.currency}</bdi></>)}.</div>
        <div>{L(<>Only the fee counts as spending{category && <>, under <bdi>{category}</bdi></>}.</>, <>الرسوم بس هي اللي تتحسب مصروف{category && <>، في <bdi>{category}</bdi></>}.</>)}</div>
      </div>}
    </div>
  );
}

const Chip = ({ on, onClick, children }) => { const t = useTheme(); return (
  <button type="button" onClick={onClick} aria-pressed={on} className="px-4 rounded-full text-[14px] active:opacity-70" style={{ minHeight: 40, background: on ? t.ink : "transparent", color: on ? (t.dark ? t.bg : "#fff") : t.text, border: `1px solid ${on ? t.ink : t.lineStrong}` }}>{children}</button>); };

/* An account your pots share: which of them is this for? Asked here, so the pot follows by itself. */
function PotPick({ label, parts, value, onChange, delta, silent }) {
  const t = useTheme(), at = parts.find((p) => p.id === value), after = at ? at.value + delta : 0;
  return (
    <div data-no-tr className="mt-5">
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap gap-2 mt-1">{parts.map((p) => <Chip key={p.id} on={p.id === value} onClick={() => onChange(p.id)}><bdi>{p.name}</bdi></Chip>)}</div>
      <div className="mt-2 text-[13px]" style={{ lineHeight: "19px", color: at && after < -0.5 ? t.red : t.textSoft }}>
        {!at ? silent : after < -0.5 ? L(<>There’s only <bdi>{fmtNum(Math.round(at.value))}</bdi> in <bdi>{at.name}</bdi>.</>, <><bdi>{at.name}</bdi> فيه <bdi>{fmtNum(Math.round(at.value))}</bdi> بس.</>)
          : delta ? L(<><bdi>{at.name}</bdi> goes from <bdi>{fmtNum(Math.round(at.value))}</bdi> to <bdi>{fmtNum(Math.round(after))}</bdi>.</>, <><bdi>{at.name}</bdi> هيبقى <bdi>{fmtNum(Math.round(after))}</bdi> بدل <bdi>{fmtNum(Math.round(at.value))}</bdi>.</>) : L(<><bdi>{at.name}</bdi> has <bdi>{fmtNum(Math.round(at.value))}</bdi> now.</>, <><bdi>{at.name}</bdi> فيه دلوقتي <bdi>{fmtNum(Math.round(at.value))}</bdi>.</>)}
      </div>
    </div>
  );
}

/* A deposit: when the money comes back. You're told three days before. */
export function ComesBack({ value, onChange, date }) {
  const t = useTheme(), terms = [1, 3, 6, 12], own = !!value && !terms.some((n) => monthsOn(date, n) === value);
  const [other, setOther] = useState(own);
  return (
    <div data-no-tr className="mt-5">
      <FieldLabel>{L("When does it come back?", "هيرجع إمتى؟")}</FieldLabel>
      <div className="flex flex-wrap gap-2 mt-1">
        {terms.map((n) => <Chip key={n} on={!other && value === monthsOn(date, n)} onClick={() => { setOther(false); onChange(value === monthsOn(date, n) ? "" : monthsOn(date, n)); }}>{L(n === 1 ? "1 month" : n === 12 ? "1 year" : `${n} months`, n === 1 ? "شهر" : n === 12 ? "سنة" : `${n} شهور`)}</Chip>)}
        <Chip on={other} onClick={() => setOther(!other)}>{L("Other date", "تاريخ تاني")}</Chip>
      </div>
      {other && <div className="mt-3"><TextInput type="date" value={value} onChange={onChange} /></div>}
      <div className="mt-2 text-[13px]" style={{ color: t.textSoft, lineHeight: "19px" }}>{value ? L(<>Back on <bdi>{fmtDate(value, { day: "numeric", month: "long", year: "numeric" })}</bdi>. You’ll be told three days before.</>, <>هيرجع <bdi>{fmtDate(value, { day: "numeric", month: "long", year: "numeric" })}</bdi>. وهيوصلك إشعار قبلها بـ3 أيام.</>) : L("No date set.", "من غير تاريخ.")}</div>
    </div>
  );
}

export function TransactionForm({ state, userId, initial, isNew, onSave, onDelete, onCancel, onMany, fxRates = {} }) {
  const t = useTheme();
  const [type, setType] = useState(initial?.type || "expense");
  const [amount, setAmount] = useState(initial && (initial.originalAmount ?? initial.amount) != null ? String(initial.originalAmount ?? initial.amount) : "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId || null);
  const [accountId, setAccountId] = useState(initial?.accountId || state.accounts[0]?.id || null);
  const [toAccountId, setToAccountId] = useState(initial?.toAccountId || null);
  const [date, setDate] = useState(initial?.date || todayISO());
  const [notes, setNotes] = useState(initial?.notes || "");
  const [confirmDel, setConfirmDel] = useState(false);
  // sub-categories: which group's children are showing
  const [openParent, setOpenParent] = useState(initial?.categoryId ? rootOf(state.categories, initial.categoryId) : null);
  // receipt
  const [receiptPath, setReceiptPath] = useState(initial?.receiptPath || null);
  const [items, setItems] = useState(() => (initial?.id ? (state.receiptItems || []).filter((it) => it.transactionId === initial.id) : []));
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState(null);
  const [scanNote, setScanNote] = useState("");

  const [askOwed, setAskOwed] = useState(false);
  const [owedTyped, setOwedTyped] = useState({}); // person → what they owe, when typed by hand

  const itsFee = feeOf(state, initial?.id);
  const [fee, setFee] = useState(() => { const v = initial?.fee ?? itsFee?.amount; return v > 0 ? String(v) : ""; });

  const account = state.accounts.find((a) => a.id === accountId);
  const accountCurrency = account?.currency || state.meta.currency;
  const toAccount = state.accounts.find((a) => a.id === toAccountId);
  const toAccountCurrency = toAccount?.currency || state.meta.currency;

  const [txCurrency, setTxCurrency] = useState(initial?.originalCurrency || accountCurrency);
  // Two distinct cases need a rate, never both at once:
  // - expense/income entered in a different currency than the account itself
  // - a transfer between two accounts that are each in a different currency
  const isForeignEntry = type !== "transfer" && txCurrency !== accountCurrency;
  const isCrossCurrencyTransfer = type === "transfer" && !!toAccountId && accountCurrency !== toAccountCurrency;
  const needsRate = isForeignEntry || isCrossCurrencyTransfer;
  const conv = useConversion({ on: needsRate, kind: type === "transfer" ? "t" : type === "income" ? "i" : "e", amount,
    from: type === "transfer" ? accountCurrency : txCurrency, to: type === "transfer" ? toAccountCurrency : accountCurrency,
    saved: isNew ? null : initial?.toAmount ?? (initial?.originalAmount != null ? initial.amount : null), gaps: state.meta.extras?.fxGap });
  const [pad, setPad] = useState(false);

  // The pots behind the accounts: asked about only where several pots share one. What was said before
  // comes first, then the usual one; an old entry nobody asked about stays as it was until you pick.
  const told = movedFor(state, initial?.id), [pots, setPots] = useState(initial?.pots || {});
  const outParts = useMemo(() => (type === "income" ? [] : partsIn(state, accountId)), [state, type, accountId]);
  const inAcc = type === "income" ? accountId : type === "transfer" ? toAccountId : null, inParts = useMemo(() => partsIn(state, inAcc), [state, inAcc]);
  const potOf = (side, parts) => {
    if (!parts.length) return null;
    const said = pots[side] ?? told?.[side]?.[0];
    if (parts.some((p) => p.id === said)) return said;
    return isNew || !initial?.id ? usualPot(state, parts, side, { type, accountId, toAccountId }) : null;
  };
  const outPot = potOf("out", outParts), inPot = potOf("in", inParts);
  const inOwner = !inParts.length && inAcc && type === "transfer" ? ownerOf(state, inAcc) : null;
  const deposit = type === "transfer" && isDepositAccount(state, toAccount);
  const [back, setBack] = useState(initial?.id ? deposits(state)[initial.id] || "" : initial?.back ?? null); // null: the usual term
  const term = deposit && back == null ? usualTerm(state, toAccountId) : null, backOn = back ?? (term ? monthsOn(date, term) : "");

  // When switching to a different account, the "account's currency" default
  // no longer applies automatically once the user has deliberately picked one -
  // but on first load for a new transaction, follow the account's currency.
  useEffect(() => {
    if (!initial || isNew) setTxCurrency(accountCurrency);
    // eslint-disable-next-line
  }, [accountId]);

  const cats = state.categories.filter((c) => c.type === type || c.type === "both");
  useEffect(() => {
    if (type !== "transfer" && !cats.find((c) => c.id === categoryId)) setCategoryId(cats[0]?.id || null);
    // eslint-disable-next-line
  }, [type]);

  const activeAccounts = state.accounts.filter((a) => a.status === "active");
  // how often each account and category was used lately: the ones you use come first
  const used = useMemo(() => usesOf(state), [state.transactions, state.categories]);
  const canSave = amount && parseFloat(amount) > 0 && accountId && (type !== "transfer" || (toAccountId && toAccountId !== accountId)) && conv.ok;

  // What each person owes for their part of this purchase: their lines' share of what was really paid.
  // Written in your main currency, like the rest of what they owe you.
  const main = state.meta.currency;
  const linked = useMemo(() => (initial?.id ? (state.debts || []).filter((d) => d.transactionId === initial.id) : []), [initial?.id, state.debts]);
  const people = useMemo(() => [...new Set([...(state.debts || []).filter((d) => d.direction === "owed").map((d) => d.person.trim()).reverse(), ...items.map((it) => it.owedBy).filter(Boolean)])], [state.debts, items]);
  const paidNow = isForeignEntry ? conv.got : parseFloat(amount) || 0;
  const shareOf = (list, who, paid) => { const sum = list.reduce((s, it) => s + Math.max(0, Number(it.amount) || 0), 0), theirs = list.reduce((s, it) => s + (it.owedBy === who ? Math.max(0, Number(it.amount) || 0) : 0), 0); return sum > 0 ? cents((paid * theirs) / sum) : 0; };
  const before = useMemo(() => (initial?.id ? (state.receiptItems || []).filter((it) => it.transactionId === initial.id) : []), [initial?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const rateToMain = accountCurrency === main ? 1 : fxRates[accountCurrency] || 0;
  const owed = type !== "expense" ? [] : [...new Set(items.map((it) => it.owedBy).filter(Boolean))].map((who) => {
    const share = shareOf(items, who, paidNow), old = linked.find((d) => d.person === who), same = old && initial.accountId === accountId && Math.abs(shareOf(before, who, initial.amount) - share) < 0.01;
    const cur = same ? old.currency || main : rateToMain ? main : accountCurrency; // no rate yet: keep it in the money it was paid in
    const guess = same ? old.amount : cents(share * (rateToMain || 1));
    return { person: who, share, currency: cur, text: owedTyped[who] ?? String(guess), amount: owedTyped[who] != null ? parseFloat(owedTyped[who]) || 0 : guess };
  });
  const addOwed = (who, v) => {
    const paid = parseFloat(amount) || 0, rest = cents(paid - v), theirs = { id: uid(), name: L(`For ${who}`, `لـ ${who}`), amount: v, categoryId: null, owedBy: who };
    setItems([...(rest > 0 ? [{ id: uid(), name: notes.trim() || L("My part", "نصيبي"), amount: rest, categoryId: null }] : []), theirs]);
    setAskOwed(false);
  };

  const submit = () => {
    if (!canSave) return;
    onSave({
      owed: owed.filter((o) => o.amount > 0).map(({ person, amount: a, currency }) => ({ person, amount: a, currency })),
      id: initial?.id || uid(),
      type,
      amount: isForeignEntry ? conv.got : parseFloat(amount),
      categoryId: type === "transfer" ? null : categoryId,
      accountId, toAccountId: type === "transfer" ? toAccountId : null,
      date, notes, createdAt: initial?.createdAt || todayISO(),
      originalAmount: isForeignEntry ? parseFloat(amount) : null,
      originalCurrency: isForeignEntry ? txCurrency : null,
      exchangeRate: needsRate ? Number(conv.rate.toPrecision(10)) : null,
      toAmount: isCrossCurrencyTransfer ? conv.got : null,
      fee: type === "transfer" ? cents(parseFloat(fee) || 0) : 0,
      pots: outPot || inPot ? { out: outPot, in: inPot } : null,
      back: deposit ? backOn || null : undefined,
      learn: needsRate && isNew && conv.market && date >= addDaysISO(todayISO(), -2) ? { pair: conv.pair, gap: 1 - conv.rate / conv.market } : null,
      receiptPath: type === "expense" ? receiptPath : null,
      receiptItems: type === "expense" ? items : [],
    });
  };

  const onPickReceipt = async (e) => {
    const picked = Array.from((e.target.files || [])).slice(0, MAX_RECEIPT_FILES);
    e.target.value = "";
    if (!picked.length) return;
    setScanning(true); setScanError(null); setScanNote("");
    try {
      const prepared = await Promise.all(picked.map(prepareReceiptFile));
      const total = prepared.reduce((s, p) => s + p.blob.size, 0);
      if (total > MAX_TOTAL_BYTES) throw new Error("Those files are too big together. Try fewer pages, or screenshots instead of the PDF.");
      const [paths, files, token] = await Promise.all([
        // keeping the files is a bonus; reading them is the point
        Promise.all(prepared.map((p) => db.uploadReceipt(userId, p.blob, p.mediaType).catch(() => null))),
        Promise.all(prepared.map(async (p) => ({ data: await blobToBase64(p.blob), mediaType: p.mediaType }))),
        db.accessToken(),
      ]);
      const kept = paths.filter(Boolean);
      if (kept.length) setReceiptPath(kept.join(","));
      const r = await scanReceipt(files, token, { currency: accountCurrency, categories: receiptCategoryChoices, examples: receiptExamples });
      setItems(r.items.map((it) => ({ ...it, id: uid() })));
      // the transaction itself goes under the category that takes the biggest share
      const share = {};
      for (const it of r.items) if (it.categoryId && it.amount > 0) share[it.categoryId] = (share[it.categoryId] || 0) + it.amount;
      const top = Object.entries(share).sort((a, b) => b[1] - a[1])[0];
      if (top) { setCategoryId(top[0]); setOpenParent(rootOf(state.categories, top[0])); }
      if (!amount && r.total > 0) setAmount(String(r.total));
      if (!notes && r.merchant) setNotes(r.merchant);
      if (r.date && date === todayISO() && r.date <= todayISO()) setDate(r.date);
      if (r.notes) setScanNote(r.notes);
    } catch (err) {
      setScanError(err.message || "Couldn't read the receipt");
    } finally {
      setScanning(false);
    }
  };
  const itemsTotal = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  // categories an item can go to: every expense sub-category, plus groups that have none
  const receiptCategoryChoices = useMemo(() => {
    const exp = state.categories.filter((c) => c.type === "expense");
    const out = [];
    for (const g of exp.filter((c) => !c.parentId)) {
      const kids = exp.filter((c) => c.parentId === g.id);
      if (g.excludeFromSpending) continue;
      if (!kids.length) out.push({ id: g.id, path: g.name, group: g.name });
      else for (const k of kids) out.push({ id: k.id, path: `${g.name} › ${k.name}`, group: g.name });
    }
    return out;
  }, [state.categories]);
  // what the user already filed, newest first, one per product name
  const receiptExamples = useMemo(() => {
    const valid = new Set(receiptCategoryChoices.map((c) => c.id));
    const seen = new Set(); const out = [];
    for (const it of [...(state.receiptItems || [])].reverse()) {
      const key = (it.name || "").toLowerCase();
      if (!it.categoryId || !valid.has(it.categoryId) || !(it.amount > 0) || seen.has(key)) continue;
      seen.add(key); out.push({ name: it.name, categoryId: it.categoryId });
      if (out.length >= 120) break;
    }
    return out;
  }, [state.receiptItems, receiptCategoryChoices]);
  const choiceGroups = useMemo(() => {
    const m = new Map();
    for (const c of receiptCategoryChoices) { if (!m.has(c.group)) m.set(c.group, []); m.get(c.group).push(c); }
    return [...m.entries()];
  }, [receiptCategoryChoices]);
  // signed links for the kept photos/PDFs (resolved ahead, so iOS doesn't block a pop-up)
  const [receiptLinks, setReceiptLinks] = useState([]);
  useEffect(() => {
    let alive = true;
    const paths = (receiptPath || "").split(",").filter(Boolean);
    if (!paths.length) { setReceiptLinks([]); return; }
    Promise.all(paths.map((p) => db.receiptUrl(p).then((url) => ({ url, pdf: /\.pdf$/i.test(p) })).catch(() => null)))
      .then((links) => { if (alive) setReceiptLinks(links.filter(Boolean)); });
    return () => { alive = false; };
  }, [receiptPath]);

  if (activeAccounts.length === 0) {
    return (
      <div className="py-8 text-center">
        <div className="text-[14px] font-medium mb-1.5" style={{ color: t.text }}>Add an account first</div>
        <div className="text-[13px] mb-4" style={{ color: t.textSoft }}>You need at least one account before you can record a transaction.</div>
        <GhostButton onClick={onCancel}>Got it</GhostButton>
      </div>
    );
  }

  return (
    <div className="pb-2">
      {isNew && <VoiceAdd onMany={onMany} onFill={(f) => {
        if (f.type) setType(f.type);
        if (f.amount) setAmount(String(f.amount));
        if (f.accountId) setAccountId(f.accountId);
        if (f.type === "transfer") setToAccountId(f.toAccountId);
        if (f.categoryId) { setCategoryId(f.categoryId); setOpenParent(rootOf(state.categories, f.categoryId)); }
        if (f.date) setDate(f.date);
        if (f.note) setNotes(f.note);
        if (f.currency) setTimeout(() => setTxCurrency(f.currency), 0);
      }} />}
      <SelectPills
        options={[{ id: "expense", label: "Expense" }, { id: "income", label: "Income" }, { id: "transfer", label: "Transfer" }]}
        value={type} onChange={setType}
      />

      <div className="mt-5">
        <div className="flex items-center justify-between">
          <FieldLabel>Amount</FieldLabel>
        </div>
        {type !== "transfer" && !t.lux && (
          <div className="mb-2">
            <SelectPills
              options={CURRENCIES.map((c) => ({ id: c, label: c }))}
              value={txCurrency} onChange={setTxCurrency}
              getLabel={(o) => o.label}
            />
          </div>
        )}
        <div className="flex items-center gap-2" style={{ borderBottom: t.lux ? `1px solid ${t.lineStrong}` : `2px solid ${t.line}` }}>
          <AmountInput autoFocus placeholder={t.lux ? "0" : "0.00"} value={amount} onChange={setAmount} aria-label="Amount"
            className={`flex-1 min-w-0 bg-transparent outline-none py-1 ${t.lux ? "l-fig" : "text-3xl"}`} style={{ fontFamily: FONT_DISPLAY, color: t.text }} />
          {t.lux && (type === "transfer" ? <span className="text-[14px]" style={{ color: t.textSoft }}>{accountCurrency}</span>
            : <select value={txCurrency} onChange={(e) => setTxCurrency(e.target.value)} aria-label={L("Currency", "العملة")} className="bg-transparent outline-none text-[15px]" style={{ height: 44, color: t.blue }}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>)}
          <CalcToggle open={pad} onClick={() => setPad(!pad)} />
        </div>
        {pad && <CalcPad value={amount} onChange={setAmount} onDone={() => setPad(false)} />}
        {type === "transfer" && !t.lux && <div className="mt-1 text-[11px]" style={{ color: t.textFaint }} data-no-tr>{L(`In ${accountCurrency}, the currency of ${account?.name}`, `بالـ ${accountCurrency}، عملة ${account?.name}`)}</div>}
      </div>

      {needsRate && <ConvertBox c={conv}
        label={type === "transfer" ? L(`Arrives in ${toAccount?.name}`, `وصل في ${toAccount?.name}`) : type === "income" ? L(`Added to ${account?.name}`, `اتضاف في ${account?.name}`) : L(`Taken from ${account?.name}`, `اتخصم من ${account?.name}`)}
        hint={type === "expense" ? L("Type what was really taken, and the rate works itself out.", "اكتب اللي اتخصم فعلاً، والسعر يتحسب لوحده.") : L("Type what really arrived, and the rate works itself out.", "اكتب اللي وصل فعلاً، والسعر يتحسب لوحده.")}
        change={type === "expense" ? L("At the market rate. If they took a different amount, type it.", "بسعر السوق. لو اتخصم مبلغ تاني، اكتبه.") : L("At the market rate. If a different amount arrived, type it.", "بسعر السوق. لو وصل مبلغ تاني، اكتبه.")} />}

      {type === "expense" && (
        <div className={t.lux ? "mt-6" : "mt-5 rounded-[22px] p-3.5"} style={t.lux ? { borderBlock: `1px solid ${t.line}`, padding: "8px 0" } : { background: t.ink + "12", border: `1px dashed ${t.ink}55` }}>
          <label className="flex items-center gap-3 cursor-pointer active:opacity-70">
            <div className="rounded-xl flex items-center justify-center shrink-0" style={{ width: t.lux ? 28 : 40, height: 40, background: t.lux ? "transparent" : t.ink }}>
              {scanning ? <Loader2 size={t.lux ? 22 : 18} color={t.lux ? t.text : "#FFFFFF"} className="animate-spin" /> : <ScanLine size={t.lux ? 23 : 18} color={t.lux ? t.text : "#FFFFFF"} />}
            </div>
            <div className="flex-1">
              <div className="text-[13.5px] font-semibold">{scanning ? "Reading the receipt…" : items.length ? "Scan again" : "Scan receipt or order screenshot"}</div>
              <div className="text-[11.5px]" style={{ color: t.textSoft }}>Up to {MAX_RECEIPT_FILES} photos, screenshots or a PDF, read together</div>
            </div>
            <input type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={onPickReceipt} disabled={scanning} />
          </label>
          {receiptLinks.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-3">
              {receiptLinks.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: t.ink }}>
                  <ImageIcon size={13} /> {l.pdf ? "PDF" : "Photo"}{receiptLinks.length > 1 ? ` ${i + 1}` : ""}
                </a>
              ))}
            </div>
          )}
          {scanError && <div className="mt-2 text-[12px]" style={{ color: t.red }}>{scanError}</div>}
          {scanNote && <div className="mt-2 text-[11.5px]" style={{ color: t.gold }}>Check: {scanNote}</div>}
          {items.length > 0 && (
            <div className="mt-3 rounded-2xl overflow-hidden" style={{ background: t.card }}>
              {items.map((it, i) => (
                <div key={it.id || i} className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: `1px solid ${t.line}` }}>
                  <div className="flex-1 min-w-0">
                    <input dir="auto" value={it.name} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                      className="w-full bg-transparent outline-none text-[13px] font-medium" style={{ color: t.text }} />
                    <select value={it.categoryId || ""} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, categoryId: e.target.value || null } : x)))}
                      className="bg-transparent outline-none text-[11px] max-w-full" style={{ color: it.categoryId && it.categoryId !== categoryId ? t.ink : t.textSoft }}
                      aria-label={`Category for ${it.name}`}>
                      <option value="">Same as the purchase</option>
                      {choiceGroups.map(([g, cs]) => (
                        <optgroup key={g} label={g}>
                          {cs.map((c) => <option key={c.id} value={c.id}>{c.path}</option>)}
                        </optgroup>
                      ))}
                    </select>
                    <OwedPick it={it} people={people} onPick={(who) => setItems(items.map((x, j) => (j === i ? { ...x, owedBy: who } : x)))} />
                  </div>
                  <input type="number" inputMode="decimal" value={it.amount} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, amount: e.target.value === "" ? "" : Number(e.target.value) } : x)))}
                    className="bg-transparent outline-none text-[13px] font-semibold text-right" style={{ width: 72, color: t.text, fontVariantNumeric: "tabular-nums" }} />
                  <button onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remove item" className="p-1 active:opacity-60"><X size={14} color={t.textFaint} /></button>
                </div>
              ))}
              <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                <span style={{ color: t.textSoft }}>{items.length} items{new Set(items.map((x) => x.categoryId || categoryId)).size > 1 ? ` · split across ${new Set(items.map((x) => x.categoryId || categoryId)).size} categories` : ""}</span>
                <span style={{ color: amount && Math.abs(itemsTotal - parseFloat(amount)) > 1 ? t.gold : t.textSoft }}>
                  Items add up to <b>{fmtNum(itemsTotal)}</b>{amount && Math.abs(itemsTotal - parseFloat(amount)) > 1 ? ` (amount is ${fmtNum(parseFloat(amount))})` : ""}
                </span>
              </div>
            </div>
          )}
          {owed.map((o) => (
            <div key={o.person} className="mt-3 flex items-center justify-between gap-3" data-no-tr>
              <span className="text-[14px] min-w-0"><span className="block font-semibold">{L(<><bdi>{o.person}</bdi> will owe you</>, <>دين على <bdi>{o.person}</bdi></>)}</span>
                <span className="block text-[12.5px]" style={{ color: t.textSoft }}>{L(`${fmtNum(o.share)} ${accountCurrency} of this, not your spending`, `${fmtNum(o.share)} ${accountCurrency} منها، ومش محسوبة عليك`)}</span></span>
              <span className="flex items-baseline gap-1.5 shrink-0"><input value={o.text} onChange={(e) => setOwedTyped({ ...owedTyped, [o.person]: e.target.value })} inputMode="decimal" aria-label={L(`What ${o.person} owes`, `الدين على ${o.person}`)}
                className="bg-transparent outline-none text-[16px] font-semibold text-end" style={{ width: 92, color: t.text, borderBottom: `1px solid ${t.lineStrong}` }} /><span className="text-[12.5px]" style={{ color: t.textSoft }}>{o.currency}</span></span>
            </div>
          ))}
          {!items.length && (askOwed ? <OwedAsk people={people} max={parseFloat(amount) || 0} currency={txCurrency} onAdd={addOwed} onClose={() => setAskOwed(false)} />
            : <button type="button" onClick={() => setAskOwed(true)} data-no-tr className="w-full flex items-center gap-3 text-start active:opacity-60" style={{ minHeight: 48, borderTop: t.lux ? `1px solid ${t.line}` : "none", marginTop: 8 }}>
              <span className="shrink-0 flex justify-center" style={{ width: t.lux ? 28 : 40 }}><HandCoins size={t.lux ? 22 : 18} color={t.text} /></span><span className="text-[13.5px] font-semibold">{L("Part of it is on someone else", "جزء منه على حد تاني")}</span></button>)}
        </div>
      )}

      {type === "expense" && (() => {
        const cur = brandOf({ notes });
        const used = usedBrands(state);
        const list = [...used, ...BRANDS.filter((b) => !used.includes(b))];
        const pick = (b) => {
          if (cur?.id === b.id) { setNotes(notes.replace(cur.match, "").replace(/^\s*[·-]\s*|\s*[·-]\s*$/g, "").trim()); return; }
          const rest = cur ? notes.replace(cur.match, "").replace(/^\s*[·-]\s*|\s*[·-]\s*$/g, "").trim() : notes.trim();
          setNotes(rest ? `${b.name} · ${rest}` : b.name);
          if (!categoryId) { const c = lastCategoryFor(state, b); if (c) { setCategoryId(c); setOpenParent(rootOf(state.categories, c)); } }
        };
        return (
          <div className="mt-5">
            <FieldLabel>Where (optional)</FieldLabel>
            {t.lux && <SelectPills options={list} value={cur?.id} onChange={(id) => pick(list.find((b) => b.id === id))} getLabel={(b) => b.name} />}
            {!t.lux && <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
              {list.map((b) => (
                <button key={b.id} onClick={() => pick(b)} className="flex flex-col items-center gap-1 shrink-0" style={{ width: 54 }}>
                  <span className="rounded-[14px] p-[2px]" style={{ border: `2px solid ${cur?.id === b.id ? t.ink : "transparent"}` }}><BrandLogo brand={b} size={40} radius={12} /></span>
                  <span className="text-[10.5px] truncate w-full text-center" style={{ color: cur?.id === b.id ? t.text : t.textSoft, fontWeight: cur?.id === b.id ? 700 : 500 }}>{b.name}</span>
                </button>
              ))}
            </div>}
          </div>
        );
      })()}

      {type !== "transfer" && (() => {
        const tops = topLevel(state.categories, type);
        const selRoot = categoryId ? rootOf(state.categories, categoryId) : null;
        const kids = openParent ? childrenOf(state.categories, openParent).filter((c) => c.type === type || c.type === "both") : [];
        return (
          <div className="mt-5">
            <FieldLabel>Category</FieldLabel>
            <SelectPills rows={2} rank={(id) => used.cat[id]} options={tops} value={selRoot} onChange={(id) => { setCategoryId(id); setOpenParent(id); }} getLabel={(c) => c.name} />
            {kids.length > 0 && (
              <div className={t.lux ? "mt-4" : "mt-3 pl-3"} style={t.lux ? undefined : { borderLeft: `2px solid ${t.ink}44` }}>
                <div className="text-[11px] font-medium mb-1.5" style={{ color: t.textSoft }}>Sub-category (optional)</div>
                <SelectPills rows={2} rank={(id) => used.cat[id]} options={kids} value={categoryId} onChange={(id) => setCategoryId(id === categoryId ? openParent : id)} getLabel={(c) => c.name} />
              </div>
            )}
          </div>
        );
      })()}

      <div className="mt-5">
        <FieldLabel>{type === "transfer" ? "From account" : "Account"}</FieldLabel>
        <SelectPills rank={(id) => used.acc[id]} options={activeAccounts} value={accountId} onChange={setAccountId} getLabel={(a) => a.name} />
      </div>

      {type === "transfer" && (
        <div className="mt-5">
          <FieldLabel>To account</FieldLabel>
          <SelectPills rank={(id) => used.acc[id]} options={activeAccounts.filter((a) => a.id !== accountId)} value={toAccountId} onChange={setToAccountId} getLabel={(a) => a.name} />
        </div>
      )}
      {type === "transfer" && account && <TransferFee value={fee} onChange={setFee} amount={parseFloat(amount) || 0} arrives={isCrossCurrencyTransfer ? conv.got : parseFloat(amount) || 0}
        from={{ name: account.name, currency: accountCurrency }} to={toAccount && { name: toAccount.name, currency: toAccountCurrency }} last={lastFee(state, accountId, toAccountId)}
        category={state.categories.find((c) => c.id === (itsFee ? itsFee.categoryId : feeCategory(state)))?.name} />}
      {outParts.length > 0 && <PotPick label={L("From which pot?", "من أنهي صندوق؟")} parts={outParts} value={outPot} onChange={(id) => setPots({ ...pots, out: id })}
        delta={isNew || !initial?.id ? -((isForeignEntry ? conv.got : parseFloat(amount)) || 0) - (type === "transfer" ? parseFloat(fee) || 0 : 0) : 0} silent={L("Not said, so it came out of the pot that holds the rest.", "ماتحددش، فاتخصم من الصندوق اللي فيه الباقي.")} />}
      {inParts.length > 0 && <PotPick label={L("For which pot?", "لأنهي صندوق؟")} parts={inParts} value={inPot} onChange={(id) => setPots({ ...pots, in: id })}
        delta={isNew || !initial?.id ? (needsRate ? conv.got : parseFloat(amount)) || 0 : 0} silent={L("Not said, so it went to the pot that holds the rest.", "ماتحددش، فاتحسب في الصندوق اللي فيه الباقي.")} />}
      {inOwner && <div data-no-tr className="mt-4 text-[13.5px]" style={{ color: t.textSoft }}>{L(<>This account is part of your <b style={{ color: t.text }}><bdi>{tr(inOwner.name)}</bdi></b> pot.</>, <>الحساب ده جزء من صندوق <b style={{ color: t.text }}><bdi>{tr(inOwner.name)}</bdi></b>.</>)}</div>}
      {deposit && <ComesBack value={backOn} onChange={setBack} date={date} />}

      <div className="mt-5">
        <FieldLabel>Date</FieldLabel>
        <TextInput type="date" value={date} onChange={setDate} />
      </div>

      <div className="mt-5">
        <FieldLabel>Notes (optional)</FieldLabel>
        <TextInput value={notes} onChange={setNotes} placeholder="Add a note" />
      </div>

      {(() => { // your bank's message may have added it before you did
        const same = (!initial || isNew) && type !== "transfer" && canSave && alreadyFromBank(state, { type, accountId, amount: isForeignEntry ? conv.got : parseFloat(amount), date });
        return same ? <p className="mt-5 text-[14px]" data-no-tr style={{ color: t.text, lineHeight: "21px" }}>{L(<>Already here from your bank’s message: <bdi>{plainNote(same)}</bdi>, {fmtDate(same.date)}.</>, <>متسجلة قبل كده من رسالة البنك: <bdi>{plainNote(same)}</bdi>، {fmtDate(same.date)}.</>)}</p> : null;
      })()}

      <div className="mt-6 flex gap-2">
        {initial && !isNew && onDelete && (
          <button aria-label="Delete" onClick={() => setConfirmDel(true)} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}>
            <Trash2 size={18} color={t.red} />
          </button>
        )}
        <PrimaryButton onClick={submit} disabled={!canSave} full>
          {initial && !isNew ? "Save changes" : "Add transaction"}
        </PrimaryButton>
      </div>

      <ConfirmDialog
        open={confirmDel} title="Delete transaction?" message={itsFee ? L("This will remove it with its fee, and update every total that depends on them.", "هيتمسح هو ورسومه، وكل الأرقام اللي معتمدة عليهم هتتحدّث.") : "This will remove it and update every total that depends on it."}
        onCancel={() => setConfirmDel(false)} onConfirm={() => { setConfirmDel(false); onDelete(initial.id); }}
      />
    </div>
  );
}

export default function TransactionsScreen({ state, onEdit, onAdd, onDelete, onRepeat }) {
  const [menu, setMenu] = useState(null); // { r, rect }
  const t = useTheme();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("newest");
  const [filterOpen, setFilterOpen] = useState(false);
  const [fType, setFType] = useState("all");
  const [fAccount, setFAccount] = useState("all");
  const [fCats, setFCats] = useState([]); // picked categories/groups (a group includes everything under it)
  const [fRange, setFRange] = useState("all");
  const [fFrom, setFFrom] = useState("");
  const [fTo, setFTo] = useState("");

  const catName = (id) => state.categories.find((c) => c.id === id)?.name || "";
  const accName = (id) => state.accounts.find((a) => a.id === id)?.name || "";
  const uses = useMemo(() => usesOf(state).acc, [state.transactions, state.categories]);
  const fees = useMemo(() => new Map(state.transactions.filter((x) => x.feeFor).map((x) => [x.feeFor, x.amount])), [state.transactions]);
  const closed = new Set(state.accounts.filter((a) => a.status === "archived").map((a) => a.id));

  const filtered = useMemo(() => {
    // a purchase whose receipt items sit in different categories shows as one row
    // per category, each with its share; tapping any of them opens the purchase
    let rows = [];
    for (const tx of state.transactions) {
      const parts = tx.type === "expense" ? txCategoryParts(state, tx) : [];
      if (parts.length > 1) {
        parts.sort((a, b) => b.amount - a.amount).forEach((p, k) => rows.push({ ...tx, rowKey: `${tx.id}:${k}`, categoryId: p.categoryId, amount: Math.round(p.amount * 100) / 100, splitTotal: tx.amount, owedBy: p.owedBy, tx }));
      } else rows.push({ ...tx, rowKey: tx.id, tx });
    }
    if (fType !== "all") rows = rows.filter((r) => r.type === fType);
    if (fAccount !== "all") rows = rows.filter((r) => r.accountId === fAccount || r.toAccountId === fAccount);
    if (fCats.length) {
      const pick = new Set(fCats);
      rows = rows.filter((r) => { if (r.type === "transfer") return false; const c = state.categories.find((x) => x.id === r.categoryId); return pick.has(r.categoryId) || (c?.parentId && pick.has(c.parentId)); });
    }
    const [from, to] = rangeDates(fRange, fFrom, fTo);
    if (from) rows = rows.filter((r) => r.date >= from);
    if (to) rows = rows.filter((r) => r.date <= to);
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      rows = rows.filter((r) => (r.notes || "").toLowerCase().includes(s) || catName(r.categoryId).toLowerCase().includes(s) || accName(r.accountId).toLowerCase().includes(s));
    }
    switch (sort) {
      case "oldest": rows.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || "").localeCompare(b.createdAt || "")); break;
      case "highest": rows.sort((a, b) => b.amount - a.amount); break;
      case "lowest": rows.sort((a, b) => a.amount - b.amount); break;
      default: rows.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
    }
    return rows;
  }, [state, q, sort, fType, fAccount, fCats, fRange, fFrom, fTo]);

  const groups = useMemo(() => {
    const map = {};
    for (const r of filtered) { (map[r.date] = map[r.date] || []).push(r); }
    return Object.entries(map).sort((a, b) => sort === "oldest" ? a[0].localeCompare(b[0]) : b[0].localeCompare(a[0]));
  }, [filtered, sort]);

  const activeFilters = (fType !== "all" ? 1 : 0) + (fAccount !== "all" ? 1 : 0) + (fCats.length ? 1 : 0) + (fRange !== "all" ? 1 : 0);

  // Totals for what's on screen, split by month — e.g. Home last month vs this month.
  const summary = useMemo(() => {
    if (!activeFilters && !q.trim()) return null;
    let spent = 0, earned = 0; const byMonth = {};
    for (const r of filtered) {
      if (r.type === "transfer") continue;
      const m = r.date.slice(0, 7);
      byMonth[m] = byMonth[m] || { spent: 0, earned: 0 };
      if (r.type === "expense") { spent += r.amount; byMonth[m].spent += r.amount; } else { earned += r.amount; byMonth[m].earned += r.amount; }
    }
    return { spent, earned, count: filtered.length, months: Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])) };
  }, [filtered, activeFilters, q]);
  const [from, to] = rangeDates(fRange, fFrom, fTo);
  const chips = [
    fRange !== "all" && { k: "range", l: RANGES.find((x) => x.id === fRange)?.label === "Custom" ? `${from ? fmtDate(from) : "…"} – ${to ? fmtDate(to) : "…"}` : RANGES.find((x) => x.id === fRange)?.label, clear: () => setFRange("all") },
    ...fCats.map((id) => ({ k: id, l: state.categories.find((c) => c.id === id)?.name || "?", clear: () => setFCats(fCats.filter((x) => x !== id)) })),
    fType !== "all" && { k: "type", l: fType, clear: () => setFType("all") },
    fAccount !== "all" && { k: "acc", l: accName(fAccount), clear: () => setFAccount("all") },
  ].filter(Boolean);

  const SORTS = [{ id: "newest", l: "Newest" }, { id: "oldest", l: "Oldest" }, { id: "highest", l: "Highest" }, { id: "lowest", l: "Lowest" }];
  return (
    <Screen>
      <div className={t.lux ? "l-head px-4" : "px-4 pt-6"}>
        <div className="l-title text-[20px] font-medium mb-3" style={{ fontFamily: FONT_DISPLAY }}>{t.lux ? L("Activity", "المعاملات") : "Transactions"}</div>
        {t.lux ? <>
          <div className="l-field flex items-center gap-3" style={{ height: 50 }}>
            <Search size={21} color={t.textSoft} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transactions" className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" style={{ color: t.text }} />
            {q && <IconBtn label={L("Clear", "امسح")} onClick={() => setQ("")}><X size={20} color={t.textSoft} /></IconBtn>}
          </div>
          <div className="flex items-center justify-between mt-2">
            <div className="flex gap-5">{SORTS.map((s) => <button key={s.id} onClick={() => setSort(s.id)} aria-pressed={sort === s.id} className={`l-tab text-[14px] ${sort === s.id ? "on" : ""}`}>{s.l}</button>)}</div>
            <button onClick={() => setFilterOpen(true)} className="text-[14px] font-semibold active:opacity-60" style={{ minHeight: 44, color: t.ink }}>{L("Filter", "فلتر")}{activeFilters > 0 ? ` (${activeFilters})` : ""}</button>
          </div>
        </> : <>
        <div className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 px-3.5 rounded-xl" style={{ background: t.card, border: `1px solid ${t.line}` }}>
            <Search size={15} color={t.textFaint} />
            <input
              value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transactions"
              className="flex-1 py-3 bg-transparent outline-none text-[14px]" style={{ color: t.text }}
            />
          </div>
          <button onClick={() => setFilterOpen(true)} className="px-3.5 rounded-xl relative flex items-center justify-center" style={{ background: t.card, border: `1px solid ${t.line}` }}>
            <SlidersHorizontal size={16} color={t.text} />
            {activeFilters > 0 && <span className="absolute -top-1 -right-1 rounded-full text-[9px] flex items-center justify-center" style={{ width: 15, height: 15, background: t.red, color: "#fff" }}>{activeFilters}</span>}
          </button>
        </div>
        <div className="flex gap-2 mt-3 overflow-x-auto">
          {SORTS.map((s) => (
            <button key={s.id} onClick={() => setSort(s.id)} className="px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap"
              style={{ background: sort === s.id ? t.ink : t.bgAlt, color: sort === s.id ? t.bg : t.textSoft }}>
              {s.l}
            </button>
          ))}
        </div>
        </>}
        {chips.length > 0 && <div className="flex gap-1.5 mt-2.5 flex-wrap">
          {chips.map((c) => <button key={c.k} onClick={c.clear} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px]" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }}>{c.l}<X size={12} /></button>)}
        </div>}
        {summary && (
          <Card className="p-3.5 mt-3">
            <div className="flex justify-between items-end">
              <div><div className="text-[12px]" style={{ color: t.textSoft }}>Spent</div><div className="text-[22px] font-bold" style={{ color: t.red }}>{fmtNum(summary.spent)}</div></div>
              <div className="text-end">{summary.earned > 0 && <div className="text-[13px]" style={{ color: t.green }}>+{fmtNum(summary.earned)}</div>}<div className="text-[12px]" style={{ color: t.textSoft }}>{summary.count} transactions</div></div>
            </div>
            {summary.months.length > 1 && <div className="mt-2.5 pt-2.5 flex flex-col gap-1.5" style={{ borderTop: `1px solid ${t.line}` }}>
              {summary.months.map(([m, v]) => {
                const max = Math.max(...summary.months.map(([, x]) => x.spent)) || 1;
                return (
                  <div key={m} className="flex items-center gap-2 text-[12px]">
                    <span className="w-16 shrink-0" style={{ color: t.textSoft }}>{new Date(m + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "short", year: "2-digit" })}</span>
                    <div className="flex-1 rounded-full" style={{ height: 7, background: t.bgAlt }}><div className="rounded-full h-full" style={{ width: `${(v.spent / max) * 100}%`, background: t.ink }} /></div>
                    <span className="w-20 text-end font-semibold">{fmtNum(v.spent)}</span>
                  </div>
                );
              })}
            </div>}
          </Card>
        )}
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={<Receipt size={34} strokeWidth={1.3} />} title="No transactions yet" subtitle="Add your first transaction to see it here." actionLabel="Add transaction" onAction={onAdd} />
      ) : (
        <div className={`px-4 mt-4 flex flex-col ${t.lux ? "gap-7" : "gap-4"}`}>
          {groups.map(([date, rows]) => (
            <div key={date}>
              <div className={`${t.lux ? "text-[13px]" : "text-[12px] px-1"} font-medium mb-1.5`} style={{ color: t.textSoft }}>{fmtDate(date, { weekday: "short", month: "short", day: "numeric" })}</div>
              <Card>
                {rows.map((r, i) => {
                  const cat = state.categories.find((c) => c.id === r.categoryId);
                  const isTransfer = r.type === "transfer";
                  return (
                    <SwipeRow key={r.rowKey}
                      onRepeat={onRepeat && !isTransfer ? () => onRepeat(r.tx) : undefined}
                      onDelete={onDelete ? () => { if (window.confirm("Delete this transaction?")) onDelete(r.tx.id); } : undefined}
                      onLongPress={(rect) => setMenu({ r, rect })}>
                    <Row noBorder={i === rows.length - 1} onClick={() => onEdit(r.tx)}
                      left={
                        <div className="flex items-center gap-3 min-w-0">
                          {t.lux ? <span className="shrink-0" style={{ width: 24 }}>{isTransfer ? <ArrowLeftRight size={20} color={t.textSoft} /> : <CategoryIcon category={ownIcon(state.categories, cat)} color={cat ? categoryHue(state.categories, cat.id) : t.textSoft} size={20} />}</span> : !isTransfer && brandOf(r.tx || r) ? <BrandLogo brand={brandOf(r.tx || r)} size={34} /> : (
                          <IconBadge bg={isTransfer ? t.blueSoft : r.type === "income" ? t.greenSoft : t.bgAlt}>
                            {isTransfer ? <ArrowLeftRight size={15} color={t.blue} /> : <CategoryIcon category={cat} color={r.type === "income" ? t.green : t.text} />}
                          </IconBadge>)}
                          <div className="min-w-0">
                            <div dir={t.lux ? "auto" : undefined} className={`l-cut ${t.lux ? "text-[15px]" : "text-[14px]"} font-medium truncate`}>{isTransfer ? (t.lux ? <bdi>{L(`${accName(r.accountId)} to ${accName(r.toAccountId)}`, `${accName(r.accountId)} لـ ${accName(r.toAccountId)}`)}</bdi> : `${accName(r.accountId)} → ${accName(r.toAccountId)}`) : r.owedBy ? <span data-no-tr>{L(<>Owed by <bdi>{r.owedBy}</bdi></>, <>دين على <bdi>{r.owedBy}</bdi></>)}</span> : (cat ? categoryPath(state.categories, cat.id) : "Uncategorized")}{r.receiptPath ? <ScanLine size={11} style={{ display: "inline", marginLeft: 5, opacity: 0.55 }} /> : null}</div>
                            <div className="text-[12px] truncate" style={{ color: t.textSoft }}>{isTransfer ? "Transfer" : accName(r.accountId)}{fees.has(r.id) ? L(`, fee ${fmtNum(fees.get(r.id))}`, `، رسوم ${fmtNum(fees.get(r.id))}`) : ""}{r.notes ? (t.lux ? L(", ", "، ") + r.notes.replace(/^→\s*/, "").replace(/ [—·] /g, L(", ", "، ")) : " · " + r.notes) : ""}{r.splitTotal ? (t.lux ? L(`, part of ${fmtNum(r.splitTotal)}`, `، جزء من ${fmtNum(r.splitTotal)}`) : ` · part of ${fmtNum(r.splitTotal)}`) : ""}</div>
                          </div>
                        </div>
                      }
                      right={<Amount value={r.amount} size="sm" tone={isTransfer ? undefined : r.type === "income" ? "pos" : t.lux ? undefined : "neg"} prefix={isTransfer ? "" : r.type === "income" ? "+" : "-"} />}
                    />
                    </SwipeRow>
                  );
                })}
              </Card>
            </div>
          ))}
        </div>
      )}

      <QuickMenu open={!!menu} rect={menu?.rect} onClose={() => setMenu(null)}
        preview={menu && (() => { const r = menu.r, cat = state.categories.find((c) => c.id === r.categoryId); return (
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0"><div className="text-[14px] font-medium truncate">{r.type === "transfer" ? "Transfer" : cat ? categoryPath(state.categories, cat.id) : "Uncategorized"}</div>
              <div className="text-[12px] truncate" style={{ color: t.textSoft }}>{fmtDate(r.date)}{r.notes ? dot(t) + r.notes : ""}</div></div>
            <Amount value={r.amount} size="sm" tone={r.type === "income" ? "pos" : r.type === "expense" ? "neg" : undefined} />
          </div>); })()}
        actions={menu ? [
          { label: "Edit", icon: t.lux ? null : <span>✎</span>, onClick: () => onEdit(menu.r.tx) },
          ...(onRepeat && menu.r.type !== "transfer" ? [{ label: "Repeat today", icon: t.lux ? null : <span>↻</span>, onClick: () => onRepeat(menu.r.tx) }] : []),
          ...(onDelete ? [{ label: "Delete", icon: t.lux ? null : <span>🗑</span>, danger: true, onClick: () => { if (window.confirm("Delete this transaction?")) onDelete(menu.r.tx.id); } }] : []),
        ] : []} />

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter transactions"
        footer={<div className="flex gap-2">
          <GhostButton full onClick={() => { setFType("all"); setFAccount("all"); setFCats([]); setFRange("all"); setFFrom(""); setFTo(""); }}>Reset</GhostButton>
          <PrimaryButton full onClick={() => setFilterOpen(false)}>Apply</PrimaryButton>
        </div>}>
        <FieldLabel>Type</FieldLabel>
        <SelectPills value={fType} onChange={setFType} options={[{ id: "all", label: "All" }, { id: "expense", label: "Expense" }, { id: "income", label: "Income" }, { id: "transfer", label: "Transfer" }]} />
        <div className="mt-5"><FieldLabel>Account</FieldLabel>
          <SelectPills value={fAccount} onChange={setFAccount} options={[{ id: "all", label: "All" }, ...state.accounts]} rank={(id) => (id === "all" ? Infinity : closed.has(id) ? -1 : uses[id] || 0)}
            getLabel={(a) => (t.lux && closed.has(a.id) ? `${a.name} (${L("closed", "مقفول")})` : a.name || a.label)} />
        </div>
        <div className="mt-5"><FieldLabel>Date</FieldLabel>
          <SelectPills value={fRange} onChange={setFRange} options={RANGES} getLabel={(a) => a.label} />
          {fRange === "custom" && <div className="grid grid-cols-2 gap-2 mt-2">
            <div><div className="text-[11px] mb-1" style={{ color: t.textSoft }}>From</div><TextInput type="date" value={fFrom} onChange={setFFrom} /></div>
            <div><div className="text-[11px] mb-1" style={{ color: t.textSoft }}>To</div><TextInput type="date" value={fTo} onChange={setFTo} /></div>
          </div>}
        </div>
        <div className="mt-5"><FieldLabel>Categories</FieldLabel>
          <div className="text-[12px] mb-2" style={{ color: t.textSoft }}>Pick a whole group or single categories. You can pick more than one.</div>
          {["expense", "income"].map((ty) => (
            <div key={ty}>
              <div className="text-[11px] font-semibold uppercase mt-2 mb-1.5" style={{ color: t.textFaint }}>{ty === "expense" ? "Expenses" : "Income"}</div>
              {state.categories.filter((g) => !g.parentId && (g.type === ty || (ty === "expense" && g.type === "both"))).map((g) => {
                const kids = childrenOf(state.categories, g.id);
                const hue = categoryHue(state.categories, g.id);
                const gOn = fCats.includes(g.id);
                const tog = (id) => setFCats(fCats.includes(id) ? fCats.filter((x) => x !== id) : [...fCats, id]);
                return (
                  <div key={g.id} className="rounded-2xl p-2.5 mb-2" style={{ border: `1px solid ${gOn ? hue : t.line}` }}>
                    <button onClick={() => setFCats(gOn ? fCats.filter((x) => x !== g.id) : [...fCats.filter((x) => !kids.some((k) => k.id === x)), g.id])} className="flex items-center justify-between w-full text-[13px] font-semibold">
                      <span style={{ color: hue }}>{g.name}</span>
                      <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: gOn ? hue : t.bgAlt, color: gOn ? "#fff" : t.textSoft }}>{gOn ? plain(t, "✓ Whole group") : "Whole group"}</span>
                    </button>
                    {kids.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">
                      {kids.map((k) => {
                        const on = gOn || fCats.includes(k.id);
                        return <button key={k.id} disabled={gOn} onClick={() => tog(k.id)} className="px-2.5 py-1.5 rounded-full text-[12px]"
                          style={{ background: on ? hue : "transparent", color: on ? "#fff" : t.text, border: `1px solid ${on ? hue : t.line}`, opacity: gOn ? 0.6 : 1 }}>{k.name}</button>;
                      })}
                    </div>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Sheet>
    </Screen>
  );
}

const RANGES = [
  { id: "all", label: "All time" }, { id: "this", label: "This month" }, { id: "last", label: "Last month" },
  { id: "last2", label: "Last + this month" }, { id: "3m", label: "Last 3 months" }, { id: "year", label: "This year" }, { id: "custom", label: "Custom" },
];
function rangeDates(range, from, to) {
  const m0 = `${thisMonthKey()}-01`;
  switch (range) {
    case "this": return [m0, null];
    case "last": return [addMonthsISO(m0, -1), addDaysISO(m0, -1)];
    case "last2": return [addMonthsISO(m0, -1), null];
    case "3m": return [addMonthsISO(m0, -2), null];
    case "year": return [`${todayISO().slice(0, 4)}-01-01`, null];
    case "custom": return [from || null, to || null];
    default: return [null, null];
  }
}
