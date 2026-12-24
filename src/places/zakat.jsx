import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { fmtNum, fmtDate, todayISO, uid } from "../lib/utils";
import { L, WORDS as W, count } from "../lib/i18n";
import { Sheet, TextInput } from "../components/ui";
import { money } from "../components/Wallet";
import { GroupPage, PlaceView, Switch } from "./ideas";
import { fig, names } from "./data";

// A number you type in a pop-up, saved with its button.
function Ask({ label, hint, value, unit, onSave }) {
  const t = useTheme(), [v, setV] = useState(value ? String(value) : "");
  return <div data-no-tr className="pb-2"><div style={{ fontSize: 14, color: t.textSoft, marginBottom: 7 }}>{label}{unit ? L(`, ${unit}`, `، ${unit}`) : ""}</div><TextInput type="number" inputMode="decimal" value={v} onChange={setV} placeholder="0" autoFocus />
    {hint && <div style={{ fontSize: 13, lineHeight: "19px", color: t.textSoft, marginTop: 9 }}>{hint}</div>}
    <button onClick={() => onSave(v === "" ? null : parseFloat(v))} className="l-btn w-full mt-5" style={{ background: t.ink, color: "#fff" }}>{L("Save", "احفظ")}</button></div>;
}

/* Zakat as a place: what counts, what's taken off, and paying it. */
export default function ZakatPlace({ state, cfg, res, band, gold, save, toggleIn, setRole, pay, paid, group, onGroup, RoleBox, today = todayISO() }) {
  const t = useTheme(), cur = state.meta.currency, [pop, setPop] = useState(null), by = (g) => res.lines.filter((l) => l.group === g), sum = (l) => l.filter((x) => x.included).reduce((s, x) => s + x.amount, 0);
  const row = (l, onChange, more) => ({ id: l.id, title: l.label, sub: l.sub, main: l.included ? l.amount : 0, value: fig(l.amount), dim: !l.included, tone: l.amount < 0 ? "neg" : "", right: onChange ? <Switch on={l.included} onChange={onChange} label={l.label} /> : null, ...more });
  const byBig = (l) => [...l].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)), off = (l) => l.filter((x) => !x.included).length;
  const cash = byBig(by("cash")), golds = byBig(by("gold")), owed = byBig(by("owed")), cut = byBig(by("deduct")), sale = byBig(by("assets")), extra = by("extra"), circles = by("jamiya");
  const grams = state.assets.filter((x) => x.type === "gold").reduce((s, x) => s + (Number(x.weightGrams) || 0), 0), recs = state.recurringPayments.filter((r) => r.active !== false);
  const say = (list, rows) => (off(list) ? L(`All but ${off(list)} counted`, off(list) === 1 ? `كلهم محسوبين إلا واحد` : `كلهم محسوبين إلا ${off(list)}`) : names(rows));
  const cashRows = cash.map((l) => row(l, (on) => toggleIn("accountsExcluded", l.id, on))), people = Object.values(owed.reduce((o, l) => { const p = (o[l.label] = o[l.label] || { ...l, amount: 0, ids: [], included: true }); p.amount += l.amount; p.ids.push(l.id); if (!l.included) p.included = false; return o; }, {})).sort((a, b) => b.amount - a.amount),
    owedRows = people.map((l) => row(l, (on) => toggleIn("debtsExcluded", l.ids, on), { sub: l.ids.length > 1 ? count(l.ids.length, "time", W.time) : "" }));
  const role = (id) => cfg.recurringRoles?.[id]?.role, inUse = recs.filter((r) => role(r.id)), idle = recs.filter((r) => !role(r.id));
  const said = (l) => { const s = l?.status; if (!l) return ""; if (l.kind === "loan") return s.needsEnd ? L("Set its end date", "حدد نهايته") : L(`A loan, ${s.count} left`, `قرض، فاضل ${count(s.count, "", W.payment)}`); return s.needsEnd ? L("Set its end date", "حدد نهايتها") : s.collected ? L(`Received, ${s.left} left to pay`, `قبضتها، وفاضل ${count(s.left, "", W.payment)}`) : L(`Paid ${fig(s.per)}, ${count(s.paidIn, "time", W.time)}`, `دفعت ${fig(s.per)}، ${count(s.paidIn, "time", W.time)}`); };
  const circleRows = [...inUse.map((r) => { const l = circles.find((x) => x.id === r.id); return { id: r.id, title: r.name, main: l?.amount || 0, sub: said(l), value: fig(l?.amount || 0), tone: l?.amount < 0 ? "neg" : l?.status?.needsEnd ? "bad" : "", on: () => setPop({ kind: "role", id: r.id }) }; }),
    idle.length && { id: "idle", title: L(`${idle.length} not counted`, `${idle.length} مش محسوبين`), sub: L("Tap to add one", "اضغط لو عايز تضيف واحدة"), dim: false, on: () => setPop({ kind: "idle" }) }].filter(Boolean);
  const piece = (id) => { const x = state.assets.find((y) => y.id === id), k = String(x?.karat || "24").replace(/\D/g, "") || "24"; return Number(x?.weightGrams) > 0 ? L(`${fmtNum(x.weightGrams)} g, ${k}k`, `${fmtNum(x.weightGrams)} جرام، عيار ${k}`) : L("By its value", "بقيمته"); };
  const grown = golds.map((l) => row({ ...l, sub: piece(l.id) }, (on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "gold" : "skip" } })));
  const price = { id: "p24", title: L("24k, a gram", "جرام عيار 24"), sub: gold.typed ? L("You typed it", "انت اللي كاتبه") : gold.date === today ? L("Today’s price", "سعر النهارده") : gold.date ? L(`Price on ${fmtDate(gold.date)}`, `سعر يوم ${fmtDate(gold.date)}`) : "", main: 0, value: gold.p24 > 0 ? fig(gold.p24) : "—", act: { label: L("Change", "غيّره"), on: () => setPop({ kind: "gold" }) } };
  const others = [{ id: "stocks", title: L("Zakat on your stocks", "زكاة الأسهم"), sub: L("From Borsa Halal, added as it is", "من بورصة حلال، بتتضاف زي ما هي"), main: 0, value: fig(res.stocks || 0), act: { label: res.stocks ? L("Change", "غيّره") : L("Add", "ضيف"), on: () => setPop({ kind: "stocks" }) } },
    ...sale.map((l) => row({ ...l, sub: l.included ? L("Bought to sell", "شاريها للبيع") : L("For your own use", "للاستعمال الشخصي") }, (on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "forSale" : "skip" } }))),
    ...(cfg.extras || []).map((e) => ({ id: e.id, title: e.label || L("Something else", "حاجة تانية"), main: Number(e.amount) || 0, value: fig(Number(e.amount) || 0), tone: e.amount < 0 ? "neg" : "", on: () => setPop({ kind: "extra", id: e.id }) })),
    { id: "new", title: L("Add or take off something", "ضيف أو اخصم حاجة"), on: () => setPop({ kind: "extra", id: null }) }];
  const otherSum = sum(sale) + sum(extra), left = paid?.done ? 0 : pay.remaining;
  const groups = [
    cash.length && { id: "cash", name: L("In your accounts", "في حساباتك"), ask: L("How much is in my accounts?", "في حساباتي كام؟"), look: "sky", seal: "bank", total: sum(cash), rows: cashRows, sub: say(cash, cashRows) },
    golds.length && { id: "gold", name: L("Gold", "الدهب"), ask: L("What’s my gold worth?", "الدهب بيسوى كام؟"), look: "gold", seal: "sun", total: sum(golds), rows: [price, ...grown], sub: gold.p24 > 0 ? L(`${Math.round(grams)} g, 24k is ${fig(gold.p24)}`, `${Math.round(grams)} جرام، والجرام ${fig(gold.p24)}`) : L("Type the price", "اكتب السعر") },
    owed.length && { id: "owed", name: L("Owed to you", "ليك عند الناس"), ask: L("Who owes me?", "مين عليه فلوس ليا؟"), look: "sage", seal: "arches", total: sum(owed), rows: owedRows, sub: say(people, owedRows) },
    recs.length && { id: "circles", name: L("Savings circles, loans", "جمعيات وقروض"), ask: L("Savings circles and loans?", "والجمعيات والقروض؟"), look: "blue", seal: "days", sealArg: { n: 12, done: Math.min(12, inUse.length * 3) }, total: inUse.length ? sum(circles) : null, answer: L("None", "مفيش"), tone: sum(circles) < 0 ? "neg" : "", rows: circleRows, sub: inUse.length ? L(`${inUse.length} counted`, inUse.length === 1 ? "واحدة محسوبة" : inUse.length === 2 ? "اتنين محسوبين" : `${inUse.length} محسوبين`) : L(`None of your ${idle.length} is counted`, `ولا واحدة من الـ ${idle.length} محسوبة`),
      note: L("Before you get a circle’s payout, what you’ve paid in counts for you. After it, what’s left to pay is taken off.", "قبل ما تقبض الجمعية، اللي دفعته بيتحسب ليك. وبعد ما تقبضها، اللي فاضل عليك بيتخصم.") },
    cut.length && { id: "cut", name: L("Taken off", "بيتخصم"), ask: L("What’s taken off?", "بيتخصم إيه؟"), look: "peach", seal: "waves", total: sum(cut), tone: "neg", rows: cut.map((l) => row({ ...l, label: l.label.replace(/^Owed to /, ""), sub: "" }, l.kind === "account" ? (on) => toggleIn("accountsExcluded", l.id, on) : (on) => toggleIn("debtsExcluded", l.id, on))), sub: names(cut.map((l) => ({ title: l.label.replace(/^Owed to /, "") }))) },
    { id: "other", name: L("Other things", "حاجات تانية"), ask: L("Anything else?", "فيه حاجة تانية؟"), look: "mauve", seal: "rise", total: otherSum || null, answer: L("Nothing", "مفيش"), rows: others, sub: res.stocks ? L(`${fig(res.stocks)} on your stocks`, `${fig(res.stocks)} على الأسهم`) : L("Stocks, things for sale", "أسهم، وحاجات للبيع") },
    { id: "pay", name: L("Paying it", "دفعها"), ask: L("How much have I paid?", "دفعت منها كام؟"), look: "sand", seal: "rosette", total: paid?.total || null, answer: L("Nothing yet", "لسه"), body: <div style={{ padding: "8px 0 2px" }}>{pay.box}</div>, sub: paid?.done ? L("Paid in full", "اتدفعت كلها") : L(`${money(left)} left`, `باقي ${money(left)}`), outside: true },
  ].filter(Boolean);
  const p = { ...band, id: "zakat", whole: true, ask: L("How much is my zakat?", "زكاتي كام؟"), groups, total: [L("2.5% of it", "2.5% منهم"), money(res.zakat), cur], more: [] };
  const g = group && groups.find((x) => x.id === group), ex = pop?.kind === "extra" ? (cfg.extras || []).find((x) => x.id === pop.id) : null, close = () => setPop(null);
  return <>
    {g ? <GroupPage g={g} cats={state.categories} /> : <PlaceView p={p} cats={state.categories} onOpen={(x) => onGroup(x)} />}
    <Sheet open={pop?.kind === "gold"} onClose={close} title={L("Gold price", "سعر الدهب")}>{pop?.kind === "gold" && <><Ask label={L("24k, a gram", "جرام عيار 24")} unit={cur} value={gold.p24} onSave={(v) => { save({ goldPrice24: v, goldPriceDate: v ? today : null }); close(); }} />{gold.typed && <button data-no-tr onClick={() => { save({ goldPrice24: null, goldPriceDate: null }); close(); }} className="w-full" style={{ minHeight: 48, fontSize: 15, color: t.text }}>{L("Use today’s price", "استخدم سعر النهارده")}</button>}</>}</Sheet>
    <Sheet open={pop?.kind === "stocks"} onClose={close} title={L("Zakat on your stocks", "زكاة الأسهم")}>{pop?.kind === "stocks" && <Ask label={L("The total from Borsa Halal", "الإجمالي من بورصة حلال")} unit={cur} value={cfg.stocksZakat} onSave={(v) => { save({ stocksZakat: v || 0 }); close(); }} />}</Sheet>
    <Sheet open={pop?.kind === "idle"} onClose={close} title={L("Which one counts?", "أنهي واحدة تتحسب؟")}><div data-no-tr>{idle.map((r, i) => <button key={r.id} onClick={() => setPop({ kind: "role", id: r.id })} className="w-full flex items-center justify-between text-start active:opacity-60" style={{ minHeight: 52, fontSize: 15, borderTop: i ? `1px solid ${t.line}` : "none" }}><span dir="auto">{r.name}</span><span style={{ color: t.textSoft }}>{fig(r.amount)}</span></button>)}</div></Sheet>
    <Sheet open={pop?.kind === "role"} onClose={close} title={recs.find((r) => r.id === pop?.id)?.name || ""}>{pop?.kind === "role" && <RoleBox id={pop.id} />}</Sheet>
    <Sheet open={pop?.kind === "extra"} onClose={close} title={ex ? ex.label || L("Something else", "حاجة تانية") : L("Add or take off something", "ضيف أو اخصم حاجة")}>{pop?.kind === "extra" && <Extra ex={ex} onSave={(x) => { save({ extras: ex ? cfg.extras.map((e) => (e.id === ex.id ? { ...e, ...x } : e)) : [...(cfg.extras || []), { id: uid(), ...x }] }); close(); }} onDelete={() => { save({ extras: cfg.extras.filter((e) => e.id !== ex.id) }); close(); }} />}</Sheet>
  </>;
}
function Extra({ ex, onSave, onDelete }) {
  const t = useTheme(), [label, setLabel] = useState(ex?.label || ""), [amount, setAmount] = useState(ex?.amount ? String(Math.abs(ex.amount)) : ""), [minus, setMinus] = useState(ex?.amount < 0);
  return <div data-no-tr className="pb-2">
    <div className="flex" style={{ gap: 6, padding: 4, borderRadius: 18, background: t.bgAlt, marginBottom: 14 }}>{[[false, L("Add it", "ضيفها")], [true, L("Take it off", "اخصمها")]].map(([v, l]) => <button key={l} onClick={() => setMinus(v)} aria-pressed={minus === v} className="flex-1" style={{ minHeight: 40, borderRadius: 14, fontSize: 15, background: minus === v ? t.card : "transparent", fontWeight: minus === v ? 500 : 400 }}>{l}</button>)}</div>
    <TextInput value={label} onChange={setLabel} placeholder={L("What is it?", "إيه هي؟")} /><div style={{ height: 10 }} /><TextInput type="number" inputMode="decimal" value={amount} onChange={setAmount} placeholder="0" />
    <button disabled={!(parseFloat(amount) > 0)} onClick={() => onSave({ label: label.trim(), amount: (minus ? -1 : 1) * parseFloat(amount) })} className="l-btn w-full mt-5" style={{ background: t.ink, color: "#fff", opacity: parseFloat(amount) > 0 ? 1 : 0.4 }}>{L("Save", "احفظ")}</button>
    {ex && <button onClick={onDelete} className="w-full flex items-center justify-center" style={{ minHeight: 48, gap: 7, fontSize: 15, color: t.red }}><Trash2 size={16} />{L("Remove it", "شيلها")}</button>}
  </div>;
}
