"use strict";
/* Le coffre du coach et les boîtes des pax, rangés sur GitHub.
   - nafuu-health-coffre (privé) : toutes les données du coach, chiffrées avant de quitter l'appareil.
   - nafuu-health-relais (public) : une boîte chiffrée par pax, avec son programme.
   Le jeton ne doit donner accès qu'à ces deux dépôts, jamais au code de l'app. */

const GH = (() => {
  const API = "https://api.github.com", COFFRE = "nafuu-health-coffre", REL = RELAIS.split("/")[1], PROPRIO = RELAIS.split("/")[0], FICHIER = "coffre.json", TOURS = 600000;
  let jeton = null, cle = null, sel = null, tempo = 0, enCours = null;
  const etat = { mode: "off", texte: "", erreur: "" };
  const conf = () => (S.role === "coach" && S.coach && S.coach.gh) || null;
  const pret = () => !!(conf() && jeton && cle);

  /* Petites clés gardées sur l'appareil, hors des sauvegardes : la clé du coffre n'est pas extractible. */
  const base = () => new Promise((ok, ko) => { const r = indexedDB.open("nafuu-cles", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const idb = async (mode, f) => { const b = await base(); return new Promise((ok, ko) => { const t = b.transaction("k", mode), q = f(t.objectStore("k")); t.oncomplete = () => { b.close(); ok(q && q.result); }; t.onerror = () => { b.close(); ko(t.error); }; }); };

  async function api(methode, chemin, corps, t) {
    const r = await fetch(API + chemin, { method: methode, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
      headers: Object.assign({ Accept: "application/vnd.github+json", Authorization: "Bearer " + (t || jeton), "X-GitHub-Api-Version": "2022-11-28" }, corps ? { "Content-Type": "application/json" } : {}), body: corps ? JSON.stringify(corps) : undefined });
    if (r.status === 404) return null;
    if (!r.ok) { const e = new Error(r.status === 401 ? "Jeton refusé : il est expiré ou supprimé. Crée-en un nouveau." : r.status === 403 || r.status === 429 ? "GitHub refuse : droits insuffisants ou trop de demandes. Vérifie les droits du jeton." : r.status === 409 || r.status === 422 ? "conflit" : "GitHub ne répond pas (" + r.status + ")."); e.code = r.status; throw e; }
    return r.status === 204 ? {} : r.json();
  }
  const b64 = t => bytesToB64url(new TextEncoder().encode(t)).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(new TextEncoder().encode(t).length / 3) * 4, "=");
  const deb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, "")), c => c.charCodeAt(0)));
  const lire = async (depot, f) => { const r = await api("GET", "/repos/" + PROPRIO + "/" + depot + "/contents/" + f); return r && r.content ? { sha: r.sha, json: JSON.parse(deb64(r.content)) } : null; };
  const ecrire = (depot, f, obj, sha, msg) => api("PUT", "/repos/" + PROPRIO + "/" + depot + "/contents/" + f, Object.assign({ message: msg, content: b64(JSON.stringify(obj)) }, sha ? { sha } : {}));

  async function deriver(phrase, s) {
    const m = await crypto.subtle.importKey("raw", new TextEncoder().encode(phrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b64urlToBytes(s), iterations: TOURS }, m, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  /* ----- Fusion de deux appareils ----- */
  const empreinte = o => { const s = JSON.stringify(o); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const empreintes = l => { const o = {}; l.forEach(x => { o[x.id] = empreinte(x); }); return o; };
  const unir = (a, b, k) => { const m = new Map(); (b || []).concat(a || []).forEach(x => m.set(typeof x === "string" ? x : x[k], x)); return Array.from(m.values()); };
  function fusionListe(loc, dist, ref, melange) {
    const L = new Map(loc.map(x => [x.id, x])), D = new Map(dist.map(x => [x.id, x])), out = [];
    new Set([...L.keys(), ...D.keys()]).forEach(id => {
      const l = L.get(id), d = D.get(id), r = ref[id], lc = l && empreinte(l) !== r, dc = d && empreinte(d) !== r;
      if (l && d) out.push(!dc ? l : !lc ? d : melange(l, d));
      else if (l) { if (!r || lc) out.push(l); } // absent là-bas : supprimé, sauf s'il est nouveau ou modifié ici
      else if (!r || dc) out.push(d);
    });
    return out;
  }
  function fusion(loc, dist, ref) {
    const neuf = (loc.majLe || "") >= (dist.majLe || ""), A = neuf ? loc : dist;
    const pax = fusionListe(loc.pax, dist.pax, ref.pax || {}, (l, d) => { const [x, y] = neuf ? [l, d] : [d, l]; const o = Object.assign({}, y, x);
      ["sessions", "tests", "measures", "pains", "reponses"].forEach(k => { o[k] = unir(x[k], y[k], "id"); }); o.sessions.sort((a, b) => (a.date < b.date ? -1 : 1)); o.proposals = unir(x.proposals, y.proposals, "key"); o.decided = unir(x.decided, y.decided); o.programSentAt = [x.programSentAt, y.programSentAt].filter(Boolean).sort().pop() || null; return o; });
    return Object.assign({}, A, { pax, exercises: fusionListe(loc.exercises, dist.exercises, ref.ex || {}, (l, d) => (neuf ? l : d)), gh: loc.gh });
  }
  const contenu = () => { const c = Object.assign({}, S.coach); delete c.gh; return c; };
  const memorise = sha => { const g = conf(); g.sha = sha; g.ref = { pax: empreintes(S.coach.pax), ex: empreintes(S.coach.exercises) }; g.le = new Date().toISOString(); S.coach.lastBackupAt = g.le; };

  /* Lit le coffre, fusionne, réécrit si besoin. Rejoue une fois si un autre appareil a écrit entre-temps. */
  function synchroniser(force) {
    if (!pret()) return Promise.resolve(false);
    if (enCours) return enCours;
    clearTimeout(tempo); tempo = 0; etat.mode = "sync"; etat.erreur = ""; maj();
    enCours = (async () => {
      for (let essai = 0; essai < 3; essai++) {
        const d = await lire(COFFRE, FICHIER); let recu = false;
        if (d && d.sha !== conf().sha) {
          const dist = await ouvrir(d.json.c, cle, "coffre"), avant = empreinte(contenu());
          S.coach = fusion(S.coach, dist, conf().ref || {}); moteurAJour(); recu = empreinte(contenu()) !== avant;
        }
        const ref = conf().ref, pareil = d && ref && !force && JSON.stringify(empreintes(S.coach.pax)) === JSON.stringify(ref.pax) && JSON.stringify(empreintes(S.coach.exercises)) === JSON.stringify(ref.ex) && d.sha === conf().sha;
        if (pareil) { conf().le = new Date().toISOString(); ecrireLocal(); return recu; }
        try {
          const w = await ecrire(COFFRE, FICHIER, { v: 1, kdf: "PBKDF2-SHA256", tours: TOURS, sel, c: await sceller(contenu(), cle, "coffre") }, d && d.sha, "Coffre " + new Date().toISOString().slice(0, 16));
          memorise(w.content.sha); ecrireLocal(); return recu;
        } catch (e) { if (e.message !== "conflit" || essai === 2) throw e; }
      }
    })().then(r => { etat.mode = "ok"; maj(); if (r && !document.querySelector(".sheet-wrap") && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) render(); return r; },
      e => { etat.mode = "erreur"; etat.erreur = navigator.onLine ? (e.message === "conflit" ? "Un autre appareil écrit en même temps. Réessaie." : e.name === "OperationError" ? "Coffre illisible avec cette phrase." : e.message) : "Pas de réseau. L'envoi reprendra tout seul."; maj(); throw e; }).finally(() => { enCours = null; });
    return enCours;
  }
  const ecrireLocal = () => { const f = apresSauvegarde; apresSauvegarde = null; save(); apresSauvegarde = f; };
  function planifier() { if (S.coach) S.coach.majLe = new Date().toISOString(); if (!pret() || enCours) return; etat.mode = "attente"; maj(); clearTimeout(tempo); tempo = setTimeout(() => synchroniser().catch(() => {}), 12000); }
  function maj() { document.querySelectorAll("[data-gh]").forEach(e => { e.textContent = resume(); e.dataset.gh = etat.mode; }); }
  function resume() {
    if (!conf()) return "Sauvegarde en ligne pas activée";
    if (!pret()) return "Coffre verrouillé sur cet appareil";
    if (etat.mode === "erreur") return etat.erreur; if (etat.mode === "sync") return "Enregistrement dans le coffre…"; if (etat.mode === "attente") return "Modifications à enregistrer…";
    return conf().le ? "Coffre à jour, " + new Date(conf().le).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Coffre prêt";
  }

  /* mode : « premier » crée le coffre, « autre » ouvre celui qui existe. Se tromper de cas ne casse rien. */
  async function connecter(t, phrase, mode) {
    t = t.trim();
    if (/^gh[po]_/.test(t)) throw new Error("Ce jeton est trop large : il ouvre tout ton compte. Crée un jeton « fine-grained » limité aux deux dépôts.");
    if (!/^github_pat_[A-Za-z0-9_]{20,}$/.test(t)) throw new Error("Ce n'est pas un jeton GitHub. Il commence par github_pat_.");
    if (phrase.length < 14) throw new Error("Phrase trop courte : 14 caractères au moins, par exemple quatre mots sans lien.");
    const a = await api("GET", "/repos/" + PROPRIO + "/" + COFFRE, null, t), b = await api("GET", "/repos/" + PROPRIO + "/" + REL, null, t);
    if (!a) throw new Error("Dépôt " + COFFRE + " introuvable avec ce jeton. Crée-le, puis coche-le dans les dépôts du jeton.");
    if (!a.private) throw new Error("Le dépôt " + COFFRE + " est public. Passe-le en privé avant de continuer.");
    if (!b) throw new Error("Dépôt " + REL + " introuvable. Crée-le en public, puis coche-le dans les dépôts du jeton.");
    if (b.private) throw new Error("Le dépôt " + REL + " doit être public, sinon tes pax ne peuvent pas relever leur boîte.");
    jeton = t; const d = await lire(COFFRE, FICHIER);
    if (mode === "premier" && d) { jeton = null; throw new Error("Tu as déjà un coffre. Choisis « J'ai déjà un coffre », avec la phrase de la première fois."); }
    if (mode === "autre" && !d) { jeton = null; throw new Error("Ce coffre est encore vide. Choisis « Premier appareil »."); }
    sel = d ? d.json.sel : bytesToB64url(crypto.getRandomValues(new Uint8Array(16)));
    const k = await deriver(phrase, sel); let dist = null;
    if (d) { try { dist = await ouvrir(d.json.c, k, "coffre"); } catch (e) { jeton = null; throw new Error("Ce coffre existe déjà et la phrase ne l'ouvre pas. Reprends la phrase choisie la première fois."); } }
    cle = k; const g = { proprio: PROPRIO, sel, jusqu: new Date(Date.now() + 366 * 86400000).toISOString() };
    if (S.role !== "coach" || !S.coach) { if (!dist) throw new Error("Coffre vide : crée d'abord ton espace coach."); S = { v: 1, role: "coach", coach: Object.assign(dist, { gh: g }) }; }
    else if (dist && !S.coach.pax.length) S.coach = Object.assign(dist, { gh: g }); else S.coach.gh = g;
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, new TextEncoder().encode(t));
    await idb("readwrite", s => { s.put(cle, "coffre"); return s.put({ iv, ct }, "jeton"); });
    ecrireLocal(); await synchroniser(!d);
  }
  async function reprendre() {
    if (!conf()) return false;
    try { sel = conf().sel; const k = await idb("readonly", s => s.get("coffre")), j = await idb("readonly", s => s.get("jeton")); if (!k || !j) return false;
      cle = k; jeton = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: j.iv }, k, j.ct)); etat.mode = "ok"; return true; } catch (e) { return false; }
  }
  async function oublier() { jeton = cle = null; etat.mode = "off"; if (S.coach) delete S.coach.gh; ecrireLocal(); await idb("readwrite", s => s.clear()).catch(() => {}); }

  /* ----- Boîtes des pax ----- */
  async function deposer(p, fichier) {
    const f = "b/" + p.boite.id + ".json", s = await sceller(packAny(fichier), p.boite.cle, p.boite.id);
    for (let i = 0; i < 2; i++) { const d = await lire(REL, f); try { await ecrire(REL, f, s, d && d.sha, "Boîte"); return; } catch (e) { if (e.message !== "conflit" || i) throw e; } }
  }
  async function vider(p) { if (!pret() || !p.boite) return; const f = "b/" + p.boite.id + ".json", d = await lire(REL, f); if (d) await api("DELETE", "/repos/" + PROPRIO + "/" + REL + "/contents/" + f, { message: "Boîte retirée", sha: d.sha }); }
  return { pret, connecter, reprendre, oublier, synchroniser, planifier, resume, deposer, vider, etat, conf, _fusion: fusion, _empreintes: empreintes, PROPRIO, COFFRE, REL };
})();
