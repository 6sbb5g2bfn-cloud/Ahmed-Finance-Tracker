import { createClient } from "@supabase/supabase-js";

/* GET /api/widget?token=<personal key>
   Returns the numbers the app last saved for the iPhone widget (what you can
   spend today, limit left, next payments). Read-only. */
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  try {
    const token = String((req.query && req.query.token) || "").trim();
    if (!token) return res.status(400).json({ ok: false, message: "Add ?token=your key" });
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const st = await supabase.from("user_settings").select("extras").eq("api_token", token).maybeSingle();
    if (st.error || !st.data) return res.status(401).json({ ok: false, message: "Key not valid — make a new one in Mega Ledger" });
    const w = st.data.extras && st.data.extras.widget;
    if (!w) return res.status(200).json({ ok: false, message: "Open Mega Ledger once to fill the widget" });
    return res.status(200).json({ ok: true, ...w });
  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message || String(e) });
  }
}
