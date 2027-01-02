---
name: product-video
description: >-
  Crée une vidéo de présentation d'un produit à partir de ses specs maquettées (projet du skill
  ui-specs) : vidéo marketing, teaser ou démo animée de tout le produit ou d'une seule fonctionnalité,
  en MP4, au format large, vertical ou carré. Pose d'abord les questions utiles : périmètre, public et
  message, thème, durée maximale, lieu de diffusion (mobile ou grand
  écran, donc portrait ou paysage), appel à l'action. Écrit un scénario (accroche, écrans en
  situation avec zooms, surbrillances et clics, bénéfices, carton de fin), le fait valider sur une
  planche d'images, puis rend la vidéo avec les écrans des specs, leurs couleurs et leurs polices.
  Utiliser dès que la personne parle de vidéo de présentation, vidéo marketing ou promotionnelle,
  teaser, trailer, motion design, démo filmée, vidéo pour LinkedIn, une story ou un salon à propos d'un
  produit spécifié ou maquetté, ou demande de changer la durée, le thème ou le format d'une telle
  vidéo, même sans prononcer le mot « vidéo marketing ».
license: MIT
compatibility: Node.js 18+, Chrome ou Chromium, et ffmpeg avec libx264 pour le fichier MP4
metadata:
  author: fpasquet
  version: "0.2.0"
---

# Vidéo de présentation d'un produit, à partir de ses specs

Ce skill tire des specs d'un produit une courte vidéo qui donne envie de l'essayer : 20 à 60 secondes, sans voix, lisible sans le son. Les écrans montrés sont les **maquettes des specs**, capturées à neuf à chaque rendu : rien n'est redessiné, et une maquette qui change se retrouve dans la vidéo suivante.

Une vidéo est un **scénario** (`scenario.json`), une suite de scènes que `render.mjs` contrôle, met en images et encode. L'agent écrit le scénario ; il n'écrit ni animation ni page HTML.

Documents, libellés et échanges sont en français, et la vidéo dans la langue de son public. Le code (scripts, options, clés du scénario) est en anglais.

`<skill>` désigne le dossier de ce skill : les scripts se lancent avec `node <skill>/scripts/…` depuis la racine du dépôt. `<projet>` désigne le dossier des livrables (`specs` dans une application, la racine d'un dépôt de specs, `orbe` dans un dépôt partagé). Une vidéo va dans `<projet>/video/<vidéo>/`, avec un nom court en minuscules (`presentation`, `demandes`).

## Économiser le contexte (à lire en premier)

1. **`<projet>/video/VIDEO.md` est la mémoire des vidéos.** En reprise, la lire en premier, puis le seul scénario concerné. La créer depuis `templates/video.md` et la garder sous 80 lignes.
2. **Lire le brief, pas les maquettes.** `ui/CONTEXTE.md`, `ui/sources/brief.mdx` et les règles des fonctionnalités montrées suffisent pour le message. Pour les écrans, `screens.mjs` donne les états, les liens et les textes visibles.
3. **Contrôler avant de rendre.** `--check` ne coûte rien, `--stills` prend quelques secondes, le rendu complet une à trois minutes : ne lancer ce dernier qu'une fois la planche validée.
4. **Regarder la planche, pas chaque image.** `<vidéo>-planche.png` montre un moment clé par étape. N'ouvrir une image de `stills/` que si un détail est en cause.

| Tâche | À lire |
|---|---|
| Écrire ou modifier un scénario : scènes, étapes, cibles, thème | `references/scenario.md` |
| Choisir la trame, écrire les textes, régler le rythme | `references/montage.md` |

## Fichiers produits

```text
<projet>/video/
├── VIDEO.md                  mémoire : réponses du cadrage, vidéos, décisions
└── <vidéo>/
    ├── scenario.json         la source de la vidéo
    ├── images/               logo, illustrations, musique fournis par la personne (facultatif)
    └── out/                  se reconstruit, non versionné
        ├── <vidéo>.mp4       le livrable ; <vidéo>-9x16.mp4 pour un autre format
        ├── <vidéo>.html      la même vidéo, lisible dans un navigateur depuis ce dossier
        └── <vidéo>-planche.png, stills/, shots/
```

Versionner `VIDEO.md`, les scénarios et `images/` ; ajouter `video/*/out/` au `.gitignore` (avec le préfixe du projet).

## Ressources du skill

| Fichier | Rôle |
|---|---|
| `scripts/screens.mjs` | Écrans des specs qu'une vidéo peut montrer : états, formats, statut, liens, boutons et textes visibles |
| `scripts/render.mjs` | Contrôle (`--check`), planche (`--stills`), puis vidéo MP4 ; `--format` pour un autre format |
| `templates/scenario.json`, `templates/video.md` | Scénario de départ, mémoire des vidéos |
| `references/scenario.md` | Clés du scénario, types de scènes, étapes, cibles, thèmes, durées |
| `references/montage.md` | Trames par durée, écriture, rythme, formats, grille de relecture de la planche |

Certains scripts sont partagés avec d'autres skills de specfirst et portent en tête « Copie de shared/… » : ne pas les modifier ici.

## Étape 0 · Cadrer

1. **Reprise ?** Si `VIDEO.md` existe, le lire et reprendre à l'étape utile. « Plus court », « en vertical », « avec le thème clair » : modifier le scénario existant, pas en écrire un autre.
2. **Specs présentes ?** Il faut un projet `ui-specs` et son site construit (`<projet>/ui/site/`) ; sinon, le construire (`build.mjs` du skill `ui-specs`). Sans specs maquettées, le dire et proposer `ui-specs` : ce skill n'invente pas d'écrans.
3. **Regarder ce qu'il y a à montrer** avant de poser les questions, pour proposer de vraies options :

   ```bash
   node <skill>/scripts/screens.mjs <projet>/ui/site --list
   ```

4. **Poser les questions en un seul message**, avec des options recommandées (outil de questions interactives s'il existe). Ne pas redemander ce que la demande ou `VIDEO.md` donne déjà :

   | Question | Options | Par défaut |
   |---|---|---|
   | **Périmètre** | tout le produit, ou une fonctionnalité (citer celles de `screens.mjs`) | tout le produit ; la fonctionnalité s'il n'y en a qu'une ou si elle est nommée |
   | **Public et message** | qui regarde, et la seule chose à retenir | l'objectif principal du brief |
   | **Durée maximale** | 20, 30, 45 ou 60 s | 45 s pour le produit, 30 s pour une fonctionnalité |
   | **Diffusion** | sera-t-elle publiée, et où ? Regardée surtout **sur mobile** (stories, Reels, Shorts, TikTok), dans un **fil d'actualité** (LinkedIn, Instagram), **sur grand écran** (site, YouTube, réunion, salon), ou **les deux** | grand écran ; mobile si la demande cite un réseau social |
   | **Thème** | identité du produit en sombre, en clair ou en couleur vive ; ou un univers libre (espace, fêtes, rétro, sobre…) | identité du produit, sombre |
   | **Fin** | appel à l'action, adresse, date, contact | le nom du produit et sa promesse |
   | **Fichiers** | logo, illustrations, musique | aucun : monogramme, décor dessiné, sans son |

   **Le format se déduit de la diffusion** (`references/montage.md` §4) : portrait 9:16 sur mobile, 4:5 dans un fil, paysage 16:9 sur grand écran. L'annoncer avec sa raison, sans poser une seconde question. Pour « les deux », écrire un scénario par orientation : les écrans montrés, leurs cibles et la trame changent, pas seulement le cadre. Un format exigé par la personne l'emporte.

   Si la personne préfère ne pas répondre, prendre les valeurs par défaut, les écrire dans `VIDEO.md` comme hypothèses et avancer : la planche les montrera.

## Étape 1 · Écrire le scénario

1. Lire `references/montage.md` §1 et choisir la trame qui tient dans la durée.
2. Relever les écrans et leurs cibles :

   ```bash
   node <skill>/scripts/screens.mjs <projet>/ui/site --feature demandes                  # téléphone
   node <skill>/scripts/screens.mjs <projet>/ui/site --feature demandes --size desktop   # écran large
   ```

3. Partir de `templates/scenario.json` et écrire `<projet>/video/<vidéo>/scenario.json` (`references/scenario.md`).
4. Contrôler jusqu'à ce qu'il n'y ait plus d'erreur, et comprendre chaque alerte :

   ```bash
   node <skill>/scripts/render.mjs <projet>/video/<vidéo>/scenario.json --check
   ```

La **durée maximale est une limite, pas un objectif**. Au-delà, le script refuse : retirer une scène ou raccourcir un texte, plutôt que de forcer `duration` sous le temps de lecture.

### Ce qu'une vidéo a le droit de dire

- **Tout vient des specs.** Une promesse reprend un objectif, une règle ou un écran. Ni chiffre, ni client, ni témoignage, ni récompense qui n'y figure pas ou que la personne n'a pas fourni.
- **Un objectif n'est pas un résultat** : « Première réponse en moins de 4 h » est un objectif du brief tant que personne ne l'a mesuré.
- **Les maquettes montrent le produit tel qu'il est spécifié.** Si un écran montré n'est pas livré (statut `todo`, `doing`, `change` ou `gap` dans `screens.mjs`), le signaler à la personne avant le rendu, et proposer « bientôt » à la fin si la vidéo est publique.
- **Données** : les maquettes contiennent des données fictives. Vérifier qu'aucun vrai client n'y figure.
- **Images et musique** : seulement des fichiers fournis par la personne, ou dont elle a les droits. Ne pas en télécharger de sa propre initiative.

## Étape 2 · Faire valider la planche

```bash
node <skill>/scripts/render.mjs <projet>/video/<vidéo>/scenario.json --stills
```

Regarder `<vidéo>-planche.png` avec la grille de `references/montage.md` §5, corriger, puis la montrer à la personne avec la liste des scènes, leur durée et le total. C'est le moment de changer un texte, un écran ou le thème : tout coûte moins ici qu'après le rendu. Si elle a demandé le résultat sans étape intermédiaire, continuer.

## Étape 3 · Rendre

```bash
node <skill>/scripts/render.mjs <projet>/video/<vidéo>/scenario.json                  # MP4
node <skill>/scripts/render.mjs <projet>/video/<vidéo>/scenario.json --format 9:16    # le même scénario, en vertical
```

Un autre format change l'écran montré par défaut (téléphone en vertical, écran large ailleurs) : une cible absente de ce format arrête le rendu. Lui donner son propre scénario quand il diffère de plus d'une étape.

**Sans ffmpeg** : livrer la planche et le dossier `out/` (`<vidéo>.html` se lit dans un navigateur), et dire ce qui manque. **Dans un conteneur** : `CHROME_ARGS=--no-sandbox`.

## Étape 4 · Livrer

- Donner le chemin du MP4, sa durée, son format et son poids, et l'envoyer si l'outil le permet. Dire que la vidéo est muette quand elle l'est.
- Signaler ce qui a été décidé à la place de la personne (message, appel à l'action) et les écrans montrés qui ne sont pas encore livrés.
- Mettre à jour `VIDEO.md` : réponses du cadrage, vidéos et dates, décisions.
- Ne publier nulle part sans demande explicite.

Quand les specs changent, relancer `render.mjs` : si un texte visé a disparu, il donne l'étape à corriger.
