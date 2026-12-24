"""2e étape : rend le modèle brut face, profil gauche et dos à 700 px/m, pour le caler sur la planche. python3 vues.py dossier_travail"""
import bpy, sys, math
from mathutils import Vector
d = sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=d+'/deplie.blend'); sc = bpy.context.scene; o = bpy.data.objects['Heros']
sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True; t = o.data.materials[0].node_tree
T = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image.name != 'cuisson'); E = next(n for n in t.nodes if n.type == 'EMISSION'); t.links.new(T.outputs[0], E.inputs[0])
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 2; sc.render.resolution_x = sc.render.resolution_y = 1400
for n, a in (('front', 0), ('side', 90), ('back', 180)):
    a = math.radians(a); v = Vector((math.sin(a), -math.cos(a), 0)); c.location = v*5+Vector((0, 0, .9)); c.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{d}/brut-{n}.png'; bpy.ops.render.render(write_still=True)
# planche mise à la même échelle : même hauteur que le rendu brut, tête sur tête
import os, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
for n in ('front', 'side', 'back'):
    s = Image.open(f'{here}/{n}.png').convert('RGBA'); r = Image.open(f'{d}/brut-{n}.png').convert('RGBA'); box = lambda i: i.getchannel('A').point(lambda v: 255*(v > 40)).getbbox(); s = s.crop(box(s)); b = box(r); h = b[3]-b[1]; s = s.resize((round(s.width*h/s.height), h), Image.LANCZOS)
    head = lambda i: np.nonzero(np.asarray(i.getchannel('A'))[:h//10] > 40)[1].mean(); c = Image.new('RGBA', r.size); c.paste(s, (round(b[0]+head(r.crop(b))-head(s)), b[1])); c.save(f'{d}/cale-{n}.png')
