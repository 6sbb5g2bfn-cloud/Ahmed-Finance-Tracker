import { createClient } from "@supabase/supabase-js";

/* =========================================================================
   QUICK ADD — called by the user's iPhone Shortcut when a bank SMS arrives
   (or by hand with any text). Body: { token, text, account? }.
   Claude reads the message and picks the amount, account and category from
   the user's own lists; we save it as a transaction. Messages that aren't a
   payment (OTPs, ads) are skipped.
   ========================================================================= */

const TOOL = {
  name: "record_sms",
  description: "Record what this bank message says.",
  input_schema: {
    type: "object",
    properties: {
      is_transaction: { type: "boolean", description: "True only if money actually moved (a purchase, withdrawal, transfer out, salary or money in). False for OTPs, declined payments, ads, balance alerts." },
      type: { type: "string", enum: ["expense", "income"] },
      amount: { type: "number", description: "The amount that moved, positive." },
      currency: { type: "string", description: "ISO code, e.g. SAR, EGP, USD." },
      merchant: { type: "string", description: "Shop or counterparty, short." },
      account_id: { type: "string", description: "The id of the user's account this happened on, from the list, matched on bank name, card type (credit/debit/mada) and currency." },
      category_id: { type: "string", description: "Best-fitting category id from the list for an expense, or empty." },
      date: { type: "string", description: "YYYY-MM-DD if the message gives a date, else empty." },
    },
    required: ["is_transaction"],
  },
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") { res.setHeader("Access-Control-Allow-Headers", "content-type"); return res.status(204).end(); }
  if (req.method !== "POST") return res.status(405).json({ ok: false, message: "Use POST" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const token = String(body.token || "").trim();
    const text = String(body.text || "").slice(0, 2000).trim();
    if (!token || !text) return res.status(400).json({ ok: false, message: "Send token and text" });
    if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ ok: false, message: "Reading isn't set up on the server" });

    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const st = await supabase.from("user_settings").select("user_id, currency").eq("api_token", token).maybeSingle();
    if (st.error || !st.data) return res.status(401).json({ ok: false, message: "This key isn't valid — make a new one in Mega Ledger settings" });
    const userId = st.data.user_id;
    const main = st.data.currency || "EGP";

    const [accRes, catRes] = await Promise.all([
      supabase.from("accounts").select("id, name, type, currency, status").eq("user_id", userId).eq("status", "active"),
      supabase.from("categories").select("id, name, type, parent_id").eq("user_id", userId),
    ]);
    const accounts = accRes.data || [];
    const cats = catRes.data || [];
    const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
    const expenseChoices = cats.filter((c) => c.type === "expense" && (c.parent_id || !cats.some((k) => k.parent_id === c.id)))
      .map((c) => ({ id: c.id, path: (byId[c.parent_id] ? byId[c.parent_id].name + " › " : "") + c.name }));
    const incomeCat = cats.find((c) => c.type === "income" && /salary|راتب|مرتب/i.test(c.name)) || cats.find((c) => c.type === "income");

    // the user's past choices for the same merchants help the guess
    const recent = await supabase.from("transactions").select("notes, category_id, account_id").eq("user_id", userId).eq("type", "expense")
      .order("date", { ascending: false }).limit(150);
    const examples = [];
    const seen = new Set();
    for (const t of recent.data || []) {
      const n = (t.notes || "").replace(/\s*\((SMS|recurring)\)$/, "").trim();
      if (!n || seen.has(n) || !byId[t.category_id]) continue;
      seen.add(n);
      examples.push(`${n.slice(0, 40)} → ${t.category_id}`);
      if (examples.length >= 40) break;
    }

    const prompt = [
      "A bank sent this SMS to the user (it may be Arabic or English). Read it and call record_sms.",
      `Today is ${new Date().toISOString().slice(0, 10)}. The user's main currency is ${main}.`,
      "Their accounts (id: name · type · currency):",
      ...accounts.map((a) => `${a.id}: ${a.name} · ${a.type} · ${a.currency || main}`),
      "Their expense categories (id: path):",
      ...expenseChoices.map((c) => `${c.id}: ${c.path}`),
      examples.length ? "Merchants they filed before (merchant → category id):\n" + examples.join("\n") : "",
      body.account ? `The user's shortcut says this came from account: ${String(body.account).slice(0, 60)}` : "",
      "SMS:", text,
    ].filter(Boolean).join("\n");

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.RECEIPT_MODEL || "claude-haiku-5-5", max_tokens: 600,
        tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name },
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!resp.ok) return res.status(502).json({ ok: false, message: "Couldn't read the message right now" });
    const out = await resp.json();
    const r = (out.content || []).find((b) => b.type === "tool_use")?.input || {};
    if (!r.is_transaction || !(Number(r.amount) > 0)) return res.status(200).json({ ok: true, skipped: true, message: "Not a payment — nothing added" });

    const account = accounts.find((a) => a.id === r.account_id)
      || accounts.find((a) => (a.currency || main) === (r.currency || main) && a.type !== "credit")
      || accounts[0];
    if (!account) return res.status(200).json({ ok: false, message: "Add an account in Mega Ledger first" });
    const type = r.type === "income" ? "income" : "expense";
    const categoryId = type === "income" ? (incomeCat?.id || null) : (byId[r.category_id] ? r.category_id : null);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date || "") ? r.date : new Date().toISOString().slice(0, 10);
    let amount = Math.round(Number(r.amount) * 100) / 100;
    const ins = await supabase.from("transactions").insert({
      user_id: userId, type, amount, category_id: categoryId, account_id: account.id, to_account_id: null,
      date, notes: `${(r.merchant || "SMS").slice(0, 60)} (SMS)`,
    }).select().single();
    if (ins.error) return res.status(500).json({ ok: false, message: "Couldn't save: " + ins.error.message });
    const cat = categoryId ? (byId[byId[categoryId]?.parent_id]?.name ? byId[byId[categoryId].parent_id].name + " › " : "") + byId[categoryId].name : "no category";
    const cur = account.currency || main;
    const note = (r.currency && r.currency !== cur) ? ` (message said ${r.currency})` : "";
    return res.status(200).json({ ok: true, message: `Added ${amount} ${cur} · ${r.merchant || ""} · ${cat} · ${account.name}${note}`, id: ins.data.id });
  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message || String(e) });
  }
}
