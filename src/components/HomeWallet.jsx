import { ArrowLeftRight, Plus, RefreshCw, ScanLine, Send } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { fmtNum, fmtDate, todayISO, daysBetween, addDaysISO, thisMonthKey } from "../lib/utils";
import { accountValue, investAccountsList, assetGain } from "../lib/calculations";
import { emergencyConfig, isEmergencyConfigured, fundBalance } from "../lib/emergency";
import { zakatConfig, zakatDate, zakatOn, computeZakat, paidInfo, hijriOf, HIJRI_MONTHS } from "../lib/zakat";
import { comingUp } from "../lib/plan";
import { potsOn, POT_LOOKS } from "../lib/pots";
import { houseMonth, sharedOwners } from "./Shared";
import { L, isAr } from "../lib/i18n";
import { Bar, Two, Foot, Num, money } from "./Wallet";
import { moneyPlace } from "../places/data";

/* What the wallet on the home page holds: accounts, this month, home money,
   net worth, gold and zakat — plus the emergency fund for anyone who has no
   Pots page. Everything shown is worked out from the records, nothing typed in. */

const RED = "var(--c-bad, #A3202F)";
const inDays = (n) => (n <= 0 ? L("today", "النهارده") : n === 1 ? L("tomorrow", "بكرة") : L(`in ${n} days`, n <= 10 ? `بعد ${n} أيام` : `بعد ${n} يوم`));
const dayMonth = (iso) => fmtDate(iso, { day: "numeric", month: "long" });
const AR_HIJRI = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
export const hijri = (h) => `${h.d} ${L((HIJRI_MONTHS[h.m - 1] || "").replace("'", "’"), AR_HIJRI[h.m - 1])}`;

export function Cells({ look, items }) {
  return (
    <div className="grid grid-cols-3" style={{ gap: "6px 10px" }}>
      {items.map((x) => (
        <div key={x.name} className="min-w-0">
          <div className="text-[11.5px] truncate" style={{ lineHeight: "15px", color: `var(--c-sub, ${POT_LOOKS[look].sub})` }}><bdi>{x.name}</bdi></div>
          <div className="text-[13.5px] font-semibold truncate" style={{ lineHeight: "18px", color: x.v <= -0.5 ? RED : undefined }}><Num>{money(x.v)}{x.cur && <span className="text-[10.5px] font-medium"> {x.cur}</span>}</Num></div>
        </div>
      ))}
    </div>
  );
}

function Spark({ values, color }) {
  const lo = Math.min(...values), hi = Math.max(...values), n = values.length - 1;
  const p = values.map((v, i) => [2 + (i * 308) / Math.max(1, n), 24 - ((v - lo) / Math.max(1, hi - lo)) * 20]);
  const last = p[p.length - 1];
  return (
    <svg viewBox="0 0 314 28" width="100%" height="28" fill="none" role="img" aria-label={L("Gold price, last days", "سعر الدهب في الأيام الأخيرة")} style={{ display: "block" }}>
      <polyline points={p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  );
}

// The moon from tonight until zakat is due, as it will look in the sky.
export function Moons({ from, to, color }) {
  const days = Math.max(1, daysBetween(from, to)), n = Math.min(19, days + 1), r = 5.5;
  return (
    <svg viewBox="0 0 314 14" width="100%" role="img" aria-label={L("The moon from tonight until it's due", "القمر من الليلة لحد ميعادها")} style={{ display: "block" }}>
      {Array.from({ length: n }, (_, i) => {
        const h = hijriOf(addDaysISO(from, Math.round((i * days) / (n - 1))));
        const at = r + 1 + (i * (314 - 2 * r - 2)) / (n - 1), x = isAr() ? 314 - at : at, y = 7;
        const ph = (h ? h.d : 15) / 30, k = Math.cos(2 * Math.PI * ph), side = ph > 0.5 ? 0 : 1; // lit on the right while growing, on the left after
        const lit = Math.abs(ph - 0.5) < 0.02 ? `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
          : `M${x} ${y - r}A${r} ${r} 0 0 ${side} ${x} ${y + r}A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${k < 0 ? side : 1 - side} ${x} ${y - r}Z`;
        return <g key={i} fill={color}><circle cx={x} cy={y} r={r} fillOpacity=".16" /><path d={lit} /></g>;
      })}
    </svg>
  );
}

export function walletCards({ state, fxRates, mc, bal, assetsVal, gold, owed, picked = [], shared, onSetLimit }) {
  const cur = state.meta.currency, today = todayISO(), out = [];
  const ink = () => "var(--c-ink)";

  // What you can spend, the same figure as in My money: without the cards, and without what the pots keep
  // aside. Under it, the accounts it's in: the ones picked in Edit home, or the biggest. An account split
  // between pots shows as the pot you live on.
  const place = moneyPlace(state, fxRates, () => {}).groups, hand = place.find((g) => g.id === "spend")?.rows || [], aside = place.find((g) => g.id === "aside")?.total || 0;
  const whole = (a) => ({ title: a.name, own: accountValue(state, a.id), cur: a.currency && a.currency !== cur ? a.currency : "" }), all = state.accounts.filter((a) => a.status === "active");
  const cells = picked.length ? picked.slice(0, 6).map((a) => hand.find((r) => r.id.split(":")[0] === a.id) || whole(a)) : hand.length ? hand.slice(0, 4) : all.slice(0, 4).map(whole);
  out.push({ id: "accounts", nav: "accounts", look: "sky", seal: "bank", label: "To spend", name: L("To spend", "في إيدك"), amount: place.find((g) => g.id === "spend")?.total || 0,
    sub: aside >= 1 ? L(`${cur}, without what’s set aside`, `${cur} من غير اللي متشال`) : investAccountsList(state).length ? L(`${cur}, not counting your stocks`, `${cur} من غير الأسهم`) : L(`${cur} in all`, `${cur} في الإجمالي`),
    body: !all.length ? <Foot top={0}>{L("Tap to add your first account", "دوس وضيف أول حساب")}</Foot> : <Cells look="sky" items={cells.map((r) => ({ name: r.id?.includes(":") ? r.mini : r.title, v: r.own, cur: r.cur }))} /> });

  {
    const over = mc.over > 0, set = mc.plan > 0, days = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
    const rest = days - Number(today.slice(8, 10));
    const pay = mc.payday ? L(`Payday ${inDays(mc.daysToPayday)}, on ${dayMonth(mc.payday)}`, `المرتب ${inDays(mc.daysToPayday)}، ${dayMonth(mc.payday)}`)
      : rest === 0 ? L("Last day of the month", "آخر يوم في الشهر") : L(`${rest} ${rest === 1 ? "day" : "days"} left this month`, `فاضل ${rest === 1 ? "يوم" : rest === 2 ? "يومين" : rest <= 10 ? `${rest} أيام` : `${rest} يوم`} في الشهر`);
    out.push({ id: "month", nav: "month", look: "peach", seal: "days", sealArg: { n: days, done: Number(today.slice(8, 10)) }, label: "This month", name: L("This month", "الشهر ده"), amount: mc.spent,
      stat: over ? L("over the limit", "عدّى الليميت") : set ? `${Math.round(mc.pct * 100)}%` : "",
      sub: set ? L(`${cur} spent, limit ${fmtNum(mc.plan)}`, `${cur} مصروف، والليميت ${fmtNum(mc.plan)}`) : L(`${cur} spent, bills not counted`, `${cur} مصروف، من غير الالتزامات`),
      tap: set ? null : onSetLimit,
      body: set ? (<>
        <Bar look="peach" parts={over ? [[(mc.plan / mc.spent) * 100, ink("peach")], [(mc.over / mc.spent) * 100, "var(--c-bad)"]] : [[mc.pct * 100, ink("peach")]]} />
        <Two look="peach" start={over ? L(`${fmtNum(mc.plan)} limit`, `الليميت ${fmtNum(mc.plan)}`) : L(`${money(mc.left)} left`, `فاضل ${money(mc.left)}`)} end={over ? L(`${money(mc.over)} over`, `زيادة ${money(mc.over)}`) : L(`${money(mc.perDay)} a day`, `${money(mc.perDay)} في اليوم`)} />
        <Foot>{pay}</Foot>
      </>) : (<><Foot top={0}>{L("Tap to set a limit for the month", "دوس وحدد ليميت للشهر")}</Foot><Foot>{pay}</Foot></>) });
  }

  const owner = sharedOwners(shared)[0];
  if (owner) {
    const h = houseMonth(shared, owner.id, thisMonthKey()), last = h.rows[0], c = h.cur || cur;
    out.push({ id: "home", nav: "household", look: "rose", seal: "house", label: "Home money", name: L("Home money", "مصروف البيت"), amount: h.balance, stat: L("left", "فاضل"),
      sub: L(`${c} left, with \u2068${owner.name}\u2069`, `${c} فاضل مع \u2068${owner.name}\u2069`),
      body: (<>
        <Bar look="rose" parts={[[h.pot > 0 ? (h.spent / h.pot) * 100 : 0, ink("rose")]]} />
        <Two look="rose" start={L(`${money(h.spent)} spent this month`, `اتصرف ${money(h.spent)} الشهر ده`)} end={L(`of ${money(h.pot)}`, `من ${money(h.pot)}`)} />
        <Foot>{last ? <>{L("Last", "آخر حاجة")}: <bdi>{last.path}</bdi>, {money(last.v)}, {fmtDate(last.t.date)}</> : L("Nothing recorded this month yet", "مفيش حاجة متسجلة الشهر ده لسه")}</Foot>
      </>) });
  }

  {
    const other = assetsVal - gold, all = Math.max(1, Math.max(0, bal) + gold + Math.max(0, other));
    out.push({ id: "worth", nav: "wealth", look: "teal", seal: "moire", label: "My money", name: L("My money", "فلوسي"), amount: bal + assetsVal - owed,
      sub: owed > 0 ? L(`${cur}, after ${money(owed)} you owe`, `${cur} بعد ${money(owed)} عليك`) : L(`${cur} in all`, `${cur} في الإجمالي`),
      body: (<>
        <Bar look="teal" parts={[[(Math.max(0, bal) / all) * 100, ink("teal")], [(gold / all) * 100, "#C79A2B"], [(Math.max(0, other) / all) * 100, "#6FA99E"]]} />
        <div style={{ height: 12 }} />
        <Cells look="teal" items={[{ name: aside >= 1 ? L("Cash and pots", "كاش وصناديق") : L("Cash", "كاش"), v: bal }, { name: L("Gold", "دهب"), v: gold }, { name: L("Other assets", "أصول تانية"), v: other }]} />
      </>) });
  }

  if (isEmergencyConfigured(state) && !potsOn(state)) {
    const cfg = emergencyConfig(state), have = fundBalance(state, fxRates, cfg), pct = cfg.target > 0 ? have / cfg.target : 0;
    out.push({ id: "ef", nav: "emergency", look: "blue", seal: "rosette", label: "Emergency fund", name: L("Emergency fund", "صندوق الطوارئ"), amount: have, stat: cfg.target > 0 ? `${Math.round(pct * 100)}%` : "",
      sub: cfg.target > 0 ? L(`${cur} of ${fmtNum(cfg.target)}`, `${cur} من ${fmtNum(cfg.target)}`) : cur,
      body: cfg.target > 0 ? <><Bar look="blue" parts={[[pct * 100, ink("blue")]]} /><Two look="blue" start={`${Math.round(pct * 100)}%`} end={pct >= 1 ? L("target reached", "وصل للهدف") : L(`${money(cfg.target - have)} to go`, `باقي ${money(cfg.target - have)}`)} /></> : null });
  }

  const golds = (state.assets || []).filter((a) => a.type === "gold" && a.weightGrams > 0), ga = state.meta.extras?.goldAuto;
  if (golds.length) {
    const grams = golds.reduce((s, a) => s + a.weightGrams, 0), value = golds.reduce((s, a) => s + (a.currentValue || 0), 0);
    const bought = golds.filter((a) => assetGain(a) != null), gain = bought.reduce((s, a) => s + assetGain(a), 0); // gifts have no price paid, so no gain
    const hist = Object.entries(state.meta.extras?.goldHistory || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, v]) => v.p24).filter((v) => v > 0);
    const ch = ga?.p24 && hist.length > 1 ? ga.p24 / hist[hist.length - 2] - 1 : null;
    out.push({ id: "gold", nav: "assets", look: "gold", seal: "sun", label: "Gold", name: L("Gold", "الدهب"), amount: value, stat: L(`${fmtNum(grams)} g`, `${fmtNum(grams)} جرام`),
      sub: L(`${cur} for ${fmtNum(grams)} grams`, `${cur} لـ ${fmtNum(grams)} جرام`),
      body: (<>
        {hist.length > 1 && <Spark values={hist} color={ink("gold")} />}
        {ga?.p24 && <Two look="gold" top={4} start={L(`24k at ${money(ga.p24)} a gram`, `عيار 24 بـ ${money(ga.p24)} للجرام`)} end={ch != null ? <><Num>{ch >= 0 ? "+" : "−"}{Math.abs(ch * 100).toFixed(1)}%</Num> {L("in a day", "في يوم")}</> : ""} />}
        {bought.length > 0 && <Foot top={6}><Num>{gain >= 0 ? "+" : "−"}{money(Math.abs(gain))}</Num> {bought.length < golds.length ? L("on what you bought", "على اللي اشتريته") : L("since you bought", "من ساعة ما اشتريت")}</Foot>}
      </>) });
  }

  const zc = zakatConfig(state), Z = zakatOn(state, fxRates) ? zakatDate(zc) : null;
  if (Z) {
    const days = daysBetween(today, Z.iso), paid = paidInfo(zc, Z.hijriYear), part = paid?.total > 0;
    if (days <= 60 && !paid?.done) {
      const h = hijriOf(today);
      out.push({ id: "zakat", nav: "zakat", look: "iris", seal: "moon", label: "Zakat", name: L("Zakat", "الزكاة"), amount: part ? Math.max(0, paid.due - paid.total) : computeZakat(state, fxRates, zc, Z.iso).zakat,
        stat: days > 0 ? inDays(days) : L("due", "مستحقة"),
        sub: part ? L(`${cur} left to pay`, `${cur} باقي تدفعه`) : days > 0 ? L(`${cur} estimate, due ${dayMonth(Z.iso)}`, `${cur} تقديري، ميعادها ${dayMonth(Z.iso)}`) : L(`${cur}, due since ${dayMonth(Z.iso)}`, `${cur}، مستحقة من ${dayMonth(Z.iso)}`),
        body: days > 0 && h ? (<>
          <Moons from={today} to={Z.iso} color={ink("iris")} />
          <Two look="iris" start={L(`Tonight, ${hijri(h)}`, `الليلة، ${hijri(h)}`)} end={hijri({ d: zc.hijriDay, m: zc.hijriMonth })} />
          <Foot>{days === 1 ? L("1 day left", "فاضل يوم") : L(`${days} days left`, `فاضل ${days} يوم`)}</Foot>
        </>) : null });
    }
  }
  return out;
}

/* The four things done most from the home page. */
export function QuickRow({ onThndr, onAdd, onSendHome }) {
  const t = useTheme();
  const items = [
    onThndr && [t.lux ? L("Thndr", "ثاندر") : L("Update Thndr", "حدّث ثاندر"), RefreshCw, onThndr],
    [L("Transfer", "تحويل"), ArrowLeftRight, () => onAdd("transfer")],
    onSendHome && [L("Send home", "ابعت للبيت"), Send, onSendHome],
    [L("Scan", "صوّر فاتورة"), ScanLine, () => onAdd("expense")],
  ].filter(Boolean);
  if (items.length < 4) items.unshift([L("Expense", "مصروف"), Plus, () => onAdd("expense")]);
  if (t.lux) return (
    <div className="l-quick grid" data-tour="quick" data-no-tr style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(([label, I, go], i) => (
        <button key={label} onClick={go} className="flex flex-col items-center justify-center active:opacity-60" style={{ height: 74, gap: 7, color: t.text, borderInlineStart: i ? `1px solid ${t.line}` : "none" }}>
          <I size={21} /><span className="text-[12px] leading-4 text-center">{label}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="grid" data-tour="quick" data-no-tr style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(([label, I, go]) => (
        <button key={label} onClick={go} className="flex flex-col items-center gap-1.5 active:opacity-60" style={{ color: t.text }}>
          <span className="flex items-center justify-center rounded-2xl" style={{ width: 48, height: 48, background: t.card, color: t.ink, border: `1px solid ${t.line}` }}><I size={20} strokeWidth={1.8} /></span>
          <span className="text-[12px] leading-4 text-center">{label}</span>
        </button>
      ))}
    </div>
  );
}

/* What comes in and goes out next. Payments due on the same day share a line. */
export function NextUp({ state, fxRates, rows = 3, onOpen, onPayday, onAll }) {
  const t = useTheme();
  const main = state.meta.currency, lines = [];
  for (const u of comingUp(state, fxRates, 45)) {
    const cur = u.cur || main, salary = u.kind === "salary";
    const same = !salary && lines.find((x) => x.date === u.date && x.cur === cur && x.in === !!u.income && !x.salary);
    if (same) { same.list.push(u); same.amount += u.amount; } else lines.push({ date: u.date, cur, in: !!u.income, salary, amount: u.amount, list: [u] });
  }
  const shown = lines.slice(0, rows);
  const tap = (x) => (x.salary ? onPayday() : x.list.length === 1 ? onOpen(x.list[0]) : onAll());
  return (
    <div data-tour="next" data-no-tr>
      <div className="flex items-baseline justify-between">
        <h2 className={t.lux ? "text-[14px] leading-5" : "text-[15px] font-bold leading-5"} style={t.lux ? { color: t.textSoft } : undefined}>{L("Coming up", "الجاي")}</h2>
        <button onClick={onAll} className="text-[13px] font-semibold leading-5 active:opacity-60" style={{ color: t.ink, paddingBlock: 12, paddingInlineStart: 20, margin: "-12px 0" }}>{L("All", "الكل")}</button>
      </div>
      <div className={t.lux ? "l-rows mt-2" : "mt-2 rounded-[22px] px-4 py-0.5"} style={t.lux ? undefined : { background: t.card, border: `1px solid ${t.line}` }}>
        {!shown.length && <div className="py-4 text-[13px] text-center" style={{ color: t.textSoft }}>{L("Nothing due in the next 45 days", "مفيش حاجة مستحقة في الـ45 يوم الجايين")}</div>}
        {shown.map((x, i) => (
          <button key={x.date + i} onClick={() => tap(x)} className="w-full flex items-center gap-2 text-start active:opacity-60" style={{ minHeight: t.lux ? 46 : 42, borderBottom: i === shown.length - 1 ? "none" : `1px solid ${t.line}` }}>
            <span className="shrink-0 text-[12.5px] whitespace-nowrap" style={{ width: L(t.lux ? 58 : 52, 76), color: t.textSoft }}>{fmtDate(x.date)}</span>
            <span className={`flex-1 min-w-0 ${t.lux ? "text-[14.5px]" : "text-[13.5px]"} font-medium truncate`}>{x.salary ? L("Salary", "المرتب") : <bdi>{x.list[0].name}</bdi>}{x.list.length > 1 && <span style={{ color: t.textSoft }}> {L(`+ ${x.list.length - 1} more`, `و${x.list.length - 1} كمان`)}</span>}</span>
            <Num className="shrink-0 text-[13.5px] font-semibold" style={{ color: x.in ? t.green : t.text }}>{x.in ? "+" : ""}{money(x.amount)} <span className="text-[11px] font-medium" style={{ color: t.textSoft }}>{x.cur}</span></Num>
          </button>
        ))}
      </div>
    </div>
  );
}
