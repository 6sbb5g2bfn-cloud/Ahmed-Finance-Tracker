/* Where a tapped notification leads, as the end of an address: ?open=letter, ?tx=<id>
   (and ?add=expense, from the iPhone's Back Tap shortcut).
   When the tap opens the app, it's in the address. When the app was already open, public/sw.js
   leaves it in a small cache: reading it there works even if the page reloads or misses the message. */

const fresh = async () => {
  if (typeof caches === "undefined") return "";
  try {
    const box = await caches.open("ml-open"), left = await box.match("/open");
    if (!left) return "";
    await box.delete("/open");
    const { url, at } = await left.json();
    return Date.now() - at < 120000 ? new URL(url, window.location.origin).search : "";
  } catch { return ""; }
};

// Calls back with the address's end, now and each time a notification is tapped later. Returns the way to stop.
export function onLink(go) {
  const here = window.location.search;
  if (/[?&](open|tx|add)=/.test(here)) { go(here); window.history.replaceState(null, "", window.location.pathname); }
  const look = () => { if (document.visibilityState === "visible") fresh().then((s) => s && go(s)); };
  look();
  document.addEventListener("visibilitychange", look);
  navigator.serviceWorker?.addEventListener("message", look);
  return () => { document.removeEventListener("visibilitychange", look); navigator.serviceWorker?.removeEventListener("message", look); };
}
