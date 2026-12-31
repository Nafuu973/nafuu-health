"use strict";
/* Service worker : l'app marche sans réseau, et reçoit les fichiers partagés depuis WhatsApp (Android). */
const VERSION = "nafuu-health-v27";
// Empreinte de chaque fichier, écrite par : python3 -I tools/check.py --empreintes
const SHELL = {
  "./index.html": "6bcc195274c6a5e4",
  "./coach.html": "fce82fce51c6357e",
  "./app.css": "90367009a50250ae",
  "./coach.css": "66ee16207df85a47",
  "./data.js": "50aede3f97eb94ab",
  "./smart.js": "1655e697a6fa1122",
  "./variants.js": "847bff71d366e179",
  "./codec.js": "b912185fb588dc8f",
  "./figure.js": "85baeda7e9b2fd1a",
  "./poses.js": "7db705b4d7c1de4e",
  "./anatomie.js": "2252874029d7a904",
  "./noyau.js": "c1f788a53391bb7b",
  "./moteur.js": "e4e777926d721a17",
  "./boite.js": "20c669f7b7bf621e",
  "./pax.js": "9fa5a45e94e79fae",
  "./coach.js": "e2c5b1c9afb0ae69",
  "./github.js": "6f0d725bd7af0fed",
  "./demarre.js": "71755302bb64c148",
  "./corps.bin": "53f95cbc7f177d35",
  "./manifest.webmanifest": "92833f91373530d8",
  "./fonts/nafuu-sans.woff2": "154820b60fead47c",
  "./fonts/nafuu-sans-gras.woff2": "e6d823f91b07b816",
  "./icons/icon-192.png": "915aedb6bdc1e8a0",
  "./icons/icon-512.png": "db682692951e7592",
  "./icons/maskable-512.png": "a4cc1e0fae98a61d",
  "./icons/apple-touch-icon.png": "0c672f5e6ba629d8"
};
const SHARE_CACHE = "nafuu-health-partage", VEILLE = "nafuu-health-veille";
const MAX_SHARE = 2 * 1024 * 1024;

/* Juste après une publication, GitHub peut encore servir d'anciens fichiers pendant dix minutes. Un mélange casserait l'app :
   on vérifie chaque fichier avant d'installer. S'il en manque un, la version en place continue, et l'app réessaie plus tard. */
async function telecharger(u) {
  const r = await fetch(new Request(u, { cache: "reload" })); if (!r.ok) throw new Error(u);
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()));
  if (Array.from(d.slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("") !== SHELL[u]) throw new Error("ancien fichier : " + u);
  return [u, r];
}
self.addEventListener("install", (e) => {
  e.waitUntil(Promise.all(Object.keys(SHELL).map(telecharger)).then(async (l) => {
    const c = await caches.open(VERSION); await c.put("./", l.find(([u]) => u === "./index.html")[1].clone());
    await Promise.all(l.map(([u, r]) => c.put(u, r)));
    return self.skipWaiting();
  }));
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
