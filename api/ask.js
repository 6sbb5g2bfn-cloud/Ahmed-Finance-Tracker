import { createClient } from "@supabase/supabase-js";

/* =========================================================================
   POST /api/ask
   Body: { question, context, history?: [{ q, a }] }
   Header: Authorization: Bearer <the signed-in user's Supabase access token>

   Answers a question about the user's own money from the summary the app
   sends (context). Returns { answer, chart? }. Needs ANTHROPIC_API_KEY;
   ASK_MODEL can override the model (default: Claude Haiku 5.5).
   ========================================================================= */

const TOOL = {
  name: "answer",
  description: "Answer the user's question about their money.",
  input_schema: {
    type: "object",
    properties: {
      answer: { type: "string", description: "The answer in Egyptian Arabic, 1–3 short sentences, numbers with thousands separators. Put the key number in **bold**." },
      chart: {
        type: "object",
        description: "Optional small bar chart that helps (e.g. months compared, top categories). Omit if it adds nothing.",
        properties: {
          title: { type: "string" },
          labels: { type: "array", items: { type: "string" }, description: "Short labels, max 6." },
          values: { type: "array", items: { type: "number" } },
        },
        required: ["labels", "values"],
      },
    },
    required: ["answer"],
  },
};

const SYSTEM = `You are the assistant inside Mega Ledger, a personal finance app. Answer only from the data given (the user's own accounts, months, categories and transactions). Do the arithmetic carefully. If the data can't answer the question, say so briefly and say what's missing. Never invent numbers. "Saved" lines (jamʿiyas, apartment installments, investing) are not spending. Reply in Egyptian Arabic, short and friendly, and always through the answer tool.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "Ask isn't switched on: add ANTHROPIC_API_KEY in Vercel." });
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Not signed in" });
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY);
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) return res.status(401).json({ error: "Your session expired — sign in again." });

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const question = String(body.question || "").trim().slice(0, 500);
    const context = String(body.context || "").slice(0, 60000);
    if (!question) return res.status(400).json({ error: "Ask a question" });
    const history = (Array.isArray(body.history) ? body.history : []).slice(-4)
      .flatMap((h) => [{ role: "user", content: String(h.q || "").slice(0, 500) }, { role: "assistant", content: String(h.a || "").slice(0, 800) }])
      .filter((m) => m.content);

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.ASK_MODEL || process.env.RECEIPT_MODEL || "claude-haiku-5-5",
        max_tokens: 1024,
        system: `${SYSTEM}\n\nTHE USER'S DATA:\n${context}`,
        tools: [TOOL],
        tool_choice: { type: "tool", name: TOOL.name },
        messages: [...history, { role: "user", content: question }],
      }),
    });
    const data = await resp.json();
    if (!resp.ok) return res.status(502).json({ error: data?.error?.message || `Anthropic API error ${resp.status}` });
    const out = (data.content || []).find((b) => b.type === "tool_use")?.input || {};
    let chart = null;
    if (out.chart && Array.isArray(out.chart.labels) && Array.isArray(out.chart.values)) {
      const n = Math.min(6, out.chart.labels.length, out.chart.values.length);
      if (n > 0) chart = { title: String(out.chart.title || ""), labels: out.chart.labels.slice(0, n).map(String), values: out.chart.values.slice(0, n).map(Number) };
    }
    return res.status(200).json({ answer: String(out.answer || "مقدرتش ألاقي إجابة."), chart });
  } catch (e) {
    console.error("ask failed:", e);
    return res.status(500).json({ error: e.message || String(e) });
  }
}
