import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { every } from "./_rows.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function addMonthsISO(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
function daysBetween(a, b) {
  return Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000);
}

// Same occurrence logic as src/lib/utils.js, ported to plain Node (no imports across
// the client/server boundary) so the reminder window matches what the app itself shows.
function generateOccurrences(item, rangeStartISO, rangeEndISO) {
  const dates = [];
  let cursor = new Date(item.start_date + "T00:00:00Z");
  const rangeStart = new Date(rangeStartISO + "T00:00:00Z");
  const rangeEnd = new Date(rangeEndISO + "T00:00:00Z");
  const end = item.end_date ? new Date(item.end_date + "T00:00:00Z") : null;
  let guard = 0;
  while (cursor <= rangeEnd && guard < 3000) {
    if (cursor >= rangeStart && (item.frequency === "once" || !end || cursor <= end)) dates.push(cursor.toISOString().slice(0, 10));
    if (item.frequency === "once") break;
    const nd = new Date(cursor);
    switch (item.frequency) {
      case "daily": nd.setUTCDate(nd.getUTCDate() + 1); break;
      case "weekly": nd.setUTCDate(nd.getUTCDate() + 7); break;
      case "quarterly": nd.setUTCMonth(nd.getUTCMonth() + 3); break;
      case "every4months": nd.setUTCMonth(nd.getUTCMonth() + 4); break;
      case "yearly": nd.setUTCFullYear(nd.getUTCFullYear() + 1); break;
      case "monthly":
      default: nd.setUTCMonth(nd.getUTCMonth() + 1); break;
    }
    cursor = nd;
    guard++;
    if (end && cursor > end) break;
  }
  return dates;
}

function postedAmountForDate(postedDates, date) {
  let sum = 0;
  let fullyCoveredLegacy = false;
  for (const p of postedDates || []) {
    if (typeof p === "string") {
      if (p === date) fullyCoveredLegacy = true;
    } else if (p && p.date === date) {
      sum += Number(p.amount) || 0;
    }
  }
  return { sum, fullyCoveredLegacy };
}

function nextUnpostedOccurrence(item) {
  if (!item.active) return null;
  if (item.frequency === "once") {
    const { sum, fullyCoveredLegacy } = postedAmountForDate(item.posted_dates, item.start_date);
    return (!fullyCoveredLegacy && sum < item.amount) ? item.start_date : null;
  }
  const horizon = addMonthsISO(todayISO(), 24);
  const occ = generateOccurrences(item, item.start_date, horizon);
  for (const d of occ) {
    const { sum, fullyCoveredLegacy } = postedAmountForDate(item.posted_dates, d);
    if (!fullyCoveredLegacy && sum < item.amount) return d;
  }
  return null;
}

// Credit card billing cycle (same rules as src/lib/statements.js)
function effectOn(t, accountId) {
  const amt = Number(t.amount);
  if (t.type === "income" && t.account_id === accountId) return amt;
  if (t.type === "expense" && t.account_id === accountId) return -amt;
  if (t.type === "transfer") {
    let v = 0;
    if (t.account_id === accountId) v -= amt;
    if (t.to_account_id === accountId) v += t.to_amount != null ? Number(t.to_amount) : amt;
    return v;
  }
  return 0;
}
function dateOn(y, m, d) {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}
function cardDue(acc, txs, cycle, today) {
  const S = Number(cycle && cycle.statementDay), D = Number(cycle && cycle.dueDay);
  if (!(S >= 1 && S <= 31 && D >= 1 && D <= 31)) return null;
  const [y, m] = today.split("-").map(Number);
  let stmt = dateOn(y, m - 1, S);
  if (stmt > today) stmt = dateOn(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, S);
  const [sy, sm] = stmt.split("-").map(Number);
  let due = dateOn(sy, sm - 1, D);
  if (due <= stmt) due = dateOn(sm === 12 ? sy + 1 : sy, sm === 12 ? 0 : sm, D);
  let bal = Number(acc.initial_balance) || 0, paid = 0;
  for (const t of txs) {
    const v = effectOn(t, acc.id);
    if (t.date <= stmt) bal += v; else if (v > 0) paid += v;
  }
  const left = Math.max(0, Math.round((Math.max(0, -bal) - paid) * 100) / 100);
  return left > 0 ? { due, left } : null;
}

const RECURRING_THRESHOLD_DAYS = { once: 3, daily: 1, weekly: 1, monthly: 1, quarterly: 3, every4months: 3, yearly: 7 };
const INSTALLMENT_THRESHOLD_DAYS = 1;
const DEBT_THRESHOLD_DAYS = 3;

// ---- the email: ruled lines on paper, like the app ----
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const longDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const money = (it) => Number(it.amount).toLocaleString("en-US") + (it.cur ? " " + it.cur : "");
function headline(items) {
  const late = items.filter((it) => it.overdue).length, next = items.length - late;
  const say = (n, word) => n + " " + word + " payment" + (n > 1 ? "s" : "");
  return late ? say(late, "overdue") + (next ? " and " + next + " coming up" : "") : say(next, "upcoming");
}
function emailHtml(items) {
  const rows = [...items].sort((a, b) => a.date.localeCompare(b.date)).map((it) =>
    `<tr><td style="padding:14px 12px 14px 0;border-bottom:1px solid #DCE2D9;"><div style="font-size:16px;line-height:22px;color:#151A24;"><bdi>${esc(it.name)}</bdi></div>` +
    `<div style="font-size:13px;line-height:18px;color:${it.overdue ? "#A1223C" : "#565F6B"};">${it.overdue ? "Was due " : "Due "}${longDate(it.date)}</div></td>` +
    `<td style="padding:14px 0;border-bottom:1px solid #DCE2D9;text-align:right;white-space:nowrap;font-size:16px;color:#151A24;">${esc(money(it))}</td></tr>`).join("");
  return `<div style="background:#FAFBF8;padding:32px 20px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;"><div style="max-width:520px;margin:0 auto;">` +
    `<div style="font-size:14px;color:#565F6B;">Mega Ledger</div><div style="font-size:26px;line-height:34px;color:#1C2C54;margin:6px 0 20px;">${headline(items)}</div>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border-top:1px solid #BCC6BA;">${rows}</table>` +
    `<div style="font-size:13px;line-height:19px;color:#565F6B;margin-top:20px;">Mark them as paid in the app and the reminders stop. To turn these emails off: Settings, Notifications.</div></div></div>`;
}

function logKey(userId, itemType, itemId, date, channel) {
  return userId + "|" + itemType + "|" + itemId + "|" + date + "|" + channel;
}

// Sends to every subscription a user has (e.g. multiple devices). Returns true
// if at least one succeeded. Expired/invalid subscriptions (410/404) are deleted.
async function pushToUser(supabase, userId, subscriptions, title, body) {
  const mySubs = subscriptions.filter((s) => s.user_id === userId);
  let anySucceeded = false;
  for (const sub of mySubs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({ title, body })
      );
      anySucceeded = true;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
    }
  }
  return anySucceeded;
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
    if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set for this environment");
    if (!process.env.VAPID_PRIVATE_KEY) throw new Error("VAPID_PRIVATE_KEY is not set for this environment");
    if (!process.env.VITE_VAPID_PUBLIC_KEY) throw new Error("VITE_VAPID_PUBLIC_KEY is not set for this environment");

    webpush.setVapidDetails("mailto:noreply@example.com", process.env.VITE_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const today = todayISO();

    const [settingsRes, recurringRes, installmentsRes, debtsRes] = await Promise.all([
      supabase.from("user_settings").select("user_id, reminders_enabled, push_enabled").or("reminders_enabled.eq.true,push_enabled.eq.true"),
      supabase.from("recurring_payments").select("*").eq("active", true),
      supabase.from("installments").select("*"),
      supabase.from("debts").select("*"),
    ]);
    const checks = [["user_settings", settingsRes], ["recurring_payments", recurringRes], ["installments", installmentsRes], ["debts", debtsRes]];
    for (let i = 0; i < checks.length; i++) {
      const name = checks[i][0];
      const r = checks[i][1];
      if (r.error) throw new Error("Reading " + name + " failed: " + r.error.message);
    }

    const wantsEmail = {};
    const wantsPush = {};
    const enabledUserIds = new Set();
    for (const row of settingsRes.data || []) {
      enabledUserIds.add(row.user_id);
      wantsEmail[row.user_id] = !!row.reminders_enabled;
      wantsPush[row.user_id] = !!row.push_enabled;
    }
    if (enabledUserIds.size === 0) return res.status(200).json({ emailSent: 0, pushSent: 0, note: "no users opted in" });

    // which currency each account is in, so an amount can say so (simply left out if this fails)
    const accRes = await supabase.from("accounts").select("id, currency").in("user_id", [...enabledUserIds]);
    const curOf = {};
    for (const a of accRes.data || []) curOf[a.id] = a.currency || "";

    const perUser = {};
    const addItem = (userId, entry) => {
      if (!enabledUserIds.has(userId)) return;
      (perUser[userId] = perUser[userId] || []).push(entry);
    };

    for (const r of recurringRes.data || []) {
      const next = nextUnpostedOccurrence(r);
      if (!next) continue;
      const threshold = RECURRING_THRESHOLD_DAYS[r.frequency] != null ? RECURRING_THRESHOLD_DAYS[r.frequency] : 3;
      const daysAway = daysBetween(today, next);
      if (daysAway <= threshold) {
        const alreadyPaid = postedAmountForDate(r.posted_dates, next).sum;
        const amountDue = Math.max(0, Math.round((Number(r.amount) - alreadyPaid) * 100) / 100);
        addItem(r.user_id, { type: "recurring", id: r.id, date: next, name: r.name, amount: amountDue, cur: curOf[r.account_id], overdue: daysAway < 0 });
      }
    }
    for (const inst of installmentsRes.data || []) {
      const monthlyPayment = Number(inst.monthly_payment);
      const paidSum = (inst.payments || []).reduce((s, p) => s + Number(p.amount), 0);
      const periodsCovered = monthlyPayment > 0 ? Math.floor((paidSum + 1e-9) / monthlyPayment) : (inst.payments || []).length;
      if (periodsCovered >= inst.number_of_payments) continue;
      const remainingTotal = Number(inst.total_amount) - paidSum;
      if (remainingTotal <= 0) continue;
      const next = addMonthsISO(inst.start_date, periodsCovered + 1);
      const nextAmount = Math.max(0, Math.round((Math.min(Number(inst.total_amount), monthlyPayment * (periodsCovered + 1)) - paidSum) * 100) / 100);
      const daysAway = daysBetween(today, next);
      if (daysAway <= INSTALLMENT_THRESHOLD_DAYS) {
        addItem(inst.user_id, { type: "installment", id: inst.id, date: next, name: inst.name, amount: nextAmount, cur: curOf[inst.account_id], overdue: daysAway < 0 });
      }
    }
    for (const debt of debtsRes.data || []) {
      if (!debt.due_date) continue;
      const paid = (debt.payments || []).reduce((s, p) => s + Number(p.amount), 0);
      const remaining = Number(debt.amount) - paid;
      if (remaining <= 0) continue;
      const daysAway = daysBetween(today, debt.due_date);
      if (daysAway <= DEBT_THRESHOLD_DAYS) {
        const label = (debt.direction === "owe" ? "Pay " : "Collect from ") + debt.person;
        addItem(debt.user_id, { type: "debt", id: debt.id, date: debt.due_date, name: label, amount: remaining, cur: debt.currency, overdue: daysAway < 0 });
      }
    }

    // credit cards with a billing cycle: remind 3 days before the payment is due
    const extrasRes = await supabase.from("user_settings").select("user_id, extras").in("user_id", [...enabledUserIds]);
    const cyclesByUser = {};
    for (const r of extrasRes.data || []) if (r.extras && r.extras.cardCycles) cyclesByUser[r.user_id] = r.extras.cardCycles;
    const cardIds = Object.values(cyclesByUser).flatMap((c) => Object.keys(c));
    if (cardIds.length) {
      const [cardAccRes, cardTxRes] = await Promise.all([
        supabase.from("accounts").select("id, user_id, name, initial_balance, currency").in("id", cardIds),
        every((o) => supabase.from("transactions").select("id, type, amount, to_amount, account_id, to_account_id, date", o).or(`account_id.in.(${cardIds.join(",")}),to_account_id.in.(${cardIds.join(",")})`).order("id")),
      ]);
      for (const acc of cardAccRes.data || []) {
        const d = cardDue(acc, cardTxRes.data || [], (cyclesByUser[acc.user_id] || {})[acc.id], today);
        if (!d) continue;
        const daysAway = daysBetween(today, d.due);
        if (daysAway <= 3) addItem(acc.user_id, { type: "card", id: acc.id, date: d.due, name: acc.name + " payment", amount: d.left, cur: acc.currency, overdue: daysAway < 0 });
      }
    }

    const userIds = Object.keys(perUser);
    if (userIds.length === 0) return res.status(200).json({ emailSent: 0, pushSent: 0, note: "nobody has anything due within their reminder window right now" });

    const [logRes, subsRes] = await Promise.all([
      supabase.from("reminder_log").select("user_id, item_type, item_id, occurrence_date, channel, sent_at").in("user_id", userIds),
      supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", userIds),
    ]);
    if (logRes.error) throw new Error("Reading reminder_log failed: " + logRes.error.message);
    if (subsRes.error) throw new Error("Reading push_subscriptions failed: " + subsRes.error.message);
    // Two different dedup rules: an upcoming (not-yet-due) item reminds once,
    // ever, per occurrence - matched regardless of when it was sent. An overdue
    // item reminds once per DAY until it's paid - matched only if it was
    // already sent specifically today, so tomorrow it fires again.
    const sentEverSet = new Set((logRes.data || []).map((r) => logKey(r.user_id, r.item_type, r.item_id, r.occurrence_date, r.channel)));
    const sentTodaySet = new Set(
      (logRes.data || [])
        .filter((r) => r.sent_at && r.sent_at.slice(0, 10) === today)
        .map((r) => logKey(r.user_id, r.item_type, r.item_id, r.occurrence_date, r.channel))
    );
    const subscriptions = subsRes.data || [];

    const usersRes = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (usersRes.error) throw new Error("Listing users failed: " + usersRes.error.message);
    const emailById = {};
    for (const u of usersRes.data.users || []) emailById[u.id] = u.email;

    let emailSent = 0;
    let pushSent = 0;
    const logRows = [];
    const skipped = [];
    const details = [];
    const nowIso = new Date().toISOString();

    const notYetSent = (userId, it, channel) => {
      const key = logKey(userId, it.type, it.id, it.date, channel);
      return it.overdue ? !sentTodaySet.has(key) : !sentEverSet.has(key);
    };

    for (const userId of userIds) {
      const allItems = perUser[userId];
      const detail = { userId, email: emailById[userId] || null, items: allItems.map((it) => it.name + (it.overdue ? " (overdue)" : "")), emailResult: "not requested", pushResult: "not requested" };

      if (wantsEmail[userId]) {
        const items = allItems.filter((it) => notYetSent(userId, it, "email"));
        const email = emailById[userId];
        if (items.length === 0) {
          detail.emailResult = "already sent for this item earlier";
        } else if (!email) {
          detail.emailResult = "skipped: no email on file";
        } else {
          const html = emailHtml(items);
          const subject = headline(items);
          const resp = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ from: "Mega Ledger <onboarding@resend.dev>", to: email, subject, html }),
          });
          if (resp.ok) {
            emailSent++;
            detail.emailResult = "sent to " + email;
            for (const it of items) logRows.push({ user_id: userId, item_type: it.type, item_id: it.id, occurrence_date: it.date, channel: "email", sent_at: nowIso });
          } else {
            const bodyText = await resp.text().catch(() => "");
            const reason = "Resend responded " + resp.status + ": " + bodyText.slice(0, 300);
            detail.emailResult = "skipped: " + reason;
            skipped.push({ userId, channel: "email", reason });
          }
        }
      }

      if (wantsPush[userId]) {
        const items = allItems.filter((it) => notYetSent(userId, it, "push"));
        const userSubCount = subscriptions.filter((s) => s.user_id === userId).length;
        if (items.length === 0) {
          detail.pushResult = "already sent for this item earlier";
        } else if (userSubCount === 0) {
          detail.pushResult = "skipped: no active push subscription for this user";
        } else {
          const title = headline(items);
          const body = items.map((it) => it.name + " " + money(it) + (it.overdue ? " (overdue)" : "")).join(", ");
          const ok = await pushToUser(supabase, userId, subscriptions, title, body);
          if (ok) {
            pushSent++;
            detail.pushResult = "sent to " + userSubCount + " device(s)";
            for (const it of items) logRows.push({ user_id: userId, item_type: it.type, item_id: it.id, occurrence_date: it.date, channel: "push", sent_at: nowIso });
          } else {
            detail.pushResult = "skipped: send failed to all devices";
            skipped.push({ userId, channel: "push", reason: "no active subscription or all sends failed" });
          }
        }
      }

      details.push(detail);
    }

    if (logRows.length) {
      // No ignoreDuplicates here, deliberately - an overdue item's existing log
      // row must have its sent_at refreshed each day, not be silently skipped.
      const upsertRes = await supabase
        .from("reminder_log")
        .upsert(logRows, { onConflict: "user_id,item_type,item_id,occurrence_date,channel" });
      if (upsertRes.error) throw new Error("Writing reminder_log failed: " + upsertRes.error.message);
    }

    return res.status(200).json({ emailSent, pushSent, skipped, details });
  } catch (e) {
    console.error("send-reminders failed:", e);
    return res.status(500).json({ error: e.message || String(e) });
  }
}
