# Journal des versions

## 0.2.0 · 02/01/2027

- Le cadrage demande où la vidéo sera publiée et regardée (surtout sur mobile, dans un fil, sur grand écran ou les deux) ; le format, les écrans et la trame en découlent.

## 0.1.1 · 02/01/2027

- Une capture que Chrome laisse sans réponse est reprise, au lieu de figer le rendu.
- Rythme plus vif : une scène s'efface pendant que la suivante entre, sans fond vide entre les deux ; entrées, zooms et temps de lecture raccourcis. Une vidéo sans `duration` imposée dure 20 à 25 % de moins.

## 0.1.0 · 02/01/2027

- Première version : vidéo de présentation d'un produit ou d'une fonctionnalité, tirée des maquettes des specs. Questions de cadrage (périmètre, public, durée maximale, format, thème, fin), scénario en JSON (accroche, titre, cartes, écran avec zooms et clics, duo, galerie, fin), planche d'images clés à valider, puis MP4 en 16:9, 9:16, 1:1 ou 4:5.
- `screens.mjs` liste les écrans des specs et les textes qu'une étape peut viser ; `render.mjs` contrôle le scénario (durée, temps de lecture, écrans, contrastes) et rend la vidéo.
