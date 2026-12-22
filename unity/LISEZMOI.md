# Scheherazade, le monde du jeu sous Unity

Prototype gris : un souk en volumes simples, le voyageur provisoire, une échoppe où l'on entre pour parler à Karim.
Unity 6.7 LTS (6000.7.1f1), rendu URP, Android.

## Essayer
Sur le Mac, Unity fermé : `./construire.sh preparer`, puis `captures`, `essai` (le jeu se joue seul et mesure le glissement des pieds), `apk`, et `installer` (téléphone branché en USB).
Dans Unity : menu **Scheherazade**, puis ouvrir `Assets/Souk.unity` et appuyer sur Lecture. Flèches ou ZQSD, Maj pour courir, souris à droite pour regarder, E pour parler.

La scène, les matières et les réglages sont fabriqués par `Assets/Editor/SoukBuilder.cs` : on relance `preparer` au lieu de les retoucher à la main.

## Où se branche la conversation vocale
`Assets/Scripts/Conversation.cs`, interface `IConversation`, découpée comme `LiveSession` dans `src/live.js`. Un composant qui l'implémente, posé sur l'objet « Karim », remplace le texte provisoire. `ConversationRequest` porte les identifiants de `src/situations.js` (`mg-souk`) et de `src/characters.js` (`karim`).

## Sources du décor et du héros
- `Sources/construire_souk.py` fabrique `Souk.fbx` et `palette.json` (Blender 5.3).
- `Sources/exporter_voyageur.py` exporte le voyageur et ses trois animations.
- `Sources/essai-marche` mesure le glissement du pied d'appui sans Unity : `dotnet run`.
