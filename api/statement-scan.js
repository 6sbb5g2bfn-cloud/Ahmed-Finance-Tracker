import { createClient } from "@supabase/supabase-js";

/* POST /api/statement-scan
   Body: { files: [{ data: <base64>, mediaType }], accountName?, currency? }
   Header: Authorization: Bearer <Supabase token>
   Reads a bank statement (PDF or screenshots) and returns its transactions,
   each with a suggested category from the user's own list. Saves nothing. */

const TOOL = {
  name: "record_statement",
  description: "Record every transaction line on the statement.",
  input_schema: {
    type: "object",
    properties: {
      currency: { type: "string" },
      transactions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            date: { type: "string", description: "YYYY-MM-DD" },
            description: { type: "string", description: "The statement's text for the line, short." },
            merchant: { type: "string", description: "Clean merchant/brand name if clear, e.g. Amazon, Panda, Netflix. Empty if not." },
            amount: { type: "number", description: "Positive amount." },
            direction: { type: "string", enum: ["out", "in"], description: "out = debit/purchase/withdrawal/transfer out; in = credit/salary/refund/transfer in." },
            is_transfer: { type: "boolean", description: "True for moves between the user's own accounts or card repayments." },
            category_id: { type: "string", description: "Best category id from the list for this line, or empty." },
          },
          required: ["date", "amount", "direction"],
        },
      },
    },
    required: ["transactions"],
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
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const IMG = ["image/jpeg", "image/png", "image/webp"];
    const files = (Array.isArray(body.files) ? body.files : []).filter((f) => f && typeof f.data === "string" && f.data.length).slice(0, 6);
    if (!files.length) return res.status(400).json({ error: "No file sent" });
    if (files.reduce((s, f) => s + f.data.length, 0) > 4_200_000) return res.status(413).json({ error: "File too large — send fewer pages" });
    const blocks = files.map((f) => f.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } }
      : { type: "image", source: { type: "base64", media_type: IMG.includes(f.mediaType) ? f.mediaType : "image/jpeg", data: f.data } });

    const cats = (await supabase.from("categories").select("id, name, type, parent_id").eq("user_id", u.user.id)).data || [];
    const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
    const list = cats.filter((c) => c.parent_id || !cats.some((k) => k.parent_id === c.id))
      .map((c) => `${c.id}: ${c.type} · ${(byId[c.parent_id] ? byId[c.parent_id].name + " › " : "") + c.name}`).join("\n");
    const prompt = `This is a bank or card statement${body.accountName ? ` for the account "${String(body.accountName).slice(0, 60)}"` : ""}. List EVERY transaction line (skip opening/closing balance lines and totals). Dates as YYYY-MM-DD. Amounts positive with direction out/in.${body.currency ? ` Amounts are in ${body.currency} unless shown otherwise.` : ""}
Pick a category_id from the user's categories (expense ids for "out", income ids for "in"):
${list}`;
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.RECEIPT_MODEL || "claude-haiku-5-5", max_tokens: 8000, tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name },
        messages: [{ role: "user", content: [...blocks, { type: "text", text: prompt }] }] }),
    });
    const out = await resp.json();
    if (!resp.ok) return res.status(502).json({ error: out?.error?.message || "Couldn't read the statement" });
    const r = (out.content || []).find((b) => b.type === "tool_use")?.input || {};
    const txs = (r.transactions || []).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.date || "") && Number(x.amount) > 0).slice(0, 300).map((x) => ({
      date: x.date, description: String(x.description || "").slice(0, 80), merchant: String(x.merchant || "").slice(0, 40),
      amount: Math.round(Number(x.amount) * 100) / 100, direction: x.direction === "in" ? "in" : "out", isTransfer: !!x.is_transfer,
      categoryId: byId[x.category_id] ? x.category_id : null,
    }));
    return res.status(200).json({ currency: r.currency || body.currency || null, transactions: txs });
  } catch (e) {
    return res.status(500).json({ error: e.message || String(e) });
  }
}
