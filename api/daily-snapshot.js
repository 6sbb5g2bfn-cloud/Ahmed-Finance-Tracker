import { createClient } from "@supabase/supabase-js";
import { every } from "./_rows.js";
import { pushReady, pushTo } from "./_push.js";
import { fetchRate } from "./_rates.js";
import { changeExtras } from "./_extras.js";
import { sendWatch } from "./_watch.js";
import { wants } from "../src/lib/alerts.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  const authHeader = req.headers["authorization"] === `Bearer ${process.env.CRON_SECRET}`;
  const queryParam = req.query && req.query.secret === process.env.CRON_SECRET;
  if (!authHeader && !queryParam) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    if (!process.env.VITE_SUPABASE_URL) throw new Error("VITE_SUPABASE_URL is not set for this environment");
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set for this environment");
    if (!process.env.VAPID_PRIVATE_KEY) throw new Error("VAPID_PRIVATE_KEY is not set for this environment");
    if (!process.env.VITE_VAPID_PUBLIC_KEY) throw new Error("VITE_VAPID_PUBLIC_KEY is not set for this environment");

    pushReady();

    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    // Optional ?date=YYYY-MM-DD override, for testing against a real past day -
    // the actual nightly cron never passes this, so its behavior is unchanged.
    const today = (req.query && req.query.date) || todayISO();

    const settingsRes = await supabase.from("user_settings").select("user_id, currency, extras").eq("push_enabled", true);
    if (settingsRes.error) throw new Error("Reading user_settings failed: " + settingsRes.error.message);

    const userIds = (settingsRes.data || []).map((r) => r.user_id);
    if (userIds.length === 0) return res.status(200).json({ sent: 0, note: "no users opted in" });

    const [txRes, subsRes, accountsRes] = await Promise.all([
      supabase.from("transactions").select("user_id, account_id, amount, type, category_id").eq("date", today).eq("type", "expense").in("user_id", userIds),
      supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", userIds),
      supabase.from("accounts").select("id, user_id, currency").in("user_id", userIds),
    ]);
    if (txRes.error) throw new Error("Reading transactions failed: " + txRes.error.message);
    if (subsRes.error) throw new Error("Reading push_subscriptions failed: " + subsRes.error.message);
    if (accountsRes.error) throw new Error("Reading accounts failed: " + accountsRes.error.message);

    const currencyByUser = {};
    for (const r of settingsRes.data || []) currencyByUser[r.user_id] = r.currency || "EGP";

    const accountCurrencyById = {};
    for (const a of accountsRes.data || []) accountCurrencyById[a.id] = a.currency;

    // Every (foreign currency -> user's main currency) pair among their accounts, each fetched once.
    // (Not only the ones spent in today: the budget alerts below add up the whole month.)
    const neededPairs = new Set();
    for (const a of accountsRes.data || []) {
      const mainCurrency = currencyByUser[a.user_id] || "EGP";
      if (a.currency && a.currency !== mainCurrency) neededPairs.add(a.currency + "|" + mainCurrency);
    }
    const rates = {};
    for (const pair of neededPairs) {
      const [from, to] = pair.split("|");
      try { rates[pair] = await fetchRate(from, to); } catch (e) { rates[pair] = null; }
    }

    const catRes = await supabase.from("categories").select("id, user_id, name, parent_id, exclude_from_spending").in("user_id", userIds);
    const catById = {};
    for (const c of catRes.data || []) catById[c.id] = c;
    const rootOf = (id) => { const c = catById[id]; return c && c.parent_id && catById[c.parent_id] ? catById[c.parent_id] : c; };
    const notSpending = (id) => { const c = catById[id]; return !!(c && (c.exclude_from_spending || (c.parent_id && catById[c.parent_id] && catById[c.parent_id].exclude_from_spending))); };
    const rateFor = (userId, accountId) => {
      const mainCurrency = currencyByUser[userId] || "EGP";
      const txCurrency = accountCurrencyById[accountId] || mainCurrency;
      return txCurrency === mainCurrency ? 1 : (rates[txCurrency + "|" + mainCurrency] != null ? rates[txCurrency + "|" + mainCurrency] : 1);
    };
    const byGroup = {};
    const totals = {};
    for (const tx of txRes.data || []) {
      if (notSpending(tx.category_id)) continue;
      const g = rootOf(tx.category_id);
      if (g) { const k = tx.user_id; byGroup[k] = byGroup[k] || {}; byGroup[k][g.name] = (byGroup[k][g.name] || 0) + Number(tx.amount) * rateFor(tx.user_id, tx.account_id); }
      const mainCurrency = currencyByUser[tx.user_id] || "EGP";
      const txCurrency = accountCurrencyById[tx.account_id] || mainCurrency;
      const rate = txCurrency === mainCurrency ? 1 : rates[txCurrency + "|" + mainCurrency];
      // If a rate genuinely couldn't be fetched, fall back to the raw amount
      // unconverted rather than silently dropping the transaction from the total.
      const amountInMain = rate != null ? Number(tx.amount) * rate : Number(tx.amount);
      const t = totals[tx.user_id] || { sum: 0, count: 0 };
      t.sum += amountInMain;
      t.count += 1;
      totals[tx.user_id] = t;
    }

    const subscriptionsByUser = {};
    for (const s of subsRes.data || []) {
      (subscriptionsByUser[s.user_id] = subscriptionsByUser[s.user_id] || []).push(s);
    }

    let sent = 0;
    const skipped = [];
    const quiet = new Set((settingsRes.data || []).filter((r) => !wants(r.extras, "day")).map((r) => r.user_id)); // switched off in Settings
    const watch = req.query && req.query.date ? { sent: 0, badge: {} } : await sendWatch(supabase, "evening", today).catch((e) => { console.error("watch failed:", e); return { sent: 0, badge: {} }; });
    for (const userId of Object.keys(totals)) {
      if (quiet.has(userId)) continue;
      const t = totals[userId];
      if (t.sum <= 0) continue;
      const subs = subscriptionsByUser[userId] || [];
      if (subs.length === 0) { skipped.push({ userId, reason: "no active subscription" }); continue; }

      const currency = currencyByUser[userId] || "EGP";
      const title = "Today's spending";
      const top = Object.entries(byGroup[userId] || {}).sort((a, b) => b[1] - a[1])[0];
      const body = Math.round(t.sum).toLocaleString() + " " + currency + " across " + t.count + " transaction" + (t.count > 1 ? "s" : "") + (top ? ", mostly " + top[0] : "");
      const ok = await pushTo(supabase, subs, { title, body, url: "/?open=transactions", tag: "day", badge: watch.badge[userId] });
      if (ok) sent++;
      else skipped.push({ userId, reason: "all sends failed" });
    }

    // Budget alerts: once at 80% and once at 100% of a budget, per month
    let budgetAlerts = 0;
    try {
      const monthStart = today.slice(0, 8) + "01";
      const [budRes, monthTxRes, logRes] = await Promise.all([
        supabase.from("budgets").select("id, user_id, category_id, amount").in("user_id", userIds),
        every((o) => supabase.from("transactions").select("id, user_id, account_id, amount, category_id", o).eq("type", "expense").gte("date", monthStart).lte("date", today).in("user_id", userIds).order("id")),
        supabase.from("reminder_log").select("item_id, channel").in("user_id", userIds).in("channel", ["budget80", "budget100"]).eq("occurrence_date", monthStart),
      ]);
      const sentKeys = new Set((logRes.data || []).map((r) => r.channel + "|" + r.item_id));
      for (const b of budRes.data || []) {
        const ids = new Set([b.category_id, ...Object.values(catById).filter((c) => c.parent_id === b.category_id).map((c) => c.id)]);
        const spent = (monthTxRes.data || []).filter((x) => x.user_id === b.user_id && ids.has(x.category_id)).reduce((s, x) => s + Number(x.amount) * rateFor(x.user_id, x.account_id), 0);
        const pct = Number(b.amount) > 0 ? spent / Number(b.amount) : 0;
        const level = pct >= 1 ? "budget100" : pct >= 0.8 ? "budget80" : null;
        if (!level || sentKeys.has(level + "|" + b.id) || (level === "budget80" && sentKeys.has("budget100|" + b.id))) continue;
        const subs = subscriptionsByUser[b.user_id] || [];
        if (!subs.length) continue;
        const name = (catById[b.category_id] && catById[b.category_id].name) || "A budget";
        const cur = currencyByUser[b.user_id] || "EGP";
        const title = level === "budget100" ? name + " budget used up" : name + " budget at " + Math.round(pct * 100) + "%";
        const body = Math.round(spent).toLocaleString() + " of " + Math.round(Number(b.amount)).toLocaleString() + " " + cur + " spent this month";
        if (await pushTo(supabase, subs, { title, body })) {
          budgetAlerts++;
          // the log only knows three kinds of item, so which alert it was goes in `channel` (as a kind it was refused, and the alert came back every evening)
          await supabase.from("reminder_log").insert({ user_id: b.user_id, item_type: "recurring", item_id: b.id, occurrence_date: monthStart, channel: level, sent_at: new Date().toISOString() });
        }
      }
    } catch (e) { skipped.push({ reason: "budget alerts: " + (e.message || e) }); }

    // Rate alerts (SAR → EGP etc.): push once when the rate goes above the user's target.
    let fxAlerts = 0;
    try {
      const exRes = await supabase.from("user_settings").select("user_id, extras").in("user_id", userIds);
      for (const row of exRes.data || []) {
        const a = row.extras && row.extras.fxAlert;
        if (!a || !a.from || !a.to || !(Number(a.above) > 0)) continue;
        let rate; try { rate = await fetchRate(a.from, a.to); } catch (e) { continue; }
        const above = rate >= Number(a.above);
        if (above && !a.lastAbove) {
          const subs = subscriptionsByUser[row.user_id] || [];
          if (subs.length && await pushTo(supabase, subs, { title: `${a.from} → ${a.to} is ${rate.toFixed(2)}`, body: `Above your ${Number(a.above).toFixed(2)} alert. A good time to send money.` })) fxAlerts++;
        }
        if (above !== !!a.lastAbove) {
          await changeExtras(supabase, row.user_id, (x) => ({ fxAlert: { ...(x.fxAlert || a), lastAbove: above, lastRate: rate } }));
        }
      }
    } catch (e) { skipped.push({ reason: "fx alerts: " + (e.message || e) }); }

    return res.status(200).json({ sent, watch: watch.sent, budgetAlerts, fxAlerts, skipped });
  } catch (e) {
    console.error("daily-snapshot failed:", e);
    return res.status(500).json({ error: e.message || String(e) });
  }
}
