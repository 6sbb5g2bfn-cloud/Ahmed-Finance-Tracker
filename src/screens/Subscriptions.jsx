import { useMemo } from "react";
import { Repeat } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY } from "../lib/constants";
import { fmtNum, fmtDate, daysBetween, todayISO } from "../lib/utils";
import { findSubscriptions } from "../lib/subscriptions";
import { Screen, Card, EmptyState } from "../components/ui";
import BrandLogo from "../components/BrandLogo";
import { L } from "../lib/i18n";
import { Box, Head } from "./Hub";

export default function SubscriptionsScreen({ state, fxRates, onTrack, onHide }) {
  const t = useTheme();
  const hidden = state.meta.extras?.subsHidden || [];
  const subs = useMemo(() => findSubscriptions(state, fxRates).filter((x) => !hidden.includes(x.key)), [state, fxRates]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = subs.reduce((s, x) => s + x.monthly, 0);
  const cur = state.meta.currency;
  if (t.lux && subs.length) return (
    <Screen>
      <Head title={L("Subscriptions", "الاشتراكات")} />
      <div className="px-4 mt-3 mb-6" data-no-tr>
        <div className="l-fig">{fmtNum(Math.round(total))}</div>
        <div className="text-[13.5px]" style={{ color: t.textSoft }}>{L(`${cur} a month, about ${fmtNum(Math.round(total * 12))} a year`, `${cur} في الشهر، حوالي ${fmtNum(Math.round(total * 12))} في السنة`)}</div>
      </div>
      <Box>{subs.map((s, i) => (
        <div key={s.key} data-no-tr className="flex items-center gap-4" style={{ minHeight: 72, padding: "11px 0", borderBottom: i === subs.length - 1 ? "none" : `1px solid ${t.line}` }}>
          <div className="flex-1 min-w-0">
            <div dir="auto" className="l-cut text-[15px] font-semibold truncate">{s.name}</div>
            <div className="text-[12.5px] mt-0.5" style={{ color: t.textSoft }}>{s.next < todayISO() ? L(`Expected ${fmtDate(s.next)}`, `كانت متوقعة ${fmtDate(s.next)}`) : L(`Next ${fmtDate(s.next)}`, `الجاية ${fmtDate(s.next)}`)}{s.months === 2 ? L(", seen twice", "، ظهرت مرتين") : ""}</div>
          </div>
          <div className="shrink-0 text-end"><div className="text-[15px] font-semibold">{fmtNum(s.amount)}{s.currency !== cur && <span className="text-[12px] font-medium" style={{ color: t.textSoft }}> {s.currency}</span>}</div>
            {s.tracked ? <div className="text-[13px] mt-0.5" style={{ color: t.green }}>{L("Reminder on", "التذكير شغال")}</div>
              : <div className="flex justify-end gap-4 text-[13px]" style={{ marginBottom: -5 }}><button onClick={() => onHide(s.key)} className="active:opacity-60" style={{ color: t.textSoft, padding: "5px 0" }}>{L("Hide", "اخفيه")}</button><button onClick={() => onTrack(s)} className="active:opacity-60" style={{ color: t.blue, padding: "5px 0" }}>{L("Remind me", "فكّرني")}</button></div>}</div>
        </div>))}</Box>
      <div className="px-4 mt-3 text-[13px]" style={{ color: t.textSoft }} data-no-tr>{L("A reminder adds it to Recurring, so it counts as a commitment too.", "التذكير بيضيفها للمتكرر، فبتتحسب التزام كمان.")}</div>
    </Screen>
  );
  return (
    <Screen>
      <div className="l-head l-title px-4 pt-6 text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Subscriptions</div>
      {subs.length === 0 ? (
        <EmptyState icon={<Repeat size={34} strokeWidth={1.3} />} title="Nothing repeating found yet" subtitle="Payments to the same place for about the same amount, 3 months or more, show up here." />
      ) : (
        <div className="px-4 mt-3">
          <Card className="p-4">
            <div className="text-[12px]" style={{ color: t.textSoft }}>You pay every month</div>
            <div className="text-[28px] font-extrabold tabular-nums">{fmtNum(total)} <span className="text-[13px] font-semibold" style={{ color: t.textSoft }}>{cur}</span></div>
            <div className="text-[12px]" style={{ color: t.textSoft }}>≈ {fmtNum(total * 12)} a year · {subs.length} found</div>
            {subs.map((s) => {
              const days = daysBetween(todayISO(), s.next);
              return (
                <div key={s.key} className="flex items-center gap-3 py-3" style={{ borderTop: `1px solid ${t.line}`, marginTop: 8 }}>
                  {s.brand ? <BrandLogo brand={s.brand} size={36} /> : <span className="rounded-xl flex items-center justify-center font-extrabold text-white shrink-0" style={{ width: 36, height: 36, background: t.ink }}>{s.name[0]?.toUpperCase()}</span>}
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-semibold truncate">{s.name}{s.months === 2 && <span className="ms-1.5 text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: t.bgAlt, color: t.textSoft }}>maybe</span>}</div>
                    <div className="text-[11.5px]" style={{ color: t.textSoft }}>{fmtNum(s.amount)} {s.currency} / month · {s.months} months · next ~{fmtDate(s.next)}{days >= 0 && days <= 5 ? " · soon" : ""}</div>
                  </div>
                  {s.tracked ? <span className="text-[11px] font-semibold px-2 py-1 rounded-full" style={{ background: t.bgAlt, color: t.green }}>Tracked ✓</span>
                    : <div className="flex flex-col gap-1 shrink-0 items-end">
                        <button onClick={() => onTrack(s)} className="text-[11.5px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: t.ink, color: "#fff" }}>Remind me</button>
                        <button onClick={() => onHide(s.key)} className="text-[11px]" style={{ color: t.textFaint }}>Not a subscription</button>
                      </div>}
                </div>
              );
            })}
          </Card>
          <div className="text-[11.5px] mt-2 px-1" style={{ color: t.textFaint }}>"Remind me" adds it to Recurring, so you get a reminder before each payment and it counts as a commitment.</div>
        </div>
      )}
    </Screen>
  );
}
