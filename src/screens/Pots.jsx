import { useMemo, useState } from "react";
import { Check, Pencil, Plus, ScanLine, Trash2, GalleryVerticalEnd } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { fmtNum, fmtDate, todayISO, uid } from "../lib/utils";
import { L, isAr } from "../lib/i18n";
import { computePots, savedPots, addToPart, patchItem, goalPlan, livingPlan, nextBills, billIds, tr, POT_LOOKS } from "../lib/pots";
import { Screen, Sheet, EmptyState, FieldLabel, TextInput, SelectPills, PrimaryButton, ConfirmDialog } from "../components/ui";
import { Seal, Bar, Two, Num, money, ltr, cardBg, CARD_EDGE, EASE } from "../components/Wallet";

/* الصناديق — what your money is for, as a wallet you open one card at a time.
   Moving money between two pots of the same account only changes the split;
   anything that enters or leaves the account opens the normal add form, and
   the pot follows once it's saved. The figures come from lib/pots.js. */

const HEAD = 62, LAP = 30; // what shows of a closed card, and how far the next one covers it
const monthYear = (key) => fmtDate(`${key}-01`, { month: "short", year: "numeric" });
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) && n >= 0 ? n : 0; };
const withCur = (v, c, main) => `${fmtNum(v)}${c === main ? "" : ` ${c}`}`;
// "a, b and c" / «أ، ب وج»
const both = (list) => (list.length < 2 ? list.join("") : list.slice(0, -1).join(L(", ", "، ")) + L(" and ", " و") + list[list.length - 1]);
const inUse = (pot) => { const full = pot.items.filter((it) => it.main > 0); return both((full.length ? full : pot.items).map((it) => tr(it.name))); };

const PAYERS = { jamiya: ["the jam’iya payout", "قبض الجمعية"], salary: ["the salary", "المرتب"] };
const payerName = (by, pots) => (PAYERS[by] ? tr(PAYERS[by]) : tr(pots.find((p) => `pot:${p.id}` === by)?.name) || "");

function statOf(pot) {
  if (pot.kind === "living") return L("to live on", "للمعيشة");
  if (pot.kind === "invest") return inUse(pot);
  if (pot.pct == null) return "";
  return pot.pct >= 1 ? L("full", "كامل") : `${Math.min(99, Math.round(pot.pct * 100))}%`;
}
function subOf(pot, cur) {
  const note = pot.note ? ` ${tr(pot.note)}` : "";
  if (pot.kind === "living") return L(`${cur} to live on`, `${cur} للمعيشة`);
  if (pot.kind === "invest") return L(`${cur} in ${inUse(pot)}`, `${cur} في ${inUse(pot)}`);
  if (pot.goal > 0 && pot.kind === "safety" && pot.pct >= 1) return L(`${cur}, ${money(pot.goal)} target reached`, `${cur}، وصل لهدف ${money(pot.goal)}`);
  return pot.goal > 0 ? L(`${cur} of ${money(pot.goal)}${note}`, `${cur} من ${money(pot.goal)}${note}`) : `${cur}${note}`;
}

const Text = ({ children, top = 14 }) => <div className="text-[13.5px]" style={{ marginTop: top, lineHeight: "20px" }}>{children}</div>;

/* ---------- inside each kind of pot ---------- */
function GoalBody({ pot, state, fxRates }) {
  const t = useTheme();
  const cur = state.meta.currency, k = POT_LOOKS[pot.look], p = goalPlan(pot, state, fxRates);
  const each = both(p.monthly.map((m) => `${fmtNum(m.amount)} ${m.currency}`));
  const goal = money(pot.goal);
  const places = pot.items.filter((it) => it.main > 0);
  return (
    <>
      {p.dots.count > 1
        ? <div className="flex justify-between">{Array.from({ length: p.dots.count }, (_, i) => <span key={i} className="rounded-full" style={{ width: 8, height: 8, background: i < p.dots.done ? k.ink : k.ink + "30" }} />)}</div>
        : pot.goal > 0 && <Bar look={pot.look} parts={[[Math.min(1, pot.pct || 0) * 100, k.ink]]} />}
      {pot.by && <Two look={pot.look} start={monthYear(p.since)} end={`${pot.byName ? tr(pot.byName) : L("By", "لحد")}${pot.byName ? L(", ", "، ") : " "}${monthYear(pot.by)}`} />}
      <Text top={pot.goal > 0 ? 14 : 0}>
        {!(pot.goal > 0) ? L("Set a goal for this pot to see how far along it is.", "حدد هدف للصندوق علشان تشوف وصل لفين.")
          : p.left <= 0 ? L("Goal reached.", "وصل للهدف.")
          : !p.deposits ? L(`${money(p.left)} to go. Set a monthly deposit to see when it gets there.`, `باقي ${money(p.left)}. حدد إيداع شهري علشان تعرف هيوصل إمتى.`)
          : p.onTime ? L(`${p.deposits} more deposits of ${each} reach ${goal}, before any return.`, `${p.deposits} إيداع كمان بـ ${each} ويوصل ${goal}، من غير حساب العائد.`)
          : L(`At ${each} a month it reaches ${goal} in ${monthYear(p.reach)}.${p.need ? ` To get there by ${monthYear(pot.by)} it needs ${money(p.need)} ${cur} a month.` : ""}`,
              `بـ ${each} في الشهر هيوصل ${goal} في ${monthYear(p.reach)}.${p.need ? ` علشان يلحق ${monthYear(pot.by)} محتاج ${money(p.need)} ${cur} في الشهر.` : ""}`)}
      </Text>
      {places.length > 1 && <div className="text-[12px] leading-4 mt-2" style={{ color: k.sub }}>{places.map((it) => `${withCur(Math.round(it.value), it.currency, cur)} ${L("in", "في")} ${tr(it.name)}`).join(t.lux ? L(", ", "، ") : " · ")}</div>}
    </>
  );
}

function RowsBody({ pot, cur }) {
  const k = POT_LOOKS[pot.look], n = pot.items.length;
  return (
    <div className="grid text-[13px]" style={{ gridTemplateColumns: "minmax(0,1fr) auto auto", columnGap: 0 }}>
      {pot.items.map((it, i) => {
        const cell = { minHeight: 34, display: "flex", alignItems: "center", borderBottom: i === n - 1 ? "none" : `1px solid ${k.ink}1F` };
        const note = pot.kind === "safety" || !(it.monthly > 0) ? (it.target > 0 ? L(`of ${withCur(it.target, it.currency, cur)}`, `من ${withCur(it.target, it.currency, cur)}`) : "")
          : L(`+${withCur(it.monthly, it.currency, cur)} a month`, `${ltr(`+${withCur(it.monthly, it.currency, cur)}`)} في الشهر`);
        return [
          <span key={it.key + "n"} style={cell}><bdi className="truncate">{tr(it.name)}</bdi></span>,
          <span key={it.key + "v"} className="font-semibold justify-end" style={{ ...cell, paddingInlineStart: 12 }}><Num>{money(it.value)}</Num></span>,
          <span key={it.key + "t"} className="justify-end text-end gap-1.5" style={{ ...cell, paddingInlineStart: 16, color: k.sub }}>{note}{pot.byParts && it.target > 0 && it.value >= it.target && <Check size={14} strokeWidth={2.6} color={k.ink} aria-label={L("reached", "وصل")} />}</span>,
        ];
      })}
    </div>
  );
}

function LivingBody({ pot, state }) {
  const k = POT_LOOKS[pot.look], p = livingPlan(state, pot.held);
  const monthName = p.month ? fmtDate(`${p.month}-01`, { month: "long" }) : null;
  if (pot.held < 0) return <div className="text-[13.5px]" style={{ lineHeight: "20px" }}>{L("The other pots hold more than the account has. Take the difference out of one of them, or update the amounts from Thndr.", "باقي الصناديق فيها أكتر من اللي في الحساب. اسحب الفرق من واحد منهم، أو حدّث الأرقام من ثاندر.")}</div>;
  return (
    <>
      <Bar look={pot.look} parts={[[pot.held > 0 ? (p.booked / pot.held) * 100 : 0, "#7A5C22"]]} />
      <Two look={pot.look} start={monthName ? L(`${money(p.booked)} booked for ${monthName}`, `${money(p.booked)} محجوزة لشهر ${monthName}`) : L(`${money(p.booked)} due in 30 days`, `${money(p.booked)} مستحقة في 30 يوم`)}
        end={p.free >= 0 ? L(`${money(p.free)} free`, `${money(p.free)} حرة`) : L(`short by ${money(-p.free)}`, `ناقص ${money(-p.free)}`)} />
      <Text>
        {p.until ? (p.perMonth > 0
          ? L(`With ${fmtNum(p.perMonth)} a month on top of what’s booked, it lasts until about ${fmtDate(p.until)}.`, `مع ${fmtNum(p.perMonth)} في الشهر فوق المحجوز، تكفي لحد حوالي ${fmtDate(p.until, { day: "numeric", month: "long" })}.`)
          : L(`What’s booked alone uses it up around ${fmtDate(p.until, { day: "numeric", month: "short", year: "numeric" })}.`, `المحجوز لوحده يخلّصه حوالي ${fmtDate(p.until, { day: "numeric", month: "short", year: "numeric" })}.`))
          : p.perMonth > 0 ? L("At your monthly limit it lasts more than three years.", "بالليميت الشهري تكفي أكتر من 3 سنين.") : L("Set a monthly limit to see how long it lasts.", "حدد ليميت شهري علشان تعرف تكفي قد إيه.")}
      </Text>
    </>
  );
}

function PotCard({ pot, open, first, last, onToggle, state, fxRates, onMove, onEdit }) {
  const cur = state.meta.currency, k = POT_LOOKS[pot.look];
  const fade = (on) => ({ opacity: on ? 1 : 0, transition: "opacity .3s" });
  const btn = "h-11 rounded-[14px] text-[14px] font-semibold active:opacity-70";
  return (
    <section className="relative rounded-[24px]" style={{ marginTop: first ? 0 : -LAP, paddingBottom: last ? 0 : LAP, background: cardBg(pot.look), color: k.ink, boxShadow: CARD_EDGE }}>
      <div className="absolute pointer-events-none" style={{ insetInlineEnd: 16, top: 16, ...fade(open) }}><Seal kind={pot.medal} color={k.line} size={88} /></div>
      <button onClick={onToggle} aria-expanded={open} className="relative w-full flex items-center justify-between gap-3 text-start" style={{ height: HEAD, padding: "0 18px" }}>
        <span className="flex-1 min-w-0 flex items-baseline gap-2"><span className="shrink-0 max-w-full truncate text-[16px] font-semibold"><bdi>{tr(pot.name)}</bdi></span>
          <span className="min-w-0 truncate text-[12.5px] font-medium" style={{ color: k.sub, ...fade(!open) }}>{statOf(pot)}</span></span>
        <Num className="text-[17px] font-bold shrink-0" style={fade(!open)}>{money(pot.held)}</Num>
      </button>
      <div className="grid motion-reduce:!transition-none" style={{ gridTemplateRows: open ? "1fr" : "0fr", marginTop: open ? -11 : 0, transition: `grid-template-rows .45s ${EASE}, margin-top .45s ${EASE}` }}>
        <div className="overflow-hidden min-h-0" style={{ visibility: open ? "visible" : "hidden", opacity: open ? 1 : 0, transition: `opacity .3s, visibility 0s ${open ? "0s" : ".45s"}` }}>
          <div style={{ padding: "0 18px 20px" }}>
            <div style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 36, lineHeight: "40px", letterSpacing: -1 }}><Num>{money(pot.held)}</Num></div>
            <div className="text-[13px]" style={{ lineHeight: "18px", marginTop: 2, color: k.sub, maxWidth: "calc(100% - 100px)" }}>{subOf(pot, cur)}</div>
            <div style={{ marginTop: 20 }}>
              {pot.kind === "living" ? <LivingBody pot={pot} state={state} /> : pot.kind === "goal" ? <GoalBody pot={pot} state={state} fxRates={fxRates} /> : <RowsBody pot={pot} cur={cur} />}
            </div>
            <div className="flex gap-2" style={{ marginTop: 20 }}>
              <button onClick={() => onMove("in")} className={`flex-1 ${btn}`} style={{ background: k.ink, color: "#fff" }}>{L("Add money", "حط فلوس")}</button>
              <button onClick={() => onMove("out")} className={`flex-1 ${btn}`} style={{ background: "rgba(255,255,255,.6)", color: k.ink }}>{L("Take out", "اسحب")}</button>
              <button onClick={onEdit} aria-label={L(`Edit ${tr(pot.name)}`, `عدّل ${tr(pot.name)}`)} className={`flex items-center justify-center ${btn}`} style={{ width: 44, background: "rgba(255,255,255,.6)", color: k.ink }}><Pencil size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- add money / take out ---------- */
function MoveMoney({ pot, dir, pots, state, onSave, onForm }) {
  const t = useTheme();
  const main = state.meta.currency, into = dir === "in";
  const items = pot.items.filter((it) => !it.missing);
  const [key, setKey] = useState((items.find((it) => it.part) || items[0])?.key);
  const it = items.find((x) => x.key === key);
  const mates = it?.part ? pots.filter((p) => p.id !== pot.id).flatMap((p) => p.items.filter((x) => x.part && x.acc.id === it.acc.id).map((x) => ({ ...x, pot: p }))) : [];
  const first = () => mates.find((m) => m.rest)?.key || mates[0]?.key || "account";
  const [picked, setPicked] = useState(null);
  const other = picked && (mates.some((m) => m.key === picked) || ["account", "spent"].includes(picked)) ? picked : first();
  const [amt, setAmt] = useState(into && it?.monthly > 0 ? String(it.monthly) : "");
  if (!it) return <div className="text-[13px] py-4" style={{ color: t.textSoft }}>{L("Link this pot to an account first (the pencil on its card).", "اربط الصندوق بحساب الأول (القلم اللي على الكارت).")}</div>;
  const v = num(amt), loose = !it.acc, mate = mates.find((m) => m.key === other);
  const source = into ? mate : it; // where the money comes out of, when that's a pot
  const short = source && v > Math.max(0, source.value) + 0.005;
  const label = loose ? (into ? L("Add", "ضيف") : L("Take out", "اسحب")) : mate ? L("Move", "انقل") : L("Continue", "كمّل");
  const go = () => {
    const funds = savedPots(state), d = into ? v : -v;
    if (loose) return onSave(patchItem(funds, it.key, (x) => ({ ...x, fixed: Math.max(0, num(x.fixed) + d) })));
    if (mate) return onSave(addToPart(addToPart(funds, it.key, d), mate.key, -d));
    return onForm({ item: it, dir, amount: v, spent: other === "spent", pot });
  };
  const option = (id, name, value) => (
    <button key={id} onClick={() => setPicked(id)} aria-pressed={other === id} className="l-option w-full flex items-center justify-between gap-3 px-3.5 text-start active:opacity-70" style={{ minHeight: 46, borderRadius: 14, border: `1.5px solid ${other === id ? t.ink : t.line}`, background: t.card }}>
      <span className="text-[14px] font-medium truncate"><bdi>{name}</bdi></span>
      <span className="flex items-center gap-2 shrink-0 text-[13px]" style={{ color: t.textSoft }}>{value != null && <Num>{money(value)}</Num>}{other === id && <Check size={16} color={t.ink} strokeWidth={2.6} />}</span>
    </button>
  );
  return (
    <div data-no-tr>
      {items.length > 1 && <div className="mb-4"><FieldLabel>{L("Which part", "أنهي جزء")}</FieldLabel>
        <SelectPills options={items.map((x) => ({ id: x.key, label: tr(x.name) }))} value={key} onChange={(k) => { const n = items.find((x) => x.key === k); setKey(k); setPicked(null); setAmt(into && n.monthly > 0 ? String(n.monthly) : ""); }} /></div>}
      <FieldLabel>{L(`Amount (${it.currency})`, `المبلغ (${it.currency})`)}</FieldLabel>
      <TextInput type="text" inputMode="decimal" value={amt} onChange={setAmt} placeholder="0" calc />
      <div className="mt-1.5 text-[12px]" style={{ color: short ? t.red : t.textSoft }}>
        {short ? L(`There’s only ${money(Math.max(0, source.value))} in ${tr(source.pot ? source.pot.name : it.name)}`, `فيه بس ${money(Math.max(0, source.value))} في ${tr(source.pot ? source.pot.name : it.name)}`)
          : L(`${withCur(Math.round(it.value), it.currency, main)} in it now${v > 0 ? `, ${money(it.value + (into ? v : -v))} after` : ""}`, `فيه دلوقتي ${withCur(Math.round(it.value), it.currency, main)}${v > 0 ? `، وبعدها ${money(it.value + (into ? v : -v))}` : ""}`)}
      </div>
      {!loose && (
        <div className="mt-4"><FieldLabel>{into ? L("Where from", "منين") : L("Where to", "على فين")}</FieldLabel>
          <div className="l-options flex flex-col gap-2">
            {mates.map((m) => option(m.key, tr(m.pot.name), m.value))}
            {option("account", L("Another account", "حساب تاني"))}
            {!into && option("spent", L("I spent it", "صرفتهم"))}
          </div>
          <div className="mt-2 text-[11.5px]" style={{ color: t.textFaint }}>{mate ? L(`Both pots are in ${it.acc.name}, so no money leaves it.`, `الصندوقين في ${it.acc.name}، فمفيش فلوس بتخرج منه.`) : L("Opens the add form, filled in. The pot changes once you save it.", "هيفتح شاشة الإضافة جاهزة، والصندوق يتغيّر لما تحفظ.")}</div>
        </div>
      )}
      <div className="mt-5"><PrimaryButton full disabled={!(v > 0) || !!short} onClick={go}>{label}{v > 0 && (mate || loose) ? <Num>{fmtNum(v)}</Num> : null}</PrimaryButton></div>
    </div>
  );
}

/* ---------- edit a pot, or make one ---------- */
function PotForm({ pot, pots, state, onSave, onDelete }) {
  const t = useTheme();
  const main = state.meta.currency, accounts = state.accounts.filter((a) => a.status === "active");
  const [name, setName] = useState(tr(pot.name));
  const [look, setLook] = useState(pot.look);
  const [kind, setKind] = useState(pot.kind);
  const [goal, setGoal] = useState(Number(pot.raw?.goal) > 0 ? String(pot.raw.goal) : "");
  const [by, setBy] = useState(pot.by || "");
  const [confirm, setConfirm] = useState(false);
  const others = pots.filter((p) => p.id !== pot.id).flatMap((p) => p.items);
  const usedElsewhere = (accId) => others.some((x) => x.acc?.id === accId);
  const [items, setItems] = useState(() => pot.items.map((it) => ({
    was: it, name: tr(it.name), kind: it.acc || it.accountId || it.account ? "account" : "fixed", accountId: it.acc?.id || accounts[0]?.id || "",
    how: it.rest ? "rest" : it.amount != null || (it.acc && usedElsewhere(it.acc.id)) ? "set" : "all", amount: it.acc ? String(Math.round(Math.max(0, it.value || 0) * 100) / 100) : "",
    fixed: String(it.fixed ?? ""), currency: it.currency || main, target: it.target ? String(it.target) : "", monthly: it.monthly ? String(it.monthly) : "",
  })));
  const set = (i, patch) => setItems((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const pair = (now, old) => (now.trim() === tr(old) && old ? old : [now.trim(), now.trim()]);
  const canSave = name.trim() && items.length && items.every((x) => x.name.trim() && (x.kind === "fixed" || x.accountId));
  const save = () => {
    const out = items.map((x) => {
      const acc = accounts.find((a) => a.id === x.accountId);
      const base = { name: pair(x.name, x.was?.name), ...(num(x.target) ? { target: num(x.target) } : {}), ...(num(x.monthly) ? { monthly: num(x.monthly) } : {}) };
      if (x.kind === "fixed") return { ...base, fixed: num(x.fixed), currency: x.currency };
      return { ...base, accountId: acc.id, account: acc.name, ...(x.was?.thndr ? { thndr: x.was.thndr } : {}), ...(x.how === "rest" ? { rest: true } : x.how === "set" ? { amount: num(x.amount) } : {}) };
    });
    const next = { ...(pot.raw || { id: pot.id }), name: pair(name, pot.name), kind, look, items: out };
    delete next.goal; delete next.by;
    if (kind === "goal") { if (num(goal)) next.goal = num(goal); if (by) { next.by = by; next.since = next.since || todayISO().slice(0, 7); } }
    onSave(next, out.filter((x) => x.rest).map((x) => x.accountId));
  };
  const field = { background: t.card, color: t.text, border: `1px solid ${t.line}` };
  const currencies = [...new Set([main, "EGP", "SAR", "USD", ...accounts.map((a) => a.currency).filter(Boolean)])];
  return (
    <>
    <div data-no-tr>
      <FieldLabel>{L("Name", "الاسم")}</FieldLabel>
      <TextInput value={name} onChange={setName} placeholder={L("e.g. Travel", "مثلاً: سفر")} />
      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: "repeat(10, minmax(0, 1fr))" }}>
        {Object.keys(POT_LOOKS).map((id) => (
          <button key={id} onClick={() => setLook(id)} aria-label={L(`Colour ${id}`, `لون ${id}`)} aria-pressed={look === id} className="rounded-full flex items-center justify-center" style={{ aspectRatio: "1", background: cardBg(id), outline: look === id ? `2px solid ${t.ink}` : "none", outlineOffset: 2 }}>
            {look === id && <Check size={15} color={POT_LOOKS[id].ink} strokeWidth={2.6} />}</button>
        ))}
      </div>
      <div className="mt-4"><FieldLabel>{L("What it’s for", "بيعمل إيه")}</FieldLabel>
        <SelectPills options={[{ id: "goal", label: L("A goal", "هدف") }, { id: "safety", label: L("Emergencies", "طوارئ") }, { id: "invest", label: L("Investing", "استثمار") }, { id: "living", label: L("To live on", "معيشة") }]} value={kind} onChange={setKind} /></div>
      {kind === "goal" && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div><FieldLabel>{L(`Goal (${main})`, `الهدف (${main})`)}</FieldLabel><TextInput inputMode="decimal" value={goal} onChange={setGoal} placeholder={L("optional", "اختياري")} /></div>
          <div><FieldLabel>{L("By (month)", "لحد شهر")}</FieldLabel><TextInput type="month" value={by} onChange={setBy} /></div>
        </div>
      )}
      <div className="mt-5 text-[13px] font-semibold">{L("What’s in it", "فيه إيه")}</div>
      {items.map((x, i) => {
        const acc = accounts.find((a) => a.id === x.accountId), cur = x.kind === "account" ? acc?.currency || main : x.currency;
        const shared = usedElsewhere(x.accountId) || items.some((y, j) => j !== i && y.kind === "account" && y.accountId === x.accountId);
        const restPot = pots.find((p) => p.id !== pot.id && p.items.some((y) => y.rest && y.acc?.id === x.accountId));
        const how = shared && x.how === "all" ? "set" : x.how;
        return (
          <div key={i} className="mt-2.5 rounded-2xl p-3.5" style={{ background: t.bgAlt, border: `1px solid ${t.line}` }}>
            <div className="flex items-center gap-2">
              <div className="flex-1"><TextInput value={x.name} onChange={(v) => set(i, { name: v })} placeholder={L("Name of this part", "اسم الجزء")} /></div>
              {items.length > 1 && <button onClick={() => setItems((p) => p.filter((_, k) => k !== i))} aria-label={L("Remove", "احذف")} className="rounded-xl flex items-center justify-center active:opacity-60" style={{ width: 44, height: 44, background: t.card }}><Trash2 size={16} color={t.red} /></button>}
            </div>
            <div className="mt-3"><SelectPills options={[{ id: "account", label: L("From an account", "من حساب") }, { id: "fixed", label: L("Kept elsewhere", "برّه الحسابات") }]} value={x.kind} onChange={(v) => set(i, { kind: v })} /></div>
            {x.kind === "account" ? (
              <>
                <select value={x.accountId} aria-label={L("Account", "الحساب")} onChange={(e) => set(i, { accountId: e.target.value, how: usedElsewhere(e.target.value) ? "set" : "all", amount: "" })} className="mt-3 w-full px-3.5 py-3 rounded-2xl text-[15px] outline-none" style={field}>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.currency && a.currency !== main ? ` · ${a.currency}` : ""}</option>)}
                </select>
                <div className="mt-3"><SelectPills options={[...(shared ? [] : [{ id: "all", label: L("All of it", "كله") }]), { id: "set", label: L("A set amount", "مبلغ محدد") }, { id: "rest", label: L("What’s left", "الباقي") }]} value={how} onChange={(v) => set(i, { how: v })} /></div>
                {how === "set" && <div className="mt-3"><FieldLabel>{L(`In it now (${cur})`, `فيه دلوقتي (${cur})`)}</FieldLabel><TextInput inputMode="decimal" value={x.amount} onChange={(v) => set(i, { amount: v, how: "set" })} placeholder="0" /></div>}
                {how === "rest" && <div className="mt-2 text-[11.5px]" style={{ color: t.textFaint }}>{L("Gets whatever the other pots don’t hold, and pays for what you spend from the account.", "بياخد اللي باقي الصناديق مش واخداه، واللي تصرفه من الحساب بيتخصم منه.")}{restPot ? ` ${L(`Now that’s ${tr(restPot.name)}; it will keep the amount it has today.`, `ده دلوقتي ${tr(restPot.name)}، وهيفضل بمبلغه بتاع النهارده.`)}` : ""}</div>}
              </>
            ) : (
              <div className="mt-3"><FieldLabel>{L("Amount you have now", "المبلغ اللي معاك دلوقتي")}</FieldLabel>
                <TextInput inputMode="decimal" value={x.fixed} onChange={(v) => set(i, { fixed: v })} placeholder="0" />
                <div className="mt-2"><SelectPills options={currencies.map((c) => ({ id: c, label: c }))} value={x.currency} onChange={(v) => set(i, { currency: v })} /></div></div>
            )}
            {!(x.kind === "account" && how === "rest") && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {kind !== "goal" && <div><FieldLabel>{L(`Target (${cur})`, `الهدف (${cur})`)}</FieldLabel><TextInput inputMode="decimal" value={x.target} onChange={(v) => set(i, { target: v })} placeholder={L("optional", "اختياري")} /></div>}
                <div><FieldLabel>{L(`Monthly (${cur})`, `شهريًا (${cur})`)}</FieldLabel><TextInput inputMode="decimal" value={x.monthly} onChange={(v) => set(i, { monthly: v })} placeholder={L("optional", "اختياري")} /></div>
              </div>
            )}
          </div>
        );
      })}
      <button onClick={() => setItems((p) => [...p, { was: null, name: "", kind: "account", accountId: accounts[0]?.id || "", how: usedElsewhere(accounts[0]?.id) ? "set" : "all", amount: "", fixed: "", currency: main, target: "", monthly: "" }])}
        className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-2xl text-[14px] font-semibold active:opacity-70" style={{ minHeight: 46, border: `1.5px dashed ${t.lineStrong}`, color: t.text }}><Plus size={16} /> {L("Add a part", "ضيف جزء")}</button>
      <div className="mt-5 flex gap-2">
        {onDelete && <button onClick={() => setConfirm(true)} aria-label={L("Delete this pot", "احذف الصندوق")} className="rounded-full flex items-center justify-center shrink-0 active:opacity-60" style={{ width: 46, height: 46, border: `1px solid ${t.line}` }}><Trash2 size={18} color={t.red} /></button>}
        <PrimaryButton full disabled={!canSave} onClick={save}>{L("Save", "احفظ")}</PrimaryButton>
      </div>
    </div>
      <ConfirmDialog open={confirm} title={L(`Delete ${tr(pot.name)}?`, `تحذف ${tr(pot.name)}؟`)} message={L("Only the pot goes. The money stays in its account, and shows in the pot that holds the rest.", "الصندوق بس اللي بيتحذف. الفلوس بتفضل في حسابها وتظهر في الصندوق اللي بياخد الباقي.")}
        confirmLabel={L("Delete", "احذف")} onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); onDelete(); }} />
    </>
  );
}

/* ---------- a big payment: who pays for this one ---------- */
function BillForm({ bill, bills, pots, state, onSave, onOpen }) {
  const t = useTheme();
  const [ids, setIds] = useState(billIds(state));
  const big = (state.recurringPayments || []).filter((r) => r.active !== false && r.frequency !== "monthly" && r.frequency !== "weekly" && r.frequency !== "daily");
  const by = state.meta.extras?.potBills?.by || {};
  const options = [...Object.keys(PAYERS), ...pots.map((p) => `pot:${p.id}`)];
  return (
    <div data-no-tr>
      {bill && <>
        <div className="text-[13px]" style={{ color: t.textSoft }}>{L(`${fmtNum(bill.amount)} due ${fmtDate(bill.date, { day: "numeric", month: "long", year: "numeric" })}. Who pays for this one?`, `${fmtNum(bill.amount)} مستحق ${fmtDate(bill.date, { day: "numeric", month: "long", year: "numeric" })}. هيتدفع منين؟`)}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {options.map((o) => { const on = bill.by === o; const n = payerName(o, pots); return (
            <button key={o} onClick={() => onSave({ ids, by: { ...by, [bill.key]: on ? null : o } })} aria-pressed={on} className="px-3.5 rounded-full text-[13px] font-medium active:opacity-70" style={{ minHeight: 40, background: on ? t.ink : t.card, color: on ? "#fff" : t.text, border: `1px solid ${on ? t.ink : t.line}` }}>{L(n.replace(/^the /, "").replace(/^./, (c) => c.toUpperCase()), n)}</button>
          ); })}
        </div>
        <div className="mt-2 text-[11.5px]" style={{ color: t.textFaint }}>{L("Only a note for planning: nothing is moved or paid.", "ملاحظة للتخطيط بس: مفيش فلوس بتتحرك أو بتتدفع.")}</div>
      </>}
      {!bill && bills.map((b) => (
        <button key={b.key} onClick={() => onOpen(b.key)} className="mb-2 w-full flex items-center justify-between gap-3 px-3.5 text-start active:opacity-70" style={{ minHeight: 60, borderRadius: 14, border: `1px solid ${t.line}`, background: t.card }}>
          <span className="min-w-0"><span className="block text-[14px] font-semibold truncate"><bdi>{b.rec.name}</bdi></span>
            <span className="block text-[12.5px] truncate" style={{ color: b.by ? t.textSoft : t.gold }}>{fmtDate(b.date)}{L(", ", "، ")}{b.by ? L(`from ${payerName(b.by, pots)}`, `من ${payerName(b.by, pots)}`) : L("choose who pays", "اختار هيتدفع منين")}</span></span>
          <Num className="shrink-0 text-[14px] font-semibold">{fmtNum(b.amount)}</Num>
        </button>
      ))}
      <div className="mt-6 text-[13px] font-semibold">{L("Big payments to plan here", "الدفعات الكبيرة اللي تتخطط هنا")}</div>
      <div className="text-[12px] mt-0.5" style={{ color: t.textSoft }}>{L("These are kept out of what the living pot has to cover.", "دي مش بتتحسب على صندوق المعيشة.")}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {big.map((r) => { const on = ids.includes(r.id); return (
          <button key={r.id} onClick={() => { const next = on ? ids.filter((x) => x !== r.id) : [...ids, r.id]; setIds(next); onSave({ ids: next, by }); }} aria-pressed={on} className="px-3.5 rounded-full text-[13px] active:opacity-70 flex items-center gap-1.5" style={{ minHeight: 40, background: on ? t.ink : t.card, color: on ? "#fff" : t.text, border: `1px solid ${on ? t.ink : t.line}` }}>
            {on && <Check size={14} />}<bdi>{r.name}</bdi> <Num style={{ opacity: 0.7 }}>{fmtNum(r.amount)}</Num></button>
        ); })}
        {!big.length && <div className="text-[12.5px]" style={{ color: t.textFaint }}>{L("No quarterly, yearly or one-off payments in Recurring.", "مفيش دفعات ربع سنوية أو سنوية أو لمرة واحدة في المتكرر.")}</div>}
      </div>
    </div>
  );
}

export default function PotsScreen({ state, fxRates, onSave, onSaveBills, onForm, onThndr, onTypeThndr, openId }) {
  const t = useTheme();
  const { list, splits, total } = useMemo(() => computePots(state, fxRates), [state, fxRates]);
  const bills = useMemo(() => nextBills(state), [state]);
  const cur = state.meta.currency, split = splits[0];
  const [open, setOpen] = useState(() => openId || (list.find((p) => p.kind === "goal") || list[0])?.id || null);
  const [sheet, setSheet] = useState(null); // { type: "move"|"edit"|"new"|"bill", … }
  const close = () => setSheet(null);
  const at = list.find((p) => p.id === sheet?.id);
  const raw = savedPots(state);

  // Saving a pot: if it now takes "what's left" of an account, the pot that did keeps today's amount.
  const savePot = (next, restOf) => {
    const settle = (p) => (p.id === next.id ? next : { ...p, items: p.items.map((it, i) => {
      const now = list.find((x) => x.id === p.id)?.items[i];
      if (!it.rest || !restOf.includes(now?.acc?.id)) return it;
      const { rest, ...x } = it; // eslint-disable-line no-unused-vars
      return { ...x, amount: Math.max(0, now.value) };
    }) });
    const funds = raw.some((p) => p.id === next.id) ? raw.map(settle) : [next, ...raw.map(settle)];
    onSave(funds, L("Pot saved", "الصندوق اتحفظ")); setOpen(next.id); close();
  };
  const blank = (rest) => {
    const acc = split?.acc || state.accounts.find((a) => a.status === "active");
    return { id: uid(), kind: rest ? "living" : "goal", look: Object.keys(POT_LOOKS).find((k) => !list.some((p) => p.look === k)) || "rose", name: "",
      items: [{ name: acc ? [acc.name, acc.name] : "", acc, accountId: acc?.id, value: 0, ...(rest ? { rest: true } : split ? { amount: 0 } : {}) }] };
  };

  if (!list.length) return (
    <Screen>
      <div className="px-4 pt-5 text-[24px] font-bold" style={{ fontFamily: FONT_DISPLAY }} data-no-tr>{L("My pots", "صناديقي")}</div>
      <EmptyState icon={<GalleryVerticalEnd size={34} strokeWidth={1.3} />} title={L("Split your money into pots", "قسّم فلوسك على صناديق")}
        subtitle={L("One for emergencies, one for the apartment, one to live on. Each shows what it holds and how far it has to go.", "واحد للطوارئ، وواحد للشقة، وواحد للمعيشة. كل صندوق يوريك فيه كام وباقي قد إيه.")}
        actionLabel={L("Make a pot", "اعمل صندوق")} onAction={() => setSheet({ type: "new" })} />
      <Sheet open={sheet?.type === "new"} onClose={close} title={L("New pot", "صندوق جديد")}>{sheet?.type === "new" && <PotForm pot={blank()} pots={[]} state={state} onSave={savePot} />}</Sheet>
    </Screen>
  );

  return (
    <Screen>
      <div className="px-4 pt-2 flex items-center justify-between gap-3" data-no-tr style={{ minHeight: 54 }}>
        <h1 className="l-title text-[24px] font-bold" style={{ fontFamily: FONT_DISPLAY, lineHeight: "30px", letterSpacing: isAr() ? 0 : -0.4 }}>{L("My pots", "صناديقي")}</h1>
        <div className="text-end min-w-0">
          <div className="text-[18px] font-bold leading-6"><Num>{money(total)} <span className="text-[12px] font-medium" style={{ color: t.textSoft }}>{cur}</span></Num></div>
          {split && <div className="text-[12px] leading-4 truncate" style={{ color: t.textSoft }}>{L(`${money(split.balance)} of it in ${split.acc.name}`, `منها ${money(split.balance)} في ${split.acc.name}`)}</div>}
        </div>
      </div>

      <div className="px-4 mt-3.5" data-no-tr>
        {list.map((p, i) => <PotCard key={p.id} pot={p} open={open === p.id} first={i === 0} last={i === list.length - 1} state={state} fxRates={fxRates}
          onToggle={() => setOpen(open === p.id ? null : p.id)} onMove={(dir) => setSheet({ type: "move", id: p.id, dir })} onEdit={() => setSheet({ type: "edit", id: p.id })} />)}

        {splits.filter((s) => Math.abs(s.free) >= 1).map((s) => (
          <button key={s.acc.id} onClick={() => (s.free > 0 ? setSheet({ type: "new", rest: s.free }) : setSheet({ type: "edit", id: open || list[0].id }))} className="mt-4 w-full rounded-[22px] px-[18px] py-3 flex items-center justify-between gap-3 text-start active:opacity-70" style={{ border: `1.5px dashed ${t.lineStrong}` }}>
            <span className="text-[13px]">{s.free > 0 ? L(`${money(s.free)} in ${s.acc.name} isn’t in any pot`, `${money(s.free)} في ${s.acc.name} مش في أي صندوق`) : L(`The pots hold ${money(-s.free)} more than ${s.acc.name} has`, `الصناديق فيها ${money(-s.free)} أكتر من اللي في ${s.acc.name}`)}</span>
            <span className="text-[13px] font-semibold shrink-0" style={{ color: t.ink }}>{s.free > 0 ? L("Make a pot", "اعمل صندوق") : L("Fix", "صلّح")}</span>
          </button>
        ))}

        {bills.map((b) => { // only the ones a pot pays for: the rest are in Coming up, and under "Big payments"
          const payer = b.by && list.find((p) => `pot:${p.id}` === b.by), short = payer && payer.held < b.amount;
          return payer && (
            <button key={b.key} onClick={() => setSheet({ type: "bill", key: b.key })} className="mt-4 w-full flex items-center justify-between gap-3 text-start active:opacity-70 rounded-[22px]" style={{ minHeight: 72, padding: "10px 18px", background: t.card, border: `1px solid ${t.line}` }}>
              <span className="min-w-0"><span className="block text-[14px] font-semibold leading-5 truncate"><bdi>{b.rec.name}</bdi></span>
                <span className="block text-[12.5px] truncate" style={{ lineHeight: "17px", color: t.textSoft }}>{L(`${fmtDate(b.date)}, from ${payerName(b.by, list)}`, `${fmtDate(b.date)}، من ${payerName(b.by, list)}`)}</span></span>
              <span className="text-end shrink-0"><Num className="block text-[15px] font-bold leading-5">{fmtNum(b.amount)}</Num>
                <span className="block text-[12.5px]" style={{ lineHeight: "17px", color: short ? t.gold : t.green }}>{short ? L(`Short by ${money(b.amount - payer.held)}`, `ناقص ${money(b.amount - payer.held)}`) : L("Covered", "متغطي")}</span></span>
            </button>
          );
        })}

        {onThndr && split && (
          <button onClick={onThndr} className="mt-4 w-full flex items-center justify-center gap-2 rounded-[18px] text-[15px] font-semibold active:opacity-80" style={{ minHeight: 54, background: t.ink, color: "#fff" }}>
            <ScanLine size={20} /> {L("Update from a Thndr screenshot", "حدّث من سكرين شوت ثاندر")}</button>
        )}
        <div className="mt-2 flex items-center justify-center gap-1 text-[13px] font-medium flex-wrap" style={{ color: t.textSoft }}>
          {onTypeThndr && split && <button onClick={onTypeThndr} className="px-3 active:opacity-60" style={{ minHeight: 44 }}>{L("Type the amounts", "اكتب الأرقام")}</button>}
          <button onClick={() => setSheet({ type: "new" })} className="px-3 active:opacity-60" style={{ minHeight: 44 }}>{L("New pot", "صندوق جديد")}</button>
          <button onClick={() => setSheet({ type: "bill" })} className="px-3 active:opacity-60" style={{ minHeight: 44 }}>{L("Big payments", "الدفعات الكبيرة")}</button>
        </div>
      </div>

      <Sheet open={sheet?.type === "move" && !!at} onClose={close} title={at ? (sheet.dir === "in" ? L(`Add money to ${tr(at.name)}`, `حط فلوس في ${tr(at.name)}`) : L(`Take out of ${tr(at.name)}`, `اسحب من ${tr(at.name)}`)) : ""}>
        {sheet?.type === "move" && at && <MoveMoney pot={at} dir={sheet.dir} pots={list} state={state} onSave={(f) => { onSave(f, L("Moved ✓", "اتنقلت ✓")); close(); }} onForm={(x) => { close(); onForm(x); }} />}
      </Sheet>
      <Sheet open={sheet?.type === "edit" && !!at} onClose={close} title={at ? L(`Edit ${tr(at.name)}`, `عدّل ${tr(at.name)}`) : ""}>
        {sheet?.type === "edit" && at && <PotForm key={at.id} pot={{ ...at, raw: raw.find((p) => p.id === at.id) }} pots={list} state={state} onSave={savePot} onDelete={() => { onSave(raw.filter((p) => p.id !== at.id), L("Pot deleted", "الصندوق اتحذف")); setOpen(null); close(); }} />}
      </Sheet>
      <Sheet open={sheet?.type === "new"} onClose={close} title={L("New pot", "صندوق جديد")}>
        {sheet?.type === "new" && <PotForm pot={blank(sheet.rest)} pots={list} state={state} onSave={savePot} />}
      </Sheet>
      <Sheet open={sheet?.type === "bill"} onClose={close} title={bills.find((b) => b.key === sheet?.key)?.rec.name || L("Big payments", "الدفعات الكبيرة")}>
        {sheet?.type === "bill" && <BillForm key={sheet.key || "all"} bill={bills.find((b) => b.key === sheet.key)} bills={bills} pots={list} state={state} onSave={onSaveBills} onOpen={(key) => setSheet({ type: "bill", key })} />}
      </Sheet>
    </Screen>
  );
}
