"use strict";
/* Ce que fait chaque muscle, dit simplement : il rapproche ses deux attaches.
   Les numéros sont ceux des muscles du corps 3D (tools/modele/corps.py). */

const MUSCLES = {
  1: { nom: "Grand pectoral", de: "Le sternum et la clavicule", a: "Le haut du bras, devant", geste: "Rapproche le bras du sternum.", sentir: "La poitrine qui se resserre vers le milieu, pas les épaules qui montent." },
  2: { nom: "Deltoïde antérieur", de: "La clavicule", a: "Le côté du bras, à mi-hauteur", geste: "Monte le bras devant toi et pousse au-dessus de la tête.", sentir: "L'avant de l'épaule qui pousse, la nuque qui reste longue." },
  3: { nom: "Deltoïde moyen", de: "L'os au sommet de l'épaule", a: "Le côté du bras, à mi-hauteur", geste: "Écarte le bras du corps.", sentir: "Le côté de l'épaule, sans hausser le trapèze." },
  4: { nom: "Deltoïde postérieur", de: "L'arête de l'omoplate", a: "Le côté du bras, à mi-hauteur", geste: "Tire le bras vers l'arrière.", sentir: "L'arrière de l'épaule quand le coude recule." },
  5: { nom: "Biceps", de: "L'omoplate, devant l'épaule", a: "L'avant-bras, juste sous le coude", geste: "Rapproche l'avant-bras de l'épaule et tourne la paume vers toi.", sentir: "Le devant du bras qui se raccourcit quand le coude plie." },
  6: { nom: "Triceps", de: "L'omoplate et l'arrière du bras", a: "La pointe du coude", geste: "Tend le coude.", sentir: "L'arrière du bras qui durcit en fin de poussée." },
  7: { nom: "Avant-bras", de: "Le coude", a: "Les doigts", geste: "Ferme la main et tient la prise.", sentir: "La poigne qui serre, le poignet qui reste droit." },
  8: { nom: "Trapèze supérieur", de: "La base du crâne et la nuque", a: "La clavicule et l'épaule", geste: "Monte l'épaule et aide à lever les bras au-dessus de la tête.", sentir: "Il aide, il ne doit pas prendre tout le travail." },
  9: { nom: "Trapèzes moyens et inférieurs", de: "La colonne, entre les omoplates", a: "L'omoplate", geste: "Rapproche les omoplates de la colonne et les fait descendre.", sentir: "Les omoplates qui glissent vers tes poches arrière." },
  10: { nom: "Grand dorsal", de: "Le bas du dos et le bassin", a: "Le haut du bras, côté intérieur", geste: "Rapproche le bras du bassin.", sentir: "Les coudes qui descendent vers les hanches, pas les mains qui tirent." },
  11: { nom: "Érecteurs du rachis", de: "Le bassin et le sacrum", a: "Les côtes et les vertèbres", geste: "Redresse la colonne et la tient droite.", sentir: "Deux colonnes qui durcissent de chaque côté du dos, nuque longue." },
  12: { nom: "Grand droit de l'abdomen", de: "Les côtes", a: "Le pubis, en bas du bassin", geste: "Rapproche les côtes du bassin.", sentir: "Le bas du dos qui s'arrondit. Si seules les hanches plient, ce sont les psoas qui travaillent." },
  13: { nom: "Obliques", de: "Les côtes, sur le côté", a: "Le bassin", geste: "Incline et tourne le buste, serre la taille.", sentir: "Le flanc du côté du sol qui te porte." },
  14: { nom: "Dentelé antérieur", de: "Les côtes, sous l'aisselle", a: "Le bord intérieur de l'omoplate", geste: "Écarte l'omoplate de la colonne et la plaque sur les côtes.", sentir: "En haut de la pompe, tu pousses le sol un peu plus loin." },
  15: { nom: "Grand fessier", de: "L'arrière du bassin", a: "L'arrière de la cuisse, en haut", geste: "Tend la hanche : la cuisse recule, le bassin avance.", sentir: "La fesse qui serre en haut, sans creuser le bas du dos." },
  16: { nom: "Moyen fessier", de: "Le côté du bassin", a: "Le côté de la hanche", geste: "Écarte la jambe et garde le bassin à niveau sur une jambe.", sentir: "Le côté de la hanche qui t'empêche de pencher." },
  17: { nom: "Quadriceps", de: "Le bassin et le haut de la cuisse", a: "Le haut du tibia, en passant par la rotule", geste: "Tend le genou.", sentir: "Le devant de la cuisse qui pousse le sol." },
  18: { nom: "Ischio-jambiers", de: "Le bas du bassin, sous la fesse", a: "Le haut du tibia, derrière le genou", geste: "Plie le genou et tend la hanche.", sentir: "L'arrière de la cuisse qui freine ou qui ramène le talon." },
  19: { nom: "Adducteurs", de: "Le bas du bassin, à l'intérieur", a: "L'intérieur de la cuisse", geste: "Rapproche les cuisses et stabilise la hanche.", sentir: "L'intérieur de la cuisse quand les pieds sont écartés." },
  20: { nom: "Mollets", de: "L'arrière du genou", a: "Le talon", geste: "Monte le talon : tu te mets sur la pointe.", sentir: "Le mollet qui se raccourcit en haut et s'étire en bas." },
  21: { nom: "Psoas", de: "Les vertèbres du bas du dos", a: "Le haut de la cuisse, à l'intérieur", geste: "Rapproche la cuisse du buste.", sentir: "Le pli de la hanche qui se ferme." },
  22: { nom: "Tibial antérieur", de: "Le devant du tibia", a: "Le dessus du pied", geste: "Relève la pointe du pied.", sentir: "Le devant du tibia." }
};
/* Regroupements lisibles pour le volume de travail */
const GROUPES = [["Pousser", [1, 2, 3, 6, 14]], ["Tirer", [10, 9, 4, 5, 7]], ["Tronc", [12, 13, 11, 21]], ["Jambes, devant", [17, 19]], ["Jambes, arrière", [15, 16, 18, 20]]];

/* Muscles d'un exercice : ceux de son animation, sinon lus dans le texte du coach. */
const MOTS_MUSCLES = [[/pectora/i, 1], [/delto[iï]des? ant|épaule/i, 2], [/delto[iï]des? post/i, 4], [/^(?!.*ant)(?!.*post).*delto[iï]de/i, 3], [/biceps(?! f)/i, 5], [/triceps(?! sur)/i, 6], [/doigts|préhension|avant-bras/i, 7], [/trap[eè]ze|rhombo/i, 9], [/dorsal/i, 10], [/érecteur|rachis|lombaire/i, 11],
  [/grand droit|abdom|transverse|gainage/i, 12], [/oblique|carré des/i, 13], [/dentelé/i, 14], [/moyen fess|stabilisateurs de h/i, 16], [/(grand )?fessier/i, 15], [/quadri/i, 17], [/ischio/i, 18], [/adduct/i, 19], [/sural|mollet|gastroc|soléaire|cheville/i, 20], [/psoas|fléchisseurs de hanche/i, 21]];
function musclesDe(ex) {
  if (!ex) return [];
  const a = typeof animDe === "function" ? animDe(ex.id, ex.name) : null;
  if (a && a.muscles && a.muscles.length) { const m = {}; a.muscles.forEach(([i, x]) => { m[i] = Math.max(m[i] || 0, x); }); return Object.keys(m).map(i => [Number(i), m[i]]).sort((p, q) => q[1] - p[1]); }
  const out = [];
  String(ex.muscles || "").split(",").forEach((t, i) => { const r = MOTS_MUSCLES.find(([re]) => re.test(t)); if (r && !out.some(o => o[0] === r[1])) out.push([r[1], i === 0 ? 1 : .6]); });
  return out;
}
/* Séries dures par muscle : une série compte pour l'intensité du muscle dans l'exercice. */
function chargeMuscles(items, lib, series) {
  const c = {};
  items.forEach(i => { const ex = lib[i.exId]; if (!ex || ex.unit === "m") return; const n = series(i); musclesDe(ex).forEach(([m, x]) => { if (x >= .5) c[m] = (c[m] || 0) + n * x; }); });
  return c;
}
const itemsFaits = (sessions, jours) => sessions.filter(s => jours === undefined || (daysSince(s.date) !== null && daysSince(s.date) <= jours)).flatMap(s => s.items);
const seriesFaites = i => i.sets.filter(x => x.done && x.value > 0).length / (i.sidesUsed ? 2 : 1);
function chargeSeances(sessions, lib, jours) { return chargeMuscles(itemsFaits(sessions, jours), lib, seriesFaites); }
/* Séries par groupe : une série compte une seule fois, pour son muscle principal. Sinon un pont fessier pèserait double face à un squat. */
function seriesParGroupe(items, lib, series) {
  const g = GROUPES.map(() => 0);
  items.forEach(i => { const ex = lib[i.exId]; if (!ex || ex.unit === "m") return; const k = musclesDe(ex).map(([m]) => GROUPES.findIndex(x => x[1].includes(m))).find(x => x >= 0); if (k !== undefined) g[k] += series(i); });
  return g;
}
function echelleCharge(c) { const max = Math.max(1, ...Object.values(c)), o = {}; Object.keys(c).forEach(k => { o[k] = c[k] > 0 ? .22 + .78 * c[k] / max : 0; }); return o; }
