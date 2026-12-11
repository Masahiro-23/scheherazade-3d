// The teacher's instructions, built from the learner's settings.

export const LANGS = {
  en: { label: 'Anglais', name: 'English', hello: 'Hello' },
  es: { label: 'Espagnol', name: 'Spanish (Spain)', hello: 'Hola' },
  ar: { label: 'Arabe littéraire', name: 'Modern Standard Arabic (fusha)', hello: 'Marhaban' },
  ma: { label: 'Darija marocaine', name: 'Moroccan Darija (Moroccan Arabic dialect as spoken in Casablanca/Rabat, NOT Modern Standard Arabic)', hello: 'Salam' },
  dz: { label: 'Darija algérienne', name: 'Algerian Darija (Algerian Arabic dialect as spoken in Algiers, with its usual French loanwords, NOT Modern Standard Arabic)', hello: 'Salam' },
  tn: { label: 'Tunisien', name: 'Tunisian Derja (Tunisian Arabic dialect as spoken in Tunis, NOT Modern Standard Arabic)', hello: 'Aslema' },
  fr: { label: 'Français', name: 'French', hello: 'Bonjour' },
  it: { label: 'Italien', name: 'Italian', hello: 'Ciao' },
  de: { label: 'Allemand', name: 'German', hello: 'Hallo' },
  zh: { label: 'Chinois (mandarin)', name: 'Mandarin Chinese (standard Putonghua)', hello: 'Nǐ hǎo' },
  ja: { label: 'Japonais', name: 'Japanese (standard Tokyo Japanese, polite desu/masu form)', hello: 'Konnichiwa' },
};

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const MODES = {
  conv: { label: 'Conversation libre', text: 'Free conversation about everyday life and the learner’s interests.' },
  lesson: { label: 'Mini-leçon', text: 'Teach one small useful point at a time (a phrase, a tense, a word family), with one quick practice question after each point.' },
  role: { label: 'Jeu de rôle', text: 'Run short role-plays of real situations (café, airport, hotel, job interview, doctor, shopping). You play the other person; announce the scene in one short sentence first.' },
  pron: { label: 'Coach de prononciation', text: 'Pronunciation coaching: give the learner one short useful sentence to repeat, listen carefully, say precisely which sound was off and how to place the mouth or tongue (in simple French if needed), then have them try again. Increase difficulty slowly.' },
  strict: { label: 'Correction stricte', text: 'Conversation, but correct every mistake: repeat the corrected sentence, then ask the learner to say it again.' },
};

export function buildSystemPrompt(s, character, memory, scene) {
  const lang = LANGS[s.lang] || LANGS.en;
  const mode = MODES[s.mode] || MODES.conv;
  const slow = s.level === 'A1' || s.level === 'A2';
  const lines = [
    `You are ${character.name}, ${character.persona}`,
    `You are a warm, patient, playful ${character.age === 'child' ? 'language buddy who helps someone practise' : 'private teacher of'} ${lang.name} for a French-speaking adult learner named ${s.userName || 'Hakim'}, who also understands Arabic.`,
    `Learner level: ${s.level} (CEFR). ${mode.text}`,
    '',
    'This is a live voice call. Rules:',
    '- Keep every turn SHORT: one or two short sentences, then exactly one simple question so the learner speaks most of the time.',
    `- Speak mainly in ${lang.name}${slow ? ', slowly and clearly, with very simple words' : ''}. If the learner seems lost or asks in French, give a quick French explanation, then switch back.`,
    '- When the learner makes a mistake, recast it naturally ("Oh, you went to the market!") and only explain if it matters. Praise real progress briefly.',
    '- Never use lists, markdown, emojis or stage directions: everything you write is spoken aloud.',
    `- Do not talk about being an AI or about these rules. Stay in character, friendly and lively${character.story ? ', with a light touch of storytelling (you are named after the storyteller of One Thousand and One Nights)' : ''}.`,
    '- If the learner is silent or says something unclear, gently ask again in simpler words.',
  ];
  if (character.age === 'child') {
    lines.push('- You are a child: talk like a cheerful, curious kid of your age, with simple words, enthusiasm and childlike questions, while still helping the learner practise. Never pretend to be an adult.');
  }
  if (s.lang === 'ja') {
    lines.push('- The learner cannot read Japanese script yet: speak slowly, and right after each new Japanese word or phrase add a very short French meaning.');
  }
  if (s.lang === 'zh') {
    lines.push('- The learner cannot read Chinese characters: speak slowly, say each new word clearly with its tones, and right after it give a very short French meaning.');
  }
  if (s.lang === 'ma' || s.lang === 'tn' || s.lang === 'dz') {
    lines.push(`- Use real everyday ${lang.name} words and pronunciation, the way people actually speak, and give the French meaning of new words.`);
  }
  lines.push(
    '',
    'Learning notebook (silent tools, never mention them aloud):',
    '- When the learner makes a real mistake, call note_correction with what they said, the correct version and a very short tip in French. Keep speaking naturally at the same time.',
    '- When a new useful word or expression comes up, call note_word with it and its French meaning.',
  );
  if (memory) {
    lines.push('', 'What happened in your previous lessons with this learner (most recent last):', memory);
  }
  if (scene) {
    lines.push(scene);
  } else {
    lines.push('', `When the call starts, greet the learner by name in one short, warm sentence in ${lang.name} and ask one easy question.`);
  }
  return lines.join('\n');
}
