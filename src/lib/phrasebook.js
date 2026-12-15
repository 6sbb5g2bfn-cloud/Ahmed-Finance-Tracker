/* Arabic mode for the screens written in English.
   Watches the page and swaps any English UI text it knows for Arabic, as it
   appears: exact phrases from AR, then a few sentence patterns. Your own data
   (names, notes, numbers) is left alone because it never matches a phrase;
   anything inside [data-no-tr] is skipped. */
import { AR, PATTERNS } from "./phrasebook-ar";

const ATTRS = ["placeholder", "aria-label", "title"];
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE"]);

export function translate(s) {
  if (!s) return null;
  const k = s.trim();
  // A signed amount ("-20,000", "+770,000", or a lone sign before the number) would show its
  // sign on the wrong side in right-to-left text; a left-to-right mark keeps it in front.
  if (/^[+\-\u2212](\s?\d|$)/.test(k)) return s.replace(k, "\u200E" + k);
  if (!k || k.length > 240 || !/[A-Za-z]/.test(k)) return null;
  let v = AR[k];
  if (v == null) {
    for (const [re, rep] of PATTERNS) {
      const m = k.match(re);
      if (m) { v = typeof rep === "function" ? rep(...m) : k.replace(re, rep); break; }
    }
  }
  if (v == null || v === k) return null;
  return s.replace(k, v);
}

function trNode(n) {
  if (n.nodeType === 3) {
    const p = n.parentElement;
    if (!p || SKIP.has(p.tagName) || p.closest("[data-no-tr]")) return;
    const v = translate(n.nodeValue);
    if (v != null) n.nodeValue = v;
  } else if (n.nodeType === 1) {
    if (SKIP.has(n.tagName) && n.tagName !== "INPUT" && n.tagName !== "TEXTAREA") return;
    if (n.closest("[data-no-tr]")) return;
    for (const a of ATTRS) {
      const val = n.getAttribute(a);
      if (val) { const v = translate(val); if (v != null) n.setAttribute(a, v); }
    }
  }
}

function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { trNode(root); return; }
  if (root.nodeType !== 1) return;
  trNode(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) trNode(n);
}

let obs = null;
export function startTranslator(root = document.body) {
  if (obs || typeof MutationObserver === "undefined") return;
  walk(root);
  obs = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else trNode(m.target);
    }
  });
  obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export function stopTranslator() {
  if (obs) { obs.disconnect(); obs = null; }
}
