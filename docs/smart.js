"use strict";
/* Bibliothèque enrichie et préparation automatique des programmes.
   Tout ce qui est calculé ici est une proposition : le coach valide avant tout envoi. */

/* ---------- Exercices ajoutés aux échelles de progression ---------- */

function mkEx(id, name, unit, side, lieu, muscles, cues, errors, plafond) {
  return { id: id, name: name, unit: unit, side: side, lieu: lieu, muscles: muscles, cues: cues, errors: errors, harder: "", easier: "", plafond: plafond || 0 };
}
const G_PIED_SOL = "Gauche = pied gauche au sol";
const SMART_EXERCISES = [
  // Poussée horizontale
  mkEx("pompes-inclinees", "Pompes mains sur une chaise", "reps", null, "les deux", "Grand pectoral, triceps, dentelé antérieur",
     "Mains sur le bord d'une chaise calée contre un mur, corps aligné. La poitrine descend jusqu'au bord, les omoplates s'écartent en haut.", "Bassin qui s'affaisse, coudes à 90° du corps."),
  mkEx("pompes-pieds-sur", "Pompes pieds surélevés", "reps", null, "les deux", "Grand pectoral (faisceau claviculaire), deltoïdes antérieurs, triceps",
     "Pieds sur une chaise, corps gainé. Descends la poitrine entre les mains, coudes à 45° du corps.", "Hanches qui montent, nuque cassée."),
  mkEx("pompes-archer", "Pompes archer", "reps", "Gauche = le bras gauche plie, le droit reste tendu", "les deux", "Grand pectoral, triceps, stabilisateurs d'épaule",
     "Mains très écartées. Descends vers une main en gardant l'autre bras tendu : le bras qui plie fait le travail.", "Le bras tendu qui plie aussi, bassin qui tourne."),
  // Poussée verticale
  mkEx("pike-chaise", "Pompes pike pieds sur une chaise", "reps", null, "maison", "Deltoïdes antérieurs, triceps, trapèzes",
     "Pieds sur une chaise, hanches au-dessus des épaules. La tête descend entre les mains, les épaules poussent vers le plafond.", "Hanches qui reculent, coudes qui s'ouvrent."),
  mkEx("poirier-negatif", "Descentes en poirier au mur", "reps", null, "les deux", "Deltoïdes, triceps, trapèzes, gainage",
     "En poirier face au mur, corps gainé. Descends la tête vers le sol le plus lentement possible, puis redescends les pieds.", "Cambrer le dos, se laisser tomber."),
  mkEx("pompes-poirier", "Pompes en poirier au mur", "reps", null, "les deux", "Deltoïdes, triceps, trapèzes, gainage",
     "En poirier face au mur. La tête descend entre les mains, remonte bras tendus en poussant le sol loin de toi.", "Dos cambré, amplitude réduite."),
  // Dips
  mkEx("dips-chaise-tendues", "Dips sur chaise jambes tendues", "reps", null, "maison", "Triceps, deltoïdes antérieurs",
     "Jambes tendues, talons au sol. Descends jusqu'à 90° au coude, épaules loin des oreilles.", "Épaules qui montent, descendre trop bas."),
  mkEx("dips-barres-tendues", "Dips aux barres jambes tendues", "reps", null, "salle", "Triceps, grand pectoral, deltoïdes antérieurs",
     "Jambes tendues devant, corps gainé. Descends jusqu'à 90° au coude, remonte bras tendus.", "Balancer les jambes."),
  // Tirage horizontal
  mkEx("rowing-table", "Rowing inversé sous une table", "reps", null, "maison", "Grand dorsal, rhomboïdes, biceps",
     "Sous une table solide et lourde, mains au bord. Corps aligné, tire la poitrine vers le bord en serrant les omoplates. Vérifie que la table ne bascule pas.", "Bassin qui tombe, table légère."),
  mkEx("rowing-inv-genoux", "Rowing inversé genoux pliés", "reps", null, "salle", "Grand dorsal, rhomboïdes, biceps",
     "Pieds au sol genoux pliés, bassin aligné avec les épaules. Tire la poitrine vers la barre.", "Hausser les épaules."),
  mkEx("rowing-inv-pieds", "Rowing inversé pieds sur banc", "reps", null, "salle", "Grand dorsal, rhomboïdes, deltoïdes postérieurs",
     "Pieds sur un banc, corps horizontal. Tire la poitrine vers la barre, pause en haut.", "Bassin qui casse."),
  mkEx("rowing-archer", "Rowing archer", "reps", "Gauche = le bras gauche tire", "salle", "Grand dorsal, rhomboïdes, biceps",
     "Mains écartées. Tire vers une main, l'autre bras reste tendu et aide le moins possible.", "Rotation du bassin."),
  // Tirage vertical
  mkEx("tractions-archer", "Tractions archer", "reps", "Gauche = tu montes vers la main gauche", "salle", "Grand dorsal, biceps, trapèzes inférieurs",
     "Prise large. Monte vers une main, l'autre bras se tend sur la barre.", "Élan, demi-amplitude."),
  // Jambes
  mkEx("squat-pause", "Squats avec pause en bas", "reps", null, "les deux", "Quadriceps, fessiers, adducteurs",
     "Descends en 3 temps, tiens 2 temps en bas sans rebondir, remonte en poussant le sol.", "Rebondir en bas, talons qui décollent."),
  mkEx("bulgare-4t", "Squat bulgare descente en 4 temps", "reps", "Gauche = pied gauche devant", "les deux", "Quadriceps, grand fessier",
     "Pied arrière sur une chaise, descends en 4 temps, remonte en poussant avec la jambe avant.", "Genou avant qui rentre."),
  mkEx("assis-debout-1j", "Assis-debout sur une jambe", "reps", G_PIED_SOL, "les deux", "Quadriceps, grand fessier, stabilisateurs de hanche",
     "Assis au bord d'une chaise, une jambe tendue devant. Lève-toi sans élan ni les mains, rassieds-toi lentement.", "Se laisser tomber sur la chaise."),
  mkEx("pistol", "Squat sur une jambe complet", "reps", G_PIED_SOL, "les deux", "Quadriceps, grand fessier, mobilité de cheville",
     "Jambe libre tendue devant, descends le plus bas possible en contrôle, talon au sol.", "Talon qui décolle, dos qui s'arrondit fort."),
  mkEx("pont-2j", "Pont fessier", "reps", null, "les deux", "Grand fessier, ischios",
     "Pieds à plat près des fesses. Pousse les talons, serre les fessiers en haut, sans cambrer.", "Pousser avec le bas du dos."),
  mkEx("pont-1j-sureleve", "Pont fessier sur une jambe, pied surélevé", "reps", G_PIED_SOL, "les deux", "Grand fessier, ischios",
     "Pied d'appui sur une chaise. Monte le bassin à l'alignement, bassin à niveau.", "Bassin qui penche."),
  mkEx("hip-thrust-1j", "Pont sur une jambe, épaules sur banc", "reps", G_PIED_SOL, "salle", "Grand fessier",
     "Épaules sur un banc, un pied au sol. Monte jusqu'à l'alignement épaules-hanches-genou, tiens 1 temps.", "Cambrer en haut."),
  mkEx("nordic", "Nordic aidé des mains", "reps", null, "salle", "Ischio-jambiers (excentrique)",
     "À genoux, chevilles bloquées. Descends le buste vers l'avant le plus lentement possible, rattrape-toi avec les mains.", "Casser les hanches."),
  mkEx("pointes-2j", "Montées sur pointes", "reps", null, "les deux", "Triceps sural",
     "Monte haut sur les gros orteils, redescends lentement.", "Rebondir."),
  mkEx("pointes-1j-marche", "Montées sur pointes sur une marche, une jambe", "reps", G_PIED_SOL, "les deux", "Triceps sural",
     "Avant du pied sur une marche, talon dans le vide. Monte au maximum, descends le talon sous la marche.", "Amplitude réduite."),
  // Tronc
  mkEx("enroulement-bras", "Enroulement du buste bras au-dessus de la tête", "reps", null, "les deux", "Grand droit de l'abdomen",
     "Bras tendus dans le prolongement du corps. Rapproche les côtes du bassin en arrondissant le bas du dos.", "Lancer les bras."),
  mkEx("releves-tendus", "Relevés de jambes tendues, descente lente", "reps", null, "maison", "Grand droit (partie basse), psoas",
     "Jambes tendues, monte à la verticale en roulant le bassin, redescends en 3 temps sans cambrer.", "Bas du dos qui décolle."),
  mkEx("releves-susp-tendus", "Relevés suspendus jambes tendues", "reps", null, "salle", "Grand droit, psoas, préhension",
     "Pendu, jambes tendues jusqu'à l'horizontale ou plus, bassin qui s'enroule. Sans balancer.", "Balancier."),
  mkEx("orteils-barre", "Orteils à la barre", "reps", null, "salle", "Grand droit, psoas, grand dorsal, préhension",
     "Pendu, enroule le bassin jusqu'à toucher la barre avec les pieds, redescends contrôlé.", "Élan."),
  mkEx("planche-lat-genoux", "Planche latérale sur les genoux", "s", "Gauche = appui sur l'avant-bras gauche", "les deux", "Obliques, carré des lombes",
     "Sur l'avant-bras et les genoux, corps aligné des genoux à la tête.", "Bassin qui recule.", 60),
  mkEx("planche-lat", "Planche latérale", "s", "Gauche = appui sur l'avant-bras gauche", "les deux", "Obliques, carré des lombes, moyen fessier",
     "Coude sous l'épaule, pieds l'un sur l'autre, corps aligné de la tête aux pieds.", "Hanche qui descend.", 90),
  mkEx("superman-tenu", "Superman tenu", "s", null, "les deux", "Érecteurs du rachis, fessiers, trapèzes inférieurs",
     "Sur le ventre, bras tendus devant. Décolle bras, poitrine et jambes, nuque allongée.", "Lancer la tête en arrière.", 90),
  mkEx("ext-dorsales-y", "Extensions dorsales bras en Y", "reps", null, "les deux", "Érecteurs du rachis, trapèzes inférieurs",
     "Bras en Y, pouces vers le ciel. Soulève le buste et tiens 2 temps.", "Cambrer en lançant la tête."),
  // Mobilité, équilibre, préhension
  mkEx("anges-mur", "Anges au mur", "reps", null, "les deux", "Mobilité d'épaule, trapèzes inférieurs",
     "Dos, bassin et tête collés au mur. Glisse les bras vers le haut sans décoller les côtes ni les poignets.", "Le bas du dos se creuse."),
  mkEx("genou-mur", "Genou au mur (cheville)", "reps", "Gauche = pied gauche devant", "les deux", "Mobilité de cheville (flexion dorsale)",
     "Talon au sol, avance le genou vers le mur au-dessus du deuxième orteil. Tiens 2 temps en avant.", "Talon qui décolle, genou qui rentre."),
  mkEx("fente-psoas", "Fente basse, fléchisseurs de hanche", "s", "Gauche = genou gauche au sol", "les deux", "Psoas, droit fémoral",
     "Genou arrière au sol, rentre le bassin (serre le fessier arrière) et avance doucement. Respire calmement.", "Cambrer au lieu de rentrer le bassin.", 60),
  mkEx("squat-bras-assiste", "Squat bras en l'air, mains au mur", "reps", null, "les deux", "Mobilité d'épaule, de hanche et de cheville",
     "Face au mur, bras tendus haut contre le mur. Descends le plus bas possible en gardant les bras au mur.", "Talons qui décollent."),
  mkEx("equilibre-yf", "Équilibre sur une jambe, yeux fermés", "s", G_PIED_SOL, "les deux", "Proprioception de cheville et de hanche",
     "Mains sur les hanches, yeux fermés, pied d'appui actif. Arrête si le pied bouge.", "Se raidir.", 45),
  mkEx("suspension-active", "Suspension active", "s", null, "salle", "Fléchisseurs des doigts, grand dorsal, trapèzes inférieurs",
     "Bras tendus, épaules descendues loin des oreilles, corps gainé.", "Épaules relâchées dans les oreilles.", 90),
  // Derniers niveaux
  mkEx("ext-lombaires-y", "Extensions lombaires bras en Y", "reps", null, "salle", "Érecteurs du rachis, trapèzes inférieurs, fessiers",
     "Bassin calé sur le banc, bras en Y dans le prolongement du corps. Remonte jusqu'à l'alignement, pouces vers le plafond, et tiens 1 temps.", "Cambrer au-delà de l'alignement, lancer les bras."),
  mkEx("planche-lat-dyn-bras", "Planche latérale dynamique, bras libre tendu vers le haut", "reps", "Gauche = appui sur l'avant-bras gauche", "les deux", "Obliques, carré des lombes, moyen fessier",
     "Bras du dessus tendu vers le plafond. Le bassin descend près du sol puis remonte à l'alignement, le flanc du dessous travaille.", "Le buste qui tourne vers le sol, le coude qui n'est plus sous l'épaule."),
  mkEx("charniere-1j-tenue", "Charnière sur une jambe, tenir 2 temps en bas", "reps", G_PIED_SOL, "les deux", "Ischios, grand fessier, stabilisateurs de cheville",
     "Le bassin recule, le dos reste plat, la jambe libre dans le prolongement. Tiens 2 temps en bas sans bouger le pied d'appui.", "Arrondir le dos, ouvrir la hanche de la jambe libre."),
  mkEx("pointes-1j-lest", "Montées sur pointes sur une marche, une jambe, avec lest", "reps", G_PIED_SOL, "les deux", "Triceps sural",
     "Sac à dos chargé, avant du pied sur une marche. Monte au maximum, descends le talon sous la marche, une main au mur pour l'équilibre.", "Rebondir en bas, réduire l'amplitude à cause du poids."),
  // Cardio
  mkEx("course-300", "Course 300 m", "m", null, "les deux", "Cardio", "Allure régulière. Reviens en marchant entre chaque.", "Partir trop vite."),
  mkEx("course-400", "Course 400 m", "m", null, "les deux", "Cardio", "Allure régulière. Reviens en marchant entre chaque.", "Partir trop vite.")
];

/* Échelles : du plus facile au plus dur. Un exercice appartient à une seule échelle. */
const LADDERS = {
  poussee: ["pompes-inclinees", "pompes", "pompes-pieds-sur", "pompes-archer"],
  verticale: ["pike", "pike-chaise", "pike-banc", "poirier-negatif", "pompes-poirier"],
  dips: ["dips-chaise", "dips-chaise-tendues", "dips-barres", "dips-barres-tendues"],
  tirageMaison: ["tirage-sol", "rowing-table"],
  tirage: ["rowing-inv-genoux", "rowing-inv", "rowing-inv-pieds", "rowing-archer"],
  traction: ["tractions-omo", "tractions-neg", "tractions", "tractions-archer"],
  squat: ["squat-lent", "squat-pause", "bulgare", "bulgare-4t", "assis-debout-1j", "pistol"],
  pont: ["pont-2j", "pont-1j", "pont-1j-sureleve", "hip-thrust-1j"],
  ischios: ["curl-ischios", "nordic"],
  mollets: ["pointes-2j", "pointes-1j", "pointes-1j-marche", "pointes-1j-lest"],
  charniere: ["charniere-1j", "charniere-1j-tenue"],
  flexion: ["enroulement", "enroulement-bras", "releves-sol", "releves-tendus"],
  flexionSalle: ["releves-susp", "releves-susp-tendus", "orteils-barre"],
  lateral: ["planche-lat-genoux", "planche-lat", "planche-lat-dyn", "planche-lat-dyn-bras"],
  extension: ["swimmers", "ext-dorsales", "ext-dorsales-y", "ext-lombaires", "ext-lombaires-y"],
  cardio: ["course-200", "course-300", "course-400"]
};

function allSeedExercises() { return SEED_EXERCISES.concat(SMART_EXERCISES); }

/* Ajoute à la bibliothèque du coach les exercices qui lui manquent, sans toucher à ses modifications. */
function migrateCoachLibrary() {
  if (!S || S.role !== "coach" || !S.coach || !Array.isArray(S.coach.exercises)) return false;
  let added = 0;
  // Les niveaux créés à la volée par l'ancien moteur deviennent les exercices officiels, avec leurs repères.
  const off = {}; allSeedExercises().forEach(e => { off[e.name] = e.id; });
  const map = {}; S.coach.exercises.forEach(e => { if (/^x[0-9a-f]{16}$/.test(e.id) && off[e.name] && !e.cues) map[e.id] = off[e.name]; });
  if (Object.keys(map).length) {
    S.coach.exercises = S.coach.exercises.filter(e => !map[e.id]);
    let t = JSON.stringify(S.coach.pax); Object.keys(map).forEach(k => { t = t.split(k).join(map[k]); }); S.coach.pax = JSON.parse(t); added++;
  }
  const have = new Set(S.coach.exercises.map(e => e.id));
  allSeedExercises().forEach(e => { if (!have.has(e.id)) { S.coach.exercises.push(JSON.parse(JSON.stringify(e))); added++; } });
  return added > 0;
}

function ladderOf(exId) {
  if (typeof VARIANT_BASE !== "undefined" && VARIANT_BASE[exId]) exId = VARIANT_BASE[exId];
  for (const k in LADDERS) { const i = LADDERS[k].indexOf(exId); if (i >= 0) return { key: k, list: LADDERS[k], idx: i }; }
  return null;
}
/* Exercice voisin dans l'échelle, compatible avec le lieu de la séance. dir = +1 plus dur, -1 plus facile. */
function ladderStep(exId, dir, lieu, lib) {
  const L = ladderOf(exId); if (!L) return null;
  for (let i = L.idx + dir; i >= 0 && i < L.list.length; i += dir) {
    const e = lib[L.list[i]];
    if (e && (e.lieu === "les deux" || e.lieu === lieu || !lieu)) return e;
  }
  return null;
}

/* ---------- Lecture du test de départ ---------- */

function tv(test, id, f) { const t = test && test.values && test.values[id]; const v = t ? t[f] : undefined; return typeof v === "number" ? v : null; }
function minSide(test, id) { const g = tv(test, id, "g"), d = tv(test, id, "d"); return g === null ? d : d === null ? g : Math.min(g, d); }
function weakSide(test, id) {
  const g = tv(test, id, "g"), d = tv(test, id, "d");
  if (g === null || d === null || Math.max(g, d) === 0) return null;
  const gap = Math.abs(g - d) / Math.max(g, d);
  return gap > 0.15 ? { side: g < d ? "gauche" : "droit", gap: Math.round(gap * 100) } : null;
}

/* Choisit le niveau de l'échelle pour que 60 % du maximum tombe entre 5 et 12 répétitions. */
function pickLevel(ladder, baseIdx, max, lieu, lib) {
  let idx = baseIdx, est = max;
  const ok = i => { const e = lib[ladder[i]]; return e && (e.lieu === "les deux" || e.lieu === lieu); };
  while (Math.round(est * 0.6) > 12 && idx < ladder.length - 1) {
    let n = idx + 1; while (n < ladder.length && !ok(n)) n++;
    if (n >= ladder.length) break;
    idx = n; est = est / 2;
  }
  while (Math.round(est * 0.6) < 5 && idx > 0) {
    let n = idx - 1; while (n >= 0 && !ok(n)) n--;
    if (n < 0) break;
    idx = n; est = est * 1.8;
  }
  if (!ok(idx)) { let n = 0; while (n < ladder.length && !ok(n)) n++; idx = Math.min(n, ladder.length - 1); }
  return { exId: ladder[idx], target: Math.max(5, Math.min(12, Math.round(est * 0.6))) };
}
function holdTarget(max, floor) { return Math.max(floor || 10, Math.min(60, Math.round((max || 20) * 0.6 / 5) * 5)); }

/* ---------- Programme proposé d'après le test ---------- */

function buildProgramFromTest(test, paxName, p) {
  const lib = exMapAll();
  const why = [];
  const item = (exId, sets, target, note) => ({ exId: exId, sets: sets, target: target, note: note || "" });
  const lvl = (ladder, base, max, lieu, fallbackTarget) => max === null ? { exId: LADDERS[ladder][base], target: fallbackTarget } : pickLevel(LADDERS[ladder], base, max, lieu, lib);
  const name = id => (lib[id] ? lib[id].name : id);

  const pompes = tv(test, "pompes", "res"), genoux = test.values.pompes && test.values.pompes.genoux === true;
  const pike = tv(test, "pike", "res"), dips = tv(test, "dips", "res");
  const tractions = tv(test, "tractions", "res"), rowing = tv(test, "rowing", "res"), susp = tv(test, "suspension", "res");
  const barre = !(test.skipped || []).includes("barre");
  const squats = tv(test, "squats", "res"), bulg = minSide(test, "bulgare"), pont = minSide(test, "pont"), pointes = minSide(test, "pointes");
  const assis = minSide(test, "assis-debout"), releves = tv(test, "releves", "res");
  const hollow = tv(test, "hollow", "res"), plat = minSide(test, "planche-lat"), superman = tv(test, "superman", "res");
  const chev = minSide(test, "genou-mur"), eqYf = Math.min(tv(test, "equilibre", "fg") ?? 99, tv(test, "equilibre", "fd") ?? 99);
  const course = tv(test, "course", "temps");
  const sq = test.values["squat-bras"] || {}, brasMur = test.values["bras-mur"] || {};
  const mainsDos = Math.max(tv(test, "mains-dos", "g") ?? 0, tv(test, "mains-dos", "d") ?? 0);

  // Poussée
  const push = lvl("poussee", genoux || (pompes !== null && pompes < 3) ? 0 : 1, genoux ? Math.round((pompes || 0) / 2) : pompes, "maison", 8);
  why.push("Pompes : " + (pompes === null ? "pas de résultat, niveau de base" : pompes + (genoux ? " sur les genoux" : "") + " au test") + ", donc " + name(push.exId).toLowerCase() + " à " + push.target + " répétitions.");
  const vM = lvl("verticale", 0, pike, "maison", 6), vS = lvl("verticale", 0, pike, "salle", 6);
  const dM = lvl("dips", 0, dips, "maison", 10), dS = lvl("dips", 2, dips === null ? null : Math.round(dips / 2), "salle", 8);
  // Tirage
  let trac;
  if (!barre || tractions === null) trac = item("tractions-neg", 5, 3, "Descente la plus lente possible");
  else if (tractions < 3) trac = item("tractions-neg", 5, 3, "Descente la plus lente possible");
  else {
    const t = Math.max(2, Math.round(tractions * 0.6));
    trac = tractions >= 15 ? item("tractions-archer", 5, Math.max(3, Math.round(tractions / 4))) : item("tractions", 5, t, "60 % de ton maximum (" + tractions + ")");
  }
  why.push("Tractions : " + (barre && tractions !== null ? tractions + " au test" : "pas testées") + ", donc " + name(trac.exId).toLowerCase() + " " + trac.sets + " × " + trac.target + ".");
  const rowS = lvl("tirage", 1, rowing, "salle", 10);
  // Jambes
  let sqM;
  if (assis !== null && assis >= 8) sqM = pickLevel(LADDERS.squat, 4, assis, "maison", lib);
  else if (bulg !== null) sqM = pickLevel(LADDERS.squat, 2, bulg, "maison", lib);
  else sqM = lvl("squat", 0, squats, "maison", 15);
  const pontL = lvl("pont", 1, pont, "maison", 12), pointL = lvl("mollets", 1, pointes, "maison", 15);
  const ws = weakSide(test, "bulgare") || weakSide(test, "pont") || weakSide(test, "assis-debout");
  const sideNote = ws ? "Commence par le côté " + ws.side + " (" + ws.gap + " % plus faible au test) et fais-lui 1 série de plus" : "";
  if (ws) why.push("Écart gauche/droite de " + ws.gap + " % : le côté " + ws.side + " commence et reçoit une série de plus.");
  // Tronc
  const flexL = lvl("flexion", 0, releves === null ? null : Math.round(releves * 0.8), "maison", 12);
  const latL = plat !== null && plat < 30 ? item("planche-lat-genoux", 3, holdTarget(plat * 1.5, 15)) : item("planche-lat-dyn", 3, 10);
  const backWeak = superman !== null && superman < 45;
  if (backWeak) why.push("Superman tenu " + superman + " s : chaîne arrière faible, extensions du dos à chaque séance de tronc.");
  const backL = backWeak ? item("superman-tenu", 3, holdTarget(superman, 15)) : item("ext-dorsales", 3, 12);
  const hollowL = item("hollow", 3, holdTarget(hollow, 15));
  // Cardio
  let cardio = item("course-200", 6, 200);
  if (course !== null) {
    if (course < 600) cardio = item("course-400", 5, 400);
    else if (course < 780) cardio = item("course-300", 6, 300);
    why.push("2,4 km en " + Math.floor(course / 60) + " min " + (course % 60) + " s : fractionné de " + cardio.sets + " × " + cardio.target + " m.");
  }
  // Mobilité et équilibre selon les faiblesses
  const shoulderWeak = sq.bras === false || (brasMur.res && !/reste collé/.test(brasMur.res)) || mainsDos > 10;
  const ankleWeak = (chev !== null && chev < 10) || sq.talons === false;
  const eqG = tv(test, "equilibre", "fg"), eqD = tv(test, "equilibre", "fd");
  const eqGap = eqG !== null && eqD !== null && Math.max(eqG, eqD) > 0 ? Math.abs(eqG - eqD) / Math.max(eqG, eqD) : 0;
  const balanceWeak = eqYf < 20 || eqGap > 0.2;
  if (shoulderWeak) why.push("Mobilité d'épaule limitée au test : anges au mur et open book en séance 1.");
  if (ankleWeak) why.push("Cheville raide" + (chev !== null ? " (genou au mur " + chev + " cm)" : "") + " : travail de cheville en séance 2.");
  if (balanceWeak && eqYf < 99) why.push("Équilibre yeux fermés " + (eqG !== null && eqD !== null ? "gauche " + eqG + " s, droite " + eqD + " s" : eqYf + " s") + " : proprioception en séance 2.");
  const gripWeak = barre && susp !== null && susp < 60;
  if (gripWeak) why.push("Suspension " + susp + " s : poigne à renforcer, suspension active en salle.");

  const m1 = [item(vM.exId, 4, vM.target), item(push.exId, 4, push.target), item("tirage-sol", 4, 12), item(dM.exId, 3, dM.target), item("ytw", 3, 6)];
  if (shoulderWeak) m1.push(item("anges-mur", 2, 10), item("open-book", 1, 10));
  const m2 = [item("saut-vertical", 4, 5), item(sqM.exId, 4, sqM.target, sideNote), item(pontL.exId, 3, pontL.target, sideNote), item("charniere-1j", 3, 10), item(pointL.exId, 3, pointL.target)];
  if (ankleWeak) m2.push(item("genou-mur", 2, 10));
  if (balanceWeak) m2.push(item("mini-squat-yf", 3, 8));
  const m3 = [item(flexL.exId, 4, flexL.target), item("dead-bug", 3, 10), hollowL, latL, backL, cardio];
  const s1 = [trac, item(vS.exId, 4, vS.target), item(dS.exId, 4, dS.target), item(rowS.exId, 4, rowS.target), item("tractions-omo", 3, 8)];
  if (gripWeak) s1.push(item("suspension-active", 3, holdTarget(susp, 15)));
  if (shoulderWeak) s1.push(item("anges-mur", 2, 10));
  const sqS = bulg !== null ? pickLevel(LADDERS.squat, 2, bulg, "salle", lib) : { exId: "bulgare", target: 8 };
  const s2 = [item("box-jump", 4, 5), item(sqS.exId, 4, sqS.target, sideNote), item("hip-thrust-1j", 4, 8, sideNote), item("curl-ischios", 4, 8), item("charniere-1j", 3, 10), item("pointes-1j-marche", 4, 12)];
  if (backWeak) s2.push(item("ext-lombaires", 3, 10));
  if (ankleWeak) s2.push(item("genou-mur", 2, 10));
  const s3 = [item(flexL.exId, 4, flexL.target), item("releves-susp", 3, 8), hollowL, latL, backWeak ? backL : item("ext-lombaires", 3, 10), cardio];

  const sessions = [
    { num: 1, lieu: "maison", title: "Épaules et dos", items: m1 },
    { num: 2, lieu: "maison", title: "Jambes, hanches et chevilles", items: m2 },
    { num: 3, lieu: "maison", title: "Tronc et cardio", items: m3 },
    { num: 1, lieu: "salle", title: "Poussée et tirage", items: s1 },
    { num: 2, lieu: "salle", title: "Jambes", items: s2 },
    { num: 3, lieu: "salle", title: "Tronc et cardio", items: s3 }
  ];
  if (!barre) why.push("Pas de barre au test : en salle, les tractions commencent par les négatives.");
  if (test.values.sante && (test.values.sante.douleur || test.values.sante.blessure)) {
    why.push("Attention : douleur ou blessure déclarée au test (" + [test.values.sante.douleur, test.values.sante.blessure].filter(Boolean).join(", ") + "). Vérifie les exercices concernés avant d'envoyer.");
  }
  const program = { cycleWeeks: SEMAINES, warmup: SEED_WARMUP.slice(), sessions: sessions };
  adaptProgram(program, paxProfile(p || { tests: [test], pains: [], measures: [] }, test), why, true);
  if (p && p.program) { ["parSeances", "dureeFixe"].forEach(k => { if (p.program[k]) program[k] = true; }); if (p.program.dureeFixe) program.cycleWeeks = p.program.cycleWeeks; else dureeDefaut(program); }
  why.push(phraseCycle(program));
  return { program: program, reasons: why, testId: test.id, createdAt: new Date().toISOString(), forName: paxName || "" };
}
function exMapAll() {
  const m = {};
  allSeedExercises().forEach(e => { m[e.id] = e; });
  if (S && S.coach && Array.isArray(S.coach.exercises)) S.coach.exercises.forEach(e => { m[e.id] = e; });
  return m;
}

/* ---------- Douleurs : exercices concernés ---------- */

function painsOnExercise(p, exName, sinceIso) {
  return (p.pains || []).filter(x => x.context && x.context.indexOf(exName) >= 0 && (!sinceIso || x.date >= sinceIso));
}

/* ---------- Où en est le pax ---------- */

function paxStatus(p) {
  const prog = p.program || { cycleWeeks: 4, sessions: [] };
  const nums = Array.from(new Set(prog.sessions.map(s => s.num))).sort((a, b) => a - b);
  const perWeek = prog.perWeek || nums.length || 3, weeks = prog.cycleWeeks || 4;
  const start = p.cycleStartAt || p.programSentAt || null;
  const done = p.sessions.filter(s => !start || s.date >= start).sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = done.length ? done[done.length - 1] : (p.sessions.length ? p.sessions.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).pop() : null);
  const days = start ? Math.max(0, daysSince(start)) : null;
  const week = days === null ? null : Math.min(weeks, Math.floor(days / 7) + 1);
  // Cycle compté en séances : « weeks » est alors le nombre de tours des séances 1, 2, 3. Aucune date, donc aucun retard.
  const parSeances = !!prog.parSeances, planned = parSeances ? Math.max(1, nums.length) * weeks : perWeek * weeks;
  const next = last ? nums[(nums.indexOf(last.num) + 1) % nums.length] : nums[0];
  const fini = parSeances && done.length >= planned;
  const end = parSeances ? (fini ? done[planned - 1].date : null) : start ? new Date(new Date(start).getTime() + weeks * 7 * 86400000).toISOString() : null;
  const cycleOver = parSeances ? !!start && fini : start && days >= weeks * 7;
  const last14 = p.sessions.filter(s => daysSince(s.date) !== null && daysSince(s.date) <= 14).length;
  const expected14 = Math.min(perWeek * 2, start ? Math.ceil(Math.min(days, 14) / 7 * perWeek) : perWeek * 2);
  // Attendus : rythme prévu de perWeek séances par semaine depuis le début du cycle
  const expectedNow = parSeances ? Math.min(planned, done.length) : start ? Math.min(planned, Math.floor(Math.min(days, weeks * 7) * perWeek / 7)) : 0;
  const late = start && !cycleOver ? Math.max(0, expectedNow - done.length) : 0;
  const grid = [];
  for (let w = 0; w < weeks; w++) {
    const from = start ? new Date(new Date(start).getTime() + w * 7 * 86400000) : null, to = from ? new Date(from.getTime() + 7 * 86400000) : null;
    const inWeek = from ? done.filter(s => new Date(s.date) >= from && new Date(s.date) < to) : [];
    const dayIn = from ? Math.floor((Date.now() - from.getTime()) / 86400000) : -1;
    const expected = dayIn < 0 ? 0 : dayIn >= 7 ? perWeek : Math.floor(dayIn * perWeek / 7);
    grid.push({ from: from ? from.toISOString() : null, current: dayIn >= 0 && dayIn < 7, past: dayIn >= 7, sessions: inWeek, expected: expected });
  }
  return { parSeances: parSeances, groupe: parSeances ? Math.max(1, nums.length) : perWeek, week: week, weeks: weeks, perWeek: perWeek, expectedNow: expectedNow, late: late, grid: grid, done: done.length, planned: planned, next: next, last: last, end: end, cycleOver: !!cycleOver,
    last14: last14, expected14: expected14, daysSinceLast: last ? daysSince(last.date) : null };
}
/* Test envoyé, résultats pas encore reçus */
function testPending(p) { return !!p.testSentAt && !p.tests.some(t => t.date > p.testSentAt || t.receivedAt > p.testSentAt); }
function dayMonth(iso) { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); }
function lastMeasure(p) { return (p.measures || []).reduce((a, m) => (!a || m.date > a.date ? m : a), null); }

/* Relance WhatsApp prête à envoyer, dans le ton du coach. Null si rien à relancer. */
function relanceFor(p, st) {
  st = st || paxStatus(p);
  const n = p.name.replace(/[^\p{L}\p{N} '-]/gu, "").trim().split(" ")[0] || "";
  if (testPending(p) && daysSince(p.testSentAt) >= 3) return { why: "Test envoyé le " + dayMonth(p.testSentAt) + ", toujours pas reçu",
    text: "Yo " + n + " t'as pu faire le test de départ que je t'ai envoyé le " + dayMonth(p.testSentAt) + " ? Tu le fais tranquille à ton rythme et dès que c'est fini tu m'envoies le rapport depuis l'app comme ça je te prépare ton programme" };
  if (st.parSeances) { if (p.programSentAt && st.daysSinceLast !== null && st.daysSinceLast > 7) return { why: st.daysSinceLast + " jours sans séance",
    text: "Yo " + n + " ça fait " + st.daysSinceLast + " jours sans séance, t'en es à " + st.done + " sur " + st.planned + ", tout va bien de ton côté ? Tu reprends juste là où t'en étais, et si t'as un souci d'emploi du temps ou une douleur dis-le moi on adapte" }; }
  else if (p.programSentAt && (st.late >= 1 || (st.daysSinceLast !== null && st.daysSinceLast > 5))) return { why: st.late >= 1 ? st.late + " séance" + (st.late > 1 ? "s" : "") + " de retard" : st.daysSinceLast + " jours sans séance",
    text: "Yo " + n + " je vois que t'en es à " + st.done + " séance" + (st.done > 1 ? "s" : "") + " sur " + st.expectedNow + " prévue" + (st.expectedNow > 1 ? "s" : "") + " pour l'instant, tout va bien de ton côté ? Si t'as un souci d'emploi du temps ou une douleur dis-le moi on adapte le programme, et pense à m'envoyer ton rapport après chaque séance" };
  const lm = lastMeasure(p);
  if (p.programSentAt && p.sessions.length && (!lm || daysSince(lm.date) >= 30)) return { why: lm ? "Dernière mesure il y a " + daysSince(lm.date) + " jours" : "Aucune mesure reçue",
    text: "Yo " + n + " quand t'as deux minutes un matin avant de manger tu te pèses et tu prends ton tour de taille au niveau du nombril, tu le notes dans Mesures dans l'app et tu m'envoies ton rapport, ça me sert à suivre ton évolution" };
  return null;
}

function nextAction(p, st) {
  const pend = (p.proposals || []).filter(x => x.status === "pending").length;
  if (!p.programSentAt && testPending(p)) return daysSince(p.testSentAt) >= 3 ? "Relance-le : test envoyé le " + frDate(p.testSentAt) + ", toujours pas reçu." : "Test envoyé le " + frDate(p.testSentAt) + " : attends ses résultats.";
  if (!p.programSentAt && !p.connectedAt) return p.invitedAt && daysSince(p.invitedAt) >= 3 ? "App pas encore installée (invité le " + frDate(p.invitedAt) + ") : renvoie-lui l'invitation." : "Attends qu'il installe l'app.";
  if (!p.programSentAt && !p.tests.length) return "Son app lui propose le test de départ : attends son rapport, ou envoie-lui son programme directement.";
  if (!p.programSentAt) return "Test reçu : vérifie son programme et envoie-le.";
  if (p.draft) return p.draft.kind === "cycle" ? "Le cycle suivant est prêt : vérifie-le, valide-le puis envoie-le." : p.draft.kind === "suite" ? "Le programme suivant est prêt : vérifie-le, valide-le puis envoie-le." : "Un programme d'après son test est prêt : vérifie-le, valide-le puis envoie-le.";
  if (p.programDirty) return "Ton programme modifié n'est pas encore envoyé : envoie-le.";
  if (pend) return pend + " progression" + (pend > 1 ? "s" : "") + " à valider, puis renvoie le programme.";
  if (st.cycleOver) return "Cycle terminé : appuie sur « Préparer le cycle suivant »" + (testAFaire(p) ? " et envoie-lui le test." : ".");
  if (st.late >= 1) return "Relance-le : " + st.late + " séance" + (st.late > 1 ? "s" : "") + " de retard sur le rythme prévu (" + st.done + " faite" + (st.done > 1 ? "s" : "") + " sur " + st.expectedNow + " attendue" + (st.expectedNow > 1 ? "s" : "") + " à ce jour).";
  if (st.daysSinceLast !== null && st.daysSinceLast > 5) return "Relance-le : " + st.daysSinceLast + " jours sans séance.";
  if (!st.last) return "Rien à envoyer : il a son programme, attends son premier rapport.";
  return "Rien à envoyer : il a ses séances jusqu'au " + frDate(st.end) + ". Attends son prochain rapport.";
}

/* ---------- Programme suivant, préparé après chaque rapport ---------- */

function buildNextProgram(p) {
  const pend = (p.proposals || []).filter(x => x.status === "pending");
  if (!pend.length) return null;
  const st = paxStatus(p), lib = exMapAll();
  const why = [], changes = [], keys = [];
  const lowAdherence = st.expected14 >= 3 && st.last14 < st.expected14 / 2;
  if (lowAdherence) why.push("Régularité faible : " + st.last14 + " séance" + (st.last14 > 1 ? "s" : "") + " sur les 14 derniers jours au lieu de " + st.expected14 + ". On garde les mêmes charges, seules les adaptations pour douleur ou difficulté sont appliquées.");
  const prog = JSON.parse(JSON.stringify(p.program));
  pend.forEach(pr => {
    const up = pr.kind === "harder" || (pr.kind === "target" && (pr.to.target > pr.from.target || pr.to.sets > pr.from.sets));
    if (lowAdherence && up) return;
    const s = prog.sessions.find(x => x.num === pr.num && x.lieu === pr.lieu);
    const it = s && s.items[pr.idx];
    if (!it || it.exId !== pr.exId) return;
    const before = (lib[it.exId] ? lib[it.exId].name : it.exId) + " " + it.sets + " × " + it.target;
    let reason = pr.reason;
    if ((pr.kind === "harder" || pr.kind === "easier") && pr.newExId && lib[pr.newExId]) {
      const dup = s.items.some((o, j) => j !== pr.idx && o.exId === pr.newExId);
      if (dup && pr.kind === "harder") return;
      if (dup) { it.sets = Math.max(1, it.sets - 1); it.note = "Une série de moins"; reason = pr.reason.replace("Version plus facile", "La version plus facile est déjà dans la séance : une série de moins"); }
      else { it.exId = pr.newExId; it.sets = pr.to.sets; it.target = pr.to.target; }
    } else if (pr.kind === "harder" || pr.kind === "easier") return;
    else { it.sets = pr.to.sets; it.target = pr.to.target; }
    changes.push({ lieu: pr.lieu, num: pr.num, text: before + " devient " + (lib[it.exId] ? lib[it.exId].name : it.exId) + " " + it.sets + " × " + it.target, reason: reason });
    keys.push(pr.key);
  });
  // Douleurs répétées sur une même zone
  const zones = {};
  (p.pains || []).filter(x => daysSince(x.date) !== null && daysSince(x.date) <= 21).forEach(x => { zones[x.zone] = (zones[x.zone] || 0) + 1; });
  Object.keys(zones).filter(z => zones[z] >= 2).forEach(z => why.push("Douleur signalée " + zones[z] + " fois en 3 semaines : " + z.toLowerCase() + ". Parle-lui-en avant d'envoyer."));
  // Ressenti général
  const fe = p.sessions.slice(-4).map(s => s.feeling).filter(x => x !== null && x !== undefined);
  if (fe.length >= 3) {
    const avg = Math.round(fe.reduce((a, b) => a + b, 0) / fe.length * 10) / 10;
    if (avg >= 8) why.push("Ressenti moyen de " + avg + "/10 sur ses dernières séances : séances très dures, pas d'augmentation supplémentaire.");
    else if (avg <= 4) why.push("Ressenti moyen de " + avg + "/10 : il a de la marge, les progressions sont justifiées.");
  }
  if (st.cycleOver) why.push("Son cycle de " + (st.parSeances ? st.planned + " séances" : st.weeks + " semaines") + " est terminé" + (testAFaire(p) ? " : pense aussi à lui envoyer le test." : "."));
  if (!changes.length) return null;
  why.unshift(changes.length + " changement" + (changes.length > 1 ? "s" : "") + " d'après ses " + p.sessions.length + " séance" + (p.sessions.length > 1 ? "s" : "") + " reçue" + (p.sessions.length > 1 ? "s" : "") + ".");
  return { kind: "suite", program: prog, reasons: why, changes: changes, keys: keys, createdAt: new Date().toISOString(), forName: p.name };
}

/* ---------- Progression par exercice ---------- */

function progressionSummary(p) {
  const byEx = {};
  p.sessions.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).forEach(s => s.items.forEach(i => {
    const done = i.sets.filter(x => x.done);
    if (!done.length) return;
    const avg = done.reduce((a, x) => a + x.value, 0) / done.length;
    const eff = done.map(x => x.effort).filter(e => e !== null && e !== undefined);
    (byEx[i.exId] = byEx[i.exId] || { name: i.name, unit: i.unit, pts: [] }).pts.push({ date: s.date, avg: Math.round(avg * 10) / 10, eff: eff.length ? Math.max.apply(null, eff) : null });
  }));
  return Object.keys(byEx).map(k => {
    const e = byEx[k], a = e.pts[0], z = e.pts[e.pts.length - 1];
    const u = e.unit === "s" ? " s" : e.unit === "m" ? " m" : "";
    let trend = "stable";
    if (e.pts.length > 1) trend = z.avg > a.avg ? "en hausse" : z.avg < a.avg ? "en baisse" : (z.eff !== null && a.eff !== null && z.eff < a.eff ? "plus facile" : "stable");
    return { name: e.name, n: e.pts.length, text: (e.pts.length > 1 ? a.avg + u + " → " + z.avg + u : z.avg + u) + " par série" + (z.eff !== null ? ", effort " + z.eff : "") + " (" + e.pts.length + " séance" + (e.pts.length > 1 ? "s" : "") + ", " + trend + ")" };
  }).sort((x, y) => y.n - x.n);
}

/* ---------- Note du pax, sur 20 ---------- */

function paxScore(p, st) {
  st = st || paxStatus(p);
  const recent = p.sessions.filter(s => daysSince(s.date) !== null && daysSince(s.date) <= 28);
  const sets = [];
  recent.forEach(s => s.items.forEach(i => i.sets.forEach(x => { if (x.done) sets.push(x); })));
  const parts = [];
  // Assiduité : séances faites sur attendues depuis le début du cycle
  const assid = st.parSeances ? (st.expected14 ? Math.min(1, st.last14 / st.expected14) : null) : st.expectedNow ? Math.min(1, st.done / st.expectedNow) : (st.done ? 1 : null);
  parts.push({ key: "assiduite", label: "Assiduité", w: 0.4, v: assid, detail: st.parSeances ? st.last14 + " en 14 jours, rythme visé " + st.perWeek + " par semaine" : st.expectedNow ? st.done + " faites sur " + st.expectedNow + " attendues" : "Pas encore d'attendu" });
  // Progression : exercices en hausse ou devenus plus faciles
  const prog = progressionSummary(p).filter(x => x.n > 1);
  const up = prog.filter(x => /en hausse|plus facile/.test(x.text)).length;
  parts.push({ key: "progression", label: "Progression", w: 0.3, v: prog.length ? up / prog.length : null, detail: prog.length ? up + " exercices sur " + prog.length + " progressent" : "Pas assez de séances" });
  // Qualité : séries propres
  const clean = sets.length ? sets.filter(x => x.clean).length / sets.length : null;
  parts.push({ key: "qualite", label: "Qualité", w: 0.2, v: clean, detail: sets.length ? Math.round(clean * 100) + " % de séries propres" : "Pas de série" });
  // Effort : idéal entre 6 et 8
  const eff = sets.map(x => x.effort).filter(e => e !== null && e !== undefined);
  const avgEff = eff.length ? eff.reduce((a, b) => a + b, 0) / eff.length : null;
  const effScore = avgEff === null ? null : avgEff >= 6 && avgEff <= 8 ? 1 : Math.max(0, 1 - Math.min(Math.abs(avgEff - 6), Math.abs(avgEff - 8)) / 4);
  parts.push({ key: "effort", label: "Effort", w: 0.1, v: effScore, detail: avgEff === null ? "Pas d'effort noté" : "Moyenne " + String(Math.round(avgEff * 10) / 10).replace(".", ",") + "/10 (idéal 6 à 8)" });
  const known = parts.filter(x => x.v !== null);
  const wsum = known.reduce((a, x) => a + x.w, 0);
  const note = wsum ? Math.round(known.reduce((a, x) => a + x.v * x.w, 0) / wsum * 200) / 10 : null;
  const fe = recent.map(s => s.feeling).filter(x => x !== null && x !== undefined);
  const pains = (p.pains || []).filter(x => daysSince(x.date) !== null && daysSince(x.date) <= 28).length;
  return { note: note, parts: parts, feeling: fe.length ? Math.round(fe.reduce((a, b) => a + b, 0) / fe.length * 10) / 10 : null, pains: pains, sessions28: recent.length };
}

/* ---------- Suivi global : étapes et ce qu'il reste ---------- */

function paxSteps(p) {
  const st = paxStatus(p), testIn = p.tests.length > 0;
  return [
    { label: "Invité", ok: !!p.invitedAt || !!p.connectedAt },
    { label: "App installée", ok: !!p.connectedAt },
    { label: testIn ? "Test reçu" : p.testSentAt ? "Test demandé" : "Test", ok: testIn, half: !testIn && !!p.testSentAt },
    { label: p.programSentAt && p.programDirty ? "Modifs à envoyer" : "Programme envoyé", ok: !!p.programSentAt && !p.programDirty, half: !!p.programSentAt && !!p.programDirty },
    { label: p.programSentAt ? (st.cycleOver ? "Cycle terminé" : st.parSeances ? st.done + "/" + st.planned + " séances" : "Semaine " + st.week + "/" + st.weeks) : "Cycle", ok: !!p.programSentAt && st.cycleOver, half: !!p.programSentAt && !st.cycleOver }
  ];
}

/* Couleur d'état d'un pax : urgent (rouge), todo (à faire), wait (en attente de lui), ok */
function paxTone(p, st) {
  st = st || paxStatus(p);
  const pend = (p.proposals || []).some(x => x.status === "pending");
  if (st.late >= 2 || relanceFor(p, st) && !/mesure/i.test(relanceFor(p, st).why)) return "urgent";
  if (!p.programSentAt && !p.connectedAt) return "wait";
  if (p.draft || pend || (p.programSentAt && p.programDirty) || (!p.programSentAt && p.tests.length) || st.cycleOver || st.late) return "todo";
  return p.programSentAt ? "ok" : "wait";
}
const TONE_ORDER = { urgent: 0, todo: 1, wait: 2, ok: 3 };

/* Ce qu'il reste au pax dans son cycle : nombre, ordre des prochaines séances et leur contenu */
function remainingPlan(p, st) {
  st = st || paxStatus(p);
  const prog = p.program;
  if (!prog || !p.programSentAt) return null;
  const nums = Array.from(new Set(prog.sessions.map(s => s.num))).sort((a, b) => a - b);
  const left = Math.max(0, st.planned - st.done);
  const order = [];
  let n = st.next;
  for (let i = 0; i < Math.min(left, 12); i++) { order.push(n); n = nums[(nums.indexOf(n) + 1) % nums.length]; }
  const lib = exMapAll();
  const next = prog.sessions.filter(s => s.num === st.next).map(s => ({ lieu: s.lieu, title: s.title,
    items: s.items.map(i => ({ name: lib[i.exId] ? lib[i.exId].name : i.exId, ex: lib[i.exId], sets: i.sets, target: i.target })) }));
  const daysLeft = st.end ? Math.max(0, Math.ceil((new Date(st.end) - Date.now()) / 86400000)) : null;
  const deloadFrom = prog.deload && !st.parSeances && (p.cycleStartAt || p.programSentAt) ? new Date(new Date(p.cycleStartAt || p.programSentAt).getTime() + (st.weeks - 1) * 7 * 86400000).toISOString() : null;
  return { left: left, order: order, next: next, daysLeft: daysLeft, perWeekNeeded: daysLeft ? Math.round(left / daysLeft * 70) / 10 : null, deloadFrom: deloadFrom };
}

/* ---------- Profil du pax : âge, sexe, corps, objectif, contraintes ---------- */

const GOALS = {
  masse: { label: "Prise de muscle", reps: [6, 12], cardio: 0.5, rest: "1 min 30 à 2 min entre les séries", sets: 4 },
  perte: { label: "Perte de poids", reps: [10, 15], cardio: 1.5, rest: "45 s à 1 min, enchaîne les exercices", sets: 3 },
  forme: { label: "Remise en forme et santé", reps: [8, 15], cardio: 1, rest: "1 min 30", sets: 3 },
  force: { label: "Force et street workout", reps: [3, 8], cardio: 0.75, rest: "2 à 3 min sur les exercices principaux", sets: 5 },
  prepa: { label: "Préparation physique", reps: [5, 10], cardio: 1.25, rest: "1 min 30", sets: 4 }
};
const GOAL_WORDS = [
  ["force", /force|street|traction|calisth|muscle.?up|front.?lever|planche de face|handstand|poirier/i],
  ["masse", /masse|muscl|grossir|prendre du poids|volume|gonfler|hypertroph|carrure|pecs|biceps/i],
  ["perte", /perdre|maigr|perte|minci|sécher|secher|sèche|ventre|graisse|gras|kilos|silhouette/i],
  ["prepa", /prépa|prepa|concours|militaire|armée|pompier|police|gendarm|match|compét|trail|marathon|semi|course à pied|endurance/i],
  ["forme", /forme|santé|sante|dos|mobilit|souplesse|bien.?être|énergie|energie|tonus|bouger|posture/i]
];
const ZONE_WORDS = [
  ["Genou gauche", /genou/i], ["Épaule gauche", /épaule|epaule/i], ["Bas du dos", /dos|lombai|hernie|sciatique|lumbago/i],
  ["Poignet gauche", /poignet/i], ["Coude gauche", /coude/i], ["Cheville gauche", /cheville|entorse/i], ["Hanche gauche", /hanche/i]
];
const RISKY = new Set(["pistol", "nordic", "pompes-poirier", "pompes-archer", "tractions-archer", "rowing-archer", "orteils-barre", "pompes-claquees", "squat-saute", "burpees"]);
const JUMPS = { "saut-vertical": "step-up", "saut-longueur": "step-up", "box-jump": "step-up", "squat-saute": "squat-tempo", "pompes-claquees": "pompes-tempo", "burpees": "bear-crawl" };

function ageFrom(birth) {
  const b = Date.parse(birth || ""); if (isNaN(b)) return null;
  const a = Math.floor((Date.now() - b) / (365.25 * 86400000)); return a > 5 && a < 100 ? a : null;
}
function goalFromText(t) { for (const [k, re] of GOAL_WORDS) if (re.test(t || "")) return k; return null; }

/* Tout ce que l'app sait du pax, d'où ça vient, et les précautions qui en découlent. */
function paxProfile(p, test) {
  const t = test || (p.tests || []).filter(x => !x.blocked).slice(-1)[0] || null, v = (t && t.values) || {};
  const ov = p.coachProfile || {}, mes = v.mesures || {}, fin = v.fin || {}, sante = v.sante || {};
  const lm = typeof lastMeasure === "function" ? lastMeasure(p) : null;
  const num = x => (typeof x === "number" && x > 0 ? x : null);
  const age = ageFrom(ov.birth || (p.profile && p.profile.birth));
  const sex = ov.sex || (mes.sexe === "Femme" ? "F" : mes.sexe === "Homme" ? "H" : null);
  const height = num(mes.taille), weight = num(lm && lm.poids) || num(mes.poids), waist = num(lm && lm.tour) || num(mes.tour);
  const bmi = height && weight ? Math.round(weight / Math.pow(height / 100, 2) * 10) / 10 : null;
  const whtr = height && waist ? Math.round(waist / height * 100) / 100 : null;
  // Objectif : choix du coach, puis réponse du pax, puis ses mots, puis son corps.
  let goal = ov.goal || null, goalFrom = goal ? "choisi par toi" : "";
  const asked = Object.keys(GOALS).find(k => GOALS[k].label === fin.objectif);
  if (!goal && asked) { goal = asked; goalFrom = "réponse au test"; }
  if (!goal && goalFromText(fin.priorite)) { goal = goalFromText(fin.priorite); goalFrom = "d'après « " + String(fin.priorite).slice(0, 60) + " »"; }
  if (!goal) {
    if ((bmi && bmi >= 28) || (whtr && whtr >= 0.55)) { goal = "perte"; goalFrom = "déduit : IMC " + (bmi || "?") + (whtr ? ", tour de taille / taille " + whtr : ""); }
    else if (bmi && bmi < 20 && (age === null || age < 40)) { goal = "masse"; goalFrom = "déduit : IMC " + bmi; }
    else { goal = "forme"; goalFrom = t ? "par défaut" : "par défaut, pas de test"; }
  }
  const sessions = Math.max(2, Math.min(5, Math.round(ov.sessions || num(fin.seances) || 3)));
  const zones = new Set(ov.protect || []);
  [sante.douleur, sante.blessure, fin.gene].forEach(txt => { if (txt && !/^\s*(aucune?|rien|non|ras|néant)\s*$/i.test(txt)) ZONE_WORDS.forEach(([z, re]) => { if (re.test(txt)) zones.add(z); }); });
  (p.pains || []).filter(x => daysSince(x.date) !== null && daysSince(x.date) <= 30 && x.intensity >= 4).forEach(x => zones.add(x.zone.replace("droit", "gauche").replace("droite", "gauche")));
  const senior = age !== null && age >= 50, heavy = bmi !== null && bmi >= 30;
  const kneeOrAnkle = [...zones].some(z => /Genou|Cheville|Hanche/.test(z));
  const noJump = !!ov.noJump || senior || heavy || kneeOrAnkle || zones.has("Bas du dos");
  const cautions = [];
  if (senior) cautions.push(age + " ans : pas de sauts, exercices les plus exigeants évités, progression plus douce, équilibre à chaque séance jambes");
  else if (age !== null && age >= 40) cautions.push(age + " ans : progression d'une répétition à la fois");
  if (heavy) cautions.push("IMC " + bmi + " : pas de sauts pour protéger les articulations");
  if (kneeOrAnkle && !senior) cautions.push("Genou, cheville ou hanche à protéger : pas de sauts");
  if (zones.size) cautions.push("Zones à protéger : " + [...zones].map(z => z.replace(" gauche", "")).join(", ") + " : version plus facile sur les exercices qui les chargent");
  if (sante.traitement) cautions.push("Traitement déclaré : " + sante.traitement + ". Vérifie avec lui avant d'augmenter.");
  if (num(sante.sommeil) !== null && sante.sommeil < 6) cautions.push("Sommeil court (" + sante.sommeil + " h) : récupération à surveiller");
  return { age, sex, height, weight, waist, bmi, whtr, restHr: num(mes.pouls), goal, goalFrom, sessions, materiel: fin.materiel || "", zones: [...zones],
    senior, heavy, noJump, cautions, hasTest: !!t, gentle: age !== null && age >= 40, cap: GOALS[goal].reps[1] };
}

/* Adapte un programme au profil. fromTest : on règle aussi séries et répétitions sur l'objectif.
   Sinon (cycle suivant), seulement la sécurité : sauts, exercices risqués, zones à protéger. */
function adaptProgram(prog, prof, why, fromTest) {
  const lib = exMapAll(), G = GOALS[prof.goal], name = id => (lib[id] ? lib[id].name : id);
  const familiesHurt = new Set();
  prof.zones.forEach(z => (PAIN_PATTERNS[z] || []).forEach(f => familiesHurt.add(f)));
  const kneeHurt = prof.zones.some(z => /Genou|Cheville|Hanche/.test(z));
  const swaps = [], dropped = [];
  prog.sessions.forEach(s => {
    const keep = [];
    s.items.forEach(it => {
      const before = it.exId;
      if (prof.noJump && JUMPS[it.exId]) {
        // Genou, cheville ou hanche : on retire les sauts. Sinon : version sans impact.
        if (kneeHurt || !lib[JUMPS[it.exId]]) { dropped.push(name(before)); return; }
        it.exId = JUMPS[it.exId]; it.target = 10; it.note = "Remplace les sauts : monte lentement, sans élan";
      }
      let guard = 0;
      while (prof.senior && RISKY.has(it.exId) && guard++ < 4) { const e = ladderStep(it.exId, -1, s.lieu, lib); if (!e) break; it.exId = e.id; }
      const L = ladderOf(it.exId);
      if (L && familiesHurt.has(L.key) && !it.protected) { const e = ladderStep(it.exId, -1, s.lieu, lib); if (e) it.exId = e.id; it.protected = true; it.note = (it.note ? it.note + ". " : "") + "Zone à protéger : amplitude sans douleur"; }
      // Pas deux fois le même exercice dans une séance
      if (keep.some(k => k.exId === it.exId)) {
        const alt = typeof nextVariant === "function" ? nextVariant(it.exId, s.lieu, lib, new Set(keep.map(k => k.exId))) : null;
        if (alt) it.exId = alt.id; else { dropped.push(name(before)); return; }
      }
      if (it.exId !== before) swaps.push(name(before) + " → " + name(it.exId));
      keep.push(it);
    });
    s.items = keep;
    // Équilibre à chaque séance jambes après 50 ans
    if (prof.senior && /Jambes/.test(s.title || "") && !s.items.some(i => /equilibre|mini-squat-yf/.test(i.exId)) && lib["equilibre-yf"]) s.items.push({ exId: "equilibre-yf", sets: 3, target: 20, note: "" });
  });
  if (swaps.length) why.push("Profil : " + swaps.length + " exercice" + (swaps.length > 1 ? "s adaptés" : " adapté") + " par sécurité (" + swaps.slice(0, 6).join(", ") + (swaps.length > 6 ? "…" : "") + ").");
  if (dropped.length) why.push("Profil : retiré par sécurité : " + Array.from(new Set(dropped)).join(", ") + ".");
  if (fromTest) {
    const ups = [];
    prog.sessions.forEach(s => s.items.forEach((it, idx) => {
      let e = lib[it.exId]; if (!e || NO_PROGRESSION.has(it.exId) || POWER.has(it.exId)) return;
      if (e.unit === "m") { it.sets = Math.max(3, Math.round(it.sets * G.cardio)); return; }
      if (e.unit !== "reps") return;
      const L = ladderOf(it.exId), main = !!L && MAIN_LADDERS.has(L.key);
      const hi = Math.min(G.reps[1], repCap(prof, it.exId)), lo = main ? G.reps[0] : Math.min(Math.max(G.reps[0], 8), hi);
      // Trop facile pour la fourchette de l'objectif : version plus dure. Trop dur : version plus facile.
      if (it.target > hi) { const h2 = ladderStep(it.exId, 1, s.lieu, lib); if (h2 && !(prof.senior && RISKY.has(h2.id)) && !s.items.some(k => k.exId === h2.id)) { ups.push(name(it.exId) + " → " + h2.name); it.exId = h2.id; it.target = Math.max(lo, restartReps(prof)); } else it.target = hi; }
      else if (it.target < lo && prof.goal !== "force") { const e2 = ladderStep(it.exId, -1, s.lieu, lib); if (e2 && !s.items.some(k => k.exId === e2.id)) { it.exId = e2.id; it.target = lo; } }
      if (idx < 2) it.sets = prof.senior ? Math.min(G.sets, 3) : G.sets;
    }));
    if (ups.length) why.push("Objectif : version plus dure pour rester dans la fourchette (" + ups.join(", ") + ").");
    prog.goal = prof.goal;
    why.unshift("Objectif : " + G.label.toLowerCase() + " (" + prof.goalFrom + "). Répétitions entre " + G.reps[0] + " et " + G.reps[1] + ", repos " + G.rest + (G.cardio !== 1 ? ", cardio " + (G.cardio > 1 ? "augmenté" : "réduit") : "") + ".");
    prog.perWeek = prof.sessions;
    why.push(prof.sessions + " séance" + (prof.sessions > 1 ? "s" : "") + " par semaine.");
  }
  prof.cautions.forEach(c => why.push("Précaution : " + c + "."));
  return prog;
}

const MAIN_LADDERS = new Set(["poussee", "verticale", "dips", "tirage", "tirageMaison", "traction", "squat", "pont", "ischios"]);
/* Plafond de répétitions avant de passer à la version plus dure, selon l'objectif. */
function repCap(prof, exId) {
  const L = ladderOf(exId), main = !!L && MAIN_LADDERS.has(L.key);
  return { force: main ? 8 : 12, prepa: main ? 10 : 12, masse: 12, perte: 15, forme: 15 }[prof.goal] || 12;
}
/* Répétitions de départ sur une version plus dure. */
function restartReps(prof) { return { force: 5, masse: 6, prepa: 6, perte: 8, forme: 8 }[prof.goal] || 6; }
