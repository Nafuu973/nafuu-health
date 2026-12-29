"use strict";
/* Base commune : données sur l'appareil, navigation, composants, liens d'échange. */

const KEY = "nafuu_health_v1";
const CONSENT_VERSION = "2"; // 2 : coffre du coach et envoi direct par GitHub
const MAX_IMPORT = 2 * 1024 * 1024;
const root = document.getElementById("app");

/* ---------- Outils ---------- */

function h(tag, props, kids) {
  const e = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "value") e.value = v;
      else if (k === "checked") e.checked = !!v;
      else e.setAttribute(k, v === true ? "" : String(v));
    }
  }
  const list = Array.isArray(kids) ? kids : (kids === undefined ? [] : [kids]);
  for (const c of list) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
function uid() {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, b => b.toString(16).padStart(2, "0")).join("");
}
function str(x, max) { return typeof x === "string" ? x.slice(0, max || 500) : (typeof x === "number" ? String(x) : ""); }
function num(x) { const n = Number(x); return Number.isFinite(n) ? n : null; }
function arr(x, max) { return Array.isArray(x) ? x.slice(0, max || 1000) : []; }
function today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function frDate(iso) { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }
function shortDate(iso) { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); }
function daysSince(iso) { if (!iso) return null; const d = new Date(iso); d.setHours(0, 0, 0, 0); return Math.round((today() - d) / 86400000); }
function mmss(sec) { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ":" + String(s).padStart(2, "0"); }
function unitLabel(u, v) { return u === "s" ? "s" : u === "m" ? "m" : (v === 1 ? "rép." : "rép."); }
function fmtTarget(item, ex) {
  const per = ex && ex.side ? " par côté" : "";
  if (ex && ex.unit === "s") return item.sets + " × " + item.target + " s" + per;
  if (ex && ex.unit === "m") return item.sets + " × " + item.target + " m";
  return item.sets + " × " + item.target + per;
}

/* ---------- Stockage ---------- */

let ecrit = null; // ce que cette fenêtre a lu ou écrit en dernier
let S = load();
function load() {
  let t = null;
  try { t = localStorage.getItem(KEY); ecrit = t; if (t) return JSON.parse(t); }
  catch (e) { try { if (t) localStorage.setItem(KEY + "_illisible", t); } catch (x) { /* stockage indisponible */ } }
  return { v: 1, role: null };
}
let apresSauvegarde = null;
function save() {
  try {
    const la = localStorage.getItem(KEY); if (la && la !== ecrit) reunir(la);
    ecrit = JSON.stringify(S); localStorage.setItem(KEY, ecrit); if (apresSauvegarde) apresSauvegarde();
  } catch (e) { toast("Impossible d'enregistrer : la mémoire du téléphone est pleine. Libère de la place, puis recommence."); }
}
/* L'app est ouverte deux fois (navigateur et icône) : on réunit au lieu d'écraser. */
function reunir(texte) {
  let A; try { A = JSON.parse(texte); } catch (e) { return; }
  if (!A || A.role !== S.role) return;
  if (S.role === "coach" && typeof GH !== "undefined" && A.coach) { S.coach = GH._fusion(S.coach, A.coach, {}); return; }
  if (S.role !== "pax" || !A.pax || !S.pax) return;
  ["sessions", "tests", "measures", "pains", "reponses"].forEach(k => { const vus = new Set((S.pax[k] || []).map(x => x.id)); S.pax[k] = (S.pax[k] || []).concat((A.pax[k] || []).filter(x => !vus.has(x.id))).sort((a, b) => (a.date < b.date ? -1 : 1)); });
  const p = A.pax.program; if (p && (!S.pax.program || p.issuedAt > S.pax.program.issuedAt)) { S.pax.program = p; S.pax.nouveau = A.pax.nouveau; }
  ["boite", "coach", "consent", "testRecu"].forEach(k => { if (!S.pax[k] && A.pax[k]) S.pax[k] = A.pax[k]; });
}
/* Une autre fenêtre a enregistré : on reprend ses données et on réaffiche. */
function relire() {
  let t; try { t = localStorage.getItem(KEY); } catch (e) { return; }
  if (t === ecrit || !stack.length) return;
  document.querySelectorAll(".sheet-wrap, .compteur").forEach(x => x.remove());
  const role = S.role; S = load(); if (S.role !== role) home(); else render();
}
window.addEventListener("storage", e => { if (e.key === KEY || e.key === null) relire(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") relire(); });

function shareFile(name, obj, message, fait) {
  const text = JSON.stringify(obj);
  const msg = String(message || "").slice(0, 500);
  const blob = new Blob([text], { type: "application/json" });
  let file = null;
  try { file = new File([blob], name, { type: "application/json" }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share(msg ? { files: [file], title: name, text: msg } : { files: [file], title: name }).then(() => { if (fait) fait(); }, err => { if (err && err.name !== "AbortError") { download(blob, name); if (fait) fait(); } });
    return;
  }
  download(blob, name); if (fait) fait();
}
function download(blob, name, message) {
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(message || "Fichier enregistré dans tes téléchargements.");
}
let wakeLock = null, wantAwake = false;
function keepAwake(on) {
  wantAwake = !!on;
  if (!("wakeLock" in navigator)) return;
  if (wantAwake && !wakeLock) {
    navigator.wakeLock.request("screen").then(l => { wakeLock = l; l.addEventListener("release", () => { wakeLock = null; }); }).catch(() => {});
  } else if (!wantAwake && wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wantAwake && !wakeLock) keepAwake(true); });
function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }
function openWhatsApp(phone, text) {
  const p = String(phone || "").replace(/\D/g, "");
  if (!p) { toast(S.role === "coach" ? "Il n'a pas de numéro WhatsApp : ajoute-le dans son Profil." : "Ton coach n'a pas indiqué de numéro."); return false; }
  window.location.href = "https://wa.me/" + p + "?text=" + encodeURIComponent(text); return true;
}
/* Numéros écrits à la française, outre-mer compris, remis au format international */
const INDICATIFS = { "0690": "590", "0691": "590", "0590": "590", "0694": "594", "0594": "594", "0696": "596", "0697": "596", "0596": "596", "0692": "262", "0693": "262", "0639": "262", "0262": "262" };
function numero(v) {
  let d = String(v || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.replace(/\D/g, ""); else { d = d.replace(/\D/g, ""); if (d.startsWith("00")) d = d.slice(2); else if (/^0[1-9]\d{8}$/.test(d)) d = (INDICATIFS[d.slice(0, 4)] || "33") + d.slice(1); }
  return d.replace(/^330(?=[1-9]\d{8}$)/, "33").slice(0, 15);
}
const numeroOk = d => /^[1-9]\d{8,14}$/.test(d);
function numeroLisible(d) { const m = /^(33)(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(d) || (/^(590|594|596|262)(\d{3})(\d\d)(\d\d)(\d\d)$/.exec(d)); return m ? "+" + m.slice(1).join(" ") : "+" + d; }
function champTel(label, valeur, onchange, aide) {
  const dit = h("span", { class: "hint", "aria-live": "polite" }), maj = v => { const d = numero(v); dit.textContent = !v.trim() ? aide : numeroOk(d) ? "WhatsApp : " + numeroLisible(d) : "Numéro incomplet. " + aide; return d; };
  const i = input("tel", valeur ? "+" + valeur : "", v => onchange(maj(v)), { inputmode: "tel", autocomplete: "tel", placeholder: "06 12 34 56 78" }); maj(i.value);
  return h("label", { class: "field" }, [h("span", { class: "lab", text: label }), i, dit]);
}

/* WhatsApp s'ouvre avec le message prêt, mais seul celui qui l'envoie sait s'il est parti.
   Rien n'est noté comme envoyé tant qu'il ne l'a pas dit, au retour dans l'app. */
const ENVOIS = {};
function attendre(type, infos) { S.envoi = Object.assign({ type, le: new Date().toISOString() }, infos); save(); setTimeout(demanderEnvoi, 6000); }
function demanderEnvoi() {
  const e = S.envoi, E = e && ENVOIS[e.type];
  if (!E || document.visibilityState !== "visible" || dessus() || Date.now() - new Date(e.le) < 1500 || (stack.length && stack[stack.length - 1].view === "session")) return;
  const clore = f => () => { S.envoi = null; w.remove(); save(); f(e); render(); };
  const w = sheet("C'est bien parti ?", [h("p", { text: E.question(e) })], [h("button", { class: "btn ghost", text: "Non, recommencer", onclick: clore(E.non) }), h("button", { class: "btn primary", text: "Oui, envoyé", onclick: clore(E.oui) })]);
}
document.addEventListener("visibilitychange", () => setTimeout(demanderEnvoi, 700));
window.addEventListener("pageshow", () => setTimeout(demanderEnvoi, 1200));

/* ---------- Navigation ---------- */

let stack = [];
let timers = [];
function clearTimers() { timers.forEach(t => clearInterval(t)); timers = []; }
function go(view, params, replace) {
  if (replace) stack.pop();
  stack.push({ view: view, params: params || {} });
  render();
}
function back() { if (stack.length > 1) { stack.pop(); render(); return true; } return false; }
/* Bouton retour du téléphone : il ferme ce qui est ouvert, puis remonte d'un écran. Il ne quitte l'app que depuis l'accueil. */
let garde = false;
const dessus = () => Array.from(document.querySelectorAll(".sheet-wrap, .compteur")).pop();
const surAccueil = () => stack.length < 2 && !["corps", "progres", "plus"].includes(stack[0] && stack[0].view);
function poserGarde() { if (!garde && (dessus() || !surAccueil())) { try { history.pushState({ dedans: 1 }, ""); garde = true; } catch (e) { /* navigateur bridé */ } } }
window.addEventListener("popstate", () => {
  garde = false; const d = dessus();
  if (d) d.remove(); else if (!back()) { if (surAccueil()) toast("Encore un retour pour quitter."); else home(); }
  poserGarde();
});
new MutationObserver(poserGarde).observe(document.body, { childList: true });
const PAGE = document.documentElement.dataset.page || "pax";
function home() {
  stack = [];
  if (PAGE === "coach") return go(S.role === "coach" ? "coachHome" : "coachSetup");
  if (S.role !== "pax") return go("welcome");
  const P = S.pax;
  if (!P.consent) return go(P.invited ? "invited" : "paxConsent");
  if (P.consent.version !== CONSENT_VERSION && !P.current) return go("paxConsent"); // le texte a changé : on redemande
  if (P.current && !P.current.items.some(i => i.sets.some(s => s.done)) && Date.now() - new Date(P.current.startedAt) > 6 * 3600000) { P.current = null; save(); } // ouverte pour regarder, rien de noté
  if (P.coach && P.coach.phone && !P.announcedAt && !P.announceSkipped) return go("announce");
  go("paxHome");
}
function render() {
  clearTimers();
  const top = stack[stack.length - 1], fn = VIEWS[top.view] || VIEWS.welcome, meme = render.vue === top;
  let el; try { el = fn(top.params); if (typeof cadre === "function") el = cadre(el); } catch (e) { console.error(e); el = secours(); }
  document.querySelectorAll(".toast.erreur").forEach(x => x.remove()); // le reproche ne suit pas sur l'écran d'après
  root.replaceChildren(el); root.classList.toggle("entre", !meme); render.vue = top; poserGarde();
  if (!meme) window.scrollTo(0, 0);
  const f = root.querySelector("h1");
  if (f && !meme) { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
}
/* Un écran a planté : jamais de page blanche, et les données restent récupérables. */
function secours() {
  return h("main", { class: "screen" }, [h("header", { class: "top" }, h("h1", { text: "Cet écran a un problème" })), h("div", { class: "body" }, [
    h("p", { text: "Tes données sont toujours là. Reviens à l'accueil ; si ça recommence, récupère-les et envoie le fichier à " + (S.role === "coach" ? "la personne qui t'aide sur l'app." : "ton coach.") }),
    h("button", { class: "btn primary big", text: "Revenir à l'accueil", onclick: () => { stack = []; home(); } }),
    h("button", { class: "btn ghost", text: "Récupérer mes données", onclick: () => shareFile("sauvegarde-nafuu-health.json", { type: "nafuu-sauvegarde", v: 1, date: new Date().toISOString(), data: S }) })])]);
}
/* action : [libellé, fonction], pour annuler ce qui vient d'être fait */
function toast(msg, action) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const t = h("div", { class: "toast", role: "status" }, [h("span", { text: msg }), action ? h("button", { text: action[0], onclick: () => { t.remove(); action[1](); } }) : null]);
  document.body.append(t);
  setTimeout(() => t.remove(), action ? 8000 : Math.max(3500, msg.length * 65));
}
/* Il manque une réponse : on dit laquelle et on y va. */
function manque(el, msg) {
  toast(msg); document.querySelectorAll(".toast").forEach(x => x.classList.add("erreur")); if (!el) return;
  const c = el.closest(".field, .check, .q, .effort-q") || el; c.classList.add("manque"); c.scrollIntoView({ block: "center" });
  if (/INPUT|SELECT|TEXTAREA/.test(el.tagName) && el.type !== "checkbox") el.focus({ preventScroll: true });
  c.addEventListener("input", () => c.classList.remove("manque"), { once: true }); c.addEventListener("click", () => c.classList.remove("manque"), { once: true });
}
/* Effacement définitif : il faut écrire le mot demandé. */
function confirmerEnEcrivant(titre, texte, mot, libelle, onOk) {
  const plat1 = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const b = h("button", { class: "btn danger", text: libelle, disabled: true, onclick: () => { w.remove(); onOk(); } });
  const w = sheet(titre, [h("p", { text: texte }), field("Écris « " + mot + " » pour confirmer", input("text", "", v => { b.disabled = plat1(v) !== plat1(mot); }, { autocomplete: "off", autocapitalize: "off" }))], [h("button", { class: "btn ghost", text: "Annuler", onclick: () => w.remove() }), b]);
}
function confirmSheet(title, body, okLabel, onOk, danger) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const wrap = h("div", { class: "sheet-wrap", onclick: (e) => { if (e.target === wrap) wrap.remove(); } }, [
    h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title }, [
      h("h2", { text: title }),
      body ? h("p", { text: body }) : null,
      h("div", { class: "row" }, [
        h("button", { class: "btn ghost", text: "Annuler", onclick: () => wrap.remove() }),
        h("button", { class: "btn " + (danger ? "danger" : "primary"), text: okLabel, onclick: () => { wrap.remove(); onOk(); } })
      ])
    ])
  ]);
  document.body.append(wrap);
}

/* ---------- Composants ---------- */

const NS = "http://www.w3.org/2000/svg";
function svg(tag, props, kids) { const e = document.createElementNS(NS, tag); for (const k in props || {}) e.setAttribute(k, String(props[k])); (kids || []).forEach(c => { if (c) e.append(c); }); return e; }
/* opts : scene (haut de l'écran), foot, noBack, nav (onglet), large (titre en grand) */
function screen(title, sub, kids, opts) {
  opts = opts || {};
  const retour = stack.length > 1 && !opts.noBack ? h("button", { class: "back", "aria-label": "Retour", onclick: back }, svg("svg", { viewBox: "0 0 24 24", width: 26, height: 26, "aria-hidden": "true" }, [svg("path", { d: "M15 4 7 12l8 8", fill: "none", stroke: "currentColor", "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round" })])) : null;
  return h("main", { class: "screen" + (opts.scene ? " a-scene" : "") + (opts.classe ? " " + opts.classe : "") + (opts.nav ? " a-nav" : "") }, [
    opts.scene ? h("div", { class: "tete-scene" }, [opts.scene, retour]) : null,
    h("header", { class: "top" + (opts.large ? " large" : "") }, [opts.scene ? null : retour,
      h("div", { class: "top-t" }, [h("h1", { text: title }), sub ? h("p", { class: "sub", text: sub }) : null]), opts.droite || null]),
    h("div", { class: "body" }, kids),
    opts.foot ? h("footer", { class: "foot" }, opts.foot) : null,
    opts.nav ? navBas(opts.nav) : null
  ]);
}
/* Corps animé. La même clé garde le même canvas d'un rendu à l'autre : le geste ne redémarre pas. */
const scenes = {};
Fig.theme({ peau: "#e4e6e1", chair: "#c9675c", vif: "#e2231a", ombre: "#3b4f4e", rim: "#8fc4bf", objet: "#5f8f8b", sol: "#2f7471", ombreSol: .22 });
function scene(cle, anim, o) {
  o = o || {};
  let s = scenes[o.place || "tete"];
  if (!s || s.cle !== cle) {
    if (s) s.vue.stop();
    const canvas = h("canvas", { class: "figure", role: "img", "aria-label": o.label || "Démonstration du mouvement" }), bas = h("div", { class: "scene-bas" }), compte = h("div", { class: "scene-compte", "aria-hidden": "true" });
    const el = h("div", { class: "scene " + (o.classe || "") }, [canvas, compte, bas]);
    s = scenes[o.place || "tete"] = { cle, el, bas, canvas };
    s.vue = Fig.montre(canvas, anim, Object.assign({ encre: "#ffffff", attaches: !!o.attaches, cote: o.cote || "G", surEchec: () => { el.classList.add("sans"); el.append(h("p", { class: "sans-t", text: "Le corps animé ne s'affiche pas sur ce navigateur. Mets-le à jour pour voir le geste." })); } }, o.bas && o.bas.length ? { dy: .1, zoom: .86 } : { dy: .02, zoom: .95 }, o.vue || {}));
    // Descente comptée : le corps donne le rythme
    let dern = "";
    s.vue.surImage = k => { const A = s.vue.anim, seq = A.seq[k.i], t = A.temps && !k.tenu && seq[1] >= A.temps - .6 ? String(Math.min(A.temps, 1 + Math.floor(k.x / seq[1] * A.temps))) : ""; if (t !== dern) { dern = t; compte.textContent = t; } };
  } else if (s.vue.anim !== anim || s.vue.cote !== (o.cote || "G") || s.vue.attaches !== !!o.attaches) s.vue.regle({ anim, cote: o.cote || "G", attaches: !!o.attaches, dyaw: s.vue.anim !== anim ? 0 : s.vue.dyaw });
  s.bas.replaceChildren(...(o.bas || []).filter(Boolean));
  return s.el;
}
function vignette(anim, charge) {
  if (!anim) return h("span", { class: "vignette vide" });
  const c = h("canvas", { class: "vignette", "aria-hidden": "true" });
  requestAnimationFrame(() => { if (window.IntersectionObserver) { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); Fig.vignette(c, anim, charge ? { charge } : null); } }, { rootMargin: "200px" }); io.observe(c); } else Fig.vignette(c, anim); });
  return c;
}
/* Les bâtons : une séance ou une série faite = un trait de craie. */
function batons(total, faits, groupe, o) {
  o = o || {}; const g = Math.max(2, groupe || 5), P = 15, E = 13, HT = 40; let x = 6; const kids = [];
  for (let i = 0; i < total; i++) {
    const r = Math.sin(i * 12.9898 + 4.1) * 43758.5453, a = (r - Math.floor(r) - .5), y0 = 4 + a * 3, y1 = HT - 4 - a * 4, dx = a * 4;
    kids.push(svg("path", { d: "M" + (x + dx).toFixed(1) + " " + y0.toFixed(1) + " Q" + (x + a * 2.4).toFixed(1) + " " + (HT / 2) + " " + (x - dx).toFixed(1) + " " + y1.toFixed(1), class: "baton" + (i < faits ? " fait" : "") + (i === faits && o.enCours ? " en-cours" : "") }));
    x += (i + 1) % g === 0 ? P + E : P;
  }
  const W = Math.max(20, x - (total % g === 0 ? E : 0) - 3);
  return h("div", { class: "batons" + (o.classe ? " " + o.classe : ""), role: "img", "aria-label": o.label || (faits + " sur " + total) }, svg("svg", { viewBox: "0 0 " + W.toFixed(0) + " " + HT, preserveAspectRatio: "xMinYMid meet" }, kids));
}
function sheet(titre, kids, pied) {
  document.querySelectorAll(".toast").forEach(x => x.remove()); // rien ne doit cacher les boutons
  const wrap = h("div", { class: "sheet-wrap", onclick: e => { if (e.target === wrap) wrap.remove(); } }, [h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": titre }, [h("h2", { text: titre })].concat(kids, pied ? [h("div", { class: "row" }, pied)] : []))]);
  document.body.append(wrap); return wrap;
}
/* Choix exclusif sur une ligne */
function segment(options, valeur, onpick, label) {
  return h("div", { class: "segment", role: "radiogroup", "aria-label": label || "" }, options.map(([v, l]) => h("button", { class: v === valeur ? "on" : "", role: "radio", "aria-checked": v === valeur ? "true" : "false", text: l, onclick: () => onpick(v) })));
}
/* Lecture à voix haute, sur l'appareil, seulement si le pax l'a activée */
function dire(t) {
  if (!S.pax || !S.pax.voix || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) { /* pas de voix sur cet appareil */ }
}
function field(label, input, hint) {
  return h("label", { class: "field" }, [h("span", { class: "lab", text: label }), input, hint ? h("span", { class: "hint", text: hint }) : null]);
}
function input(type, value, onchange, extra) {
  const p = Object.assign({ type: type, value: value === null || value === undefined ? "" : value, oninput: (e) => onchange(e.target.value) }, extra || {});
  if (type === "number") { p.inputmode = "decimal"; p.type = "text"; p.pattern = "[0-9]*[.,]?[0-9]*"; }
  return h("input", p);
}
function area(value, onchange, rows) { return h("textarea", { rows: rows || 3, oninput: (e) => onchange(e.target.value) }, value || ""); }
function chips(n0, n1, value, onpick, label) {
  const g = h("div", { class: "chips", role: "radiogroup", "aria-label": label || "" });
  for (let i = n0; i <= n1; i++) {
    const b = h("button", { class: "chip" + (value === i ? " on" : ""), role: "radio", "aria-checked": value === i ? "true" : "false", text: String(i),
      onclick: () => { g.querySelectorAll(".chip").forEach(x => { x.classList.remove("on"); x.setAttribute("aria-checked", "false"); });
                       b.classList.add("on"); b.setAttribute("aria-checked", "true"); onpick(i); } });
    g.append(b);
  }
  return g;
}
/* Un appui change d'un cran, un appui long défile, et on peut toucher le nombre pour l'écrire. */
function stepper(value, step, min, onchange, max) {
  let v = value, long = 0, defile = false; max = max || 9999;
  const set = nv => { v = Math.min(max, Math.max(min, Math.round(nv * 100) / 100)); out.value = String(v); onchange(v); };
  const out = h("input", { type: "text", inputmode: "numeric", class: "val", value: String(value), "aria-label": "Nombre", autocomplete: "off",
    onfocus: () => out.select(), onkeydown: e => { if (e.key === "Enter") out.blur(); }, oninput: () => { const n = num(out.value.replace(",", ".")); if (out.value.trim() && n !== null && n >= min && n <= max) { v = n; onchange(v); } }, onblur: () => { const n = num(out.value.replace(",", ".")); set(out.value.trim() && n !== null ? n : v); } });
  const lacher = () => { clearTimeout(long); clearInterval(long); };
  const bouton = (nom, signe, sens) => h("button", { class: "step", "aria-label": nom, text: signe, onclick: () => { if (defile) { defile = false; return; } set(v + sens * step); },
    onpointerdown: () => { defile = false; lacher(); long = setTimeout(() => { defile = true; long = setInterval(() => set(v + sens * step), 90); }, 450); }, onpointerup: lacher, onpointerleave: lacher, onpointercancel: lacher, oncontextmenu: e => e.preventDefault() });
  return h("div", { class: "stepper" }, [bouton("Moins", "−", -1), out, bouton("Plus", "+", 1)]);
}
function list(items) { return h("ul", { class: "list" }, items.map(x => h("li", null, x))); }
function navRow(label, sub, onclick, badge, avant) {
  return h("button", { class: "nav-row", onclick: onclick }, [avant || null,
    h("span", { class: "nr-main" }, [h("span", { class: "nr-label", text: label }), sub ? h("span", { class: "nr-sub", text: sub }) : null]),
    badge ? h("span", { class: "badge", text: badge }) : null
  ]);
}

/* Chrono de course : il compte vers le haut et reprend où il en est si l'app a été fermée entre-temps. */
function chrono(initial, max, onstop, memo) {
  let start = memo && memo.lire() || null, val = initial || 0;
  const disp = h("output", { class: "chrono-val", "aria-live": "off", text: mmss(val) });
  const btn = h("button", { class: "btn primary big", text: "Lancer le chrono" });
  let t = null;
  const stop = () => {
    if (start === null) return;
    val = Math.round((Date.now() - start) / 1000); if (max) val = Math.min(val, max); start = null; if (memo) memo.ecrire(null);
    clearInterval(t); btn.textContent = "Recommencer"; btn.classList.remove("running");
    disp.textContent = mmss(val); vibrate(80); keepAwake(true); onstop(val);
  };
  btn.addEventListener("click", () => { if (start !== null) { stop(); return; } start = Date.now(); if (memo) memo.ecrire(start); tourne(); });
  const tourne = () => {
    btn.textContent = "Arrêter"; btn.classList.add("running"); keepAwake(true);
    t = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      disp.textContent = mmss(s);
      if (max && s >= max) { stop(); vibrate(400); toast("Plafond atteint : " + max + " s."); }
    }, 200);
    timers.push(t);
  };
  if (start !== null) tourne();
  return h("div", { class: "chrono" }, [disp, btn, max ? h("span", { class: "hint", text: "Plafond : " + max + " s" }) : null]);
}

/* ---------- Données exercices ---------- */

function exMap(list) { const m = {}; (list || []).forEach(e => { m[e.id] = e; }); return m; }
function coachEx() { return exMap(S.coach.exercises); }
function paxEx() { return exMap(S.pax.program ? S.pax.program.exercises : []); }

/* ---------- Envoi par lien ---------- */

const LINK_MAX = 60000;
function bytesToB64url(bytes) {
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlToBytes(t) {
  const bin = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
async function streamBytes(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
async function makeDataLink(obj) {
  const packed = typeof packAny === "function" ? packAny(obj) : null;
  if (packed && window.CompressionStream) {
    return APP_URL + "#c=" + bytesToB64url(await streamBytes(new TextEncoder().encode(JSON.stringify(packed)), new CompressionStream("gzip")));
  }
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (window.CompressionStream) return APP_URL + "#z=" + bytesToB64url(await streamBytes(raw, new CompressionStream("gzip")));
  return APP_URL + "#d=" + bytesToB64url(raw);
}
async function readDataHash(hash) {
  const m = /^#([zdc])=([A-Za-z0-9_-]+)$/.exec(hash || "");
  if (!m || m[2].length > LINK_MAX * 2) return null;
  let bytes = b64urlToBytes(m[2]);
  if (m[1] === "z" || m[1] === "c") {
    if (!window.DecompressionStream) throw new Error("Navigateur trop ancien");
    bytes = await streamBytes(bytes, new DecompressionStream("gzip"));
  }
  if (bytes.length > MAX_IMPORT) throw new Error("Trop gros");
  const text = new TextDecoder().decode(bytes);
  if (m[1] !== "c") return text;
  const obj = unpackAny(JSON.parse(text));
  if (!obj) throw new Error("Format inconnu");
  return JSON.stringify(obj);
}
/* Un texte collé peut contenir plusieurs messages : chaque lien est ouvert. */
async function importFromText(text) {
  const l = Array.from(new Set(String(text || "").match(/#[zdci]=[A-Za-z0-9_-]+/g) || []));
  if (!l.length) { const t = String(text || "").trim(); if (t.startsWith("{")) { handleImport(t); return true; } toast("Je ne trouve pas de lien Nafuu Health là-dedans. Copie le message entier, puis recommence."); return false; }
  let bons = 0;
  for (const x of l) {
    if (x.startsWith("#i=")) { if (readInvite(x.slice(3))) { bons++; home(); } continue; }
    try { const t = await readDataHash(x); if (!t) throw new Error("vide"); handleImport(t); bons++; } catch (e) { toast("Lien coupé ou abîmé. Copie le message entier, ou demande qu'on te le renvoie."); }
  }
  if (bons > 1 && S.role === "coach") { home(); toast(bons + " messages importés."); }
  return bons > 0;
}
/* Un appui : on prend ce qui vient d'être copié. Refusé ou impossible : la case reste là pour coller à la main. */
async function collerEtOuvrir() {
  let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { return go("paste", { title: "Coller le lien", main: true }); }
  if (!t.trim()) return toast("Rien n'est copié. Dans WhatsApp, reste appuyé sur le message, puis Copier.");
  importFromText(t);
}
/* Envoie par WhatsApp un message avec le lien. Trop gros : fichier en secours. */
async function sendLink(obj, intro, phone, fileName) {
  let link;
  try { link = await makeDataLink(obj); } catch (e) { link = null; }
  if (!link || link.length > LINK_MAX) { shareFile(fileName, obj, intro); return; }
  const text = intro + "\n" + link;
  if (phone && text.length <= 12000) { openWhatsApp(phone, text); return; }
  if (navigator.share) { navigator.share({ text: text }).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(text); toast("Lien copié : colle-le dans WhatsApp."); } catch (e) { shareFile(fileName, obj, intro); }
}
function pasteView(params) {
  let txt = ""; const zone = area("", v => { txt = v; }, 4);
  return screen(params.title || "Importer", null, [
    h("ol", { class: "steps" }, [h("li", { text: "Dans WhatsApp, reste appuyé sur le message" + (S.role === "coach" ? " de ton pax" : " de ton coach") + "." }), h("li", { text: "Appuie sur Copier." }), h("li", { text: params.main ? "Colle-le dans la case, puis appuie sur Ouvrir." : "Reviens ici et appuie sur le bouton." })]),
    params.main ? null : h("button", { class: "btn primary big", text: "Coller et ouvrir", onclick: collerEtOuvrir }),
    params.lead ? h("p", { class: "hint", text: params.lead }) : null,
    field(params.main ? "Colle le message ici" : "Ou colle-le à la main", zone),
    h("button", { class: params.main ? "btn primary big" : "btn ghost", text: "Ouvrir", onclick: () => { if (!txt.trim()) return manque(zone, "Colle d'abord le message."); importFromText(txt); } }),
    h("button", { class: "link", text: "J'ai reçu un fichier à la place", onclick: () => pickFile() })
  ]);
}

/* ---------- Invitation ---------- */

const APP_URL = "https://nafuu973.github.io/nafuu-health/";
function b64urlEncode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = ""; bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(t) {
  if (typeof t !== "string" || t.length > 900 || !/^[A-Za-z0-9_-]+$/.test(t)) return null;
  try {
    const bin = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    if (!o || typeof o !== "object") return null;
    const inv = { coachName: str(o.c, 80), coachPhone: str(o.p, 20).replace(/\D/g, ""), paxId: str(o.i, 40), paxName: str(o.n, 80), boite: cleanBoite({ id: o.b, cle: o.k }) };
    return inv.coachName && inv.paxId ? inv : null;
  } catch (e) { return null; }
}
function inviteLink(p) { return APP_URL + "#i=" + b64urlEncode({ c: S.coach.name, p: S.coach.phone, i: p.id, n: p.name, b: p.boite ? p.boite.id : undefined, k: p.boite ? p.boite.cle : undefined }); }
function sendInvite(p) {
  if (!p.phone) { toast("Indique d'abord le WhatsApp de " + p.name + ", dans Contact."); return; }
  if (GH.pret() && !p.boite) p.boite = nouvelleBoite(); // l'invitation porte la clé : le programme pourra arriver tout seul
  const first = p.name.split(" ")[0];
  const text = "Salut " + first + ", c'est " + S.coach.name + ", ton coach. Je te suis maintenant avec l'app Nafuu Health. " +
    "Ouvre ce lien, installe l'app et suis les étapes : " + inviteLink(p);
  attendre("invitation", { id: p.id }); openWhatsApp(p.phone, text);
}
function announceText() {
  const P = S.pax;
  return "Salut " + (P.coach && P.coach.name ? P.coach.name : "coach") + ", c'est " + (P.profile.firstName || "ton pax") +
    ". J'ai installé Nafuu Health, c'est bon pour moi" + (P.program ? ", j'ai bien reçu mon programme." : ", j'attends mon programme.");
}
/* Un espace coach ouvert par erreur, resté vide : l'invitation passe devant. */
function espaceVide() { return S.role === "coach" && S.coach && !S.coach.pax.length && !S.coach.gh; }
function readInvite(texte) {
  const m = texte ? [null, texte] : /^#i=([A-Za-z0-9_-]+)$/.exec(location.hash || "");
  if (!m) return false;
  if (!texte) history.replaceState(null, "", location.pathname + location.search);
  const inv = b64urlDecode(m[1]);
  if (!inv) { toast("Lien d'invitation coupé ou abîmé. Demande à ton coach de te le renvoyer."); return false; }
  if (espaceVide()) S = { v: 1, role: null };
  if (S.role === "coach") { toast("C'est une invitation pour un pax : elle s'ouvre sur son téléphone, pas dans ton espace coach."); return false; }
  if (S.pax && S.pax.invitation === m[1]) return true; // déjà lue : l'icône de l'iPhone la rouvre à chaque lancement
  S.role = "pax";
  S.pax = S.pax || newPax();
  if (S.pax.paxId && S.pax.paxId !== inv.paxId && S.pax.sessions.length) { toast("Cette app suit déjà un autre profil. Pour en changer, efface d'abord tes données dans Plus."); return false; }
  S.pax.invitation = m[1];
  S.pax.paxId = inv.paxId;
  S.pax.coach = { name: inv.coachName, phone: inv.coachPhone };
  if (!S.pax.profile.firstName) S.pax.profile.firstName = inv.paxName.split(" ")[0];
  S.pax.invited = true;
  if (inv.boite) S.pax.boite = inv.boite;
  save(); return true;
}

/* ---------- Installation (version web) ---------- */

let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; const v = stack.length && stack[stack.length - 1].view; if (v === "invited" || v === "install") render(); });
window.addEventListener("appinstalled", () => { installPrompt = null; toast("Installée. Ouvre-la maintenant depuis son icône."); });
function isInstalled() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
function installRow() { return isInstalled() ? null : navRow("Installer l'app sur cet appareil", "Pour l'ouvrir comme une app, même sans réseau", () => go("install")); }
async function lancerInstall() { const x = installPrompt; if (!x) return go("install"); installPrompt = null; x.prompt(); try { await x.userChoice; } catch (e) { /* refusé */ } render(); }
/* iPhone : l'app installée ne voit pas les données de Safari. On garde l'invitation dans l'adresse, que l'icône retient,
   et on donne de quoi la recoller si l'iPhone l'oublie. Rien ne part sur le réseau : ce qui suit # reste dans le téléphone. */
function preparerIcone() {
  if (PAGE !== "pax" || !isIOS() || isInstalled() || !S.pax || !S.pax.invitation) return;
  const m = document.querySelector('link[rel="manifest"]'); if (m) m.remove();
  if (!location.hash) history.replaceState(history.state, "", location.pathname + "#i=" + S.pax.invitation);
}
async function bagage() { return S.pax && S.pax.consent ? makeDataLink({ type: "nafuu-sauvegarde", v: 1, date: new Date().toISOString(), data: S }) : S.pax && S.pax.invitation ? APP_URL + "#i=" + S.pax.invitation : APP_URL; }
async function copierBagage() {
  const aDesDonnees = S.pax && S.pax.consent;
  try { await navigator.clipboard.writeText(await bagage()); toast(aDesDonnees ? "Tes données sont copiées. Installe l'app, puis colle-les au premier lancement." : "Invitation copiée."); }
  catch (e) { toast("Copie impossible ici. Dans WhatsApp, reste appuyé sur le message de ton coach, puis Copier."); }
}
const PICTO_PARTAGE = "M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2", PICTO_AJOUT = "M5 4h14v16H5zM12 8v8M8 12h8";
function picto(d) { return svg("svg", { viewBox: "0 0 24 24", class: "picto", "aria-hidden": "true" }, [svg("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })]); }
function etapesIPhone() {
  const donnees = S.pax && S.pax.consent, inv = S.pax && (S.pax.invitation || donnees), l = [];
  if (inv) l.push(h("li", null, [h("strong", { text: donnees ? "Copie tes données" : "Copie ton invitation" }), h("p", { text: "L'iPhone sépare Safari et l'app. Ça sert à te retrouver si l'app s'ouvre vide." }), h("button", { class: "btn ghost small", text: "Copier", onclick: copierBagage })]));
  l.push(h("li", null, [h("strong", null, ["Appuie sur Partager", picto(PICTO_PARTAGE)]), h("p", { text: "Dans la barre de Safari. Tu ne le vois pas ? Il est derrière les trois points." })]),
    h("li", null, [h("strong", null, ["Choisis « Sur l'écran d'accueil »", picto(PICTO_AJOUT)]), h("p", { text: "Fais défiler la liste si besoin, puis appuie sur Ajouter." })]),
    h("li", null, [h("strong", { text: "Ouvre Nafuu Health depuis son icône" }), h("p", { text: inv ? "Si elle te demande une invitation, appuie sur « J'ai une invitation ». C'est tout." : "Toujours depuis l'icône, plus depuis Safari." })]));
  return h("ol", { class: "etapes" }, l);
}

function vueInstaller() {
  const kids = [], android = /Android/.test(navigator.userAgent);
  preparerIcone();
  if (isInstalled()) return screen("Installer l'app", null, [h("p", { text: "C'est déjà fait : tu es dans l'app installée." })]);
  if (installPrompt) kids.push(h("button", { class: "btn primary big", text: "Installer Nafuu Health", onclick: lancerInstall }));
  else if (isIOS()) kids.push(etapesIPhone());
  else kids.push(h("ol", { class: "etapes" }, android ? [
    h("li", null, [h("strong", { text: "Appuie sur les trois points" }), h("p", { text: "En haut à droite de Chrome. Sur Samsung Internet, ce sont trois traits en bas." })]),
    h("li", null, [h("strong", { text: "Choisis « Ajouter à l'écran d'accueil »" }), h("p", { text: "Puis « Installer »." })]),
    h("li", null, [h("strong", { text: "Ouvre Nafuu Health depuis son icône" })])
  ] : [h("li", null, [h("strong", { text: "Dans Chrome ou Edge" }), h("p", { text: "Appuie sur l'icône d'installation, à droite dans la barre d'adresse." })]), h("li", null, [h("strong", { text: "Dans Safari sur Mac" }), h("p", { text: "Menu Fichier, puis « Ajouter au Dock »." })])]));
  kids.push(h("p", { class: "hint", text: "Une fois installée, l'app marche sans réseau. Tes données restent dans l'app, sur cet appareil." }));
  return screen("Installer l'app", null, kids);
}

const VIEWS = {};
VIEWS.paste = pasteView;
VIEWS.install = vueInstaller;
function wipe() { try { localStorage.removeItem(KEY); if (window.caches) caches.delete("nafuu-health-veille"); } catch (e) { /* rien */ } S = { v: 1, role: null }; ecrit = null; keepAwake(false); stack = []; if (PAGE === "coach") location.href = "./"; else go("welcome"); }
