// node tests/barge.mjs : filtre d'écho, interruption, délai, et ce que l'on demande à chaque modèle Google.
import assert from 'node:assert/strict';
import { BargeGate, isEcho, TurnMeter } from '../src/barge.js';
import { LiveSession, pauseFor } from '../src/live.js';
import { buildSystemPrompt, LANGS } from '../src/prompts.js';
import { CHARACTERS } from '../src/characters.js';
import { CASTING, castOf } from '../openworld/src/npc/casting.js';
import { livePrompt } from '../openworld/src/npc/livePrompt.js';
import { CITIES, MISSIONS } from '../openworld/src/config.js';
import { VOICES } from '../src/characters.js';

const chunk = (id) => new Int16Array(640).fill(id).buffer;
const real = (b) => new Int16Array(b)[0] !== 0;
// a voice: syllables of 160 ms with short holes
const env = (i, a) => a * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.8))) * (i % 23 > 20 ? 0.05 : 1);
function run(g, n, { out = 0, echo = 0, delay = 3, me = 0, from = 0 }) {
  let sent = 0, barges = 0, first = -1; const ids = [];
  for (let i = 0; i < n; i++) {
    const o = env(i, out), e = env(Math.max(0, i - delay), out) * echo, m = i >= from ? env(i + 5, me) : 0;
    const r = g.push(chunk(i + 1), Math.hypot(e, m, 0.003), o);
    if (r.barge) { barges++; if (first < 0) first = i; }
    for (const b of r.send) if (real(b)) { sent++; ids.push(new Int16Array(b)[0]); }
  }
  return { sent, barges, first, ids };
}
{ // the learner alone: everything goes through
  const r = run(new BargeGate(), 100, { me: 0.08 }); assert.equal(r.sent, 100); }
for (const echo of [0, 0.05, 0.2, 0.45]) { // the character alone: nothing of the echo goes out
  const r = run(new BargeGate(), 500, { out: 0.12, echo }); assert.equal(r.barges, 0, 'echo ' + echo); assert.equal(r.sent, 0); }
for (const echo of [0, 0.05, 0.2]) { // cut in after 6 s
  const r = run(new BargeGate(), 300, { out: 0.12, echo, me: 0.1, from: 150 });
  assert.ok(r.first >= 150 && r.first <= 162, `echo ${echo}: opened at ${r.first}`);
  assert.ok(r.ids[0] <= 152, 'the beginning of the sentence is kept: ' + r.ids[0]);
  console.log(`écho ${echo} : parole reconnue après ${(r.first - 150) * 40} ms, début gardé`);
}
{ // very loud echo: fooled at most a few times, then it learns
  const g = new BargeGate(); let n = 0;
  for (let k = 0; k < 6; k++) { const r = run(g, 200, { out: 0.12, echo: 1.0 }); n = r.barges; if (r.barges) g.wasEcho(); }
  assert.equal(n, 0); }
assert.ok(isEcho('welcome to the souk my friend', 'Salam! Welcome to the souk, my friend, come in'));
assert.ok(isEcho('مرحبا بيك في السوق', 'مرحبا بيك في السوق أخويا'));
assert.ok(!isEcho('no no wait I wanted two oranges', 'Three oranges, that will be twelve dirhams'));
assert.ok(!isEcho('yes', 'yes of course'));
{ const m = new TurnMeter(); assert.equal(m.answer(5), null); m.voice(1000); m.voice(1200); assert.equal(m.answer(1240), null); assert.equal(m.answer(2100), 900); assert.equal(m.answer(2200), null); }

const setup = (model, variant = 0, o = {}) => { const s = new LiveSession({ key: 'k', models: [model], voice: 'Orus', system: 'x', ...o }); s.variant = variant; return s.buildSetup().setup; };
assert.equal(setup('gemini-2.5-flash-native-audio-preview-12-2025').generationConfig.enableAffectiveDialog, true);
for (const m of ['gemini-3.8-live', 'gemini-3.1-flash-live-preview', 'gemini-4-live']) assert.ok(!('enableAffectiveDialog' in setup(m).generationConfig), m);
assert.equal(setup('gemini-2.5-flash-native-audio-preview-12-2025', 1).generationConfig.enableAffectiveDialog, undefined);
assert.equal(setup('gemini-3.8-live').tools[0].functionDeclarations[0].behavior, 'NON_BLOCKING');
assert.equal(setup('gemini-3.1-flash-live-preview').tools[0].functionDeclarations[0].behavior, undefined);
assert.equal(setup('gemini-3.8-live').realtimeInputConfig.activityHandling, 'START_OF_ACTIVITY_INTERRUPTS');
assert.equal(setup('gemini-3.8-live', 0, { tools: false }).tools, undefined);
assert.ok(pauseFor('A1') > pauseFor('C2'));

// casting: every inhabitant has a voice, none is used twice, of the right gender
const gender = Object.fromEntries(VOICES.map(([n, g]) => [n, g])), used = new Map();
for (const [id, c] of Object.entries(CASTING)) { assert.ok(gender[c.voice], id + ' ' + c.voice); assert.ok(!used.has(c.voice), `${id} et ${used.get(c.voice)} : ${c.voice}`); used.set(c.voice, id); }
for (const city of Object.values(CITIES)) for (const info of city.npc) {
  assert.ok(CASTING[info.paper], 'pas de voix pour ' + info.paper);
  assert.equal(gender[castOf(info).voice], info.fallback === 'samir' ? 'm' : 'f', info.name);
  const lang = info.lang || city.lang;
  const p = livePrompt({ info, city: { ...city, lang, cityLang: city.langName }, level: 'A2', mission: MISSIONS[info.mission], known: ['x'], neighbours: city.npc });
  assert.ok(!/undefined|null|NaN/.test(p), info.name + '\n' + p);
  if (info.name === 'Brahim') { assert.match(p, /SELLING/); assert.match(p, /daba/); }
  if (info.name === 'Tarik' || info.name === 'Beatrice') assert.match(p, /SERVICE/);
  if (info.name === 'Zineb') assert.doesNotMatch(p, /SELLING|SERVICE|KITCHEN/);
  if (process.argv[2] === info.name) console.log(p);
}
for (const lang of Object.keys(LANGS)) { const p = buildSystemPrompt({ lang, level: 'B1' }, CHARACTERS.karim, '', null); assert.match(p, /CUTS IN/); assert.ok(!/undefined/.test(p)); }
const sale = buildSystemPrompt({ lang: 'ma', level: 'A2' }, CHARACTERS.karim, '', '\nIMMERSIVE ROLE-PLAY. Forget the teacher role for this call: you are a cheerful merchant in the souk.');
assert.match(sale, /SELLING/);
console.log('tout est bon');
