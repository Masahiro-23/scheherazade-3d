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

## 3. Réglages (roue dentée en haut à droite)

- **Personnage** : Scheherazade ou Samir (barbu, voix d'homme), ou ton propre personnage importé.
- **Tenue** : 6 tenues pour Scheherazade, 5 pour Samir.
- **Hologramme** : 6 couleurs, effet hologramme on/off, quantité de couleurs visibles, déplacements sur le socle.
- **Cours** : langue (anglais, espagnol, arabe littéraire, darija marocaine, tunisien, français), niveau A1 à C2, type de séance (conversation, mini-leçon, jeu de rôle, correction stricte), ton prénom.
- **Voix** : 24 voix Google (femmes et hommes).
- **Temps de réflexion** : si elle te répond avant que tu aies fini ta phrase, choisis « Long ».
- **Mémoire** : elle se souvient des dernières leçons. « Effacer la mémoire » pour repartir de zéro.

## 4. Un avatar qui te ressemble

L'appli accepte n'importe quel personnage 3D au format **.vrm** ou **.glb** (Réglages → Importer mon personnage).

- **MetaPerson Creator** (metaperson.avatarsdk.com) : crée un avatar réaliste à partir d'un selfie. Le premier avatar et son export sont gratuits. Exporte en **GLB**.
- **VRoid Studio** (gratuit, sur ordinateur) : crée un personnage style manga, avec barbe, coiffure et vêtements au choix. Exporte en **VRM**.

## 5. Si quelque chose ne marche pas

| Problème | Solution |
|---|---|
| « Micro refusé » | Dans Chrome : touche le cadenas à gauche de l'adresse → Autorisations → Micro → Autoriser. Pour l'appli installée : appui long sur l'icône → Infos sur l'appli → Autorisations → Micro. |
| Elle se coupe toute seule en parlant | Le haut-parleur fait de l'écho. Mets des écouteurs, ou désactive « Je peux lui couper la parole » dans les réglages. |
| Elle répond avant que j'aie fini | Réglages → Temps de réflexion → Long. |
| « Limite gratuite atteinte » | La limite gratuite de Google est atteinte pour l'instant. Attends quelques minutes. |
| « Ta clé Google n'est pas valide » | Réglages → Changer ma clé Google, et recolle la clé. |
| Pas de son | Monte le volume **média** du téléphone (pas la sonnerie). |

## Bon à savoir

- La clé Google reste uniquement sur ton téléphone.
- Avec l'offre gratuite de Google, tes conversations peuvent servir à améliorer les produits Google. Évite d'y dire des choses très personnelles.
- Les personnages 3D intégrés : « VRM1 Constraint Twist Sample » © pixiv Inc. et « Seed-san » © VirtualCast, Inc., sous licence VRM Public License 1.0.

## Pour les développeurs

- `npm install` puis `npm run build` (le code est dans `src/`, le site prêt à publier dans `public/`).
- Technologies : three.js et three-vrm (3D), Gemini Live API par WebSocket (voix en temps réel), AudioWorklet (micro 16 kHz, voix 24 kHz), PWA avec service worker.
- `tests/mock.mjs` simule le serveur Gemini Live et `tests/e2e.mjs` joue un appel complet dans Chrome.
