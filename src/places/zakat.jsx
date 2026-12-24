import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { fmtNum, fmtDate, todayISO, uid } from "../lib/utils";
import { L, WORDS as W, count } from "../lib/i18n";
import { Sheet, TextInput } from "../components/ui";
import { hijri } from "../components/HomeWallet";
import { money } from "../components/Wallet";
import { Place } from "./Statement";
import { fig } from "./data";

// A number you type in a pop-up, saved with its button.
function Ask({ label, value, unit, onSave }) {
  const t = useTheme(), [v, setV] = useState(value ? String(value) : "");
  return <div data-no-tr className="pb-2"><div style={{ fontSize: 14, color: t.textSoft, marginBottom: 7 }}>{label}{L(`, ${unit}`, `، ${unit}`)}</div><TextInput type="number" inputMode="decimal" value={v} onChange={setV} placeholder="0" autoFocus />
    <button onClick={() => onSave(v === "" ? null : parseFloat(v))} className="l-btn w-full mt-5" style={{ background: t.ink, color: "#fff" }}>{L("Save", "احفظ")}</button></div>;
}
function Extra({ ex, onSave, onDelete }) {
  const t = useTheme(), [label, setLabel] = useState(ex?.label || ""), [amount, setAmount] = useState(ex?.amount ? String(Math.abs(ex.amount)) : ""), [minus, setMinus] = useState(ex?.amount < 0), ok = parseFloat(amount) > 0;
  return <div data-no-tr className="pb-2">
    <div className="flex" style={{ gap: 4, padding: 4, borderRadius: 14, background: t.bgAlt, marginBottom: 14 }}>{[[false, L("Add it", "ضيفها")], [true, L("Take it off", "اخصمها")]].map(([v, l]) => <button key={l} onClick={() => setMinus(v)} aria-pressed={minus === v} className="flex-1" style={{ minHeight: 42, borderRadius: 11, fontSize: 15, background: minus === v ? t.card : "transparent", fontWeight: minus === v ? 500 : 400 }}>{l}</button>)}</div>
    <TextInput value={label} onChange={setLabel} placeholder={L("What is it?", "إيه هي؟")} /><div style={{ height: 10 }} /><TextInput type="number" inputMode="decimal" value={amount} onChange={setAmount} placeholder="0" />
    <button disabled={!ok} onClick={() => onSave({ label: label.trim(), amount: (minus ? -1 : 1) * parseFloat(amount) })} className="l-btn w-full mt-5" style={{ background: t.ink, color: "#fff", opacity: ok ? 1 : 0.4 }}>{L("Save", "احفظ")}</button>
    {ex && <button onClick={onDelete} className="w-full flex items-center justify-center" style={{ minHeight: 48, gap: 7, fontSize: 15, color: t.red }}><Trash2 size={16} />{L("Remove it", "شيلها")}</button>}
  </div>;
}

// The Hijri day it's due on, every year: when a full year has passed on enough money.
function DayOf({ cfg, onSave }) {
  const t = useTheme(), [d, setD] = useState(cfg.hijriDay || 1), [m, setM] = useState(cfg.hijriMonth), box = { background: t.bgAlt, color: t.text, border: `1px solid ${t.line}`, height: 48, fontSize: 16 };
  return <div data-no-tr className="pb-2"><div style={{ fontSize: 14, lineHeight: "21px", color: t.textSoft, marginBottom: 14 }}>{L("The day your money had been over the nisab for a full Hijri year. It’s due on it every year.", "اليوم اللي عدّت فيه سنة هجرية كاملة على فلوسك وهي فوق النصاب. وبتبقى مستحقة فيه كل سنة.")}</div>
    <div className="flex gap-2.5"><select value={d} onChange={(e) => setD(Number(e.target.value))} aria-label={L("Day", "اليوم")} className="px-3 rounded-xl outline-none" style={{ ...box, width: 92 }}>{Array.from({ length: 29 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
      <select value={m} onChange={(e) => setM(Number(e.target.value))} aria-label={L("Month", "الشهر")} className="flex-1 px-3 rounded-xl outline-none" style={box}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{hijri({ d: 1, m: i + 1 }).slice(2)}</option>)}</select></div>
    <button onClick={() => onSave({ hijriDay: d, hijriMonth: m })} className="l-btn w-full mt-5" style={{ background: t.ink, color: "#fff" }}>{L("Save", "احفظ")}</button></div>;
}

/* Zakat as a statement: every line that counts has a tick, a tap takes it out or puts it back, and it
   ends with the 2.5% and paying it. */
export default function ZakatPlace({ state, cfg, res, band, gold, save, toggleIn, pay, paid, RoleBox }) {
  const t = useTheme(), cur = state.meta.currency, today = todayISO(), [pop, setPop] = useState(null), by = (g) => res.lines.filter((l) => l.group === g).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)), sum = (l) => l.filter((x) => x.included).reduce((s, x) => s + x.amount, 0);
  const row = (l, set, more) => ({ id: l.id, title: l.label, main: l.included ? l.amount : 0, value: fig(l.amount), tone: l.amount < 0 ? "neg" : "", tick: l.included, on: () => set(!l.included), ...more });
  const cash = by("cash"), golds = by("gold"), cut = by("deduct"), sale = by("assets"), extra = by("extra"), circles = by("jamiya");
  const people = Object.values(by("owed").reduce((o, l) => { const p = (o[l.label] = o[l.label] || { ...l, amount: 0, ids: [], included: true }); p.amount += l.amount; p.ids.push(l.id); if (!l.included) p.included = false; return o; }, {})).sort((a, b) => b.amount - a.amount);
  const foreign = (l) => { const a = state.accounts.find((x) => x.id === l.id); return a?.currency && a.currency !== cur ? l.sub || "" : ""; };
  const piece = (id) => { const x = state.assets.find((y) => y.id === id), k = String(x?.karat || "24").replace(/\D/g, "") || "24"; return Number(x?.weightGrams) > 0 ? L(`${fmtNum(x.weightGrams)} g, ${k}k`, `${fmtNum(x.weightGrams)} جرام، عيار ${k}`) : ""; };
  const recs = state.recurringPayments.filter((r) => r.active !== false), role = (id) => cfg.recurringRoles?.[id]?.role, used = recs.filter((r) => role(r.id)), idle = recs.filter((r) => !role(r.id));
  const said = (l) => { const s = l?.status; if (!l) return ""; if (s.needsEnd) return L("set its end date", "حدد نهايتها"); if (l.kind === "loan") return L(`loan, ${s.count} left`, `قرض، فاضل ${count(s.count, "", W.payment)}`); return s.collected ? L(`received, ${s.left} left`, `قبضتها، فاضل ${count(s.left, "", W.payment)}`) : L(`paid ${count(s.paidIn, "time", W.time)}`, `دفعتها ${count(s.paidIn, "time", W.time)}`); };
  const close = () => setPop(null), ex = pop?.kind === "extra" ? (cfg.extras || []).find((x) => x.id === pop.id) : null, name = (l) => l.label.replace(/^Owed to /, "");
  const groups = [
    cash.length && { id: "cash", name: L("In your accounts", "في حساباتك"), look: "sky", total: sum(cash), rows: cash.map((l) => row(l, (on) => toggleIn("accountsExcluded", l.id, on), { mini: foreign(l) })) },
    golds.length && { id: "gold", name: L("Gold", "الدهب"), look: "gold", total: sum(golds), rows: [
      ...golds.map((l) => row(l, (on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "gold" : "skip" } }), { mini: piece(l.id) })),
      { id: "p24", title: L("24k, a gram", "جرام عيار 24"), mini: gold.typed ? L("typed by you", "انت اللي كاتبه") : gold.date === today ? L("today", "النهارده") : gold.date ? fmtDate(gold.date) : "", value: gold.p24 > 0 ? fig(gold.p24) : "—", main: 0, act: { label: L("Change", "غيّره"), on: () => setPop({ kind: "gold" }) } }] },
    people.length && { id: "owed", name: L("Owed to you", "ليك عند الناس"), look: "sage", total: sum(people), rows: people.map((l) => row(l, (on) => toggleIn("debtsExcluded", l.ids, on), { mini: l.ids.length > 1 ? count(l.ids.length, "time", W.time) : "" })) },
    recs.length && { id: "circles", name: L("Savings circles, loans", "جمعيات وقروض"), look: "blue", total: used.length ? sum(circles) : null, side: L("none counted", "مفيش حاجة محسوبة"), tone: sum(circles) < 0 ? "neg" : "", rows: [
      ...used.map((r) => { const l = circles.find((x) => x.id === r.id); return { id: r.id, title: r.name, mini: said(l), miniTone: l?.status?.needsEnd ? "bad" : "", main: l?.amount || 0, value: fig(l?.amount || 0), tone: l?.amount < 0 ? "neg" : "", on: () => setPop({ kind: "role", id: r.id }) }; }),
      idle.length > 0 && { id: "idle", add: true, title: used.length ? L("Count another", "احسب واحدة كمان") : L("Count one", "احسب واحدة"), on: () => setPop({ kind: "idle" }) }].filter(Boolean),
      note: used.length ? L("Before a circle’s payout, what you’ve paid in counts for you. After it, what’s left to pay is taken off.", "قبل ما تقبض الجمعية، اللي دفعته بيتحسب ليك. وبعد ما تقبضها، اللي فاضل عليك بيتخصم.") : "" },
    { id: "other", name: L("Other things", "حاجات تانية"), look: "mauve", total: sum(sale) + sum(extra) || null, side: "", rows: [
      ...sale.filter((l) => l.included).map((l) => row(l, (on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "forSale" : "skip" } }), { mini: L("for sale", "للبيع") })),
      ...(cfg.extras || []).map((e) => ({ id: e.id, title: e.label || L("Something else", "حاجة تانية"), main: Number(e.amount) || 0, value: fig(Number(e.amount) || 0), tone: e.amount < 0 ? "neg" : "", on: () => setPop({ kind: "extra", id: e.id }) })),
      sale.some((l) => !l.included) && { id: "sale", add: true, title: L("Something you bought to sell", "حاجة شاريها عشان تبيعها"), on: () => setPop({ kind: "sale" }) },
      { id: "new", add: true, title: L("Add or take off something", "ضيف أو اخصم حاجة"), on: () => setPop({ kind: "extra", id: null }) }].filter(Boolean) },
    cut.length && { id: "cut", name: L("Taken off", "بيتخصم"), look: "peach", total: sum(cut), tone: "neg", rows: cut.map((l) => row({ ...l, label: name(l) }, (on) => toggleIn(l.kind === "account" ? "accountsExcluded" : "debtsExcluded", l.id, on))) },
    { id: "sum", lines: [[L("Counted", "المحسوب"), money(res.base)], [L("2.5% of it", "2.5% منه"), money(Math.max(0, res.base) * 0.025)], ...(res.stocks ? [[L("On your stocks", "على الأسهم"), money(res.stocks)]] : [])], sum: [L("Your zakat", "زكاتك"), money(res.zakat), cur] },
    { id: "pay", name: L("Paying it", "دفعها"), look: "sand", total: paid?.total || null, side: L("nothing yet", "لسه مدفعتش"), body: pay.box },
  ].filter(Boolean);
  const more = [{ id: "day", label: L(`Your zakat day, ${hijri({ d: cfg.hijriDay || 1, m: cfg.hijriMonth })}`, `يوم زكاتك، ${hijri({ d: cfg.hijriDay || 1, m: cfg.hijriMonth })}`), on: () => setPop({ kind: "day" }) }, { id: "stocks", label: res.stocks ? L(`Zakat on your stocks, ${money(res.stocks)}`, `زكاة الأسهم، ${money(res.stocks)}`) : L("Add the zakat on your stocks", "ضيف زكاة الأسهم"), on: () => setPop({ kind: "stocks" }) }];
  return <>
    <Place p={{ ...band, id: "zakat", groups, more }} />
    <Sheet open={pop?.kind === "gold"} onClose={close} title={L("Gold price", "سعر الدهب")}>{pop?.kind === "gold" && <><Ask label={L("24k, a gram", "جرام عيار 24")} unit={cur} value={gold.p24} onSave={(v) => { save({ goldPrice24: v, goldPriceDate: v ? today : null }); close(); }} />{gold.typed && <button data-no-tr onClick={() => { save({ goldPrice24: null, goldPriceDate: null }); close(); }} className="w-full" style={{ minHeight: 48, fontSize: 15, color: t.text }}>{L("Use today’s price", "استخدم سعر النهارده")}</button>}</>}</Sheet>
    <Sheet open={pop?.kind === "day"} onClose={close} title={L("Your zakat day", "يوم زكاتك")}>{pop?.kind === "day" && <DayOf cfg={cfg} onSave={(d) => { save(d); close(); }} />}</Sheet>
    <Sheet open={pop?.kind === "stocks"} onClose={close} title={L("Zakat on your stocks", "زكاة الأسهم")}>{pop?.kind === "stocks" && <Ask label={L("The total from Borsa Halal, added as it is", "الإجمالي من بورصة حلال، بيتضاف زي ما هو")} unit={cur} value={cfg.stocksZakat} onSave={(v) => { save({ stocksZakat: v || 0 }); close(); }} />}</Sheet>
    <Sheet open={pop?.kind === "sale"} onClose={close} title={L("What did you buy to sell?", "شاري إيه عشان تبيعه؟")}><div data-no-tr>{pop?.kind === "sale" && <>{sale.filter((l) => !l.included).map((l, i) => <button key={l.id} onClick={() => { save({ assetModes: { ...cfg.assetModes, [l.id]: "forSale" } }); close(); }} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 52, fontSize: 15, borderTop: i ? `1px solid ${t.line}` : "none" }}><span dir="auto">{l.label}</span><span style={{ color: t.textSoft }}>{fig(l.amount)}</span></button>)}
      <div style={{ fontSize: 13, lineHeight: "19px", color: t.textSoft, padding: "12px 0 6px" }}>{L("The home you live in, your car and what you rent out aren’t counted.", "بيتك اللي ساكن فيه وعربيتك واللي مأجّره مش بيتحسبوا.")}</div></>}</div></Sheet>
    <Sheet open={pop?.kind === "idle"} onClose={close} title={L("Which one counts?", "أنهي واحدة تتحسب؟")}><div data-no-tr>{pop?.kind === "idle" && idle.map((r, i) => <button key={r.id} onClick={() => setPop({ kind: "role", id: r.id })} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 52, fontSize: 15, borderTop: i ? `1px solid ${t.line}` : "none" }}><span dir="auto">{r.name}</span><span style={{ color: t.textSoft }}>{fig(r.amount)}</span></button>)}</div></Sheet>
    <Sheet open={pop?.kind === "role"} onClose={close} title={recs.find((r) => r.id === pop?.id)?.name || ""}>{pop?.kind === "role" && <RoleBox id={pop.id} />}</Sheet>
    <Sheet open={pop?.kind === "extra"} onClose={close} title={ex ? ex.label || L("Something else", "حاجة تانية") : L("Add or take off something", "ضيف أو اخصم حاجة")}>{pop?.kind === "extra" && <Extra ex={ex} onSave={(x) => { save({ extras: ex ? cfg.extras.map((e) => (e.id === ex.id ? { ...e, ...x } : e)) : [...(cfg.extras || []), { id: uid(), ...x }] }); close(); }} onDelete={() => { save({ extras: cfg.extras.filter((e) => e.id !== ex.id) }); close(); }} />}</Sheet>
  </>;
}
