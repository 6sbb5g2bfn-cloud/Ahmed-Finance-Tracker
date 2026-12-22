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

   With { mode: "pots" } it reads a savings app's screen instead (Thndr's home
   page) and returns { pots: [{ name, value }], cloudTotal, stocksTotal, notes }.
   It lives here, not in a file of its own, because the hosting plan allows 12
   functions and this app has 12.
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
      subtotal: { type: "number", description: "The items subtotal printed on the receipt/order before discounts and delivery (e.g. Amazon's 'Item(s) Subtotal'). Omit if not printed." },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "Short readable product name, in the language printed (Arabic stays Arabic)." },
            printed_price: { type: "number", description: "The price exactly as printed next to this item, whatever it means." },
            quantity: { type: "number", description: "How many were bought (an Amazon/Noon number badge on the photo is the quantity); 1 if not shown." },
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

// The model sometimes can't tell whether a printed price is per unit or for the
// line (Amazon shows unit prices with a quantity badge). The printed subtotal
// settles it: pick the reading of each multi-quantity line that makes the items
// add up to it. If there's no line for the order discount, add one.
const r2 = (n) => Math.round(n * 100) / 100;
function reconcile(items, subtotal, total) {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return;
  const pos = items.filter((it) => Number(it.amount) > 0);
  const sumOf = () => pos.reduce((s, it) => s + Number(it.amount), 0);
  if (Math.abs(sumOf() - subtotal) > 0.05) {
    const multi = pos.filter((it) => Number(it.quantity) > 1 && Number(it.printed_price) > 0).slice(0, 12);
    const base = pos.filter((it) => !multi.includes(it)).reduce((s, it) => s + Number(it.amount), 0);
    for (let mask = 0; mask < (1 << multi.length); mask++) {
      // bit set → printed price is per unit (line = price × qty); clear → it's the line total
      const lines = multi.map((it, k) => (mask >> k) & 1 ? Number(it.printed_price) * Number(it.quantity) : Number(it.printed_price));
      if (Math.abs(base + lines.reduce((s, x) => s + x, 0) - subtotal) <= 0.05) {
        multi.forEach((it, k) => { it.amount = r2(lines[k]); it.unit_price = r2(lines[k] / Number(it.quantity)); });
        break;
      }
    }
  }
  const matched = Math.abs(sumOf() - subtotal) <= 0.05;
  const hasDiscount = items.some((it) => Number(it.amount) < 0);
  if (matched && !hasDiscount && Number.isFinite(total) && total > 0 && subtotal - total > 0.05) {
    // only a discount if no fees were added on top (fees would be positive lines already)
    items.push({ name: "Discount", amount: r2(total - subtotal), group: "Other" });
  }
}

/* ---------- pots on a savings app's screen ---------- */
const POTS_TOOL = {
  name: "record_pots",
  description: "Record the balances a savings or investment app's screen shows.",
  input_schema: {
    type: "object",
    properties: {
      pots: {
        type: "array",
        description: "One entry for every cash fund / Cloud listed under a heading like Clouds.",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "The pot's own name. 'Shariah Cloud – Travel' is 'Travel'." },
            value: { type: "number", description: "Its value, digit for digit: 412,650 is 412650." },
          },
          required: ["name", "value"],
        },
      },
      cloud_total: { type: "number", description: "The printed total of the Clouds, if there is one (605.12k is 605120). Omit if not printed." },
      stocks_total: { type: "number", description: "The printed total of the stocks, if there is one (48.3k is 48300). Omit if not printed or not sure." },
      notes: { type: "string", description: "Anything cut off or unreadable. Empty if all clear." },
    },
    required: ["pots"],
  },
};
const POTS_PROMPT = `This is a screenshot of the home page of Thndr, an investment app (or one like it).
List every Cloud / cash fund row with its name and its value: the large number at the end of the row. The small coloured numbers under it (+120, 0.05%) are the change: ignore them. Single stocks (a ticker such as COMI) are not pots: leave them out.
The cards along the top show totals, often shortened (605.12k) and sometimes with their titles cut off. The one that matches the sum of the Clouds is the Clouds total. Another one is the stocks total: give it only if it is the only other total that isn't zero, or its title says so.
Never guess a digit you can't read: leave that pot out and say so in notes.`;

async function readPots(blocks, res) {
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.RECEIPT_MODEL || "claude-haiku-5-5", max_tokens: 1500, tools: [POTS_TOOL], tool_choice: { type: "tool", name: POTS_TOOL.name },
      messages: [{ role: "user", content: [...blocks, { type: "text", text: POTS_PROMPT }] }] }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    const msg = data?.error?.message || `Anthropic API error ${resp.status}`;
    return res.status(502).json({ error: /credit|billing/i.test(msg) ? "Your Anthropic API balance is empty — top it up at console.anthropic.com." : msg });
  }
  const r = (data.content || []).find((b) => b.type === "tool_use")?.input;
  if (!r) return res.status(502).json({ error: "Couldn't read that image — try a clearer screenshot." });
  const amount = (v) => { const n = v == null || v === "" ? NaN : Number(v); return Number.isFinite(n) && n >= 0 && n < 1e10 ? Math.round(n * 100) / 100 : null; };
  return res.status(200).json({
    pots: (Array.isArray(r.pots) ? r.pots : []).map((x) => ({ name: String(x?.name || "").trim().slice(0, 60), value: amount(x?.value) })).filter((x) => x.name && x.value != null).slice(0, 20),
    cloudTotal: amount(r.cloud_total), stocksTotal: amount(r.stocks_total), notes: String(r.notes || "").slice(0, 200),
  });
}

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
    if (body.mode === "pots") return await readPots(blocks, res);
    // the user's own categories, so each item lands where they'd file it
    const cats = (Array.isArray(body.categories) ? body.categories : [])
      .filter((c) => c && typeof c.id === "string" && typeof c.path === "string")
      .slice(0, 150);
    const catIds = new Set(cats.map((c) => c.id));
    const catText = cats.length
      ? "\nAlso give each item a category_id from this list of the user's categories (id: path). Use the one the item really belongs to — e.g. tissues and detergent go to home/cleaning supplies, medicine to pharmacy, baby items to the child's group — not the shop's type:\n" +
        cats.map((c) => `${c.id}: ${String(c.path).slice(0, 80)}`).join("\n")
      : "";
    // items the user already filed: keep making the same choices
    const examples = (Array.isArray(body.examples) ? body.examples : [])
      .filter((e) => e && typeof e.name === "string" && catIds.has(e.categoryId))
      .slice(0, 120);
    const exText = examples.length
      ? "\nThe user has filed these items before (item → category id). For the same or a similar product, use the same category:\n" +
        examples.map((e) => `${e.name.slice(0, 70)} → ${e.categoryId}`).join("\n")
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
            { type: "text", text: PROMPT + multi + catText + exText + (body.currency ? `\nIf the currency isn't printed, assume ${body.currency}.` : "") },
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
    const raw2 = (r.items || []).filter((it) => it && it.name && Number.isFinite(Number(it.amount)));
    reconcile(raw2, Number(r.subtotal), Number(r.total));
    const items = raw2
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
