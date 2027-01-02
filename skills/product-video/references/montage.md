# Monter une vidéo courte

## 1. Trames

Choisir selon la durée, puis retirer plutôt qu'ajouter.

| Durée | Trame | Écrans |
|---|---|---|
| 15 à 20 s | `hook` → `screen` → `end` | 1 |
| 30 s (une fonctionnalité) | `hook` → `title` → `screen` × 2 ou 3 → `end` | 2 ou 3 |
| 45 s (un produit) | `title` → `cards` (constat) → `screen` × 2 → `cards` (bénéfices) → `end` | 2 ou 3 |
| 60 s (un produit, plusieurs fonctionnalités) | la même, avec `duo` ou `gallery` avant les bénéfices | 3 à 5 |

- **Teaser** (réseaux sociaux, annonce) : commencer par `hook`. La personne décide de rester dans les deux premières secondes.
- **Présentation** (site, réunion, salon) : commencer par `title`, puis le problème. Le public est déjà là, il veut comprendre.

Pour **tout le produit**, suivre un seul fil de bout en bout (l'exemple suivi dans `CONTEXTE.md`) au lieu d'énumérer les fonctionnalités. Pour **une fonctionnalité**, suivre son parcours cliquable : chaque `screen` est une étape, et chaque `tap` un lien de ce parcours.

## 2. Écrire

- **Une idée par scène.** Le titre dit ce que la personne y gagne, l'écran le prouve.
- **Parler du lecteur, pas du logiciel** : « La plus urgente d'abord », pas « Module de gestion des priorités ».
- **Des mots de l'interface** : le vocabulaire des specs, celui que l'on retrouvera dans le produit.
- **Le constat vient du brief** (Contexte), les bénéfices de ses objectifs et des règles.
- **Ni superlatif ni jargon** : « révolutionnaire », « solution innovante », « booster » n'apprennent rien.
- Typographie française : guillemets « », espace insécable avant `:`, `?`, `!`. Dans le JSON, écrire une vraie espace insécable, sinon le signe peut passer seul à la ligne.

## 3. Rythme

- Une scène dure 2,5 à 5 s, 8 au plus avec deux étapes. Deux scènes `screen` de suite : changer de ton, d'écran ou d'appareil.
- Deux étapes par écran au plus. Au-delà, c'est une démonstration : couper en deux scènes.
- L'accroche bat à une ligne par 0,8 s, et la dernière porte l'accent. Ne pas descendre sous 0,5 s par ligne : au-delà de trois éclairs par seconde, l'image est dangereuse pour les personnes photosensibles.
- Garder la fin 3,5 s ou plus : c'est elle que l'on capture.

## 4. Formats

Le lieu où la vidéo sera vue décide du format, des écrans et de la trame :

| Vue surtout | Format | Écrans | Trame |
|---|---|---|---|
| sur mobile, en plein écran (stories, Reels, Shorts, TikTok) | `9:16` | maquettes mobiles | `hook` d'abord, 15 à 30 s |
| sur mobile, dans un fil (LinkedIn, Instagram) | `4:5`, ou `1:1` | maquettes mobiles | `hook` d'abord, 30 s au plus |
| sur grand écran (site, YouTube, réunion, salon) | `16:9` | maquettes larges | `title` d'abord, 30 à 60 s |
| les deux | un scénario `9:16` et un `16:9` | chacun les siens | la version mobile plus courte |

- **Sans maquette mobile** (application de bureau) : en portrait, viser des zones étroites de l'écran large avec `focus`, ou préférer `1:1`.
- **Publiée** : vérifier les écrans pas encore livrés, les données visibles, les droits des images et de la musique, et finir sur une adresse ou une action. En interne, la fin peut rester le nom du produit.

- **9:16** : maquettes mobiles. Un écran large y est illisible hors d'un zoom serré. Les applications posent leurs boutons sur le bas et la droite : rien d'important sous les trois quarts de la hauteur.
- **16:9** : texte à gauche, écran à droite. Maquettes larges ; le téléphone pour un usage vraiment mobile.
- **1:1 et 4:5** : pour un fil d'actualité, lus en petit et sans le son. Titres de 6 mots.

## 5. Relire la planche

1. **Sans le son et en petit** : lit-on chaque titre sur la vignette ?
2. **Le fil** : en lisant seulement les titres, comprend-on le produit ?
3. **La cible** : chaque cadre entoure-t-il la bonne zone, entière ?
4. **Les bords** : un texte coupé, collé à un écran ou à un bord ? (`render.mjs` signale ceux qui sortent du cadre, pas ceux qui se touchent.)
5. **L'exactitude** : chaque phrase se retrouve-t-elle dans les specs ? L'écran montre-t-il ce que dit le titre ?
6. **La fin** : sait-on quoi faire, et où ?
