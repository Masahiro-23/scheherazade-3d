// Open world "Balade": one real street or square per country (real map data from OpenStreetMap),
// with three characters to meet. Each character plays a short street scene (missions, words).

// Street scenes written for the walk (same shape as the scenes in scenarios.js).
export const WORLD_SCENES = [
  {
    id: 'w-gb-chemin', pose: 'stand', group: 'balade', title: 'Trouver le métro à Covent Garden', lang: 'en', char: 'oliver', decor: 'gb',
    role: 'a friendly Londoner walking through Covent Garden. The learner, a tourist, stops you in the street because they are looking for the Tube station.',
    intro: 'Oliver traverse Covent Garden. Demande-lui le chemin du métro.',
    m: [['Interpeller poliment', 'gets attention politely (excuse me / sorry to bother you)'],
      ['Demander où est le métro', 'asks where the Tube station is'],
      ['Comprendre et répéter le chemin', 'understands and repeats the directions (left, right, straight on)'],
      ['Remercier et dire au revoir', 'thanks and says goodbye']],
    words: ['Excuse me, where is the Tube? : excusez-moi, où est le métro ?', 'Go straight on : allez tout droit', 'Turn left / right : tournez à gauche / à droite'],
  },
  {
    id: 'w-gb-cafe', pose: 'stand', group: 'balade', title: 'Un café à emporter à Londres', lang: 'en', char: 'charlotte', decor: 'gb',
    role: 'the cheerful owner of a small coffee cart in Covent Garden. The learner comes to buy something.',
    intro: 'Charlotte tient un petit stand de café. Commande quelque chose à emporter.',
    m: [['Saluer et commander une boisson', 'greets and orders a drink'],
      ['Choisir la taille ou le lait', 'answers about size or milk'],
      ['Ajouter quelque chose à manger', 'adds something to eat'],
      ['Payer et remercier', 'asks the price or pays and thanks']],
    words: ['Can I have a flat white, please? : un flat white, s’il vous plaît', 'To take away : à emporter', 'How much is it? : c’est combien ?'],
  },
  {
    id: 'w-gb-harry', pose: 'stand', group: 'balade', title: 'Harry a perdu son chien', lang: 'en', char: 'harry', decor: 'gb',
    role: 'Harry, a 9-year-old English boy in Covent Garden who has lost his little dog Biscuit. You ask the learner for help, like a real child: worried, then happy.',
    intro: 'Harry cherche son chien Biscuit. Aide-le !',
    m: [['Demander ce qui ne va pas', 'asks what is wrong'],
      ['Demander à quoi ressemble le chien', 'asks what the dog looks like'],
      ['Proposer de l’aide ou une idée', 'offers help or an idea where to look'],
      ['Le rassurer', 'reassures the child']],
    words: ['What’s wrong? : qu’est-ce qui ne va pas ?', 'What does he look like? : à quoi il ressemble ?', 'Don’t worry : ne t’inquiète pas'],
  },
  {
    id: 'w-fr-chemin', pose: 'stand', group: 'balade', title: 'Se repérer à Montmartre', lang: 'fr', char: 'louis', decor: 'fr',
    role: 'a Parisian painter on the Place du Tertre in Montmartre. The learner asks you the way to the Sacré-Cœur and chats about the place.',
    intro: 'Louis peint sur la place du Tertre. Demande-lui le chemin du Sacré-Cœur.',
    m: [['Saluer poliment', 'greets politely (bonjour monsieur)'],
      ['Demander le chemin du Sacré-Cœur', 'asks the way to the Sacré-Cœur'],
      ['Faire un compliment sur sa peinture', 'compliments the painting or asks about it'],
      ['Remercier et prendre congé', 'thanks and says goodbye']],
    words: ['Pardon, pour aller au Sacré-Cœur ? : excuse me, how do I get to…', 'C’est tout près : it’s very close', 'C’est magnifique ! : it’s beautiful!'],
  },
  {
    id: 'w-fr-lea', pose: 'stand', group: 'balade', title: 'Les dessins de Léa', lang: 'fr', char: 'lea', decor: 'fr',
    role: 'Léa, a 9-year-old Parisian girl who sells her drawings of Montmartre on the square to buy a present for her mum. Talk like a real child, curious and funny.',
    intro: 'Léa vend ses dessins sur la place. Discute avec elle.',
    m: [['Lui dire bonjour et demander son prénom', 'greets and asks her name'],
      ['Demander ce qu’elle dessine', 'asks what she draws'],
      ['Demander le prix d’un dessin', 'asks the price of a drawing'],
      ['Dire d’où tu viens', 'says where they come from']],
    words: ['Tu t’appelles comment ? : what’s your name?', 'C’est combien, ce dessin ? : how much is this drawing?', 'Je viens de… : I come from…'],
  },
  {
    id: 'w-es-chemin', pose: 'stand', group: 'balade', title: 'Vers la cathédrale de Séville', lang: 'es', char: 'lucia', decor: 'es',
    role: 'a friendly sevillana walking in the Santa Cruz neighbourhood. The learner asks you the way to the Cathedral and the Giralda.',
    intro: 'Lucía se promène dans le quartier Santa Cruz. Demande-lui le chemin de la cathédrale.',
    m: [['Interpeller poliment', 'gets attention politely (perdona / disculpe)'],
      ['Demander où est la cathédrale', 'asks where the cathedral is'],
      ['Comprendre la direction', 'understands and repeats the directions (a la derecha, todo recto)'],
      ['Remercier', 'thanks her']],
    words: ['Perdona, ¿dónde está la catedral? : pardon, où est la cathédrale ?', 'Todo recto : tout droit', 'A la izquierda / derecha : à gauche / à droite'],
  },
  {
    id: 'w-es-carmen', pose: 'stand', group: 'balade', title: 'Le spectacle de Carmen', lang: 'es', char: 'carmen', decor: 'es',
    role: 'Carmen, a 10-year-old girl from Seville who dances flamenco tonight in a little show and invites the learner. Talk like an excited child.',
    intro: 'Carmen danse le flamenco ce soir. Elle t’invite !',
    m: [['Lui demander ce qu’elle fait', 'asks what she is doing'],
      ['Demander l’heure du spectacle', 'asks what time the show is'],
      ['Demander où il a lieu', 'asks where it takes place'],
      ['Accepter ou refuser poliment', 'accepts or declines politely']],
    words: ['¿A qué hora es? : c’est à quelle heure ?', '¿Dónde es? : c’est où ?', '¡Me encantaría! : j’adorerais !'],
  },
  {
    id: 'w-jp-chemin', pose: 'stand', group: 'balade', title: 'Demander son chemin à Gion', lang: 'ja', char: 'yukito', decor: 'jp',
    role: 'a kind passer-by on Hanamikoji street in Gion, Kyoto. The learner is a lost tourist looking for the Yasaka shrine.',
    intro: 'Tu es perdu dans le quartier de Gion. Yukito passe par là.',
    m: [['Interpeller poliment (sumimasen)', 'gets attention politely with sumimasen'],
      ['Demander où est le sanctuaire Yasaka', 'asks where Yasaka shrine is (Yasaka jinja wa doko desu ka)'],
      ['Comprendre la direction', 'understands and repeats the direction (migi / hidari / massugu)'],
      ['Remercier', 'thanks the passer-by']],
    words: ['すみません sumimasen : excusez-moi', '八坂神社はどこですか Yasaka jinja wa doko desu ka : où est le sanctuaire Yasaka ?', 'まっすぐ massugu : tout droit'],
  },
  {
    id: 'w-jp-haruto', pose: 'stand', group: 'balade', title: 'Le porte-bonheur de Haruto', lang: 'ja', char: 'haruto', decor: 'jp',
    role: 'Haruto, a 10-year-old boy from Kyoto who helps at his grandmother’s little stall of omamori (lucky charms) in Gion. Talk like a lively child.',
    intro: 'Haruto aide sa grand-mère à vendre des porte-bonheur.',
    m: [['Saluer (konnichiwa)', 'greets (konnichiwa)'],
      ['Demander ce que c’est', 'asks what it is (kore wa nan desu ka)'],
      ['Demander le prix', 'asks the price (ikura desu ka)'],
      ['Acheter et remercier', 'buys one and thanks (kore o kudasai, arigatō)']],
    words: ['これは何ですか kore wa nan desu ka : qu’est-ce que c’est ?', 'いくらですか ikura desu ka : c’est combien ?', 'これをください kore o kudasai : je prends ça'],
  },
  {
    id: 'w-ma-zineb', pose: 'stand', group: 'balade', title: 'Un thé à la menthe sur Jemaa el-Fna', lang: 'ma', char: 'zineb', decor: 'souk',
    role: 'Zineb, who runs a small mint tea stall on the Jemaa el-Fna square in Marrakech. Speak Moroccan darija. The learner stops at your stall.',
    intro: 'Zineb sert le thé sur la place Jemaa el-Fna.',
    m: [['Saluer (salam)', 'greets (salam / labas)'],
      ['Commander un thé', 'orders a tea (bghit wahed atay)'],
      ['Demander le prix', 'asks the price (bshhal?)'],
      ['Remercier', 'thanks (shukran / baraka llahu fik)']],
    words: ['بغيت واحد أتاي bghit wahed atay : je voudrais un thé', 'بشحال؟ bshhal ? : combien ?', 'شكرا shukran : merci'],
  },
  {
    id: 'w-ma-ilyas', pose: 'stand', group: 'balade', title: 'Le jus d’orange d’Ilyas', lang: 'ma', char: 'ilyas', decor: 'souk',
    role: 'Ilyas, a 10-year-old boy who helps his uncle at an orange juice stand on Jemaa el-Fna. Speak Moroccan darija like a cheeky, friendly child.',
    intro: 'Ilyas vend du jus d’orange frais avec son oncle.',
    m: [['Saluer et demander comment il va', 'greets and asks how he is (labas? kidayr?)'],
      ['Commander un jus', 'orders a juice'],
      ['Lui demander son âge ou son prénom', 'asks his age or name'],
      ['Payer et remercier', 'pays and thanks']],
    words: ['كيداير؟ kidayr ? : comment tu vas ?', 'عصير ليمون 3asir limoun : jus d’orange', 'شحال فعمرك؟ shhal f 3mrek ? : quel âge as-tu ?'],
  },
  {
    id: 'w-ma-leila', pose: 'stand', group: 'balade', title: 'Les oranges de Leïla', lang: 'ma', char: 'leila', decor: 'souk',
    greet: 'السلام، شنو بغيتي؟',
    role: 'Leïla, a lively orange seller at her stall in the souk of Marrakech. Speak Moroccan darija (Marrakech accent), short and warm. Your oranges cost 2 dirhams each. The learner stops at your stall.',
    intro: 'Leïla vend des oranges dans le souk. Demande-lui le prix de deux oranges.',
    m: [['Saluer (salam)', 'greets (salam / labas)'],
      ['Demander le prix de deux oranges', 'asks the price of two oranges (bshhal juj limounat?)'],
      ['Demander de répéter plus lentement', 'asks her to repeat more slowly (3awdi b shwiya 3afak)'],
      ['Remercier', 'thanks (shukran / baraka llahu fik)']],
    words: ['السلام، شنو بغيتي؟ salam, shnu bghiti ? : bonjour, qu’est-ce que tu veux ?', 'بشحال جوج ليمونات؟ bshhal juj limounat ? : combien pour deux oranges ?', 'عاودي بشوية عافاك 3awdi b shwiya 3afak : répète doucement, s’il te plaît'],
  },
  {
    id: 'w-tn-youssef', pose: 'stand', group: 'balade', title: 'Les bambalouni de Youssef', lang: 'tn', char: 'youssef', decor: 'tn',
    role: 'Youssef, a 10-year-old boy who sells warm bambalouni (Tunisian doughnuts) with his father in Sidi Bou Saïd. Speak Tunisian darija like a friendly child.',
    intro: 'Youssef vend des bambalouni tout chauds.',
    m: [['Saluer (aslema)', 'greets (aslema / labes)'],
      ['Commander des bambalouni', 'orders bambalouni (n7eb bambalouni)'],
      ['Demander le prix', 'asks the price (9addech?)'],
      ['Remercier', 'thanks (yaatik saha)']],
    words: ['عسلامة aslema : bonjour', 'قدّاش؟ 9addech ? : combien ?', 'يعطيك الصحة yaatik saha : merci'],
  },
  {
    id: 'w-dz-idir', pose: 'stand', group: 'balade', title: 'Le match d’Idir', lang: 'dz', char: 'idir', decor: 'dz',
    role: 'Idir, a 10-year-old boy from Algiers playing football in the street near the Casbah. You invite the learner to play and chat about football. Speak Algerian darija like a lively child.',
    intro: 'Idir joue au foot dans la rue. Il t’invite à jouer.',
    m: [['Saluer (salam, wach rak)', 'greets (salam / wach rak)'],
      ['Demander son équipe préférée', 'asks his favourite team'],
      ['Accepter de jouer', 'accepts to play'],
      ['Dire au revoir', 'says goodbye (beslama)']],
    words: ['واش راك؟ wach rak ? : ça va ?', 'نلعبو؟ nel3bou ? : on joue ?', 'بالسلامة beslama : au revoir'],
  },
  {
    id: 'w-de-greta', pose: 'stand', group: 'balade', title: 'Sur la Marienplatz', lang: 'de', char: 'greta', decor: 'de',
    role: 'Greta, a friendly Munich local on Marienplatz. The learner asks you about the famous clock (Glockenspiel) and the way to the Viktualienmarkt.',
    intro: 'Greta attend le carillon sur la Marienplatz.',
    m: [['Saluer (Grüß Gott / Hallo)', 'greets (Grüß Gott / Hallo)'],
      ['Demander l’heure du carillon', 'asks when the Glockenspiel plays'],
      ['Demander le chemin du marché', 'asks the way to the Viktualienmarkt'],
      ['Remercier', 'thanks (danke schön)']],
    words: ['Wann spielt das Glockenspiel? : quand joue le carillon ?', 'Wie komme ich zum Viktualienmarkt? : comment aller au marché ?', 'Danke schön : merci beaucoup'],
  },
  {
    id: 'w-de-felix', pose: 'stand', group: 'balade', title: 'Le bretzel de Felix', lang: 'de', char: 'felix', decor: 'de',
    role: 'Felix, a 9-year-old boy from Munich who eats a huge Brezel on Marienplatz and loves to talk about it. Talk like a funny child.',
    intro: 'Felix mange un énorme bretzel. Demande-lui où l’acheter.',
    m: [['Saluer et demander son prénom', 'greets and asks his name'],
      ['Demander ce qu’il mange', 'asks what he is eating'],
      ['Demander où l’acheter', 'asks where to buy one'],
      ['Dire au revoir (Tschüss)', 'says goodbye (Tschüss)']],
    words: ['Wie heißt du? : comment tu t’appelles ?', 'Was isst du? : qu’est-ce que tu manges ?', 'Wo kann ich das kaufen? : où je peux acheter ça ?'],
  },
  {
    id: 'w-cn-wei', pose: 'stand', group: 'balade', title: 'Vers la Cité interdite', lang: 'zh', char: 'wei', decor: 'cn',
    role: 'Wei, a friendly Beijing local on Qianmen street. The learner asks you the way to Tiananmen and the Forbidden City.',
    intro: 'Wei se promène rue Qianmen. Demande-lui le chemin de la Cité interdite.',
    m: [['Saluer (nǐ hǎo)', 'greets (ni hao)'],
      ['Demander où est la Cité interdite', 'asks where the Forbidden City is (Gùgōng zài nǎr?)'],
      ['Demander si c’est loin', 'asks if it is far (yuǎn ma?)'],
      ['Remercier (xièxie)', 'thanks (xiexie)']],
    words: ['故宫在哪儿？ Gùgōng zài nǎr ? : où est la Cité interdite ?', '远吗？ yuǎn ma ? : c’est loin ?', '一直走 yìzhí zǒu : tout droit'],
  },
];

// One world per place. lat/lon = centre of the walk (OpenStreetMap buildings are loaded around it).
// look: colours of the anime scenery. npcs: [scene id, character id (optional, else the scene's)]
export const WORLDS = [
  {
    id: 'jp', label: 'Kyoto · Gion', flag: '🇯🇵', lang: 'ja', lat: 35.00335, lon: 135.77505, decor: 'jp',
    look: { sky: ['#5aa9f0', '#ffd9e8'], ground: '#cbbfa8', road: '#8f8a85', walls: ['#3b2a20', '#4a3426', '#5b3d2a', '#efe4cc'], roof: '#2f3338', levels: [1, 2], win: 'jp', tree: 'sakura', lamp: 'lantern', sun: '#fff1dc' },
    npcs: [['w-jp-chemin'], ['jp-resto'], ['w-jp-haruto']],
  },
  {
    id: 'shibuya', label: 'Tokyo · Shibuya', flag: '🇯🇵', lang: 'ja', lat: 35.65950, lon: 139.70040, decor: 'jp', preset: true,
    look: { sky: ['#4f8fe0', '#ffc9d8'], ground: '#b9b6b0', road: '#5e5f66', walls: ['#d9dde3', '#c3c8d0', '#e9e4da', '#8a93a3', '#f1efe9'], roof: '#5b626e', levels: [4, 10], win: 'euro', tree: 'round', lamp: 'iron', sun: '#fff1dc' },
    npcs: [['w-jp-haruto'], ['jp-resto'], ['w-jp-chemin']],
  },
  {
    id: 'eiffel', label: 'Paris · Tour Eiffel', flag: '🇫🇷', lang: 'fr', lat: 48.85520, lon: 2.29510, decor: 'fr', preset: true,
    look: { sky: ['#6aaee8', '#fde9d2'], ground: '#bdb6aa', road: '#7d7a78', walls: ['#efe3cb', '#e8d8b8', '#f4ecdc', '#dccaa8'], roof: '#6e7782', levels: [5, 7], win: 'euro', tree: 'round', lamp: 'iron', sun: '#fff0d8' },
    landmarks: [{ kind: 'eiffel', lat: 48.85837, lon: 2.29448 }],
    npcs: [['w-fr-lea'], ['vo-boulangerie'], ['w-fr-chemin']],
  },
  {
    id: 'ma', label: 'Marrakech · Souk', preset: true, flag: '🇲🇦', lang: 'ma', lat: 31.62740, lon: -7.98820, decor: 'souk',
    look: { sky: ['#4a9ee8', '#ffe2b8'], ground: '#d9a066', road: '#c08654', walls: ['#c96f45', '#d4804f', '#b85f3a', '#e39a63'], roof: '#a4512f', levels: [1, 3], win: 'arch', tree: 'palm', lamp: 'lantern', sun: '#ffe7c2' },
    npcs: [['w-ma-leila'], ['mg-souk'], ['w-ma-zineb'], ['w-ma-ilyas']],
  },
  {
    id: 'tn', label: 'Sidi Bou Saïd', flag: '🇹🇳', lang: 'tn', lat: 36.87085, lon: 10.34715, decor: 'tn',
    look: { sky: ['#3d95ec', '#d9f1ff'], ground: '#e6dccb', road: '#cfc3ad', walls: ['#f6f6f2', '#ffffff', '#f0ede4'], roof: '#e9e5da', trim: '#1f6fc2', levels: [1, 2], win: 'arch', tree: 'palm', lamp: 'iron', sun: '#fff6e0' },
    npcs: [['mg-sidibou'], ['mg-cafe'], ['w-tn-youssef']],
  },
  {
    id: 'dz', label: 'Alger · la Casbah', flag: '🇩🇿', lang: 'dz', lat: 36.78530, lon: 3.06120, decor: 'dz',
    look: { sky: ['#4b9be6', '#e3f2ff'], ground: '#d8d0c0', road: '#9a948a', walls: ['#f3f1ea', '#e8e2d2', '#ffffff', '#dfe7ee'], roof: '#d9d4c8', trim: '#2a6fb0', levels: [2, 5], win: 'euro', tree: 'palm', lamp: 'iron', sun: '#fff3dc' },
    npcs: [['mg-alger'], ['dz-casbah'], ['w-dz-idir']],
  },
  {
    id: 'fr', label: 'Paris · Montmartre', flag: '🇫🇷', lang: 'fr', lat: 48.88650, lon: 2.34080, decor: 'fr',
    look: { sky: ['#6aaee8', '#fde9d2'], ground: '#bdb6aa', road: '#7d7a78', walls: ['#efe3cb', '#e8d8b8', '#f4ecdc', '#dccaa8'], roof: '#6e7782', levels: [3, 6], win: 'euro', tree: 'round', lamp: 'iron', sun: '#fff0d8' },
    npcs: [['w-fr-chemin'], ['vo-boulangerie'], ['w-fr-lea']],
  },
  {
    id: 'gb', label: 'Londres · Covent Garden', flag: '🇬🇧', lang: 'en', lat: 51.51170, lon: -0.12330, decor: 'gb',
    look: { sky: ['#7fb2e0', '#eef1f4'], ground: '#a9a59e', road: '#6b6a6a', walls: ['#a8553e', '#9b4a36', '#e9e1d2', '#b8644a'], roof: '#4d4f55', levels: [3, 5], win: 'brick', tree: 'round', lamp: 'iron', sun: '#fff5e6' },
    npcs: [['w-gb-chemin'], ['w-gb-cafe'], ['w-gb-harry']],
  },
  {
    id: 'es', label: 'Séville · Santa Cruz', flag: '🇪🇸', lang: 'es', lat: 37.38600, lon: -5.99240, decor: 'es',
    look: { sky: ['#3f98ee', '#fff0cf'], ground: '#e0cfae', road: '#b9a688', walls: ['#fbf6ea', '#f3d27a', '#f7f0de', '#e8b25c'], roof: '#b85c38', trim: '#8a3b22', levels: [2, 4], win: 'euro', tree: 'palm', lamp: 'iron', sun: '#ffefcf' },
    npcs: [['vo-tapas'], ['w-es-chemin'], ['w-es-carmen']],
  },
  {
    id: 'de', label: 'Munich · Marienplatz', flag: '🇩🇪', lang: 'de', lat: 48.13730, lon: 11.57540, decor: 'de',
    look: { sky: ['#6aaeea', '#eaf3fb'], ground: '#bcb4a6', road: '#77736d', walls: ['#f0e2c4', '#e9d6d0', '#dfe6d3', '#f3ead6', '#d9c3a2'], roof: '#9b4b35', levels: [3, 6], win: 'euro', tree: 'round', lamp: 'iron', sun: '#fff3df' },
    npcs: [['vo-munich'], ['w-de-greta'], ['w-de-felix']],
  },
  {
    id: 'cn', label: 'Pékin · rue Qianmen', flag: '🇨🇳', lang: 'zh', lat: 39.89530, lon: 116.39830, decor: 'cn',
    look: { sky: ['#6ea8e0', '#fbe6cf'], ground: '#b8ada0', road: '#7c766f', walls: ['#a8322a', '#8e2a24', '#c9a46a', '#6d6a66'], roof: '#3a4a44', levels: [1, 2], win: 'cn', tree: 'round', lamp: 'lantern', sun: '#ffeeda' },
    npcs: [['vo-pekin'], ['w-cn-wei'], ['cn-lanternes']],
  },
  {
    id: 'it', label: 'Rome · Campo de’ Fiori', flag: '🇮🇹', lang: 'it', lat: 41.89560, lon: 12.47220, decor: 'piazza',
    look: { sky: ['#4f9fe8', '#ffe9c9'], ground: '#a99c8a', road: '#7f766b', walls: ['#d9894f', '#e3a35f', '#c9723f', '#efc27a', '#e7b38a'], roof: '#a24a2c', levels: [3, 5], win: 'euro', tree: 'round', lamp: 'iron', sun: '#ffeccc' },
    npcs: [['it-caffe'], ['it-mercato'], ['it-gelato']],
  },
  {
    id: 'sn', label: 'Dakar · marché Sandaga', flag: '🇸🇳', lang: 'fr', lat: 14.67080, lon: -17.43580, decor: 'marche',
    look: { sky: ['#4aa3ea', '#fff0d0'], ground: '#d6b98a', road: '#9b8a72', walls: ['#e9d9b0', '#f2c46d', '#7fb6a8', '#e7a35c', '#f4efe2'], roof: '#8b6a4c', levels: [1, 4], win: 'euro', tree: 'palm', lamp: 'iron', sun: '#fff0d4' },
    npcs: [['sn-marche'], ['sn-teranga'], ['sn-foot']],
  },
];
export const WORLD_BY_ID = Object.fromEntries(WORLDS.map((w) => [w.id, w]));

// A walk anywhere, from an address search: the language, colours and characters come from the
// nearest preset of the same country (or of the course language).
const CC_LANG = { fr: 'fr', be: 'fr', ch: 'fr', lu: 'fr', mc: 'fr', ca: 'fr', sn: 'fr', ci: 'fr', ml: 'fr', gb: 'en', ie: 'en', us: 'en', au: 'en', nz: 'en', es: 'es', mx: 'es', ar: 'es', co: 'es', cl: 'es', pe: 'es', jp: 'ja', ma: 'ma', dz: 'dz', tn: 'tn', de: 'de', at: 'de', cn: 'zh', tw: 'zh', it: 'it', sm: 'it', eg: 'ma', sa: 'ma', ae: 'ma' };
const CC_FLAG = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '📍');
export function customWorld({ lat, lon, label, cc }, fallbackLang) {
  const lang = CC_LANG[cc] || fallbackLang || 'en';
  const base = WORLD_BY_ID[cc === 'sn' ? 'sn' : cc === 'jp' ? 'jp' : WORLD_FOR_LANG[lang]] || WORLDS[0];
  return { ...base, id: 'q' + lat.toFixed(4) + '_' + lon.toFixed(4), label: label.slice(0, 40), flag: CC_FLAG(cc), lang: base.lang, lat, lon, custom: true, landmarks: [] };
}
// which world opens first for each course language
export const WORLD_FOR_LANG = { ja: 'jp', ma: 'ma', tn: 'tn', dz: 'dz', fr: 'fr', en: 'gb', us: 'gb', es: 'es', de: 'de', zh: 'cn', it: 'it', ar: 'ma' };

// the "mission of the day": one character of the world, the same all day, a new one tomorrow
export function dailyIndex(worldId, date = new Date()) {
  const day = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate();
  let h = day;
  for (const c of worldId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3;
}
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
