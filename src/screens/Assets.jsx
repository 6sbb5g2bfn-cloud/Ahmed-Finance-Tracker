import { useState, useEffect } from "react";
import { Plus, Gem, TrendingUp, TrendingDown, Trash2, RotateCcw } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, ASSET_TYPES } from "../lib/constants";
import { todayISO, fmtNum, fmtDate, uid } from "../lib/utils";
import { totalAssetsValue, totalAssetsCost, totalAssetsGain, assetGain, assetsByType, chartPalette, isInvestAccount, accountBalance, accountValue, investAccountsList } from "../lib/calculations";
import { L } from "../lib/i18n";
import { Screen, Card, Amount, EmptyState, IconBadge, FieldLabel, TextInput, SelectPills, PrimaryButton } from "../components/ui";
import { money, Num } from "../components/Wallet";
import { Dot, IconBtn, Parts } from "../components/Ledger";
import { Box, Item, Sec } from "./Hub";

const TYPE_AR = { Gold: "دهب", Property: "عقارات", Stocks: "أسهم", Other: "أخرى" };
const typeName = (id) => { const l = (ASSET_TYPES.find((x) => x.id === id) || ASSET_TYPES[0]).label; return TYPE_AR[l] ? L(l, TYPE_AR[l]) : l; };
const karatOf = (a) => (a.karat ? String(a.karat).replace(/k$/i, "") : "");

const KARATS = [
  { id: "24k", label: "24k" },
  { id: "22k", label: "22k" },
  { id: "21k", label: "21k" },
  { id: "18k", label: "18k" },
];

export function AssetForm({ state, initial, onSave, onCancel, onDelete }) {
  const t = useTheme();
  const [links, setLinks] = useState(() => Object.entries(state.meta.extras?.assetLinks || {}).filter(([, aid]) => initial && aid === initial.id).map(([pid]) => pid));
  const [name, setName] = useState(initial?.name || "");
  const [type, setType] = useState(initial?.type || "gold");
  const [currentValue, setCurrentValue] = useState(initial ? String(initial.currentValue) : "");
  const [costBasis, setCostBasis] = useState(initial ? String(initial.costBasis) : "");
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate || todayISO());
  const [notes, setNotes] = useState(initial?.notes || "");
  const [weightGrams, setWeightGrams] = useState(initial?.weightGrams != null ? String(initial.weightGrams) : "");
  const [karat, setKarat] = useState(initial?.karat || "21k");
  const [livePrices, setLivePrices] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceError, setPriceError] = useState(null);
  const canSave = name.trim().length > 0 && parseFloat(currentValue) > 0;

  const isGold = type === "gold";
  const currency = (state && state.meta && state.meta.currency) || "USD";

  const fetchLivePrice = async () => {
    setPriceLoading(true);
    setPriceError(null);
    try {
      const resp = await fetch(`/api/gold-price?currency=${encodeURIComponent(currency)}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't load live price");
      setLivePrices(data);
    } catch (e) {
      setPriceError(e.message || "Couldn't load live price");
    } finally {
      setPriceLoading(false);
    }
  };

  useEffect(() => {
    if (isGold) fetchLivePrice();
    // eslint-disable-next-line
  }, [isGold]);

  const pricePerGram = livePrices ? Number(livePrices[`price_gram_${karat}`]) : null;
  const grams = parseFloat(weightGrams) || 0;
  const liveComputedValue = pricePerGram && grams > 0 ? Math.round(pricePerGram * grams * 100) / 100 : null;
  const usingLiveValue = isGold && liveComputedValue != null;

  // Sync the auto-calculated value into currentValue whenever it changes, so
  // saving always uses the freshest figure without a separate "apply" step.
  useEffect(() => {
    if (usingLiveValue) setCurrentValue(String(liveComputedValue));
    // eslint-disable-next-line
  }, [liveComputedValue]);

  const cv = parseFloat(currentValue) || 0;
  const cb = parseFloat(costBasis) || 0;
  const gain = cv - cb;
  const gainPct = cb > 0 ? (gain / cb) * 100 : null;

  return (
    <div>
      <FieldLabel>Asset name</FieldLabel>
      <TextInput value={name} onChange={setName} placeholder="e.g. Gold bars, Apartment, Aramco shares" autoFocus />
      <div className="mt-5"><FieldLabel>Type</FieldLabel>
        <SelectPills value={type} onChange={setType} options={ASSET_TYPES} getLabel={(o) => o.label} />
      </div>

      {isGold ? (
        <>
          <div className="mt-5">
            <FieldLabel><span data-no-tr>{L("Weight, in grams", "الوزن بالجرام")}</span></FieldLabel>
            <TextInput type="number" inputMode="decimal" step="0.01" value={weightGrams} onChange={setWeightGrams} placeholder="0.00" />
          </div>
          <div className="mt-5">
            <FieldLabel>Karat</FieldLabel>
            <SelectPills value={karat} onChange={setKarat} options={KARATS} getLabel={(o) => o.label} />
          </div>

          {priceLoading && (
            <div className="mt-4 text-[12.5px]" style={{ color: t.textSoft }}>Loading live gold price&hellip;</div>
          )}

          {!priceLoading && livePrices && (
            <div className="mt-4 rounded-2xl p-4" style={{ background: t.ink }}>
              <div className="flex items-center justify-between">
                <span className="text-[10px]" style={{ color: "rgba(246,243,236,0.7)" }}>Live price ({karat})</span>
                <button onClick={fetchLivePrice} className="flex items-center gap-1 text-[10px]" style={{ color: "rgba(246,243,236,0.7)" }}>
                  <RotateCcw size={11} /> refresh
                </button>
              </div>
              <div className="text-[13px] mt-0.5" style={{ color: t.bg }}>
                {pricePerGram ? `${fmtNum(pricePerGram)} ${currency} / gram` : "Not available for this karat"}
              </div>
              {liveComputedValue != null && (
                <>
                  <div className="h-px my-2.5" style={{ background: "rgba(246,243,236,0.15)" }} />
                  <div className="text-[10px]" style={{ color: "rgba(246,243,236,0.7)" }}>Current value (auto-calculated)</div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, color: t.bg, marginTop: 2 }}>{fmtNum(liveComputedValue)} {currency}</div>
                </>
              )}
            </div>
          )}

          {!priceLoading && priceError && (
            <div className="mt-4">
              <div className="text-[12px] mb-2" style={{ color: t.red }}>Couldn't load a live price ({priceError}). Enter the value yourself for now.</div>
              <FieldLabel>Current value</FieldLabel>
              <TextInput type="number" inputMode="decimal" step="0.01" value={currentValue} onChange={setCurrentValue} placeholder="0.00" />
            </div>
          )}
        </>
      ) : (
        <div className="mt-5">
          <FieldLabel>Current value</FieldLabel>
          <TextInput type="number" inputMode="decimal" step="0.01" value={currentValue} onChange={setCurrentValue} placeholder="0.00" />
        </div>
      )}

      <div className="mt-5">
        <FieldLabel>What you paid</FieldLabel>
        <TextInput type="number" inputMode="decimal" step="0.01" value={costBasis} onChange={setCostBasis} placeholder="0.00" />
      </div>
      {(cv > 0 || cb > 0) && (
        <div className="mt-3 flex items-center gap-1.5 text-[12.5px]" style={{ color: gain >= 0 ? t.green : t.red }}>
          {gain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          <span>{gain >= 0 ? "+" : ""}{fmtNum(gain)} {gainPct !== null ? `(${gain >= 0 ? "+" : ""}${Math.round(gainPct)}%)` : ""}</span>
        </div>
      )}
      <div className="mt-5">
        <FieldLabel>Purchase date</FieldLabel>
        <TextInput type="date" value={purchaseDate} onChange={setPurchaseDate} />
      </div>
      {(() => {
        // Payments that build this asset: each payment adds to what you paid
        // (cost) and to its value. Saved in extras.assetLinks { paymentId: assetId }.
        const pays = [...(state.recurringPayments || []).filter((r) => r.active !== false), ...(state.installments || [])];
        if (!pays.length) return null;
        return (
          <div className="mt-5">
            <FieldLabel>Payments that add to this asset</FieldLabel>
            <div className="text-[11px] mb-2" style={{ color: t.textFaint }}>Pick its installments. Every time you mark one paid, the amount is added to this asset's cost and value.</div>
            <div className="flex flex-wrap gap-1.5">
              {pays.map((p) => {
                const on = links.includes(p.id);
                const other = !on && state.meta.extras?.assetLinks?.[p.id] && state.meta.extras.assetLinks[p.id] !== initial?.id;
                return (
                  <button key={p.id} onClick={() => setLinks(on ? links.filter((x) => x !== p.id) : [...links, p.id])} className="px-3 py-1.5 rounded-full text-[12px]"
                    style={{ background: on ? t.ink : "transparent", color: on ? "#fff" : t.text, border: `1px solid ${on ? t.ink : t.line}`, opacity: other ? 0.5 : 1 }}>{p.name}</button>
                );
              })}
            </div>
          </div>
        );
      })()}
      <div className="mt-5">
        <FieldLabel>Notes (optional)</FieldLabel>
        <TextInput value={notes} onChange={setNotes} placeholder="e.g. location, certificate #, broker" />
      </div>
      <div className="mt-6 flex gap-2">
        {initial && onDelete && <button onClick={onDelete} className="p-3 rounded-full active:opacity-60" style={{ border: `1px solid ${t.line}` }}><Trash2 size={18} color={t.red} /></button>}
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({
          id: initial?.id || uid(), name: name.trim(), type, currentValue: cv, costBasis: cb,
          purchaseDate: purchaseDate || null,
          weightGrams: isGold && grams > 0 ? grams : null,
          karat: isGold ? karat : null,
          notes: notes.trim(), createdAt: initial?.createdAt || todayISO(),
        }, links)}>{initial ? "Save changes" : "Add asset"}</PrimaryButton>
      </div>
    </div>
  );
}

// Works for any asset type. Gold assets (with a weight) ask how many grams
// were sold, so the remaining weight/value/cost basis scale down correctly;
// everything else asks for the percent of the holding sold. Either way, the
// proceeds you actually received drive the realized gain/loss - not just a
// proportional share of the current value, since the market may have moved.
export function SellAssetForm({ state, asset, onSave, onCancel }) {
  const t = useTheme();
  const isGold = asset.type === "gold" && asset.weightGrams != null && asset.weightGrams > 0;
  const [proceeds, setProceeds] = useState("");
  const [gramsSold, setGramsSold] = useState(isGold ? String(asset.weightGrams) : "");
  const [pctSold, setPctSold] = useState("100");
  const [accountId, setAccountId] = useState(state.accounts.find((a) => a.status === "active")?.id);
  const [date, setDate] = useState(todayISO());

  const fraction = isGold
    ? Math.min(1, Math.max(0, (parseFloat(gramsSold) || 0) / asset.weightGrams))
    : Math.min(1, Math.max(0, (parseFloat(pctSold) || 0) / 100));
  const proceedsNum = parseFloat(proceeds) || 0;
  const costBasisSold = Math.round(asset.costBasis * fraction * 100) / 100;
  const realizedGain = Math.round((proceedsNum - costBasisSold) * 100) / 100;
  const isFullSale = fraction >= 0.9999;
  const canSave = proceedsNum > 0 && fraction > 0 && accountId;

  return (
    <div>
      <div className="text-[13px] mb-4" style={{ color: t.textSoft }}>
        Selling <span style={{ color: t.text, fontWeight: 500 }}>{asset.name}</span>
      </div>

      <FieldLabel>Sale proceeds ({state.meta.currency})</FieldLabel>
      <TextInput type="number" inputMode="decimal" step="0.01" value={proceeds} onChange={setProceeds} placeholder="0.00" autoFocus />

      <div className="mt-5">
        {isGold ? (
          <>
            <FieldLabel>Grams sold (of {fmtNum(asset.weightGrams)}g held)</FieldLabel>
            <TextInput type="number" inputMode="decimal" step="0.01" value={gramsSold} onChange={setGramsSold} placeholder="0.00" />
          </>
        ) : (
          <>
            <FieldLabel>Percent of this holding sold</FieldLabel>
            <TextInput type="number" inputMode="decimal" step="1" value={pctSold} onChange={setPctSold} placeholder="100" />
          </>
        )}
      </div>

      <div className="mt-5">
        <FieldLabel>Account receiving the money</FieldLabel>
        <SelectPills options={state.accounts.filter((a) => a.status === "active")} value={accountId} onChange={setAccountId} getLabel={(a) => a.name} />
      </div>

      <div className="mt-5">
        <FieldLabel>Date</FieldLabel>
        <TextInput type="date" value={date} onChange={setDate} />
      </div>

      {proceedsNum > 0 && fraction > 0 && (
        <div className="mt-5 rounded-2xl p-4" style={{ background: t.ink }}>
          <div className="text-[10px]" style={{ color: "rgba(246,243,236,0.7)" }}>Realized gain / loss on this sale</div>
          <div className="flex items-center gap-1.5 mt-1" style={{ color: realizedGain >= 0 ? "#8FD19E" : "#E08585" }}>
            {realizedGain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18 }}>{realizedGain >= 0 ? "+" : ""}{fmtNum(realizedGain)} {state.meta.currency}</span>
          </div>
          <div className="mt-1.5 text-[11px]" style={{ color: "rgba(246,243,236,0.7)" }}>
            {isFullSale ? "This sells the entire holding. The asset will be removed." : `Keeps the remaining ${isGold ? fmtNum(asset.weightGrams * (1 - fraction)) + "g" : Math.round((1 - fraction) * 100) + "%"} on your Assets list.`}
          </div>
        </div>
      )}

      <div className="mt-6">
        <PrimaryButton full disabled={!canSave} onClick={() => onSave({ proceeds: proceedsNum, fraction, date, accountId, isFullSale })}>
          Confirm sale
        </PrimaryButton>
      </div>
    </div>
  );
}

export default function AssetsScreen({ state, fxRates = {}, onAdd, onEdit, onSell, onToggleGoldAuto, onOpen, onOpenAccount }) {
  const t = useTheme();
  const assets = state.assets || [];
  const value = totalAssetsValue(state, fxRates);
  const cost = totalAssetsCost(state, fxRates);
  const gain = totalAssetsGain(state, fxRates);
  const gainPct = cost > 0 ? (gain / cost) * 100 : null;
  const breakdown = assetsByType(state, fxRates);
  const palette = chartPalette(t);

  if (t.lux) {
    const cur = state.meta.currency, inv = state.accounts.filter((a) => a.status === "active" && isInvestAccount(state, a.id));
    const inks = { gold: "#C79A2B", property: "#4F86A3", stocks: "#8A6CB0", other: "#7C8590" }, rows = [...breakdown].sort((a, b) => b.value - a.value);
    const ga = state.meta.extras?.goldAuto || {}, hasGold = assets.some((a) => a.type === "gold" && a.weightGrams > 0), on = !ga.off;
    const empty = !assets.length && !inv.length;
    return (
      <Screen band={{ look: "gold", seal: "sun", name: L("Assets", "الأصول"), amount: value, right: <IconBtn label={L("Add asset", "ضيف أصل")} onClick={onAdd}><Plus size={24} /></IconBtn>, sub: L(`${cur} in all`, `${cur} في الإجمالي`),
        foot: cost > 0 ? L(`${gain >= 0 ? "Up" : "Down"} ${money(Math.abs(gain))} on the ${money(cost)} you paid (${Math.abs(gainPct).toFixed(1)}%)`, `${gain >= 0 ? "زادت" : "قلّت"} ${money(Math.abs(gain))} على ${money(cost)} دفعتهم (${Math.abs(gainPct).toFixed(1)}%)`) : null }}>
        <div data-no-tr>
          {empty && <EmptyState title={L("No assets yet", "مفيش أصول لسه")} subtitle={L("Track gold, property, stocks and other holdings alongside your cash.", "تابع الدهب والعقارات والأسهم جنب الكاش.")} actionLabel={L("Add asset", "ضيف أصل")} onAction={onAdd} />}
          {rows.length > 1 && <>
            <Sec>{L("What it’s in", "موجودة في إيه")}</Sec>
            <div className="px-4"><Parts parts={rows.map((d) => ({ v: d.value, color: inks[d.type] }))} />
              {rows.map((d, i) => (
                <div key={d.type} className="flex items-center gap-3 text-[15px]" style={{ minHeight: 44, borderBottom: i === rows.length - 1 ? "none" : `1px solid ${t.line}` }}>
                  <span className="flex-1 flex items-center"><Dot color={inks[d.type]} />{typeName(d.type)}</span>
                  <span className="text-[13px]" style={{ color: t.textSoft }}>{Math.round((d.value / Math.max(1, value)) * 100)}%</span><span className="font-semibold text-end" style={{ minWidth: 92 }}>{money(d.value)}</span>
                </div>))}
            </div></>}
          {assets.length > 0 && <><Sec>{L("One by one", "واحد واحد")}</Sec>
            <Box>{assets.map((a, i) => { const g = assetGain(a); return <Item key={a.id} last={i === assets.length - 1} title={a.name} value={money(a.currentValue)} onClick={() => (onOpen ? onOpen(a) : onEdit(a))}
              sub={a.type === "gold" && a.weightGrams > 0 ? `${fmtNum(a.weightGrams)} ${L("g", "جرام")}${a.karat ? L(`, ${karatOf(a)}k`, `، عيار ${karatOf(a)}`) : ""}` : typeName(a.type)}
              valueSub={g != null && Math.abs(g) >= 1 ? <span style={{ color: g >= 0 ? t.green : t.red }}><Num>{g >= 0 ? "+" : "−"}{money(Math.abs(g))}</Num></span> : ""} />; })}</Box></>}
          {inv.length > 0 && <><Sec>{L("Stocks and funds", "أسهم وصناديق")}</Sec>
            <Box>{inv.map((a, i) => { const put = accountBalance(state, a.id), val = accountValue(state, a.id), g = val - put; return <Item key={a.id} last={i === inv.length - 1} title={a.name} value={money(val)} onClick={() => onOpenAccount?.(a)}
              sub={L(`You put in ${money(put)}${a.currency && a.currency !== cur ? ` ${a.currency}` : ""}`, `حطيت ${money(put)}${a.currency && a.currency !== cur ? ` ${a.currency}` : ""}`)} valueSub={Math.abs(g) >= 1 ? <span style={{ color: g >= 0 ? t.green : t.red }}><Num>{g >= 0 ? "+" : "−"}{money(Math.abs(g))}</Num></span> : ""} />; })}</Box></>}
          {hasGold && onToggleGoldAuto && (
            <button onClick={() => onToggleGoldAuto(!on)} aria-pressed={on} className="px-4 mt-8 w-full flex items-center justify-between gap-4 text-start">
              <span><span className="block text-[15px]">{L("Update the gold value every morning", "حدّث قيمة الدهب كل يوم الصبح")}</span>
                <span className="block text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{ga.p24 ? L(`24k is ${fmtNum(ga.p24)} a gram today, before the shop’s margin`, `عيار 24 النهارده ${fmtNum(ga.p24)} للجرام، من غير مصنعية`) : L("From today’s price per gram", "من سعر الجرام النهارده")}</span></span>
              <span className="shrink-0 rounded-full relative" style={{ width: 44, height: 26, background: on ? t.ink : t.lineStrong, transition: "background .2s" }}><span className="absolute top-[3px] rounded-full bg-white" style={{ width: 20, height: 20, left: on ? 21 : 3, transition: "left .2s" }} /></span>
            </button>)}
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="l-head px-4 pt-6 flex items-center justify-between">
        <div className="l-title text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Assets</div>
        <button onClick={onAdd} className="l-round p-2.5 rounded-full active:opacity-60" style={{ background: t.card, border: `1px solid ${t.line}` }}>
          <Plus size={17} color={t.text} />
        </button>
      </div>

      {assets.length === 0 && !investAccountsList(state).length ? (
        <EmptyState icon={<Gem size={34} strokeWidth={1.3} />} title="No assets yet" subtitle="Track gold, property, stocks and other holdings alongside your cash." actionLabel="Add asset" onAction={onAdd} />
      ) : (
        <>
          <div className="px-4 mt-3">
            <div className="text-[12px]" style={{ color: t.textSoft }}>Total assets value</div>
            <div className="mt-1"><Amount value={value} size="xxl" /> <span className="text-[13px]" style={{ color: t.textSoft }}>{state.meta.currency}</span></div>
            <div className="flex items-center gap-1.5 mt-1.5 text-[12.5px]" style={{ color: gain >= 0 ? t.green : t.red }}>
              {gain >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              <span>{gain >= 0 ? "+" : ""}{fmtNum(gain)} {state.meta.currency} {gainPct !== null ? `(${gain >= 0 ? "+" : ""}${Math.round(gainPct)}%)` : ""} vs. {fmtNum(cost)} invested</span>
            </div>
          </div>

          {(() => {
            const hasGold = assets.some((a) => a.type === "gold" && a.weightGrams > 0);
            if (!hasGold || !onToggleGoldAuto) return null;
            const ga = state.meta.extras?.goldAuto || {};
            const on = !ga.off;
            return (
              <div className="px-4 mt-3">
                <button onClick={() => onToggleGoldAuto(!on)} className="w-full flex items-center justify-between rounded-2xl px-3.5 py-3 text-start" style={{ background: t.card, border: `1px solid ${t.line}` }}>
                  <span>
                    <span className="block text-[13.5px] font-medium">Update gold value every morning</span>
                    <span className="block text-[11.5px]" style={{ color: t.textSoft }}>{ga.p24 ? `Today 24K ${fmtNum(ga.p24)} / g${ga.p21 ? ` · 21K ${fmtNum(ga.p21)}` : ""} · spot price, without shop margin` : "Uses today's spot price per gram for gold with a weight"}</span>
                  </span>
                  <span className="shrink-0 ms-3 rounded-full relative" style={{ width: 42, height: 24, background: on ? t.ink : t.line }}>
                    <span className="absolute top-[3px] rounded-full bg-white" style={{ width: 18, height: 18, left: on ? 21 : 3, transition: "left .2s" }} />
                  </span>
                </button>
              </div>
            );
          })()}

          {breakdown.length > 1 && (
            <div className="px-4 mt-4">
              <Card className="p-4">
                <div className="flex items-center">
                  <div style={{ width: 110, height: 110 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={breakdown} dataKey="value" nameKey="label" innerRadius={32} outerRadius={54} paddingAngle={2} stroke="none">
                          {breakdown.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5 pl-2">
                    {breakdown.map((d, i) => (
                      <div key={i} className="flex items-center justify-between text-[12px]">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: palette[i % palette.length] }} />
                          <span className="truncate" style={{ color: t.textSoft }}>{d.label}</span>
                        </div>
                        <span style={{ fontVariantNumeric: "tabular-nums" }}>{value > 0 ? Math.round((d.value / value) * 100) : 0}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>
          )}

          <div className="l-list px-4 mt-4 flex flex-col gap-3">
            {assets.map((a) => {
              const meta = ASSET_TYPES.find((tp) => tp.id === a.type) || ASSET_TYPES[0];
              const Icon = meta.icon;
              const g = assetGain(a); // nothing paid (a gift): no gain to show
              return (
                <Card key={a.id} className="p-4">
                  <div className="flex items-center justify-between cursor-pointer" onClick={() => (onOpen ? onOpen(a) : onEdit(a))}>
                    <div className="flex items-center gap-3">
                      <IconBadge bg={t.bgAlt} size={40}><Icon size={18} color={t.text} strokeWidth={1.7} /></IconBadge>
                      <div>
                        <div className="text-[14px] font-medium">{a.name}</div>
                        <div className="text-[12px]" style={{ color: t.textSoft }}>{meta.label}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <Amount value={a.currentValue} size="base" />
                      {g != null && <div className="text-[11px] mt-0.5" style={{ color: g >= 0 ? t.green : t.red }}>{g >= 0 ? "+" : ""}{fmtNum(g)}</div>}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onSell(a); }}
                    className="mt-3 w-full py-2 rounded-full text-[12px] font-medium"
                    style={{ background: t.bgAlt, color: t.text }}
                  >
                    Sell
                  </button>
                </Card>
              );
            })}
          </div>
          {(() => {
            // Investment accounts (Thndr Clouds, Darahim…) live in Accounts; their gain shows here too.
            const inv = state.accounts.filter((a) => a.status === "active" && isInvestAccount(state, a.id));
            if (!inv.length) return null;
            return (
              <div className="px-4 mt-5">
                <div className="text-[13px] font-semibold mb-2">Stocks & funds <span className="font-normal" style={{ color: t.textSoft }}>· counted in your assets</span></div>
                <Card className="p-4 flex flex-col gap-2.5">
                  {inv.map((a) => {
                    const put = accountBalance(state, a.id), val = accountValue(state, a.id), g = val - put;
                    return (
                      <div key={a.id} className="flex items-center justify-between text-[13px] cursor-pointer active:opacity-60" onClick={() => onOpenAccount?.(a)}>
                        <div><div className="font-medium">{a.name}</div><div className="text-[11px]" style={{ color: t.textSoft }}>put in {fmtNum(put)} {a.currency || state.meta.currency}</div></div>
                        <div className="text-right"><Amount value={val} size="base" /><div className="text-[11px]" style={{ color: g >= 0 ? t.green : t.red }}>{g >= 0 ? "+" : ""}{fmtNum(g)}{put > 0 ? ` (${g >= 0 ? "+" : ""}${((g / put) * 100).toFixed(1)}%)` : ""}</div></div>
                      </div>
                    );
                  })}
                  <div className="text-[11px]" style={{ color: t.textFaint }}>Money you transfer in or out moves the value by itself. Update the market value from the account page.</div>
                </Card>
              </div>
            );
          })()}
        </>
      )}
      <div className="h-6" />
    </Screen>
  );
}
/* One asset as its own page: value, what you paid, the gain, and its details. */
export function AssetPage({ state, assetId, onEdit, onSell }) {
  const t = useTheme();
  const a = (state.assets || []).find((x) => x.id === assetId);
  if (!a) return <Screen><div className="px-4 pt-6 text-[14px]" style={{ color: t.textSoft }}>This asset isn't there any more.</div></Screen>;
  const meta = ASSET_TYPES.find((tp) => tp.id === a.type) || ASSET_TYPES[0];
  const g = (a.currentValue || 0) - (a.costBasis || 0);
  const links = Object.entries(state.meta.extras?.assetLinks || {}).filter(([, aid]) => aid === a.id).map(([pid]) => state.recurringPayments.find((r) => r.id === pid)).filter(Boolean);
  const ga = state.meta.extras?.goldAuto;
  const Line = ({ k, v }) => <div className="flex justify-between gap-3 py-2.5 text-[13.5px]" style={{ borderBottom: `1px solid ${t.line}` }}><span style={{ color: t.textSoft }}>{k}</span><span className="font-semibold text-end">{v}</span></div>;
  const pct = a.costBasis > 0 ? ((Math.abs(g) / a.costBasis) * 100).toFixed(1) : 0;
  return (
    <Screen band={{ look: "gold", seal: "sun", name: a.name, amount: a.currentValue || 0, sub: L(`${state.meta.currency}, ${typeName(a.type).toLowerCase()}`, `${state.meta.currency}، ${typeName(a.type)}`),
      foot: a.costBasis > 0 && Math.abs(g) >= 1 ? L(`${g >= 0 ? "Up" : "Down"} ${money(Math.abs(g))} on what you paid (${pct}%)`, `${g >= 0 ? "زاد" : "قلّ"} ${money(Math.abs(g))} على اللي دفعته (${pct}%)`) : null }}>
      {!t.lux && <div className="px-4 pt-5">
        <div className="text-[22px] font-bold leading-tight" style={{ fontFamily: FONT_DISPLAY }}><bdi data-no-tr>{a.name}</bdi></div>
        <div className="text-[12.5px] mt-1" style={{ color: t.textSoft }}>{meta.label}</div>
      </div>}
      <div className="px-4 mt-4">
        {!t.lux && <Card className="p-4">
          <div className="text-[12.5px]" style={{ color: t.textSoft }}>Value now</div>
          <div className="mt-0.5"><Amount value={a.currentValue || 0} size="xl" /> <span className="text-[13px]" style={{ color: t.textSoft }}>{state.meta.currency}</span></div>
          {a.costBasis > 0 && <div className="text-[12.5px] mt-1" style={{ color: g >= 0 ? t.green : t.red }}>{g >= 0 ? "▲ +" : "▼ −"}{fmtNum(Math.abs(Math.round(g)))} ({((g / a.costBasis) * 100).toFixed(1)}%) vs what you paid</div>}
        </Card>}
        <Card className="px-4 py-1.5 mt-3">
          <Line k="Paid" v={a.costBasis > 0 ? fmtNum(Math.round(a.costBasis)) : "—"} />
          {a.purchaseDate && <Line k="Since" v={fmtDate(a.purchaseDate, { day: "numeric", month: "short", year: "numeric" })} />}
          {a.weightGrams > 0 && <Line k="Weight" v={`${fmtNum(a.weightGrams)} g${a.karat ? `${t.lux ? ", " : " · "}${karatOf(a)}k` : ""}`} />}
          {a.type === "gold" && a.weightGrams > 0 && <Line k="Price" v={ga && !ga.off ? "Updates every morning" : "Updated by hand"} />}
          {links.length > 0 && <Line k="Grows with" v={<bdi>{links.map((r) => r.name).join(", ")}</bdi>} />}
          {a.notes && <Line k="Notes" v={<bdi>{a.notes}</bdi>} />}
        </Card>
        <div className={t.lux ? "flex gap-2 mt-8" : "flex gap-2 mt-3"}>
          <button onClick={() => onEdit(a)} className="l-btn flex-1 py-3 rounded-2xl text-[14px] font-semibold" style={{ background: t.lux ? t.ink : t.card, border: `1px solid ${t.lux ? t.ink : t.line}`, color: t.lux ? "#fff" : t.ink }}>Edit</button>
          <button onClick={() => onSell(a)} className="l-btn flex-1 py-3 rounded-2xl text-[14px] font-semibold" style={{ background: t.lux ? "transparent" : t.bgAlt, border: t.lux ? `1px solid ${t.lineStrong}` : "none", color: t.text }}>Sell</button>
        </div>
      </div>
    </Screen>
  );
}
