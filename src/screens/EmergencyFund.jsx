import { useState, useMemo, useEffect } from "react";
import {
  ShieldCheck, Settings as SettingsIcon, Plus, ArrowDownLeft, ArrowUpRight, ChevronRight, Briefcase, Trash2, Check,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FREQUENCIES } from "../lib/constants";
import { fmtNum, fmtDate, fmtDateLong, uid } from "../lib/utils";
import {
  emergencyConfig, isEmergencyConfigured, fundAccounts, fundGoal, fundMovements, fundEta,
  fundCoverageMonths, jobLossRunway, accountBalanceMain,
} from "../lib/emergency";
import { safetyPot, tr } from "../lib/pots";
import { L } from "../lib/i18n";
import { Bar, Two, money } from "../components/Wallet";
import { IconBtn, dot, plain } from "../components/Ledger";
import { Screen, SectionTitle, Card, Row, Amount, ProgressBar, IconBadge, EmptyState, FieldLabel, TextInput, PrimaryButton, LiquidGlass } from "../components/ui";

const fmtMonths = (m) => (m == null ? "—" : m >= 10 ? String(Math.round(m)) : String(Math.round(m * 10) / 10));

/* ---------- multi-select pills (the shared SelectPills is single-select) ---------- */
function MultiPills({ options, values, onToggle, getLabel, getSub }) {
  const t = useTheme();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = values.includes(opt.id);
        return (
          <button key={opt.id} onClick={() => onToggle(opt.id)} className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium active:opacity-70 text-left"
            style={{ background: active ? t.ink : t.bgAlt, color: active ? t.bg : t.text, border: `1px solid ${active ? t.ink : t.line}` }}>
            {active && <Check size={13} />}
            <span>{getLabel(opt)}</span>
            {getSub && <span className="text-[11px] opacity-70">{getSub(opt)}</span>}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ on, onChange }) {
  const t = useTheme();
  return (
    <button onClick={() => onChange(!on)} className="relative rounded-full shrink-0" style={{ width: 42, height: 24, background: on ? (t.lux ? t.ink : t.green) : t.lux ? t.lineStrong : t.lineStrong, transition: "background .2s" }}>
      <span className="absolute rounded-full" style={{ top: 3, left: on ? 21 : 3, width: 18, height: 18, background: "#fff", transition: "left .2s" }} />
    </button>
  );
}

/* =========================================================================
   SETUP FORM — which accounts make up the fund, target, monthly plan,
   and the lean monthly cost used for "covers N months".
   ========================================================================= */
export function EmergencyFundSetupForm({ state, onSave }) {
  const cfg = emergencyConfig(state);
  const [accountIds, setAccountIds] = useState(cfg.accountIds);
  const [target, setTarget] = useState(cfg.target ? String(cfg.target) : "");
  const [monthly, setMonthly] = useState(cfg.monthlyContribution ? String(cfg.monthlyContribution) : "");
  const [essential, setEssential] = useState(cfg.essentialMonthly ? String(cfg.essentialMonthly) : "");
  const t = useTheme();
  const active = state.accounts.filter((a) => a.status === "active" && a.type !== "credit");
  const toggle = (id) => setAccountIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const pot = safetyPot(state);
  const canSave = !!pot?.byParts || ((accountIds.length > 0 || !!pot) && parseFloat(target) > 0);
  return (
    <div>
      {pot && <div className="text-[13px] mb-5" style={{ color: t.textSoft }} data-no-tr>{pot.byParts ? L(`The fund is your “${tr(pot.name)}” pot, and its target is what the targets of its parts add up to. Change both from the Pots page.`, `الصندوق هو «${tr(pot.name)}» في صفحة الصناديق، وهدفه مجموع أهداف أجزائه. غيّرهم من هناك.`)
        : L(`The fund is your “${tr(pot.name)}” pot. Change what’s in it from the Pots page.`, `الصندوق هو «${tr(pot.name)}» في صفحة الصناديق. غيّر اللي فيه من هناك.`)}</div>}
      {!pot && <><FieldLabel>Accounts that hold the fund</FieldLabel>
      <MultiPills options={active} values={accountIds} onToggle={toggle} getLabel={(a) => a.name} getSub={(a) => (a.currency && a.currency !== state.meta.currency ? a.currency : null)} />
      <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>
        e.g. the cash you keep at home + the savings account you can withdraw from anytime. No account for it yet? Add it from Accounts first.
      </div></>}
      {!pot?.byParts && <div className="mt-5"><FieldLabel>Target ({state.meta.currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" value={target} onChange={setTarget} placeholder="250000" /></div>}
      <div className="mt-5"><FieldLabel>Planned monthly top-up ({state.meta.currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" value={monthly} onChange={setMonthly} placeholder="30000" /></div>
      <div className="mt-5"><FieldLabel>Essential monthly cost, on a lean budget ({state.meta.currency})</FieldLabel>
        <TextInput type="number" inputMode="decimal" value={essential} onChange={setEssential} placeholder="77000" />
        <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>
          Rent, food, bills: what you'd still spend if you cut everything optional. Used for "covers N months".
        </div>
      </div>
      <div className="mt-6">
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          ...cfg,
          accountIds,
          target: parseFloat(target) || 0,
          monthlyContribution: parseFloat(monthly) || 0,
          essentialMonthly: parseFloat(essential) || 0,
        })}>Save</PrimaryButton>
      </div>
    </div>
  );
}

/* =========================================================================
   DASHBOARD CARD
   ========================================================================= */
export function EmergencyFundCard({ state, fxRates, onOpen }) {
  const t = useTheme();
  if (!isEmergencyConfigured(state)) {
    return (
      <div className="px-4 mt-3">
        <Card className="p-4 flex items-center justify-between" onClick={onOpen}>
          <div className="flex items-center gap-3">
            <IconBadge bg={t.blueSoft}><ShieldCheck size={16} color={t.blue} /></IconBadge>
            <div>
              <div className="text-[14px] font-medium">Set up your emergency fund</div>
              <div className="text-[12px]" style={{ color: t.textSoft }}>Track it and see how long you'd last if income stopped</div>
            </div>
          </div>
          <ChevronRight size={16} color={t.textSoft} />
        </Card>
      </div>
    );
  }
  const cfg = emergencyConfig(state);
  const { have: bal, target, pct: part } = fundGoal(state, fxRates, cfg), pct = part * 100;
  const cover = fundCoverageMonths(bal, cfg);
  return (
    <div className="px-4 mt-3">
      <Card className="p-4" onClick={onOpen}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[12px]" style={{ color: t.textSoft }}><ShieldCheck size={13} color={t.blue} /> Emergency fund</div>
          <ChevronRight size={15} color={t.textSoft} />
        </div>
        <div className="flex items-baseline justify-between mt-1">
          <div><Amount value={bal} size="lg" /> <span className="text-[12px]" style={{ color: t.textSoft }}>/ {fmtNum(target)}</span></div>
          {cover != null && <div className="text-[12px] font-medium" style={{ color: t.blue }}>≈ {fmtMonths(cover)} months</div>}
        </div>
        <div className="mt-2"><ProgressBar pct={pct} color={t.blue} /></div>
        <div className="flex items-center justify-between mt-1.5 text-[11px]" style={{ color: t.textSoft }}>
          <span>{Math.round(pct)}% of target</span>
          {cover != null && <span>of essential spending</span>}
        </div>
      </Card>
    </div>
  );
}

/* =========================================================================
   SCREEN
   ========================================================================= */
export default function EmergencyFundScreen({ state, fxRates, onEditSetup, onAddMoney, onSaveConfig, onOpenTx }) {
  const t = useTheme();
  const cur = state.meta.currency;
  const cfg = emergencyConfig(state);
  const configured = isEmergencyConfigured(state);

  const { have: bal, target, pct: part, left } = fundGoal(state, fxRates, cfg), pct = part * 100;
  const eta = fundEta(left, cfg);
  const cover = fundCoverageMonths(bal, cfg);
  const accounts = fundAccounts(state, cfg);
  const pot = useMemo(() => safetyPot(state, fxRates), [state, fxRates]); // the fund as a pot: its own amount, not the whole account
  const moves = useMemo(() => fundMovements(state, fxRates, cfg, 12), [state, fxRates]); // eslint-disable-line
  const runway = useMemo(() => jobLossRunway(state, fxRates, cfg), [state, fxRates]); // eslint-disable-line

  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceAmount, setNewSourceAmount] = useState("");
  const [essentialDraft, setEssentialDraft] = useState(cfg.essentialMonthly ? String(cfg.essentialMonthly) : "");
  // keep the inline field in step when the setup sheet changes the value
  useEffect(() => { setEssentialDraft(cfg.essentialMonthly ? String(cfg.essentialMonthly) : ""); }, [cfg.essentialMonthly]);

  const save = (patch) => onSaveConfig({ ...cfg, ...patch });
  const toggleIn = (key, id) => save({ [key]: cfg[key].includes(id) ? cfg[key].filter((x) => x !== id) : [...cfg[key], id] });

  const activeRecurring = state.recurringPayments.filter((r) => r.active);
  const freqLabel = (f) => FREQUENCIES.find((x) => x.id === f)?.label || f;

  if (!configured) {
    return (
      <Screen>
        <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Emergency fund</div>
        <EmptyState icon={<ShieldCheck size={34} strokeWidth={1.3} />} title="No emergency fund yet"
          subtitle="Pick the accounts that hold it (cash at home, a savings account), set a target, and see how many months it covers."
          actionLabel="Set it up" onAction={onEditSetup} />
      </Screen>
    );
  }

  return (
    <Screen band={{ look: "blue", seal: "rosette", name: L("Emergency fund", "محفظة الطوارئ"), amount: bal, sub: target > 0 ? L(`${cur} of ${money(target)}`, `${cur} من ${money(target)}`) : cur,
      right: <IconBtn label={L("Fund settings", "إعدادات المحفظة")} onClick={onEditSetup}><SettingsIcon size={21} /></IconBtn>,
      foot: target > 0 ? <><Bar look="blue" h={6} parts={[[Math.min(100, pct), "#16305C"]]} /><Two look="blue" start={`${Math.round(pct)}%`} end={eta.done ? L("Target reached", "وصلت للهدف") : L(`${money(left)} to go`, `باقي ${money(left)}`)} />
        {(cover != null || eta.date) && <div style={{ marginTop: 10 }}>{cover != null ? L(`Covers ${fmtMonths(cover)} months at ${fmtNum(cfg.essentialMonthly)} a month`, `تكفي ${fmtMonths(cover)} شهور بـ ${fmtNum(cfg.essentialMonthly)} في الشهر`) : L(`At ${fmtNum(cfg.monthlyContribution)} a month it’s full by ${fmtDate(eta.date, { month: "long", year: "numeric" })}`, `بـ ${fmtNum(cfg.monthlyContribution)} في الشهر تكمل ${fmtDate(eta.date, { month: "long", year: "numeric" })}`)}</div>}</> : null }}>
      {!t.lux && <>
      <div className="l-head px-4 pt-6 flex items-center justify-between">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Emergency fund</div>
        <button onClick={onEditSetup} className="l-round p-2.5 rounded-full active:opacity-60" style={{ background: t.card, border: `1px solid ${t.line}` }}>
          <SettingsIcon size={17} color={t.text} />
        </button>
      </div>

      {/* HERO */}
      <div className="px-4 mt-4">
        <div className="rounded-3xl px-5 py-6" style={{ background: t.hero, color: t.heroText }}>
          <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
          <div className="text-[12px] tracking-wide opacity-70">In the fund</div>
          <div className="mt-1 flex items-baseline gap-x-2 flex-wrap">
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 34, fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>{fmtNum(bal)}</span>
            <span className="text-[14px] opacity-70">/ {fmtNum(target)} {cur}</span>
          </div>
          </div>
          <LiquidGlass pct={pct / 100} width={96} height={124} top={cover != null ? (cover >= 10 ? Math.round(cover) : cover.toFixed(1)) : `${Math.round(pct)}%`} bottom={cover != null ? "months" : "of target"}
            color="#F2C46B" color2={t.gold} glass="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.3)" ink={t.heroText} />
          </div>
          <div className="flex items-center justify-between mt-2 text-[12px] opacity-80">
            <span>{Math.round(pct)}% of target</span>
            <span>{eta.done ? "Target reached ✓" : eta.date ? `Target by ${fmtDate(eta.date, { month: "short", year: "numeric" })} at ${fmtNum(cfg.monthlyContribution)}/mo` : "Set a monthly top-up to see when"}</span>
          </div>
          {cover != null && (
            <div className="mt-3 text-[13px]">Covers <b>{fmtMonths(cover)} months</b> of essential spending ({fmtNum(cfg.essentialMonthly)}/mo)</div>
          )}
        </div>
      </div>
      </>}

      <div className={t.lux ? "px-4 mt-5" : "px-4 mt-3"}>
        <PrimaryButton full onClick={() => onAddMoney(accounts[0]?.id)}><Plus size={16} /> Add money to the fund</PrimaryButton>
      </div>

      {/* ACCOUNTS */}
      <SectionTitle>Held in</SectionTitle>
      <div className="px-4">
        <Card>
          {pot && pot.items.map((it, i) => (
            <Row key={it.key} noBorder={i === pot.items.length - 1}
              left={<div className="text-[14px] font-medium"><bdi>{tr(it.name)}</bdi></div>}
              right={<div className="text-right">
                <Amount value={it.main} size="sm" />
                {it.target > 0 && <div className="text-[10px]" style={{ color: t.textFaint }}>{L(`of ${fmtNum(it.target)} ${it.currency}`, `من ${fmtNum(it.target)} ${it.currency}`)}</div>}
              </div>} />
          ))}
          {!pot && accounts.map((a, i) => (
            <Row key={a.id} noBorder={i === accounts.length - 1}
              left={<div className="text-[14px] font-medium">{a.name}</div>}
              right={<div className="text-right">
                <Amount value={accountBalanceMain(state, a.id, fxRates)} size="sm" />
                {a.currency && a.currency !== cur && <div className="text-[10px]" style={{ color: t.textFaint }}>converted from {a.currency}</div>}
              </div>} />
          ))}
        </Card>
      </div>

      {/* JOB-LOSS RUNWAY */}
      <SectionTitle>If my income stopped</SectionTitle>
      <div className="px-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <IconBadge bg={t.goldSoft} size={40}><Briefcase size={18} color={t.gold} /></IconBadge>
            <div>
              <div className="text-[12px]" style={{ color: t.textSoft }}>Money would last</div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 500 }}>
                {runway.noCost ? "—" : runway.capped ? "5+ years" : `${fmtMonths(runway.months)} months`}
              </div>
            </div>
          </div>
          {!runway.capped && runway.runsOutDate && (
            <div className="mt-2 text-[12px]" style={{ color: t.textSoft }}>Runs out around {fmtDateLong(runway.runsOutDate)}</div>
          )}
          {runway.noCost ? (
            <div className="mt-1 text-[12.5px] font-medium" style={{ color: t.gold }} data-no-tr>{L("Type your monthly cost below to see how long it lasts.", "اكتب تكلفة الشهر تحت علشان تعرف تكفي قد إيه.")}</div>
          ) : (
          <div className="mt-1 text-[12px]" style={{ color: t.textSoft }}>
            {fmtNum(runway.resources)} {cur}{plain(t, " available · about ")}{fmtNum(runway.avgMonthlyBurn)} {cur}/mo going out
          </div>
          )}

          <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${t.line}` }}>
            <FieldLabel>Essential monthly cost ({cur})</FieldLabel>
            <div className="flex gap-2">
              <div className="flex-1"><TextInput type="number" inputMode="decimal" value={essentialDraft} onChange={setEssentialDraft} placeholder="77000" /></div>
              <button onClick={() => save({ essentialMonthly: parseFloat(essentialDraft) || 0 })} disabled={String(cfg.essentialMonthly || "") === essentialDraft}
                className="px-4 rounded-xl text-[13px] font-medium" style={{ background: t.ink, color: t.bg, opacity: String(cfg.essentialMonthly || "") === essentialDraft ? 0.4 : 1 }}>Update</button>
            </div>
          </div>

          <div className="mt-5">
            <FieldLabel>Commitments I'd keep paying</FieldLabel>
            {activeRecurring.length === 0 ? (
              <div className="text-[12px]" style={{ color: t.textFaint }}>No recurring payments yet.</div>
            ) : (
              <MultiPills options={activeRecurring} values={cfg.recurringIds} onToggle={(id) => toggleIn("recurringIds", id)}
                getLabel={(r) => r.name} getSub={(r) => `${fmtNum(r.amount)}${dot(t)}${freqLabel(r.frequency)}`} />
            )}
            <div className="mt-1.5 text-[11px]" style={{ color: t.textFaint }}>Counted in the exact months they fall due, until their end date. If rent and allowances are already in the essential cost, don't pick them here too.</div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium">Count my other accounts</div>
              <div className="text-[11px]" style={{ color: t.textFaint }}>Every other bank/cash balance, minus credit cards</div>
            </div>
            <Toggle on={!!cfg.includeOtherCash} onChange={(v) => save({ includeOtherCash: v })} />
          </div>

          {(state.assets || []).length > 0 && (
            <div className="mt-5">
              <FieldLabel>Assets I'd sell if needed</FieldLabel>
              <MultiPills options={state.assets} values={cfg.assetIds} onToggle={(id) => toggleIn("assetIds", id)}
                getLabel={(a) => a.name} getSub={(a) => fmtNum(a.currentValue)} />
            </div>
          )}

          <div className="mt-5">
            <FieldLabel>Other money I'd receive</FieldLabel>
            {(cfg.extraSources || []).map((x) => (
              <div key={x.id} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${t.line}` }}>
                <span className="text-[13px]">{x.name}</span>
                <div className="flex items-center gap-3">
                  <Amount value={Number(x.amount)} size="sm" />
                  <button onClick={() => save({ extraSources: cfg.extraSources.filter((y) => y.id !== x.id) })} className="active:opacity-60"><Trash2 size={15} color={t.red} /></button>
                </div>
              </div>
            ))}
            <div className="flex gap-2 mt-2">
              <div className="flex-[3]"><TextInput value={newSourceName} onChange={setNewSourceName} placeholder="e.g. End of service" /></div>
              <div className="flex-[2]"><TextInput type="number" inputMode="decimal" value={newSourceAmount} onChange={setNewSourceAmount} placeholder={cur} /></div>
              <button disabled={!newSourceName.trim() || !(parseFloat(newSourceAmount) > 0)}
                onClick={() => { save({ extraSources: [...(cfg.extraSources || []), { id: uid(), name: newSourceName.trim(), amount: parseFloat(newSourceAmount) }] }); setNewSourceName(""); setNewSourceAmount(""); }}
                className="px-3 rounded-xl active:opacity-60" style={{ background: t.ink, opacity: !newSourceName.trim() || !(parseFloat(newSourceAmount) > 0) ? 0.4 : 1 }}>
                <Plus size={16} color={t.bg} />
              </button>
            </div>
          </div>
        </Card>
      </div>

      {/* WHAT'S COUNTED */}
      <SectionTitle>What's counted</SectionTitle>
      <div className="px-4">
        <Card>
          {runway.resourceItems.map((it, i) => (
            <Row key={it.key} noBorder={i === runway.resourceItems.length - 1}
              left={<div className="text-[13px]">{it.label}</div>}
              right={<Amount value={it.amount} size="sm" tone={it.amount < 0 ? "neg" : undefined} />} />
          ))}
        </Card>
      </div>

      {/* NEXT MONTHS */}
      {!runway.noCost && <><SectionTitle>Month by month</SectionTitle>
      <div className="px-4">
        <Card>
          {runway.schedule.slice(0, 12).map((m, i, arr) => {
            const end = m.startBalance - m.out;
            return (
              <Row key={m.month} noBorder={i === arr.length - 1}
                left={<div>
                  <div className="text-[13px] font-medium">{fmtDate(`${m.month}-01`, { month: "short", year: "numeric" })}</div>
                  <div className="text-[11px]" style={{ color: t.textSoft }}>Living {fmtNum(m.living)}{plain(t, " · Commitments ")}{fmtNum(m.commitments)}</div>
                </div>}
                right={<div className="text-right">
                  <div className="text-[11px]" style={{ color: t.textSoft }}>left after</div>
                  <Amount value={end} size="sm" tone={end < 0 ? "neg" : undefined} />
                </div>} />
            );
          })}
        </Card>
      </div></>}

      {/* MOVEMENTS — of whole accounts, so not shown when the fund is one pot of an account */}
      {!pot && <><SectionTitle>Recent movements</SectionTitle>
      <div className="px-4">
        <Card>
          {moves.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px]" style={{ color: t.textFaint }}>Nothing yet. Add your first top-up above.</div>
          ) : moves.map((mv, i) => (
            <Row key={mv.id} noBorder={i === moves.length - 1} onClick={() => onOpenTx(mv.tx)}
              left={<div className="flex items-center gap-3">
                <IconBadge bg={mv.direction === "in" ? t.greenSoft : t.redSoft}>
                  {mv.direction === "in" ? <ArrowDownLeft size={15} color={t.green} /> : <ArrowUpRight size={15} color={t.red} />}
                </IconBadge>
                <div>
                  <div className="text-[13px] font-medium">{mv.notes || (mv.direction === "in" ? "Top-up" : "Withdrawal")}</div>
                  <div className="text-[11px]" style={{ color: t.textSoft }}>{fmtDate(mv.date)}</div>
                </div>
              </div>}
              right={<Amount value={mv.amount} size="sm" tone={mv.direction === "in" ? "pos" : "neg"} prefix={mv.direction === "in" ? "+" : "−"} />} />
          ))}
        </Card>
      </div></>}

      <div className="px-4 mt-4 text-[11px] leading-relaxed" style={{ color: t.textFaint }}>
        Asset values are what you entered in Assets. A quick sale can bring in less, so leave yourself some margin.
      </div>
      <div className="h-6" />
    </Screen>
  );
}
