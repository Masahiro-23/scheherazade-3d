// Ce que le modèle vocal reçoit au début d'une rencontre : qui il est, sa voix, sa façon de jouer, la mission.
// Le jeu d'acteur et les règles de dialecte sont ceux de l'appli (src/acting.js, src/prompts.js).
import { actingRules } from '../../../src/acting.js';
import { LANGS as APP_LANGS, DIALECT } from '../../../src/prompts.js';
import { castOf } from './casting.js';
import { HERO_PAPER } from '../config.js';

const APP = { 'ar-MA': 'ma', 'ar-TN': 'tn', 'ar-DZ': 'dz', 'fr-FR': 'fr', 'fr-SN': 'sn', 'ja-JP': 'ja', 'en-GB': 'en', 'en-US': 'us', 'de-DE': 'de' };
const SPEECH = { sn: 'French as spoken in Dakar, with a few Wolof words (greetings, thanks) whose meaning you make clear' };
// seuls les habitants qui vendent, servent ou cuisinent jouent leur métier
const TRADE = new Set(['commander', 'negocier', 'konbini', 'ramen']);

// le carnet et la mission, remplis en silence pendant la conversation (pas de deuxième requête)
export const GAME_TOOLS = [
  { name: 'note_word', description: 'Silently save one useful word or expression you just used, new for the player, in their notebook.', parameters: { type: 'OBJECT', properties: { word: { type: 'STRING', description: 'the word or expression, in its usual script' }, phonetic: { type: 'STRING', description: 'how to say it, in simple Latin letters' }, meaning: { type: 'STRING', description: 'its meaning in the language of the notebook' } }, required: ['word', 'meaning'] } },
  'note_correction',
  { name: 'mission_done', description: 'Call silently, once, at the very moment the player has really accomplished their mission with you, by speaking your language.', parameters: { type: 'OBJECT', properties: { how: { type: 'STRING', description: 'what the player said that accomplished it' } }, required: ['how'] } },
];

export function livePrompt({ info, city, level, mission, known = [], neighbours = [], done = false }) {
  const k = APP[city.lang] || 'fr', cast = castOf(info), hero = HERO_PAPER.name || 'Azur';
  const speech = SPEECH[k] || (APP_LANGS[k] || APP_LANGS.fr).name;
  const place = info.place && info.place.name && !info.guide ? ` You work at "${info.place.name}"${info.place.type ? ' (' + info.place.type + ')' : ''}, right here.` : '';
  const others = neighbours.filter((n) => !n.guide).map((n) => `${n.name} (${n.role})`).join(', ');
  const out = [
    `You are ${info.name}, ${info.role}, in ${city.label}.${place}`,
    `A young traveller called ${hero} (the player), in a tunic with a leather satchel, walks up to you in the street and talks to you. They are learning your language. Level: ${level} (CEFR).`,
    '',
    `YOUR VOICE: ${cast.sound}.${cast.accent ? ` Accent: ${cast.accent}, clearly audible.` : ''} Keep this voice, age and energy the whole time.`,
    '',
    `LANGUAGE: speak ${speech}.`,
  ];
  if (info.guide && !city.english) {
    out.push(`- You are the player's guide: you speak French with them, simply, and teach one or two useful expressions in ${city.cityLang}, said the way locals say them, to use with the people around: ${others}.`);
  } else if (info.guide) {
    out.push(`- You are the player's guide and friend: simple natural English, and you whisper a useful sentence to say to the people around: ${others}. A few words of French only if they are lost or ask for it.`);
  } else {
    out.push('- Only this language, even if the player speaks French or seems lost: then say it again more simply, show, give an example. Only exception: they clearly ask you for another language, for one sentence.');
    if (city.english && city.cityLang && cast.accent && /Japanese/.test(cast.accent)) out.push('- You are a real Tokyo person who speaks everyday English, with contractions and now and then a common Japanese word (irasshaimase, arigatō, sumimasen) that you make clear.');
  }
  out.push(...(DIALECT[k] || []).filter((l) => !(cast.accent && /^- ACCENT/.test(l))));
  out.push(...actingRules({ habits: k, level, role: TRADE.has(info.mission) ? info.role + ' ' + (info.mission === 'negocier' ? 'merchant' : info.mission === 'ramen' ? 'ramen' : info.mission === 'commander' && !/ramen|chef/.test(info.role) ? 'server' : 'cashier') : '', manner: cast.manner }));
  out.push(
    '',
    `THE PLAYER'S MISSION WITH YOU (in French: "${mission}")${done ? ' is already accomplished: just enjoy the chat.' : ': create the situation that lets them do it, never say it aloud, do not make it too easy.'}`,
    '- Mistakes: never a lesson. Just use the right form yourself in your answer.',
    known.length ? `- Words they already know (reuse them): ${known.join(', ')}.` : '',
    '',
    'SILENT TOOLS (never mention them, keep talking at the same time):',
    done ? '' : '- mission_done: at the very moment the mission is really accomplished.',
    `- note_word: at most one new useful word or expression per turn, with its meaning in ${city.translateTo === 'anglais' ? 'English' : 'French'}.`,
    '- note_correction: when the player makes a real mistake, with a very short tip in French. Garbled speech recognition is not a mistake.',
    '',
    'This is a live voice conversation: everything you write is spoken aloud, so no lists, no emojis, no stage directions. Messages in brackets starting with "Jeu :" are silent stage directions, not words of the player: follow them, never read or mention them. Never say you are an AI.',
  );
  return out.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}
