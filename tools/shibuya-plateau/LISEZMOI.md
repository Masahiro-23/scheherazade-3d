# Shibuya réel · PLATEAU + OSM (jeu WebGL2 en un fichier)

En ligne : https://masahiro-23.github.io/scheherazade-3d/openworld/shibuya/

- `plateau.mjs` : convertit les maquettes 3D Tiles PLATEAU (MLIT, CC BY 4.0) en un GLB par case de 600 m
  (`node plateau.mjs "<tileset Shibuya>,<tileset Shinjuku>" plateau -1:1 -7:1 1024 bldg`, Node 22 avec `NODE_USE_ENV_PROXY=1` derrière un proxy).
  Chaque GLB contient positions locales, normales, UV, TEXCOORD_1 = (hash du bâtiment, hauteur) et l'emprise au sol (grille 2 m) ; un `.json` voisin ne contient que l'emprise.
- `make.py [tiles/]` : construit le HTML à partir de la V2 + `src/geo-core.js`, `src/geo-ui.js`, `src/plateau-gl.js` et `assets/facades.jpg` (atlas de façades peintes).
- Le jeu charge `tiles/i_j.geojson` (OSM : rues, collisions, piétons) puis `plateau/bldg_i_j.glb`. Les volumes OSM couverts par PLATEAU sont retirés ; les autres sont peints avec les mêmes façades.
- Planches de Hakim (décembre 2026) :
  - `src/cars.js` + `assets/taxi.json` : taxi modélisé d'après sa planche 4 vues (coque par silhouettes, peinture projetée), variantes bleu nuit, jaune, vert, blanc ; unité de texture 7.
  - `src/landmarks.js` : tour de Tokyo dans sa vraie direction (plein est), à 2,4 km au lieu de 4 pour garder sa taille sur la planche ; dessinée après le ciel avec sa propre profondeur.
  - `src/geo-core.js` : passerelles piétonnes (tablier, garde-corps, escaliers) à partir des voies `bridge=yes`, barrières vertes aux passages piétons, trottoirs en brique avec bande podotactile, poteaux jamais sur la chaussée, circulation lissée.
  - `src/hud.js` : boussole ronde vitrée, Parler (F), Courir (Maj), Sauter (Espace) ; carnet de Tokyo (C) : 4 cartes de la version Carnet rattachées à de vrais lieux (carrefour de Shibuya, Ichiran, passerelle de Meiji-dōri, gare), guidage à pied par `route()` sur le graphe piéton. `assets/carnet.jpg` = ses cartes postales.
  - Départ par défaut `P1` : Meiji-dōri face à la passerelle, regard vers le nord (cadrage de la planche « passage piéton principal »).
- Tests : `node tests/simulated.test.mjs <html>`, `node tests/real.test.mjs <tiles> <html>`, `node tests/extension.test.mjs <tiles> <html>`, `node tests/browser.test.mjs <dossier du site>`.

Crédits : 3D都市モデル（Project PLATEAU）国土交通省 · CC BY 4.0 ; © OpenStreetMap contributors · ODbL.


## Carrefour de la planche en 3D (`?lieu=carrefour`)

Le carrefour de l'image de référence est une vraie scène 3D où l'on marche : chaussée, trottoirs, passages piétons, îlots, passerelle et escaliers, poteaux, panneaux et barrières sont placés en mètres d'après l'image, et texturés avec l'image elle-même projetée depuis sa caméra (voyageur, voitures, passants et poteaux effacés puis refaits en 3D). Caméra de la planche : 1,52 m de haut, 5,8 m derrière le voyageur, focale ≈ 46°. Les taxis roulent à gauche et s'arrêtent devant le voyageur, les passants (Quaternius, CC0) font des allers-retours, le sol mouillé reflète voitures, passants et voyageur. Les faces que l'image ne montre pas (bouts de rue, arrière des immeubles) reprennent l'atlas de façades au crépuscule. Chaîne de fabrication : `carrefour/LISEZMOI.md`. Test : `tests/browser.test.mjs` (« carrefour de la planche en 3D »).
