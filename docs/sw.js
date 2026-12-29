"use strict";
/* Service worker : l'app marche sans réseau, et reçoit les fichiers partagés depuis WhatsApp (Android). */
const VERSION = "nafuu-health-v23";
const SHELL = [
  "./", "./index.html", "./coach.html", "./app.css", "./coach.css", "./data.js", "./smart.js", "./variants.js", "./codec.js", "./figure.js", "./poses.js", "./anatomie.js",
  "./noyau.js", "./moteur.js", "./boite.js", "./pax.js", "./coach.js", "./github.js", "./demarre.js", "./corps.bin", "./manifest.webmanifest",
  "./fonts/nafuu-sans.woff2", "./fonts/nafuu-sans-gras.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"
];
const SHARE_CACHE = "nafuu-health-partage", VEILLE = "nafuu-health-veille";
const MAX_SHARE = 2 * 1024 * 1024;

self.addEventListener("install", (e) => {
  // cache: "reload" : on contourne le cache HTTP du navigateur, sinon une ancienne version peut être reprise.
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) =>
    fetch(new Request(u, { cache: "reload" })).then((r) => { if (!r.ok) throw new Error(u); return c.put(u, r); })
  ))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k !== VERSION && k !== SHARE_CACHE && k !== VEILLE).map((k) => caches.delete(k))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // Rien d'autre que l'app elle-même : la boîte directe et GitHub passent toujours par le réseau.
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  if (e.request.method === "POST" && url.pathname.endsWith("/partage")) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const f = form.get("fichier");
        if (f && typeof f.text === "function" && f.size <= MAX_SHARE) {
          const c = await caches.open(SHARE_CACHE);
          await c.put("./fichier-recu", new Response(await f.text(), { headers: { "Content-Type": "application/json" } }));
        }
      } catch (err) { /* fichier ignoré */ }
      return Response.redirect("./?partage=1", 303);
    })());
    return;
  }

  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && res.type === "basic") {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});

/* Android, app installée : le programme a-t-il changé ? On compare seulement l'étiquette du contenu chiffré,
   et on prévient sans rien révéler sur l'écran verrouillé. */
self.addEventListener("periodicsync", (e) => { if (e.tag === "boite") e.waitUntil(regarderBoite()); });
async function regarderBoite() {
  try {
    const c = await caches.open(VEILLE), r = await c.match("./veille"); if (!r) return;
    const v = await r.json(); if (!v.actif || !/^https:\/\/raw\.githubusercontent\.com\//.test(v.url)) return;
    const n = await fetch(v.url + "?t=" + Date.now(), { cache: "no-store", credentials: "omit" }); if (!n.ok) return;
    const s = await n.json(); if (!s.iv || s.iv === v.iv || s.iv === v.dit) return;
    v.dit = s.iv; await c.put("./veille", new Response(JSON.stringify(v), { headers: { "Content-Type": "application/json" } }));
    await self.registration.showNotification("Nafuu Health", { body: "Ton coach t'a envoyé quelque chose.", icon: "./icons/icon-192.png", badge: "./icons/icon-192.png", tag: "boite", lang: "fr" });
  } catch (err) { /* prochain passage */ }
}
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const w = l.find((x) => x.url.startsWith(self.registration.scope)); return w ? w.focus() : self.clients.openWindow("./"); }));
});
