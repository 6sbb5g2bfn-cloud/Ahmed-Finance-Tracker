/* What was said or typed ("تاكسي ٢٥ كاش، وقهوة ١٢") → entries, using the person's own accounts and
   categories. For the app (api/parse-text) and the Quick add shortcut (api/quick-add). Saves nothing. */

const MAX = 25;
const TOOL = {
  name: "list_entries",
  description: "List every payment, income or transfer the user described, in the order they said them.",
  input_schema: {
    type: "object",
    properties: {
      entries: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["expense", "income", "transfer"], description: "transfer only when money moves between two of the user's own accounts." },
            amount: { type: "number", description: "What was paid, received or sent." },
            currency: { type: "string", description: "ISO code if said (ريال = SAR, جنيه = EGP, دولار = USD), else empty." },
            merchant: { type: "string", description: "Shop/brand/person if said, short. Empty if not." },
            account_id: { type: "string", description: "Account id from the list if the user named one (bank, cash, card), else empty." },
            to_account_id: { type: "string", description: "For a transfer: the account it went to." },
            arrived: { type: "number", description: "For a transfer: the amount that arrived, if said." },
            category_id: { type: "string", description: "Best-fitting category id from the list. Empty for a transfer." },
            date: { type: "string", description: "YYYY-MM-DD if a day was said (امبارح = yesterday, أول امبارح = two days ago), else empty." },
            note: { type: "string", description: "A short note in the user's words, only if it adds something the category doesn't say. Never the amount." },
          },
          required: ["type", "amount"],
        },
      },
    },
    required: ["entries"],
  },
};

const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");

export async function understand(supabase, userId, text, today) {
  const [accRes, catRes, lately] = await Promise.all([
    supabase.from("accounts").select("id, name, type, currency").eq("user_id", userId).eq("status", "active"),
    supabase.from("categories").select("id, name, type, parent_id").eq("user_id", userId),
    supabase.from("transactions").select("notes, type, category_id, account_id").eq("user_id", userId).order("date", { ascending: false }).limit(150),
  ]);
  const accounts = accRes.data || [], cats = catRes.data || [], recent = lately.data || [];
  const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
  const accIds = new Set(accounts.map((a) => a.id));
  const path = (c) => (byId[c.parent_id] ? byId[c.parent_id].name + " › " : "") + c.name;
  const choices = cats.filter((c) => c.parent_id || !cats.some((k) => k.parent_id === c.id)).map((c) => `${c.id}: ${c.type} · ${path(c)}`);
  // how they filed things before, and the accounts they've been using
  const seen = new Set(), examples = [], uses = {};
  recent.forEach((t, i) => {
    if (i < 40 && accIds.has(t.account_id)) uses[t.account_id] = (uses[t.account_id] || 0) + 1;
    const n = String(t.notes || "").replace(/\s*\((SMS|recurring)\)$/, "").trim();
    if (n && !seen.has(n) && byId[t.category_id] && examples.length < 40) { seen.add(n); examples.push(`${n.slice(0, 40)} → ${t.category_id}`); }
  });
  const prompt = [
    `Today is ${today}. In one go the user said (Egyptian Arabic or English), maybe a single thing, maybe a whole day:`,
    `"""${text.replace(/"""/g, '"')}"""`,
    "Their accounts (id: name · type · currency · times used lately):", ...accounts.map((a) => `${a.id}: ${a.name} · ${a.type} · ${a.currency || ""} · ${uses[a.id] || 0}`),
    "Their categories (id: type · path):", ...choices,
    examples.length ? "How they filed things before (words → category id):\n" + examples.join("\n") : "",
    `Call list_entries with one entry for each amount (at most ${MAX}).`,
    "Arabic numerals (٢٠٠) are numbers; ألف = 1000, and 'ألفين' = 2000. Two things under one amount are one entry.",
    "An account or a day said for everything (كله من الراجحي، امبارح) applies to every entry it covers. كاش means a cash account: with several, the one in the currency said, else the one used most lately.",
    "Leave account_id empty when no account was said. Never invent an amount: skip what has none.",
  ].filter(Boolean).join("\n");
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.RECEIPT_MODEL || "claude-haiku-5-5", max_tokens: 4000, tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name }, messages: [{ role: "user", content: prompt }] }),
  });
  const out = await resp.json();
  if (!resp.ok) throw new Error(out?.error?.message || "Couldn't read that");
  const got = (out.content || []).find((b) => b.type === "tool_use")?.input?.entries;
  const entries = (Array.isArray(got) ? got : []).slice(0, MAX).filter((r) => Number(r?.amount) > 0).map((r) => {
    const from = accIds.has(r.account_id) ? r.account_id : null, to = accIds.has(r.to_account_id) ? r.to_account_id : null;
    const moved = r.type === "transfer" && (to ? to !== from : !byId[r.category_id]); // with no account named, the app asks which
    const type = moved ? "transfer" : r.type === "income" ? "income" : "expense";
    return {
      type,
      amount: Math.round(Number(r.amount) * 100) / 100,
      currency: /^[A-Z]{3}$/.test(r.currency || "") ? r.currency : null,
      accountId: from,
      toAccountId: type === "transfer" ? to : null,
      arrived: type === "transfer" && Number(r.arrived) > 0 ? Math.round(Number(r.arrived) * 100) / 100 : null,
      categoryId: type !== "transfer" && byId[r.category_id] ? r.category_id : null,
      date: isDay(r.date) && r.date <= today ? r.date : null,
      note: [r.merchant, r.note].map((s) => String(s || "").trim()).filter((v, i, a) => v && a.indexOf(v) === i).join(" · ").slice(0, 80),
    };
  });
  return entries;
}
