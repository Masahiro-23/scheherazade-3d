"""Passe la planche du héros en 3D avec TRELLIS (espace Hugging Face, gratuit).
HF_TOKEN=... python3 generer.py graine multi|front   -> imprime l'adresse du modèle GLB"""
import os, sys
from gradio_client import Client, handle_file

ICI = os.path.dirname(os.path.abspath(__file__)); graine, mode = int(sys.argv[1]), sys.argv[2]
jeton = os.environ.get('HF_TOKEN')
c = Client('https://trellis-community-trellis.hf.space', verbose=False, download_files=False, httpx_kwargs={'timeout': 180}, **({'token': jeton} if jeton else {}))
c.predict(api_name='/start_session')
vues = [handle_file(f'{ICI}/{n}-518.png') for n in ('front', 'side', 'back')]
galerie = [{'image': v, 'caption': None} for v in vues] if mode == 'multi' else []
c.predict(api_name='/lambda_1' if mode == 'multi' else '/lambda')
r = c.predict(image=vues[0], multiimages=galerie, seed=graine, ss_guidance_strength=7.5, ss_sampling_steps=25, slat_guidance_strength=3, slat_sampling_steps=25,
              multiimage_algo='stochastic', mesh_simplify=.9, texture_size=2048, api_name='/generate_and_extract_glb')
print('MODELE', r[1]['url'] if isinstance(r[1], dict) else r[1])
