// Built-in characters, their outfits, and the voices Gemini can use.

export const CHARACTERS = {
  scheherazade: {
    name: 'Scheherazade',
    file: 'models/scheherazade.vrm',
    voice: 'Aoede',
    persona: 'a young storyteller and language teacher with a calm, musical voice and a playful sense of humour.',
    credit: 'Modèle 3D « VRM1 Constraint Twist Sample » © pixiv Inc. (VRM Public License 1.0)',
    hide: [],
    outfits: [
      { id: 'nuit', label: 'Nuit d’Orient', parts: { Tops: '#2f4fb8', Bottoms: '#1b2050', Shoes: '#c9a040', Hair: '#3a2418', HairBack: '#3a2418' } },
      { id: 'or', label: 'Or du désert', parts: { Tops: '#e0b25a', Bottoms: '#6b3f1f', Shoes: '#4a2a14', Hair: '#24160f', HairBack: '#24160f' } },
      { id: 'emeraude', label: 'Émeraude', parts: { Tops: '#1f8f72', Bottoms: '#163238', Shoes: '#e8e2d0', Hair: '#2c1c14', HairBack: '#2c1c14' } },
      { id: 'rose', label: 'Rose poudré', parts: { Tops: '#e7a1b8', Bottoms: '#f1e7ea', Shoes: '#f5f5f5', Hair: '#6b4330', HairBack: '#6b4330' } },
      { id: 'noir', label: 'Noir élégant', parts: { Tops: '#26262c', Bottoms: '#121216', Shoes: '#121216', Hair: '#121014', HairBack: '#121014' } },
      { id: 'orig', label: 'Décontractée', parts: {} },
    ],
  },
  samir: {
    name: 'Samir',
    file: 'models/samir.vrm',
    voice: 'Orus',
    persona: 'a friendly young man with a short beard, relaxed, funny and encouraging.',
    credit: 'Modèle 3D « Seed-san » © VirtualCast, Inc. (VRM Public License 1.0)',
    hide: ['robo_arm', 'arm_mat', 'arm_plastic', 'armgear_plastic', 'backpack', 'anim_logo', 'green_emit'],
    beard: true,
    outfits: [
      { id: 'orig', label: 'Tenue d’origine', parts: {} },
      { id: 'nuit', label: 'Bleu nuit', parts: { huku_bake: '#3a4f9a', wear: '#3a4f9a' } },
      { id: 'sable', label: 'Sable', parts: { huku_bake: '#cdb48a', wear: '#cdb48a' } },
      { id: 'noir', label: 'Noir', parts: { huku_bake: '#2a2a30', wear: '#2a2a30', hair: '#141214' } },
      { id: 'vert', label: 'Vert olive', parts: { huku_bake: '#6b7a3a', wear: '#6b7a3a' } },
    ],
  },
};

export const TINTS = [
  { id: 'bleu', label: 'Bleu', hex: '#4cc9ff' },
  { id: 'or', label: 'Or', hex: '#ffc861' },
  { id: 'emeraude', label: 'Émeraude', hex: '#4dffc0' },
  { id: 'rose', label: 'Rose', hex: '#ff7ad1' },
  { id: 'violet', label: 'Violet', hex: '#a68bff' },
  { id: 'blanc', label: 'Blanc', hex: '#e6f4ff' },
];

export const VOICES = [
  ['Aoede', 'f', 'légère, aérienne'], ['Sulafat', 'f', 'chaleureuse'], ['Kore', 'f', 'assurée'], ['Leda', 'f', 'jeune'],
  ['Zephyr', 'f', 'lumineuse'], ['Despina', 'f', 'douce'], ['Achernar', 'f', 'très douce'], ['Vindemiatrix', 'f', 'tendre'],
  ['Callirrhoe', 'f', 'détendue'], ['Erinome', 'f', 'claire'], ['Laomedeia', 'f', 'enjouée'], ['Gacrux', 'f', 'mûre'],
  ['Orus', 'm', 'posée'], ['Charon', 'm', 'pédagogue'], ['Puck', 'm', 'enjouée'], ['Algieba', 'm', 'veloutée'],
  ['Achird', 'm', 'amicale'], ['Iapetus', 'm', 'claire'], ['Umbriel', 'm', 'détendue'], ['Sadaltager', 'm', 'savante'],
  ['Fenrir', 'm', 'énergique'], ['Algenib', 'm', 'grave'], ['Schedar', 'm', 'égale'], ['Zubenelgenubi', 'm', 'décontractée'],
];
