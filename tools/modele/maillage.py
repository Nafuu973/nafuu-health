"""Outils de maillage : subdivision, lissage, bords, lancer de rayons, écriture de corps.bin."""
import gzip
import struct

import numba as nb
import numpy as np
import scipy.sparse as sp
from scipy.sparse.csgraph import reverse_cuthill_mckee


def lisse01(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def coins(Q):
    """Q : faces à 4 sommets, ou 3 avec -1 en dernier. Un « coin » = un sommet dans une face."""
    tri = Q[:, 3] < 0; m = len(Q); f = np.repeat(np.arange(m), 4); j = np.tile(np.arange(4), m); g = ~(np.repeat(tri, 4) & (j == 3))
    k = np.where(np.repeat(tri, 4), 3, 4); v = Q.ravel(); s = Q[f, (j + 1) % k]; pid = np.cumsum(g) - 1; prec = pid[f * 4 + (j - 1) % k]
    return f[g], v[g], s[g], prec[g], k[g]
def aretes(Q):
    f, v, s, _, _ = coins(Q); u, inv, nb = np.unique(np.sort(np.stack([v, s], 1), 1), axis=0, return_inverse=True, return_counts=True); return u, inv.ravel(), nb
def laplace(n, Q, plus=None):
    u, _, _ = aretes(Q)
    if plus is not None and len(plus): u = np.concatenate([u, plus])
    A = sp.coo_matrix((np.ones(2 * len(u)), (np.r_[u[:, 0], u[:, 1]], np.r_[u[:, 1], u[:, 0]])), (n, n)).tocsr(); d = np.asarray(A.sum(1)).ravel(); d[d == 0] = 1; return sp.diags(1 / d) @ A
def catmull(V, Q):
    """Une subdivision de Catmull-Clark. Rend aussi la matrice qui transporte poids et matières."""
    n, m = len(V), len(Q); fc, vc, sc, prec, kc = coins(Q); u, eq, nb = aretes(Q); ne = len(u); un = np.ones(len(fc))
    F = sp.coo_matrix((1 / kc, (fc, vc)), (m, n)).tocsr()
    mid = sp.coo_matrix((np.full(2 * ne, .5), (np.repeat(np.arange(ne), 2), u.ravel())), (ne, n)).tocsr()
    fe = sp.coo_matrix((un, (eq, fc)), (ne, m)).tocsr(); bord = nb == 1
    E = sp.diags(np.where(bord, 1, .5)) @ mid + sp.diags(np.where(bord, 0, .25)) @ (fe @ F)
    val = np.bincount(u.ravel(), minlength=n); vb = np.zeros(n, bool); vb[u[bord].ravel()] = True
    vf = sp.coo_matrix((un, (vc, fc)), (n, m)).tocsr(); ve = sp.coo_matrix((np.ones(2 * ne), (u.ravel(), np.repeat(np.arange(ne), 2))), (n, ne)).tocsr()
    N = np.maximum(val, 1).astype(float); nf = np.maximum(np.asarray(vf.sum(1)).ravel(), 1); I = sp.identity(n, format="csr")
    inte = sp.diags(1 / N) @ (sp.diags(1 / nf) @ vf @ F) + sp.diags(2 / N) @ (sp.diags(1 / N) @ ve @ mid) + sp.diags((N - 3) / N) @ I
    P = sp.diags((~vb).astype(float)) @ inte + sp.diags(vb.astype(float)) @ I; S = sp.vstack([P, E, F]).tocsr()
    return S @ V, np.stack([vc, n + eq, n + ne + fc, n + eq[prec]], 1), S
def normales(V, Q):
    f, v, s, prec, k = coins(Q); c = np.cross(V[v], V[s]); a = np.zeros((len(Q), 3)); np.add.at(a, f, c); N = np.zeros_like(V); np.add.at(N, v, a[f])
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)
def boucles(Q):
    """Bords ouverts, dans l'ordre."""
    f, v, s, _, _ = coins(Q); u, inv, nb = np.unique(np.sort(np.stack([v, s], 1), 1), axis=0, return_inverse=True, return_counts=True); b = nb[inv.ravel()] == 1
    suiv = dict(zip(v[b].tolist(), s[b].tolist())); L = []
    while suiv:
        a = next(iter(suiv)); l = [a]; c = suiv.pop(a)
        while c != a and c in suiv: l.append(c); c = suiv.pop(c)
        L.append(l)
    return L
def ferme(V, l):
    """Ferme une fente : on joint le haut et le bas à partir des deux coins."""
    l = l[::-1]; P = V[l]; d = np.linalg.norm(P[:, None] - P[None], axis=2); i, j = np.unravel_index(d.argmax(), d.shape); n = len(l); i, j = min(i, j), max(i, j)
    a = [l[q] for q in range(i, j + 1)]; b = [l[(i - q) % n] for q in range(0, n - (j - i) + 1)]; out = []
    while len(a) != len(b): # côté le plus court : on répète un sommet au milieu
        c = a if len(a) < len(b) else b; c.insert(len(c) // 2, c[len(c) // 2])
    for q in range(len(a) - 1):
        f = [a[q], a[q + 1], b[q + 1], b[q]]; g = [x for r, x in enumerate(f) if x != f[r - 1]]
        if len(set(g)) >= 3: out.append((g + [-1])[:4])
    return out
def range_(V, T, W, *att):
    """Renumérote les sommets dans l'ordre des triangles : fichier plus petit, dessin plus rapide."""
    n = len(V); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); A = sp.coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr(); o = reverse_cuthill_mckee(A, True); inv = np.empty(n, int); inv[o] = np.arange(n)
    T = inv[T]; r = T.argmin(1); T = np.stack([T[np.arange(len(T)), (r + i) % 3] for i in range(3)], 1); T = T[np.lexsort((T[:, 2], T[:, 1], T[:, 0]))]
    return (V[o], T, W[o]) + tuple(a[o] for a in att)
@nb.njit(parallel=True, fastmath=True, cache=True)
def libre(P, N, A, E1, E2, dirs, lmax):
    out = np.zeros(len(P))
    for i in nb.prange(len(P)):
        n = N[i]; o = P[i] + n * 4e-4; s = 0.; w = 0.
        for d0 in dirs:
            c = d0[0]*n[0]+d0[1]*n[1]+d0[2]*n[2]
            if c < .05: continue
            w += c; hit = False
            for t in range(len(A)):
                px = d0[1]*E2[t,2]-d0[2]*E2[t,1]; py = d0[2]*E2[t,0]-d0[0]*E2[t,2]; pz = d0[0]*E2[t,1]-d0[1]*E2[t,0]
                det = E1[t,0]*px+E1[t,1]*py+E1[t,2]*pz
                if abs(det) < 1e-14: continue
                iv = 1./det; tx=o[0]-A[t,0]; ty=o[1]-A[t,1]; tz=o[2]-A[t,2]
                u = (tx*px+ty*py+tz*pz)*iv
                if u < 0 or u > 1: continue
                qx=ty*E1[t,2]-tz*E1[t,1]; qy=tz*E1[t,0]-tx*E1[t,2]; qz=tx*E1[t,1]-ty*E1[t,0]
                v = (d0[0]*qx+d0[1]*qy+d0[2]*qz)*iv
                if v < 0 or u+v > 1: continue
                h = (E2[t,0]*qx+E2[t,1]*qy+E2[t,2]*qz)*iv
                if h > 1e-6 and h < lmax: hit = True; break
            if not hit: s += c
        out[i] = s/w if w > 0 else 0.
    return out
def sphere(n):
    i = np.arange(n) + .5; ph = np.arccos(1 - 2*i/n); th = np.pi*(1+5**.5)*i; return np.stack([np.cos(th)*np.sin(ph), np.sin(th)*np.sin(ph), np.cos(ph)], 1)
def ouverture(P, N, V, Q, lmax, n=96):
    T = np.concatenate([Q[:, [0,1,2]], Q[:, [0,2,3]]]); A = V[T[:,0]]; return libre(P, N, A, V[T[:,1]]-A, V[T[:,2]]-A, sphere(n), lmax)
def ecrit(sortie, V, N, T, W, at, fib):
    """Écrit le fichier : positions et indices en écarts, octets hauts et bas séparés, pour bien se compresser. Les normales sont refaites à l'ouverture."""
    o4 = np.argsort(-W, 1, kind="stable")[:, :4]; w4 = np.take_along_axis(W, o4, 1); w4[w4 < .015] = 0; w4 /= w4.sum(1)[:, None]; q4 = np.round(w4 * 255).astype(int); q4[:, 0] += 255 - q4.sum(1); o4[q4 == 0] = 0
    nV, nT = len(V), len(T); assert nV < 65536, nV
    def ecart(a): z = np.diff(np.asarray(a).astype(np.int64), prepend=0) & 0xffff; return (z & 255).astype("u1").tobytes() + (z >> 8).astype("u1").tobytes()
    P = np.round(V * 8192).astype(int); out = struct.pack("<4sHHI", b"NFH2", nV, 0, nT)
    for i in range(3): out += ecart(P[:, i])
    Nq = np.round(N * 127).astype("i1"); out += Nq.T.tobytes() + np.round(fib * 127).astype("i1").tobytes() + o4.astype("u1").T.tobytes() + q4.astype("u1").T.tobytes() + np.clip(np.round(at), 0, 255).astype("u1").T.tobytes() + ecart(T.ravel())
    sortie.write_bytes(gzip.compress(out, 9, mtime=0)); print(nV, "points", nT, "triangles", sortie.stat().st_size // 1024, "Ko")
