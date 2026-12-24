import { Place, Row } from "../places/Statement";
import { nm } from "../places/data";
import { useMemo, useState } from "react";
import { RefreshCw, ChevronLeft, ChevronRight, Users, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, CATEGORY_HUES } from "../lib/constants";
import { fmtNum, fmtDate, thisMonthKey, addMonthsISO, todayISO } from "../lib/utils";
import { categoryPath, childrenOf, rootOf, topLevel } from "../lib/categories";
import { Screen, Card, FieldLabel, PrimaryButton, SelectPills, Sheet } from "./ui";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";
import { PayFee } from "./Fee";
import { L, dateLocale } from "../lib/i18n";
import { Bar, Two, money } from "./Wallet";

/* Accounts someone shares with you (home money, cash + card):
   what came in, what's left and where every pound went, by her categories. */

const fr = (n) => fmtNum(Math.round(n || 0));
const shift = (k, n) => addMonthsISO(`${k}-01`, n).slice(0, 7);

// Effect of a transaction on a set of accounts (moves between two of them don't count).
function effect(t, ids) {
  const from = ids.has(t.accountId), to = t.toAccountId && ids.has(t.toAccountId);
  if (t.type === "income") return from ? { in: t.amount } : null;
  if (t.type === "expense") return from ? { spent: t.amount } : null;
  if (t.type === "transfer") {
    if (from && to) return null;
    if (to) return { in: t.toAmount != null ? t.toAmount : t.amount };
    if (from) return { out: t.amount };
  }
  return null;
}

// One owner's shared accounts, one month.
export function houseMonth(shared, ownerId, key) {
  const accs = shared.accounts.filter((a) => a.ownerId === ownerId);
  const ids = new Set(accs.map((a) => a.id));
  const cats = shared.categories;
  let opening = accs.reduce((s, a) => s + (a.initialBalance || 0), 0), balance = opening;
  let moneyIn = 0, spent = 0, out = 0;
  const groups = {}, rows = [], ins = [];
  for (const t of shared.transactions) {
    const e = effect(t, ids);
    if (!e) continue;
    const v = (e.in || 0) - (e.spent || 0) - (e.out || 0);
    balance += v;
    const k = t.date.slice(0, 7);
    if (k < key) opening += v;
    if (k !== key) continue;
    if (e.in) { moneyIn += e.in; ins.push({ t, v: e.in }); }
    if (e.out) out += e.out;
    if (e.spent) {
      spent += e.spent;
      const root = rootOf(cats, t.categoryId) || "none";
      const g = (groups[root] = groups[root] || { id: root, name: cats.find((c) => c.id === root)?.name || "Other", v: 0, subs: {} });
      g.v += e.spent;
      const sub = t.categoryId && t.categoryId !== root ? cats.find((c) => c.id === t.categoryId)?.name : null;
      if (sub) g.subs[sub] = (g.subs[sub] || 0) + e.spent;
      rows.push({ t, root, v: e.spent, path: categoryPath(cats, t.categoryId) || "Uncategorized", acc: accs.find((a) => a.id === t.accountId)?.name });
    }
  }
  const list = Object.values(groups).sort((a, b) => b.v - a.v).map((g, i) => ({ ...g, color: CATEGORY_HUES[i % CATEGORY_HUES.length], subs: Object.entries(g.subs).sort((a, b) => b[1] - a[1]) }));
  rows.sort((a, b) => (a.t.date < b.t.date ? 1 : a.t.date > b.t.date ? -1 : (b.t.createdAt || "").localeCompare(a.t.createdAt || "")));
  const pot = opening + moneyIn;
  return { accs, opening, moneyIn, spent, out, pot, balance, groups: list, rows, ins, cur: accs[0]?.currency || null };
}

// The same view for the person who shares: her own shared accounts, from her own data.
export function ownerHousehold(state, shared) {
  const mine = shared?.mine || [];
  if (!mine.length) return null;
  const ids = new Set(mine.map((s) => s.account_id));
  const me = "me";
  const who = [...new Set(mine.map((s) => (s.viewer_email || "").split("@")[0]).filter(Boolean))].join(L(" & ", " و "));
  return {
    mine, withMe: [{ id: "self", owner_id: me, owner_name: who || "Shared", account_id: [...ids][0] }],
    accounts: state.accounts.filter((a) => ids.has(a.id)).map((a) => ({ ...a, ownerId: me })),
    categories: state.categories, transactions: state.transactions, self: true,
  };
}

export function sharedOwners(shared) {
  if (!shared?.withMe?.length) return [];
  const m = {};
  for (const s of shared.withMe) m[s.owner_id] = m[s.owner_id] || { id: s.owner_id, name: s.owner_name || s.viewer_email || "Shared" };
  return Object.values(m).filter((o) => shared.accounts.some((a) => a.ownerId === o.id));
}

function SplitBar({ groups, total, h = 10 }) {
  const t = useTheme();
  return (
    <div className="flex rounded-full overflow-hidden gap-[2px]" style={{ height: h, background: t.bgAlt }}>
      {groups.map((g) => <div key={g.id} style={{ flex: g.v / Math.max(1, total), background: g.color }} />)}
    </div>
  );
}

/* One payment on a shared account: everything written on it, and its category if the owner lets you fix it. */
function SharedPayment({ shared, r, owner, cur, onFix, onClose }) {
  const t = useTheme();
  const cats = shared.categories, share = shared.withMe.find((s) => s.account_id === r.t.accountId), can = !!share?.can_fix;
  const [cat, setCat] = useState(r.t.categoryId), [busy, setBusy] = useState(false);
  const root = cat ? rootOf(cats, cat) : null, kids = root ? childrenOf(cats, root) : [];
  const line = (label, value) => value && <div className="flex items-start justify-between gap-6 py-3 text-[14.5px]" style={{ borderBottom: `1px solid ${t.line}` }}><span className="shrink-0" style={{ color: t.textSoft }}>{label}</span><span dir="auto" className="text-end min-w-0" style={{ overflowWrap: "anywhere" }}>{value}</span></div>;
  return (
    <div data-no-tr>
      <div className={t.lux ? "l-fig" : "text-3xl font-bold"}>{fr(r.v)} <span className="text-[14px]" style={{ color: t.textSoft }}>{cur}</span></div>
      <div className="mt-2">
        {line(L("Note", "الملاحظة"), r.t.notes || L("Nothing written", "مفيش حاجة مكتوبة"))}
        {line(L("Category", "الكاتيجوري"), r.path)}
        {line(L("Date", "التاريخ"), fmtDate(r.t.date, { weekday: "long", day: "numeric", month: "long" }))}
        {line(L("Account", "الحساب"), r.acc)}
      </div>
      {can ? <>
        <div className="mt-6"><FieldLabel>{L("Move it to", "انقلها لـ")}</FieldLabel>
          <SelectPills rows={3} options={topLevel(cats, "expense")} value={root} onChange={setCat} getLabel={(c) => c.name} /></div>
        {kids.length > 0 && <div className="mt-4"><FieldLabel>{L("Sub-category", "تصنيف فرعي")}</FieldLabel>
          <SelectPills rows={3} options={kids} value={cat} onChange={(id) => setCat(id === cat ? root : id)} getLabel={(c) => c.name} /></div>}
        <div className="mt-6"><PrimaryButton full disabled={busy || !cat || cat === r.t.categoryId} onClick={async () => { setBusy(true); const ok = await onFix(r.t.id, cat); setBusy(false); if (ok) onClose(); }}>{L("Save the category", "احفظ التصنيف")}</PrimaryButton></div>
      </> : <p className="mt-5 text-[13.5px]" style={{ color: t.textSoft, lineHeight: "20px" }}>{L(<>To fix a category from here, <bdi>{owner}</bdi> turns on “Can fix categories” once, in Settings, Share an account.</>, <>علشان تصحح التصنيف من هنا، <bdi>{owner}</bdi> تفتح "يقدر يصحح التصنيف" مرة واحدة من الإعدادات، شارك حساب.</>)}</p>}
    </div>
  );
}

/* Small card for the home page. */
export function HouseholdCard({ shared, onOpen }) {
  const t = useTheme();
  const owners = sharedOwners(shared);
  if (!owners.length) return null;
  const key = thisMonthKey();
  return owners.map((o) => {
    const m = houseMonth(shared, o.id, key);
    const last = m.rows[0];
    return (
      <Card key={o.id} className="p-4" onClick={onOpen}>
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-semibold flex items-center gap-1.5"><Users size={15} /> {L("Home money with", "مصروف البيت مع")} <bdi>{o.name}</bdi></div>
          <span className="text-[12px]" style={{ color: t.textSoft }}>{m.accs.length > 1 ? L(`${m.accs.length} accounts`, `${m.accs.length} حسابات`) : <bdi>{m.accs[0]?.name}</bdi>}</span>
        </div>
        <div className="flex items-end justify-between mt-2">
          <div><div className="text-[11.5px]" style={{ color: t.textSoft }}>{L("Spent this month", "اتصرف الشهر ده")}</div><div className="text-[22px] font-extrabold tabular-nums">{fr(m.spent)} <span className="text-[12px] font-semibold" style={{ color: t.textSoft }}>{L("of", "من")} {fr(m.pot)}</span></div></div>
          <div className="text-end"><div className="text-[11.5px]" style={{ color: t.textSoft }}>{L("Left", "فاضل")}</div><div className="text-[17px] font-bold tabular-nums" style={{ color: m.balance >= 0 ? t.green : t.red }}>{fr(m.balance)}</div></div>
        </div>
        <div className="mt-2"><SplitBar groups={m.groups} total={m.spent} /></div>
        {last && <div className="text-[12px] mt-2 truncate" style={{ color: t.textSoft }}>{L("Last:", "آخر حاجة:")} <bdi>{last.path}{last.t.notes ? ` · ${last.t.notes}` : ""}</bdi> · <b className="tabular-nums" style={{ color: t.text }}>{fr(last.v)}</b> · {fmtDate(last.t.date)}</div>}
      </Card>
    );
  });
}

/* Full page. */
/* Send home money from one of your accounts into one of hers. */
function SendMoney({ myState, fxRates, accs, onSend, onDone }) {
  const t = useTheme();
  const mine = myState.accounts.filter((a) => a.status === "active");
  const cats = myState.categories.filter((c) => c.type === "expense" || c.type === "both");
  const last = myState.meta.extras?.houseSend || {};
  const [to, setTo] = useState(last.to && accs.some((a) => a.id === last.to) ? last.to : accs[0]?.id);
  const [from, setFrom] = useState(last.from && mine.some((a) => a.id === last.from) ? last.from : mine[0]?.id);
  const [cat, setCat] = useState(last.cat || "");
  const [amt, setAmt] = useState("");
  const [fromAmt, setFromAmt] = useState("");
  const [note, setNote] = useState("");
  const [fee, setFee] = useState("");
  const [busy, setBusy] = useState(false);
  const [pad, setPad] = useState(null); // which field has its calculator open
  const toCur = accs.find((a) => a.id === to)?.currency || myState.meta.currency;
  const fromCur = mine.find((a) => a.id === from)?.currency || myState.meta.currency;
  const v = parseFloat(String(amt).replace(/,/g, "")) || 0;
  const rate = (c) => (c === myState.meta.currency ? 1 : fxRates[c] || null);
  const guess = toCur !== fromCur && rate(toCur) && rate(fromCur) ? Math.round(((v * rate(toCur)) / rate(fromCur)) * 100) / 100 : v;
  const fv = toCur !== fromCur ? parseFloat(String(fromAmt).replace(/,/g, "")) || guess : v;
  const field = { background: t.bgAlt, color: t.text };
  return (
    <Card className="p-4 mt-3">
      <div className="text-[14px] font-bold">{L("Send home money", "ابعت مصروف البيت")}</div>
      <div className="grid grid-cols-2 gap-2 mt-3 text-[12px]">
        <label><span style={{ color: t.textSoft }}>{L("From your account", "من حسابك")}</span><select value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full px-2 py-2 rounded-xl outline-none text-[13px]" style={field}>{mine.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label><span style={{ color: t.textSoft }}>{L("To account", "لحساب")}</span><select value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full px-2 py-2 rounded-xl outline-none text-[13px]" style={field}>{accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      </div>
      <div className="l-field mt-2 flex items-center rounded-xl pe-2" style={field}>
        <AmountInput value={amt} onChange={setAmt} placeholder={L(`Amount (${toCur})`, `المبلغ (${toCur})`)} className={`flex-1 min-w-0 py-2.5 text-[16px] font-bold outline-none bg-transparent ${t.lux ? "" : "px-3"}`} />
        <CalcToggle open={pad === "amt"} onClick={() => setPad(pad === "amt" ? null : "amt")} />
      </div>
      {pad === "amt" && <CalcPad value={amt} onChange={setAmt} onDone={() => setPad(null)} />}
      {toCur !== fromCur && <label className="block mt-2 text-[12px]"><span style={{ color: t.textSoft }}>{L(`Taken from your account (${fromCur})`, `اتخصم من حسابك (${fromCur})`)}</span>
        <span className="l-field mt-1 flex items-center rounded-xl pe-2" style={field}><AmountInput value={fromAmt} onChange={setFromAmt} placeholder={guess ? fmtNum(guess) : "0"} className={`flex-1 min-w-0 py-2 text-[14px] outline-none bg-transparent ${t.lux ? "" : "px-3"}`} />
          <CalcToggle open={pad === "from"} onClick={() => setPad(pad === "from" ? null : "from")} /></span></label>}
      {toCur !== fromCur && pad === "from" && <CalcPad value={fromAmt} onChange={setFromAmt} onDone={() => setPad(null)} />}
      <label className="block mt-2 text-[12px]"><span style={{ color: t.textSoft }}>{L("Recorded on your side as", "يتسجّل عندك في")}</span>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="mt-1 w-full px-2 py-2 rounded-xl outline-none text-[13px]" style={field}>
          <option value="">{L("Choose a category…", "اختار كاتيجوري…")}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{categoryPath(myState.categories, c.id)}</option>)}
        </select></label>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("Note (optional)", "ملاحظة (اختياري)")} className="mt-2 w-full px-3 py-2 rounded-xl text-[13px] outline-none" style={field} />
      <PayFee state={myState} account={mine.find((a) => a.id === from)} amount={fv} value={fee} onChange={setFee} startOn={!!last.insta && last.from === from} />
      <div className="flex gap-2 mt-3">
        <button onClick={onDone} className="flex-1 py-2.5 rounded-xl text-[14px]" style={{ background: t.bgAlt }}>{L("Cancel", "إلغاء")}</button>
        <button disabled={!v || !cat || !from || !to || busy} onClick={async () => { setBusy(true); const ok = await onSend({ to, from, amount: v, fromAmount: fv, categoryId: cat, note: note.trim(), date: todayISO(), fee: Math.round((parseFloat(fee) || 0) * 100) / 100 }); setBusy(false); if (ok) onDone(); }}
          className="flex-[2] py-2.5 rounded-xl text-[14px] font-bold" style={{ background: t.ink, color: "#fff", opacity: !v || !cat || busy ? 0.5 : 1 }}>{busy ? "…" : `${L("Send", "ابعت")} ${v ? fr(v) : ""}`}</button>
      </div>
      <div className="text-[11px] mt-2" style={{ color: t.textFaint }}>{L("Shows on her side as money in, and on yours as an expense in the category you pick.", "بيظهر عندها فلوس داخلة للحساب، وعندك مصروف في الكاتيجوري اللي اخترتها.")}</div>
    </Card>
  );
}

export function HouseholdScreen({ shared, onRefresh, myState, fxRates = {}, onSend, onFix, onOpenOwn, onShare, startSending = false }) {
  const t = useTheme();
  const owners = sharedOwners(shared);
  const [owner, setOwner] = useState(owners[0]?.id || null);
  const [key, setKey] = useState(thisMonthKey());
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [sending, setSending] = useState(startSending);
  const [shown, setShown] = useState(null); // the payment that's open
  const [inGroup, setInGroup] = useState(null); // the category that's open
  const tap = (r) => (shared.self ? onOpenOwn?.(r.t) : setShown(r));
  const m = useMemo(() => (owner ? houseMonth(shared, owner, key) : null), [shared, owner, key]);
  const label = new Date(`${key}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });

  if (!owners.length) {
    const text = L("Give home money an account of its own and share it, so you both see what’s left and where it goes. If the other one keeps that account, they share it from their phone, with your email.", "اعمل لمصروف البيت حساب لوحده وشاركه، فتشوفوا انتو الاتنين فاضل كام وبيروح فين. ولو الحساب ده مع الطرف التاني، يشاركه من موبايله بإيميلك.");
    return <Place p={{ id: "home", look: "rose", seal: "house", name: L("Home money", "مصروف البيت"), text: L("Not shared yet", "لسه متشاركش"), sub: L("For the two of you", "ليكم انتو الاتنين"), groups: [], empty: { title: L("One account for the house", "حساب واحد للبيت"), text, act: L("Share an account", "شارك حساب"), on: onShare } }} />;
  }
  const pct = m.pot > 0 ? Math.min(100, (m.spent / m.pot) * 100) : 0;
  if (t.lux) {
    const now = key === thisMonthKey(), left = now ? m.balance : m.pot - m.spent - m.out, who = owners.find((o) => o.id === owner)?.name, cur = m.cur || "";
    const line = (r) => ({ id: r.t.id, lead: String(Number(r.t.date.slice(8, 10))), title: r.t.notes || r.path, mini: m.accs.length > 1 ? r.acc : "", value: fr(r.v), main: r.v, on: () => tap(r) });
    const groups = [
      { id: "in", name: L("What it had", "كان فيه"), look: "sage", total: m.pot, rows: [{ id: "open", title: L("Left from last month", "فاضل من الشهر اللي فات"), value: fr(m.opening), main: m.opening }, ...m.ins.map((x, i) => ({ id: `i${i}`, title: L(`Came in on ${fmtDate(x.t.date)}`, `دخل ${fmtDate(x.t.date)}`), value: `+${fr(x.v)}`, main: x.v, tone: "pos" }))] },
      m.groups.length > 0 && { id: "went", name: L("What it went on", "اتصرف في إيه"), look: "peach", total: m.spent, show: 8, rows: m.groups.map((g) => ({ id: g.id, title: g.name, mini: `${Math.max(1, Math.round((g.v / Math.max(1, m.spent)) * 100))}%`, value: fr(g.v), main: g.v, on: () => setInGroup(g) })) },
      m.out > 0.5 && { id: "out", name: L("Moved out of it", "اتحوّل منه"), look: "blue", total: m.out, rows: [] },
      { id: "sum", sum: [now ? L("Left now", "الفاضل دلوقتي") : L("Left at the end", "اللي فضل آخر الشهر"), money(left), cur] },
      m.rows.length > 0 && { id: "pays", name: L("Payments", "المصاريف"), look: "mauve", side: String(m.rows.length), show: 8, rows: m.rows.map(line).map((x, i, a) => ({ ...x, lead: i && a[i - 1].lead === x.lead ? "" : x.lead })) },
    ].filter(Boolean);
    const p = { id: "home", look: "rose", seal: "house", name: L("Home money", "مصروف البيت"), amount: left, sub: L(`${cur} left, with ${nm(who)}`, `${nm(cur)} فاضل مع ${nm(who)}`), groups,
      foot: <><Bar look="rose" h={6} parts={[[pct, "var(--c-ink)"]]} /><Two look="rose" start={L(`${money(m.spent)} spent of ${money(m.pot)}`, `اتصرف ${money(m.spent)} من ${money(m.pot)}`)} end={label} /></>, more: [{ id: "re", label: busy ? L("Refreshing…", "بيتحدّث…") : L("Refresh", "حدّث"), on: async () => { setBusy(true); await onRefresh(); setBusy(false); } }] };
    const top = <div className="px-4" data-no-tr data-tour="send" style={{ marginBottom: 16 }}>
      {owners.length > 1 && <div className="flex gap-2" style={{ marginBottom: 14 }}>{owners.map((o) => <button key={o.id} onClick={() => setOwner(o.id)} aria-pressed={owner === o.id} className="l-chip rounded-full" style={{ background: owner === o.id ? t.ink : "transparent", color: owner === o.id ? "#fff" : t.text, border: `1px solid ${owner === o.id ? t.ink : t.lineStrong}` }}>{o.name}</button>)}</div>}
      {onSend && myState && (sending ? <SendMoney myState={myState} fxRates={fxRates} accs={m.accs} onSend={onSend} onDone={() => setSending(false)} /> : <button onClick={() => setSending(true)} className="l-btn w-full" style={{ background: t.ink, color: "#fff" }}>{L("Send home money", "ابعت مصروف البيت")}</button>)}</div>;
    return <><Place p={p} k={key} setK={setKey} action={top} />
      <Sheet open={!!inGroup} onClose={() => setInGroup(null)} title={inGroup?.name || ""}><div data-no-tr>{inGroup && m.rows.filter((r) => r.root === inGroup.id).map((r) => <Row key={r.t.id} r={{ ...line(r), on: () => { setInGroup(null); tap(r); } }} />)}</div></Sheet>
      <Sheet open={!!shown} onClose={() => setShown(null)} title={L("Payment", "مصروف")}>{shown && <SharedPayment shared={shared} r={shown} owner={who} cur={cur} onFix={onFix} onClose={() => setShown(null)} />}</Sheet></>;
  }
  return (
    <Screen>
      <div className="l-head px-4 pt-6 flex items-center justify-between">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>{L("Home money", "مصروف البيت")}</div>
        <button onClick={async () => { setBusy(true); await onRefresh(); setBusy(false); }} aria-label="Refresh" className="p-2 rounded-full" style={{ border: `1px solid ${t.line}` }}><RefreshCw size={15} className={busy ? "animate-spin" : ""} /></button>
      </div>
      {owners.length > 1 && (
        <div className="px-4 mt-2 flex gap-2">{owners.map((o) => <button key={o.id} onClick={() => setOwner(o.id)} className="px-3 py-1.5 rounded-full text-[12.5px] font-semibold" style={{ background: owner === o.id ? t.ink : t.card, color: owner === o.id ? "#fff" : t.text }}>{o.name}</button>)}</div>
      )}
      <div className="px-4 mt-3 flex items-center justify-between">
        <button onClick={() => setKey(shift(key, -1))} className="p-2 rounded-full" style={{ border: `1px solid ${t.line}` }} aria-label="Previous month"><ChevronLeft size={16} /></button>
        <div className="text-[14px] font-semibold">{label}</div>
        <button disabled={key >= thisMonthKey()} onClick={() => setKey(shift(key, 1))} className="p-2 rounded-full" style={{ border: `1px solid ${t.line}`, opacity: key >= thisMonthKey() ? 0.35 : 1 }} aria-label="Next month"><ChevronRight size={16} /></button>
      </div>

      <div className="px-4 mt-3">
        <Card className="p-4">
          <div className="text-[12px]" style={{ color: t.textSoft }}>{L("With", "مع")} <bdi>{owners.find((o) => o.id === owner)?.name} · {m.accs.map((a) => a.name).join(" + ")}</bdi></div>
          <div className="flex items-end justify-between mt-1">
            <div><div className="text-[26px] font-extrabold tabular-nums leading-tight">{fr(m.spent)}</div><div className="text-[12px]" style={{ color: t.textSoft }}>{L("spent of", "اتصرف من")} {fr(m.pot)}{m.cur ? ` ${m.cur}` : ""}</div></div>
            <div className="text-end"><div className="text-[12px]" style={{ color: t.textSoft }}>{key === thisMonthKey() ? L("Left now", "فاضل دلوقتي") : L("Left at month end", "فضل آخر الشهر")}</div><div className="text-[20px] font-bold tabular-nums" style={{ color: t.green }}>{fr(key === thisMonthKey() ? m.balance : m.pot - m.spent - m.out)}</div></div>
          </div>
          <div className="mt-3 h-[10px] rounded-full overflow-hidden" style={{ background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: t.ink, transition: "width .6s" }} /></div>
          <div className="grid grid-cols-3 gap-2 mt-3 text-[11.5px]">
            <div className="rounded-xl p-2" style={{ background: t.bgAlt }}><div style={{ color: t.textSoft }}>{L("At the start of the month", "كان في الحساب أول الشهر")}</div><b className="tabular-nums text-[13px]">{fr(m.opening)}</b></div>
            <div className="rounded-xl p-2" style={{ background: t.bgAlt }}><div style={{ color: t.textSoft }}>{L("Came in this month", "دخل الشهر ده")}</div><b className="tabular-nums text-[13px]" style={{ color: t.green }}>+{fr(m.moneyIn)}</b></div>
            <div className="rounded-xl p-2" style={{ background: t.bgAlt }}><div style={{ color: t.textSoft }}>{L("Payments", "عدد المصاريف")}</div><b className="tabular-nums text-[13px]">{m.rows.length}</b></div>
          </div>
        </Card>

        {onSend && myState && (sending
          ? <SendMoney myState={myState} fxRates={fxRates} accs={m.accs} onSend={onSend} onDone={() => setSending(false)} />
          : <button onClick={() => setSending(true)} className="mt-3 w-full py-3 rounded-2xl text-[14px] font-bold" style={{ background: t.ink, color: "#fff" }}>{L("+ Send home money", "+ ابعت مصروف البيت")}</button>)}

        {m.groups.length > 0 && (
          <Card className="p-4 mt-3">
            <div className="text-[13px] font-semibold mb-2">{L("What it went on", "اتصرف في إيه")}</div>
            <SplitBar groups={m.groups} total={m.spent} h={12} />
            {m.groups.map((g) => (
              <div key={g.id} className="mt-2.5">
                <button onClick={() => setOpen(open === g.id ? null : g.id)} className="w-full flex items-center justify-between text-[13.5px]">
                  <span className="flex items-center gap-2"><i className="inline-block rounded-full" style={{ width: 9, height: 9, background: g.color }} />{g.name}</span>
                  <span className="tabular-nums"><b>{fr(g.v)}</b> <span style={{ color: t.textFaint }}>· {Math.round((g.v / Math.max(1, m.spent)) * 100)}%</span></span>
                </button>
                {open === g.id && g.subs.length > 0 && <div className="mt-1 ps-5 text-[12px]" style={{ color: t.textSoft }}>{g.subs.map(([n, v]) => <div key={n} className="flex justify-between py-0.5"><span>{n}</span><span className="tabular-nums">{fr(v)}</span></div>)}</div>}
              </div>
            ))}
          </Card>
        )}

        <Card className="p-4 mt-3">
          <div className="text-[13px] font-semibold mb-1">{L("All payments", "كل المصاريف")}</div>
          {m.rows.length ? (all ? m.rows : m.rows.slice(0, 25)).map((r) => (
            <div key={r.t.id} onClick={() => tap(r)} className="flex items-center justify-between py-2 cursor-pointer active:opacity-60" style={{ borderBottom: `1px solid ${t.line}` }}>
              <div className="min-w-0"><div className="text-[13px]">{r.path}</div>{r.t.notes && <div dir="auto" className="text-[12.5px]" style={{ overflowWrap: "anywhere" }}>{r.t.notes}</div>}<div className="text-[11px]" style={{ color: t.textFaint }}>{fmtDate(r.t.date)}{m.accs.length > 1 ? ` · ${r.acc}` : ""}</div></div>
              <b className="text-[13px] tabular-nums shrink-0 ms-3">{fr(r.v)}</b>
            </div>
          )) : <div className="text-[12.5px] py-2" style={{ color: t.textFaint }}>{L("No payments recorded this month.", "مفيش مصاريف متسجلة في الشهر ده.")}</div>}
          {!all && m.rows.length > 25 && <button onClick={() => setAll(true)} className="w-full mt-2 py-2 rounded-xl text-[12.5px] font-semibold" style={{ background: t.bgAlt, color: t.ink }}>{L(`Show all (${m.rows.length})`, `اعرض الكل (${m.rows.length})`)}</button>}
          {m.ins.length > 0 && <div className="text-[11.5px] mt-2" style={{ color: t.textSoft }}>{L("Came in:", "دخل الحساب:")} {m.ins.map((x) => `${fr(x.v)} (${fmtDate(x.t.date)})`).join(" · ")}</div>}
        </Card>
      </div>
      <Sheet open={!!shown} onClose={() => setShown(null)} title={L("Payment", "مصروف")}>
        {shown && <SharedPayment shared={shared} r={shown} owner={owners.find((o) => o.id === owner)?.name} cur={m.cur || ""} onFix={onFix} onClose={() => setShown(null)} />}
      </Sheet>
    </Screen>
  );
}

/* Settings: share your accounts with someone, and see who shares with you. */
export function ShareSettings({ state, shared, onShare, onUnshare, onCanFix }) {
  const t = useTheme();
  const accounts = state.accounts.filter((a) => a.status === "active");
  const [acc, setAcc] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  if (shared === null) return <div className="text-[12px]" style={{ color: t.textSoft }}>Run the shared-accounts SQL in Supabase to switch this on.</div>;
  const mine = shared?.mine || [];
  return (
    <div>
      <div className="text-[12px]" style={{ color: t.textSoft }}>The person you share with sees that account's balance and every payment on it, its note and your categories. They see nothing else. They can't change anything, unless you let them fix a payment's category.</div>
      {mine.map((s) => (
        <div key={s.id} className="mt-2 rounded-xl px-3 py-2.5" style={{ background: t.bgAlt }}>
          <div className="flex items-center justify-between">
            <span className="text-[13px] min-w-0" style={{ overflowWrap: "anywhere" }}><b>{accounts.find((a) => a.id === s.account_id)?.name || "Account"}</b> → {s.viewer_email}</span>
            <button onClick={() => onUnshare(s.id)} aria-label="Stop sharing" className="p-1" style={{ color: t.red }}><X size={16} /></button>
          </div>
          {onCanFix && <div className="flex items-center justify-between gap-3 mt-2" data-no-tr>
            <span className="text-[13px]">{L("Can fix categories", "يقدر يصحح التصنيف")}</span>
            <button role="switch" aria-checked={!!s.can_fix} aria-label={L("Can fix categories", "يقدر يصحح التصنيف")} onClick={() => onCanFix(s.id, !s.can_fix)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: s.can_fix ? t.ink : t.lineStrong }}>
              <span className="absolute top-0.5 rounded-full bg-white transition-all" style={{ width: 20, height: 20, left: s.can_fix ? 22 : 2 }} />
            </button>
          </div>}
        </div>
      ))}
      <div className="mt-3 flex flex-col gap-2">
        <select value={acc} onChange={(e) => setAcc(e.target.value)} className="px-3 py-2.5 rounded-xl text-[14px] outline-none" style={{ background: t.bgAlt, color: t.text }}>
          <option value="">Choose an account…</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Their Mega Ledger email" className="px-3 py-2.5 rounded-xl text-[14px] outline-none" style={{ background: t.bgAlt, color: t.text }} />
        <button disabled={!acc || !email.includes("@") || busy} onClick={async () => { setBusy(true); const ok = await onShare(acc, email.trim()); setBusy(false); if (ok) { setAcc(""); } }}
          className="py-2.5 rounded-xl text-[14px] font-semibold" style={{ background: t.ink, color: "#fff", opacity: !acc || !email.includes("@") || busy ? 0.5 : 1 }}>Share this account</button>
      </div>
      {shared?.withMe?.length > 0 && (
        <div className="mt-4 text-[12.5px]" style={{ color: t.textSoft }}>Shared with you: {[...new Set(shared.withMe.map((s) => s.owner_name || "someone"))].join(", ")}. {L("See Home money in the Menu.", "شوف مصروف البيت في القائمة.")}</div>
      )}
    </div>
  );
}
