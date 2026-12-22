/* The opening page: an ink sheet with the gold seal. It is written in index.html, so it's
   there before the app is, and leaves once there is something to see. The lock page and
   the sign-in page are the same sheet. */
export const INK_SHEET = "#142651";
const find = () => (typeof document === "undefined" ? null : document.getElementById("opening"));
let next = "#FAFBF8"; // the status bar's colour, for when the sheet is gone

/* The colour of the phone's status bar, which carries on the top of the page. */
export function statusColor(c) {
  next = c;
  const o = find();
  if (o && !o.classList.contains("away")) return;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", c);
}

// `still`: what comes next is the same sheet with the same seal, so there's nothing to fade.
export function closeOpening(still) {
  const o = find();
  if (!o || (o.dataset.closing && !still)) return;
  o.dataset.closing = "1";
  if (still) {
    o.remove();
    document.documentElement.classList.remove("opening");
    statusColor(next);
    return;
  }
  const away = () => {
    o.classList.add("away");
    document.documentElement.classList.remove("opening");
    statusColor(next);
    setTimeout(() => o.remove(), 600);
  };
  // the page's own letters first, so nothing jumps as the sheet lifts
  Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 700))]).then(() => requestAnimationFrame(away), away);
}

/* Where the seal sits: the same spot on the glass as in the iPhone's own launch picture. */
export function sealTop() {
  const h = window.innerHeight;
  if (!navigator.standalone || h <= window.innerWidth) return "47.5%";
  return Math.round(window.screen.height * 0.475 - Math.max(0, window.screen.height - h));
}
