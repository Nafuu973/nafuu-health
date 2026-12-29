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

let S = load();
function load() {
  try { const t = localStorage.getItem(KEY); if (t) return JSON.parse(t); } catch (e) { /* stockage indisponible */ }
  return { v: 1, role: null };
}
let apresSauvegarde = null;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); if (apresSauvegarde) apresSauvegarde(); }
  catch (e) { toast("Impossible d'enregistrer : la mémoire de l'app est pleine. Fais une sauvegarde puis efface l'historique ancien."); }
}

function shareFile(name, obj, message) {
  const text = JSON.stringify(obj);
  const msg = String(message || "").slice(0, 500);
  const blob = new Blob([text], { type: "application/json" });
  let file = null;
  try { file = new File([blob], name, { type: "application/json" }); } catch (e) { file = null; }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share(msg ? { files: [file], title: name, text: msg } : { files: [file], title: name }).catch(err => { if (err && err.name !== "AbortError") download(blob, name); });
    return;
  }
  download(blob, name);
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
  if (!p) { toast("Ton coach n'a pas indiqué de numéro."); return; }
  window.location.href = "https://wa.me/" + p + "?text=" + encodeURIComponent(text);
}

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
const PAGE = document.documentElement.dataset.page || "pax";
function home() {
  stack = [];
  if (PAGE === "coach") return go(S.role === "coach" ? "coachHome" : "coachSetup");
  if (S.role !== "pax") return go("welcome");
  const P = S.pax;
  if (!P.consent) return go(P.invited ? "invited" : "paxConsent");
  if (P.consent.version !== CONSENT_VERSION && !P.current) return go("paxConsent"); // le texte a changé : on redemande
  if (P.coach && P.coach.phone && !P.announcedAt && !P.announceSkipped) return go("announce");
  go("paxHome");
}
function render() {
  clearTimers();
  const top = stack[stack.length - 1], fn = VIEWS[top.view] || VIEWS.welcome, meme = render.vue === top;
  const el = fn(top.params); root.replaceChildren(typeof cadre === "function" ? cadre(el) : el);
  root.classList.toggle("entre", !meme); render.vue = top;
  if (!meme) window.scrollTo(0, 0);
  const f = root.querySelector("h1");
  if (f && !meme) { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
}
function toast(msg) {
  const t = h("div", { class: "toast", role: "status", text: msg });
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}
function confirmSheet(title, body, okLabel, onOk, danger) {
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
function stepper(value, step, min, onchange) {
  const out = h("output", { class: "val", text: String(value) });
  let v = value;
  const set = (nv) => { v = Math.max(min, Math.round(nv * 100) / 100); out.textContent = String(v); onchange(v); };
  return h("div", { class: "stepper" }, [
    h("button", { class: "step", "aria-label": "Moins", text: "−", onclick: () => set(v - step) }), out,
    h("button", { class: "step", "aria-label": "Plus", text: "+", onclick: () => set(v + step) })
  ]);
}
function list(items) { return h("ul", { class: "list" }, items.map(x => h("li", null, x))); }
function navRow(label, sub, onclick, badge, avant) {
  return h("button", { class: "nav-row", onclick: onclick }, [avant || null,
    h("span", { class: "nr-main" }, [h("span", { class: "nr-label", text: label }), sub ? h("span", { class: "nr-sub", text: sub }) : null]),
    badge ? h("span", { class: "badge", text: badge }) : null
  ]);
}

/* Chrono qui compte vers le haut, avec arrêt automatique au plafond */
function chrono(initial, max, onstop) {
  let start = null, val = initial || 0;
  const disp = h("output", { class: "chrono-val", "aria-live": "off", text: mmss(val) });
  const btn = h("button", { class: "btn primary big", text: "Lancer le chrono" });
  let t = null;
  const stop = () => {
    if (start === null) return;
    val = Math.round((Date.now() - start) / 1000); start = null;
    clearInterval(t); btn.textContent = "Recommencer"; btn.classList.remove("running");
    disp.textContent = mmss(val); vibrate(80); keepAwake(true); onstop(val);
  };
  btn.addEventListener("click", () => {
    if (start !== null) { stop(); return; }
    start = Date.now(); btn.textContent = "Arrêter"; btn.classList.add("running"); keepAwake(true);
    t = setInterval(() => {
      const s = (Date.now() - start) / 1000;
      disp.textContent = mmss(s);
      if (max && s >= max) { stop(); vibrate(400); toast("Plafond atteint : " + max + " s."); }
    }, 200);
    timers.push(t);
  });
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
async function importFromText(text) {
  const m = /#[zdc]=[A-Za-z0-9_-]+/.exec(String(text || ""));
  if (!m) { const t = String(text || "").trim(); if (t.startsWith("{")) { handleImport(t); return true; } toast("Aucun lien Nafuu Health trouvé dans ce texte."); return false; }
  try { const t = await readDataHash(m[0]); if (!t) throw new Error("vide"); handleImport(t); return true; }
  catch (e) { toast("Lien illisible ou incomplet. Demande qu'on te le renvoie."); return false; }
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
  let txt = "";
  return screen(params.title || "Importer", null, [
    h("p", { text: params.lead || "Dans WhatsApp, reste appuyé sur le message avec le lien, copie-le, puis colle-le ici." }),
    field("Lien reçu", area("", v => { txt = v; }, 5)),
    h("button", { class: "btn primary big", text: "Importer", onclick: () => { if (!txt.trim()) return toast("Colle d'abord le lien."); importFromText(txt); } }),
    h("p", { class: "hint", text: "Tu as reçu un fichier .json à la place ?" }),
    h("button", { class: "btn ghost", text: "Choisir un fichier", onclick: () => pickFile() })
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
  const first = p.name.split(" ")[0];
  const text = "Salut " + first + ", c'est " + S.coach.name + ", ton coach. Je te suis maintenant avec l'app Nafuu Health. " +
    "Ouvre ce lien, installe l'app et suis les étapes : " + inviteLink(p);
  p.invitedAt = new Date().toISOString(); save();
  openWhatsApp(p.phone, text);
  render();
}
function announceText() {
  const P = S.pax;
  return "Salut " + (P.coach && P.coach.name ? P.coach.name : "coach") + ", c'est " + (P.profile.firstName || "ton pax") +
    ". J'ai installé Nafuu Health, c'est bon pour moi" + (P.program ? ", j'ai bien reçu mon programme." : ", j'attends mon programme.");
}
function readInvite() {
  const m = /^#i=([A-Za-z0-9_-]+)$/.exec(location.hash || "");
  if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  const inv = b64urlDecode(m[1]);
  if (!inv) { toast("Lien d'invitation illisible. Demande à ton coach de te le renvoyer."); return; }
  if (S.role === "coach") return;
  S.role = "pax";
  S.pax = S.pax || newPax();
  if (S.pax.paxId && S.pax.paxId !== inv.paxId && S.pax.sessions.length) { toast("Cette app suit déjà un autre profil."); return; }
  S.pax.paxId = inv.paxId;
  S.pax.coach = { name: inv.coachName, phone: inv.coachPhone };
  if (!S.pax.profile.firstName) S.pax.profile.firstName = inv.paxName.split(" ")[0];
  S.pax.invited = true;
  if (inv.boite) S.pax.boite = inv.boite;
  save();
}

/* ---------- Installation (version web) ---------- */

let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });
function isInstalled() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
function installRow() { return isInstalled() ? null : navRow("Installer l'app sur ce téléphone", "Pour l'ouvrir comme une app, même sans réseau", () => go("install")); }

function vueInstaller() {
  const kids = [];
  if (installPrompt) {
    kids.push(h("button", { class: "btn primary big", text: "Installer Nafuu Health", onclick: () => {
      installPrompt.prompt(); installPrompt.userChoice.finally(() => { installPrompt = null; render(); });
    } }));
  } else if (isIOS()) {
    kids.push(h("p", { text: "Sur iPhone, dans Safari :" }), h("ol", { class: "steps" }, [
      h("li", { text: "Appuie sur le bouton Partager, le carré avec une flèche vers le haut." }),
      h("li", { text: "Choisis « Sur l'écran d'accueil »." }),
      h("li", { text: "Laisse « Ouvrir comme app web » activé, puis appuie sur Ajouter." }),
      h("li", { text: "Ouvre ensuite Nafuu Health depuis son icône, pas depuis Safari : c'est là que tes données sont gardées." })
    ]));
  } else {
    kids.push(h("p", { text: "Sur Android, dans Chrome :" }), h("ol", { class: "steps" }, [
      h("li", { text: "Appuie sur les trois points en haut à droite." }),
      h("li", { text: "Choisis « Ajouter à l'écran d'accueil » puis « Installer »." }),
      h("li", { text: "Ouvre ensuite Nafuu Health depuis son icône." })
    ]));
  }
  kids.push(h("p", { class: "hint", text: "Une fois installée, l'app marche sans réseau. Tes données restent sur ce téléphone, dans l'app." }));
  return screen("Installer l'app", null, kids);
}

const VIEWS = {};
VIEWS.paste = pasteView;
VIEWS.install = vueInstaller;
function wipe() { try { localStorage.removeItem(KEY); if (window.caches) caches.delete("nafuu-health-veille"); } catch (e) { /* rien */ } S = { v: 1, role: null }; keepAwake(false); stack = []; if (PAGE === "coach") location.href = "./"; else go("welcome"); }
