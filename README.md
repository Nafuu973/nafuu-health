# Nafuu Health

Application de suivi coach / pax, à la répétition, fondée sur l'anatomie : un muscle rapproche ses deux attaches, et chaque geste le montre.

Tout se passe sur le site : https://nafuu973.github.io/nafuu-health/ (installable sur téléphone et iPad). Plus d'APK.

## Ce qu'il y a dans `docs/`

| Fichier | Rôle |
|---|---|
| `index.html`, `pax.js` | L'app du pax : séance, atlas du corps, progrès, données |
| `coach.html`, `coach.js`, `coach.css` | L'outil du coach : décisions du jour, fiches, programmes |
| `github.js` | Coffre du coach et boîtes des pax, rangés chiffrés sur GitHub |
| `boite.js` | Chiffrement, et relève de la boîte côté pax |
| `figure.js`, `corps.bin` | Le corps 3D : squelette, muscles, affichage |
| `poses.js` | Une animation par exercice |
| `anatomie.js` | Ce que fait chaque muscle, ses attaches, ce qu'on doit sentir |
| `moteur.js`, `smart.js`, `variants.js` | Règle de progression, programmes, cycles |
| `codec.js` | Liens courts WhatsApp. Les numéros d'exercices ne changent jamais de place, on ajoute à la fin |
| `noyau.js`, `demarre.js`, `sw.js` | Base commune, démarrage, hors connexion |

`tools/modele/corps.py` fabrique `corps.bin`. À relancer seulement pour changer le corps. Le corps vient du maillage de [MakeHuman](https://github.com/makehumancommunity/makehuman) (données sous licence CC0, domaine public). Le script le met au squelette de l'app, l'habille, puis place sur la peau les 22 muscles décrits dans `formes.py`.

Dans `figure.js`, les mains et les pieds posés ne glissent pas, et les gestes accélèrent et freinent en douceur. `tools/tests.js` vérifie qu'aucune articulation ne saute et que les mains tiennent la barre.

## Avant chaque publication

```
python3 -I tools/check.py
```

GitHub Actions l'exécute à chaque modification et **bloque la publication** s'il échoue. Il vérifie la sécurité des pages (CSP, appels réseau et adresses limités fichier par fichier, pas d'injection HTML), la liste hors connexion, l'absence de secret versionné, les workflows, et lance `tools/tests.js` : progression, liens, une animation correcte pour chaque exercice.

Après chaque modification de `docs/` :

1. Augmenter `VERSION` dans `docs/sw.js`, sinon les téléphones gardent l'ancienne version.
2. Lancer `python3 -I tools/check.py --empreintes`. Chaque téléphone vérifie ces empreintes et n'installe jamais une mise à jour à moitié.

## Ce que l'app ne laisse pas arriver

- Rien n'est noté « envoyé » tant que la personne n'a pas confirmé, au retour de WhatsApp. Chaque rapport reprend les 60 derniers jours : un message perdu est rattrapé par le suivant.
- Le bouton retour du téléphone ferme la feuille ouverte, puis remonte d'un écran.
- Deux fenêtres ouvertes (navigateur et icône) réunissent leurs données au lieu de s'écraser.
- Un vieux lien ne remplace pas un programme plus récent sans demander.
- Les deux questions de santé sont obligatoires avant le test, ou avant la première séance sans test.
- Un écran qui plante propose toujours une sortie et la récupération des données.

## Le coffre et l'envoi direct

À faire une fois par appareil, l'app guide pas à pas (Réglages, Coffre GitHub) :

1. Dépôt **privé** `nafuu-health-coffre` : les données du coach, chiffrées.
2. Dépôt **public** `nafuu-health-relais` : une boîte chiffrée par pax.
3. Un jeton *fine-grained* par appareil, droit *Contents: write*, limité à ces deux dépôts. **Jamais `nafuu-health`** : un jeton volé ne doit pas pouvoir modifier l'app.
4. Une phrase secrète, la même partout, notée hors du téléphone.

Le premier programme part par WhatsApp avec la clé de la boîte. Les suivants arrivent seuls. Les rapports des pax passent toujours par WhatsApp : ce sont eux qui décident d'envoyer leurs données.

## Réglages GitHub à activer (une fois)

1. **Pages** : Source *GitHub Actions*, cocher *Enforce HTTPS*.
2. **Ruleset** : Settings → Rules → Rulesets → Import → `.github/rulesets/main.json`.
3. **Sécurité** : *Private vulnerability reporting*, *Dependabot alerts*, *Dependabot security updates*, *Secret scanning*, *Push protection*.
4. **Actions** : *Require actions to be pinned to a full-length commit SHA*, permissions en lecture seule, approbation obligatoire pour les forks.

## Règles
- Ne jamais déposer ici de fichier de pax (programmes, rapports, sauvegardes), de jeton ni de phrase secrète.
- Aucune donnée, même chiffrée, dans ce dépôt : c'est le rôle du coffre et du relais.
