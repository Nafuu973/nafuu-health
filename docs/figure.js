"use strict";
/* Le corps vivant : charge corps.bin, pose le squelette, dessine en WebGL.
   Un seul contexte graphique pour toute l'app ; chaque vue est un <canvas> 2D qui reçoit l'image. */

const Fig = (() => {
  /* ---------- Petits calculs ---------- */
  const add = (a, b, k) => [a[0] + b[0] * (k ?? 1), a[1] + b[1] * (k ?? 1), a[2] + b[2] * (k ?? 1)];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const nor = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const perp = (v, d) => { const p = add(v, d, -dot(v, d)); return len(p) < 1e-4 ? nor(cross(d, Math.abs(d[0]) < .9 ? [1, 0, 0] : [0, 1, 0])) : nor(p); };
  const mir = a => [-a[0], a[1], a[2]];
  const lerp = (a, b, t) => a + (b - a) * t;
  const rad = d => d * Math.PI / 180;
  // Matrices 3×3 rangées par colonnes : [c0, c1, c2]
  const mv = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
  const mm = (a, b) => [mv(a, b[0]), mv(a, b[1]), mv(a, b[2])];
  const tr = m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
  const rx = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[1, 0, 0], [0, c, s], [0, -s, c]]; };
  const ry = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
  const rz = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };
  const base = (d, f) => [d, f, cross(d, f)];
  const rot = (d, f, d0, f0) => mm(base(d, f), tr(base(d0, f0)));
  const axe = (u, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), k = 1 - c, [x, y, z] = u;
    return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; };

  /* ---------- Squelette au repos (côté gauche, mètres) ---------- */
  const N = { bassin: 0, lombes: 1, dorsales: 2, thorax: 3, cou: 4, tete: 5, clavicule: 6, bras: 7, avantbras: 8, main: 9, doigts: 10, cuisse: 11, jambe: 12, pied: 13, orteils: 14 }; // 15 à 23 : les doigts
  const J = [[0, .96, 0], [0, 1.04, -.02], [0, 1.16, -.025], [0, 1.28, -.03], [0, 1.475, -.03], [0, 1.60, -.01], [.03, 1.45, 0], [.185, 1.435, -.01],
    [.351, 1.197, -.004], [.502, .981, .002], [.5688, .885, .0062], [.098, .92, 0], [.107, .50, .004], [.108, .095, -.014], [.117, .022, .105], [.5787, .848, .0023], [.5225, .9444, .0313], [.5642, .8822, .0358], [.5735, .8547, .041],
    [.5658, .8901, -.0162], [.5751, .8589, -.0254], [.5552, .8953, -.0376], [.5594, .8731, -.0466], [.5098, .921, .0541]];
  // index, majeur, annulaire, auriculaire : première phalange, les deux suivantes, et leur part de flexion au repos
  const DOIGTS = [[17, 18, .7], [10, 15, 1], [19, 20, 1.25], [21, 22, 1.5]];
  const LB = len(sub(J[8], J[7])), LA = len(sub(J[9], J[8])), LC = len(sub(J[12], J[11])), LJ = len(sub(J[13], J[12]));
  const PALME = [-.819, -.574, 0];

  /* Deux os, une cible, une direction pour le coude ou le genou. */
  function ik(S, T, l1, l2, pole) {
    let d = sub(T, S), D = len(d);
    // Près de l'extension complète, le membre se tend en douceur : le genou et le coude ne claquent pas.
    const max = l1 + l2, min = Math.abs(l1 - l2) + .02, mou = .014, vrai = Math.min(D, max * 1.002);
    d = nor(d); D = Math.max(min, D > max - mou ? max - mou * Math.exp((max - mou - D) / mou) : D);
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = perp(pole, d);
    const E = add(add(S, d, a), p, hh), W = add(S, d, Math.max(D, vrai));
    return { E, W, u: nor(sub(E, S)), v: nor(sub(W, E)), p };
  }

  /* Un membre libre décrit un arc autour de l'épaule ou de la hanche : une jambe tendue reste tendue en montant. */
  function arcVers(q, R, S, bas) { const w = add(S, mv(R, q.d), q.l); if (q.sol) w[1] = Math.max(w[1], bas); return w; }
  /* pose -> positions et rotations des os de chaque côté */
  function squelette(P) {
    const R = [], O = [], out = { G: { R: [], O: [] }, D: { R: [], O: [] } };
    const r = P.r || [0, 0, 0], s = P.s || [0, 0, 0];
    R[0] = mm(mm(mm(ry(r[1]), rx(r[0])), rz(r[2])), ry(r[3] || 0)); O[0] = P.p.slice();
    const at = (b, v) => add(O[b], mv(R[b], sub(v, J[b])));
    [1, 2, 3].forEach(b => { O[b] = at(b - 1, J[b]); R[b] = mm(R[b - 1], mm(mm(rx(s[0] / 3), rz(-s[1] / 3)), ry(s[2] / 3))); });
    const n = P.n || 0, nt = P.nt || 0;
    O[4] = at(3, J[4]); R[4] = mm(R[3], mm(rx(n * .5), ry(nt * .5)));
    O[5] = at(4, J[5]); R[5] = mm(R[4], mm(rx(n * .5), ry(nt * .5)));
    for (const c of ["G", "D"]) {
      const k = c === "G" ? 1 : -1, m = v => k === 1 ? v : mir(v), Rk = R.slice(), Ok = O.slice();
      const g = key => { const v = P[key + c]; if (v !== undefined) return v; const w = P[key]; return w === undefined ? undefined : (k === 1 || !Array.isArray(w) || typeof w[0] !== "number" ? w : mir(w)); };
      const rel = (b, v) => add(O[b], mv(R[b], sub(v, J[b])));
      /* Bras */
      let W = P.arc && P.arc["m" + c] ? arcVers(P.arc["m" + c], R[3], rel(3, m(J[7])), .036) : g("m"); if (!W) { const M = g("M") || m([.30, .92, .05]); W = rel(3, M); }
      const pol = P.arc && P.arc["m" + c] ? mv(R[3], P.arc["m" + c].p) : g("e") || mv(R[3], m([.5, 0, -1])), sc = g("sc") || [0, 0];
      const S0 = rel(3, m(J[7]));
      const dirT = mv(tr(R[3]), nor(sub(W, S0))), elev = Math.acos(Math.max(-1, Math.min(1, -dirT[1]))) * 180 / Math.PI;
      const up = Math.max(0, elev - 50) * .22 + (Array.isArray(sc) ? sc[0] : 0), av = (P.sc ? P.sc[1] : 0);
      const Rc = mm(R[3], mm(rz(k * up), ry(-k * av)));
      Ok[6] = rel(3, m(J[6])); Rk[6] = Rc;
      const S = add(Ok[6], mv(Rc, sub(m(J[7]), m(J[6]))));
      const h = g("h") || "neutre", H = Array.isArray(h) ? { t: h[0], d: h[1], c: h[2] } : { t: h };
      if (H.t === "barre") W = add(W, nor(sub(W, S)), -.082); // la barre passe dans la paume, pas dans le poignet
      const A = ik(S, W, LB, LA, pol);
      const d0 = nor(sub(m(J[8]), m(J[7]))), z0 = perp([0, 0, 1], d0), v0 = nor(sub(m(J[9]), m(J[8]))), zv = perp([0, 0, 1], v0);
      const b = add([0, 0, 0], perp(A.p, A.u), -1);
      const b2 = nor(add(add(add([0, 0, 0], A.u, -1), A.v, dot(A.u, A.v)), perp(b, A.v), .03));
      Ok[7] = S; Rk[7] = rot(A.u, b, d0, z0); Ok[8] = A.E;
      let Rf = rot(A.v, b2, v0, zv);
      /* Main : "sol" (paume à plat), "barre" (prise fermée), "neutre" (relâchée). c : flexion voulue */
      const hd0 = nor(sub(m(J[10]), m(J[9]))), n0 = perp(m(PALME), hd0);
      let hd, hn, c1 = 9, c2 = 15, opp = 18, pli = 10, repos = true;
      if (H.t === "sol") { hn = H.n || [0, -1, 0]; hd = perp(H.d ? m(H.d) : [0, 0, 1], hn); repos = false; if (H.c) { c1 = H.c * .62; c2 = H.c * .95; opp = 70; pli = 45; } else { c1 = -13; c2 = -15; opp = -14; pli = -12; } }
      else if (H.t === "barre") { hn = perp(H.d ? m(H.d) : mv(R[3], [0, 0, 1]), A.v); hd = nor(add(A.v, hn, .15)); hn = perp(hn, hd); c1 = 66; c2 = 104; opp = 88; pli = 62; repos = false; }
      else { hd = A.v; hn = perp(mv(Rf, n0), hd); if (H.d) hn = perp(m(H.d), hd); if (H.c) { c1 = H.c * .7; c2 = H.c; opp = 60; pli = 40; repos = false; } }
      const avb = base(A.v, perp(b2, A.v)); // le mélange se fait vu de l'avant-bras, pas de la pièce
      if (P.arc && P.arc["m" + c]) { const w = P.arc["m" + c]; if (w.h) { hd = nor(mv(avb, w.h[0])); hn = perp(mv(avb, w.h[1]), hd); [c1, c2, opp, pli] = w.h[2]; repos = false; } }
      const doigts = DOIGTS.map(([, , q]) => repos ? q : 1);
      out[c].main = [mv(tr(avb), hd), mv(tr(avb), hn), [c1 * (repos ? 1.1 : 1), c2 * (repos ? 1.1 : 1), opp, pli]];
      const Rh = rot(hd, hn, hd0, n0);
      // Une partie de la rotation du poignet est prise par l'avant-bras
      const zr = perp(mv(Rh, [0, 0, 1]), A.v), za = mv(Rf, zv), ang = Math.atan2(dot(cross(za, zr), A.v), dot(za, zr)) * 180 / Math.PI;
      Rk[8] = mm(axe(A.v, Math.max(-85, Math.min(85, ang * .5))), Rf);
      Ok[9] = A.W; Rk[9] = Rh;
      const ax = nor(cross(hd0, n0)), deMain = (b, R0) => add(Ok[9], mv(R0, sub(m(J[b]), m(J[9]))));
      DOIGTS.forEach(([p1, p2], i) => { const w = doigts[i]; Ok[p1] = deMain(p1, Rh); Rk[p1] = mm(Rh, axe(ax, c1 * w)); Ok[p2] = add(Ok[p1], mv(Rk[p1], sub(m(J[p2]), m(J[p1])))); Rk[p2] = mm(Rk[p1], axe(ax, c2 * w)); });
      Ok[16] = deMain(16, Rh); Rk[16] = mm(Rh, axe(hd0, k * opp)); Ok[23] = add(Ok[16], mv(Rk[16], sub(m(J[23]), m(J[16])))); Rk[23] = mm(Rk[16], axe(ax, pli));
      /* Jambes */
      const H0 = add(O[0], mv(R[0], sub(m(J[11]), J[0])));
      let T = P.arc && P.arc["a" + c] ? arcVers(P.arc["a" + c], R[0], H0, .06) : g("a"); if (!T) { const AA = g("A") || m(J[13]); T = add(O[0], mv(R[0], sub(AA, J[0]))); }
      const kp = P.arc && P.arc["a" + c] ? mv(R[0], P.arc["a" + c].p) : g("k") || mv(R[0], m([.12, 0, 1]));
      const G = ik(H0, T, LC, LJ, kp); out[c].plis = { m: A.p, a: G.p };
      const u0 = nor(sub(m(J[12]), m(J[11]))), uz = perp([0, 0, 1], u0), w0 = nor(sub(m(J[13]), m(J[12]))), wz = perp([0, 0, 1], w0);
      const q = perp(G.p, G.u), q2 = nor(add(add(G.u, G.v, -dot(G.u, G.v)), perp(q, G.v), .03));
      Ok[11] = H0; Rk[11] = rot(G.u, q, u0, uz); Ok[12] = G.E; Rk[12] = rot(G.v, q2, w0, wz);
      const f = g("f") || ["plat", 0], ft = f[0], fa = f[1] || 0, fy = f[2] || 0;
      let td, tu, toe = f[3] || 0;
      if (ft === "dessus") { td = nor([0, -.12, -1]); tu = perp([0, -1, 0], td); }
      else if (ft === "libre") { td = nor(add(mvs(q2, Math.cos(rad(fa))), G.v, Math.sin(rad(fa)))); tu = perp(mvs(G.v, -1), td); }
      else { const yd = mv(ry(k * fy + r[1] * (P.fr ? 1 : 0)), [0, 0, 1]); const lat = cross([0, 1, 0], yd); const Rl = axe(lat, fa); td = mv(Rl, yd); tu = mv(Rl, [0, 1, 0]); toe = -fa; }
      const tib = base(G.v, perp(q2, G.v));
      if (P.arc && P.arc["a" + c] && P.arc["a" + c].f) { const w = P.arc["a" + c].f; td = nor(mv(tib, w[0])); tu = perp(mv(tib, w[1]), td); toe = w[2]; }
      out[c].pied = [mv(tr(tib), td), mv(tr(tib), tu), toe];
      const Rp = rot(td, tu, [0, 0, 1], [0, 1, 0]);
      Ok[13] = G.W; Rk[13] = Rp; Ok[14] = add(Ok[13], mv(Rp, sub(m(J[14]), m(J[13])))); Rk[14] = mm(Rp, rx(toe));
      out[c].R = Rk; out[c].O = Ok;
    }
    return out;
  }
  function mvs(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  /* Cheville quand on monte sur la pointe : la plante pivote autour de l'avant du pied. */
  function surPointe(ball, deg, yaw) {
    const o = sub(J[13], J[14]); const v = mv(ry(yaw || 0), mv(rx(deg), o));
    return add(ball, v);
  }

  /* Mélange deux poses, champ par champ. t : avancée, ou fonction qui la donne pour chaque champ. */
  const NEUTRE = { r: [0, 0, 0, 0], s: [0, 0, 0], n: 0, nt: 0, sc: [0, 0] };
  function melange(A, B, avance) {
    const o = {};
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const t = typeof avance === "function" ? avance(k) : avance;
      const a = A[k] ?? NEUTRE[k], b = B[k] ?? NEUTRE[k];
      if (a === undefined || b === undefined || a === b) { o[k] = a === undefined ? b : a; continue; }
      if (typeof a === "number") o[k] = lerp(a, b, t);
      else if (Array.isArray(a)) o[k] = (b.length > a.length && typeof a[0] === "number" ? b.map((x, i) => a[i] ?? 0) : a).map((x, i) => typeof x === "number" ? lerp(x, b[i] ?? (k === "r" ? 0 : x), t) : Array.isArray(x) && Array.isArray(b[i]) ? x.map((y, j) => lerp(y, b[i][j], t)) : x);
      else o[k] = a;
    }
    return o;
  }

  /* ---------- Graphismes ---------- */
  /* Chaque os est un double quaternion : aux coudes, genoux et épaules, le volume reste plein au lieu de s'écraser. */
  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in uvec4 aB; layout(location=3) in vec4 aW; layout(location=4) in vec4 aM;
uniform vec4 uB[48]; uniform mat4 uVP; uniform float uK; uniform float uAct[23]; uniform float uCon[23]; uniform float uPlat; uniform vec3 uSol;
out vec3 vN; out vec3 vP; out float vA; out float vF; out float vO; flat out float vM; out float vBel; out float vY; out float vS;
void main(){
  int id=int(aM.x*255.+.5); vec3 p=vec3(aP.x*uK,aP.yz), n=vec3(aN.x*uK,aN.yz);
  p+=n*(uCon[id]*aM.y*.006);
  int b0=int(aB.x)*2; vec4 r=uB[b0]*aW.x, d=uB[b0+1]*aW.x;
  for(int i=1;i<4;i++){ int b=int(aB[i])*2; float w=aW[i]; if(dot(uB[b],uB[b0])<0.) w=-w; r+=uB[b]*w; d+=uB[b+1]*w; }
  float l=length(r); r/=l; d/=l;
  vec3 q=p+2.*cross(r.xyz,cross(r.xyz,p)+r.w*p)+2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz)), m=n+2.*cross(r.xyz,cross(r.xyz,n)+r.w*n);
  if(uPlat>.5){ q=vec3(q.x+(q.y-uSol.y)*uSol.x, uSol.y+.002, q.z+(q.y-uSol.y)*uSol.z); }
  vN=m; vP=q; vA=uAct[id]; vF=aM.z; vO=aM.w; vM=float(id); vBel=aM.y; vY=aP.y; vS=aN.w; gl_Position=uVP*vec4(q,1.);
}`;
  const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in float vA; in float vF; in float vO; flat in float vM; in float vBel; in float vY; in float vS;
uniform vec3 uOeil,uPeau,uChair,uVif,uOmbre,uCheveux,uTissu,uChaussure,uSemelle; uniform float uMode; uniform float uSide; uniform float uEffort; uniform vec3 uRim; uniform vec3 uL; uniform vec3 uF; out vec4 o;
void main(){
  if(uMode>1.5){ o=vec4(uOmbre,uMode-2.); return; }
  if(uMode>.5){ o=vec4(vM/255.,uSide,0.,1.); return; }
  vec3 n=normalize(vN), v=normalize(uOeil-vP);
  float nv=dot(n,v); if(nv<.22) n=normalize(n+v*(.22-nv)); // peau très étirée : la lumière reste celle d'une surface vue de face
  float fw=max(fwidth(vF),.004), g=smoothstep(.502-fw,.502+fw,vF), h=.5+.5*n.y;
  vec3 mat=vY>1.5?uCheveux:vY>.2?uTissu:mix(uSemelle,uChaussure,smoothstep(.0215,.0235,vY));
  vec3 peau=mix(uPeau,vec3(dot(uPeau,vec3(.3,.59,.11)))*vec3(1.05,1.01,.95),.24*uEffort), c=mix(peau,mat,g);
  float bord=smoothstep(.06,.40,vBel), a=clamp(vA,0.,1.)*bord, fibre=.5+.5*sin(vS*30.);
  a=smoothstep(0.,.55,a)*mix(.72,1.,vA); c=mix(c,mix(uChair,uVif,smoothstep(.35,.9,vA))*(1.-.10*fibre*bord),a);
  float ao=mix(.42,1.,vO), d=clamp((dot(n,uL)+.28)/1.28,0.,1.), f=max(dot(n,uF)*.5+.5,0.), r=pow(1.-max(dot(n,v),0.),3.);
  d=d*d*(3.-2.*d)*.5+d*.5;
  vec3 col=c*(uOmbre*(.58+.42*h)+vec3(.71,.69,.655)*d+vec3(.12,.145,.155)*f)*ao;
  float s=pow(max(dot(n,normalize(uL+v)),0.),26.); col+=vec3(1.,.97,.92)*s*mix(.032,.075,a)*(1.-.6*g)*ao;
  col+=uRim*c*r*(.30+.40*max(n.y,0.))*ao;
  o=vec4(col,1.);
}`;
  const VS2 = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform mat4 uMo; out vec3 vN; out vec3 vP; out vec3 vL;
void main(){ vec4 q=uMo*vec4(aP,1.); vN=mat3(uMo)*aN; vP=q.xyz; vL=aP; gl_Position=uVP*q; }`;
  const FS2 = `#version 300 es
precision highp float; in vec3 vN; in vec3 vP; in vec3 vL; uniform vec3 uC; uniform float uSolM; uniform vec3 uOeil; uniform vec3 uL; uniform vec3 uF; out vec4 o;
void main(){ if(uSolM>.5){ float r=length(vL.xz)*2.; o=vec4(uC,.55*smoothstep(1.,.15,r)); return; }
 vec3 n=normalize(vN), v=normalize(uOeil-vP); float d=max(dot(n,uL),0.), f=max(dot(n,uF),0.);
 vec3 c=uC*(.42+.62*d+.14*f); c+=.10*pow(max(dot(n,normalize(uL+v)),0.),24.); o=vec4(c,1.); }`;

  let gl = null, cv = null, P1, P2, vao, nIdx = 0, cube, cyl, prete = null, ok = false;
  const U1 = {}, U2 = {};
  const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 1));
  let T = { peau: "#d6ab8c", cheveux: "#2b2320", tissu: "#1f3a40", chaussure: "#c6cec9", semelle: "#6f8a86", chair: "#d8564a", vif: "#e0140c", ombre: "#5a5f66", rim: "#a9cfca", objet: "#7d8a94", sol: "#5c6b76", ombreSol: .20 };
  function theme(t) { T = Object.assign({}, T, t); vues.forEach(v => { v.sale = true; }); }

  function prog(vs, fs, U, noms) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Affichage 3D : " + gl.getProgramInfoLog(p));
    noms.forEach(n => { U[n] = gl.getUniformLocation(p, n); });
    return p;
  }
  function volume(verts) {
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    return { v, n: verts.length / 6 };
  }
  function geomCube() {
    const o = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; if (s < 0) q.reverse();
      q.forEach(([a, b]) => { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s * .5; p[u] = a * .5; p[w] = b * .5; n[ax] = s; o.push(...p, ...n); }); }
    return o;
  }
  function geomCyl() { // axe X, rayon 1, longueur 1
    const o = [], K = 20;
    for (let i = 0; i < K; i++) { const a = i / K * 2 * Math.PI, b = (i + 1) / K * 2 * Math.PI, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      const v = (x, q) => o.push(x, q[0], q[1], 0, q[0], q[1]); v(-.5, A); v(-.5, B); v(.5, B); v(-.5, A); v(.5, B); v(.5, A);
      [-.5, .5].forEach(x => { const e = (q) => o.push(x, q[0], q[1], Math.sign(x), 0, 0), c = () => o.push(x, 0, 0, Math.sign(x), 0, 0); c(); if (x > 0) { e(A); e(B); } else { e(B); e(A); } }); }
    return o;
  }

  async function charger() {
    cv = document.createElement("canvas"); cv.width = 8; cv.height = 8;
    gl = cv.getContext("webgl2", { alpha: true, antialias: true, stencil: true, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) throw new Error("Pas d'affichage 3D sur ce navigateur");
    const res = await fetch("corps.bin"); if (!res.ok) throw new Error("corps.bin introuvable");
    const buf = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const dv = new DataView(buf); if (dv.getUint32(0, false) !== 0x4e464832) throw new Error("corps.bin illisible");
    const nV = dv.getUint16(4, true), nT = dv.getUint32(8, true); let o = 12;
    const oct = new Uint8Array(buf), ecarts = n => { const r = new Uint16Array(n); let s = 0; for (let i = 0; i < n; i++) { s = (s + oct[o + i] + (oct[o + n + i] << 8)) & 0xffff; r[i] = s; } o += 2 * n; return r; };
    const pos = new Float32Array(nV * 3); for (let a = 0; a < 3; a++) { const e = new Int16Array(ecarts(nV).buffer); for (let i = 0; i < nV; i++) pos[i * 3 + a] = e[i] / 8192; }
    const plans = (n, k) => { const r = new Uint8Array(nV * k); for (let a = 0; a < n; a++) for (let i = 0; i < nV; i++) r[i * k + a] = oct[o + a * nV + i]; o += n * nV; return r; };
    const n4 = new Int8Array(plans(4, 4).buffer), bi = plans(4, 4), bw = plans(4, 4), mu = plans(4, 4), idx = ecarts(nT * 3); nIdx = idx.length;
    P1 = prog(VS, FS, U1, ["uB", "uVP", "uK", "uAct", "uCon", "uPlat", "uSol", "uOeil", "uPeau", "uChair", "uVif", "uOmbre", "uMode", "uSide", "uRim", "uL", "uF", "uEffort", "uCheveux", "uTissu", "uChaussure", "uSemelle"]);
    P2 = prog(VS2, FS2, U2, ["uVP", "uMo", "uC", "uSolM", "uOeil", "uL", "uF"]);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const at = (i, data, n, type, norm, entier) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); if (entier) gl.vertexAttribIPointer(i, n, type, 0, 0); else gl.vertexAttribPointer(i, n, type, norm, 0, 0); };
    at(0, pos, 3, gl.FLOAT, false); at(1, n4, 4, gl.BYTE, true); at(2, bi, 4, gl.UNSIGNED_BYTE, false, true); at(3, bw, 4, gl.UNSIGNED_BYTE, true); at(4, mu, 4, gl.UNSIGNED_BYTE, true);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    cube = volume(geomCube()); cyl = volume(geomCyl());
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); ok = false; prete = null; });
    ok = true;
  }
  function pret() { if (!prete) prete = charger().catch(e => { ok = false; prete = Promise.reject(e); prete.catch(() => {}); throw e; }); return prete; }

  function camera(c, w, h) {
    const y = rad(c.yaw), p = rad(c.pitch), f = 1 / Math.tan(rad(c.fov || 26) / 2), asp = w / h;
    const dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    const oeil = add(c.cible, dir, c.dist), z = dir, x = nor(cross([0, 1, 0], z)), yy = cross(z, x), nr = .1, fr = 30, k = c.miroir ? -1 : 1;
    const V = [x[0], yy[0], z[0], 0, x[1], yy[1], z[1], 0, x[2], yy[2], z[2], 0, -dot(x, oeil), -dot(yy, oeil), -dot(z, oeil), 1];
    const fx = f / asp * k, a = (fr + nr) / (nr - fr), b = 2 * fr * nr / (nr - fr), M = new Float32Array(16);
    for (let i = 0; i < 4; i++) { M[i * 4] = V[i * 4] * fx; M[i * 4 + 1] = V[i * 4 + 1] * f; M[i * 4 + 2] = V[i * 4 + 2] * a + V[i * 4 + 3] * b; M[i * 4 + 3] = -V[i * 4 + 2]; }
    // décalage vertical éventuel
    if (c.dy) for (let i = 0; i < 4; i++) M[i * 4 + 1] += M[i * 4 + 3] * c.dy;
    return { M, oeil, L: nor(add(add(mvs(x, .55 * k), [0, 1, 0], .80), z, .62)), F: nor(add(add(mvs(x, -.9 * k), [0, 1, 0], .15), z, .45)) };
  }
  const projette = (M, p, w, h) => { const q = [0, 1, 2, 3].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]); return [(q[0] / q[3] * .5 + .5) * w, (.5 - q[1] / q[3] * .5) * h, q[3]]; };

  /* Rotation et déplacement de chaque os, en double quaternion */
  function os(cote) {
    const a = new Float32Array(192), k = cote.k;
    for (let b = 0; b < 24; b++) {
      const R = cote.R[b], j = b >= 6 && k < 0 ? mir(J[b]) : J[b], t = sub(cote.O[b], mv(R, j)), m00 = R[0][0], m11 = R[1][1], m22 = R[2][2], tr0 = m00 + m11 + m22; let x, y, z, w, s;
      if (tr0 > 0) { s = Math.sqrt(tr0 + 1) * 2; w = s / 4; x = (R[1][2] - R[2][1]) / s; y = (R[2][0] - R[0][2]) / s; z = (R[0][1] - R[1][0]) / s; }
      else if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (R[1][2] - R[2][1]) / s; x = s / 4; y = (R[1][0] + R[0][1]) / s; z = (R[2][0] + R[0][2]) / s; }
      else if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (R[2][0] - R[0][2]) / s; x = (R[1][0] + R[0][1]) / s; y = s / 4; z = (R[2][1] + R[1][2]) / s; }
      else { s = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (R[0][1] - R[1][0]) / s; x = (R[2][0] + R[0][2]) / s; y = (R[2][1] + R[1][2]) / s; z = s / 4; }
      a.set([x, y, z, w, .5 * (t[0] * w + t[1] * z - t[2] * y), .5 * (t[1] * w + t[2] * x - t[0] * z), .5 * (t[2] * w + t[0] * y - t[1] * x), -.5 * (t[0] * x + t[1] * y + t[2] * z)], b * 8);
    }
    return a;
  }

  /* Dessine une pose. act / con : intensité et contraction de chaque muscle, par côté. */
  function peindre(sq, cam, w, h, actG, actD, con, decor, mode) {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    const { M, oeil: o2, L, F } = camera(cam, w, h);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    const flip = cam.miroir ? -1 : 1;
    if (!mode) {
      gl.useProgram(P2); gl.uniformMatrix4fv(U2.uVP, false, M); gl.uniform3fv(U2.uOeil, o2); gl.uniform3fv(U2.uL, L); gl.uniform3fv(U2.uF, F);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE); gl.depthMask(false);
      if (decor.sol !== false) { gl.bindVertexArray(cube.v); gl.uniform1f(U2.uSolM, 1); gl.uniform3fv(U2.uC, hex(T.sol)); const c = decor.centre || [0, 0, 0], R = decor.rayon || 1.2; gl.uniformMatrix4fv(U2.uMo, false, [R * 2, 0, 0, 0, 0, .0001, 0, 0, 0, 0, R * 2, 0, c[0], -.004, c[2], 1]); }
      if (decor.sol !== false) gl.drawArrays(gl.TRIANGLES, 18, 6); // face du dessus : un disque dont le bord s'efface
      gl.depthMask(true); gl.enable(gl.CULL_FACE);
      gl.uniform1f(U2.uSolM, 0); gl.disable(gl.BLEND); gl.frontFace(flip > 0 ? gl.CCW : gl.CW);
      (decor.objets || []).forEach(q => { const g = q.t === "cyl" ? cyl : cube; gl.bindVertexArray(g.v); gl.uniform3fv(U2.uC, hex(q.c || T.objet)); gl.uniformMatrix4fv(U2.uMo, false, q.m); gl.drawArrays(gl.TRIANGLES, 0, g.n); });
    }
    gl.useProgram(P1); gl.bindVertexArray(vao); gl.uniformMatrix4fv(U1.uVP, false, M); gl.uniform3fv(U1.uOeil, o2); gl.uniform3fv(U1.uL, L); gl.uniform3fv(U1.uF, F);
    gl.uniform3fv(U1.uPeau, hex(T.peau)); gl.uniform3fv(U1.uChair, hex(T.chair)); gl.uniform3fv(U1.uVif, hex(T.vif)); gl.uniform3fv(U1.uOmbre, hex(T.ombre)); gl.uniform3fv(U1.uRim, hex(T.rim));
    ["cheveux", "tissu", "chaussure", "semelle"].forEach(k => gl.uniform3fv(U1["u" + k[0].toUpperCase() + k.slice(1)], hex(T[k])));
    sq.G.k = 1; sq.D.k = -1;
    const BG = os(sq.G), BD = os(sq.D), moitie = (B, a, k, c) => { gl.uniform4fv(U1.uB, B); gl.uniform1fv(U1.uAct, a); gl.uniform1fv(U1.uCon, c); gl.uniform1f(U1.uK, k); gl.uniform1f(U1.uSide, k > 0 ? 0 : 1); gl.frontFace(k * flip > 0 ? gl.CCW : gl.CW); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0); };
    gl.uniform1f(U1.uEffort, actG.some(x => x > 0) || actD.some(x => x > 0) ? 1 : 0);
    const zero = new Float32Array(23), cG = con ? con.G : zero, cD = con ? con.D : zero;
    if (!mode && decor.sol !== false && T.ombreSol > 0) {
      gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.uniform1f(U1.uPlat, 1); gl.uniform3fv(U1.uSol, [-.25, 0, -.32]); gl.uniform1f(U1.uMode, 2 + T.ombreSol); gl.uniform3fv(U1.uOmbre, [0, 0, 0]);
      moitie(BG, zero, 1, zero); moitie(BD, zero, -1, zero);
      gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.uniform1f(U1.uPlat, 0); gl.uniform3fv(U1.uOmbre, hex(T.ombre));
    }
    gl.uniform1f(U1.uPlat, 0); gl.uniform1f(U1.uMode, mode ? 1 : 0);
    moitie(BG, actG, 1, cG); moitie(BD, actD, -1, cD);
    return M;
  }

  /* ---------- Vues animées ---------- */
  const vues = new Set(); let boucle = 0;
  const calme = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  /* ----- Ce qui rend le geste humain -----
     Un effort démarre et finit en douceur, et tout ne part pas en même temps : le bassin mène, puis le dos, les bras, la tête. */
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : Math.min(1, t * t * t * (t * (6 * t - 15) + 10));
  const RETARD = { p: 1, r: 1.04, s: 1.08, sc: 1.08, n: 1.22, nt: 1.22, M: 1.12, MG: 1.12, MD: 1.12, m: 1.1, mG: 1.1, mD: 1.1 };
  const plante = (A, B, k) => { const a = A[k], b = B[k]; return Array.isArray(a) && Array.isArray(b) && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < .004; };
  const memoire = new WeakMap();
  /* Bout de chaque membre vu de son articulation : direction et longueur */
  function bouts(P) { if (!memoire.has(P)) { const q = squelette(P), o = {}; ["G", "D"].forEach(c => { [["m", 9, 7, 3], ["a", 13, 11, 0]].forEach(([k, b, h, r0]) => { const h0 = k === "m" ? add(q[c].O[3], mv(q[c].R[3], sub(c === "G" ? J[7] : mir(J[7]), J[3]))) : q[c].O[h], v = sub(q[c].O[b], h0); o[k + c] = { d: mv(tr(q[c].R[r0]), nor(v)), l: len(v), y: q[c].O[b][1], p: mv(tr(q[c].R[r0]), q[c].plis[k]), x: k === "m" ? q[c].main : q[c].pied, t: JSON.stringify(k === "m" ? P["h" + c] || P.h || 0 : P["f" + c] || P.f || 0) }; }); }); memoire.set(P, o); } return memoire.get(P); }
  /* Fait suivre à v la rotation la plus courte qui mène de a vers b : le coude et le genou gardent leur sens. */
  const suit = (v, a, b) => { const x = cross(a, b), s = len(x), w = Math.atan2(s, dot(a, b)); return s < 1e-6 ? v : mv(axe(nor(x), w * 180 / Math.PI), v); };
  function arcs(A, B, x, fixes) {
    const a = bouts(A), b = bouts(B), o = {};
    for (const k of ["mG", "mD", "aG", "aD"]) {
      if (fixes.includes(k) || fixes.includes(k[0])) continue;
      const u = ease(Math.pow(x, k[0] === "m" ? RETARD.m : 1)), p = a[k], q = b[k], w = Math.acos(Math.max(-1, Math.min(1, dot(p.d, q.d)))), s = Math.sin(w);
      o[k] = { d: w < .02 || w > 3.05 ? nor([0, 1, 2].map(i => lerp(p.d[i], q.d[i], u))) : add([0, 0, 0].map((_, i) => p.d[i] * Math.sin((1 - u) * w) / s), q.d, Math.sin(u * w) / s), l: lerp(p.l, q.l, u), p: null, sol: Math.min(p.y, q.y) > -.01 };
      const pa = suit(p.p, p.d, o[k].d), pb = suit(q.p, q.d, o[k].d), wp = Math.atan2(dot(cross(pa, pb), o[k].d), dot(pa, pb)); o[k].p = mv(axe(o[k].d, wp * 180 / Math.PI * u), pa);
      if (p.t !== q.t) { const v = [0, 1].map(i => [0, 1, 2].map(j => lerp(p.x[i][j], q.x[i][j], u))); o[k][k[0] === "m" ? "h" : "f"] = v.concat([k[0] === "m" ? p.x[2].map((y, i) => lerp(y, q.x[2][i], u)) : lerp(p.x[2], q.x[2], u)]); }
    }
    return o;
  }
  function entre(A, B, x) {
    const e = ease(x), o = melange(A, B, k => k === "p" ? e : ease(Math.pow(x, RETARD[k] || 1)));
    // Debout, pieds posés : les hanches reculent avant de descendre, et remontent avant de revenir
    if (A.p && B.p && Math.abs(A.p[1] - B.p[1]) > .15 && ["a", "aG", "aD"].some(k => plante(A, B, k)) && Math.max(Math.abs((A.r || [0])[0]), Math.abs((B.r || [0])[0])) < 60) {
      const bas = B.p[1] < A.p[1], w = bas ? e : 1 - e, z = 1 - Math.pow(1 - w, 1.55), q = bas ? z : 1 - z;
      o.p = [o.p[0], o.p[1], lerp(A.p[2], B.p[2], q)]; if (o.r) { const ra = (A.r || [0])[0], rb = (B.r || [0])[0]; o.r = [lerp(ra, rb, lerp(ease(x), q, .6))].concat(o.r.slice(1)); }
    }
    // Mains et pieds posés : ils ne quittent jamais leur appui
    o.fixes = ["m", "mG", "mD", "a", "aG", "aD"].filter(k => plante(A, B, k)); o.arc = arcs(A, B, x, o.fixes);
    return o;
  }
  /* Respiration et petit balancement : personne n'est immobile. */
  function vivant(P, t, c) {
    const o = Object.assign({}, P), f = Math.sin(t * 1.9), b = Math.sin(t * 1.13 + 1) * .6 + Math.sin(t * 2.31) * .4, s = P.s || [0, 0, 0], r = P.r || [0, 0, 0];
    o.s = [s[0] - .9 * f, s[1] + .35 * b, s[2]]; o.n = (P.n || 0) + .7 * f; o.r = [r[0], r[1], r[2] + .25 * b, r[3] || 0]; o.p = [P.p[0] + .0028 * b, P.p[1] + .0012 * f, P.p[2]];
    return o;
  }
  /* Si un bras ou une jambe posé est trop court, c'est le corps qui se rapproche, pas la main qui flotte. */
  function tient(P) {
    let q = squelette(P); const F = P.fixes; if (!F || !F.length) return q;
    const poses = F.flatMap(k => k.length > 1 ? [[k, k[1]]] : ["G", "D"].filter(c => !P[k + c]).map(c => [k, c])); if (!poses.length) return q;
    for (let it = 0; it < 7; it++) {
      let e = [0, 0, 0], pire = 0;
      poses.forEach(([k, c]) => { const v = P[k], T = k.length === 1 && c === "D" ? mir(v) : v, h = P["h" + c] || P.h, main = k[0] === "m", S = q[c].O[main ? 7 : 11], d = sub(T, S);
        const L = main ? LB + LA + (Array.isArray(h) && h[0] === "barre" ? .082 : 0) : LC + LJ, D = Math.max(0, len(d) - L); e = add(e, nor(d), D); pire = Math.max(pire, D); });
      if (pire < .0005) break; P = Object.assign({}, P, { p: add(P.p, e, 1.7 / poses.length) }); q = squelette(P);
    }
    return q;
  }

  /* Temps -> pose. seq : [[pose, durée pour y arriver, maintien], ...] en boucle */
  function instant(seq, t) {
    const tot = seq.reduce((a, s) => a + s[1] + s[2], 0); let x = ((t % tot) + tot) % tot;
    for (let i = 0; i < seq.length; i++) { const s = seq[i], av = seq[(i + seq.length - 1) % seq.length];
      if (x < s[1]) { const u = x / s[1]; return { pose: entre(av[0], s[0], u), c: lerp(av[3] ?? 0, s[3] ?? 0, ease(u)), i, x, d: s[1] }; }
      x -= s[1]; if (x < s[2]) return { pose: entre(av[0], s[0], 1), c: s[3] ?? 0, i, x, d: s[2], tenu: true }; x -= s[2]; }
    return { pose: seq[0][0], c: seq[0][3] ?? 0, i: 0, x: 0, d: 1 };
  }
  /* Place la caméra pour que tout le geste tienne juste dans le cadre. */
  function cadrage(anim, asp) {
    if (!anim.points) {
      anim.points = []; const RAY = { 5: .2, 10: .09, 14: .07 };
      (anim.vu || []).forEach(p => anim.points.push([p, .02])); anim.seq.forEach(s => { const q = squelette(s[0]); [q.G, q.D].forEach(c => c.O.forEach((p, b) => anim.points.push([p, RAY[b] || .08]))); });
      if (anim.sol !== false) { const m = anim.points.reduce((a, x) => add(a, x[0], 1 / anim.points.length), [0, 0, 0]); anim.points.push([[m[0], .02, m[2]], .02]); }
    }
    const y = rad(anim.cam[0]), p = rad(anim.cam[1]), z = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], x = nor(cross([0, 1, 0], z)), h = cross(z, x), f = Math.tan(rad(13)) * .95;
    let c = anim.points[0][0].slice(), dist = 5;
    for (let it = 0; it < 6; it++) {
      let l = 9, r = -9, b = 9, t = -9;
      anim.points.forEach(([q, e]) => { const d = sub(q, c), D = dist - dot(d, z), X = dot(d, x), Y = dot(d, h); l = Math.min(l, (X - e) / D); r = Math.max(r, (X + e) / D); b = Math.min(b, (Y - e) / D); t = Math.max(t, (Y + e) / D); });
      c = add(add(c, x, (l + r) / 2 * dist), h, (b + t) / 2 * dist);
      dist *= Math.max((r - l) / 2 / asp, (t - b) / 2) / f;
    }
    return { cible: c, dist };
  }

  function dessiner(v, t) {
    const c = v.canvas, dpr = Math.min(window.devicePixelRatio || 1, v.net || 2), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (!w || !h) return;
    const A = v.anim, k = instant(A.seq, t); v.etat = k;
    if (!v.cad || v.cadW !== w || v.cadH !== h || v.cadA !== A) { v.cad = cadrage(A, w / h); v.cadW = w; v.cadH = h; v.cadA = A; }
    const sq = tient(v.fige ? k.pose : vivant(k.pose, t, k.c)), cam = { yaw: A.cam[0] + v.dyaw, pitch: Math.max(-12, Math.min(80, A.cam[1] + v.dpitch)), dist: v.cad.dist / v.zoom, cible: v.cad.cible, miroir: v.cote === "D", dy: v.dy || 0 };
    const G = new Float32Array(23), D = new Float32Array(23), cG = new Float32Array(23), cD = new Float32Array(23);
    if (v.charge) { for (let i = 1; i < 23; i++) { G[i] = D[i] = v.charge[i] || 0; } if (v.focus) { G[v.focus] = D[v.focus] = 1; } }
    else (A.muscles || []).forEach(([m, x, cote]) => { const a = x * (.62 + .38 * k.c); if (cote !== "D") { G[m] = Math.max(G[m], a); cG[m] = x * k.c; } if (cote !== "G") { D[m] = Math.max(D[m], a); cD[m] = x * k.c; } });
    const centre = [v.cad.cible[0], 0, v.cad.cible[2]];
    const M = peindre(sq, cam, w, h, G, D, { G: cG, D: cD }, { sol: A.sol, objets: A.objets, centre, rayon: Math.max(.9, v.cad.dist * .26) });
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = v.ctx, tour = A.seq.reduce((a, s) => a + s[1] + s[2], 0), tt = ((t % tour) + tour) % tour;
    x.clearRect(0, 0, w, h); if (A.coupe && !v.fige) x.globalAlpha = Math.min(1, tt / .3 + .05, (tour - tt) / .3); x.drawImage(cv, 0, 0); x.globalAlpha = 1; // retour au départ en fondu, pas en saut
    v.sq = sq; v.cam = cam; v.M = M;
    if (v.attaches && A.attache) dessineAttaches(v, x, w, h, dpr);
    if (v.surImage) v.surImage(k);
  }
  function pointOs(sq, cote, b, p) { const s = sq[cote], q = cote === "D" ? mir(p) : p; const j = b >= 6 && cote === "D" ? mir(J[b]) : J[b]; return add(s.O[b], mv(s.R[b], sub(q, j))); }
  /* Les deux attaches du muscle : le geste les rapproche. C'est toute l'idée de l'app. */
  function dessineAttaches(v, x, w, h, dpr) {
    const A = v.anim, at = A.attache, cote = A.coteAttache || "G";
    const a = projette(v.M, pointOs(v.sq, cote, at.o[0], at.o[1]), w, h), b = projette(v.M, pointOs(v.sq, cote, at.i[0], at.i[1]), w, h);
    x.save(); x.lineCap = "round"; x.strokeStyle = v.encre || "#fff"; x.fillStyle = v.encre || "#fff"; x.lineWidth = 2.2 * dpr; x.setLineDash([1, 6 * dpr]);
    x.beginPath(); x.moveTo(a[0], a[1]); if (at.v) { const q = projette(v.M, pointOs(v.sq, cote, at.v[0], at.v[1]), w, h); x.lineTo(q[0], q[1]); } x.lineTo(b[0], b[1]); x.stroke(); x.setLineDash([]);
    [a, b].forEach(p => { x.beginPath(); x.arc(p[0], p[1], 5.5 * dpr, 0, 7); x.stroke(); x.beginPath(); x.arc(p[0], p[1], 2 * dpr, 0, 7); x.fill(); });
    x.restore();
  }

  let image = 0;
  function tourne(now) {
    boucle = 0; let actif = false;
    if (now - image < 30) { boucle = requestAnimationFrame(tourne); return; } // 30 images par seconde suffisent, la batterie dit merci
    image = now;
    if (!ok && !prete && vues.size) pret().then(() => vues.forEach(v => { v.sale = true; }), () => {}); // contexte graphique perdu : on le refait
    vues.forEach(v => {
      if (!v.canvas.isConnected) { if (v.vu) { arreter(v); } else if (now - v.ne > 4000) vues.delete(v); else actif = true; return; }
      v.vu = true;
      if (!v.visible || document.hidden) { v.last = now; actif = actif || !document.hidden; return; }
      const dt = Math.min(.1, (now - (v.last || now)) / 1000); v.last = now;
      if (v.lecture) v.t += dt * v.vitesse;
      if (v.rotation) v.dyaw += v.rotation * dt;
      if (ok && (v.lecture || v.rotation || v.sale)) { dessiner(v, v.t); v.sale = false; }
      actif = true;
    });
    if (actif) boucle = requestAnimationFrame(tourne);
  }
  function lancer() { if (!boucle) boucle = requestAnimationFrame(tourne); }
  function arreter(v) { vues.delete(v); if (v.io) v.io.disconnect(); if (v.ro) v.ro.disconnect(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) lancer(); });

  /* Montre une animation dans un canvas. Renvoie la vue, réglable. */
  function montre(canvas, anim, o) {
    o = o || {};
    const v = Object.assign({ canvas, anim, ctx: canvas.getContext("2d"), t: 0, cote: "G", dyaw: 0, dpitch: 0, zoom: 1, vitesse: 1, lecture: !calme.matches, visible: true, sale: true, ne: performance.now() }, o);
    if (calme.matches && o.lecture === undefined) v.t = anim.seq.slice(0, 1).reduce((a, s) => a + s[1] + s[2], 0) + (anim.seq[1] ? anim.seq[1][1] : 0);
    if (window.IntersectionObserver) { v.io = new IntersectionObserver(e => { v.visible = e[e.length - 1].isIntersecting; if (v.visible) { v.sale = true; lancer(); } }); v.io.observe(canvas); }
    if (window.ResizeObserver) { v.ro = new ResizeObserver(() => { v.sale = true; lancer(); }); v.ro.observe(canvas); }
    v.regle = q => { Object.assign(v, q); v.sale = true; lancer(); return v; };
    v.stop = () => arreter(v);
    if (o.tactile !== false) toucher(v);
    vues.add(v); pret().then(() => { v.sale = true; canvas.classList.add("pret"); lancer(); }, () => { canvas.classList.add("sans3d"); if (o.surEchec) o.surEchec(); arreter(v); });
    lancer(); return v;
  }
  /* Tourner autour du corps avec le doigt ; un appui court désigne un muscle. */
  function toucher(v) {
    const c = v.canvas; let d = null;
    c.addEventListener("pointerdown", e => { d = { x: e.clientX, y: e.clientY, a: v.dyaw, b: v.dpitch, bouge: false, h: false }; });
    c.addEventListener("pointermove", e => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.bouge && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) { d.bouge = true; try { c.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } }
      if (d.bouge) { v.dyaw = d.a - dx * .55 * (v.cote === "D" ? -1 : 1); if (v.libre) v.dpitch = d.b + dy * .3; v.sale = true; lancer(); } });
    const fin = e => { if (d && !d.bouge && e.type === "pointerup" && v.surTouche) { const r = viser(v, e); if (r) v.surTouche(r); } d = null; };
    c.addEventListener("pointerup", fin); c.addEventListener("pointercancel", fin);
  }
  function viser(v, e) {
    if (!ok || !v.sq) return null;
    const r = v.canvas.getBoundingClientRect(), w = v.canvas.width, h = v.canvas.height, z = new Float32Array(23);
    const px = Math.round((e.clientX - r.left) / r.width * w), py = Math.round((e.clientY - r.top) / r.height * h);
    peindre(v.sq, v.cam, w, h, z, z, null, {}, 1);
    const b = new Uint8Array(4); gl.readPixels(px, h - py - 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); v.sale = true; lancer();
    if (!b[3]) return null;
    // articulation la plus proche du doigt, pour nommer une zone
    let cote = b[1] > 127 ? "D" : "G", best = 1e9, os = 0;
    for (let j = 0; j < 15; j++) { const p = projette(v.M, v.sq[cote].O[j], w, h), d = Math.hypot(p[0] - px, p[1] - py); if (d < best) { best = d; os = j; } }
    const face = Math.cos(rad(v.cam.yaw)) >= 0 ? "avant" : "arriere";
    if (v.cote === "D") cote = cote === "G" ? "D" : "G";
    const haut = v.sq.G.O[0], y = py;
    return { muscle: b[0], cote, os, face, y, ref: Object.fromEntries(Object.keys(N).map(n => [n, projette(v.M, v.sq[b[1] > 127 ? "D" : "G"].O[N[n]], w, h)[1]])) , haut };
  }
  /* Nom de la zone touchée, dans les mots de PAIN_ZONES */
  function zone(r) {
    const c = r.cote === "G" ? "gauche" : "droit", f = r.cote === "G" ? "gauche" : "droite", y = r.y, R = r.ref, b = r.os;
    if (b === 5 || b === 4) return "Nuque";
    if (b === 7 || b === 6) return Math.abs(R.bras - y) < Math.abs(R.avantbras - R.bras) * .55 ? "Épaule " + f : "Coude " + c;
    if (b === 8) return "Coude " + c; if (b === 9 || b === 10) return "Poignet " + c;
    if (b === 12) return "Genou " + c; if (b === 13) return "Cheville " + f; if (b === 14) return "Pied " + c; if (b === 11) return "Hanche " + f;
    if (r.muscle === 2 || r.muscle === 3 || r.muscle === 4) return "Épaule " + f;
    if (b === 0) return r.face === "avant" ? "Hanche " + f : "Bas du dos";
    if (r.face === "arriere") return b === 3 ? "Haut du dos" : "Bas du dos";
    return b === 3 ? "Poitrine" : "Autre";
  }
  /* Image fixe (vignettes) : t = proportion du geste */
  function vignette(canvas, anim, o) {
    return pret().then(() => { if (!canvas.isConnected) return; const v = Object.assign({ canvas, anim, ctx: canvas.getContext("2d"), cote: "G", dyaw: 0, dpitch: 0, zoom: 1, net: 1.5 }, o || {});
      const s = anim.seq; dessiner(v, s[0][1] + s[0][2] + (s[1] ? s[1][1] * .999 : 0)); canvas.classList.add("pret"); }).catch(() => { canvas.classList.add("sans3d"); });
  }
  const boite = (cx, cy, cz, sx, sy, sz, c) => ({ t: "cube", c, m: [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, cx, cy, cz, 1] });
  const tube = (a, b, r, c) => { const d = sub(b, a), L = len(d), x = nor(d), y = perp([0, 1, .01], x), z = cross(x, y); return { t: "cyl", c, m: [x[0] * L, x[1] * L, x[2] * L, 0, y[0] * r, y[1] * r, y[2] * r, 0, z[0] * r, z[1] * r, z[2] * r, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1] }; };
  return { montre, vignette, theme, instant, tient, pret, zone, squelette, surPointe, boite, tube, N, J, get ok() { return ok; }, vues, _dessiner: dessiner };
})();
