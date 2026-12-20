# Shibuya réel · PLATEAU + OSM (jeu WebGL2 en un fichier)

En ligne : https://masahiro-23.github.io/scheherazade-3d/openworld/shibuya/

- `plateau.mjs` : convertit les maquettes 3D Tiles PLATEAU (MLIT, CC BY 4.0) en un GLB par case de 600 m
  (`node plateau.mjs "<tileset Shibuya>,<tileset Shinjuku>" plateau -1:1 -7:1 1024 bldg`, Node 22 avec `NODE_USE_ENV_PROXY=1` derrière un proxy).
  Chaque GLB contient positions locales, normales, UV, TEXCOORD_1 = (hash du bâtiment, hauteur) et l'emprise au sol (grille 2 m) ; un `.json` voisin ne contient que l'emprise.
- `make.py [tiles/]` : construit le HTML à partir de la V2 + `src/geo-core.js`, `src/geo-ui.js`, `src/plateau-gl.js` et `assets/facades.jpg` (atlas de façades peintes).
- Le jeu charge `tiles/i_j.geojson` (OSM : rues, collisions, piétons) puis `plateau/bldg_i_j.glb`. Les volumes OSM couverts par PLATEAU sont retirés ; les autres sont peints avec les mêmes façades.
- Tests : `node tests/simulated.test.mjs <html>`, `node tests/real.test.mjs <tiles> <html>`, `node tests/extension.test.mjs <tiles> <html>`, `node tests/browser.test.mjs <dossier du site>`.

Crédits : 3D都市モデル（Project PLATEAU）国土交通省 · CC BY 4.0 ; © OpenStreetMap contributors · ODbL.
