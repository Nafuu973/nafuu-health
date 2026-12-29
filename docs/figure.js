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
  const N = { bassin: 0, lombes: 1, dorsales: 2, thorax: 3, cou: 4, tete: 5, clavicule: 6, bras: 7, avantbras: 8, main: 9, doigts: 10, cuisse: 11, jambe: 12, pied: 13, orteils: 14 };
  const J = [[0, .96, 0], [0, 1.04, -.02], [0, 1.16, -.025], [0, 1.28, -.03], [0, 1.475, -.03], [0, 1.60, -.01], [.03, 1.45, 0], [.185, 1.435, -.01],
    [.351, 1.197, -.004], [.502, .981, .002], [.566, .889, .006], [.092, .92, 0], [.105, .50, .004], [.108, .095, -.014], [.117, .022, .105]];
  const LB = len(sub(J[8], J[7])), LA = len(sub(J[9], J[8])), LC = len(sub(J[12], J[11])), LJ = len(sub(J[13], J[12]));
  const PALME = [-.819, -.574, 0];

  /* Deux os, une cible, une direction pour le coude ou le genou. */
  function ik(S, T, l1, l2, pole) {
    let d = sub(T, S), D = len(d);
    const max = (l1 + l2) * .9995, min = Math.abs(l1 - l2) + .02;
    d = nor(d); D = Math.max(min, Math.min(max, D));
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = perp(pole, d);
    const E = add(add(S, d, a), p, hh), W = add(S, d, D);
    return { E, W, u: nor(sub(E, S)), v: nor(sub(W, E)), p };
  }

  /* pose -> positions et rotations des 15 os de chaque côté */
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
      let W = g("m"); if (!W) { const M = g("M") || m([.30, .92, .05]); W = rel(3, M); }
      const pol = g("e") || mv(R[3], m([.5, 0, -1])), sc = g("sc") || [0, 0];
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
      /* Main : "sol" (paume au sol), "barre" (prise), "neutre" */
      const hd0 = nor(sub(m(J[10]), m(J[9]))), n0 = perp(m(PALME), hd0);
      let hd, hn, curl = H.c ?? 14;
      if (H.t === "sol") { hn = H.n || [0, -1, 0]; hd = perp(H.d ? m(H.d) : [0, 0, 1], hn); curl = H.c ?? -4; }
      else if (H.t === "barre") { hn = perp(H.d ? m(H.d) : mv(R[3], [0, 0, 1]), A.v); hd = nor(add(A.v, hn, .15)); hn = perp(hn, hd); curl = 105; }
      else { hd = A.v; hn = perp(mv(Rf, n0), hd); if (H.d) hn = perp(m(H.d), hd); }
      const Rh = rot(hd, hn, hd0, n0);
      // Une partie de la rotation du poignet est prise par l'avant-bras
      const zr = perp(mv(Rh, [0, 0, 1]), A.v), za = mv(Rf, zv), ang = Math.atan2(dot(cross(za, zr), A.v), dot(za, zr)) * 180 / Math.PI;
      Rk[8] = mm(axe(A.v, Math.max(-85, Math.min(85, ang * .5))), Rf);
      Ok[9] = A.W; Rk[9] = Rh;
      const ax = nor(cross(hd0, n0));
      Ok[10] = add(Ok[9], mv(Rh, sub(m(J[10]), m(J[9])))); Rk[10] = mm(Rh, axe(ax, curl));
      /* Jambes */
      const H0 = add(O[0], mv(R[0], sub(m(J[11]), J[0])));
      let T = g("a"); if (!T) { const AA = g("A") || m(J[13]); T = add(O[0], mv(R[0], sub(AA, J[0]))); }
      const kp = g("k") || mv(R[0], m([.12, 0, 1]));
      const G = ik(H0, T, LC, LJ, kp);
      const u0 = nor(sub(m(J[12]), m(J[11]))), uz = perp([0, 0, 1], u0), w0 = nor(sub(m(J[13]), m(J[12]))), wz = perp([0, 0, 1], w0);
      const q = perp(G.p, G.u), q2 = nor(add(add(G.u, G.v, -dot(G.u, G.v)), perp(q, G.v), .03));
      Ok[11] = H0; Rk[11] = rot(G.u, q, u0, uz); Ok[12] = G.E; Rk[12] = rot(G.v, q2, w0, wz);
      const f = g("f") || ["plat", 0], ft = f[0], fa = f[1] || 0, fy = f[2] || 0;
      let td, tu, toe = f[3] || 0;
      if (ft === "dessus") { td = nor([0, -.12, -1]); tu = perp([0, -1, 0], td); }
      else if (ft === "libre") { td = nor(add(mvs(q2, Math.cos(rad(fa))), G.v, Math.sin(rad(fa)))); tu = perp(mvs(G.v, -1), td); }
      else { const yd = mv(ry(k * fy + r[1] * (P.fr ? 1 : 0)), [0, 0, 1]); const lat = cross([0, 1, 0], yd); const Rl = axe(lat, fa); td = mv(Rl, yd); tu = mv(Rl, [0, 1, 0]); toe = -fa; }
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

  /* Mélange deux poses, champ par champ */
  const NEUTRE = { r: [0, 0, 0, 0], s: [0, 0, 0], n: 0, nt: 0, sc: [0, 0] };
  function melange(A, B, t) {
    const o = {};
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const a = A[k] ?? NEUTRE[k], b = B[k] ?? NEUTRE[k];
      if (a === undefined || b === undefined || a === b) { o[k] = a === undefined ? b : a; continue; }
      if (typeof a === "number") o[k] = lerp(a, b, t);
      else if (Array.isArray(a)) o[k] = (b.length > a.length && typeof a[0] === "number" ? b.map((x, i) => a[i] ?? 0) : a).map((x, i) => typeof x === "number" ? lerp(x, b[i] ?? (k === "r" ? 0 : x), t) : Array.isArray(x) && Array.isArray(b[i]) ? x.map((y, j) => lerp(y, b[i][j], t)) : x);
      else o[k] = a;
    }
    return o;
  }

  /* ---------- Graphismes ---------- */
  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aB; layout(location=3) in vec4 aW; layout(location=4) in vec4 aM;
uniform vec4 uB[45]; uniform mat4 uVP; uniform float uK; uniform float uAct[23]; uniform float uCon[23]; uniform float uPlat; uniform vec3 uSol;
out vec3 vN; out vec3 vP; out float vA; out float vF; out float vO; flat out float vM; out float vBel;
void main(){
  int id=int(aM.x*255.+.5); float act=uAct[id]*aM.y; vec3 p=vec3(aP.x*uK,aP.yz), n=vec3(aN.x*uK,aN.yz);
  p+=n*(uCon[id]*aM.y*.0075);
  vec3 q=vec3(0.),m=vec3(0.);
  for(int i=0;i<4;i++){ int b=int(aB[i])*3; float w=aW[i]; vec4 r0=uB[b],r1=uB[b+1],r2=uB[b+2];
    q+=w*vec3(dot(r0.xyz,p)+r0.w,dot(r1.xyz,p)+r1.w,dot(r2.xyz,p)+r2.w); m+=w*vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n)); }
  if(uPlat>.5){ q=vec3(q.x+(q.y-uSol.y)*uSol.x, uSol.y+.002, q.z+(q.y-uSol.y)*uSol.z); }
  vN=m; vP=q; vA=act; vF=aM.z*3.-1.5; vO=aM.w; vM=float(id); vBel=aM.y; gl_Position=uVP*vec4(q,1.);
}`;
  const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vP; in float vA; in float vF; in float vO; flat in float vM; in float vBel;
uniform vec3 uOeil,uPeau,uChair,uVif,uOmbre; uniform float uMode; uniform float uSide; uniform vec3 uRim; uniform vec3 uL; uniform vec3 uF; out vec4 o;
void main(){
  if(uMode>1.5){ o=vec4(uOmbre,.0); o.a=uMode-2.; return; }
  if(uMode>.5){ o=vec4(vM/255.,uSide,0.,1.); return; }
  vec3 n=normalize(vN), v=normalize(uOeil-vP);
  float a=clamp(vA,0.,1.);
  float strie=.5+.5*sin(vF*21.); float fib=mix(1.,.80+.20*strie,smoothstep(.05,.5,vBel)*(.10+.90*a));
  vec3 c=mix(uPeau, mix(uChair,uVif,smoothstep(.35,1.,a)), smoothstep(.02,.45,a));
  c*=fib;
  vec3 L=uL, F=uF;
  float d=max(dot(n,L),0.), f=max(dot(n,F),0.), h=.5+.5*n.y, r=pow(1.-max(dot(n,v),0.),3.);
  float ao=mix(.34,1.,vO);
  vec3 col=c*(uOmbre*1.1*h+vec3(.20)+vec3(.78)*d+vec3(.20,.23,.27)*f)*ao;
  float s=pow(max(dot(n,normalize(L+v)),0.),38.); col+=s*mix(.09,.26,a)*ao;
  col+=uRim*r*(.30+.5*max(n.y,0.));
  col=mix(col,col*col*(3.-2.*col),.35);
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
  let T = { peau: "#d9d4cc", chair: "#c0564a", vif: "#d92b20", ombre: "#3a4046", rim: "#8fa6b5", objet: "#7d8a94", sol: "#5c6b76", ombreSol: .20 };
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
    const dv = new DataView(buf); if (dv.getUint32(0, false) !== 0x4e464831) throw new Error("corps.bin illisible");
    const nV = dv.getUint16(4, true), nT = dv.getUint32(8, true); let o = 12;
    const pos = new Float32Array(new Int16Array(buf.slice(o, o + nV * 6)), 0); for (let i = 0; i < pos.length; i++) pos[i] /= 8192; o += nV * 6;
    const nn = new Int8Array(buf, o, nV * 3), n4 = new Int8Array(nV * 4); for (let i = 0; i < nV; i++) { n4[i * 4] = nn[i * 3]; n4[i * 4 + 1] = nn[i * 3 + 1]; n4[i * 4 + 2] = nn[i * 3 + 2]; } o += nV * 3;
    const bi = new Uint8Array(buf, o, nV * 4); o += nV * 4; const bw = new Uint8Array(buf, o, nV * 4); o += nV * 4; const mu = new Uint8Array(buf, o, nV * 4); o += nV * 4;
    const idx = new Uint16Array(buf.slice(o, o + nT * 6)); nIdx = idx.length;
    P1 = prog(VS, FS, U1, ["uB", "uVP", "uK", "uAct", "uCon", "uPlat", "uSol", "uOeil", "uPeau", "uChair", "uVif", "uOmbre", "uMode", "uSide", "uRim", "uL", "uF"]);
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

  function os(cote) { const a = new Float32Array(180), k = cote.k; for (let b = 0; b < 15; b++) { const R = cote.R[b], O = cote.O[b], j = b >= 6 && k < 0 ? mir(J[b]) : J[b], t = sub(O, mv(R, j)); for (let r = 0; r < 3; r++) { a[b * 12 + r * 4] = R[0][r]; a[b * 12 + r * 4 + 1] = R[1][r]; a[b * 12 + r * 4 + 2] = R[2][r]; a[b * 12 + r * 4 + 3] = t[r]; } } return a; }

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
    sq.G.k = 1; sq.D.k = -1;
    const BG = os(sq.G), BD = os(sq.D), moitie = (B, a, k, c) => { gl.uniform4fv(U1.uB, B); gl.uniform1fv(U1.uAct, a); gl.uniform1fv(U1.uCon, c); gl.uniform1f(U1.uK, k); gl.uniform1f(U1.uSide, k > 0 ? 0 : 1); gl.frontFace(k * flip > 0 ? gl.CCW : gl.CW); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0); };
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
  const ease = t => t * t * (3 - 2 * t);

  /* Temps -> pose. seq : [[pose, durée pour y arriver, maintien], ...] en boucle */
  function instant(seq, t) {
    const tot = seq.reduce((a, s) => a + s[1] + s[2], 0); let x = ((t % tot) + tot) % tot;
    for (let i = 0; i < seq.length; i++) { const s = seq[i], av = seq[(i + seq.length - 1) % seq.length];
      if (x < s[1]) { const e = ease(x / s[1]); return { pose: melange(av[0], s[0], e), c: lerp(av[3] ?? 0, s[3] ?? 0, e), i, x, d: s[1] }; }
      x -= s[1]; if (x < s[2]) return { pose: s[0], c: s[3] ?? 0, i, x, d: s[2], tenu: true }; x -= s[2]; }
    return { pose: seq[0][0], c: seq[0][3] ?? 0, i: 0, x: 0, d: 1 };
  }
  /* Place la caméra pour que tout le geste tienne juste dans le cadre. */
  function cadrage(anim, asp) {
    if (!anim.points) {
      anim.points = []; const RAY = { 5: .2, 10: .09, 14: .07 };
      anim.seq.forEach(s => { const q = squelette(s[0]); [q.G, q.D].forEach(c => c.O.forEach((p, b) => anim.points.push([p, RAY[b] || .08]))); });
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
    const sq = squelette(k.pose), cam = { yaw: A.cam[0] + v.dyaw, pitch: Math.max(-12, Math.min(80, A.cam[1] + v.dpitch)), dist: v.cad.dist / v.zoom, cible: v.cad.cible, miroir: v.cote === "D", dy: v.dy || 0 };
    const G = new Float32Array(23), D = new Float32Array(23), cG = new Float32Array(23), cD = new Float32Array(23);
    if (v.charge) { for (let i = 1; i < 23; i++) { G[i] = D[i] = v.charge[i] || 0; } if (v.focus) { G[v.focus] = D[v.focus] = 1; } }
    else (A.muscles || []).forEach(([m, x, cote]) => { const a = x * (.62 + .38 * k.c); if (cote !== "D") { G[m] = Math.max(G[m], a); cG[m] = x * k.c; } if (cote !== "G") { D[m] = Math.max(D[m], a); cD[m] = x * k.c; } });
    const centre = [v.cad.cible[0], 0, v.cad.cible[2]];
    const M = peindre(sq, cam, w, h, G, D, { G: cG, D: cD }, { sol: A.sol, objets: A.objets, centre, rayon: Math.max(.9, v.cad.dist * .26) });
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = v.ctx; x.clearRect(0, 0, w, h); x.drawImage(cv, 0, 0);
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
  return { montre, vignette, theme, pret, zone, squelette, surPointe, boite, tube, N, J, get ok() { return ok; }, vues, _dessiner: dessiner };
})();
