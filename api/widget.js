import { createClient } from "@supabase/supabase-js";
import { loadState, onTheirDay } from "./_state.js";
import { widgetSnapshot } from "../src/lib/widget.js";

/* GET /api/widget?token=<personal key>
   The numbers for the iPhone widgets (what you can spend today, the month's limit, the next payments
   and whether their accounts cover them), worked out now. Read-only. If that fails, the ones the app
   saved the last time it was open. */
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  try {
    const token = String((req.query && req.query.token) || "").trim();
    if (!token) return res.status(400).json({ ok: false, message: "Add ?token=your key" });
    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const st = await supabase.from("user_settings").select("user_id, currency, fx_overrides, extras, emergency_fund").eq("api_token", token).maybeSingle();
    if (st.error || !st.data) return res.status(401).json({ ok: false, message: "Key not valid. Copy the widget script again from Mega Ledger" });
    const x = st.data.extras || {}, lang = x.appearance?.lang === "ar" ? "ar" : "en";
    let w = null;
    try { const { state, fx } = await loadState(supabase, st.data); w = onTheirDay(x.tz, () => widgetSnapshot(state, fx)); } catch (e) { console.error("widget:", e); w = x.widget; }
    if (!w) return res.status(200).json({ ok: false, message: "Open Mega Ledger once to fill the widget" });
    return res.status(200).json({ ok: true, lang, ...w });
  } catch (e) {
    return res.status(500).json({ ok: false, message: e.message || String(e) });
  }
}
