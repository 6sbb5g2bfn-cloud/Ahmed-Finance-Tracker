import { createClient } from "@supabase/supabase-js";
import { understand } from "./_say.js";

/* POST /api/parse-text   Body: { text }   Header: Authorization: Bearer <Supabase token>
   Turns what was said or typed into transactions, using the user's own accounts and
   categories: one ("دفعت ٢٠٠ بنزين من الراجحي") or a whole day in a sentence
   ("تاكسي ٢٥ كاش، سوبر ماركت ٨٧، وقهوة ١٢").
   → { entries: [{ type, amount, currency, accountId, toAccountId, arrived, categoryId, date, note }], …the first one's fields }
   Nothing is saved: the app shows them and the user saves. */

const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");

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
    const text = String(body.text || "").trim().slice(0, 1500);
    if (!text) return res.status(400).json({ error: "Say something" });
    const today = isDay(body.today) ? body.today : new Date().toISOString().slice(0, 10); // the phone's own day

    let entries;
    try { entries = await understand(supabase, userId, text, today); } catch (e) { return res.status(502).json({ error: e.message || "Couldn't read that" }); }
    if (!entries.length) return res.status(422).json({ error: "No amount in that. Try: taxi 25, lunch 40" });
    return res.status(200).json({ ...entries[0], entries });
  } catch (e) {
    return res.status(500).json({ error: e.message || String(e) });
  }
}
