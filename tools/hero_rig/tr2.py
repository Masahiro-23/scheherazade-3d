import os, shutil
from gradio_client import Client, handle_file
c = Client('https://trellis-community-trellis.hf.space/', token=os.environ['HF_TOKEN'])
c.predict(api_name='/start_session')
img = c.predict(image=handle_file('navy-front.png'), api_name='/preprocess_image')
r = c.predict(image=handle_file(img), multiimages=[], seed=7, ss_guidance_strength=7.5, ss_sampling_steps=12, slat_guidance_strength=3, slat_sampling_steps=12,
              multiimage_algo='stochastic', mesh_simplify=0.9, texture_size=2048, api_name='/generate_and_extract_glb')
print(r)
for i, x in enumerate(r):
    p = x if isinstance(x, str) else (x.get('value') or x.get('video') if isinstance(x, dict) else None)
    if isinstance(p, dict): p = p.get('video')
    if p and os.path.exists(p): shutil.copy(p, f'tr{i}' + os.path.splitext(p)[1]); print('saved', p)
