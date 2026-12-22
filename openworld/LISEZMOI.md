# Shérazade 3D · Open-World

Jeu d'exploration linguistique en 3e personne dans de vrais quartiers (Marrakech · Souk, Paris · Tour Eiffel,
Tokyo · Shibuya), rendu « animé japonais », habitants qui parlent darija, français ou japonais.
Vite + Three.js, pensé pour 60 FPS sur Galaxy S24 Ultra.

En ligne (après déploiement) : https://masahiro-23.github.io/scheherazade-3d/openworld/
(`#paris` ou `#tokyo` à la fin de l'adresse pour démarrer ailleurs, `?diag` pour l'écran de diagnostic)

## Lancer sur ton ordinateur

```bash
cd openworld
npm install && npm run dev      # puis ouvre l'adresse affichée (aussi sur ton téléphone, même Wi-Fi)
npm run build                   # met le jeu dans ../public/openworld (servi par GitHub Pages)
```

## Arborescence

```
openworld/
  index.html                  HUD : mini-carte ronde, ville, joystick, Parler / Sauter / Courir, dialogue, réglages
  .env.example                VITE_GEMINI_KEY, VITE_GOOGLE_MAPS_KEY (facultatif, sinon ⚙️ dans le jeu)
  public/
    models/                   TES modèles : hero.glb ou hero.vrm, npc_marrakech(.glb|.vrm), npc_marrakech_2, npc_paris…
    animations/               TES animations Mixamo : idle, walk, run, jump, talking (.glb ou .fbx, « In Place »)
                              + mixamo-library.glb (repos / marche / course fournis, voir plus bas)
    props/                    facultatif : spice_stall, cafe_table, lantern, japanese_taxi, car, pedestrian (.glb)
    geo/                      carte libre des 3 quartiers (OpenStreetMap / Overture Maps)
    draco/                    décodeur des tuiles Google
  src/
    main.js                   boucle, chargement d'une ville, sélecteur, réglages, carnet, diagnostic
    config.js                 villes (GPS, langue, ambiance, PNJ, missions), niveaux A1–C2, clés
    assets/assetManifest.js   tous les chemins + vérification (écran 🩺)
    world/GoogleMaps3D.js     Google Photorealistic 3D Tiles + Places API (New)
    world/OpenMap.js          carte libre gratuite (vrais bâtiments et rues), utilisée sans clé Google
    world/StreetLife.js       décors devant les commerces + passants / véhicules en InstancedMesh
    shaders/AnimePipeline.js  cel-shading 4 paliers, ombres bleu-violet / lumières dorées, contours indigo, bloom à Tokyo
    player/Character.js       chargement .glb/.vrm, reciblage Mixamo -> VRM, blend tree, mesure anti-patinage
    player/Locomotion.js      joystick, inertie, saut, pieds au sol (raycast), caméra 3e personne anti-murs
    npc/DialogueAgent.js      PNJ qui se promènent, plan rapproché, micro -> Gemini -> voix, missions, carnet
    ui/Hud.js                 joystick, boutons, clavier, mini-carte
```

## Mode Tokyo 3D en anglais (Daimon)

`#daimon` à la fin de l'adresse, ou « 🗼 Tokyo · Daimon (anglais) » dans le sélecteur. Un vrai carrefour de Tokyo :
l'avenue Daimon-dōri (Minato), entre la station Daimon et la grande porte rouge du Daimon de Zōjō-ji, avec la
tour de Tokyo au bout de l'avenue. Tout le monde y parle anglais, comme au quotidien.

- **Azur**, le voyageur à la sacoche, est le héros joué par l'élève. **Shérazade** l'attend au départ et l'aide en anglais simple.
- Cinq habitants, chacun avec sa mission : Haruto aux distributeurs de boissons, Aiko au konbini « Konbini 24 »,
  Kenji dans son restaurant de ramen, Emma la touriste perdue au carrefour (lui expliquer le chemin vers la tour),
  Takeshi le photographe près de la porte (parler de soi et de sa ville).
- Sans clé Gemini : dialogues préparés pour chaque mission (avec prononciation et traduction). Avec la clé : vraie conversation vocale.
- Carte : 647 vrais bâtiments, rues, konbini, restaurants et distributeurs d'OpenStreetMap, refaite avec
  `node tools/osm_geo.mjs daimon 35.6569 139.7537 230 "Tokyo · Daimon"`. Les marques (FamilyMart, 7-Eleven…) sont
  remplacées par des noms inventés. La tour de Tokyo et la porte du Daimon sont modélisées dans `src/world/Landmarks.js`.

## Tes personnages (3D animés)

Par défaut, tout le monde est en 3D avec de vraies animations (marche, course, attente capturées en
mocap, vitesse des pieds calée sur le déplacement) : les deux modèles animés de l'appli (Samir et
Shérazade) habillés d'après tes 23 planches, avec le système de costumes de l'appli (`../src/costume.js`) :
couleurs des vêtements, djellabas et robes, foulards, sacoches, chaussures, turbans, chéchia, chapeau
tyrolien, couleur de peau et de cheveux, taille (les enfants sont plus petits). Les tenues sont dans
`src/player/looks.js`. ⚙️ > Les personnages > « En dessin » remet tes planches en cartes 2,5D.

Tes planches sont dans `public/characters/<id>-front|side|back|face.webp`, découpées sans fond ; le visage
s'affiche dans le panneau de dialogue. Un `models/npc_<id>.glb|.vrm` (ex. `npc_tarik.glb`) ou
`models/hero.glb|.vrm` remplace automatiquement le personnage par ton propre modèle 3D.

Villes et habitants (Shérazade, la guide, est dans chaque ville et parle français) :
Marrakech (Brahim, Tarik, Zineb, Rayan) · Paris (Manon, Lucas) · Tokyo (Kenji, Yuki, Emma en anglais) ·
Sidi Bou Saïd (Fatima, Amm Habib, Yasmine) · Alger (Farid, Amira, Lalla Khadija) · Dakar (Souleymane, Moussa) ·
Munich (Lukas, Dieter) · Londres (Beatrice, Chloe en anglais américain).

## Ce qui marche sans rien fournir

- **Carte** : sans clé Google Maps, la carte libre (vraies empreintes de bâtiments et vraies rues du quartier,
  gratuites). Ce n'est pas photoréaliste : façades unies, pas de tour Eiffel modélisée.
- **Héros** : sans `hero.glb`, le VRM « Samir » de l'appli, animé par de vrais mouvements capturés
  (repos, marche, course au format Mixamo, tirés des exemples officiels de three.js) reciblés automatiquement.
  Le saut est procédural. La vitesse de chaque animation est mesurée sur le pied d'appui au chargement, et
  `timeScale` suit la vitesse réelle : les pieds ne glissent pas.
- **Habitants** : 3 par ville, devant de vrais commerces, avec les VRM Samir / Shérazade en attendant tes modèles.
- **Dialogues** : sans clé Gemini, quelques répliques écrites ; avec la clé (gratuite, la même que l'appli),
  vraie conversation adaptée à ton niveau, mission du quotidien, mots nouveaux dans le carnet 📒.

## Pour le rendu de tes images

1. **Google Maps 3D photoréaliste** : clé avec *Map Tiles API* et *Places API (New)*. Google exige un
   compte de facturation sur le projet Cloud (la partie gratuite couvre un usage perso, mais la carte bancaire
   est obligatoire). Mets la clé dans ⚙️ ou dans `.env`, et restreins-la à `https://masahiro-23.github.io/*`.
2. **Ton voyageur** : `public/models/hero.glb` (Tripo3D / Meshy depuis ta fiche) ou `hero.vrm` (VRoid Studio).
   N'importe quelle taille : il est remis à 1,72 m. Il doit regarder vers l'avant (+Z, l'export par défaut).
3. **Ses animations** : sur Mixamo, importe `hero.glb`, Auto-Rigger, puis télécharge Idle, Walking, Running,
   Jumping (« In Place » coché, format FBX) et renomme-les `idle.fbx`, `walk.fbx`, `run.fbx`, `jump.fbx`
   dans `public/animations/`. Mixamo ne donne que du FBX : le jeu lit le FBX directement.
4. **Habitants** : `npc_marrakech.glb`, `npc_marrakech_2.glb`… (ou `.vrm`) dans `public/models/`.

L'écran 🩺 (⚙️ > Diagnostic) dit ce qui est trouvé, ce qui manque et ce qui le remplace.
Jamais de cube : un fichier manquant est remplacé par un autre vrai modèle ou n'est pas affiché.

## Réglages mobiles

- Pixel ratio max 1,5 sur téléphone, pas d'anti-crénelage SMAA, ombre 1024 px qui suit le joueur.
- Tuiles Google : `errorTarget = 8`, cache `lruCache.maxSize = 400` (et 280 Mo max) sur téléphone.
  `maxDepth = 14` n'est **pas** appliqué : chez Google, le détail au niveau de la rue est bien plus profond
  que 14, la ville serait floue. Une seule ville en mémoire, tout est libéré au changement.

## Les conversations

- Comme au téléphone : tu peux couper la parole à l'habitant, il s'arrête et te répond. L'écho du haut-parleur est filtré (`src/barge.js`).
- Le carnet, les corrections et la mission se remplissent pendant qu'il parle, sans deuxième requête. La traduction n'est demandée à Google que si tu touches « Traduire ».
- Chaque habitant a sa voix et sa façon de parler : `src/npc/casting.js`. Le jeu d'acteur commun à l'appli et au jeu : `../src/acting.js`.
- Si la voix de Google n'est pas disponible, le jeu le dit et continue par écrit, avec un bouton « Réessayer la voix ». Il n'utilise jamais la voix de synthèse du téléphone.
- Essais : `node tests/barge.mjs`, puis `node tests/mock-talk.mjs` et `node tests/talk.mjs app|jeu|jeu-quota|jeu-sans-cle`.
