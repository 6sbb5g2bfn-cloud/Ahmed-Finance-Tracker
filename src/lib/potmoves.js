import { addMonthsISO, thisMonthKey, todayISO } from "./utils.js";
import { computePots, itemAccount, savedPots, tr } from "./pots.js";

/* Which pot an entry was for. An account that several pots share is asked about in the add form,
   so the pots follow what you record and nothing is written twice.
     extras.potMoves = { [entry id]: { in: [pot id, amount added], out: [pot id, amount taken] } }
   The pot that holds the rest of the account follows by itself, so its amount here is 0.
   Money that comes back on a date (a deposit):  extras.deposits = { [entry id]: "2027-06-24" }. */

const KEEP = 400; // entries remembered; older ones can still be edited, they just don't move a pot
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// The pots that share this account, with what each has in it.
export function partsIn(state, accId, fxRates = {}) {
  if (!accId) return [];
  const parts = computePots(state, fxRates).list.flatMap((p) => p.items.filter((it) => it.part && it.acc.id === accId).map((it) => ({ id: p.id, name: tr(p.name), kind: p.kind, look: p.look, value: it.value, rest: !!it.rest })));
  return parts.length > 1 ? parts : [];
}
// The one pot that has this whole account.
export const ownerOf = (state, accId) => (accId && computePots(state).list.find((p) => p.items.some((it) => it.acc?.id === accId && !it.part))) || null;

export const movedFor = (state, id) => (id && state.meta?.extras?.potMoves?.[id]) || null;

// The pot chosen last time for the same accounts; otherwise the one that holds the rest.
export function usualPot(state, parts, side, tx) {
  const all = state.meta?.extras?.potMoves || {}, has = new Set(parts.map((p) => p.id));
  const last = state.transactions.filter((x) => all[x.id]?.[side] && has.has(all[x.id][side][0]) && x.type === tx.type && x.accountId === tx.accountId && (x.toAccountId || null) === (tx.toAccountId || null))
    .reduce((a, b) => (!a || b.date > a.date ? b : a), null);
  return last ? all[last.id][side][0] : (parts.find((p) => p.rest) || parts[0])?.id || null;
}

const shift = (state, funds, potId, accId, d) => funds.map((p) => (p.id !== potId ? p : { ...p, items: p.items.map((it) => (it.amount != null && !it.rest && itemAccount(state, it)?.id === accId ? { ...it, amount: r2((Number(it.amount) || 0) + d) } : it)) }));
const isRest = (state, funds, potId, accId) => !funds.find((p) => p.id === potId)?.items.some((it) => it.amount != null && !it.rest && itemAccount(state, it)?.id === accId);

/* What to save after entries were added, changed or deleted. Each change: { was, now, pick, fee }:
   the entry before, the entry as saved, the pots picked for it ({ in, out }), and its fee.
   → a patch for extras, or null when no pot is concerned. */
export function potPatch(state, changes) {
  let funds = savedPots(state), moves = { ...(state.meta?.extras?.potMoves || {}) }, touched = false;
  for (const { was, now, pick, fee = 0 } of changes) {
    const old = was && moves[was.id];
    if (old) {
      if (old.out) funds = shift(state, funds, old.out[0], was.accountId, -old.out[1]);
      if (old.in) funds = shift(state, funds, old.in[0], was.type === "income" ? was.accountId : was.toAccountId, -old.in[1]);
      delete moves[was.id]; touched = true;
    }
    if (!now || !(pick?.in || pick?.out)) continue;
    const rec = {}, into = now.type === "income" ? now.accountId : now.toAccountId;
    if (pick.out) { const d = isRest(state, funds, pick.out, now.accountId) ? 0 : -r2(now.amount + fee); funds = shift(state, funds, pick.out, now.accountId, d); rec.out = [pick.out, d]; }
    if (pick.in) { const d = isRest(state, funds, pick.in, into) ? 0 : r2(now.toAmount ?? now.amount); funds = shift(state, funds, pick.in, into, d); rec.in = [pick.in, d]; }
    moves[now.id] = rec; touched = true;
  }
  if (!touched) return null;
  const ids = Object.keys(moves);
  if (ids.length > KEEP) for (const id of ids.slice(0, ids.length - KEEP)) delete moves[id];
  return { funds, potMoves: moves };
}

/* ---------- deposits ---------- */
const LOOKS_LIKE = /عوائد|وديعة|ودائع|نماء|شهاد|deposit|certificate/i;
export const deposits = (state) => state.meta?.extras?.deposits || {};
export const isDepositAccount = (state, acc) => !!acc && (LOOKS_LIKE.test(acc.name) || state.transactions.some((x) => x.toAccountId === acc.id && deposits(state)[x.id]));
// What went into this account, soonest back first; the ones without a date last.
export const depositsIn = (state, accId) => state.transactions.filter((x) => x.type === "transfer" && x.toAccountId === accId && deposits(state)[x.id] !== "out")
  .map((x) => ({ tx: x, amount: x.toAmount ?? x.amount, until: deposits(state)[x.id] || null })).sort((a, b) => ((a.until || "9") < (b.until || "9") ? -1 : 1));
export const monthsOn = (date, n) => addMonthsISO(date || todayISO(), n);
// How long the last one in this account was for, in months.
export function usualTerm(state, accId) {
  const last = state.transactions.filter((x) => x.toAccountId === accId && /^\d{4}/.test(deposits(state)[x.id] || "")).reduce((a, b) => (!a || b.date > a.date ? b : a), null);
  if (!last) return null;
  const until = deposits(state)[last.id];
  return [1, 2, 3, 4, 5, 6, 9, 12, 24, 36].find((n) => monthsOn(last.date, n) === until) || null;
}

/* ---------- pots as tiles ---------- */
/* Fills a w × h box with one tile per item, the bigger the amount the bigger the tile. Small ones
   keep enough room to be read and pressed. Items come in order of size. */
export function tiles(items, w, h, gap = 10) {
  const total = items.reduce((s, x) => s + Math.max(0, x.size), 0) || 1, floor = Math.min(0.115, 0.7 / items.length);
  const list = items.map((x) => ({ id: x.id, size: Math.max(floor, Math.max(0, x.size) / total) })), out = {};
  const cut = (part, x, y, pw, ph) => {
    if (part.length === 1) { out[part[0].id] = { x, y, w: pw, h: ph }; return; }
    const sum = part.reduce((s, p) => s + p.size, 0);
    let n = 1, best = Infinity, run = 0;
    for (let i = 0; i < part.length - 1; i++) { run += part[i].size; const off = Math.abs(run / sum - 0.5); if (off < best - 1e-9) { best = off; n = i + 1; } }
    const share = part.slice(0, n).reduce((s, p) => s + p.size, 0) / sum;
    if (pw >= ph) { const a = (pw - gap) * share; cut(part.slice(0, n), x, y, a, ph); cut(part.slice(n), x + a + gap, y, pw - gap - a, ph); }
    else { const a = (ph - gap) * share; cut(part.slice(0, n), x, y, pw, a); cut(part.slice(n), x, y + a + gap, pw, ph - gap - a); }
  };
  if (list.length) cut(list, 0, 0, w, h);
  return out;
}

/* ---------- what went into a pot, and out of it ---------- */
/* Money moved between two pots of one account leaves no entry, so it's kept in
     extras.potLog = [{ id, date, at, from, to, amount, cur, acc }]   (pot ids; `ret` = a pot's part of a return) */
export const logged = (state, rows) => [...rows.map((r) => ({ date: todayISO(), at: new Date().toISOString(), ...r })), ...(state.meta?.extras?.potLog || [])].slice(0, 250);

export function historyOf(state, pot) {
  const moves = state.meta?.extras?.potMoves || {}, out = [];
  for (const it of pot.items) {
    if (!it.acc) continue;
    for (const x of state.transactions) {
      const into = (x.type === "transfer" && x.toAccountId === it.acc.id) || (x.type === "income" && x.accountId === it.acc.id), from = x.type !== "income" && x.accountId === it.acc.id;
      if (!into && !from) continue;
      if (it.part) {
        const said = moves[x.feeFor || x.id]?.[into ? "in" : "out"]?.[0]; // a fee came out of the pot its payment did
        if (said ? said !== pot.id : !it.rest) continue;
        if (it.rest && x.type === "income" && x.notes === "Return") continue; // every pot in the account has its part of it, in the log
      }
      out.push({ id: `${x.id}:${it.key}`, tx: x, date: x.date, at: x.createdAt || "", amount: into ? x.toAmount ?? x.amount : -x.amount, cur: it.currency, into, place: it });
    }
  }
  for (const r of state.meta?.extras?.potLog || []) if (r.to === pot.id || r.from === pot.id) out.push({ id: r.id, log: r, date: r.date, at: r.at, amount: r.to === pot.id ? r.amount : -r.amount, cur: r.cur, into: r.to === pot.id });
  return out.sort((a, b) => (a.date === b.date ? (a.at < b.at ? 1 : -1) : a.date < b.date ? 1 : -1));
}

/* What a pot is meant to get each month, and how much of it went in: what you moved in, less what you
   moved back out. Returns and spending don't count. Null when it has no monthly amount yet. */
export function monthOf(state, pot, fxRates = {}, key = thisMonthKey()) {
  const main = state.meta.currency, rate = (c) => (c === main ? 1 : fxRates[c] || 0), got = {};
  for (const r of historyOf(state, pot)) {
    if (!r.date.startsWith(key) || (r.log ? r.log.ret : r.tx.type === "expense" || (r.tx.type === "income" && r.tx.notes === "Return"))) continue;
    const at = r.place || pot.items.find((it) => (r.log.acc ? it.acc?.id === r.log.acc : !it.acc && it.currency === r.cur));
    if (at) got[at.key] = (got[at.key] || 0) + r.amount;
  }
  const parts = pot.items.filter((it) => Number(it.monthly) > 0).map((it) => ({ key: it.key, name: it.name, cur: it.currency, target: Number(it.monthly), got: Math.max(0, r2(got[it.key] || 0)) }));
  if (!parts.length) return null;
  const target = parts.reduce((s, p) => s + p.target * rate(p.cur), 0), all = Math.max(0, pot.items.reduce((s, it) => s + (got[it.key] || 0) * rate(it.currency), 0));
  return { target, year: target * 12, got: all, left: Math.max(0, target - all), parts };
}
// Changing it. A target of exactly a year of it (an investing pot's) follows.
export const setMonthly = (funds, pot, values) => funds.map((p) => (p.id !== pot.id ? p : { ...p, items: p.items.map((it, i) => {
  const v = values[`${p.id}:${i}`]; if (v == null || v === (Number(it.monthly) || 0)) return it;
  const { monthly, target, ...rest } = it, yearly = Number(monthly) > 0 && Number(target) === Number(monthly) * 12;
  return { ...rest, ...(v > 0 ? { monthly: v } : {}), ...(yearly ? (v > 0 ? { target: v * 12 } : {}) : target != null ? { target } : {}) };
}) }));

/* Where money for a pot can come from (or go to), given the place in it: your everyday accounts, the
   ones you move money with most first, and the other pots. */
export function partnersOf(state, pot, place, pots) {
  const inPots = new Set(pots.flatMap((p) => p.items.filter((it) => it.acc).map((it) => it.acc.id))), since = addMonthsISO(todayISO(), -3), used = {};
  for (const x of state.transactions) if (x.date >= since && x.type === "transfer") { used[x.accountId] = (used[x.accountId] || 0) + 1; used[x.toAccountId] = (used[x.toAccountId] || 0) + 1; }
  const accounts = state.accounts.filter((a) => a.status === "active" && !inPots.has(a.id)).sort((a, b) => (a.type === "credit") - (b.type === "credit") || (used[b.id] || 0) - (used[a.id] || 0));
  const others = pots.filter((p) => p.id !== pot.id).map((p) => {
    const same = place?.part ? p.items.find((it) => it.part && it.acc.id === place.acc.id) : null;
    const it = same || p.items.find((x) => x.part && x.value > 0) || p.items.find((x) => x.acc && x.value > 0) || p.items.find((x) => x.acc);
    return it ? { pot: p, item: it, same: !!same } : null;
  }).filter(Boolean).sort((a, b) => (b.pot.kind === "living") - (a.pot.kind === "living") || b.item.main - a.item.main);
  return { accounts, others };
}
// A return on a shared account, as each pot's part of it.
export function returnRows(state, accId, amount) {
  const parts = partsIn(state, accId), total = parts.reduce((s, p) => s + Math.max(0, p.value), 0), cur = state.accounts.find((a) => a.id === accId)?.currency || state.meta.currency;
  return total > 0 ? parts.filter((p) => p.value > 0).map((p, i) => ({ id: `ret-${Date.now().toString(36)}-${i}`, ret: true, to: p.id, amount: r2((amount * p.value) / total), cur, acc: accId })) : [];
}
