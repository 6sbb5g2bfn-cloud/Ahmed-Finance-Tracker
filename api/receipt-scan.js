import { createClient } from "@supabase/supabase-js";

/* =========================================================================
   POST /api/receipt-scan
   Body: { files: [{ data: <base64>, mediaType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf" }], currency?: "EGP" }
         (older clients: { image, mediaType })
   Header: Authorization: Bearer <the signed-in user's Supabase access token>

   Sends the photo of a receipt (or a screenshot of an online order) to Claude
   and returns the items it reads, each put in one fixed group so spending can
   be added up across shops. Needs ANTHROPIC_API_KEY in Vercel's environment
   variables. RECEIPT_MODEL can override the model (default: Claude Haiku 5.5).
   ========================================================================= */

const GROUPS = [
  "Fresh food", "Meat & fish", "Dairy & eggs", "Bakery", "Pantry", "Snacks & sweets", "Drinks",
  "Cleaning", "Personal care", "Baby & kids", "Kitchen & home", "Electronics", "Clothes",
  "Health & pharmacy", "Delivery & fees", "Other",
];

const TOOL = {
  name: "record_receipt",
  description: "Record what the receipt or order screenshot shows.",
  input_schema: {
    type: "object",
    properties: {
      merchant: { type: "string", description: "Shop or app name, e.g. Carrefour, Noon, Amazon, Talabat Mart. Empty if not shown." },
      date: { type: "string", description: "Purchase date as YYYY-MM-DD, empty if not shown." },
      currency: { type: "string", description: "ISO code of the amounts, e.g. EGP or SAR." },
      total: { type: "number", description: "The final amount paid (after discounts, delivery and tax)." },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "Short readable product name, in the language printed (Arabic stays Arabic)." },
            quantity: { type: "number" },
            unit_price: { type: "number" },
            amount: { type: "number", description: "Line total paid for this item, after any line discount." },
            group: { type: "string", enum: GROUPS },
            category_id: { type: "string", description: "The id of the best-fitting category from the user's own list, or empty if none fits." },
          },
          required: ["name", "amount", "group"],
        },
      },
      notes: { type: "string", description: "Anything unclear (cut-off lines, unreadable prices). Empty if all clear." },
    },
    required: ["items", "total"],
  },
};

const PROMPT = `Read this receipt or online-order screenshot (supermarket, Noon, Amazon, pharmacy, etc.).
List every purchased item with its line total (quantity × unit price).
On Amazon/Noon order pages the price under an item is the UNIT price, and a small number badge on the product photo (e.g. "2", "3") is the quantity: then amount = badge × price, quantity = badge, unit_price = price.
Before answering, check that the item amounts add up to the order's item subtotal; if they don't, look again for quantities you missed. Put delivery fees, service fees and tips as their own items in "Delivery & fees".
If there is an order-level discount, add it as one item named "Discount" with a negative amount in "Other".
Pick each item's group from the allowed list only. Never invent items or prices you cannot read: mention them in notes instead.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: "Receipt reading isn't switched on yet: add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables, then redeploy." });
    }

    // Only signed-in users of this app may spend the API key.
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ error: "Not signed in" });
    const supabase = createClient(
      process.env.VITE_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY,
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) return res.status(401).json({ error: "Your session expired — sign in again." });

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const IMG = ["image/jpeg", "image/png", "image/webp"];
    const raw = Array.isArray(body.files) ? body.files : (body.image ? [{ data: body.image, mediaType: body.mediaType }] : []);
    const files = raw
      .filter((f) => f && typeof f.data === "string" && f.data.length > 0)
      .slice(0, 4)
      .map((f) => ({ data: f.data, mediaType: f.mediaType === "application/pdf" ? "application/pdf" : (IMG.includes(f.mediaType) ? f.mediaType : "image/jpeg") }));
    if (!files.length) return res.status(400).json({ error: "No image sent" });
    if (files.reduce((s, f) => s + f.data.length, 0) > 6_000_000) return res.status(413).json({ error: "Files too large" });
    const blocks = files.map((f) => f.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data } }
      : { type: "image", source: { type: "base64", media_type: f.mediaType, data: f.data } });
    // the user's own categories, so each item lands where they'd file it
    const cats = (Array.isArray(body.categories) ? body.categories : [])
      .filter((c) => c && typeof c.id === "string" && typeof c.path === "string")
      .slice(0, 150);
    const catIds = new Set(cats.map((c) => c.id));
    const catText = cats.length
      ? "\nAlso give each item a category_id from this list of the user's categories (id: path). Use the one the item really belongs to — e.g. tissues and detergent go to home/cleaning supplies, medicine to pharmacy, baby items to the child's group — not the shop's type:\n" +
        cats.map((c) => `${c.id}: ${String(c.path).slice(0, 80)}`).join("\n")
      : "";
    const multi = files.length > 1 || files[0].mediaType === "application/pdf"
      ? "\nThe files are parts or pages of the SAME receipt/order: read them together as one list, without counting any item twice where pages overlap."
      : "";

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.RECEIPT_MODEL || "claude-haiku-5-5",
        max_tokens: 4096,
        tools: [TOOL],
        tool_choice: { type: "tool", name: TOOL.name },
        messages: [{
          role: "user",
          content: [
            ...blocks,
            { type: "text", text: PROMPT + multi + catText + (body.currency ? `\nIf the currency isn't printed, assume ${body.currency}.` : "") },
          ],
        }],
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      const msg = data?.error?.message || `Anthropic API error ${resp.status}`;
      return res.status(502).json({ error: /credit|billing/i.test(msg) ? "Your Anthropic API balance is empty — top it up at console.anthropic.com." : msg });
    }
    const block = (data.content || []).find((b) => b.type === "tool_use");
    if (!block) return res.status(502).json({ error: "Couldn't read that image — try a clearer, straighter photo." });
    const r = block.input || {};
    const items = (r.items || [])
      .filter((it) => it && it.name && Number.isFinite(Number(it.amount)))
      .map((it) => ({
        name: String(it.name).slice(0, 120),
        quantity: Number.isFinite(Number(it.quantity)) ? Number(it.quantity) : null,
        unitPrice: Number.isFinite(Number(it.unit_price)) ? Number(it.unit_price) : null,
        amount: Math.round(Number(it.amount) * 100) / 100,
        group: GROUPS.includes(it.group) ? it.group : "Other",
        categoryId: catIds.has(it.category_id) ? it.category_id : null,
      }));
    return res.status(200).json({
      merchant: r.merchant || "",
      date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || "") ? r.date : "",
      currency: r.currency || body.currency || "",
      total: Number.isFinite(Number(r.total)) ? Number(r.total) : items.reduce((s, i) => s + i.amount, 0),
      notes: r.notes || "",
      items,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Reading the receipt failed" });
  }
}
