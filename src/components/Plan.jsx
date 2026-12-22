import { useEffect, useMemo, useState } from "react";
import { Plus, ChevronDown, Check, Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { dot, plain } from "./Ledger";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, addMonthsISO, daysBetween, uid } from "../lib/utils";
import { lastSalary, paydayPlan, paydayTransfers, freedomTimeline, potsOf } from "../lib/plan";
import { accountBalance } from "../lib/calculations";
import { Screen, Card } from "./ui";
import { dateLocale } from "../lib/i18n";

const fr = (n) => fmtNum(Math.round(n || 0));
const num = (s) => parseFloat(String(s).replace(/,/g, "")) || 0;
const monthYr = (key) => new Date(`${key.slice(0, 7)}-01T12:00:00`).toLocaleDateString(dateLocale(), { month: "short", year: "numeric" });

/* ================= Payday plan =================
   Shown in a sheet. The latest salary (or, once it's a week old / done,
   the next one, expected a month later) split into where it should go. */
export function PaydayPlan({ state, fxRates, onSplit, onSaveRows }) {
  const t = useTheme();
  const real = lastSalary(state);
  const today = todayISO();
  const realDone = !!(real && state.meta.extras?.payday?.done?.[real.id]);
  const next = real ? { id: `next-${addMonthsISO(real.date, 1)}`, date: addMonthsISO(real.date, 1), amount: real.amount, accountId: real.accountId, expected: true } : null;
  const [which, setWhich] = useState(() => (real && !realDone && daysBetween(real.date, today) <= 7 ? "last" : "next"));
  const sal = which === "last" ? real : next;
  const base = useMemo(() => (sal ? paydayPlan(state, fxRates, sal) : null), [state, fxRates, sal?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [edits, setEdits] = useState({});
  const [open, setOpen] = useState(null);
  const [custom, setCustom] = useState(null);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setEdits({}); setShown(false); const id = setTimeout(() => setShown(true), 60); return () => clearTimeout(id); }, [sal?.id]);

  if (!real) return <div className="text-[13px] py-6 text-center" style={{ color: t.textSoft }}>No salary recorded yet. Once one lands (filed under Salary), the plan shows up here.</div>;
  if (!base) return <div className="text-[13px] py-6 text-center" style={{ color: t.textSoft }}>Waiting for the exchange rate…</div>;

  const rows = base.rows.map((r) => ({ ...r, ...(edits[r.id] || {}) }));
  const used = rows.filter((r) => !r.off).reduce((s, r) => s + num(r.amount), 0);
  const left = base.salaryMain - used;
  const plan = { ...base, rows: rows.map((r) => ({ ...r, amount: num(r.amount) })) };
  const transfers = paydayTransfers(state, plan, fxRates);
  const accounts = state.accounts.filter((a) => a.status === "active" && a.type !== "credit");
  const set = (id, patch) => setEdits((e) => ({ ...e, [id]: { ...(e[id] || {}), ...patch } }));
  const sCur = base.salaryCur, inS = (v) => v / base.salaryRate;
  const done = which === "last" && realDone;
  const saveRows = (extra) => {
    const out = { ...(state.meta.extras?.payday?.rows || {}) };
    for (const r of rows) if (edits[r.id]) {
      const changed = Math.abs(num(r.amount) - r.suggested) > 0.5 && r.kind !== "commitments"; // commitments change every month: keep only where they go
      out[r.id] = { amount: changed ? num(r.amount) : undefined, toAccountId: r.toAccountId, off: r.off || undefined };
    }
    return { ...(state.meta.extras?.payday || {}), rows: out, ...extra };
  };

  return (
    <div className="pb-2">
      <div className="flex rounded-xl p-[3px] gap-[3px]" style={{ background: t.bgAlt }}>
        {[["last", `Salary · ${fmtDate(real.date)}`], ["next", `Next · ≈${fmtDate(next.date)}`]].map(([k, l]) => (
          <button key={k} onClick={() => setWhich(k)} className="flex-1 py-2 rounded-[10px] text-[12.5px] font-semibold" style={{ background: which === k ? t.card : "transparent", color: which === k ? t.text : t.textSoft }}>{l}</button>
        ))}
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-[12px]" style={{ color: t.textSoft }}>{sal.expected ? "Expected (same as last)" : "Salary"}</div>
          <div className="text-[28px] font-extrabold tabular-nums leading-tight" style={{ fontFamily: FONT_DISPLAY }}>{fmtNum(sal.amount)} <span className="text-[13px] font-semibold" style={{ color: t.textSoft }}>{sCur}</span></div>
        </div>
        {sCur !== base.main && <div className="text-[12px] text-end" style={{ color: t.textSoft }}>≈ {fr(base.salaryMain)} {base.main}<br />at {base.salaryRate.toFixed(2)}</div>}
      </div>
      <div className="text-[11.5px] mt-1" style={{ color: t.textFaint }}>Covers {fmtDate(base.start)} → {fmtDate(base.end)}. Amounts in {base.main}; change any of them.</div>

      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r) => {
          const pct = base.salaryMain > 0 ? Math.min(100, (num(r.amount) / base.salaryMain) * 100) : 0;
          const color = { commitments: "#6E5BD6", ef: "#2E9E78", limit: "#E08A3C", custom: "#3B82B0" }[r.kind];
          return (
            <div key={r.id} className="rounded-2xl p-3" style={{ background: t.card, border: `1px solid ${t.line}`, opacity: r.off ? 0.5 : 1 }}>
              <div className="flex items-center gap-2">
                <button onClick={() => set(r.id, { off: !r.off })} aria-label={r.off ? "Include" : "Skip"} className="shrink-0 rounded-md flex items-center justify-center" style={{ width: 20, height: 20, background: r.off ? "transparent" : color, border: `1.5px solid ${r.off ? t.lineStrong : color}` }}>{!r.off && <Check size={13} color="#fff" strokeWidth={3} />}</button>
                <button onClick={() => r.items && setOpen(open === r.id ? null : r.id)} className="flex-1 min-w-0 text-start text-[13.5px] font-semibold truncate flex items-center gap-1">
                  {r.name}{r.items && <ChevronDown size={14} style={{ transform: open === r.id ? "rotate(180deg)" : "none", transition: "transform .2s", color: t.textSoft }} />}
                </button>
                <input value={edits[r.id]?.amount ?? (r.amount ? Math.round(r.amount).toLocaleString("en-US") : "")} onChange={(e) => set(r.id, { amount: e.target.value })} inputMode="decimal" placeholder="0"
                  className="w-[96px] text-end px-2 py-1.5 rounded-lg text-[14px] font-bold tabular-nums outline-none" style={{ background: t.bgAlt, color: t.text }} />
              </div>
              <div className="mt-2 h-[7px] rounded-full overflow-hidden" style={{ background: t.bgAlt }}>
                <div className="h-full rounded-full" style={{ width: shown && !r.off ? `${pct}%` : 0, background: color, transition: "width .8s cubic-bezier(.2,.8,.2,1)" }} />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]" style={{ color: t.textSoft }}>
                <span>{sCur !== base.main ? `≈ ${fr(inS(num(r.amount)))} ${sCur}` : ""}</span>
                <select value={r.toAccountId || ""} onChange={(e) => set(r.id, { toAccountId: e.target.value || null })} className="rounded-lg px-2 py-1 text-[11.5px] outline-none max-w-[60%]" style={{ background: t.bgAlt, color: t.text }}>
                  <option value="">Stays in {state.accounts.find((a) => a.id === real.accountId)?.name}</option>
                  {accounts.filter((a) => a.id !== real.accountId).map((a) => <option key={a.id} value={a.id}>→ {a.name} ({a.currency || base.main})</option>)}
                </select>
              </div>
              {open === r.id && r.items && (
                <div className="mt-2 pt-2 text-[12px]" style={{ borderTop: `1px solid ${t.line}` }}>
                  {r.items.map((it, i) => <div key={i} className="flex justify-between py-0.5"><span className="truncate">{it.name}{dot(t)}{fmtDate(it.date)}</span><span className="tabular-nums shrink-0 ms-2">{fr(it.main)}</span></div>)}
                  {r.hasAlready > 0 && <div className="mt-1" style={{ color: t.textFaint }}>{state.accounts.find((a) => a.id === r.toAccountId)?.name || "That account"} has {fr(r.hasAlready)} {r.cur} already. Lower the amount if some of it is for these.</div>}
                </div>
              )}
              {r.kind === "custom" && <button onClick={() => onSaveRows({ ...saveRows(), custom: (state.meta.extras?.payday?.custom || []).filter((c) => c.id !== r.id) })} className="text-[11px] mt-1" style={{ color: t.red }}>Remove this part</button>}
              {r.kind === "ef" && !(r.suggested > 0) && !edits[r.id] && <div className="text-[11px] mt-1" style={{ color: t.textFaint }}>Type what you want to put aside each month.</div>}
            </div>
          );
        })}
        {custom ? (
          <div className="rounded-2xl p-3 flex gap-2" style={{ border: `1px dashed ${t.lineStrong}` }}>
            <input autoFocus value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Name (e.g. Travel)" className="flex-1 min-w-0 px-2 py-1.5 rounded-lg text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text }} />
            <input value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} inputMode="decimal" placeholder="0" className="w-[80px] px-2 py-1.5 rounded-lg text-[13px] text-end outline-none" style={{ background: t.bgAlt, color: t.text }} />
            <button disabled={!custom.name.trim()} onClick={() => { onSaveRows({ ...saveRows(), custom: [...(state.meta.extras?.payday?.custom || []), { id: "c-" + uid(), name: custom.name.trim(), amount: num(custom.amount), toAccountId: null }] }); setCustom(null); }}
              className="px-3 rounded-lg text-[13px] font-semibold" style={{ background: t.ink, color: "#fff", opacity: custom.name.trim() ? 1 : 0.5 }}>Add</button>
          </div>
        ) : (
          <button onClick={() => setCustom({ name: "", amount: "" })} className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-[13px] font-semibold" style={{ border: `1px dashed ${t.lineStrong}`, color: t.textSoft }}><Plus size={15} /> Add a part</button>
        )}
      </div>

      <div className="mt-3 rounded-2xl p-3 flex items-center justify-between" style={{ background: left >= 0 ? t.greenSoft : t.redSoft }}>
        <span className="text-[13.5px] font-semibold">{left >= 0 ? "Left over" : "Short by"}</span>
        <span className="text-right"><b className="text-[16px] tabular-nums" style={{ color: left >= 0 ? t.green : t.red }}>{fr(Math.abs(left))} {base.main}</b>{sCur !== base.main && <span className="block text-[11px]" style={{ color: t.textSoft }}>≈ {fr(Math.abs(inS(left)))} {sCur}</span>}</span>
      </div>

      {done ? (
        <div className="mt-3 py-3 rounded-2xl text-center text-[14px] font-bold" style={{ background: t.greenSoft, color: t.green }}>Split, transfers recorded</div>
      ) : sal.expected ? (
        <button onClick={() => onSaveRows(saveRows())} className="mt-3 w-full py-3 rounded-2xl text-[14px] font-bold" style={{ background: t.bgAlt, color: t.text }}>Save this plan · split it when the salary lands</button>
      ) : (
        <>
          <button disabled={busy} onClick={async () => { setBusy(true); await onSplit(transfers, saveRows({ done: { ...(state.meta.extras?.payday?.done || {}), [real.id]: true } })); setBusy(false); }}
            className="mt-3 w-full py-3 rounded-2xl text-[14px] font-bold" style={{ background: t.ink, color: "#fff", opacity: busy ? 0.6 : 1 }}>
            {transfers.length ? `Split it · ${transfers.length} transfer${transfers.length > 1 ? "s" : ""}` : "Mark as planned"}
          </button>
          {transfers.length > 0 && <div className="text-[11px] mt-1.5 text-center" style={{ color: t.textFaint }}>{transfers.map((x) => `${fr(x.amount)} ${sCur} → ${state.accounts.find((a) => a.id === x.toAccountId)?.name}`).join(dot(t))}. Edit any of them later if the real rate was different.</div>}
        </>
      )}
    </div>
  );
}

/* ================= Freedom timeline ================= */
export function FreedomScreen({ state, fxRates }) {
  const t = useTheme();
  const f = useMemo(() => freedomTimeline(state, fxRates), [state, fxRates]);
  const [sel, setSel] = useState(f.items[0]?.id || null);
  const cur = state.meta.currency;
  const W = 340, H = 120, n = f.curve.length - 1, max = Math.max(1, ...f.curve.map((c) => c.v));
  const x = (i) => (i / Math.max(1, n)) * W, y = (v) => H - 6 - (v / max) * (H - 16);
  const idx = (k) => f.curve.findIndex((c) => c.key === k);
  let d = `M0 ${y(f.curve[0].v)}`;
  f.curve.forEach((c, i) => { if (i) d += ` H${x(i)} V${y(c.v)}`; });
  const area = `${d} H${W} V${H} H0 Z`;
  const s = f.items.find((i) => i.id === sel);
  const years = f.curve.map((c, i) => [c.key, i]).filter(([k]) => k.endsWith("-01"));
  const lastEnd = f.items[f.items.length - 1];

  return (
    <Screen>
      <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Freedom timeline</div>
      <div className="l-note px-4 mt-1 text-[12.5px]" style={{ color: t.textSoft }}>Every commitment until it ends, and the money it frees.</div>
      <div className="px-4 mt-3">
        <Card className="p-4">
          <div className="text-[12px]" style={{ color: t.textSoft }}>Commitments now, per month</div>
          <div className="l-fig text-[26px] font-extrabold tabular-nums">{fr(f.now)} <span className="text-[13px] font-semibold" style={{ color: t.textSoft }}>{cur}</span></div>
          {lastEnd && <div className="text-[12px] mt-0.5" style={{ color: t.textSoft }}>Down to {fr(f.curve[f.curve.length - 1].v)} by {monthYr(f.endKey)}{f.ongoing.length ? " (what has no end date stays)" : ""}</div>}
          <svg viewBox={`0 0 ${W} ${H + 16}`} width="100%" className="mt-3" style={{ overflow: "visible", direction: "ltr" }}>
            <defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.ink} stopOpacity=".28" /><stop offset="1" stopColor={t.ink} stopOpacity="0" /></linearGradient></defs>
            <path d={area} fill={t.lux ? "none" : "url(#fg)"} /><path d={d} fill="none" stroke={t.ink} strokeWidth={t.lux ? 1.4 : 2} />{t.lux && <path d={`M0 ${H}H${W}`} stroke={t.lineStrong} />}
            {years.map(([k, i]) => <g key={k}><line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke={t.line} strokeDasharray="2 3" /><text x={x(i) > W - 28 ? W : x(i) + 3} textAnchor={x(i) > W - 28 ? "end" : "start"} y={H + 13} fontSize={t.lux ? 11 : 9} fill={t.textFaint}>{k.slice(0, 4)}</text></g>)}
            {f.items.map((it) => { const i = idx(it.afterKey); if (i < 0) return null; return <circle key={it.id} cx={x(i)} cy={y(f.curve[i].v)} r={sel === it.id ? 5 : 3} fill={sel === it.id ? t.ink : t.card} stroke={t.ink} strokeWidth="1.5" onClick={() => setSel(it.id)} style={{ cursor: "pointer" }} />; })}
          </svg>
        </Card>

        {s && (
          <Card className="p-4 mt-3" style={{ background: t.blueSoft }}>
            <div className="text-[15px] font-bold">{s.name}</div>
            <div className="text-[13px] mt-1">Last payment <b>{fmtDate(s.last, { day: "numeric", month: "short", year: "numeric" })}</b>{dot(t)}{s.paymentsLeft} payment{s.paymentsLeft === 1 ? "" : "s"} left ({fr(s.leftTotal)})</div>
            <div className="text-[13px] mt-1">Frees about <b style={{ color: t.green }}>{fr(s.monthly)}</b> a month</div>
            <div className="text-[12px] mt-1.5" style={{ color: t.textSoft }}>From {monthYr(s.afterKey)} your commitments are {fr(s.after)} a month, {s.lessThanNow >= 0 ? `${fr(s.lessThanNow)} less than now` : `${fr(-s.lessThanNow)} more than now (something new starts)`}.</div>
          </Card>
        )}

        <Card className="p-4 mt-3">
          <div className="text-[10px] mb-1" style={{ color: t.textFaint, paddingInlineStart: 112 }}><div dir="ltr" className="flex justify-between">{years.map(([k]) => <span key={k}>{k.slice(0, 4)}</span>)}</div></div>
          {f.items.map((it) => {
            const a = Math.max(0, idx(it.startKey)), b = idx(it.endKey);
            const left = (Math.max(0, a) / n) * 100, w = Math.max(2, ((b - Math.max(0, a) + 1) / n) * 100);
            return (
              <button key={it.id} onClick={() => setSel(it.id)} className="w-full flex items-center gap-2 py-1.5 text-start">
                <span dir={t.lux ? "auto" : undefined} className="l-cut w-[104px] shrink-0 text-[12px] truncate" style={{ fontWeight: sel === it.id ? 700 : 400 }}>{it.name}</span>
                <span className={`flex-1 relative ${t.lux ? "h-[5px]" : "h-[14px] rounded-full"}`} style={{ background: t.lux ? t.line : t.bgAlt }}>
                  <span className={`absolute top-0 bottom-0 ${t.lux ? "" : "rounded-full"}`} style={{ left: `${left}%`, width: `${Math.min(100 - left, w)}%`, background: sel === it.id ? t.ink : `color-mix(in srgb, ${t.ink} 45%, transparent)` }} />
                </span>
              </button>
            );
          })}
          <div className="text-[11px] mt-2" style={{ color: t.textFaint }}>Tap a row or a dot. Amounts are per month (quarterly and yearly ones spread over the months).</div>
        </Card>

        {f.oneOffs.length > 0 && (
          <Card className="p-4 mt-3">
            <div className="text-[13px] font-semibold mb-1">Big one-off payments ahead</div>
            {f.oneOffs.map((o) => <div key={o.id} className="flex justify-between text-[13px] py-1"><span><bdi>{o.name}</bdi>{dot(t)}{fmtDate(o.date, { month: "short", year: "numeric" })}</span><b className="tabular-nums">{fr(o.main)}</b></div>)}
          </Card>
        )}
        {f.ongoing.length > 0 && (
          <Card className="p-4 mt-3">
            <div className="text-[13px] font-semibold mb-1">No end date</div>
            {f.ongoing.map((o) => <div key={o.id} className="flex justify-between text-[13px] py-1"><span>{o.name}</span><span className="tabular-nums">{fr(o.monthly)}/mo</span></div>)}
          </Card>
        )}
      </div>
    </Screen>
  );
}

/* ================= Pots inside an account ================= */
const EMOJI = ["🛟", "🏠", "✈️", "🚗", "🎓", "🎁", "💍", "🕋", "👶", "💼"];
export function PotsSection({ state, account, onSave }) {
  const t = useTheme();
  const pots = potsOf(state, account.id);
  const bal = accountBalance(state, account.id);
  const cur = account.currency || state.meta.currency;
  const inPots = pots.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const free = bal - inPots;
  const [open, setOpen] = useState(null);
  const [amt, setAmt] = useState("");
  const [adding, setAdding] = useState(null);
  const save = (list) => onSave(account.id, list);
  const move = (p, sign) => { const v = num(amt); if (!v) return; save(pots.map((x) => (x.id === p.id ? { ...x, amount: Math.max(0, (Number(x.amount) || 0) + sign * v) } : x))); setAmt(""); };

  return (
    <div className="mt-4 rounded-2xl p-4" style={{ background: t.bgAlt }}>
      <div className="flex items-center justify-between">
        <div className="text-[13px] font-semibold">Pots</div>
        <button onClick={() => setAdding({ name: "", emoji: EMOJI[0], target: "" })} className="flex items-center gap-1 text-[12px] font-semibold" style={{ color: t.ink }}><Plus size={14} /> New pot</button>
      </div>
      {pots.length > 0 && (
        <>
          <div className="flex h-[10px] rounded-full overflow-hidden mt-2 gap-[2px]" style={{ background: t.card }}>
            {pots.map((p, i) => <div key={p.id} style={{ flex: Math.max(0, Number(p.amount) || 0), background: ["#6E5BD6", "#2E9E78", "#E08A3C", "#3B82B0", "#C2364F"][i % 5] }} />)}
            <div style={{ flex: Math.max(0, free), background: t.lineStrong }} />
          </div>
          <div className="text-[12px] mt-1.5" style={{ color: free < 0 ? t.red : t.textSoft }}>{free < 0 ? `Pots add up to ${fr(-free)} more than the balance` : plain(t, `${fr(inPots)} in pots · ${fr(free)} ${cur} free`)}</div>
        </>
      )}
      {pots.map((p, i) => {
        const pct = p.target > 0 ? Math.min(100, (p.amount / p.target) * 100) : null;
        return (
          <div key={p.id} className="mt-2 rounded-xl p-3" style={{ background: t.card }}>
            <button onClick={() => { setOpen(open === p.id ? null : p.id); setAmt(""); }} className="w-full text-start">
              <div className="flex justify-between text-[13.5px]"><span className="font-semibold">{p.emoji} {p.name}</span><span className="tabular-nums">{fr(p.amount || 0)}{p.target > 0 ? <span style={{ color: t.textSoft }}> / {fr(p.target)}</span> : ""}</span></div>
              {pct != null && <div className="mt-1.5 h-[6px] rounded-full overflow-hidden" style={{ background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: ["#6E5BD6", "#2E9E78", "#E08A3C", "#3B82B0", "#C2364F"][i % 5], transition: "width .6s" }} /></div>}
            </button>
            {open === p.id && (
              <div className="mt-2 flex gap-1.5">
                <input autoFocus value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" placeholder="Amount" className="flex-1 min-w-0 px-2.5 py-2 rounded-lg text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text }} />
                <button onClick={() => move(p, 1)} className="px-3 rounded-lg text-[12.5px] font-semibold" style={{ background: t.ink, color: "#fff" }}>Put in</button>
                <button onClick={() => move(p, -1)} className="px-3 rounded-lg text-[12.5px] font-semibold" style={{ background: t.bgAlt, color: t.text }}>Take out</button>
                <button onClick={() => save(pots.filter((x) => x.id !== p.id))} aria-label="Delete pot" className="px-2 rounded-lg" style={{ color: t.red }}><Trash2 size={15} /></button>
              </div>
            )}
          </div>
        );
      })}
      {adding && (
        <div className="mt-2 rounded-xl p-3" style={{ background: t.card }}>
          <div className="flex gap-1 flex-wrap">{EMOJI.map((e) => <button key={e} onClick={() => setAdding({ ...adding, emoji: e })} className="rounded-lg text-[17px]" style={{ width: 32, height: 32, background: adding.emoji === e ? t.bgAlt : "transparent", border: `1px solid ${adding.emoji === e ? t.lineStrong : "transparent"}` }}>{e}</button>)}</div>
          <div className="flex gap-1.5 mt-2">
            <input autoFocus value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder="Name" className="flex-1 min-w-0 px-2.5 py-2 rounded-lg text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text }} />
            <input value={adding.target} onChange={(e) => setAdding({ ...adding, target: e.target.value })} inputMode="decimal" placeholder="Target (optional)" className="w-[118px] px-2.5 py-2 rounded-lg text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text }} />
          </div>
          <div className="flex gap-2 mt-2">
            <button onClick={() => setAdding(null)} className="flex-1 py-2 rounded-lg text-[13px]" style={{ background: t.bgAlt }}>Cancel</button>
            <button disabled={!adding.name.trim()} onClick={() => { save([...pots, { id: uid(), name: adding.name.trim(), emoji: adding.emoji, target: num(adding.target) || 0, amount: 0 }]); setAdding(null); }}
              className="flex-1 py-2 rounded-lg text-[13px] font-semibold" style={{ background: t.ink, color: "#fff", opacity: adding.name.trim() ? 1 : 0.5 }}>Create</button>
          </div>
        </div>
      )}
      {!pots.length && !adding && <div className="text-[12px] mt-1" style={{ color: t.textSoft }}>Split this account's money into named parts, like emergencies, an apartment or travel. They're only labels; no money moves.</div>}
    </div>
  );
}
