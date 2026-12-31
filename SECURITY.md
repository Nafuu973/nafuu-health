# Politique de sécurité

## Signaler une vulnérabilité

Utiliser le signalement privé de GitHub : onglet **Security** → **Report a vulnerability**. Ne pas ouvrir de ticket public pour une faille.

## Où sont les données

- **Pax** : sur son téléphone. Rien ne part tout seul. Il envoie ses rapports à son coach par WhatsApp.
- **Coach** : sur ses appareils. S'il active le coffre, une copie chiffrée va dans son dépôt privé `nafuu-health-coffre`.
- **Programme** : il peut passer par le dépôt public `nafuu-health-relais`, chiffré avec une clé propre à chaque pax.

## Chiffrement

- Coffre : AES-256-GCM, clé dérivée de la phrase secrète par PBKDF2-SHA256 (600 000 tours, sel aléatoire). La clé gardée sur l'appareil n'est pas extractible.
- Boîtes : AES-256-GCM, clé aléatoire de 256 bits par pax, transmise dans le lien WhatsApp, jamais sur GitHub. L'identifiant de la boîte est aléatoire et lié au contenu. La taille est arrondie pour ne rien révéler.
- Un programme plus ancien que celui déjà reçu est ignoré.

## Mesures en place

- CSP stricte par page : aucun script ni style inline. La page des pax ne peut joindre que `raw.githubusercontent.com`, celle du coach que `api.github.com`.
- Tout contenu affiché passe par `textContent`. Fichiers, liens et boîtes : taille limitée, champs filtrés un par un, clés `__proto__` / `constructor` refusées.
- Le jeton GitHub est refusé s'il n'est pas *fine-grained*. Il est stocké chiffré, hors des sauvegardes.
- Le coffre refuse de s'ouvrir si son dépôt n'est pas privé.
- `tools/check.py` bloque la publication en cas d'écart.

## Limites connues

- **Domaine partagé** : `nafuu973.github.io` héberge aussi le site photo et Brodapix. Ils partagent le même stockage navigateur : une faille sur l'un exposerait les données de l'app sur le même appareil. Solution : un domaine dédié à l'app.
- **Données en clair sur l'appareil** : protégées par le verrouillage du téléphone ou de l'iPad, pas par l'app.
- **Historique du relais** : supprimer un pax retire sa boîte, mais ses anciennes versions chiffrées restent dans l'historique git, illisibles sans sa clé. Pour les effacer vraiment, supprimer et recréer le dépôt relais.
- **GitHub est aux États-Unis** : il héberge des données de santé chiffrées qu'il ne peut pas lire. Les pax en sont informés avant de commencer.
- **Phrase secrète perdue** : le coffre est définitivement illisible.
- **Lien d'invitation** : il contient la clé de la boîte. Ne pas le transférer.
- **CSP par balise meta** : GitHub Pages ne permet pas d'en-têtes HTTP, donc `frame-ancestors` est ignoré.
