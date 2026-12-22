import { CATEGORY_HUES } from "./constants";

/* =========================================================================
   SUB-CATEGORIES — one level deep: a category either is a top-level group
   ("Home") or sits under one (parentId → "Groceries" under "Home").
   Spending is always recorded on the most specific category; these helpers
   roll it up so budgets, charts and the dashboard can work per group.
   ========================================================================= */

export const topLevel = (categories, type) =>
  categories.filter((c) => !c.parentId && (!type || c.type === type || c.type === "both"));

export const childrenOf = (categories, parentId) => categories.filter((c) => c.parentId === parentId);

// The top-level category a category belongs to (itself if it has no parent,
// or if its parent was deleted).
export function rootOf(categories, catId) {
  const c = categories.find((x) => x.id === catId);
  if (!c) return catId;
  if (c.parentId && categories.some((x) => x.id === c.parentId)) return c.parentId;
  return c.id;
}

// { [categoryId]: amount } → { [topLevelId]: amount }
export function rollUp(categories, spendMap) {
  const out = {};
  for (const [cid, v] of Object.entries(spendMap)) {
    const root = rootOf(categories, cid);
    out[root] = (out[root] || 0) + v;
  }
  return out;
}

// Spend of a category including everything under it — what a budget on a
// group ("Home") should count.
export function spendIncludingChildren(categories, spendMap, catId) {
  let total = spendMap[catId] || 0;
  for (const ch of childrenOf(categories, catId)) total += spendMap[ch.id] || 0;
  return total;
}

// Which category's icon to draw: one that was never given its own borrows its group's.
export function ownIcon(categories, cat) {
  const plain = (c) => !c?.icon || c.icon === "MoreHorizontal" || c.icon === "Tag";
  const group = plain(cat) && cat?.parentId ? categories.find((c) => c.id === cat.parentId) : null;
  return group && !plain(group) ? group : cat;
}

// Stable colour per top-level category (by its position among top-levels).
export function categoryHue(categories, catId) {
  const root = rootOf(categories, catId);
  const tops = categories.filter((c) => !c.parentId);
  const i = tops.findIndex((c) => c.id === root);
  return CATEGORY_HUES[(i < 0 ? CATEGORY_HUES.length - 1 : i) % CATEGORY_HUES.length];
}

// "Home › Groceries" style label.
export function categoryPath(categories, catId) {
  const c = categories.find((x) => x.id === catId);
  if (!c) return "Uncategorised";
  const p = c.parentId ? categories.find((x) => x.id === c.parentId) : null;
  return p ? `${p.name} › ${c.name}` : c.name;
}
