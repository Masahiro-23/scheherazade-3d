// Les villes du jeu : coordonnées GPS demandées, langue parlée par les habitants, ambiance de rendu.
// `geo` = carte libre (Overture Maps / OpenStreetMap) livrée avec le jeu, utilisée quand Google 3D n'est pas disponible.
export const CITIES = {
  marrakech: {
    label: 'Marrakech · Souk',
    lat: 31.6258, lon: -7.9891,
    geo: 'ma',
    lang: 'ar-MA', langName: 'darija marocaine', translateTo: 'français',
    // phonétique en lettres latines (arabizi) pour lire la darija
    phonetic: 'transcription latine simple (arabizi) de la réplique en darija',
    // soleil haut doré, ombres chaudes, légère brume ocre
    sky: [0xf3c98e, 0x6fb0e8], fog: 0xe9c48f, fogNear: 60, fogFar: 650,
    palette: { wall: [0xdcaa82, 0xd0946e, 0xe6bc98, 0xc98a66], roof: 0xb87a5c, ground: 0xead3ae, road: 0xd9b88e },
    sun: { color: 0xffd79a, intensity: 2.8, dir: [-0.35, 1.6, 0.25] },
    npc: [
      { name: 'Driss', role: "marchand d'épices du souk", mission: 'negocier', model: 'npc_marrakech', fallback: 'samir' },
      { name: 'Khadija', role: 'vendeuse de thé à la menthe', mission: 'commander', model: 'npc_marrakech_2', fallback: 'scheherazade' },
      { name: 'Youssef', role: 'artisan maroquinier qui vend des babouches', mission: 'chemin', model: 'npc_marrakech_3', fallback: 'samir' },
    ],
  },
  paris: {
    label: 'Paris · Tour Eiffel',
    lat: 48.8584, lon: 2.2945,
    geo: 'eiffel',
    lang: 'fr-FR', langName: 'français', translateTo: 'anglais',
    phonetic: 'prononciation simplifiée de la réplique (syllabes, liaisons marquées par _ )',
    // fin de matinée claire, ciel bleu vif, contraste net
    sky: [0xd8ecff, 0x2f86ea], fog: 0xd6e6f5, fogNear: 120, fogFar: 1100,
    palette: { wall: [0xe8dcc3, 0xddd0b4, 0xf0e6d0, 0xd4c4a4], roof: 0x6f7c8c, ground: 0xd8d2c2, road: 0x9a9690 },
    sun: { color: 0xfff4e2, intensity: 2.1, dir: [0.55, 1.1, 0.5] }, hemi: 0.85,
    npc: [
      { name: 'Camille', role: 'serveuse dans un café près du Champ-de-Mars', mission: 'commander', model: 'npc_paris', fallback: 'scheherazade' },
      { name: 'Hugo', role: 'vendeur de crêpes et de souvenirs', mission: 'negocier', model: 'npc_paris_2', fallback: 'samir' },
      { name: 'Margaux', role: 'guide qui connaît toute l\'histoire de la tour Eiffel', mission: 'chemin', model: 'npc_paris_3', fallback: 'scheherazade' },
    ],
  },
  tokyo: {
    label: 'Tokyo · Shibuya',
    lat: 35.6595, lon: 139.7004,
    geo: 'shibuya',
    lang: 'ja-JP', langName: 'japonais', translateTo: 'français',
    phonetic: 'romaji (transcription Hepburn) de la réplique',
    // crépuscule bleu-orangé, néons
    sky: [0xff9a62, 0x34478f], fog: 0xb98a95, fogNear: 70, fogFar: 800,
    palette: { wall: [0xd8d2da, 0xc4c8d6, 0xe8e2e6, 0xb6bccc], roof: 0x6d7588, ground: 0xd9d2cc, road: 0x8c8e98 },
    sun: { color: 0xffa575, intensity: 2.6, dir: [0.85, 0.45, -0.4] }, hemi: 1.35,
    npc: [
      { name: 'Haruto', role: 'commerçant d\'une boutique de snacks à Shibuya', mission: 'commander', model: 'npc_tokyo', fallback: 'samir' },
      { name: 'Hina', role: 'serveuse dans un café de Shibuya', mission: 'presenter', model: 'npc_tokyo_2', fallback: 'scheherazade' },
      { name: 'Aoi', role: 'étudiante qui attend une amie près du carrefour', mission: 'chemin', model: 'npc_tokyo_3', fallback: 'scheherazade' },
    ],
  },
};

// Réglages partagés avec l'appli Shérazade 3D (même site => même stockage) : clé Gemini et clé Google Maps.
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// missions du quotidien, choisies selon le rôle du PNJ
export const MISSIONS = {
  commander: 'commander quelque chose (boisson, plat, produit) et payer',
  negocier: 'négocier le prix d\'un article jusqu\'à obtenir une réduction',
  chemin: 'demander son chemin vers un lieu célèbre du quartier et comprendre la réponse',
  presenter: 'se présenter et faire connaissance (prénom, pays, ce qu\'on visite)',
};

// clés du fichier .env (facultatif) : VITE_GEMINI_KEY, VITE_GOOGLE_MAPS_KEY
const ENV = import.meta.env || {};

export function loadKeys() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('sz3d') || '{}') || {}; } catch (_) {}
  const gemini = s.key || ENV.VITE_GEMINI_KEY || '', gmaps = s.gkey || ENV.VITE_GOOGLE_MAPS_KEY || '';
  return { gemini, gmaps, useGoogle: s.g3d !== false && !!gmaps, level: s.owLevel || 'A2' };
}
export function saveKeys({ gemini, gmaps, useGoogle, level }) {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('sz3d') || '{}') || {}; } catch (_) {}
  if (gemini !== undefined) s.key = gemini;
  if (gmaps !== undefined) s.gkey = gmaps;
  if (useGoogle !== undefined) s.g3d = useGoogle;
  if (level !== undefined) s.owLevel = level;
  localStorage.setItem('sz3d', JSON.stringify(s));
}

export const MOBILE = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);

