/* Miva Πύλη · service worker: ανοίγει χωρίς δίκτυο (το κέλυφος) και δείχνει ειδοποιήσεις. */
const SHELL = "miva-shell-v31";
const API = "https://script.google.com/macros/s/AKfycbxWLPIOxtFGJwYhP5K0yWSZ1j3oiMVUfIpSGk3JgkiLHCBHXvRaGenko_f7r_j7ko0vFA/exec";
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
  e.waitUntil(tell({ mva: "bell" })); /* Ευθύμης 22/12: ανοιχτή εφαρμογή → το καμπανάκι ενημερώνεται αμέσως */
  e.waitUntil(badgeUp()); /* Ευθύμης 21/12: κόκκινη φούσκα στο εικονίδιο με όσες ειδοποιήσεις δεν έχετε δει (όπως στο Slack) */
  e.waitUntil(self.registration.showNotification(d.title || "", { body: d.body || "", icon: "icons/miva-192.png", badge: "icons/miva-192.png", tag: d.tag || undefined, actions: d.go ? (d.actions || []) : [], data: { url: d.url || "./", go: d.go || null, actions: d.actions || [], title: d.title || "", n: d.n || 0 } }));
});
/* Ευθύμης 21/12: κουμπιά μέσα στην ειδοποίηση (π.χ. «Έρχομαι» / «Δεν μπορώ»). Στον υπολογιστή και στο Android η απάντηση γράφεται κατευθείαν·
   στο iPhone (που δεν δείχνει κουμπιά) το πάτημα ανοίγει την εφαρμογή με τα ίδια κουμπιά. */
function answer(go, a) {
  return caches.open("mva-auth").then((c) => c.match("tok")).then((r) => r ? r.text() : "").then((tok) => {
    if (!tok) throw new Error("no token");
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ fn: "pushAnswer", args: [tok, go, a] }) }).then((r) => r.json());
  }).then((r) => { if (!r || r.ok === false) throw new Error("save"); return self.registration.showNotification("Καταγράφηκε", { body: r.say || "", icon: "icons/miva-192.png" }); });
}
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const D = e.notification.data || {};
  if (D.go && e.action) { e.waitUntil(answer(D.go, e.action).catch(() => self.clients.openWindow(new URL("./?go=" + encodeURIComponent(JSON.stringify({ go: D.go, actions: D.actions, title: D.title })), self.registration.scope).href))); return; }
  /* Ευθύμης 22/12 «τα ανοίγω και δεν ανταποκρίνονται»: κάθε ειδοποίηση ανοίγει το σημείο της. Αν η εφαρμογή είναι ήδη ανοιχτή, της το λέμε χωρίς να ξαναφορτώσει·
     το κρατάμε και στη μνήμη, γιατί στο iPhone μια εφαρμογή που «κοιμάται» μπορεί να χάσει το μήνυμα. */
  let to = ""; try { to = new URL(D.url || "./", self.registration.scope).searchParams.get("to") || ""; } catch {}
  const m = { mva: "open", to, n: D.n || 0, at: Date.now(), go: D.go ? { go: D.go, actions: D.actions, title: D.title } : null };
  e.waitUntil(caches.open("mva-open").then((c) => c.put("m", new Response(JSON.stringify(m)))).catch(() => {}).then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true })).then((L) => {
    for (const c of L) if ("focus" in c && c.url.indexOf(self.registration.scope) === 0) { c.postMessage(m); return c.focus(); }
    return self.clients.openWindow(self.registration.scope); }));
});
function tell(m) { return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((L) => L.forEach((c) => c.postMessage(m))).catch(() => {}); }

/* μετρητής για τη φούσκα: +1 σε κάθε ειδοποίηση, μηδενίζει η εφαρμογή όταν ανοίξει */
function badgeUp() {
  if (!self.navigator || !self.navigator.setAppBadge) return Promise.resolve();
  return caches.open("mva-badge").then((c) => c.match("n").then((r) => (r ? r.text() : "0")).then((t) => { const n = (parseInt(t, 10) || 0) + 1; return c.put("n", new Response(String(n))).then(() => self.navigator.setAppBadge(n)); })).catch(() => {});
}
