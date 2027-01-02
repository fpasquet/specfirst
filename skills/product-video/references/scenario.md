# Écrire un scénario

`scenario.json` décrit toute la vidéo. Le schéma est dans `schemas/video.schema.json` du dépôt specfirst ; `render.mjs --check` refuse une clé inconnue, un écran absent ou une durée dépassée.

## 1. En-tête

```json
{
  "title": "Orbe · les demandes",
  "scope": "demandes",
  "format": "9:16",
  "maxDuration": 30,
  "theme": { "preset": "night" },
  "scenes": []
}
```

| Clé | Rôle |
|---|---|
| `title` | nom de la vidéo (obligatoire) ; n'apparaît pas à l'image |
| `scope` | `product`, ou l'identifiant d'une fonctionnalité : pour mémoire |
| `format` | `16:9` (1920 × 1080), `9:16` (1080 × 1920), `1:1` (1080 × 1080), `4:5` (1080 × 1350) |
| `maxDuration` | durée maximale en secondes : le contrôle échoue au-delà |
| `fps` | 30 par défaut ; 24, 25, 50 ou 60 |
| `progress` | `true` : barre de progression en bas, utile au-delà de 45 s |
| `logo` | logo de la scène de fin (SVG ou PNG à fond transparent) ; sinon un monogramme de la première lettre |
| `audio` | `{ "file": "images/musique.mp3", "volume": 0.6 }` : bouclée, avec un fondu au début et à la fin |

Les chemins partent du dossier du scénario.

## 2. Textes

- `*mot*` met en couleur d'accent, `\n` va à la ligne. Un seul passage accentué par titre : celui à retenir.
- Un titre tient en 8 mots, un texte d'appui en une phrase. Le titre se réduit tout seul s'il déborde, mais un titre réduit est un titre trop long.

## 3. Scènes

Clés communes : `type`, `duration` (secondes ; sinon calculée), `tone` (`dark` ou `light` : alterner donne du rythme à une vidéo longue).

| Type | Montre | Clés |
|---|---|---|
| `hook` | deux à cinq mots-chocs en plans très courts, sur un écran estompé | `lines` : `[{ "text", "screen" }]` |
| `title` | le nom ou la promesse, avec un écran incliné ou une image | `title`, `kicker`, `text`, `screen`, `device`, `image` |
| `cards` | un constat (`scattered` : cartes posées en désordre) ou des bénéfices (`grid`) | `title`, `items` : `[{ "title", "text", "tag" }]` (6 au plus), `layout`, `kicker`, `text` |
| `screen` | un écran en situation, et ce qu'on y fait | `title`, `screen`, `device`, `steps`, `backdrop`, `kicker`, `text` |
| `duo` | deux écrans côte à côte : deux rôles, deux appareils, avant et après | `title`, `left` et `right` : `{ "screen", "device", "label" }` |
| `gallery` | plusieurs écrans d'un coup : éventail de téléphones, défilé d'écrans larges | `title`, `screens` (5 au plus), `device` |
| `end` | logo, promesse, appel à l'action | `title`, `text`, `cta`, `details` (lignes : date, adresse), `image` |

- `screen` cite un état des specs : `e2`, ou `demandes/e2` quand plusieurs fonctionnalités ont le même identifiant.
- `device` : `mobile`, `tablet` ou `desktop`. Par défaut, le téléphone dans une vidéo verticale, l'écran large ailleurs ; l'autre si la maquette n'existe pas.
- `backdrop` : derrière un téléphone, le même état en écran large, estompé ; `false` le retire.
- `image` : une illustration fournie par la personne (PNG ou SVG à fond transparent), qui flotte doucement.

## 4. Étapes d'une scène `screen`

```json
"steps": [
  { "focus": "Note interne", "caption": "Le client ne voit jamais une note interne." },
  { "tap": "Résoudre", "to": "e1" },
  { "reset": true }
]
```

| Clé | Effet |
|---|---|
| `focus` | la caméra s'approche de la cible, l'entoure et assombrit le reste |
| `tap` | même mouvement, puis un doigt appuie dessus ; avec `to`, l'écran suivant arrive |
| `to` | état atteint par le clic : reprendre un lien du parcours cliquable (`links` de `screens.mjs`) |
| `reset` | la caméra recule et montre tout l'écran |
| `caption` | légende sous le titre pendant l'étape |
| `hold` | secondes d'arrêt sur la cible, au lieu du temps calculé |

Les étapes qui suivent un `to` visent le nouvel écran.

**Cible** : un texte visible de l'écran ou un nom accessible. Il désigne le bouton, la ligne ou la carte qui le porte ; à égalité, le plus petit. Quand le texte ne suffit pas (un bloc entier, un second bouton du même nom), un sélecteur dans la maquette : `css:ol`, `css:[data-goto=e2]`. Une cible introuvable arrête le rendu. Vérifier sur la planche que la bonne zone est entourée.

## 5. Durées

Sans `duration`, une scène dure le temps de lire son texte (cinq mots par seconde, plus 0,4 s pour le trouver) et de jouer ses étapes : environ 0,8 s par ligne d'accroche, 3 à 4 s pour un titre, 3 à 4 s pour un écran avec une étape, 2 à 3 s de plus par étape légendée. Les scènes se fondent l'une dans l'autre, sans image vide entre elles. Une valeur imposée plus courte donne une alerte.

## 6. Thème

Le thème part des tokens des specs (`<projet>/ui/tokens.css`) : couleurs, police des titres, police du texte.

| `preset` | Rendu | Décor |
|---|---|---|
| `night` (défaut) | fond très sombre teinté de la couleur de marque | `halo` |
| `light` | fond clair des specs | `halo` |
| `bold` | fond à la couleur de marque | `shapes` |
| `space` | nuit profonde, étoiles et planète | `stars` |

- `decor` : `halo`, `stars`, `grid`, `shapes` ou `none`, avec n'importe quel `preset`.
- `colors` : `background`, `glow`, `ink`, `muted`, `accent` remplacent celles du ton principal.
- `highlight` : couleur du cadre et du doigt sur les écrans (défaut : la couleur de marque). Un jaune se voit mieux sur une interface très colorée.
- `display`, `sans` : familles de police ; `fonts` : feuille de style qui les charge (Google Fonts).

**Un univers demandé librement** (« Noël », « rétro années 80 », « nature ») se compose avec ces clés : deux ou trois couleurs, un décor, une police de titre, et les images que la personne fournit. Les écrans gardent l'identité du produit. Exemple, rétro :

```json
"theme": {
  "preset": "night", "decor": "grid", "highlight": "#ffd166",
  "colors": { "background": "#1a0b2e", "glow": "#ff2e88", "accent": "#ffd166" },
  "display": "Space Grotesk", "fonts": "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&display=swap"
}
```

`render.mjs` signale un texte trop peu contrasté (4,5:1, 3:1 pour l'accent) et une police qui ne s'est pas chargée.
