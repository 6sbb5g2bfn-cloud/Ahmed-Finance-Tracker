import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum } from "../lib/utils";
import { L } from "../lib/i18n";
import { feeCategory, instaFee, lastFee, paysByInsta } from "../lib/fees";
import { AmountInput, CalcPad, CalcToggle } from "./Calc";
import { FieldLabel } from "./ui";

const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* What the bank took to move the money or to pay. It goes on top of the amount.
   `quick` is a figure to take in one tap; with `follow` it's worked out from the amount, and stays in
   step with it until you type your own. */
export function FeeBox({ value, onChange, amount, arrives, from, to, quick, follow, startOn, category, move = true }) {
  const t = useTheme();
  const [open, setOpen] = useState(!!value || !!startOn), [pad, setPad] = useState(false), [auto, setAuto] = useState(!!startOn && !value);
  const cur = from.currency, fee = parseFloat(value) || 0, name = move ? L("Transfer fee", "رسوم التحويل") : L("Fee", "الرسوم"), link = { color: t.lux ? t.blue : t.ink };
  useEffect(() => { if (auto) onChange(quick?.value > 0 ? String(quick.value) : ""); }, [auto, quick?.value]); // eslint-disable-line react-hooks/exhaustive-deps
  const take = () => { if (follow) setAuto(true); else onChange(String(quick.value)); setOpen(true); };
  const chip = quick?.value > 0 && <button type="button" onClick={take} className="shrink-0 text-[13.5px] active:opacity-60" style={{ minHeight: open ? 40 : 52, ...link }}>{quick.label}<bdi>{fmtNum(quick.value)}</bdi></button>;
  if (!open) return (
    <div data-no-tr className="mt-5 flex items-center justify-between gap-3" style={{ borderBlock: `1px solid ${t.line}` }}>
      <button type="button" onClick={() => setOpen(true)} className="flex-1 flex items-center gap-2.5 text-start text-[14px] font-semibold active:opacity-60" style={{ minHeight: 52, color: t.text }}><Plus size={19} color={t.text} />{move ? L("Add a transfer fee", "ضيف رسوم التحويل") : L("Add a fee", "ضيف رسوم")}</button>
      {chip}
    </div>
  );
  return (
    <div data-no-tr className="mt-5">
      <FieldLabel>{name}</FieldLabel>
      <div className="flex items-center gap-2" style={{ borderBottom: `1px solid ${t.lineStrong}` }}>
        <AmountInput autoFocus={!value && !startOn} placeholder="0" value={value} onChange={(v) => { setAuto(false); onChange(v); }} aria-label={name} className="flex-1 min-w-0 bg-transparent outline-none py-1"
          style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: t.lux ? 300 : 600, color: t.text }} />
        <span className="text-[13px]" style={{ color: t.textSoft }}>{cur}</span>
        <CalcToggle open={pad} onClick={() => setPad(!pad)} />
        <button type="button" onClick={() => { setAuto(false); onChange(""); setOpen(false); }} aria-label={L("No fee", "من غير رسوم")} className="shrink-0 flex items-center justify-center active:opacity-60" style={{ width: 40, height: 44, marginInlineEnd: -8 }}><X size={20} color={t.textSoft} /></button>
      </div>
      {pad && <CalcPad value={value} onChange={(v) => { setAuto(false); onChange(v); }} onDone={() => setPad(false)} />}
      {follow && !auto && quick?.value > 0 && quick.value !== fee && chip}
      {fee > 0 && amount > 0 && <div className="mt-2 text-[13px]" style={{ color: t.textSoft, lineHeight: "20px" }}>
        <div>{L(<><bdi>{from.name}</bdi> goes down by <b style={{ color: t.text }}><bdi>{fmtNum(cents(amount + fee))} {cur}</bdi></b></>, <>هينقص من <bdi>{from.name}</bdi> <b style={{ color: t.text }}><bdi>{fmtNum(cents(amount + fee))} {cur}</bdi></b></>)}
          {arrives > 0 && to && L(<>, and <bdi>{to.name}</bdi> gets <bdi>{fmtNum(arrives)} {to.currency}</bdi></>, <>، وهيوصل <bdi>{to.name}</bdi> <bdi>{fmtNum(arrives)} {to.currency}</bdi></>)}.</div>
        <div>{move ? L(<>Only the fee counts as spending{category && <>, under <bdi>{category}</bdi></>}.</>, <>الرسوم بس هي اللي تتحسب مصروف{category && <>، في <bdi>{category}</bdi></>}.</>)
          : L(<>The fee is saved on its own{category && <>, under <bdi>{category}</bdi></>}.</>, <>الرسوم بتتسجّل لوحدها{category && <>، في <bdi>{category}</bdi></>}.</>)}</div>
      </div>}
    </div>
  );
}

/* The same, on something you pay for. From an Egyptian bank account it offers InstaPay's own fee. */
export function PayFee({ state, account, amount, value, onChange, categoryId, startOn }) {
  if (!account) return null;
  const main = state.meta.currency, insta = paysByInsta(account, main), last = insta ? 0 : lastFee(state, account.id), at = categoryId || feeCategory(state);
  return <FeeBox key={insta ? "i" : "o"} move={false} value={value} onChange={onChange} amount={amount} from={{ name: account.name, currency: account.currency || main }} follow={insta} startOn={startOn && insta}
    quick={insta ? { label: L("InstaPay, ", "انستا باي، "), value: instaFee(amount) } : last > 0 ? { label: L("Like last time, ", "زي آخر مرة، "), value: last } : null}
    category={state.categories.find((c) => c.id === at)?.name} />;
}
