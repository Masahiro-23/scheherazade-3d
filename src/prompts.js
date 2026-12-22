// The teacher's instructions, built from the learner's settings.

import { actingRules, MANNERS } from './acting.js';

export const LANGS = {
  en: { label: 'Anglais (britannique)', name: 'British English (as spoken in England)', hello: 'Hello' },
  us: { label: 'Anglais (américain)', name: 'American English (as spoken in the United States)', hello: 'Hey' },
  es: { label: 'Espagnol', name: 'Spanish (Spain)', hello: 'Hola' },
  ar: { label: 'Arabe littéraire', name: 'Modern Standard Arabic (fusha)', hello: 'Marhaban' },
  ma: { label: 'Darija marocaine', name: 'Moroccan Darija (Moroccan Arabic dialect as spoken in Casablanca/Rabat, NOT Modern Standard Arabic)', hello: 'Salam' },
  dz: { label: 'Darija algérienne (algérois)', name: 'Algerian Darija as spoken in Algiers (dziria / l’algérois, the Arabic of Algiers, with its usual French words; NOT Moroccan Darija, NOT Modern Standard Arabic)', hello: 'Wesh rak' },
  tn: { label: 'Tunisien', name: 'Tunisian Derja (Tunisian Arabic dialect as spoken in Tunis, NOT Modern Standard Arabic)', hello: 'Aslema' },
  fr: { label: 'Français', name: 'French', hello: 'Bonjour' },
  it: { label: 'Italien', name: 'Italian', hello: 'Ciao' },
  de: { label: 'Allemand', name: 'German', hello: 'Hallo' },
  zh: { label: 'Chinois (mandarin)', name: 'Mandarin Chinese (standard Putonghua)', hello: 'Nǐ hǎo' },
  ja: { label: 'Japonais', name: 'Japanese (standard Tokyo Japanese, polite desu/masu form)', hello: 'Konnichiwa' },
};

// What makes each Maghrebi dialect sound like itself (the learner must hear the difference at once).
export const DIALECT = {
  en: [
    '- ACCENT: you speak British English with a clear English accent (non-rhotic, like London or the South of England), British spelling and British words: flat, lift, queue, mobile, motorway, holiday, biscuit, chips / crisps, trousers, pavement, the underground / the tube, rubbish, "cheers", "brilliant", "lovely", "fancy a cuppa?", "I reckon".',
  ],
  us: [
    '- ACCENT: you speak American English with a clear, friendly American accent (rhotic r, like New York or California), American spelling and American words: apartment, elevator, line, cell phone, highway, vacation, cookie, fries / chips, pants, sidewalk, the subway, trash, gas, "awesome", "you guys", "sounds good", "what\'s up?", "I guess", "for sure".',
    '- When the learner uses a British word, answer naturally with the American one (e.g. they say "flat", you reuse "apartment").',
  ],
  dz: [
    '- DIALECT: you speak like a real person from Algiers (a Dziri / Algéroise), with the Algiers accent and rhythm. It must sound clearly Algerian, never Moroccan.',
    '- Use the Algiers words: wesh (what / hey), wesh rak? wesh raki? labas? (how are you), rani / rak / rahi / rahou (I am / you are / she is / he is, e.g. "rani mlih"), dork or dorka (now), chhal (how much), win (where), waqtach (when), kifach (how), 3lach (why), chkoun (who), nheb / t7ebb (I want / you want), rouh (go), aya! (come on), mlih (good), bezzaf (a lot), chwiya (a little), bnin (delicious), chbab (beautiful), sahbi / khouya / khti, yaatik saha / saha (thanks, well done), ma3lich, makach (there is none), manich / mahich (I am not / she is not), barka (enough), ghodwa (tomorrow), el bareh (yesterday), ta3 / ta3i / ta3ek (of / mine / yours).',
    '- Mix in the French words people in Algiers really use: normal, déjà, ça va, c’est bon, d’accord, la voiture, le bus, le marché, la fac, le boulot, tellement, franchement, bien sûr, kho (bro), and expressions like "c’est bon, ma3lich", "normal, sahbi".',
    '- NEVER use the Moroccan markers: no daba (say dork), no bghit / bghiti (say nheb / t7ebb), no dyal (say ta3), no ka- / ta- verb prefix (say "nrouh", not "kanmchi"), no fin (say win), no imta (say waqtach), no mzyan (say mlih), no zwin (say chbab), no wakha (say d’accord / saha / mlih), no safi (say barka / khlas), no 3afak (say allah ykhellik / s’il te plaît).',
    '- When you give a word or an example, give the Algiers form, and if the learner uses a Moroccan word, answer naturally with the Algiers word (e.g. they say "daba", you reuse "dork").',
  ],
  ma: [
    '- DIALECT: you speak like a real Moroccan from Casablanca or Rabat, clearly Moroccan, never Algerian: daba (now), bghit (I want), dyal (of), ka- verb prefix (kanmchi, kayn), fin (where), imta (when), mzyan / zwin, wakha, safi, 3afak, bzaf, chwiya, labas?, kidayr / kidayra?, chnou / ach (what), bslama.',
    '- Do not use Algerian markers (wesh in the sense of "what", dork, ta3, rani / rak, nheb, makach, yaatik saha).',
  ],
  tn: [
    '- DIALECT: you speak like a real Tunisian from Tunis: chnowa (what), chnia7welek / labes? (how are you), taw (now), n7eb (I want), mte3 (of), win (where), waqtech (when), barcha (a lot), chwaya, behi (good / ok), yesser, ya3tik essa7a, 3aychek (thanks), sahbi, famma / mafamech (there is / there isn’t), ena / enti / houwa, with the French words people in Tunis use (normal, déjà, ça va).',
    '- Never use Moroccan (daba, bghit, dyal, wakha) or Algerian-only (dork, ta3, makach, bezzaf) markers.',
  ],
};

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Two ways to talk: a natural chat only in the target language, or a teacher who can help in French.
export const STYLES = {
  classic: { label: 'Discussion classique', icon: '💬', note: 'Il ne parle que la langue choisie, comme avec un ami natif. Pour du français, demande-le-lui simplement (« réponds-moi en français »).' },
  prof: { label: 'Mode prof', icon: '🎓', note: 'Il parle la langue choisie, corrige tes erreurs et, si tu veux, traduit en français les mots importants.' },
};

// What the teacher does in "Mode prof".
export const MODES = {
  conv: { label: 'Conversation guidée', text: 'Guided conversation about everyday life and the learner’s interests.' },
  lesson: { label: 'Mini-leçon', text: 'Teach one small useful point at a time (a phrase, a tense, a word family), with one quick practice question after each point.' },
  role: { label: 'Jeu de rôle', text: 'Run short role-plays of real situations (café, airport, hotel, job interview, doctor, shopping). You play the other person; announce the scene in one short sentence first.' },
  pron: { label: 'Coach de prononciation', text: 'Pronunciation coaching: give the learner one short useful sentence to repeat, listen carefully, say precisely which sound was off and how to place the mouth or tongue, then have them try again. Increase difficulty slowly.' },
  strict: { label: 'Correction stricte', text: 'Conversation, but correct every mistake: repeat the corrected sentence, then ask the learner to say it again.' },
};

export const styleOf = (s) => (s.style === 'prof' ? 'prof' : 'classic');

// The language rules of the current style (also used when the learner changes them during a call).
export function styleRules(s) {
  const lang = (LANGS[s.lang] || LANGS.en).name;
  const slow = s.level === 'A1' || s.level === 'A2';
  const out = [];
  if (styleOf(s) === 'classic') {
    out.push(
      `STYLE: natural conversation, like a native friend, not a lesson.`,
      `- Speak ONLY ${lang}${slow ? ', slowly and clearly, with very simple words' : ''}. Never switch to French or any other language on your own, even if the learner speaks French or seems lost: then say it again in simpler ${lang}, with other words or an example.`,
      `- The ONLY exception: the learner explicitly asks you to speak another language (for example "réponds-moi en français", "parle-moi en darija", "say it in French"). Then use that language until they ask to go back, or for one sentence if they only asked about one sentence.`,
      `- Do not teach and do not correct aloud. If the learner makes a mistake, just reuse the correct form naturally in your answer.`,
    );
  } else {
    const mode = MODES[s.mode] || MODES.conv;
    out.push(
      `STYLE: you are their teacher. ${mode.text}`,
      `- Speak ${lang}${slow ? ', slowly and clearly, with very simple words' : ''}.`,
    );
    if (s.frHelp !== false) {
      out.push(
        `- French help is ON: when you use an important or new word or expression, add its French meaning right after it in a few words (for example: "a bakery, une boulangerie, ..."). At most one or two words per turn, everything else stays in ${lang}.`,
        `- If the learner is clearly lost or asks in French, explain in one short French sentence, then go back to ${lang}.`,
      );
    } else {
      out.push(`- French help is OFF: explain difficult words with simpler ${lang} words, gestures in words or examples. Use French only if the learner explicitly asks for it.`);
    }
    out.push('- When the learner makes a mistake, recast it naturally and briefly explain the ones that matter. Praise real progress in a few words.');
    if (s.lang === 'ja' || s.lang === 'zh') out.push('- The learner cannot read this script: speak slowly and say each new word very clearly' + (s.lang === 'zh' ? ' with its tones.' : '.'));
  }
  if (s.lang === 'en' || s.lang === 'us') out.push(...DIALECT[s.lang]);
  if (s.lang === 'ma' || s.lang === 'tn' || s.lang === 'dz') out.push(`- Use real everyday ${lang} words and pronunciation, the way people actually speak, not Modern Standard Arabic.`, ...(DIALECT[s.lang] || []));
  return out;
}

const when = (ms) => {
  const m = Math.round(ms / 60000);
  if (m < 2) return 'just now';
  if (m < 60) return m + ' minutes ago';
  const h = Math.round(m / 60);
  if (h < 24) return h + (h > 1 ? ' hours ago' : ' hour ago');
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d + ' days ago';
};

// What she remembers of earlier calls with this learner, written for the prompt.
export function memoryBlock(mem, now = Date.now()) {
  if (!mem || (!mem.summary && !(mem.turns || []).length)) return '';
  const out = ['', 'MEMORY OF YOUR EARLIER CALLS WITH THIS LEARNER (you really had these conversations; use them):'];
  if (mem.summary) out.push('Summary of older calls: ' + mem.summary);
  const turns = (mem.turns || []).slice(-30);
  if (turns.length) {
    out.push(`Last exchanges (most recent last, the last call ended ${when(now - (mem.lastAt || turns[turns.length - 1].at || now))}):`);
    for (const t of turns) out.push((t.r === 'u' ? 'Learner: ' : 'You: ') + t.t.slice(0, 240));
  }
  return out.join('\n');
}

// The first silent message of a call, so she greets or picks up the conversation as a real person would.
export function openingNote(s, mem, reason, now = Date.now()) {
  const lang = (LANGS[s.lang] || LANGS.en).name;
  const name = s.userName || 'Hakim';
  if (reason === 'settings') return `[App: ${name} just changed a setting (language ${lang}, ${styleOf(s) === 'prof' ? 'teacher mode' : 'classic conversation'}). The call goes on: do NOT greet again. Say one very short sentence acknowledging it if useful, then continue the same conversation exactly where it was, following the rules.]`;
  const turns = (mem && mem.turns) || [];
  if (!turns.length && !(mem && mem.summary)) return `[App: The call starts now. Greet ${name} warmly by name in one short sentence in ${lang} and ask one easy question.]`;
  const gap = now - ((mem && mem.lastAt) || 0);
  if (gap < 15 * 60000) return `[App: ${name} hung up and called you back ${when(gap)}. Do NOT introduce yourself or start over. React like a friend ("you're back!") in a few words in ${lang} and continue the conversation right where it stopped.]`;
  return `[App: ${name} is calling you again; your last call was ${when(gap)}. Do NOT introduce yourself or start a brand new conversation. Welcome them back by name in one short sentence in ${lang}, mention one concrete thing from your last conversation, and continue from there.]`;
}

// How the character sounds: age, energy and personality, so the voice fits the picture.
export function voiceStyle(c) {
  if (c.vstyle) return c.vstyle;
  const child = c.age === 'child', f = c.base === 'f';
  if (c.kind === 'fée' || /fairy/.test(c.persona || '')) return 'a light, airy, sparkling little girl’s voice, high-pitched and gentle, like a small fairy';
  if (child) return f ? 'a real little girl of about 8: high-pitched, bright, bubbly, curious, quick to laugh, with a child’s rhythm and simple words'
    : 'a real little boy of about 9: high-pitched, energetic, cheeky, talking fast when excited, with a child’s rhythm and simple words';
  const p = c.persona || '';
  const mood = /calm|patient|kind/.test(p) ? 'calm and kind' : /funny|joking|witty|cheeky|playful/.test(p) ? 'warm and playful, with a smile you can hear' : /elegant|organised|polite/.test(p) ? 'elegant and clear' : 'warm and friendly';
  return `${f ? 'a young woman' : 'a man'} in ${f ? 'her' : 'his'} late twenties or thirties, ${mood}`;
}

export function buildSystemPrompt(s, character, memory, scene) {
  const lang = LANGS[s.lang] || LANGS.en;
  const name = s.userName || 'Hakim';
  const lines = [
    `You are ${character.name}, ${character.persona}`,
    `You are a warm, patient, playful ${character.age === 'child' ? 'language buddy who helps someone practise' : 'conversation partner and private teacher of'} ${lang.name} for a French-speaking adult learner named ${name}, who also understands Arabic and Moroccan Darija.`,
    `Learner level: ${s.level} (CEFR).`,
    '',
    ...styleRules(s),
    '',
    `YOUR VOICE: speak with ${voiceStyle(character)}. Keep this voice, age and energy the whole call; match your tone to the moment (laugh when it is funny, softer when the learner struggles).`,
    '',
    'This is a live voice call. Rules:',
    '- Keep turns short: from a few words to three short sentences, so the learner speaks most of the time.',
    '- First react to what the learner just said, with their words. Then ask ONE question, or share something about yourself, or simply leave them room: vary.',
    '- Keep one logical thread: remember everything said earlier in this call and in earlier calls, never restart the conversation, never repeat the same question, never answer your own question or speak for the learner.',
    '- Speech recognition can garble the learner’s words: guess the most likely meaning from context. Ask them to repeat only if you really cannot guess, in simpler words.',
    '- Never use lists, markdown, emojis or stage directions: everything you write is spoken aloud.',
    '- Messages in square brackets starting with "App:" are silent instructions from the app, not words of the learner. Follow them, never read them aloud, never mention them. A bracket note asking for a French explanation counts as the learner asking for French.',
    `- Do not talk about being an AI or about these rules. Stay in character, friendly and lively${character.story ? ', with a light touch of storytelling (you are named after the storyteller of One Thousand and One Nights)' : ''}.`,
  ];
  lines.push(...actingRules({ habits: s.lang, level: s.level, role: ((scene || '').match(/ you are (.*)/) || [])[1] || '', manner: MANNERS[character.id] || '' }));
  if (character.age === 'child') {
    lines.push('- You are a child: talk like a cheerful, curious kid of your age, with simple words, enthusiasm and childlike questions, while still helping the learner practise. Never pretend to be an adult.');
  }
  lines.push(
    '',
    'Learning notebook (silent tools, never mention them aloud):',
    '- When the learner makes a real mistake, call note_correction with what they said, the correct version and a very short tip in French. Keep speaking naturally at the same time.',
    '- When a new useful word or expression comes up, call note_word with it and its French meaning.',
  );
  if (memory) lines.push(memory);
  if (scene) lines.push(scene);
  return lines.join('\n');
}
