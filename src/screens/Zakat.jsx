import { useState, useMemo } from "react";
import { Moon, ChevronRight, Plus, Trash2, Check } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT, FREQUENCIES } from "../lib/constants";
import { fmtNum, fmtDateLong, daysBetween, todayISO, uid } from "../lib/utils";
import { zakatConfig, zakatDate, zakatGold, computeZakat, paidInfo, HIJRI_MONTHS } from "../lib/zakat";
import { payoutsOf } from "../lib/circles";
import { L } from "../lib/i18n";
import { fmtDate } from "../lib/utils";
import { Moons, hijri } from "../components/HomeWallet";
import { Num, Two, money } from "../components/Wallet";
import { dot, plain } from "../components/Ledger";
import ZakatPlace from "../places/zakat";
import { Screen, SectionTitle, Card, Amount, FieldLabel, TextInput, PrimaryButton, CountUp } from "../components/ui";

function Toggle({ on, onChange }) {
  const t = useTheme();
  return (
    <button onClick={() => onChange(!on)} className="relative rounded-full shrink-0" style={{ width: 42, height: 24, background: on ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.lineStrong, transition: "background .2s" }}>
      <span className="absolute rounded-full" style={{ top: 3, left: on ? 21 : 3, width: 18, height: 18, background: "#fff", transition: "left .2s" }} />
    </button>
  );
}

function Pills({ options, value, onChange }) {
  const t = useTheme();
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)} className="px-3 py-1.5 rounded-full text-[12px] font-medium active:opacity-70"
          style={{ background: value === o.id ? t.ink : t.bgAlt, color: value === o.id ? t.bg : t.textSoft }}>{o.label}</button>
      ))}
    </div>
  );
}

// number input that saves when you leave it
function NumField({ value, onCommit, placeholder, autoFocus }) {
  const [v, setV] = useState(value == null || value === "" ? "" : String(value));
  return <TextInput type="number" inputMode="decimal" value={v} onChange={setV} placeholder={placeholder} autoFocus={autoFocus}
    onBlur={() => onCommit(v === "" ? null : parseFloat(v))} />;
}

function LineRow({ label, sub, amount, toggle, last, children }) {
  const t = useTheme();
  return (
    <div className="px-4 py-3" style={{ borderBottom: last ? "none" : `1px solid ${t.line}` }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-medium truncate">{label}</div>
          {sub && <div className="text-[12px] truncate" style={{ color: t.textSoft }}>{plain(t, sub)}</div>}
        </div>
        <div className="flex items-center gap-3">
          <Amount value={Math.abs(amount)} size="sm" tone={amount < 0 ? "neg" : undefined} prefix={amount < 0 ? "-" : ""} />
          {toggle}
        </div>
      </div>
      {children}
    </div>
  );
}

/* ---------- payments (whole or in parts) ---------- */
function PaymentsBox({ paid, due, remaining, liveZakat, cur, onRecord, onRemove, onRecalc }) {
  const t = useTheme();
  const [amt, setAmt] = useState("");
  if (t.lux) return (
    <div data-no-tr style={{ paddingBottom: 6 }}>
      {paid?.payments?.map((p) => <div key={p.id} className="flex items-center justify-between" style={{ minHeight: 46, fontSize: 15, borderBottom: `1px solid ${t.line}` }}><span>{p.date ? fmtDateLong(p.date) : L("Paid", "اتدفعت")}</span><span className="flex items-center gap-1"><Num>{money(p.amount)}</Num>{p.id !== "legacy" && <button onClick={() => onRemove(p.id)} aria-label={L("Remove this payment", "امسح الدفعة دي")} className="flex items-center justify-center" style={{ width: 40, height: 44, marginInlineEnd: -10 }}><Trash2 size={16} color={t.textSoft} /></button>}</span></div>)}
      {paid?.total > 0 && Math.abs(liveZakat - due) >= 1 && <button onClick={onRecalc} className="w-full text-start active:opacity-60" style={{ padding: "11px 0", fontSize: 13.5, lineHeight: "20px", color: t.lux ? t.blue : t.ink }}>{L(`Your figures give ${money(liveZakat)} today. Use that instead of ${money(due)}`, `أرقامك النهارده بتطلع ${money(liveZakat)}. استخدمها بدل ${money(due)}`)}</button>}
      {!paid?.done && <>
        <div className="flex items-end gap-3" style={{ marginTop: 6 }}><div className="flex-1"><TextInput type="number" inputMode="decimal" value={amt} onChange={setAmt} placeholder={L("What you paid", "دفعت كام")} /></div>
          <button onClick={() => setAmt(String(remaining))} className="shrink-0 active:opacity-60" style={{ minHeight: 46, padding: "0 4px", fontSize: 14.5, color: t.blue }}>{L(`All ${money(remaining)}`, `كلها ${money(remaining)}`)}</button></div>
        <button disabled={!(parseFloat(amt) > 0)} onClick={() => { onRecord(Math.round(parseFloat(amt) * 100) / 100); setAmt(""); }} className="l-btn w-full" style={{ marginTop: 14, background: t.ink, color: "#fff", opacity: parseFloat(amt) > 0 ? 1 : 0.4 }}>{L("Record it", "سجّلها")}</button>
        <div style={{ marginTop: 9, fontSize: 13, lineHeight: "19px", color: t.textSoft }}>{L("All at once or in parts. Each one is saved as an expense too.", "مرة واحدة أو على دفعات. وكل دفعة بتتسجل مصروف كمان.")}</div></>}
    </div>
  );
  const started = paid && paid.total > 0;
  return (
    <div className="mt-3 pb-8">
      {started && (
        <Card className="mb-3">
          <div className="px-4 pt-3 pb-2 flex justify-between text-[13px]">
            <span style={{ color: t.textSoft }}>Due (fixed when you started paying)</span><span>{fmtNum(due)}</span>
          </div>
          {paid.payments.map((p) => (
            <div key={p.id} className="px-4 py-2 flex items-center justify-between text-[13px]" style={{ borderTop: `1px solid ${t.line}` }}>
              <span>{p.date ? fmtDateLong(p.date) : "Paid"}</span>
              <span className="flex items-center gap-2">{fmtNum(p.amount)}
                {p.id !== "legacy" && <button onClick={() => onRemove(p.id)} aria-label="Remove payment" className="p-1"><Trash2 size={14} color={t.textFaint} /></button>}</span>
            </div>
          ))}
          <div className="px-4 py-3 flex justify-between text-[14px] font-medium" style={{ borderTop: `1px solid ${t.line}` }}>
            <span>{paid.done ? "Paid in full" : "Left to pay"}</span><span>{fmtNum(remaining)} {cur}</span>
          </div>
          {Math.abs(liveZakat - due) >= 1 && (
            <button onClick={onRecalc} className="w-full px-4 pb-3 text-left text-[12px]" style={{ color: t.ink }}>
              Today's figures give {fmtNum(liveZakat)} . Use that as the amount due
            </button>
          )}
        </Card>
      )}
      {!paid?.done && (
        <>
          <div className="flex gap-2">
            <div className="flex-1"><TextInput type="number" inputMode="decimal" value={amt} onChange={setAmt} placeholder={`Amount (${fmtNum(remaining)} left)`} /></div>
            <button onClick={() => setAmt(String(remaining))} className="px-3 rounded-2xl text-[12px] font-medium" style={{ background: t.bgAlt, color: t.text }}>All</button>
          </div>
          <div className="mt-2">
            <PrimaryButton full disabled={!(parseFloat(amt) > 0)} onClick={() => { onRecord(Math.round(parseFloat(amt) * 100) / 100); setAmt(""); }}>
              <span className="inline-flex items-center gap-1.5"><Check size={15} /> Record a payment</span>
            </PrimaryButton>
          </div>
          <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>Pay it all at once or in parts. Each payment is saved as an expense under صدقة وزكاة.</div>
        </>
      )}
    </div>
  );
}

/* ---------- dashboard card ---------- */
export function ZakatCard({ state, fxRates, onOpen }) {
  const t = useTheme();
  const cfg = zakatConfig(state);
  const Z = zakatDate(cfg);
  const res = useMemo(() => (Z ? computeZakat(state, fxRates, cfg, Z.iso) : null), [state, fxRates]); // eslint-disable-line
  if (!Z || !res) return null;
  const days = daysBetween(todayISO(), Z.iso);
  if (days > 60) return null;
  const paid = paidInfo(cfg, Z.hijriYear);
  if (paid?.done) return null;
  const shown = paid?.total > 0 ? Math.max(0, paid.due - paid.total) : res.zakat;
  return (
    <div className="px-4 mt-3">
      <Card className="p-4" onClick={onOpen}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[12px]" style={{ color: t.textSoft }}><Moon size={13} color={t.gold} /> Zakat · {HIJRI_MONTHS[cfg.hijriMonth - 1]} {Z.hijriYear}</div>
          <ChevronRight size={15} color={t.textSoft} />
        </div>
        <div className="flex items-baseline justify-between mt-1">
          <Amount value={shown} size="lg" />
          <div className="text-[12px] font-medium" style={{ color: t.gold }}>{paid?.total > 0 ? "left to pay" : days > 0 ? `in ${days} days` : days === 0 ? "today" : "due"}</div>
        </div>
      </Card>
    </div>
  );
}

/* ---------- screen ---------- */
export default function ZakatScreen({ state, fxRates, onSaveConfig, onPay }) {
  const t = useTheme();
  const cur = state.meta.currency;
  const cfg = zakatConfig(state);
  const Z = zakatDate(cfg);
  const res = useMemo(() => (Z ? computeZakat(state, fxRates, cfg, Z.iso) : null), [state, fxRates]); // eslint-disable-line
  const save = (patch) => onSaveConfig({ ...cfg, ...patch });
  const [typing, setTyping] = useState(false); // a gold price of your own instead of today's
  const toggleIn = (key, id, included) => {
    const list = new Set(cfg[key] || []);
    for (const x of [id].flat()) if (included) list.delete(x); else list.add(x);
    save({ [key]: [...list] });
  };

  if (!Z) {
    return <Screen><div className="px-4 pt-6 text-[14px]" style={{ color: t.textSoft }}>This browser can't work out Hijri dates, so the zakat date isn't available.</div></Screen>;
  }
  const days = daysBetween(todayISO(), Z.iso);
  const by = (g) => res.lines.filter((l) => l.group === g);
  const sum = (g) => by(g).filter((l) => l.included).reduce((s, l) => s + l.amount, 0);
  const paid = paidInfo(cfg, Z.hijriYear);
  const due = paid && paid.total > 0 ? paid.due : res.zakat;      // fixed once you start paying
  const remaining = Math.max(0, Math.round((due - (paid?.total || 0)) * 100) / 100);
  const savePaid = (p) => save({ paid: { ...cfg.paid, [Z.hijriYear]: p } });
  const recordPayment = (amount) => {
    if (!(amount > 0)) return;
    const payments = [...(paid?.payments || []), { id: uid(), amount, date: todayISO() }];
    const total = payments.reduce((s, x) => s + x.amount, 0);
    savePaid({ due, payments, done: total >= due - 0.5 });
    onPay(amount, Z.hijriYear);
  };
  const removePayment = (pid) => {
    const payments = (paid?.payments || []).filter((x) => x.id !== pid);
    const total = payments.reduce((s, x) => s + x.amount, 0);
    if (!payments.length) { const p = { ...cfg.paid }; delete p[Z.hijriYear]; save({ paid: p }); }
    else savePaid({ due, payments, done: total >= due - 0.5 });
  };
  const recurring = state.recurringPayments;
  const gold = zakatGold(state, cfg, Z.iso), knows = Number(state.meta.extras?.goldAuto?.p24) > 0;

  const Section = ({ title, group, children, empty }) => {
    const rows = by(group);
    if (!rows.length && !empty) return null;
    return (
      <>
        <SectionTitle right={<span className="text-[12px]" style={{ color: t.textSoft }}>{fmtNum(sum(group))}</span>}>{title}</SectionTitle>
        <div className="px-4"><Card>
          {rows.length === 0 && empty}
          {children}
        </Card></div>
      </>
    );
  };

  const setRole = (rid, patch) => {
    const roles = { ...(cfg.recurringRoles || {}) };
    const next = { ...(roles[rid] || {}), ...patch };
    if (!next.role) delete roles[rid]; else roles[rid] = next;
    save({ recurringRoles: roles });
  };

  const part = paid?.total > 0 && !paid.done, on = fmtDate(Z.iso, { day: "numeric", month: "long" });
  const band = { look: "iris", seal: "moon", name: L("Zakat", "الزكاة"), amount: part ? remaining : paid?.done ? paid.total : res.zakat,
      sub: paid?.done ? L(`${cur}, paid in full`, `${cur}، اتدفعت كلها`) : part ? L(`${cur} left, ${money(paid.total)} paid`, `${cur} باقي، اتدفع ${money(paid.total)}`)
        : L(`${cur}, 2.5% of ${money(Math.max(0, res.base))}${res.stocks ? ` and ${fmtNum(res.stocks)} on stocks` : ""}`, `\u2068${cur}\u2069، 2.5% من ${money(Math.max(0, res.base))}${res.stocks ? ` و${fmtNum(res.stocks)} على الأسهم` : ""}`),
      foot: paid?.done ? null : <>{days > 0 && days <= 60 && <Moons from={todayISO()} to={Z.iso} color="var(--c-ink)" />}
        <Two look="iris" start={L(`Due ${on}, ${hijri({ d: cfg.hijriDay || 1, m: cfg.hijriMonth })}`, `ميعادها ${on}، ${hijri({ d: cfg.hijriDay || 1, m: cfg.hijriMonth })}`)} end={days > 1 ? L(`${days} days left`, `فاضل ${days} يوم`) : days === 1 ? L("1 day left", "فاضل يوم") : days === 0 ? L("Due today", "مستحقة النهارده") : L("Past due", "عدّى ميعادها")} /></> };
  // what a bill counts as: a savings circle, a loan, or nothing
  const RoleBox = ({ id }) => {
    const r = recurring.find((x) => x.id === id), role = cfg.recurringRoles?.[id] || {}, outs = payoutsOf(state, id), line = res.lines.find((l) => l.id === id), cover = res.lines.find((l) => l.id === `${id}:cov`), box = { background: t.bgAlt, color: t.text, border: `1px solid ${t.line}`, height: 46, fontSize: 15 };
    const lab = (s) => <div style={{ fontSize: 13, color: t.textSoft, margin: "14px 0 6px" }}>{s}</div>;
    return <div data-no-tr className="pb-2"><Pills value={role.role || ""} onChange={(v) => setRole(id, { role: v || null })} options={[{ id: "", label: L("Not counted", "مش محسوبة") }, { id: "jamiya", label: L("Savings circle", "جمعية") }, { id: "loan", label: L("Loan", "قرض") }]} />
      {role.role === "jamiya" && <>{lab(L("When you get the payout", "هتقبضها إمتى"))}{outs.length ? <div style={{ fontSize: 15, lineHeight: "24px" }}>{outs.map((p) => <div key={p.id}>{L(`${fmtNum(p.amount)} on ${fmtDateLong(p.date)}`, `${fmtNum(p.amount)} يوم ${fmtDate(p.date, { day: "numeric", month: "long", year: "numeric" })}`)}</div>)}<div style={{ fontSize: 13, color: t.textSoft }}>{L("Change it from the bill itself.", "بتتغيّر من الفاتورة نفسها.")}</div></div>
        : <input type="date" value={role.payout || ""} onChange={(e) => setRole(id, { payout: e.target.value || null })} className="w-full px-3 rounded-xl outline-none" style={box} />}
        {lab(L("Already received from it", "قبضت منها كام لحد دلوقتي"))}<NumField key={`r${id}${role.received}`} value={role.received} placeholder="0" onCommit={(v) => setRole(id, { received: v })} />
        {lab(L("Saving it to pay", "شايلها عشان تدفع"))}<select value={role.covers || ""} onChange={(e) => setRole(id, { covers: e.target.value || null })} className="w-full px-3 rounded-xl outline-none" style={box}><option value="">{L("Nothing in particular", "مش لحاجة معينة")}</option>{recurring.filter((x) => x.id !== id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        {cover && <div style={{ fontSize: 13, color: t.textSoft, marginTop: 8 }}>{L(`${fmtNum(Math.abs(cover.amount))} of it is taken off for ${cover.label}`, `بيتخصم منها ${fmtNum(Math.abs(cover.amount))} عشان ${cover.label}`)}</div>}</>}
      {line && <div className="flex justify-between" style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${t.line}`, fontSize: 15 }}><span>{line.amount < 0 ? L("Taken off", "بيتخصم") : L("Counts for you", "بيتحسب ليك")}</span><span style={{ fontWeight: 500 }}>{money(Math.abs(line.amount))}</span></div>}
      {r && line?.status?.needsEnd && <div style={{ fontSize: 13, color: t.red, marginTop: 8 }}>{L("Set its end date in Bills first.", "حدد نهايتها من الفواتير الأول.")}</div>}</div>;
  };
  if (t.lux) return <ZakatPlace state={state} cfg={cfg} res={res} band={band} gold={gold} save={save} toggleIn={toggleIn} paid={paid} RoleBox={RoleBox}
    pay={{ box: <PaymentsBox paid={paid} due={due} remaining={remaining} liveZakat={res.zakat} cur={cur} onRecord={recordPayment} onRemove={removePayment} onRecalc={() => savePaid({ ...paid, due: res.zakat, done: paid.total >= res.zakat - 0.5 })} /> }} />;
  return (
    <Screen band={band}>
      {!t.lux && <>
      <div className="l-head px-4 pt-6">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Zakat</div>
      </div>

      {/* hero */}
      <div className="px-4 mt-3">
        <div className="rounded-3xl p-5" style={{ background: t.hero, color: t.heroText }}>
          <div className="text-[12px] opacity-80">1 {HIJRI_MONTHS[cfg.hijriMonth - 1]} {Z.hijriYear} · {fmtDateLong(Z.iso)}</div>
          <div className="mt-1" style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 44, lineHeight: 1.1 }}><CountUp value={res.zakat} /> <span className="text-[14px] opacity-80">{cur}</span></div>
          <div className="text-[12px] opacity-80 mt-0.5">
            2.5% of {fmtNum(Math.max(0, res.base))}{res.stocks ? ` + ${fmtNum(res.stocks)} on stocks` : ""}
          </div>
          <div className="mt-3 text-[12px] font-medium">
            {paid?.done ? `Paid in full · ${fmtNum(paid.total)}` : paid?.total > 0 ? `Paid ${fmtNum(paid.total)} · ${fmtNum(remaining)} left` : days > 0 ? `${days} days to go. Figures update until then` : days === 0 ? "Due today" : "Due, not marked paid yet"}
          </div>
        </div>
      </div>
      </>}

      {/* gold price: the app knows it; typing another stays possible */}
      <SectionTitle right={(gold.typed ? knows : gold.p24 > 0) && !typing && <button data-no-tr onClick={() => (gold.typed ? save({ goldPrice24: null, goldPriceDate: null }) : setTyping(true))} className="text-[13px] active:opacity-60" style={{ color: t.lux ? t.blue : t.ink, minHeight: 32 }}>
        {gold.typed ? L("Use today’s price", "استخدم سعر النهارده") : L("Type another", "اكتب سعر تاني")}</button>}>Gold price on the day</SectionTitle>
      <div className="px-4"><Card className="p-4">
        {!gold.typed && gold.p24 > 0 && !typing ? (
          <div data-no-tr>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold">{L("24k, per gram", "عيار ٢٤، للجرام")}</span>
              <span className="text-[20px]" style={{ lineHeight: "28px" }}><bdi dir="ltr">{fmtNum(gold.p24)}<span className="text-[12px]" style={{ color: t.textSoft }}> {cur}</span></bdi></span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[13.5px]" style={{ color: t.green }}><Check size={15} className="shrink-0" />
              {gold.date === todayISO() ? L("Filled in by itself, today’s price", "اتكتب لوحده، سعر النهارده") : L(`Filled in by itself, the price on ${fmtDate(gold.date)}`, `اتكتب لوحده، سعر يوم ${fmtDate(gold.date)}`)}</div>
          </div>
        ) : (<>
          <FieldLabel>24k, per gram ({cur})</FieldLabel>
          <NumField key={`g${cfg.goldPrice24}`} value={gold.typed ? gold.p24 : null} placeholder={gold.p24 > 0 ? fmtNum(gold.p24) : "e.g. 6743"}
            autoFocus={typing} onCommit={(v) => { setTyping(false); if (v || gold.typed) save({ goldPrice24: v, goldPriceDate: v ? todayISO() : null }); }} />
          <div className="mt-1.5 text-[11px]" style={{ color: res.goldMissing ? t.red : t.textFaint }}>
            {res.goldMissing ? "Type the price to value your gold by weight." :
              gold.p24 > 0 && plain(t, `21k ${fmtNum(gold.p24 * 21 / 24)} · 18k ${fmtNum(gold.p24 * 18 / 24)}${gold.typed && gold.date ? ` · entered ${fmtDateLong(gold.date)}` : ""}`)}
          </div>
        </>)}
      </Card></div>

      <Section title="Banks & cash" group="cash">
        {by("cash").map((l, i, a) => (
          <LineRow key={l.id} label={l.label} sub={l.sub} amount={l.amount} last={i === a.length - 1}
            toggle={<Toggle on={l.included} onChange={(on) => toggleIn("accountsExcluded", l.id, on)} />} />
        ))}
      </Section>

      <Section title="Gold" group="gold">
        {by("gold").map((l, i, a) => (
          <LineRow key={l.id} label={l.label} sub={l.sub} amount={l.amount} last={i === a.length - 1}
            toggle={<Toggle on={l.included} onChange={(on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "gold" : "skip" } })} />} />
        ))}
      </Section>

      {by("assets").length > 0 && (
        <>
          <SectionTitle right={<span className="text-[12px]" style={{ color: t.textSoft }}>{fmtNum(sum("assets"))}</span>}>Assets for sale</SectionTitle>
          <div className="px-4"><Card>
            {by("assets").map((l, i, a) => (
              <LineRow key={l.id} label={l.label} sub={l.included ? "For sale, counted at this value" : "For your own use, not counted"} amount={l.included ? l.amount : 0} last={i === a.length - 1}
                toggle={<Toggle on={l.included} onChange={(on) => save({ assetModes: { ...cfg.assetModes, [l.id]: on ? "forSale" : "skip" } })} />}>
                {l.included && (
                  <div className="mt-2">
                    <NumField key={`a${l.id}${cfg.assetValues[l.id]}`} value={cfg.assetValues[l.id] ?? l.amount} placeholder="Value"
                      onCommit={(v) => save({ assetValues: { ...cfg.assetValues, [l.id]: v } })} />
                    <div className="mt-1 text-[11px]" style={{ color: t.textFaint }}>What a buyer would pay you on the day.</div>
                  </div>
                )}
              </LineRow>
            ))}
          </Card></div>
          <div className="px-5 mt-1.5 text-[11px]" style={{ color: t.textFaint }}>Only switch on what you bought to sell. Your home, car and rented-out property stay off.</div>
        </>
      )}

      <Section title="Money owed to you" group="owed">
        {by("owed").map((l, i, a) => (
          <LineRow key={l.id} label={l.label} sub={l.sub} amount={l.amount} last={i === a.length - 1}
            toggle={<Toggle on={l.included} onChange={(on) => toggleIn("debtsExcluded", l.id, on)} />} />
        ))}
      </Section>

      {/* jamʿiyat & loans */}
      <SectionTitle right={<span className="text-[12px]" style={{ color: t.textSoft }}>{fmtNum(sum("jamiya"))}</span>}>Jamʿiyat & loans</SectionTitle>
      <div className="px-4"><Card>
        {recurring.filter((r) => r.active !== false).map((r, i, a) => {
          const role = cfg.recurringRoles?.[r.id] || {};
          const line = res.lines.find((l) => l.id === r.id);
          const cover = res.lines.find((l) => l.id === `${r.id}:cov`);
          return (
            <div key={r.id} className="px-4 py-3" style={{ borderBottom: i === a.length - 1 ? "none" : `1px solid ${t.line}` }}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-medium truncate">{r.name}</div>
                  <div className="text-[12px]" style={{ color: t.textSoft }}>{fmtNum(r.amount)}{dot(t)}{FREQUENCIES.find((x) => x.id === r.frequency)?.label.toLowerCase()}{r.endDate ? `${dot(t)}until ${fmtDateLong(r.endDate)}` : ""}</div>
                </div>
                {line && <Amount value={Math.abs(line.amount)} size="sm" tone={line.amount < 0 ? "neg" : undefined} prefix={line.amount < 0 ? "-" : ""} />}
              </div>
              <div className="mt-2"><Pills value={role.role || ""} onChange={(v) => setRole(r.id, { role: v || null })}
                options={[{ id: "", label: "Not counted" }, { id: "jamiya", label: "Jamʿiya" }, { id: "loan", label: "Loan" }]} /></div>
              {line && <div className="mt-1.5 text-[11px]" style={{ color: line.sub?.startsWith("Set") || line.sub?.includes("set its") ? t.red : t.textSoft }}>{plain(t, line.sub)}</div>}
              {role.role === "jamiya" && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[11px] mb-1" style={{ color: t.textSoft }}>Payout date</div>
                    {payoutsOf(state, r.id).length ? <div className="py-2.5 text-[13px]">{payoutsOf(state, r.id).map((p) => fmtDateLong(p.date)).join(" · ")}</div>
                      : <input type="date" value={role.payout || ""} onChange={(e) => setRole(r.id, { payout: e.target.value || null })}
                        className="w-full px-3 py-2.5 rounded-xl text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />}
                  </div>
                  <div>
                    <div className="text-[11px] mb-1" style={{ color: t.textSoft }}>Already received</div>
                    <NumField key={`r${r.id}${role.received}`} value={role.received} placeholder="0" onCommit={(v) => setRole(r.id, { received: v })} />
                  </div>
                  <div className="col-span-2">
                    <div className="text-[11px] mb-1" style={{ color: t.textSoft }}>Saving it to pay</div>
                    <select value={role.covers || ""} onChange={(e) => setRole(r.id, { covers: e.target.value || null })}
                      className="w-full px-3 py-2.5 rounded-xl text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }}>
                      <option value="">Nothing in particular</option>
                      {recurring.filter((x) => x.id !== r.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select>
                    {cover && <div className="mt-1.5 text-[11px]" style={{ color: t.textSoft }}>{cover.label}: −{fmtNum(Math.abs(cover.amount))}{dot(t)}{plain(t, cover.sub)}</div>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </Card></div>
      <div className="px-5 mt-1.5 text-[11px]" style={{ color: t.textFaint }}>
        Jamʿiya: before payout, what you've paid in is money owed to you; after payout, what's left to pay is deducted. Loan: unpaid installments left are deducted.
      </div>

      <Section title="Deducted" group="deduct">
        {by("deduct").map((l, i, a) => (
          <LineRow key={l.id} label={l.label} sub={l.sub} amount={l.amount} last={i === a.length - 1}
            toggle={l.kind === "account"
              ? <Toggle on={l.included} onChange={(on) => toggleIn("accountsExcluded", l.id, on)} />
              : l.kind === "debt" ? <Toggle on={l.included} onChange={(on) => toggleIn("debtsExcluded", l.id, on)} /> : null} />
        ))}
      </Section>

      {/* stocks */}
      <SectionTitle>Stocks</SectionTitle>
      <div className="px-4"><Card className="p-4">
        <FieldLabel>Zakat on your stocks ({cur})</FieldLabel>
        <NumField key={`s${cfg.stocksZakat}`} value={cfg.stocksZakat || ""} placeholder="e.g. 749.41" onCommit={(v) => save({ stocksZakat: v || 0 })} />
        <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>The total from Borsa Halal for your shares on the day. It's added to your zakat as is.</div>
      </Card></div>

      {/* extras */}
      <SectionTitle right={<button onClick={() => save({ extras: [...(cfg.extras || []), { id: uid(), label: "", amount: 0 }] })} className="flex items-center gap-1 text-[12px] font-medium" style={{ color: t.ink }}><Plus size={13} /> Add</button>}>
        Other
      </SectionTitle>
      <div className="px-4"><Card className={(cfg.extras || []).length ? "" : "p-4"}>
        {(cfg.extras || []).length === 0 && <div className="text-[12px]" style={{ color: t.textSoft }}>Anything else to add (e.g. a savings fund) or take off (a minus amount).</div>}
        {(cfg.extras || []).map((e, i, a) => (
          <div key={e.id} className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: i === a.length - 1 ? "none" : `1px solid ${t.line}` }}>
            <input defaultValue={e.label} placeholder="What" onBlur={(ev) => save({ extras: cfg.extras.map((x) => (x.id === e.id ? { ...x, label: ev.target.value } : x)) })}
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
            <input type="number" inputMode="decimal" defaultValue={e.amount || ""} placeholder="Amount" onBlur={(ev) => save({ extras: cfg.extras.map((x) => (x.id === e.id ? { ...x, amount: parseFloat(ev.target.value) || 0 } : x)) })}
              className="w-28 px-3 py-2.5 rounded-xl text-[13px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
            <button onClick={() => save({ extras: cfg.extras.filter((x) => x.id !== e.id) })} className="p-1.5"><Trash2 size={15} color={t.textFaint} /></button>
          </div>
        ))}
      </Card></div>

      {/* total */}
      <div className="px-4 mt-6">
        <Card className="p-4">
          <div className="flex justify-between text-[13px]"><span style={{ color: t.textSoft }}>Counted</span><span>{fmtNum(res.base)}</span></div>
          <div className="flex justify-between text-[13px] mt-1"><span style={{ color: t.textSoft }}>2.5%</span><span>{fmtNum(Math.max(0, res.base) * 0.025)}</span></div>
          {res.stocks > 0 && <div className="flex justify-between text-[13px] mt-1"><span style={{ color: t.textSoft }}>Stocks</span><span>{fmtNum(res.stocks)}</span></div>}
          <div className="flex justify-between text-[16px] font-medium mt-2 pt-2" style={{ borderTop: `1px solid ${t.line}` }}><span>Zakat</span><span>{fmtNum(res.zakat)} {cur}</span></div>
        </Card>
        <PaymentsBox paid={paid} due={due} remaining={remaining} liveZakat={res.zakat} cur={cur}
          onRecord={recordPayment} onRemove={removePayment}
          onRecalc={() => savePaid({ ...paid, due: res.zakat, done: paid.total >= res.zakat - 0.5 })} />
      </div>
    </Screen>
  );
}
