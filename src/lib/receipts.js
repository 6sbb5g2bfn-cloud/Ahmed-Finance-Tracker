import { monthKeyOf } from "./utils";

/* =========================================================================
   RECEIPTS — photo → compressed JPEG → /api/receipt-scan (Claude reads it)
   → items the user reviews → saved in receipt_items.
   ========================================================================= */

// Fixed item groups so analysis adds up across shops. Keep in step with
// api/receipt-scan.js.
export const ITEM_GROUPS = [
  "Fresh food", "Meat & fish", "Dairy & eggs", "Bakery", "Pantry", "Snacks & sweets", "Drinks",
  "Cleaning", "Personal care", "Baby & kids", "Kitchen & home", "Electronics", "Clothes",
  "Health & pharmacy", "Delivery & fees", "Other",
];

// Shrink a phone photo to ≤1600px JPEG: fast upload, cheap to read, still legible.
export function compressImage(file, maxSide = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that image"))), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Couldn't open that image")); };
    img.src = url;
  });
}

// Phone photos are shrunk; PDFs go as they are (kept under the upload limit).
export const MAX_RECEIPT_FILES = 4;
export const MAX_TOTAL_BYTES = 3_200_000; // stays under the server's 4.5 MB request limit once base64-encoded
export async function prepareReceiptFile(file) {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name || "")) {
    return { blob: file, mediaType: "application/pdf" };
  }
  return { blob: await compressImage(file), mediaType: "image/jpeg" };
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(new Error("Couldn't read that image"));
    r.readAsDataURL(blob);
  });
}

// files: [{ data: <base64>, mediaType: "image/jpeg" | "application/pdf" }] — several
// photos/screenshots/PDF pages of the same receipt or order are read together.
export async function scanReceipt(files, token, hints = {}) {
  const resp = await fetch("/api/receipt-scan", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ files, ...hints }),
  });
  let data = {};
  try { data = await resp.json(); } catch { /* non-JSON error page */ }
  if (!resp.ok) throw new Error(data.error || `Reading the receipt failed (${resp.status})`);
  return data; // { merchant, date, currency, total, items: [{ name, quantity, unitPrice, amount, group }] }
}

// Totals per item group and the biggest single items, for a month (or all time).
export function receiptItemStats(state, monthKey) {
  const txById = new Map(state.transactions.map((t) => [t.id, t]));
  const groups = {}, items = {};
  const receipts = new Set();
  let total = 0, itemCount = 0;
  for (const it of state.receiptItems || []) {
    const tx = txById.get(it.transactionId);
    if (!tx) continue;
    if (monthKey && monthKeyOf(tx.date) !== monthKey) continue;
    receipts.add(tx.id);
    itemCount++;
    total += it.amount;
    groups[it.group || "Other"] = (groups[it.group || "Other"] || 0) + it.amount;
    const key = (it.name || "").trim().toLowerCase();
    if (!items[key]) items[key] = { name: it.name, total: 0, times: 0 };
    items[key].total += it.amount;
    items[key].times += 1;
  }
  return {
    count: receipts.size,
    itemCount,
    total,
    groups: Object.entries(groups).map(([group, t]) => ({ group, total: t })).sort((a, b) => b.total - a.total),
    topItems: Object.values(items).sort((a, b) => b.total - a.total).slice(0, 8),
  };
}
