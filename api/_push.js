import webpush from "web-push";

/* Notifications, for every job that sends one.
   message = { title, body, url?, tag?, badge? }: badge is the number on the app's icon, url is the page a tap opens (/?open=letter, /?tx=<id>),
   and a second message with the same tag takes the first one's place. */

export function pushReady() {
  if (!process.env.VITE_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails("mailto:noreply@example.com", process.env.VITE_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  return true;
}

// Arabic that starts with a Latin name ("NBE فيه…") still reads from the right.
export const rtl = (s, ar) => (ar && s ? `\u200F${s}` : s);

// Sends to all of one person's phones (their push_subscriptions rows). True if at least one got it;
// a phone that's gone for good (404 or 410) is forgotten.
export async function pushTo(supabase, subscriptions, message) {
  let got = false;
  for (const s of subscriptions || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message));
      got = true;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }
  return got;
}
