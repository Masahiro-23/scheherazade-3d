// Scheherazade 3D: app shell, settings, and the live call.
import { Stage } from './stage.js';
import { loadAvatar } from './avatar.js';
import { AudioEngine, b64FromBuffer } from './audio.js';
import { LiveSession, listLiveModels, FALLBACK_MODELS, setEndpointForTests, frenchError, ttsSample, summarize, pauseFor } from './live.js';
import { TurnMeter, isEcho, seconds } from './barge.js';
import { Ambience, ambienceFor, AMBIENCE_LABEL } from './ambience.js';
import { SCENES, SCENE_GROUPS, SCENE_BY_ID, scenePrompt, missionsFor, sheetOf, isWon } from './scenarios.js';
import { debrief } from './debrief.js';
const sm = (sc) => missionsFor(sc, S.level);
import { buildSystemPrompt, voiceStyle, LANGS, LEVELS, MODES, STYLES, styleOf, memoryBlock, openingNote } from './prompts.js';
import { CHARACTERS, CHARACTER_ORDER, COUNTRIES, CONTINENTS, LANG_COUNTRY, DECORS, TINTS, VOICES } from './characters.js';
import { applyCostume, clearCostume, COSTUMES, COSTUME_ORDER } from './costume.js';
import { addBeard } from './beard.js';
import { idbGet, idbSet, idbDel } from './store.js';
import { PORTRAITS, CUTOUTS, PortraitAnim } from './portraits.js';
import { HAIR } from './hair.js';
import * as THREE from 'three';
import { World } from './world.js';
import { WORLDS, WORLD_BY_ID, WORLD_SCENES, WORLD_FOR_LANG, dailyIndex, dayKey } from './worlds.js';
// the street scenes of the walk are scenes like the others (missions, report, best score)
for (const sc of WORLD_SCENES) SCENE_BY_ID[sc.id] = sc;

const $ = (id) => document.getElementById(id);
const LANG_FLAG = { it: '🇮🇹', en: '🇬🇧', us: '🇺🇸', es: '🇪🇸', ar: '🌙', ma: '🇲🇦', dz: '🇩🇿', tn: '🇹🇳', fr: '🇫🇷', de: '🇩🇪', zh: '🇨🇳', ja: '🇯🇵' };
// every picture URL carries a fingerprint of its content: a changed picture is downloaded again, an unchanged one stays cached
const ASSET_V = typeof __ASSETS__ !== 'undefined' ? __ASSETS__ : {};
const asset = (p) => (p && ASSET_V[p] ? p + '?v=' + ASSET_V[p] : p);
const VERSION = '1.0.0 (' + (typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev') + ')';

// ---------------- settings ----------------
const DEFAULTS = {
  key: '', userName: 'Hakim', lang: 'en', level: 'A2', mode: 'conv', style: 'classic', frHelp: true, memory: true,
  character: 'scheherazade', outfits: {}, voices: {}, tint: 'bleu', holo: true, keep: 35,
  walk: false, framing: 'bust', interrupt: true, silence: 0, models: null, modelsAt: 0,
  decor: 'nuit', decorDim: 60, amb: true, ambVol: 30, sfx: true, match: false, country: 'all', continent: 'all', tab: 'char',
  look: { sat: 100, contrast: 100, bright: 100, glow: 50 }, as3d: {},
  syncMs: 0, quick: true, scene: null, world: null, hero: 'samir', customWorld: null, gkey: '', g3d: false, fp: false, gyro: false, fpTips: 0, picVar: {}, colors: {}, hairs: {}, tourDone: false,
};
const LOOK0 = { sat: 100, contrast: 100, bright: 100, glow: 50 };
let S = { ...DEFAULTS };
try {
  const raw = JSON.parse(localStorage.getItem('sz3d') || '{}');
  // before the two styles existed, any lesson type other than free chat meant "teacher"
  if (!raw.style && raw.mode && raw.mode !== 'conv') raw.style = 'prof';
  // characters stay in place by default (Hakim, 2026-12-13): switch walking off once for everyone
  if (!raw.still1) { raw.walk = false; raw.still1 = true; }
  // the pause before an answer now follows the level: the old standard value becomes automatic, a chosen one stays
  if (!raw.pause1) { if (+raw.silence === 1000) raw.silence = 0; raw.pause1 = true; }
  S = { ...DEFAULTS, ...raw };
  // a voice of the wrong gender chosen earlier no longer fits the character: back to its own voice
  for (const [id, v] of Object.entries(S.voices || {})) {
    const c = CHARACTERS[id], g = (VOICES.find((x) => x[0] === v) || [])[1];
    if (c && c.base && g && g !== c.base) delete S.voices[id];
  }
} catch (_) {}
const save = () => { try { localStorage.setItem('sz3d', JSON.stringify(S)); } catch (_) {} };

// What each character remembers of your conversations: last exchanges + a short summary of older ones.
let convs = {};
try { convs = JSON.parse(localStorage.getItem('sz3d-conv') || '{}') || {}; } catch (_) {}
try {
  // the old shared history becomes the memory of the character you were talking to
  const old = JSON.parse(localStorage.getItem('sz3d-history') || 'null');
  if (Array.isArray(old) && old.length) {
    const id = JSON.parse(localStorage.getItem('sz3d') || '{}').character || 'scheherazade';
    if (!convs[id]) convs[id] = { turns: old.filter((h) => h && h.t && !/^\(/.test(h.t)).slice(-40), summary: '', lastAt: old[old.length - 1].at || Date.now() };
    localStorage.removeItem('sz3d-history');
    localStorage.setItem('sz3d-conv', JSON.stringify(convs));
  }
} catch (_) {}
const saveConvs = () => {
  for (const id of Object.keys(convs)) if (convs[id].turns.length > 60) convs[id].turns = convs[id].turns.slice(-60);
  try { localStorage.setItem('sz3d-conv', JSON.stringify(convs)); } catch (_) {}
};
const convOf = (id) => (convs[id] = convs[id] || { turns: [], summary: '', lastAt: 0 });

// learner's notebook (words + corrections) and progress (days, minutes, best scores)
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch (_) { return d; } };
let notebook = load('sz3d-notebook', { words: [], fixes: [] });
let progress = load('sz3d-progress', { days: {}, calls: 0, seconds: 0, best: {} });
const saveNotebook = () => { try { localStorage.setItem('sz3d-notebook', JSON.stringify({ words: notebook.words.slice(-300), fixes: notebook.fixes.slice(-200) })); } catch (_) {} };
const saveProgress = () => { try { localStorage.setItem('sz3d-progress', JSON.stringify(progress)); } catch (_) {} };

const params = new URLSearchParams(location.search);
if (params.get('mockws')) setEndpointForTests(params.get('mockws'), params.get('mockapi'));

// ---------------- UI helpers ----------------
let toastTimer;
function toast(msg, err) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.toggle('err', !!err);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), err ? 6000 : 3200);
}
function setStatus(text, kind) {
  $('statusText').textContent = text;
  $('status').className = 'pill ' + (kind || '');
}
function setHint(t) { $('hint').textContent = t; }

// ---------------- stage + avatar ----------------
const stage = new Stage($('stage'));
stage.setCanWander(false);
stage.autoQuality = true;
stage.setTint(tintHex());
stage.setHolo(S.holo, S.keep / 100);
stage.setFraming(S.framing);
stage.onFraming = (f) => { S.framing = f; save(); $('framingSel').value = f; };
stage.setDecorDim(S.decorDim / 100);
const amb = new Ambience();
amb.on = S.amb !== false; amb.vol = (S.ambVol ?? 30) / 100; amb.sfxOn = S.sfx !== false;
// browsers only allow sound after a tap
addEventListener('pointerdown', () => amb.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => { if (amb.ctx) { if (document.hidden) amb.ctx.suspend(); else amb.ctx.resume(); } });
applyDecor();
applyLook();
if (S.fp) stage.setFirstPerson(true);
if (S.fp && S.gyro) stage.setGyro(true);
function applyLook() {
  const L = { ...LOOK0, ...S.look };
  stage.setLook({ sat: L.sat / 100, contrast: L.contrast / 100, bright: L.bright / 100, glow: L.glow / 100 });
}
const usesPicture = (def) => !!(def && def.img && (def.no3d || !S.as3d[def.id]));
// which of Hakim's pictures the character wears (several pictures = several outfits)
function picId(def) { return def.id; }
// clothes colours ('orig' = as drawn / as designed, or any '#rrggbb' from the colour picker)
const GARMENT_COLORS = [
  ['orig', 'D’origine', null], ['bleu', 'Bleu nuit', '#1f3f9a'], ['ciel', 'Bleu ciel', '#5fb2ee'], ['vert', 'Émeraude', '#16956b'],
  ['rouge', 'Rouge', '#c4161c'], ['bordeaux', 'Bordeaux', '#7a1430'], ['rose', 'Rose', '#e86aa0'], ['violet', 'Violet', '#7445c4'],
  ['or', 'Or', '#d9a83a'], ['blanc', 'Blanc', '#f4f1ea'], ['noir', 'Noir', '#1c1c22'],
];
const garmentHex = (def) => { const v = S.colors[def.id]; if (/^#[0-9a-f]{6}$/i.test(v || '')) return v; const g = GARMENT_COLORS.find((c) => c[0] === v); return g ? g[2] : null; };

// hair colours, chosen on their own (the clothes colour never touches the hair)
const HAIR_COLORS = [
  ['orig', 'D’origine', null], ['noir', 'Noir', '#16120f'], ['brun', 'Brun', '#3b2416'], ['chatain', 'Châtain', '#6b4428'],
  ['auburn', 'Auburn', '#8a3a1c'], ['roux', 'Roux', '#c8561e'], ['blond', 'Blond', '#d9b25c'], ['platine', 'Blond platine', '#eee2bf'],
  ['gris', 'Gris argent', '#b9bcc4'], ['bleu', 'Bleu', '#3f7fe0'], ['rose', 'Rose', '#f07ab4'], ['violet', 'Violet', '#8a52d8'], ['vert', 'Vert', '#2fae7a'],
];
const hairHex = (def) => { const v = (S.hairs || {})[def.id]; if (/^#[0-9a-f]{6}$/i.test(v || '')) return v; const g = HAIR_COLORS.find((c) => c[0] === v); return g ? g[2] : null; };

const decorId = () => (DECORS.find((x) => x.id === S.decor) || DECORS[0]).id;
function applyDecor() {
  let d = DECORS.find((x) => x.id === S.decor) || DECORS[0];
  amb.play(ambienceFor(d.id));
  // your own hologram room, seen from inside: the empty hologram room all around you
  let pic = false; try { pic = usesPicture(currentChar()); } catch (_) {}
  if (d.id === 'nuit' && S.fp && pic) d = DECORS.find((x) => x.id === 'holo');
  stage.setDecor(asset(d.file), d.focus);
}

function tintHex() { return (TINTS.find((t) => t.id === S.tint) || TINTS[0]).hex; }

// while you talk to someone in the street, the call is with them (not with the hologram character)
let talkTo = null; // { char, scene, npc }
const activeSceneId = () => (talkTo ? talkTo.scene : S.scene);
function currentChar() {
  if (talkTo && CHARACTERS[talkTo.char]) return CHARACTERS[talkTo.char];
  if (S.character === 'custom') return customChar || CHARACTERS.scheherazade;
  return CHARACTERS[S.character] || CHARACTERS.scheherazade;
}
let customChar = null;
let loadToken = 0;

async function loadCharacter() {
  const token = ++loadToken;
  const ch = S.character;
  const L = $('loading');
  // switching character: the scene stays visible behind, with the new face shown at once
  L.classList.toggle('swap', !!loadCharacter.once);
  loadCharacter.once = true;
  const th = $('loadingThumb');
  if (ch !== 'custom' && CHARACTERS[ch]) { th.src = asset('thumbs/' + (CHARACTERS[ch].img ? picId(CHARACTERS[ch]) : ch) + '.webp'); th.hidden = false; } else th.hidden = true;
  L.classList.remove('done');
  $('loadingBar').style.width = '0%';
  if (S.fp) applyDecor();
  try {
    let src;
    let def;
    if (ch === 'custom') {
      const rec = await idbGet('custom');
      if (!rec) throw new Error('Aucun personnage importé');
      customChar = { id: 'custom', name: rec.name, persona: 'a friendly language teacher.', voice: rec.voice || 'Orus', outfits: [], costume: 'orig', credit: 'Personnage importé', hide: [] };
      src = rec.data;
      def = customChar;
    } else {
      def = CHARACTERS[ch] || CHARACTERS.scheherazade;
      src = def.file;
    }
    $('loadingText').textContent = `${def.name} se matérialise…`;
    if (usesPicture(def)) {
      // Hakim's own hologram picture, brought to life
      // own room = the whole picture; other scenery = the character cut out, standing on the projector
      // (in first person, the character always stands on the projector, in the room with you)
      const pid = picId(def), file = 'portraits/' + pid + '.webp';
      const cut = (decorId() !== 'nuit' || S.fp) && CUTOUTS[pid] ? CUTOUTS[pid] : null;
      const tex = await new THREE.TextureLoader().loadAsync(asset(cut ? file.replace('.webp', '-cut.webp') : file), (e) => { if (e.total) $('loadingBar').style.width = Math.round(e.loaded / e.total * 100) + '%'; });
      // dyed clothes on the whole picture: the cut-out tells where the character is
      let mask = null;
      if (!cut && garmentHex(def) && CUTOUTS[pid]) mask = await new THREE.TextureLoader().loadAsync(asset(file.replace('.webp', '-cut.webp'))).catch(() => null);
      const hairInfo = HAIR[pid] || null;
      const hair = hairInfo ? await new THREE.TextureLoader().loadAsync(asset('portraits/' + pid + '-hair.webp')).catch(() => null) : null;
      if (token !== loadToken) { tex.dispose(); if (hair) hair.dispose(); return; }
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      const data = { ...PORTRAITS[pid], headTop: CUTOUTS[pid] ? CUTOUTS[pid].top : null };
      const anim = new PortraitAnim(data);
      stage.setGarment(garmentHex(def)); stage.setHair(hair ? hairHex(def) : null);
      stage.setPortrait({ tex, data, anim, cut, mask, hair, hairInfo, maskRect: CUTOUTS[pid] ? CUTOUTS[pid].crop : null, height: def.age === 'child' ? 1.25 : def.base === 'f' ? 1.64 : 1.74 });
      $('charName').textContent = def.name;
      if (!inCall) setStatus(def.base === 'm' ? 'Prêt' : 'Prête', '');
      document.title = def.name;
      $('credits').textContent = 'Image d’hologramme de Hakim · Scheherazade 3D v' + VERSION;
      $('loading').classList.add('done');
      amb.sfx('sfx-holo');
      anim.greet();
      return;
    }
    const T0 = performance.now();
    const av = await loadAvatar(src, { hide: def.hide, canWalk: S.walk, scale: def.scale, headScale: def.headScale, onProgress: (p) => { $('loadingBar').style.width = Math.round(p * 100) + '%'; } });
    if (token !== loadToken) { av.dispose(); return; }
    const T1 = performance.now();
    if (def.beard) addBeard(av);
    stage.setAvatar(av);
    const T2 = performance.now();
    applyOutfit();
    const T3 = performance.now();
    window.__szT = { load: Math.round(T1 - T0), set: Math.round(T2 - T1), outfit: Math.round(T3 - T2) };
    $('charName').textContent = def.name;
    if (!inCall) setStatus(def.base === 'm' ? 'Prêt' : 'Prête', '');
    document.title = def.name;
    $('credits').textContent = def.credit + ' · Scheherazade 3D v' + VERSION;
    $('loading').classList.add('done');
    amb.sfx('sfx-holo');
    av.playGesture('wave', false);
  } catch (e) {
    console.error(e);
    $('loading').classList.add('done');
    toast('Impossible de charger ce personnage : ' + (e.message || e), true);
    if (ch !== 'scheherazade') { S.character = 'scheherazade'; save(); renderSettings(); loadCharacter(); }
  }
}

// Every outfit a character can wear: its own colour variants, the traditional costumes, its everyday clothes.
function outfitsFor(def) {
  const list = [];
  if (!def.base) return [{ id: 'orig', label: 'D’origine', icon: '👕' }];
  const native = COUNTRIES[def.country] && COSTUMES[def.country] ? def.country : null;
  if (def.id === 'salim') list.push({ id: 'salim', label: 'Prince des contes', icon: '👳' });
  for (const o of def.outfits || []) list.push({ id: o.id, label: o.label, color: Object.values(o.parts)[0], parts: o.parts });
  if (native) list.push({ id: native, label: 'Tenue de ' + COUNTRIES[native].label, icon: COUNTRIES[native].flag, costume: true });
  for (const c of COSTUME_ORDER) if (c !== native && COSTUMES[c][def.base]) list.push({ id: c, label: COUNTRIES[c].label, icon: COUNTRIES[c].flag, costume: true });
  if (def.base === 'm' && def.id !== 'salim') list.push({ id: 'salim', label: 'Prince des contes', icon: '👳' });
  list.push({ id: 'orig', label: def.id === 'scheherazade' ? 'Décontractée' : 'Tenue de tous les jours', icon: '👕' });
  return list;
}
function outfitId(def) {
  const list = outfitsFor(def);
  const want = S.outfits[def.id || S.character] || def.costume;
  return (list.find((o) => o.id === want) || list[0]).id;
}
function applyOutfit() {
  const def = currentChar();
  const av = stage.avatar;
  if (!av || stage.portrait) return;
  const id = outfitId(def);
  const o = outfitsFor(def).find((x) => x.id === id);
  const color = garmentHex(def);
  if (def.base) applyCostume(av, { base: def.base, skin: def.skin, hair: hairHex(def) || def.hair }, COSTUMES[id] ? id : 'none', color);
  else clearCostume(av);
  if (o && o.parts) av.applyOutfit(color ? { parts: { ...o.parts, [Object.keys(o.parts)[0]]: color } } : o);
  else if (color && !COSTUMES[id]) av.applyOutfit({ parts: def.base === 'm' || (!def.base && false) ? { huku_bake: color, wear: color } : { Tops: color } });
}

// ---------------- conversation state ----------------
const audio = new AudioEngine();
let session = null;
let inCall = false;
let muted = false;
let speaking = false;
let speakingUntil = 0;
let dropAudio = false;
let botLine = '';
let meLine = '';
let lastUserAt = 0;
let lastBotAudioAt = 0;
let userTalkUntil = 0;
let wakeLock = null;
let pendingText = null;
let hiddenAt = 0;

audio.onPlaying = (p) => {
  if (p) { speaking = true; }
  else speakingUntil = performance.now() + 250;
  updateMicGate();
};
audio.onLevel = (rms) => {
  if (rms > 0.035 && !speaking) userTalkUntil = performance.now() + 500;
  const vu = $('vu');
  const v = Math.min(1, rms * 9);
  vu.style.setProperty('--s', (1 + v * 0.25).toFixed(3));
  vu.style.setProperty('--o', muted ? 0 : (0.15 + v).toFixed(2));
};
// time between your last word and the first sound of the answer
const meter = new TurnMeter();
let bargedAt = 0;
audio.onVoice = () => { if (!speaking) meter.voice(performance.now()); };
audio.onBarge = () => { bargedAt = performance.now(); userTalkUntil = bargedAt + 800; };
audio.onChunk = (pcm) => {
  if (!session || !session.ready || muted) return;
  session.sendAudio(b64FromBuffer(pcm));
};

function updateMicGate() {
  // Without barge-in, the mic is paused while she talks (no echo, no self-interruption).
  const allow = !muted && (S.interrupt || !(speaking || audio.playing));
  audio.setMicSending(allow);
}

function showLines() {
  $('botLine').textContent = botLine;
  $('meLine').textContent = meLine;
}

async function getModels() {
  const fresh = S.models && Date.now() - S.modelsAt < 3 * 864e5;
  if (fresh) return S.models;
  try {
    const list = await listLiveModels(S.key);
    S.models = list.length ? list : FALLBACK_MODELS.slice();
    S.modelsAt = Date.now();
    save();
  } catch (e) {
    if (e.status === 400 || e.status === 401 || e.status === 403) throw new Error(frenchError(e.message));
    S.models = S.models || FALLBACK_MODELS.slice();
  }
  return S.models;
}

let diagHead = '';
let call = null;
let review = false;
// what was said since the last saved exchange (kept apart from the subtitles, which can be cleared or cut)
let turnU = '', turnB = '', userFresh = true, botFresh = true;
const remembering = () => !!(call && !call.scene && !call.review && S.memory !== false);
function pushHistory(r, t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (t && call) call.log.push({ r, t: t.slice(0, 400) });
  if (!t || !remembering()) return;
  const conv = convOf(call.char);
  const last = conv.turns[conv.turns.length - 1];
  if (last && last.r === r && last.t === t) return;
  conv.turns.push({ r, t: t.slice(0, 400), at: Date.now(), lang: S.lang });
  conv.lastAt = Date.now();
  saveConvs();
}
function commitTurn(cut) {
  if (turnU.trim()) { pushHistory('u', turnU); if (call) call.turns++; }
  if (turnB.trim()) pushHistory('b', turnB.trim() + (cut && !/[.!?…]$/.test(turnB.trim()) ? '…' : ''));
  turnU = ''; turnB = '';
}

async function startCall(opts = {}) {
  if (inCall) return;
  if (!S.key) { openOnboard(); return; }
  inCall = true; window.__szInCall = true;
  document.body.classList.add('incall');
  setStatus('Connexion…', 'wait');
  setHint('');
  try {
    await audio.init();
  } catch (e) {
    endCall();
    toast('Le son ne peut pas démarrer : ' + e.message, true);
    return;
  }
  if (!opts.reason) micBip();
  let micOk = true;
  try {
    await audio.startMic();
  } catch (e) {
    micOk = false;
    toast(e.name === 'NotAllowedError' ? 'Micro refusé. Autorise le micro pour Scheherazade dans les réglages de Chrome (icône ⓘ à côté de l’adresse), ou écris-lui avec le clavier.' : 'Micro indisponible : ' + e.message, true);
  }
  if (!inCall) return;
  let models;
  try { models = await getModels(); }
  catch (e) { endCall(); toast(e.message, true); openOnboard(); return; }
  if (!inCall) return;
  const def = currentChar();
  const voice = S.voices[def.id || S.character] || def.voice;
  const scene = activeSceneId() && SCENE_BY_ID[activeSceneId()];
  // a street character speaks the language of their scene
  const SS = talkTo && scene ? { ...S, lang: scene.lang } : S;
  const extraPrompt = review ? reviewPrompt() : scene ? scenePrompt(scene, { langName: (LANGS[SS.lang] || LANGS.en).name, level: S.level }) : null;
  const mem = !extraPrompt && S.memory !== false ? convOf(def.id || S.character) : null;
  const greet = review ? '[App: The review session starts now. Greet me in one short sentence and ask the first question.]'
    : scene ? (opts.reason ? '[App: The connection was refreshed. Continue the scene where it was, in character, without starting it again.]' : '[App: I have just arrived in the scene. Open the scene now, in character.]')
    : openingNote(S, mem, opts.reason);
  const k = opts.keep || {};
  call = { start: k.start || Date.now(), fixes: k.fixes || [], words: k.words || [], missions: k.missions || new Set(), log: k.log || [], level: S.level, stars: 0, advice: '', turns: k.turns || 0, scene: scene ? scene.id : null, review: !!review, char: def.id || S.character, lang: SS.lang, world: !!talkTo };
  turnU = ''; turnB = ''; userFresh = true; botFresh = true;
  if (!opts.reason) { botLine = ''; meLine = ''; showLines(); }
  session = new LiveSession({
    key: S.key, models, voice, interrupt: S.interrupt, silenceMs: +S.silence || pauseFor(S.level),
    system: buildSystemPrompt(SS, def, mem ? memoryBlock(mem) : '', extraPrompt),
    on: {
      status: (st) => {
        if (st === 'connecting') setStatus('Connexion…', 'wait');
        if (st === 'reconnecting') setStatus('Reconnexion…', 'wait');
      },
      ready: (model, ms) => {
        if (!speaking) setStatus(micOk ? 'Je t’écoute' : 'Écris-moi', 'live');
        diagHead = `Modèle : ${model} · connexion ${ms} ms`;
        $('diag').textContent = diagHead;
        if (S.models[0] !== model) { S.models = [model, ...S.models.filter((m) => m !== model)]; save(); }
        if (!session.greeted) {
          session.greeted = true;
          if (!opts.reason) greetGesture();
          if (pendingText) { meLine = pendingText; showLines(); pushHistory('u', pendingText); call.turns++; session.sendText(pendingText); }
          else session.sendText(greet);
          pendingText = null;
        }
        updateMicGate();
      },
      audio: (b64) => {
        if (dropAudio) return;
        lastBotAudioAt = performance.now();
        const wait = meter.answer(lastBotAudioAt);
        if (wait !== null) $('diag').textContent = `${diagHead} · dernière réponse en ${seconds(wait)} · en général ${seconds(meter.median)} (sur ${meter.list.length})`;
        userFresh = true;
        audio.play(b64);
        speaking = true;
        setStatus(currentChar().base === 'm' ? 'Il parle' : 'Elle parle', 'talk');
      },
      interrupted: () => {
        audio.flush();
        speaking = false;
        if (botLine && !/[.!?…]\s*$/.test(botLine)) botLine += '…';
        commitTurn(true);
        botFresh = true; userFresh = true;
        showLines();
        setStatus('Je t’écoute', 'live');
      },
      userText: (t) => {
        if (userFresh) { meLine = ''; userFresh = false; }
        // a new thing said by the learner: what she said before is a finished turn
        if (turnB.trim()) commitTurn(true);
        meLine = (meLine + t).replace(/\s+/g, ' ').trimStart();
        turnU += t;
        // the microphone heard the character instead of the learner: be harder to convince
        if (bargedAt && performance.now() - bargedAt < 4000 && isEcho(meLine, botLine)) { bargedAt = 0; audio.gate.wasEcho(); }
        botFresh = true;
        lastUserAt = performance.now();
        showLines();
      },
      botText: (t) => {
        if (dropAudio) return;
        if (botFresh) { botLine = ''; botFresh = false; }
        botLine = (botLine + t).replace(/\s+/g, ' ').trimStart();
        turnB += t;
        showLines();
      },
      turnComplete: () => {
        dropAudio = false;
        commitTurn(false);
        botFresh = true; userFresh = true;
        if (call.closing) setTimeout(() => { if (inCall && call.closing && !audio.playing) endCall(); }, 2500);
        setTimeout(() => { if (inCall && !audio.playing) setStatus(muted ? 'Micro coupé' : 'Je t’écoute', 'live'); }, 300);
      },
      fatal: (msg) => {
        toast(msg, true);
        endCall();
      },
      tool: (name, args) => onTool(name, args),
      log: (m) => console.info('[live]', m),
    },
  });
  session.connect();
  requestWakeLock();
}

// After a call, older exchanges are folded into a short written memory, so she remembers weeks of calls.
async function compactMemory(id) {
  const conv = convs[id];
  if (!conv || conv.turns.length <= 36 || compactMemory.busy || !S.key) return;
  compactMemory.busy = true;
  try {
    const older = conv.turns.slice(0, conv.turns.length - 20);
    const name = (CHARACTERS[id] || currentChar()).name;
    const sum = await summarize(S.key, conv.summary, older, name);
    if (sum) {
      const cut = older[older.length - 1].at;
      conv.summary = sum;
      conv.turns = conv.turns.filter((t) => t.at > cut);
      saveConvs();
    }
  } finally { compactMemory.busy = false; }
}

function endCall(opts = {}) {
  const wasIn = inCall;
  inCall = false; window.__szInCall = false;
  if (wasIn && call) {
    commitTurn(true);
    if (remembering() && call.turns) convOf(call.char).lastAt = Date.now();
    saveConvs();
    if (!opts.silent) { finishCall(); compactMemory(call.char); }
  }
  if (!opts.silent) review = false;
  if (!opts.silent && talkTo) { talkTo = null; world.endTalk(); renderMissions(); updateWorldHud(); $('charName').textContent = currentChar().name; }
  document.body.classList.remove('incall');
  if (session) { session.close(); session = null; }
  audio.flush();
  audio.stopMic();
  speaking = false;
  dropAudio = false;
  if (opts.silent) return;
  if (audio.ready) audio.beep(440, 120, 0.06);
  setStatus(currentChar().base === 'm' ? 'Prêt' : 'Prête', '');
  setHint(world.active ? '' : 'Touche le bouton vert pour l’appeler');
  releaseWakeLock();
}
async function requestWakeLock() {
  try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (_) {}
}
function releaseWakeLock() { try { if (wakeLock) wakeLock.release(); } catch (_) {} wakeLock = null; }

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  if (inCall) {
    if (Date.now() - hiddenAt > 120000) { endCall(); toast('Appel terminé pendant ton absence.'); return; }
    requestWakeLock();
    if (audio.ctx && audio.ctx.state !== 'running') audio.ctx.resume();
  }
});

// ---------------- controls ----------------
$('callBtn').addEventListener('click', () => { if (inCall) endCall(); else startCall(); });
$('muteBtn').addEventListener('click', () => {
  muted = !muted;
  $('muteBtn').classList.toggle('muted', muted);
  $('muteBtn').setAttribute('aria-label', muted ? 'Rallumer mon micro' : 'Couper mon micro');
  updateMicGate();
  if (session && muted) session.audioStreamEnd();
  if (inCall && !muted) micBip();
  if (inCall) setStatus(muted ? 'Micro coupé' : 'Je t’écoute', 'live');
});
$('keyboardBtn').addEventListener('click', () => {
  const bar = $('typebar');
  const on = bar.hidden;
  bar.hidden = !on;
  document.body.classList.toggle('typing', on);
  $('keyboardBtn').classList.toggle('on', on);
  if (on) $('typeInput').focus();
});
$('typebar').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = $('typeInput').value.trim();
  if (!t) return;
  $('typeInput').value = '';
  sendTyped(t);
});
function sendTyped(t) {
  if (session && session.ready) {
    audio.flush();
    commitTurn(true);
    meLine = t; userFresh = false; botFresh = true; showLines();
    lastUserAt = performance.now();
    session.sendText(t);
    pushHistory('u', t);
    call.turns++;
  } else {
    pendingText = t;
    if (!inCall) startCall();
  }
}
stage.onTap = () => {
  // tap on her while she talks = stop her
  if (inCall && (speaking || audio.playing)) { audio.flush(); dropAudio = true; speaking = false; setStatus('Je t’écoute', 'live'); }
};

// ---------------- onboarding (Google key) ----------------
function openOnboard() { $('onboard').hidden = false; $('keyMsg').textContent = ''; }
$('pasteKey').addEventListener('click', async () => {
  try {
    const t = (await navigator.clipboard.readText()).trim();
    if (t) { $('keyInput').value = t; checkKey(); }
    else $('keyMsg').textContent = 'Le presse-papiers est vide : copie d’abord la clé sur la page Google.';
  } catch (_) {
    $('keyMsg').textContent = 'Appuie longuement dans la case ci-dessous puis « Coller ».';
    $('keyInput').focus();
  }
});
$('saveKey').addEventListener('click', checkKey);
async function checkKey() {
  const k = $('keyInput').value.trim().replace(/\s/g, '');
  if (!k) { $('keyMsg').textContent = 'Colle ta clé d’abord.'; return; }
  $('keyMsg').textContent = 'Vérification…';
  try {
    const list = await listLiveModels(k);
    S.key = k;
    S.models = list.length ? list : FALLBACK_MODELS.slice();
    S.modelsAt = Date.now();
    save();
    $('keyMsg').textContent = 'Parfait, c’est prêt !';
    setTimeout(() => { $('onboard').hidden = true; if (!S.tourDone) openTour(); else toast('Clé enregistrée. Touche le bouton vert pour l’appeler.'); }, 700);
  } catch (e) {
    if (e.status) $('keyMsg').textContent = frenchError(e.message);
    else {
      // network problem: keep the key anyway, the call will tell
      S.key = k; save();
      $('keyMsg').textContent = 'Pas de réseau pour vérifier, clé enregistrée quand même.';
      setTimeout(() => { $('onboard').hidden = true; }, 900);
    }
  }
}

// ---------------- settings sheet ----------------
function chip(label, pressed, onClick, color) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  if (color) { const d = document.createElement('span'); d.className = 'dot'; d.style.background = color; d.style.color = color; b.appendChild(d); }
  b.appendChild(document.createTextNode(label));
  b.addEventListener('click', onClick);
  return b;
}
function fillSelect(sel, entries, value) {
  sel.textContent = '';
  for (const [v, l] of entries) {
    const o = document.createElement('option');
    o.value = v; o.textContent = l;
    sel.appendChild(o);
  }
  sel.value = value;
}
function tile({ label, sub, img, icon, flag, pressed, onClick, color }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tile';
  b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  const ph = () => { const d = document.createElement('span'); d.className = 'ph'; d.textContent = icon || label[0]; if (color) { d.style.color = color; d.style.textShadow = '0 0 14px ' + color; } return d; };
  if (img) {
    const im = document.createElement('img');
    im.src = img; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
    im.addEventListener('error', () => im.replaceWith(ph()));
    b.appendChild(im);
  } else b.appendChild(ph());
  if (flag) { const f = document.createElement('span'); f.className = 'flag'; f.textContent = flag; b.appendChild(f); }
  const t = document.createElement('b'); t.textContent = label; b.appendChild(t);
  if (sub) { const sm = document.createElement('small'); sm.textContent = sub; b.appendChild(sm); }
  b.addEventListener('click', onClick);
  return b;
}
function pickCharacter(id) {
  if (S.character === id) return;
  S.character = id;
  if (S.match && id !== 'custom') matchLanguage(false);
  save(); renderSettings(); loadCharacter(); restartIfInCall();
}
// Outfit + scenery of the country that goes with the lesson language
function matchLanguage(apply) {
  const c = LANG_COUNTRY[S.lang];
  if (!c) return;
  const def = currentChar();
  if (DECORS.some((d) => d.id === c)) S.decor = c;
  save();
  if (apply) { applyDecor(); if (usesPicture(def)) loadCharacter(); }
}
function showTab(name) {
  S.tab = name; save();
  for (const t of document.querySelectorAll('.tabs [role=tab]')) t.setAttribute('aria-selected', t.dataset.tab === name ? 'true' : 'false');
  for (const p of document.querySelectorAll('.pane')) p.hidden = p.dataset.pane !== name;
  const ps = document.querySelector('#settings .panes'); if (ps && showTab.last !== name) ps.scrollTop = 0;
  showTab.last = name;
}
for (const t of document.querySelectorAll('.tabs [role=tab]')) t.addEventListener('click', () => showTab(t.dataset.tab));

async function renderSettings() {
  // characters, by continent then country (only places that have characters)
  const has = new Set(CHARACTER_ORDER.map((id) => CHARACTERS[id].country));
  const conts = CONTINENTS.filter((k) => k.countries.some((c) => has.has(c)));
  if (S.continent && S.continent !== 'all' && !conts.some((k) => k.id === S.continent)) S.continent = 'all';
  const cont = conts.find((k) => k.id === S.continent);
  const cc = $('countryChips'); cc.textContent = '';
  cc.appendChild(chip('🌐 Tous', !cont, () => { S.continent = 'all'; S.country = 'all'; save(); renderSettings(); }));
  for (const k of conts) cc.appendChild(chip(k.icon + ' ' + k.label, cont === k, () => { S.continent = k.id; S.country = 'all'; save(); renderSettings(); }));
  const sub = $('countrySub');
  sub.textContent = ''; sub.hidden = true;
  if (cont) {
    const cs = cont.countries.filter((c) => has.has(c));
    if (cs.length > 1) {
      sub.hidden = false;
      sub.appendChild(chip('Tous', S.country === 'all', () => { S.country = 'all'; save(); renderSettings(); }));
      for (const c of cs) sub.appendChild(chip(COUNTRIES[c].flag + ' ' + COUNTRIES[c].label, S.country === c, () => { S.country = c; save(); renderSettings(); }));
    }
  }
  if (S.country !== 'all' && !(cont && cont.countries.includes(S.country))) S.country = 'all';
  const grid = $('charGrid'); grid.textContent = '';
  const hasCustom = !!(await idbGet('custom').catch(() => null));
  for (const k of cont ? [cont] : conts) {
    const ids = CHARACTER_ORDER.filter((id) => k.countries.includes(CHARACTERS[id].country) && (S.country === 'all' || CHARACTERS[id].country === S.country))
      .sort((a, b) => k.countries.indexOf(CHARACTERS[a].country) - k.countries.indexOf(CHARACTERS[b].country));
    if (!ids.length) continue;
    if (!cont) { const h = document.createElement('div'); h.className = 'gridHead'; h.textContent = k.icon + ' ' + k.label; grid.appendChild(h); }
    for (const id of ids) {
      const c = CHARACTERS[id];
      const kind = c.kind || (c.age === 'child' ? (c.base === 'f' ? 'fille' : 'garçon') : (c.base === 'f' ? 'femme' : 'homme'));
      grid.appendChild(tile({ label: c.name, sub: COUNTRIES[c.country].label + ' · ' + kind, img: asset('thumbs/' + id + '.webp'), flag: COUNTRIES[c.country].flag, pressed: S.character === id, onClick: () => pickCharacter(id) }));
    }
  }
  if (hasCustom && !cont) grid.appendChild(tile({ label: (customChar && customChar.name) || 'Mon personnage', sub: 'Importé', icon: '★', pressed: S.character === 'custom', onClick: () => pickCharacter('custom') }));
  const def = currentChar();
  const pic = usesPicture(def);
  $('outfitFor').textContent = 'Couleur de la tenue de ' + def.name + ' :';
  // clothes colour
  const gc = $('garChips'); gc.textContent = '';
  for (const [cid, label, hex] of GARMENT_COLORS) gc.appendChild(chip(label, (S.colors[def.id] || 'orig') === cid, () => setGarment(cid), hex || undefined));
  const custom = /^#/.test(S.colors[def.id] || '');
  if (custom) gc.appendChild(chip('Ma couleur', true, () => {}, S.colors[def.id]));
  $('garPicker').value = custom ? S.colors[def.id] : '#4cc9ff';
  // hair colour
  const hc = $('hairChips'); hc.textContent = '';
  const hasHair = !pic || HAIR[picId(def)];
  $('hairBox').hidden = !hasHair || !def.base && !pic;
  for (const [cid, label, hex] of HAIR_COLORS) hc.appendChild(chip(label, ((S.hairs || {})[def.id] || 'orig') === cid, () => setHairColor(cid), hex || undefined));
  const hcustom = /^#/.test((S.hairs || {})[def.id] || '');
  if (hcustom) hc.appendChild(chip('Ma couleur', true, () => {}, S.hairs[def.id]));
  $('hairPicker').value = hcustom ? S.hairs[def.id] : '#d9b25c';
  $('matchToggle').checked = S.match;
  // scenery
  const dg = $('decorGrid'); dg.textContent = '';
  for (const d of DECORS) {
    const label = d.id === 'nuit' && pic ? 'Salle d’origine' : d.label;
    const img = asset(d.file ? 'thumbs/decor-' + d.id + '.webp' : pic ? 'thumbs/' + def.id + '.webp' : null);
    dg.appendChild(tile({ label, img, icon: '✦', pressed: S.decor === d.id, onClick: () => { if (S.decor === d.id) return; S.decor = d.id; save(); applyDecor(); if (usesPicture(currentChar())) loadCharacter(); renderSettings(); } }));
  }
  $('decorDim').value = S.decorDim;
  $('ambToggle').checked = S.amb !== false; $('ambRange').value = S.ambVol ?? 30; $('sfxToggle').checked = S.sfx !== false; $('ambKind').textContent = '(' + AMBIENCE_LABEL[ambienceFor(decorId())] + ')';
  const tc = $('tintChips'); tc.textContent = '';
  for (const t of TINTS) tc.appendChild(chip(t.label, S.tint === t.id, () => { S.tint = t.id; save(); stage.setTint(t.hex); renderSettings(); }, t.hex));
  $('holoToggle').checked = S.holo;
  const L = { ...LOOK0, ...S.look };
  $('satRange').value = L.sat; $('contrastRange').value = L.contrast; $('brightRange').value = L.bright; $('glowRange').value = L.glow;
  $('as3dRow').hidden = !(def.img && def.base && !def.no3d);
  $('as3dToggle').checked = !!S.as3d[def.id];
  $('as3dNote').textContent = S.as3d[def.id] ? 'Activé : modèle 3D animé. Désactive pour revenir à son image.' : 'Le personnage devient un modèle 3D animé au lieu de son image';
  $('decorNote').hidden = !pic;
  $('walkToggle').checked = S.walk;
  $('fpToggle').checked = S.fp;
  $('gyroToggle').checked = S.gyro;
  $('framingSel').value = S.framing;
  fillSelect($('langSel'), Object.entries(LANGS).map(([k, v]) => [k, v.label]), S.lang);
  fillSelect($('levelSel'), LEVELS.map((l) => [l, l]), S.level);
  fillSelect($('modeSel'), Object.entries(MODES).map(([k, v]) => [k, v.label]), S.mode in MODES ? S.mode : 'conv');
  const sc2 = $('styleCards'); sc2.textContent = '';
  for (const [id, st] of Object.entries(STYLES)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'styleCard';
    b.setAttribute('aria-pressed', styleOf(S) === id ? 'true' : 'false');
    b.innerHTML = `<b>${st.icon} ${esc(st.label)}</b><small>${esc(st.note)}</small>`;
    b.addEventListener('click', () => setStyle(id));
    sc2.appendChild(b);
  }
  $('profOpts').hidden = styleOf(S) !== 'prof';
  $('frHelpToggle').checked = S.frHelp !== false;
  $('memoryToggle').checked = S.memory !== false;
  const cv = convs[def.id || S.character];
  const nT = cv ? cv.turns.length : 0;
  $('memInfo').textContent = S.memory === false ? 'Désactivé : chaque appel repart de zéro.' : nT || (cv && cv.summary) ? `${def.name} se souvient de ${cv.summary ? 'vos anciens appels et de ' : ''}${nT} échanges.` : `${def.name} ne te connaît pas encore.`;
  $('forgetChar').textContent = 'Faire oublier nos conversations à ' + def.name;
  $('forgetChar').disabled = !nT && !(cv && cv.summary);
  renderLangChip();
  $('nameInput').value = S.userName;
  const voice = S.voices[S.character] || def.voice;
  // the character's own voice first, the others after (a voice of the other gender is marked)
  const want = def.base || (VOICES.find((x) => x[0] === def.voice) || [])[1];
  const opts = VOICES.slice().sort((a, b) => (b[0] === def.voice) - (a[0] === def.voice) || (a[1] === want ? 0 : 1) - (b[1] === want ? 0 : 1));
  fillSelect($('voiceSel'), opts.map(([n, g, d]) => [n, n === def.voice ? `★ ${n} — voix de ${def.name} (${d})` : `${n} (${g === 'f' ? 'femme' : 'homme'}, ${d})`]), voice);
  $('interruptToggle').checked = S.interrupt;
  $('silenceSel').value = String(S.silence);
  $('syncRange').value = S.syncMs; showSync();
  $('quickToggle').checked = S.quick;
  renderProgress();
  showTab(S.tab || 'char');
}
function setGarment(cid) {
  const def = currentChar();
  S.colors[def.id] = cid; save(); renderSettings();
  const hex = garmentHex(def);
  if (usesPicture(def)) { if (hex && !stage.portrait?.cut && !stage.portMat.uniforms.hasMask.value) loadCharacter(); else stage.setGarment(hex); }
  else applyOutfit();
}
$('garPicker').addEventListener('input', (e) => {
  // live preview while the finger moves on the colour wheel
  const def = currentChar(); S.colors[def.id] = e.target.value; save();
  if (usesPicture(def) && (stage.portrait?.cut || stage.portMat.uniforms.hasMask.value)) stage.setGarment(e.target.value);
});
$('garPicker').addEventListener('change', (e) => setGarment(e.target.value));
function setHairColor(cid) {
  const def = currentChar();
  S.hairs = S.hairs || {}; S.hairs[def.id] = cid; save(); renderSettings();
  if (usesPicture(def)) stage.setHair(stage.portMat.uniforms.hasHair.value ? hairHex(def) : null);
  else applyOutfit();
}
$('hairPicker').addEventListener('input', (e) => {
  const def = currentChar(); S.hairs = S.hairs || {}; S.hairs[def.id] = e.target.value; save();
  if (usesPicture(def)) stage.setHair(e.target.value);
});
$('hairPicker').addEventListener('change', (e) => setHairColor(e.target.value));
let restartTimer;
// after a level change the list of missions is another one: keep those already done that are still in it
function sameMissions(c) {
  const sc = SCENE_BY_ID[c.scene];
  if (!sc || c.level === S.level) return c.missions;
  const old = missionsFor(sc, c.level), now = sm(sc);
  return new Set([...c.missions].map((n) => now.findIndex((m) => m[0] === old[n - 1][0]) + 1).filter(Boolean));
}
function restartIfInCall() {
  if (!inCall) return;
  clearTimeout(restartTimer);
  // same conversation, new settings: she reconnects and goes on where she was (no report, no new greeting)
  restartTimer = setTimeout(() => {
    if (!inCall) return;
    const sameChar = call && call.char === (currentChar().id || S.character);
    const keep = call && sameChar ? { start: call.start, fixes: call.fixes, words: call.words, turns: call.turns, log: call.log, missions: call.scene === activeSceneId() ? sameMissions(call) : new Set() } : null;
    endCall({ silent: true });
    setTimeout(() => startCall({ reason: sameChar ? 'settings' : null, keep }), 250);
    toast(sameChar ? 'C’est changé, la conversation continue.' : 'Nouvel appel avec ' + currentChar().name + '.');
  }, 1200);
}
$('settingsBtn').addEventListener('click', () => { renderSettings(); $('settings').hidden = false; });
$('closeSettings').addEventListener('click', () => { $('settings').hidden = true; });
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').hidden = true; });
$('holoToggle').addEventListener('change', (e) => { S.holo = e.target.checked; save(); stage.setHolo(S.holo, S.keep / 100); });
for (const [id, key] of [['satRange', 'sat'], ['contrastRange', 'contrast'], ['brightRange', 'bright'], ['glowRange', 'glow']]) {
  $(id).addEventListener('input', (e) => { S.look = { ...LOOK0, ...S.look, [key]: +e.target.value }; save(); applyLook(); });
}
$('lookReset').addEventListener('click', () => { S.look = { ...LOOK0 }; save(); applyLook(); renderSettings(); });
$('as3dToggle').addEventListener('change', (e) => { const def = currentChar(); S.as3d[def.id] = e.target.checked; save(); renderSettings(); loadCharacter(); });
// ---------------- first person ----------------
function setFP(on) {
  const wasCut = !!(stage.portrait && stage.portrait.cut);
  S.fp = !!on; save();
  stage.setFirstPerson(S.fp);
  applyDecor();
  stage.setGyro(S.fp && S.gyro);
  document.body.classList.toggle('fp', S.fp);
  $('fpBtn').setAttribute('aria-pressed', S.fp ? 'true' : 'false');
  $('fpToggle').checked = S.fp;
  const def = currentChar();
  if (usesPicture(def) && wasCut !== ((decorId() !== 'nuit' || S.fp) && !!CUTOUTS[def.id])) loadCharacter();
  if (S.fp && S.fpTips < 3) {
    S.fpTips++; save();
    toast(matchMedia('(pointer: fine)').matches
      ? 'Tu es dans la pièce. Bouge la souris pour tourner la tête, molette pour avancer ou reculer, flèches ou ZQSD pour te déplacer, double-clic pour revenir face à lui.'
      : 'Tu es dans la pièce. Fais glisser ton doigt pour regarder autour de toi, pince pour avancer ou reculer, double-tape pour revenir face à lui.');
  }
}
$('fpBtn').addEventListener('click', () => setFP(!S.fp));
$('fpToggle').addEventListener('change', (e) => setFP(e.target.checked));
$('gyroToggle').addEventListener('change', async (e) => {
  S.gyro = e.target.checked;
  // iPhone asks for permission; Android simply works
  if (S.gyro && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') S.gyro = false; } catch (_) { S.gyro = false; }
  }
  if (S.gyro && !('DeviceOrientationEvent' in window)) { S.gyro = false; toast('Ton appareil n’a pas de gyroscope.', true); }
  e.target.checked = S.gyro; save();
  if (S.gyro && !S.fp) setFP(true); else stage.setGyro(S.fp && S.gyro);
});
document.body.classList.toggle('fp', S.fp);
$('fpBtn').setAttribute('aria-pressed', S.fp ? 'true' : 'false');

$('walkToggle').addEventListener('change', (e) => { S.walk = e.target.checked; save(); if (stage.avatar) stage.avatar.setCanWalk(S.walk); });
$('framingSel').addEventListener('change', (e) => { S.framing = e.target.value; save(); stage.setFraming(S.framing); });
$('langSel').addEventListener('change', (e) => setLang(e.target.value));
for (const [id, key] of [['levelSel', 'level'], ['modeSel', 'mode']]) {
  $(id).addEventListener('change', (e) => { S[key] = e.target.value; save(); restartIfInCall(); });
}
$('frHelpToggle').addEventListener('change', (e) => { S.frHelp = e.target.checked; save(); renderLangChip(); restartIfInCall(); });
function setLang(l) {
  if (S.lang === l || !LANGS[l]) return;
  S.lang = l; save();
  if (S.match) matchLanguage(true);
  renderSettings(); renderLangPop();
  restartIfInCall();
}
function setStyle(id) {
  if (styleOf(S) === id) return;
  S.style = id; save();
  renderSettings(); renderLangPop();
  restartIfInCall();
}
// ---------------- quick language chip (also during the call) ----------------
function renderLangChip() {
  const st = STYLES[styleOf(S)];
  $('langChip').textContent = `${LANG_FLAG[S.lang] || '🌐'} ${(LANGS[S.lang] || LANGS.en).label} · ${st.icon} ${styleOf(S) === 'prof' ? 'Prof' : 'Classique'} ▾`;
}
function renderLangPop() {
  const ll = $('lpLangs'); ll.textContent = '';
  for (const [k, v] of Object.entries(LANGS)) ll.appendChild(chip(`${LANG_FLAG[k] || ''} ${v.label}`, S.lang === k, () => { setLang(k); }));
  const ls = $('lpStyles'); ls.textContent = '';
  for (const [id, st] of Object.entries(STYLES)) ls.appendChild(chip(`${st.icon} ${st.label}`, styleOf(S) === id, () => setStyle(id)));
  if (styleOf(S) === 'prof') ls.appendChild(chip('🇫🇷 Traduire les mots importants', S.frHelp !== false, () => { S.frHelp = S.frHelp === false; save(); renderLangPop(); renderSettings(); restartIfInCall(); }));
  $('lpNote').textContent = STYLES[styleOf(S)].note;
  renderLangChip();
}
$('langChip').addEventListener('click', (e) => {
  e.stopPropagation();
  const pop = $('langPop');
  if (pop.hidden) { renderLangPop(); pop.hidden = false; } else pop.hidden = true;
});
$('langPop').addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', () => { $('langPop').hidden = true; });
$('lpMore').addEventListener('click', () => { $('langPop').hidden = true; renderSettings(); showTab('lesson'); $('settings').hidden = false; });
$('matchToggle').addEventListener('change', (e) => { S.match = e.target.checked; save(); if (S.match) { matchLanguage(true); renderSettings(); } });
$('ambToggle').addEventListener('change', (e) => { S.amb = e.target.checked; save(); amb.setOn(S.amb); amb.unlock(); });
$('ambRange').addEventListener('input', (e) => { S.ambVol = +e.target.value; save(); amb.setVolume(S.ambVol / 100); });
$('sfxToggle').addEventListener('change', (e) => { S.sfx = e.target.checked; save(); amb.sfxOn = S.sfx; amb.unlock().then(() => amb.sfx('sfx-mission')); });
$('decorDim').addEventListener('input', (e) => { S.decorDim = +e.target.value; save(); stage.setDecorDim(S.decorDim / 100); });
$('nameInput').addEventListener('change', (e) => { S.userName = e.target.value.trim() || 'Hakim'; save(); });
$('voiceSel').addEventListener('change', (e) => { S.voices[S.character] = e.target.value; save(); restartIfInCall(); });
$('interruptToggle').addEventListener('change', (e) => { S.interrupt = e.target.checked; save(); updateMicGate(); restartIfInCall(); });
$('silenceSel').addEventListener('change', (e) => { S.silence = +e.target.value; save(); restartIfInCall(); });
$('syncRange').addEventListener('input', (e) => { S.syncMs = +e.target.value; save(); applySync(); showSync(); });
$('quickToggle').addEventListener('change', (e) => { S.quick = e.target.checked; save(); document.body.classList.toggle('quickOn', S.quick); });
$('voiceTry').addEventListener('click', tryVoice);
function openTour() { $('tour').hidden = false; }
function closeTour() { $('tour').hidden = true; if (!S.tourDone) { S.tourDone = true; save(); } }
$('tourOk').addEventListener('click', closeTour);
$('closeTour').addEventListener('click', closeTour);
$('tour').addEventListener('click', (e) => { if (e.target === $('tour')) closeTour(); });
$('tourBtn').addEventListener('click', () => { $('settings').hidden = true; openTour(); });
$('changeKey').addEventListener('click', () => { $('settings').hidden = true; $('keyInput').value = ''; openOnboard(); });
$('clearMemory').addEventListener('click', () => { convs = {}; saveConvs(); renderSettings(); toast('Tous les personnages ont oublié vos conversations.'); });
$('forgetChar').addEventListener('click', () => { const def = currentChar(); delete convs[def.id || S.character]; saveConvs(); renderSettings(); toast(def.name + ' a oublié vos conversations.'); });
$('memoryToggle').addEventListener('change', (e) => { S.memory = e.target.checked; save(); restartIfInCall(); });
$('importChar').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try {
    const data = await f.arrayBuffer();
    // check it loads before keeping it
    const test = await loadAvatar(data.slice(0), {});
    test.dispose();
    const name = f.name.replace(/\.(vrm|glb)$/i, '').slice(0, 24) || 'Mon personnage';
    await idbSet('custom', { name, data, voice: 'Orus' });
    S.character = 'custom';
    save();
    customChar = null;
    renderSettings();
    loadCharacter();
    toast('Personnage importé !');
  } catch (err) {
    toast('Ce fichier n’est pas un personnage 3D compatible : ' + (err.message || err), true);
  }
  e.target.value = '';
});

// ---------------- immersive scenes, live notebook, report, progress ----------------
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);

function applySync() { audio.lookahead = 0.02 - (S.syncMs || 0) / 1000; }
function showSync() {
  const v = S.syncMs || 0;
  $('syncVal').textContent = v === 0 ? 'Automatique' : v > 0 ? `Bouche retardée de ${v} ms` : `Bouche avancée de ${-v} ms`;
}
applySync();
document.body.classList.toggle('quickOn', S.quick);

function card(html, cls, ms = 7000) {
  const el = document.createElement('div');
  el.className = 'fix ' + (cls || '');
  el.innerHTML = html;
  const box = $('cards');
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, ms);
}
function chime() {
  if (amb.ctx && amb.ctx.state === 'running') { amb.sfx('sfx-mission'); return; }
  if (!audio.ready) return;
  audio.beep(880, 110, 0.06); setTimeout(() => audio.beep(1320, 160, 0.06), 110);
}
function micBip() {
  if (amb.ctx && amb.ctx.state === 'running') amb.sfx('sfx-micro');
  else if (S.sfx !== false) audio.beep(660, 90, 0.08);
}

function onTool(name, a) {
  if (!call) return;
  if (name === 'note_correction' && a.correct) {
    const f = { said: String(a.said || '').slice(0, 160), correct: String(a.correct).slice(0, 160), tip: String(a.tip || '').slice(0, 200), lang: call.lang || S.lang, at: Date.now() };
    call.fixes.push(f); notebook.fixes.push(f); saveNotebook();
    card(`<span class="was">${esc(f.said)}</span><br><span class="ok">${esc(f.correct)}</span>${f.tip ? `<br><span class="tip">${esc(f.tip)}</span>` : ''}`, '', 9000);
  } else if (name === 'note_word' && a.word) {
    const w = { word: String(a.word).slice(0, 120), meaning: String(a.meaning || '').slice(0, 160), lang: call.lang || S.lang, at: Date.now() };
    if (!notebook.words.some((x) => x.word === w.word && x.lang === w.lang)) { notebook.words.push(w); saveNotebook(); }
    call.words.push(w);
    card(`📒 <b>${esc(w.word)}</b> : ${esc(w.meaning)}`, 'word', 6000);
  } else if (name === 'mission_done') {
    const sc = call.scene && SCENE_BY_ID[call.scene];
    const n = Math.round(+a.number);
    if (!sc || !(n >= 1 && n <= sm(sc).length) || call.missions.has(n)) return;
    call.missions.add(n);
    renderMissions();
    chime();
    card(`✅ Mission accomplie : ${esc(sm(sc)[n - 1][0])}`, 'mission', 4500);
    greetGesture();
  } else if (name === 'scene_complete') {
    call.stars = Math.max(1, Math.min(5, Math.round(+a.stars || 3)));
    call.advice = String(a.advice || '').slice(0, 240);
    call.closing = true;
    if (call.world && call.scene) dailyDone(call.scene);
  } else if (name === 'set_emotion') {
    showEmotion(String(a.emotion || ''));
  }
}

function renderMissions() {
  const sc = activeSceneId() && SCENE_BY_ID[activeSceneId()];
  $('missions').hidden = !sc;
  if (!sc) return;
  $('sceneTitle').textContent = sc.title;
  const ol = $('missionList'); ol.textContent = '';
  const ticked = call && call.scene === sc.id ? sameMissions(call) : new Set();
  const done = (i) => ticked.has(i + 1);
  let next = sm(sc).findIndex((_, i) => !done(i));
  sm(sc).forEach(([label], i) => {
    const li = document.createElement('li');
    li.textContent = label;
    if (done(i)) li.classList.add('done');
    if (i === next) li.classList.add('next');
    ol.appendChild(li);
  });
  const n = sm(sc).filter((_, i) => done(i)).length;
  const pr = document.createElement('span'); pr.className = 'prog'; pr.textContent = `${n}/${sm(sc).length}`;
  $('sceneTitle').appendChild(pr);
  $('sceneWords').textContent = 'Mots utiles :\n' + sheetOf(sc, S.level).words.join('\n');
}

// the character's pose follows the scene (seated, behind a counter…)
function applyScenePose() {
  const sc = S.scene && SCENE_BY_ID[S.scene];
  stage.setPose(sc && sc.pose ? sc.pose : 'stand', !!sc);
  if (!(sc && sc.pose && sc.pose !== 'stand') && stage.avatar) stage.avatar.setCanWalk(S.walk);
}
function startScene(id) {
  const sc = SCENE_BY_ID[id];
  if (!sc) return;
  if (inCall) endCall();
  S.scene = id;
  S.lang = sc.lang;
  S.character = sc.char;
  if (sc.outfit) S.outfits[sc.char] = sc.outfit;
  if (sc.decor && DECORS.some((d) => d.id === sc.decor)) S.decor = sc.decor;
  save();
  $('scenes').hidden = true;
  $('langPop').hidden = true;
  renderLangChip();
  call = null;
  renderMissions();
  applyDecor();
  applyScenePose();
  loadCharacter();
  startCall();
}
function quitScene() {
  S.scene = null; save();
  renderMissions();
  applyScenePose();
  if (inCall) endCall();
}
$('sceneQuit').addEventListener('click', quitScene);
for (const id of ['sceneTitle', 'mMore', 'missionList']) $(id).addEventListener('click', () => $('missions').classList.toggle('open'));

const LEVEL_NOTE = {
  A1: 'A1 : 4 petites missions, phrases très courtes et lentes.',
  A2: 'A2 : 5 missions simples du quotidien.',
  B1: 'B1 : 8 missions, il faut faire des phrases complètes.',
  B2: 'B2 : 10 missions avec un imprévu au milieu de la scène.',
  C1: 'C1 : 12 missions, scène longue, deux rebondissements, il faut argumenter.',
  C2: 'C2 : 15 missions, vitesse native, partenaire exigeant.',
};
function renderScenes() {
  const lv = $('sceneLevel'); lv.textContent = '';
  for (const l of LEVELS) lv.appendChild(chip(l, S.level === l, () => { S.level = l; save(); renderScenes(); renderMissions(); restartIfInCall(); }));
  $('sceneLevelNote').textContent = LEVEL_NOTE[S.level] || '';
  const box = $('sceneList'); box.textContent = '';
  for (const g of SCENE_GROUPS) {
    const sec = document.createElement('div'); sec.className = 'sgroup';
    sec.innerHTML = `<h3>${g.icon} ${esc(g.label)}</h3>`;
    for (const sc of SCENES.filter((x) => x.group === g.id)) {
      const ch = CHARACTERS[sc.char];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'scard';
      const best = progress.best[sc.id];
      b.innerHTML = `<img alt="" loading="lazy" src="${asset('thumbs/' + sc.char + '.webp')}"><span><b>${esc(sc.title)}</b><small>${esc(sc.intro)}</small><span class="lang">${LANG_FLAG[sc.lang] || ''} ${esc((LANGS[sc.lang] || {}).label || '')} · avec ${esc(ch ? ch.name : '')}</span><span class="defis">🎯 ${sm(sc).length} défis au niveau ${S.level}</span></span>${sc.premium ? '<span class="badge">Premium · offert</span>' : ''}${best ? `<span class="best">${'★'.repeat(best)}</span>` : ''}`;
      b.addEventListener('click', () => (sc.levels ? openBrief(sc.id) : startScene(sc.id)));
      sec.appendChild(b);
    }
    box.appendChild(sec);
  }
}
// The sheet of a flagship situation, read before the call: place, goal, missions and words of the chosen level.
function openBrief(id) {
  const sc = SCENE_BY_ID[id], sh = sheetOf(sc, S.level), ch = CHARACTERS[sc.char];
  const won = (progress.won || {})[id] || [];
  $('briefTitle').textContent = sc.title;
  $('briefBody').innerHTML = `<div class="briefTop"><img alt="" src="${asset('thumbs/' + sc.char + '.webp')}"><div><b>${esc(ch.name)}</b><small>${esc(sc.city)}, ${esc(sc.place)}</small><span class="lang">${LANG_FLAG[sc.lang] || ''} ${esc(LANGS[sc.lang].label)}</span></div></div>
    <div class="lvlRow"><span>Ton niveau :</span><div class="chips" id="briefLevel"></div></div>
    <p class="story">${esc(sh.story)}</p>
    <h3>Ton objectif</h3><p>${esc(sh.goal)}</p><p class="small muted">Réussi quand ${esc(sh.win[0].toLowerCase() + sh.win.slice(1))} À ce niveau, il faut les ${sh.keys.length} missions marquées ⭐.</p>
    <h3>${sh.missions.length} missions</h3><div class="nb">${sh.missions.map(([l], i) => `<div class="item">${sh.keys.includes(i + 1) ? '⭐' : '▫️'} ${esc(l)}</div>`).join('')}</div>
    <h3>Mots utiles</h3><div class="nb">${sh.words.map(wordItem).join('')}</div>
    <button class="btn primary briefGo" id="briefGo" type="button">📞 Commencer avec ${esc(ch.name)}</button>`;
  for (const l of LEVELS) $('briefLevel').appendChild(chip(won.includes(l) ? l + ' ✓' : l, S.level === l, () => { S.level = l; save(); renderMissions(); renderScenes(); openBrief(id); restartIfInCall(); }));
  $('briefGo').addEventListener('click', () => { $('brief').hidden = true; startScene(id); });
  $('brief').hidden = false;
}
const wordItem = (w) => { const i = w.indexOf(' : '); return `<div class="item"><b dir="auto">${esc(w.slice(0, i))}</b><small>${esc(w.slice(i + 3))}</small></div>`; };
$('closeBrief').addEventListener('click', () => { $('brief').hidden = true; });
$('brief').addEventListener('click', (e) => { if (e.target === $('brief')) $('brief').hidden = true; });
$('scenesBtn').addEventListener('click', () => { renderScenes(); $('scenes').hidden = false; });
$('closeScenes').addEventListener('click', () => { $('scenes').hidden = true; });
$('scenes').addEventListener('click', (e) => { if (e.target === $('scenes')) $('scenes').hidden = true; });

// quick help during the call
const QUICK = {
  hint: '[App: The learner pressed "hint": they are stuck. Give a small hint to help them answer, staying in the conversation.]',
  slow: '[App: The learner pressed "slower": from now on speak more slowly with simpler words, and say your last sentence again slowly.]',
  repeat: '[App: The learner pressed "repeat": say your last sentence again, slowly, with the same words.]',
  fr: '[App: The learner pressed "explain in French": explain your last sentence very briefly in French, then go back to the lesson language and continue as before.]',
};
for (const b of document.querySelectorAll('#quick button')) {
  b.addEventListener('click', () => {
    if (!session || !session.ready) return;
    audio.flush(); dropAudio = false;
    session.sendText(QUICK[b.dataset.q]);
  });
}

function finishCall() {
  const c = call;
  const secs = Math.round((Date.now() - c.start) / 1000);
  if (secs < 15 && !c.fixes.length && !c.missions.size) return;
  progress.calls++;
  progress.seconds += secs;
  progress.days[today()] = (progress.days[today()] || 0) + secs;
  const sc = c.scene && SCENE_BY_ID[c.scene];
  if (sc) {
    c.missions = sameMissions(c); c.level = S.level;
    const stars = c.stars || Math.max(1, Math.round((c.missions.size / sm(sc).length) * 4));
    c.won = isWon(sheetOf(sc, S.level), c.missions);
    c.stars = c.won ? Math.max(3, stars) : Math.min(3, stars);
    progress.best[sc.id] = Math.max(progress.best[sc.id] || 0, c.stars);
    if (c.won) { const w = progress.won || (progress.won = {}); w[sc.id] = [...new Set([...(w[sc.id] || []), S.level])]; }
  }
  saveProgress();
  showReport(c, secs);
}

function showReport(c, secs) {
  const sc = c.scene && SCENE_BY_ID[c.scene];
  const mm = Math.floor(secs / 60), ss = secs % 60;
  const sh = sc && sheetOf(sc, S.level);
  const next = c.won && LEVELS[LEVELS.indexOf(S.level) + 1];
  let h = '<div class="rep">';
  if (sc) {
    const left = sh.keys.filter((n) => !c.missions.has(n)).length;
    h += `<p class="verdict${c.won ? ' won' : ''}">${c.won ? `Situation réussie au niveau ${S.level}` : `Pas encore réussie : il manque ${left} mission${left > 1 ? 's' : ''} ⭐`}</p>`;
    h += `<p class="stars">${'★'.repeat(c.stars)}${'☆'.repeat(5 - c.stars)}</p>`;
    h += `<p class="advice">${esc(c.advice || (c.missions.size === sm(sc).length ? 'Bravo, toutes les missions sont accomplies !' : 'Continue, tu y es presque !'))}</p>`;
  }
  h += '</div><div class="stats">';
  h += `<div class="stat"><b>${mm}:${String(ss).padStart(2, '0')}</b><span>durée de l’appel</span></div>`;
  h += `<div class="stat"><b>${c.turns}</b><span>fois où tu as parlé</span></div>`;
  if (sc) h += `<div class="stat"><b>${c.missions.size}/${sm(sc).length}</b><span>missions accomplies</span></div>`;
  h += `<div class="stat"><b>${c.words.length}</b><span>mots nouveaux</span></div>`;
  h += '</div>';
  const detailed = sc && c.turns >= 2 && c.log.length;
  if (detailed) h += '<div id="repDebrief"><p class="empty" role="status">Le bilan détaillé arrive…</p></div>';
  if (sc) h += '<h3>Missions</h3><div class="nb">' + sm(sc).map(([l], i) => `<div class="item">${c.missions.has(i + 1) ? '✅' : '⬜'} ${esc(l)}${sh.keys.includes(i + 1) ? ' ⭐' : ''}</div>`).join('') + '</div>';
  h += '<h3>Corrections</h3><div class="nb">' + (c.fixes.length ? c.fixes.map((f) => `<div class="item"><span class="was">${esc(f.said)}</span> → <b>${esc(f.correct)}</b>${f.tip ? `<small>${esc(f.tip)}</small>` : ''}</div>`).join('') : '<p class="empty">Aucune erreur notée. Bravo !</p>') + '</div>';
  if (c.words.length) h += '<h3>Nouveaux mots</h3><div class="nb">' + c.words.map((w) => `<div class="item"><b>${esc(w.word)}</b><small>${esc(w.meaning)}</small></div>`).join('') + '</div>';
  if (next && !c.world) h += `<button class="btn primary" id="repNext" type="button">⬆️ Rejouer au niveau ${next}</button>`;
  h += `<button class="btn${next && !c.world ? '' : ' primary'}" id="repAgain" type="button">${sc ? '🔁 Rejouer la scène' : '📞 Rappeler'}</button>`;
  if (c.fixes.length || c.words.length) h += '<button class="btn" id="repReview" type="button">🧠 Réviser ces points maintenant</button>';
  $('reportTitle').textContent = sc ? sc.title : 'Bilan de l’appel';
  $('reportBody').innerHTML = h;
  $('report').hidden = false;
  if (detailed) fillDebrief(c, sh);
  if (next && !c.world) $('repNext').addEventListener('click', () => { $('report').hidden = true; S.level = next; save(); startScene(sc.id); });
  if (c.world && sc) $('repAgain').textContent = '🔁 Reparler à ' + ((CHARACTERS[c.char] || {}).name || 'ce personnage');
  $('repAgain').addEventListener('click', () => {
    $('report').hidden = true;
    if (c.world && sc && world.active) { const n = world.npcs.find((x) => x.scene.id === sc.id); if (n) world.startTalk(n); return; }
    if (sc) startScene(sc.id); else startCall();
  });
  const rv = $('repReview');
  if (rv) rv.addEventListener('click', () => { $('report').hidden = true; startReview(c.fixes, c.words); });
}
async function fillDebrief(c, sh) {
  const box = $('repDebrief');
  const d = await debrief(S.key, c, sh, { langName: (LANGS[c.lang] || LANGS.en).name, level: c.level, charName: (CHARACTERS[c.char] || currentChar()).name }).catch(() => null);
  if (!d) { box.innerHTML = '<p class="empty">Le bilan détaillé n’a pas pu être écrit (réseau ou limite gratuite de Google). Tes missions et corrections sont ci-dessous.</p>'; return; }
  let h = '';
  if (d.scores.length) h += '<div class="crit">' + sh.criteria.map(([l], i) => `<div><span>${esc(l)}</span><span class="dots" aria-label="${d.scores[i]} sur 5">${'●'.repeat(d.scores[i])}<i>${'●'.repeat(5 - d.scores[i])}</i></span></div>`).join('') + '</div>';
  if (d.strong) h += `<h3>Ce qui a bien marché</h3><p>${esc(d.strong)}</p>`;
  if (d.improve) h += `<h3>À travailler</h3><p>${esc(d.improve)}</p>`;
  if (d.phrases.length) h += '<h3>Tes phrases, en mieux</h3><div class="nb">' + d.phrases.map((p) => `<div class="item"><span class="was" dir="auto">${esc(p.said)}</span><br><b dir="auto">${esc(p.better)}</b>${p.why ? `<small>${esc(p.why)}</small>` : ''}</div>`).join('') + '</div>';
  if (d.next) h += `<h3>La prochaine fois</h3><p>${esc(d.next)}</p>`;
  box.innerHTML = h;
}
$('closeReport').addEventListener('click', () => { $('report').hidden = true; });

let reviewItems = null;
function reviewPrompt() {
  const it = reviewItems || { fixes: notebook.fixes.slice(-12), words: notebook.words.slice(-15) };
  const lines = ['', 'REVIEW SESSION: the learner wants to review their notebook. Quiz them gently, one item at a time (ask them to translate, use the word in a sentence, or say the corrected sentence), praise good answers and correct the others.'];
  for (const f of it.fixes) lines.push(`- correction: "${f.said}" should be "${f.correct}"`);
  for (const w of it.words) lines.push(`- word: ${w.word} (${w.meaning})`);
  return lines.join('\n');
}
function startReview(fixes, words) {
  if (inCall) endCall();
  reviewItems = fixes || words ? { fixes: fixes || [], words: words || [] } : null;
  review = true;
  S.scene = null; save(); renderMissions(); applyScenePose();
  $('settings').hidden = true;
  startCall();
}
$('reviewBtn').addEventListener('click', () => {
  if (!notebook.words.length && !notebook.fixes.length) { toast('Ton carnet est vide pour l’instant : il se remplit pendant les appels.'); return; }
  startReview();
});
$('clearNotebook').addEventListener('click', () => { notebook = { words: [], fixes: [] }; saveNotebook(); renderProgress(); toast('Carnet vidé.'); });

function streak() {
  let n = 0; const d = new Date();
  for (;;) { const k = d.toISOString().slice(0, 10); if (progress.days[k]) { n++; d.setDate(d.getDate() - 1); } else if (n === 0 && k === today()) { d.setDate(d.getDate() - 1); } else break; if (n > 999) break; }
  return n;
}
function renderProgress() {
  const mins = Math.round(progress.seconds / 60);
  $('stats').innerHTML = `<div class="stat"><b>${streak()} 🔥</b><span>jours d’affilée</span></div><div class="stat"><b>${mins}</b><span>minutes de conversation</span></div><div class="stat"><b>${progress.calls}</b><span>appels</span></div><div class="stat"><b>${notebook.words.length}</b><span>mots dans ton carnet</span></div>`;
  const wl = $('wordList'), fl = $('fixList');
  wl.innerHTML = notebook.words.length ? notebook.words.slice(-40).reverse().map((w) => `<div class="item">${LANG_FLAG[w.lang] || ''} <b>${esc(w.word)}</b><small>${esc(w.meaning)}</small></div>`).join('') : '<p class="empty">Les mots nouveaux s’ajoutent ici tout seuls pendant tes appels.</p>';
  fl.innerHTML = notebook.fixes.length ? notebook.fixes.slice(-30).reverse().map((f) => `<div class="item"><span class="was">${esc(f.said)}</span> → <b>${esc(f.correct)}</b>${f.tip ? `<small>${esc(f.tip)}</small>` : ''}</div>`).join('') : '<p class="empty">Tes erreurs corrigées s’affichent ici, pour les réviser.</p>';
}

async function tryVoice() {
  if (!S.key) { openOnboard(); return; }
  const def = currentChar();
  const voice = $('voiceSel').value;
  const btn = $('voiceTry');
  btn.disabled = true; btn.textContent = '… préparation de la voix';
  try {
    await audio.init();
    const hello = (LANGS[S.lang] || LANGS.en).hello;
    const b64 = await ttsSample(S.key, voice, `Say it with ${voiceStyle(def)}: ${hello} ! Je m'appelle ${def.name}. On pratique ensemble ?`);
    audio.play(b64);
  } catch (e) {
    toast('Aperçu de la voix indisponible (' + (e.message || e) + '). Elle sera utilisée pendant l’appel.', true);
  }
  btn.disabled = false; btn.textContent = '▶ Écouter cette voix';
}

renderMissions();
applyScenePose();

// ---------------- install (PWA) ----------------
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  $('installBtn').hidden = false;
  $('installBtn2').hidden = false;
});
async function doInstall() {
  if (!installEvt) { toast('Menu ⋮ de Chrome → « Ajouter à l’écran d’accueil » → Installer.'); return; }
  installEvt.prompt();
  const r = await installEvt.userChoice.catch(() => null);
  if (r && r.outcome === 'accepted') { $('installBtn').hidden = true; $('installBtn2').hidden = true; }
  installEvt = null;
}
$('installBtn').addEventListener('click', doInstall);
$('installBtn2').addEventListener('click', doInstall);
window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; $('installBtn2').hidden = true; toast('Appli installée ! Tu la trouveras sur ton écran d’accueil.'); });

// updates are handled by the small script in index.html (it keeps working even if this file is out of date)
window.addEventListener('szupdate', () => toast('Nouvelle version prête : elle s’installera au prochain lancement.'));

// ---------------- open world (Balade) ----------------
const world = new World(stage, {
  asset,
  progress: (p, text) => { if (text) $('loadingText').textContent = text; $('loadingBar').style.width = Math.round(p * 100) + '%'; },
  onTalk: (npc) => {
    if (!S.key) { world.endTalk(); openOnboard(); return; }
    talkTo = { char: npc.id, scene: npc.scene.id, npc };
    call = null;
    $('charName').textContent = npc.def.name;
    renderMissions();
    updateWorldHud();
    if (npc.scene.intro) card('🎭 ' + esc(npc.scene.intro), '', 6000);
    startCall();
  },
  onGoogleFail: (msg) => toast(/40[03]/.test(msg) ? 'Google a refusé la clé 3D (vérifie que « Map Tiles API » est activée et que la facturation est ouverte). Je prends la carte OpenStreetMap.' : 'Ville Google 3D indisponible (' + msg + ') : je prends la carte OpenStreetMap.', true),
  // the contextual "Parler" button: shows up near an inhabitant
  onNear: (npc) => {
    $('talkBtn').hidden = !npc;
    $('talkName').textContent = npc ? npc.def.name : '';
    if (npc) amb.sfx('sfx-holo');
  },
});
world.bindTouch($('worldIn'), $('joy'), $('joyKnob'));
$('talkBtn').addEventListener('click', () => { if (world.talkNear()) $('talkBtn').hidden = true; });
window.addEventListener('keydown', (e) => {
  if (!world.active || inCall || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
  if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') { if (world.talkNear()) { $('talkBtn').hidden = true; e.preventDefault(); } }
});
$('miniMap').addEventListener('click', () => { if (inCall) return; renderWorldSheet(); $('worldSheet').hidden = false; });
$('jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); world.jump(); });
$('runBtn').addEventListener('click', () => { world.runLock = !world.runLock; $('runBtn').setAttribute('aria-pressed', String(world.runLock)); });
function greetGesture() {
  if (talkTo && talkTo.npc) talkTo.npc.anim.greet();
  else if (stage.portrait) stage.portrait.anim.greet();
  else if (stage.avatar) stage.avatar.playGesture('wave', false);
}
// the character's face follows the emotion the model chose (happy, surprised, thinking)
function showEmotion(e) {
  if (talkTo) { world.emotion(e); return; }
  if (stage.portrait) { const a = stage.portrait.anim; if (e === 'happy') a.greet(); else if (e === 'surprised' && a.body) a.body.bobV += 0.16; else if (e === 'thinking') a.hello = Math.max(a.hello, 0.5); }
  else if (stage.avatar) { const av = stage.avatar; if (e === 'happy') av.mood.happy = 0.6; else if (e === 'surprised') av.mood.surprised = 0.6; else if (e === 'thinking' && !av.gesture) av.playGesture('think', false); }
}
const dailySceneOf = (w) => w.npcs[dailyIndex(w.id)][0];
function dailyDone(sceneId) {
  const w = world.def;
  if (!w || dailySceneOf(w) !== sceneId) return;
  progress.daily = progress.daily || {};
  const d = (progress.daily[dayKey()] = progress.daily[dayKey()] || {});
  if (d[w.id]) return;
  d[w.id] = Date.now();
  saveProgress();
  setTimeout(() => { chime(); card('⭐ <b>Mission du jour réussie !</b> Reviens demain pour une nouvelle rencontre.', 'mission', 7000); }, 900);
  updateWorldHud();
}
function updateWorldHud() {
  const w = world.def;
  if (!w) return;
  $('worldTitle').textContent = w.flag + ' ' + w.label;
  const sid = dailySceneOf(w), sc = SCENE_BY_ID[sid];
  const done = progress.daily && progress.daily[dayKey()] && progress.daily[dayKey()][w.id];
  const info = world.nearestInfo(sid);
  $('worldDaily').innerHTML = done ? '✅ Mission du jour réussie !'
    : `⭐ Mission du jour : <b>${esc(sc ? sc.title : '')}</b>${info ? ` · va voir ${esc(info.name)} (${info.dist} m)` : ''}`;
}
let hudT = 0;
let mapT = 0;
function worldTick(dt) {
  mapT -= dt;
  if (mapT < 0) {
    mapT = 0.066;
    const n = world.drawMinimap($('miniMap'));
    if (n) $('miniNorth').style.transform = `translate(${n.nx * 50}px, ${n.ny * 50}px)`;
  }
  hudT -= dt;
  if (hudT < 0) {
    hudT = 0.5;
    if (!talkTo) updateWorldHud();
    // Google's rule: its logo and the map data credits of what is on screen, always visible
    if (world.google) { const a = world.google.attributions(); if ($('gAttrText').textContent !== a.text) $('gAttrText').textContent = a.text; }
  }
}
async function enterWorld(id) {
  const w = WORLD_BY_ID[id] || WORLD_BY_ID[WORLD_FOR_LANG[S.lang]] || WORLDS[0];
  if (inCall) endCall();
  $('worldSheet').hidden = true; $('scenes').hidden = true; $('langPop').hidden = true;
  S.world = w.id; save();
  const L = $('loading');
  L.classList.add('swap'); L.classList.remove('done');
  $('loadingThumb').hidden = true; $('loadingBar').style.width = '0%';
  $('loadingText').textContent = 'En route pour ' + w.label + '…';
  document.body.classList.add('inworld');
  $('worldIn').hidden = false; $('worldHud').hidden = false; $('worldBtns').hidden = false; $('talkBtn').hidden = true;
  try {
    const sid = dailySceneOf(w);
    const info = await world.enter(w, { playerChar: S.hero === 'scheherazade' ? 'scheherazade' : 'samir', scenes: SCENE_BY_ID, daily: sid, offline: params.has('offlinemap'), google: S.g3d && S.gkey ? { key: S.gkey } : null });
    $('gAttr').hidden = info.source !== 'google';
    if (info.source === 'google' && !$('gLogo').src && $('gLogo').dataset) $('gLogo').src = $('gLogo').dataset.src;
    amb.play(ambienceFor(w.decor));
    updateWorldHud();
    $('worldHint').textContent = matchMedia('(pointer: coarse)').matches
      ? 'Pose ton pouce à gauche pour marcher (pousse à fond pour courir), glisse à droite pour regarder. Près d’un habitant, touche « Parler ».'
      : 'ZQSD ou flèches pour marcher, Maj pour courir, Espace pour sauter, glisse avec la souris pour regarder. Près d’un habitant, touche « Parler » ou E.';
    $('worldHint').classList.remove('gone');
    setTimeout(() => $('worldHint').classList.add('gone'), 9000);
    if (info.source !== 'osm' && info.source !== 'google' && !world.googleError) toast('Carte réelle indisponible pour le moment : je t’ai dessiné un quartier à la place.');
  } catch (e) {
    console.error(e);
    toast('Impossible d’ouvrir la balade : ' + (e.message || e), true);
    exitWorld();
  }
  L.classList.add('done');
}
function exitWorld() {
  if (inCall) endCall();
  talkTo = null;
  world.exit();
  $('gAttr').hidden = true;
  document.body.classList.remove('inworld');
  $('worldIn').hidden = true; $('worldHud').hidden = true; $('worldBtns').hidden = true;
  renderMissions();
  applyDecor();
  $('charName').textContent = currentChar().name;
  setHint('Touche le bouton vert pour l’appeler');
}
function renderWorldSheet() {
  const box = $('worldList'); box.textContent = '';
  const doneToday = (progress.daily && progress.daily[dayKey()]) || {};
  const list = WORLDS; // only the chosen neighbourhoods (no free address search, his choice)
  // the three big presets first
  const order = ['shibuya', 'ma', 'eiffel'];
  const sorted = list.slice().sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  for (const w of sorted) {
    const lang = (LANGS[w.lang] || {}).name || '';
    box.appendChild(tile({ label: w.label, sub: lang + (doneToday[w.id] ? ' · ⭐ fait' : ''), icon: w.flag, pressed: S.world === w.id, onClick: () => enterWorld(w.id) }));
  }
  const hero = $('heroChips'); hero.textContent = '';
  hero.appendChild(chip('🧑 Voyageur', S.hero !== 'scheherazade', () => { S.hero = 'samir'; save(); renderWorldSheet(); if (world.active) enterWorld(S.world); }));
  hero.appendChild(chip('👩 Voyageuse', S.hero === 'scheherazade', () => { S.hero = 'scheherazade'; save(); renderWorldSheet(); if (world.active) enterWorld(S.world); }));
  $('gkeyIn').value = S.gkey || '';
  $('g3dChk').checked = !!S.g3d;
}
$('gkeyIn').addEventListener('change', () => { S.gkey = $('gkeyIn').value.trim(); if (!S.gkey) S.g3d = false; save(); renderWorldSheet(); });
$('g3dChk').addEventListener('change', () => {
  S.g3d = $('g3dChk').checked && !!S.gkey; save(); renderWorldSheet();
  if ($('g3dChk').checked && !S.gkey) toast('Colle d’abord ta clé Google Maps.', true);
  if (world.active) enterWorld(S.world);
});
$('worldBtn').addEventListener('click', () => { renderWorldSheet(); $('worldSheet').hidden = false; });
$('closeWorldSheet').addEventListener('click', () => { $('worldSheet').hidden = true; });
$('worldTitle').addEventListener('click', () => { if (inCall) return; renderWorldSheet(); $('worldSheet').hidden = false; });
$('worldExit').addEventListener('click', () => { if (inCall) { endCall(); return; } exitWorld(); });

// ---------------- frame loop ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (speaking && !audio.playing && now > speakingUntil && now - lastBotAudioAt > 400) {
    speaking = false;
    updateMicGate();
    if (inCall) setStatus(muted ? 'Micro coupé' : 'Je t’écoute', 'live');
  }
  const vis = audio.visemes();
  const isSpeaking = audio.playing || (speaking && now - lastBotAudioAt < 300);
  const userTalking = inCall && !isSpeaking && now < userTalkUntil;
  // background sound: normal outside a call, low under her voice, almost off while the mic listens (clean speech recognition)
  amb.setDuck(!inCall ? 1 : isSpeaking ? 0.35 : muted ? 0.6 : 0.08);
  const thinking = inCall && !isSpeaking && lastUserAt > lastBotAudioAt && now - lastUserAt < 5000 && now > userTalkUntil;
  const actx = { dt, speaking: isSpeaking, visemes: vis, userTalking, thinking, botTextTail: botLine.slice(-60) };
  if (world.active) { world.render(dt, actx); worldTick(dt); } else stage.render(dt, actx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------- start ----------------
renderSettings();
loadCharacter();
// download both 3D models in the background once, so every other character opens fast (and offline)
setTimeout(() => {
  if (navigator.connection && navigator.connection.saveData) return;
  for (const f of new Set([CHARACTERS.scheherazade.file, CHARACTERS.samir.file])) fetch(f).then((r) => r.arrayBuffer()).catch(() => {});
}, 6000);
if (!S.key && !params.has('nokey')) setTimeout(openOnboard, 900);
else if (!S.tourDone && !params.has('nokey') && !params.has('mockws')) setTimeout(openTour, 1200);

// test hooks (used by automated tests only)
window.__sz = {
  stage, audio, amb, world, enterWorld, exitWorld, onTool, get session() { return session; }, get call() { return call; }, S, startCall, endCall, sendTyped, toast,
  async show(id, outfit, decor) {
    S.character = id; if (outfit) S.outfits[id] = outfit; if (decor) { S.decor = decor; applyDecor(); }
    await loadCharacter();
  },
  get loaded() { return $('loading').classList.contains('done'); },
};
