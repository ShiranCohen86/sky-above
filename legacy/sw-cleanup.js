// מוגש ב-Vercel בכתובת /sw.js בלבד (ראו vercel.json), לאפליקציות שהותקנו פעם מ-sky-above-phi.vercel.app.
// האפליקציה עברה ל-Cloudflare. בבדיקת העדכון הבאה הקובץ הזה מחליף את ה-SW הישן,
// מוחק את המטמון, מסיר את עצמו ומעביר את החלונות הפתוחים לכתובת החדשה, כדי שאף אחד לא יישאר תקוע בגרסה ישנה.
const NEW_HOME = "https://sky-above.shiranc86.workers.dev/";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: "window" })) {
    try { await c.navigate(NEW_HOME); } catch {}
  }
})()));
