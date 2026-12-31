"use strict";
/* L'outil du coach : ce qui attend une décision, les pax, les programmes, le coffre. */

VIEWS.coachSetup = function () {
  const d = { name: "", phone: "" }, nomI = input("text", "", v => { d.name = v; }), telI = champTel("Ton numéro WhatsApp", "", v => { d.phone = v; }, "Tes pax t'enverront leurs séances dessus.");
  return screen("Ton espace coach", null, [
    field("Ton nom, tel que tes pax le verront", nomI),
    telI,
    h("p", { class: "hint", text: "Les données de tes pax restent sur cet appareil. Protège-le avec un code de verrouillage." }),
    h("nav", { class: "menu" }, [navRow("Ouvrir mon coffre GitHub", "Si tu as déjà ton espace sur un autre appareil", () => go("coffre")), navRow("Restaurer une sauvegarde", "Un fichier sauvegarde-coach", () => pickFile()), navRow("Je suis un pax", "Aller vers l'app des pax", () => { location.href = "./"; }), installRow()])
  ], { foot: [h("button", { class: "btn primary big", text: "Créer mon espace", onclick: () => {
    if (!d.name.trim()) return manque(nomI, "Écris ton nom.");
    if (!numeroOk(d.phone)) return manque(telI.querySelector("input"), "Vérifie ton numéro : sans lui, tes pax ne peuvent rien t'envoyer.");
    S.role = "coach"; S.coach = { name: d.name.trim().slice(0, 80), phone: d.phone, exercises: JSON.parse(JSON.stringify(allSeedExercises())), pax: [] };
    save(); home();
  } })] });
};

/* ---------- Cadre : liste à gauche sur grand écran, plein écran sur téléphone ---------- */

function cadre(el) {
  if (S.role !== "coach") return el;
  const top = stack[stack.length - 1], actif = top.params && (top.params.id || top.params.paxId);
  const lien = (v, l, n) => h("button", { class: "cl" + (stack[0] && stack[stack.length - 1].view === v ? " on" : ""), onclick: () => { stack = []; go("coachHome"); if (v !== "coachHome") go(v); } }, [h("span", { text: l }), n ? h("b", { class: "badge", text: String(n) }) : null]);
  const n = decisions().filter(d => d.ton === "action" || d.ton === "signal").length;
  return h("div", { class: "cadre" }, [h("aside", { class: "cote", "aria-label": "Tes pax" }, [
    h("p", { class: "marque", text: "Nafuu Health" }), lien("coachHome", "Aujourd'hui", n),
    h("h2", { text: "Tes pax" }), h("ul", null, paxTries().map(p => h("li", null, lignePax(p, p.id === actif)))),
    h("button", { class: "cl", onclick: () => go("coachAddPax") }, h("span", { text: "Ajouter un pax" })),
    h("div", { class: "cote-bas" }, [lien("library", "Bibliothèque"), lien("coachSettings", "Réglages"), h("p", { class: "hint", "data-gh": GH.etat.mode, text: GH.resume() })])]), el]);
}
function paxTries() { return S.coach.pax.slice().sort((a, b) => (b.programSentAt ? 1 : 0) - (a.programSentAt ? 1 : 0) || TONE_ORDER[paxTone(a)] - TONE_ORDER[paxTone(b)] || a.name.localeCompare(b.name)); }
const TONS = { urgent: "à relancer", todo: "à faire", wait: "en attente de lui", ok: "en ordre" };
function etatCourt(p, st) {
  if (!p.connectedAt && !p.programSentAt) return p.invitedAt ? "invité le " + shortDate(p.invitedAt) : "pas encore invité";
  if (!p.programSentAt) return p.tests.length ? "test reçu" : "test attendu";
  return st.cycleOver ? "cycle terminé" : st.parSeances ? st.done + " séances sur " + st.planned : "semaine " + st.week + " sur " + st.weeks;
}
function lignePax(p, actif) {
  const st = paxStatus(p), t = paxTone(p, st);
  return h("button", { class: "pax" + (actif ? " on" : ""), onclick: () => { stack = []; go("coachHome"); go("coachPax", { id: p.id }); } }, [
    h("span", { class: "pax-n" }, [h("strong", { text: p.name }), p.unseen ? h("b", { class: "badge", text: "nouveau" }) : null]),
    p.programSentAt ? batons(st.planned, Math.min(st.done, st.planned), st.groupe, { label: st.done + " séances sur " + st.planned }) : null,
    h("span", { class: "pax-e ton-" + t, text: etatCourt(p, st) + (t === "ok" ? "" : ", " + TONS[t]) })]);
}

/* ---------- Aujourd'hui : ce qui attend une décision ---------- */

/* Le programme que le pax a dans son app : la copie du dernier envoi, sinon ce que montrent ses séances. */
function chezLui(p) {
  if (p.envoye) return p.envoye;
  const out = [], vus = new Set();
  p.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).forEach(d => { const k = d.lieu + d.num; if (vus.has(k)) return; vus.add(k); out.push({ num: d.num, lieu: d.lieu, items: d.items.map(i => ({ exId: i.exId, sets: i.plannedSets, target: i.target })) }); });
  return out;
}
/* Combien d'exercices du programme validé diffèrent de ce que le pax a vraiment sous les yeux */
function ecartProgramme(p) { const l = Object.values(exMapAll()); return diffProgrammes({ sessions: chezLui(p), exercises: l }, { sessions: p.program.sessions, exercises: l }).length; }
const prenom = p => p.name.split(" ")[0];
/* Efforts toujours au même niveau : on ne sait pas où est la limite. */
function signalFaible(p) {
  const der = p.sessions.slice(-3); if (der.length < 3 || p.program.sessions.some(s => s.items.some(i => i.etalon))) return null;
  const e = der.flatMap(s => s.items.flatMap(i => i.sets.filter(x => x.done && x.effort).map(x => x.effort))); if (e.length < 40) return null;
  const moy = e.reduce((a, x) => a + x, 0) / e.length; return moy <= 6 ? Math.round(moy * 10) / 10 : null;
}
function decisions(seul) {
  const out = [], C = S.coach;
  (seul ? [seul] : C.pax).forEach(p => {
    const st = paxStatus(p), n = prenom(p), add = (rang, ton, titre, texte, boutons, extra) => out.push(Object.assign({ p, rang, ton, titre, texte, boutons }, extra || {}));
    const graves = p.pains.filter(x => daysSince(x.date) <= 14 && (x.intensity >= 6 || x.zone === "Poitrine") && !(p.douleursVues || []).includes(x.id));
    if (p.tests.some(t => t.blocked && !(p.testsVus || []).includes(t.id))) add(0, "signal", n + " a répondu oui à une question de santé", "Cœur, tension ou malaise à l'effort. Il ne doit pas s'entraîner avant un avis médical. Appelle-le.", [["Lui écrire", () => openWhatsApp(p.phone, "")], ["C'est vu", () => { p.testsVus = (p.testsVus || []).concat(p.tests.filter(t => t.blocked).map(t => t.id)); save(); render(); }]]);
    graves.forEach(x => add(0, "signal", n + " a mal : " + x.zone.toLowerCase(), (x.intensity !== null ? x.intensity + " sur 10. " : "") + (x.context ? x.context + ". " : "") + (x.comment ? "« " + x.comment + " »" : ""), [["Lui écrire", () => openWhatsApp(p.phone, "Yo " + n + " j'ai vu ta douleur " + x.zone.toLowerCase() + ", ")], ["C'est vu", () => { p.douleursVues = (p.douleursVues || []).concat(x.id); save(); render(); }]]));
    questionsOuvertes(p).forEach(q => add(1, "action", n + (q.exNom ? " a un doute sur " + q.exNom : " t'a posé une question"), "« " + q.texte + " »" + (q.exNom ? " Sa progression sur cet exercice est en pause tant qu'il n'est pas sûr du geste." : ""), [["Répondre", () => repondre(p, q)], ["Réglé", () => { p.questionsVues = (p.questionsVues || []).concat(q.sid); save(); render(); }]]));
    const ec = p.programSentAt && p.programDirty ? ecartProgramme(p) : 0, pend = p.proposals.filter(x => x.status === "pending").length;
    const vieux = ec && p.sessions.some(s => s.date > p.programSentAt) ? n + " s'entraîne encore sur ton programme du " + dayMonth(p.programSentAt) + ". " + ec + " exercice" + (ec > 1 ? "s ont" : " a") + " changé depuis chez toi, pas chez lui. " : "";
    if (p.draft) add(vieux ? 1 : 2, "action", p.draft.kind === "cycle" ? "Le cycle suivant de " + n + " est prêt" : p.draft.kind === "suite" ? "La suite de " + n + " est prête" : "Le programme de " + n + " est prêt", (st.cycleOver && st.end ? "Son cycle est fini depuis le " + dayMonth(st.end) + ". " : "") + vieux + (vieux ? "Un seul envoi remet tout à jour." : p.draft.kind ? p.draft.changes.length + " changement" + (p.draft.changes.length > 1 ? "s" : "") + " d'après ses séances." : "Construit d'après son test."), [["Voir et envoyer", () => go("draft", { id: p.id })]]);
    else if (st.cycleOver && p.programSentAt) add(2, "action", "Le cycle de " + n + " est terminé", vieux + st.done + " séances faites sur " + st.planned + ".", [["Préparer le suivant", () => { p.draft = buildNextCycle(p); save(); go("draft", { id: p.id }); }]]);
    else if (pend) add(2, "action", pend + " progression" + (pend > 1 ? "s" : "") + " à valider pour " + n, vieux + "D'après ses dernières séances.", [["Voir", () => { paxTab[p.id] = "programme"; go("coachPax", { id: p.id }); }]]);
    else if (p.programSentAt && p.programDirty) add(1, "action", "Le programme de " + n + " n'est pas parti", vieux || "Tu l'as modifié sans l'envoyer.", [["Envoyer", () => envoyer(p)], ["Relire", () => go("programEdit", { id: p.id })]]);
    else if (!p.programSentAt && p.tests.length) add(2, "action", "Le test de " + n + " est arrivé", "Son programme attend ta relecture.", [["Relire et envoyer", () => go("programEdit", { id: p.id })]]);
    if (p.programmeDu && p.programSentAt && !p.programDirty && !p.draft && p.lastReportAt > p.programSentAt && Date.parse(p.programmeDu) < Date.parse(p.programSentAt) - 90000) add(1, "action", n + " n'a pas ouvert ton dernier programme", "Envoyé le " + dayMonth(p.programSentAt) + ". Son dernier rapport vient encore de celui du " + dayMonth(p.programmeDu) + ".", [["Renvoyer", () => envoyer(p)]]);
    if (!p.invitedAt && !p.connectedAt && !p.programSentAt) add(1, "action", "Invite " + n, numeroOk(p.phone || "") ? "Il reçoit un lien sur WhatsApp, installe l'app et fait son test. Son programme se prépare ensuite ici." : "Il te manque son numéro WhatsApp.", numeroOk(p.phone || "") ? [["Inviter sur WhatsApp", () => sendInvite(p)]] : [["Ajouter son numéro", () => { paxTab[p.id] = "profil"; go("coachPax", { id: p.id }); }]]);
    const r = relanceFor(p, st);
    if (!p.connectedAt && !p.programSentAt && p.invitedAt && daysSince(p.invitedAt) >= 3 && !recent(p.relancedAt)) add(3, "attente", n + " n'a pas installé l'app", "Invité " + ilya(daysSince(p.invitedAt)) + ".", [["Renvoyer l'invitation", () => sendInvite(p)]]);
    else if (r && p.phone && !recent(p.relancedAt) && !st.cycleOver) add(/mesure/i.test(r.why) ? 5 : 3, "attente", /mesure/i.test(r.why) ? "Pas de mesure récente pour " + n : "Relance " + n, r.why + ".", [["Relancer sur WhatsApp", () => { p.relancedAt = new Date().toISOString(); save(); openWhatsApp(p.phone, r.text); }]]);
    if (p.programSentAt && !p.program.parSeances && p.sessions.length >= 6 && st.expectedNow - st.done >= 3 && !recent(p.seancesNon, 60)) add(3.5, "idee", "Compte le cycle de " + n + " en séances", st.done + " séances faites sur " + st.expectedNow + " prévues : son emploi du temps ne suit pas les semaines. En séances, il finit ses " + st.planned + " à son rythme et n'est plus « en retard ».", [["Passer en séances", () => { compterEnSeances(p.program, true); if (p.draft) { compterEnSeances(p.draft.program, true); redire(p.draft); } p.programDirty = true; save(); toast("Cycle de " + n + " compté en séances. Ça part avec ton prochain envoi."); render(); }], ["Pas maintenant", () => { p.seancesNon = new Date().toISOString(); save(); render(); }]]);
    const sf = signalFaible(p); if (sf && !recent(p.etalonNon, 28)) add(4, "idee", "Trouve la vraie limite de " + n, "Ses efforts tournent autour de " + String(sf).replace(".", ",") + " sur 10 et tout est toujours propre : tu règles sa progression à l'aveugle. Une série étalon par séance, poussée jusqu'à une répétition de la limite, te donne son vrai niveau.", [["Ajouter à son programme", () => ajouterEtalon(p)], ["Pas maintenant", () => { p.etalonNon = new Date().toISOString(); save(); render(); }]]);
  });
  if (!seul && GH.conf() && GH.etat.mode === "erreur") out.push({ rang: 0.5, ton: "action", titre: "Le coffre ne s'enregistre plus", texte: GH.etat.erreur + (/jeton/i.test(GH.etat.erreur) ? " Tes données restent sur cet appareil en attendant." : ""), boutons: [/jeton/i.test(GH.etat.erreur) ? ["Remettre un jeton", () => go("coffre", { refaire: true })] : ["Réessayer", () => GH.synchroniser(true).then(render, render)]] });
  if (!seul && GH.pret() && GH.conf().jusqu && Date.parse(GH.conf().jusqu) - Date.now() < 21 * 86400000) out.push({ rang: 1, ton: "action", titre: "Ton jeton GitHub expire bientôt", texte: "Vers le " + dayMonth(GH.conf().jusqu) + ". Après, l'envoi direct et la sauvegarde s'arrêtent sur cet appareil.", boutons: [["Le remplacer", () => go("coffre", { refaire: true })]] });
  if (!seul) { const donnees = C.pax.some(p => p.sessions.length || p.tests.length), j = daysSince(C.lastBackupAt);
    if (!GH.conf()) out.push({ rang: 2.5, ton: "action", titre: "Active l'envoi direct", texte: "Aujourd'hui, valider et envoyer sont deux gestes, et tes données ne sont que sur cet appareil. Avec ton GitHub, un programme validé arrive seul dans l'app du pax, et ton espace se retrouve sur ton téléphone et ton iPad.", boutons: [["Mettre en place", () => go("coffre")]] });
    else if (!GH.pret()) out.push({ rang: 1, ton: "action", titre: "Coffre verrouillé sur cet appareil", texte: "Rouvre-le pour retrouver l'envoi direct et la sauvegarde.", boutons: [["Ouvrir", () => go("coffre")]] });
    if (!GH.pret() && donnees && (j === null || j >= 7)) out.push({ rang: 2.6, ton: "attente", titre: "Sauvegarde à faire", texte: j === null ? "Aucune sauvegarde pour l'instant." : "La dernière date d'il y a " + j + " jours.", boutons: [["Sauvegarder", coachBackup]] }); }
  return out.sort((a, b) => a.rang - b.rang);
}
function recent(iso, j) { const d = daysSince(iso); return d !== null && d < (j || 3); }
function ajouterEtalon(p) {
  const lib = coachEx(); let n = 0;
  p.program.sessions.forEach(s => { const it = s.items.find(i => { const e = lib[i.exId], L = ladderOf(i.exId); return e && e.unit === "reps" && L && MAIN_LADDERS.has(L.key) && !RISKY.has(i.exId) && !POWER.has(i.exId); }); if (it) { it.etalon = true; n++; } });
  if (p.draft) p.draft.program.sessions.forEach(s => { const m = p.program.sessions.find(x => x.num === s.num && x.lieu === s.lieu), it = m && s.items.find((i, k) => m.items[k] && m.items[k].etalon); if (it) it.etalon = true; });
  p.programDirty = true; save(); toast("Série étalon ajoutée à " + n + " séances."); render();
}
function carteDecision(d) {
  return h("li", { class: "dec dec-" + d.ton }, [h("h3", { text: d.titre }), d.texte ? h("p", { text: d.texte }) : null,
    h("div", { class: "row" }, d.boutons.map(([l, f], i) => h("button", { class: "btn small " + (i === 0 && d.ton !== "attente" && d.ton !== "idee" ? "primary" : "ghost"), text: l, onclick: f })))]);
}
VIEWS.coachHome = function () {
  const C = S.coach, d = decisions(), act = d.filter(x => x.ton !== "idee" && x.ton !== "attente").length, sem = C.pax.reduce((a, p) => a + p.sessions.filter(s => daysSince(s.date) < 7).length, 0);
  return screen("Aujourd'hui", act ? act + " décision" + (act > 1 ? "s" : "") + " t'attend" + (act > 1 ? "ent" : "") + ", " + sem + " séance" + (sem > 1 ? "s" : "") + " faite" + (sem > 1 ? "s" : "") + " cette semaine" : "Tout est en ordre, " + sem + " séance" + (sem > 1 ? "s" : "") + " cette semaine", [
    h("div", { class: "row" }, [h("button", { class: "btn", text: "Coller un rapport", onclick: () => go("paste", { title: "Coller un rapport", lead: "Tu peux copier plusieurs messages d'un coup : ils sont tous importés." }) }), h("button", { class: "btn", text: "Ajouter un pax", onclick: () => go("coachAddPax") })]),
    d.length ? h("ul", { class: "decs" }, d.map(carteDecision)) : null,
    h("section", { class: "seulement-tel" }, [h("h2", { text: "Tes pax" }), C.pax.length ? h("ul", { class: "liste-pax" }, paxTries().map(p => h("li", null, lignePax(p)))) : h("p", { text: "Ajoute ton premier pax : il reçoit une invitation, fait son test, et son programme se prépare ici." })]),
    h("nav", { class: "menu seulement-tel" }, [navRow("Bibliothèque", C.exercises.length + " exercices", () => go("library")), navRow("Réglages", "Coffre GitHub, profil, sauvegarde", () => go("coachSettings")), installRow()]),
    h("p", { class: "hint seulement-tel", "data-gh": GH.etat.mode, text: GH.resume() })
  ], { noBack: true, large: true });
};
/* Réponse à un pax : elle arrive avec le geste animé */
function repondre(p, q) {
  const lib = exMapAll(), ex = q && q.exId ? lib[q.exId] : null; let txt = "";
  const zone = area("", v => { txt = v.slice(0, 1000); }, 4), direct = GH.pret() && p.cleEnvoyee;
  const w = sheet("Répondre à " + prenom(p), [q ? h("p", { class: "note", text: q.texte }) : null,
    ex && animDe(ex.id, ex.name) ? h("div", { class: "joint" }, [vignette(animDe(ex.id, ex.name)), h("p", { class: "hint", text: "Le geste animé de « " + ex.name + " » sera joint : muscles, attaches, ralenti." })]) : null,
    ex ? h("button", { class: "link", text: "Partir de tes repères", onclick: () => { txt = ex.cues + (ex.errors ? " Évite : " + bas1(ex.errors) : ""); zone.value = txt; } }) : null, field("Ta réponse", zone)],
    [h("button", { class: "btn ghost", text: "Annuler", onclick: () => w.remove() }), h("button", { class: "btn primary", text: direct ? "Envoyer dans son app" : "Envoyer sur WhatsApp", onclick: () => {
      if (!txt.trim()) return toast("Écris ta réponse.");
      p.reponses = (p.reponses || []).concat({ id: uid(), date: new Date().toISOString(), exId: ex ? ex.id : "", texte: txt.trim(), sid: q ? q.sid : "" }).slice(-60); if (q) p.questionsVues = (p.questionsVues || []).concat(q.sid);
      save(); w.remove(); if (direct && !p.draft) envoyer(p); else { openWhatsApp(p.phone, txt.trim() + (ex ? "\n\nLe geste est animé dans l'app, touche l'exercice pour le voir" : "")); render(); } } })]);
}

/* ---------- Envoi : valider = envoyé ---------- */

function fichierProgramme(p) {
  const exs = coachEx(), used = {};
  p.program.sessions.forEach(s => s.items.forEach(i => { if (exs[i.exId]) used[i.exId] = exs[i.exId]; }));
  const f = { type: "nafuu-programme", v: 1, issuedAt: new Date().toISOString(), message: (p.messageDraft || "").slice(0, 1000), coach: { name: S.coach.name, phone: S.coach.phone }, pax: { id: p.id, name: p.name },
    cycleWeeks: p.program.cycleWeeks, warmup: p.program.warmup, sessions: p.program.sessions, exercises: Object.values(used), deload: !!p.program.deload, perWeek: p.program.perWeek || 0, parSeances: !!p.program.parSeances, boite: p.boite || null, testRecu: p.tests.length > 0,
    reponses: (p.reponses || []).slice(-8).map(r => ({ id: r.id, date: r.date, exId: r.exId, texte: r.texte })) };
  // Le cycle ne repart à zéro que pour un nouveau cycle ; une simple mise à jour garde le début du cycle en cours.
  f.cycleStart = p.newCycle || !p.cycleStartAt ? (p.newCycle || !p.programSentAt ? f.issuedAt : p.programSentAt) : p.cycleStartAt;
  f.recu = p.sessions.reduce((a, s) => (s.date > a ? s.date : a), "");
  return f;
}
/* Parti pour de vrai : c'est ici, et seulement ici, qu'un programme devient « envoyé ». */
function marquerEnvoye(p, e) { p.envoye = e.sessions; p.programSentAt = e.issuedAt; p.cycleStartAt = e.cycleStart; p.newCycle = false; p.maj = e.issuedAt; p.messageDraft = "";
  p.programDirty = JSON.stringify(p.program.sessions) !== JSON.stringify(e.sessions); if (e.cle) p.cleEnvoyee = true; save(); }
/* Un cycle se compte en semaines, ou en séances pour ceux qui ont des horaires irréguliers. */
function compterEnSeances(P, oui) {
  if (!!P.parSeances === oui) return; const n = tourDe(P), r = P.perWeek || n;
  if (oui) P.cycleWeeks = Math.max(1, Math.round(r * (P.cycleWeeks || SEMAINES) / n)); else P.cycleWeeks = Math.max(1, Math.ceil(n * P.cycleWeeks / r));
  P.parSeances = oui;
}
const redire = D => { D.reasons = D.reasons.map(r => (r.startsWith("Nouveau cycle de ") ? phraseCycle(D.program) : r)); };
function dureeCycle(P, maj) {
  const n = tourDe(P), r = P.perWeek || n, w = P.cycleWeeks || SEMAINES, total = P.parSeances ? n * w : r * w, sem = Math.round(total / r);
  return h("section", null, [h("h2", { text: "Son cycle" }), segment([[false, "En semaines"], [true, "En séances"]], !!P.parSeances, v => { compterEnSeances(P, v); maj(); }, "Compter le cycle"),
    h("div", { class: "i-row cycle" }, [h("span", { class: "hint", text: P.parSeances ? (n > 1 ? "Tours des " + n + " séances" : "Séances") : "Semaines" }), stepper(w, 1, 1, v => { P.cycleWeeks = Math.round(v); P.dureeFixe = true; maj(); }, 26),
      h("span", { class: "hint", text: "Par semaine" }), stepper(r, 1, 1, v => { const auto = P.cycleWeeks === dureeAuto(P); P.perWeek = Math.round(v); if (auto) dureeDefaut(P); maj(); }, 7)]),
    h("p", { class: "hint", text: P.parSeances ? total + " séances à finir, peu importe le temps : environ " + sem + " semaine" + (sem > 1 ? "s" : "") + " à ce rythme. Jamais « en retard »." : total + " séances. Le cycle s'arrête à la date prévue, même s'il en reste." }),
    h("label", { class: "check" }, [h("input", { type: "checkbox", checked: !!P.deload, onchange: e => { P.deload = e.target.checked; maj(); } }), h("span", { text: "Fin allégée : une série de moins par exercice " + (!P.parSeances ? "la dernière semaine" : n > 1 ? "aux " + n + " dernières séances" : "à la dernière séance") })])]);
}
/* Ce qui ferait un programme bancal dans l'app du pax */
function soucisProgramme(p) {
  const lib = coachEx(), P = p.program, vides = P.sessions.filter(s => !s.items.some(i => lib[i.exId])), nuls = P.sessions.flatMap(s => s.items.filter(i => lib[i.exId] && i.target < 1).map(i => lib[i.exId].name + ", séance " + s.num + " " + s.lieu));
  return { vides, nuls, rien: vides.length === P.sessions.length };
}
async function envoyer(p, force) {
  const so = soucisProgramme(p);
  if (so.rien) return sheet("Le programme est vide", [h("p", { text: "Ajoute au moins une séance avec un exercice avant de l'envoyer." })], [h("button", { class: "btn primary", text: "Modifier le programme", onclick: e => { e.target.closest(".sheet-wrap").remove(); go("programEdit", { id: p.id }); } })]);
  if (so.nuls.length) return sheet("Un exercice est à zéro", [h("p", { text: so.nuls.join(". ") + "." }), h("p", { class: "hint", text: "Mets un nombre de répétitions ou retire l'exercice." })], [h("button", { class: "btn primary", text: "Corriger", onclick: e => { e.target.closest(".sheet-wrap").remove(); go("programEdit", { id: p.id }); } })]);
  if (so.vides.length) return confirmSheet(so.vides.length > 1 ? "Des séances sont vides" : "La séance " + so.vides[0].num + " " + so.vides[0].lieu + " est vide", so.vides.map(s => "Séance " + s.num + " " + s.lieu).join(", ") + ". Il ne pourrait rien y faire.", "Retirer et envoyer", () => { p.program.sessions = p.program.sessions.filter(s => !so.vides.includes(s)); save(); envoyer(p, force); });
  if (!p.tests.length && !p.programSentAt && !force) return confirmSheet("Envoyer sans test ?", "Tu n'as pas reçu son test : ce programme est celui de base, pas adapté à son âge, son corps ni son objectif.", "Envoyer quand même", () => envoyer(p, true));
  if (GH.pret() && !p.boite) p.boite = nouvelleBoite();
  const f = fichierProgramme(p), envoi = { id: p.id, issuedAt: f.issuedAt, cycleStart: f.cycleStart, sessions: JSON.parse(JSON.stringify(f.sessions)), cle: !!p.boite };
  if (GH.pret()) {
    toast("Envoi en cours…");
    try { await GH.deposer(p, f); } catch (e) { render(); return sheetEchec(p, f, envoi, e.message); }
    if (p.cleEnvoyee) { marquerEnvoye(p, envoi); render();
      const w = sheet("C'est dans l'app de " + prenom(p), [h("p", { text: "Il le verra en ouvrant Nafuu Health. GitHub peut mettre jusqu'à cinq minutes à diffuser la mise à jour." })], [h("button", { class: "btn ghost", text: "Le prévenir sur WhatsApp", onclick: () => { w.remove(); openWhatsApp(p.phone, "Yo " + prenom(p) + " ton programme est à jour, ouvre l'app tu verras ce qui change"); } }), h("button", { class: "btn primary", text: "Fermer", onclick: () => w.remove() })]); return; }
  }
  parWhatsApp(p, f, envoi);
}
function parWhatsApp(p, f, envoi) {
  const intro = (f.message ? f.message.slice(0, 300) + "\n\n" : "") + "Ton programme est prêt. Appuie sur le lien pour l'ouvrir dans Nafuu Health :";
  attendre("programme", envoi); render();
  sendLink(f, intro, p.phone, "programme-" + p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json");
}
ENVOIS.programme = { question: e => "As-tu appuyé sur Envoyer dans WhatsApp ? Si non, " + prenom(paxDe(e)) + " garde l'ancien programme.", oui: e => { const p = paxDe(e); if (p.id) { marquerEnvoye(p, e); toast("Programme de " + prenom(p) + " noté comme envoyé."); } }, non: e => { const p = paxDe(e); if (p.id) envoyer(p, true); } };
ENVOIS.invitation = { question: e => "As-tu appuyé sur Envoyer dans WhatsApp ? Si non, " + prenom(paxDe(e)) + " n'a pas son invitation.", oui: e => { const p = paxDe(e); if (p.id) { p.invitedAt = new Date().toISOString(); save(); } }, non: e => { const p = paxDe(e); if (p.id) sendInvite(p); } };
ENVOIS.test = { question: e => "As-tu appuyé sur Envoyer dans WhatsApp ? Si non, " + prenom(paxDe(e)) + " n'a pas son test.", oui: e => { const p = paxDe(e); if (p.id) { p.testSentAt = e.le; save(); } }, non: e => { const p = paxDe(e); if (p.id) sendTest(p); } };
function paxDe(e) { return S.coach.pax.find(p => p.id === e.id) || { name: "ton pax" }; }
function sheetEchec(p, f, envoi, pourquoi) { const w = sheet("L'envoi direct n'a pas marché", [h("p", { text: pourquoi || "Pas de réseau." }), h("p", { class: "hint", text: "Le programme n'est pas marqué comme envoyé." })], [h("button", { class: "btn ghost", text: "Réessayer plus tard", onclick: () => w.remove() }), h("button", { class: "btn primary", text: "Envoyer sur WhatsApp", onclick: () => { w.remove(); parWhatsApp(p, f, envoi); } })]); }
function coachBackup() {
  const c = Object.assign({}, S.coach); delete c.gh;
  shareFile("sauvegarde-coach-" + new Date().toISOString().slice(0, 10) + ".json", { type: "nafuu-sauvegarde", v: 1, date: new Date().toISOString(), data: { v: 1, role: "coach", coach: c } }, "", () => { S.coach.lastBackupAt = new Date().toISOString(); save(); render(); });
}

/* ---------- Fiche d'un pax ---------- */

const PAX_TABS = [["suivi", "Suivi"], ["programme", "Programme"], ["historique", "Historique"], ["profil", "Profil"]];
const paxTab = {};
function corpsCharge(cle, c) { const s = scene("charge-" + cle, ANIMS.repos, { place: "corps", classe: "charge", label: "Muscles travaillés", bas: [h("div", { class: "outils-scene" }, [h("button", { class: "outil", text: "Tourner", onclick: () => { const v = scenes.corps.vue; v.regle({ dyaw: v.dyaw + 180 }); } })])] }); scenes.corps.vue.regle({ charge: echelleCharge(c), zoom: .84, dy: .1 }); return s; }
function equilibre(g) {
  const max = Math.max(1, ...g), [push, pull, , av, ar] = g, mots = ["En séries. Une série compte une fois, pour son muscle principal."];
  if (push > pull * 1.35 && push > 5) mots.push("Il pousse nettement plus qu'il ne tire : ajoute un tirage pour ses épaules.");
  if (av > ar * 1.35 && av > 5) mots.push("L'avant des cuisses domine l'arrière : ajoute un pont, une charnière ou un curl ischios.");
  if (ar > av * 2.5 && ar > 5) mots.push("L'arrière des jambes travaille bien plus que l'avant : pense aux squats.");
  if (pull > push * 1.8 && pull > 5) mots.push("Beaucoup plus de tirage que de poussée.");
  return h("div", null, [barres(GROUPES.map(([l], i) => [l, g[i], max])), h("p", { class: "hint", text: mots.join(" ") })]);
}
VIEWS.coachPax = function (params) {
  const p = S.coach.pax.find(x => x.id === params.id);
  if (!p) return screen("Pax introuvable", null, []);
  if (p.unseen) { p.unseen = false; save(); }
  if (!p.draft && (p.proposals || []).some(x => x.status === "pending") && !(p.suiteIgnoredAt && p.lastReportAt && p.suiteIgnoredAt >= p.lastReportAt)) { const d = buildNextProgram(p); if (d) { p.draft = d; save(); } }
  const st = paxStatus(p), tab = paxTab[p.id] || "suivi", d = decisions(p), pr = paxProfile(p), pend = p.proposals.filter(x => x.status === "pending"), lib = exMapAll();
  const setTab = k => { paxTab[p.id] = k; render(); };
  const panes = { suivi: () => ongletSuivi(p, st, lib), programme: () => ongletProgramme(p, st, pend, lib), historique: () => ongletHistorique(p, lib), profil: () => ongletProfil(p) };
  const bits = [pr.age !== null ? pr.age + " ans" : null, pr.height ? pr.height + " cm" : null, pr.weight ? String(pr.weight).replace(".", ",") + " kg" : null, GOALS[pr.goal].label.toLowerCase()].filter(Boolean);
  return screen(p.name, bits.join(", "), [
    d.length ? h("ul", { class: "decs" }, d.map(carteDecision)) : null,
    h("nav", { class: "tabs", role: "tablist" }, PAX_TABS.map(([k, l]) => h("button", { class: "tab" + (k === tab ? " on" : ""), role: "tab", "aria-selected": k === tab ? "true" : "false", text: l, onclick: () => setTab(k) }))),
    h("div", { class: "pane", role: "tabpanel" }, panes[tab]())
  ], { large: true, classe: "fiche", droite: p.phone ? h("button", { class: "btn small", text: "WhatsApp", onclick: () => openWhatsApp(p.phone, "") }) : null });
};
function ongletSuivi(p, st, lib) {
  if (!p.sessions.length) return [remainingSection(p), p.programSentAt ? h("section", null, [h("h2", { text: "Cycle" }), batons(st.planned, 0, st.groupe, { classe: "grands" })]) : null];
  const c = chargeSeances(p.sessions, lib, 28), ser = serieExercices(p.sessions), f = p.sessions.filter(s => s.forme).slice(-1)[0], dep = p.programmeDu;
  return [
    h("section", null, [h("h2", { text: st.cycleOver ? "Cycle terminé le " + dayMonth(st.end) : st.parSeances ? "Cycle de " + st.planned + " séances" : "Semaine " + st.week + " sur " + st.weeks }), batons(st.planned, Math.min(st.done, st.planned), st.groupe, { classe: "grands", enCours: !st.cycleOver, label: st.done + " séances sur " + st.planned }),
      h("p", { text: st.done + " séance" + (st.done > 1 ? "s" : "") + " sur " + st.planned + ". " + (st.last ? "Dernière : séance " + st.last.num + " " + st.last.lieu + ", " + ilya(daysSince(st.last.date)) + (st.last.feeling !== null ? ", ressenti " + st.last.feeling + "/10" : "") + "." : "") }),
      f ? h("p", { class: "hint", text: "Forme avant sa dernière séance notée : nuit " + f.forme.sommeil + "/5, énergie " + f.forme.energie + "/5, courbatures " + f.forme.courbatures + "/5" + (f.allege ? ". Il a pris la version allégée." : ".") }) : null,
      h("p", { class: "hint", text: dep ? "Dans son app : programme du " + frDate(dep) + "." : p.programSentAt ? "Dernier programme envoyé le " + frDate(p.programSentAt) + "." : "" })]),
    h("section", { class: "duo" }, [corpsCharge(p.id, c), h("div", null, [h("h2", { text: "Ce qui a travaillé, 28 jours" }), equilibre(seriesParGroupe(itemsFaits(p.sessions, 28), lib, seriesFaites))])]),
    h("section", null, [h("h2", { text: "Exercice par exercice" }), h("p", { class: "hint", text: "Total par séance. Touche une ligne pour voir le geste." }), h("ul", { class: "lignes-prog" }, ser.slice(0, 24).map(e => h("li", null, h("button", { onclick: () => go("exercice", { id: e.id }) }, [h("span", { class: "lp-n", text: e.name }), courbe(e.tot, "Totaux : " + e.tot.join(", ")) || h("span", { class: "hint", text: "1 séance" }), h("span", { class: "lp-v" }, [h("b", { text: String(e.tot[e.tot.length - 1]) }), h("span", { text: e.tot.length > 1 ? (e.tot[e.tot.length - 1] - e.tot[0] >= 0 ? "+" : "") + (e.tot[e.tot.length - 1] - e.tot[0]) : "" })])]))))]),
    h("section", null, [h("h2", { text: "Calendrier" }), paxCalendar(p, st)]), scoreSection(p, st)];
}
function ongletProgramme(p, st, pend, lib) {
  return [
    pend.length ? h("section", null, [h("h2", { text: "Progressions à valider" }), pend.length > 1 ? h("button", { class: "btn primary", text: "Tout valider et envoyer (" + pend.length + ")", onclick: () => { pend.forEach(x => { applyProposal(p, x, null); x.status = "accepted"; p.decided.push(x.key); }); p.draft = null; save(); envoyer(p); } }) : null].concat(pend.map(x => proposalCard(p, x)))) : null,
    h("section", null, [h("p", { class: "hint", text: p.programSentAt ? (p.programDirty ? "Modifié depuis le dernier envoi du " + frDate(p.programSentAt) + "." : "Envoyé le " + frDate(p.programSentAt) + ".") : "Jamais envoyé." }),
      field("Message joint", area(p.messageDraft || "", v => { p.messageDraft = v.slice(0, 1000); save(); }, 2), "Il s'affiche sur son accueil avec les changements."),
      h("div", { class: "row" }, [h("button", { class: "btn ghost", text: "Modifier", onclick: () => go("programEdit", { id: p.id }) }), h("button", { class: "btn ghost", text: "Préparer le cycle suivant", onclick: () => { p.draft = buildNextCycle(p); save(); go("draft", { id: p.id }); } }), h("button", { class: "btn primary", text: "Envoyer", onclick: () => envoyer(p) })])]),
    ...p.program.sessions.slice().sort((a, b) => (a.lieu < b.lieu ? 1 : -1) || a.num - b.num).map(s => h("details", { class: "seance-d" }, [h("summary", { text: "Séance " + s.num + " " + s.lieu + " : " + s.title }), h("ul", { class: "liste-ex" }, s.items.filter(i => lib[i.exId]).map(i => ligneExercice(i, lib[i.exId], i.note)))])),
    h("section", null, [h("h2", { text: "Test de départ" }), h("p", { class: "hint", text: p.testSentAt ? "Envoyé le " + frDate(p.testSentAt) + (p.tests.some(t => t.date > p.testSentAt) ? ", résultats reçus." : ", en attente de ses résultats.") : p.tests.length ? "Résultats reçus le " + frDate(p.tests[p.tests.length - 1].date) + "." : "Pas encore envoyé." }),
      h("div", { class: "row" }, [h("button", { class: "btn ghost", text: p.testSentAt || p.tests.length ? "Lui redemander le test" : "Lui envoyer le test", onclick: () => sendTest(p) }), h("button", { class: "btn ghost", text: "Importer un test pour lui", onclick: () => pickFile(p.id) })])])];
}
function ongletHistorique(p, lib) {
  const t = p.tests[p.tests.length - 1];
  return [
    h("section", null, [h("h2", { text: "Séances" }), p.sessions.length ? h("nav", { class: "menu" }, p.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40).map(s => navRow("Séance " + s.num + ", " + s.lieu, frDate(s.date) + (s.feeling !== null ? ", ressenti " + s.feeling + "/10" : "") + (s.comment ? ". « " + s.comment.trim().slice(0, 90) + " »" : ""), () => go("sessionDetail", { id: s.id, paxId: p.id, who: "coach" }), null, vignette(ANIMS.repos, echelleCharge(chargeSeances([s], lib)))))) : h("p", { class: "hint", text: "Aucune séance reçue." })]),
    p.pains.length ? h("section", null, [h("h2", { text: "Douleurs" }), h("ul", { class: "list" }, p.pains.slice().reverse().slice(0, 15).map(x => h("li", { text: shortDate(x.date) + ", " + x.zone + (x.intensity !== null ? ", " + x.intensity + "/10" : "") + (x.context ? ", " + x.context : "") + (x.comment ? ". " + x.comment : "") })))]) : null,
    p.measures.length ? h("section", null, [h("h2", { text: "Mesures" }), measureTrend(p), h("ul", { class: "list" }, p.measures.slice().reverse().slice(0, 10).map(m => h("li", { text: shortDate(m.date) + " : " + [m.poids ? m.poids + " kg" : "", m.tour ? "taille " + m.tour + " cm" : "", m.pouls ? "pouls " + m.pouls : ""].filter(Boolean).join(", ") })))]) : null,
    h("section", null, [h("h2", { text: "Test de départ" }), t ? testSummary(t, p.tests.length > 1 ? p.tests[p.tests.length - 2] : null) : h("p", { class: "hint", text: "Pas encore reçu." })])];
}
function ongletProfil(p) {
  return [profileSection(p),
    h("section", null, [h("h2", { text: "Connexion" }), h("p", { class: "hint", text: p.connectedAt ? "Connecté depuis le " + frDate(p.connectedAt) + "." : p.invitedAt ? "Invitation envoyée le " + frDate(p.invitedAt) + "." : "Pas encore invité." }),
      h("p", { class: "hint", text: !GH.conf() ? "Envoi direct pas activé." : p.directOk ? "Envoi direct actif : son app relève sa boîte." : p.cleEnvoyee ? "Clé envoyée. L'envoi direct sera confirmé par son prochain rapport." : "L'envoi direct s'active au prochain lien envoyé sur WhatsApp." }),
      h("div", { class: "row" }, [h("button", { class: p.connectedAt ? "btn ghost" : "btn primary", text: p.invitedAt ? "Renvoyer l'invitation" : "Inviter sur WhatsApp", onclick: () => sendInvite(p) }), p.connectedAt ? null : h("button", { class: "btn ghost", text: "Il m'a prévenu", onclick: () => { p.connectedAt = new Date().toISOString(); save(); render(); } }),
        p.cleEnvoyee ? h("button", { class: "btn ghost", text: "Renvoyer la clé par WhatsApp", onclick: () => { p.cleEnvoyee = false; save(); envoyer(p); } }) : null])]),
    champTel("Son WhatsApp", p.phone, d => { p.phone = d; save(); }, "Pour lui envoyer ses programmes."),
    field("Notes privées", area(p.notes, v => { p.notes = v.slice(0, 5000); save(); }, 4), "Jamais envoyées au pax."),
    h("button", { class: "link danger", text: "Supprimer ce pax et ses données", onclick: () => confirmerEnEcrivant("Supprimer " + p.name + " ?", "Son programme, ses rapports, ses tests et tes notes seront effacés de tes appareils, sans retour possible. Sa boîte est retirée de GitHub ; ses anciennes versions chiffrées restent dans l'historique du dépôt, illisibles sans la clé.", prenom(p), "Supprimer", () => { GH.vider(p).catch(() => toast("Boîte pas encore retirée de GitHub : supprime-la à la main dans le dépôt relais.")); S.coach.pax = S.coach.pax.filter(x => x.id !== p.id); save(); back(); toast(p.name + " est supprimé."); }) })];
}
/* Recherche dans la bibliothèque : texte et groupe de muscles */
const filtre = { q: "", g: -1 };
function filtreEx(l) { const q = plat(filtre.q), g = filtre.g >= 0 ? GROUPES[filtre.g][1] : null; return l.filter(e => (!q || plat(e.name + " " + e.muscles).includes(q)) && (!g || musclesDe(e).slice(0, 2).some(([m]) => g.includes(m)))).sort((a, b) => a.name.localeCompare(b.name, "fr")); }
function barreFiltre(maj) {
  const b = h("div", { class: "puces" }, [["Tout", -1]].concat(GROUPES.map((g, i) => [g[0], i])).map(([l, i]) => h("button", { class: filtre.g === i ? "on" : "", text: l, onclick: e => { filtre.g = i; b.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === e.target)); maj(); } })));
  return h("div", null, [field("Chercher", input("search", filtre.q, v => { filtre.q = v; maj(); })), b]);
}

/* ---------- Coffre GitHub ---------- */

VIEWS.coffre = function (params) {
  const n = "https://github.com/new?owner=" + GH.PROPRIO, jet = "https://github.com/settings/personal-access-tokens/new?name=Nafuu+Health+" + (isIOS() ? "iPad" : "telephone") + "+" + new Date().toISOString().slice(0, 10) + "&description=" + encodeURIComponent("Coffre et relais de Nafuu Health") + "&target_name=" + GH.PROPRIO + "&expires_in=366&contents=write";
  const lien = (l, u) => h("a", { class: "btn ghost small", href: u, target: "_blank", rel: "noopener noreferrer", text: l });
  if (GH.pret() && !params.refaire) return screen("Coffre GitHub", null, [h("p", { class: "lead", "data-gh": GH.etat.mode, text: GH.resume() }), h("p", { text: "Tes données sont enregistrées dans ton dépôt privé, chiffrées, à chaque modification. Sur un autre appareil : ouvre l'app, « Ouvrir mon coffre GitHub », puis « J'ai déjà un coffre »." }),
    h("div", { class: "row" }, [h("button", { class: "btn primary", text: "Synchroniser maintenant", onclick: () => GH.synchroniser(true).then(() => toast("Coffre à jour.")).catch(e => toast(GH.etat.erreur || e.message)) }), h("button", { class: "btn ghost", text: "Remplacer le jeton", onclick: () => go("coffre", { refaire: true }) })]),
    h("button", { class: "link danger", text: "Retirer le coffre de cet appareil", onclick: () => confirmSheet("Retirer le coffre d'ici ?", "Tes données restent sur cet appareil et dans GitHub. Pour couper l'accès pour de bon, supprime aussi le jeton dans GitHub.", "Retirer", () => GH.oublier().then(render), true) })]);
  const mode = params.mode || (params.refaire || S.role !== "coach" ? "autre" : "premier"), premier = mode === "premier"; let t = "", ph = "", ph2 = "";
  const secret = (f, auto) => input("password", "", f, { autocomplete: auto, autocapitalize: "off", spellcheck: "false" });
  const jI = secret(v => { t = v; }, "off"), pI = secret(v => { ph = v; }, premier ? "new-password" : "current-password"), p2 = secret(v => { ph2 = v; }, "new-password");
  const bouton = h("button", { class: "btn primary big", text: premier ? "Créer le coffre" : "Ouvrir le coffre", onclick: async () => {
    if (!t.trim()) return manque(jI, "Colle ton jeton.");
    if (ph.length < 14) return manque(pI, premier ? "Phrase trop courte : 14 caractères au moins, par exemple quatre mots sans lien." : "Ta phrase secrète fait au moins 14 caractères.");
    if (premier && ph !== ph2) return manque(p2, "Les deux phrases ne sont pas identiques.");
    const l = bouton.textContent; bouton.disabled = true; bouton.textContent = "Un instant…";
    try { await GH.connecter(t, ph, mode); home(); toast("Coffre ouvert. Tout s'enregistre maintenant tout seul."); } catch (e) { toast(e.message || "Ouverture impossible."); bouton.disabled = false; bouton.textContent = l; } } });
  const et = (titre, texte, b) => h("li", null, [h("strong", { text: titre }), texte ? h("p", { text: texte }) : null, b || null]);
  const etJeton = et("Crée le jeton de cet appareil", "Dans « Repository access », choisis « Only select repositories » et coche seulement " + GH.COFFRE + " et " + GH.REL + ". Jamais nafuu-health. Puis « Generate token », et copie-le tout de suite : GitHub ne le montre qu'une fois.", lien("Créer le jeton", jet));
  return screen(params.refaire ? "Remplacer le jeton" : "Coffre GitHub", params.refaire ? null : "Trois minutes, une seule fois par appareil", [
    params.refaire ? null : segment([["premier", "Premier appareil"], ["autre", "J'ai déjà un coffre"]], mode, v => { params.mode = v; render(); }, "Cas"),
    h("p", { text: premier ? "Ton espace se sauvegarde tout seul, se retrouve sur tous tes appareils, et tes programmes arrivent directement chez tes pax. Tout est chiffré avant de partir : GitHub ne voit rien." : params.refaire ? "Il te faut un jeton neuf et ta phrase secrète habituelle. Tes données ne bougent pas." : "Il te faut un jeton pour cet appareil et la phrase secrète choisie la première fois." }),
    h("ol", { class: "etapes" }, (premier ? [
      et("Crée le coffre", "Vérifie que « Private » est coché, puis valide.", lien("Créer " + GH.COFFRE, n + "&name=" + GH.COFFRE + "&visibility=private&description=Coffre+chiffre")),
      et("Crée le relais", "Celui-ci est public : il porte les programmes chiffrés, illisibles sans la clé de chaque pax.", lien("Créer " + GH.REL, n + "&name=" + GH.REL + "&visibility=public&description=Boites+chiffrees"))] : []).concat([etJeton, et("Reviens ici et remplis les cases")])),
    field("Jeton GitHub", jI, "Il commence par github_pat_. Il reste sur cet appareil, chiffré."),
    field("Phrase secrète", pI, premier ? "14 caractères au moins, par exemple quatre mots sans lien." : "Celle de la première fois, à l'identique."),
    premier ? field("Encore une fois la phrase", p2) : null,
    h("label", { class: "check" }, [h("input", { type: "checkbox", onchange: e => [jI, pI, p2].forEach(x => { x.type = e.target.checked ? "text" : "password"; }) }), h("span", { text: "Montrer ce que j'écris" })]),
    premier ? h("p", { class: "warn", text: "Note cette phrase hors de ton téléphone. Si tu l'oublies, personne ne peut ouvrir le coffre, ni moi, ni GitHub." }) : null
  ], { foot: [bouton] });
};
VIEWS.coachSettings = function () {
  const C = S.coach;
  return screen("Réglages", null, [
    h("nav", { class: "menu" }, [navRow("Coffre GitHub", GH.resume(), () => go("coffre")), navRow("Sauvegarder dans un fichier", C.lastBackupAt ? "Dernière sauvegarde le " + frDate(C.lastBackupAt) : "Pax, programmes, rapports, bibliothèque", coachBackup), navRow("Restaurer une sauvegarde", null, () => pickFile()), installRow()]),
    field("Ton nom", input("text", C.name, v => { C.name = v.slice(0, 80); save(); })),
    champTel("Ton numéro WhatsApp", C.phone, d => { C.phone = d; save(); }, "Tes pax t'envoient leurs séances dessus."),
    h("section", null, [h("h2", { text: "Comment l'app progresse" }), h("ul", { class: "list" }, ["Toutes les séries propres, effort 7 ou moins : une ou deux répétitions de plus.", "Plafond de l'objectif atteint : variante plus difficile.", "Effort 9 ou 10 deux séances de suite : variante plus facile.", "Douleur sur un exercice : on allège tout de suite.", "Doute écrit par le pax : on ne monte pas ce geste tant que tu n'as pas répondu.", "Série étalon : son vrai maximum estimé, on repart à 60 %."].map(x => h("li", { text: x }))), h("p", { class: "hint", text: "Ce sont des propositions. Rien ne part sans toi." })]),
    h("button", { class: "link danger", text: "Tout effacer de cet appareil", onclick: () => confirmerEnEcrivant("Tout effacer ?", "Tes pax, leurs rapports, tes programmes et ta bibliothèque seront supprimés de cet appareil, sans retour possible." + (GH.pret() ? " Ton coffre GitHub n'est pas touché." : " Tu n'as pas de coffre : fais une sauvegarde avant."), "effacer", "Tout effacer", () => { GH.oublier().finally(wipe); }) }),
    h("p", { class: "hint", text: "Les données de santé de tes pax sont sur cet appareil : garde-le verrouillé." })
  ]);
};

/* ---------- Mise en route ---------- */

const MOTEUR = 6;
/* Nouvelles règles : on relit une fois les séances déjà reçues, et on refait les propositions en attente.
   Une vieille fenêtre ou un autre appareil pas à jour peut ramener une ancienne proposition : on revérifie à chaque reprise de données. */
function moteurAJour() {
  const C = S.role === "coach" && S.coach; if (!C || C.engine >= MOTEUR) return false;
  C.pax.forEach(p => { try {
    // De 5 à 6 : une mise à jour reçue à moitié a pu laisser une proposition faite avec les anciennes règles. On ne refait que celles-là.
    if (C.engine === 5 && !(p.draft && p.draft.reasons.some(r => /allégée automatiquement|pour garder 12 séances/.test(r)))) return;
    // Avant la version 5, chaque cycle faisait 4 ou 6 semaines avec une fin allégée. Ce qui n'est pas encore parti passe aux nouvelles règles.
    if (!(C.engine >= 5) && (p.newCycle || !p.programSentAt)) { p.program.deload = false; if (!p.programSentAt && [4, 6].includes(p.program.cycleWeeks) && !p.program.parSeances) dureeDefaut(p.program); }
    computeProposals(p); if (!p.draft) return;
    const lt = p.tests.find(t => t.id === p.draft.testId);
    p.draft = p.draft.kind ? (paxStatus(p).cycleOver || p.draft.kind === "cycle" ? buildNextCycle(p) : buildNextProgram(p)) : lt ? buildProgramFromTest(lt, p.name, p) : p.draft;
  } catch (e) { if (p.draft && p.draft.kind) p.draft = null; } }); // une proposition périmée ne reste pas : le coach la relance
  C.engine = MOTEUR; return true;
}
function preparerCoach() {
  apresSauvegarde = () => GH.planifier();
  document.addEventListener("visibilitychange", () => { if (GH.pret()) GH.synchroniser().catch(() => {}); });
  if (S.role !== "coach" || !S.coach) return;
  const mig = migrateCoachLibrary();
  if (moteurAJour() || mig) save();
  GH.reprendre().then(ok => { if (ok) GH.synchroniser().catch(() => {}); render(); });
}

/* ---------- Blocs repris de la version précédente ---------- */

function measureTrend(p) {
  const ms = p.measures.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  const out = [["poids", "kg", "Poids"], ["tour", "cm", "Tour de taille"]].map(([k, u, l]) => {
    const v = ms.filter(m => m[k]); if (v.length < 2) return null;
    const a = v[0], b = v[v.length - 1], d = Math.round((b[k] - a[k]) * 10) / 10, f = x => String(x).replace(".", ",");
    return l + " : " + f(a[k]) + " → " + f(b[k]) + " " + u + " (" + (d > 0 ? "+" : "") + f(d) + ") depuis le " + dayMonth(a.date);
  }).filter(Boolean);
  const lm = ms[ms.length - 1];
  out.push("Dernière mesure il y a " + daysSince(lm.date) + " jours" + (daysSince(lm.date) >= 30 ? " : demande-lui de se remesurer." : "."));
  return h("p", { class: "hint", text: out.join(". ") });
}
function stepsLine(p) {
  return h("ol", { class: "jalons", "aria-label": "Étapes" }, paxSteps(p).map(s => h("li", { class: "jalon" + (s.ok ? " ok" : s.half ? " now" : ""), text: (s.ok ? "✓ " : "") + s.label })));
}
function nextSessionBlock(plan) {
  return plan.next.map(s => h("div", { class: "nsess" }, [
    h("p", { class: "nsess-h", text: (s.lieu === "salle" ? "Salle" : "Maison") + (s.title ? ", " + s.title : "") }),
    h("ul", { class: "list" }, s.items.map(i => h("li", { text: i.name + " : " + fmtTarget(i, i.ex) })))
  ]));
}
function remainingSection(p) {
  const st = paxStatus(p), plan = remainingPlan(p, st);
  if (!plan) return h("section", { class: "info" }, [h("h2", { text: "Ce qu'il lui reste" }),
    h("p", { class: "hint", text: !p.connectedAt ? "Rien pour l'instant : il doit d'abord installer l'app avec ton invitation. Son app lui proposera ensuite le test de départ." : p.programDirty || p.draft ? "Son programme est prêt chez toi mais pas encore envoyé : il n'a rien à faire pour l'instant." : p.tests.length ? "Test reçu : prépare et envoie-lui son programme." : "Pas encore de programme. Son app lui propose déjà le test de départ dès l'installation." })]);
  if (st.cycleOver || !plan.left) return h("section", { class: "info" }, [h("h2", { text: "Ce qu'il lui reste" }), h("p", { text: "Cycle terminé : plus de séance prévue. Crée le cycle suivant." })]);
  return h("section", { class: "info" }, [
    h("h2", { text: "Ce qu'il lui reste" }),
    h("dl", { class: "kv" }, [
      h("dt", { text: "Séances" }), h("dd", { text: plan.left + " sur " + st.planned + (plan.daysLeft !== null ? ", en " + plan.daysLeft + " jour" + (plan.daysLeft > 1 ? "s" : "") + " (jusqu'au " + frDate(st.end) + ")" : "") }),
      h("dt", { text: "Ordre" }), h("dd", { text: plan.order.map(n => "S" + n).join(", ") + (plan.left > plan.order.length ? "…" : "") }),
      plan.perWeekNeeded !== null ? h("dt", { text: "Rythme à tenir" }) : null,
      plan.perWeekNeeded !== null ? h("dd", { class: plan.perWeekNeeded > st.perWeek + 0.5 ? "bad" : "", text: plan.perWeekNeeded > st.perWeek + 0.5
        ? "Il faudrait " + String(plan.perWeekNeeded).replace(".", ",") + " séances par semaine pour tout finir (prévu " + st.perWeek + "). Il en fera environ " + Math.round(plan.daysLeft / 7 * st.perWeek) + " d'ici la fin : le cycle suivant repartira de ses derniers résultats, pas besoin de rattraper."
        : String(plan.perWeekNeeded).replace(".", ",") + " séances par semaine (prévu " + st.perWeek + ")" }) : null,
      st.parSeances && p.program.deload ? h("dt", { text: "Fin allégée" }) : null,
      st.parSeances && p.program.deload ? h("dd", { text: "Les " + st.groupe + " dernières séances, une série de moins partout" }) : null,
      plan.deloadFrom ? h("dt", { text: "Semaine allégée" }) : null,
      plan.deloadFrom ? h("dd", { text: "À partir du " + frDate(plan.deloadFrom) + ", une série de moins partout" }) : null
    ]),
    h("h3", { text: "Prochaine séance : séance " + st.next }),
    h("div", { class: "nsess-row" }, nextSessionBlock(plan))
  ]);
}
const JOURS = ["L", "M", "M", "J", "V", "S", "D"];
function dayKey(d) { const x = new Date(d); return x.getFullYear() + "-" + x.getMonth() + "-" + x.getDate(); }
function paxCalendar(p, st) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const first = new Date(monday); first.setDate(monday.getDate() - 28);
  const byDay = {}, painDay = {};
  p.sessions.forEach(s => { (byDay[dayKey(s.date)] = byDay[dayKey(s.date)] || []).push(s); });
  (p.pains || []).forEach(x => { painDay[dayKey(x.date)] = true; });
  const cs = p.cycleStartAt || p.programSentAt, csKey = cs ? dayKey(cs) : null, endKey = st.end ? dayKey(st.end) : null;
  const cells = JOURS.map(j => h("span", { class: "cal-h", text: j }));
  for (let i = 0; i < 35; i++) {
    const d = new Date(first); d.setDate(first.getDate() + i);
    const k = dayKey(d), ss = byDay[k] || [];
    let cls = "cal-d";
    if (d > today) cls += " fut";
    if (k === dayKey(today)) cls += " today";
    if (ss.length) cls += " done";
    if (k === csKey) cls += " start";
    if (k === endKey) cls += " end";
    const title = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + (ss.length ? " : séance " + ss.map(s => s.num + " " + s.lieu + (s.feeling !== null ? ", ressenti " + s.feeling + "/10" : "")).join(" et ") : "") + (painDay[k] ? ", douleur signalée" : "") + (k === csKey ? ", début du cycle" : "") + (k === endKey ? ", fin du cycle" : "");
    cells.push(h("span", { class: cls, title: title, "aria-label": title }, [
      h("span", { class: "cal-n", text: String(d.getDate()) }),
      ss.length ? h("span", { class: "cal-s", text: ss.map(s => s.num).join("+") }) : null,
      painDay[k] ? h("span", { class: "cal-p", "aria-hidden": "true" }) : null
    ]));
  }
  return h("div", { class: "cal" }, [
    h("div", { class: "cal-g" }, cells),
    h("p", { class: "glegend" }, [h("span", { class: "cal-d done mini" }, [h("span", { class: "cal-s", text: "2" })]), " séance faite (n°)  ",
      h("span", { class: "cal-d mini" }, [h("span", { class: "cal-p" })]), " douleur  ", h("span", { class: "cal-d start mini" }), " début du cycle  ", h("span", { class: "cal-d end mini" }), " fin"])
  ]);
}
function scoreSection(p, st) {
  const sc = paxScore(p, st);
  if (sc.note === null) return null;
  return h("section", { class: "info" }, [
    h("div", { class: "score-h" }, [h("h2", { text: "Note du mois" }), h("span", { class: "score-n", text: String(sc.note).replace(".", ",") + "/20" })]),
    h("div", { class: "bars" }, sc.parts.map(x => h("div", { class: "bar-row" }, [
      h("span", { class: "bar-l", text: x.label }),
      (() => { const f = h("i"); f.style.width = (x.v === null ? 0 : Math.round(x.v * 100)) + "%"; return h("span", { class: "rail" }, f); })(),
      h("span", { class: "bar-v", text: x.v === null ? "–" : Math.round(x.v * 100) + " %" }),
      h("span", { class: "bar-d", text: x.detail })
    ]))),
    h("p", { class: "hint", text: sc.sessions28 + " séance" + (sc.sessions28 > 1 ? "s" : "") + " sur 28 jours" + (sc.feeling !== null ? ", ressenti moyen " + String(sc.feeling).replace(".", ",") + "/10" : "") + (sc.pains ? ", " + sc.pains + " douleur" + (sc.pains > 1 ? "s" : "") + " signalée" + (sc.pains > 1 ? "s" : "") : ", aucune douleur") + ". Note : assiduité 40 %, progression 30 %, qualité 20 %, effort 10 %." })
  ]);
}
function sendTest(p) {
  const file = { type: "nafuu-test", v: 1, issuedAt: new Date().toISOString(), message: (p.testMessage || "").slice(0, 1000),
    coach: { name: S.coach.name, phone: S.coach.phone }, pax: { id: p.id, name: p.name } };
  attendre("test", { id: p.id });
  sendLink(file, "Ton test de départ est prêt. Appuie sur le lien pour l'ouvrir dans Nafuu Health :", p.phone,
    "test-" + p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json");
  render();
}
VIEWS.draft = function (params) {
  const p = S.coach.pax.find(x => x.id === params.id);
  if (!p || !p.draft) return screen("Aucune proposition", null, []);
  const D = p.draft, exs = exMapAll();
  const groups = D.program.sessions.map(s => h("section", { class: "detail" }, [
    h("h3", { text: "Séance " + s.num + ", " + s.lieu + " : " + s.title }),
    h("ul", { class: "liste-ex" }, s.items.map(i => { const e = exs[i.exId] || { id: i.exId, name: i.exId, unit: "reps" }; return ligneExercice(i, e, i.note); }))
  ]));
  const suite = D.kind === "suite" || D.kind === "cycle";
  return screen(D.kind === "cycle" ? "Cycle suivant" : suite ? "Programme suivant" : "Programme proposé", "Pour " + p.name + (D.kind === "cycle" ? ", d'après tout son historique" : suite ? ", d'après ses derniers rapports" : ", d'après son test"), [
    D.reasons.length ? h("h2", { text: "Pourquoi ces choix" }) : null,
    h("ul", { class: "list" }, D.reasons.map(r => h("li", { text: r }))),
    suite && D.changes.length ? h("h2", { text: "Ce que l'app propose de changer" }) : null,
    suite && D.changes.length ? h("ul", { class: "list" }, D.changes.map(c => h("li", null, [h("strong", { text: "Séance " + c.num + " " + c.lieu + " : " }), c.text + ". ", h("span", { class: "hint", text: c.reason })]))) : null,
    (() => { const lib = Object.values(exs), df = p.programSentAt || p.sessions.length ? diffProgrammes({ sessions: chezLui(p), exercises: lib }, { sessions: D.program.sessions, exercises: lib }) : [];
      return df.length ? h("section", null, [h("h2", { text: "Ce qui change dans son app" }), h("p", { class: "hint", text: "Tout ce que tu as validé et qu'il n'a pas encore reçu." }), h("ul", { class: "list" }, df.map(c => h("li", null, [h("strong", { text: "Séance " + c.num + " " + c.lieu + " : " }), c.texte])))]) : null; })(),
    dureeCycle(D.program, () => { redire(D); save(); render(); }),
    h("button", { class: "btn ghost", text: "Retoucher avant d'envoyer", onclick: () => { p.program = JSON.parse(JSON.stringify(D.program)); p.draft = null; p.programDirty = true; if (D.kind !== "suite") p.newCycle = true; (D.keys || []).forEach(k => { const pr = p.proposals.find(x => x.key === k); if (pr) pr.status = "accepted"; p.decided.push(k); }); p.proposals = (p.proposals || []).filter(x => x.status !== "pending"); save(); stack.pop(); go("programEdit", { id: p.id }); } }),
    h("h2", { text: "Le programme complet" })
  ].concat(groups), { foot: [
    h("button", { class: "btn ghost", text: "Ignorer", onclick: () => confirmSheet("Ignorer cette proposition ?", "Le programme actuel reste tel quel.", "Ignorer", () => { if (p.draft.kind) p.suiteIgnoredAt = new Date().toISOString(); p.draft = null; save(); back(); }) }),
    h("button", { class: "btn primary", text: GH.pret() && p.cleEnvoyee ? "Envoyer" : "Envoyer sur WhatsApp", onclick: () => {
      p.program = JSON.parse(JSON.stringify(D.program)); p.draft = null; p.programDirty = true;
      if (D.kind !== "suite") p.newCycle = true;
      if (suite) { (D.keys || []).forEach(k => { const pr = p.proposals.find(x => x.key === k); if (pr) pr.status = "accepted"; p.decided.push(k); }); }
      p.proposals = (p.proposals || []).filter(x => x.status !== "pending");
      p.maj = new Date().toISOString(); save(); stack.pop(); envoyer(p);
    } })
  ] });
};
function profileSection(p) {
  const pr = paxProfile(p), ov = p.coachProfile || {};
  const set = (k, v) => { p.coachProfile = Object.assign({}, p.coachProfile || {}); if (v === "" || v === null) delete p.coachProfile[k]; else p.coachProfile[k] = v; save(); render(); };
  const sel = (k, opts, cur) => h("select", { onchange: e => set(k, k === "sessions" ? (e.target.value ? Number(e.target.value) : "") : e.target.value) },
    [["", "Automatique"]].concat(opts).map(([v, l]) => h("option", { value: v, text: l, selected: String(cur || "") === String(v) || undefined })));
  const zonesAll = ["Genou gauche", "Épaule gauche", "Bas du dos", "Poignet gauche", "Coude gauche", "Cheville gauche", "Hanche gauche"];
  const rows = [
    ["Âge", pr.age !== null ? pr.age + " ans" : "inconnu"],
    ["Sexe", pr.sex === "H" ? "Homme" : pr.sex === "F" ? "Femme" : "inconnu"],
    ["Corps", [pr.height ? pr.height + " cm" : null, pr.weight ? String(pr.weight).replace(".", ",") + " kg" : null, pr.bmi ? "IMC " + String(pr.bmi).replace(".", ",") : null, pr.whtr ? "tour de taille / taille " + String(pr.whtr).replace(".", ",") : null].filter(Boolean).join(", ") || "pas de mesure"],
    ["Objectif", GOALS[pr.goal].label + " (" + pr.goalFrom + ")"],
    ["Séances", pr.sessions + " par semaine"],
    ["Matériel", pr.materiel || "non précisé"]
  ];
  return h("section", { class: "info" }, [
    h("h2", { text: "Profil et objectif" }),
    !pr.hasTest ? h("p", { class: "warn", text: "Pas encore de test reçu : profil incomplet. Son programme actuel est le programme de base, pas adapté à lui." }) : null,
    h("dl", { class: "kv" }, rows.map(r => [h("dt", { text: r[0] }), h("dd", { text: r[1] })]).flat()),
    pr.cautions.length ? h("ul", { class: "list cautions" }, pr.cautions.map(c => h("li", { text: c }))) : h("p", { class: "hint", text: "Aucune précaution particulière." }),
    h("h3", { text: "Corriger si besoin" }),
    field("Objectif", sel("goal", Object.keys(GOALS).map(k => [k, GOALS[k].label]), ov.goal)),
    field("Sexe", sel("sex", [["H", "Homme"], ["F", "Femme"]], ov.sex)),
    field("Date de naissance", input("date", ov.birth || (p.profile && p.profile.birth) || "", v => { p.coachProfile = Object.assign({}, p.coachProfile || {}, { birth: String(v).slice(0, 10) }); save(); })),
    field("Séances par semaine", sel("sessions", [[2, "2"], [3, "3"], [4, "4"], [5, "5"]], ov.sessions)),
    h("div", { class: "q" }, [h("p", { text: "Zones à protéger (en plus de ce qu'il a déclaré)" }), h("div", { class: "chips zone-chips" }, zonesAll.map(z => {
      const on = (ov.protect || []).includes(z);
      return h("button", { class: "chip" + (on ? " on" : ""), text: z.replace(" gauche", ""), onclick: () => { const a = new Set(ov.protect || []); on ? a.delete(z) : a.add(z); set("protect", [...a]); } });
    }))]),
    h("p", { class: "hint", text: "L'app s'en sert pour construire son programme, ses progressions et ses cycles." }),
    pr.hasTest ? h("button", { class: "btn ghost", text: "Refaire son programme d'après le test et ce profil", onclick: () => {
      const lt = p.tests.filter(t => !t.blocked).slice(-1)[0]; p.draft = buildProgramFromTest(lt, p.name, p); p.draftFromTestId = lt.id; save(); go("draft", { id: p.id }); } }) : null
  ]);
}
function proposalCard(p, pr) {
  const ex = coachEx()[pr.exId] || { unit: "reps" };
  const u = ex.unit === "s" ? " s" : ex.unit === "m" ? " m" : "";
  const what = pr.kind === "target" ? pr.from.sets + " × " + pr.from.target + u + "  devient  " + pr.to.sets + " × " + pr.to.target + u
    : (pr.kind === "harder" ? "Version plus difficile : " : "Version plus facile : ") + pr.newName + ", " + pr.to.sets + " × " + pr.to.target + u;
  let custom = null; const autre = input("number", "", v => { custom = v.trim() ? num(v.replace(",", ".")) : null; });
  return h("div", { class: "proposal" }, [
    h("p", { class: "p-title", text: pr.exName }), h("p", { class: "hint", text: "Séance " + pr.num + ", " + pr.lieu }),
    h("p", { text: what }),
    h("p", { class: "hint", text: pr.reason }),
    field("Autre valeur (facultatif)", autre),
    h("div", { class: "row" }, [
      h("button", { class: "btn ghost", text: "Refuser", onclick: () => { pr.status = "refused"; p.decided.push(pr.key); save(); render(); } }),
      h("button", { class: "btn primary", text: "Valider", onclick: () => {
        if (autre.value.trim() && (custom === null || custom < 1 || custom > 10000)) return manque(autre, "Écris un nombre, ou laisse vide.");
        applyProposal(p, pr, custom !== null ? { sets: pr.to.sets, target: custom } : null);
        pr.status = "accepted"; p.decided.push(pr.key); save(); render();
      } })
    ])
  ]);
}

function testLabel(testId, fieldId) {
  for (const b of TEST_BLOCKS) for (const t of b.tests) if (t.id === testId) {
    const f = t.fields.find(x => x.id === fieldId);
    if (!f && (fieldId === "note" || fieldId === "notes")) return { test: t.name, field: "Remarque", unit: "" };
    return { test: t.name, field: f ? f.label : fieldId, unit: f && f.type === "chrono" ? "s" : (f && f.unit) || "" };
  }
  return { test: testId, field: fieldId, unit: "" };
}
function testSummary(t, prev) {
  if (t.blocked) return h("p", { class: "danger-box", text: "Test bloqué le " + frDate(t.date) + " : réponse oui à une question cœur, tension ou malaise." });
  const out = [h("p", { class: "hint", text: "Fait le " + frDate(t.date) + (t.skipped.length ? ". Bloc passé : " + t.skipped.join(", ") : "") + (prev && !prev.blocked ? ". Comparé au test du " + frDate(prev.date) : "") })];
  Object.keys(t.values).forEach(tid => {
    const v = t.values[tid];
    if (["echauffement"].includes(tid)) return;
    const lines = [];
    Object.keys(v).forEach(fid => {
      if (fid === "effort" || fid === "arret" || v[fid] === null || v[fid] === "" || v[fid] === undefined) return;
      const L = testLabel(tid, fid);
      const val = v[fid] === true ? "oui" : v[fid] === false ? "non" : String(v[fid]) + (L.unit ? " " + L.unit : "");
      let delta = "";
      if (prev && prev.values[tid] && typeof prev.values[tid][fid] === "number" && typeof v[fid] === "number") {
        const d = Math.round((v[fid] - prev.values[tid][fid]) * 10) / 10; if (d) delta = " (" + (d > 0 ? "+" : "") + d + ")";
      }
      lines.push(L.field + " : " + val + delta);
    });
    if (v.effort !== undefined && v.effort !== null) lines.push("Effort à l'arrêt : " + v.effort + "/10" + (v.effort < 8 ? ", pas un maximum" : "") + (v.arret ? ", arrêt : " + v.arret.toLowerCase() : ""));
    const pairs = [["g", "d"], ["og", "od"], ["fg", "fd"]];
    pairs.forEach(([a, b]) => {
      if (typeof v[a] === "number" && typeof v[b] === "number" && Math.max(v[a], v[b]) > 0) {
        const gap = Math.abs(v[a] - v[b]) / Math.max(v[a], v[b]);
        if (gap > 0.15) lines.push("Écart gauche/droite de " + Math.round(gap * 100) + " %");
      }
    });
    if (lines.length) out.push(h("div", { class: "detail" }, [h("h3", { text: testLabel(tid, "").test }), h("ul", { class: "list" }, lines.map(l => h("li", { class: /Écart|pas un maximum/.test(l) ? "flag" : "", text: l })))]));
  });
  return h("div", null, out);
}


/* ---------- Programme et bibliothèque ---------- */

VIEWS.programEdit = function (params) {
  const p = S.coach.pax.find(x => x.id === params.id);
  if (!p) return screen("Pax introuvable", null, []);
  const exs = coachEx(), P = p.program;
  const dirty = () => { p.programDirty = true; save(); };
  const groups = P.sessions.slice().sort((a, b) => a.num - b.num || (a.lieu > b.lieu ? 1 : -1)).map(s => h("section", { class: "prog" }, [
    h("div", { class: "prog-h" }, [
      h("h2", { text: "Séance " + s.num + ", " + s.lieu }),
      h("button", { class: "link danger", text: "Supprimer", onclick: () => confirmSheet("Supprimer la séance " + s.num + " " + s.lieu + " ?", null, "Supprimer", () => { P.sessions.splice(P.sessions.indexOf(s), 1); dirty(); render(); }, true) })
    ]),
    field("Titre", input("text", s.title, v => { s.title = v.slice(0, 120); dirty(); })),
    h("ol", { class: "items" }, s.items.map((it, i) => {
      const ex = exs[it.exId] || { name: "Exercice supprimé", unit: "reps" };
      return h("li", { class: "item" }, [
        h("button", { class: "ex", onclick: () => go("exercice", { id: it.exId }) }, [vignette(animDe(it.exId, ex.name)), h("span", { class: "ex-t" }, [h("strong", { text: ex.name }), h("span", { text: ex.side ? "par côté" : (ex.muscles || "").split(",")[0] })])]),
        h("div", { class: "i-row" }, [
          h("span", { class: "hint", text: "Séries" }), stepper(it.sets, 1, 1, v => { it.sets = Math.round(v); dirty(); }, 20),
          h("span", { class: "hint", text: ex.unit === "s" ? "Secondes" : ex.unit === "m" ? "Mètres" : "Rép." }), stepper(it.target, ex.unit === "m" ? 50 : ex.unit === "s" ? 5 : 1, 1, v => { it.target = Math.round(v); dirty(); }, ex.unit === "m" ? 42195 : ex.unit === "s" ? 600 : 200)
        ]),
        field("Consigne", input("text", it.note, v => { it.note = v.slice(0, 300); dirty(); })),
        ex.unit === "reps" ? h("label", { class: "check" }, [h("input", { type: "checkbox", checked: !!it.etalon, onchange: e => { it.etalon = e.target.checked; dirty(); } }), h("span", { text: "Dernière série étalon : il va jusqu'à une répétition de sa limite" })]) : null,
        h("div", { class: "row small" }, [
          h("button", { class: "btn ghost", "aria-label": "Monter", text: "Monter", disabled: i === 0, onclick: () => { s.items.splice(i - 1, 0, s.items.splice(i, 1)[0]); dirty(); render(); } }),
          h("button", { class: "btn ghost", "aria-label": "Descendre", text: "Descendre", disabled: i === s.items.length - 1, onclick: () => { s.items.splice(i + 1, 0, s.items.splice(i, 1)[0]); dirty(); render(); } }),
          h("button", { class: "btn ghost danger", text: "Retirer", onclick: () => { const [x] = s.items.splice(i, 1); dirty(); render(); toast(ex.name + " retiré.", ["Annuler", () => { s.items.splice(i, 0, x); dirty(); render(); }]); } })
        ]),
        h("div", { class: "row small" }, [
          h("button", { class: "btn ghost", text: "Plus facile", onclick: () => { const e = ladderStep(it.exId, -1, s.lieu, exMapAll()); if (!e) return toast("Pas de version plus facile."); it.exId = e.id; if (e.unit !== ex.unit) it.target = e.unit === "s" ? 20 : 8; dirty(); render(); } }),
          h("button", { class: "btn ghost", text: "Varier", onclick: () => { const e = nextVariant(it.exId, s.lieu, exMapAll(), new Set(s.items.map(x => x.exId))); if (!e) return toast("Pas d'autre variante de même niveau pour ce lieu."); it.exId = e.id; dirty(); render(); } }),
          h("button", { class: "btn ghost", text: "Plus dur", onclick: () => { const e = ladderStep(it.exId, 1, s.lieu, exMapAll()); if (!e) return toast("Pas de version plus dure."); it.exId = e.id; it.target = e.unit === "s" ? 20 : e.unit === "m" ? it.target : 6; dirty(); render(); } })
        ])
      ]);
    })),
    h("button", { class: "btn ghost", text: "Ajouter un exercice", onclick: () => go("pickExercise", { paxId: p.id, num: s.num, lieu: s.lieu }) })
  ]));
  const salle = P.sessions.some(s => s.lieu === "salle"), tour = P.sessions.filter(s => s.lieu === (salle ? "salle" : "maison")), its = tour.flatMap(s => s.items), ch = chargeMuscles(its, exs, i => i.sets);
  return screen("Programme de " + p.name, "Touche un exercice pour voir le geste", [
    h("section", { class: "duo" }, [corpsCharge("prog-" + p.id, ch), h("div", null, [h("h2", { text: (tour.length > 1 ? "Ce que travaillent les " + tour.length + " séances " : "Ce que travaille la séance ") + (salle ? "en salle" : "à la maison") }), equilibre(seriesParGroupe(its, exs, i => i.sets))])]),
    dureeCycle(P, () => { dirty(); render(); }),
    field("Échauffement (une étape par ligne)", area(P.warmup.join("\n"), v => { P.warmup = v.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 30); dirty(); }, 6))
  ].concat(groups).concat([
    h("button", { class: "btn ghost", text: "Ajouter une séance", onclick: () => {
      const max = Math.max.apply(null, P.sessions.map(s => s.num).concat([0]));
      P.sessions.push({ num: max + 1, lieu: "maison", title: "Nouvelle séance", items: [] }, { num: max + 1, lieu: "salle", title: "Nouvelle séance", items: [] });
      dirty(); render();
    } })
  ]), { foot: [h("button", { class: "btn primary big", text: "Envoyer le programme", onclick: () => envoyer(p) })] });
};

VIEWS.pickExercise = function (params) {
  const p = S.coach.pax.find(x => x.id === params.paxId);
  const s = p && p.program.sessions.find(x => x.num === params.num && x.lieu === params.lieu);
  const box = h("ul", { class: "liste-ex" });
  const fill = () => box.replaceChildren(...filtreEx(S.coach.exercises.filter(e => e.lieu === "les deux" || e.lieu === params.lieu)).map(e => h("li", null, h("button", { class: "ex", onclick: () => {
      s.items.push({ exId: e.id, sets: 3, target: e.unit === "s" ? 20 : e.unit === "m" ? 200 : 8, note: "" }); p.programDirty = true; save(); back();
    } }, [vignette(animDe(e.id, e.name)), h("span", { class: "ex-t" }, [h("strong", { text: e.name }), h("span", { text: e.muscles })])]))));
  fill();
  return screen("Ajouter un exercice", "Séance " + params.num + ", " + params.lieu, [barreFiltre(fill), box]);
};

/* ----- Coach : bibliothèque ----- */

VIEWS.library = function () {
  const box = h("ul", { class: "liste-ex" });
  const remplir = () => box.replaceChildren(...filtreEx(S.coach.exercises).map(e => h("li", null, h("button", { class: "ex", onclick: () => go("exerciseEdit", { id: e.id }) }, [vignette(animDe(e.id, e.name)), h("span", { class: "ex-t" }, [h("strong", { text: e.name }), h("span", { text: e.cues ? e.muscles : "Repères à écrire" })])]))));
  remplir();
  return screen("Bibliothèque", S.coach.exercises.length + " exercices, chacun avec son geste", [
    h("button", { class: "btn primary", text: "Nouvel exercice", onclick: () => go("exerciseEdit", { id: null }) }), barreFiltre(remplir), box ]);
};
VIEWS.exerciseEdit = function (params) {
  const existing = params.id ? S.coach.exercises.find(e => e.id === params.id) : null;
  const e = existing ? Object.assign({}, existing) : { id: "x" + uid(), name: "", unit: "reps", side: null, lieu: "les deux", muscles: "", cues: "", errors: "", harder: "", easier: "", plafond: 0 };
  const unit = h("select", { onchange: ev => { e.unit = ev.target.value; } }, [["reps", "Répétitions"], ["s", "Secondes (position tenue)"], ["m", "Distance (mètres)"]].map(([v, l]) => h("option", { value: v, text: l, selected: e.unit === v || undefined })));
  const lieu = h("select", { onchange: ev => { e.lieu = ev.target.value; } }, ["maison", "salle", "les deux"].map(v => h("option", { value: v, text: v, selected: e.lieu === v || undefined })));
  return screen(existing ? e.name : "Nouvel exercice", null, [
    field("Nom", input("text", e.name, v => { e.name = v.slice(0, 120); })),
    field("Mesure", unit), field("Lieu", lieu),
    field("Côté (vide si les deux côtés travaillent ensemble)", input("text", e.side || "", v => { e.side = v.trim() ? v.slice(0, 120) : null; }), "Exemple : Gauche = pied gauche devant"),
    field("Muscles", input("text", e.muscles, v => { e.muscles = v.slice(0, 300); })),
    field("Repères anatomiques", area(e.cues, v => { e.cues = v.slice(0, 1200); }, 4), "Ce que fait le muscle, ce qu'on doit sentir."),
    field("Erreurs fréquentes", area(e.errors, v => { e.errors = v.slice(0, 600); }, 2)),
    field("Version plus difficile", input("text", e.harder, v => { e.harder = v.slice(0, 160); })),
    field("Version plus facile", input("text", e.easier, v => { e.easier = v.slice(0, 160); })),
    field("Plafond (0 si aucun)", input("number", e.plafond || 0, v => { e.plafond = num(v) || 0; }))
  ], { scene: animDe(e.id, e.name) ? scene("lib-" + e.id, animDe(e.id, e.name), { classe: "basse", attaches: true }) : null, foot: [h("button", { class: "btn primary big", text: "Enregistrer", onclick: () => {
    if (!e.name.trim()) return toast("Écris un nom.");
    if (!musclesDe(e).length && e.muscles.trim()) toast("Muscles non reconnus : écris par exemple « Grand dorsal, biceps ».");
    if (existing) Object.assign(existing, e); else S.coach.exercises.push(e);
    save(); toast("Exercice enregistré."); back();
  } })] });
};

VIEWS.coachAddPax = function () {
  let name = "", phone = ""; const nomI = input("text", "", v => { name = v; }, { autocomplete: "off" }), tel = champTel("Son WhatsApp", "", d => { phone = d; }, "Pour lui envoyer l'invitation et ses programmes.");
  return screen("Nouveau pax", null, [
    field("Prénom et nom", nomI), tel,
    h("p", { class: "hint", text: "Il part du programme type, maison et salle. Son test l'adapte ensuite, et rien ne part sans toi." })
  ], { foot: [h("button", { class: "btn primary big", text: "Ajouter", onclick: function ajouter(e, sur) {
    if (!name.trim()) return manque(nomI, "Écris son nom.");
    if (phone && !numeroOk(phone)) return manque(tel.querySelector("input"), "Ce numéro est incomplet.");
    const deja = S.coach.pax.find(x => plat(x.name) === plat(name.trim()) || (phone && x.phone === phone));
    if (deja && !sur) return confirmSheet("Tu as déjà " + deja.name, phone && deja.phone === phone ? "Ce numéro est déjà le sien." : "Un pax porte déjà ce nom.", "Ajouter quand même", () => ajouter(null, true));
    const p = newCoachPax(name.trim().slice(0, 80)); p.phone = phone; S.coach.pax.push(p); save(); go("coachPax", { id: p.id }, true);
  } })] });
};
