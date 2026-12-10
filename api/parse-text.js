import { createClient } from "@supabase/supabase-js";

/* POST /api/parse-text   Body: { text }   Header: Authorization: Bearer <Supabase token>
   Turns a spoken or typed sentence ("دفعت ٢٠٠ بنزين من الراجحي") into the
   fields of a transaction, using the user's own accounts and categories.
   Nothing is saved: the app fills the add form and the user saves it. */

const TOOL = {
  name: "fill_transaction",
  description: "Fill the transaction the user described.",
  input_schema: {
    type: "object",
    properties: {
      type: { type: "string", enum: ["expense", "income"] },
      amount: { type: "number" },
      currency: { type: "string", description: "ISO code if said, else empty." },
      merchant: { type: "string", description: "Shop/brand/person if said, short. Empty if not." },
      account_id: { type: "string", description: "Account id from the list if the user named one (bank, cash, card), else empty." },
      category_id: { type: "string", description: "Best-fitting category id from the list." },
      date: { type: "string", description: "YYYY-MM-DD if a day was said (امبارح = yesterday), else empty." },
      note: { type: "string", description: "A short note in the user's words, without the amount." },
    },
    required: ["amount"],
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "Add ANTHROPIC_API_KEY in Vercel" });
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data: u, error: ue } = await supabase.auth.getUser(token);
    if (ue || !u?.user) return res.status(401).json({ error: "Sign in again" });
    const userId = u.user.id;
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const text = String(body.text || "").trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: "Say something" });

    const [accRes, catRes] = await Promise.all([
      supabase.from("accounts").select("id, name, type, currency").eq("user_id", userId).eq("status", "active"),
      supabase.from("categories").select("id, name, type, parent_id").eq("user_id", userId),
    ]);
    const cats = catRes.data || [];
    const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
    const choices = cats.filter((c) => c.parent_id || !cats.some((k) => k.parent_id === c.id))
      .map((c) => `${c.id}: ${c.type} · ${(byId[c.parent_id] ? byId[c.parent_id].name + " › " : "") + c.name}`);
    const prompt = [
      `Today is ${new Date().toISOString().slice(0, 10)}. The user said (Egyptian Arabic or English): "${text}"`,
      "Their accounts (id: name · type · currency):", ...(accRes.data || []).map((a) => `${a.id}: ${a.name} · ${a.type} · ${a.currency || ""}`),
      "Their categories (id: type · path):", ...choices,
      "Call fill_transaction. Arabic numerals (٢٠٠) are numbers. 'ألف' = 1000.",
    ].join("\n");
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.RECEIPT_MODEL || "claude-haiku-5-5", max_tokens: 500, tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name }, messages: [{ role: "user", content: prompt }] }),
    });
    const out = await resp.json();
    if (!resp.ok) return res.status(502).json({ error: out?.error?.message || "Couldn't read that" });
    const r = (out.content || []).find((b) => b.type === "tool_use")?.input || {};
    const accIds = new Set((accRes.data || []).map((a) => a.id));
    return res.status(200).json({
      type: r.type === "income" ? "income" : "expense",
      amount: Number(r.amount) > 0 ? Math.round(Number(r.amount) * 100) / 100 : null,
      currency: r.currency || null,
      accountId: accIds.has(r.account_id) ? r.account_id : null,
      categoryId: byId[r.category_id] ? r.category_id : null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || "") ? r.date : null,
      note: [r.merchant, r.note].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · ").slice(0, 80),
    });
  } catch (e) {
    return res.status(500).json({ error: e.message || String(e) });
  }
}
