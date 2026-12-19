import { useState, useMemo } from "react";
import { X, Pencil, Plus, Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { accountValue } from "../lib/calculations";
import { L, isAr } from "../lib/i18n";
import { Screen, Sheet, FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";

/* =========================================================================
   صناديقي — the three main money boxes (apartment, emergency, investing).
   Each fund is a vault door: the ring is the whole fund's progress and each
   bolt is one item, shut once that item hits its target. Tap the door and it
   swings open on drawers, one per item, each with a "Transfer" button.

   Items point at accounts by name. The defaults below are used until you
   edit a fund (pencil); then the whole list is saved in extras.funds. An account
   used by several funds (Thndr Clouds) is split by fund priority: the
   emergency fund fills first, then the apartment, then investing; whatever
   is left is shown as not assigned. Fixed items (the bank certificate) have
   no account; their amount is set here.
   Monthly items aim at 12 months of contributions.
   ========================================================================= */
export const DEFAULT_FUNDS = [
  { id: "home", name: ["Apartment", "تجهيز الشقة"], color: "#4F7FE8", priority: 2, items: [
    { name: ["Annual certificate · Islamic bank", "شهادة سنوية · بنك إسلامي"], fixed: 300000, currency: "EGP", target: 300000 },
    { name: ["Thndr Clouds", "ثاندر كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 180000, monthly: 15000 },
    { name: ["Darahim", "دراهم"], account: "دراهم", currency: "SAR", target: 12000, monthly: 1000 },
  ] },
  { id: "emergency", name: ["Emergency", "الطوارئ"], color: "#17A67A", priority: 1, items: [
    { name: ["Cash dollars", "كاش دولار"], account: "Cash (USD)", currency: "USD", target: 1000 },
    { name: ["Cash pounds", "كاش جنيه"], account: "Cash (EGP)", currency: "EGP", target: 20000 },
    { name: ["Thndr Clouds", "ثاندر كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 50000 },
  ] },
  { id: "invest", name: ["Investing", "الاستثمار"], color: "#E0952F", priority: 3, items: [
    { name: ["Thndr stocks", "ثاندر أسهم"], account: "Thndr", currency: "EGP", target: 60000, monthly: 5000 },
    { name: ["Clouds", "كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 60000, monthly: 5000 },
    { name: ["SPUS", "SPUS"], fixed: 0, currency: "SAR", target: 12000, monthly: 1000 },
  ] },
];

const tr = (pair) => L(pair[0], pair[1]);

// Works out every item's amount (in its own currency) and each fund's progress in the main currency.
export function computeFunds(state, fxRates = {}, funds = DEFAULT_FUNDS) {
  const main = state.meta.currency;
  const toMain = (v, c) => (c === main ? v : v * (fxRates[c] || 1));
  const active = state.accounts.filter((a) => a.status === "active");
  const findAcc = (name) => active.find((a) => a.name === name) || null;
  const uses = {};
  funds.forEach((f) => f.items.forEach((it) => { if (it.account) uses[it.account] = (uses[it.account] || 0) + 1; }));
  // shared accounts: hand out the balance by fund priority, each item up to its target
  const left = {};
  const amount = new Map();
  [...funds].sort((a, b) => a.priority - b.priority).forEach((f) => f.items.forEach((it) => {
    if (!it.account) return;
    const acc = findAcc(it.account);
    const bal = acc ? accountValue(state, acc.id) : 0;
    if (uses[it.account] > 1) {
      if (!(it.account in left)) left[it.account] = bal;
      const take = Math.max(Math.min(left[it.account], it.target), 0);
      left[it.account] -= take;
      amount.set(it, take);
    } else amount.set(it, bal);
  }));
  const list = funds.map((f) => {
    const items = f.items.map((it) => {
      const acc = it.account ? findAcc(it.account) : null;
      const value = it.account ? amount.get(it) || 0 : it.fixed || 0;
      const currency = acc ? acc.currency || main : it.currency || main;
      return { ...it, currency, acc, value, pct: it.target > 0 ? Math.min(value / it.target, 1) : 0, done: it.target > 0 && value >= it.target };
    });
    const target = items.reduce((s, i) => s + toMain(i.target, i.currency), 0);
    const reached = items.reduce((s, i) => s + toMain(Math.min(i.value, i.target), i.currency), 0);
    const held = items.reduce((s, i) => s + toMain(i.value, i.currency), 0);
    return { ...f, items, target, reached, held, pct: target > 0 ? Math.min(reached / target, 1) : 0 };
  });
  const unassigned = Object.entries(left).filter(([, v]) => v > 0.5).map(([name, v]) => ({ name, value: v }));
  return { list, total: list.reduce((s, f) => s + f.held, 0), unassigned };
}

const SYM = { EGP: ["EGP", "ج.م"], SAR: ["SAR", "ر.س"], USD: ["$", "$"] };
const sym = (c) => (SYM[c] ? tr(SYM[c]) : c);

const itemNote = (it) => {
  const parts = [];
  if (it.monthly > 0) parts.push(L(`+${fmtNum(it.monthly)} ${sym(it.currency)} a month`, `+${fmtNum(it.monthly)} ${sym(it.currency)} شهرياً`));
  if (!it.account) parts.push(it.fixed > 0 ? L("Fixed amount", "مبلغ ثابت") : L("No account linked", "مش مربوط بحساب"));
  else if (!it.acc) parts.push(L(`"${it.account}" not found`, `مش لاقي حساب "${it.account}"`));
  return parts.join(" · ");
};

function Ring({ pct, color, r, w, c, track }) {
  return (
    <>
      <circle cx={c} cy={c} r={r} fill="none" stroke={track} strokeWidth={w} />
      <circle cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={w} pathLength="100" strokeDasharray={`${Math.max(pct * 100, 0.01)} 100`}
        transform={`rotate(-90 ${c} ${c})`} strokeLinecap="round" style={{ transition: "stroke-dasharray .9s ease" }} />
    </>
  );
}

function VaultDoor({ fund, t, dark }) {
  const face = dark ? "#151824" : "#EEF0F7", rim = dark ? "#2E3346" : "#D3D6E3", hub = dark ? "#1E2232" : "#FFFFFF";
  return (
    <svg viewBox="0 0 240 240" style={{ width: "min(82%, 250px)", height: "auto" }} aria-hidden="true">
      <circle cx="120" cy="120" r="88" fill={face} stroke={rim} strokeWidth="2" />
      <Ring pct={fund.pct} color={fund.color} r={88} w={6} c={120} track={rim} />
      {fund.items.map((it, k) => (
        <rect key={k} x={it.done ? 184 : 196} y={70 + k * 60} width={it.done ? 40 : 28} height="14" rx="5" fill={fund.color} opacity={it.done ? 1 : 0.35} />
      ))}
      <circle cx="120" cy="120" r="46" fill={hub} stroke={rim} />
      <g stroke={rim} strokeWidth="6" strokeLinecap="round">
        <line x1="120" y1="66" x2="120" y2="80" /><line x1="120" y1="160" x2="120" y2="174" /><line x1="66" y1="120" x2="80" y2="120" />
      </g>
      <text x="120" y="129" textAnchor="middle" fontSize="28" fontWeight="800" fill={fund.color} fontFamily={FONT_DISPLAY}>{Math.round(fund.pct * 100)}%</text>
    </svg>
  );
}

function Drawer({ it, color, t, dark, onTransfer }) {
  const q = Math.round(it.pct * 100);
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: t.card, border: `1px solid ${it.done ? color : t.line}` }}>
      <svg viewBox="0 0 46 46" width="44" height="44" className="shrink-0" aria-hidden="true">
        <Ring pct={it.pct} color={color} r={18} w={5} c={23} track={dark ? "#2E3346" : "#E3E5EE"} />
        <text x="23" y="27" textAnchor="middle" fontSize={it.done ? 14 : 11} fill={it.done ? color : t.text}>{it.done ? "✓" : q}</text>
      </svg>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold truncate">{tr(it.name)}</div>
        <div className="text-[12px]" style={{ color: t.textSoft }}>{fmtNum(Math.round(it.value))} / {fmtNum(it.target)} {sym(it.currency)}</div>
        <div className="text-[11.5px]" style={{ color: t.textFaint }}>{itemNote(it)}</div>
      </div>
      {it.acc && (
        <button onClick={() => onTransfer(it)} className="shrink-0 rounded-lg px-3 text-[13px] font-semibold active:opacity-70"
          style={{ minHeight: 36, border: `1.5px solid ${color}`, color }}>
          {L("Transfer", "حوّل")}
        </button>
      )}
    </div>
  );
}

function FundVault({ fund, t, dark, onTransfer, onEdit }) {
  const [open, setOpen] = useState(false);
  const ar = isAr();
  const main = L("EGP", "ج.م");
  return (
    <div className="mx-4 mt-5">
      <div className="flex items-baseline justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="text-[18px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{tr(fund.name)}</div>
          <button onClick={onEdit} aria-label={L("Edit fund", "عدّل الصندوق")} className="p-1.5 rounded-full active:opacity-60" style={{ background: t.bgAlt }}>
            <Pencil size={13} color={t.textSoft} />
          </button>
        </div>
        <div className="text-[12.5px]" style={{ color: t.textSoft }}>{fmtNum(Math.round(fund.reached))} / {fmtNum(Math.round(fund.target))} {main}</div>
      </div>
      <div className="relative mt-2 rounded-3xl" style={{ background: dark ? "#1A1D2A" : "#E4E7F0", border: `1.5px solid ${dark ? "#2E3346" : "#D3D6E3"}`, perspective: 1200, minHeight: 280 }}>
        <div className="p-3 grid gap-2" style={{ minHeight: 280 }}>
          {fund.items.map((it, k) => <Drawer key={k} it={it} color={fund.color} t={t} dark={dark} onTransfer={(x) => onTransfer(fund, x)} />)}
        </div>
        <button onClick={() => setOpen(true)} aria-label={L(`Open ${tr(fund.name)}`, `افتح خزنة ${tr(fund.name)}`)}
          className="absolute inset-0 rounded-3xl grid place-items-center"
          style={{
            background: dark ? "linear-gradient(145deg,#232838,#181B27)" : "linear-gradient(145deg,#FFFFFF,#ECEEF5)",
            transformOrigin: ar ? "right center" : "left center", backfaceVisibility: "hidden",
            transform: open ? `rotateY(${ar ? -105 : 105}deg)` : "none",
            visibility: open ? "hidden" : "visible",
            transition: open ? "transform .9s cubic-bezier(.6,.05,.25,1), visibility 0s .9s" : "transform .9s cubic-bezier(.6,.05,.25,1)",
          }}>
          <VaultDoor fund={fund} t={t} dark={dark} />
        </button>
        {open && (
          <button onClick={() => setOpen(false)} aria-label={L("Close", "اقفل")} className="absolute -top-3 rounded-full grid place-items-center"
            style={{ [ar ? "left" : "right"]: -6, width: 34, height: 34, background: t.card, border: `1px solid ${t.line}` }}>
            <X size={16} color={t.textSoft} />
          </button>
        )}
      </div>
    </div>
  );
}

export default function FundsScreen({ state, fxRates, onTransfer, onSaveFunds, dark }) {
  const t = useTheme();
  const funds = state.meta.extras?.funds?.length ? state.meta.extras.funds : DEFAULT_FUNDS;
  const { list, total, unassigned } = useMemo(() => computeFunds(state, fxRates, funds), [state, fxRates, funds]);
  const [editing, setEditing] = useState(null); // fund id
  const editFund = funds.find((f) => f.id === editing);
  const main = state.meta.currency;
  return (
    <Screen>
      <div className="px-4 pt-6 flex items-end justify-between gap-3">
        <div>
          <div className="text-[22px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{L("My funds", "صناديقي")}</div>
          <div className="text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{L("Tap a vault to open it · each drawer is an account", "اضغط على الخزنة تفتحها · كل درج = حساب")}</div>
        </div>
        <div className="text-end">
          <div className="text-[11.5px]" style={{ color: t.textSoft }}>{L("In the funds", "إجمالي الصناديق")}</div>
          <div className="text-[20px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{fmtNum(Math.round(total))} <span className="text-[12px]">{sym(main)}</span></div>
        </div>
      </div>
      {list.map((f) => <FundVault key={f.id} fund={f} t={t} dark={dark} onTransfer={onTransfer} onEdit={() => setEditing(f.id)} />)}
      <div className="mx-4 mt-6 text-[12px] leading-relaxed text-center" style={{ color: t.textFaint }}>
        {L("Thndr Clouds fills the emergency fund first, then the apartment, then investing.", "ثاندر كلاودز بيملا الطوارئ الأول، بعدين الشقة، بعدين الاستثمار.")}
        {unassigned.map((u) => <div key={u.name}>{L(`${u.name}: ${fmtNum(Math.round(u.value))} not assigned to a fund`, `${u.name}: ${fmtNum(Math.round(u.value))} مش متوزع على صندوق`)}</div>)}
      </div>
      <Sheet open={!!editFund} onClose={() => setEditing(null)} title={editFund ? L(`Edit ${tr(editFund.name)}`, `تعديل ${tr(editFund.name)}`) : ""}>
        {editFund && <FundEditForm state={state} fund={editFund} onSave={(next) => {
          onSaveFunds(funds.map((f) => (f.id === next.id ? next : f)));
          setEditing(null);
        }} />}
      </Sheet>
    </Screen>
  );
}

/* ---------- edit one fund: its name, and each item's account / amount, target and monthly plan ---------- */
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : 0; };

function FundEditForm({ state, fund, onSave }) {
  const t = useTheme();
  const main = state.meta.currency;
  const accounts = state.accounts.filter((a) => a.status === "active");
  const [name, setName] = useState(tr(fund.name));
  const [items, setItems] = useState(() => fund.items.map((it) => ({
    name: tr(it.name), kind: it.account ? "account" : "fixed", account: it.account || accounts[0]?.name || "",
    fixed: String(it.fixed ?? ""), currency: it.currency || main, target: String(it.target ?? ""), monthly: String(it.monthly ?? ""),
  })));
  const set = (i, patch) => setItems((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const currencies = [...new Set([main, "EGP", "SAR", "USD", ...accounts.map((a) => a.currency).filter(Boolean)])];
  const canSave = name.trim() && items.every((it) => it.name.trim() && num(it.target) > 0);
  const save = () => onSave({
    ...fund, name: [name.trim(), name.trim()],
    items: items.map((it) => it.kind === "account"
      ? { name: [it.name.trim(), it.name.trim()], account: it.account, target: num(it.target), monthly: num(it.monthly) || undefined }
      : { name: [it.name.trim(), it.name.trim()], fixed: num(it.fixed), currency: it.currency, target: num(it.target), monthly: num(it.monthly) || undefined }),
  });
  const selStyle = { background: t.card, color: t.text, border: `1px solid ${t.line}` };
  return (
    <div>
      <FieldLabel>{L("Fund name", "اسم الصندوق")}</FieldLabel>
      <TextInput value={name} onChange={setName} />
      {items.map((it, i) => {
        const acc = accounts.find((a) => a.name === it.account);
        const cur = it.kind === "account" ? acc?.currency || main : it.currency;
        return (
          <div key={i} className="mt-4 rounded-2xl p-3.5" style={{ background: t.bgAlt, border: `1px solid ${t.line}` }}>
            <div className="flex items-center gap-2">
              <div className="flex-1"><TextInput value={it.name} onChange={(v) => set(i, { name: v })} placeholder={L("Item name", "اسم البند")} /></div>
              <button onClick={() => setItems((p) => p.filter((_, k) => k !== i))} aria-label={L("Remove", "احذف")} className="p-2.5 rounded-xl active:opacity-60" style={{ background: t.card }}>
                <Trash2 size={16} color={t.red} />
              </button>
            </div>
            <div className="mt-3">
              <SelectPills options={[{ id: "account", label: L("From an account", "من حساب") }, { id: "fixed", label: L("Fixed amount", "مبلغ ثابت") }]} value={it.kind} onChange={(v) => set(i, { kind: v })} />
            </div>
            {it.kind === "account" ? (
              <div className="mt-3"><FieldLabel>{L("Account", "الحساب")}</FieldLabel>
                <select value={it.account} onChange={(e) => set(i, { account: e.target.value })} className="w-full px-3.5 py-3 rounded-2xl text-[15px] outline-none" style={selStyle}>
                  {!acc && it.account && <option value={it.account}>{it.account}</option>}
                  {accounts.map((a) => <option key={a.id} value={a.name}>{a.name}{a.currency ? ` · ${a.currency}` : ""}</option>)}
                </select>
              </div>
            ) : (
              <div className="mt-3">
                <FieldLabel>{L("Amount you have now", "المبلغ اللي معاك دلوقتي")}</FieldLabel>
                <TextInput type="number" inputMode="decimal" value={it.fixed} onChange={(v) => set(i, { fixed: v })} placeholder="0" />
                <div className="mt-2"><SelectPills options={currencies.map((c) => ({ id: c, label: c }))} value={it.currency} onChange={(v) => set(i, { currency: v })} /></div>
              </div>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div><FieldLabel>{L(`Target (${cur})`, `الهدف (${cur})`)}</FieldLabel>
                <TextInput type="number" inputMode="decimal" value={it.target} onChange={(v) => set(i, { target: v })} placeholder="50000" /></div>
              <div><FieldLabel>{L(`Monthly (${cur})`, `شهرياً (${cur})`)}</FieldLabel>
                <TextInput type="number" inputMode="decimal" value={it.monthly} onChange={(v) => set(i, { monthly: v })} placeholder={L("optional", "اختياري")} /></div>
            </div>
          </div>
        );
      })}
      <button onClick={() => setItems((p) => [...p, { name: "", kind: "account", account: accounts[0]?.name || "", fixed: "", currency: main, target: "", monthly: "" }])}
        className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-2xl py-3 text-[14px] font-semibold active:opacity-70"
        style={{ border: `1.5px dashed ${t.lineStrong}`, color: t.text }}>
        <Plus size={16} /> {L("Add an item", "ضيف بند")}
      </button>
      <div className="mt-2 text-[11.5px]" style={{ color: t.textFaint }}>
        {L("An account used in more than one fund is split by priority: emergency first, then the apartment, then investing.", "الحساب اللي في أكتر من صندوق بيتوزع بالترتيب: الطوارئ الأول، بعدين الشقة، بعدين الاستثمار.")}
      </div>
      <div className="mt-5"><PrimaryButton full disabled={!canSave} onClick={save}>{L("Save", "احفظ")}</PrimaryButton></div>
    </div>
  );
}
