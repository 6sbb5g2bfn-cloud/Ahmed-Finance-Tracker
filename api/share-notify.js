import { createClient } from "@supabase/supabase-js";
import { every } from "./_rows.js";
import webpush from "web-push";

/* Called by the app right after someone records a payment on an account they
   share (e.g. Israa's home money). Tells each person it's shared with, by push:
   "إسراء · 1,000 — البيت › سوبر ماركت · فراخ · فاضل 9,000". */

const fmt = (n) => Math.round(n).toLocaleString("en-US");

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.VAPID_PRIVATE_KEY) return res.status(200).json({ sent: 0, reason: "push not configured" });
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Not signed in" });
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data: u, error: ue } = await supabase.auth.getUser(token);
    if (ue || !u?.user) return res.status(401).json({ error: "Session expired" });
    const me = u.user.id;
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});

    const { data: tx } = await supabase.from("transactions").select("*").eq("id", String(body.txId || "")).maybeSingle();
    if (!tx) return res.status(404).json({ error: "Not found" });
    const accIds = [tx.account_id, tx.to_account_id].filter(Boolean);
    // the owner recorded it → tell the viewers; a viewer sent money in → tell the owner
    const owner = tx.user_id === me;
    const q = supabase.from("account_shares").select("*").in("account_id", accIds);
    const { data: shares } = await (owner ? q.eq("owner_id", me) : q.eq("viewer_id", me).eq("owner_id", tx.user_id));
    if (!shares?.length) return res.status(owner ? 200 : 403).json({ sent: 0 });

    const accId = shares[0].account_id;
    const [{ data: acc }, { data: txs }, { data: cats }] = await Promise.all([
      supabase.from("accounts").select("*").eq("id", accId).single(),
      every((o) => supabase.from("transactions").select("id, type, amount, to_amount, account_id, to_account_id", o).or(`account_id.eq.${accId},to_account_id.eq.${accId}`).order("id")),
      supabase.from("categories").select("id, name, parent_id").eq("user_id", tx.user_id),
    ]);
    let bal = Number(acc?.initial_balance || 0);
    for (const t of txs || []) {
      if (t.type === "income" && t.account_id === accId) bal += Number(t.amount);
      else if (t.type === "expense" && t.account_id === accId) bal -= Number(t.amount);
      else if (t.type === "transfer") {
        if (t.account_id === accId) bal -= Number(t.amount);
        if (t.to_account_id === accId) bal += Number(t.to_amount ?? t.amount);
      }
    }
    const c = (cats || []).find((x) => x.id === tx.category_id);
    const p = c?.parent_id ? (cats || []).find((x) => x.id === c.parent_id) : null;
    const what = tx.type === "expense" ? [p?.name, c?.name].filter(Boolean).join(" › ") : tx.type === "income" || tx.to_account_id === accId ? "دخل للحساب" : "خرج من الحساب";
    const who = owner ? (shares[0].owner_name || "مصروف البيت") : "وصلك مصروف البيت";
    const title = `${who} · ${fmt(Number(tx.amount))}`;
    const text = `${what}${tx.notes ? ` · ${tx.notes}` : ""}، فاضل ${fmt(bal)} في ${acc?.name || "الحساب"}`;

    webpush.setVapidDetails("mailto:noreply@example.com", process.env.VITE_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const viewers = owner ? [...new Set(shares.map((s) => s.viewer_id))] : [tx.user_id];
    const { data: subs } = await supabase.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", viewers);
    let sent = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body: text })); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
    }
    return res.status(200).json({ sent });
  } catch (e) {
    console.error("share-notify failed:", e);
    return res.status(500).json({ error: e.message });
  }
}
