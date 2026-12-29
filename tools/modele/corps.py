"""Fabrique le corps de l'app et l'écrit dans docs/corps.bin.

Usage : python3 tools/modele/corps.py DOSSIER [SORTIE]
  DOSSIER : le dossier makehuman/data du projet MakeHuman (https://github.com/makehumancommunity/makehuman).
  Dépendances : numpy, scipy, scikit-image, numba. À relancer seulement pour changer le corps.

Source du corps : maillage de base, formes et poids d'articulation de MakeHuman, publiés sous licence CC0 1.0
(domaine public ; voir LICENSE.md, section C, et l'en-tête de chaque fichier .target). Leur code n'est pas repris.

Étapes : 1. corps neutre, yeux fermés ; 2. mise au squelette de l'app ; 3. cheveux, short, chaussures ;
4. les muscles de formes.py sont projetés sur la peau ; 5. écriture. Le script affiche la table J à reporter dans figure.js.
Seule la moitié gauche est écrite ; l'app fabrique la droite en miroir.
"""
import json
import sys
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.interpolate import PchipInterpolator as PI
from scipy.sparse.csgraph import connected_components
from skimage.measure import marching_cubes

from formes import FORMES, repere as repere_forme
from maillage import aretes, boucles, catmull, ecrit, ferme, laplace, lisse01, normales, ouverture, range_

if len(sys.argv) < 2: sys.exit(__doc__)
D = Path(sys.argv[1])
SORTIE = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "docs" / "corps.bin"


# ---------------------------------------------------------------- lecture de MakeHuman
def obj():
    V, G, g = [], {}, None
    for l in open(D/"3dobjs/base.obj"):
        p = l.split()
        if not p: continue
        if p[0] == "v": V.append([float(x) for x in p[1:4]])
        elif p[0] == "g": g = p[1]
        elif p[0] == "f": G.setdefault(g, []).append([int(q.split("/")[0]) - 1 for q in p[1:]])
    return np.array(V), G
def cible(V, nom, k):
    f = D/"targets"/(nom + ".target"); 
    for l in open(f):
        if l[0] == "#" or not l.strip(): continue
        p = l.split(); V[int(p[0])] += k * np.array([float(x) for x in p[1:4]])
def joint(V, G, n): return V[np.unique(np.concatenate([np.array(f) for f in G["joint-" + n]]))].mean(0)
def poids(): return json.load(open(D/"rigs/default_weights.mhw"))["weights"]


# ---------------------------------------------------------------- corps neutre
OS = ["bassin","lombes","dorsales","thorax","cou","tete","clavicule","bras","avantbras","main","doigts","cuisse","jambe","pied","orteils","doigts2","pouce","index","index2","annulaire","annulaire2","auriculaire","auriculaire2","pouce2"]
DOIGTS = {2: "index", 3: "doigts", 4: "annulaire", 5: "auriculaire"}
IDX = {n: i for i, n in enumerate(OS)}
JR = np.array([[0,.96,0],[0,1.04,-.02],[0,1.16,-.025],[0,1.28,-.03],[0,1.475,-.03],[0,1.60,-.01],[.03,1.45,0],[.185,1.435,-.01],[.351,1.197,-.004],[.502,.981,.002],[.566,.889,.006],[.098,.92,0],[.107,.50,.004],[.108,.095,-.014],[.117,.022,.105]] + [[0,0,0]] * 9, float)
nor = lambda a: a / np.linalg.norm(a)
def perp(v, d): return nor(v - np.dot(v, d) * d)

V, G = obj()
for r in ("caucasian", "african", "asian"): cible(V, f"macrodetails/{r}-male-young", 1 / 3)
for s in ("left","right"):
    cible(V, f"expression/units/caucasian/eye-{s}-closure", 1.0)
cible(V, "mouth/mouth-angles-up", .45)
MUS = .85
cible(V, "macrodetails/universal-male-young-averagemuscle-averageweight", 1 - MUS); cible(V, "macrodetails/universal-male-young-maxmuscle-averageweight", MUS)
corps = np.unique(np.concatenate([np.array(f) for f in G["body"]])); y0 = V[corps][:, 1].min(); k = 1.80 / (V[corps][:, 1].max() - y0)
Jm = lambda n: (joint(V, G, n) - [0, y0, 0]) * k
A = {n: Jm(n) for n in ("l-shoulder","l-elbow","l-hand","l-finger-3-1","l-finger-2-1","l-finger-5-1","l-finger-3-2","l-finger-3-3","l-finger-3-4","l-finger-1-1","l-finger-1-2","l-finger-1-3","l-finger-1-4","l-upper-leg","l-knee","l-ankle","l-foot-1","l-foot-2","l-clavicle","neck","head","head-2","l-eye") + tuple(f"l-finger-{d}-{q}" for d in (2, 3, 4, 5) for q in (1, 2))}
V = (V - [0, y0, 0]) * k
nB = len(corps); V = V[:13380]; Q = np.array([f for f in G["body"] if len(f) == 4])

# ---- poids : os MakeHuman -> os de l'app
P0 = poids(); W = {}
def add(o, nom, f=1.0, m=None):
    a = W.setdefault(o, np.zeros(13380))
    for i, w in P0.get(nom, []):
        if i < 13380: a[i] += w * f if m is None else w * m[i]
y = V[:, 1]
tronc = np.zeros(13380)
for n in P0:
    if n in ("root",) or n.startswith(("spine", "pelvis", "breast")):
        for i, w in P0[n]:
            if i < 13380: tronc[i] += w
a, b, c = lisse01(y, .985, 1.075), lisse01(y, 1.09, 1.20), lisse01(y, 1.20, 1.34)
W["bassin"], W["lombes"], W["dorsales"], W["thorax"] = tronc * (1 - a), tronc * a * (1 - b), tronc * a * b * (1 - c), tronc * a * b * c
for n in P0:
    if n.startswith("neck"): add("cou", n)
    elif n == "head" or n.startswith(("jaw","eye.","levator","oculi","orbic","oris","risor","special","temporalis","tongue")): add("tete", n)
for s in (".L", ".R"):
    pre = "" if s == ".L" else "R:"
    for n, o in [("clavicle","clavicule"),("shoulder01","clavicule"),("upperarm01","bras"),("upperarm02","bras"),("lowerarm01","avantbras"),("lowerarm02","avantbras2"),("wrist","main"),("metacarpal2","main"),("metacarpal3","main"),("metacarpal4","main"),("metacarpal1","main"),
                 ("finger1-1","pouce"),("finger1-2","pouce2"),("finger1-3","pouce2"),("upperleg01","cuisse"),("upperleg02","cuisse"),("lowerleg01","jambe"),("lowerleg02","jambe"),("foot","pied")]: add(pre + o, n + s)
    for d in range(2, 6):
        add(pre + DOIGTS[d], f"finger{d}-1{s}"); add(pre + DOIGTS[d] + "2", f"finger{d}-2{s}"); add(pre + DOIGTS[d] + "2", f"finger{d}-3{s}")
    for d in range(1, 6):
        for ph in range(1, 4): add(pre + "orteils", f"toe{d}-{ph}{s}")
noms = list(W); M = np.stack([W[n] for n in noms], 1); M /= M.sum(1)[:, None]

# ---- mise au squelette de l'app : chaque os tourne, s'allonge et se place
def repere(d, r): d = nor(d); r = perp(r, d); return np.stack([d, r, np.cross(d, r)], 1)
def transf(s0, sd, sr, t0, td, tr, sl=1.0, st=1.0):
    R = repere(td, tr) @ np.diag([sl, st, st]) @ repere(sd, sr).T; return R, t0 - R @ s0
J = {o: JR[IDX[o]].copy() for o in OS}
X, Y, Z = np.eye(3)
TR = {"bassin": (np.eye(3), np.array([0, -.030, .006])), "lombes": (np.eye(3), np.array([0, -.020, .006])), "dorsales": (np.eye(3), np.array([0, -.010, .002])), "thorax": (np.eye(3), np.array([0, 0, -.006]))}
TR["cou"] = (np.eye(3), np.array([0, -.012, -.014])); TR["tete"] = (np.eye(3), np.array([0, -.014, -.022]))
ep, co, po = A["l-shoulder"], A["l-elbow"], A["l-hand"]
fl = perp(po - co, nor(co - ep))  # sens de la flexion du coude
TR["clavicule"] = (np.eye(3), J["bras"] - ep)
dl = lambda a, b, c, d: np.linalg.norm(c - d) / np.linalg.norm(a - b)
TR["bras"] = transf(ep, co - ep, fl, J["bras"], J["avantbras"] - J["bras"], Z, dl(ep, co, J["bras"], J["avantbras"]))
hd = A["l-finger-3-1"] - po; trav = A["l-finger-2-1"] - A["l-finger-5-1"]; hd0 = J["doigts"] - J["main"]
sf = dl(co, po, J["avantbras"], J["main"]); fd, fd0 = po - co, J["main"] - J["avantbras"]
# torsion entre coude et poignet, répartie le long de l'avant-bras
Rf = repere(fd0, Z) @ repere(fd, perp(ep - co, nor(fd))).T
Rh = repere(hd0, Z) @ repere(hd, trav).T
va, vb = perp(Rf @ trav, nor(fd0)), perp(Rh @ trav, nor(fd0)); ang = np.degrees(np.arctan2(np.dot(np.cross(va, vb), nor(fd0)), va @ vb))
def rotd(u, deg):
    u = nor(u); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); t = np.radians(deg); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def seg(R, s0, t0, d0, sl): # rotation + allongement le long de d0
    d0 = nor(d0); S = np.eye(3) + (sl - 1) * np.outer(d0, d0); R = S @ R; return R, t0 - R @ s0
TR["avantbras"] = seg(rotd(fd0, ang * .25) @ Rf, co, J["avantbras"], fd0, sf); TR["avantbras2"] = seg(rotd(fd0, ang * .8) @ Rf, co, J["avantbras"], fd0, sf)
sm = np.linalg.norm(hd0) / np.linalg.norm(hd)
TR["main"] = (Rh, J["main"] - Rh @ po)
J["doigts"] = Rh @ A["l-finger-3-1"] + TR["main"][1]
# doigts : on les laisse dans leur légère flexion naturelle
pose_main = lambda n: Rh @ A[n] + TR["main"][1]
for o in OS[15:] + ["doigts"]: TR[o] = TR["main"]
for d, o in DOIGTS.items(): J[o], J[o + "2"] = pose_main(f"l-finger-{d}-1"), pose_main(f"l-finger-{d}-2")
J["pouce"], J["pouce2"] = pose_main("l-finger-1-1"), pose_main("l-finger-1-2")
ha, ge, ch, or1, or2 = A["l-upper-leg"], A["l-knee"], A["l-ankle"], A["l-foot-1"], A["l-foot-2"]
TR["cuisse"] = transf(ha, ge - ha, Z, J["cuisse"], J["jambe"] - J["cuisse"], Z, dl(ha, ge, J["cuisse"], J["jambe"]), .97)
TR["jambe"] = transf(ge, ch - ge, Z, J["jambe"], J["pied"] - J["jambe"], Z, dl(ge, ch, J["jambe"], J["pied"]), .97)
fp = or1 - ch; fp[1] = 0
Rp = repere(np.array([.06, 0, 1.]), Y) @ repere(fp, Y).T; pied = np.array([J["pied"][0], ch[1], J["pied"][2]]); TR["pied"] = (Rp, pied - Rp @ ch); TR["orteils"] = TR["pied"]
J["orteils"] = Rp @ or1 + TR["pied"][1]
MX = np.diag([-1, 1, 1])
for o in list(TR): R, t = TR[o]; TR["R:" + o] = (MX @ R @ MX, MX @ t)
Vn = np.zeros_like(V)
for i, n in enumerate(noms):
    R, t = TR[n]; Vn += M[:, i:i + 1] * (V @ R.T + t)
V = Vn
J = np.array([J[o] for o in OS])


# ---------------------------------------------------------------- visage, cheveux, short, chaussures
N = normales(V, Q); hv = np.where(V[:, 1] > 1.5)[0]; cache = np.zeros(len(V), bool); cache[hv] = ouverture(V[hv], N[hv], V, Q, .5, 128) < .06; Q = Q[~cache[Q].any(1)]
u, _, _ = aretes(Q); nc, lab = connected_components(sp.coo_matrix((np.ones(len(u)), (u[:, 0], u[:, 1])), (len(V),) * 2), directed=False); Q = Q[lab[Q[:, 0]] == np.bincount(lab[Q[:, 0]]).argmax()]
Q = np.concatenate([Q, np.array([f for l in boucles(Q) for f in ferme(V, l)])])
pied = (V[:, 1] < .066) & (V[:, 2] < .25); Q = Q[~pied[np.where(Q >= 0, Q, Q[:, :1])].all(1)]
ut = np.unique(Q[Q >= 0]); re_ = -np.ones(len(V) + 1, int); re_[ut] = np.arange(len(ut)); Q = np.where(Q >= 0, re_[Q], -1); V, M = V[ut], M[ut]
Lp = laplace(len(V), Q); x, y, zz = V.T; dv = (zz > .03) & (y > 1.52)
yeux = np.exp(-(((np.abs(x) - .031) / .022) ** 2 + ((y - 1.667) / .016) ** 2) * .9) * dv; bouche = np.exp(-((x / .034) ** 2 + ((y - 1.598) / .016) ** 2) * .8) * dv; nez = np.exp(-((x / .018) ** 2 + ((y - 1.632) / .024) ** 2) * .7) * (zz > .06)
m = np.clip(.10 * dv + .34 * yeux + .26 * bouche - .2 * nez, 0, 1)[:, None]
# poitrine : pas de détail inutile
m = np.maximum(m, (.8 * np.exp(-(((np.abs(x) - .105) / .03) ** 2 + ((y - 1.30) / .03) ** 2)) * (zz > .05))[:, None])
# sous le short, le tissu lisse les creux
sh = lisse01(y, .64, .74) * (1 - lisse01(y, .99, 1.02)) * (np.abs(x) < .26); m = np.maximum(m, (sh * .5 + .5 * sh * np.exp(-(x / .045) ** 2) * lisse01(y, .80, .84))[:, None])
for _ in range(26): V = V * (1 - .6 * m) + (Lp @ V) * .6 * m
def cheveux(V):
    x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; t = np.degrees(np.arctan2(x, z - .035))
    b = PI([0, 22, 40, 54, 64, 73, 84, 98, 114, 135, 158, 180], [1.741, 1.740, 1.736, 1.724, 1.697, 1.676, 1.690, 1.703, 1.672, 1.624, 1.602, 1.598])(t); return np.where(y > 1.55, (y - b) * .9, -1)
def sourcils(V):
    x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]; c = 1.6868 + .0045 * np.sin(np.clip((x - .014) / .040, 0, 1) * np.pi * .8); e = np.interp(x, [.013, .020, .040, .055], [.0022, .0036, .0030, .0008]); return np.where((z > .04) & (y > 1.6) & (x > .012) & (x < .056), (e - np.abs(y - c)) * 1.0, -1)
def short(V):
    y = V[:, 1]; return np.where((np.abs(V[:, 0]) < .27) & (y > .5) & (y < 1.2), np.minimum(1.012 - y, y - (.655 + .012 * lisse01(np.abs(V[:, 0]), .04, .16))), -1)
def chaussure(pas=.0046):
    kz = np.array([-.092, -.075, -.045, 0, .045, .09, .125, .16, .19, .208]); kw = np.array([.022, .034, .037, .0345, .0385, .046, .0480, .045, .037, .023]); kh = np.array([.074, .090, .088, .088, .084, .066, .053, .045, .038, .028])
    w, h = PI(kz, kw), PI(kz, kh)
    X, Y, Z = np.meshgrid(np.arange(.04, .20, pas), np.arange(-.012, .125, pas), np.arange(-.115, .23, pas), indexing="ij")
    zc = np.clip(Z, kz[0], kz[-1]); W, H = w(zc), h(zc); sem = 1 + .055 * (1 - lisse01(Y, .016, .022)); cx = .110 + .05 * (Z + .014) + .004 * np.sin(np.clip((Z - .02) / .19, 0, 1) * np.pi)
    a = np.abs(X - cx) / (W * sem); b = np.abs(Y - H * .5) / (H * .5); bout = np.maximum(np.maximum(kz[0] - Z, Z - kz[-1]), 0) / .012
    r = (a ** 2.5 + b ** 3.2 + bout ** 2.2) ** (1 / 2.6) - 1
    v, t, _, _ = marching_cubes(r * .03, 0, spacing=(pas,) * 3); v += [.04, -.012, -.115]
    n = len(v); E = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); A = sp.coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; L = sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
    for _ in range(9): v = .5 * v + .5 * (L @ v)
    v[:, 1] = np.maximum(v[:, 1] - v[:, 1].min(), 0)
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); N = np.zeros_like(v)
    for i in range(3): np.add.at(N, t[:, i], c)
    N /= np.linalg.norm(N, axis=1)[:, None]
    if (N * (v - v.mean(0))).sum() < 0: t = t[:, ::-1]; N = -N
    P = np.zeros((n, len(OS))); o = lisse01(v[:, 2], .085, .135); P[:, OS.index("pied")] = 1 - o; P[:, OS.index("orteils")] = o
    return v, N, t, P


# ---------------------------------------------------------------- muscles sur la peau
def coord(f, p):
    """Position le long du muscle (0 à 1), en travers (±1 au bord), et profondeur sous la peau."""
    P, R = f["P"], f["R"]; T, Nn = repere_forme(f); prox = np.full(len(p), 1e9); seg = np.zeros(len(p), int); tt = np.zeros(len(p))
    for i in range(len(P) - 1):
        ab = P[i + 1] - P[i]; t = ((p - P[i]) @ ab) / (ab @ ab); tc = np.clip(t, 0, 1); d = p - (P[i] + tc[:, None] * ab); n = (Nn[i] + Nn[i + 1]) / 2; dn = d @ n
        e = np.linalg.norm(d - .7 * dn[:, None] * n, axis=1); m = e < prox; prox[m], seg[m], tt[m] = e[m], i, (t if i in (0, len(P) - 2) else tc)[m]
    tc = np.clip(tt, 0, 1); u = tc[:, None]; mix = lambda A: A[seg] * (1 - u) + A[seg + 1] * u; d = p - mix(P); ax, n, r = mix(T), mix(Nn), mix(R); ax /= np.linalg.norm(ax, axis=1)[:, None]; n /= np.linalg.norm(n, axis=1)[:, None]
    return (seg + tt) / (len(P) - 1), (d * np.cross(ax, n)).sum(1) / r[:, 1], (d * n).sum(1) - r[:, 0], n
def intensites(V, N, Q, it=9):
    I = np.zeros((len(V), 23)); C = np.zeros((len(V), 23))
    for f in FORMES:
        if not f["m"]: continue
        u, cr, dn, n = coord(f, V); bout = lisse01(u, -.06, .10) * (1 - lisse01(u, .90, 1.06)); face = lisse01((N * n).sum(1), -.15, .45); large = 1.0 if f["m"] in (12,) else 1.08
        q = bout * (1 - lisse01(np.abs(cr) / large, .72, 1.28)) * lisse01(dn, -.095, -.070) * (1 - lisse01(dn, .040, .060)) * face
        if f["m"] == 11: q = q * (1 - lisse01(V[:, 1], 1.21, 1.28))  # plus haut, les érecteurs passent sous le trapèze
        k = q > I[:, f["m"]]; I[k, f["m"]] = q[k]; C[k, f["m"]] = cr[k]
    L = laplace(len(V), Q)
    for _ in range(it): I = .45 * I + .55 * (L @ I)
    return I, C
CENTRE = {"cuisse": "bassin", "jambe": "bassin", "pied": "bassin", "clavicule": "thorax", "bras": "thorax"}
def moitie(V, N, Q, M, F):
    """Garde la moitié gauche ; l'app fabrique la droite en miroir. Au milieu, seuls les os du tronc commandent : pas de fente."""
    n = len(V); g = np.where(Q >= 0, V[Q][:, :, 0], 0).sum(1) > 0; Q = Q[g]; ut = np.unique(Q); re_ = -np.ones(n, int); re_[ut] = np.arange(len(ut)); Q = re_[Q]
    V, N, M, F = V[ut].copy(), N[ut].copy(), M[ut], F[ut]; c = V[:, 0] < 1e-4; V[c, 0] = 0; N[c, 0] = 0; N /= np.linalg.norm(N, axis=1)[:, None]
    W = np.zeros((len(V), len(OS))); mil = (1 - lisse01(V[:, 0], 0, .04)) * lisse01(V[:, 1], .80, .87); mil[V[:, 0] == 0] = 1  # sous l'entrejambe, chaque cuisse est libre
    for i, nn in enumerate(noms):
        d = nn.startswith("R:"); b = nn[2:] if d else nn; b = "avantbras" if b == "avantbras2" else b
        if d and b in OS[:6]: d = False
        if d: W[:, OS.index(CENTRE.get(b, "bassin"))] += M[:, i]
        elif b in CENTRE: W[:, OS.index(b)] += M[:, i] * (1 - mil); W[:, OS.index(CENTRE[b])] += M[:, i] * mil
        else: W[:, OS.index(b)] += M[:, i]
    return V, N, Q, W, F


# ---------------------------------------------------------------- assemblage
V, Q, S = catmull(V, Q); M = S @ M; N = normales(V, Q)
ch, br, st = cheveux(V), sourcils(V), short(V)
V0, N0 = V.copy(), N.copy()
# épaisseurs : cheveux, tissu
Lg = laplace(len(V), Q); top = lisse01(V[:, 1], 1.70, 1.78)
hc = lisse01(ch, -.001, .020) * (.0075 + .0055 * top); hs = lisse01(st, -.0005, .0035) * (.0040 + .0065 * (1 - lisse01(V[:, 1], .66, .86)))
V = V + N * (hc + hs)[:, None]; N = normales(V, Q)
F = np.stack([np.maximum(ch, br), st], 1); V, N, Q, W, FF = moitie(V, N, Q, M, np.c_[F, V0, N0])
I, C = intensites(FF[:, 2:5], FF[:, 5:8], Q); o2 = np.sort(I[:, 1:], 1); mus = I.argmax(1); force = np.clip((o2[:, -1] - .92 * o2[:, -2]) * 1.35, 0, 1); mus[o2[:, -1] < .02] = 0; fib = np.clip(C[np.arange(len(V)), mus], -1.5, 1.5) / 1.5
T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
f = np.where(V[:, 1] > 1.5, FF[:, 0], FF[:, 1]); mat = np.clip(128 + f * 9000, 0, 255)
ao = ouverture(V, N, np.concatenate([V, V * [-1, 1, 1]]), np.concatenate([Q, Q[:, ::-1] + len(V)]), .045, 40)
ao = np.clip(ao * 1.05, 0, 1)
at = np.c_[mus, force * 255, mat, ao * 255]
cv, cn, ct, cw = chaussure(); print("chaussure", len(cv)); k = len(V)
V, N, W, T = np.concatenate([V, cv]), np.concatenate([N, cn]), np.concatenate([W, cw]), np.concatenate([T, ct + k]); at = np.concatenate([at, np.c_[np.zeros(len(cv)), np.zeros(len(cv)), np.full(len(cv), 255), np.full(len(cv), 255)]]); fib = np.r_[fib, np.zeros(len(cv))]
V, T, W, N, at, fib = range_(V, T, W, N, at, fib); ecrit(SORTIE, V, N, T, W, at, fib)
print("const J = [" + ", ".join("[" + ", ".join(f"{x:.4f}".rstrip("0").rstrip(".") or "0" for x in j) + "]" for j in J) + "];")
