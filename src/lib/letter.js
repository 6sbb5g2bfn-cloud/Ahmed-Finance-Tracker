/* The Friday letter: how the seven days before it went, in a few sentences.
   The app writes the whole letter with this file, and the server writes the line in Friday's
   notification with it (api/_letter.js), so it has no imports: whoever calls it brings the rows.

   book = { main, accounts, categories, transactions, rate(currency), partsOf?(tx) }
     rate    → how much of the main currency one unit is worth (null when it isn't known)
     partsOf → a purchase split between categories: [{ categoryId, amount }], in the main currency */

const day = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
export const RETURNS = "عائد استثمار"; // the category returns are saved under (RETURN_CATEGORY)
const UNSAID = /^(أخرى|اخرى|أخري|اخري|متفرقات|other|others|misc|miscellaneous|uncategori[sz]ed)$/i;

// The Friday whose letter is the latest on a given day.
export const fridayOf = (today) => day(today, -((new Date(today + "T00:00:00Z").getUTCDay() + 2) % 7));
export const weekBefore = (friday) => day(friday, -7);

export function weekFacts(book, friday) {
  const cats = new Map(book.categories.map((c) => [c.id, c])), accs = new Map(book.accounts.map((a) => [a.id, a]));
  const root = (id) => { const c = cats.get(id); return (c?.parentId && cats.get(c.parentId)) || c || null; };
  const excluded = (id) => !!(cats.get(id)?.excludeFromSpending || root(id)?.excludeFromSpending);
  const curOf = (id) => { const c = accs.get(id)?.currency; return c && c !== book.main ? c : ""; }; // "" = the main one
  const inMain = (n, accId) => { const cur = curOf(accId); return cur ? n * (book.rate(cur) || 1) : n; };
  const spentOn = (t) => (book.partsOf ? book.partsOf(t) : [{ categoryId: t.categoryId, amount: inMain(t.amount, t.accountId) }]).filter((p) => !p.owedBy && !excluded(p.categoryId));

  const from = day(friday, -7), to = day(friday, -1);
  const rows = book.transactions.filter((t) => t.date >= from && t.date <= to);
  const items = rows.filter((t) => t.type === "expense").map((tx) => { const parts = spentOn(tx); return { tx, parts, amount: sum(parts, (p) => p.amount) }; })
    .filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount);
  const spent = sum(items, (x) => x.amount);

  // a usual week: the middle one of the twelve before it, counting only weeks that have something written down
  const weeks = {};
  for (const t of book.transactions) {
    if (t.type !== "expense" || t.date >= from) continue;
    const n = Math.floor((new Date(from) - new Date(t.date)) / 864e5 - 1) / 7 | 0;
    if (n >= 0 && n < 12) weeks[n] = (weeks[n] || 0) + sum(spentOn(t), (p) => p.amount);
  }
  const past = Object.values(weeks).sort((a, b) => a - b), mid = past.length >> 1;
  const usual = past.length >= 4 ? (past.length % 2 ? past[mid] : (past[mid - 1] + past[mid]) / 2) : 0;
  const mood = !(usual > 0) ? "" : spent > usual * 1.12 ? "more" : spent < usual * 0.88 ? "less" : "same";

  // up to three payments that explain a bigger week: without them it would have been a usual one
  const large = items.filter((x) => x.amount >= spent * 0.2).slice(0, 3);
  const big = mood === "more" && spent - sum(large, (x) => x.amount) <= usual * 1.12 ? large : [];

  const groups = {};
  for (const x of items) for (const p of x.parts) { const g = root(p.categoryId), k = g?.id || ""; (groups[k] = groups[k] || { name: g?.name || "", amount: 0 }).amount += p.amount; }
  const top = Object.values(groups).sort((a, b) => b.amount - a.amount);

  // what a payment was for: its category, or its note when the category is only "Other"
  const say = (x) => {
    const c = cats.get(x.tx.categoryId), other = !c || UNSAID.test(c.name.trim());
    return { tx: x.tx, amount: x.tx.amount, cur: curOf(x.tx.accountId), main: x.amount, what: other ? (x.tx.notes || "").trim() : c.name, under: c?.name || "" };
  };
  const income = rows.filter((t) => t.type === "income"), isReturn = (t) => cats.get(t.categoryId)?.name === RETURNS;
  const earned = {};
  for (const t of income.filter(isReturn)) earned[t.accountId] = (earned[t.accountId] || 0) + t.amount;

  return {
    friday, from, to, entries: rows.length, spent, usual, mood, top,
    big: big.map(say),
    unsaid: items.filter((x) => x.amount >= spent * 0.1).map(say).find((x) => !x.what) || null, // a payment worth a word that doesn't say what it was
    earned: Object.entries(earned).filter(([, n]) => n >= 1).map(([id, n]) => ({ name: accs.get(id)?.name || "", amount: n, cur: curOf(id), main: inMain(n, id) })).sort((a, b) => b.main - a.main),
    came: income.filter((t) => !isReturn(t) && !excluded(t.categoryId)).map((tx) => ({ tx, amount: tx.amount, cur: curOf(tx.accountId), category: cats.get(tx.categoryId)?.name || "", main: inMain(tx.amount, tx.accountId) })).sort((a, b) => b.main - a.main),
  };
}

// A round figure for "about…": nobody's usual week is 39,482.
export const about = (n) => { const s = n >= 1e5 ? 1000 : n >= 1e4 ? 500 : n >= 1000 ? 100 : 10; return Math.round(n / s) * s; };
const COUNT = { en: ["", "One", "Two", "Three"], ar: ["", "مبلغ واحد", "مبلغين", "تلات مبالغ"] };

// The line in Friday's notification.
export function teaser(f, ar) {
  const n = Math.round(about(f.spent)).toLocaleString("en-US");
  const how = { more: ar ? "، أكتر من المعتاد" : ", more than usual", less: ar ? "، أقل من المعتاد" : ", less than usual", same: ar ? "، زي المعتاد" : ", the same as usual" }[f.mood] || "";
  const why = f.big.length ? (ar ? ` اللي فرّق ${COUNT.ar[f.big.length]}.` : ` ${COUNT.en[f.big.length]} payment${f.big.length > 1 ? "s" : ""} made the difference.`) : "";
  return {
    title: ar ? "جواب الجمعة" : "Your Friday letter",
    body: !(f.spent > 0) ? (ar ? "ماصرفتش حاجة الأسبوع ده." : "You didn’t spend anything this week.") : ar ? `صرفت حوالي ${n} الأسبوع ده${how}.${why}` : `You spent about ${n} this week${how}.${why}`,
  };
}
