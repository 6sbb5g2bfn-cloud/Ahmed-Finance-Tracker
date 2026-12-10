import { useMemo } from "react";
import { ZakatCard } from "./Zakat";
import { streaks } from "../lib/achievements";
import {
  Wallet, Gem, Sparkles, ArrowDownRight, ArrowUpRight, Repeat, CreditCard, Copy,
  ChevronRight, TrendingUp, TrendingDown, Calendar, Settings as SettingsIcon, Eye, EyeOff, Flame,
} from "lucide-react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT, CATEGORY_HUES } from "../lib/constants";
import { rollUp, categoryHue, spendIncludingChildren } from "../lib/categories";
import { fmtNum, fmtDate, fmtDateLong, todayISO, thisMonthKey, daysBetween, monthLabel } from "../lib/utils";
import {
  totalBalance, totalAssetsValue, totalAssetsGain, monthIncome, monthExpense, monthFixedCommitmentsTotal,
  monthInstallmentsTotal, goalContributed, upcomingPayments, financialInsights, categorySpend, last6Months,
  chartPalette, frequentTransactions, accountBalance, monthSaved,
} from "../lib/calculations";
import { Screen, SectionTitle, Card, Row, Amount, ProgressBar, IconBadge, CategoryIcon, CountUp } from "../components/ui";
import { EmergencyFundCard } from "./EmergencyFund";

function InsightIcon({ kind, color }) {
  if (kind === "up") return <TrendingUp size={15} color={color} />;
  if (kind === "down") return <TrendingDown size={15} color={color} />;
  if (kind === "calendar") return <Calendar size={15} color={color} />;
  return <Sparkles size={15} color={color} />;
}

export default function Dashboard({ state, onNav, onOpenOccurrence, onRepeat, currency, fxRates, moneyHidden, onToggleMoney }) {
  const t = useTheme();
  const key = thisMonthKey();
  const frequent = useMemo(() => frequentTransactions(state, 3), [state]);
  const activeAccounts = useMemo(() => state.accounts.filter((a) => a.status === "active"), [state]);
  const bal = totalBalance(state, fxRates);
  const assetsVal = totalAssetsValue(state);
  const assetsGain = totalAssetsGain(state);
  const netW = bal + assetsVal;
  const inc = monthIncome(state, key, fxRates);
  const exp = monthExpense(state, key, fxRates);
  const commitments = monthFixedCommitmentsTotal(state, key);
  const instTotal = monthInstallmentsTotal(state, key);
  const upcoming = useMemo(() => upcomingPayments(state, 30).slice(0, 5), [state]);
  const insights = useMemo(() => financialInsights(state, fxRates), [state, fxRates]);

  const catSpend = categorySpend(state, key, fxRates);
  const pieData = Object.entries(rollUp(state.categories, catSpend))
    .map(([cid, val]) => ({ name: state.categories.find((c) => c.id === cid)?.name || "Other", value: Math.round(val * 100) / 100 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const palette = chartPalette(t);

  const trendKeys = last6Months();
  const trendData = trendKeys.map((k) => ({
    month: monthLabel(k), Income: Math.round(monthIncome(state, k, fxRates)), Expense: Math.round(monthExpense(state, k, fxRates)),
  }));

  const availableEst = bal - upcomingPayments(state, daysBetween(todayISO(), new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth() + 1, 0)).toISOString().slice(0, 10))).reduce((s, r) => s + r.amount, 0);

  const topBudgets = useMemo(() => {
    return state.budgets
      .map((b) => {
        const spent = spendIncludingChildren(state.categories, catSpend, b.categoryId);
        return { ...b, spent, pct: b.amount > 0 ? (spent / b.amount) * 100 : 0, cat: state.categories.find((c) => c.id === b.categoryId) };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);
  }, [state, catSpend]);

  // ---- design B blocks ----
  const rolled = rollUp(state.categories, catSpend);
  const groups = Object.entries(rolled)
    .map(([cid, v]) => ({ cid, v, cat: state.categories.find((c) => c.id === cid) }))
    .sort((x, y) => y.v - x.v);
  const shownGroups = groups.slice(0, 4);
  const otherGroups = groups.slice(4).reduce((s2, g) => s2 + g.v, 0);
  const groupTotal = groups.reduce((s2, g) => s2 + g.v, 0);
  const budgetTotal = state.budgets.reduce((s2, b) => s2 + (b.amount || 0), 0);
  const bigGroup = groups.find((g) => state.categories.some((c) => c.parentId === g.cid && (catSpend[c.id] || 0) > 0));
  const bigGroupKids = bigGroup
    ? state.categories.filter((c) => c.parentId === bigGroup.cid)
        .map((c) => ({ c, v: catSpend[c.id] || 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 4)
    : [];
  const next3 = upcoming.slice(0, 3);
  const next3Total = next3.reduce((s2, u) => s2 + u.amount, 0);
  const next3Days = next3.length ? Math.max(0, daysBetween(todayISO(), next3[next3.length - 1].date)) : 0;
  const monthName = new Date().toLocaleDateString("en-GB", { month: "long" });
  const saved = monthSaved(state, key, fxRates);

  return (
    <Screen>
      <div className="px-4 pt-6 pb-1 flex items-center justify-between">
        <div>
          <div className="text-[13px]" style={{ color: t.textSoft }}>{fmtDateLong(todayISO())}</div>
          <div className="text-[22px] font-bold mt-0.5" style={{ fontFamily: FONT_DISPLAY }}>Your money</div>
        </div>
        <div className="flex items-center gap-2">
          <button data-tour="hide" onClick={onToggleMoney} aria-label={moneyHidden ? "Show amounts" : "Hide amounts"} className="rounded-full flex items-center justify-center active:opacity-60"
            style={{ width: 44, height: 44, background: moneyHidden ? t.ink : t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
            {moneyHidden ? <EyeOff size={18} color="#FFFFFF" /> : <Eye size={18} color={t.text} />}
          </button>
          <button data-tour="settings" onClick={() => onNav("settings")} aria-label="Settings" className="rounded-full flex items-center justify-center active:opacity-60"
            style={{ width: 44, height: 44, background: t.card, boxShadow: t.cardShadow, border: `1px solid ${t.cardBorder}` }}>
            <SettingsIcon size={18} color={t.text} />
          </button>
        </div>
      </div>

      {(() => {
        const st = streaks(state);
        return (
          <div className="px-4 mt-3">
            <button onClick={() => onNav("achievements")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold active:opacity-70"
              style={{ background: st.current ? "rgba(242,166,0,0.14)" : t.bgAlt, color: st.current ? t.gold : t.textSoft }}>
              <Flame size={14} /> {st.current ? `${st.current}-day streak${st.loggedToday ? "" : " · log today to keep it"}` : "Start a streak — log something today"}
            </button>
          </div>
        );
      })()}

      {/* HERO */}
      <div className="px-4 mt-4">
        <div data-tour="hero" className="rounded-[26px] p-5" style={{ background: t.hero, color: t.heroText }}>
          <div className="text-[13px] opacity-80">Net worth</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span style={{ fontFamily: FONT_NUM, fontSize: 42, fontWeight: NUM_WEIGHT, lineHeight: 1.05, letterSpacing: -0.5, fontVariantNumeric: "tabular-nums" }}><CountUp value={netW} /></span>
            <span className="text-[15px] font-medium opacity-75">{currency}</span>
          </div>
          <div className="flex gap-2 mt-3.5">
            <div className="flex-1 rounded-2xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.16)" }}>
              <div className="text-[11px] opacity-80">Cash</div>
              <div className="text-[15px] font-bold" style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(bal)}</div>
            </div>
            <div className="flex-1 rounded-2xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.16)" }} onClick={() => onNav("assets")}>
              <div className="text-[11px] opacity-80">Assets</div>
              <div className="text-[15px] font-bold" style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(assetsVal)}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[12px] opacity-85">
            <Sparkles size={13} />
            <span>Est. disposable this month: {fmtNum(Math.max(0, availableEst))} {currency}</span>
          </div>
        </div>
      </div>

      {/* ACCOUNTS ROW */}
      <SectionTitle right={<button onClick={() => onNav("accounts")} className="text-[12px] font-semibold flex items-center" style={{ color: t.ink }}>All {activeAccounts.length} <ChevronRight size={14} /></button>}>
        Accounts
      </SectionTitle>
      {activeAccounts.length === 0 ? (
        <div className="px-4"><Card className="px-4 py-6 text-center text-[13px]" style={{ color: t.textFaint }}>No accounts yet.</Card></div>
      ) : (
        <div className="px-4 flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {activeAccounts.map((a, i) => {
            const hue = CATEGORY_HUES[i % CATEGORY_HUES.length];
            const b = accountBalance(state, a.id);
            return (
              <Card key={a.id} className="p-3 shrink-0 flex flex-col gap-2" style={{ minWidth: 128 }} onClick={() => onNav("accounts")}>
                <div className="rounded-[10px] flex items-center justify-center text-[12px] font-bold" style={{ width: 30, height: 30, background: hue + "22", color: hue }}>{a.name.slice(0, 1).toUpperCase()}</div>
                <div className="text-[12px] truncate" style={{ color: t.textSoft, maxWidth: 140 }}>{a.name}</div>
                <div className="text-[15px] font-bold" style={{ fontVariantNumeric: "tabular-nums", color: b < 0 ? t.red : t.text }}>
                  {fmtNum(b)} <span className="text-[11px] font-medium" style={{ color: t.textSoft }}>{a.currency || state.meta.currency}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* THIS MONTH */}
      <div className="px-4 mt-4">
        <Card className="p-4" onClick={() => onNav("reports")}>
          <div className="flex items-baseline justify-between">
            <div className="text-[15px] font-bold">{monthName}</div>
            <div className="text-[12px]" style={{ color: t.textSoft }}>
              {budgetTotal > 0 ? `${fmtNum(exp)} of ${fmtNum(budgetTotal)}` : `Spent ${fmtNum(exp)} · In ${fmtNum(inc)}`}
            </div>
          </div>
          {groupTotal > 0 ? (
            <>
              <div className="flex rounded-full overflow-hidden mt-3" style={{ height: 12, gap: 2, background: t.bgAlt }}>
                {shownGroups.map((g) => (
                  <div key={g.cid} style={{ width: `${(g.v / groupTotal) * 100}%`, background: categoryHue(state.categories, g.cid) }} />
                ))}
                {otherGroups > 0 && <div style={{ width: `${(otherGroups / groupTotal) * 100}%`, background: t.lineStrong }} />}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3.5">
                {shownGroups.map((g) => (
                  <div key={g.cid} className="flex items-center gap-2 min-w-0">
                    <span className="rounded-[3px] shrink-0" style={{ width: 10, height: 10, background: categoryHue(state.categories, g.cid) }} />
                    <span className="text-[12px] truncate">{g.cat?.name || "Other"} <b style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(g.v)}</b></span>
                  </div>
                ))}
                {otherGroups > 0 && (
                  <div className="flex items-center gap-2"><span className="rounded-[3px]" style={{ width: 10, height: 10, background: t.lineStrong }} /><span className="text-[12px]">Other <b>{fmtNum(otherGroups)}</b></span></div>
                )}
              </div>
            </>
          ) : (
            <div className="text-[13px] mt-2" style={{ color: t.textFaint }}>No spending recorded this month yet.</div>
          )}
          {saved > 0 && (
            <div className="mt-3 pt-3 flex items-center justify-between text-[12px]" style={{ borderTop: `1px solid ${t.line}` }}>
              <span style={{ color: t.textSoft }}>Saved, invested & installments (not counted above)</span>
              <b style={{ color: t.green, fontVariantNumeric: "tabular-nums" }}>{fmtNum(saved)}</b>
            </div>
          )}
        </Card>
      </div>

      {/* COMING UP — next 3 */}
      <div className="px-4 mt-3">
        <Card className="px-4 pt-3.5 pb-1.5">
          <div className="flex items-baseline justify-between">
            <div className="text-[15px] font-bold">Coming up</div>
            {next3.length > 0 && (
              <button onClick={() => onNav("recurring")} className="text-[12px]" style={{ color: t.textSoft }}>
                {fmtNum(next3Total)} in {next3Days} {next3Days === 1 ? "day" : "days"}
              </button>
            )}
          </div>
          {next3.length === 0 ? (
            <div className="py-4 text-[13px]" style={{ color: t.textFaint }}>Nothing due in the next 30 days.</div>
          ) : next3.map((u, i) => {
            const hue = u.categoryId ? categoryHue(state.categories, u.categoryId) : CATEGORY_HUES[i];
            const overdue = u.date < todayISO();
            const d = new Date(u.date + "T00:00:00");
            return (
              <button key={i} onClick={() => onOpenOccurrence(u)} className="w-full flex items-center gap-3 py-2.5 text-left active:opacity-60">
                <div className="rounded-xl text-center shrink-0" style={{ width: 44, padding: "5px 0", background: (overdue ? t.red : hue) + "1F", color: overdue ? t.red : hue }}>
                  <div className="text-[10px] font-semibold uppercase">{d.toLocaleDateString("en-GB", { month: "short" })}</div>
                  <div className="text-[16px] font-bold leading-tight">{d.getDate()}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold truncate">{u.name}</div>
                  {overdue && <div className="text-[11px]" style={{ color: t.red }}>Overdue</div>}
                </div>
                <Amount value={u.amount} size="sm" tone={u.kind === "debt" && u.direction === "owed" ? "pos" : undefined} />
              </button>
            );
          })}
        </Card>
      </div>

      {/* EMERGENCY FUND */}
      <EmergencyFundCard state={state} fxRates={fxRates} onOpen={() => onNav("emergency")} />
      <ZakatCard state={state} fxRates={fxRates} onOpen={() => onNav("zakat")} />

      {/* BIGGEST GROUP, BROKEN DOWN */}
      {bigGroup && bigGroupKids.length > 0 && (() => {
        const hue = categoryHue(state.categories, bigGroup.cid);
        const max = bigGroupKids[0].v;
        return (
          <div className="px-4 mt-3">
            <div className="rounded-[22px] p-4" style={{ background: hue + "14" }} onClick={() => onNav("reports")}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <IconBadge bg={hue} size={38}><CategoryIcon category={bigGroup.cat} color="#FFFFFF" size={17} /></IconBadge>
                  <div>
                    <div className="text-[14px] font-bold">{bigGroup.cat?.name}</div>
                    <div className="text-[11px]" style={{ color: t.textSoft }}>Biggest group this month</div>
                  </div>
                </div>
                <Amount value={bigGroup.v} />
              </div>
              <div className="flex flex-col gap-2 mt-3.5">
                {bigGroupKids.map((k) => (
                  <div key={k.c.id} className="flex items-center gap-2.5">
                    <span className="text-[12px] truncate" style={{ width: 92 }}>{k.c.name}</span>
                    <div className="flex-1 rounded-full" style={{ height: 8, background: hue + "26" }}>
                      <div className="rounded-full" style={{ height: 8, width: `${(k.v / max) * 100}%`, background: hue }} />
                    </div>
                    <span className="text-[12px] font-semibold text-right" style={{ width: 56, fontVariantNumeric: "tabular-nums" }}>{fmtNum(k.v)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* QUICK REPEAT */}
      {frequent.length > 0 && (
        <>
          <SectionTitle>Quick add</SectionTitle>
          <div className="px-4 flex gap-2 overflow-x-auto">
            {frequent.map((f) => {
              const cat = state.categories.find((c) => c.id === f.categoryId);
              return (
                <button key={f.id} onClick={() => onRepeat(f)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl shrink-0 active:opacity-70"
                  style={{ background: t.card, border: `1px solid ${t.line}` }}>
                  <Copy size={13} color={t.textSoft} />
                  <div className="text-left">
                    <div className="text-[12.5px] font-medium leading-tight">{cat?.name}</div>
                    <div className="text-[11px] leading-tight" style={{ color: t.textSoft, fontVariantNumeric: "tabular-nums" }}>{fmtNum(f.amount)} {currency}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* INSIGHTS */}
      {insights.length > 0 && (
        <>
          <SectionTitle>Insights</SectionTitle>
          <div className="px-4 flex flex-col gap-2">
            {insights.map((ins, i) => (
              <div key={i} className="flex items-start gap-2.5 px-4 py-3 rounded-2xl" style={{ background: t.goldSoft }}>
                <div className="mt-0.5"><InsightIcon kind={ins.icon} color={t.gold} /></div>
                <div className="text-[13px] leading-snug" style={{ color: t.text }}>{ins.text}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* SPENDING BY CATEGORY */}
      {pieData.length > 0 && (
        <>
          <SectionTitle right={<button onClick={() => onNav("reports")} className="text-[12px] font-medium flex items-center" style={{ color: t.textSoft }}>Reports <ChevronRight size={14} /></button>}>
            Spending by category
          </SectionTitle>
          <div className="px-4">
            <Card className="p-4">
              <div className="flex items-center">
                <div style={{ width: 128, height: 128 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2} stroke="none">
                        {pieData.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 flex flex-col gap-1.5 pl-2">
                  {pieData.map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-[12px]">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: palette[i % palette.length] }} />
                        <span className="truncate" style={{ color: t.textSoft }}>{d.name}</span>
                      </div>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(d.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      {/* MONTHLY TREND */}
      <SectionTitle>6-month trend</SectionTitle>
      <div className="px-4">
        <Card className="p-4">
          <div style={{ width: "100%", height: 140 }}>
            <ResponsiveContainer>
              <BarChart data={trendData} barGap={2}>
                <CartesianGrid vertical={false} stroke={t.line} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: t.textSoft }} axisLine={{ stroke: t.line }} tickLine={false} />
                <YAxis hide />
                <Tooltip formatter={(v) => fmtNum(v)} contentStyle={{ background: t.card, border: `1px solid ${t.line}`, borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="Income" fill={t.green} radius={[3, 3, 0, 0]} />
                <Bar dataKey="Expense" fill={t.red} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ASSETS PREVIEW */}
      {assetsVal > 0 && (
        <>
          <SectionTitle right={<button onClick={() => onNav("assets")} className="text-[12px] font-medium flex items-center" style={{ color: t.textSoft }}>All <ChevronRight size={14} /></button>}>
            Assets
          </SectionTitle>
          <div className="px-4">
            <Card className="p-4 flex items-center justify-between" onClick={() => onNav("assets")}>
              <div>
                <div className="text-[12px]" style={{ color: t.textSoft }}>Total value</div>
                <Amount value={assetsVal} size="lg" />
              </div>
              <div className="text-right">
                <div className="text-[12px]" style={{ color: t.textSoft }}>Gain / loss</div>
                <div className="flex items-center gap-1 justify-end text-[14px] font-medium" style={{ fontFamily: FONT_DISPLAY, color: assetsGain >= 0 ? t.green : t.red }}>
                  {assetsGain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {assetsGain >= 0 ? "+" : ""}{fmtNum(assetsGain)}
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      {/* BUDGETS PREVIEW */}
      {topBudgets.length > 0 && (
        <>
          <SectionTitle right={<button onClick={() => onNav("budgets")} className="text-[12px] font-medium flex items-center" style={{ color: t.textSoft }}>All <ChevronRight size={14} /></button>}>
            Budgets to watch
          </SectionTitle>
          <div className="px-4">
            <Card className="p-4 flex flex-col gap-4">
              {topBudgets.map((b) => (
                <div key={b.id}>
                  <div className="flex items-center justify-between text-[13px] mb-1.5">
                    <span className="font-medium">{b.cat?.name}</span>
                    <span style={{ color: t.textSoft, fontVariantNumeric: "tabular-nums" }}>{fmtNum(b.spent)} / {fmtNum(b.amount)}</span>
                  </div>
                  <ProgressBar pct={b.pct} color={b.pct >= 100 ? t.red : b.pct >= 80 ? t.gold : t.green} />
                </div>
              ))}
            </Card>
          </div>
        </>
      )}

      <div className="h-6" />
    </Screen>
  );
}
