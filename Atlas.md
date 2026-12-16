# Atlas des lieux de la Balade

Généré par `node tools/atlas.mjs` à partir de `public/geo/<id>.json` (extrait par `tools/geo_extract.py`).

- **Source :** Overture Maps 2026-11-18.0, qui reprend OpenStreetMap (bâtiments, voies) et complète les zones peu cartographiées avec des emprises détectées automatiquement sur images satellite (Microsoft ML Buildings, Google Open Buildings — jeu de données ouvert, pas Google Maps —, et pour Pékin un jeu de recherche, doi:10.5281/zenodo.8174931), plus des lieux nommés (Meta/Microsoft, licence CDLA). Attribution obligatoire : « © OpenStreetMap contributors · Overture Maps Foundation ».
- **Cadre :** mètres, X est, Y haut, Z sud. x = (lon − lon0) × 111319,49 × cos(lat0), z = (lat0 − lat) × 111319,49. Données coupées à ±230 m par axe.
- **Ce qui est relevé :** les emprises au sol, les voies et leur classe, les lieux nommés. **Ce qui ne l’est pas :** la plupart des hauteurs (estimées pour le rendu, colonne « hauteur estimée »), la forme des toits, le relief (tout est à plat), les escaliers en volume, les passages couverts.
- **Google Maps :** consultation seulement. Ses bâtiments, rues, tuiles 3D et photos ne sont pas extraits (conditions d’utilisation). Rien dans ces fichiers ne vient de Google.
- **Rien n’est inventé :** les étals et terrasses du jeu sont posés devant des lieux nommés des données. Les habitants (PNJ) sont des personnages de fiction, pas des commerçants réels.

| # | id | Lieu | lat0, lon0 | bâtiments (OSM / détection auto) | hauteur relevée | voies | lieux nommés | marche vérifiée |
|---|---|---|---|---|---|---|---|---|
| 01 | `jp` | Kyoto · Gion | 35.00335, 135.77505 | 1319 (1299 / 20) | 1 % | 171 | 1228 | oui |
| 02 | `shibuya` | Tokyo · Shibuya | 35.6595, 139.7004 | 377 (375 / 2) | 72 % | 531 | 2363 | oui |
| 03 | `eiffel` | Paris · Tour Eiffel | 48.8552, 2.2951 | 183 (178 / 10) | 64 % | 259 | 250 | oui |
| 04 | `ma` | Marrakech · Souk | 31.6274, -7.9882 | 801 (551 / 250) | 1 % | 118 | 192 | oui |
| 05 | `tn` | Sidi Bou Saïd | 36.87085, 10.34715 | 333 (219 / 114) | 20 % | 78 | 39 | oui |
| 06 | `dz` | Alger · la Casbah | 36.7853, 3.0612 | 723 (701 / 22) | 0 % | 366 | 83 | oui |
| 07 | `fr` | Paris · Montmartre | 48.8865, 2.3408 | 517 (515 / 27) | 68 % | 439 | 459 | oui |
| 08 | `gb` | Londres · Covent Garden | 51.5117, -0.1233 | 412 (412 / 22) | 61 % | 343 | 6985 | oui |
| 09 | `es` | Séville · Santa Cruz | 37.386, -5.9924 | 512 (512 / 0) | 28 % | 123 | 654 | oui |
| 10 | `de` | Munich · Marienplatz | 48.1373, 11.5754 | 264 (260 / 15) | 74 % | 397 | 1559 | oui |
| 11 | `cn` | Pékin · rue Qianmen | 39.8953, 116.3983 | 852 (150 / 702) | 0 % | 43 | 10 | oui |
| 12 | `it` | Rome · Campo de’ Fiori | 41.8956, 12.4722 | 394 (381 / 43) | 24 % | 165 | 1057 | oui |
| 13 | `sn` | Dakar · marché Sandaga | 14.6708, -17.4358 | 397 (16 / 381) | 2 % | 96 | 180 | oui |

## 01 · 🇯🇵 Kyoto · Gion (`jp`)

- Fichiers : `Geo/jp.json` (données), `Modeles/jp.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=jp`.
- Langue : ja. Habitants : Yukito (Demander son chemin à Gion) · Sakura (Restaurant à Kyoto) · Haruto (Le porte-bonheur de Haruto).
- Voies : service 30, footway 60, residential 31, secondary 6, path 21, steps 2, pedestrian 3, primary 5, tertiary 4, unclassified 9.
- Marche (capsule 0,32 m) : départ (-3,0), ligne droite devant 40 m, zone atteignable 31811 m², habitants à 16.2 m, 15.2 m, 17 m à pied.
- Lacunes : hauteurs presque toutes estimées (1 % relevées) ; 8 emprise(s) traversée(s) par une voie publique : a0ab924b → non rendu, 4db60ede → non rendu, 54210533 → non rendu, baa2cab2 → non rendu, e3b20ca4 → non rendu, 12ffab55 → non rendu, 46cf41a1 → non rendu, 6a23adb4 → gardé, passage fermé ; 9 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 103 bâtiments coupés par la limite des 230 m.

## 02 · 🇯🇵 Tokyo · Shibuya (`shibuya`)

- Fichiers : `Geo/shibuya.json` (données), `Modeles/shibuya.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=shibuya`.
- Langue : ja. Habitants : Haruto (Le porte-bonheur de Haruto) · Sakura (Restaurant à Kyoto) · Yukito (Demander son chemin à Gion).
- Voies : motorway 2, pedestrian 15, tertiary 39, footway 259, trunk 6, steps 80, unclassified 47, primary 7, service 16, path 11, residential 12.
- Marche (capsule 0,32 m) : départ (0,0), ligne droite devant 40 m, zone atteignable 39457 m², habitants à 15.4 m, 15.7 m, 15.5 m à pied.
- Lacunes : 2 doublons d’emprise écartés ; 19 emprise(s) traversée(s) par une voie publique : MIYASHITA PARK → gardé, passage fermé, 渋谷 → gardé, passage fermé, Ishi-usubiki Nihachi Soba Sobashiki Shib → gardé, passage fermé, 渋谷マークシティEAST → gardé, passage fermé, 渋谷ストリーム → gardé, passage fermé, 渋谷フクラス → gardé, passage fermé, 4bde4bdb → gardé, passage fermé, 渋谷駅新南口 → gardé, passage fermé, 3c3460b5 → non rendu, 20239ca2 → gardé, passage fermé, しぶにしデッキ → gardé, passage fermé, f27eb8ab → gardé, passage fermé, a8633229 → gardé, passage fermé, af265372 → gardé, passage fermé, 5b6bfe3f → gardé, passage fermé, 5b78aaa2 → gardé, passage fermé, d2ccd83d → gardé, passage fermé, 3f3febaa → non rendu, 902f4dee → gardé, passage fermé ; 206 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 62 bâtiments coupés par la limite des 230 m.

## 03 · 🇫🇷 Paris · Tour Eiffel (`eiffel`)

- Fichiers : `Geo/eiffel.json` (données), `Modeles/eiffel.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=eiffel`.
- Langue : fr. Habitants : Léa (Les dessins de Léa) · Camille (À la boulangerie à Paris) · Louis (Se repérer à Montmartre).
- Voies : footway 165, residential 50, service 7, secondary 10, pedestrian 22, unknown 3, steps 2.
- Marche (capsule 0,32 m) : départ (-10,11.1), ligne droite devant 40 m, zone atteignable 46270 m², habitants à 16.1 m, 18.3 m, 15.3 m à pied.
- Lacunes : 2 emprise(s) traversée(s) par une voie publique : b5244c67 → non rendu, db517aa3 → non rendu ; 17 bâtiments coupés par la limite des 230 m.

## 04 · 🇲🇦 Marrakech · Souk (`ma`)

- Fichiers : `Geo/ma.json` (données), `Modeles/ma.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=ma`.
- Langue : ma. Habitants : Leïla (Les oranges de Leïla) · Karim (Négocier au souk de Marrakech) · Zineb (Un thé à la menthe sur Jemaa el-Fna) · Ilyas (Le jus d’orange d’Ilyas).
- Voies : service 39, pedestrian 46, residential 8, living_street 11, footway 13, steps 1.
- Marche (capsule 0,32 m) : départ (1.5,0), ligne droite devant 40 m, zone atteignable 40977 m², habitants à 15.9 m, 8.2 m, 15.4 m, 15.6 m à pied.
- Lacunes : hauteurs presque toutes estimées (1 % relevées) ; 250 emprises détectées automatiquement (Microsoft ML Buildings), moins fiables que les relevés OSM ; 6 doublons d’emprise écartés ; 5 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 75 bâtiments coupés par la limite des 230 m.

## 05 · 🇹🇳 Sidi Bou Saïd (`tn`)

- Fichiers : `Geo/tn.json` (données), `Modeles/tn.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=tn`.
- Langue : tn. Habitants : Amira (Soirée sur une terrasse à Sidi Bou Saïd) · Hédi (Au café à Tunis) · Youssef (Les bambalouni de Youssef).
- Voies : tertiary 1, path 1, residential 28, service 12, pedestrian 22, unknown 1, footway 6, steps 7.
- Marche (capsule 0,32 m) : départ (3,5.2), ligne droite devant 40 m, zone atteignable 51497 m², habitants à 15.2 m, 15.7 m, 15.2 m à pied.
- Lacunes : 114 emprises détectées automatiquement (Microsoft ML Buildings, Google Open Buildings), moins fiables que les relevés OSM ; réseau de voies peu cartographié (78 segments) : des ruelles réelles peuvent manquer ; peu de commerces nommés (39) ; 1 doublons d’emprise écartés ; 3 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 29 bâtiments coupés par la limite des 230 m.

## 06 · 🇩🇿 Alger · la Casbah (`dz`)

- Fichiers : `Geo/dz.json` (données), `Modeles/dz.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=dz`.
- Langue : dz. Habitants : Rachid (Au marché d’Alger) · Lynda (Café dans la Casbah d’Alger) · Idir (Le match d’Idir).
- Voies : pedestrian 20, footway 190, service 35, steps 49, residential 39, tertiary 10, living_street 1, trunk 2, primary 18.
- Marche (capsule 0,32 m) : départ (0,0), ligne droite devant 40 m, zone atteignable 33759 m², habitants à 15 m, 15.3 m, 18.9 m à pied.
- Lacunes : hauteurs presque toutes estimées (0 % relevées) ; 49 doublons d’emprise écartés ; 39 emprise(s) traversée(s) par une voie publique : 8a2b1662 → non rendu, 893ea906 → gardé, passage fermé, d06a3db8 → non rendu, d2b5824e → non rendu, 7511a77d → non rendu, de87b40b → non rendu, b7908bb9 → non rendu, e8ec2deb → non rendu, e0c00867 → non rendu, 3a877f9f → non rendu, cc1ff5db → non rendu, c5f1f518 → non rendu, 4d575dd8 → non rendu, e374f643 → non rendu, 998b55c5 → non rendu, 9f5e3f5c → non rendu, d9e8b249 → non rendu, 52892277 → non rendu, b45a0a26 → non rendu, c8f7175c → non rendu, 632d95cc → non rendu, 2fb311f3 → non rendu, 4a054fa8 → non rendu, 5513731d → non rendu, 7f8f9ffb → non rendu, a1ca2917 → non rendu, edd78c55 → non rendu, 0e8eb05d → non rendu, c972746f → non rendu, 75be6634 → non rendu, 0555ee29 → non rendu, d2395d89 → non rendu, 21a00885 → non rendu, 8645655c → non rendu, 3026ecce → non rendu, dbaf74b5 → non rendu, 1454b4b1 → non rendu, 0a8fc729 → non rendu, b88482db → non rendu ; 23 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 63 bâtiments coupés par la limite des 230 m.

## 07 · 🇫🇷 Paris · Montmartre (`fr`)

- Fichiers : `Geo/fr.json` (données), `Modeles/fr.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=fr`.
- Langue : fr. Habitants : Louis (Se repérer à Montmartre) · Camille (À la boulangerie à Paris) · Léa (Les dessins de Léa).
- Voies : footway 270, residential 29, living_street 5, steps 89, pedestrian 37, service 6.
- Marche (capsule 0,32 m) : départ (10.5,0), ligne droite devant 40 m, zone atteignable 39638 m², habitants à 18.9 m, 15.9 m, 15.7 m à pied.
- Lacunes : 9 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 64 bâtiments coupés par la limite des 230 m.

## 08 · 🇬🇧 Londres · Covent Garden (`gb`)

- Fichiers : `Geo/gb.json` (données), `Modeles/gb.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=gb`.
- Langue : en. Habitants : Oliver (Trouver le métro à Covent Garden) · Charlotte (Un café à emporter à Londres) · Harry (Harry a perdu son chien).
- Voies : footway 221, residential 11, primary 8, service 11, unclassified 30, pedestrian 33, tertiary 2, steps 20, secondary 3.
- Marche (capsule 0,32 m) : départ (-1.5,-2.6), ligne droite devant 40 m, zone atteignable 23567 m², habitants à 15.9 m, 22.3 m, 21.5 m à pied.
- Lacunes : 5 doublons d’emprise écartés ; 87 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 71 bâtiments coupés par la limite des 230 m.

## 09 · 🇪🇸 Séville · Santa Cruz (`es`)

- Fichiers : `Geo/es.json` (données), `Modeles/es.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=es`.
- Langue : es. Habitants : Javier (Tapas à Séville) · Lucía (Vers la cathédrale de Séville) · Carmen (Le spectacle de Carmen).
- Voies : living_street 28, pedestrian 42, residential 2, cycleway 1, footway 39, steps 3, service 1, unknown 1.
- Marche (capsule 0,32 m) : départ (-3.8,-6.5), ligne droite devant 40 m, zone atteignable 23276 m², habitants à 10.2 m, 6 m, 15.9 m à pied.
- Lacunes : 2 doublons d’emprise écartés ; 1 emprise(s) traversée(s) par une voie publique : 85ed7372 → non rendu ; 18 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 79 bâtiments coupés par la limite des 230 m.

## 10 · 🇩🇪 Munich · Marienplatz (`de`)

- Fichiers : `Geo/de.json` (données), `Modeles/de.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=de`.
- Langue : de. Habitants : Lukas (Au Biergarten de Munich) · Greta (Sur la Marienplatz) · Felix (Le bretzel de Felix).
- Voies : pedestrian 93, steps 65, residential 25, footway 195, service 10, path 2, unknown 1.
- Marche (capsule 0,32 m) : départ (1.5,0), ligne droite devant 40 m, zone atteignable 26474 m², habitants à 15.7 m, 15.5 m, 20.1 m à pied.
- Lacunes : 7 emprise(s) traversée(s) par une voie publique : Neues Rathaus → gardé, passage fermé, Galeria → gardé, passage fermé, a52fb8aa → gardé, passage fermé, af2143d5 → gardé, passage fermé, b5e93c4f → gardé, passage fermé, Zweite Stammstrecke München → gardé, passage fermé, ed1d4152 → gardé, passage fermé ; 204 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 46 bâtiments coupés par la limite des 230 m.

## 11 · 🇨🇳 Pékin · rue Qianmen (`cn`)

- Fichiers : `Geo/cn.json` (données), `Modeles/cn.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=cn`.
- Langue : zh. Habitants : Mei (Raviolis à Pékin) · Wei (Vers la Cité interdite) · Lanlan (La fête des lanternes avec Lanlan).
- Voies : tertiary 4, service 33, footway 6.
- Marche (capsule 0,32 m) : départ (7.5,0), ligne droite devant 40 m, zone atteignable 50922 m², habitants à 15.5 m, 16.4 m, 16 m à pied.
- Lacunes : hauteurs presque toutes estimées (0 % relevées) ; 702 emprises détectées automatiquement (doi:10.5281/zenodo.8174931), moins fiables que les relevés OSM ; réseau de voies peu cartographié (43 segments) : des ruelles réelles peuvent manquer ; peu de commerces nommés (10) ; 3 emprise(s) traversée(s) par une voie publique : e7397b8f → non rendu, 7bc7090d → non rendu, a064d258 → non rendu ; 7 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 82 bâtiments coupés par la limite des 230 m.

## 12 · 🇮🇹 Rome · Campo de’ Fiori (`it`)

- Fichiers : `Geo/it.json` (données), `Modeles/it.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=it`.
- Langue : it. Habitants : Lucía (Un caffè au comptoir à Rome) · Louis (Au marché de Campo de’ Fiori) · Mia (La gelateria de Mia).
- Voies : tertiary 17, residential 34, footway 37, pedestrian 25, service 40, unknown 2, steps 3, primary 1, path 1.
- Marche (capsule 0,32 m) : départ (-9,15.6), ligne droite devant 40 m, zone atteignable 18925 m², habitants à 15.2 m, 18.8 m, 15.9 m à pied.
- Lacunes : 3 doublons d’emprise écartés ; 3 emprise(s) traversée(s) par une voie publique : 7dfcdf32 → gardé, passage fermé, 1208a6f8 → non rendu, a07df812 → non rendu ; 13 voie(s) en tunnel, couverte(s), intérieure(s) ou interdite(s), non praticables dans la rue 2,5D ; 63 bâtiments coupés par la limite des 230 m.

## 13 · 🇸🇳 Dakar · marché Sandaga (`sn`)

- Fichiers : `Geo/sn.json` (données), `Modeles/sn.glb` (volumes d’étude : sable = hauteur relevée, gris = estimée), diagnostic : `diag.html?id=sn`.
- Langue : fr. Habitants : Aminata (Au marché Sandaga à Dakar) · Moussa (Le thiéboudiène chez Moussa) · Malik (Match de foot avec Malik).
- Voies : service 4, tertiary 8, primary 21, residential 63.
- Marche (capsule 0,32 m) : départ (0,0), ligne droite devant 40 m, zone atteignable 45194 m², habitants à 16 m, 26.7 m, 15.5 m à pied.
- Lacunes : hauteurs presque toutes estimées (2 % relevées) ; 381 emprises détectées automatiquement (Google Open Buildings, Microsoft ML Buildings), moins fiables que les relevés OSM ; réseau de voies peu cartographié (96 segments) : des ruelles réelles peuvent manquer ; 63 bâtiments coupés par la limite des 230 m.

## Rôles des habitants

Les rôles, missions et mots utiles sont dans `src/worlds.js` (scènes `w-*`) et `src/scenarios.js`. Leïla (Marrakech) est la scène de référence de la boucle jouable : salut imposé « السلام، شنو بغيتي؟ », prix de deux oranges, demande de répétition lente.

