/* =========================================================================
   BRANDS — shops and apps you pay often, recognised from a transaction's
   note (the receipt reader and SMS auto-log put the merchant there), shown
   with their logo. Logos are the brands' own site icons, loaded in your
   browser from Google's favicon service; if one doesn't load, a coloured
   letter shows instead.
   ========================================================================= */

export const BRANDS = [
  { id: "noon", name: "Noon", domain: "noon.com", color: "#FEEE00", ink: "#1B1D2A", match: /\bnoon\b|(?:^|[\s.,،-])نون(?:$|[\s.,،-])/i },
  { id: "amazon", name: "Amazon", domain: "amazon.com", color: "#232F3E", match: /amazon|أمازون|امازون/i },
  { id: "shein", name: "Shein", domain: "shein.com", color: "#111111", match: /shein|شي ?ان/i },
  { id: "temu", name: "Temu", domain: "temu.com", color: "#FB7701", match: /temu|تيمو/i },
  { id: "talabat", name: "Talabat", domain: "talabat.com", color: "#FF5A00", match: /talabat|طلبات/i },
  { id: "careem", name: "Careem", domain: "careem.com", color: "#1CA754", match: /careem/i },
  { id: "uber", name: "Uber", domain: "uber.com", color: "#000000", match: /\buber\b|أوبر|اوبر/i },
  { id: "carrefour", name: "Carrefour", domain: "carrefour.com", color: "#004E9F", match: /carrefour|كارفور/i },
  { id: "spinneys", name: "Spinneys", domain: "spinneys.com", color: "#00704A", match: /spinneys|سبينس|سبينيز/i },
  { id: "panda", name: "Panda", domain: "panda.com.sa", color: "#E30613", match: /\bpanda\b|بنده|باندا/i },
  { id: "lulu", name: "LuLu", domain: "luluhypermarket.com", color: "#E21B22", match: /\blulu\b|لولو/i },
  { id: "jumia", name: "Jumia", domain: "jumia.com.eg", color: "#F68B1E", match: /jumia|جوميا/i },
  { id: "ikea", name: "IKEA", domain: "ikea.com", color: "#0058A3", match: /ikea|ايكيا|إيكيا/i },
  { id: "hm", name: "H&M", domain: "hm.com", color: "#E50010", match: /\bh ?& ?m\b|اتش اند ام/i },
  { id: "zara", name: "Zara", domain: "zara.com", color: "#000000", match: /\bzara\b|زارا/i },
  { id: "defacto", name: "DeFacto", domain: "defacto.com", color: "#1B1D2A", match: /defacto|ديفاكتو/i },
  { id: "jarir", name: "Jarir", domain: "jarir.com", color: "#D71920", match: /jarir|جرير/i },
  { id: "extra", name: "eXtra", domain: "extra.com", color: "#F7941D", match: /extra\.com|extra stores|اكسترا ستور/i },
  { id: "btech", name: "B.TECH", domain: "btech.com", color: "#E30613", match: /b\.?tech|بي تك/i },
  { id: "starbucks", name: "Starbucks", domain: "starbucks.com", color: "#00704A", match: /starbucks|ستاربكس/i },
  { id: "mcdonalds", name: "McDonald's", domain: "mcdonalds.com", color: "#DA291C", match: /mcdonald|ماكدونالدز|ماك دونالدز/i },
  { id: "kfc", name: "KFC", domain: "kfc.com", color: "#E4002B", match: /\bkfc\b|كنتاكي/i },
  { id: "hungerstation", name: "HungerStation", domain: "hungerstation.com", color: "#FFD100", ink: "#1B1D2A", match: /hunger ?station|هنقرستيشن/i },
  { id: "jahez", name: "Jahez", domain: "jahez.net", color: "#E2231A", match: /jahez/i },
  { id: "nahdi", name: "Nahdi", domain: "nahdionline.com", color: "#00A859", match: /nahdi|النهدي/i },
  { id: "aldawaa", name: "Al-Dawaa", domain: "al-dawaa.com", color: "#0072BC", match: /al-?dawaa|صيدليات الدواء/i },
  { id: "netflix", name: "Netflix", domain: "netflix.com", color: "#E50914", match: /netflix|نتفليكس/i },
  { id: "spotify", name: "Spotify", domain: "spotify.com", color: "#1DB954", match: /spotify|سبوتيفاي/i },
  { id: "apple", name: "Apple", domain: "apple.com", color: "#1B1D2A", match: /apple\.com|itunes|app ?store|icloud|apple (music|one|tv)/i },
  { id: "google", name: "Google", domain: "google.com", color: "#4285F4", match: /\bgoogle\b|جوجل/i },
  { id: "anthropic", name: "Claude", domain: "claude.ai", color: "#D97757", match: /\bclaude\b|anthropic/i },
  { id: "vodafone", name: "Vodafone", domain: "vodafone.com.eg", color: "#E60000", match: /vodafone|فودافون/i },
  { id: "orange", name: "Orange", domain: "orange.eg", color: "#FF7900", match: /orange (eg|egypt|money|cash)|اورنج|أورنج/i },
  { id: "we", name: "WE", domain: "te.eg", color: "#5C2D91", match: /\bWE\b|المصرية للاتصالات/ },
  { id: "stc", name: "stc", domain: "stc.com.sa", color: "#4F008C", match: /\bstc\b(?! ?pay)|اس تي سي/i },
  { id: "mobily", name: "Mobily", domain: "mobily.com.sa", color: "#00A3E0", match: /mobily|موبايلي/i },
  { id: "fawry", name: "Fawry", domain: "fawry.com", color: "#FFD200", ink: "#1B1D2A", match: /fawry|(?:^|\s)فوري(?:$|\s)/i },
  { id: "instapay", name: "InstaPay", domain: "instapay.eg", color: "#5B2C83", match: /instapay|انستاباي|إنستاباي/i },
  { id: "stcpay", name: "stc pay", domain: "stcpay.com.sa", color: "#4F008C", match: /stc ?pay/i },
  { id: "thndr", name: "Thndr", domain: "thndr.app", color: "#1B1D2A", match: /thndr|ثاندر/i },
];

const byId = Object.fromEntries(BRANDS.map((b) => [b.id, b]));
export const brandById = (id) => byId[id] || null;
export const brandLogo = (b, size = 64) => `https://www.google.com/s2/favicons?domain=${b.domain}&sz=${size}`;

// The brand a transaction is with, from its note. "stc pay" beats "stc".
export function brandOf(tx) {
  const text = tx?.notes || "";
  if (!text) return null;
  if (BRANDS.find((b) => b.id === "stcpay").match.test(text)) return byId.stcpay;
  return BRANDS.find((b) => b.match.test(text)) || null;
}

// Brands you've used, most used first (for the picker).
export function usedBrands(state, limit = 12) {
  const n = {};
  for (const t of state.transactions) { const b = brandOf(t); if (b) n[b.id] = (n[b.id] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => byId[id]);
}

// The category you last used with this brand.
export function lastCategoryFor(state, brand) {
  const hit = state.transactions.filter((t) => t.type === "expense" && brandOf(t)?.id === brand.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return hit?.categoryId || null;
}
