import { useMemo, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, addMonthsISO, thisMonthKey } from "../lib/utils";
import { splitSpending } from "../lib/flow";
import { rollUp } from "../lib/categories";
import { emergencyConfig, fundGoal } from "../lib/emergency";
import { Screen, Card, SelectPills } from "../components/ui";
import { dateLocale, isAr } from "../lib/i18n";
import { money } from "../components/Wallet";

/* Move a few sliders and see what happens to the emergency fund and your
   flexible spending — from your own last 3 months. */
export default function WhatIf({ state, fxRates }) {
  const t = useTheme();
  const cur = state.meta.currency, plain = t.lux && !isAr(); // whole numbers, and words instead of signs
  const avg = useMemo(() => {
    const keys = [1, 2, 3].map((i) => addMonthsISO(`${thisMonthKey()}-01`, -i).slice(0, 7));
    const tot = {}; let flex = 0;
    for (const k of keys) {
      const { flex: f } = splitSpending(state, k, fxRates);
      for (const [id, v] of Object.entries(rollUp(state.categories, f))) tot[id] = (tot[id] || 0) + v / 3;
      flex += Object.values(f).reduce((s, v) => s + v, 0) / 3;
    }
    return { groups: Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => ({ id, v, name: state.categories.find((c) => c.id === id)?.name || "Other" })), flex };
  }, [state, fxRates]);
  const cfg = emergencyConfig(state);
  const { target, left } = fundGoal(state, fxRates, cfg);
  const limit = state.meta.extras?.monthCard?.limit || 0;
  const [gid, setGid] = useState(avg.groups[0]?.id || null);
  const [cut, setCut] = useState(0);
  const [extra, setExtra] = useState(0);
  const [oneOff, setOneOff] = useState("");
  const g = avg.groups.find((x) => x.id === gid);
  const saved = g ? (g.v * cut) / 100 : 0;
  const lump = parseFloat(String(oneOff).replace(/,/g, "")) || 0;
  const gap = Math.max(0, left - lump);
  const perMonth = (cfg.monthlyContribution || 0) + extra + saved;
  const months = !target ? null : gap === 0 ? 0 : perMonth > 0 ? Math.ceil(gap / perMonth) : null;
  const when = months ? new Date(addMonthsISO(`${thisMonthKey()}-01`, months) + "T12:00:00").toLocaleDateString(dateLocale(), { month: "long", year: "numeric" }) : null;
  const flexAfter = avg.flex - saved;
  const pct = target ? Math.min(100, (1 - gap / target) * 100) : 0;

  return (
    <Screen>
      <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>What if…</div>
      <div className="px-4 mt-1 text-[12.5px]" style={{ color: t.textSoft }}>From your average of the last 3 months.</div>
      <div className="px-4 mt-3">
        <Card className="p-4">
          <div className="text-[13px] font-semibold">Spend less on</div>
          <div className="mt-2"><SelectPills value={gid} onChange={setGid} options={avg.groups} getLabel={(x) => x.name} /></div>
          <div className="flex justify-between text-[13px] mt-3"><span>Cut by</span><b>{cut}%{g ? (plain ? `, saves ${money(saved)} a month` : ` · saves ${fmtNum(saved)}/mo`) : ""}</b></div>
          <input type="range" min="0" max="60" step="5" value={cut} onChange={(e) => setCut(+e.target.value)} className="w-full" style={{ accentColor: t.ink }} />
          <div className="flex justify-between text-[13px] mt-3"><span>Extra to the emergency fund / month</span><b className="tabular-nums">{fmtNum(extra)}</b></div>
          <input type="range" min="0" max="100000" step="5000" value={extra} onChange={(e) => setExtra(+e.target.value)} className="w-full" style={{ accentColor: t.ink }} />
          <div className="text-[13px] mt-3">One-off money into the fund (e.g. selling something)</div>
          <input value={oneOff} onChange={(e) => setOneOff(e.target.value)} inputMode="decimal" placeholder="0" className="mt-1.5 w-full px-3 py-2.5 rounded-xl text-[14px] outline-none" style={{ background: t.bgAlt, color: t.text, border: `1px solid ${t.line}` }} />
        </Card>
        <Card className="p-4 mt-3">
          <div className="text-[12px]" style={{ color: t.textSoft }}>Emergency fund full ({fmtNum(target)} {cur})</div>
          <div className={`${target ? "text-[22px]" : "text-[15px]"} font-extrabold mt-0.5`} style={{ color: !target ? t.textSoft : months === 0 ? t.green : months == null ? t.red : t.text }}>
            {!target ? "Set a target on the Emergency fund page" : months === 0 ? (t.lux ? "Already full" : "Already full ✓") : months == null ? "Not at this pace" : plain ? `${when}, in ${months} months` : `${when} · ${months} months`}
          </div>
          <div className="l-bar mt-2 h-2.5 rounded-full overflow-hidden" style={{ background: t.bgAlt }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: t.ink, transition: "width .5s" }} /></div>
          <div className="flex justify-between text-[13px] mt-3"><span style={{ color: t.textSoft }}>Going in each month</span><b className="tabular-nums">{fmtNum(perMonth)}</b></div>
          {g && <div className="flex justify-between text-[13px] mt-1.5"><span style={{ color: t.textSoft }}>{g.name} / month</span><b className="tabular-nums">{plain ? `${money(g.v)} to ${money(g.v - saved)}` : <>{fmtNum(g.v)} → {fmtNum(g.v - saved)}</>}</b></div>}
          <div className="flex justify-between text-[13px] mt-1.5"><span style={{ color: t.textSoft }}>Flexible spending / month</span><b className="tabular-nums" style={{ color: limit && flexAfter > limit ? t.red : t.text }}>{plain ? `${money(avg.flex)} to ${money(flexAfter)}` : <>{fmtNum(avg.flex)} → {fmtNum(flexAfter)}</>}{limit ? ` (limit ${fmtNum(limit)})` : ""}</b></div>
        </Card>
      </div>
    </Screen>
  );
}
