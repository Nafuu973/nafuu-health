"""Sculpte le corps anatomique de l'app et l'écrit dans docs/corps.bin.

Usage : python3 tools/modele/corps.py      (dépendances : numpy, scikit-image)
Tout est calculé ici, aucune image ni modèle extérieur. À relancer seulement pour changer le corps.

Un corps = des volumes (os, masse) + des muscles, chacun décrit par des points de contrôle.
Chaque point porte : position au repos (mètres), épaisseur, largeur, et l'os qui l'entraîne.
Seule la moitié gauche (x > 0) est écrite ; l'app fabrique la droite en miroir.
"""
import gzip
import struct
from pathlib import Path

import numpy as np
from skimage.measure import marching_cubes

SORTIE = Path(__file__).resolve().parents[2] / "docs" / "corps.bin"
PAS = 0.0088

OS = ["bassin", "lombes", "dorsales", "thorax", "cou", "tete", "clavicule", "bras", "avantbras", "main", "doigts", "cuisse", "jambe", "pied", "orteils"]
IDX = {n: i for i, n in enumerate(OS)}
Z = (0, 0, 1)
X = (1, 0, 0)
Y = (0, 1, 0)
MAINN = (0.819, 0.574, 0)
FORMES = []


LARGE, EPAIS = 1.24, 1.04


def F(muscle, n, pts, k=0.009):
    """pts : (x, y, z, épaisseur selon n, largeur, os ou {os: poids})"""
    P = np.array([p[:3] for p in pts], float)
    R = np.array([p[3:5] for p in pts], float) * ((EPAIS, LARGE) if muscle else (1, 1))
    W = np.zeros((len(pts), len(OS)))
    for i, p in enumerate(pts):
        w = p[5] if isinstance(p[5], dict) else {p[5]: 1}
        for o, v in w.items():
            W[i, IDX[o]] = v
    FORMES.append(dict(m=muscle, n=np.array(n, float), P=lisse(P), R=np.maximum(lisse(R), .004), W=np.clip(lisse(W, False), 0, 1), k=k))


def lisse(A, courbe=True, n=5):
    """Passe une courbe par les points de contrôle : pas de pli visible sur les muscles."""
    B = np.vstack([2 * A[0] - A[1], A, 2 * A[-1] - A[-2]])
    out = []
    for i in range(1, len(B) - 2):
        for j in range(n):
            t = j / n
            a, b, c, d = B[i - 1], B[i], B[i + 1], B[i + 2]
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) if courbe else b + (c - b) * t)
    return np.array(out + [A[-1]])


# ---------------------------------------------------------------- volumes de base
F(0, Z, [(0, .865, -.005, .070, .100, "bassin"), (0, .93, -.010, .096, .146, "bassin"), (0, 1.00, -.007, .092, .143, "bassin"),
         (0, 1.08, -.002, .083, .128, {"bassin": .35, "lombes": .65}), (0, 1.16, -.002, .085, .126, {"lombes": .5, "dorsales": .5}),
         (0, 1.25, -.006, .097, .137, {"dorsales": .5, "thorax": .5}), (0, 1.34, -.010, .108, .147, "thorax"),
         (0, 1.41, -.018, .097, .140, "thorax"), (0, 1.46, -.026, .066, .105, "thorax")], .03)
F(0, Z, [(0, 1.45, -.028, .052, .058, {"thorax": .7, "cou": .3}), (0, 1.52, -.014, .050, .052, "cou"), (0, 1.59, -.002, .050, .052, {"cou": .4, "tete": .6})], .03)
F(0, Z, [(0, 1.655, .000, .080, .064, "tete"), (0, 1.695, -.002, .092, .072, "tete"), (0, 1.715, -.004, .086, .070, "tete")], .03)
F(0, Z, [(0, 1.585, .046, .034, .036, "tete"), (0, 1.63, .052, .040, .048, "tete"), (0, 1.69, .058, .036, .050, "tete")], .03)
F(0, Z, [(0, 1.672, .090, .008, .007, "tete"), (0, 1.638, .100, .012, .011, "tete")], .012)
F(0, X, [(.072, 1.665, -.004, .006, .018, "tete"), (.071, 1.635, .000, .005, .012, "tete")], .006)
# bras
F(0, Z, [(.150, 1.440, -.012, .040, .036, {"clavicule": .7, "thorax": .3}), (.185, 1.432, -.010, .044, .040, {"clavicule": .45, "bras": .55}), (.215, 1.392, -.008, .038, .037, "bras"),
         (.270, 1.313, -.006, .036, .034, "bras"), (.330, 1.227, -.004, .029, .029, "bras"), (.351, 1.197, -.004, .030, .031, {"bras": .5, "avantbras": .5}),
         (.375, 1.163, 0, .034, .034, "avantbras"), (.430, 1.084, 0, .028, .029, "avantbras"), (.488, 1.001, 0, .019, .023, "avantbras"), (.502, .981, 0, .018, .024, {"avantbras": .5, "main": .5})], .02)
F(0, MAINN, [(.502, .981, .002, .017, .024, {"avantbras": .4, "main": .6}), (.527, .945, .004, .016, .035, "main"), (.555, .905, .006, .015, .040, "main"), (.566, .889, .006, .013, .039, {"main": .5, "doigts": .5}),
             (.586, .861, .006, .012, .037, "doigts"), (.612, .824, .004, .009, .030, "doigts")], .012)
F(0, MAINN, [(.518, .950, .028, .013, .014, "main"), (.530, .920, .050, .012, .012, "main"), (.543, .893, .060, .010, .010, "main")], .012)
# clavicule, sternum
F(0, Z, [(.012, 1.452, .058, .010, .010, "thorax"), (.085, 1.468, .050, .009, .009, {"thorax": .5, "clavicule": .5}), (.165, 1.474, .010, .010, .010, "clavicule")], .010)
# jambe
F(0, Z, [(.088, .935, 0, .072, .066, {"bassin": .7, "cuisse": .3}), (.094, .86, 0, .074, .070, {"bassin": .15, "cuisse": .85}), (.100, .72, .000, .065, .063, "cuisse"), (.104, .58, .004, .052, .051, "cuisse"),
         (.105, .50, .008, .046, .045, {"cuisse": .5, "jambe": .5}), (.106, .43, -.002, .044, .044, "jambe"), (.107, .34, -.012, .042, .041, "jambe"), (.108, .18, -.012, .026, .026, "jambe"), (.108, .095, -.014, .027, .028, {"jambe": .6, "pied": .4})], .02)
F(0, Z, [(.105, .528, .040, .016, .018, {"cuisse": .7, "jambe": .3}), (.105, .492, .044, .014, .019, {"cuisse": .5, "jambe": .5}), (.105, .440, .034, .010, .012, "jambe")], .010)
F(0, Y, [(.108, .048, -.052, .034, .026, "pied"), (.109, .058, -.012, .040, .030, "pied"), (.112, .048, .045, .032, .034, "pied"), (.117, .028, .105, .019, .042, {"pied": .6, "orteils": .4}), (.120, .020, .150, .013, .040, "orteils"), (.121, .017, .172, .010, .034, "orteils")], .016)

# ---------------------------------------------------------------- muscles
PEC, DA, DL, DP, BI, TRI, AVB, TS, TM, DOR, ERE, ABD, OBL, DEN, FES, MFE, QUA, ISC, ADD, MOL, PSO, TIB = range(1, 23)
C, B, T3 = "clavicule", "bras", "thorax"
CB = {C: .35, B: .65}
F(PEC, (.25, .1, 1), [(.030, 1.440, .066, .012, .018, T3), (.105, 1.425, .076, .024, .028, {T3: .8, C: .2}), (.178, 1.392, .042, .013, .016, CB)])
F(PEC, (.2, 0, 1), [(.020, 1.385, .084, .013, .026, T3), (.095, 1.378, .094, .030, .036, T3), (.180, 1.378, .042, .014, .018, CB)])
F(PEC, (.2, -.2, 1), [(.026, 1.330, .086, .010, .020, T3), (.092, 1.328, .090, .024, .032, T3), (.172, 1.364, .040, .012, .016, CB)])
F(DA, (.3, .2, 1), [(.142, 1.470, .018, .014, .016, C), (.202, 1.418, .034, .028, .026, CB), (.262, 1.326, .014, .010, .011, B)])
F(DL, (1, .7, 0), [(.180, 1.474, -.010, .014, .020, C), (.232, 1.424, -.008, .024, .026, CB), (.270, 1.324, -.004, .009, .012, B)])
F(DP, (.3, .2, -1), [(.140, 1.462, -.052, .012, .016, C), (.202, 1.412, -.048, .026, .026, CB), (.262, 1.326, -.020, .010, .011, B)])
F(BI, Z, [(.208, 1.392, .024, .012, .013, B), (.250, 1.336, .036, .025, .024, B), (.290, 1.280, .038, .027, .026, B), (.342, 1.205, .022, .010, .011, {B: .45, "avantbras": .55})])
F(TRI, (0, 0, -1), [(.188, 1.386, -.036, .013, .014, B), (.243, 1.325, -.044, .028, .024, B), (.300, 1.250, -.038, .016, .018, B), (.350, 1.200, -.030, .010, .013, {B: .5, "avantbras": .5})])
F(TRI, (.6, .4, -1), [(.232, 1.392, -.024, .012, .013, B), (.284, 1.326, -.030, .024, .021, B), (.338, 1.236, -.026, .010, .013, B)])
F(AVB, (-.5, 0, 1), [(.334, 1.206, .010, .012, .014, {B: .4, "avantbras": .6}), (.386, 1.132, .016, .027, .024, "avantbras"), (.440, 1.064, .010, .016, .017, "avantbras"), (.494, .992, .004, .009, .011, "avantbras")])
F(AVB, (1, .7, 0), [(.332, 1.244, .008, .010, .012, {B: .6, "avantbras": .4}), (.390, 1.166, .008, .024, .024, "avantbras"), (.446, 1.082, .004, .014, .017, "avantbras"), (.494, .996, .002, .008, .011, "avantbras")])
F(TS, (0, .5, -1), [(.018, 1.575, -.044, .010, .012, "cou"), (.056, 1.508, -.048, .020, .022, {T3: .5, C: .3, "cou": .2}), (.108, 1.480, -.044, .020, .022, {C: .7, T3: .3}), (.168, 1.468, -.030, .010, .012, C)])
F(TM, (0, .2, -1), [(.012, 1.425, -.112, .010, .026, T3), (.075, 1.430, -.112, .017, .026, {T3: .5, C: .5}), (.145, 1.452, -.062, .010, .014, C)])
F(TM, (0, 0, -1), [(.012, 1.240, -.098, .007, .012, {"dorsales": .5, T3: .5}), (.040, 1.310, -.112, .012, .022, T3), (.092, 1.400, -.106, .012, .018, {T3: .5, C: .5})])
F(DOR, (.35, 0, -1), [(.040, 1.085, -.078, .007, .022, "lombes"), (.092, 1.170, -.078, .016, .034, {"lombes": .4, "dorsales": .6}), (.130, 1.270, -.066, .027, .040, {"dorsales": .3, T3: .7}), (.160, 1.342, -.042, .024, .028, {T3: .6, B: .4}), (.205, 1.374, -.018, .009, .010, B)])
F(DOR, (.2, 0, -1), [(.022, 1.235, -.100, .007, .020, {"dorsales": .5, T3: .5}), (.090, 1.292, -.100, .018, .030, T3), (.150, 1.345, -.052, .014, .018, {T3: .6, B: .4})])
F(ERE, (0, 0, -1), [(.026, .975, -.090, .011, .014, "bassin"), (.032, 1.065, -.084, .021, .020, {"bassin": .3, "lombes": .7}), (.034, 1.155, -.086, .021, .020, {"lombes": .5, "dorsales": .5}), (.032, 1.260, -.100, .013, .016, {"dorsales": .5, T3: .5}), (.028, 1.400, -.112, .007, .010, T3)])
F(OBL, (.45, 0, 1), [(.080, .985, .060, .008, .022, "bassin"), (.078, 1.075, .072, .012, .026, {"bassin": .3, "lombes": .7}), (.078, 1.160, .076, .012, .026, {"lombes": .4, "dorsales": .6}), (.080, 1.235, .080, .008, .020, {"dorsales": .5, T3: .5})])
for y0, y1, z0, z1, w0, w1, r in ((.915, 1.055, .062, .074, "bassin", {"bassin": .4, "lombes": .6}, .026), (1.084, 1.122, .076, .078, "lombes", {"lombes": .6, "dorsales": .4}, .029),
                                  (1.151, 1.189, .080, .083, {"lombes": .4, "dorsales": .6}, "dorsales", .030), (1.218, 1.254, .086, .088, {"dorsales": .6, T3: .4}, T3, .030)):
    F(ABD, Z, [(.031, y0, z0, .011, r - .005, w0), (.033, (y0 + y1) / 2, (z0 + z1) / 2 + .002, .015, r, w0), (.033, y1, z1, .011, r - .004, w1)], .004)
F(OBL, (1, 0, .45), [(.122, .985, .034, .010, .030, "bassin"), (.118, 1.060, .036, .017, .038, {"bassin": .4, "lombes": .6}), (.114, 1.140, .038, .016, .038, {"lombes": .5, "dorsales": .5}), (.118, 1.215, .042, .009, .026, {"dorsales": .6, T3: .4})])
for y, x in ((1.335, .140), (1.300, .138), (1.265, .132), (1.232, .126)):
    F(DEN, (1, 0, .3), [(x + .006, y + .016, -.004, .006, .009, T3), (x + .002, y + .002, .030, .011, .013, T3), (x - .014, y - .012, .060, .006, .009, T3)], .004)
F(FES, (.2, 0, -1), [(.034, .985, -.074, .014, .030, "bassin"), (.082, .925, -.082, .046, .058, {"bassin": .72, "cuisse": .28}), (.112, .870, -.062, .036, .046, {"bassin": .4, "cuisse": .6}), (.150, .800, -.012, .010, .018, "cuisse")], .008)
F(MFE, (1, 0, -.2), [(.104, 1.030, -.016, .010, .034, "bassin"), (.134, .985, -.012, .022, .038, {"bassin": .85, "cuisse": .15}), (.156, .905, -.004, .011, .018, {"bassin": .3, "cuisse": .7})])
F(QUA, Z, [(.096, .925, .052, .010, .014, {"bassin": .5, "cuisse": .5}), (.104, .815, .066, .024, .027, "cuisse"), (.106, .700, .064, .026, .029, "cuisse"), (.105, .565, .042, .010, .015, "cuisse")])
F(QUA, (1, 0, .5), [(.152, .872, .006, .012, .024, "cuisse"), (.152, .745, .026, .030, .036, "cuisse"), (.145, .630, .032, .024, .028, "cuisse"), (.126, .535, .032, .009, .013, "cuisse")])
F(QUA, (-.7, 0, 1), [(.070, .760, .044, .012, .020, "cuisse"), (.070, .640, .044, .023, .026, "cuisse"), (.074, .575, .040, .023, .024, "cuisse"), (.086, .520, .036, .009, .012, {"cuisse": .7, "jambe": .3})])
F(ISC, (.4, 0, -1), [(.098, .870, -.050, .012, .016, {"bassin": .3, "cuisse": .7}), (.122, .745, -.050, .030, .028, "cuisse"), (.130, .630, -.040, .024, .022, "cuisse"), (.136, .492, -.028, .009, .010, {"cuisse": .4, "jambe": .6})])
F(ISC, (-.4, 0, -1), [(.080, .870, -.050, .012, .016, {"bassin": .3, "cuisse": .7}), (.076, .745, -.050, .029, .027, "cuisse"), (.076, .630, -.040, .024, .021, "cuisse"), (.074, .480, -.024, .009, .010, {"cuisse": .35, "jambe": .65})])
F(ADD, (-1, 0, 0), [(.034, .892, .010, .014, .026, {"bassin": .6, "cuisse": .4}), (.046, .815, .004, .030, .042, "cuisse"), (.056, .720, .000, .024, .034, "cuisse"), (.070, .600, -.004, .010, .016, "cuisse")])
F(MOL, (-.3, 0, -1), [(.086, .478, -.028, .010, .013, {"cuisse": .3, "jambe": .7}), (.080, .395, -.046, .031, .028, "jambe"), (.088, .305, -.040, .018, .021, "jambe"), (.104, .190, -.032, .008, .010, "jambe")])
F(MOL, (.4, 0, -1), [(.124, .474, -.028, .010, .013, {"cuisse": .3, "jambe": .7}), (.132, .400, -.042, .027, .025, "jambe"), (.126, .322, -.036, .016, .018, "jambe"), (.110, .200, -.032, .008, .010, "jambe")])
F(MOL, (0, 0, -1), [(.108, .300, -.030, .022, .034, "jambe"), (.108, .210, -.036, .013, .020, "jambe"), (.108, .110, -.046, .008, .009, {"jambe": .6, "pied": .4})])
F(PSO, (0, 0, 1), [(.056, .985, .056, .008, .014, "bassin"), (.070, .925, .058, .014, .018, {"bassin": .7, "cuisse": .3}), (.076, .868, .042, .009, .013, "cuisse")])
F(TIB, (.6, 0, 1), [(.120, .458, .020, .009, .012, "jambe"), (.126, .370, .018, .017, .019, "jambe"), (.118, .260, .012, .011, .013, "jambe"), (.102, .120, .012, .006, .008, {"jambe": .6, "pied": .4})])
F(0, (.5, 0, 1), [(.014, 1.470, .044, .007, .008, T3), (.034, 1.530, .026, .010, .012, "cou"), (.054, 1.608, -.014, .008, .010, {"cou": .4, "tete": .6})])


def repere(f):
    """Axe et épaisseur en chaque point de contrôle, pour un volume sans pli."""
    P = f["P"]
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    n = f["n"] - (T @ f["n"])[:, None] * T
    n /= np.linalg.norm(n, axis=1)[:, None]
    return T, n


def evalue(f, p):
    """Distance approchée au volume, position t le long de l'axe, écart transversal signé."""
    P, R = f["P"], f["R"]
    if "T" not in f:
        f["T"], f["N"] = repere(f)
    prox = np.full(len(p), 1e9)
    seg = np.zeros(len(p), int)
    tt = np.zeros(len(p))
    for i in range(len(P) - 1):
        ab = P[i + 1] - P[i]
        t = np.clip(((p - P[i]) @ ab) / (ab @ ab), 0, 1)
        e = np.linalg.norm(p - (P[i] + t[:, None] * ab), axis=1)
        m = e < prox
        prox[m], seg[m], tt[m] = e[m], i, t[m]
    u = tt[:, None]
    mix = lambda A: A[seg] * (1 - u) + A[seg + 1] * u
    d = p - mix(P)
    ax, n, r = mix(f["T"]), mix(f["N"]), mix(R)
    ax /= np.linalg.norm(ax, axis=1)[:, None]
    n /= np.linalg.norm(n, axis=1)[:, None]
    c = np.cross(ax, n)
    dn, dc, da = (d * n).sum(1), (d * c).sum(1), (d * ax).sum(1)
    rn, rb = r[:, 0], r[:, 1]
    bout = ((seg == 0) & (tt <= 0)) | ((seg == len(P) - 2) & (tt >= 1))
    rm = np.where(bout, np.minimum(rn, rb), np.maximum(rn, rb))
    k0 = np.sqrt((dn / rn) ** 2 + (dc / rb) ** 2 + (da / rm) ** 2) + 1e-9
    k1 = np.sqrt((dn / rn ** 2) ** 2 + (dc / rb ** 2) ** 2 + (da / rm ** 2) ** 2) + 1e-9
    dist = np.where(k0 < 1e-6, -np.minimum(rn, rb), k0 * (k0 - 1) / k1)
    return dist, seg + tt, dc / rb


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def champ(p):
    d = None
    for f in FORMES:
        e = evalue(f, p)[0]
        if f["m"] == 0:
            # le miroir des volumes centraux évite un pli au milieu
            d = e if d is None else smin(d, e, f["k"])
    for f in FORMES:
        if f["m"]:
            d = smin(d, evalue(f, p)[0], f["k"])
    return d


def main():
    xs = np.arange(0, .66, PAS)
    ys = np.arange(-.012, 1.83, PAS)
    zs = np.arange(-.20, .22, PAS)
    G = np.stack(np.meshgrid(xs, ys, zs, indexing="ij"), -1).reshape(-1, 3)
    D = np.concatenate([champ(c) for c in np.array_split(G, 24)]).reshape(len(xs), len(ys), len(zs))
    v, tri, _, _ = marching_cubes(D, 0, spacing=(PAS,) * 3)
    v += np.array([xs[0], ys[0], zs[0]])
    # soude les triangles dégénérés
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    aire = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    tri = tri[aire > 1e-9]
    util = np.unique(tri)
    re = -np.ones(len(v), int)
    re[util] = np.arange(len(util))
    v, tri = v[util], re[tri]
    # normales prises sur le champ exact : le relief des muscles reste net
    e = .0022
    N = np.stack([champ(v + np.eye(3)[i] * e) - champ(v - np.eye(3)[i] * e) for i in range(3)], -1)
    N[v[:, 0] < 1e-5, 0] = 0
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
    # sens des triangles
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    inv = np.einsum("ij,ij->i", np.cross(b - a, c - a), N[tri[:, 0]]) < 0
    tri[inv] = tri[inv][:, ::-1]
    # occlusion : les creux entre les muscles s'assombrissent
    occ = np.zeros(len(v))
    for h, w in ((.008, .42), (.018, .33), (.038, .25)):
        occ += w * np.clip(1 - np.maximum(champ(v + N * h), 0) / h, 0, 1)
    ao = np.clip(1 - 1.25 * occ, 0, 1)
    # muscle dominant, ventre du muscle, fibres, os
    ds, W = [], np.zeros((len(v), len(OS)))
    dm = np.full(len(v), 1e9)
    mus, belly, fib = np.zeros(len(v), int), np.zeros(len(v)), np.zeros(len(v))
    d0 = np.full(len(v), 1e9)
    for f in FORMES:
        d, t, cr = evalue(f, v)
        w = np.exp(-np.clip(d, -.002, 1) / (.007 if f["m"] else .010))
        i = np.minimum(t.astype(int), len(f["P"]) - 2)
        u = (t - i)[:, None]
        W += w[:, None] * (f["W"][i] * (1 - u) + f["W"][i + 1] * u)
        if f["m"]:
            q = d < dm
            dm[q], mus[q], fib[q] = d[q], f["m"], cr[q]
            tn = t / (len(f["P"]) - 1)
            belly[q] = np.clip(np.sin(np.pi * np.clip(tn, .0, 1)) * 1.9, 0, 1)[q]
        else:
            d0 = np.minimum(d0, d)
    marge = np.clip((d0 - dm + .002) / .006, 0, 1)
    belly = belly * marge
    W /= W.sum(1)[:, None]
    ordre = np.argsort(-W, axis=1)[:, :4]
    w4 = np.take_along_axis(W, ordre, 1)
    w4[w4 < .02] = 0
    w4 /= w4.sum(1)[:, None]
    q4 = np.round(w4 * 255).astype(int)
    q4[:, 0] += 255 - q4.sum(1)
    nV, nT = len(v), len(tri)
    assert nV < 65536
    out = struct.pack("<4sHH", b"NFH1", nV, 0) + struct.pack("<I", nT)
    out += np.round(v * 8192).astype("<i2").tobytes()
    out += np.round(N * 127).astype("i1").tobytes()
    out += ordre.astype("u1").tobytes() + q4.astype("u1").tobytes()
    out += np.stack([mus, np.round(belly * 255), np.round(np.clip(fib, -1.5, 1.5) / 3 * 255 + 127.5), np.round(ao * 255)], -1).astype("u1").tobytes()
    out += tri.astype("<u2").tobytes()
    SORTIE.write_bytes(gzip.compress(out, 9, mtime=0))
    print(nV, "points,", nT, "triangles (moitié),", len(out) // 1024, "Ko,", SORTIE.stat().st_size // 1024, "Ko compressé")


main()
