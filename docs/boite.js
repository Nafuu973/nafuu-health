"use strict";
/* La boîte directe : le programme validé par le coach arrive seul dans l'app du pax.
   GitHub ne transporte qu'un contenu chiffré (AES-256-GCM). La clé est dans le lien d'invitation, jamais sur GitHub. */

const RELAIS = "Nafuu973/nafuu-health-relais";
const BOITE_MAX = 400000;
const adresseBoite = id => "https://raw.githubusercontent.com/" + RELAIS + "/HEAD/b/" + id + ".json";

function nouvelleBoite() {
  const a = crypto.getRandomValues(new Uint8Array(16)), k = crypto.getRandomValues(new Uint8Array(32));
  return { id: Array.from(a, b => b.toString(16).padStart(2, "0")).join(""), cle: bytesToB64url(k) };
}
const cleBoite = (cle, usage) => crypto.subtle.importKey("raw", b64urlToBytes(cle), "AES-GCM", false, [usage]);

/* Compresse, complète à une taille ronde (la taille ne dit rien du contenu), chiffre. */
async function sceller(obj, cle, lien) {
  const z = await streamBytes(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream("gzip"));
  const plein = new Uint8Array(Math.ceil((z.length + 4) / 2048) * 2048); new DataView(plein.buffer).setUint32(0, z.length); plein.set(z, 4);
  const iv = crypto.getRandomValues(new Uint8Array(12)), k = typeof cle === "string" ? await cleBoite(cle, "encrypt") : cle;
  const d = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(lien) }, k, plein);
  return { v: 1, iv: bytesToB64url(iv), d: bytesToB64url(new Uint8Array(d)) };
}
async function ouvrir(s, cle, lien) {
  if (!s || s.v !== 1 || typeof s.iv !== "string" || typeof s.d !== "string") throw new Error("Format inconnu");
  const k = typeof cle === "string" ? await cleBoite(cle, "decrypt") : cle;
  const p = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64urlToBytes(s.iv), additionalData: new TextEncoder().encode(lien) }, k, b64urlToBytes(s.d)));
  const n = new DataView(p.buffer).getUint32(0); if (n > p.length - 4) throw new Error("Contenu incomplet");
  const t = await streamBytes(p.subarray(4, 4 + n), new DecompressionStream("gzip")); if (t.length > MAX_IMPORT * 4) throw new Error("Trop gros");
  return JSON.parse(new TextDecoder().decode(t));
}

/* Côté pax : relève la boîte à l'ouverture et au retour dans l'app. */
let releve = 0;
async function releverBoite(force) {
  const P = S.role === "pax" && S.pax;
  if (!P || !P.boite || !P.consent || !navigator.onLine || !window.CompressionStream) return false;
  if (!force && Date.now() - releve < 60000) return false;
  releve = Date.now();
  try {
    const r = await fetch(adresseBoite(P.boite.id) + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) return false;
    const txt = await r.text(); if (txt.length > BOITE_MAX) return false;
    const s = JSON.parse(txt); if (s.iv === P.boiteVue) return false;
    const o = unpackAny(await ouvrir(s, P.boite.cle, P.boite.id));
    if (!o || o.type !== "nafuu-programme") return false;
    P.boiteVue = s.iv; P.directLe = new Date().toISOString(); save();
    if (P.program && P.program.issuedAt && o.issuedAt < P.program.issuedAt) return false; // jamais un programme plus ancien
    importProgram(o, true); return true;
  } catch (e) { return false; }
}
/* Android : l'app installée regarde de temps en temps si le programme a changé, et prévient sans rien révéler. */
async function veilleBoite() {
  const P = S.pax; if (!P || !P.boite || !window.caches) return;
  try {
    const c = await caches.open("nafuu-health-veille");
    await c.put("./veille", new Response(JSON.stringify({ url: adresseBoite(P.boite.id), iv: P.boiteVue || "", actif: !!P.alertes }), { headers: { "Content-Type": "application/json" } }));
    const reg = await navigator.serviceWorker.ready;
    if (P.alertes && reg.periodicSync) await reg.periodicSync.register("boite", { minInterval: 6 * 3600 * 1000 });
  } catch (e) { /* pas disponible ici : l'app regarde à l'ouverture */ }
}
