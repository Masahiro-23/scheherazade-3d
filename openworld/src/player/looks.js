// Tenues 3D des personnages : les deux vrais modèles animés de l'appli (Samir = base 'm',
// Shérazade = base 'f') habillés d'après les planches de Hakim, avec le système de costumes
// de l'appli Shérazade 3D (tissus repeints sur les vêtements du modèle + pièces portées :
// robe, ceinture, foulard, sacoche, bottes, chapeaux). Une seule source : ../../../src/costume.js.
import { applyCostume, COSTUMES } from '../../../src/costume.js';

// Sous-combinaison sombre du modèle Samir (bras, jambes) repeinte aux couleurs de la tenue,
// mêmes zones que la tenue « voyageur » de l'appli.
const suit = (sleeve, legs = '#6b4022') => [
  { rect: [0.74, 0.43, 1, 0.665], spec: { pattern: 'plain', a: sleeve }, dark: 110, flat: true },
  { rect: [0.57, 0.02, 1, 0.235], spec: { pattern: 'plain', a: legs }, dark: 90 },
  { rect: [0.78, 0, 1, 0.16], spec: { pattern: 'plain', a: '#e9c7a4' }, blue: true, flat: true },
];
const paintM = (sleeve, legs, trousers) => ({ m: { body_bake: suit(sleeve, legs), body_nm: suit(sleeve, legs), ...(trousers ? { huku_bake: [{ rect: [0.49, 0.455, 0.67, 0.88], spec: { pattern: 'plain', a: trousers } }] } : {}) } });

// base, peau, cheveux, puis la tenue (mêmes clés que les costumes de l'appli)
export const LOOKS = {
  // héros : comme sur l'illustration de Hakim (tunique bleu nuit à galons dorés, manches crème,
  // ceinture beige, pantalon sombre, bottes et sacoche en cuir)
  voyageur: { base: 'm', skin: 'tan', hair: '#16130f', shoes: 0x7a4a26, spec: { top: { pattern: 'traveler', a: '#283250', b: '#1a2036', c: '#c9a45a' }, bottom: { pattern: 'plain', a: '#2c2c30' }, skirt: { fabric: { pattern: 'traveler', a: '#283250', b: '#1a2036', c: '#c9a45a' }, len: 'knee', flare: 1.18, raise: 0.03, rep: 1, topScale: 1.06 }, sash: { color: 0xc8a878, h: 0.05, raise: 0.03 }, satchel: {}, boots: { color: 0x7a4a26 }, paint: paintM('#e8dcc0', '#2c2c30', '#2c2c30'), stride: 0.75 } },
  sherazade: { base: 'f', skin: 'olive', hair: '#2a1d16', spec: { top: { pattern: 'traveler', a: '#26336c', b: '#f1e8d4', c: '#d6b25a' }, skirt: { fabric: { pattern: 'traveler', a: '#26336c', b: '#f1e8d4', c: '#d6b25a' }, len: 'calf', flare: 1.35, rep: 1 }, sash: { color: 0x6b4022, h: 0.035 }, scarf: { color: 0xe9dcc0, big: true }, satchel: {}, boots: {}, stride: 0.55 } },
  // Marrakech
  epicier: { base: 'm', shoes: 0xd8b040, skin: 'tan', hair: '#1a1614', spec: { top: { pattern: 'gold', a: '#d18a2c', c: '#f0d79a' }, bottom: { pattern: 'plain', a: '#c9802a' }, skirt: { fabric: { pattern: 'gold', a: '#d18a2c', c: '#f0d79a' }, len: 'ankle', flare: 1.35, raise: 0.05, rep: 1 }, sash: { color: 0x7a4a24, h: 0.04 }, satchel: {}, hats: [['turban', { color: 0xf1ead8 }]], paint: paintM('#d18a2c', '#c9802a'), stride: 0.5 } },
  tarik: { base: 'm', shoes: 0xd8b040, skin: 'tan', hair: '#e2ddd3', spec: { top: { pattern: 'plain', a: '#f3ecdc' }, bottom: { pattern: 'plain', a: '#efe7d6' }, skirt: { fabric: { pattern: 'gold', a: '#f3ecdc', c: '#e2d3ae' }, len: 'ankle', flare: 1.45, raise: 0.05, rep: 1 }, scarf: { color: 0xf3ecdc, big: true }, satchel: {}, hats: [['turban', { color: 0xf6f1e6 }]], paint: paintM('#f3ecdc', '#efe7d6'), stride: 0.45 } },
  zineb: { base: 'f', skin: 'tan', hair: '#3a2418', spec: { top: { pattern: 'gold', a: '#4cb2e2', c: '#f2c24c' }, bottom: { pattern: 'plain', a: '#2c3a5e' }, sash: { color: 0x8a5a2a, h: 0.03 }, satchel: {} } },
  rayan: { base: 'm', shoes: 0x7a4a26, skin: 'tan', hair: '#2a1c14', spec: { top: { pattern: 'plain', a: '#4b8fd8' }, bottom: { pattern: 'plain', a: '#2a3552' }, sash: { color: 0x8a5a2a, h: 0.03 }, satchel: {}, paint: paintM('#4b8fd8', '#6b4022', '#2a3552') } },
  // Paris
  barista: { base: 'f', skin: 'fair', hair: '#6b4a30', spec: { top: { pattern: 'plain', a: '#f4f1ea' }, bottom: { pattern: 'plain', a: '#26262a' }, skirt: { fabric: { pattern: 'plain', a: '#7a2433' }, len: 'knee', flare: 1.08, rep: 1 } } },
  lucas: { base: 'm', shoes: 0x5a3418, skin: 'fair', hair: '#5a3c26', spec: { top: { pattern: 'jacket', a: '#5a6440', b: '#f2f2ee' }, bottom: { pattern: 'plain', a: '#2a2a2e' }, scarf: { color: 0x8a1c24 }, satchel: {}, paint: paintM('#5a6440', '#3a2a1e', '#2a2a2e') } },
  // Tokyo
  ramen: { base: 'm', shoes: 0x2a2a2a, skin: 'fair', hair: '#151515', spec: { top: { pattern: 'kimono', a: '#2f4f86', collar: '#f1efe8', c: '#d8d2c2' }, bottom: { pattern: 'plain', a: '#1c2238' }, skirt: { fabric: { pattern: 'plain', a: '#1c2238' }, len: 'knee', flare: 1.1, rep: 1 }, sash: { color: 0xc8b48a, h: 0.05, knot: true }, paint: paintM('#2f4f86', '#1c2238', '#1c2238') } },
  yuki: { base: 'f', skin: 'fair', hair: '#2a201c', spec: { top: { pattern: 'plain', a: '#f1e6cc' }, bottom: { pattern: 'plain', a: '#1d2340' }, skirt: { fabric: { pattern: 'plain', a: '#1d2340' }, len: 'knee', flare: 1.45, rep: 1 }, scarf: { color: 0x1d2340 } } },
  emma: { base: 'f', skin: 'fair', hair: '#d8b26a', spec: { top: { pattern: 'jacket', a: '#5f7448', b: '#d8d8d4' }, bottom: { pattern: 'plain', a: '#3d5a85' }, scarf: { color: 0xc0573a }, satchel: {} } },
  // Tokyo · Daimon (mode anglais)
  haruto: { base: 'm', shoes: 0x1c1c1c, skin: 'fair', hair: '#111111', spec: { top: { pattern: 'jacket', a: '#1b2033', b: '#f2f2ee' }, bottom: { pattern: 'plain', a: '#1b2033' }, paint: paintM('#1b2033', '#1b2033', '#1b2033') } },
  aiko: { base: 'f', skin: 'fair', hair: '#2a1d18', spec: { top: { pattern: 'vest', a: '#f4f4f0', b: '#3f7fc8', c: '#58b46a' }, bottom: { pattern: 'plain', a: '#26262c' } } },
  takeshi: { base: 'm', shoes: 0x3a2a1c, skin: 'fair', hair: '#1a1714', spec: { top: { pattern: 'jacket', a: '#8a7a56', b: '#2c2c30' }, bottom: { pattern: 'plain', a: '#2e3340' }, satchel: {}, paint: paintM('#8a7a56', '#3a2a1c', '#2e3340') } },
  // Sidi Bou Saïd
  fatima: { base: 'f', skin: 'olive', hair: '#2a1a12', spec: { top: { pattern: 'plain', a: '#f6f0e2' }, bottom: { pattern: 'plain', a: '#2d3d63' }, skirt: { fabric: { pattern: 'plain', a: '#a4573a' }, len: 'knee', flare: 1.1, rep: 1 }, sash: { color: 0x2f5aa0, h: 0.04 } } },
  habib: { base: 'm', shoes: 0xd8b040, skin: 'tan', hair: '#e6e2da', spec: { top: { pattern: 'vest', a: '#c9a46a', b: '#8fb0d6', c: '#d9b24a' }, bottom: { pattern: 'plain', a: '#8fb0d6' }, skirt: { fabric: { pattern: 'plain', a: '#8fb0d6' }, len: 'ankle', flare: 1.35, raise: 0.05, rep: 1 }, hats: [['fez', { color: 0xa3121c, tall: 0.7, wide: 0.82 }]], paint: paintM('#8fb0d6', '#8fb0d6'), stride: 0.45 } },
  yasmine: { base: 'f', skin: 'olive', hair: '#3a2a20', spec: { top: { pattern: 'vest', a: '#f4ead8', b: '#ee9a92', c: '#e8c27a' }, skirt: { fabric: { pattern: 'plain', a: '#ee9a92' }, len: 'knee', flare: 1.4, rep: 1 }, bottom: { pattern: 'plain', a: '#2a2a2e' }, satchel: {} } },
  // Alger
  farid: { base: 'm', shoes: 0x2a2a2a, skin: 'tan', hair: '#1c1612', spec: { top: { pattern: 'plain', a: '#f6f3ec' }, bottom: { pattern: 'plain', a: '#2a2a2e' }, skirt: { fabric: { pattern: 'plain', a: '#4a4a4c' }, len: 'knee', flare: 1.05, rep: 1 }, paint: paintM('#f6f3ec', '#2a2a2e', '#2a2a2e') } },
  amira: { base: 'f', skin: 'olive', hair: '#3a2618', spec: { top: { pattern: 'plain', a: '#f4ecdc' }, bottom: { pattern: 'plain', a: '#2a3a62' }, scarf: { color: 0xc8572a }, sash: { color: 0x7a4a26, h: 0.03 } } },
  khadija: { base: 'f', skin: 'tan', hair: '#bdb6aa', spec: { top: { pattern: 'gold', a: '#1f6a3a', c: '#d6b25a' }, skirt: { fabric: { pattern: 'gold', a: '#1f6a3a', c: '#d6b25a' }, len: 'ankle', flare: 1.4, rep: 2 }, scarf: { color: 0xefe6d2, big: true }, hats: [['headband', { base: '#c8572a' }]], stride: 0.4 } },
  // Dakar
  souleymane: { base: 'm', shoes: 0x7a4a26, skin: 'dark', hair: '#141010', spec: { top: { pattern: 'gold', a: '#c45a28', c: '#e8bf52' }, bottom: { pattern: 'plain', a: '#d9c8a4' }, satchel: {}, paint: paintM('#c45a28', '#6b4022', '#d9c8a4') } },
  moussa: { base: 'm', shoes: 0x7a4a26, skin: 'dark', hair: '#141010', spec: { top: { pattern: 'gold', a: '#22357a', c: '#d9b24a' }, bottom: { pattern: 'plain', a: '#cdb998' }, satchel: {}, paint: paintM('#22357a', '#6b4022', '#cdb998') } },
  // Munich
  lukas: { base: 'm', shoes: 0x5a3418, skin: 'fair', hair: '#8a6a48', spec: { top: { pattern: 'jacket', a: '#24345e', b: '#2f5a3a' }, bottom: { pattern: 'plain', a: '#c8b48a' }, satchel: {}, paint: paintM('#24345e', '#5a3c22', '#c8b48a') } },
  dieter: { base: 'm', shoes: 0x4a3018, skin: 'fair', hair: '#dcdcdc', spec: { top: { pattern: 'vest', a: '#c8b490', b: '#5d6a48', c: '#a89870' }, bottom: { pattern: 'plain', a: '#5a5f45' }, satchel: {}, hats: [['tyrolean', {}]], paint: paintM('#5d6a48', '#4a3a24', '#5a5f45') } },
  // Londres
  beatrice: { base: 'f', skin: 'fair', hair: '#cfcfd2', spec: { top: { pattern: 'jacket', a: '#1f5a3a', b: '#efe3c6' }, bottom: { pattern: 'plain', a: '#24304e' }, scarf: { color: 0x9a2a2a }, satchel: {} } },
  chloe: { base: 'f', skin: 'fair', hair: '#d05a2a', spec: { top: { pattern: 'jacket', a: '#e2b12a', b: '#f4f4f0' }, bottom: { pattern: 'plain', a: '#4a6a94' }, satchel: {} } },
};

export const baseOf = (id) => (LOOKS[id] ? LOOKS[id].base : null);

// av = l'objet attendu par costume.js (le même que l'avatar de l'appli)
export function dress(char, id) {
  const L = LOOKS[id];
  if (!L || !char.vrm) return false;
  const materials = [];
  char.vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) if (!materials.includes(m)) materials.push(m);
  });
  const av = { root: char.root, scene: char.vrm.scene, humanoid: char.vrm.humanoid, materials };
  let cid = L.costume;
  if (L.spec) {
    cid = 'ow_' + id;
    // seulement les tissus repeints sur le vrai modèle : plus aucune pièce ajoutée (robe en panneaux,
    // sacoche, bottes, chapeaux) qui donnait un aspect « en cubes » que Hakim n'aime pas
    const { top, bottom, paint, stride } = L.spec;
    const spec = { label: id, hats: [], top, bottom, paint, stride };
    COSTUMES[cid] = { [L.base]: spec };
  }
  try {
    applyCostume(av, { base: L.base, skin: L.skin, hair: L.hair }, cid);
  } catch (e) { console.warn('tenue', id, e); return false; }
  char.costume = av;
  return true;
}
