"use strict";
/* L'app du pax : séances, atlas du corps, progrès, données. */

VIEWS.welcome = function () {
  return screen("Nafuu Health", "Comprends chaque geste. Finis tes répétitions.", [
    h("button", { class: "choice forte", onclick: collerEtOuvrir }, [
      h("span", { class: "c-title", text: "J'ai une invitation" }),
      h("span", { class: "c-sub", text: "Copie le message de ton coach dans WhatsApp, puis appuie ici." })
    ]),
    h("button", { class: "choice", onclick: () => { S.pax = S.pax || newPax(); go("paxConsent"); } }, [
      h("span", { class: "c-title", text: "Je n'en ai pas encore" }),
      h("span", { class: "c-sub", text: "Je découvre l'app, mon coach m'enverra son lien après." })
    ]),
    h("nav", { class: "menu" }, [installRow(), navRow("Restaurer une sauvegarde", "Un fichier que tu as gardé", () => pickFile()), navRow("Espace coach", "Pour créer des programmes et suivre des pax", () => { location.href = "coach.html"; })])
  ], { noBack: true, large: true, scene: scene("accueil", ANIMS.tractions, { attaches: true, bas: [h("p", { text: "Le grand dorsal rapproche le bras du bassin." })] }) });
};

VIEWS.invited = function () {
  const P = S.pax, coach = P.coach && P.coach.name ? P.coach.name : "Ton coach";
  const suite = () => go("paxConsent"), sc = scene("accueil", ANIMS.tractions, { classe: "basse", attaches: true });
  // iPhone : tout ce qui serait rempli dans Safari serait perdu dans l'app. On installe d'abord, un seul chemin.
  if (isIOS() && !isInstalled()) { preparerIcone(); return screen(coach + " est ton coach", "Installe d'abord l'app, ça prend une minute.", [etapesIPhone(),
    h("button", { class: "link", text: "Continuer dans Safari sans installer", onclick: () => confirmSheet("Rester dans Safari ?", "Safari peut effacer tes séances si tu n'ouvres pas le site pendant 7 jours, et l'app installée plus tard ne les retrouvera pas toute seule.", "Continuer quand même", suite) })
  ], { noBack: true, scene: sc }); }
  return screen(coach + " est ton coach", "Ton programme, tes progrès et tes questions, au même endroit.", [
    h("ol", { class: "etapes" }, [
      isInstalled() ? null : h("li", null, [h("strong", { text: "Tu installes l'app" }), h("p", { text: "Elle s'ouvre ensuite depuis son icône, même sans réseau." }), installPrompt ? null : h("button", { class: "btn ghost small", text: "Voir comment", onclick: () => go("install") })]),
      h("li", null, [h("strong", { text: "Tu te présentes" }), h("p", { text: "Ton prénom, ta date de naissance et ton accord." })]),
      h("li", null, [h("strong", { text: "Tu préviens " + coach }), h("p", { text: P.boite ? "Ton programme arrive ensuite tout seul ici." : "Il t'envoie ton programme sur WhatsApp : tu appuies sur le lien." })])
    ])
  ], { noBack: true, scene: sc, foot: installPrompt ? [h("button", { class: "btn ghost", text: "Sans installer", onclick: suite }), h("button", { class: "btn primary", text: "Installer l'app", onclick: async () => { await lancerInstall(); } })]
    : [h("button", { class: "btn primary big", text: isInstalled() ? "C'est parti" : "Continuer", onclick: suite })] });
};
VIEWS.announce = function () {
  const P = S.pax, coach = P.coach && P.coach.name ? P.coach.name : "ton coach";
  return screen("Dis à " + coach + " que c'est bon", null, [
    h("p", { text: "Il attend ton message pour " + (P.program ? "commencer à te suivre." : "t'envoyer ton programme.") + " Tout est écrit, tu n'as qu'à appuyer sur Envoyer dans WhatsApp." }),
    h("blockquote", { class: "bulle", text: announceText() })
  ], { noBack: true, large: true, scene: scene("annonce", ANIMS.repos, { classe: "basse" }), foot: [
    h("button", { class: "btn ghost", text: "Plus tard", onclick: () => { P.announceSkipped = true; save(); home(); } }),
    h("button", { class: "btn primary", text: "Prévenir sur WhatsApp", onclick: () => { attendre("annonce"); openWhatsApp(P.coach.phone, announceText()); } })
  ] });
};

/* ----- Pax : consentement ----- */

VIEWS.paxConsent = function () {
  const P = S.pax = S.pax || newPax();
  const d = { firstName: P.profile.firstName || "", birth: P.profile.birth || "", cgu: false, health: false, parentName: "", parentOk: false };
  const coche = k => h("input", { type: "checkbox", onchange: e => { d[k] = e.target.checked; } }), nomParent = input("text", "", v => { d.parentName = v; }), cParent = coche("parentOk"), cCgu = coche("cgu"), cSante = coche("health");
  const prenomI = input("text", d.firstName, v => { d.firstName = v; }, { autocomplete: "given-name" });
  const parentBox = h("div", { class: "parent hidden" }, [
    h("p", { class: "warn", text: "Tu as moins de 18 ans : un parent doit lire cette page avec toi et donner son accord." }),
    field("Nom du parent", nomParent),
    h("label", { class: "check" }, [cParent,
      h("span", { text: "Je suis son parent et j'accepte qu'il ou elle utilise l'app." })])
  ]);
  const birth = input("date", d.birth, v => { d.birth = v; const a = ageFrom(v); parentBox.classList.toggle("hidden", !(a !== null && a < 18)); }, { min: "1920-01-01", max: new Date().toISOString().slice(0, 10), autocomplete: "bday" });
  const deja = !!P.consent;
  return screen(deja ? "Ce qui change pour tes données" : "Avant de commencer", deja ? "Relis et donne ton accord pour continuer. Tes séances sont toujours là." : null, [
    field("Ton prénom", prenomI),
    field("Ta date de naissance", birth),
    parentBox,
    h("section", { class: "info" }, [
      h("h2", { text: "Ce que l'app fait de tes données" }),
      list([
        "Tes séances, tes mesures et tes douleurs sont enregistrées sur ce téléphone.",
        "L'app n'envoie jamais tes données toute seule. C'est toi qui envoies ton rapport à ton coach, sur WhatsApp.",
        "Ton coach garde tes rapports sur ses appareils. S'il active la sauvegarde en ligne, une copie est rangée chez GitHub (États-Unis), chiffrée avec une clé que lui seul possède.",
        "Ton programme peut arriver directement dans l'app. Il passe par GitHub, chiffré lui aussi : personne d'autre ne peut le lire.",
        "Tu peux récupérer toutes tes données ou tout effacer à tout moment, dans Plus."
      ]),
      h("p", { class: "warn", text: "Cette app ne remplace pas un avis médical. En cas de doute sur ta santé, vois un médecin avant de commencer." })
    ]),
    h("label", { class: "check" }, [cCgu,
      h("span", { text: "J'ai lu comment l'app utilise mes données et j'accepte de l'utiliser." })]),
    h("label", { class: "check" }, [cSante,
      h("span", { text: "J'accepte que l'app enregistre des données sur ma santé (douleurs, blessures, mesures, pouls), et que je puisse les envoyer à mon coach." })]),
    h("p", { class: "hint", text: "Sans cette deuxième case, l'app ne peut pas suivre tes séances ni ton test : elles contiennent ces informations." })
  ], { foot: [h("button", { class: "btn primary big", text: deja ? "Continuer" : "Commencer", onclick: () => {
    if (!d.firstName.trim()) return manque(prenomI, "Écris ton prénom.");
    const a = ageFrom(d.birth);
    if (a === null) return manque(birth, d.birth ? "Vérifie l'année de ta date de naissance." : "Indique ta date de naissance.");
    if (a < 18 && !d.parentName.trim()) return manque(nomParent, "Écris le nom de ton parent.");
    if (a < 18 && !d.parentOk) return manque(cParent, "Ton parent doit cocher cette case.");
    if (!d.cgu) return manque(cCgu, "Coche cette case pour continuer.");
    if (!d.health) return manque(cSante, "Coche aussi cette case : sans elle, l'app ne peut pas suivre tes séances.");
    S.role = "pax"; S.pax.profile = { firstName: d.firstName.trim().slice(0, 80), birth: d.birth };
    S.pax.consent = { date: new Date().toISOString(), cgu: true, health: true, version: CONSENT_VERSION, parent: a < 18 ? d.parentName.trim().slice(0, 80) : "" };
    save(); home();
  } })] });
};

/* ---------- Accueil ---------- */

const nomCoach = () => (S.pax.coach && S.pax.coach.name) || "ton coach";
const ONGLETS = [["paxHome", "Séance"], ["corps", "Corps"], ["progres", "Progrès"], ["plus", "Plus"]];
const PICTOS = { paxHome: "M5 4v16M10 4v16M15 4v16M3 15 20 8", corps: "M12 3a2.4 2.4 0 1 1 0 4.8A2.4 2.4 0 0 1 12 3M5 10.2l5-1h4l5 1M10 9.4V14l-1.6 7M14 9.4V14l1.6 7", progres: "M4 20V14M10 20V10M16 20V6M21 20H2", plus: "M4 7h16M4 12h16M4 17h16" };
function navBas(actif) {
  const P = S.pax, neuf = { plus: aEnvoyer() || mesureDue() };
  return h("nav", { class: "nav-bas", "aria-label": "Navigation" }, ONGLETS.map(([v, l]) => h("button", { class: v === actif ? "on" : "", "aria-current": v === actif ? "page" : undefined, onclick: () => { stack = []; go(v); } }, [
    svg("svg", { viewBox: "0 0 24 24", width: 24, height: 24, "aria-hidden": "true" }, [svg("path", { d: PICTOS[v], fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })]), h("span", { text: l }), neuf[v] && P ? h("i", { class: "pastille", "aria-label": "à faire" }) : null])));
}
function aEnvoyer() { const P = S.pax; return P.sessions.filter(s => !P.lastReportAt || s.date > P.lastReportAt).length + P.tests.filter(x => !P.lastReportAt || x.date > P.lastReportAt).length; }
function mesureDue() { const P = S.pax, lm = P.measures.reduce((a, m) => (!a || m.date > a.date ? m : a), null), d = lm ? daysSince(lm.date) : null; return !!P.program && P.sessions.length > 0 && (d === null || d >= 30); }
/* Où en est le pax dans son cycle, vu de son téléphone */
function monCycle() {
  const pr = S.pax.program; if (!pr) return null;
  const deb = pr.cycleStart || pr.issuedAt, nums = new Set(pr.sessions.map(s => s.num)).size, total = (pr.parSeances ? nums : pr.perWeek || nums) * (pr.cycleWeeks || 4);
  const faits = S.pax.sessions.filter(s => !deb || s.date >= deb).length, j = daysSince(deb);
  return { total, faits: Math.min(faits, total), nums, parSeances: !!pr.parSeances, groupe: pr.parSeances ? nums : pr.perWeek || nums, semaine: j === null ? 1 : Math.max(1, Math.min(pr.cycleWeeks, Math.floor(j / 7) + 1)), semaines: pr.cycleWeeks, fini: faits >= total };
}
VIEWS.paxHome = function () {
  const P = S.pax, prog = P.program, coach = P.coach && P.coach.name ? P.coach.name : "Ton coach", kids = [];
  if (P.nouveau) kids.push(blocNouveau(P, coach));
  if (isIOS() && !isInstalled()) kids.push(h("section", { class: "nouveau" }, [h("h2", { text: "Installe l'app pour garder tes séances" }), h("p", { text: "Safari peut effacer tes données si tu n'ouvres pas le site pendant 7 jours." }), h("button", { class: "btn ghost", text: "Voir comment", onclick: () => go("install") })]));
  const na = aEnvoyer(), dejaFait = P.sessions.length && daysSince(P.sessions[P.sessions.length - 1].date) === 0; if (na && !P.current) kids.push(h("section", { class: "nouveau" }, [h("h2", { text: aEnvoyerTexte() }), h("p", { text: "Sans elle, " + (P.coach && P.coach.name ? P.coach.name : "ton coach") + " ne peut pas régler la suite." }), h("button", { class: "btn " + (dejaFait || !prog ? "primary" : "ghost"), text: "Envoyer sur WhatsApp", onclick: () => sendReport() })]));
  if (P.testRequest || (!P.testRecu && !P.tests.length && !P.sessions.length && !P.current)) kids.push(h("section", { class: "bloc-test" }, [
    h("h2", { text: P.testRequest ? coach + " te demande le test" : "Commence par le test" }),
    h("p", { text: P.testRequest && P.testRequest.message ? P.testRequest.message : "Il sert à régler ton programme à ton niveau. Tu peux le faire en plusieurs fois." }),
    h("button", { class: prog ? "btn ghost" : "btn primary big", text: P.testDraft ? "Reprendre le test" : "Faire le test", onclick: () => go("test") })]));
  if (P.current) {
    const C = P.current, it = C.items[Math.max(0, Math.min(C.step, C.items.length - 1))];
    if (oubliee(C)) return screen("Séance " + C.num, "Commencée le " + shortDate(C.startedAt) + ", jamais enregistrée", kids.concat([
      h("p", { text: "Tu as noté " + C.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0) + " séries. Enregistre-les, ou reprends là où tu en étais." }),
      h("button", { class: "btn primary big", text: "Enregistrer ce que j'ai fait", onclick: () => { C.step = C.items.length; save(); go("session"); } }),
      h("button", { class: "btn ghost", text: "Reprendre la séance", onclick: () => { C.lastDoneAt = new Date().toISOString(); save(); go("session"); } }),
      h("button", { class: "link", text: "Effacer cette séance", onclick: () => confirmSheet("Effacer cette séance ?", "Les séries que tu avais notées seront perdues.", "Effacer", () => { P.current = null; save(); render(); }, true) })
    ]), { noBack: true, large: true, nav: "paxHome", scene: scene("accueil-cours", animDe(it.exId, it.name) || ANIMS.repos, { classe: "haute" }) });
    return screen("Séance " + C.num, "En cours, " + C.title.toLowerCase(), kids.concat([
      h("button", { class: "btn primary big", text: "Reprendre", onclick: () => go("session") }),
      h("button", { class: "link", text: "Abandonner cette séance", onclick: () => confirmSheet("Abandonner la séance ?", "Ce que tu as déjà noté dans cette séance sera effacé.", "Abandonner", () => { P.current = null; save(); render(); }, true) })
    ]), { noBack: true, large: true, nav: "paxHome", scene: scene("accueil-cours", animDe(it.exId, it.name) || ANIMS.repos, { classe: "haute" }) });
  }
  if (!prog) {
    return screen("Salut " + (P.profile.firstName || ""), P.tests.length ? "Test fait. " + coach + " prépare ton programme." : null, kids.concat([
      h("p", { text: P.boite ? "Ton programme arrivera ici tout seul dès que " + coach + " l'aura validé." : coach + " t'envoie un lien sur WhatsApp. Appuie dessus, ton programme s'installe ici." }),
      h("button", { class: "btn ghost", text: "J'ai reçu un lien", onclick: () => go("paste", { title: "Ouvrir un lien" }) }),
      P.coach ? null : h("button", { class: "link", text: "Essayer avec le programme type", onclick: () => importProgram(sampleProgram()) })
    ]), { noBack: true, large: true, nav: "paxHome", scene: scene("accueil-vide", ANIMS["squat-lent"], { classe: "haute", attaches: true }) });
  }
  const opts = prog.sessions.filter(s => s.num === P.nextNum), lieux = opts.map(s => s.lieu);
  const lieu = lieux.includes(P.lieu) ? P.lieu : (P.sessions.length && lieux.includes(P.sessions[P.sessions.length - 1].lieu) ? P.sessions[P.sessions.length - 1].lieu : lieux[0]);
  const s = opts.find(x => x.lieu === lieu) || prog.sessions[0], exs = paxEx(), items = s.items.filter(i => exs[i.exId]);
  const last = P.sessions[P.sessions.length - 1], ds = last ? daysSince(last.date) : null, cy = monCycle();
  const vus = items.filter(i => animDe(i.exId, exs[i.exId].name)), nom = h("button", { class: "scene-nom" });
  let k = 0;
  const sc = scene("accueil-" + s.num + s.lieu + prog.issuedAt, vus.length ? animDe(vus[0].exId, exs[vus[0].exId].name) : ANIMS.repos, { classe: kids.length ? "basse" : "haute", vue: kids.length ? { dy: .2, zoom: .74 } : {}, label: "Les exercices de ta prochaine séance", bas: [nom] });
  const montre = () => { if (!vus.length) return; const e = exs[vus[k].exId]; nom.textContent = e.name; nom.onclick = () => go("exercice", { id: e.id }); scenes.tete.vue.regle({ anim: animDe(e.id, e.name), t: 0, dyaw: 0 }); };
  montre(); if (vus.length > 1) timers.push(setInterval(() => { if (document.hidden) return; k = (k + 1) % vus.length; montre(); }, 6500));
  kids.push(
    lieux.length > 1 ? segment(lieux.map(l => [l, l === "salle" ? "À la salle" : "À la maison"]), lieu, v => { P.lieu = v; save(); render(); }, "Lieu") : null,
    isDeloadWeek() ? h("p", { class: "note", text: (cy.parSeances ? "Fin de cycle allégée" : "Semaine allégée") + " : une série de moins par exercice, effort 6 au plus." }) : null,
    ds !== null && ds <= 1 ? h("p", { class: "note", text: "Ta dernière séance est toute proche. Prends au moins un jour de repos entre deux séances." }) : null,
    h("button", { class: "btn big " + (dejaFait && na ? "ghost" : "primary"), text: "Commencer", onclick: () => go(santeAVoir() ? "santeAvant" : "forme", { num: s.num, lieu: s.lieu }) }),
    h("section", null, [h("h2", { text: cy.fini ? "Cycle terminé" : cy.parSeances ? "Ton cycle, à ton rythme" : "Ton cycle, semaine " + cy.semaine + " sur " + cy.semaines }),
      batons(cy.total, cy.faits, cy.groupe, { enCours: true, classe: "grands", label: cy.faits + " séances faites sur " + cy.total }),
      h("p", { class: "hint", text: cy.fini ? coach + " prépare la suite." : cy.faits + " séance" + (cy.faits > 1 ? "s" : "") + " sur " + cy.total + (last ? ". La dernière " + ilya(ds) + "." : ".") })]),
    h("section", null, [h("h2", { text: "Au programme" }), h("ul", { class: "liste-ex" }, items.map(i => ligneExercice(i, exs[i.exId])))])
  );
  return screen("Séance " + s.num, s.title, kids, { noBack: true, large: true, nav: "paxHome", scene: sc });
};
/* Une séance ouverte il y a plus de six heures n'est plus en cours : elle a été oubliée. */
const oubliee = C => !!C.lastDoneAt && Date.now() - new Date(C.lastDoneAt) > 6 * 3600000;
function aEnvoyerTexte() {
  const P = S.pax, s = P.sessions.filter(x => !P.lastReportAt || x.date > P.lastReportAt), n = s.length + P.tests.filter(x => !P.lastReportAt || x.date > P.lastReportAt).length;
  return n > 1 ? n + " choses pas encore envoyées" : s.length ? "Ta séance du " + shortDate(s[0].date) + " n'est pas partie" : "Ton test n'est pas parti";
}
/* Les deux questions de santé du test, posées aussi à celui qui s'entraîne sans avoir fait le test. */
function santeAVoir() { const P = S.pax, t = P.tests[P.tests.length - 1]; if (P.santeOk) return false; return t ? !!t.blocked : !P.testRecu && !P.sessions.length; }
VIEWS.santeAvant = function (params) {
  const P = S.pax, t = P.tests[P.tests.length - 1], qs = TEST_BLOCKS[0].tests[0].fields.filter(f => f.block), v = {}, champs = qs.map(f => testField(f, v, {}, () => {}));
  if ((t && t.blocked) || params.non) return screen("Pas d'entraînement pour l'instant", null, [
    h("p", { class: "danger-box", text: "Tu as répondu oui à une question sur le cœur, la tension ou un malaise à l'effort. Vois un médecin avant de t'entraîner." }),
    P.coach && P.coach.phone ? h("button", { class: "btn primary big", text: "Prévenir " + nomCoach(), onclick: () => openWhatsApp(P.coach.phone, "J'ai répondu oui à une question de santé avant ma séance, je vois un médecin avant de m'entraîner.") }) : null,
    h("button", { class: "link", text: "Mon médecin est d'accord", onclick: () => confirmSheet("Ton médecin est d'accord ?", "Confirme seulement si un médecin t'a dit que tu pouvais t'entraîner. Préviens aussi " + nomCoach() + ".", "Oui, il est d'accord", () => { P.santeOk = new Date().toISOString(); save(); go("forme", { num: params.num, lieu: params.lieu }, true); }) })
  ], { foot: [h("button", { class: "btn ghost", text: "Revenir", onclick: home })] });
  return screen("Deux questions d'abord", "Une seule fois, avant ta première séance", champs.concat([h("p", { class: "hint", text: "Réponds honnêtement. Tes réponses restent sur ton téléphone." })]), { foot: [h("button", { class: "btn primary big", text: "Continuer", onclick: () => {
    const i = qs.findIndex(f => v[f.id] === undefined); if (i >= 0) return manque(champs[i], "Réponds à cette question.");
    if (qs.some(f => v[f.id] === true)) return go("santeAvant", Object.assign({}, params, { non: true }), true);
    P.santeOk = new Date().toISOString(); save(); go("forme", { num: params.num, lieu: params.lieu }, true); } })] });
};
function ilya(j) { return j === 0 ? "aujourd'hui" : j === 1 ? "hier" : "il y a " + j + " jours"; }
function ligneExercice(i, ex, extra) {
  return h("li", null, h("button", { class: "ex", onclick: () => go("exercice", { id: ex.id }) }, [vignette(animDe(ex.id, ex.name)), h("span", { class: "ex-t" }, [h("strong", { text: ex.name }), h("span", { text: fmtTarget(i, ex) + (i.etalon ? ", dernière série étalon" : "") }), extra ? h("span", { class: "hint", text: extra }) : null])]));
}
function blocNouveau(P, coach) {
  const N = P.nouveau, reps = (P.reponses || []).filter(r => r.nouveau), exs = paxEx();
  return h("section", { class: "nouveau" }, [
    h("h2", { text: N.changements.length ? coach + " a mis à jour ton programme" : coach + " t'a écrit" }),
    N.message ? h("p", { text: N.message }) : null,
    ...reps.map(r => h("div", { class: "reponse" }, [r.exId && exs[r.exId] ? h("strong", { text: exs[r.exId].name }) : null, h("p", { text: r.texte }),
      r.exId && (exs[r.exId] || ANIMS[r.exId]) ? h("button", { class: "btn ghost small", text: "Voir le geste", onclick: () => go("exercice", { id: r.exId }) }) : null])),
    N.changements.length ? h("details", null, [h("summary", { text: N.changements.length + " changement" + (N.changements.length > 1 ? "s" : "") }), h("ul", { class: "list" }, N.changements.map(c => h("li", { text: "Séance " + c.num + " " + c.lieu + ". " + c.texte })))]) : null,
    h("button", { class: "btn ghost", text: "C'est vu", onclick: () => { P.nouveau = null; (P.reponses || []).forEach(r => { r.nouveau = false; }); save(); render(); } })
  ]);
}

/* ---------- Fiche d'un exercice ---------- */

const vueEx = { attaches: true, cote: "G", lent: false };
VIEWS.exercice = function (params) {
  const lib = Object.assign(typeof exMapAll === "function" ? exMapAll() : {}, S.pax ? paxEx() : {}), ex = lib[params.id];
  if (!ex) return screen("Exercice introuvable", null, []);
  const an = animDe(ex.id, ex.name), mus = musclesDe(ex), m = an && an.attache ? an.attache.m : mus[0] && mus[0][0], M = MUSCLES[m], L = ladderOf(ex.id);
  const rep = S.pax ? (S.pax.reponses || []).filter(r => r.exId === ex.id).slice(-3) : [];
  const sc = an ? scene("ex-" + ex.id, an, { classe: "haute", attaches: vueEx.attaches, cote: ex.side ? vueEx.cote : "G", bas: [
    h("div", { class: "outils-scene" }, [
      an.attache ? h("button", { class: "outil" + (vueEx.attaches ? " on" : ""), "aria-pressed": String(vueEx.attaches), text: "Attaches", onclick: () => { vueEx.attaches = !vueEx.attaches; render(); } }) : null,
      ex.side ? h("button", { class: "outil", text: vueEx.cote === "G" ? "Gauche" : "Droite", "aria-label": "Changer de côté", onclick: () => { vueEx.cote = vueEx.cote === "G" ? "D" : "G"; render(); } }) : null,
      h("button", { class: "outil" + (vueEx.lent ? " on" : ""), "aria-pressed": String(vueEx.lent), text: "Ralenti", onclick: () => { vueEx.lent = !vueEx.lent; scenes.tete.vue.vitesse = vueEx.lent ? .45 : 1; render(); } })])] }) : null;
  if (sc) scenes.tete.vue.vitesse = vueEx.lent ? .45 : 1;
  return screen(ex.name, ex.muscles || null, [
    M ? h("section", { class: "geste" }, [h("p", { class: "geste-p", text: M.geste }), h("p", { text: M.nom + ". Une attache : " + bas1(M.de) + ". L'autre : " + bas1(M.a) + ". Quand il travaille, il les rapproche ou les retient." })]) : null,
    ex.cues ? h("section", null, [h("h2", { text: "Comment faire" }), h("p", { text: ex.cues })]) : null,
    M ? h("section", null, [h("h2", { text: "Ce que tu dois sentir" }), h("p", { text: M.sentir })]) : null,
    ex.errors ? h("section", null, [h("h2", { text: "À éviter" }), h("p", { text: ex.errors })]) : null,
    ex.side ? h("p", { class: "note", text: ex.side + "." }) : null,
    rep.length ? h("section", null, [h("h2", { text: "Réponse de ton coach" }), ...rep.map(r => h("p", { class: "note", text: r.texte }))]) : null,
    L && L.list.length > 1 ? h("section", null, [h("h2", { text: "Sa place dans l'échelle" }), echelleVue(L, ex.id)]) : null,
    S.pax && S.pax.coach && S.pax.coach.phone ? h("button", { class: "btn ghost", text: "Poser une question sur cet exercice", onclick: () => openWhatsApp(S.pax.coach.phone, "Question sur " + ex.name + " : ") }) : null
  ], { scene: sc });
};
function bas1(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
function echelleVue(L, id) {
  const lib = exMapAll(), base = (typeof VARIANT_BASE !== "undefined" && VARIANT_BASE[id]) || id;
  return h("ol", { class: "echelle" }, L.list.slice().reverse().map(k => { const e = lib[k] || { name: k }, i = L.list.indexOf(k); return h("li", { class: k === base ? "ici" : i < L.idx ? "passe" : "" }, [h("span", { text: e.name }), k === base ? h("em", { text: "tu es ici" }) : null]); }));
}

/* ---------- Avant la séance ---------- */

const FORME = [["sommeil", "Ta nuit", ["Très mauvaise", "Mauvaise", "Correcte", "Bonne", "Très bonne"]], ["energie", "Ton énergie", ["À plat", "Basse", "Normale", "Bonne", "À fond"]], ["courbatures", "Tes courbatures", ["Aucune", "Légères", "Moyennes", "Fortes", "Très fortes"]]];
let formeJour = {};
VIEWS.forme = function (params) {
  const pr = S.pax.program, s = pr.sessions.find(x => x.num === params.num && x.lieu === params.lieu), f = formeJour, plein = FORME.every(([k]) => f[k]);
  const pts = plein ? f.sommeil + f.energie + (6 - f.courbatures) : null, bas = pts !== null && (pts <= 7 || f.sommeil === 1 || f.energie === 1 || f.courbatures === 5), deload = isDeloadWeek();
  const partir = allege => { startSession(s, plein ? Object.assign({}, f) : null, allege); formeJour = {}; };
  return screen("Comment tu te sens ?", "Séance " + s.num + ", " + s.title.toLowerCase(), FORME.map(([k, l, mots]) => h("section", { class: "forme" }, [h("h2", { text: l }), f[k] ? h("p", { class: "choisi", text: mots[f[k] - 1] }) : null,
    h("div", { class: "cinq", role: "radiogroup", "aria-label": l }, [1, 2, 3, 4, 5].map(v => h("button", { class: f[k] === v ? "on" : "", role: "radio", "aria-checked": f[k] === v ? "true" : "false", "aria-label": mots[v - 1], text: String(v), onclick: () => { f[k] = v; render(); } }))), h("p", { class: "bornes", "aria-hidden": "true" }, [h("span", { text: mots[0] }), h("span", { text: mots[4] })])])).concat([
    bas && !deload ? h("p", { class: "note", text: "Tu n'es pas au mieux. La version allégée enlève une série par exercice : tu gardes le geste, tu récupères mieux." }) : null
  ]), { foot: bas && !deload ? [h("button", { class: "btn ghost", text: "Séance normale", onclick: () => partir(false) }), h("button", { class: "btn primary", text: "Version allégée", onclick: () => partir(true) })]
    : [h("button", { class: "btn primary big", text: plein ? "C'est parti" : "Passer et commencer", onclick: () => partir(false) })] });
};

/* ---------- Séance ---------- */

function isDeloadWeek() {
  const pr = S.pax && S.pax.program;
  if (!pr || !pr.deload || !(pr.cycleStart || pr.issuedAt)) return false;
  if (pr.parSeances) { const c = monCycle(); return c.faits < c.total && c.faits >= c.total - c.nums; }
  const d = daysSince(pr.cycleStart || pr.issuedAt), w = pr.cycleWeeks || 4;
  return d !== null && d >= (w - 1) * 7 && d < w * 7;
}
function startSession(tpl, forme, allege) {
  const exs = paxEx(), light = isDeloadWeek() || allege;
  S.pax.current = {
    id: uid(), num: tpl.num, lieu: tpl.lieu, title: tpl.title, startedAt: new Date().toISOString(), step: -1, feeling: null, comment: "", pains: [], lastDoneAt: null, forme: forme || null, allege: !!light,
    warmup: S.pax.program.warmup.map(w => ({ label: w, done: false })),
    items: tpl.items.filter(i => exs[i.exId]).map(i => {
      const ex = exs[i.exId], sides = ex.side ? ["G", "D"] : [null], sets = [], nSets = light ? Math.max(1, i.sets - 1) : i.sets;
      for (let n = 1; n <= nSets; n++) sides.forEach(sd => sets.push({ n: n, side: sd, value: i.target, effort: null, clean: true, done: false }));
      return { exId: i.exId, name: ex.name, unit: ex.unit, sidesUsed: !!ex.side, target: i.target, plannedSets: nSets, etalon: !!i.etalon && !light && ex.unit === "reps", note: light ? ("Allégé : une série de moins, effort 6 au plus" + (i.note ? ". " + i.note : "")) : i.note, sets: sets };
    })
  };
  save(); stack = []; go("paxHome"); go("session");
}
VIEWS.session = function () {
  const C = S.pax.current;
  if (!C) { setTimeout(home, 0); return h("main"); }
  keepAwake(true);
  if (C.step === -1) return seanceEchauffement(C);
  if (C.step >= C.items.length) return seanceFin(C);
  return seanceExercice(C);
};
function barreSeance(C) { return h("div", { class: "fil", role: "img", "aria-label": "Exercice " + (C.step + 1) + " sur " + C.items.length }, C.items.map((it, i) => h("i", { class: i < C.step || it.sets.every(s => s.done) ? "ok" : i === C.step ? "ici" : "" }))); }
function seanceEchauffement(C) {
  const i = C.warmup.findIndex(w => !w.done), w = C.warmup[i];
  const fini = () => { C.step = 0; save(); render(); };
  if (!w) { setTimeout(fini, 0); return h("main"); }
  const an = animEchauffement(w.label), [nom, dose] = w.label.split(/\s*:\s*/);
  return screen(nom, "Échauffement, " + (i + 1) + " sur " + C.warmup.length, [h("p", { class: "geant", text: dose || "" }), h("button", { class: "link", text: "Passer l'échauffement", onclick: fini })],
    { large: true, scene: scene("ech-" + i, an || ANIMS["squat-lent"], { classe: "haute" }), foot: [i > 0 ? h("button", { class: "btn ghost", text: "Précédent", onclick: () => { C.warmup[i - 1].done = false; save(); render(); } }) : null, h("button", { class: "btn primary big", text: "Fait", onclick: () => { w.done = true; vibrate(20); save(); if (C.warmup.every(x => x.done)) fini(); else render(); } })] });
}
function derniereFois(exId) {
  const s = S.pax.sessions.slice().reverse().find(x => x.items.some(i => i.exId === exId)); if (!s) return null;
  const it = s.items.find(i => i.exId === exId), v = it.sets.filter(x => x.done && (!it.sidesUsed || x.side === "G")).map(x => x.value); return v.length ? { date: s.date, v, it } : null;
}
let annonce = "";
function seanceExercice(C) {
  const exs = paxEx(), it = C.items[C.step], ex = exs[it.exId] || {}, a = it.sets.findIndex(s => !s.done), s = it.sets[a], an = animDe(it.exId, it.name);
  const suivant = () => { C.step += 1; C.phase = "faire"; save(); render(); window.scrollTo(0, 0); }, u = it.unit === "s" ? "secondes" : it.unit === "m" ? "mètres" : "répétitions";
  const der = derniereFois(it.exId), dernSerie = s && it.etalon && s.n === it.plannedSets, cote = s && s.side === "D" ? "D" : "G";
  const sc = scene("seance-" + it.exId, an || ANIMS.repos, { classe: "seance", attaches: !!C.att, cote, bas: [
    h("div", { class: "outils-scene" }, [an && an.attache ? h("button", { class: "outil" + (C.att ? " on" : ""), "aria-pressed": String(!!C.att), text: "Attaches", onclick: () => { C.att = !C.att; save(); render(); } }) : null,
      h("button", { class: "outil", text: "Le geste", onclick: () => go("exercice", { id: it.exId }) }),
      h("button", { class: "outil signal", text: "J'ai mal", onclick: () => painSheet("Séance " + C.num + ", " + it.name, p => { C.pains.push(p.id); save(); }) })])] });
  const kids = [barreSeance(C)];
  if (!s) {
    kids.push(h("p", { class: "consigne", text: "Exercice terminé." }), recapSeries(C, it));
    return screen(it.name, "Exercice " + (C.step + 1) + " sur " + C.items.length, kids, { scene: sc, foot: [h("button", { class: "btn ghost", text: "Précédent", onclick: () => { C.step -= 1; save(); render(); } }), h("button", { class: "btn primary big", text: C.step === C.items.length - 1 ? "Terminer la séance" : "Suivant : " + C.items[C.step + 1].name, onclick: suivant })] });
  }
  const parole = it.name + ", série " + s.n + (s.side ? (s.side === "G" ? ", gauche" : ", droite") : "") + ". " + it.target + " " + u, cleA = C.id + it.exId + a;
  if (annonce !== cleA && C.phase !== "effort") { annonce = cleA; dire(parole); }
  const titreSerie = "Série " + s.n + " sur " + it.plannedSets + (s.side === "G" ? ", à gauche" : s.side === "D" ? ", à droite" : "");
  kids.push(h("div", { class: "serie-t" }, [h("p", { text: titreSerie }), batons(it.sets.length, a, it.sidesUsed ? 2 : 5, { enCours: true, label: a + " séries faites sur " + it.sets.length })]));
  if (C.phase === "effort") {
    kids.push(h("div", { class: "effort" }, [
      h("p", { class: "consigne", text: s.value + " " + u + ". C'était dur comment ?" }),
      h("label", { class: "check propre" }, [h("input", { type: "checkbox", checked: s.clean, onchange: e => { s.clean = e.target.checked; save(); } }), h("span", { text: "Forme propre sur toute la série" })]),
      h("div", { class: "dix", role: "group", "aria-label": "Effort de 0 à 10" }, Array.from({ length: 11 }, (_, v) => h("button", { class: "e" + v, text: String(v), "aria-label": "Effort " + v, onclick: () => {
        s.effort = v; s.done = true; C.lastDoneAt = new Date().toISOString(); C.phase = "faire"; vibrate(40); save(); render(); } }))),
      h("p", { class: "hint", text: "5 : moyen. 8 : encore une ou deux possibles. 10 : impossible d'en faire une de plus." }),
      h("button", { class: "link", text: "Corriger le nombre", onclick: () => { C.phase = "faire"; save(); render(); } })]));
    return screen(it.name, null, kids, { scene: sc, classe: "en-seance" });
  }
  // Le repos compte vers le haut, sans alarme
  if (C.lastDoneAt && s.side !== "D") {
    const r = h("p", { class: "repos", "aria-live": "off" }), upd = () => { const t = (Date.now() - new Date(C.lastDoneAt)) / 1000; r.textContent = t > 1800 ? "Reprends quand tu veux." : "Repos " + mmss(t) + ". Reprends quand ta respiration est calme."; };
    upd(); timers.push(setInterval(upd, 1000)); kids.push(r);
  }
  const tenu = it.unit === "s", noter = () => { C.phase = "effort"; vibrate(20); save(); render(); };
  kids.push(stepper(s.value, it.unit === "m" ? 50 : tenu ? 5 : 1, 0, v => { s.value = v; save(); }, tenu ? 3600 : it.unit === "m" ? 50000 : 999), h("p", { class: "unite", text: u + (ex.side ? " de ce côté" : "") }));
  if (dernSerie) kids.push(h("p", { class: "note", text: "Série étalon : continue tant que c'est propre, arrête quand il t'en reste une. Note le vrai chiffre, il sert à régler la suite." }));
  if (it.note) kids.push(h("p", { class: "note", text: it.note }));
  if (der) kids.push(h("p", { class: "hint", text: "La dernière fois (" + shortDate(der.date) + ") : " + der.v.join(", ") + (it.unit === "s" ? " s" : "") + (it.sidesUsed ? " par côté" : "") + "." }));
  if (ex.cues) kids.push(h("p", { class: "cue", text: ex.cues }));
  kids.push(h("div", { class: "row small" }, [
    it.unit === "reps" ? h("button", { class: "btn ghost", text: "Compter au toucher", onclick: () => compteur(it, s, noter) }) : tenu ? h("button", { class: "btn ghost", text: "Noter sans chrono", onclick: noter }) : null,
    h("button", { class: "btn ghost", text: "Remplacer", onclick: () => remplacer(C, it, ex) }),
    h("button", { class: "btn ghost", text: S.pax.voix ? "Couper la voix" : "Activer la voix", onclick: () => { S.pax.voix = !S.pax.voix; save(); if (S.pax.voix) dire(parole); render(); } })]));
  if (a > 0) kids.push(recapSeries(C, it));
  return screen(it.name, null, kids, { scene: sc, classe: "en-seance", foot: [
    h("button", { class: "btn ghost etroit", "aria-label": C.step === 0 ? "Retour à l'échauffement" : "Exercice précédent", text: C.step === 0 ? "Retour" : "Exo d'avant", onclick: () => { if (C.step === 0) C.warmup[C.warmup.length - 1] && (C.warmup[C.warmup.length - 1].done = false); C.step -= 1; save(); render(); } }),
    tenu ? h("button", { class: "btn primary big", text: "Lancer le chrono", onclick: () => tenue({ nom: it.name + (s.side === "G" ? ", à gauche" : s.side === "D" ? ", à droite" : ""), objectif: it.target, plafond: ex.plafond }, v => { s.value = v; noter(); }) })
      : h("button", { class: "btn primary big", text: "Série faite", onclick: noter }),
    h("button", { class: "btn ghost etroit", text: "Exo suivant", "aria-label": "Passer à l'exercice suivant", onclick: () => confirmSheet("Passer cet exercice ?", "Il reste " + it.sets.filter(x => !x.done).length + " série" + (it.sets.filter(x => !x.done).length > 1 ? "s" : "") + ". Ton coach verra qu'elles ne sont pas faites.", "Passer", suivant) })] });
}
function recapSeries(C, it) {
  return h("ul", { class: "recap" }, it.sets.filter(s => s.done).map(s => h("li", null, [h("span", { text: "Série " + s.n + (s.side === "G" ? " gauche" : s.side === "D" ? " droite" : "") }), h("strong", { text: s.value + (it.unit === "s" ? " s" : it.unit === "m" ? " m" : "") }), h("span", { text: (s.effort !== null ? "effort " + s.effort : "") + (s.clean ? "" : ", pas propre") }),
    h("button", { class: "link", text: "Corriger", onclick: () => { s.done = false; C.phase = "faire"; save(); render(); } })])));
}
/* Tout l'écran devient un bouton. Pour les pompes, pose le téléphone sous ton visage : le nez compte. */
function compteur(it, s, fin) {
  let n = 0; const out = h("output", { class: "cpt-n", text: "0" }), info = h("p", { text: "Appuie à chaque répétition. Objectif " + it.target + "." });
  const clore = () => { w.remove(); };
  const w = h("div", { class: "compteur", role: "dialog", "aria-modal": "true", "aria-label": "Compteur au toucher" }, [info, out, h("div", { class: "row" }, [
    h("button", { class: "btn ghost", text: "Annuler", onpointerdown: e => e.stopPropagation(), onclick: clore }), h("button", { class: "btn craie", text: "Terminé", onpointerdown: e => e.stopPropagation(), onclick: () => { if (n) s.value = n; save(); clore(); fin(); } })]),
    /pompe/i.test(it.name) ? h("p", { class: "petit", text: "Pour les pompes : téléphone au sol sous ton visage, ton nez compte." }) : null]);
  let dern = 0;
  w.addEventListener("pointerdown", e => { e.preventDefault(); if (e.timeStamp - dern < 250) return; dern = e.timeStamp; n++; out.textContent = String(n); out.classList.toggle("trois", n > 99); out.classList.toggle("atteint", n >= it.target); vibrate(n === it.target ? 200 : 25); if (S.pax.voix) dire(String(n)); });
  document.body.append(w);
}
/* Position tenue : trois temps pour se placer, puis le chrono monte en plein écran. On touche n'importe où quand on lâche. */
function tenue(o, fin) {
  let debut = Date.now() + 3000, bip = 4, atteint = false; const out = h("output", { class: "cpt-n", text: "3" }), info = h("p", { text: "Mets-toi en place." }), aide = h("p", { class: "petit", text: "Le chrono part tout seul. Touche l'écran pour partir tout de suite." });
  const clore = () => { clearInterval(t); w.remove(); }, sec = () => Math.floor((Date.now() - debut) / 1000);
  const arret = () => { let v = Math.max(0, Math.round((Date.now() - debut) / 1000)); if (o.plafond) v = Math.min(v, o.plafond); clore(); vibrate(120); if (S.pax.voix) dire(v + " secondes"); fin(v); };
  const tour = () => {
    if (!w.isConnected) return clearInterval(t);
    const s = sec();
    if (s < 0) { if (-s < bip) { bip = -s; out.textContent = String(bip); vibrate(30); if (S.pax.voix) dire(String(bip)); } return; }
    if (bip) { bip = 0; info.textContent = o.nom + (o.objectif ? ". Objectif " + o.objectif + " s" : ""); aide.textContent = "Touche n'importe où quand tu lâches."; vibrate(200); if (S.pax.voix) dire("C'est parti"); }
    out.textContent = String(s); out.classList.toggle("trois", s > 99);
    if (o.objectif && s >= o.objectif && !atteint) { atteint = true; out.classList.add("atteint"); vibrate(300); if (S.pax.voix) dire("Objectif atteint"); }
    if (o.plafond && s >= o.plafond) arret();
  };
  const w = h("div", { class: "compteur", role: "dialog", "aria-modal": "true", "aria-label": "Chrono" }, [info, out, aide, h("div", { class: "row" }, [h("button", { class: "btn ghost", text: "Annuler", onpointerdown: e => e.stopPropagation(), onclick: clore })])]);
  w.addEventListener("pointerdown", e => { e.preventDefault(); if (sec() < 0) { debut = Date.now(); tour(); } else if (Date.now() - debut > 900) arret(); });
  const t = setInterval(tour, 100); keepAwake(true); document.body.append(w);
}
/* Pas le matériel, ou la version est trop dure aujourd'hui : même famille, autre variante. */
function remplacer(C, it, ex) {
  const lib = Object.assign(exMapAll(), paxEx()), pris = new Set(C.items.map(x => x.exId)), L = ladderOf(it.exId), ids = new Set();
  if (L) L.list.forEach(k => ids.add(k)); variantFamily(it.exId).forEach(k => ids.add(k));
  const choix = [...ids].map(k => lib[k]).filter(e => e && e.id !== it.exId && !pris.has(e.id) && e.unit === it.unit);
  if (!choix.length) return toast("Pas de variante pour cet exercice. Demande à ton coach.");
  const w = sheet("Remplacer " + it.name, [h("p", { text: "Pour cette séance seulement. Ton coach verra le changement." }), h("ul", { class: "liste-ex" }, choix.map(e => h("li", null, h("button", { class: "ex", onclick: () => {
    if (it.sets.some(s => s.done)) { w.remove(); return toast("Des séries sont déjà faites : termine ou corrige-les d'abord."); }
    if (!exs2(e.id)) S.pax.program.exercises.push(cleanExercise(e));
    const sides = e.side ? ["G", "D"] : [null]; Object.assign(it, { exId: e.id, name: e.name, unit: e.unit, sidesUsed: !!e.side, note: "Remplace " + ex.name, etalon: false, sets: [] });
    for (let n = 1; n <= it.plannedSets; n++) sides.forEach(sd => it.sets.push({ n, side: sd, value: it.target, effort: null, clean: true, done: false }));
    save(); w.remove(); render(); } }, [vignette(animDe(e.id, e.name)), h("span", { class: "ex-t" }, [h("strong", { text: e.name }), h("span", { text: e.lieu === "les deux" ? "maison ou salle" : e.lieu })])]))))], [h("button", { class: "btn ghost", text: "Annuler", onclick: () => w.remove() })]);
}
function exs2(id) { return S.pax.program.exercises.some(e => e.id === id); }
function seanceFin(C) {
  const faites = C.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0), reste = C.items.map((i, k) => ({ i, k, n: i.sets.filter(s => !s.done).length })).filter(x => x.n);
  const allerA = k => { C.step = k; C.phase = "faire"; save(); render(); window.scrollTo(0, 0); };
  if (!faites) return screen("Rien de noté", "Aucune série n'est cochée dans cette séance.", [
    h("p", { text: "Si tu as fait les exercices, reviens les noter. Sinon, efface la séance : la même te sera proposée la prochaine fois." })
  ], { noBack: true, large: true, foot: [h("button", { class: "btn ghost", text: "Effacer", onclick: () => { S.pax.current = null; keepAwake(false); save(); home(); } }), h("button", { class: "btn primary", text: "Revenir à la séance", onclick: () => allerA(0) })] });
  const note = h("div", { class: "effort-q" }, [chips(0, 10, C.feeling, v => { C.feeling = v; save(); }, "Ressenti")]);
  return screen("Dernière chose", "Séance " + C.num + ", " + C.title.toLowerCase(), [
    reste.length ? h("section", { class: "nouveau" }, [h("h2", { text: "Il manque des séries" }), h("p", { text: "Tu les as faites ? Touche l'exercice pour les noter. Sinon, enregistre comme ça." }),
      h("div", { class: "puces" }, reste.map(x => h("button", { text: x.i.name + " : " + x.n, onclick: () => allerA(x.k) })))]) : null,
    h("section", null, [h("h2", { text: "Dans l'ensemble, c'était dur comment ?" }), note, h("p", { class: "hint", text: "0 : très facile. 10 : impossible." })]),
    field("Un mot pour ton coach", area(C.comment, v => { C.comment = v.slice(0, 1000); save(); }, 4), "Un doute sur un geste, une gêne, un manque de temps : écris-le, il adapte.")
  ], { noBack: true, large: true, foot: [
    h("button", { class: "btn ghost", text: "Revenir", onclick: () => { C.step -= 1; save(); render(); } }),
    h("button", { class: "btn primary", text: "Enregistrer la séance", onclick: () => {
      if (C.feeling === null) return manque(note, "Choisis un chiffre entre 0 et 10.");
      const rec = { id: C.id, date: oubliee(C) ? C.lastDoneAt : new Date().toISOString(), num: C.num, lieu: C.lieu, title: C.title, feeling: C.feeling, comment: C.comment, forme: C.forme || null, allege: !!C.allege,
        items: C.items.map(i => ({ exId: i.exId, name: i.name, unit: i.unit, sidesUsed: i.sidesUsed, target: i.target, plannedSets: i.plannedSets, etalon: !!i.etalon, sets: i.sets.map(s => ({ side: s.side, value: s.value, effort: s.effort, clean: s.clean, done: s.done })) })) };
      S.pax.sessions.push(rec);
      const nums = Array.from(new Set(S.pax.program.sessions.map(s => s.num))).sort((a, b) => a - b);
      S.pax.nextNum = nums[(nums.indexOf(C.num) + 1) % nums.length];
      S.pax.current = null; save(); keepAwake(false);
      stack = []; go("sent", { title: "Séance " + rec.num + " faite", rec, message: "Séance " + rec.num + " (" + rec.lieu + ") faite" + (rec.feeling !== null ? ", ressenti " + rec.feeling + "/10" : "") + "." });
    } })
  ] });
}
function totalReps(rec) { return rec.items.reduce((a, i) => a + (i.unit === "reps" ? i.sets.reduce((b, s) => b + (s.done ? s.value : 0), 0) : 0), 0); }
function resumeSeance(rec) {
  const c = chargeSeances([rec], paxEx()), top = Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 3).map(k => MUSCLES[k].nom.toLowerCase()), n = rec.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0);
  return h("section", null, [batons(n, n, 5, { classe: "grands", label: n + " séries" }), h("p", { class: "lead", text: n + " séries, " + totalReps(rec) + " répétitions." }), top.length ? h("p", { text: "Ce qui a le plus travaillé : " + top.join(", ") + "." }) : null]);
}
/* Image à partager : aucune donnée de santé, seulement la séance */
async function imageSeance(rec) {
  try {
    await Fig.pret(); const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    x.fillStyle = "#0d4746"; x.fillRect(0, 0, W, H);
    const f = h("canvas", { class: "hors" }); document.body.append(f); await Fig.vignette(f, Object.assign({}, ANIMS.repos, { sol: false }), { charge: echelleCharge(chargeSeances([rec], paxEx())), net: 1 });
    x.drawImage(f, W - 640, 150, 620, 1085); const g = h("canvas", { class: "hors" }); document.body.append(g); f.remove(); g.remove();
    x.fillStyle = "#ffffff"; x.font = "700 150px Verdana, 'Nafuu Sans', sans-serif"; x.fillText("Séance", 70, 260); x.fillText(String(rec.num), 70, 430);
    x.font = "400 40px Verdana, 'Nafuu Sans', sans-serif"; x.fillText(rec.title, 74, 510);
    x.font = "700 84px Verdana, 'Nafuu Sans', sans-serif"; x.fillText(String(totalReps(rec)), 70, 960); x.font = "400 38px Verdana, 'Nafuu Sans', sans-serif"; x.fillText("répétitions", 74, 1014);
    const n = rec.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0); x.strokeStyle = "#ffffff"; x.lineWidth = 7; x.lineCap = "round";
    for (let i = 0; i < Math.min(n, 40); i++) { const X = 76 + (i % 20) * 21 + Math.floor((i % 20) / 5) * 14, Y = 1100 + Math.floor(i / 20) * 90; x.beginPath(); x.moveTo(X + (i % 3) * 2, Y); x.lineTo(X - (i % 2) * 3, Y + 62); x.stroke(); }
    x.font = "400 30px Verdana, 'Nafuu Sans', sans-serif"; x.fillStyle = "#a9cfca"; x.fillText("Nafuu Health", 74, 1310);
    const b = await new Promise(r => c.toBlob(r, "image/png")), file = new File([b], "seance-" + rec.num + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {}); else download(b, file.name, "Image enregistrée.");
  } catch (e) { toast("Image impossible sur cet appareil."); }
}

/* ---------- Douleur : on touche le corps ---------- */

function painSheet(context, onSaved) {
  const d = { zone: "", intensity: null, comment: "" };
  const zoneSel = h("select", { onchange: e => choisir(e.target.value) }, [h("option", { value: "", text: "Choisis la zone" })].concat(PAIN_ZONES.map(z => h("option", { value: z, text: z }))));
  const alertBox = h("p", { class: "danger-box hidden", text: "Douleur dans la poitrine : arrête la séance tout de suite. Si elle ne passe pas, ou si tu es essoufflé, en sueur ou que la douleur part dans le bras ou la mâchoire, appelle le 15." });
  const choisir = z => { d.zone = z; zoneSel.value = z; alertBox.classList.toggle("hidden", z !== "Poitrine"); };
  const force = h("div", { class: "effort-q" }, [h("p", { class: "lab", text: "Intensité de 0 à 10" }), chips(0, 10, null, v => { d.intensity = v; }, "Intensité")]);
  const cv = h("canvas", { class: "figure" }), corps = h("div", { class: "scene douleur" }, [cv, h("div", { class: "scene-bas" }, h("div", { class: "outils-scene" }, [h("button", { class: "outil", text: "Voir de dos", onclick: e => { const dos = e.target.textContent === "Voir de dos"; e.target.textContent = dos ? "Voir de face" : "Voir de dos"; vue.regle({ dyaw: dos ? 180 : 0 }); } })]))]);
  const wrap = h("div", { class: "sheet-wrap" }, [h("div", { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": "Signaler une douleur" }, [
    h("h2", { text: "Où as-tu mal ?" }), h("p", { class: "hint", text: "Touche l'endroit sur le corps, ou choisis dans la liste." }), corps, field("Zone", zoneSel), alertBox,
    force,
    field("Ce que tu ressens", area("", v => { d.comment = v.slice(0, 600); }, 2)),
    h("p", { class: "hint", text: "Si ça fait mal, arrête l'exercice. Ton coach verra cette douleur dans ton rapport." }),
    h("div", { class: "row" }, [h("button", { class: "btn ghost", text: "Annuler", onclick: () => wrap.remove() }),
      h("button", { class: "btn primary", text: "Enregistrer", onclick: () => {
        if (!d.zone) return manque(zoneSel, "Touche l'endroit qui fait mal, ou choisis-le dans la liste.");
        if (d.intensity === null) return manque(force, "À combien tu as mal, de 0 à 10 ?");
        const p = { id: uid(), date: new Date().toISOString(), zone: d.zone, intensity: d.intensity, context: context, comment: d.comment };
        S.pax.pains.push(p); save(); wrap.remove(); toast("Douleur enregistrée."); if (onSaved) onSaved(p); } })])
  ])]);
  document.body.append(wrap);
  const vue = Fig.montre(cv, Object.assign({}, ANIMS.repos, { cam: [0, 4], muscles: [] }), { surTouche: r => { choisir(Fig.zone(r)); vue.regle({ charge: r.muscle ? { [r.muscle]: .9 } : {} }); vibrate(20); } });
}

/* ---------- Corps : l'atlas ---------- */

const atlas = { muscle: 0, mode: "decouvrir" };
VIEWS.corps = function () {
  const P = S.pax, exs = paxEx(), M = MUSCLES[atlas.muscle], charge = chargeSeances(P.sessions, Object.assign(exMapAll(), exs), 28), travail = atlas.mode === "travail";
  const v = scene("atlas", ANIMS.repos, { classe: "atlas", label: "Corps à explorer", vue: { libre: true, cote: "G" }, bas: [h("div", { class: "outils-scene" }, [h("button", { class: "outil", text: "Tourner", onclick: () => { const w = scenes.tete.vue; w.regle({ dyaw: w.dyaw + 180 }); } })])] });
  const vue = scenes.tete.vue; vue.surTouche = r => { if (r.muscle && MUSCLES[r.muscle]) { atlas.muscle = r.muscle; vibrate(15); render(); } };
  vue.regle({ charge: travail ? echelleCharge(charge) : (M ? { [atlas.muscle]: 1 } : {}), focus: M ? atlas.muscle : 0 });
  const uses = P.program ? Array.from(new Map(P.program.sessions.flatMap(s => s.items.map(i => [i.exId, i]))).values()).filter(i => exs[i.exId] && musclesDe(exs[i.exId]).some(([m, x]) => m === atlas.muscle && x >= .6)) : [];
  const liste = Object.keys(charge).sort((a, b) => charge[b] - charge[a]).slice(0, 8), max = Math.max(1, ...Object.values(charge));
  return screen(M ? M.nom : "Ton corps", M ? null : "Touche un muscle pour savoir ce qu'il fait.", [
    segment([["decouvrir", "Découvrir"], ["travail", "Mon travail"]], atlas.mode, x => { atlas.mode = x; render(); }, "Affichage"),
    M ? h("section", { class: "geste" }, [h("p", { class: "geste-p", text: M.geste }), h("dl", { class: "kv" }, [h("dt", { text: "Une attache" }), h("dd", { text: M.de }), h("dt", { text: "L'autre" }), h("dd", { text: M.a }), h("dt", { text: "À sentir" }), h("dd", { text: M.sentir })])]) : null,
    M && uses.length ? h("section", null, [h("h2", { text: "Dans ton programme" }), h("ul", { class: "liste-ex" }, uses.map(i => ligneExercice(i, exs[i.exId])))]) : null,
    travail ? h("section", null, [h("h2", { text: "Séries par muscle, 28 derniers jours" }), liste.length ? barres(liste.map(k => [MUSCLES[k].nom, charge[k], max])) : h("p", { class: "hint", text: "Fais une séance : les muscles qui ont travaillé s'allument ici." })]) : null,
    !M && !travail ? h("p", { text: "Un muscle ne sait faire qu'une chose : rapprocher ses deux attaches. Quand tu sais où elles sont, tu comprends le geste." }) : null,
    h("details", null, [h("summary", { text: "Tous les muscles" }), h("ul", { class: "puces" }, Object.keys(MUSCLES).map(k => h("li", null, h("button", { class: Number(k) === atlas.muscle ? "on" : "", text: MUSCLES[k].nom, onclick: () => { atlas.muscle = Number(k); render(); window.scrollTo(0, 0); } }))))])
  ], { noBack: true, large: true, nav: "corps", scene: v });
};
function barres(rows, unite) {
  return h("ul", { class: "barres" }, rows.map(([l, v, max]) => { const f = h("i"); f.style.width = Math.max(2, Math.round(v / max * 100)) + "%"; return h("li", null, [h("span", { text: l }), h("b", { text: String(Math.round(v)) + (unite || "") }), h("span", { class: "rail" }, f)]); }));
}

/* ---------- Progrès ---------- */

function courbe(pts, label) {
  if (pts.length < 2) return null; const W = 120, H = 34, xs = pts.map((_, i) => 4 + i / (pts.length - 1) * (W - 8)), lo = Math.min(...pts), hi = Math.max(...pts), y = v => hi === lo ? H / 2 : H - 5 - (v - lo) / (hi - lo) * (H - 10);
  return svg("svg", { viewBox: "0 0 " + W + " " + H, class: "courbe", role: "img", "aria-label": label }, [svg("polyline", { points: pts.map((v, i) => xs[i].toFixed(1) + "," + y(v).toFixed(1)).join(" "), class: "l" }), svg("circle", { cx: xs[xs.length - 1], cy: y(pts[pts.length - 1]), r: 3.6, class: "p" })]);
}
function serieExercices(sessions) {
  const by = {}; sessions.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).forEach(s => s.items.forEach(i => { const d = i.sets.filter(x => x.done && x.value > 0); if (!d.length) return; const n = i.sidesUsed ? 2 : 1;
    (by[i.exId] = by[i.exId] || { id: i.exId, name: i.name, unit: i.unit, pts: [], tot: [] }); by[i.exId].pts.push(Math.max(...d.map(x => x.value))); by[i.exId].tot.push(Math.round(d.reduce((a, x) => a + x.value, 0) / n)); }));
  return Object.values(by).sort((a, b) => b.pts.length - a.pts.length);
}
VIEWS.progres = function () {
  const P = S.pax, exs = Object.assign(exMapAll(), paxEx()), ser = serieExercices(P.sessions), reps = P.sessions.reduce((a, s) => a + totalReps(s), 0);
  const fam = []; if (P.program) P.program.sessions.forEach(s => s.items.forEach(i => { const L = ladderOf(i.exId); if (!L || L.list.length < 3) return; const f = fam.find(x => x.L.key === L.key); if (!f) fam.push({ L, id: i.exId }); else if (L.idx > f.L.idx) { f.L = L; f.id = i.exId; } }));
  const t = P.tests.filter(x => !x.blocked), der = t[t.length - 1];
  return screen("Progrès", P.sessions.length ? P.sessions.length + " séance" + (P.sessions.length > 1 ? "s" : "") + ", " + reps.toLocaleString("fr-FR") + " répétitions" : null, [
    !P.sessions.length ? h("p", { text: "Tes courbes et tes échelles se remplissent dès ta première séance." }) : batons(P.sessions.length, P.sessions.length, 5, { classe: "grands", label: P.sessions.length + " séances" }),
    fam.length ? h("section", null, [h("h2", { text: "Tes échelles" }), h("p", { class: "hint", text: "Chaque famille monte d'un niveau quand le geste est propre et que ton coach valide." }), ...fam.map(f => { const base = VARIANT_BASE[f.id] || f.id, k = f.L.list.indexOf(base), nx = exs[f.L.list[k + 1]];
      return h("button", { class: "marches", onclick: () => go("exercice", { id: f.id }) }, [h("strong", { text: exs[f.id].name }), h("span", { class: "crans", role: "img", "aria-label": "Niveau " + (k + 1) + " sur " + f.L.list.length }, f.L.list.map((_, i) => h("i", { class: i <= k ? "ok" : "" }))), h("span", { class: "hint", text: nx ? "Après : " + nx.name : "Dernier niveau" })]); })]) : null,
    ser.length ? h("section", null, [h("h2", { text: "Exercice par exercice" }), h("ul", { class: "lignes-prog" }, ser.slice(0, 20).map(e => h("li", null, h("button", { onclick: () => go("exercice", { id: e.id }) }, [h("span", { class: "lp-n", text: e.name }), courbe(e.tot, "Total par séance : " + e.tot.join(", ")) || h("span", { class: "hint", text: "1 séance" }), h("span", { class: "lp-v" }, [h("b", { text: String(e.tot[e.tot.length - 1]) }), h("span", { text: (e.unit === "s" ? "s" : e.unit === "m" ? "m" : "rép.") + (e.tot.length > 1 && e.tot[e.tot.length - 1] !== e.tot[0] ? ", " + (e.tot[e.tot.length - 1] > e.tot[0] ? "+" : "") + (e.tot[e.tot.length - 1] - e.tot[0]) : "") })])]))))]) : null,
    h("nav", { class: "menu" }, [
      navRow("Mes séances", P.sessions.length ? P.sessions.length + " faites, série par série" : "Aucune pour l'instant", () => go("history")),
      navRow("Test de départ", P.testDraft ? "En cours, reprends où tu en étais" : der ? "Fait le " + frDate(der.date) + ". Refais-le 6 à 8 semaines après." : "Pas encore fait dans l'app", () => go("test")),
      navRow("Mesures", "Poids, tour de taille, pouls", () => go("measures"), mesureDue() ? "!" : null)])
  ], { noBack: true, large: true, nav: "progres" });
};
VIEWS.history = function () {
  const P = S.pax, exs = Object.assign(exMapAll(), paxEx());
  const items = P.sessions.slice().reverse().map(s => navRow("Séance " + s.num + ", " + s.lieu, frDate(s.date) + ". " + totalReps(s) + " répétitions" + (s.feeling !== null ? ", ressenti " + s.feeling + "/10" : ""), () => go("sessionDetail", { id: s.id, who: "pax" }), null, vignette(ANIMS.repos, echelleCharge(chargeSeances([s], exs)))));
  return screen("Mes séances", null, items.length ? [h("nav", { class: "menu" }, items)] : [h("p", { text: "Aucune séance pour l'instant. Ta première apparaîtra ici." })]);
};

/* ---------- Plus ---------- */

VIEWS.plus = function () {
  const P = S.pax, n = aEnvoyer(), coach = P.coach && P.coach.name ? P.coach.name : "mon coach", android = !isIOS() && "Notification" in window;
  const bascule = (l, sub, on, f) => h("button", { class: "nav-row", role: "switch", "aria-checked": on ? "true" : "false", onclick: f }, [h("span", { class: "nr-main" }, [h("span", { class: "nr-label", text: l }), h("span", { class: "nr-sub", text: sub })]), h("span", { class: "inter" + (on ? " on" : "") })]);
  return screen("Plus", P.coach && P.coach.name ? "Ton coach : " + P.coach.name : null, [
    n ? h("section", { class: "nouveau" }, [h("h2", { text: n + " nouveauté" + (n > 1 ? "s" : "") + " à envoyer" }), h("button", { class: "btn primary", text: "Envoyer à " + coach, onclick: () => sendReport() })]) : null,
    h("nav", { class: "menu" }, [
      navRow("Envoyer mon rapport", P.lastReportAt ? "Dernier envoi le " + frDate(P.lastReportAt) : "Séances, tests, mesures et douleurs", () => go("report")),
      P.coach && P.coach.phone ? navRow("Écrire à " + coach, "Ouvre WhatsApp", () => openWhatsApp(P.coach.phone, "")) : null,
      navRow("J'ai reçu un lien", P.boite ? "Ton programme arrive déjà tout seul" : "Si le lien de ton coach ne s'est pas ouvert ici", () => go("paste", { title: "Ouvrir un lien" })),
      P.boite ? navRow("Vérifier si mon programme a changé", P.directLe ? "Dernière mise à jour reçue le " + frDate(P.directLe) : "Relève la boîte maintenant", () => releverBoite(true).then(ok => { if (!ok) toast("Rien de nouveau pour l'instant."); })) : null,
      P.coach && P.coach.phone && !P.announcedAt ? navRow("Prévenir mon coach que je suis prêt", "Un message WhatsApp en un appui", () => go("announce")) : null,
      navRow("Signaler une douleur", "Hors séance", () => painSheet("Hors séance")),
      bascule("Voix pendant la séance", "Annonce la série et compte avec toi", !!P.voix, () => { P.voix = !P.voix; save(); if (P.voix) dire("Voix activée."); render(); }),
      P.boite && android ? bascule("Me prévenir quand mon programme change", "App installée, sur Android", !!P.alertes, async () => { if (!P.alertes && (await Notification.requestPermission()) !== "granted") return toast("Autorise les notifications dans les réglages du téléphone."); P.alertes = !P.alertes; save(); veilleBoite(); render(); }) : null,
      installRow()]),
    h("section", null, [h("h2", { text: "Mes données" }),
      h("p", { class: "hint", text: "Prénom : " + P.profile.firstName + ". Accord donné le " + frDate(P.consent && P.consent.date) + (P.consent && P.consent.parent ? ", avec l'accord de " + P.consent.parent : "") + "." }),
      h("nav", { class: "menu" }, [
        navRow("Récupérer toutes mes données", "Un fichier à garder en lieu sûr, qui sert aussi de sauvegarde", () => shareFile("sauvegarde-nafuu-health-" + new Date().toISOString().slice(0, 10) + ".json", { type: "nafuu-sauvegarde", v: 1, date: new Date().toISOString(), data: S })),
        navRow("Mes séances en tableau", "Fichier CSV, lisible dans Excel", exportCsv),
        navRow("Restaurer une sauvegarde", null, () => pickFile()),
        navRow("Retirer mon accord et tout effacer", "Efface toutes tes données de ce téléphone", () => confirmSheet("Tout effacer ?", "Toutes tes séances, tests, mesures et douleurs seront supprimés de ce téléphone, sans retour possible. Ce qui a déjà été envoyé à ton coach reste chez lui : demande-lui de l'effacer.", "Tout effacer", wipe, true))])]),
    h("p", { class: "hint", text: "Cette app ne remplace pas un avis médical. En cas de doute, vois un médecin." })
  ], { noBack: true, large: true, nav: "plus" });
};
function exportCsv() {
  const q = v => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }, L = [["date", "seance", "lieu", "exercice", "serie", "cote", "prevu", "fait", "unite", "effort", "propre"].join(";")];
  S.pax.sessions.forEach(s => s.items.forEach(i => { let g = 0, d = 0, n = 0; i.sets.forEach(x => { const k = x.side === "G" ? ++g : x.side === "D" ? ++d : ++n; L.push([s.date.slice(0, 10), s.num, s.lieu, i.name, k, x.side || "", i.target, x.done ? x.value : 0, i.unit, x.effort ?? "", x.clean ? "oui" : "non"].map(q).join(";")); }); }));
  download(new Blob(["\ufeff" + L.join("\r\n")], { type: "text/csv" }), "seances-nafuu-health.csv", "Tableau enregistré dans tes téléchargements.");
}

/* ----- Pax : test de départ ----- */

const TEST_ANIM = { sante: "-", mesures: "-", echauffement: "jumping-jacks", squats: "squats", fin: "-", course: "course-200", "assis-debout": "assis-debout-1j" };
function flatTests() {
  const out = [];
  TEST_BLOCKS.forEach(b => b.tests.forEach((t, i) => out.push({ block: b, test: t, first: i === 0 })));
  return out;
}
VIEWS.test = function () {
  const P = S.pax;
  if (!P.testDraft) {
    return screen("Test de départ", "Ton point de départ", [
      h("p", { text: "Ce test sert de point de départ. Tu le refais dans 6 à 8 semaines, à la même heure, dans le même ordre, pour mesurer tes progrès." }),
      h("h2", { text: "Les règles" }),
      h("ol", { class: "steps" }, [
        h("li", { text: "Va au bout. Continue tant que la répétition est propre. Arrête quand tu ne peux plus en faire une propre, ou au plafond." }),
        h("li", { text: "Si tu t'arrêtes avec un effort sous 8 sur 10, ce n'était pas ton maximum." }),
        h("li", { text: "Douleur dans une articulation ou dans la poitrine, vertige : tu arrêtes tout de suite." }),
        h("li", { text: "Repos entre deux tests : reprends quand ta respiration est redevenue calme." }),
        h("li", { text: "Gauche ou droite : c'est toujours le côté qui travaille. C'est précisé à chaque test." })
      ]),
      h("h2", { text: "Matériel" }),
      list(["Un mètre ruban", "Une chaise solide, une marche d'escalier, un mur libre", "Pour le bloc barre : une barre de traction (parc, salle, barre de porte). Sans barre, tu passes ce bloc."])
    ], { foot: [h("button", { class: "btn primary big", text: "Commencer le test", onclick: () => { P.testDraft = { id: uid(), startedAt: new Date().toISOString(), idx: 0, values: {}, skipped: [] }; save(); render(); } })] });
  }
  const D = P.testDraft, all = flatTests(), champs = {}; keepAwake(true);
  if (D.blocked) return testBlocked();
  if (D.idx >= all.length) return testEnd();
  const cur = all[D.idx], t = cur.test, vals = D.values[t.id] = D.values[t.id] || {};
  const kids = [];
  if (t.plafond) kids.push(h("p", { class: "note", text: "Plafond : " + t.plafond + (t.fields[0].type === "chrono" ? " secondes" : " répétitions") }));
  kids.push(h("ol", { class: "steps" }, t.steps.map(s => h("li", { text: s }))));
  if (t.id !== "sante" && t.id !== "mesures" && t.id !== "fin") kids.push(h("button", { class: "btn signal", text: "Stop, j'ai mal", onclick: () => painSheet("Test de départ, " + t.name) }));
  const blocs = t.fields.map(f => testField(f, vals, champs, t)); kids.push(...blocs);
  const avance = () => { D.idx += 1; save(); render(); };
  if (t.effort) {
    const warn = h("p", { class: "warn hidden", text: "Ce n'était pas ton maximum. Reprends quand ta respiration est calme et recommence." });
    kids.push(h("p", { class: "lab", text: "Effort à l'arrêt, de 0 à 10" }),
      chips(0, 10, vals.effort === undefined ? null : vals.effort, v => { vals.effort = v; save(); warn.classList.toggle("hidden", v >= 8); }, "Effort"), warn,
      h("p", { class: "lab", text: "Ce qui t'a arrêté" }),
      h("div", { class: "chips" }, ["Forme", "Douleur", "Souffle", "Plafond"].map(a => h("button", { class: "chip wide" + (vals.arret === a ? " on" : ""), text: a, onclick: (e) => {
        vals.arret = a; save(); e.target.parentNode.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === e.target));
        if (a === "Douleur") painSheet("Test de départ, " + t.name);
      } }))));
  }
  if (cur.block.optional && cur.first) kids.unshift(h("button", { class: "btn ghost", text: "Pas de barre : passer ce bloc", onclick: () => {
    D.skipped.push(cur.block.id); const n = cur.block.tests.length; D.idx += n; save(); render();
  } }));
  const an = animDe(TEST_ANIM[t.id] || t.id);
  return screen(t.name, cur.block.name + ", test " + (D.idx + 1) + " sur " + all.length, kids, { scene: an ? scene("test-" + t.id, an, { classe: "basse" }) : null, foot: [
    h("button", { class: "btn ghost", text: "Précédent", onclick: () => { if (D.idx > 0) { D.idx -= 1; while (D.idx > 0 && D.skipped.includes(all[D.idx].block.id)) D.idx -= 1; save(); render(); } else back(); } }),
    h("button", { class: "btn primary", text: "Suivant", onclick: () => {
      const oubli = t.fields.findIndex(f => f.block && vals[f.id] === undefined); if (oubli >= 0) return manque(blocs[oubli], "Réponds à cette question avant de continuer.");
      if (t.id === "sante" && (vals.coeur === true || vals.malaise === true)) { D.blocked = true; save(); render(); return; }
      for (const f of t.fields) { const e = champs[f.id] && verifNombre(f, champs[f.id], vals); if (e) return manque(champs[f.id], e); }
      if (resultatVide(t, vals)) return confirmSheet("Tu n'as rien noté", t.id === "mesures" ? "Ton coach s'en sert pour régler ton programme. Tu pourras les ajouter plus tard, dans Progrès." : "Si tu as fait ce test, note ton résultat. Si tu ne peux pas le faire, passe-le : ton coach le verra.", "Passer ce test", avance);
      avance();
    } })
  ] });
};
/* Valeurs plausibles : au-delà, c'est une faute de frappe. */
const BORNES = { taille: [100, 230, "ta taille en cm, par exemple 175"], poids: [25, 300, "ton poids en kg, par exemple 72,5"], tour: [40, 220, "ton tour de taille en cm, par exemple 84"], pouls: [30, 230, "ton pouls en battements par minute, par exemple 65"], pouls1: [30, 230, "ton pouls en battements par minute"], pouls2: [30, 230, "ton pouls en battements par minute"], sommeil: [0, 24, "un nombre d'heures"], seances: [1, 14, "un nombre de séances, par exemple 3"] };
function lireNombre(id, texte) { const n = num(String(texte).trim().replace(",", ".")); return String(texte).trim() === "" ? null : id === "taille" && n >= 1 && n <= 2.3 ? Math.round(n * 100) : n; }
function verifNombre(f, champ, vals) {
  const brut = champ.value.trim(); if (!brut) return "";
  const n = lireNombre(f.id, brut), b = BORNES[f.id] || [0, f.max || (f.unit === "cm" ? 400 : 7200)];
  if (n === null) return "Écris " + (b[2] || "un nombre") + ", sans lettres.";
  if (n < b[0] || n > b[1]) return b[2] ? "Vérifie : écris " + b[2] + "." : f.max && n > f.max && f.max > 10 ? "Le plafond est à " + f.max + " : note " + f.max + "." : "Entre " + b[0] + " et " + b[1] + ".";
  if (vals) vals[f.id] = n; return "";
}
function resultatVide(t, vals) { const l = t.fields.filter(f => !["check", "minute"].includes(f.type) && !f.block); return t.id !== "sante" && l.length > 0 && l.every(f => vals[f.id] === undefined || vals[f.id] === null || vals[f.id] === ""); }
function testField(f, vals, champs, t) {
  const set = v => { vals[f.id] = v; save(); }; champs = champs || {};
  if (f.type === "num") return field(f.label + (f.unit ? " (" + f.unit + ")" : ""), champs[f.id] = input("number", vals[f.id], v => set(lireNombre(f.id, v))));
  if (f.type === "text") return field(f.label, input("text", vals[f.id], v => set(v.slice(0, 300))));
  if (f.type === "check") return h("label", { class: "check big" }, [h("input", { type: "checkbox", checked: !!vals[f.id], onchange: e => set(e.target.checked) }), h("span", { text: f.label })]);
  if (f.type === "yesno") {
    return h("div", { class: "q" }, [h("p", { text: f.label }), h("div", { class: "chips" }, [["Oui", true], ["Non", false]].map(([l, v]) => h("button", { class: "chip wide" + (vals[f.id] === v ? " on" : ""), text: l, onclick: (e) => {
      set(v); e.target.parentNode.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === e.target)); } })))]);
  }
  if (f.type === "radio") {
    return h("fieldset", { class: "radio" }, [h("legend", { text: f.label })].concat(f.options.map(o => h("label", { class: "check" }, [
      h("input", { type: "radio", name: f.id, checked: vals[f.id] === o, onchange: () => set(o) }), h("span", { text: o })]))));
  }
  if (f.type === "chrono") {
    const manual = champs[f.id] = input("number", vals[f.id], v => set(lireNombre(f.id, v))), D = S.pax.testDraft;
    if (f.max) return h("div", { class: "q" }, [h("p", { class: "lab", text: f.label }), h("div", { class: "tenu" }, [h("button", { class: "btn ghost", text: "Lancer le chrono", onclick: () => tenue({ nom: t.name + (/gauche|droite/i.test(f.label) ? ", " + bas1(f.label) : ""), plafond: f.max }, v => { set(v); manual.value = v; }) }), manual, h("span", { text: "s" })])]);
    // La course dure longtemps : le départ est gardé, même si le téléphone ferme l'app.
    const duree = h("span", { class: "hint" }), dit = () => { duree.textContent = vals[f.id] ? "Soit " + mmss(vals[f.id]) : "Tu peux aussi écrire le temps en secondes."; }; dit(); manual.addEventListener("input", dit);
    return h("div", { class: "q" }, [h("p", { class: "lab", text: f.label }), chrono(vals[f.id] || 0, 0, v => { set(v); manual.value = v; dit(); }, { lire: () => D.depart || null, ecrire: v => { D.depart = v; save(); } }), field("Temps en secondes", manual), duree]);
  }
  if (f.type === "minute") {
    const out = h("output", { class: "chrono-val", text: "1:00" });
    const b = h("button", { class: "btn ghost", text: f.label, onclick: () => {
      const st = Date.now(); b.disabled = true;
      const t = setInterval(() => { const left = 60 - (Date.now() - st) / 1000; out.textContent = mmss(Math.max(0, left));
        if (left <= 0) { clearInterval(t); vibrate(600); b.disabled = false; toast("Prends ton pouls maintenant."); } }, 250);
      timers.push(t);
    } });
    return h("div", { class: "q" }, [out, b]);
  }
  return h("span");
}
function testBlocked() {
  const D = S.pax.testDraft, clore = () => { S.pax.tests.push({ id: D.id, date: new Date().toISOString(), blocked: true, skipped: [], values: D.values }); S.pax.testDraft = null; S.pax.testRequest = null; S.pax.santeOk = null; save(); };
  return screen("Ne fais pas le test", null, [
    h("p", { class: "danger-box", text: "Tu as répondu oui à une question sur le cœur, la tension ou un malaise à l'effort. Contacte ton coach avant tout effort. Un avis médical est nécessaire." }),
    h("button", { class: "link", text: "Je me suis trompé de réponse", onclick: () => { D.blocked = false; D.idx = 0; save(); render(); } })
  ], { noBack: true, foot: [h("button", { class: "btn ghost", text: "J'ai compris", onclick: () => { clore(); home(); } }),
    S.pax.coach && S.pax.coach.phone ? h("button", { class: "btn primary", text: "Prévenir " + nomCoach(), onclick: () => { clore(); sendReport("J'ai répondu oui à une question de santé du test de départ, je ne l'ai pas fait."); home(); } }) : null] });
}
function testEnd() {
  const D = S.pax.testDraft, vides = flatTests().map((x, k) => ({ x, k })).filter(({ x }) => !D.skipped.includes(x.block.id) && x.test.id !== "echauffement" && resultatVide(x.test, D.values[x.test.id] || {}));
  return screen("Test terminé", null, [
    vides.length ? h("section", { class: "nouveau" }, [h("h2", { text: vides.length + " résultat" + (vides.length > 1 ? "s" : "") + " à remplir" }), h("p", { text: "Touche un test pour y retourner, ou enregistre comme ça si tu ne peux pas le faire." }),
      h("div", { class: "puces" }, vides.map(({ x, k }) => h("button", { text: x.test.name, onclick: () => { D.idx = k; save(); render(); } })))]) : h("p", { class: "lead", text: "Tout est rempli." }),
    h("p", { text: "Enregistre, puis envoie tes résultats à " + nomCoach() + "." }),
    h("p", { class: "hint", text: "N'oublie pas la photo du squat bras en l'air : envoie-la directement à ton coach sur WhatsApp." })
  ], { foot: [
    h("button", { class: "btn ghost", text: "Revoir le dernier test", onclick: () => { D.idx -= 1; save(); render(); } }),
    h("button", { class: "btn primary", text: "Enregistrer le test", onclick: () => {
      S.pax.tests.push({ id: D.id, date: new Date().toISOString(), blocked: false, skipped: D.skipped, values: D.values });
      S.pax.testRequest = null;
      S.pax.testDraft = null; save();
      stack = []; go("sent", { title: "Test enregistré", message: "Test de départ fait." });
    } })
  ] });
}

/* ---------- Séances passées, mesures, envoi ---------- */

VIEWS.sessionDetail = function (p) {
  const src = p.who === "pax" ? S.pax.sessions : (S.coach.pax.find(x => x.id === p.paxId) || { sessions: [] }).sessions;
  const s = src.find(x => x.id === p.id);
  if (!s) return screen("Séance introuvable", null, []);
  return screen("Séance " + s.num + ", " + s.lieu, frDate(s.date), [
    h("p", { text: [s.feeling !== null ? "Ressenti " + s.feeling + "/10" : "", s.allege ? "séance allégée" : "", s.forme ? "forme : sommeil " + s.forme.sommeil + "/5, énergie " + s.forme.energie + "/5, courbatures " + s.forme.courbatures + "/5" : ""].filter(Boolean).join(", ") }),
    s.comment ? h("p", { class: "note", text: s.comment }) : null
  ].concat(s.items.map(i => h("section", { class: "detail" }, [
    h("h2", { text: i.name }),
    h("p", { class: "hint", text: "Prévu : " + i.plannedSets + " × " + i.target + (i.unit === "s" ? " s" : i.unit === "m" ? " m" : "") + (i.sidesUsed ? " par côté" : "") }),
    h("ul", { class: "list" }, i.sets.map(x => h("li", { class: x.done ? "" : "muted", text:
      (x.side === "G" ? "Gauche : " : x.side === "D" ? "Droite : " : "") + (x.done ? x.value + " " + unitLabel(i.unit, x.value) : "pas faite") +
      (x.effort !== null && x.effort !== undefined ? ", effort " + x.effort : "") + (x.done && !x.clean ? ", forme pas propre" : "") })))
  ]))));
};

VIEWS.measures = function () {
  const P = S.pax, d = { poids: null, tour: null, pouls: null };
  const ch = {}; ["poids", "tour", "pouls"].forEach(k => { ch[k] = input("number", "", v => { d[k] = lireNombre(k, v); }); });
  const rows = P.measures.slice().reverse().map(m => h("li", { class: "mesure" }, [h("span", { text: frDate(m.date) + " : " + [m.poids ? String(m.poids).replace(".", ",") + " kg" : "", m.tour ? "taille " + String(m.tour).replace(".", ",") + " cm" : "", m.pouls ? "pouls " + m.pouls : ""].filter(Boolean).join(", ") }),
    h("button", { class: "link", text: "Effacer", "aria-label": "Effacer la mesure du " + frDate(m.date), onclick: () => { P.measures = P.measures.filter(x => x.id !== m.id); save(); render(); toast("Mesure effacée.", ["Annuler", () => { P.measures.push(m); P.measures.sort((a, b) => (a.date < b.date ? -1 : 1)); save(); render(); }]); } })]));
  return screen("Mesures", "Le matin, avant de manger, pour comparer", [
    field("Poids (kg)", ch.poids),
    field("Tour de taille (cm)", ch.tour, "Au niveau du nombril, ventre relâché."),
    field("Pouls au repos", ch.pouls, "Compte 15 secondes et multiplie par 4."),
    h("button", { class: "btn primary", text: "Ajouter", onclick: () => {
      for (const k in ch) { const e = verifNombre({ id: k }, ch[k]); if (e) return manque(ch[k], e); }
      if (d.poids === null && d.tour === null && d.pouls === null) return manque(ch.poids, "Remplis au moins une mesure.");
      P.measures.push({ id: uid(), date: new Date().toISOString(), poids: d.poids, tour: d.tour, pouls: d.pouls }); save(); render();
    } }),
    rows.length ? h("h2", { text: "Historique" }) : null,
    rows.length ? h("ul", { class: "mesures" }, rows) : null
  ]);
};

function buildReport(since) {
  const P = S.pax, pr = P.program;
  const from = since || "";
  const recent = list => list.filter(x => !from || (x.date || "") >= from);
  return { type: "nafuu-rapport", v: 1, generatedAt: new Date().toISOString(), paxId: P.paxId || (P.paxId = uid()), profile: P.profile, consent: P.consent,
    sessions: recent(P.sessions), tests: P.tests, measures: recent(P.measures), pains: recent(P.pains),
    programmeDu: pr ? pr.issuedAt : "", direct: !!P.boite };
}
/* Chaque envoi reprend les 60 derniers jours : un message perdu est rattrapé par le suivant, sans doublon chez le coach. */
async function sendReport(message, all) {
  const P = S.pax, large = new Date(Date.now() - 60 * 86400000).toISOString(); let r = buildReport(all || !P.lastReportAt ? null : P.lastReportAt < large ? P.lastReportAt : large);
  try { if (!all && P.lastReportAt && (await makeDataLink(r)).length > 7000) r = buildReport(P.lastReportAt); } catch (e) { /* le fichier prendra le relais */ }
  attendre("rapport", { genere: r.generatedAt });
  sendLink(r, (message || ("Rapport de " + (P.profile.firstName || "ton pax") + ".")) + "\nAppuie sur le lien pour l'ajouter dans Nafuu Health :",
    P.coach && P.coach.phone, "rapport-" + (P.profile.firstName || "pax").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + r.generatedAt.slice(0, 10) + ".json");
}
VIEWS.sent = function (params) {
  const P = S.pax;
  return screen(params.title, null, [
    params.rec ? resumeSeance(params.rec) : null,
    h("p", { text: "Envoie-la à " + (P.coach && P.coach.name ? P.coach.name : "ton coach") + " : c'est ce qui lui sert à régler la suite. WhatsApp s'ouvre, le message est prêt." }),
    params.rec ? h("button", { class: "btn ghost", text: "Partager en image", onclick: () => imageSeance(params.rec) }) : null
  ], { noBack: true, large: true, scene: params.rec ? scene("fin-" + params.rec.id, ANIMS.repos, { classe: "basse", vue: { charge: echelleCharge(chargeSeances([params.rec], paxEx())), rotation: 24 } }) : null, foot: [
    h("button", { class: "btn ghost", text: "Plus tard", onclick: home }),
    h("button", { class: "btn primary", text: "Envoyer à " + nomCoach(), onclick: () => { sendReport(params.message); home(); } })
  ] });
};
VIEWS.report = function () {
  const P = S.pax, n = aEnvoyer(), rien = !P.sessions.length && !P.tests.length && !P.measures.length && !P.pains.length;
  if (rien) return screen("Envoyer mon rapport", null, [h("p", { text: "Il n'y a encore rien à envoyer. Fais ton test ou une séance, puis reviens ici." })]);
  return screen("Envoyer mon rapport", null, [
    h("p", { class: "lead", text: n ? aEnvoyerTexte() + "." : "Tout est déjà parti." }),
    h("p", { text: "Le rapport contient tes séances, tests, mesures et douleurs. WhatsApp s'ouvre sur ta conversation avec " + nomCoach() + ", le message est prêt : appuie sur Envoyer." }),
    P.lastReportAt ? h("p", { class: "hint", text: "Dernier envoi : " + frDate(P.lastReportAt) + (P.recuCoach ? ". " + nomCoach() + " a bien reçu tes séances jusqu'au " + shortDate(P.recuCoach) + "." : ".") }) : null,
    P.lastReportAt ? h("button", { class: "link", text: "Ton coach n'a pas reçu un envoi ? Tout renvoyer", onclick: () => sendReport(null, true) }) : null
  ], { foot: [h("button", { class: "btn primary big", text: "Envoyer le rapport", onclick: () => {
    sendReport();
  } })] });
};

/* ---------- Retour de WhatsApp : c'est bien parti ? ---------- */

ENVOIS.rapport = { question: () => "As-tu appuyé sur Envoyer dans WhatsApp ? Si non, " + nomCoach() + " n'a rien reçu.", oui: e => { S.pax.lastReportAt = e.genere; save(); toast("Noté. " + ((S.pax.coach && S.pax.coach.name) || "Ton coach") + " a ce qu'il lui faut."); }, non: () => sendReport() };
ENVOIS.annonce = { question: () => "As-tu appuyé sur Envoyer dans WhatsApp ?", oui: () => { S.pax.announcedAt = new Date().toISOString(); save(); home(); }, non: () => { attendre("annonce"); openWhatsApp(S.pax.coach.phone, announceText()); } };
