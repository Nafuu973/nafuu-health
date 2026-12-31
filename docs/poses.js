"use strict";
/* Une animation par exercice. Une pose = bassin (p), orientation (r), dos (s), cibles des mains (m) et des chevilles (a).
   Sans suffixe : les deux côtés. Suffixe G ou D : un seul côté. Repère : x vers sa gauche, y vers le haut, z devant lui.
   Côté qui travaille = toujours le gauche ; l'app retourne l'image pour le droit. */

const ANIMS = (() => {
  const F = Fig, B = F.boite, U = F.tube, rd = Math.PI / 180;
  const SOL = .034, CH = .45;
  const o = (...a) => Object.assign({}, ...a);
  /* ----- Décors ----- */
  const chaise = (x, z, dos) => [B(x, CH - .02, z, .44, .04, .42)].concat([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => U([x + i * .19, 0, z + j * .18], [x + i * .19, CH - .03, z + j * .18], .015)),
    dos ? [B(x, CH + .40, z + dos * .20, .44, .22, .025), U([x - .19, CH, z + dos * .20], [x - .19, CH + .5, z + dos * .20], .013), U([x + .19, CH, z + dos * .20], [x + .19, CH + .5, z + dos * .20], .013)] : []);
  const banc = (z, l, h, x) => [B(x || 0, (h || CH) - .04, z, .34, .08, l || .9), U([(x || 0), 0, z - (l || .9) * .35], [(x || 0), (h || CH) - .08, z - (l || .9) * .35], .03), U([(x || 0), 0, z + (l || .9) * .35], [(x || 0), (h || CH) - .08, z + (l || .9) * .35], .03)];
  const bancT = (z, h) => [B(0, (h || CH) - .04, z, 1.0, .08, .36), U([-.38, 0, z], [-.38, (h || CH) - .08, z], .03), U([.38, 0, z], [.38, (h || CH) - .08, z], .03)];
  const barre = (y, z, l) => [U([-(l || .75), y, z], [(l || .75), y, z], .016), U([-(l || .75), 0, z], [-(l || .75), y + .02, z], .024), U([(l || .75), 0, z], [(l || .75), y + .02, z], .024)];
  const mur = z => [B(0, 1.05, z, 1.7, 2.1, .04, "#2c6b68")];
  const marche = (z, h) => [B(0, h / 2, z, .7, h, .34)];

  /* ----- Familles de positions ----- */
  // Debout, bras le long du corps
  const debout = q => o({ p: [0, .952, 0], a: [.125, .095, -.014], M: [.262, .925, .035], e: [.75, 0, -1] }, q);
  const hanches = { M: [.230, 1.055, .040], e: [1, .15, -.55], h: ["neutre", undefined, 78] }; // poings sur les hanches
  // Bras tendus devant, à hauteur d'épaule, quelle que soit la position du buste
  const devant = (q, h, x) => { const P = o(q, { m: undefined, M: undefined, mG: undefined, mD: undefined }), S = F.squelette(P).G.O[7]; return o(P, { m: [x ?? .15, S[1] + (h ?? .02), S[2] + .535], h: ["neutre", [-.5, -1, 0]], e: [.8, -1, 0] }); };
  // Gainage face au sol : hauteur des épaules, hauteur des chevilles
  const gainage = (sh, q, an) => { an = an ?? .135; const t = Math.asin((sh - an) / 1.34), d = [Math.sin(t), Math.cos(t)];
    return o({ p: [0, an + d[0] * .865, d[1] * .865], r: [90 - t / rd, 0, 0], a: [.07, an, 0], f: ["libre", 0, 0, 62], m: [.235, SOL, 1.245], h: ["sol"], e: [.75, .35, -.7], n: -12 }, q); };
  const pompe = (h, q, hh, dec) => ({ cam: [62, 9], seq: [[gainage((hh || 0) + .578, q, dec), 1, .25, 0], [gainage((hh || 0) + .225, q, dec), 1.3, .15, 1]] });
  // Sur le dos
  const dos = q => o({ p: [0, .115, 0], r: [-90, 0, 0], n: 0, m: [.33, .05, -.02], h: ["sol", [0, 0, 1]], e: [1, .1, 0], a: [.11, .095, .45], f: ["plat", 0], k: [.1, 1, .1] }, q);
  // Pont : épaules au sol (ou surélevées), bassin monté d'un angle
  const pont = (al, q, y0) => { const y = y0 ?? .115; return dos(o({ p: [0, y + .475 * Math.sin(al * rd), -.475 + .475 * Math.cos(al * rd)], r: [-(90 + al), 0, 0], n: y0 ? 10 : al * .9 }, q)); };
  // Sur le ventre
  const ventre = q => o({ p: [0, .125, 0], r: [90, 0, 0], n: -18, s: [-6, 0, 0], m: [.22, .08, .98], h: ["neutre"], e: [.8, .5, 0], a: [.10, .075, -.855], f: ["libre", 72], k: [.1, -1, 0] }, q);
  // Sous une barre basse, corps aligné
  const sous = (sh, q, an, za) => { an = an ?? .075; za = za ?? 1.24; const t = Math.asin((sh - an) / 1.34); return o({ p: [0, an + Math.sin(t) * .865, za - Math.cos(t) * .865], r: [-(90 - t / rd), 0, 0], n: 8, a: [.09, an, za], f: ["libre", 8], k: [.1, 1, 0], e: [.75, -1, 0] }, q); };
  // Pendu
  const HB = 2.24;
  const pendu = q => o({ p: [0, 1.105, -.02], n: 0, m: [.27, HB - .015, 0], h: ["barre", [0, 0, 1]], e: [.8, -.4, .25], A: [.10, .15, -.10], k: [.1, 0, 1], f: ["libre", 42] }, q);
  const menton = q => pendu(o({ p: [0, 1.625, -.13], r: [-10, 0, 0], n: -8, A: [.10, .17, -.14] }, q));
  // À quatre pattes
  const quatre = q => o({ p: [0, .50, 0], r: [86, 0, 0], n: -10, m: [.19, SOL, .47], h: ["sol"], e: [.4, 0, -1], a: [.10, .075, -.40], f: ["libre", 80], k: [0, -1, .3] }, q);
  // Accroupi
  const accroupi = (y, z, pi, q) => o({ p: [0, y, z], r: [pi, 0, 0], s: [4, 0, 0], n: -pi * .55, a: [.155, .095, -.014], f: ["plat", 0, 14], k: [.42, 0, 1], m: [.13, y + .52, .46], h: ["neutre"], e: [.7, -1, 0] }, q);
  // Planche latérale, appui avant-bras gauche. b = bassin qui descend
  const lat = (b, q) => { const t = 17 * rd, A = .11; return o({ p: [0, A + Math.sin(t) * .865 - b, Math.cos(t) * .865], r: [73, 0, 0, -90], s: [0, -b * 150, 0], mG: [-.255, .040, 1.31], hG: ["sol", [-1, 0, .12]], eG: [.4, -1, 0], MD: [-.205, 1.05, .05], hD: ["neutre", undefined, 40], eD: [-1, .1, -.5], aG: [.01, .05, 0], aD: [-.02, .13, 0], fG: ["libre", 0], fD: ["libre", 0], k: undefined, n: 0 }, q); };

  const T3 = [3, .1, 1, .35], T4 = [4, .1, 1, .35];
  const cycle = (A, Bp, t, cam, obj, plus) => { t = t || [1.3, .15, 1, .3]; return o({ cam: cam || [55, 9], objets: obj || [], seq: [[A, t[2], t[3], 0], [Bp, t[0], t[1], 1]] }, plus); };
  // Position tenue : on y entre, on tient, on sort
  const tenue = (A, Bp, cam, obj, plus) => o({ cam: cam || [60, 9], objets: obj || [], tenue: true, seq: [[A, 1.2, .5, 0], [Bp, 1.2, 4.5, 1]] }, plus);

  const E = {};
  /* ===== Pousser ===== */
  E.pompes = pompe();
  E["pompes-tempo"] = o(pompe(), { seq: [[gainage(.578), 1, .3, 0], [gainage(.225), 3, .1, 1]], temps: 3 });
  E["pompes-pause"] = o(pompe(), { seq: [[gainage(.578), .9, .3, 0], [gainage(.225), 1.2, 2, 1]] });
  E["pompes-larges"] = pompe(0, { m: [.40, SOL, 1.24], e: [1, .2, -.4] });
  E["pompes-diamant"] = pompe(0, { m: [.055, SOL, 1.19], h: ["sol", [-.6, 0, 1]], e: [.45, .2, -1] });
  E["pompes-pseudo-planche"] = { cam: [62, 9], seq: [[gainage(.555, { m: [.25, SOL, 1.05], h: ["sol", [1, 0, .2]] }), 1, .25, 0], [gainage(.245, { m: [.25, SOL, 1.05], h: ["sol", [1, 0, .2]], e: [.5, .3, -1] }), 1.3, .15, 1]] };
  E["pompes-claquees"] = { cam: [62, 9], seq: [[gainage(.56), .25, .4, 0], [gainage(.225), 1.0, .05, 1], [gainage(.70, { m: [.20, .20, 1.24] }), .28, .02, .3]] };
  E["pompes-inclinees"] = { cam: [70, 7], objets: chaise(0, 1.32, 1), seq: [[gainage(1.00, { m: [.21, CH + SOL, 1.17], a: [.07, .135, .10], p: undefined }), 1, .25, 0], [gainage(.68), 1.3, .15, 1]] };
  E["pompes-inclinees"].seq = [1.0, .665].map((sh, i) => { const g = gainage(sh); return [o(g, { m: [.21, CH + SOL, 1.13] }), i ? 1.3 : 1, .2, i]; });
  E["pompes-pieds-sur"] = o(pompe(0, { m: [.235, SOL, 1.27] }, 0, CH + .135), { objets: chaise(0, .02) });
  { const w = { mG: [.50, SOL, 1.22], mD: [-.50, SOL, 1.22], hG: ["sol", [.5, 0, 1]], hD: ["sol", [-.5, 0, 1]], eG: [.6, .5, -.6], eD: [-.5, .5, -.5] };
    const g = gainage(.45, w), b = gainage(.235, w); E["pompes-archer"] = { cam: [28, 24], seq: [[g, 1, .3, 0], [o(b, { p: [.24, b.p[1], b.p[2]] }), 1.4, .2, 1]] }; }
  // Pike
  const pikeH = { p: [0, .872, -.60], r: [138, 0, 0], n: -8, m: [.22, SOL, .02], h: ["sol"], e: [.8, .3, -.6], a: [.09, .14, -1.03], f: ["libre", 25, 0, 55] };
  const pikeB = o(pikeH, { p: [0, .70, -.48], r: [149, 0, 0], n: -18 });
  E.pike = cycle(pikeH, pikeB, null, [68, 8]);
  E["pike-tempo"] = o(cycle(pikeH, pikeB, T3, [68, 8]), { temps: 3 });
  const pikeCH = { p: [0, 1.03, -.22], r: [165, 0, 0], n: -4, m: [.22, SOL, .02], h: ["sol"], e: [.8, .3, -.6], a: [.09, CH + .135, -.90], f: ["libre", 0, 0, 62] };
  const pikeCB = o(pikeCH, { p: [0, .755, -.24], r: [161, 0, 0], n: -16 });
  E["pike-chaise"] = cycle(pikeCH, pikeCB, null, [68, 8], chaise(0, -.92));
  E["pike-chaise-pause"] = cycle(pikeCH, pikeCB, [1.2, 1.2, 1, .3], [68, 8], chaise(0, -.92));
  E["pike-banc"] = cycle(pikeCH, pikeCB, null, [68, 8], bancT(-.92));
  const poiH = { p: [0, 1.055, .04], r: [177, 0, 0], n: -14, m: [.21, SOL, .03], h: ["sol", [0, 0, -1]], e: [.8, .1, .7], a: [.07, 1.875, -.06], f: ["libre", 55], k: [.1, 0, -1] };
  const poiB = o(poiH, { p: [0, .775, .05], a: [.07, 1.595, -.06], n: -20 });
  E["poirier-tenu"] = o(tenue(poiH, poiH, [70, 5], mur(-.21)), {});
  E["poirier-negatif"] = cycle(poiH, poiB, [4, .3, 1.2, .5], [70, 5], mur(-.21), { temps: 4 });
  E["pompes-poirier"] = cycle(poiH, poiB, null, [70, 5], mur(-.21));
  // Dips
  const dcH = { p: [0, .545, .18], r: [-3, 0, 0], m: [.20, CH + SOL, .015], h: ["sol", [0, 0, 1]], e: [.15, .3, -1], a: [.11, .095, .62], k: [.1, 1, .3], n: 0 }, dcB = o(dcH, { p: [0, .275, .20], r: [4, 0, 0] });
  E["dips-chaise"] = cycle(dcH, dcB, null, [66, 8], chaise(0, -.20, -1));
  E["dips-chaise-tempo"] = o(cycle(dcH, dcB, T3, [66, 8], chaise(0, -.20, -1)), { temps: 3 });
  const dt = { a: [.09, .085, .95], f: ["libre", 6], k: [.1, 1, 0] };
  E["dips-chaise-tendues"] = cycle(o(dcH, dt), o(dcB, dt, { a: [.09, .085, 1.0] }), null, [66, 8], chaise(0, -.20, -1));
  const par = [U([.29, 1.20, -.55], [.29, 1.20, .55], .02), U([-.29, 1.20, -.55], [-.29, 1.20, .55], .02), U([.29, 0, -.5], [.29, 1.2, -.5], .02), U([.29, 0, .5], [.29, 1.2, .5], .02), U([-.29, 0, -.5], [-.29, 1.2, -.5], .02), U([-.29, 0, .5], [-.29, 1.2, .5], .02)];
  const dbH = { p: [0, 1.29, 0], r: [6, 0, 0], m: [.29, 1.235, .02], h: ["sol", [0, 0, 1], 95], e: [.35, .3, -1], A: [.09, .46, -.36], k: [.1, 0, 1], f: ["libre", 30], n: 0 }, dbB = o(dbH, { p: [0, .985, -.10], r: [24, 0, 0], n: -14 });
  E["dips-barres"] = cycle(dbH, dbB, null, [48, 7], par);
  E["dips-barres-tempo"] = o(cycle(dbH, dbB, T3, [48, 7], par), { temps: 3 });
  E["dips-barres-tendues"] = cycle(o(dbH, { A: [.07, .84, .80], f: ["libre", 30], r: [-4, 0, 0] }), o(dbB, { A: [.07, .84, .80], f: ["libre", 30], r: [4, 0, 0], p: [0, .985, -.03] }), null, [48, 7], par);

  /* ===== Tirer ===== */
  E["tirage-sol"] = cycle(ventre({ s: [-16, 0, 0], m: [.20, .12, .98] }), ventre({ s: [-20, 0, 0], m: [.33, .12, .50], e: [.7, .4, -1] }), null, [58, 26]);
  { const y = z => ventre(o({ s: [-14, 0, 0] }, z)); E.ytw = { cam: [30, 40], seq: [[y({ m: [.40, .10, .84], s: [-4, 0, 0] }), .8, .3, 0], [y({ m: [.44, .22, .86] }), .8, .6, 1], [y({ m: [.73, .20, .46] }), .9, .6, 1], [y({ m: [.47, .20, .60], e: [.6, .1, -1] }), .9, .6, 1]] }; }
  const RB = 1.04, row = (q, za, an) => cycle(sous(.425, o({ m: [.27, RB, .17], h: ["barre", [0, 0, 1]] }, q), an, za), sous(.76, o({ m: [.27, RB, .17], h: ["barre", [0, 0, 1]] }, q), an, za), null, [62, 10], barre(RB, .17, .7));
  E["rowing-inv"] = row(); E["rowing-inv-supination"] = row({ h: ["barre", [0, 0, -1]], m: [.20, RB, .17], e: [.2, -1, .4] });
  E["rowing-inv-pause"] = row(); E["rowing-inv-pause"].seq[1][2] = 2;
  { const g = sh => ({ p: [0, sh, .43], r: [-88, 0, 0], n: 8, m: [.27, RB, .10], h: ["barre", [0, 0, 1]], e: [.75, -1, 0], a: [.13, .095, .88], f: ["plat", 0], k: [.1, 1, .3] }); E["rowing-inv-genoux"] = cycle(g(.45), g(.73), null, [62, 10], barre(RB, .10, .7)); }
  E["rowing-inv-pieds"] = row(0, 1.24, CH + .075); E["rowing-inv-pieds"].objets = barre(RB, .17, .7).concat(bancT(1.24));
  { const w = { mG: [.50, RB, .15], mD: [-.50, RB, .15], h: ["barre", [0, 0, 1]] }, a = sous(.47, w), b = sous(.76, w); E["rowing-archer"] = cycle(a, o(b, { p: [.27, b.p[1], b.p[2]] }), null, [25, 14], barre(RB, .15, .8)); }
  { const T = [B(0, .75, .47, 1.3, .045, .86), U([.58, 0, .12], [.58, .73, .12], .03), U([-.58, 0, .12], [-.58, .73, .12], .03), U([.58, 0, .82], [.58, .73, .82], .03), U([-.58, 0, .82], [-.58, .73, .82], .03)];
    const t = sh => sous(sh, { m: [.27, .755, .02], h: ["barre", [0, 0, 1]], n: 14 }); E["rowing-table"] = cycle(t(.165), t(.50), null, [118, 12], T); E["rowing-table-pause"] = cycle(t(.165), t(.50), [1.3, 2, 1, .3], [118, 12], T); }
  const bh = barre(HB, 0, .8);
  E.tractions = cycle(pendu(), menton(), [1.1, .2, 1.4, .3], [200, 6], bh);
  E["tractions-neg"] = o({ cam: [200, 6], objets: bh, temps: 4, seq: [[menton(), 1, .4, 1], [pendu(), 4.5, .4, .3]] });
  E["tractions-pause"] = cycle(pendu(), menton(), [1.1, 2, 3, .3], [200, 6], bh);
  E["tractions-supination"] = cycle(pendu({ m: [.19, HB - .015, 0], h: ["barre", [0, 0, -1]], e: [.3, -.3, 1] }), menton({ m: [.19, HB - .015, 0], h: ["barre", [0, 0, -1]], e: [.2, -.5, 1] }), [1.1, .2, 1.4, .3], [35, 6], bh);
  E["tractions-isometriques"] = tenue(menton(), menton(), [200, 6], bh);
  { const w = { mG: [.52, HB - .015, 0], mD: [-.52, HB - .015, 0] }; E["tractions-archer"] = cycle(pendu(o(w, { p: [0, 1.20, -.02] })), menton(o(w, { p: [.30, 1.60, -.10], eD: [-.3, -1, .1] })), [1.3, .2, 1.5, .3], [195, 6], bh); }
  E["tractions-omo"] = cycle(pendu({ p: [0, 1.09, -.02], sc: [18, 0] }), pendu({ p: [0, 1.14, -.03], sc: [-14, 0] }), [1, .6, 1, .4], [200, 4], bh);
  E.suspension = tenue(pendu({ sc: [6, 0] }), pendu({ sc: [6, 0] }), [200, 5], bh); E["suspension-active"] = tenue(pendu({ p: [0, 1.09, -.02], sc: [18, 0] }), pendu({ p: [0, 1.14, -.03], sc: [-14, 0] }), [200, 5], bh);

  /* ===== Sauter ===== */
  const arr = accroupi(.68, -.17, 34, { m: [.30, .82, -.32], e: [.4, 0, -1] }), air = debout({ p: [0, 1.28, 0], a: [.12, .40, -.05], f: ["libre", 62], m: [.24, 2.24, .10], e: [1, 0, .3], n: -8 });
  E["saut-vertical"] = { cam: [58, 7], seq: [[debout(), .5, .5, 0], [arr, .5, .1, 1], [air, .32, .05, .2], [accroupi(.70, -.14, 28, { m: [.24, .95, .30] }), .38, .35, .8]] };
  E["squat-saute"] = { cam: [58, 7], seq: [[accroupi(.60, -.2, 32, { m: [.12, 1.08, .40] }), .6, .1, 1], [air, .34, .05, .2]] };
  { const dz = (P, z) => { const q = o(P, { p: [P.p[0], P.p[1], P.p[2] + z], a: [P.a[0], P.a[1], P.a[2] + z] }); if (P.m) q.m = [P.m[0], P.m[1], P.m[2] + z]; return q; };
    E["saut-longueur"] = { coupe: true, cam: [72, 8], seq: [[debout(), .01, .6, 0], [arr, .5, .1, 1], [o(dz(air, .75), { p: [0, 1.22, .72], r: [14, 0, 0], a: [.12, .42, .95], f: ["libre", 5], m: [.24, 1.75, 1.15] }), .32, .02, .2], [dz(accroupi(.62, -.20, 36, { m: [.18, .95, .45] }), 1.45), .32, .9, .8], [dz(debout(), 1.45), .6, .2, 0]] };
    const bx = [B(0, .25, .72, .75, .5, .6)]; const sur = q => { const P = dz(q, .72); return o(P, { p: [P.p[0], P.p[1] + .5, P.p[2]], a: [P.a[0], P.a[1] + .5, P.a[2]], m: P.m && [P.m[0], P.m[1] + .5, P.m[2]] }); };
    E["box-jump"] = { coupe: true, vu: [[.375, 0, 1.02], [-.375, 0, 1.02]], cam: [62, 9], objets: bx, seq: [[debout(), .01, .5, 0], [arr, .5, .1, 1], [o(air, { p: [0, 1.48, .36], a: [.12, .82, .50], f: ["libre", 10], m: [.24, 1.95, .75] }), .34, .02, .3], [sur(accroupi(.66, -.18, 32, { m: [.18, .98, .42] })), .3, .3, .8], [sur(debout()), .6, .7, 0]] }; }

  /* ===== Jambes ===== */
  const sH = debout({ a: [.155, .095, -.014], f: ["plat", 0, 14], k: [.42, 0, 1], m: [.14, 1.36, .50], e: [.7, -1, 0] }), sB = accroupi(.455, -.24, 34, { m: [.14, 1.02, .52] });
  E["squat-lent"] = o(cycle(sH, sB, T3, [52, 8]), { temps: 3 }); E.squats = cycle(sH, sB, null, [52, 8]);
  E["squat-pause"] = cycle(sH, sB, [3, 2, 1, .3], [52, 8], [], { temps: 3 }); E["squat-tempo"] = cycle(sH, sB, T4, [52, 8], [], { temps: 4 });
  { const w = { a: [.36, .095, -.014], f: ["plat", 0, 38], k: [1, 0, .75] }; E["squat-sumo-lent"] = cycle(o(sH, w, { p: [0, .90, 0] }), o(sB, w, { p: [0, .53, -.10], r: [18, 0, 0], n: -8, m: [.12, 1.06, .50] }), T3, [28, 8], [], { temps: 3 }); }
  const bul = (y, q) => o({ p: [0, y, .02], r: [10, 0, 0], aG: [.10, .095, .30], fG: ["plat", 0, 4], kG: [.12, 0, 1], aD: [-.10, CH + .07, -.60], fD: ["dessus"], kD: [-.1, -.5, 1], n: -6 }, hanches, q);
  const cb = chaise(0, -.72);
  E.bulgare = cycle(bul(.885), bul(.535), null, [62, 8], cb); E["bulgare-4t"] = cycle(bul(.885), bul(.535), T4, [62, 8], cb, { temps: 4 }); E["fente-pause"] = cycle(bul(.885), bul(.535), [1.4, 2, 1, .3], [62, 8], cb);
  { const f = (y, z, aD, fD) => o({ p: [0, y, z], r: [5, 0, 0], aG: [.10, .095, .22], fG: ["plat", 0, 4], kG: [.12, 0, 1], aD, fD, kD: [-.1, -.6, 1], n: -4 }, hanches); E["fentes-arriere"] = cycle(f(.952, .20, [-.10, .095, .20], ["plat", 0]), f(.555, -.10, [-.10, .175, -.62], ["plat", 62]), null, [62, 8]); }
  { const s = (y, z, aD, fD) => o({ p: [0, y, z], r: [y > 1.2 ? 0 : 16, 0, 0], aG: [.10, CH + .095, .42], fG: ["plat", 0, 4], kG: [.12, 0, 1], aD, fD, kD: [-.12, 0, 1], n: -6 }, hanches); E["step-up"] = { cam: [62, 8], objets: chaise(0, .46), seq: [[s(.945, .06, [-.11, .11, -.06], ["plat", 8]), 1.6, .3, 0], [s(1.40, .43, [-.11, CH + .11, .40], ["plat", 0]), 1.2, .4, 1]] }; }
  E["assis-debout-1j"] = { cam: [62, 8], objets: chaise(0, -.30), seq: [[{ p: [0, .575, -.18], r: [30, 0, 0], n: -14, aG: [.09, .095, .08], kG: [.12, 0, 1], aD: [-.11, .34, .66], fD: ["libre", 5], kD: [-.1, 1, .2], m: [.12, 1.05, .42], e: [.7, -1, 0] }, 1.6, .3, 1], [{ p: [.03, .945, .05], r: [4, 0, 0], n: 0, aG: [.09, .095, .04], kG: [.12, 0, 1], aD: [-.11, .30, .48], fD: ["libre", 5], kD: [-.1, 1, .2], m: [.14, 1.34, .52], e: [.7, -1, 0] }, 1.2, .3, 0]] };
  { const g = (y, z, pi, aD) => ({ p: [.04, y, z], r: [pi, 0, 0], s: [pi * .5, 0, 0], n: -pi * .4, aG: [.09, .095, .02], fG: ["plat", 0, 5], kG: [.12, 0, 1], aD, fD: ["libre", 5], kD: [-.1, 1, .2], m: [.12, y + .42, z + .66], e: [.7, -1, 0] }); E.pistol = cycle(g(.945, .02, 4, [-.11, .28, .46]), g(.36, -.20, 32, [-.11, .30, .60]), [1.8, .2, 1.4, .3], [62, 8]); }
  { const g = (y, z, pi, aD) => ({ p: [.03, y, z], r: [pi, 0, 0], n: -pi * .5, aG: [.09, .095, .04], kG: [.12, 0, 1], aD, fD: ["libre", 60], kD: [-.1, -.6, .5], m: [.14, y + .36, z + .60], e: [.7, -1, 0] }); E["skater-squat"] = cycle(g(.945, .03, 4, [-.10, .40, -.32]), g(.50, -.12, 36, [-.10, .30, -.56]), [1.7, .2, 1.2, .3], [62, 8], [B(-.11, .035, -.24, .3, .07, .3, "#7fb0aa")]); }
  { const g = (y, z, pi) => o({ p: [.045, y, z], r: [pi, 0, 0], n: 0, aG: [.09, .095, 0], kG: [.12, 0, 1], aD: [-.10, .36, -.22], fD: ["libre", 40], kD: [-.05, 0, 1] }, hanches); E["mini-squat-yf"] = cycle(g(.945, .01, 2), g(.80, -.08, 14), null, [48, 8]); E["equilibre-yf"] = tenue(g(.945, .01, 2), o(g(.945, .01, 2), { r: [2, 0, 1.5] }), [48, 6]); }
  // Ponts
  const cu = 38;
  E["pont-2j"] = cycle(pont(0), pont(cu), null, [68, 12]);
  const p1 = (al, q) => pont(al, o({ aG: [.10, .095, .45], kG: [.1, 1, .1], fG: ["plat", 0], aD: undefined, AD: [-.11, .115, -.07], fD: ["libre", 10], kD: undefined, a: undefined, f: undefined, k: undefined }, q));
  E["pont-1j"] = cycle(p1(0), p1(cu), null, [68, 12]); E["pont-1j-pause"] = cycle(p1(0), p1(cu), [1.2, 2, 1.1, .3], [68, 12]);
  E["pont-1j-sureleve"] = cycle(p1(4, { aG: [.10, CH + .05, .62], fG: ["libre", 5] }), p1(50, { aG: [.10, CH + .05, .62], fG: ["libre", 5] }), null, [68, 10], chaise(0, .74));
  { const h = al => ({ p: [0, .50 - .475 * Math.sin(al * rd), -.475 + .475 * Math.cos(al * rd)], r: [-90 + al, 0, 0], n: 22, aG: [.10, .095, .46], kG: [.1, 1, .3], aD: [-.11, .30, .62], fD: ["libre", 10], kD: [-.1, 1, .2], M: [.05, 1.24, .15], e: [1, 0, 0] }); E["hip-thrust-1j"] = cycle(h(42), h(1), [1.2, .5, 1.1, .3], [68, 9], bancT(-.50)); }
  E["pont-marche-talons"] = { cam: [68, 12], seq: [[pont(34, { a: [.11, .08, .46], f: ["libre", 5] }), .7, .2, .4], [pont(28, { aG: [.11, .08, .66], aD: [-.11, .08, .50], f: ["libre", 5] }), .5, .1, .7], [pont(22, { a: [.11, .08, .80], f: ["libre", 5] }), .5, .4, 1], [pont(28, { aG: [.11, .08, .66], aD: [-.11, .08, .76], f: ["libre", 5] }), .5, .1, .7]] };
  E["curl-ischios"] = cycle(pont(20, { a: [.11, .08, .84], f: ["libre", 5] }), pont(36, { a: [.11, .08, .40], f: ["libre", 5] }), null, [68, 12]);
  { const g = (ps, q) => o({ p: [0, .075 + .455 * Math.cos(ps * rd), .455 * Math.sin(ps * rd)], r: [ps, 0, 0], n: -ps * .2, a: [.10, .075, -.405], f: ["libre", 78], k: [.1, -.2, 1], M: [.20, 1.32, .30], h: ["sol"], e: [.7, -1, -.3] }, q); E.nordic = { cam: [66, 8], temps: 4, objets: [B(0, .16, -.44, .7, .10, .12)], seq: [[g(2), 1.2, .5, 0], [g(34), 2.2, 0, .8], [g(66, { M: undefined, m: [.22, .05, 1.02], h: ["sol"], e: [.7, .3, -.8] }), 1.8, .3, 1]] }; }
  { const h = { p: [.03, .945, 0], r: [2, 0, 0], aG: [.09, .095, -.014], kG: [.12, 0, 1], AD: [-.11, .16, -.08], fD: ["libre", 5], m: [.19, .80, .10], n: 0 }, b = o(h, { p: [.03, .90, -.16], r: [80, 0, 0], n: -20, AD: [-.11, .11, .0], m: [.17, .36, .40] }); E["charniere-1j"] = cycle(h, b, [1.8, .2, 1.3, .3], [72, 8]); E["charniere-1j-tenue"] = cycle(h, b, [1.8, 2, 1.3, .3], [72, 8]); }
  // Mollets
  const po = (deg, y0, q) => { const b = [.11, y0 + .022, .105], a = F.surPointe(b, deg); return { a: [.11, a[1], a[2]], y: a[1] - .095, deg, q }; };
  const pt = (deg, y0, une, char) => { const k = po(deg, y0), P = debout({ p: [une ? .05 : 0, .955 + k.y, k.a[2] + .02], n: 0 }); if (!une) return o(P, { a: k.a, f: ["plat", deg] }); return o(P, { a: undefined, aG: k.a, fG: ["plat", deg], aD: [-.10, .36 + k.y, -.24], fD: ["libre", 45], kD: [-.05, 0, 1], M: char ? [.20, 1.36, .09] : P.M, e: char ? [.4, -1, 0] : undefined }); };
  E["pointes-2j"] = cycle(pt(0, 0), pt(42, 0), [1, .5, 1.4, .2], [62, 6]); E["pointes-1j"] = cycle(pt(0, 0, 1), pt(42, 0, 1), [1, .5, 1.4, .2], [62, 6]);
  E["pointes-1j-marche"] = cycle(pt(-22, .16, 1), pt(40, .16, 1), [1.1, .5, 1.6, .2], [62, 6], marche(.24, .16));
  E["pointes-1j-lest"] = cycle(pt(-22, .16, 1, 1), pt(40, .16, 1, 1), [1.1, .5, 1.6, .2], [62, 6], marche(.24, .16));

  /* ===== Tronc ===== */
  const temp = { m: undefined, M: [.13, 1.60, .02], h: ["neutre"], e: [1, 0, -.3] };
  const genoux = { a: [.12, .095, .46], f: ["plat", 0], k: [.1, 1, .1] };
  E.enroulement = cycle(dos(o(genoux, temp, { s: [0, 0, 0], n: 4 })), dos(o(genoux, temp, { s: [58, 0, 0], n: 18, p: [0, .115, .01] })), null, [72, 10]);
  { const br = { m: undefined, M: [.13, 2.10, .02], h: ["neutre"], e: [1, 0, 0] }; E["enroulement-bras"] = cycle(dos(o(genoux, br, { n: 0 })), dos(o(genoux, br, { s: [56, 0, 0], n: 10, p: [0, .115, .01] })), null, [72, 10]); }
  { const g = q => dos(o({ m: [.19, .64, -.47], h: ["neutre"], e: [1, 0, 0], a: [.11, .54, .42], f: ["libre", 0], k: [.1, 1, 0] }, q)); const t = g({ mG: [.17, .17, -1.0], mD: [-.19, .64, -.47], aD: [-.11, .15, .84], aG: [.11, .54, .42] }); E["dead-bug"] = cycle(g({ mG: [.19, .64, -.47], mD: [-.19, .64, -.47], aG: [.11, .54, .42], aD: [-.11, .54, .42] }), t, [1.6, .5, 1.3, .3], [66, 14]); }
  { const g = (an, roul, pl) => dos({ p: [0, .115 + roul * .0016, 0], r: [-90 - roul * .55, 0, 0], a: [.08, .115 + .82 * Math.sin(an * rd) * pl, .04 + .82 * Math.cos(an * rd) * pl], f: ["libre", 35], k: [.1, 1, -.4] }); E["releves-sol"] = cycle(g(12, 0, .96), g(92, 22, .95), [1.5, .15, 1.6, .2], [70, 9]); E["releves-tendus"] = cycle(g(10, 0, 1.03), g(92, 22, 1.06), [1.3, .15, 3, .2], [70, 9], [], { temps: 3 }); }
  E["crunch-inverse"] = cycle(dos({ a: [.10, .42, .46], f: ["libre", 10], k: [.1, 1, -.2] }), dos({ p: [0, .24, -.06], r: [-128, 0, 0], s: [26, 0, 0], n: 0, a: [.10, .66, .12], f: ["libre", 10], k: [.1, .4, -1] }), [1.1, .3, 1.5, .2], [70, 9]);
  E["releves-susp"] = cycle(pendu({ A: [.10, .11, 0] }), pendu({ r: [-22, 0, 0], s: [26, 0, 0], p: [0, 1.125, -.05], A: [.10, .72, .42], k: [.1, 1, .6], f: ["libre", 25] }), [1.1, .3, 1.4, .3], [62, 5], bh);
  E["releves-susp-tendus"] = cycle(pendu({ A: [.09, .11, .02] }), pendu({ r: [-20, 0, 0], s: [24, 0, 0], p: [0, 1.125, -.05], A: [.09, 1.12, .78], k: [.1, 1, .2], f: ["libre", 30] }), [1.2, .3, 1.6, .3], [62, 5], bh);
  E["orteils-barre"] = cycle(pendu({ A: [.09, .11, .02] }), pendu({ r: [-72, 0, 0], s: [40, 0, 0], p: [0, 1.43, -.06], A: undefined, a: [.09, HB - .03, -.02], n: 20, k: [.1, 1, -.6], f: ["libre", 20] }), [1.4, .15, 1.8, .3], [66, 5], bh);
  const holB = dos({ s: [26, 0, 0], n: 14, m: undefined, M: [.13, 2.10, .04], h: ["neutre"], e: [1, 0, 0], a: [.06, .32, .79], f: ["libre", 58], k: [.1, 1, 0] });
  E.hollow = tenue(dos({ m: undefined, M: [.13, 2.10, .02], h: ["neutre"], e: [1, 0, 0], a: [.06, .09, .82], f: ["libre", 50], k: [.1, 1, 0] }), holB, [70, 9]);
  { const h = (d) => { const q = o(holB, { r: [-90 + d, 0, 0], p: [0, .125 + Math.abs(d) * .001, d * .004] }); const c = Math.cos(d * rd), s = Math.sin(d * rd), y = .205, z = .79; q.a = [.06, .125 + y * c - z * s, z * c + y * s]; return q; }; E["hollow-rocks"] = { cam: [70, 9], seq: [[h(-12), .55, 0, 1], [h(12), .55, 0, 1]] }; }
  E["planche-avant"] = tenue(gainage(.30, { m: [.12, SOL, 1.50], h: ["neutre"], e: [.3, -1, -.2], p: undefined }), gainage(.33, {}), [64, 9]);
  { const g = b => { const q = gainage(.345, { m: [.13, .04, 1.55], h: ["sol", [0, 0, 1]], e: [.25, -1, -.4] }); return b ? o(q, { p: [0, q.p[1] - .07, q.p[2]] }) : q; }; E["planche-avant"] = tenue(g(1), g(0), [64, 9]); }
  E["planche-lat"] = tenue(lat(.12), lat(0), [250, 10]); E["planche-lat-dyn"] = cycle(lat(0), lat(.13), [1.2, .1, 1.1, .3], [250, 10]);
  E["planche-lat-dyn"].seq = [[lat(.13), 1.2, .1, 0], [lat(0), 1.1, .4, 1]];
  { const up = { MD: undefined, mD: [.02, 1.22, 1.22], eD: [0, 0, 1], hD: ["neutre"] }; E["planche-lat-dyn-bras"] = { cam: [250, 10], seq: [[lat(.13, up), 1.2, .1, 0], [lat(0, up), 1.1, .4, 1]] }; }
  { const g = b => lat(b, { p: [0, .33 - b, .70], r: [64, 0, 0, -90], mG: [-.27, .036, 1.12], aG: [.38, .05, .22], aD: [.36, .14, .22], fG: ["libre", 60], fD: ["libre", 60], kG: [-1, -.2, -.2], kD: [-1, 0, -.2] }); E["planche-lat-genoux"] = tenue(g(.10), g(0), [250, 10]); }
  { const g = b => lat(b, { p: [0, .485 - b, .80], r: [84, 0, 0, -90], mG: [-.27, .036, 1.27], aD: [.36, CH + .06, .38], fD: ["libre", 60], kD: [-1, 0, -.3], aG: [-.02, .30, -.01], fG: ["libre", 0] }); E["copenhague-genou"] = tenue(g(.14), g(0), [250, 10], chaise(.02, .34)); }
  E.mountain = { cam: [62, 9], seq: [[gainage(.578, { aD: [-.07, .135, 0], aG: [.10, .24, .70], fG: ["libre", 20], kG: [.1, -.6, 1], fD: ["libre", 0, 0, 62] }), .38, .02, 1, ], [gainage(.578, { aG: [.07, .135, 0], aD: [-.10, .24, .70], fD: ["libre", 20], kD: [-.1, -.6, 1], fG: ["libre", 0, 0, 62] }), .38, .02, 1]] };
  E["mountain"].seq.forEach(s => { delete s[0].a; delete s[0].f; });
  { const b = quatre({ mG: [.19, SOL, .47], mD: [-.19, SOL, .47], aG: [.10, .075, -.40], aD: [-.10, .075, -.40], fG: ["libre", 80], fD: ["libre", 80], kG: [0, -1, .3], kD: [0, -1, .3], hG: ["sol"], hD: ["sol"] }); E["bird-dog"] = cycle(b, o(b, { mG: [.17, .56, 1.0], eG: [1, 0, 0], aD: [-.10, .54, -.80], fD: ["libre", 20], kD: [-.1, -1, 0] }), [1.3, 2, 1.1, .3], [62, 11]); }
  E["chat-vache"] = cycle(quatre({ s: [-34, 0, 0], n: -30, r: [96, 0, 0] }), quatre({ s: [58, 0, 0], n: 30, r: [66, 0, 0], p: [0, .53, .02] }), [1.6, .4, 1.6, .4], [66, 9]);
  { const b = q => o({ p: [0, .52, 0], r: [84, 0, 0], n: -10, h: ["sol"], e: [.4, 0, -1], f: ["libre", 20, 0, 55], k: [0, -1, .6] }, q); E["bear-crawl"] = { cam: [58, 12], seq: [[b({ mG: [.19, SOL, .58], mD: [-.19, SOL, .40], aG: [.12, .13, -.48], aD: [-.12, .13, -.30] }), .6, .05, 1], [b({ mG: [.19, SOL, .40], mD: [-.19, SOL, .58], aG: [.12, .13, -.30], aD: [-.12, .13, -.48] }), .6, .05, 1]] }; }
  { const z = 1.0, plq = s => { const g = gainage(s); return o(g, { p: [0, g.p[1], g.p[2] - z], a: [.10, .135, -z], m: [.235, SOL, .245] }); }; const bas = { p: [0, .46, -.10], r: [70, 0, 0], s: [20, 0, 0], n: -30, m: [.235, SOL, .33], h: ["sol"], e: [.6, 0, -1], a: [.16, .15, -.02], f: ["plat", 28, 12], k: [.5, 0, 1] };
    E.burpees = { cam: [60, 9], seq: [[debout(), .35, .15, 0], [bas, .5, .05, .6], [plq(.578), .35, .05, .5], [plq(.225), .5, .05, 1], [plq(.578), .45, .05, .5], [bas, .35, .05, .8], [air, .4, .05, .3]] }; }
  // Dos
  const tl = q => ventre(o({ m: undefined, M: [.14, 1.60, .02], h: ["neutre"], e: [1, 0, 0] }, q));
  E["ext-dorsales"] = cycle(tl({ s: [0, 0, 0], n: -4 }), tl({ s: [-42, 0, 0], n: -6 }), [1.1, .4, 1.3, .3], [64, 10]);
  { const y = q => ventre(o({ m: undefined, M: [.52, 2.05, .0], h: ["neutre"], e: [1, 0, -.2] }, q)); E["ext-dorsales-y"] = cycle(y({ s: [0, 0, 0], n: -4 }), y({ s: [-40, 0, 0], n: -4 }), [1.1, 2, 1.3, .3], [52, 16]);
    E["superman-tenu"] = tenue(ventre({ s: [0, 0, 0], n: -4 }), ventre({ m: undefined, M: [.20, 2.10, -.02], h: ["neutre"], e: [1, 0, 0], s: [-34, 0, 0], n: -4, a: [.11, .30, -.80] }), [64, 10]); }
  { const g = (l, q) => ventre(o({ m: undefined, a: undefined, s: [-22, 0, 0], n: 0 }, q)); E.swimmers = { cam: [58, 16], seq: [[g(0, { MG: [.20, 2.10, -.14], MD: [-.20, 2.10, .16], aD: [-.11, .30, -.80], aG: [.11, .08, -.855], h: ["neutre"], e: [1, 0, 0] }), .7, .15, 1], [g(0, { MD: [-.20, 2.10, -.14], MG: [.20, 2.10, .16], aG: [.11, .30, -.80], aD: [-.11, .08, -.855], h: ["neutre"], e: [1, 0, 0] }), .7, .15, 1]] }; }
  { const bl = [B(0, .72, .02, .42, .14, .46), U([0, 0, 0], [0, .66, 0], .04), U([0, .30, 0], [0, .72, -.82], .025), U([-.22, .98, -.80], [.22, .98, -.80], .045)];
    const g = (pi, q) => o({ p: [0, .905, -.02], r: [pi, 0, 0], s: [pi > 100 ? 14 : -4, 0, 0], n: pi > 100 ? 0 : -8, a: [.10, .885, -.84], f: ["libre", 0], k: [.1, -1, 0], M: [.06, 1.36, .15], e: [1, -.6, 0] }, q); E["ext-lombaires"] = cycle(g(152), g(90), [1.1, .3, 1.4, .3], [66, 7], bl);
    const Y = { M: [.52, 2.05, 0], e: [1, 0, -.2] }; E["ext-lombaires-y"] = cycle(g(122, Y), g(90, Y), [1.1, .5, 1.4, .3], [62, 9], bl); }

  /* ===== Mobilité, équilibre ===== */
  { const g = (M, q) => debout(o({ p: [0, .94, 0], a: [.12, .095, .12], M, h: ["neutre"], e: [1, -1, -.1], m: undefined }, q)); E["anges-mur"] = cycle(g([.42, 1.62, -.06]), g([.30, 1.93, -.06], { e: [1, 0, -.1] }), [1.6, .3, 1.6, .3], [28, 6], mur(-.16)); E["bras-mur"] = cycle(g([.20, 1.40, .52], { e: [1, -1, 0] }), g([.19, 1.96, -.06], { e: [1, 0, 0] }), [1.5, 1, 1.4, .3], [50, 6], mur(-.16)); }
  { const g = (z, y) => o({ p: [0, y, z], r: [6, 0, 0], n: 0, aG: [.10, .095, .20], fG: ["plat", 0, 0], kG: [.06, 0, 1], aD: [-.10, .16, -.52], fD: ["plat", 50], kD: [-.1, -.3, 1], m: [.20, 1.35, .455], h: ["sol", [0, 1, 0]], hG: undefined, e: [.8, -1, 0] }); const a = g(-.10, .80), b = g(.05, .745); a.h = b.h = ["neutre"]; E["genou-mur"] = cycle(a, b, [1.2, 1.4, 1, .3], [112, 7], mur(.50)); }
  { const g = (z, y, pi) => o({ p: [0, y, z], r: [pi, 0, 0], n: 0, aG: [.10, .075, -.50], fG: ["libre", 78], kG: [.1, -1, .4], aD: [-.10, .095, .42], fD: ["plat", 0], kD: [-.12, 0, 1] }, hanches); E["fente-psoas"] = tenue(g(-.06, .54, 6), g(.10, .50, -10), [66, 7], [B(.10, .02, -.12, .26, .04, .4, "#7fb0aa")]); }
  E["squat-bras-assiste"] = cycle(debout({ a: [.17, .095, -.05], f: ["plat", 0, 16], k: [.42, 0, 1], m: [.24, 1.92, .24], e: [1, 0, 0] }), accroupi(.46, -.26, 24, { a: [.17, .095, -.05], m: [.24, 1.40, .24], e: [1, 0, 0], n: -14 }), [2, .5, 1.6, .3], [122, 8], mur(.36));
  E["squat-bras"] = tenue(debout({ a: [.17, .095, -.05], f: ["plat", 0, 16], k: [.42, 0, 1], M: [.20, 1.96, -.02], m: undefined, e: [1, 0, 0] }), accroupi(.46, -.24, 26, { a: [.17, .095, -.05], m: undefined, M: [.20, 1.95, -.06], e: [1, 0, 0], n: -10 }), [66, 7]);
  E.flexion = tenue(debout({ a: [.05, .095, -.014] }), { p: [0, .93, -.12], r: [98, 0, 0], s: [52, 0, 0], n: 20, a: [.05, .095, -.014], m: [.13, .13, .10], e: [1, 0, 0], k: [.1, 0, 1] }, [72, 7]);
  E["mains-dos"] = tenue(debout(), debout({ M: undefined, MG: [.07, 1.38, -.18], eG: [.6, 1, .1], MD: [-.05, 1.22, -.17], eD: [-1, -.6, -.4], m: undefined }), [195, 8]);
  { const g = (tw, MG, eG) => ({ p: [0, .205, 0], r: [90, 0, 0, 90], s: [0, 0, tw], n: 0, nt: tw * .9, a: undefined, aG: [.42, .21, -.04], aD: [.42, .08, -.04], fG: ["libre", 20], fD: ["libre", 20], kG: [.6, 0, 1], kD: [.6, 0, 1], mD: [.62, .07, .46], eD: [0, .3, 1], hD: ["neutre"], hG: ["neutre"], mG: MG, eG }); E["open-book"] = { cam: [150, 34], seq: [[g(0, [.62, .16, .46], [0, 1, 0]), 1.6, .4, 0], [g(34, [.14, .76, .48], [0, 0, -1]), 1.1, 0, .6], [g(66, [-.48, .30, .52], [0, 0, -1]), 1.2, .8, 1]] }; }
  // Échauffement
  E["jumping-jacks"] = { cam: [14, 6], seq: [[debout({ a: [.09, .11, 0], M: [.30, .93, .05] }), .36, .02, 0], [debout({ p: [0, .93, 0], a: [.38, .11, 0], M: undefined, m: [.25, 1.945, .05], f: ["plat", 12, 20], e: [1, .1, -.1], h: ["neutre", [-1, 0, .2]] }), .36, .02, 1]] };
  { const c = (y, x, z) => debout({ M: undefined, m: [x, y, z], e: [1, -.2, -.3] }); E["cercles-bras"] = { cam: [50, 6], seq: [[c(.90, .30, .06), .7, 0, 0], [c(1.42, .30, .50), .7, 0, .5], [c(1.95, .28, .04), .7, 0, 1], [c(1.45, .58, -.28), .7, 0, .5]] }; }
  { const f = (y, a, fa, p, k) => 0; const cr = (g, d, mg, md, y) => ({ p: [0, y, 0], r: [9, 0, 0], n: -4, aG: g[0], fG: g[1], kG: [.05, 0, 1], aD: d[0], fD: d[1], kD: [-.05, 0, 1], mG: mg, mD: md, e: [.3, -.3, -1], h: ["neutre"] });
    const av = [[.10, .46, .16], ["libre", 0]], ar = [[.10, .22, -.46], ["libre", 45]], ap = [[.09, .10, .14], ["plat", 0]], re = [[.09, .56, -.34], ["libre", 30]], m = ([a, f]) => [[-a[0], a[1], a[2]], f];
    const Mav = [.16, 1.30, .30], Mar = [.27, 1.06, -.14];
    E["course-200"] = { cam: [66, 7], seq: [[cr(av, m(ar), Mar, [-Mav[0], Mav[1], Mav[2]], .965), .2, 0, 1], [cr(ap, m(re), [.24, 1.10, .06], [-.24, 1.10, .06], .90), .17, 0, .4], [cr(ar, m(av), Mav, [-Mar[0], Mar[1], Mar[2]], .965), .2, 0, 1], [cr(re, m(ap), [.24, 1.10, .06], [-.24, 1.10, .06], .90), .17, 0, .4]] }; E["course-300"] = E["course-400"] = E.course = E["course-200"]; }

  /* ----- Qui travaille : [muscle, intensité, côté] ----- */
  const [PEC, DA, DL, DP, BI, TR, AV, TS, TM, DO, ER, AB, OB, DE, FE, MF, QU, IS, AD, MO, PS] = Array.from({ length: 21 }, (_, i) => i + 1);
  const mus = (ids, liste, cote) => ids.forEach(id => { if (E[id]) E[id].muscles = liste.map(([m, x]) => cote ? [m, x, cote] : [m, x]); });
  const L = (...a) => a;
  mus(["pompes", "pompes-tempo", "pompes-pause", "pompes-larges", "pompes-inclinees", "pompes-pieds-sur", "pompes-claquees"], L([PEC, 1], [TR, .8], [DA, .7], [DE, .7], [AB, .3]));
  mus(["pompes-diamant"], L([TR, 1], [PEC, .8], [DA, .6], [DE, .5])); mus(["pompes-pseudo-planche"], L([DA, 1], [PEC, .8], [TR, .6], [DE, .7], [AB, .5], [BI, .4]));
  E["pompes-archer"].muscles = L([PEC, 1, "G"], [TR, .9, "G"], [DA, .7, "G"], [DE, .7, "G"], [PEC, .45, "D"], [DA, .3, "D"], [AB, .4]);
  mus(["pike", "pike-tempo", "pike-chaise", "pike-chaise-pause", "pike-banc", "poirier-negatif", "pompes-poirier", "poirier-tenu"], L([DA, 1], [DL, .85], [TR, .8], [TS, .7], [DE, .5]));
  mus(["dips-chaise", "dips-chaise-tempo", "dips-chaise-tendues"], L([TR, 1], [DA, .6], [PEC, .45])); mus(["dips-barres", "dips-barres-tempo", "dips-barres-tendues"], L([TR, 1], [PEC, .85], [DA, .7])); E["dips-barres-tendues"].muscles.push([AB, .6], [PS, .5]);
  mus(["tirage-sol"], L([DO, 1], [TM, .8], [DP, .6], [ER, .5])); mus(["ytw"], L([TM, 1], [DP, .9], [ER, .5]));
  mus(["rowing-inv", "rowing-inv-pause", "rowing-inv-genoux", "rowing-inv-pieds", "rowing-table", "rowing-table-pause"], L([DO, 1], [TM, .9], [BI, .7], [DP, .7], [AV, .4], [FE, .3])); mus(["rowing-inv-supination"], L([DO, 1], [BI, .9], [TM, .8], [DP, .5]));
  E["rowing-archer"].muscles = L([DO, 1, "G"], [TM, .9, "G"], [BI, .8, "G"], [DP, .7, "G"], [DO, .4, "D"], [TM, .4, "D"]);
  mus(["tractions", "tractions-neg", "tractions-pause", "tractions-isometriques"], L([DO, 1], [BI, .75], [TM, .8], [AV, .6], [DP, .4])); mus(["tractions-supination"], L([DO, 1], [BI, 1], [TM, .6], [AV, .6]));
  E["tractions-archer"].muscles = L([DO, 1, "G"], [BI, .9, "G"], [TM, .8, "G"], [AV, .6], [DO, .5, "D"]);
  mus(["tractions-omo"], L([TM, 1], [DO, .7], [AV, .5])); mus(["suspension", "suspension-active"], L([AV, 1], [DO, .5], [TM, .6]));
  mus(["saut-vertical", "saut-longueur", "box-jump", "squat-saute"], L([QU, 1], [FE, .9], [MO, .9], [IS, .5]));
  mus(["squat-lent", "squats", "squat-pause", "squat-tempo", "squat-bras-assiste", "squat-bras"], L([QU, 1], [FE, .85], [AD, .6], [ER, .3])); mus(["squat-sumo-lent"], L([AD, 1], [FE, .9], [QU, .85]));
  mus(["bulgare", "bulgare-4t", "fente-pause", "fentes-arriere", "step-up", "assis-debout-1j", "pistol", "skater-squat"], L([QU, 1], [FE, .9], [MF, .6], [AD, .4]), "G"); mus(["mini-squat-yf", "equilibre-yf"], L([QU, .8], [MF, 1], [MO, .6], [FE, .5]), "G");
  mus(["pont-2j"], L([FE, 1], [IS, .7])); mus(["pont-1j", "pont-1j-pause", "pont-1j-sureleve", "hip-thrust-1j"], L([FE, 1], [IS, .7], [MF, .6]), "G"); mus(["pont-marche-talons", "curl-ischios"], L([IS, 1], [FE, .7], [MO, .3])); mus(["nordic"], L([IS, 1], [FE, .4], [ER, .4], [MO, .3]));
  mus(["charniere-1j", "charniere-1j-tenue"], L([IS, 1], [FE, .9], [MF, .6]), "G"); E["charniere-1j"].muscles.push([ER, .5]); E["charniere-1j-tenue"].muscles = E["charniere-1j"].muscles;
  mus(["pointes-2j"], L([MO, 1])); mus(["pointes-1j", "pointes-1j-marche", "pointes-1j-lest"], L([MO, 1], [MF, .3]), "G");
  mus(["enroulement", "enroulement-bras"], L([AB, 1], [OB, .4])); mus(["dead-bug"], L([AB, 1], [OB, .7], [PS, .4])); mus(["releves-sol", "releves-tendus", "releves-susp", "releves-susp-tendus", "orteils-barre"], L([AB, 1], [PS, .8], [OB, .4], [QU, .25])); ["releves-susp", "releves-susp-tendus", "orteils-barre"].forEach(k => E[k].muscles.push([AV, .5])); mus(["crunch-inverse"], L([AB, 1], [OB, .4], [PS, .3]));
  mus(["hollow", "hollow-rocks"], L([AB, 1], [OB, .6], [PS, .5], [QU, .3])); mus(["planche-avant"], L([AB, 1], [OB, .7], [DE, .5], [FE, .4], [QU, .3]));
  mus(["planche-lat", "planche-lat-dyn", "planche-lat-genoux", "planche-lat-dyn-bras"], L([OB, 1], [MF, .8], [DL, .4]), "G"); E["copenhague-genou"].muscles = L([AD, 1, "D"], [OB, .8, "G"]);
  mus(["mountain"], L([AB, .9], [PS, 1], [DA, .5], [QU, .5])); mus(["bird-dog"], L([ER, 1], [FE, .7], [AB, .5])); mus(["chat-vache"], L([ER, .7], [AB, .7])); mus(["bear-crawl"], L([AB, .8], [DA, .8], [QU, .8], [TR, .4])); mus(["burpees"], L([QU, .9], [PEC, .8], [FE, .7], [TR, .6], [AB, .5], [MO, .5]));
  mus(["ext-dorsales", "superman-tenu", "swimmers", "ext-lombaires"], L([ER, 1], [FE, .7], [TM, .4])); mus(["ext-dorsales-y", "ext-lombaires-y"], L([ER, 1], [TM, .8], [FE, .5]));
  mus(["anges-mur", "bras-mur"], L([TM, .9], [DL, .5], [DE, .5])); E["genou-mur"].muscles = L([MO, .7, "G"]); E["fente-psoas"].muscles = L([PS, 1, "G"], [QU, .4, "G"], [FE, .4, "G"]); mus(["flexion"], L([IS, .7], [ER, .4], [MO, .4])); mus(["mains-dos"], L([DA, .4], [TR, .4], [DP, .4])); mus(["open-book"], L([TM, .7], [OB, .5], [PEC, .5]), "G");
  mus(["jumping-jacks"], L([MO, .7], [DL, .7], [MF, .5])); mus(["cercles-bras"], L([DL, .7], [DA, .5], [DP, .5])); mus(["course-200"], L([QU, .8], [IS, .7], [MO, .9], [FE, .7], [PS, .5]));

  /* ----- Les deux attaches du muscle principal ----- */
  const N = F.N, AT = { 1: [N.thorax, [.02, 1.385, .115], N.bras, [.225, 1.375, .035]], 2: [N.clavicule, [.135, 1.475, .035], N.bras, [.265, 1.32, .03]], 5: [N.clavicule, [.20, 1.425, .035], N.avantbras, [.368, 1.175, .03]],
    6: [N.clavicule, [.165, 1.385, -.055], N.avantbras, [.342, 1.212, -.045]], 7: [N.bras, [.33, 1.23, .03], N.doigts, [.59, .855, 0]], 9: [N.thorax, [.005, 1.36, -.135], N.clavicule, [.135, 1.455, -.09]], 10: [N.bassin, [.06, 1.04, -.105], N.bras, [.215, 1.35, -.01]],
    11: [N.bassin, [.035, .97, -.125], N.thorax, [.035, 1.40, -.135]], 12: [N.thorax, [.02, 1.29, .115], N.bassin, [.02, .90, .10]], 13: [N.thorax, [.125, 1.26, .06], N.bassin, [.13, .98, .05]], 15: [N.bassin, [.05, .99, -.12], N.cuisse, [.16, .79, -.02]],
    16: [N.bassin, [.13, 1.035, 0], N.cuisse, [.175, .89, 0]], 17: [N.bassin, [.10, .95, .07], N.jambe, [.105, .445, .05]], 18: [N.bassin, [.09, .87, -.075], N.jambe, [.115, .455, -.04]], 19: [N.bassin, [.025, .895, .02], N.cuisse, [.07, .59, 0]],
    20: [N.cuisse, [.105, .535, -.05], N.pied, [.108, .05, -.075]], 21: [N.lombes, [.04, 1.06, .085], N.cuisse, [.085, .85, .06]] };
  /* Chaque pose est écrite côté par côté. Cibles du monde et cibles du corps ne se mélangent pas dans une même animation. */
  const mir = v => Array.isArray(v) && typeof v[0] === "number" ? [-v[0], v[1], v[2]] : v;
  const unifie = seq => {
    seq.forEach(s => { const P = o(s[0]); ["m", "M", "a", "A", "e", "k", "f", "h"].forEach(k => { if (P[k] !== undefined) { if (P[k + "G"] === undefined) P[k + "G"] = P[k]; if (P[k + "D"] === undefined) P[k + "D"] = mir(P[k]); } delete P[k]; }); s[0] = P; });
    for (const [w, os] of [["m", 9], ["a", 13]]) for (const c of ["G", "D"]) {
      if (!seq.some(s => s[0][w + c]) || seq.every(s => s[0][w + c])) continue;
      seq.forEach(s => { if (!s[0][w + c]) s[0][w + c] = F.squelette(s[0])[c].O[os].slice(); });
    }
  };
  Object.keys(E).forEach(k => { const a = E[k]; a.id = k; unifie(a.seq); a.cam = a.cam || [55, 9]; const m = (a.muscles || [])[0]; if (m && AT[m[0]]) { const t = AT[m[0]]; a.attache = { o: [t[0], t[1]], i: [t[2], t[3]], m: m[0], v: m[0] === 17 ? [N.cuisse, [.105, .54, .075]] : null }; a.coteAttache = m[2] || "G"; } });
  // Contrepoids : les bras restent tendus à l'horizontale pendant toute la descente
  ["squat-lent", "squats", "squat-pause", "squat-tempo", "squat-sumo-lent", "assis-debout-1j", "pistol", "skater-squat"].forEach(id => { E[id].seq = E[id].seq.map(s => [devant(s[0])].concat(s.slice(1))); });
  E.repos = { id: "repos", cam: [18, 5], seq: [[debout(), 2, 0, 0], [debout({ s: [2, 0, 0], p: [0, .951, 0] }), 2, 0, 0]], muscles: [] };
  return E;
})();

/* Exercices créés par le coach ou renommés : on prend l'animation la plus proche. */
const ANIM_ALIAS = { "assis-debout": "assis-debout-1j", pont: "pont-1j", pointes: "pointes-1j-marche", dips: "dips-chaise", rowing: "rowing-inv", superman: "superman-tenu", releves: "releves-tendus", equilibre: "equilibre-yf" };
function animDe(id, nom) {
  if (ANIMS[id]) return ANIMS[id];
  if (ANIM_ALIAS[id]) return ANIMS[ANIM_ALIAS[id]];
  if (!nom || typeof exMapAll !== "function") return null;
  const n = nom.toLowerCase(), tous = allSeedExercises(); let best = null;
  tous.forEach(e => { const b = e.name.toLowerCase(); if (n.startsWith(b) && (!best || b.length > best.name.length)) best = e; });
  return best ? ANIMS[best.id] || null : null;
}
const ANIM_ECHAUFFEMENT = [[/jumping/i, "jumping-jacks"], [/cercle/i, "cercles-bras"], [/chat/i, "chat-vache"], [/anges/i, "anges-mur"], [/genou au mur/i, "genou-mur"], [/squat/i, "squat-lent"], [/pompes/i, "pompes-inclinees"], [/fente/i, "fentes-arriere"], [/pointe/i, "pointes-2j"]];
function animEchauffement(txt) { const r = ANIM_ECHAUFFEMENT.find(([re]) => re.test(txt)); return r ? ANIMS[r[1]] : null; }
