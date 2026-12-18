// Tous les fichiers du jeu au même endroit. Les chemins sont relatifs à la page (dossier public/ en dev).
// Règle : jamais de cube à la place d'un fichier manquant. Si un modèle manque, on prend un autre VRAI
// modèle (les personnages VRM de l'appli Shérazade 3D) et l'écran de diagnostic dit ce qui manque.
const FB = import.meta.env.DEV ? 'fallback/' : '../models/';

export const MANIFEST = {
  hero: {
    label: 'Héros (ton voyageur)',
    files: ['models/hero.glb', 'models/hero.vrm'],
    fallback: FB + 'samir.vrm',
    hint: 'Tripo3D / Meshy (image → .glb) ou VRoid Studio (.vrm)',
  },
  animations: {
    label: 'Animations du héros (Mixamo, « In Place »)',
    files: { idle: 'animations/idle', walk: 'animations/walk', run: 'animations/run', jump: 'animations/jump', talking: 'animations/talking' },
    ext: ['glb', 'fbx'],
    // bibliothèque de mouvements capturés (idle / walk / run au format Mixamo) livrée avec le jeu,
    // reciblée automatiquement sur n'importe quel VRM ou modèle Mixamo
    library: 'animations/mixamo-library.glb',
    hint: 'Mixamo : télécharge en FBX (ou convertis en .glb), coche In Place',
  },
  npc: {
    label: 'Habitants (PNJ)',
    // chaque ville cherche models/npc_<ville>.glb, npc_<ville>_2, npc_<ville>_3 (.glb ou .vrm)
    pattern: (name) => [`models/${name}.glb`, `models/${name}.vrm`],
    fallback: { samir: FB + 'samir.vrm', scheherazade: FB + 'scheherazade.vrm' },
    animPrefix: 'npc_', // animations/npc_idle.glb… sinon celles du héros / la bibliothèque
  },
  props: {
    label: 'Décors de rue (facultatif)',
    files: {
      etal: 'props/ft-stall-red.glb',
      lanterne: 'props/ft-lantern.glb',
      taxi: 'props/car-taxi.glb',
      passant: 'props/qm-Male_Casual.glb',
      passante: 'props/qw-Female_Dress.glb',
    },
    hint: 'Tripo3D / Meshy (image → .glb) ou VRoid Studio (.vrm)',
  },
  animations: {
    label: 'Animations du héros (Mixamo, « In Place »)',
    files: { idle: 'animations/idle', walk: 'animations/walk', run: 'animations/run', jump: 'animations/jump', talking: 'animations/talking' },
    ext: ['glb', 'fbx'],
    // bibliothèque de mouvements capturés (idle / walk / run au format Mixamo) livrée avec le jeu,
    // reciblée automatiquement sur n'importe quel VRM ou modèle Mixamo
    library: 'animations/mixamo-library.glb',
    hint: 'Mixamo : télécharge en FBX (ou convertis en .glb), coche In Place',
  },
  npc: {
    label: 'Habitants (PNJ)',
    // chaque ville cherche models/npc_<ville>.glb, npc_<ville>_2, npc_<ville>_3 (.glb ou .vrm)
    pattern: (name) => [`models/${name}.glb`, `models/${name}.vrm`],
    fallback: { samir: FB + 'samir.vrm', scheherazade: FB + 'scheherazade.vrm' },
    animPrefix: 'npc_', // animations/npc_idle.glb… sinon celles du héros / la bibliothèque
  },
  props: {
    label: 'Décors de rue (facultatif)',
    files: {
      spice_stall: 'props/spice_stall.glb',
      cafe_table: 'props/cafe_table.glb',
      lantern: 'props/lantern.glb',
      japanese_taxi: 'props/japanese_taxi.glb',
      car: 'props/car.glb',
      pedestrian: 'props/pedestrian.glb',
    },
    hint: 'Kenney et Quaternius (CC0), 58 modèles dans public/props/',
  },
  sounds: {
    // ambiances déjà présentes dans l'appli Shérazade 3D
    marrakech: '../sounds/amb-souk.mp3', paris: '../sounds/amb-fr.mp3', tokyo: '../sounds/amb-tokyo.mp3',
  },
};

async function exists(url) {
  try {
    const r = await fetch(url, { method: 'HEAD' });
    return r.ok && !/text\/html/.test(r.headers.get('content-type') || '');
  } catch (_) { return false; }
}

// Vérifie tous les fichiers ; renvoie la liste pour l'écran de diagnostic
export async function diagnose(cities) {
  const rows = [];
  const add = (group, name, ok, note) => rows.push({ group, name, ok, note });
  const hero = await firstOf(MANIFEST.hero.files);
  add('Héros', hero || MANIFEST.hero.files.join(' ou '), !!hero, hero ? '' : 'remplacé par le VRM Samir · ' + MANIFEST.hero.hint);
  const lib = await exists(MANIFEST.animations.library);
  for (const [k, base] of Object.entries(MANIFEST.animations.files)) {
    const f = await firstOf(MANIFEST.animations.ext.map((e) => `${base}.${e}`));
    const fromLib = !f && lib && ['idle', 'walk', 'run'].includes(k);
    add('Animations', f || `${base}.glb`, !!f, f ? '' : fromLib ? 'bibliothèque de mouvements utilisée' : k === 'jump' ? 'saut procédural' : 'gestes procéduraux');
  }
  for (const c of Object.values(cities)) {
    for (const n of c.npc) {
      const f = await firstOf(MANIFEST.npc.pattern(n.model));
      add('Habitants · ' + c.label.split(' ·')[0], f || `models/${n.model}.glb`, !!f, f ? '' : `${n.name} = VRM ${n.fallback}`);
    }
  }
  for (const [k, f] of Object.entries(MANIFEST.props.files)) {
    const ok = await exists(f);
    add('Décors (facultatif)', f, ok, ok ? '' : 'non affiché');
  }
  return rows;
}

export async function firstOf(urls) { for (const u of urls) if (await exists(u)) return u; return null; }
export { exists };
