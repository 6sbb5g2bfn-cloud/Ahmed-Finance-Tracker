import { changeExtras } from "./_extras.js";
import { loadState } from "./_state.js";
import { understand } from "./_say.js";
import { missing, toDraft } from "../src/lib/day.js";
import { newTransaction } from "../src/lib/rows.js";
import { fmtNum } from "../src/lib/utils.js";

/* The Quick add shortcut: "taxi 25, lunch 40" → entries saved at once, without opening the app.
   Whatever can't be saved without asking (a transfer that doesn't say where to, a currency with no
   rate) is left out and said. Returns { saved: [ids], title, line, url }. */
const MONEY = /\(SMS\)$/;

export async function quickSay(supabase, person, text, today) {
  const userId = person.user_id, ar = person.extras?.appearance?.lang === "ar", L = (en, a) => (ar ? a : en);
  const none = { saved: [], title: L("Nothing was saved", "ماتسجلش حاجة"), line: L("There was no amount in it. Try: taxi 25, lunch 40.", "مفيش فيها مبلغ. جرّب: تاكسي 25، غدا 40."), url: "/?add=expense" };
  // the shortcut ran twice on the same words
  const words = text.replace(/\s+/g, " ").toLowerCase();
  let again = false;
  await changeExtras(supabase, userId, (x) => { again = x.quick?.text === words && Date.now() - new Date(x.quick.at) < 60000; return again ? null : { quick: { text: words, at: new Date().toISOString() } }; });
  if (again) return { saved: [], again: true, title: L("Already saved", "متسجلة خلاص"), line: "", url: "/?open=transactions" };
  const forget = () => changeExtras(supabase, userId, () => ({ quick: null })).catch(() => { /* it ages out by itself */ });

  try {
    const [entries, { state, fx, main, rateOf }] = await Promise.all([understand(supabase, userId, text, today), loadState(supabase, person)]);
    if (!entries.length) { await forget(); return none; }
    for (const c of new Set(entries.map((e) => e.currency).filter((c) => c && c !== main && !fx[c]))) { const r = await rateOf(c, main); if (r) fx[c] = r; }
    const drafts = await Promise.all(entries.map((e) => toDraft(state, fx, { ...e, date: e.date || today })));
    const near = (a, b) => Math.abs(new Date(a) - new Date(b)) <= 864e5;
    const there = (d) => state.transactions.some((x) => MONEY.test(x.notes) && x.type === d.type && x.accountId === d.accountId && Math.abs(x.amount - d.amount) < 0.005 && near(x.date, d.date)); // the bank's message got here first
    const ok = drafts.filter((d) => !missing(d) && d.amount > 0 && d.accountId), dup = ok.filter(there), list = ok.filter((d) => !dup.includes(d)), left = drafts.length - ok.length;
    const at = Date.now(), res = list.length ? await supabase.from("transactions").insert(list.map((d, i) => ({ ...newTransaction(userId, d), created_at: new Date(at + i).toISOString() }))).select("id") : { data: [] };
    if (res.error) throw new Error(res.error.message);

    const acc = (id) => state.accounts.find((a) => a.id === id), cat = (id) => state.categories.find((c) => c.id === id)?.name || "";
    const sum = (d) => `${fmtNum(d.originalAmount ?? d.amount)} ${d.originalCurrency || acc(d.accountId).currency || main}`;
    const what = (d) => (d.type === "transfer" ? L(`${acc(d.accountId).name} to ${acc(d.toAccountId).name}`, `${acc(d.accountId).name} لـ ${acc(d.toAccountId).name}`) : d.notes || cat(d.categoryId) || (d.type === "income" ? L("Money in", "دخل") : L("Payment", "دفعة")));
    const more = [dup.length ? L(`${dup.length} already came from your bank.`, `${dup.length} وصلت قبل كده من البنك.`) : "", left ? L(`${left} needs you: open the app to add it.`, `${left} محتاجة تكملها من التطبيق.`) : ""].filter(Boolean).join(" ");
    if (!list.length) return { saved: [], title: dup.length ? L("Already saved", "متسجلة خلاص") : none.title, line: more, url: left ? "/?add=expense" : "/?open=transactions" };
    const [d] = list, saved = res.data.map((r) => r.id);
    if (list.length === 1) {
      const where = d.type === "transfer" ? "" : d.type === "income" ? L(`To ${acc(d.accountId).name}`, `في ${acc(d.accountId).name}`) : L(`From ${acc(d.accountId).name}`, `من ${acc(d.accountId).name}`), under = cat(d.categoryId);
      return { saved, title: `${what(d)}${L(", ", "، ")}${sum(d)}`, line: [where + (under ? L(`, under ${under}`, `، تحت ${under}`) : "") + (where ? "." : ""), more, d.type === "transfer" || under ? L("Tap to change it.", "اضغط لو عايز تغيّر.") : L("Tap to say what it was.", "اضغط واكتب كانت على إيه.")].filter(Boolean).join(" "), url: `/?tx=${saved[0]}` };
    }
    return { saved, title: L(`${list.length} entries saved`, `اتسجّل ${list.length}`), line: `${list.map((x) => `${what(x)} ${sum(x)}`).join(L(", ", "، "))}. ${more}`.trim(), url: "/?open=transactions" };
  } catch (e) { await forget(); throw e; }
}
