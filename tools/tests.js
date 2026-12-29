"use strict";
/* Règles de l'app, sans navigateur ni dépendance : node tools/tests.js */
const fs = require("fs"), path = require("path"), vm = require("vm"), D = path.join(__dirname, "..", "docs");
const ctx = vm.createContext({ console, Intl, Date, Math, JSON, crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, setTimeout, clearTimeout, performance,
  document: { addEventListener() {}, documentElement: { dataset: { page: "coach" } }, getElementById: () => null, querySelectorAll: () => [] }, navigator: {}, localStorage: { getItem: () => null, setItem() {} } });
ctx.window = ctx; ctx.window.addEventListener = () => {}; ctx.window.matchMedia = () => ({ matches: false });
const src = ["data", "smart", "variants", "codec", "figure", "poses", "anatomie", "noyau", "moteur"].map(f => fs.readFileSync(path.join(D, f + ".js"), "utf8").replace(/^"use strict";/, "")).join("\n;\n");
vm.runInContext(src + "\n;globalThis.T = { allSeedExercises, CODEC_IDS, LADDERS, VARIANTS, ANIMS, animDe, animEchauffement, SEED_WARMUP, TEST_BLOCKS, musclesDe, MUSCLES, Fig, packAny, unpackAny, computeProposals, newCoachPax, doutes, questionsOuvertes, buildNextCycle, diffProgrammes, evalItem, etalonDe, exMapAll, migrateCoachLibrary, cleanBoite, get S() { return S; }, set S(v) { S = v; } };", ctx);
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

/* Liens : aller-retour sans perte */
const prog = { type: "nafuu-programme", v: 1, issuedAt: "2027-01-02T10:00:00.000Z", cycleStart: "2027-01-01T10:00:00.000Z", message: "Salut", deload: true, coach: { name: "Coach", phone: "336" }, pax: { id: "t1", name: "Test" }, cycleWeeks: 4, warmup: T.SEED_WARMUP, exercises: JSON.parse(JSON.stringify(lib)),
  sessions: [{ num: 1, lieu: "salle", title: "Jambes", items: ids.map((i, k) => ({ exId: i, sets: 3, target: 8, note: k % 5 ? "" : "note", etalon: k % 7 === 0 })) }], boite: { id: "a".repeat(32), cle: "b".repeat(43) }, testRecu: true, reponses: [{ id: "r", date: "2027-01-01", exId: "nordic", texte: "ok" }] };
const q = T.unpackAny(JSON.parse(JSON.stringify(T.packAny(prog)))); ok("programme : aller-retour", JSON.stringify(q.sessions) === JSON.stringify(prog.sessions) && q.boite.cle === prog.boite.cle && q.testRecu && q.reponses[0].texte === "ok" && q.deload);
const s1 = seance("a", 1, "nordic", 6, [serie(6, 4), serie(6, 4)], { item: { etalon: true }, s: { forme: { sommeil: 3, energie: 4, courbatures: 2 }, allege: true } });
const rap = T.unpackAny(JSON.parse(JSON.stringify(T.packAny({ type: "nafuu-rapport", v: 1, generatedAt: jour(0), paxId: "t1", profile: { firstName: "T", birth: "" }, consent: null, sessions: [s1], tests: [], measures: [], pains: [], programmeDu: "2027-01-02T10:00:00.000Z", direct: true })))); ok("rapport : aller-retour", rap.sessions[0].forme.energie === 4 && rap.sessions[0].allege && rap.sessions[0].items[0].etalon && rap.programmeDu === "2027-01-02T10:00:00.000Z" && rap.direct);
ok("ancien lien (version 20) encore lisible", (() => { const a = T.packAny(prog).slice(0, 14); const u = T.unpackAny(JSON.parse(JSON.stringify(a))); return u && u.sessions[0].items.length === ids.length && u.boite === null; })());
ok("boîte mal formée refusée", T.cleanBoite({ id: "../../x", cle: "b".repeat(43) }) === null);

/* Exercices créés par l'ancien moteur : remis en exercices officiels, séances suivies */
T.S.coach.exercises = T.S.coach.exercises.filter(e => e.id !== "ext-lombaires-y").concat({ id: "x0123456789abcdef", name: "Extensions lombaires bras en Y", unit: "reps", side: null, lieu: "salle", muscles: "", cues: "", errors: "", harder: "", easier: "", plafond: 0 });
T.S.coach.pax = [Object.assign(T.newCoachPax("Z", "z"), { program: { cycleWeeks: 4, warmup: [], sessions: [{ num: 1, lieu: "salle", title: "", items: [{ exId: "x0123456789abcdef", sets: 3, target: 6, note: "" }] }] } })];
T.migrateCoachLibrary(); ok("exercice récupéré avec ses repères", T.S.coach.pax[0].program.sessions[0].items[0].exId === "ext-lombaires-y" && T.S.coach.exercises.some(e => e.id === "ext-lombaires-y" && e.cues) && !T.S.coach.exercises.some(e => /^x0123/.test(e.id)));

console.log(ko ? ko + " échec(s) sur " + n : "OK : " + n + " vérifications."); process.exit(ko ? 1 : 0);
