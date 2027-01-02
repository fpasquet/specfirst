# product-video

Skill pour agents IA (Claude Code, Cursor, Codex…) qui **crée une courte vidéo de présentation d'un produit à partir de ses specs** : tout le produit ou une seule fonctionnalité, avec les vrais écrans des maquettes, les couleurs et les polices du projet.

## Ce que fait ce skill

1. **Pose les questions utiles**, en une fois : périmètre (produit ou fonctionnalité), public et message, durée maximale, lieu de diffusion (surtout sur mobile, dans un fil ou sur grand écran, ce qui décide du portrait ou du paysage), thème, appel à l'action, logo et musique. Chaque question a une réponse recommandée.
2. **Écrit un scénario** à partir du brief et des règles des specs : accroche, constat, écrans en situation avec zooms, surbrillances et clics, bénéfices, carton de fin. Rien n'est affirmé qui ne soit dans les specs.
3. **Contrôle le scénario** : durée totale sous la limite, temps de lecture de chaque texte, écrans et zones visés qui existent, contrastes.
4. **Montre une planche** d'images clés à valider avant le rendu.
5. **Rend la vidéo** en MP4, en 16:9, 9:16, 1:1 ou 4:5, et en page HTML à lire dans un navigateur.

Les écrans sont recapturés à chaque rendu : quand les specs changent, la vidéo suit. Le thème part de l'identité du produit (sombre, clair, couleur vive, espace), ou d'un univers décrit librement.

La vidéo n'a pas de voix, et n'a de musique que si vous en fournissez une. Les maquettes viennent du skill [`ui-specs`](../ui-specs/README.md) : sans specs maquettées, il n'y a rien à filmer.

## Exemples de demandes

- « Fais une vidéo de présentation d'Orbe pour notre site, 45 secondes maximum. »
- « Je veux un teaser vertical de la fonctionnalité Demandes pour LinkedIn, ambiance espace. »
- « Raccourcis la vidéo à 30 secondes et passe-la en thème clair. »
- « Les maquettes ont changé : refais la vidéo du produit. »

## Installation

```bash
npx skills add fpasquet/specfirst --skill product-video
```

Les scripts demandent Node.js 18+, sans dépendance, et Chrome ou Chromium. Le fichier MP4 demande aussi `ffmpeg` (avec libx264) ; sans lui, la planche et la page HTML restent disponibles. Le rendu de 30 secondes de vidéo prend une à deux minutes. Usage des scripts : [Scripts](https://specfirst.pages.dev/docs/reference/scripts#product-video).
