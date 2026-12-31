"use strict";
/* Variantes de même difficulté, pour varier sans perdre le niveau.
   Principe : changer de variante une fois par cycle (ou quand le pax stagne), pas à chaque séance. */

const VARIANT_EXERCISES = [
  // Poussée horizontale
  mkEx("pompes-tempo", "Pompes descente en 3 temps", "reps", null, "les deux", "Grand pectoral, triceps, dentelé antérieur",
    "Descends en 3 temps en gardant le corps gainé, pousse fort en remontant. Les omoplates s'écartent en haut.", "Accélérer la descente en fin de série."),
  mkEx("pompes-pause", "Pompes avec pause en bas", "reps", null, "les deux", "Grand pectoral, triceps",
    "Poitrine à un poing du sol, tiens 2 temps sans t'affaisser, puis remonte d'un coup.", "Poser le ventre au sol pendant la pause."),
  mkEx("pompes-larges", "Pompes mains larges", "reps", null, "les deux", "Grand pectoral (portion externe), deltoïdes antérieurs",
    "Mains une fois et demie plus larges que les épaules, coudes à 45°. La poitrine descend entre les mains.", "Coudes complètement ouverts à 90°."),
  mkEx("pompes-diamant", "Pompes mains serrées", "reps", null, "les deux", "Triceps, grand pectoral (portion interne)",
    "Mains rapprochées sous le sternum, coudes qui frôlent les côtes. Le triceps pousse.", "Coudes qui s'ouvrent, bassin qui tombe."),
  mkEx("pompes-pseudo-planche", "Pompes mains au niveau des hanches", "reps", null, "les deux", "Deltoïdes antérieurs, grand pectoral, biceps (gainage)",
    "Mains tournées vers l'extérieur, au niveau du bas des côtes. Penche les épaules vers l'avant, bras qui restent près du corps.", "Épaules qui reculent au-dessus des mains."),
  mkEx("pompes-claquees", "Pompes explosives", "reps", null, "les deux", "Grand pectoral, triceps (puissance)",
    "Descends contrôlé puis pousse si fort que les mains décollent. Réception bras souples.", "Réception bras tendus, dos cambré."),
  // Poussée verticale
  mkEx("pike-tempo", "Pompes pike descente en 3 temps", "reps", null, "les deux", "Deltoïdes antérieurs, triceps",
    "Hanches hautes, la tête descend en 3 temps entre les mains, les épaules poussent le sol loin de toi.", "Hanches qui descendent pendant la série."),
  mkEx("pike-chaise-pause", "Pompes pike pieds sur chaise, pause en bas", "reps", null, "maison", "Deltoïdes, triceps, trapèzes",
    "Pieds sur une chaise, tête à un poing du sol, tiens 1 temps puis pousse.", "Rebondir en bas."),
  mkEx("poirier-tenu", "Poirier face au mur tenu", "s", null, "les deux", "Deltoïdes, trapèzes, gainage, poignets",
    "Ventre face au mur, bras tendus, épaules poussées vers les oreilles, corps aligné.", "Dos cambré, coudes fléchis.", 60),
  // Dips
  mkEx("dips-chaise-tempo", "Dips sur chaise descente en 3 temps", "reps", null, "maison", "Triceps, deltoïdes antérieurs",
    "Descends en 3 temps jusqu'à 90° au coude, épaules loin des oreilles, remonte bras tendus.", "Épaules qui montent."),
  mkEx("dips-barres-tempo", "Dips aux barres descente en 3 temps", "reps", null, "salle", "Triceps, grand pectoral",
    "Descends en 3 temps, buste légèrement penché, remonte en verrouillant les coudes.", "Rebondir en bas."),
  // Tirage horizontal
  mkEx("rowing-table-pause", "Rowing sous une table, pause en haut", "reps", null, "maison", "Grand dorsal, rhomboïdes, biceps",
    "Tire la poitrine au bord de la table, tiens 2 temps omoplates serrées. Vérifie que la table ne bascule pas.", "Table légère, bassin qui tombe."),
  mkEx("rowing-inv-supination", "Rowing inversé paumes vers toi", "reps", null, "salle", "Grand dorsal, biceps, rhomboïdes",
    "Prise paumes vers toi, coudes près du corps. Tire la barre vers le bas des côtes.", "Hausser les épaules."),
  mkEx("rowing-inv-pause", "Rowing inversé, pause en haut", "reps", null, "salle", "Rhomboïdes, trapèzes moyens, grand dorsal",
    "Corps gainé, poitrine à la barre, tiens 2 temps en serrant les omoplates.", "Pause en laissant tomber le bassin."),
  // Tirage vertical
  mkEx("tractions-isometriques", "Tractions tenues menton au-dessus", "s", null, "salle", "Grand dorsal, biceps, trapèzes inférieurs",
    "Monte (saut ou banc), menton au-dessus de la barre, épaules basses. Tiens le plus longtemps possible.", "Menton qui pose sur la barre.", 30),
  mkEx("tractions-supination", "Tractions paumes vers toi", "reps", null, "salle", "Grand dorsal, biceps",
    "Mains largeur d'épaules, paumes vers toi. Coudes vers les hanches, poitrine vers la barre.", "Élan, demi-amplitude."),
  mkEx("tractions-pause", "Tractions avec pause en haut", "reps", null, "salle", "Grand dorsal, trapèzes inférieurs, biceps",
    "Tiens 2 temps menton au-dessus de la barre, redescends en 3 temps.", "Relâcher les épaules en haut."),
  // Jambes
  mkEx("squat-sumo-lent", "Squat pieds écartés, descente lente", "reps", null, "les deux", "Adducteurs, grand fessier, quadriceps",
    "Pieds larges, pointes ouvertes. Descends en 3 temps, genoux poussés dans l'axe des pieds.", "Genoux qui rentrent."),
  mkEx("squat-tempo", "Squats descente en 4 temps", "reps", null, "les deux", "Quadriceps, fessiers",
    "Descends en 4 temps, sans pause en bas, remonte en poussant tout le pied.", "Talons qui décollent."),
  mkEx("fentes-arriere", "Fentes arrière", "reps", "Gauche = pied gauche devant", "les deux", "Quadriceps, grand fessier, moyen fessier",
    "Recule un pied, genou arrière à un poing du sol, buste droit. La jambe avant ramène le corps.", "Genou avant qui rentre, buste qui bascule."),
  mkEx("step-up", "Montées sur une chaise", "reps", "Gauche = pied gauche sur la chaise", "les deux", "Quadriceps, grand fessier",
    "Pied entier sur une chaise calée. Monte en poussant avec la jambe du haut, sans élan de celle du bas. Redescends lentement.", "Pousser avec le pied au sol."),
  mkEx("fente-pause", "Squat bulgare avec pause en bas", "reps", "Gauche = pied gauche devant", "les deux", "Quadriceps, grand fessier",
    "Pied arrière sur une chaise, tiens 2 temps en bas, genou arrière près du sol.", "Rebondir."),
  mkEx("skater-squat", "Squat patineur assisté", "reps", G_PIED_SOL, "les deux", "Quadriceps, grand fessier, stabilisateurs",
    "Sur une jambe, l'autre pliée derrière. Descends jusqu'à poser le genou arrière sur un coussin, une main au mur si besoin.", "Tomber sur le genou."),
  mkEx("squat-saute", "Squats sautés", "reps", null, "les deux", "Quadriceps, fessiers, mollets (puissance)",
    "Demi-squat puis saute le plus haut possible, atterris en silence, genoux souples.", "Atterrir jambes tendues."),
  // Chaîne arrière
  mkEx("pont-1j-pause", "Pont fessier sur une jambe, pause en haut", "reps", G_PIED_SOL, "les deux", "Grand fessier, ischios",
    "Monte à l'alignement, tiens 2 temps en serrant le fessier, bassin à niveau.", "Cambrer en haut."),
  mkEx("pont-marche-talons", "Pont, marche des talons", "reps", null, "les deux", "Ischio-jambiers, grand fessier",
    "En pont, avance les talons à petits pas puis reviens, bassin toujours haut. Un aller-retour = 1 répétition.", "Bassin qui descend."),
  mkEx("bird-dog", "Bird dog", "reps", "Gauche = bras gauche et jambe droite tendus", "les deux", "Érecteurs du rachis, fessiers, gainage",
    "À quatre pattes, allonge bras et jambe opposés sans tourner le bassin. Tiens 2 temps.", "Cambrer, bassin qui tourne."),
  // Tronc
  mkEx("crunch-inverse", "Enroulement du bassin", "reps", null, "les deux", "Grand droit (partie basse)",
    "Sur le dos, genoux pliés. Enroule le bassin vers les côtes en décollant les fesses, redescends lentement.", "Lancer les jambes."),
  mkEx("hollow-rocks", "Balanciers en hollow body", "reps", null, "les deux", "Grand droit, transverse",
    "En position hollow body, balance d'avant en arrière sans perdre la forme du corps.", "Le corps qui se plie au milieu."),
  mkEx("planche-avant", "Planche sur les avant-bras", "s", null, "les deux", "Transverse, grand droit, gainage global",
    "Coudes sous les épaules, rentre le bassin et serre les fessiers, corps aligné.", "Hanches qui tombent ou qui montent.", 90),
  mkEx("copenhague-genou", "Planche latérale Copenhague, genou sur chaise", "s", "Gauche = appui sur l'avant-bras gauche", "les deux", "Adducteurs, obliques",
    "Genou du dessus sur une chaise, l'autre jambe libre. Monte le bassin à l'alignement.", "Hanche qui descend.", 45),
  mkEx("bear-crawl", "Marche de l'ours", "reps", null, "les deux", "Gainage, épaules, coordination",
    "À quatre pattes, genoux à 2 cm du sol, avance main et pied opposés. Dos plat. 1 pas de chaque côté = 1 répétition.", "Genoux qui touchent, bassin haut."),
  // Cardio
  mkEx("burpees", "Burpees", "reps", null, "les deux", "Cardio, corps entier",
    "Mains au sol, pieds en arrière, pompe, pieds vers les mains, saut. Rythme régulier.", "Dos qui s'arrondit à la réception.")
];
VARIANT_EXERCISES.forEach(e => { if (!SMART_EXERCISES.some(x => x.id === e.id)) SMART_EXERCISES.push(e); });

/* Exercice de base de l'échelle -> variantes de même niveau */
const VARIANTS = {
  "pompes": ["pompes-tempo", "pompes-pause", "pompes-larges"],
  "pompes-pieds-sur": ["pompes-diamant"],
  "pompes-archer": ["pompes-pseudo-planche", "pompes-claquees"],
  "pike": ["pike-tempo"],
  "pike-chaise": ["pike-chaise-pause"],
  "poirier-negatif": ["poirier-tenu"],
  "dips-chaise": ["dips-chaise-tempo"],
  "dips-barres": ["dips-barres-tempo"],
  "rowing-table": ["rowing-table-pause"],
  "rowing-inv": ["rowing-inv-supination", "rowing-inv-pause"],
  "tractions-neg": ["tractions-isometriques"],
  "tractions": ["tractions-supination", "tractions-pause"],
  "squat-lent": ["squat-sumo-lent"],
  "squat-pause": ["squat-tempo"],
  "bulgare": ["fentes-arriere", "step-up"],
  "bulgare-4t": ["fente-pause"],
  "assis-debout-1j": ["skater-squat"],
  "pont-1j": ["pont-1j-pause"],
  "curl-ischios": ["pont-marche-talons"],
  "swimmers": ["bird-dog"],
  "enroulement": ["crunch-inverse"],
  "releves-sol": ["hollow-rocks"],
  "planche-lat-dyn": ["copenhague-genou"],
  "saut-vertical": ["squat-saute"],
  "mountain": ["bear-crawl"],
  "course-200": ["burpees"]
};
const VARIANT_BASE = {};
Object.keys(VARIANTS).forEach(b => VARIANTS[b].forEach(v => { VARIANT_BASE[v] = b; }));

/* Famille d'un exercice : la base et toutes ses variantes */
function variantFamily(exId) { const b = VARIANT_BASE[exId] || exId; return [b].concat(VARIANTS[b] || []); }

/* Prochaine variante de la famille, compatible avec le lieu, différente de l'actuelle et absente de la séance */
function nextVariant(exId, lieu, lib, taken) {
  const unit = lib[exId] ? lib[exId].unit : null;
  const fam = variantFamily(exId).filter(id => lib[id] && lib[id].unit === unit && (lib[id].lieu === "les deux" || lib[id].lieu === lieu || !lieu));
  if (fam.length < 2) return null;
  const i = fam.indexOf(exId);
  for (let k = 1; k < fam.length; k++) { const c = fam[(i + k) % fam.length]; if (!taken || !taken.has(c)) return lib[c]; }
  return null;
}

/* Zones de douleur -> mouvements à adapter */
const PAIN_PATTERNS = {
  "Genou gauche": ["squat", "pont", "mollets"], "Genou droit": ["squat", "pont", "mollets"],
  "Épaule gauche": ["poussee", "verticale", "dips", "traction"], "Épaule droite": ["poussee", "verticale", "dips", "traction"],
  "Coude gauche": ["dips", "traction", "tirage"], "Coude droit": ["dips", "traction", "tirage"],
  "Poignet gauche": ["poussee", "verticale"], "Poignet droit": ["poussee", "verticale"],
  "Bas du dos": ["extension", "ischios", "flexion"], "Hanche gauche": ["squat", "pont"], "Hanche droite": ["squat", "pont"],
  "Cheville gauche": ["mollets", "squat"], "Cheville droite": ["mollets", "squat"]
};

/* ---------- Cycle suivant : progression, variété, douleurs, semaine allégée ---------- */

/* Cycle court par défaut. En séances : le nombre de tours qui y correspond. Une durée réglée à la main est gardée. */
const SEMAINES = 3;
const tourDe = P => Math.max(1, new Set(P.sessions.map(s => s.num)).size);
const dureeAuto = P => (P.parSeances ? Math.max(1, Math.round((P.perWeek || tourDe(P)) * SEMAINES / tourDe(P))) : SEMAINES);
function dureeDefaut(P) { if (!P.dureeFixe) P.cycleWeeks = dureeAuto(P); }
/* Le test se refait toutes les 6 semaines, pas à chaque cycle. */
function testAFaire(p) { const t = p.tests[p.tests.length - 1], j = t ? daysSince(t.date) : null; return j === null || j >= 42; }

function itemHistory(p, s, exId) {
  return p.sessions.filter(d => d.num === s.num && d.lieu === s.lieu).sort((a, b) => (a.date < b.date ? -1 : 1))
    .map(d => d.items.find(i => i.exId === exId)).filter(Boolean).map(i => {
      const r = evalItem(i), done = i.sets.filter(x => x.done);
      // Fait : toutes les séries, ou une seule oubliée, au moins à l'objectif.
      return { avg: done.length ? done.reduce((a, x) => a + x.value, 0) / done.length : 0, maxEff: r.maxEff, clean: r.clean,
        allDone: (r.allDone || r.enough) && r.minDone >= i.target, minDone: r.minDone, total: totalFait(i), n: done.length };
    });
}
function startTarget(e, fallback) { return e.unit === "s" ? 20 : e.unit === "m" ? fallback + 100 : 6; }

function phraseCycle(P) {
  const n = tourDe(P), w = P.cycleWeeks;
  return (P.parSeances ? "Nouveau cycle de " + n * w + " séance" + (n * w > 1 ? "s" : "") + ", sans date de fin. " : "Nouveau cycle de " + w + " semaine" + (w > 1 ? "s" : "") + ". ")
    + (!P.deload ? "Pas de fin allégée : c'est un cycle sur deux." : (!P.parSeances ? "La dernière semaine est allégée" : n > 1 ? "Les " + n + " dernières sont allégées" : "La dernière est allégée") + " : une série de moins par exercice.");
}
function buildNextCycle(p) {
  const lib = exMapAll(), prog = JSON.parse(JSON.stringify(p.program)), st = paxStatus(p);
  const why = [], changes = [];
  const hurt = new Set(), hurtZones = new Set();
  (p.pains || []).filter(x => daysSince(x.date) !== null && daysSince(x.date) <= 21).forEach(x => { (PAIN_PATTERNS[x.zone] || []).forEach(k => hurt.add(k)); hurtZones.add(x.zone.toLowerCase()); });
  const lowAdh = st.expected14 >= 3 && st.last14 < st.expected14 / 2;
  const prof = paxProfile(p), flou = new Set((typeof doutes === "function" ? doutes(p) : []).filter(d => daysSince(d.date) <= 21).map(d => d.exId));
  const name = id => (lib[id] ? lib[id].name : id);
  const label = it => name(it.exId) + " " + it.sets + " × " + it.target;

  prog.sessions.forEach(s => {
    const taken = new Set(s.items.map(i => i.exId));
    const swap = (it, e, target) => { taken.delete(it.exId); it.exId = e.id; taken.add(e.id); it.target = target; };
    s.items.forEach((it, idx) => {
      const ex = lib[it.exId];
      if (!ex || NO_PROGRESSION.has(it.exId)) return;
      const before = label(it), L = ladderOf(it.exId), pattern = L ? L.key : null;
      const push = reason => changes.push({ lieu: s.lieu, num: s.num, text: before + " devient " + label(it), reason: reason });
      if (pattern && hurt.has(pattern)) {
        const e = ladderStep(it.exId, -1, s.lieu, lib);
        if (e && !taken.has(e.id) && e.unit === ex.unit) swap(it, e, it.target); else it.sets = Math.max(1, it.sets - 1);
        it.note = "Adapté à ta gêne : arrête si ça fait mal";
        return push("Gêne signalée (" + Array.from(hurtZones).join(", ") + ") sur ce type de mouvement : version plus facile ou une série de moins.");
      }
      if (flou.has(it.exId)) return; // il a écrit qu'il n'est pas sûr du geste : on ne touche à rien
      const hist = itemHistory(p, s, it.exId);
      if (!hist.length) return;
      const last = hist[hist.length - 1], prev = hist[hist.length - 2];
      const juste = h => h.allDone && h.clean && h.maxEff !== null && h.maxEff <= 7, strong = juste(last) && last.minDone >= it.target;
      const got = Math.max(it.target, last.minDone);
      const tooHard = (last.maxEff !== null && last.maxEff >= 9) || !last.allDone;
      const plateau = hist.length >= 3 && last.avg <= hist[hist.length - 3].avg;
      if (ex.unit === "m") {
        const e = juste(last) && last.n >= 7 && !lowAdh ? ladderStep(it.exId, 1, s.lieu, lib) : null; if (!e || taken.has(e.id)) return;
        const m = it.target + 100, sets = plusLoin(last.n * it.target, m); swap(it, e, m); it.sets = sets;
        return push(last.n + " répétitions propres, effort " + last.maxEff + " : on allonge la distance.");
      }
      if (strong && !lowAdh && (ex.unit === "reps" ? got >= repCap(prof, it.exId) - 2 : ex.unit === "s" && got >= 40)) {
        const e = ladderStep(it.exId, 1, s.lieu, lib);
        if (e && !taken.has(e.id)) { const was = it.target; swap(it, e, startTarget(e, it.target)); return push("Séries propres à " + got + (got > was ? " (prévu " + was + ")" : "") + ", effort " + last.maxEff + " : niveau suivant."); }
      }
      if (tooHard && prev && prev.maxEff !== null && prev.maxEff >= 9) {
        const e = ladderStep(it.exId, -1, s.lieu, lib);
        if (e && !taken.has(e.id) && e.unit === ex.unit) { swap(it, e, it.target); return push("Effort de 9 ou plus deux séances de suite : niveau en dessous pour consolider."); }
      }
      if (plateau || idx >= 2) {
        const e = nextVariant(it.exId, s.lieu, lib, taken);
        if (e && e.unit === ex.unit) {
          swap(it, e, ex.unit === "reps" ? Math.max(6, Math.min(12, it.target - 2)) : it.target);
          return push(plateau ? "Pas de progrès sur les 3 dernières séances : variante du même niveau pour relancer." : "Variété : variante du même niveau, l'exercice principal de la séance ne change pas.");
        }
      }
      if (lowAdh || ex.unit !== "reps") return;
      const saut = POWER.has(it.exId), cap = saut ? 6 : repCap(prof, it.exId), was2 = it.target, sets2 = it.sets, inc = last.maxEff <= 5 && !prof.gentle ? 2 : 1;
      if (strong && was2 < cap) it.target = Math.min(cap, got + inc);
      const fait = saut ? 0 : Math.max(0, ...hist.slice(-3).filter(juste).map(h => h.total)), to = auMoinsLeFait(it.sets, it.target, fait, cap, prof.gentle); it.sets = to.sets; it.target = to.target;
      if (it.target === was2 && it.sets === sets2) return;
      push(it.sets > sets2 ? "Il a déjà réussi " + fait + " répétitions au total : une série de plus pour avancer." : got > was2 ? "Il en a fait " + got + " au lieu de " + was2 + ", effort " + last.maxEff + " : on part du réel."
        : strong ? "Séries propres, effort " + last.maxEff + " : " + (it.target - was2 > 1 ? it.target - was2 + " répétitions" : "une répétition") + " de plus." : "Il a déjà réussi " + fait + " répétitions au total : on ne redescend pas.");
    });
  });

  if (p.programSentAt && !p.newCycle) prog.deload = !p.program.deload; // un cycle sur deux ; un cycle pas encore envoyé garde son réglage
  dureeDefaut(prog);
  why.push(phraseCycle(prog));
  why.push("Les deux premiers exercices de chaque séance gardent leur variante tant qu'il progresse ; les suivants changent de variante pour la variété.");
  if (hurtZones.size) why.push("Gêne récente : " + Array.from(hurtZones).join(", ") + ". Les mouvements concernés sont adaptés. Parle-lui-en avant d'envoyer.");
  if (lowAdh) why.push("Régularité faible (" + st.last14 + " séances en 14 jours) : pas de montée de niveau ce cycle.");
  const pushN = prog.sessions.reduce((a, s) => a + s.items.filter(i => { const L = ladderOf(i.exId); return L && ["poussee", "verticale", "dips"].includes(L.key); }).length, 0);
  const pullN = prog.sessions.reduce((a, s) => a + s.items.filter(i => { const L = ladderOf(i.exId); return L && ["traction", "tirage", "tirageMaison"].includes(L.key) || i.exId === "tractions-omo" || i.exId === "ytw"; }).length, 0);
  if (pullN < pushN) why.push("Équilibre : " + pushN + " exercices de poussée pour " + pullN + " de tirage. Pense à ajouter un tirage pour protéger ses épaules.");
  if (testAFaire(p)) why.push("Redemande-lui le test pendant ce cycle : ses résultats affineront le suivant.");
  if (changes.length) why.unshift(changes.length + " changement" + (changes.length > 1 ? "s" : "") + " d'après son historique (" + p.sessions.length + " séances).");
  if (flou.size) why.push("Pas de progression sur " + Array.from(flou).filter(Boolean).map(id => name(id).toLowerCase()).join(", ") + " : il a écrit qu'il n'est pas sûr du geste.");
  const keys = (p.proposals || []).filter(x => x.status === "pending").map(x => x.key);
  adaptProgram(prog, prof, why, false);
  return { kind: "cycle", program: prog, reasons: why, changes: changes, keys: keys, createdAt: new Date().toISOString(), forName: p.name };
}
