import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, ScanLine } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_UI } from "../lib/constants";
import { fmtNum, todayISO } from "../lib/utils";
import { accountBalance, accountValue, isInvestAccount } from "../lib/calculations";
import { computePots, matchReading, likelyReturn, tr } from "../lib/pots";
import { prepareReceiptFile, blobToBase64 } from "../lib/receipts";
import * as db from "../lib/db";
import { L } from "../lib/i18n";
import { SelectPills, PrimaryButton, TextInput } from "./ui";
import { Num, money } from "./Wallet";

/* Bring the pots in line with Thndr: read a screenshot of its home page (or
   type the amounts), check them, save. The growth is recorded as a return on
   the account, once, and every pot gets the exact amount Thndr shows. */

const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : null; };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

async function readScreenshot(file) {
  const { blob, mediaType } = await prepareReceiptFile(file);
  const token = await db.accessToken();
  const resp = await fetch("/api/receipt-scan", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ mode: "pots", files: [{ data: await blobToBase64(blob), mediaType }] }) });
  let data = {};
  try { data = await resp.json(); } catch { /* not JSON: an error page */ }
  if (!resp.ok) throw new Error(data.error || L("Couldn’t read that picture", "مقدرتش أقرا الصورة"));
  if (!data.pots?.length) throw new Error(L("I couldn’t find the pots in that picture.", "ملقتش الصناديق في الصورة دي."));
  return data;
}

export default function ThndrUpdate({ state, file, onPick, onSave }) {
  const t = useTheme();
  const { list, splits } = useMemo(() => computePots(state), [state]);
  const acc = splits[0]?.acc, balance = acc ? accountBalance(state, acc.id) : 0;
  const parts = list.flatMap((p) => p.items.filter((it) => it.part && it.acc.id === acc?.id).map((it) => ({ ...it, pot: p })));
  const stock = list.flatMap((p) => p.items).find((it) => it.acc && !it.part && isInvestAccount(state, it.acc.id) && /thndr|ثاندر/i.test(it.acc.name)) || null;
  const [vals, setVals] = useState(() => Object.fromEntries(parts.map((x) => [x.key, String(r2(x.value))])));
  const [stockVal, setStockVal] = useState("");
  const [extra, setExtra] = useState([]); // pots on the picture that aren't here: { name, value, to }
  const [seen, setSeen] = useState(null); // keys found on the picture
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [as, setAs] = useState(null);
  const [saving, setSaving] = useState(false);
  const run = useRef(0);

  useEffect(() => {
    if (!file || !acc) return;
    const id = ++run.current;
    setBusy(true); setErr("");
    readScreenshot(file).then((d) => {
      if (id !== run.current) return;
      const { values, extra: more } = matchReading(state, acc.id, d.pots);
      setVals((v) => ({ ...v, ...Object.fromEntries(Object.entries(values).map(([k, x]) => [k, String(x)])) }));
      setSeen(Object.keys(values));
      setExtra(more.map((x) => ({ ...x, to: "new" })));
      if (d.stocksTotal > 0) setStockVal(String(d.stocksTotal));
    }).catch((e) => { if (id === run.current) setErr(e.message); }).finally(() => { if (id === run.current) setBusy(false); });
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!acc) return null;
  const amount = (x) => (num(vals[x.key]) ?? 0) + extra.filter((e) => e.to === x.key).reduce((s, e) => s + e.value, 0);
  const total = r2(parts.reduce((s, x) => s + amount(x), 0) + extra.filter((e) => e.to === "new").reduce((s, e) => s + e.value, 0));
  const diff = r2(total - balance), up = diff >= 0.5, down = diff <= -0.5;
  const kind = as || (diff <= likelyReturn(state, acc.id, balance) ? "return" : "added");
  const bad = parts.some((x) => num(vals[x.key]) == null);
  const free = parts.filter((x) => seen && !seen.includes(x.key));
  const stockNow = stock ? accountValue(state, stock.acc.id) : 0;
  const save = async () => {
    setSaving(true);
    try {
      await onSave({ acc, diff, as: up ? kind : down ? "out" : null, parts: parts.map((x) => ({ key: x.key, rest: !!x.rest, amount: r2(amount(x)), thndr: extra.find((e) => e.to === x.key)?.name })),
        fresh: extra.filter((e) => e.to === "new"), stock: stock && num(stockVal) > 0 ? { id: stock.acc.id, value: num(stockVal) } : null, date: todayISO() });
    } finally { setSaving(false); }
  };
  const line = (name, now, was, note, input, warn) => (
    <div className="flex items-center gap-3 py-2">
      <div className="flex-1 min-w-0"><div className="text-[14px] font-semibold truncate"><bdi>{name}</bdi></div>
        <div className="text-[12px]" style={{ color: warn ? t.gold : t.textSoft }}>{note || (Math.abs(now - was) < 0.5 ? L("no change", "زي ما هو") : <>{L("was", "كان")} <Num>{money(was)}</Num>, <Num style={{ color: now > was ? t.green : t.text }}>{now > was ? "+" : "−"}{money(Math.abs(now - was))}</Num></>)}</div></div>
      <div style={{ width: 132 }}>{input}</div>
    </div>
  );
  return (
    <div data-no-tr style={{ fontFamily: FONT_UI }}>
      <button onClick={onPick} disabled={busy} className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-start active:opacity-70" style={{ minHeight: 60, background: t.bgAlt, border: `1px solid ${t.line}` }}>
        <span className="rounded-xl flex items-center justify-center shrink-0" style={{ width: 38, height: 38, background: t.ink }}>{busy ? <Loader2 size={18} color="#fff" className="animate-spin" /> : <ScanLine size={18} color="#fff" />}</span>
        <span className="min-w-0"><span className="block text-[14px] font-semibold">{busy ? L("Reading the screenshot…", "بقرا السكرين شوت…") : seen ? L("Read another one", "اقرا واحدة تانية") : L("Choose the screenshot", "اختار السكرين شوت")}</span>
          <span className="block text-[12px]" style={{ color: t.textSoft }}>{L("The Thndr page that lists your Clouds", "الصفحة اللي فيها الـ Clouds في ثاندر")}</span></span>
      </button>
      {err && <div className="mt-2 text-[12.5px]" style={{ color: t.red }}>{err} {L("You can type the amounts below.", "ممكن تكتب الأرقام تحت.")}</div>}

      <div className="mt-3" style={{ opacity: busy ? 0.45 : 1 }}>
        {parts.map((x, i) => (
          <div key={x.key} style={{ borderBottom: i === parts.length - 1 && !extra.length ? "none" : `1px solid ${t.line}` }}>
            {line(tr(x.pot.name), amount(x), x.value, free.some((f) => f.key === x.key) ? L("not on the picture, check it", "مش في الصورة، راجعه") : "",
              <TextInput inputMode="decimal" value={vals[x.key]} onChange={(v) => setVals((p) => ({ ...p, [x.key]: v }))} />, free.some((f) => f.key === x.key))}
          </div>
        ))}
        {extra.map((e, i) => (
          <div key={e.name + i} className="py-2.5" style={{ borderBottom: i === extra.length - 1 ? "none" : `1px solid ${t.line}` }}>
            <div className="flex justify-between text-[14px]"><span className="font-semibold truncate"><bdi>{e.name}</bdi></span><Num className="font-semibold">{fmtNum(e.value)}</Num></div>
            <select value={e.to} aria-label={L(`Where ${e.name} goes`, `${e.name} يروح فين`)} onChange={(ev) => setExtra((p) => p.map((y, k) => (k === i ? { ...y, to: ev.target.value } : y)))} className="mt-1.5 w-full px-3 py-2.5 rounded-xl text-[14px] outline-none" style={{ background: t.card, color: t.text, border: `1px solid ${t.line}` }}>
              <option value="new">{L("Add it as a new pot", "ضيفه كصندوق جديد")}</option>
              {parts.map((x) => <option key={x.key} value={x.key}>{L(`Part of ${tr(x.pot.name)}`, `جزء من ${tr(x.pot.name)}`)}</option>)}
              <option value="skip">{L("Leave it out", "سيبه")}</option>
            </select>
          </div>
        ))}

        <div className="mt-2 rounded-2xl p-3.5" style={{ background: t.bgAlt }}>
          <div className="flex justify-between text-[14px] font-semibold"><span><bdi>{acc.name}</bdi></span><Num>{fmtNum(total)}</Num></div>
          <div className="text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{up ? L(`${fmtNum(diff)} more than here`, `${fmtNum(diff)} أكتر من اللي هنا`) : down ? L(`${fmtNum(-diff)} less than here. After you save, record where it went.`, `${fmtNum(-diff)} أقل من اللي هنا. بعد الحفظ سجّل راحت فين.`) : L("Same as here", "نفس اللي هنا")}</div>
          {up && <div className="mt-2.5"><SelectPills value={kind} onChange={setAs} options={[{ id: "return", label: L("It’s the return", "ده العائد") }, { id: "added", label: L("Money I put in", "فلوس حطيتها") }]} /></div>}
        </div>

        {stock && <div className="mt-2">{line(tr(stock.name), num(stockVal) ?? stockNow, stockNow, stockVal ? "" : L(`now ${money(stockNow)}, leave empty to keep it`, `دلوقتي ${money(stockNow)}، سيبه فاضي لو زي ما هو`),
          <TextInput inputMode="decimal" value={stockVal} onChange={setStockVal} placeholder={L("value now", "القيمة دلوقتي")} />)}</div>}
      </div>
      <div className="mt-4"><PrimaryButton full disabled={busy || saving || bad} onClick={save}>{saving ? L("Saving…", "بيحفظ…") : L("Save", "احفظ")}</PrimaryButton></div>
    </div>
  );
}
