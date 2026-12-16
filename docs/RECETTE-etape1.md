# Étape 1 · Diagnostic de Marrakech et première boucle jouable

Mesures prises le 16/12/2026 dans un conteneur Linux, sans carte graphique : Chrome 
fait le rendu en logiciel (SwiftShader). Les images/s ci-dessous (10 à 11) mesurent ce conteneur, 
**pas** un téléphone ni un ordinateur. Les objectifs 60 i/s sur ordinateur et 30 i/s sur mobile 
**ne sont pas encore mesurés** : il faut les relever sur l’Android de Hakim.

## Ce qui a été fait

| Point du mandat | État | Où |
|---|---|---|
| Données réelles des 12 villes (+ Shibuya) | fait : Overture Maps 2026-11-18 (OpenStreetMap + détection auto), ±230 m | `tools/geo_extract.py`, `public/geo/*.json` |
| Scène de diagnostic : vue ortho nord en haut, contours, axes, origine, clic → x, z, lat, lon | fait | `public/diag.html` (`src/diag.js`) |
| Volumes d’étude importés avec GLTFLoader | fait (générés depuis les données ; sable = hauteur relevée, gris = estimée) | `tools/geo_glb.mjs`, `public/geo/*.glb` |
| Écarts et incertitudes documentés | fait | `Atlas.md`, panneau du diagnostic |
| Doublons, emprises incomplètes, voies de service, escaliers, tunnels/couverts, accès | contrôlés et comptés | `src/geo.js` (`geoToCity`) |
| Mode géographique activable avant l’ancien chargement | fait : plan embarqué d’abord, sinon OSM en direct, sinon ville générée (`opts.geo === false` le coupe) | `src/world.js` `enter()` |
| Sol piéton continu, collisions simplifiées | fait : grille 0,5 m, noyau de 1,6 m des voies publiques rendu praticable | `buildGeoGrid` |
| Départ et PNJ recalculés sur le plan, trajet ≥ 20 m, chaque habitant accessible | fait et vérifié dans les 13 lieux | `geoSpawn`, `geoPlaceNPCs`, `checkWalk`, `node tests/geo.mjs check` |
| Libération mémoire au changement de ville | fait (géométries, textures, avatars 3D) | `World.dispose()` |
| Capsule 0,32 m, pas fixe 1/60 s, accélération/freinage amortis | fait (rendu interpolé entre deux pas) | `updatePlayer`, `placePlayer` |
| Caméra 3,3 m, pivot poitrine, anti-obstacle par balayage de sphère | fait (rayon 0,25 m) | `updateCamera` |
| Marche vers la caméra, course diagonale, rotation tactile simultanée | fait | idem |
| Leïla (Marrakech) : « السلام، شنو بغيتي؟ », prix de deux oranges, répéter plus lentement | fait : personnage 3D (clignements, lèvres synchronisées, gestes), consigne exacte envoyée au modèle | `src/worlds.js` `w-ma-leila`, `makeNPC3D` |
| La voix s’arrête quand il reprend la parole | consigne ajoutée ; l’interruption audio existait déjà (Gemini Live) | `scenePrompt` |
| Raccrocher rend tout de suite commandes, caméra et position | fait | `endTalk()` |
| Sacoche à la hanche droite | corrigé (elle était à gauche) | `src/costume.js` `satchel()` |
| Cache : nouvelle version et nouvelles ressources | version auto à chaque build, `geo/` mis en cache avec empreinte | `src/sw.template.js`, `build.mjs` |

## Mesures (tests/geo.mjs)

- `check` : 13/13 lieux praticables. Ligne droite libre devant le départ : 40 m partout. Habitants à 6 à 27 m à pied.
- `play` (ordinateur 1280×800 et mobile 412×860 tactile, Marrakech) :
  - 8 s de marche (540 pas physiques) : 14,2 m, attendu 13 m à 1,65 m/s (accélération comprise).
  - Marche vers la caméra pendant 3 s : 5,9 m, rotation caméra 0,00 rad.
  - Saut répété contre un mur : jamais dans le bâtiment, capsule jamais en collision.
  - Leïla : bouton « Parler » → appel, ambiance baissée (0,08 micro ouvert, 0,35 quand elle parle).
  - Consigne envoyée au modèle : salut exact, répéter plus lentement et se taire quand il parle, tout est présent.
  - Raccrocher, 150 ms après : position et caméra identiques à l’avant-appel. Commandes : 1,75 m parcourus juste après.
  - Course diagonale : 2,2 m/s mesuré à l’instant du relevé (le personnage longeait un mur). À refaire en terrain dégagé.
- `cities` : 13 aller-retour enchaînés sans erreur, 2,4 à 6 s par lieu (personnages 3D compris), retour à l’accueil OK.
- Ancien test `tests/world.mjs mobile ma` : passe. `tests/e2e.mjs` échoue sur la visite guidée (antérieur : le test ne la ferme pas).

## Non exécuté / non validé

- Vraie voix Gemini Live (aucune clé ici) : salut, accent, rythme et interruption n’ont pas été **écoutés**. Il faut aussi l’avis de locuteurs natifs.
- Images/s sur un vrai téléphone et un vrai ordinateur, perte de réseau, micro refusé, portrait/paysage, carnet, mise à jour du cache sur l’appareil.
- Google Maps (bouton position, carte officielle synchronisée) : rien n’est branché, il faut une clé restreinte et la facturation. Aucune donnée Google n’est utilisée.
- Personnage Blender 1,78 m avec peau pondérée, IK des appuis, nouvelles animations (départ, arrêt, pivot, réception), façades détaillées, KTX2, LOD : étapes suivantes.
- Chargement par cellules autour du joueur : pas nécessaire à ±230 m (moins de 1 Mo par lieu), à faire pour de plus grandes zones.
- Mode texte complet et exercices **sans clé** : pas encore (sans clé, « Parler » ouvre toujours l’écran de clé).

## Lacune majeure des données (Marrakech)

Le cœur de la médina est mal couvert : seuls 118 segments de voies, 1 % de hauteurs relevées et 250 emprises 
détectées automatiquement. Entre les bâtiments cartographiés, il reste des vides qui sont en réalité 
construits : le jeu les laisse praticables, il ne les comble pas avec des bâtiments inventés. À décider : 
restreindre la marche à quelques mètres autour des voies cartographiées (plus fidèle, plus fermé) ou garder ces vides.
