import { useMemo, useState } from "react";
import { useTheme } from "../context/ThemeContext";
import { fmtNum, fmtDate } from "../lib/utils";
import { categoryPath } from "../lib/categories";
import { dateLocale, L } from "../lib/i18n";
import { ChevronDown } from "lucide-react";
import { Dot, Parts, Total, dot } from "./Ledger";
import { money } from "./Wallet";

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  r = Math.round(r + (255 - r) * k); g = Math.round(g + (255 - g) * k); b = Math.round(b + (255 - b) * k);
  return `rgb(${r},${g},${b})`;
};
const short = (s, n = 16) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const k = (v) => (v >= 1000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1).replace(/\.0$/, "") + "k" : String(Math.round(v)));

/* The same flow as a ledger page: what came in, then where it went, each group opening to its items. */
function FlowPage({ flow }) {
  const t = useTheme();
  const [open, setOpen] = useState(null);
  const row = { minHeight: 48, borderBottom: `1px solid ${t.line}` };
  return (
    <div>
      {flow.sources.map((s) => <div key={s.id} className="flex items-center justify-between text-[15px]" style={row}><span style={{ color: t.textSoft }}>{s.name}</span><span className="font-semibold">{money(s.v)}</span></div>)}
      <div className="mt-5 mb-1"><Parts parts={flow.groups.map((g) => ({ v: g.v, color: g.c }))} /></div>
      {flow.groups.map((g, i) => (
        <div key={g.id} style={{ borderBottom: i === flow.groups.length - 1 ? "none" : `1px solid ${t.line}` }}>
          <button onClick={() => setOpen(open === g.id ? null : g.id)} aria-expanded={open === g.id} className="w-full flex items-center gap-3 text-[15px] text-start active:opacity-60" style={{ minHeight: 48 }}>
            <span className="flex-1 min-w-0 flex items-center"><Dot color={g.c} /><span className="truncate">{g.name}</span>{g.items?.length > 0 && <ChevronDown size={16} className="ms-1.5 shrink-0" color={t.textFaint} style={{ transform: open === g.id ? "rotate(180deg)" : "none", transition: "transform .2s" }} />}</span>
            <span className="text-[13px]" style={{ color: t.textSoft }}>{Math.round((g.v / Math.max(1, flow.total)) * 100)}%</span><span className="font-semibold text-end" style={{ minWidth: 76 }}>{money(g.v)}</span>
          </button>
          {open === g.id && <div className="pb-3" style={{ paddingInlineStart: 17 }}>{g.items.map((it, j) => <div key={it.id + j} className="flex justify-between gap-3 py-1 text-[13.5px]" style={{ color: t.textSoft }}><span className="truncate"><bdi>{it.name}</bdi></span><span>{money(it.v)}</span></div>)}</div>}
        </div>
      ))}
      <Total label={L("Out in all", "إجمالي اللي خرج")} value={money(flow.total)} />
    </div>
  );
}

/* Sankey: income (and balance, if you spent more) → groups → items. Tap a group to highlight it. */
export function SalaryFlowChart({ flow }) {
  const t = useTheme();
  const [focus, setFocus] = useState(null);
  const layout = useMemo(() => {
    const H = 380, GAP = 6, W = 9, X = [4, 132, 232];
    const col2 = flow.groups.flatMap((g) => g.items.map((it, i) => ({ ...it, g: g.id, c: shade(g.c, Math.min(0.45, i * 0.12)) })));
    const maxN = Math.max(col2.length, flow.groups.length, flow.sources.length);
    const scale = (H - 10 - GAP * (maxN - 1)) / Math.max(1, flow.total);
    const place = (col, x) => { const tot = col.reduce((s, n) => s + n.v * scale, 0) + GAP * (col.length - 1); let y = (H - tot) / 2; return col.map((n) => { const o = { ...n, x, y, h: Math.max(1.5, n.v * scale) }; y += o.h + GAP; return o; }); };
    const c0 = place(flow.sources, X[0]), c1 = place(flow.groups, X[1]), c2 = place(col2, X[2]);
    const links = [];
    // sources → groups, filled in order
    const srcLeft = c0.map((s) => ({ ...s, rem: s.v, off: s.y }));
    let si = 0;
    for (const g of c1) {
      let need = g.v, goff = g.y;
      while (need > 0.01 && si < srcLeft.length) {
        const s = srcLeft[si], take = Math.min(need, s.rem), h = take * scale;
        links.push({ x0: X[0] + W, y0: s.off, x1: X[1], y1: goff, h, c: g.c, g: g.id });
        s.rem -= take; s.off += h; goff += h; need -= take;
        if (s.rem <= 0.01) si++;
      }
    }
    // groups → items
    const goff = Object.fromEntries(c1.map((g) => [g.id, g.y]));
    for (const it of c2) { links.push({ x0: X[1] + W, y0: goff[it.g], x1: X[2], y1: it.y, h: it.h, c: c1.find((g) => g.id === it.g).c, g: it.g }); goff[it.g] += it.h; }
    return { H, W, c0, c1, c2, links };
  }, [flow]);
  const band = (l) => { const m = (l.x0 + l.x1) / 2; return `M${l.x0},${l.y0} C${m},${l.y0} ${m},${l.y1} ${l.x1},${l.y1} L${l.x1},${l.y1 + l.h} C${m},${l.y1 + l.h} ${m},${l.y0 + l.h} ${l.x0},${l.y0 + l.h} Z`; };
  const tog = (id) => setFocus(focus === id ? null : id);
  if (flow.total <= 0) return <div className="text-[13px] py-6 text-center" style={{ color: t.textSoft }}>No income or spending this month yet.</div>;
  if (t.lux) return <FlowPage flow={flow} />;
  return (
    <svg viewBox={`0 0 360 ${layout.H}`} width="100%" style={{ display: "block" }}>
      {layout.links.map((l, i) => <path key={i} d={band(l)} fill={l.c} opacity={!focus ? 0.26 : l.g === focus ? 0.55 : 0.06} style={{ transition: "opacity .25s" }} />)}
      {[...layout.c0, ...layout.c1].map((n) => <rect key={n.id} x={n.x} y={n.y} width={layout.W} height={n.h} rx="3" fill={n.c} onClick={() => tog(n.id)} style={{ cursor: "pointer" }} />)}
      {layout.c2.map((n, i) => <rect key={i} x={n.x} y={n.y} width={layout.W} height={n.h} rx="3" fill={n.c} opacity={!focus || n.g === focus ? 1 : 0.3} />)}
      {layout.c0.map((n) => (
        <text key={n.id} x={n.x + layout.W + 4} y={n.y + 10} fontSize="10" fontWeight="700" fill={t.text} paintOrder="stroke" stroke={t.card} strokeWidth="3">{n.name} <tspan fontWeight="500" fill={t.textSoft}>{k(n.v)}</tspan></text>
      ))}
      {layout.c1.map((n) => (
        <text key={n.id} x={n.x + layout.W + 4} y={n.y + Math.max(n.h / 2, 6)} dominantBaseline="middle" fontSize="10" fontWeight="700" fill={t.text} paintOrder="stroke" stroke={t.card} strokeWidth="3" onClick={() => tog(n.id)} style={{ cursor: "pointer" }}>
          {short(n.name, 14)} <tspan fontWeight="500" fill={t.textSoft}>{k(n.v)}</tspan>
        </text>
      ))}
      {layout.c2.map((n, i) => n.h >= 7 && (
        <text key={i} x={n.x + layout.W + 4} y={n.y + n.h / 2} dominantBaseline="middle" fontSize="10" fill={t.text} opacity={!focus || n.g === focus ? 1 : 0.35}>
          {short(n.name, 14)} <tspan fill={t.textSoft}>{k(n.v)}</tspan>
        </text>
      ))}
    </svg>
  );
}

/* One bar for the whole income. Tap a part to open it into its own bar. */
export function SalaryBar({ flow, currency }) {
  const t = useTheme();
  const [open, setOpen] = useState(null);
  const g = open && flow.groups.find((x) => x.id === open);
  const base = Math.max(1, flow.total); // the income, or everything that went out when that was more
  const parts = g ? g.items.map((it, i) => ({ id: it.id + i, name: it.name, v: it.v, c: shade(g.c, i * 0.2), pct: it.v / g.v }))
    : flow.groups.map((x) => ({ id: x.id, name: x.name, v: x.v, c: x.c, pct: x.v / base }));
  if (flow.total <= 0) return null;
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[12px]" style={{ color: t.textSoft }}>{g ? g.name : `Where ${new Date(flow.key + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "long" })}'s income went`}</div>
          <div className="text-[22px] font-extrabold tabular-nums">{fmtNum(g ? g.v : flow.income)} <span className="text-[12px] font-medium" style={{ color: t.textSoft }}>{currency}</span></div>
        </div>
        {g && <button onClick={() => setOpen(null)} className="px-3 py-1.5 rounded-full text-[12px] font-semibold" style={{ border: `1px solid ${t.line}` }}>‹ All</button>}
      </div>
      <div className="flex mt-2.5 rounded-[14px] overflow-hidden" style={{ height: 40, gap: 2 }}>
        {parts.map((p) => (
          <button key={p.id} onClick={() => !g && setOpen(p.id)} className="flex items-center justify-center text-[11px] font-bold text-white overflow-hidden"
            style={{ flex: p.v, background: p.c, minWidth: 0, transition: "flex .5s cubic-bezier(.2,.8,.2,1)" }}>{p.pct >= 0.08 ? `${Math.round(p.pct * 100)}%` : ""}</button>
        ))}
      </div>
      <div className="mt-2 flex flex-col">
        {parts.map((p) => (
          <button key={p.id} onClick={() => !g && setOpen(p.id)} className="flex items-center gap-2 py-1.5 text-[13px] text-start">
            <span className="rounded-[3px] shrink-0" style={{ width: 10, height: 10, background: p.c }} />
            <span className="truncate">{p.name}</span>
            <span className="ms-auto font-bold tabular-nums">{fmtNum(p.v)}</span>
            <span className="w-10 text-end text-[12px]" style={{ color: t.textFaint }}>{Math.round(p.pct * 100)}%</span>
          </button>
        ))}
      </div>
      {flow.left < -0.5 && !g && <div className="text-[12px] mt-1" style={{ color: t.red }}>Spent {fmtNum(-flow.left)} more than the income. It came from your balance.</div>}
    </div>
  );
}

/* Month calendar shaded by how much you spent each day. */
export function SpendCalendar({ state, monthKey, days, onOpenTx }) {
  const t = useTheme();
  const [sel, setSel] = useState(null);
  const [y, m] = monthKey.split("-").map(Number);
  const nDays = new Date(y, m, 0).getDate();
  const first = new Date(y, m - 1, 1).getDay(); // 0 = Sunday
  const lead = (first + 1) % 7; // weeks start on Saturday
  const max = Math.max(1, ...Object.values(days).map((d) => d.total));
  const today = new Date();
  const isThisMonth = today.getFullYear() === y && today.getMonth() + 1 === m;
  const pick = sel ?? (isThisMonth ? today.getDate() : null);
  const d = pick && days[pick];
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((h) => <div key={h} className="text-center text-[10px] font-semibold" style={{ color: t.textFaint }}>{h}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={"e" + i} />)}
        {Array.from({ length: nDays }).map((_, i) => {
          const day = i + 1, v = days[day]?.total || 0, future = isThisMonth && day > today.getDate();
          const kk = v ? 0.14 + 0.86 * Math.sqrt(v / max) : 0;
          return (
            <button key={day} onClick={() => setSel(day)} className="rounded-[10px] flex flex-col items-center justify-center text-[11.5px] font-semibold"
              style={{ aspectRatio: "1", background: future ? "transparent" : v ? `color-mix(in srgb, ${t.ink} ${Math.round(kk * 100)}%, transparent)` : t.bgAlt,
                color: kk > 0.5 ? "#fff" : future ? t.textFaint : t.text, border: `1.5px solid ${pick === day ? t.text : "transparent"}` }}>
              {day}{v ? <span className="text-[8.5px] opacity-85">{k(v)}</span> : null}
            </button>
          );
        })}
      </div>
      {pick && (
        <div className="mt-3 pt-2.5" style={{ borderTop: `1px solid ${t.line}` }}>
          <div className="flex justify-between text-[13px] font-bold mb-1"><span>{fmtDate(`${monthKey}-${String(pick).padStart(2, "0")}`, { weekday: "short", day: "numeric", month: "short" })}</span><span className="tabular-nums">{d ? fmtNum(d.total) : "—"}</span></div>
          {d ? d.items.sort((a, b) => b.v - a.v).map(({ tx, v }) => (
            <button key={tx.id} onClick={() => onOpenTx?.(tx)} className="w-full flex justify-between py-1 text-[12.5px] text-start" style={{ color: t.textSoft }}>
              <span className="truncate">{categoryPath(state.categories, tx.categoryId) || "Uncategorized"}{tx.notes ? dot(t) + tx.notes : ""}</span><span className="tabular-nums shrink-0 ms-2">{fmtNum(v)}</span>
            </button>
          )) : <div className="text-[12.5px]" style={{ color: t.textFaint }}>No spending this day.</div>}
        </div>
      )}
    </div>
  );
}

/* Closing a month: how it went, then a stamp. */
export function MonthClose({ review, closed, onClose, currency }) {
  const t = useTheme();
  const [done, setDone] = useState(closed);
  const label = new Date(review.key + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });
  const name = new Date(review.key + "-01T12:00:00").toLocaleDateString(dateLocale(), { month: "long" });
  const checks = [];
  if (review.underLimit != null) checks.push({ ok: review.underLimit, t: review.underLimit ? "Under your limit" : "Over your limit", s: `Flexible ${fmtNum(review.flexSpent)} of ${fmtNum(review.limit)}` });
  else checks.push({ ok: null, t: `Flexible spending ${fmtNum(review.flexSpent)}`, s: "Set a monthly limit on the home card to track this" });
  if (review.savedTotal > 0) checks.push({ ok: true, t: `${fmtNum(review.savedTotal)} to savings & installments`, s: "Jamʿiyas, apartment installments, investing" });
  if (review.income > 0) checks.push({ ok: review.net >= 0, t: review.net >= 0 ? `${fmtNum(review.net)} left after everything` : `${fmtNum(-review.net)} more out than in`, s: `Income ${fmtNum(review.income)} ${currency}` });
  if (review.top) checks.push({ ok: null, warn: true, t: `Top category: ${review.top.name}`, s: `${fmtNum(review.top.v)}${dot(t)}${Math.round(review.top.share * 100)}% of flexible` });
  if (review.streak > 1) checks.push({ ok: true, star: true, t: `${review.streak} months under the limit in a row`, s: "Keep it going" });
  const good = review.underLimit !== false && review.net >= 0;
  const close = () => {
    setDone(true); onClose(review.key);
    navigator.vibrate?.(20);
  };
  return (
    <div className="relative">
      <div className="text-[12px]" style={{ color: t.textSoft }}>{label}</div>
      <div className="text-[20px] font-extrabold mt-0.5">{good ? (t.lux ? "A good month" : "A good month 👏") : "A month to learn from"}</div>
      <div className="mt-2">
        {checks.map((c, i) => (
          <div key={i} className="flex gap-2.5 py-2.5 text-[13px]" style={{ borderTop: i ? `1px solid ${t.line}` : "none" }}>
            {t.lux ? <span className="shrink-0 rounded-full" style={{ width: 9, height: 9, marginTop: 6, background: c.star ? t.ink : c.warn ? t.gold : c.ok ? t.green : c.ok === false ? t.red : t.textFaint }} /> : <span className="rounded-full flex items-center justify-center text-white text-[11px] shrink-0" style={{ width: 22, height: 22, marginTop: 1, background: c.star ? t.ink : c.warn ? t.gold : c.ok ? t.green : c.ok === false ? t.red : t.textFaint }}>{c.star ? "★" : c.warn ? "!" : c.ok ? "✓" : c.ok === false ? "✕" : "•"}</span>}
            <div><div className="font-bold">{c.t}</div><div style={{ color: t.textSoft }}>{c.s}</div></div>
          </div>
        ))}
      </div>
      <button onClick={done ? undefined : close} className="w-full mt-3 py-3.5 rounded-2xl text-[14px] font-bold text-white" style={{ background: done ? t.green : t.ink }}>
        {done ? (t.lux ? `${name} is closed` : `${name} closed ✓`) : `Close ${name}`}
      </button>
      {done && (
        <>
          <style>{`@keyframes ml-stamp{from{opacity:0;transform:translate(-50%,-50%) rotate(-12deg) scale(2.2)}to{opacity:1;transform:translate(-50%,-50%) rotate(-12deg) scale(1)}}@keyframes ml-conf{to{transform:translateY(460px) rotate(540deg);opacity:0}}`}</style>
          <div className="absolute pointer-events-none font-extrabold" style={{ top: "42%", left: "50%", border: `3px solid ${t.green}`, color: t.green, fontSize: 22, letterSpacing: 2, padding: "6px 16px", borderRadius: 12, background: t.card, animation: closed ? "none" : "ml-stamp .45s cubic-bezier(.3,1.6,.5,1) forwards", transform: "translate(-50%,-50%) rotate(-12deg)" }}>CLOSED</div>
          {!closed && !t.lux && Array.from({ length: 30 }).map((_, i) => (
            <span key={i} className="absolute pointer-events-none" style={{ top: -10, left: `${(i * 37) % 100}%`, width: 7, height: 11, borderRadius: 2, background: ["#4338CA", "#E08A3C", "#2E9E78", "#C2364F", "#E9C77A"][i % 5], animation: `ml-conf ${1 + (i % 5) * 0.15}s ease-in ${(i % 7) * 0.05}s forwards` }} />
          ))}
        </>
      )}
    </div>
  );
}
