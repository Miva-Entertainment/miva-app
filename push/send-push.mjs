// Miva Πύλη · στέλνει τις ειδοποιήσεις του app. Παίρνει την ουρά από την Πύλη (Apps Script) και τη στέλνει σε κάθε συσκευή.
// Συσκευή που δεν υπάρχει πια (404/410) σβήνεται. Κλειδιά μόνο ως GitHub secrets: VAPID_PRIVATE, PORTAL_KEY.
import webpush from "web-push";
const API = "https://script.google.com/macros/s/AKfycbxWLPIOxtFGJwYhP5K0yWSZ1j3oiMVUfIpSGk3JgkiLHCBHXvRaGenko_f7r_j7ko0vFA/exec";
const PUB = "BO_69X24jCkuQ_cB8PMyvzX-JpUMF9w3biusXFzdAQ0BKUQB75dz6vc2wRrKodRChQEnGYevphZoYmt38v6IlkU";
const { VAPID_PRIVATE, PORTAL_KEY } = process.env;
if (!VAPID_PRIVATE || !PORTAL_KEY) { console.log("Λείπουν τα secrets: τίποτα δεν στέλνεται ακόμα"); process.exit(0); }
webpush.setVapidDetails("mailto:contact@mivaentertainment.art", PUB, VAPID_PRIVATE);
const r = await fetch(`${API}?run=pushq&k=${encodeURIComponent(PORTAL_KEY)}`, { redirect: "follow" });
const txt = await r.text(); let jobs;
try { jobs = JSON.parse(txt); } catch { console.log("Η Πύλη δεν απάντησε JSON:", txt.slice(0, 200)); process.exit(1); }
let ok = 0, gone = 0, bad = 0;
for (const j of jobs) {
  try { await webpush.sendNotification(j.sub, JSON.stringify(j.payload), { TTL: 6 * 3600, urgency: "high" }); ok++; }
  catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { gone++; await fetch(`${API}?run=pushgone&k=${encodeURIComponent(PORTAL_KEY)}&e=${encodeURIComponent(j.sub.endpoint)}`).catch(() => {}); }
    else { bad++; console.log("σφάλμα", e.statusCode || "", String(e.body || e.message).slice(0, 200)); }
  }
}
console.log(`ειδοποιήσεις: ${ok} στάλθηκαν · ${gone} συσκευές χάθηκαν · ${bad} σφάλματα · ${jobs.length} σύνολο`);
// Ευθύμης 21/12: αν κάτι δεν στάλθηκε, μήνυμα στο Slack (η Πύλη το στέλνει το πολύ μία φορά την ώρα)
if (bad) await fetch(`${API}?run=pushfail&k=${encodeURIComponent(PORTAL_KEY)}&m=${encodeURIComponent(`${bad} από ${jobs.length} δεν στάλθηκαν`)}`).catch(() => {});
