"use strict";
/* Mise en route : bonne page selon le rôle, mise à jour, liens reçus. */

(() => {
  // Le coach et le pax ont chacun leur page ; le rôle enregistré décide, le lien reçu suit.
  if (PAGE === "pax" && S.role === "coach") { location.replace("coach.html" + location.search + location.hash); return; }
  if (PAGE === "coach" && S.role === "pax") { location.replace("./" + location.search + location.hash); return; }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {});
    // Nouvelle version installée : on recharge tout de suite, sauf pendant une séance ou un test.
    let hadController = !!navigator.serviceWorker.controller, reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController) { hadController = true; return; }
      if (reloading) return;
      const v = stack.length ? stack[stack.length - 1].view : "";
      if (v === "session" || v === "test") { toast("Nouvelle version prête : elle s'appliquera à la prochaine ouverture."); return; }
      reloading = true; location.reload();
    });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (typeof preparerCoach === "function") preparerCoach();
  readInvite();
  home();

  async function lienRecu() {
    const h0 = location.hash || "";
    if (!/^#[zdc]=/.test(h0)) return;
    history.replaceState(null, "", location.pathname + location.search);
    // Sur iPhone, Safari et l'app installée ne partagent pas leurs données.
    if (isIOS() && !isInstalled()) { stack = []; go("iosLink", { link: APP_URL + h0 }); return; }
    await importFromText(h0);
  }
  VIEWS.iosLink = params => screen("Ouvre-le dans l'app", null, [
    h("p", { text: "Sur iPhone et iPad, ce lien s'est ouvert dans Safari, pas dans Nafuu Health. Copie-le, ouvre l'app depuis son icône, puis colle-le" + (PAGE === "coach" ? " dans Importer un rapport." : " dans Plus, « Ouvrir un lien de mon coach ».") }),
    h("button", { class: "btn primary big", text: "Copier le lien", onclick: () => navigator.clipboard.writeText(params.link).then(() => toast("Lien copié. Ouvre Nafuu Health et colle-le."), () => toast("Copie impossible : reste appuyé sur le lien dans WhatsApp pour le copier.")) }),
    h("button", { class: "link", text: "Continuer quand même ici", onclick: () => importFromText(params.link) })
  ], { noBack: true });
  lienRecu();
  window.addEventListener("hashchange", () => { if (/^#i=/.test(location.hash)) { readInvite(); home(); } else lienRecu(); });
  // Fichier partagé depuis WhatsApp (Android)
  if (/[?&]partage=1/.test(location.search) && window.caches) {
    history.replaceState(null, "", location.pathname);
    caches.open("nafuu-health-partage").then(c => c.match("./fichier-recu").then(r => r ? r.text().then(t => { c.delete("./fichier-recu"); handleImport(t); }) : null)).catch(() => {});
  }
  if (PAGE === "pax") {
    const voir = () => { if (document.visibilityState === "visible") { const v = stack.length ? stack[stack.length - 1].view : ""; if (v !== "session" && v !== "test") releverBoite(); } };
    document.addEventListener("visibilitychange", voir); setTimeout(voir, 800); window.addEventListener("online", voir);
    veilleBoite();
  }
})();
