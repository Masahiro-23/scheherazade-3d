# Carrefour de la planche : chaîne de fabrication

La scène `?lieu=carrefour` est modelée d'après l'image de référence du passage piéton (planche « HUD circulaire »).

1. `cam.py` : caméra de référence mesurée sur l'image (focale 1640 px pour 1400 px de large, horizon y=320, point de fuite x=745, hauteur 1,52 m).
2. `mask1.py`, `mask2.py`, `mask3.py` : détourage (Segment Anything ViT-B en ONNX) du voyageur, des passants, des voitures, des poteaux, panneaux, barrières, chevalets.
3. `inpaint.py`, `inpaint2.py` : effacement de ces éléments (LaMa ONNX) pour obtenir le décor seul (`clean.png`), HUD compris.
4. `build.py` : volumes en mètres (sol, îlots, passerelle, escaliers, poteaux, cartes détourées), textures cuites par projection depuis la caméra de référence avec test de visibilité ; les faces que l'image ne montre pas reprennent l'atlas « quatre façades au crépuscule » dans le shader. Sortie : `assets/carrefour.json`.

Modèles : `Carve/LaMa-ONNX` (lama_fp32.onnx) et `vietanhdev/segment-anything-onnx-models` (sam_vit_b_01ec64) sur Hugging Face. Les chemins de travail sont ceux du conteneur (`/home/user/work/carrefour`).
