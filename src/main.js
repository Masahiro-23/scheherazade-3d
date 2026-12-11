// Scheherazade 3D: app shell, settings, and the live call.
import { Stage } from './stage.js';
import { loadAvatar } from './avatar.js';
import { AudioEngine, b64FromBuffer } from './audio.js';
import { LiveSession, listLiveModels, FALLBACK_MODELS, setEndpointForTests, frenchError } from './live.js';
import { buildSystemPrompt, LANGS, LEVELS, MODES } from './prompts.js';
import { CHARACTERS, CHARACTER_ORDER, COUNTRIES, LANG_COUNTRY, DECORS, TINTS, VOICES } from './characters.js';
import { applyCostume, clearCostume, COSTUMES, COSTUME_ORDER } from './costume.js';
import { addBeard } from './beard.js';
import { idbGet, idbSet, idbDel } from './store.js';
import { PORTRAITS, CUTOUTS, PortraitAnim } from './portraits.js';
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
// every picture URL carries a fingerprint of its content: a changed picture is downloaded again, an unchanged one stays cached
const ASSET_V = typeof __ASSETS__ !== 'undefined' ? __ASSETS__ : {};
const asset = (p) => (p && ASSET_V[p] ? p + '?v=' + ASSET_V[p] : p);
const VERSION = '1.0.0 (' + (typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev') + ')';

// ---------------- settings ----------------
const DEFAULTS = {
  key: '', userName: 'Hakim', lang: 'en', level: 'A2', mode: 'conv',
  character: 'scheherazade', outfits: {}, voices: {}, tint: 'bleu', holo: true, keep: 35,
  walk: true, framing: 'bust', interrupt: true, silence: 1000, models: null, modelsAt: 0,
  decor: 'nuit', decorDim: 60, match: false, country: 'all', tab: 'char',
  look: { sat: 100, contrast: 100, bright: 100, glow: 50 }, as3d: {},
};
const LOOK0 = { sat: 100, contrast: 100, bright: 100, glow: 50 };
let S = { ...DEFAULTS };
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('sz3d') || '{}') }; } catch (_) {}
const save = () => { try { localStorage.setItem('sz3d', JSON.stringify(S)); } catch (_) {} };

let history = [];
try { history = JSON.parse(localStorage.getItem('sz3d-history') || '[]'); } catch (_) {}
const saveHistory = () => { try { localStorage.setItem('sz3d-history', JSON.stringify(history.slice(-40))); } catch (_) {} };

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
stage.autoQuality = true;
stage.setTint(tintHex());
stage.setHolo(S.holo, S.keep / 100);
stage.setFraming(S.framing);
stage.onFraming = (f) => { S.framing = f; save(); $('framingSel').value = f; };
stage.setDecorDim(S.decorDim / 100);
applyDecor();
applyLook();
function applyLook() {
  const L = { ...LOOK0, ...S.look };
  stage.setLook({ sat: L.sat / 100, contrast: L.contrast / 100, bright: L.bright / 100, glow: L.glow / 100 });
}
const usesPicture = (def) => !!(def && def.img && !S.as3d[def.id]);

function applyDecor() {
  const d = DECORS.find((x) => x.id === S.decor) || DECORS[0];
  stage.setDecor(asset(d.file));
}

function tintHex() { return (TINTS.find((t) => t.id === S.tint) || TINTS[0]).hex; }

function currentChar() {
  if (S.character === 'custom') return customChar || CHARACTERS.scheherazade;
  return CHARACTERS[S.character] || CHARACTERS.scheherazade;
}
let customChar = null;
let loadToken = 0;

async function loadCharacter() {
  const token = ++loadToken;
  const ch = S.character;
  $('loading').classList.remove('done');
  $('loadingBar').style.width = '0%';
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
      const cut = S.decor !== 'nuit' && CUTOUTS[def.id] ? CUTOUTS[def.id] : null;
      const tex = await new THREE.TextureLoader().loadAsync(asset(cut ? def.img.replace('.webp', '-cut.webp') : def.img), (e) => { if (e.total) $('loadingBar').style.width = Math.round(e.loaded / e.total * 100) + '%'; });
      if (token !== loadToken) { tex.dispose(); return; }
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      const data = PORTRAITS[def.id];
      const anim = new PortraitAnim(data);
      stage.setPortrait({ tex, data, anim, cut, height: def.age === 'child' ? 1.25 : def.base === 'f' ? 1.64 : 1.74 });
      $('charName').textContent = def.name;
      document.title = def.name;
      $('credits').textContent = 'Image d’hologramme de Hakim · Scheherazade 3D v' + VERSION;
      $('loading').classList.add('done');
      anim.greet();
      return;
    }
    const av = await loadAvatar(src, { hide: def.hide, canWalk: S.walk, scale: def.scale, headScale: def.headScale, onProgress: (p) => { $('loadingBar').style.width = Math.round(p * 100) + '%'; } });
    if (token !== loadToken) { av.dispose(); return; }
    if (def.beard) addBeard(av);
    stage.setAvatar(av);
    applyOutfit();
    $('charName').textContent = def.name;
    document.title = def.name;
    $('credits').textContent = def.credit + ' · Scheherazade 3D v' + VERSION;
    $('loading').classList.add('done');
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
  if (def.base) applyCostume(av, { base: def.base, skin: def.skin, hair: def.hair }, COSTUMES[id] ? id : 'none');
  else clearCostume(av);
  if (o && o.parts) av.applyOutfit(o);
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

function memoryText() {
  const lines = history.slice(-14).map((h) => (h.r === 'u' ? 'Learner: ' : 'You: ') + h.t.slice(0, 180));
  return lines.join('\n');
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

async function startCall() {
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
  audio.beep(660, 90, 0.08);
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
  const voice = S.voices[S.character] || def.voice;
  session = new LiveSession({
    key: S.key, models, voice, interrupt: S.interrupt, silenceMs: +S.silence,
    system: buildSystemPrompt(S, def, memoryText()),
    on: {
      status: (st) => {
        if (st === 'connecting') setStatus('Connexion…', 'wait');
        if (st === 'reconnecting') setStatus('Reconnexion…', 'wait');
      },
      ready: (model, ms) => {
        if (!speaking) setStatus(micOk ? 'Je t’écoute' : 'Écris-moi', 'live');
        $('diag').textContent = `Modèle : ${model} · connexion ${ms} ms`;
        if (S.models[0] !== model) { S.models = [model, ...S.models.filter((m) => m !== model)]; save(); }
        if (!session.greeted) {
          session.greeted = true;
          if (stage.portrait) stage.portrait.anim.greet();
          else if (stage.avatar) stage.avatar.playGesture('wave', false);
          session.sendText(pendingText || '(The call has just started. Greet me now.)');
          if (pendingText) { meLine = pendingText; showLines(); pushHistory('u', pendingText); }
          pendingText = null;
        }
        updateMicGate();
      },
      audio: (b64) => {
        if (dropAudio) return;
        lastBotAudioAt = performance.now();
        audio.play(b64);
        speaking = true;
        setStatus(currentChar().base === 'm' ? 'Il parle' : 'Elle parle', 'talk');
      },
      interrupted: () => {
        audio.flush();
        speaking = false;
        botLine += botLine && !/[.!?…]\s*$/.test(botLine) ? '…' : '';
        showLines();
        setStatus('Je t’écoute', 'live');
      },
      userText: (t) => {
        if (lastUserAt < lastBotAudioAt || performance.now() - lastUserAt > 6000) meLine = '';
        meLine = (meLine + t).replace(/\s+/g, ' ').trimStart();
        lastUserAt = performance.now();
        showLines();
      },
      botText: (t) => {
        if (lastBotAudioAt < lastUserAt || !botLine.length || botDone) { botLine = ''; botDone = false; }
        botLine = (botLine + t).replace(/\s+/g, ' ').trimStart();
        showLines();
      },
      turnComplete: () => {
        dropAudio = false;
        if (meLine.trim()) pushHistory('u', meLine.trim());
        if (botLine.trim()) pushHistory('b', botLine.trim());
        botDone = true;
        setTimeout(() => { if (inCall && !audio.playing) setStatus(muted ? 'Micro coupé' : 'Je t’écoute', 'live'); }, 300);
      },
      fatal: (msg) => {
        toast(msg, true);
        endCall();
      },
      log: (m) => console.info('[live]', m),
    },
  });
  session.connect();
  requestWakeLock();
}
let botDone = false;

function pushHistory(r, t) {
  const last = history[history.length - 1];
  if (last && last.r === r && last.t === t) return;
  history.push({ r, t, at: Date.now() });
  saveHistory();
}

function endCall() {
  inCall = false; window.__szInCall = false;
  document.body.classList.remove('incall');
  if (session) { session.close(); session = null; }
  audio.flush();
  audio.stopMic();
  speaking = false;
  if (audio.ready) audio.beep(440, 120, 0.06);
  setStatus('Prête', '');
  setHint('Touche le bouton vert pour l’appeler');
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
    meLine = t; showLines();
    lastUserAt = performance.now();
    session.sendText(t);
    pushHistory('u', t);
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
    setTimeout(() => { $('onboard').hidden = true; toast('Clé enregistrée. Touche le bouton vert pour l’appeler.'); }, 700);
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
  if (def.base && COSTUMES[c][def.base]) S.outfits[S.character] = c;
  S.decor = c;
  save();
  if (apply) { applyOutfit(); applyDecor(); if (usesPicture(def)) loadCharacter(); }
}
function showTab(name) {
  S.tab = name; save();
  for (const t of document.querySelectorAll('.tabs [role=tab]')) t.setAttribute('aria-selected', t.dataset.tab === name ? 'true' : 'false');
  for (const p of document.querySelectorAll('.pane')) p.hidden = p.dataset.pane !== name;
}
for (const t of document.querySelectorAll('.tabs [role=tab]')) t.addEventListener('click', () => showTab(t.dataset.tab));

async function renderSettings() {
  // characters, filtered by country
  const cc = $('countryChips'); cc.textContent = '';
  cc.appendChild(chip('Tous', S.country === 'all', () => { S.country = 'all'; save(); renderSettings(); }));
  for (const [id, c] of Object.entries(COUNTRIES)) cc.appendChild(chip(c.flag + ' ' + c.label, S.country === id, () => { S.country = id; save(); renderSettings(); }));
  const grid = $('charGrid'); grid.textContent = '';
  const hasCustom = !!(await idbGet('custom').catch(() => null));
  for (const id of CHARACTER_ORDER) {
    const c = CHARACTERS[id];
    if (S.country !== 'all' && c.country !== S.country) continue;
    const kind = c.age === 'child' ? (c.base === 'f' ? 'fille' : 'garçon') : (c.base === 'f' ? 'femme' : 'homme');
    grid.appendChild(tile({ label: c.name, sub: COUNTRIES[c.country].label + ' · ' + kind, img: asset('thumbs/' + id + '.webp'), flag: COUNTRIES[c.country].flag, pressed: S.character === id, onClick: () => pickCharacter(id) }));
  }
  if (hasCustom && S.country === 'all') grid.appendChild(tile({ label: (customChar && customChar.name) || 'Mon personnage', sub: 'Importé', icon: '★', pressed: S.character === 'custom', onClick: () => pickCharacter('custom') }));
  // outfits
  const def = currentChar();
  const pic = usesPicture(def);
  $('outfitFor').textContent = 'Tenues de ' + def.name + ' :';
  const og = $('outfitGrid'); og.textContent = '';
  const cur = outfitId(def);
  for (const o of outfitsFor(def)) {
    og.appendChild(tile({ label: o.label, icon: o.icon || '●', color: o.color, pressed: cur === o.id, onClick: () => { S.outfits[S.character] = o.id; save(); applyOutfit(); renderSettings(); } }));
  }
  $('matchToggle').checked = S.match;
  // scenery
  const dg = $('decorGrid'); dg.textContent = '';
  for (const d of DECORS) {
    const label = d.id === 'nuit' && pic ? 'Salle d’origine' : d.label;
    const img = asset(d.file ? 'thumbs/decor-' + d.id + '.webp' : pic ? 'thumbs/' + def.id + '.webp' : null);
    dg.appendChild(tile({ label, img, icon: '✦', pressed: S.decor === d.id, onClick: () => { if (S.decor === d.id) return; S.decor = d.id; save(); applyDecor(); if (usesPicture(currentChar())) loadCharacter(); renderSettings(); } }));
  }
  $('decorDim').value = S.decorDim;
  const tc = $('tintChips'); tc.textContent = '';
  for (const t of TINTS) tc.appendChild(chip(t.label, S.tint === t.id, () => { S.tint = t.id; save(); stage.setTint(t.hex); renderSettings(); }, t.hex));
  $('holoToggle').checked = S.holo;
  const L = { ...LOOK0, ...S.look };
  $('satRange').value = L.sat; $('contrastRange').value = L.contrast; $('brightRange').value = L.bright; $('glowRange').value = L.glow;
  $('as3dRow').hidden = !def.img;
  $('as3dToggle').checked = !!S.as3d[def.id];
  $('outfitNote').hidden = !pic; og.hidden = pic;
  $('decorNote').hidden = !pic;
  $('walkToggle').checked = S.walk;
  $('framingSel').value = S.framing;
  fillSelect($('langSel'), Object.entries(LANGS).map(([k, v]) => [k, v.label]), S.lang);
  fillSelect($('levelSel'), LEVELS.map((l) => [l, l]), S.level);
  fillSelect($('modeSel'), Object.entries(MODES).map(([k, v]) => [k, v.label]), S.mode);
  $('nameInput').value = S.userName;
  const voice = S.voices[S.character] || def.voice;
  fillSelect($('voiceSel'), VOICES.map(([n, g, d]) => [n, `${n} (${g === 'f' ? 'femme' : 'homme'}, ${d})`]), voice);
  $('interruptToggle').checked = S.interrupt;
  $('silenceSel').value = String(S.silence);
  showTab(S.tab || 'char');
}
let restartTimer;
function restartIfInCall() {
  if (!inCall) return;
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => { if (inCall) { endCall(); setTimeout(startCall, 300); toast('Nouveaux réglages appliqués.'); } }, 900);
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
$('walkToggle').addEventListener('change', (e) => { S.walk = e.target.checked; save(); if (stage.avatar) stage.avatar.setCanWalk(S.walk); });
$('framingSel').addEventListener('change', (e) => { S.framing = e.target.value; save(); stage.setFraming(S.framing); });
for (const [id, key] of [['langSel', 'lang'], ['levelSel', 'level'], ['modeSel', 'mode']]) {
  $(id).addEventListener('change', (e) => {
    S[key] = e.target.value; save();
    if (key === 'lang' && S.match) { matchLanguage(true); renderSettings(); }
    restartIfInCall();
  });
}
$('matchToggle').addEventListener('change', (e) => { S.match = e.target.checked; save(); if (S.match) { matchLanguage(true); renderSettings(); } });
$('decorDim').addEventListener('input', (e) => { S.decorDim = +e.target.value; save(); stage.setDecorDim(S.decorDim / 100); });
$('nameInput').addEventListener('change', (e) => { S.userName = e.target.value.trim() || 'Hakim'; save(); });
$('voiceSel').addEventListener('change', (e) => { S.voices[S.character] = e.target.value; save(); restartIfInCall(); });
$('interruptToggle').addEventListener('change', (e) => { S.interrupt = e.target.checked; save(); updateMicGate(); restartIfInCall(); });
$('silenceSel').addEventListener('change', (e) => { S.silence = +e.target.value; save(); restartIfInCall(); });
$('changeKey').addEventListener('click', () => { $('settings').hidden = true; $('keyInput').value = ''; openOnboard(); });
$('clearMemory').addEventListener('click', () => { history = []; saveHistory(); toast('Mémoire effacée.'); });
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
  const thinking = inCall && !isSpeaking && lastUserAt > lastBotAudioAt && now - lastUserAt < 5000 && now > userTalkUntil;
  stage.render(dt, { dt, speaking: isSpeaking, visemes: vis, userTalking, thinking, botTextTail: botLine.slice(-60) });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------- start ----------------
renderSettings();
loadCharacter();
if (!S.key && !params.has('nokey')) setTimeout(openOnboard, 900);

// test hooks (used by automated tests only)
window.__sz = {
  stage, audio, get session() { return session; }, S, startCall, endCall, sendTyped, toast,
  async show(id, outfit, decor) {
    S.character = id; if (outfit) S.outfits[id] = outfit; if (decor) { S.decor = decor; applyDecor(); }
    await loadCharacter();
  },
  get loaded() { return $('loading').classList.contains('done'); },
};
