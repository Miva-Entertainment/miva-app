/* Miva Πύλη · service worker: ανοίγει χωρίς δίκτυο (το κέλυφος) και δείχνει ειδοποιήσεις. */
const SHELL = "miva-shell-v3";
const FILES = ["./", "index.html", "manifest.webmanifest", "icons/miva-192.png", "icons/miva-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== SHELL).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
/* μόνο το κέλυφος από τη μνήμη (πρώτα δίκτυο, αλλιώς μνήμη)· τα δεδομένα της Πύλης περνούν πάντα απευθείας */
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(SHELL).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Miva", { body: d.body || "", icon: "icons/miva-192.png", badge: "icons/miva-192.png", tag: d.tag || undefined, data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = new URL((e.notification.data || {}).url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((L) => { for (const c of L) if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } return self.clients.openWindow(url); }));
});
