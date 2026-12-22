import { useState } from "react";
import { FileUp, Check } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, fmtDate, addDaysISO } from "../lib/utils";
import { categoryPath } from "../lib/categories";
import { dot, plain } from "../components/Ledger";
import { Screen, Card, SelectPills, PrimaryButton } from "../components/ui";
import * as db from "../lib/db";

const readB64 = (file) => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = bad; r.readAsDataURL(file); });

/* Upload a bank statement → Claude lists its lines → the ones already in the
   app are greyed out → tick and add the rest in one go. */
export default function StatementImport({ state, onAddMany }) {
  const t = useTheme();
  const active = state.accounts.filter((a) => a.status === "active");
  const [accountId, setAccountId] = useState(active[0]?.id || null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [rows, setRows] = useState(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(0);
  const acc = active.find((a) => a.id === accountId);

  const already = (x) => state.transactions.some((tx) => tx.accountId === accountId && Math.abs(Number(tx.amount) - x.amount) < 0.01
    && tx.date >= addDaysISO(x.date, -3) && tx.date <= addDaysISO(x.date, 3)
    && (tx.type === "transfer" || (x.direction === "in") === (tx.type === "income")));

  const pick = async (e) => {
    const files = [...(e.target.files || [])].slice(0, 6);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true); setErr(null); setRows(null); setDone(0);
    try {
      const payload = await Promise.all(files.map(async (f) => ({ data: await readB64(f), mediaType: f.type || "application/pdf" })));
      const token = await db.accessToken();
      const resp = await fetch("/api/statement-scan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ files: payload, accountName: acc?.name, currency: acc?.currency || state.meta.currency }) });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't read the statement");
      setRows(data.transactions.map((x) => { const dup = already(x); return { ...x, dup, on: !dup && !x.isTransfer }; }));
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const toggle = (i) => setRows(rows.map((r, k) => (k === i ? { ...r, on: !r.on } : r)));
  const chosen = (rows || []).filter((r) => r.on);
  const add = async () => {
    setSaving(true);
    try {
      const n = await onAddMany(chosen.map((r) => ({
        type: r.direction === "in" ? "income" : "expense", amount: r.amount, categoryId: r.categoryId, accountId,
        toAccountId: null, date: r.date, notes: (r.merchant || r.description || "").slice(0, 60),
      })));
      setDone(n); setRows(rows.map((r) => (r.on ? { ...r, on: false, dup: true } : r)));
    } finally { setSaving(false); }
  };

  return (
    <Screen>
      <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Import a statement</div>
      <div className="px-4 mt-1 text-[13px]" style={{ color: t.textSoft }}>Upload your bank or card statement (PDF or screenshots). Lines already in the app are skipped; you choose what to add.</div>
      <div className="px-4 mt-4">
        <div className="text-[12px] mb-1.5" style={{ color: t.textSoft }}>Which account is this statement for?</div>
        <SelectPills value={accountId} onChange={setAccountId} options={active} getLabel={(a) => a.name} />
        <label className="mt-4 flex items-center gap-3 rounded-2xl p-4 cursor-pointer" style={{ background: t.card, border: `1.5px dashed ${t.line}` }}>
          <FileUp size={22} color={t.ink} />
          <span className="flex-1"><span className="block text-[14px] font-semibold">{busy ? "Reading the statement…" : "Choose the statement"}</span><span className="block text-[12px]" style={{ color: t.textSoft }}>PDF, or up to 6 screenshots</span></span>
          <input type="file" accept="application/pdf,image/*" multiple hidden onChange={pick} disabled={busy} />
        </label>
        {busy && <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: "70%", background: t.ink, animation: "ml-fadein 1s ease infinite alternate" }} /></div>}
        {err && <div className="mt-3 text-[13px]" style={{ color: t.red }}>{err}</div>}
        {done > 0 && <div className="mt-3 text-[13px] font-semibold" style={{ color: t.green }}>{done}{plain(t, " transactions added ✓")}</div>}
      </div>
      {rows && (
        <div className="px-4 mt-4">
          <Card className="p-3">
            <div className="flex justify-between text-[13px] px-1 pb-2"><b>{rows.length} lines found</b><span style={{ color: t.textSoft }}>{rows.filter((r) => r.dup).length} already in the app</span></div>
            {rows.map((r, i) => (
              <button key={i} onClick={() => !r.dup && toggle(i)} className="w-full flex items-center gap-2.5 px-1 py-2.5 text-start" style={{ borderTop: `1px solid ${t.line}`, opacity: r.dup ? 0.45 : 1 }}>
                <span className="rounded-md flex items-center justify-center shrink-0" style={{ width: 20, height: 20, border: `2px solid ${t.ink}`, background: r.on ? t.ink : "transparent" }}>{r.on && <Check size={12} color="#fff" />}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-semibold truncate">{r.merchant || r.description}</span>
                  <span className="block text-[11.5px] truncate" style={{ color: t.textSoft }}>{fmtDate(r.date)}{dot(t)}{r.dup ? "Already recorded" : r.isTransfer ? "Looks like a transfer. Record it as one yourself" : r.categoryId ? categoryPath(state.categories, r.categoryId) : "No category"}</span>
                </span>
                <span className="text-[13px] font-bold tabular-nums shrink-0" style={{ color: r.direction === "in" ? t.green : t.text }}>{r.direction === "in" ? "+" : "−"}{fmtNum(r.amount)}</span>
              </button>
            ))}
          </Card>
          <div className="mt-3"><PrimaryButton full disabled={!chosen.length || saving} onClick={add}>{saving ? "Adding…" : `Add ${chosen.length} transactions`}</PrimaryButton></div>
        </div>
      )}
    </Screen>
  );
}
