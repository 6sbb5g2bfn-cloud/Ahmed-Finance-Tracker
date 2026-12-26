import { receivedBy } from "./circles";
import { accountBalance, accountValue, debtRemaining } from "./calculations";
import { addDaysISO, todayISO, parseISO, generateOccurrences, occurrencesInRange, postedAmountForDate, fmtNum } from "./utils";

/* =========================================================================
   ZAKAT — yearly zakat on the user's own rules, saved in user_settings.zakat:
   - due every year on a Hijri date (default 1 Sha'ban), Umm al-Qura calendar
   - banks & cash at their balance; credit cards / overdrawn accounts deducted
   - gold by weight × the price per gram of 24k (other karats derived): the
     price the app gets every day, or one the user types in; all of it counts
   - assets bought for resale ("for sale") at the value the user sets
   - money others owe the user added; debts the user owes deducted
   - jamʿiyat (recurring payments marked as one): before payout, what was paid
     in so far is money owed to the user; after payout, what is left to pay is
     deducted. The payouts written on the bill itself (lib/circles.js) come first. A jamʿiya can "cover" an installment (e.g. Elite): that
     installment is deducted up to what the jamʿiya holds, so they cancel out
   - loans (recurring payments marked as one): unpaid installments left at the
     zakat date are deducted
   - stocks: the zakat amount the user got from Borsa Halal, added as is
   - extra lines the user adds by hand (+/-)
   ========================================================================= */

export const DEFAULT_ZAKAT_CONFIG = {
  hijriMonth: 8, hijriDay: 1,
  goldPrice24: null, goldPriceDate: null,
  stocksZakat: 0,
  accountsExcluded: [],
  assetModes: {},      // assetId -> "gold" | "forSale" | "skip"
  assetValues: {},     // assetId -> value used when "forSale"
  debtsExcluded: [],
  recurringRoles: {},  // recurringId -> { role: "jamiya"|"loan", payout, received, covers }
  extras: [],          // { id, label, amount }
  paid: {},            // hijriYear -> { due, payments: [{ id, amount, date }], done }
};

// Worth a place on the home page and in the menu: it was set up, or there's gold in the
// app and enough money to owe it (the nisab, 85 g of gold at today's price).
export function zakatOn(state, fxRates = {}) {
  if (Object.keys(state.meta.zakat || {}).length) return true;
  const p24 = Number(state.meta.extras?.goldAuto?.p24) || 0;
  return state.assets.some((a) => a.type === "gold") && (!p24 || computeZakat(state, fxRates).base >= 85 * p24);
}
export function zakatConfig(state) {
  const c = state.meta.zakat || {};
  return { ...DEFAULT_ZAKAT_CONFIG, ...c };
}

/* The price of a gram of 24k: the one typed in for this zakat, else the one the app gets
   every day; once the date has passed, the price it had on the day. → { p24, typed, date } */
export function zakatGold(state, cfg = zakatConfig(state), due = null) {
  const x = state.meta.extras || {}, today = todayISO();
  const typed = Number(cfg.goldPrice24) || 0, auto = Number(x.goldAuto?.p24) || 0;
  if (typed && !(auto && (!cfg.goldPriceDate || cfg.goldPriceDate < addDaysISO(today, -60)))) return { p24: typed, typed: true, date: cfg.goldPriceDate };
  if (due && today > due) {
    const day = Object.keys(x.goldHistory || {}).filter((d) => d <= due && d >= addDaysISO(due, -7) && Number(x.goldHistory[d]?.p24) > 0).sort().pop();
    if (day) return { p24: Number(x.goldHistory[day].p24), typed: false, date: day };
  }
  return { p24: auto, typed: false, date: x.goldAuto?.date || null };
}

/* ---------- Hijri calendar (Umm al-Qura, falls back to plain Islamic) ---------- */
let _fmt;
function hijriFormatter() {
  if (_fmt) return _fmt;
  for (const cal of ["islamic-umalqura", "islamic"]) {
    try {
      const f = new Intl.DateTimeFormat(`en-u-ca-${cal}-nu-latn`, { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
      if (f.resolvedOptions().calendar.startsWith("islamic")) { _fmt = f; return f; }
    } catch { /* try next */ }
  }
  return null;
}
export function hijriOf(iso) {
  const f = hijriFormatter();
  if (!f) return null;
  const p = {};
  for (const x of f.formatToParts(parseISO(iso))) if (x.type !== "literal") p[x.type] = parseInt(x.value, 10);
  return { y: p.year, m: p.month, d: p.day };
}
export const HIJRI_MONTHS = ["Muharram", "Safar", "Rabi' I", "Rabi' II", "Jumada I", "Jumada II", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"];

// Payments made for one Hijri year (older saves kept a single {amount, date}).
export function paidInfo(cfg, year) {
  const p = cfg.paid?.[year];
  if (!p) return null;
  if (!Array.isArray(p.payments)) return { due: Number(p.amount) || 0, payments: [{ id: "legacy", amount: Number(p.amount) || 0, date: p.date }], done: true, total: Number(p.amount) || 0 };
  const total = Math.round(p.payments.reduce((s, x) => s + (Number(x.amount) || 0), 0) * 100) / 100;
  return { due: Number(p.due) || 0, payments: p.payments, done: !!p.done, total };
}

// The zakat date to work towards: a past one that's partly paid, a recent one
// (last 30 days) not paid yet, otherwise the next one.
export function zakatDate(cfg, today = todayISO()) {
  let d = addDaysISO(today, -360);
  const recent = addDaysISO(today, -30);
  for (let i = 0; i < 760; i++, d = addDaysISO(d, 1)) {
    const h = hijriOf(d);
    if (!h) return null;
    if (h.m === cfg.hijriMonth && h.d === cfg.hijriDay) {
      if (d < today) {
        const p = paidInfo(cfg, h.y);
        if (p?.done) continue;
        if (!(p && p.total > 0) && d < recent) continue;
      }
      return { iso: d, hijriYear: h.y };
    }
  }
  return null;
}

/* ---------- helpers ---------- */
const karatNum = (k) => parseInt(String(k || "24").replace(/\D/g, ""), 10) || 24;
const r2 = (n) => Math.round(n * 100) / 100;
function convert(state, amount, currency, fxRates) {
  const cur = currency || state.meta.currency;
  if (cur === state.meta.currency) return amount;
  const rate = fxRates[cur];
  return rate ? amount * rate : amount;
}
const accCurrency = (state, accountId) => state.accounts.find((a) => a.id === accountId)?.currency || state.meta.currency;
const FAR = "2100-01-01";

export function defaultAssetMode(asset) {
  return asset.type === "gold" ? "gold" : "skip";
}

/* Jamʿiya at the zakat date */
export function jamiyaStatus(state, rec, role, Z, fxRates) {
  const cur = accCurrency(state, rec.accountId);
  const per = convert(state, rec.amount, cur, fxRates);
  const occ = generateOccurrences(rec, rec.startDate, rec.endDate || FAR);
  const paidIn = occ.filter((d) => d <= Z).length;
  const got = receivedBy(state, rec.id, Z), collected = got.any ? got.all : !!(role.payout && role.payout <= Z);
  if (collected) {
    if (!rec.endDate) return { collected, per, paidIn, left: null, owe: null, needsEnd: true };
    const left = occ.filter((d) => d > Z).length;
    return { collected, per, paidIn, left, owe: r2(left * per) };
  }
  const received = convert(state, (Number(role.received) || 0) + got.sum, cur, fxRates), net = paidIn * per - received;
  // part of it received already can be more than what was paid in: the difference is still owed to the circle
  return { collected, per, paidIn, receivable: r2(got.sum > 0 ? net : Math.max(0, net)) };
}

/* Loan at the zakat date: installments still to pay, to the end */
export function loanStatus(state, rec, Z, fxRates) {
  const cur = accCurrency(state, rec.accountId);
  if (!rec.endDate) return { needsEnd: true, count: 0, owe: 0 };
  // installments from the zakat date on that aren't marked paid yet (paying early drops them)
  const occ = occurrencesInRange({ ...rec, active: true }, Z, rec.endDate);
  const owe = occ.reduce((s, o) => s + convert(state, o.amountDue, cur, fxRates), 0);
  return { count: occ.length, owe: r2(owe), last: rec.endDate };
}

function nextOccAfter(rec, Z) {
  const occ = generateOccurrences(rec, rec.startDate, rec.endDate || FAR).filter((d) => d > Z);
  for (const d of occ) {
    const { sum, fullyCoveredLegacy } = postedAmountForDate(rec.postedDates, d);
    if (!fullyCoveredLegacy && sum < rec.amount) return { date: d, amount: rec.amount - sum };
  }
  return null;
}

/* ---------- the whole calculation ---------- */
export function computeZakat(state, fxRates = {}, cfg = zakatConfig(state), Z) {
  const lines = []; // { group, id, label, sub, amount (+ adds, - deducts), included, kind }
  const push = (l) => lines.push({ included: true, ...l });

  // banks & cash
  for (const a of state.accounts.filter((x) => x.status === "active")) {
    const bal = convert(state, accountValue(state, a.id), a.currency, fxRates);
    if (Math.abs(bal) < 1) continue;
    push({
      group: bal >= 0 ? "cash" : "deduct", kind: "account", id: a.id, label: a.name,
      sub: a.currency && a.currency !== state.meta.currency ? `${fmtNum(accountValue(state, a.id))} ${a.currency}` : null,
      amount: r2(bal), included: !cfg.accountsExcluded.includes(a.id),
    });
  }

  // gold & assets
  const { p24 } = zakatGold(state, cfg, Z);
  for (const as of state.assets) {
    const mode = cfg.assetModes[as.id] || defaultAssetMode(as);
    if (as.type === "gold" && mode !== "forSale") {
      const k = karatNum(as.karat);
      const byWeight = as.weightGrams && p24 ? as.weightGrams * p24 * (k / 24) : null;
      push({
        group: "gold", kind: "asset", id: as.id, label: as.name,
        sub: as.weightGrams ? `${as.weightGrams} g · ${k}k` : "no weight, using its value",
        amount: r2(byWeight ?? as.currentValue), included: mode !== "skip", estimated: byWeight == null,
      });
    } else {
      const value = cfg.assetValues[as.id] != null ? Number(cfg.assetValues[as.id]) : as.currentValue;
      push({ group: "assets", kind: "asset", id: as.id, label: as.name, sub: as.type, amount: r2(value), included: mode === "forSale", mode });
    }
  }

  // debts
  for (const d of state.debts.filter((x) => x.status !== "settled")) {
    const rem = debtRemaining(d);
    if (rem <= 0) continue;
    const v = convert(state, rem, d.currency, fxRates);
    push({
      group: d.direction === "owed" ? "owed" : "deduct", kind: "debt", id: d.id,
      label: d.direction === "owed" ? d.person : `Owed to ${d.person}`, sub: d.notes || null,
      amount: r2(d.direction === "owed" ? v : -v), included: !cfg.debtsExcluded.includes(d.id),
    });
  }

  // jamʿiyat & loans
  const recById = Object.fromEntries(state.recurringPayments.map((r) => [r.id, r]));
  for (const [rid, role] of Object.entries(cfg.recurringRoles || {})) {
    const rec = recById[rid];
    if (!rec || !role?.role) continue;
    if (role.role === "jamiya") {
      const st = jamiyaStatus(state, rec, role, Z, fxRates);
      if (st.collected) {
        push({ group: "jamiya", kind: "jamiya", id: rid, label: rec.name, status: st,
          sub: st.needsEnd ? "Collected: set its end date in Recurring" : `Collected · ${st.left} payments left`,
          amount: -(st.owe || 0) });
      } else {
        push({ group: "jamiya", kind: "jamiya", id: rid, label: rec.name, status: st,
          sub: `Paid in ${st.paidIn} × ${fmtNum(Math.round(st.per))}${Number(role.received) ? ` − ${fmtNum(Number(role.received))} received` : ""}`,
          amount: st.receivable });
        const cov = role.covers && recById[role.covers];
        if (cov && st.receivable > 0) {
          const nx = nextOccAfter(cov, Z);
          if (nx) {
            const instal = convert(state, nx.amount, accCurrency(state, cov.accountId), fxRates);
            push({ group: "jamiya", kind: "covers", id: `${rid}:cov`, label: cov.name,
              sub: `Paid from this jamʿiya on ${nx.date}`, amount: -r2(Math.min(st.receivable, instal)) });
          }
        }
      }
    } else if (role.role === "loan") {
      const st = loanStatus(state, rec, Z, fxRates);
      push({ group: "jamiya", kind: "loan", id: rid, label: rec.name, status: st,
        sub: st.needsEnd ? "Set its end date in Recurring" : `${st.count} installments left`, amount: -st.owe });
    }
  }

  // extras
  for (const e of cfg.extras || []) push({ group: "extra", kind: "extra", id: e.id, label: e.label || "Other", amount: r2(Number(e.amount) || 0) });

  const base = r2(lines.filter((l) => l.included).reduce((s, l) => s + l.amount, 0));
  const stocks = Number(cfg.stocksZakat) || 0;
  const zakat = r2(Math.max(0, base) * 0.025 + stocks);
  return { lines, base, stocks, zakat, goldMissing: !p24 && state.assets.some((a) => a.type === "gold") };
}
