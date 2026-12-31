"use strict";
/* Ce qui entre dans l'app (liens, fichiers, boîte directe) et la règle de progression.
   Tout ce qui vient de l'extérieur est filtré champ par champ avant d'être gardé. */

/* ---------- Import de fichiers ---------- */

let importTarget = null;
function pickFile(targetPaxId) {
  importTarget = typeof targetPaxId === "string" ? targetPaxId : null;
  const inp = h("input", { type: "file", accept: ".json,application/json,text/plain", class: "hidden" });
  inp.addEventListener("change", () => {
    const f = inp.files && inp.files[0]; inp.remove();
    if (!f) return;
    if (f.size > MAX_IMPORT) { toast("Fichier trop gros pour être un fichier Nafuu Health."); return; }
    const r = new FileReader();
    r.onload = () => handleImport(String(r.result));
    r.readAsText(f);
  });
  document.body.append(inp); inp.click();
}
window.nafuuReceive = function (text) { handleImport(text); };

function handleImport(text) {
  if (typeof text !== "string" || text.length > MAX_IMPORT) { toast("Fichier illisible."); return; }
  let o;
  try { o = JSON.parse(text); } catch (e) { toast("Ce fichier n'est pas un fichier Nafuu Health."); return; }
  if (!o || typeof o !== "object") { toast("Fichier illisible."); return; }
  if (o.type === "nafuu-programme") return importProgram(o);
  if (o.type === "nafuu-test") return importTestRequest(o);
  if (o.type === "nafuu-rapport") return importReport(o);
  if (o.type === "nafuu-sauvegarde") return importBackup(o);
  toast("Ce fichier n'est pas un fichier Nafuu Health.");
}

function cleanExercise(e) {
  return { id: str(e.id, 60), name: str(e.name, 120), unit: ["reps", "s", "m"].includes(e.unit) ? e.unit : "reps",
    side: e.side ? str(e.side, 120) : null, lieu: str(e.lieu, 20), muscles: str(e.muscles, 300), cues: str(e.cues, 1200),
    errors: str(e.errors, 600), harder: str(e.harder, 160), easier: str(e.easier, 160), plafond: num(e.plafond) || 0 };
}
function cleanSessionTpl(s) {
  return { num: Math.max(1, Math.min(20, num(s.num) || 1)), lieu: s.lieu === "salle" ? "salle" : "maison", title: str(s.title, 120),
    items: arr(s.items, 40).map(i => ({ exId: str(i.exId, 60), sets: Math.max(1, Math.min(20, num(i.sets) || 1)),
      target: Math.max(0, Math.min(10000, num(i.target) || 0)), note: str(i.note, 300), etalon: !!i.etalon })) };
}

function sampleProgram() {
  const used = {};
  SEED_SESSIONS.forEach(x => x.items.forEach(i => { used[i.exId] = true; }));
  // Daté dans le passé : le programme du coach passe toujours devant.
  return { type: "nafuu-programme", v: 1, issuedAt: "2020-01-01T00:00:00.000Z", cycleStart: new Date().toISOString(), message: "Programme type, pour essayer. Celui de ton coach le remplacera.",
    coach: { name: "", phone: "" }, pax: { id: (S.pax && S.pax.paxId) || "", name: "" }, cycleWeeks: 4, warmup: SEED_WARMUP,
    sessions: SEED_SESSIONS, exercises: SEED_EXERCISES.filter(e => used[e.id]) };
}
function importTestRequest(o) {
  if (espaceVide()) S = { v: 1, role: null };
  if (S.role === "coach") { toast("Ce fichier est une demande de test pour un pax. Ouvre-le sur son téléphone."); return; }
  const coach = { name: str(o.coach && o.coach.name, 80), phone: str(o.coach && o.coach.phone, 20).replace(/\D/g, "") };
  const paxId = str(o.pax && o.pax.id, 40), paxName = str(o.pax && o.pax.name, 80);
  if (!S.pax) S.pax = newPax();
  S.role = "pax";
  if (!S.pax.coach || !S.pax.coach.phone) S.pax.coach = coach;
  if (!S.pax.paxId && paxId) S.pax.paxId = paxId;
  if (!S.pax.profile.firstName && paxName) S.pax.profile.firstName = paxName.split(" ")[0];
  S.pax.testRequest = { issuedAt: str(o.issuedAt, 40) || new Date().toISOString(), message: str(o.message, 1000) };
  save(); toast((coach.name || "Ton coach") + " te demande de faire le test de départ.");
  home();
}
function cleanBoite(b) { return b && typeof b === "object" && /^[0-9a-f]{32}$/.test(b.id) && /^[A-Za-z0-9_-]{43}$/.test(b.cle) ? { id: b.id, cle: b.cle } : null; }
function cleanReponses(l) { return arr(l, 30).map(r => ({ id: str(r.id, 40), date: str(r.date, 40), exId: str(r.exId, 60), texte: str(r.texte, 1000) })).filter(r => r.id && r.texte); }
/* Ce qui change entre deux programmes, en clair, pour l'annoncer au pax. */
function diffProgrammes(av, ap) {
  if (!av) return [];
  const A = exMap(av.exercises), B = exMap(ap.exercises), out = [];
  ap.sessions.forEach(s => {
    const old = av.sessions.find(x => x.num === s.num && x.lieu === s.lieu); if (!old) return;
    const anciens = new Map(old.items.map(i => [i.exId, i])), neufs = new Set(s.items.map(i => i.exId)), partis = old.items.filter(i => !neufs.has(i.exId));
    s.items.forEach((i, k) => {
      const o = anciens.get(i.exId), e = B[i.exId] || A[i.exId]; if (!e) return;
      if (!o) { const q = partis.find(x => old.items.indexOf(x) === k) || null; out.push({ num: s.num, lieu: s.lieu, exId: i.exId, texte: (q && A[q.exId] ? A[q.exId].name + " devient " : "Nouveau : ") + e.name + ", " + fmtTarget(i, e) }); }
      else if (o.sets !== i.sets || o.target !== i.target) out.push({ num: s.num, lieu: s.lieu, exId: i.exId, texte: e.name + " : " + fmtTarget(o, e) + " devient " + fmtTarget(i, e) });
    });
  });
  return out;
}
function importProgram(o, direct) {
  if (espaceVide()) S = { v: 1, role: null };
  if (S.role === "coach") { toast("Ce lien est un programme pour un pax. Ouvre-le sur son téléphone."); return; }
  const prog = {
    issuedAt: str(o.issuedAt, 40), cycleStart: str(o.cycleStart, 40), message: str(o.message, 1000), deload: !!o.deload, cycleWeeks: Math.max(1, Math.min(52, num(o.cycleWeeks) || 4)),
    warmup: arr(o.warmup, 30).map(x => str(x, 160)), sessions: arr(o.sessions, 40).map(cleanSessionTpl),
    exercises: arr(o.exercises, 300).map(cleanExercise), perWeek: Math.max(0, Math.min(7, num(o.perWeek) || 0)), parSeances: !!o.parSeances
  };
  const coach = { name: str(o.coach && o.coach.name, 80), phone: str(o.coach && o.coach.phone, 20).replace(/\D/g, "") };
  const pax = { id: str(o.pax && o.pax.id, 40), name: str(o.pax && o.pax.name, 80) }, bt = cleanBoite(o.boite), rep = cleanReponses(o.reponses);
  const apply = () => {
    if (!S.pax) S.pax = newPax();
    S.role = "pax";
    const P = S.pax, avant = P.program, ch = avant && P.sessions.length ? diffProgrammes(avant, prog) : [];
    const neufMsg = prog.message && (!avant || prog.message !== avant.message);
    P.program = prog; if (coach.name || coach.phone || !P.coach) P.coach = coach; P.paxId = pax.id || P.paxId;
    if (o.recu) P.recuCoach = str(o.recu, 40);
    if (bt) P.boite = bt;
    if (o.testRecu) P.testRecu = true;
    const lues = new Set((P.reponses || []).map(r => r.id)), neuves = rep.filter(r => !lues.has(r.id)).map(r => Object.assign(r, { nouveau: true }));
    P.reponses = (P.reponses || []).concat(neuves).slice(-60);
    P.nouveau = ch.length || neuves.length || neufMsg ? { date: prog.issuedAt, changements: ch.slice(0, 40), message: neufMsg ? prog.message : "" } : P.nouveau || null;
    if (!P.profile.firstName) P.profile.firstName = pax.name.split(" ")[0];
    const nums = prog.sessions.map(s => s.num);
    if (!nums.includes(P.nextNum)) P.nextNum = Math.min.apply(null, nums.concat([1]));
    save();
    if (typeof veilleBoite === "function") veilleBoite();
    toast(direct ? (coach.name || "Ton coach") + " a mis à jour ton programme." : "Programme reçu de " + (coach.name || "ton coach") + ".");
    const v = stack.length ? stack[stack.length - 1].view : "";
    if (!direct || v === "paxHome") home();
  };
  if (S.pax && S.pax.paxId && pax.id && S.pax.paxId !== pax.id) {
    if (direct) return;
    return confirmSheet("Ce programme est pour " + (pax.name || "un autre pax"), "Ce n'est pas le tien. Tu veux quand même le charger sur ce téléphone ?", "Charger", apply);
  }
  // Un vieux lien retrouvé dans la conversation ne doit pas effacer le programme du moment.
  const la = S.pax && S.pax.program && Date.parse(S.pax.program.issuedAt), neuf = Date.parse(prog.issuedAt);
  if (!direct && la && neuf < la - 90000) return confirmSheet("C'est un ancien programme", "Il date du " + frDate(prog.issuedAt) + ". Le tien est plus récent, du " + frDate(S.pax.program.issuedAt) + ".", "Mettre l'ancien quand même", apply);
  apply();
}

function importReport(o) {
  if (S.role !== "coach") { toast(S.role === "pax" ? "C'est un rapport pour ton coach : envoie-le-lui sur WhatsApp." : "C'est un rapport de pax. Ouvre d'abord ton espace coach."); return; }
  const id = str(o.paxId, 40);
  const forced = importTarget ? S.coach.pax.find(x => x.id === importTarget) : null;
  importTarget = null;
  if (!id && !forced) { toast("Rapport sans identifiant de pax."); return; }
  let p = forced || S.coach.pax.find(x => x.id === id);
  if (!p) { p = newCoachPax(str(o.profile && o.profile.firstName, 80) || "Pax", id); S.coach.pax.push(p); }
  if (o.profile && o.profile.birth) p.profile = { firstName: str(o.profile.firstName, 80), birth: str(o.profile.birth, 20) };
  if (o.consent) p.consent = o.consent && typeof o.consent === "object" ? { date: str(o.consent.date, 40), health: !!o.consent.health, version: str(o.consent.version, 10), parent: str(o.consent.parent, 80) } : null;
  mergeById(p.sessions, arr(o.sessions, 2000).map(cleanDoneSession));
  mergeById(p.tests, arr(o.tests, 100).map(t => ({ id: str(t.id, 40), date: str(t.date, 40), blocked: !!t.blocked, skipped: arr(t.skipped, 20).map(x => str(x, 40)), values: cleanValues(t.values), receivedAt: new Date().toISOString() })));
  mergeById(p.measures, arr(o.measures, 2000).map(m => ({ id: str(m.id, 40), date: str(m.date, 40), poids: num(m.poids), tour: num(m.tour), pouls: num(m.pouls) })));
  mergeById(p.pains, arr(o.pains, 2000).map(cleanPain));
  if (!forced) {
    p.lastReportAt = str(o.generatedAt, 40) || new Date().toISOString();
    if (o.programmeDu) p.programmeDu = str(o.programmeDu, 40);
    if (o.direct !== undefined) p.directOk = !!o.direct;
    if (!p.connectedAt) p.connectedAt = p.lastReportAt;
  }
  p.unseen = true;
  computeProposals(p);
  const lt = p.tests.filter(t => !t.blocked).sort((a, b) => (a.date < b.date ? -1 : 1)).pop();
  if (lt && p.draftFromTestId !== lt.id) { p.draft = buildProgramFromTest(lt, p.name, p); p.draftFromTestId = lt.id; }
  else if (!p.draft || p.draft.kind === "suite") { p.draft = paxStatus(p).cycleOver ? buildNextCycle(p) : buildNextProgram(p); }
  p.maj = new Date().toISOString();
  save(); toast((forced ? "Test ajouté à " : "Rapport de ") + p.name + (forced ? "." : " importé."));
  stack = []; go("coachHome"); go("coachPax", { id: p.id });
}
function cleanDoneSession(s) {
  return { id: str(s.id, 40), date: str(s.date, 40), num: num(s.num) || 1, lieu: s.lieu === "salle" ? "salle" : "maison", title: str(s.title, 120),
    feeling: num(s.feeling), comment: str(s.comment, 1000), allege: !!s.allege,
    forme: s.forme && typeof s.forme === "object" ? { sommeil: num(s.forme.sommeil), energie: num(s.forme.energie), courbatures: num(s.forme.courbatures) } : null,
    items: arr(s.items, 40).map(i => ({ exId: str(i.exId, 60), name: str(i.name, 120), unit: str(i.unit, 6), sidesUsed: !!i.sidesUsed,
      target: num(i.target) || 0, plannedSets: num(i.plannedSets) || 0, etalon: !!i.etalon,
      sets: arr(i.sets, 60).map(x => ({ side: x.side === "G" || x.side === "D" ? x.side : null, value: num(x.value) || 0, effort: num(x.effort), clean: x.clean !== false, done: !!x.done })) })) };
}
function cleanPain(p) { return { id: str(p.id, 40), date: str(p.date, 40), zone: str(p.zone, 40), intensity: num(p.intensity), context: str(p.context, 160), comment: str(p.comment, 600) }; }
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
function cleanValues(v) {
  const out = {};
  if (!v || typeof v !== "object") return out;
  Object.keys(v).slice(0, 80).forEach(k => {
    const t = v[k]; if (!t || typeof t !== "object" || FORBIDDEN_KEYS.has(k)) return;
    const o = {};
    Object.keys(t).slice(0, 30).forEach(f => { if (FORBIDDEN_KEYS.has(f)) return; const x = t[f]; o[str(f, 30)] = typeof x === "boolean" ? x : typeof x === "number" ? x : str(x, 300); });
    out[str(k, 40)] = o;
  });
  return out;
}
function mergeById(target, incoming) {
  incoming.forEach(x => { if (!x.id) return; const i = target.findIndex(y => y.id === x.id); if (i >= 0) target[i] = x; else target.push(x); });
}

function importBackup(o) {
  const data = o.data;
  const okShape = data && typeof data === "object" && ["coach", "pax"].includes(data.role) &&
    (data.role === "coach" ? data.coach && Array.isArray(data.coach.pax) && Array.isArray(data.coach.exercises)
                           : data.pax && typeof data.pax.profile === "object" && Array.isArray(data.pax.sessions));
  if (!okShape) { toast("Sauvegarde illisible."); return; }
  // Une vieille sauvegarde peut manquer de champs : on complète, l'app ne doit jamais s'ouvrir bancale.
  const poser = () => {
    const gh = S.role === "coach" && S.coach ? S.coach.gh : null; delete data.envoi;
    if (data.role === "pax") { data.pax = Object.assign(newPax(), data.pax); data.pax.boite = cleanBoite(data.pax.boite); }
    else { data.coach = Object.assign({ name: "", phone: "" }, data.coach); data.coach.pax = data.coach.pax.filter(p => p && p.id).map(p => Object.assign(newCoachPax(p.name || "Pax", p.id), p)); if (gh) data.coach.gh = gh; else delete data.coach.gh; }
    S = data; if (typeof moteurAJour === "function") moteurAJour(); save(); toast(data.role === "pax" ? "Tes données sont là." : "Sauvegarde restaurée."); if (PAGE !== data.role) location.href = data.role === "coach" ? "coach.html" : "./"; else home();
  };
  const D = data.role === "coach" ? data.coach.pax.length + " pax, " + data.coach.pax.reduce((a, p) => a + (p.sessions || []).length, 0) + " séances" : data.pax.sessions.length + " séance" + (data.pax.sessions.length > 1 ? "s" : "") + " de " + (str(data.pax.profile.firstName, 40) || "pax");
  const ici = S.role === "coach" && S.coach && S.coach.pax.length ? "ton espace coach avec " + S.coach.pax.length + " pax" : S.role === "pax" && S.pax && (S.pax.sessions.length || S.pax.program) ? "les " + S.pax.sessions.length + " séances de cette app" : "";
  if (!ici) return poser();
  confirmSheet("Restaurer cette sauvegarde ?", "Elle contient " + D + (o.date ? ", du " + frDate(str(o.date, 40)) : "") + ". Elle remplace " + ici + ". C'est définitif.", "Remplacer", poser, true);
}

/* ---------- Création ---------- */

function newPax() {
  return { profile: { firstName: "", birth: "" }, consent: null, program: null, coach: null, paxId: "", nextNum: 1,
    current: null, sessions: [], tests: [], testDraft: null, measures: [], pains: [], lastReportAt: null };
}
function newCoachPax(name, id) {
  return { id: id || uid(), name: name, createdAt: new Date().toISOString(), program: defaultProgram(), programSentAt: null, programDirty: true,
    profile: null, consent: null, sessions: [], tests: [], measures: [], pains: [], notes: "", proposals: [], decided: [], lastReportAt: null, unseen: false };
}
function defaultProgram() {
  return { cycleWeeks: SEMAINES, warmup: SEED_WARMUP.slice(), sessions: JSON.parse(JSON.stringify(SEED_SESSIONS)) };
}

/* ---------- Progression ---------- */

function item0Sets(it) { const v = it.sets.filter(x => x.done).map(x => x.value || 0); return v.length ? v : [0]; }
/* Série étalon : la dernière, poussée jusqu'à une répétition de la limite. Elle donne le vrai niveau, sans compter comme un excès d'effort. */
function etalonDe(it) {
  if (!it || !it.etalon) return null;
  const n = it.sidesUsed ? 2 : 1, d = it.sets.slice(-n).filter(x => x.done && x.value > 0 && x.effort !== null && x.effort !== undefined);
  return d.length === n ? Math.min.apply(null, d.map(x => x.value + Math.max(0, 10 - x.effort))) : null;
}
/* Répétitions faites en tout, par côté. La série étalon a sa propre règle. */
function totalFait(it) { return etalonDe(it) !== null ? 0 : it.sets.filter(x => x.done).reduce((a, x) => a + (x.value || 0), 0) / (it.sidesUsed ? 2 : 1); }
/* Progresser, c'est faire plus que ce qu'il a déjà réussi : on vise sa moyenne, puis une série de plus au besoin (6 au plus). */
function auMoinsLeFait(sets, target, fait, cap, doux) {
  if (sets * target > fait) return { sets, target };
  const t = Math.max(target, Math.min(cap, Math.floor(fait / sets)));
  return { sets: sets * t > fait || sets >= 6 || doux ? sets : sets + 1, target: t };
}
/* Course : la distance s'allonge, le total monte un peu. */
const plusLoin = (metres, distance) => Math.floor(metres / distance) + 1;
function evalItem(it) {
  if (!it || !it.sets.length) return null;
  const sets = it.sets;
  const per = it.sidesUsed ? 2 : 1, need = it.plannedSets * per;
  const allDone = sets.length >= need && sets.every(s => s.done && s.value >= it.target);
  const clean = sets.every(s => s.clean);
  const jugees = etalonDe(it) !== null ? sets.slice(0, -per) : sets;
  const efforts = jugees.map(s => s.effort).filter(e => e !== null && e !== undefined);
  const maxEff = efforts.length ? Math.max.apply(null, efforts) : null;
  // Ce qu'il a réellement fait : séries cochées, une série oubliée tolérée.
  const done = sets.filter(s => s.done);
  const enough = sets.length >= need && done.length >= Math.max(per, need - per);
  const minDone = done.length ? Math.min.apply(null, done.map(s => s.value)) : 0;
  return { allDone: allDone, clean: clean, maxEff: maxEff, enough: enough, minDone: minDone, missed: need - done.length };
}
/* Mobilité : on ne progresse pas en répétitions. Puissance : qualité avant volume, 6 répétitions au plus. */
/* Doute écrit par le pax : on ne monte pas un geste dont il n'est pas sûr. */
const RE_DOUTE = /pas s[uû]r|pas certain|doute|vid[eé]o|expliqu|compren|comment (on )?(faire|fait|je)|bien fai|mal fai|bon geste|sais pas/i;
const MOTS_VIDES = new Set(["pour", "avec", "dans", "sans", "sous", "bras", "jambe", "jambes", "mains", "pieds", "corps", "aide", "haut", "tenir", "temps", "banc", "barre", "chaise", "gauche", "droite", "monte", "vers", "sol", "deux", "descente", "exercice", "seance"]);
const plat = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function doutes(p) {
  const out = [];
  (p.sessions || []).forEach(s => {
    if (!s.comment || !RE_DOUTE.test(s.comment)) return;
    const mots = new Set(plat(s.comment).split(/[^a-z]+/)), vise = s.items.map(i => ({ i, n: plat(i.name).split(/[^a-z]+/).filter(m => m.length > 3 && !MOTS_VIDES.has(m) && mots.has(m)).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
    const it = vise.length && (vise.length === 1 || vise[0].n > vise[1].n) ? vise[0].i : null;
    out.push({ sid: s.id, date: s.date, texte: s.comment.trim(), exId: it ? it.exId : "", exNom: it ? it.name : "" });
  });
  return out;
}
function questionsOuvertes(p) { const vu = new Set((p.reponses || []).map(r => r.sid).concat(p.questionsVues || [])); return doutes(p).filter(d => !vu.has(d.sid) && daysSince(d.date) <= 45); }
const NO_PROGRESSION = new Set(["open-book", "anges-mur", "genou-mur", "fente-psoas", "squat-bras-assiste"]);
const POWER = new Set(["saut-vertical", "saut-longueur", "box-jump"]);
function computeProposals(p) {
  const exs = coachEx(), prof = paxProfile(p), RS = restartReps(prof), flou = doutes(p);
  const decided = new Set(p.decided || []);
  p.proposals = (p.proposals || []).filter(x => x.status !== "pending");
  p.program.sessions.forEach(s => {
    s.items.forEach((item, idx) => {
      const ex = exs[item.exId]; if (!ex) return;
      if (NO_PROGRESSION.has(item.exId)) return;
      const done = p.sessions.filter(d => d.num === s.num && d.lieu === s.lieu)
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .map(d => ({ d: d, it: d.items.find(i => i.exId === item.exId) })).filter(x => x.it);
      if (!done.length) return;
      if (flou.some(d => d.sid === done[0].d.id && d.exId === item.exId)) return; // il n'est pas sûr du geste
      const r1 = evalItem(done[0].it), r2 = done[1] ? evalItem(done[1].it) : null;
      // Clé v2 : les séances déjà validées avec l'ancienne règle sont revues une seule fois, sauf refus.
      const legacy = s.lieu + "-" + s.num + "-" + idx + "-" + item.exId + "@" + done[0].d.id, key = legacy + "#2";
      if (decided.has(key)) return;
      if (decided.has(legacy) && !(p.proposals || []).some(x => x.key === legacy && x.status === "accepted")) return;
      const base = { key: key, lieu: s.lieu, num: s.num, idx: idx, exId: item.exId, exName: ex.name, from: { sets: item.sets, target: item.target }, status: "pending", date: done[0].d.date };
      const good = r1.allDone && r1.minDone >= item.target && r1.clean && r1.maxEff !== null && r1.maxEff <= 7;
      // Fait au moins l'objectif, proprement, sans forcer, même avec une série pas cochée.
      const real = !good && ex.unit !== "m" && r1.enough && r1.clean && r1.maxEff !== null && r1.maxEff <= 7 && r1.minDone >= item.target;
      const miss = real && r1.missed > 0 ? " Une série pas cochée, les autres suffisent." : "";
      const easierEx = ladderStep(item.exId, -1, s.lieu, exs), harderEx = ladderStep(item.exId, 1, s.lieu, exs);
      const pains = painsOnExercise(p, ex.name, done[0].d.date.slice(0, 10));
      if (pains.length) {
        const z = pains.map(x => x.zone.toLowerCase()).join(", ");
        if (easierEx) p.proposals.push(Object.assign(base, { kind: "easier", newExId: easierEx.id, newName: easierEx.name, to: { sets: item.sets, target: item.target }, reason: "Douleur signalée sur cet exercice (" + z + "). Version plus facile en attendant d'en parler avec lui." }));
        else p.proposals.push(Object.assign(base, { kind: "target", to: { sets: Math.max(1, item.sets - 1), target: item.target }, reason: "Douleur signalée sur cet exercice (" + z + "). Une série de moins en attendant d'en parler avec lui." }));
        return;
      }
      // Échec net : moins de la moitié de l'objectif sur ses séries (ou 0, pas fait).
      if (ex.unit !== "m" && r1.enough && r1.minDone * 2 < item.target && r1.minDone * 2 < done[0].it.target && item.target > 0) {
        const max = Math.max.apply(null, item0Sets(done[0].it));
        const why = (max === 0 ? "0 sur toutes les séries : trop dur pour l'instant, ou pas fait. Vérifie avec lui." : "Il a fait " + max + " au mieux pour " + item.target + " prévus.");
        if (max * 2 >= item.target) p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets, target: max }, reason: why + " On garde l'exercice, objectif à son meilleur niveau." }));
        else if (easierEx) p.proposals.push(Object.assign(base, { kind: "easier", newExId: easierEx.id, newName: easierEx.name, to: { sets: item.sets, target: easierEx.unit === "s" ? 20 : 8 }, reason: why + " Version plus facile." }));
        else if (ex.easier) p.proposals.push(Object.assign(base, { kind: "easier", newName: ex.easier, to: { sets: item.sets, target: 8 }, reason: why + " Version plus facile." }));
        else if (max > 0) p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets, target: max }, reason: why + " On part de ce qu'il fait." }));
        return;
      }
      if (r1.maxEff !== null && r1.maxEff >= 9 && r2 && r2.maxEff !== null && r2.maxEff >= 9) {
        if (easierEx) p.proposals.push(Object.assign(base, { kind: "easier", newExId: easierEx.id, newName: easierEx.name, to: { sets: item.sets, target: item.target }, reason: "Effort de 9 ou plus sur les deux dernières séances." }));
        else if (ex.easier) p.proposals.push(Object.assign(base, { kind: "easier", newName: ex.easier, to: { sets: item.sets, target: item.target }, reason: "Effort de 9 ou plus sur les deux dernières séances." }));
        else if (ex.unit === "reps" && item.target > 3) p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets, target: Math.max(3, item.target - 2) }, reason: "Effort de 9 ou plus sur les deux dernières séances." }));
        return;
      }
      if (!good && !real) return;
      // On part du réel : s'il a fait plus que prévu, l'objectif suit ce qu'il a fait.
      const max = etalonDe(done[0].it), parEtalon = max !== null ? Math.round(max * .6) : 0;
      const got = Math.max(item.target, r1.minDone, parEtalon), over = got > item.target;
      const why = parEtalon > r1.minDone && parEtalon > item.target ? "Série étalon : environ " + max + " au maximum, on repart à 60 %." : over ? "Prévu " + item.target + ", il en a fait " + got + " minimum, effort " + r1.maxEff + "." + miss : "Toutes les séries propres à " + item.target + ", effort " + r1.maxEff + "." + miss;
      if (ex.unit === "reps") {
        const cap = POWER.has(item.exId) ? 6 : repCap(prof, item.exId);
        if (got >= cap && !POWER.has(item.exId) && harderEx) p.proposals.push(Object.assign(base, { kind: "harder", newExId: harderEx.id, newName: harderEx.name, to: { sets: item.sets, target: harderEx.unit === "s" ? 20 : RS }, reason: why + (cap !== 12 ? " Plafond de " + cap + " pour l'objectif " + GOALS[prof.goal].label.toLowerCase() + "." : "") }));
        else if (got >= cap && !POWER.has(item.exId) && ex.harder) p.proposals.push(Object.assign(base, { kind: "harder", newName: ex.harder, to: { sets: item.sets, target: RS }, reason: why }));
        else if (got >= cap && !POWER.has(item.exId) && /avec lest$/.test(ex.name)) p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets, target: got + 1 }, reason: why + " Avec lest : on monte doucement, ou tu charges plus le sac." }));
        else if (got >= cap && !POWER.has(item.exId)) {
          // Dernier niveau de l'échelle : une série de plus, puis du lest.
          if (item.sets < 5) p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets + 1, target: cap }, reason: why + " Dernier niveau : une série de plus." }));
          else p.proposals.push(Object.assign(base, { kind: "harder", newName: ex.name + ", avec lest", to: { sets: 4, target: 8 }, reason: why + " Dernier niveau et 5 séries : on ajoute du lest (sac à dos chargé)." }));
        } else {
          const inc = r1.maxEff <= 5 && !prof.gentle ? 2 : 1;
          const fait = POWER.has(item.exId) ? 0 : totalFait(done[0].it), to = auMoinsLeFait(item.sets, Math.max(item.target, Math.min(cap, got + inc)), fait, cap, prof.gentle);
          if (to.target > item.target || to.sets > item.sets) p.proposals.push(Object.assign(base, { kind: "target", to, reason: why + (to.sets > item.sets ? " Il a déjà réussi " + fait + " répétitions au total : une série de plus pour avancer." : "") }));
        }
      } else if (ex.unit === "s") {
        const nt = Math.max(item.target, r1.minDone) + 5;
        if (ex.plafond && nt >= ex.plafond && harderEx) p.proposals.push(Object.assign(base, { kind: "harder", newExId: harderEx.id, newName: harderEx.name, to: { sets: item.sets, target: harderEx.unit === "s" ? 20 : 8 }, reason: "Plafond presque atteint, effort " + r1.maxEff + "." }));
        else if (ex.plafond && nt >= ex.plafond && ex.harder) p.proposals.push(Object.assign(base, { kind: "harder", newName: ex.harder, to: { sets: item.sets, target: Math.max(10, Math.round(item.target / 2)) }, reason: "Plafond presque atteint, effort " + r1.maxEff + "." }));
        else p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets, target: nt }, reason: "Positions tenues propres, effort " + r1.maxEff + "." }));
      } else if (ex.unit === "m") {
        const loin = { sets: plusLoin(item.sets * item.target, item.target + 100), target: item.target + 100 }, dit = item.sets + " répétitions propres, on allonge la distance.";
        if (item.sets >= 7 && harderEx) p.proposals.push(Object.assign(base, { kind: "harder", newExId: harderEx.id, newName: harderEx.name, to: loin, reason: dit }));
        else if (item.sets >= 7) p.proposals.push(Object.assign(base, { kind: "target", to: loin, reason: dit }));
        else p.proposals.push(Object.assign(base, { kind: "target", to: { sets: item.sets + 1, target: item.target }, reason: "Toutes les répétitions propres, effort " + r1.maxEff + "." }));
      }
    });
  });
}
function applyProposal(p, pr, override) {
  const s = p.program.sessions.find(x => x.num === pr.num && x.lieu === pr.lieu);
  const item = s && s.items[pr.idx];
  if (!item || item.exId !== pr.exId) { toast("Le programme a changé depuis : proposition ignorée."); return; }
  const to = override || pr.to;
  if ((pr.kind === "harder" || pr.kind === "easier") && pr.newExId && S.coach.exercises.some(e => e.id === pr.newExId)) {
    item.exId = pr.newExId;
  } else if (pr.kind === "harder" || pr.kind === "easier") {
    const src = S.coach.exercises.find(e => e.id === pr.exId);
    if (!src) { toast("Exercice introuvable dans la bibliothèque."); return; }
    let ne = S.coach.exercises.find(e => e.name.toLowerCase() === pr.newName.toLowerCase());
    if (!ne) {
      ne = { id: "x" + uid(), name: pr.newName, unit: src.unit, side: src.side, lieu: src.lieu, muscles: src.muscles,
        cues: "", errors: "", harder: pr.kind === "easier" ? src.name : "", easier: pr.kind === "harder" ? src.name : "", plafond: src.plafond || 0 };
      S.coach.exercises.push(ne);
    }
    item.exId = ne.id;
  }
  item.sets = to.sets; item.target = to.target;
  p.programDirty = true; p.maj = new Date().toISOString();
}
