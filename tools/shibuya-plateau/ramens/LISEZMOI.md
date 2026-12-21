# Rue des ramens : chaîne de fabrication

La scène `?lieu=ramens` est modelée d'après la vue « rue commerçante » du carnet (quart haut droit de `Carnet.png`).

1. `up.py` : agrandissement x4 du quart d'image (Real-ESRGAN x4plus anime 6B en ONNX, `RekluzLabs/realesrgan_anime6b.onnx` sur Hugging Face), ramené à 2672x1504.
2. `cam.py` : caméra de référence (focale 1950 px pour 1670 px de large, horizon y=474, point de fuite x=1325, hauteur 1,54 m), mesurée sur la taille des passants et les lignes du trottoir.
3. `masks.py`, `masks2.py`, `skybg.py` : détourage (Segment Anything ViT-B) des passants, voitures, vélos, chevalets, arbres, lampadaire, garde-corps, haies et ciel.
4. `inpaint.py` : effacement (LaMa) des passants et de leurs reflets, des voitures et des accessoires (`clean.png`), puis des arbres et du garde-corps pour le fond de l'autre côté de la rue (`clean_bg.png`).
5. `build_ramens.py` : volumes en mètres (trottoir, façades, haie, chaussée, immeubles d'en face, cartes détourées), texture projetée depuis la caméra de référence. Chaque cellule de 6 m garde aussi l'adresse d'un tronçon bien vu de la même rangée (vitrines tous les 12 m, arbres et chaussée tous les 24 m) : en jeu, le shader montre l'image projetée quand on regarde comme sur la planche, et le tronçon repris en boucle dès qu'on s'en écarte, pour que la rue reste nette quand on avance. Garde-corps et haie deviennent de vrais volumes vus de près. Sortie : `assets/ramens.json`.

Les chemins de travail sont ceux du conteneur (`/home/user/work/ramen`).
