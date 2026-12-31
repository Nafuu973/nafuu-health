"use strict";
/* Règles de l'app, sans navigateur ni dépendance : node tools/tests.js */
const fs = require("fs"), path = require("path"), vm = require("vm"), D = path.join(__dirname, "..", "docs");
const ctx = vm.createContext({ console, Intl, Date, Math, JSON, crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, setTimeout, clearTimeout, performance,
  MutationObserver: class { observe() {} }, document: { addEventListener() {}, body: {}, documentElement: { dataset: { page: "coach" } }, getElementById: () => null, querySelectorAll: () => [] }, navigator: {}, localStorage: { getItem: () => null, setItem() {} } });
ctx.window = ctx; ctx.window.addEventListener = () => {}; ctx.window.matchMedia = () => ({ matches: false });
const src = ["data", "smart", "variants", "codec", "figure", "poses", "anatomie", "noyau", "moteur", "pax"].map(f => fs.readFileSync(path.join(D, f + ".js"), "utf8").replace(/^"use strict";/, "")).join("\n;\n");
vm.runInContext(src + "\n;globalThis.T = { paxStatus, relanceFor, remainingPlan, buildNextCycle, phraseCycle, testAFaire, monCycle, isDeloadWeek, numero, numeroOk, numeroLisible, verifNombre, lireNombre, allSeedExercises, CODEC_IDS, LADDERS, VARIANTS, ANIMS, animDe, animEchauffement, SEED_WARMUP, TEST_BLOCKS, musclesDe, seriesParGroupe, MUSCLES, Fig, packAny, unpackAny, computeProposals, newCoachPax, doutes, questionsOuvertes, buildNextCycle, diffProgrammes, evalItem, etalonDe, exMapAll, migrateCoachLibrary, cleanBoite, get S() { return S; }, set S(v) { S = v; } };", ctx);
const T = ctx.T; let n = 0, ko = 0; const ok = (nom, c, info) => { n++; if (!c) { ko++; console.log("RATE " + nom + (info ? " : " + info : "")); } };
const lib = T.allSeedExercises(), ids = lib.map(e => e.id);

/* Bibliothèque, liens, échelles */
ok("identifiants uniques", new Set(ids).size === ids.length);
ok("chaque exercice a un numéro de lien", ids.every(i => T.CODEC_IDS.includes(i)), ids.filter(i => !T.CODEC_IDS.includes(i)).join(", "));
ok("ordre des numéros jamais changé", T.CODEC_IDS[0] === "pike" && T.CODEC_IDS[21] === "course-200" && T.CODEC_IDS[54] === "nordic" && T.CODEC_IDS[105] === "burpees");
Object.values(T.LADDERS).flat().forEach(i => ok("échelle : " + i, ids.includes(i)));
lib.forEach(e => { const a = T.animDe(e.id, e.name); ok("geste animé : " + e.id, !!a && a.seq.length >= 2); ok("muscles : " + e.id, T.musclesDe(e).length > 0 && T.musclesDe(e).every(([m]) => T.MUSCLES[m])); ok("repères : " + e.id, !!e.cues); });
T.SEED_WARMUP.forEach(w => ok("échauffement animé : " + w, !!T.animEchauffement(w)));

/* Squelette : personne ne traverse le sol, aucune valeur cassée */
Object.values(T.ANIMS).forEach(a => a.seq.forEach(([p], i) => { const q = T.Fig.squelette(p); ["G", "D"].forEach(c => { q[c].O.forEach((o, b) => { ok("position valide " + a.id + " " + i, o.every(Number.isFinite)); if (a.id !== "saut-vertical") ok("au-dessus du sol " + a.id + " pose " + i + " os " + b, o[1] > -.02, o[1].toFixed(3)); }); }); }));
// Équilibre : une série compte une fois, dans un seul groupe
{ const its = [["bulgare", 4], ["hip-thrust-1j", 5], ["nordic", 4], ["tractions", 5], ["course-200", 6]].map(([exId, sets]) => ({ exId, sets })), g = T.seriesParGroupe(its, T.exMapAll(), i => i.sets); ok("séries par groupe", g.join() === "0,5,0,4,9", g.join()); }
// Le geste reste celui d'un vrai corps : aucune articulation ne saute d'une image à l'autre, la main ne lâche jamais la barre
Object.entries(T.ANIMS).forEach(([id, a]) => {
  const tour = a.seq.reduce((s, x) => s + x[1] + x[2], 0); let q1 = null, v1 = null, saut = 0, prise = 0;
  for (let t = a.coupe ? .05 : 0; t < tour + (a.coupe ? 0 : .1); t += 1 / 60) {
    const P = T.Fig.instant(a.seq, t).pose, s = T.Fig.tient(P), q = ["G", "D"].flatMap(c => s[c].O.slice(0, 15).flat()), h = P.hG || P.h;
    if (q1) { const v = q.map((x, i) => x - q1[i]); if (v1) v.forEach((x, i) => { saut = Math.max(saut, Math.abs(x - v1[i])); }); v1 = v; } q1 = q;
    if (h && h[0] === "barre") prise = Math.max(prise, Math.hypot(...s.G.O[9].map((x, i) => x - (P.mG || P.m)[i])));
  }
  ok("geste continu " + id, saut < .06, (saut * 1000).toFixed(0) + " mm"); ok("main sur la barre " + id, prise < .09, (prise * 1000).toFixed(0) + " mm");
});

/* Coach et pax d'essai */
T.S = { v: 1, role: "coach", coach: { name: "Coach", phone: "33600000000", exercises: JSON.parse(JSON.stringify(lib)), pax: [] } };
const jour = j => new Date(Date.now() - j * 86400000).toISOString();
const serie = (value, effort, clean = true) => ({ side: null, value, effort, clean, done: true });
const seance = (id, j, exId, target, sets, extra) => Object.assign({ id, date: jour(j), num: 1, lieu: "salle", title: "", feeling: 5, comment: "", items: [Object.assign({ exId, name: lib.find(e => e.id === exId).name, unit: "reps", sidesUsed: false, target, plannedSets: sets.length, sets }, extra && extra.item)] }, extra && extra.s);
const pax = (exId, sets, target, sessions, plus) => { const p = Object.assign(T.newCoachPax("Test", "t1"), { program: { cycleWeeks: 4, warmup: T.SEED_WARMUP, sessions: [{ num: 1, lieu: "salle", title: "", items: [{ exId, sets, target, note: "" }] }] }, sessions, programSentAt: jour(20), cycleStartAt: jour(20) }, plus); T.computeProposals(p); return p.proposals[0]; };
let r = pax("dips-barres", 3, 8, [seance("a", 1, "dips-barres", 8, [serie(8, 6), serie(8, 6), serie(8, 7)])]); ok("propre et effort 7 : on monte", r && r.kind === "target" && r.to.target === 9, JSON.stringify(r));
r = pax("dips-barres", 3, 8, [seance("a", 1, "dips-barres", 8, [serie(8, 6), serie(8, 8), serie(8, 8)])]); ok("effort 8 : on garde", !r);
r = pax("dips-barres", 3, 8, [seance("a", 1, "dips-barres", 8, [serie(8, 5), serie(8, 5), serie(8, 5, false)])]); ok("forme pas propre : on garde", !r);
r = pax("dips-barres", 4, 12, [seance("a", 1, "dips-barres", 12, [serie(12, 6), serie(12, 6), serie(12, 6), serie(12, 6)])], { coachProfile: { goal: "masse" } }); ok("4 × 12 propre : version plus difficile", r && r.kind === "harder" && r.newExId === "dips-barres-tendues" && r.to.target >= 5 && r.to.target <= 8, JSON.stringify(r));
r = pax("dips-barres-tendues", 3, 8, [seance("b", 1, "dips-barres-tendues", 8, [serie(8, 9), serie(7, 10)]), seance("a", 4, "dips-barres-tendues", 8, [serie(8, 9), serie(8, 9)])]); ok("effort 9 deux fois : plus facile", r && r.kind === "easier" && r.newExId === "dips-barres", JSON.stringify(r));
r = pax("dips-barres", 3, 8, [seance("a", 1, "dips-barres", 8, [serie(8, 5), serie(8, 5), serie(8, 5)])], { pains: [{ id: "d", date: new Date().toISOString(), zone: "Épaule gauche", intensity: 5, context: "Séance 1, Dips aux barres parallèles", comment: "" }] }); ok("douleur : on allège", r && (r.kind === "easier" || r.to.sets === 2) && /Douleur/.test(r.reason), JSON.stringify(r));
r = pax("nordic", 3, 6, [seance("a", 1, "nordic", 6, [serie(6, 4), serie(6, 4), serie(6, 4)], { s: { comment: "Pour le nordic t'as une vidéo ? je suis pas sûr de bien le faire" } })]); ok("doute écrit : pas de progression", !r, JSON.stringify(r));
r = pax("nordic", 3, 6, [seance("a", 1, "nordic", 6, [serie(6, 4), serie(6, 4), serie(6, 4)], { s: { comment: "Bonne séance" } })]); ok("sans doute : progression", !!r);
r = pax("dips-barres", 3, 6, [seance("a", 1, "dips-barres", 6, [serie(6, 5), serie(6, 5), serie(14, 9)], { item: { etalon: true } })], { coachProfile: { goal: "masse" } }); ok("étalon : 14 à effort 9 donne environ 15, reprise à 60 %", r && r.to.target >= 9 && /étalon/.test(r.reason), JSON.stringify(r));

/* Effort 5 ou moins : deux répétitions de plus. Total : jamais sous ce qu'il a déjà réussi. Course : 300 m après 7 × 200 m */
r = pax("dips-barres", 3, 6, [seance("a", 1, "dips-barres", 6, [serie(6, 5), serie(6, 5), serie(6, 4)])], { coachProfile: { goal: "masse" } }); ok("effort 5 : deux de plus", r && r.to.target === 8 && r.to.sets === 3, JSON.stringify(r));
const tract = [5, 5, 4, 3, 3].map((v, i) => serie(v, 5 + Math.min(2, i)));
r = pax("tractions", 5, 3, [seance("a", 1, "tractions", 3, tract)]); ok("20 tractions faites : on en demande plus de 20", r && r.to.sets === 6 && r.to.target === 4, JSON.stringify(r));
const m200 = Array.from({ length: 7 }, () => serie(200, 4)); r = pax("course-200", 7, 200, [seance("a", 1, "course-200", 200, m200)]); ok("7 × 200 m propres : 300 m, un peu plus au total", r && r.newExId === "course-300" && r.to.sets === 5 && r.to.target === 300, JSON.stringify(r));
r = pax("course-200", 6, 200, [seance("a", 1, "course-200", 200, m200.slice(1))]); ok("6 × 200 m propres : 7 × 200 m", r && r.kind === "target" && r.to.sets === 7, JSON.stringify(r));
const suivant = (exId, sets, target, s, plus, prog) => { const q = Object.assign(T.newCoachPax("Test", "s1"), { programSentAt: jour(25), cycleStartAt: jour(25), sessions: [seance("a", 1, exId, target, s)] }, plus); q.program = Object.assign({ cycleWeeks: 4, perWeek: 1, warmup: [], sessions: [{ num: 1, lieu: "salle", title: "", items: [{ exId, sets, target, note: "" }] }] }, prog); return T.buildNextCycle(q).program; };
let y = suivant("dips-barres", 3, 5, [serie(5, 5), serie(5, 4), serie(5, 5)]); ok("cycle suivant, effort 5 : deux de plus", y.sessions[0].items[0].target === 7, JSON.stringify(y.sessions));
y = suivant("dips-barres", 3, 5, [serie(5, 6), serie(5, 6), serie(5, 7)]); ok("cycle suivant, effort 7 : une de plus", y.sessions[0].items[0].target === 6);
y = suivant("dips-barres", 3, 5, [serie(5, 8), serie(5, 9), serie(5, 9)]); ok("cycle suivant, effort 9 : on garde", y.sessions[0].items[0].target === 5 && y.sessions[0].items[0].sets === 3);
y = suivant("tractions", 5, 3, tract); ok("cycle suivant : 6 × 4 tractions", y.sessions[0].items[0].sets === 6 && y.sessions[0].items[0].target === 4, JSON.stringify(y.sessions));
/* Cycles de 3 semaines, fin allégée un cycle sur deux, réglages du coach gardés */
const s8 = [serie(8, 6)];
ok("cycle suivant : 3 semaines, fin allégée", (() => { const z = suivant("dips-barres", 3, 8, s8); return z.cycleWeeks === 3 && z.deload === true && /dernière semaine est allégée/.test(T.phraseCycle(z)); })());
ok("celui d'après : pas allégé", (() => { const z = suivant("dips-barres", 3, 8, s8, null, { deload: true }); return z.deload === false && /un cycle sur deux/.test(T.phraseCycle(z)); })());
ok("pas encore envoyé : le réglage reste", [true, false].every(d => suivant("dips-barres", 3, 8, s8, { newCycle: true }, { deload: d }).deload === d));
ok("durée réglée à la main gardée", suivant("dips-barres", 3, 8, s8, null, { cycleWeeks: 5, dureeFixe: true }).cycleWeeks === 5);
ok("en séances, 2 par semaine : 2 tours de 3", suivant("dips-barres", 3, 8, s8, null, { parSeances: true, perWeek: 2, sessions: [1, 2, 3].map(num => ({ num, lieu: "salle", title: "", items: [] })) }).cycleWeeks === 2);
ok("test tous les 42 jours", [[10, false], [41, false], [43, true]].every(([j, v]) => T.testAFaire({ tests: [{ date: jour(j) }] }) === v) && T.testAFaire({ tests: [] }));

/* Cycle compté en séances : fini au nombre, jamais en retard, dernier tour allégé */
const cyc = (faites, plus) => { const q = Object.assign(T.newCoachPax("Test", "c1"), { programSentAt: jour(60), cycleStartAt: jour(60), sessions: Array.from({ length: faites }, (_, k) => seance("c" + k, 59 - k * 4, "dips-barres", 8, [serie(8, 6)])) }); q.program = Object.assign({ cycleWeeks: 4, perWeek: 2, parSeances: true, deload: true, warmup: [], sessions: [1, 2, 3].map(num => ({ num, lieu: "salle", title: "", items: [{ exId: "dips-barres", sets: 3, target: 8, note: "" }] })) }, plus); return q; };
let c1 = T.paxStatus(cyc(5)); ok("en séances : 5 sur 12, pas de retard, pas fini", c1.planned === 12 && c1.done === 5 && !c1.late && !c1.cycleOver && c1.end === null);
c1 = T.paxStatus(cyc(12)); ok("en séances : fini à la 12e, daté de celle-ci", c1.cycleOver && Math.abs(new Date(c1.end) - new Date(cyc(12).sessions[11].date)) < 60000); c1 = T.paxStatus(cyc(5, { parSeances: false })); ok("en semaines : 8 prévues, date dépassée", c1.planned === 8 && c1.cycleOver);
ok("en séances : relance sans parler de retard", (() => { const r = T.relanceFor(cyc(5)); return r && /jours sans séance/.test(r.why) && !/retard|prévue/.test(r.why + r.text); })());
ok("en séances : pas de rythme à rattraper", (() => { const r = T.remainingPlan(cyc(5)); return r.left === 7 && r.perWeekNeeded === null && r.deloadFrom === null; })());
[[8, false], [9, true], [11, true], [12, false]].forEach(([n, l]) => { const garde = T.S, q = cyc(n); T.S = { v: 1, role: "pax", pax: { program: Object.assign({ issuedAt: q.programSentAt, cycleStart: q.cycleStartAt, exercises: [] }, q.program), sessions: q.sessions } }; ok("pax, " + n + " faites : allégé " + l, T.isDeloadWeek() === l && T.monCycle().total === 12); T.S = garde; });

/* Saisies : numéros d'outre-mer, fautes de frappe */
[["06 12 34 56 78", "33612345678"], ["+33 (0)6 12 34 56 78", "33612345678"], ["0033612345678", "33612345678"], ["0694 12 34 56", "594694123456"], ["0690123456", "590690123456"], ["0696123456", "596696123456"], ["0692123456", "262692123456"], ["+32 470 12 34 56", "32470123456"]].forEach(([a, b]) => ok("numéro " + a, T.numero(a) === b, T.numero(a)));
ok("numéro incomplet refusé", !T.numeroOk(T.numero("0612")) && T.numeroOk("594694123456")); ok("numéro lisible", T.numeroLisible("594694123456") === "+594 694 12 34 56" && T.numeroLisible("33612345678") === "+33 6 12 34 56 78");
const saisie = (id, v, o) => T.verifNombre(Object.assign({ id }, o || {}), { value: v });
ok("poids plausible", !saisie("poids", "72,5") && !!saisie("poids", "720") && !!saisie("poids", "abc") && !saisie("poids", "")); ok("taille en mètres convertie", T.lireNombre("taille", "1,75") === 175 && !saisie("taille", "1,75"));
ok("plafond du test", !saisie("res", "50", { max: 50 }) && !!saisie("res", "51", { max: 50 }) && !!saisie("res", "-2", { max: 50 }));

/* Liens : aller-retour sans perte */
const prog = { type: "nafuu-programme", v: 1, perWeek: 2, parSeances: true, recu: "2026-12-29T18:00:00.000Z", issuedAt: "2027-01-02T10:00:00.000Z", cycleStart: "2027-01-01T10:00:00.000Z", message: "Salut", deload: true, coach: { name: "Coach", phone: "336" }, pax: { id: "t1", name: "Test" }, cycleWeeks: 4, warmup: T.SEED_WARMUP, exercises: JSON.parse(JSON.stringify(lib)),
  sessions: [{ num: 1, lieu: "salle", title: "Jambes", items: ids.map((i, k) => ({ exId: i, sets: 3, target: 8, note: k % 5 ? "" : "note", etalon: k % 7 === 0 })) }], boite: { id: "a".repeat(32), cle: "b".repeat(43) }, testRecu: true, reponses: [{ id: "r", date: "2027-01-01", exId: "nordic", texte: "ok" }] };
const q = T.unpackAny(JSON.parse(JSON.stringify(T.packAny(prog)))); ok("programme : aller-retour", JSON.stringify(q.sessions) === JSON.stringify(prog.sessions) && q.boite.cle === prog.boite.cle && q.testRecu && q.reponses[0].texte === "ok" && q.deload && q.perWeek === 2 && q.parSeances && q.recu === prog.recu);
const s1 = seance("a", 1, "nordic", 6, [serie(6, 4), serie(6, 4)], { item: { etalon: true }, s: { forme: { sommeil: 3, energie: 4, courbatures: 2 }, allege: true } });
const rap = T.unpackAny(JSON.parse(JSON.stringify(T.packAny({ type: "nafuu-rapport", v: 1, generatedAt: jour(0), paxId: "t1", profile: { firstName: "T", birth: "" }, consent: null, sessions: [s1], tests: [], measures: [], pains: [], programmeDu: "2027-01-02T10:00:00.000Z", direct: true })))); ok("rapport : aller-retour", rap.sessions[0].forme.energie === 4 && rap.sessions[0].allege && rap.sessions[0].items[0].etalon && rap.programmeDu === "2027-01-02T10:00:00.000Z" && rap.direct);
ok("ancien lien (version 20) encore lisible", (() => { const a = T.packAny(prog).slice(0, 14); const u = T.unpackAny(JSON.parse(JSON.stringify(a))); return u && u.sessions[0].items.length === ids.length && u.boite === null; })());
ok("boîte mal formée refusée", T.cleanBoite({ id: "../../x", cle: "b".repeat(43) }) === null);

/* Exercices créés par l'ancien moteur : remis en exercices officiels, séances suivies */
T.S.coach.exercises = T.S.coach.exercises.filter(e => e.id !== "ext-lombaires-y").concat({ id: "x0123456789abcdef", name: "Extensions lombaires bras en Y", unit: "reps", side: null, lieu: "salle", muscles: "", cues: "", errors: "", harder: "", easier: "", plafond: 0 });
T.S.coach.pax = [Object.assign(T.newCoachPax("Z", "z"), { program: { cycleWeeks: 4, warmup: [], sessions: [{ num: 1, lieu: "salle", title: "", items: [{ exId: "x0123456789abcdef", sets: 3, target: 6, note: "" }] }] } })];
T.migrateCoachLibrary(); ok("exercice récupéré avec ses repères", T.S.coach.pax[0].program.sessions[0].items[0].exId === "ext-lombaires-y" && T.S.coach.exercises.some(e => e.id === "ext-lombaires-y" && e.cues) && !T.S.coach.exercises.some(e => /^x0123/.test(e.id)));

console.log(ko ? ko + " échec(s) sur " + n : "OK : " + n + " vérifications."); process.exit(ko ? 1 : 0);
