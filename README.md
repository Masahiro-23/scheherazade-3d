# Scheherazade 3D : ta prof de langues en hologramme

Une vraie appli sur ton téléphone Android : une icône, le plein écran, et Scheherazade en hologramme 3D qui te parle en direct.

- **Adresse de l'appli :** https://masahiro-23.github.io/scheherazade-3d/
- **Prix :** gratuit (hébergement GitHub gratuit, conversation Google Gemini gratuite).

## 1. Installer l'appli (une seule fois, 3 minutes)

1. Sur ton téléphone, ouvre l'adresse ci-dessus dans **Chrome** (pas dans l'appli Claude).
2. La première fois, l'appli te demande une **clé Google** gratuite :
   - touche **Créer ma clé** : la page Google AI Studio s'ouvre (connecte-toi avec ton compte Gmail si besoin) ;
   - touche **Create API key** (Créer une clé API), puis **copie** la clé (elle commence par `AIza…`) ;
   - reviens dans l'appli et touche **Coller ma clé**. Le message « Parfait, c'est prêt ! » s'affiche.
3. Installe l'appli : touche l'icône **⬇** en haut à droite, puis **Installer**.
   Si l'icône n'apparaît pas : menu **⋮** de Chrome → **Ajouter à l'écran d'accueil** → **Installer**.
4. L'icône **Scheherazade** est maintenant sur ton écran d'accueil, comme une vraie appli.

## 2. Parler avec elle

1. Ouvre l'appli depuis son icône.
2. Touche le **bouton vert** pour l'appeler. La première fois, Chrome demande le micro : touche **Autoriser**.
3. Elle te dit bonjour. Ensuite, parle normalement : elle t'écoute et te répond en direct.
4. Tu peux **lui couper la parole** en parlant, ou en touchant son hologramme.
5. **Bouton rouge** : raccrocher.

Les autres boutons :

- **Clavier** (à gauche) : lui écrire au lieu de parler.
- **Micro** (à droite) : couper ton micro sans raccrocher.
- **Glisser le doigt** sur elle : la faire tourner en 3D.
- **Toucher deux fois** l'écran : passer du buste au corps entier.

## 3. Je suis dans la pièce (bouton 👁 en haut)

Le bouton en forme d’œil te met **à la première personne** : tu es debout dans la pièce, face à l’hologramme, et le décor s’étend tout autour de toi.

- **Sur PC** : bouge la souris vers la droite ou la gauche pour tourner la tête, glisse en cliquant pour te retourner plus loin, molette pour avancer ou reculer, flèches ou ZQSD pour te déplacer, double-clic (ou C) pour revenir face à lui.
- **Sur téléphone** : fais glisser ton doigt pour regarder autour de toi, pince pour avancer ou reculer, double-tape pour revenir face à lui. Dans Réglages > Décor, « Regarder en tournant le téléphone » utilise le gyroscope.
- Le personnage **te regarde** : les personnages 3D suivent ta position des yeux et de la tête et se tournent vers toi, tes images d’hologramme pivotent pour rester face à toi.
- Tes images sont des décors panoramiques : les 7 pays en grand format (Sidi Bou Saïd, riad, Paris, Londres, Bavière, Kyoto, Séville), **souk de Marrakech, bivouac dans le désert, boulangerie parisienne, Tokyo la nuit, izakaya, ryokan, piazza et trattoria italiennes, terrasse d’Alger, salon de thé chinois, cantina mexicaine, palais indien** et la **salle hologramme** (ta « salle d’origine » vue de l’intérieur).

## 4. Scènes immersives (bouton 🎭 Scènes en haut)

**Les 6 situations phares** sont en tête de liste : négocier au souk de Jemaa el-Fna, commander un ramen à Shibuya, acheter du pain à Paris, passer un entretien à Londres, prendre un café à Sidi Bou Saïd, se promener dans la Casbah d’Alger. Une fiche s’ouvre avant l’appel (histoire du niveau choisi, objectif, missions, mots utiles). Les missions marquées ⭐ suffisent pour réussir la situation. À la fin, un bilan écrit d’après ta conversation dit ce qui a marché, quoi travailler et comment mieux dire tes phrases. Leur contenu est dans `src/situations.js`.

Le personnage joue un rôle dans une vraie situation, et tu as 4 missions à accomplir en parlant. Elles se cochent toutes seules, avec un bilan étoilé à la fin. Le panneau des missions montre seulement la prochaine : touche-le pour voir toutes les missions et les mots utiles.

Le personnage prend **la pose du lieu**, avec des meubles en hologramme : assis en face de toi à une table (entretien, café), derrière un comptoir (hôtel, aéroport, souk, bar à tapas, boulangerie, izakaya), assis sur des coussins autour d’une table basse (ryokan, désert), ou debout pour te servir pendant que tu es assis (restaurants).

- **Voyage au Japon** : restaurant à Kyoto, demander son chemin à Tokyo, réserver un hôtel à Osaka.
- **Monde professionnel** : entretien d’embauche en anglais avec un recruteur, présenter un projet en réunion.
- **Voyage au Japon** (suite) : au comptoir d’un izakaya à Osaka.
- **Immersion au Maghreb** : négocier au souk de Marrakech, café à Tunis, marché d’Alger, déjeuner face à la mer à Alger, veillée dans le désert de Douz.
- **Voyages autour du monde** : aéroport de Londres, tapas à Séville, Biergarten de Munich, raviolis à Pékin, trattoria en Toscane (italien), cantina à Mexico, palais à Jaipur, boulangerie à Paris (français).

Pendant l’appel : **corrections en direct** (ce que tu as dit → la bonne phrase), **mots nouveaux** ajoutés à ton carnet, et des boutons d’aide (💡 Indice, 🐢 Lentement, 🔁 Répète, 🇫🇷 Explique). L’onglet **Progrès** montre ta série de jours, tes minutes, ton carnet, et propose de réviser avec le personnage.

## 4 bis. Balade en ville (bouton 🗺️ Balade en haut)

Tu te promènes à la troisième personne dans une **vraie rue** (bâtiments et rues tirés d’OpenStreetMap), dessinée comme un **animé japonais** : couleurs en aplats et contours noirs.

- **11 villes** : Kyoto (Gion), Marrakech (Jemaa el-Fna), Sidi Bou Saïd, Alger (Casbah), Paris (Montmartre), Londres (Covent Garden), Séville (Santa Cruz), Munich (Marienplatz), Pékin (Qianmen), Rome (Campo de’ Fiori), Dakar (Sandaga). La ville de ta langue s’ouvre en premier ; touche son nom en haut pour en changer.
- **Marcher, courir, sauter** : sur téléphone, pose ton pouce à gauche de l’écran (un joystick apparaît ; pousse-le à fond pour courir), glisse à droite pour tourner la caméra, pince pour zoomer, bouton ⤒ pour sauter et 🏃 pour rester en course. Sur ordinateur : ZQSD ou flèches, Maj pour courir, Espace pour sauter, souris pour regarder, molette pour zoomer. Le personnage prend de l’élan et freine doucement, passe de la marche à la course sans à-coup, et ses pas suivent exactement la distance parcourue (les pieds ne glissent pas).
- **Trois habitants** par ville (tes personnages, avec leur nom au-dessus de la tête). Quand tu t’approches de l’un d’eux, tu t’arrêtes, la caméra passe en plan rapproché sur son visage, l’ambiance baisse et la conversation démarre au micro, avec ses missions, sa bouche qui bouge, ses expressions (content, surpris, pensif), les corrections et les mots nouveaux dans ton carnet.
- **Raccrocher** te rend la marche ; il faut t’éloigner un peu avant qu’il te reparle.
- **Mission du jour ⭐** : chaque jour, un des trois habitants porte une étoile. Termine sa scène pour la réussir.
- Ton personnage : garçon ou fille (dans la fenêtre « Balade en ville »).
- La carte d’une ville est téléchargée une fois puis gardée sur le téléphone. Sans réseau, l’appli dessine un quartier imaginaire à la place.

## 5. Réglages (roue dentée en haut à droite)

Les réglages sont rangés en 7 onglets avec une icône, tous visibles sur deux lignes : 👤 Personnage, 👕 Tenue, 🏞️ Décor, ✨ Hologramme, 🎓 Cours, 📈 Progrès, 📱 Appli. Le personnage reste visible en haut pendant que tu choisis.

Au premier lancement, une page **« Comment ça marche »** explique les boutons en une minute. Tu peux la revoir dans Réglages > Appli.

- **Personnages** : 39 personnages en hologramme 3D. Filtre par pays avec les boutons du haut.
  - Contes : Scheherazade, Samir (barbu) et **Salim**, le prince au turban.
  - Pour chaque pays, un homme, une femme, un garçon et une fille :
    Tunisie (Hédi, Amira, Youssef, Ons), Maroc (Karim, Zineb, Ilyas, Salma), Algérie (Rachid, Lynda, Idir, Thiziri), Chine (Wei, Mei, Xiaolong, Lanlan), France (Louis, Camille, Hugo, Léa), Angleterre (Oliver, Charlotte, Harry, Lily), Allemagne (Lukas, Greta, Felix, Mia), Japon (**Yukito**, Sakura, Haruto, Hina), Espagne (Javier, Lucía, Pablo, Carmen).
  - Les enfants sont plus petits, parlent comme des enfants et ont leur propre voix.
  - **Tes images d'hologramme** : Salim, Lucía, Yukito, Sakura, Louis, Karim, Hédi, Javier, Amira, Camille, Oliver, Charlotte, Lukas, Greta et les enfants Youssef, Ons, Ilyas, Salma, Idir, Thiziri, Xiaolong et Lanlan sont affichés exactement comme tes images, mais vivants : ils clignent des yeux, bougent la bouche quand ils parlent, respirent, bougent la tête et scintillent. L'interrupteur « Version 3D » (onglet Tenue) remet leur version 3D si tu veux.
- **Tenue** : on ne te propose que ce que le personnage choisi peut vraiment porter.
  - Pour tes hologrammes : tes différentes images (Hédi, Louis, Yukito, Sakura, Javier et Karim en ont deux) et la couleur des vêtements. Pour lui mettre la tenue d'un autre pays, active « Version 3D » : il devient un modèle 3D.
  - Pour les personnages 3D : sa tenue de son pays, la tenue de prince des contes (garçons), ses habits de tous les jours, et un volet **« Tenues d'autres pays »** (chéchia, djellaba, caftan, béret, kimono, dirndl, flamenco…).
  - **Couleur des vêtements** : 11 couleurs qui teintent les vêtements sans toucher au visage, aux mains ni aux cheveux.
  - **Tenue et décor assortis à la langue** : changer de langue met le décor du pays (et la tenue pour un personnage 3D).
- **Décor** : « Salle d'origine » (la salle de ton image, telle quelle), paysages holographiques et restaurants, luminosité du décor, **vue à la première personne** (👁), gyroscope et cadrage.
- **Hologramme** : curseurs **Intensité des couleurs**, **Contraste**, **Luminosité** et **Lueur et scintillement** (bouton pour revenir aux réglages d'origine), couleur de la lueur, effet hologramme, déplacements.
- **Cours** : langue (anglais, espagnol, italien, allemand, japonais, chinois mandarin, arabe littéraire, darija marocaine, darija algérienne, tunisien, français), type de séance (dont **coach de prononciation**), bouton **▶ Écouter cette voix**, réglage **Synchro bouche et voix** (utile avec un casque Bluetooth), niveau A1 à C2, type de séance, ton prénom, voix (30 voix Google), coupure de parole, temps de réflexion.
- **Appli** : « Comment ça marche », installer, changer la clé Google, effacer la mémoire des leçons.

Au début de chaque appel, le personnage te fait un signe de la main.

## 6. Un avatar qui te ressemble

L'appli accepte n'importe quel personnage 3D au format **.vrm** ou **.glb** (Réglages → Importer mon personnage).

- **MetaPerson Creator** (metaperson.avatarsdk.com) : crée un avatar réaliste à partir d'un selfie. Le premier avatar et son export sont gratuits. Exporte en **GLB**.
- **VRoid Studio** (gratuit, sur ordinateur) : crée un personnage style manga, avec barbe, coiffure et vêtements au choix. Exporte en **VRM**.

## 7. Si quelque chose ne marche pas

| Problème | Solution |
|---|---|
| « Micro refusé » | Dans Chrome : touche le cadenas à gauche de l'adresse → Autorisations → Micro → Autoriser. Pour l'appli installée : appui long sur l'icône → Infos sur l'appli → Autorisations → Micro. |
| Elle se coupe toute seule en parlant | L'écho du haut-parleur est filtré, mais il peut en rester si le son est très fort. Baisse le volume, mets des écouteurs, ou désactive « Je peux lui couper la parole » dans les réglages. |
| Elle répond avant que j'aie fini | Réglages → Temps de réflexion → Long (« Automatique » suit ton niveau : 1 s en A1, 0,5 s en C2). |
| « Limite gratuite atteinte » | La limite gratuite de Google est atteinte pour l'instant. Attends quelques minutes. |
| « Ta clé Google n'est pas valide » | Réglages → Changer ma clé Google, et recolle la clé. |
| Pas de son | Monte le volume **média** du téléphone (pas la sonnerie). |

## Bon à savoir

- La clé Google reste uniquement sur ton téléphone.
- Avec l'offre gratuite de Google, tes conversations peuvent servir à améliorer les produits Google. Évite d'y dire des choses très personnelles.
- Les personnages 3D sont construits à partir de deux modèles : « VRM1 Constraint Twist Sample » © pixiv Inc. (filles et femmes) et « Seed-san » © VirtualCast, Inc. (garçons et hommes), sous licence VRM Public License 1.0. Les tenues, chapeaux et bijoux sont fabriqués par l'appli.
- En japonais, les sous-titres s'affichent en écriture japonaise ; le personnage donne le sens en français des mots nouveaux.

## Pour les développeurs

- `npm install` puis `npm run build` (le code est dans `src/`, le site prêt à publier dans `public/`).
- Technologies : three.js et three-vrm (3D), Gemini Live API par WebSocket (voix en temps réel), AudioWorklet (micro 16 kHz, voix 24 kHz), PWA avec service worker.
- `tests/mock.mjs` simule le serveur Gemini Live et `tests/e2e.mjs` joue un appel complet dans Chrome.

### Rues animées, héros voyageur et ville Google (facultative)
- Étals de fruits, terrasses de café avec clients, passants et voitures/taxis viennent des données gratuites OpenStreetMap (boutiques, cafés, routes).
- Mini-carte ronde en haut à gauche (touche-la pour changer de ville), bouton « Parler » près d'un habitant (touche E au clavier), boutons Sauter et Courir.
- Lieux : Tokyo Shibuya, Marrakech Souk, Paris Tour Eiffel (seulement des quartiers choisis, pas de recherche libre).
- Ville Google 3D : facultative. Il faut une clé Google Maps avec « Map Tiles API » activée et un compte de facturation Google (1 000 visites gratuites par mois, puis environ 6 $ les 1 000). Sans clé, ou si Google refuse, la balade reprend la carte OpenStreetMap.
