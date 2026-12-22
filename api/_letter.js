import { fridayOf, teaser, weekFacts } from "../src/lib/letter.js";
import { every } from "./_rows.js";
import { pushTo } from "./_push.js";
import { fetchRate } from "./_rates.js";

/* Friday morning: a line about each person's week, for whoever has notifications on. A tap opens
   the whole letter in the app. Nothing on other days, for a week with nothing written down, or for
   someone who turned the letter off. Returns how many went out. */
export async function sendLetters(supabase, today) {
  const friday = fridayOf(today);
  if (friday !== today) return 0;
  const set = await supabase.from("user_settings").select("user_id, currency, fx_overrides, extras").eq("push_enabled", true);
  if (set.error) throw new Error(set.error.message);
  const people = (set.data || []).filter((p) => p.extras?.letterOff !== true), ids = people.map((p) => p.user_id);
  if (!ids.length) return 0;
  const start = new Date(new Date(friday + "T00:00:00Z") - 91 * 864e5).toISOString().slice(0, 10); // this week and the twelve before it
  const [log, subs, accs, cats, txs] = await Promise.all([
    supabase.from("reminder_log").select("user_id").in("user_id", ids).eq("channel", "letter").eq("occurrence_date", friday),
    supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", ids),
    supabase.from("accounts").select("id, user_id, name, currency").in("user_id", ids),
    supabase.from("categories").select("id, user_id, name, parent_id, exclude_from_spending").in("user_id", ids),
    every((o) => supabase.from("transactions").select("id, user_id, date, type, amount, account_id, category_id, notes", o).in("user_id", ids).gte("date", start).lt("date", friday).order("id")),
  ]);
  for (const r of [log, subs, accs, cats, txs]) if (r.error) throw new Error(r.error.message);

  const rates = {}, sentBefore = new Set(log.data.map((r) => r.user_id)), sent = [];
  for (const p of people) {
    const own = (rows) => rows.filter((r) => r.user_id === p.user_id), phones = own(subs.data), main = p.currency || "EGP";
    if (sentBefore.has(p.user_id) || !phones.length) continue;
    const accounts = own(accs.data), rate = {};
    for (const cur of new Set(accounts.map((a) => a.currency).filter((c) => c && c !== main))) {
      const typed = Number(p.fx_overrides?.[cur]), key = cur + main;
      if (!(typed > 0) && !(key in rates)) rates[key] = await fetchRate(cur, main).catch(() => null);
      rate[cur] = typed > 0 ? typed : rates[key];
    }
    const facts = weekFacts({
      main, accounts, rate: (cur) => rate[cur],
      categories: own(cats.data).map((c) => ({ id: c.id, name: c.name, parentId: c.parent_id, excludeFromSpending: c.exclude_from_spending })),
      transactions: own(txs.data).map((t) => ({ id: t.id, date: t.date, type: t.type, amount: Number(t.amount), accountId: t.account_id, categoryId: t.category_id, notes: t.notes })),
    }, friday);
    if (facts.entries && await pushTo(supabase, phones, { ...teaser(facts, p.extras?.appearance?.lang === "ar"), url: "/?open=letter", tag: "letter" })) sent.push(p.user_id);
  }
  // reminder_log only knows three kinds of item, so what this was goes in `channel`
  if (sent.length) await supabase.from("reminder_log").insert(sent.map((id) => ({ user_id: id, item_type: "recurring", item_id: id, occurrence_date: friday, channel: "letter", sent_at: new Date().toISOString() })));
  return sent.length;
}
