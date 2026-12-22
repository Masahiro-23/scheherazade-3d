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
- **Le petit drapeau sous son nom** (ex. « 🇬🇧 Anglais · 💬 Classique ») : change la langue ou la façon de parler en un toucher, même pendant l'appel. La conversation continue sans recommencer.

Deux façons de parler :

- **💬 Discussion classique** : il ne parle que la langue choisie, comme un ami natif. Si tu ne comprends pas, il redit plus simplement, toujours dans la langue. Tu peux quand même lui demander « réponds-moi en français » ou « parle-moi en darija ».
- **🎓 Mode prof** : il te corrige et, si l'option **« Traduire en français les mots importants »** est activée, il donne le sens en français d'un ou deux mots clés (« a bakery, une boulangerie »).

**Il se souvient de toi** : raccroche et rappelle, il reprend la discussion là où vous en étiez (« Ah, te revoilà ! »). Chaque personnage a sa propre mémoire. Pour les longues histoires, l'appli écrit un petit résumé des anciens appels. Tout reste sur ton téléphone. Réglages > Cours > Mémoire pour l'activer, la couper ou faire oublier un personnage.

## 3. Je suis dans la pièce (bouton 👁 en haut)

Le bouton en forme d’œil te met **à la première personne** : tu es debout dans la pièce, face à l’hologramme, et le décor s’étend tout autour de toi.

- **Sur PC** : bouge la souris vers la droite ou la gauche pour tourner la tête, glisse en cliquant pour te retourner plus loin, molette pour avancer ou reculer, flèches ou ZQSD pour te déplacer, double-clic (ou C) pour revenir face à lui.
- **Sur téléphone** : fais glisser ton doigt pour regarder autour de toi, pince pour avancer ou reculer, double-tape pour revenir face à lui. Dans Réglages > Décor, « Regarder en tournant le téléphone » utilise le gyroscope.
- Le personnage **te regarde** : les personnages 3D suivent ta position des yeux et de la tête et se tournent vers toi, tes images d’hologramme pivotent pour rester face à toi.
- Tes images sont des décors panoramiques : les 7 pays en grand format (Sidi Bou Saïd, riad, Paris, Londres, Bavière, Kyoto, Séville), **souk de Marrakech, bivouac dans le désert, boulangerie parisienne, Tokyo la nuit, izakaya, ryokan, piazza et trattoria italiennes, terrasse d’Alger, salon de thé chinois, cantina mexicaine, palais indien** et la **salle hologramme** (ta « salle d’origine » vue de l’intérieur).

## 4. Scènes immersives (bouton 🎭 Scènes en haut)

**Les 6 situations phares** sont en tête de liste : négocier au souk de Jemaa el-Fna, commander un ramen à Shibuya, acheter du pain à Paris, passer un entretien à Londres, prendre un café à Sidi Bou Saïd, se promener dans la Casbah d’Alger. Une fiche s’ouvre avant l’appel (histoire du niveau choisi, objectif, missions, mots utiles). Les missions marquées ⭐ suffisent pour réussir la situation. À la fin, un bilan écrit d’après ta conversation dit ce qui a marché, quoi travailler et comment mieux dire tes phrases. Leur contenu est dans `src/situations.js`.

Le personnage joue un rôle dans une vraie situation, et tu as des missions à accomplir en parlant. **Leur nombre dépend de ton niveau** (choisi en haut de la liste des scènes) : A1 = 4 missions courtes et lentes, A2 = 5, B1 = 8 avec une scène en deux parties, B2 = 10 avec un imprévu, C1 = 12 avec deux rebondissements et un débat, C2 = 15 à vitesse native. Plus le niveau monte, plus la discussion est longue : le personnage ne termine jamais la scène avant que toutes les missions soient faites. Elles se cochent toutes seules, avec un bilan étoilé à la fin. Le panneau des missions montre seulement la prochaine : touche-le pour voir toutes les missions et les mots utiles.

Le personnage prend **la pose du lieu**, avec de **vrais meubles** (bois, plateau en laiton ciselé, verres à thé, tasses, nappe), opaques et éclairés comme le décor : assis en face de toi à une table (entretien, café), derrière un comptoir (hôtel, aéroport, souk, bar à tapas, boulangerie, izakaya), assis sur des coussins autour d’une table basse (ryokan, désert), ou debout pour te servir pendant que tu es assis (restaurants).

- **Voyage au Japon** : restaurant à Kyoto, demander son chemin à Tokyo, réserver un hôtel à Osaka.
- **Monde professionnel** : entretien d’embauche en anglais avec un recruteur, présenter un projet en réunion.
- **Voyage au Japon** (suite) : au comptoir d’un izakaya à Osaka.
- **Immersion au Maghreb** : négocier au souk de Marrakech, café à Tunis, marché d’Alger, déjeuner face à la mer à Alger, veillée dans le désert de Douz.
- **Voyages autour du monde** : aéroport de Londres, tapas à Séville, Biergarten de Munich, raviolis à Pékin, cantina à Mexico, palais à Jaipur, boulangerie à Paris (français).
- **Vie quotidienne à l’étranger** : arrivée à l’hôtel, chez le médecin, marché couvert de Barcelone, valise perdue à l’aéroport, premier jour au bureau.
- **Maghreb** (suite) : terrasse à Sidi Bou Saïd, balade à Chefchaouen, visite d’une kasbah, halte dans l’oasis de Taghit, en taxi dans Alger, café dans la Casbah d’Alger (en vrai algérois).
- **Dolce vita en Italie** (italien) : un caffè au comptoir à Rome, le marché de Campo de’ Fiori, visite guidée à Florence, la gelateria de Mia à Naples, trattoria en Toscane.
- **Sénégal** (en français, avec quelques mots de wolof) : marché Sandaga à Dakar, le thiéboudiène chez Moussa, match de foot avec Malik (anglais).
- **Contes et aventures (enfants)** : la forêt enchantée avec Pompon le lapin, le trésor de la grotte de cristal, le temple du feu, le roi lion Sultan, le thé chez Moka le chat, kung-fu avec Bambou le panda, histoire du soir avec Nyx, énigmes de Kitsu le renard, Garou le loup en Bavière, la lagune de Marine, le cerf-volant de Brise, le jardin d’Aurore. Et le Shinkansen avec Haruto, la fête des lanternes avec Lanlan.

**Le personnage vit** : il se déplace tout seul à gauche et à droite (debout, ou le long du comptoir), avec des pas, et garde une gestuelle naturelle en parlant : il change d’appui, accentue les mots forts d’un petit mouvement, penche la tête et se rapproche quand il pose une question ou quand tu parles, rebondit sur une exclamation. Réglages > Personnage > « se déplace » pour le garder immobile.

**Voix** : chaque personnage a une voix choisie pour son profil (âge, caractère, pays) et une manière de parler décrite au modèle (ex. Rachid, chauffeur algérois chaleureux ; Lucía, Sévillane vive). Dans le choix des voix, sa voix à lui est en tête (★).

**Fond sonore** : chaque décor a sa propre ambiance, faite de **vrais enregistrements de terrain** (Freesound, licences CC0 / CC BY, crédits dans `public/sounds/CREDITS.txt`) : carrefour de Roppongi et pachinko à Tokyo, vagues et café de Sidi Bou Saïd, marché et joueurs de dominos d’Alger, Jemaa el-Fna, souk de Fès, rue de Paris, Londres, Biergarten, piazza italienne… De temps en temps, un son du lieu passe : le signal du passage piéton de Tokyo, une cloche de temple, l’appel à la prière au loin, les mouettes, Big Ben, une Vespa, l’accordéon, la clochette de la boulangerie. Chaque lieu a son son signature, jamais réutilisé ailleurs : portes du métro parisien, horloge à coucou et cloches en Allemagne, machine à espresso de la trattoria, chameau du désert, bus de Londres, rickshaw d’Inde, pétards en Chine, castagnettes du bar à tapas, derbouka dans la kasbah, coq à Chefchaouen, téléphone au bureau, annonce d’embarquement à l’aéroport, ascenseur de l’hôtel, pic-vert en forêt. Les crédits sont aussi dans Réglages > Décor (lien « Crédits des sons »). Pendant l’appel le fond baisse quand le personnage parle et se coupe presque quand le micro t’écoute. Réglages > Décor > Fond sonore pour tout régler. Les boucles sont mixées par `tools/ambiences.py` (et `tools/sounds.py` pour la salle d’hologramme et la nuit).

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

- **Personnages** : 54 personnages, presque tous avec ton image (9 pays dont le Sénégal, plus les contes : Scheherazade, Samir, Salim, 6 animaux et 6 fées). Les animaux et les fées n’existent qu’en image. Filtre par pays avec les boutons du haut.
  - Contes : Scheherazade, Samir (barbu) et **Salim**, le prince au turban.
  - Pour chaque pays, un homme, une femme, un garçon et une fille :
    Tunisie (Hédi, Amira, Youssef, Ons), Maroc (Karim, Zineb, Ilyas, Salma), Algérie (Rachid, Lynda, Idir, Thiziri), Chine (Wei, Mei, Xiaolong, Lanlan), France (Louis, Camille, Hugo, Léa), Angleterre (Oliver, Charlotte, Harry, Lily), Allemagne (Lukas, Greta, Felix, Mia), Japon (**Yukito**, Sakura, Haruto, Hina), Espagne (Javier, Lucía, Pablo, Carmen).
  - Les enfants sont plus petits, parlent comme des enfants et ont leur propre voix.
  - **Tes images d'hologramme** : Salim, Lucía, Yukito, Sakura, Louis, Karim, Hédi, Javier, Amira, Camille, Oliver, Charlotte, Lukas, Greta et les enfants Youssef, Ons, Ilyas, Salma, Idir, Thiziri, Xiaolong et Lanlan sont affichés exactement comme tes images, mais vivants : ils clignent des yeux, bougent la bouche quand ils parlent, respirent, bougent la tête et scintillent. L'interrupteur « Version 3D » (onglet Personnage) remet leur version 3D si tu veux.
- **Tenue** : les personnages ont déjà leur tenue sur leur image. Tu choisis seulement **la couleur des vêtements** : 11 couleurs toutes prêtes ou **n'importe quelle couleur** avec la roue des couleurs. Le visage, les mains et les cheveux ne changent pas.
- **Décor** : « Salle d'origine » (la salle de ton image, telle quelle), **décor assorti à la langue**, paysages holographiques et restaurants, luminosité du décor, **vue à la première personne** (👁), gyroscope et cadrage.
- **Hologramme** : curseurs **Intensité des couleurs**, **Contraste**, **Luminosité** et **Lueur et scintillement** (bouton pour revenir aux réglages d'origine), couleur de la lueur, effet hologramme, déplacements.
- **Cours** : langue (anglais, espagnol, italien, allemand, japonais, chinois mandarin, arabe littéraire, darija marocaine, darija algérienne, tunisien, français), **façon de parler** (Discussion classique ou Mode prof, avec traductions en français et ce que fait le prof : conversation guidée, mini-leçon, jeu de rôle, **coach de prononciation**, correction stricte), **mémoire des conversations**, bouton **▶ Écouter cette voix**, réglage **Synchro bouche et voix** (utile avec un casque Bluetooth), niveau A1 à C2, ton prénom, voix (30 voix Google), coupure de parole, temps de réflexion.
- **Appli** : « Comment ça marche », installer, changer la clé Google, effacer la mémoire de tous les personnages.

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
