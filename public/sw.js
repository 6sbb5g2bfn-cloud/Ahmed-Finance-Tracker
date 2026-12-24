// Runs in the background, separate from the app's own JS. Its only jobs:
// 1) show a notification when a push arrives, 2) open the page it's about when it's tapped.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "Mega Ledger", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Mega Ledger";
  const options = {
    body: data.body || "",
    icon: "/icon-192.png?v=4",
    badge: "/icon-192.png?v=4",
    data: { url: data.url || "/" },
    ...(data.tag ? { tag: data.tag } : {}),
  };

  const jobs = [self.registration.showNotification(title, options)];
  // about an entry that was just saved: if the app is open, it brings it in now
  if (/[?&]tx=/.test(options.data.url)) jobs.push(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => windows.forEach((w) => w.postMessage({ changed: true }))));
  // the number on the app's icon; a notification that doesn't carry one leaves it alone
  if (typeof data.badge === "number" && self.navigator.setAppBadge) jobs.push((data.badge > 0 ? self.navigator.setAppBadge(data.badge) : self.navigator.clearAppBadge()).catch(() => {}));
  event.waitUntil(Promise.all(jobs));
});

// The app isn't open: open it on that page. It's already open: bring it to the front, and leave the
// page's address where the app looks for it (src/lib/links.js). A message alone can get lost on an iPhone.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find((w) => "focus" in w);
    if (!app) return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
    if (url !== "/") {
      try { await (await caches.open("ml-open")).put("/open", new Response(JSON.stringify({ url, at: Date.now() }))); } catch (e) { /* the message below still goes */ }
      app.postMessage({ open: url });
    }
    return app.focus();
  })());
});
