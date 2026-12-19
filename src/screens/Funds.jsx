import { useState, useMemo } from "react";
import { X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { accountValue } from "../lib/calculations";
import { L, isAr } from "../lib/i18n";
import { Screen } from "../components/ui";

/* =========================================================================
   صناديقي — the three main money boxes (apartment, emergency, investing).
   Each fund is a vault door: the ring is the whole fund's progress and each
   bolt is one item, shut once that item hits its target. Tap the door and it
   swings open on drawers, one per item, each with a "Transfer" button.

   Items point at accounts by name, so nothing extra is stored. An account
   used by several funds (Thndr Clouds) is split by fund priority: the
   emergency fund fills first, then the apartment, then investing; whatever
   is left is shown as not assigned. Fixed items (the bank certificate) have
   no account; their amount is set here.
   Monthly items aim at 12 months of contributions.
   ========================================================================= */
export const DEFAULT_FUNDS = [
  { id: "home", name: ["Apartment", "تجهيز الشقة"], color: "#4F7FE8", priority: 2, items: [
    { name: ["Annual certificate · Islamic bank", "شهادة سنوية · بنك إسلامي"], fixed: 300000, currency: "EGP", target: 300000, note: ["Fixed", "ثابتة"] },
    { name: ["Thndr Clouds", "ثاندر كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 180000, monthly: 15000, note: ["+15,000 a month", "+١٥ ألف شهرياً"] },
    { name: ["Darahim", "دراهم"], account: "دراهم", currency: "SAR", target: 12000, monthly: 1000, note: ["+1,000 SAR a month", "+١٬٠٠٠ ريال شهرياً"] },
  ] },
  { id: "emergency", name: ["Emergency", "الطوارئ"], color: "#17A67A", priority: 1, items: [
    { name: ["Cash dollars", "كاش دولار"], account: "Cash (USD)", currency: "USD", target: 1000, note: ["Target $1,000", "هدف ١٬٠٠٠ دولار"] },
    { name: ["Cash pounds", "كاش جنيه"], account: "Cash (EGP)", currency: "EGP", target: 20000, note: ["Target 20,000", "هدف ٢٠ ألف جنيه"] },
    { name: ["Thndr Clouds", "ثاندر كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 50000, note: ["Target 50,000", "هدف ٥٠ ألف جنيه"] },
  ] },
  { id: "invest", name: ["Investing", "الاستثمار"], color: "#E0952F", priority: 3, items: [
    { name: ["Thndr stocks", "ثاندر أسهم"], account: "Thndr", currency: "EGP", target: 60000, monthly: 5000, note: ["+5,000 → 10,000 a month", "+٥ ← ١٠ آلاف شهرياً"] },
    { name: ["Clouds", "كلاودز"], account: "Thndr Clouds", currency: "EGP", target: 60000, monthly: 5000, note: ["+5,000 a month", "+٥ آلاف شهرياً"] },
    { name: ["SPUS", "SPUS"], fixed: 0, currency: "SAR", target: 12000, monthly: 1000, note: ["+1,000 SAR a month · no account yet", "+١٬٠٠٠ ريال شهرياً · مش مربوط بحساب لسه"] },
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
      return { ...it, acc, value, pct: it.target > 0 ? Math.min(value / it.target, 1) : 0, done: it.target > 0 && value >= it.target };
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
        <div className="text-[11.5px]" style={{ color: t.textFaint }}>{tr(it.note)}</div>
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

function FundVault({ fund, t, dark, onTransfer }) {
  const [open, setOpen] = useState(false);
  const ar = isAr();
  const main = L("EGP", "ج.م");
  return (
    <div className="mx-4 mt-5">
      <div className="flex items-baseline justify-between px-1">
        <div className="text-[18px] font-bold" style={{ fontFamily: FONT_DISPLAY }}>{tr(fund.name)}</div>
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

export default function FundsScreen({ state, fxRates, onTransfer, dark }) {
  const t = useTheme();
  const { list, total, unassigned } = useMemo(() => computeFunds(state, fxRates), [state, fxRates]);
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
      {list.map((f) => <FundVault key={f.id} fund={f} t={t} dark={dark} onTransfer={onTransfer} />)}
      <div className="mx-4 mt-6 text-[12px] leading-relaxed text-center" style={{ color: t.textFaint }}>
        {L("Thndr Clouds fills the emergency fund first, then the apartment, then investing.", "ثاندر كلاودز بيملا الطوارئ الأول، بعدين الشقة، بعدين الاستثمار.")}
        {unassigned.map((u) => <div key={u.name}>{L(`${u.name}: ${fmtNum(Math.round(u.value))} not assigned to a fund`, `${u.name}: ${fmtNum(Math.round(u.value))} مش متوزع على صندوق`)}</div>)}
      </div>
    </Screen>
  );
}
