# Scheherazade, le monde du jeu sous Unity

Première tranche : un carrefour de Tokyo le soir, le bar à sushis de Yuki, l'escalier et la passerelle.
Unity 6.7 LTS (6000.7.1f1), rendu URP, Android.

## Essayer
Sur le Mac, Unity fermé : `./construire.sh preparer`, puis `captures`, `essai` (le jeu se joue seul : bar, conversation, escalier, saut), `apk`, et `installer` (téléphone branché en USB).
Dans Unity : menu **Scheherazade**, puis ouvrir `Assets/Tokyo.unity` et appuyer sur Lecture. Flèches ou ZQSD, Maj pour courir, Espace pour sauter, souris à droite pour regarder, E pour parler.

La scène, les matières et les réglages sont fabriqués par `Assets/Editor/TokyoBuilder.cs` : on relance `preparer` au lieu de les retoucher à la main.

## Où se branche la conversation vocale
`Assets/Scripts/Conversation.cs`, interface `IConversation`, découpée comme `LiveSession` dans `src/live.js`. Un composant qui l'implémente, posé sur « Yuki » ou « Ancien Artisan », remplace le texte provisoire.

## Sources (Blender 5.3, Python)
- `Sources/tokyo` : `atlas.py`, `facades.py` (façades peintes de Hakim), `construire_tokyo.py` (volumes), `eclairer_tokyo.py` (lumière cuite, `Tokyo.fbx`), `interface.py` (mini-carte et icônes).
- `Sources/heros` : de la planche « Hakim » au personnage animé, dans l'ordre `generer.py`, `habiller.py`, `vues.py`, `peindre.py`, `animer.py`.
- `Sources/passants.py` : Yuki, l'artisan provisoire et les passants, à partir de personnages CC0. `Sources/mouvement.py` : squelette et animations communs.
- `Sources/essai-marche` : mesure le glissement du pied d'appui sans Unity, `dotnet run`.
