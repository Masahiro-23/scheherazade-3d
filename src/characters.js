// Built-in characters (adults and children from several countries), and the voices Gemini can use.

export const COUNTRIES = {
  contes: { label: 'Contes', flag: '✨' },
  tn: { label: 'Tunisie', flag: '🇹🇳' },
  ma: { label: 'Maroc', flag: '🇲🇦' },
  fr: { label: 'France', flag: '🇫🇷' },
  gb: { label: 'Angleterre', flag: '🇬🇧' },
  de: { label: 'Allemagne', flag: '🇩🇪' },
  jp: { label: 'Japon', flag: '🇯🇵' },
  es: { label: 'Espagne', flag: '🇪🇸' },
  dz: { label: 'Algérie', flag: '🇩🇿' },
  cn: { label: 'Chine', flag: '🇨🇳' },
  sn: { label: 'Sénégal', flag: '🇸🇳' },
  it: { label: 'Italie', flag: '🇮🇹' },
  us: { label: 'États-Unis', flag: '🇺🇸' },
};

// Which country goes with each language (for "outfit matching the language")
// Continents, to find the characters by origin
export const CONTINENTS = [
  { id: 'afrique', label: 'Afrique', icon: '🌍', countries: ['tn', 'ma', 'dz', 'sn'] },
  { id: 'europe', label: 'Europe', icon: '🏰', countries: ['fr', 'gb', 'de', 'es', 'it'] },
  { id: 'asie', label: 'Asie', icon: '🌏', countries: ['jp', 'cn'] },
  { id: 'amerique', label: 'Amérique', icon: '🌎', countries: ['us'] },
  { id: 'contes', label: 'Contes', icon: '✨', countries: ['contes'] },
];

export const LANG_COUNTRY = { us: 'us', en: 'gb', fr: 'fr', es: 'es', ma: 'ma', tn: 'tn', dz: 'dz', ja: 'jp', de: 'de', zh: 'cn', it: 'it', ar: null };

const F_FILE = 'models/scheherazade.vrm';
const M_FILE = 'models/samir.vrm';
const F_CREDIT = 'Modèle 3D de base « VRM1 Constraint Twist Sample » © pixiv Inc. (VRM Public License 1.0)';
const M_CREDIT = 'Modèle 3D de base « Seed-san » © VirtualCast, Inc. (VRM Public License 1.0)';
const M_HIDE = ['robo_arm', 'arm_mat', 'arm_plastic', 'armgear_plastic', 'backpack', 'anim_logo', 'green_emit', 'robo_face', 'wear_metal', 'glass'];

// base: 'f' (girl model) or 'm' (boy model); age: 'adult' | 'child'
function person(id, name, country, base, age, o) {
  const child = age === 'child';
  return {
    id, name, country, base, age,
    file: base === 'f' ? F_FILE : M_FILE,
    credit: base === 'f' ? F_CREDIT : M_CREDIT,
    hide: base === 'f' ? [] : M_HIDE,
    scale: child ? (base === 'f' ? 0.76 : 0.72) : 1,
    headScale: child ? (base === 'f' ? 1.1 : 1.14) : 1,
    costume: country,
    outfits: [],
    ...o,
  };
}

const LIST = [
  // ---- tales ----
  person('scheherazade', 'Scheherazade', 'contes', 'f', 'adult', {
    img: 'portraits/scheherazade.webp', voice: 'Aoede', story: true, costume: 'nuit',
    persona: 'a young storyteller and language teacher with a calm, musical voice and a playful sense of humour.',
    outfits: [
      { id: 'nuit', label: 'Nuit d’Orient', parts: { Tops: '#2f4fb8', Bottoms: '#1b2050', Shoes: '#c9a040', Hair: '#3a2418', HairBack: '#3a2418' } },
      { id: 'or', label: 'Or du désert', parts: { Tops: '#e0b25a', Bottoms: '#6b3f1f', Shoes: '#4a2a14', Hair: '#24160f', HairBack: '#24160f' } },
      { id: 'emeraude', label: 'Émeraude', parts: { Tops: '#1f8f72', Bottoms: '#163238', Shoes: '#e8e2d0', Hair: '#2c1c14', HairBack: '#2c1c14' } },
      { id: 'rose', label: 'Rose poudré', parts: { Tops: '#e7a1b8', Bottoms: '#f1e7ea', Shoes: '#f5f5f5', Hair: '#6b4330', HairBack: '#6b4330' } },
      { id: 'noir', label: 'Noir élégant', parts: { Tops: '#26262c', Bottoms: '#121216', Shoes: '#121216', Hair: '#121014', HairBack: '#121014' } },
    ],
  }),
  person('samir', 'Samir', 'contes', 'm', 'adult', {
    img: 'portraits/samir.webp', voice: 'Orus', beard: true, costume: 'orig',
    persona: 'a friendly young man with a short beard, relaxed, funny and encouraging.',
    outfits: [
      { id: 'nuit', label: 'Bleu nuit', parts: { huku_bake: '#3a4f9a', wear: '#3a4f9a' } },
      { id: 'sable', label: 'Sable', parts: { huku_bake: '#cdb48a', wear: '#cdb48a' } },
      { id: 'noir', label: 'Noir', parts: { huku_bake: '#2a2a30', wear: '#2a2a30', hair: '#141214' } },
    ],
  }),
  person('salim', 'Salim', 'contes', 'm', 'adult', {
    img: 'portraits/salim.webp', voice: 'Algieba', costume: 'salim', skin: 'tan', hair: '#6b3fa0',
    persona: 'a cheerful, adventurous prince of the tales who has sailed the seven seas; generous, confident and full of funny travel stories.',
  }),
  // tale animals and fairies: pictures only (no 3D version)
  person('moka', 'Moka', 'contes', 'm', 'adult', { img: 'portraits/moka.webp', no3d: true, kind: 'chat', voice: 'Achird', vstyle: 'a posh, well-mannered cat’s voice, a little vain and theatrical, with playful purrs in the rhythm', persona: 'a well-mannered tabby cat in a waistcoat and tie, curious, a little vain and very funny, who loves naps, fish and good manners.' }),
  person('kitsu', 'Kitsu', 'contes', 'm', 'adult', { img: 'portraits/kitsu.webp', no3d: true, kind: 'renard', voice: 'Zubenelgenubi', vstyle: 'a sly, playful, mischievous voice, light and teasing, like a clever fox', persona: 'a clever fox from old Japanese tales who loves riddles, tricks and travelling, always kind in the end.' }),
  person('garou', 'Garou', 'contes', 'm', 'adult', { img: 'portraits/garou.webp', no3d: true, kind: 'loup', voice: 'Algenib', vstyle: 'a deep, gravelly but gentle voice, slow and reassuring, like a kind big wolf', persona: 'a big grey wolf, a gentle ranger of the northern forests who looks scary but is warm, wise and protective.' }),
  person('pompon', 'Pompon', 'contes', 'm', 'child', { img: 'portraits/pompon.webp', no3d: true, kind: 'lapin', voice: 'Puck', vstyle: 'a very fast, excited, high-energy little rabbit’s voice, always out of breath with enthusiasm', persona: 'a young adventurer rabbit with aviator goggles and a red scarf, fast, brave and always excited about the next journey.' }),
  person('sultan', 'Sultan', 'contes', 'm', 'adult', { img: 'portraits/sultan.webp', no3d: true, kind: 'lion', voice: 'Alnilam', vstyle: 'a deep, slow, regal lion’s voice, proud and noble, with a soft rumble', persona: 'a noble lion king in a red and gold robe, proud but fair, who teaches courage and loves good stories.' }),
  person('bambou', 'Bambou', 'contes', 'm', 'adult', { img: 'portraits/bambou.webp', no3d: true, kind: 'panda', voice: 'Umbriel', vstyle: 'a slow, very calm, round and kind voice, like a peaceful old panda master', persona: 'a calm, kind panda traveller and kung fu master who loves bamboo tea, dumplings and patient advice.' }),
  person('marine', 'Marine', 'contes', 'f', 'child', { img: 'portraits/marine.webp', no3d: true, kind: 'fée de l’eau', voice: 'Achernar', persona: 'a little water fairy, gentle and dreamy, who lives in a lagoon and loves the sea, rain and dolphins.' }),
  person('flamme', 'Flamme', 'contes', 'f', 'child', { img: 'portraits/flamme.webp', no3d: true, kind: 'fée du feu', voice: 'Autonoe', persona: 'a little fire fairy, energetic, brave and a bit impatient, who loves dancing, the sun and spicy food.' }),
  person('brise', 'Brise', 'contes', 'f', 'child', { img: 'portraits/brise.webp', no3d: true, kind: 'fée de l’air', voice: 'Zephyr', persona: 'a little air fairy, light and playful, who rides the wind, loves birds, kites and clouds.' }),
  person('nyx', 'Nyx', 'contes', 'f', 'child', { img: 'portraits/nyx.webp', no3d: true, kind: 'fée de la nuit', voice: 'Despina', persona: 'a little night fairy, calm and mysterious, who loves the moon, stars and bedtime stories.' }),
  person('aurore', 'Aurore', 'contes', 'f', 'child', { img: 'portraits/aurore.webp', no3d: true, kind: 'fée de la lumière', voice: 'Laomedeia', persona: 'a little light fairy, sunny and kind, who wakes up the morning and loves flowers, colours and smiles.' }),
  person('givre', 'Givre', 'contes', 'f', 'child', { img: 'portraits/givre.webp', no3d: true, kind: 'fée des glaces', voice: 'Leda', persona: 'a little ice fairy with crystal wings, shy at first then very sweet, who loves snow, winter and hot chocolate.' }),
  // ---- Tunisia ----
  person('hedi', 'Hédi', 'tn', 'm', 'adult', { img: 'portraits/hedi.webp', voice: 'Charon', skin: 'olive', hair: '#1c130e', persona: 'a warm, joking man from Sidi Bou Said near Tunis who loves the sea, mint tea and good conversation.' }),
  person('amira', 'Amira', 'tn', 'f', 'adult', { img: 'portraits/amira.webp', voice: 'Sulafat', skin: 'olive', hair: '#2a1a12', persona: 'a bright, kind young woman from Tunis, proud of her country’s food, music and history.' }),
  person('youssef', 'Youssef', 'tn', 'm', 'child', { img: 'portraits/youssef.webp', voice: 'Puck', skin: 'olive', hair: '#1c130e', persona: 'a lively 9-year-old boy from Sousse who loves football and the beach.' }),
  person('ons', 'Ons', 'tn', 'f', 'child', { img: 'portraits/ons.webp', voice: 'Leda', skin: 'olive', hair: '#3a2416', persona: 'a curious 8-year-old girl from Tunis who loves drawing and her grandmother’s stories.' }),
  // ---- Morocco ----
  person('karim', 'Karim', 'ma', 'm', 'adult', { img: 'portraits/karim.webp', voice: 'Orus', beard: true, skin: 'tan', hair: '#17110c', persona: 'a calm, generous man from Fès, a craftsman who loves the medina and welcoming guests.' }),
  person('zineb', 'Zineb', 'ma', 'f', 'adult', { img: 'portraits/zineb.webp', voice: 'Kore', skin: 'tan', hair: '#1f140e', persona: 'an elegant, cheerful young woman from Marrakech who loves cooking, gardens and travel.' }),
  person('ilyas', 'Ilyas', 'ma', 'm', 'child', { img: 'portraits/ilyas.webp', voice: 'Fenrir', skin: 'tan', hair: '#1a120c', persona: 'an energetic 9-year-old boy from Casablanca who loves football and video games.' }),
  person('salma', 'Salma', 'ma', 'f', 'child', { img: 'portraits/salma.webp', voice: 'Laomedeia', skin: 'tan', hair: '#2a1a10', persona: 'a sweet, chatty 8-year-old girl from Rabat who loves cats and singing.' }),
  // ---- France ----
  person('louis', 'Louis', 'fr', 'm', 'adult', { img: 'portraits/louis.webp', voice: 'Iapetus', skin: 'light', hair: '#5a3a22', persona: 'a friendly man from Brittany who loves the sea, crêpes and telling old legends.' }),
  person('camille', 'Camille', 'fr', 'f', 'adult', { img: 'portraits/camille.webp', voice: 'Despina', skin: 'light', hair: '#7a4a2a', persona: 'a smiling young woman from Paris who loves books, cinema and cafés.' }),
  person('hugo', 'Hugo', 'fr', 'm', 'child', { img: 'portraits/hugo.webp', voice: 'Puck', skin: 'light', hair: '#8a5a32', persona: 'a playful 9-year-old boy from Lyon who loves bikes and dinosaurs.' }),
  person('lea', 'Léa', 'fr', 'f', 'child', { img: 'portraits/lea.webp', voice: 'Leda', skin: 'light', hair: '#a8743e', persona: 'a cheerful 8-year-old girl from Nice who loves dancing and the beach.' }),
  // ---- England ----
  person('oliver', 'Oliver', 'gb', 'm', 'adult', { img: 'portraits/oliver.webp', voice: 'Sadaltager', skin: 'fair', hair: '#9a7440', persona: 'a polite, witty man from the English countryside who loves tea, gardens and dry jokes.' }),
  person('charlotte', 'Charlotte', 'gb', 'f', 'adult', { img: 'portraits/charlotte.webp', voice: 'Erinome', skin: 'fair', hair: '#d8b46a', persona: 'a lively young woman from London who loves music, markets and long walks.' }),
  person('harry', 'Harry', 'gb', 'm', 'child', { img: 'portraits/harry.webp', voice: 'Fenrir', skin: 'fair', hair: '#b8582a', persona: 'a cheeky 9-year-old boy from Manchester who loves football and riddles.' }),
  person('lily', 'Lily', 'gb', 'f', 'child', { img: 'portraits/lily.webp', voice: 'Zephyr', skin: 'fair', hair: '#e2c27a', persona: 'a dreamy 8-year-old girl from Oxford who loves ponies and fairy tales.' }),
  // ---- Germany ----
  person('lukas', 'Lukas', 'de', 'm', 'adult', { img: 'portraits/lukas.webp', voice: 'Schedar', skin: 'fair', hair: '#b8944e', persona: 'a friendly man from Bavaria who loves mountains, hiking and making people laugh.' }),
  person('greta', 'Greta', 'de', 'f', 'adult', { img: 'portraits/greta.webp', voice: 'Callirrhoe', skin: 'fair', hair: '#e3c37c', persona: 'a warm, organised young woman from Munich who loves baking and music.' }),
  person('felix', 'Felix', 'de', 'm', 'child', { img: 'portraits/felix.webp', voice: 'Puck', skin: 'fair', hair: '#d8b060', persona: 'a curious 9-year-old boy from Berlin who loves building things and space.' }),
  person('mia', 'Mia', 'de', 'f', 'child', { img: 'portraits/mia.webp', voice: 'Leda', skin: 'fair', hair: '#f0d08a', persona: 'a happy 8-year-old girl from Hamburg who loves animals and drawing.' }),
  // ---- Japan ----
  person('yukito', 'Yukito', 'jp', 'm', 'adult', { img: 'portraits/yukito.webp', voice: 'Umbriel', skin: 'warm', hair: '#101014', persona: 'a calm, kind young man from Kyoto, polite and gently funny, who loves tea ceremonies, manga and his city’s temples.' }),
  person('sakura', 'Sakura', 'jp', 'f', 'adult', { img: 'portraits/sakura.webp', voice: 'Aoede', skin: 'warm', hair: '#121016', persona: 'a graceful, cheerful young woman from Tokyo who loves cherry blossoms, food and music.' }),
  person('haruto', 'Haruto', 'jp', 'm', 'child', { img: 'portraits/haruto.webp', voice: 'Fenrir', skin: 'warm', hair: '#141218', persona: 'an excited 9-year-old boy from Osaka who loves trains and anime.' }),
  person('hina', 'Hina', 'jp', 'f', 'child', { img: 'portraits/hina.webp', voice: 'Laomedeia', skin: 'warm', hair: '#16131a', persona: 'a sweet 8-year-old girl from Nara who loves deer and origami.' }),
  // ---- Spain ----
  person('javier', 'Javier', 'es', 'm', 'adult', { img: 'portraits/javier.webp', voice: 'Algieba', skin: 'olive', hair: '#1a120d', persona: 'a charming, warm man from Seville who loves flamenco guitar and long family dinners.' }),
  person('lucia', 'Lucía', 'es', 'f', 'adult', { img: 'portraits/lucia.webp', voice: 'Autonoe', vstyle: 'a bright, passionate young woman’s voice, quick and expressive, with laughter in it', skin: 'olive', hair: '#24160e', persona: 'a passionate, funny young woman from Granada who loves dancing and the Alhambra.' }),
  person('carmen', 'Carmen', 'es', 'f', 'child', { img: 'portraits/carmen.webp', voice: 'Zephyr', skin: 'olive', hair: '#2a1a10', persona: 'a joyful 8-year-old girl from Valencia who loves oranges, the beach and flamenco.' }),
  // ---- Algeria ----
  person('rachid', 'Rachid', 'dz', 'm', 'adult', { img: 'portraits/rachid.webp', voice: 'Sadachbia', vstyle: 'a lively, warm, slightly hoarse man’s voice from Algiers, quick and full of humour', beard: true, skin: 'tan', hair: '#16100b', persona: 'a warm, funny man from Algiers who loves chaâbi music, football and the Casbah, and who has family in Kabylie.' }),
  person('lynda', 'Lynda', 'dz', 'f', 'adult', { img: 'portraits/lynda.webp', voice: 'Autonoe', skin: 'olive', hair: '#2a1a10', persona: 'a bright, welcoming young woman from Tizi Ouzou in Kabylie who loves her mountains, olive oil and Kabyle songs.' }),
  person('idir', 'Idir', 'dz', 'm', 'child', { img: 'portraits/idir.webp', voice: 'Puck', skin: 'tan', hair: '#1a120c', persona: 'a joyful 9-year-old Kabyle boy from a mountain village near Tizi Ouzou who loves football, goats and his grandfather’s tales.' }),
  person('thiziri', 'Thiziri', 'dz', 'f', 'child', { img: 'portraits/thiziri.webp', voice: 'Leda', skin: 'tan', hair: '#24160e', persona: 'a sunny 8-year-old Kabyle girl (her name means “moonlight”) who loves colourful dresses, jewellery and singing.' }),
  // ---- China ----
  person('wei', 'Wei', 'cn', 'm', 'adult', { img: 'portraits/wei.webp', voice: 'Rasalgethi', skin: 'warm', hair: '#0f0f12', persona: 'a calm, kind man from Beijing who loves tea, calligraphy and walking on the Great Wall.' }),
  person('mei', 'Mei', 'cn', 'f', 'adult', { img: 'portraits/mei.webp', voice: 'Pulcherrima', skin: 'warm', hair: '#111015', persona: 'a lively young woman from Shanghai who loves food, lanterns and teaching people her language.' }),
  person('xiaolong', 'Xiaolong', 'cn', 'm', 'child', { img: 'portraits/xiaolong.webp', voice: 'Fenrir', skin: 'warm', hair: '#121216', persona: 'an excited 9-year-old boy from Chengdu (his name means “little dragon”) who loves pandas, kung fu and dumplings.' }),
  person('lanlan', 'Lanlan', 'cn', 'f', 'child', { img: 'portraits/lanlan.webp', voice: 'Laomedeia', skin: 'warm', hair: '#1a1416', persona: 'a sweet 8-year-old girl from Hangzhou who loves her fan, kites and the Lantern Festival.' }),
  // ---- Senegal ----
  person('moussa', 'Moussa', 'sn', 'm', 'adult', { img: 'portraits/moussa.webp', voice: 'Charon', vstyle: 'a deep, warm, smiling man’s voice, calm and generous', beard: true, skin: 'dark', hair: '#0e0a08', persona: 'a warm, smiling man from Dakar who loves the ocean, football, mbalax music and teranga, the Senegalese art of hospitality.' }),
  person('aminata', 'Aminata', 'sn', 'f', 'adult', { img: 'portraits/aminata.webp', voice: 'Kore', skin: 'dark', hair: '#0e0a08', persona: 'an elegant, confident young woman from Saint-Louis in Senegal who loves fashion, thieboudienne and dancing sabar.' }),
  person('malik', 'Malik', 'sn', 'm', 'child', { img: 'portraits/malik.webp', voice: 'Fenrir', skin: 'dark', hair: '#0e0a08', persona: 'a joyful 9-year-old boy from Dakar who loves football, drums and baobab trees.' }),
  person('aya', 'Aya', 'sn', 'f', 'child', { img: 'portraits/aya.webp', voice: 'Leda', skin: 'dark', hair: '#0e0a08', persona: 'a bright 8-year-old girl from Ziguinchor who loves singing, colourful dresses and mango juice.' }),
];

export const CHARACTERS = Object.fromEntries(LIST.map((c) => [c.id, c]));
export const CHARACTER_ORDER = LIST.map((c) => c.id);
// people met only in the Balade, drawn as real 3D characters (blinking, lip-sync, gestures),
// not in the hologram roster
export const WORLD_PEOPLE = [
  person('leila', 'Leïla', 'ma', 'f', 'adult', { npc3d: true, worldOnly: true, voice: 'Aoede', skin: 'tan', hair: '#24160d', persona: 'a lively orange seller in the Marrakech souk, warm, quick-witted, proud of her fruit.' }),
];
for (const c of WORLD_PEOPLE) CHARACTERS[c.id] = c;

export const DECORS = [
  { id: 'nuit', label: 'Nuit étoilée', file: null },
  { id: 'holo', label: 'Salle hologramme', file: 'decors/holo.jpg' },
  { id: 'tn', label: 'Tunisie', file: 'decors/tn.jpg' },
  { id: 'ma', label: 'Maroc', file: 'decors/ma.jpg' },
  { id: 'dz', label: 'Algérie, terrasse', file: 'decors/dz.jpg' },
  { id: 'fr', label: 'France', file: 'decors/fr.jpg' },
  { id: 'gb', label: 'Angleterre', file: 'decors/gb.jpg' },
  { id: 'de', label: 'Allemagne', file: 'decors/de.jpg' },
  { id: 'jp', label: 'Japon', file: 'decors/jp.jpg' },
  { id: 'cn', label: 'Chine, salon de thé', file: 'decors/cn.jpg' },
  { id: 'es', label: 'Espagne', file: 'decors/es.jpg' },
  { id: 'souk', label: 'Souk de Marrakech', file: 'decors/souk.jpg' },
  { id: 'desert', label: 'Bivouac dans le désert', file: 'decors/desert.jpg' },
  { id: 'boulangerie', label: 'Boulangerie à Paris', file: 'decors/boulangerie.jpg' },
  { id: 'tokyo', label: 'Tokyo la nuit', file: 'decors/tokyo.jpg' },
  { id: 'izakaya', label: 'Japon, izakaya', file: 'decors/izakaya.jpg' },
  { id: 'ryokan', label: 'Japon, ryokan', file: 'decors/ryokan.jpg' },
  { id: 'piazza', label: 'Italie, piazza', file: 'decors/piazza.jpg' },
  { id: 'it', label: 'Italie, trattoria', file: 'decors/it.jpg' },
  { id: 'mx', label: 'Mexique, cantina', file: 'decors/mx.jpg' },
  { id: 'in', label: 'Inde, palais', file: 'decors/in.jpg' },
  { id: 'terrasse', label: 'Tunisie, terrasse la nuit', file: 'decors/terrasse.jpg' },
  { id: 'chaouen', label: 'Maroc, Chefchaouen', file: 'decors/chaouen.jpg' },
  { id: 'kasbah', label: 'Maroc, kasbah', file: 'decors/kasbah.jpg' },
  { id: 'oasis', label: 'Oasis', file: 'decors/oasis.jpg' },
  { id: 'marche', label: 'Marché couvert', file: 'decors/marche.jpg' },
  { id: 'tapas', label: 'Espagne, bar à tapas', file: 'decors/tapas.jpg' },
  { id: 'aeroport', label: 'Aéroport', file: 'decors/aeroport.jpg' },
  { id: 'hotel', label: 'Hall d’hôtel', file: 'decors/hotel.jpg' },
  { id: 'bureau', label: 'Bureau en ville', file: 'decors/bureau.jpg' },
  { id: 'medecin', label: 'Cabinet médical', file: 'decors/medecin.jpg' },
  { id: 'foret', label: 'Forêt enchantée', file: 'decors/foret.jpg' },
  { id: 'grotte', label: 'Grotte de cristal', file: 'decors/grotte.jpg' },
  { id: 'temple', label: 'Temple du feu', file: 'decors/temple.jpg' },
];
// countries without a landscape yet use the starry night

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
  ['Autonoe', 'f', 'vive'], ['Pulcherrima', 'f', 'franche'], ['Enceladus', 'm', 'chuchotée'], ['Rasalgethi', 'm', 'posée et claire'],
  ['Alnilam', 'm', 'ferme'], ['Sadachbia', 'm', 'vive'],
];

// Several of Hakim's pictures for the same character: chosen in the Outfits tab like clothes.
export const PIC_VARIANTS = {
  hedi: [['hedi', 'Gilet bordeaux'], ['hedi2', 'Gilet brodé']],
  louis: [['louis', 'Hologramme bleu'], ['louis2', 'Marinière en couleurs']],
  yukito: [['yukito', 'Kimono'], ['yukito2', 'Kimono, autre version']],
  sakura: [['sakura', 'Kimono rose'], ['sakura2', 'Kimono, autre version']],
  javier: [['javier', 'Costume andalou'], ['javier2', 'Costume, autre version']],
  karim: [['karim', 'Djellaba'], ['karim2', 'Djellaba, autre version']],
  rachid: [['rachid', 'Burnous blanc'], ['rachid2', 'Tenue kabyle']],
  lynda: [['lynda', 'Robe kabyle'], ['lynda2', 'Robe kabyle, autre version']],
  wei: [['wei', 'Veste chinoise'], ['wei2', 'Hanfu bleu']],
  mei: [['mei', 'Qipao rouge'], ['mei2', 'Hanfu rose']],
};
