// Les villes du jeu : coordonnées GPS, langue des habitants, ambiance de rendu, habitants.
// `geo` = carte libre (Overture Maps / OpenStreetMap) livrée avec le jeu, utilisée quand Google 3D n'est pas disponible.
// Les habitants sont tes fiches de personnages (`paper` = public/characters/<id>-front|side|back|face.webp).
// `shop` = sorte de vrai commerce devant lequel il se tient ; `lang` = langue si ce n'est pas celle de la ville
// (les touristes parlent leur propre langue). Shérazade, la guide, est dans chaque ville et parle français.

export const LANGS = {
  'ar-MA': { name: 'darija marocaine', phonetic: 'transcription latine simple (arabizi) de la réplique', script: ' écrite en arabe', tr: 'français' },
  'ar-TN': { name: 'derja tunisienne', phonetic: 'transcription latine simple (arabizi) de la réplique', script: ' écrite en arabe', tr: 'français' },
  'ar-DZ': { name: 'darja algérienne', phonetic: 'transcription latine simple (arabizi) de la réplique', script: ' écrite en arabe', tr: 'français' },
  'fr-FR': { name: 'français', phonetic: 'prononciation simplifiée (syllabes, liaisons marquées par _ )', script: '', tr: 'anglais' },
  'fr-SN': { name: 'français de Dakar, avec quelques mots de wolof (salutations, remerciements) que tu expliques', phonetic: 'prononciation simplifiée, et sens des mots wolof', script: '', tr: 'anglais' },
  'ja-JP': { name: 'japonais', phonetic: 'romaji (transcription Hepburn) de la réplique', script: ' en japonais (kana/kanji)', tr: 'français' },
  'en-GB': { name: 'anglais britannique', phonetic: 'prononciation simplifiée pour un francophone', script: '', tr: 'français' },
  'en-US': { name: 'anglais américain', phonetic: 'prononciation simplifiée pour un francophone', script: '', tr: 'français' },
  'de-DE': { name: 'allemand', phonetic: 'prononciation simplifiée pour un francophone', script: '', tr: 'français' },
};

const GUIDE = { name: 'Shérazade', role: 'ta guide de voyage, conteuse, qui t\'aide à te débrouiller dans la ville et t\'apprend quoi dire', mission: 'guide', paper: 'sherazade', height: 1.66, lang: 'fr-FR', fallback: 'scheherazade', guide: true };

export const CITIES = {
  marrakech: {
    label: 'Marrakech · Souk', flag: '🇲🇦',
    lat: 31.6258, lon: -7.9891, geo: 'ma', lang: 'ar-MA', startInAlley: true,
    // soleil haut doré, ombres chaudes, légère brume ocre
    sky: [0xf3c98e, 0x6fb0e8], fog: 0xe9c48f, fogNear: 60, fogFar: 650, tint: 0xfff4e6,
    palette: { wall: [0xdcaa82, 0xd0946e, 0xe6bc98, 0xc98a66], roof: 0xb87a5c, ground: 0xead3ae, road: 0xd9b88e },
    sun: { color: 0xffd79a, intensity: 2.8, dir: [-0.35, 1.6, 0.25] },
    npc: [
      { name: 'Brahim', role: 'marchand d\'épices du souk, en djellaba safran', mission: 'negocier', paper: 'epicier', sideFaces: 'right', height: 1.74, shop: 'market|spice|grocer|shop', fallback: 'samir' },
      { name: 'Tarik', role: 'vieux maître du thé à la menthe, grand conteur', mission: 'commander', paper: 'tarik', height: 1.68, shop: 'cafe|tea|coffee|restaurant', fallback: 'samir' },
      { name: 'Zineb', role: 'adolescente marrakchie curieuse qui connaît toutes les ruelles', mission: 'chemin', paper: 'zineb', height: 1.6, fallback: 'scheherazade' },
      { name: 'Rayan', role: 'ado farceur du quartier, toujours dehors avec ses copains', mission: 'presenter', paper: 'rayan', height: 1.5, fallback: 'samir' },
    ],
  },
  paris: {
    label: 'Paris · Tour Eiffel', flag: '🇫🇷',
    lat: 48.8584, lon: 2.2945, geo: 'eiffel', lang: 'fr-FR',
    // fin de matinée claire, ciel bleu vif, contraste net
    sky: [0xd8ecff, 0x2f86ea], fog: 0xd6e6f5, fogNear: 120, fogFar: 1100, tint: 0xffffff,
    palette: { wall: [0xe8dcc3, 0xddd0b4, 0xf0e6d0, 0xd4c4a4], roof: 0x6f7c8c, ground: 0xd8d2c2, road: 0x9a9690 },
    sun: { color: 0xfff4e2, intensity: 2.1, dir: [0.55, 1.1, 0.5] }, hemi: 0.85,
    npc: [
      { name: 'Manon', role: 'barista d\'un café parisien, tablier bordeaux', mission: 'commander', paper: 'barista', height: 1.64, shop: 'cafe|coffee|restaurant|bakery', fallback: 'scheherazade' },
      { name: 'Lucas', role: 'étudiant parisien et libraire, passionné de livres et de langues', mission: 'chemin', paper: 'lucas', height: 1.78, shop: 'book|shop|store', fallback: 'samir' },
    ],
  },
  tokyo: {
    label: 'Tokyo · Shibuya', flag: '🇯🇵',
    lat: 35.6595, lon: 139.7004, geo: 'shibuya', lang: 'ja-JP',
    // crépuscule bleu-orangé, néons
    sky: [0xff8a5a, 0x232f6e], fog: 0x6e5a7e, fogNear: 60, fogFar: 600, tint: 0xffe6dc,
    palette: { wall: [0xd8d2da, 0xc4c8d6, 0xe8e2e6, 0xb6bccc], roof: 0x6d7588, ground: 0xd9d2cc, road: 0x8c8e98 },
    sun: { color: 0xff9a66, intensity: 1.7, dir: [0.85, 0.35, -0.4] }, hemi: 1.0,
    npc: [
      { name: 'Kenji', role: 'chef d\'un petit restaurant de ramen, bandeau sur la tête', mission: 'commander', paper: 'ramen', sideFaces: 'right', height: 1.72, shop: 'ramen|noodle|restaurant|japanese|food', fallback: 'samir' },
      { name: 'Yuki', role: 'lycéenne de Tokyo, enthousiaste et curieuse', mission: 'presenter', paper: 'yuki', height: 1.58, fallback: 'scheherazade' },
      { name: 'Emma', role: 'voyageuse new-yorkaise perdue à Shibuya qui cherche le carrefour et la statue de Hachikō', mission: 'chemin', paper: 'emma', height: 1.68, lang: 'en-US', fallback: 'scheherazade' },
    ],
  },
  // Mode « Tokyo 3D » de l'appli d'anglais : un vrai carrefour de Tokyo (avenue Daimon-dōri, Minato), tout le monde
  // parle anglais. Le joueur est Azur, le voyageur à la sacoche ; Shérazade l'accompagne et l'aide en anglais simple.
  // Carte : public/geo/daimon.* (OpenStreetMap, tools/osm_geo.mjs). Repères au loin : la tour de Tokyo et le Daimon de Zōjō-ji.
  daimon: {
    label: 'Tokyo · Daimon (anglais)', flag: '🗼',
    lat: 35.6569, lon: 139.7537, geo: 'daimon', lang: 'en-US', look: 'tokyo', ambience: 'tokyo', english: true, npcRadius: 150,
    spawnAt: [35.656850, 139.753844], tokyoStreet: true, life: { junction: null, crowd: 40, carCount: 20, cars: ['car-taxi', 'car-sedan', 'car-taxi', 'car-van', 'car-delivery', 'car-hatchback-sports'] }, footbridge: [35.65690, 139.75330],
    // largeurs de chaussée réelles (Daimon-dōri à 4 voies, Daiichi Keihin à 6) : OSM n'a pas la largeur ici
    roadWidths: { trunk: 20, primary: 16, secondary: 14, tertiary: 13, unclassified: 6, residential: 5.5, living_street: 4.5, service: 3.2 }, faceLandmark: 'tokyoTower', spawnPitch: 0.04, // sur le passage piéton de Daimon-dōri : la tour au bout de l'avenue, comme sur l'illustration
    // fin de journée : soleil bas orangé dans l'axe de l'avenue (vers la tour, à l'ouest), ciel qui bleuit
    sky: [0xffa070, 0x2b3a7a], fog: 0x8a6e86, fogNear: 90, fogFar: 900, tint: 0xffe8dc,
    palette: { wall: [0xd8d2da, 0xc4c8d6, 0xe8e2e6, 0xb6bccc], roof: 0x6d7588, ground: 0xd9d2cc, road: 0x8c8e98 },
    sun: { color: 0xffa266, intensity: 1.8, dir: [-0.9, 0.38, -0.15] }, hemi: 1.0,
    landmarks: [
      { kind: 'tokyoTower', lat: 35.65856, lon: 139.74544, name: 'Tokyo Tower' },
      { kind: 'daimonGate', lat: 35.65701, lon: 139.75257, yaw: 0, name: 'Daimon Gate (Zōjō-ji)' },
    ],
    guide: { lang: 'en-US', role: 'ton amie et guide à Tokyo, conteuse ; elle te parle en anglais simple et te souffle quoi dire aux habitants' },
    npc: [
      { name: 'Haruto', role: 'lycéen japonais en uniforme, devant les distributeurs de boissons, qui parle bien anglais', mission: 'distributeur', paper: 'haruto', height: 1.66, shop: 'vending', placeName: 'the drink vending machines', fallback: 'samir' },
      { name: 'Aiko', role: 'caissière souriante d\'un konbini (supérette japonaise ouverte 24 h/24)', mission: 'konbini', paper: 'aiko', height: 1.6, shop: 'convenience', placeName: 'Konbini 24', fallback: 'scheherazade' },
      { name: 'Kenji', role: 'patron d\'un petit restaurant de ramen, bandeau sur la tête, qui parle anglais avec les touristes', mission: 'ramen', paper: 'ramen', sideFaces: 'right', height: 1.72, shop: 'ramen', placeName: 'Kenji Ramen', fallback: 'samir' },
      { name: 'Emma', role: 'touriste new-yorkaise perdue qui cherche la tour de Tokyo', mission: 'tour', paper: 'emma', height: 1.68, near: [35.65684, 139.75485], fallback: 'scheherazade' }, // au carrefour de la station Daimon
      { name: 'Takeshi', role: 'photographe de rue tokyoïte, appareil photo autour du cou, curieux des voyageurs', mission: 'photo', paper: 'takeshi', height: 1.75, near: [35.65712, 139.75315], fallback: 'samir' }, // près de la porte du Daimon
    ],
  },
  // Décor peint jouable : ton illustration de Tokyo, perspective calée dessus (horizon, point de fuite, yeux)
  tokyopeint: {
    label: 'Tokyo · carrefour (décor peint)', flag: '🎨',
    lat: 35.6595, lon: 139.7004, geo: 'shibuya', lang: 'ja-JP',
    sky: [0xff8a5a, 0x232f6e], fog: 0x6e5a7e, fogNear: 400, fogFar: 4000, tint: 0xe4d0d6,
    palette: { wall: [0xd8d2da], roof: 0x6d7588, ground: 0x4a4a52, road: 0x4a4a52 },
    sun: { color: 0xffb070, intensity: 1.9, dir: [-0.7, 1.0, 0.8] }, hemi: 0.95,
    painted: {
      image: 'painted/tokyo-carrefour.webp', w: 2720, h: 1530,
      horizonY: 591, vpX: 1457, f: 1847, eye: 1.544, focusY: 900,
      spawn: [1365, 1475],
      walk: [[0, 1530], [0, 905], [330, 880], [700, 850], [1000, 820], [1240, 775], [1330, 705], [1600, 705], [1720, 780], [2000, 800], [2400, 830], [2720, 860], [2720, 1530]],
      spots: [[1750, 1250], [600, 885], [2150, 870], [950, 1010]],
      credit: 'Décor : illustration de Hakim',
    },
    npc: null,
  },
  tunis: {
    label: 'Sidi Bou Saïd', flag: '🇹🇳',
    lat: 36.87085, lon: 10.34715, geo: 'tn', lang: 'ar-TN',
    sky: [0xf6e6c8, 0x3f8fe0], fog: 0xe6eef6, fogNear: 90, fogFar: 900, tint: 0xfffaf2,
    palette: { wall: [0xf4f1ea, 0xece8de, 0xfaf8f2, 0xe4e0d6], roof: 0x3d7fc4, ground: 0xe9e1d0, road: 0xcfc6b4 },
    sun: { color: 0xfff0d6, intensity: 2.6, dir: [0.3, 1.4, 0.35] },
    npc: [
      { name: 'Fatima', role: 'potière tunisienne qui peint des céramiques bleues', mission: 'negocier', paper: 'fatima', height: 1.64, shop: 'craft|shop|gift|souvenir|art', fallback: 'scheherazade' },
      { name: 'Amm Habib', role: 'vieil artisan à la chéchia rouge, qui raconte l\'histoire du village', mission: 'chemin', paper: 'habib', height: 1.68, shop: 'cafe|tea|shop', fallback: 'samir' },
      { name: 'Yasmine', role: 'petite fille tunisienne bavarde et rieuse, 8 ans', mission: 'presenter', paper: 'yasmine', height: 1.2, fallback: 'scheherazade' },
    ],
  },
  alger: {
    label: 'Alger · la Casbah', flag: '🇩🇿',
    lat: 36.7853, lon: 3.0612, geo: 'dz', lang: 'ar-DZ', startInAlley: true,
    sky: [0xf4e2c4, 0x5a9be0], fog: 0xe8e2d6, fogNear: 80, fogFar: 800, tint: 0xfff8ee,
    palette: { wall: [0xf2ede2, 0xe8e0d0, 0xf8f4ea, 0xdcd2c0], roof: 0xb9a68a, ground: 0xe4dac6, road: 0xc4b8a2 },
    sun: { color: 0xffe9c8, intensity: 2.5, dir: [-0.4, 1.3, 0.4] },
    npc: [
      { name: 'Farid', role: 'boulanger-pâtissier algérois, fier de ses makrouts et de son pain', mission: 'commander', paper: 'farid', height: 1.76, shop: 'bakery|pastry|cafe|food|restaurant', fallback: 'samir' },
      { name: 'Amira', role: 'étudiante algéroise qui fait visiter la Casbah', mission: 'chemin', paper: 'amira', height: 1.63, fallback: 'scheherazade' },
      { name: 'Lalla Khadija', role: 'grand-mère conteuse de la Casbah, pleine de proverbes', mission: 'presenter', paper: 'khadija', height: 1.55, fallback: 'scheherazade' },
    ],
  },
  dakar: {
    label: 'Dakar · marché Sandaga', flag: '🇸🇳',
    lat: 14.6708, lon: -17.4358, geo: 'sn', lang: 'fr-SN',
    sky: [0xf7d6a0, 0x58a8e6], fog: 0xecd6b0, fogNear: 80, fogFar: 800, tint: 0xfff4e4,
    palette: { wall: [0xe8c49a, 0xd9a878, 0xf0d6b2, 0xcf9a6c], roof: 0x9c7a5c, ground: 0xe6cfa6, road: 0xc2a682 },
    sun: { color: 0xffdca6, intensity: 2.8, dir: [0.2, 1.6, -0.3] },
    npc: [
      { name: 'Souleymane', role: 'artisan et musicien du marché Sandaga, joue de la kora', mission: 'negocier', paper: 'souleymane', height: 1.82, shop: 'market|shop|craft|store', fallback: 'samir' },
      { name: 'Moussa', role: 'jeune voyageur dakarois toujours prêt à aider', mission: 'chemin', paper: 'moussa', sideFaces: 'right', height: 1.8, fallback: 'samir' },
    ],
  },
  munich: {
    label: 'Munich · Marienplatz', flag: '🇩🇪',
    lat: 48.1373, lon: 11.5754, geo: 'de', lang: 'de-DE',
    sky: [0xe6eef8, 0x4a8fe0], fog: 0xdfe6ee, fogNear: 100, fogFar: 1000, tint: 0xffffff,
    palette: { wall: [0xf0e4cc, 0xe8d8b8, 0xf4ecdc, 0xdcccac], roof: 0xb4543c, ground: 0xd6d0c6, road: 0xa09a92 },
    sun: { color: 0xfff2dc, intensity: 2.2, dir: [0.4, 1.1, 0.5] },
    npc: [
      { name: 'Lukas', role: 'ingénieur munichois qui adore voyager et parler de trains', mission: 'chemin', paper: 'lukas', height: 1.8, fallback: 'samir' },
      { name: 'Dieter', role: 'grand-père bavarois jovial, photographe amateur', mission: 'commander', paper: 'dieter', height: 1.74, shop: 'cafe|beer|restaurant|bakery', fallback: 'samir' },
    ],
  },
  londres: {
    label: 'Londres · Covent Garden', flag: '🇬🇧',
    lat: 51.5117, lon: -0.1233, geo: 'gb', lang: 'en-GB',
    sky: [0xe4e8ee, 0x7da2cc], fog: 0xd8dde4, fogNear: 90, fogFar: 900, tint: 0xf6f8ff,
    palette: { wall: [0xc98e72, 0xb87a62, 0xe0d6c4, 0xa86a52], roof: 0x5c6470, ground: 0xcdc8c0, road: 0x8e8a86 },
    sun: { color: 0xfff0e0, intensity: 2.0, dir: [0.5, 1.0, 0.45] }, hemi: 1.0,
    npc: [
      { name: 'Beatrice', role: 'grand-mère londonienne très polie, qui adore le thé et les bonnes manières', mission: 'commander', paper: 'beatrice', height: 1.62, shop: 'cafe|tea|restaurant|bakery', fallback: 'scheherazade' },
      { name: 'Chloe', role: 'ado américaine en voyage scolaire à Londres, dessine tout dans son carnet', mission: 'presenter', paper: 'chloe', height: 1.6, lang: 'en-US', fallback: 'scheherazade' },
    ],
  },
};

// la guide et le reste des réglages communs à chaque ville
// le décor peint de Tokyo reprend les habitants de Tokyo
CITIES.tokyopeint.npc = CITIES.tokyo.npc.map((n) => ({ ...n }));
for (const c of Object.values(CITIES)) {
  c.npc.unshift({ ...GUIDE, ...(c.guide || {}) });
  const L = LANGS[c.lang];
  c.langName = L.name; c.phonetic = L.phonetic; c.translateTo = L.tr;
}

// le héros : ton voyageur dessiné, ou le personnage 3D (réglage ⚙️)
export const HERO_PAPER = { id: 'voyageur', height: 1.72, name: 'Azur' };

// Réglages partagés avec l'appli Shérazade 3D (même site => même stockage) : clé Gemini et clé Google Maps.
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// missions du quotidien, choisies selon le rôle du PNJ
export const MISSIONS = {
  commander: 'commander quelque chose (boisson, plat, produit) et payer',
  negocier: 'négocier le prix d\'un article jusqu\'à obtenir une réduction',
  chemin: 'demander son chemin vers un lieu célèbre du quartier et comprendre la réponse',
  presenter: 'se présenter et faire connaissance (prénom, pays, ce qu\'on visite)',
  guide: 'demander à Shérazade conseil : qui aller voir, quoi dire, comment saluer dans la langue de la ville',
  // Tokyo · Daimon (anglais)
  distributeur: 'demander comment marchent les distributeurs (pièces, carte IC Suica), choisir une boisson chaude ou froide et la payer',
  konbini: 'acheter un onigiri et une boisson au konbini, dire si on veut un sac et le faire réchauffer, puis payer',
  ramen: 'lire le menu, commander un ramen (bouillon, taille, garniture), puis demander l\'addition',
  tour: 'expliquer à la touriste perdue le chemin vers la tour de Tokyo (tout droit sur l\'avenue, passer sous la grande porte rouge du Daimon, puis à droite après le temple Zōjō-ji)',
  photo: 'parler de Tokyo avec le photographe, se présenter, dire d\'où on vient et ce qu\'on aime dans sa ville',
};

// clés du fichier .env (facultatif) : VITE_GEMINI_KEY, VITE_GOOGLE_MAPS_KEY
const ENV = import.meta.env || {};

export function loadKeys() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('sz3d') || '{}') || {}; } catch (_) {}
  const gemini = s.key || ENV.VITE_GEMINI_KEY || '', gmaps = s.gkey || ENV.VITE_GOOGLE_MAPS_KEY || '';
  return { gemini, gmaps, useGoogle: s.g3d !== false && !!gmaps, level: s.owLevel || 'A2', hero: s.owStyle || '3d' };
}
export function saveKeys({ gemini, gmaps, useGoogle, level, hero }) {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('sz3d') || '{}') || {}; } catch (_) {}
  if (gemini !== undefined) s.key = gemini;
  if (gmaps !== undefined) s.gkey = gmaps;
  if (useGoogle !== undefined) s.g3d = useGoogle;
  if (level !== undefined) s.owLevel = level;
  if (hero !== undefined) s.owStyle = hero; // '3d' (animés, par défaut) ou 'dessin'
  localStorage.setItem('sz3d', JSON.stringify(s));
}

export const MOBILE = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);

