import { loadState, onTheirDay } from "./_state.js";
import { pushTo, rtl } from "./_push.js";
import { depositAlert, isSaturday, limitAlert, monthAlert, shortAlert, waiting, wants, weekAlert } from "../src/lib/alerts.js";

/* The notifications people switch on in Settings. In the morning: an account that won't cover a
   payment, the week's payments (Saturday), and how the month went (the 1st). In the evening: the
   month's limit. Also works out the number on the app's icon, which the other notifications carry.
   reminder_log remembers what was said, so nothing is said twice; it only knows three kinds of item,
   so which notification it was goes in `channel`. */
const MORNING = ["short", "deposit", "week", "month"], EVENING = ["limit"];

export async function sendWatch(supabase, when, today) {
  const out = { sent: 0, badge: {}, said: {} }; // said[user] = payments a "won't cover" told about just now
  const set = await supabase.from("user_settings").select("user_id, currency, fx_overrides, extras, emergency_fund").eq("push_enabled", true);
  if (set.error) throw new Error(set.error.message);
  const kinds = when === "morning" ? MORNING.filter((k) => k !== "week" || isSaturday(today)).filter((k) => k !== "month" || today.endsWith("-01")) : EVENING;
  const people = (set.data || []).filter((p) => [...kinds, "badge"].some((k) => wants(p.extras, k)));
  for (const p of people) {
    try {
      const id = p.user_id, [phones, log, { state, fx }] = await Promise.all([
        supabase.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", id),
        supabase.from("reminder_log").select("item_id, occurrence_date, channel").eq("user_id", id).in("channel", ["short", "deposit", "week", "month", "limit50", "limit80", "limit100"]),
        loadState(supabase, p),
      ]);
      if (phones.error || log.error) throw new Error((phones.error || log.error).message);
      if (!phones.data.length) continue;
      const ar = p.extras?.appearance?.lang === "ar", had = new Set(log.data.map((r) => `${r.channel}|${r.item_id}|${r.occurrence_date}`));
      const jobs = onTheirDay(p.extras?.tz, () => {
        if (wants(p.extras, "badge")) out.badge[id] = waiting(state);
        const list = [], on = (k) => kinds.includes(k) && wants(p.extras, k), mine = (channel, date) => ({ item_type: "recurring", item_id: id, occurrence_date: date, channel });
        if (on("short")) { const a = shortAlert(state, ar, (r) => had.has(`short|${r.id}|${r.date}`)); if (a) list.push({ a, rows: a.log.map((r) => ({ item_type: r.kind, item_id: r.id, occurrence_date: r.date, channel: "short" })), pays: a.log.map((r) => `${r.id}|${r.date}`) }); }
        if (on("deposit")) { const a = depositAlert(state, ar, (r) => had.has(`deposit|${r.id}|${r.date}`)); if (a) list.push({ a, rows: a.log.map((r) => ({ item_type: "recurring", item_id: r.id, occurrence_date: r.date, channel: "deposit" })) }); }
        if (on("week") && !had.has(`week|${id}|${today}`)) { const a = weekAlert(state, fx, ar); if (a) list.push({ a, rows: [mine("week", today)] }); }
        if (on("month") && !had.has(`month|${id}|${today}`)) { const a = monthAlert(state, fx, ar); if (a) list.push({ a, rows: [mine("month", today)] }); }
        if (on("limit")) { const first = `${today.slice(0, 8)}01`, a = limitAlert(state, fx, ar, new Set([50, 80, 100].filter((l) => had.has(`limit${l}|${id}|${first}`)))); if (a) list.push({ a, rows: [mine(`limit${a.level}`, a.month)] }); }
        return list;
      });
      for (const { a, rows, pays } of jobs) {
        if (!(await pushTo(supabase, phones.data, { title: rtl(a.title, ar), body: rtl(a.body, ar), url: a.url, tag: a.tag, badge: out.badge[id] }))) continue;
        out.sent++;
        if (pays) out.said[id] = new Set(pays);
        const at = new Date().toISOString(), saved = await supabase.from("reminder_log").insert(rows.map((r) => ({ user_id: id, ...r, sent_at: at })));
        if (saved.error) console.error("watch log:", saved.error.message);
      }
    } catch (e) { console.error("watch failed:", p.user_id, e); } // one person's trouble doesn't stop the others
  }
  return out;
}
