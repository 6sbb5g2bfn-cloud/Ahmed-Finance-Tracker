// Runs in the background, separate from the app's own JS. Its only jobs:
// 1) show a notification when a push arrives, 2) focus/open the app on tap.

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
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
