import { useState, useMemo } from "react";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { TrendingUp, TrendingDown, ChevronDown, ChevronRight, ScanLine, FileText } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, thisMonthKey, monthKeyOf, addMonthsISO, todayISO, monthLabel } from "../lib/utils";
import {
  monthIncome, monthExpense, last6Months, categorySpend, categorySaved, allTimeCategorySpend, chartPalette,
  totalAssetsValue, totalAssetsCost, totalAssetsGain, assetsByType, totalBalance, investGainTotal,
} from "../lib/calculations";
import { Screen, SectionTitle, Card, Amount, ProgressBar, SelectPills } from "../components/ui";
import { rollUp, categoryHue, childrenOf, spendIncludingChildren, categoryPath } from "../lib/categories";
import { receiptItemStats } from "../lib/receipts";
import { monthCardConfig } from "../lib/home";
import { MonthCardSheet } from "./Dashboard";
import { salaryFlow, defaultFlowMonth, dailySpending } from "../lib/flow";
import { SalaryFlowChart, SpendCalendar } from "../components/SalaryFlow";
import { dateLocale, L } from "../lib/i18n";
import { CATEGORY_HUES, FLOW_COLORS } from "../lib/constants";
import { IconBtn, Parts, Strip, dot } from "../components/Ledger";
import { money } from "../components/Wallet";
import { ChevronLeft } from "lucide-react";

export default function ReportsScreen({ state, fxRates, onSaveMonthCard, onOpenTx, onReviewMonth, currency = "EGP", onOpenReport, onRecap }) {
  const [flowKey, setFlowKey] = useState(() => defaultFlowMonth(state, fxRates));
  const flow = useMemo(() => salaryFlow(state, flowKey, fxRates), [state, flowKey, fxRates]);
  const [calKey, setCalKey] = useState(thisMonthKey());
  const calDays = useMemo(() => dailySpending(state, calKey, fxRates), [state, calKey, fxRates]);
  const shiftKey = (key, n) => addMonthsISO(`${key}-01`, n).slice(0, 7);
  const MonthNav = ({ value, onChange }) => (t.lux ? (
    <div className="flex items-center" style={{ margin: "-12px -12px -12px 0" }}>
      <IconBtn label={L("Previous month", "الشهر اللي قبله")} onClick={() => onChange(shiftKey(value, -1))}><ChevronLeft size={20} /></IconBtn>
      <span className="text-[14px] text-center" style={{ minWidth: 58 }}>{new Date(value + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "short", year: "numeric" })}</span>
      <IconBtn label={L("Next month", "الشهر اللي بعده")} disabled={value >= thisMonthKey()} onClick={() => onChange(shiftKey(value, 1))}><ChevronRight size={20} /></IconBtn>
    </div>
  ) : (
    <div className="flex items-center gap-1">
      <button onClick={() => onChange(shiftKey(value, -1))} className="px-2 py-1 rounded-full text-[13px]" style={{ border: `1px solid ${t.line}` }} aria-label="Previous month">‹</button>
      <span className="text-[12px] font-semibold w-[64px] text-center">{new Date(value + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "short", year: "2-digit" })}</span>
      <button disabled={value >= thisMonthKey()} onClick={() => onChange(shiftKey(value, 1))} className="px-2 py-1 rounded-full text-[13px]" style={{ border: `1px solid ${t.line}`, opacity: value >= thisMonthKey() ? 0.35 : 1 }} aria-label="Next month">›</button>
    </div>
  ));
  const [ffOpen, setFfOpen] = useState(null); // "fixed" | "flex" breakdown shown
  const [mcOpen, setMcOpen] = useState(false);
  const t = useTheme();
  const [catRange, setCatRange] = useState("month"); // "month" | "all"
  const key = thisMonthKey();
  const prevKey = monthKeyOf(addMonthsISO(todayISO(), -1));
  const inc = monthIncome(state, key, fxRates), exp = monthExpense(state, key, fxRates);
  const prevInc = monthIncome(state, prevKey, fxRates), prevExp = monthExpense(state, prevKey, fxRates);
  const net = inc - exp;

  const trendKeys = last6Months();
  const trendData = trendKeys.map((k) => ({ month: monthLabel(k), Income: Math.round(monthIncome(state, k, fxRates)), Expense: Math.round(monthExpense(state, k, fxRates)) }));
  const avgExpense = trendData.reduce((s, d) => s + d.Expense, 0) / trendData.length;

  // Budgets stay scoped to this month regardless of the chart's own toggle -
  // "utilization" only makes sense against this month's spending.
  const monthCatSpend = categorySpend(state, key, fxRates);
  const catSpend = catRange === "all" ? allTimeCategorySpend(state, fxRates) : monthCatSpend;
  const pieData = Object.entries(rollUp(state.categories, catSpend)).map(([cid, val]) => ({ cid, name: state.categories.find((c) => c.id === cid)?.name || "Other", value: Math.round(val * 100) / 100 })).sort((a, b) => b.value - a.value);
  const [openGroup, setOpenGroup] = useState(null);
  const receiptStats = useMemo(() => receiptItemStats(state, catRange === "all" ? null : key), [state, catRange, key]);
  const palette = chartPalette(t);
  const totalCat = pieData.reduce((s, d) => s + d.value, 0);

  const budgetRows = state.budgets.map((b) => {
    const spent = spendIncludingChildren(state.categories, monthCatSpend, b.categoryId);
    return { cat: state.categories.find((c) => c.id === b.categoryId), spent, amount: b.amount, pct: b.amount > 0 ? (spent / b.amount) * 100 : 0 };
  });

  const assetsVal = totalAssetsValue(state, fxRates);
  const assetsCost = totalAssetsCost(state, fxRates);
  const assetsGain = totalAssetsGain(state, fxRates);
  const assetsGainPct = assetsCost > 0 ? (assetsGain / assetsCost) * 100 : null;
  const assetBreakdown = assetsByType(state, fxRates);
  const netW = totalBalance(state, fxRates) + assetsVal;

  const Delta = ({ now, prev, invert }) => {
    if (prev === 0) return null;
    const pct = ((now - prev) / prev) * 100;
    const good = invert ? pct < 0 : pct > 0;
    return (
      <span className="text-[11px] font-medium ml-1.5" style={{ color: good ? t.green : t.red }}>
        {pct > 0 ? "+" : ""}{Math.round(pct)}% vs last month
      </span>
    );
  };

  return (
    <Screen>
      <div className="l-head px-4 pt-6 flex items-center justify-between gap-3"><div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Reports</div>
        {onRecap && <button data-no-tr onClick={onRecap} className="ms-auto text-[14px] active:opacity-60" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}>{L("Recap", "ملخص الشهر")}</button>}
        {onOpenReport && <button onClick={() => onOpenReport(addMonthsISO(`${thisMonthKey()}-01`, -1).slice(0, 7))} className="flex items-center gap-1.5 px-3 py-2 rounded-full text-[12.5px] font-semibold" style={{ background: t.ink, color: "#fff" }}><FileText size={14} /> Monthly report</button>}
      </div>

      <SectionTitle>This month</SectionTitle>
      {t.lux && <div className="px-4" data-no-tr>
        <Strip items={[{ label: L("Income", "الدخل"), value: money(inc) }, { label: L("Expenses", "المصاريف"), value: money(exp) }, { label: L("Net", "الصافي"), value: money(net), color: net < 0 ? t.red : t.green }]} />
        {prevInc > 0 && prevExp > 0 && <div className="mt-2.5 text-[13px]" style={{ color: t.textSoft }}>{L(`Last month: ${money(prevInc)} in, ${money(prevExp)} out`, `الشهر اللي فات: دخل ${money(prevInc)}، وخرج ${money(prevExp)}`)}</div>}
      </div>}
      {!t.lux && <><div className="px-4 grid grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="text-[12px]" style={{ color: t.textSoft }}>Income</div>
          <Amount value={inc} tone="pos" size="lg" /><Delta now={inc} prev={prevInc} />
        </Card>
        <Card className="p-4">
          <div className="text-[12px]" style={{ color: t.textSoft }}>Expenses</div>
          <Amount value={exp} tone="neg" size="lg" /><Delta now={exp} prev={prevExp} invert />
        </Card>
      </div>
      <div className="px-4 mt-3">
        <Card className="p-4 flex items-center justify-between">
          <div className="text-[13px] font-medium">Net cash flow</div>
          <Amount value={net} size="lg" tone={net >= 0 ? "pos" : "neg"} />
        </Card>
      </div></>}

      {(() => {
        // Fixed = your commitments — the same list the home month card leaves out
        // (recurring payments + installments by default, editable). The rest is flexible.
        const cfg = monthCardConfig(state);
        const ex = new Set(cfg.exclude);
        const isFixed = (cid) => { const c = state.categories.find((x) => x.id === cid); return ex.has(cid) || !!(c?.parentId && ex.has(c.parentId)); };
        const rowsF = [], rowsX = [];
        for (const [cid, v] of Object.entries(monthCatSpend)) (isFixed(cid) ? rowsF : rowsX).push({ cid, v });
        rowsF.sort((x, y) => y.v - x.v); rowsX.sort((x, y) => y.v - x.v);
        const fixed = rowsF.reduce((s2, r) => s2 + r.v, 0), flex = rowsX.reduce((s2, r) => s2 + r.v, 0);
        const tot = fixed + flex;
        if (tot <= 0) return null;
        const pf = Math.round((fixed / tot) * 100);
        const list = ffOpen === "fixed" ? rowsF : ffOpen === "flex" ? rowsX : null;
        const side = (k, label, pct, val, color, note) => (
          <button onClick={() => setFfOpen(ffOpen === k ? null : k)} className="text-start rounded-xl p-2 -m-2" style={{ background: ffOpen === k ? t.bgAlt : "transparent" }}>
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: t.textSoft }}><span className="rounded-sm" style={{ width: 9, height: 9, background: color }} />{label}{t.lux ? " " : " · "}{pct}%</div>
            <div className="text-[15px] font-semibold mt-0.5 flex items-center gap-1">{fmtNum(val)}<ChevronDown size={14} style={{ transform: ffOpen === k ? "rotate(180deg)" : "none", transition: "transform .2s" }} /></div>
            <div className="text-[11px]" style={{ color: t.textFaint }}>{note}</div>
          </button>
        );
        return (
          <div className="px-4 mt-3">
            <Card className="p-4">
              <div className="flex items-center justify-between"><div className="text-[13px] font-medium">Fixed vs flexible</div><div className="l-note text-[11px]" style={{ color: t.textSoft }}>this month · tap to see what's in each</div></div>
              <div className="l-parts flex h-3 rounded-full overflow-hidden mt-3 gap-[2px]">
                <div style={{ flex: fixed, background: t.lux ? FLOW_COLORS.fixed : t.ink }} /><div style={{ flex: flex, background: t.lux ? FLOW_COLORS.flex : t.gold }} />
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3">
                {side("fixed", "Fixed", pf, fixed, t.lux ? FLOW_COLORS.fixed : t.ink, "commitments: bills, rent, installments, allowances")}
                {side("flex", "Flexible", 100 - pf, flex, t.lux ? FLOW_COLORS.flex : t.gold, t.lux ? "what you can cut back on" : "what you can cut back on · the home card's number")}
              </div>
              {list && (
                <div className="mt-3 pt-2" style={{ borderTop: `1px solid ${t.line}` }}>
                  {list.map((r) => (
                    <div key={r.cid} className="flex items-center justify-between py-1.5 text-[13px]">
                      <span className="flex items-center gap-2 min-w-0"><span className="rounded-full shrink-0" style={{ width: 8, height: 8, background: categoryHue(state.categories, r.cid) }} /><span className="truncate">{categoryPath(state.categories, r.cid)}</span></span>
                      <span className="font-semibold shrink-0 ms-2">{fmtNum(r.v)}</span>
                    </div>
                  ))}
                  {onSaveMonthCard && <button onClick={() => setMcOpen(true)} className="mt-2 text-[13px] font-medium" style={{ color: t.ink }}>Change what counts as fixed →</button>}
                </div>
              )}
            </Card>
          </div>
        );
      })()}
      {(() => {
        // Third bucket: savings, jamʿiyas and installments on assets — money that
        // left your accounts this month but wasn't spent.
        const saved = Object.entries(categorySaved(state, key, fxRates)).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
        const total = saved.reduce((s2, [, v]) => s2 + v, 0);
        if (!total) return null;
        return (
          <div className="px-4 mt-3">
            <Card className="p-4">
              <button onClick={() => setFfOpen(ffOpen === "saved" ? null : "saved")} className="w-full text-start">
                <div className="flex items-center justify-between"><div className="text-[13px] font-medium">Savings & installments</div><div className="l-note text-[11px]" style={{ color: t.textSoft }}>this month · not counted as spending</div></div>
                <div className="text-[20px] font-semibold mt-1 flex items-center gap-1" style={{ color: t.green }}>{fmtNum(total)}<ChevronDown size={15} style={{ transform: ffOpen === "saved" ? "rotate(180deg)" : "none", transition: "transform .2s" }} /></div>
                <div className="text-[11px]" style={{ color: t.textFaint }}>jamʿiyas, apartment installments, investing</div>
              </button>
              {ffOpen === "saved" && (
                <div className="mt-3 pt-2" style={{ borderTop: `1px solid ${t.line}` }}>
                  {saved.map(([cid, v]) => (
                    <div key={cid} className="flex items-center justify-between py-1.5 text-[13px]">
                      <span className="flex items-center gap-2 min-w-0"><span className="rounded-full shrink-0" style={{ width: 8, height: 8, background: categoryHue(state.categories, cid) }} /><span className="truncate">{categoryPath(state.categories, cid)}</span></span>
                      <span className="font-semibold shrink-0 ms-2">{fmtNum(v)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        );
      })()}
      {onSaveMonthCard && <MonthCardSheet open={mcOpen} onClose={() => setMcOpen(false)} state={state} currency={currency}
        spent={0} skipped={0} hideTotals onSave={onSaveMonthCard} />}

      <SectionTitle right={<MonthNav value={flowKey} onChange={setFlowKey} />}>Where the income went</SectionTitle>
      <div className="px-4">
        <Card className="p-3">
          <SalaryFlowChart flow={flow} />
          <div className="flex items-center justify-between px-1 pt-1 text-[11px]" style={{ color: t.textFaint }}>
            <span className="l-note">Tap a group to highlight it</span>
            {onReviewMonth && flowKey < thisMonthKey() && <button onClick={() => onReviewMonth(flowKey)} className="font-semibold" style={{ color: t.ink }}>Review this month →</button>}
          </div>
        </Card>
      </div>

      <SectionTitle right={<MonthNav value={calKey} onChange={setCalKey} />}>Spending calendar</SectionTitle>
      <div className="px-4">
        <Card className="p-4"><SpendCalendar key={calKey} state={state} monthKey={calKey} days={calDays} onOpenTx={onOpenTx} /></Card>
      </div>

      {(state.assets || []).length > 0 && (
        <>
          <SectionTitle>Net worth</SectionTitle>
          <div className="px-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[12px]" style={{ color: t.textSoft }}>Cash + assets</div>
                  <Amount value={netW} size="lg" />
                </div>
                <div className="text-right">
                  <div className="text-[12px]" style={{ color: t.textSoft }}>Assets gain/loss</div>
                  <div className="flex items-center gap-1 justify-end text-[14px] font-medium" style={{ fontFamily: FONT_DISPLAY, color: assetsGain >= 0 ? t.green : t.red }}>
                    {assetsGain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    {assetsGain >= 0 ? "+" : ""}{fmtNum(assetsGain)} {assetsGainPct !== null ? `(${assetsGain >= 0 ? "+" : ""}${Math.round(assetsGainPct)}%)` : ""}
                  </div>
                </div>
              </div>
              {assetBreakdown.length > 0 && (
                <div className="mt-4 pt-4 flex flex-col gap-2.5" style={{ borderTop: `1px solid ${t.line}` }}>
                  {assetBreakdown.map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-[12.5px]">
                      <span style={{ color: t.textSoft }}>{d.label}</span>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(d.value)}{dot(t)}{assetsVal > 0 ? Math.round((d.value / assetsVal) * 100) : 0}%</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      <SectionTitle>Income and expenses, 6 months</SectionTitle>
      <div className="px-4">
        <Card className="p-4">
          <div style={{ width: "100%", height: 180 }}>
            <ResponsiveContainer>
              <BarChart data={trendData} barGap={2}>
                <CartesianGrid vertical={false} stroke={t.line} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: t.textSoft }} axisLine={{ stroke: t.line }} tickLine={false} />
                <YAxis hide />
                <Tooltip formatter={(v) => fmtNum(v)} contentStyle={{ background: t.card, border: `1px solid ${t.line}`, borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill={t.green} radius={[3, 3, 0, 0]} />
                <Bar dataKey="Expense" fill={t.red} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[12px] mt-1" style={{ color: t.textSoft }}>Average monthly spending: {fmtNum(avgExpense)} {state.meta.currency}</div>
        </Card>
      </div>

      <SectionTitle>Category breakdown</SectionTitle>
      <div className="px-4 mb-3">
        <SelectPills
          value={catRange} onChange={setCatRange}
          options={[{ id: "month", label: "This month" }, { id: "all", label: "All time" }]}
        />
      </div>
      <div className="px-4">
        <Card className="p-4">
          {pieData.length === 0 ? (
            <div className="text-center py-6 text-[13px]" style={{ color: t.textFaint }}>
              {catRange === "all" ? "No expenses recorded yet." : "No expenses recorded this month yet."}
            </div>
          ) : t.lux ? (
            <div><div className="flex items-baseline justify-between mb-3"><span className="text-[14px]" style={{ color: t.textSoft }}>Total</span><Amount value={totalCat} size="lg" /></div>
              <Parts parts={pieData.map((d) => ({ v: d.value, color: categoryHue(state.categories, d.cid) }))} /></div>
          ) : (
            <div className="flex items-center">
              <div style={{ width: 120, height: 120 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={34} outerRadius={58} paddingAngle={2} stroke="none">
                      {pieData.map((d, i) => <Cell key={i} fill={categoryHue(state.categories, d.cid)} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 pl-3">
                <div className="text-[12px]" style={{ color: t.textSoft }}>Total</div>
                <Amount value={totalCat} size="lg" />
                <div className="text-[11px] mt-1" style={{ color: t.textFaint }}>Tap a group to see what's inside</div>
              </div>
            </div>
          )}
          {pieData.length > 0 && (
            <div className="mt-3">
              {pieData.map((d) => {
                const hue = categoryHue(state.categories, d.cid);
                const kids = childrenOf(state.categories, d.cid).map((c) => ({ c, v: catSpend[c.id] || 0 })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v);
                const own = catSpend[d.cid] || 0;
                const open = openGroup === d.cid;
                return (
                  <div key={d.cid} style={{ borderTop: `1px solid ${t.line}` }}>
                    <button onClick={() => setOpenGroup(open ? null : d.cid)} className="w-full flex items-center gap-2.5 py-2.5 text-left active:opacity-60">
                      <span className="rounded-[3px] shrink-0" style={{ width: 10, height: 10, background: hue }} />
                      <span className="flex-1 text-[13px] font-semibold truncate">{d.name}</span>
                      <span className="text-[12px]" style={{ color: t.textSoft }}>{totalCat > 0 ? Math.round((d.value / totalCat) * 100) : 0}%</span>
                      <span className="text-[13px] font-bold" style={{ fontVariantNumeric: "tabular-nums", minWidth: 64, textAlign: "right" }}>{fmtNum(d.value)}</span>
                      {kids.length > 0 ? (open ? <ChevronDown size={15} color={t.textSoft} /> : <ChevronRight size={15} color={t.textSoft} />) : <span style={{ width: 15 }} />}
                    </button>
                    {open && kids.length > 0 && (
                      <div className="pb-2.5 pl-5 flex flex-col gap-1.5">
                        {[...kids, ...(own > 0 ? [{ c: { id: "own", name: "Not sub-categorised" }, v: own }] : [])].map((k) => (
                          <div key={k.c.id} className="flex items-center gap-2">
                            <span className="text-[12px] truncate" style={{ width: 110, color: t.textSoft }}>{k.c.name}</span>
                            <div className="flex-1 rounded-full" style={{ height: 6, background: hue + "26" }}>
                              <div className="rounded-full" style={{ height: 6, width: `${(k.v / d.value) * 100}%`, background: hue }} />
                            </div>
                            <span className="text-[12px] font-semibold text-right" style={{ width: 58, fontVariantNumeric: "tabular-nums" }}>{fmtNum(k.v)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* RECEIPT ITEMS — from scanned receipts and order screenshots */}
      <SectionTitle>From your receipts</SectionTitle>
      <div className="px-4">
        <Card className="p-4">
          {receiptStats.count === 0 ? (
            <div className="flex items-center gap-3">
              <ScanLine size={20} color={t.textSoft} />
              <div className="text-[13px]" style={{ color: t.textSoft }}>
                Scan a supermarket receipt or a Noon / Amazon order when you add an expense, and the items show up here, so you see what you really spend on.
              </div>
            </div>
          ) : (
            <>
              <div className="text-[12px]" style={{ color: t.textSoft }}>{receiptStats.count} receipts{dot(t)}{receiptStats.itemCount} items{dot(t)}{fmtNum(receiptStats.total)} {state.meta.currency}</div>
              <div className="flex flex-col gap-2 mt-3">
                {receiptStats.groups.map((g, i) => (
                  <div key={g.group} className="flex items-center gap-2">
                    <span className="text-[12px] truncate" style={{ width: 110 }}>{g.group}</span>
                    <div className="flex-1 rounded-full" style={{ height: t.lux ? 4 : 8, background: t.lux ? "transparent" : t.bgAlt }}>
                      <div className={t.lux ? "" : "rounded-full"} style={{ height: t.lux ? 4 : 8, width: `${Math.max(0, (g.total / receiptStats.groups[0].total) * 100)}%`, background: t.lux ? CATEGORY_HUES[i % CATEGORY_HUES.length] : palette[i % palette.length] }} />
                    </div>
                    <span className="text-[12px] font-semibold text-right" style={{ width: 58, fontVariantNumeric: "tabular-nums" }}>{fmtNum(g.total)}</span>
                  </div>
                ))}
              </div>
              {receiptStats.topItems.length > 0 && (
                <div className="mt-4 pt-3" style={{ borderTop: `1px solid ${t.line}` }}>
                  <div className="text-[12px] font-semibold mb-2">Top items</div>
                  {receiptStats.topItems.map((it) => (
                    <div key={it.name} className="flex items-center justify-between py-1 text-[12.5px]">
                      <span className="truncate" style={{ maxWidth: "65%" }}>{it.name}{it.times > 1 ? <span style={{ color: t.textFaint }}> ×{it.times}</span> : null}</span>
                      <span className="font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(it.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      {budgetRows.length > 0 && (
        <>
          <SectionTitle>Budget utilization</SectionTitle>
          <div className="px-4">
            <Card className="p-4 flex flex-col gap-4">
              {budgetRows.map((b, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between text-[13px] mb-1.5">
                    <span className="font-medium">{b.cat?.name}</span>
                    <span style={{ color: t.textSoft }}>{Math.round(b.pct)}%</span>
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
