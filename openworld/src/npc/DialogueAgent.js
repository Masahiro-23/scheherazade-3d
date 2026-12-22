// PNJ et dialogues.
//  - Les PNJ sont de vrais modèles (.glb / .vrm) placés devant de vrais commerces (Places API ou carte
//    libre). Ils font de courts trajets sur le trottoir avec des pauses naturelles (Walk -> Idle).
//  - Joueur à moins de 3 m + bouton Parler : le joueur est figé, le PNJ se tourne vers lui, la caméra
//    passe en plan rapproché JRPG, et la conversation se fait à la voix comme au téléphone (Gemini Live) : on peut
//    couper la parole, le carnet et la mission se remplissent en direct. Sans voix Gemini, on continue par écrit :
//    jamais de voix de synthèse du navigateur.
import * as THREE from 'three';
import { Character } from '../player/Character.js';
import { MANIFEST, firstOf } from '../assets/assetManifest.js';
import { MISSIONS, LANGS, HERO_PAPER } from '../config.js';
import { PaperCharacter } from '../player/PaperCharacter.js';
import { baseOf } from '../player/looks.js';
// la même conversation vocale que l'appli Shérazade 3D (Gemini Live : vraie voix dans chaque langue)
import { LiveSession, listLiveModels, FALLBACK_MODELS, pauseFor } from '../../../src/live.js';
import { AudioEngine, b64FromBuffer } from '../../../src/audio.js';
import { TurnMeter, isEcho, seconds } from '../../../src/barge.js';
import { castOf } from './casting.js';
import { livePrompt, GAME_TOOLS } from './livePrompt.js';

const TALK_R = 3;
const API = 'https://generativelanguage.googleapis.com/v1beta';
// gemini-2.5-flash demandé ; si Google l'a retiré pour cette clé, on passe au suivant
const MODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash'];

export class NPC {
  constructor(char, info, home, world) {
    this.char = char; this.info = info; this.world = world;
    this.home = home.clone(); this.pos = home.clone();
    this.target = null; this.wait = 1 + Math.random() * 3;
    this.facing = Math.random() * Math.PI * 2; this.speed = 0;
    this.talking = false; this._skip = 0;
    char.root.position.copy(this.pos);
  }

  update(dt, player) {
    const W = this.world;
    if (this.talking) {
      // se tourne vers le joueur et reste sur place
      this.speed = THREE.MathUtils.damp(this.speed, 0, 10, dt);
      this._turnTo(Math.atan2(player.x - this.pos.x, player.z - this.pos.z), dt, 6);
    } else if (this.target) {
      const dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z, d = Math.hypot(dx, dz);
      const want = d < 0.3 ? 0 : 1.15;
      this.speed = THREE.MathUtils.damp(this.speed, want, 4, dt);
      if (d < 0.3 && this.speed < 0.1) { this.target = null; this.wait = 2 + Math.random() * 4; }
      else {
        const sx = (dx / d) * this.speed * dt, sz = (dz / d) * this.speed * dt;
        if (W.blocked(this.pos.x, this.pos.z, this.pos.x + sx, this.pos.z + sz, this.pos.y)) { this.target = null; this.wait = 1; }
        else { this.pos.x += sx; this.pos.z += sz; }
        this._turnTo(Math.atan2(dx, dz), dt, 5);
      }
    } else {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 8, dt);
      this.wait -= dt;
      if (this.wait <= 0) this._pickTarget();
    }
    const g = W.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (g !== null && Math.abs(g - this.pos.y) < 0.7) this.pos.y = THREE.MathUtils.damp(this.pos.y, g, 10, dt);
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.facing;
    // loin du joueur : caché au-delà de 80 m, animation 4 fois moins souvent au-delà de 30 m (téléphone)
    const far = Math.hypot(player.x - this.pos.x, player.z - this.pos.z);
    this.char.root.visible = far < 80;
    if (far >= 80) return;
    this._acc = (this._acc || 0) + dt;
    if (far > 30 && ++this._skip % 4) return;
    const step = this._acc; this._acc = 0;
    const head = this.talking ? new THREE.Vector3(player.x, player.y + 1.5, player.z) : null;
    this.char.update(step, { speed: this.speed, walkSpeed: 1.3, runSpeed: 4, talking: this.talking, look: head ? this._lookObj(head) : null });
  }

  _lookObj(p) { (this._lo ??= new THREE.Object3D()).position.copy(p); return this._lo; }

  _turnTo(a, dt, k) {
    let d = a - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * (1 - Math.exp(-k * dt));
  }

  // un petit trajet de 3 à 7 m autour du commerce, seulement si le chemin est libre
  _pickTarget() {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = (this.info.guide ? 1 : 3) + Math.random() * (this.info.guide ? 2 : 4);
      const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r;
      let ok = true;
      for (let s = 1; s <= 6 && ok; s++) {
        const t0 = (s - 1) / 6, t1 = s / 6;
        ok = !this.world.blocked(this.pos.x + (x - this.pos.x) * t0, this.pos.z + (z - this.pos.z) * t0, this.pos.x + (x - this.pos.x) * t1, this.pos.z + (z - this.pos.z) * t1, this.pos.y);
      }
      if (ok) { this.target = new THREE.Vector3(x, this.pos.y, z); return; }
    }
    this.wait = 2;
  }
}

// crée les PNJ de la ville devant les vrais commerces
export async function spawnNPCs({ city, world, scene, onProgress, style = '3d' }) {
  const spots = pickSpots(world, city.npc);
  const npcs = [];
  for (let i = 0; i < city.npc.length; i++) {
    const info = { ...city.npc[i] };
    const spot = spots[i];
    info.place = spot.place;
    // nom de commerce inventé (jamais de vraie marque dans le jeu), même si le PNJ est posé devant un vrai konbini
    if (info.placeName) info.place = { ...(spot.place || {}), name: info.placeName };
    // ton modèle 3D s'il existe (models/npc_<id>.glb|.vrm), sinon un VRM de l'appli habillé comme sa planche (ou la planche dessinée, au choix)
    let char = null;
    const own = info.paper ? await firstOf(MANIFEST.npc.pattern('npc_' + info.paper)) : null;
    if (!own && info.paper && style === 'dessin') {
      try { char = await PaperCharacter.load({ id: info.paper, height: info.height, sideFaces: info.sideFaces }); char.setTint(city.tint || 0xffffff); } catch (e) { console.warn('dessin', info.paper, e); }
    }
    if (!char) {
      char = await Character.load({
        urls: own ? [own] : MANIFEST.npc.pattern(info.model || 'npc_' + info.paper),
        fallbackUrl: MANIFEST.npc.fallback[baseOf(info.paper) === 'm' ? 'samir' : baseOf(info.paper) === 'f' ? 'scheherazade' : info.fallback],
        animBase: 'animations/', prefix: MANIFEST.npc.animPrefix, height: info.height || 1.68, clone: true,
        look: info.paper, fitHeight: true,
      });
    }
    scene.add(char.root);
    npcs.push(new NPC(char, info, spot.pos, world));
    onProgress && onProgress((i + 1) / city.npc.length);
  }
  return npcs;
}

function pickSpots(world, npcs) {
  // décor peint : places choisies sur l'image (près des boutiques peintes)
  if (world.spots) return npcs.map((n, i) => ({ pos: (world.spots[i] || world.spawn).clone(), place: null }));
  const sp = world.spawn;
  const out = [];
  const taken = (pos) => out.some((o) => o && o.pos.distanceTo(pos) < 6);
  const places = [...(world.places || [])]
    .map((p) => ({ ...p, d: Math.hypot(p.x - sp.x, p.z - sp.z) }))
    .filter((p) => p.d > 5 && p.d < ((world.city && world.city.npcRadius) || 90))
    .sort((a, b) => a.d - b.d);
  const used = new Set();
  const at = (x, z, r) => (world.walkable ? world.walkable(x, z, r) : groundPoint(world, x, z));
  for (const info of npcs) {
    let spot = null;
    if (info.near && world.toLocal) {
      // posé à un endroit précis du quartier (la touriste au carrefour, le photographe près de la porte…)
      const q = world.toLocal(info.near[0], info.near[1]);
      const pos = at(q.x, q.z, 10);
      if (pos && !taken(pos)) spot = { pos, place: null };
    } else if (info.guide) {
      // Shérazade t'attend à deux pas du départ
      const pos = at(sp.x + 2.5, sp.z - 2.5, 6);
      if (pos) spot = { pos, place: null };
    } else {
      // un vrai commerce du bon genre (café pour le maître du thé, marché pour l'épicier…), sinon le plus proche
      const re = info.shop ? new RegExp(info.shop, 'i') : null;
      const cands = places.filter((p) => !used.has(p) && (!re || re.test((p.cat || '') + ' ' + (p.type || '') + ' ' + (p.name || ''))));
      for (const p of cands.concat(re ? places.filter((p) => !used.has(p)) : [])) {
        const pos = at(p.x, p.z, 6);
        if (pos && !taken(pos)) { spot = { pos, place: p }; used.add(p); break; }
      }
    }
    for (let k = 0; !spot && k < 40; k++) {
      const a = k * 2.4 + out.length, r = 6 + k * 0.8;
      const pos = at(sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, 4);
      if (pos && !taken(pos)) spot = { pos, place: null };
    }
    out.push(spot || { pos: sp.clone().add(new THREE.Vector3(3 * out.length, 0, 3)), place: null });
  }
  return out;
}
function groundPoint(world, x, z) {
  const y = world.groundAt(x, z, 3);
  return y !== null && Math.abs(y - world.spawn.y) < 2.5 ? new THREE.Vector3(x, y, z) : null;
}

export function nearestNPC(npcs, p) {
  let best = null, bd = TALK_R;
  for (const n of npcs) { const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < bd) { bd = d; best = n; } }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Conversation vocale
export class DialogueAgent {
  constructor({ ui, getKey, getLevel, loco, onDuck, onMission }) {
    this.ui = ui; this.getKey = getKey; this.getLevel = getLevel || (() => 'A2'); this.loco = loco;
    this.onDuck = onDuck || (() => {}); this.onMission = onMission || (() => {});
    this.last = null;
    this.active = null; this.history = []; this.modelIdx = 0;
    this.meter = new TurnMeter();   // délai entre ta dernière parole et le premier son de la réponse
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.SR = SR || null;
    ui.mic.addEventListener('click', () => (this.live ? this.toggleMute() : this.listen()));
    ui.close.addEventListener('click', () => this.end());
    ui.slow.addEventListener('click', () => this.nudge('[Jeu : le joueur n\'a pas bien compris. Redis ta dernière réplique très lentement, en articulant bien chaque mot, dans la même langue.]'));
    ui.repeat.addEventListener('click', () => this.nudge('[Jeu : redis ta dernière réplique mot pour mot, dans la même langue.]'));
    ui.translate.addEventListener('click', () => { if (ui.toggleTranslation()) this.explain(); });
    ui.retry.addEventListener('click', () => this.retryVoice());
    ui.send.addEventListener('submit', (e) => {
      e.preventDefault(); const v = ui.text.value.trim(); if (!v) return; ui.text.value = '';
      if (this.live && this.live.ready) {
        this.audio.flush(); this.ui.you(v, false); this.typed(v); this.live.sendText(v);
      } else this.say(v);
    });
  }

  async start(npc, city) {
    if (this.active) return;
    // les touristes et la guide parlent leur propre langue
    const lang = npc.info.lang || city.lang, LG = LANGS[lang] || {};
    city = { ...city, lang, langName: LG.name || city.langName, phonetic: LG.phonetic || city.phonetic, translateTo: LG.tr || city.translateTo, script: LG.script ?? '', cityLang: city.langName };
    this.cityNpcs = city.npc || [];
    this.active = npc; this.city = city; this.history = [];
    npc.talking = true;
    const L = this.loco;
    L.frozen = true;
    // plan rapproché : caméra par-dessus l'épaule du joueur, cadrée sur le visage du PNJ
    const p = L.pos, n = npc.pos;
    const dir = new THREE.Vector3(n.x - p.x, 0, n.z - p.z).normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    L.facing = Math.atan2(dir.x, dir.z);
    // visage du PNJ dans le haut de l'image (le panneau de dialogue occupe le bas)
    const head = n.clone(); head.y += npc.char.height * 0.9 - 0.45;
    L.override = { pos: p.clone().addScaledVector(dir, -1.1).addScaledVector(side, 0.65).setY(p.y + 1.65), look: head };
    this.ui.open(npc.info, city, MISSIONS[npc.info.mission], loadNotebook().done[missionKey(npc, city)]);
    this.onDuck(true);
    const key = this.getKey();
    if (key && await this.startLive(npc, city, key)) return; // conversation à la voix, comme dans l'appli
    this.written(key ? 'Le son ne peut pas démarrer ici.' : 'Ajoute ta clé Gemini (⚙️) pour parler à voix haute.', !!key);
    await this.turn(null); // sinon : par écrit ; le PNJ salue en premier
  }

  // la voix de Gemini n'est pas là : on le dit, et on continue par écrit (jamais de voix robot)
  written(why, canRetry = true) {
    this.ui.voiceMode(false, canRetry);
    this.ui.status('🔇 ' + why + ' On continue par écrit.');
  }

  async retryVoice() {
    const npc = this.active, key = this.getKey();
    if (!npc || this.live || !key) return;
    this.ui.voiceMode(true);
    this.resume = this.history.slice(-8).map((h) => (h.role === 'user' ? 'Joueur : ' : npc.info.name + ' : ') + h.parts[0].text).join('\n');
    if (!(await this.startLive(npc, this.city, key))) this.written('Le son ne peut pas démarrer ici.');
  }

  // consigne muette au personnage (lentement, répéter)
  nudge(text) { if (this.live && this.live.ready) { this.audio.flush(); this.live.sendText(text); } }

  // ---- conversation vocale Gemini Live (micro ouvert, vraie voix, toutes les langues) ----
  async startLive(npc, city, key) {
    const ui = this.ui;
    const audio = this.audio || (this.audio = new AudioEngine());
    try { await audio.init(); } catch (e) { console.warn('audio', e); return false; }
    this.muted = false;
    try { await audio.startMic(); } catch (_) { this.muted = true; ui.status('Micro refusé : écris ta réponse en bas.'); }
    const models = this.active === npc ? await liveModels(key) : [];
    if (this.active !== npc) { if (!this.active) audio.stopMic(); return true; } // parti pendant la connexion
    // réglage partagé avec l'appli : « Je peux couper la parole » (activé par défaut)
    const interrupt = loadStore().interrupt !== false;
    const resume = this.resume; this.resume = null;
    let bargedAt = 0;
    let greeted = false;
    // l'échange en cours : ce que tu as dit, ce qu'il répond, et ce que tu dis par-dessus sa réponse
    let mine = '', his = '', over = '';
    const clean = (t) => t.replace(/\s+/g, ' ').trimStart();
    const commit = (cut) => {
      const said = mine.trim(), reply = his.trim() && his.trim() + (cut && !/[.!?…。！？]$/.test(his.trim()) ? '…' : '');
      mine = over; his = ''; over = '';
      if (said) this.history.push({ role: 'user', parts: [{ text: said }] });
      if (!reply) return;
      this.history.push({ role: 'model', parts: [{ text: reply }] });
      this.last = { reply, phonetic: '', translation: '' };
      ui.npcLine(this.last);
      // la traduction n'est demandée que si tu l'as ouverte ; mots et mission arrivent déjà en direct
      if (ui.translationOpen() || !this.live?.hasTools) this.explain(!this.live?.hasTools);
    };
    this.typed = (t) => { if (his.trim()) commit(true); mine = t; };
    const gate = () => audio.setMicSending(!this.muted && (interrupt || !audio.playing));
    audio.onVoice = () => { if (!audio.playing) this.meter.voice(performance.now()); };
    audio.onBarge = () => { bargedAt = performance.now(); };
    audio.onChunk = (pcm) => { if (this.live && this.live.ready && !this.muted) this.live.sendAudio(b64FromBuffer(pcm)); };
    audio.onLevel = () => {};
    audio.onPlaying = (p) => { if (this.active) this.active.char.speaking = p; gate(); if (!p && this.live) ui.status(this.muted ? 'Micro coupé' : '🎙️ À toi, parle…' + this.delay()); };
    ui.voiceMode(true); ui.thinking(true); ui.status('Connexion…');
    const live = (this.live = new LiveSession({
      key, models, voice: castOf(npc.info).voice, interrupt, silenceMs: pauseFor(this.getLevel()), tools: GAME_TOOLS,
      system: livePrompt({ info: npc.info, city, level: this.getLevel(), mission: MISSIONS[npc.info.mission], known: knownWords(city), neighbours: this.cityNpcs, done: !!loadNotebook().done[missionKey(npc, city)] }),
      on: {
        status: (st) => { if (st === 'reconnecting') ui.status('Reconnexion…'); },
        ready: (model) => {
          ui.thinking(false); ui.listening(!this.muted);
          const st = loadStore(); if (st.models?.[0] !== model) saveStore({ models: [model, ...(st.models || []).filter((m) => m !== model)], modelsAt: st.modelsAt || Date.now() });
          if (!greeted) { greeted = true; live.sendText(resume ? `[Jeu : la voix est revenue. Voici vos dernières paroles :\n${resume}\nReprends la conversation là où elle en était, sans saluer de nouveau.]` : '[Jeu : le joueur s\'approche de toi et te regarde. Accueille-le maintenant, en personnage, dans ta langue.]'); }
          gate();
        },
        audio: (b64) => {
          this.lastWait = this.meter.answer(performance.now()) ?? this.lastWait;
          audio.play(b64); if (this.active) this.active.char.speaking = true;
        },
        // le joueur coupe la parole : le personnage se tait tout de suite, sa phrase reste en suspens
        interrupted: () => {
          audio.flush();
          if (this.active) this.active.char.speaking = false;
          if (his.trim()) commit(true);
        },
        tool: (name, args) => { if (this.active === npc) this.onTool(name, args, npc, city); },
        userText: (t) => {
          const heard = his.trim() ? (over = clean(over + t)) : (mine = clean(mine + t));
          ui.you(heard, true);
          // le micro a entendu le personnage et pas toi : le filtre d'écho devient plus sévère
          if (bargedAt && performance.now() - bargedAt < 4000 && isEcho(heard, his || lastText(this.history))) { bargedAt = 0; audio.gate.wasEcho(); }
        },
        botText: (t) => {
          if (!his && mine) ui.you(mine, false);
          his = clean(his + t);
          ui.npcLine({ reply: his, phonetic: '', translation: '' });
        },
        turnComplete: () => { if (this.active === npc) commit(false); },
        fatal: (msg) => {
          ui.thinking(false);
          this.stopLive();
          if (this.active !== npc) return;
          this.written(msg);
          if (!this.history.length) this.turn(null);
        },
        log: (m) => console.info('[live]', m),
      },
    }));
    live.connect();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.ui.listening(!this.muted);
    this.ui.status(this.muted ? 'Micro coupé' : '🎙️ À toi, parle…');
    if (this.audio) this.audio.setMicSending(!this.muted && (loadStore().interrupt !== false || !this.audio.playing));
    if (this.muted && this.live) this.live.audioStreamEnd();
  }

  stopLive() {
    if (this.audio) { this.audio.flush(); this.audio.stopMic(); }
    if (!this.live) return;
    try { this.live.close(); } catch (_) {}
    this.live = null;
    this.ui.listening(false);
  }

  delay() { return this.lastWait ? ` · réponse en ${seconds(this.lastWait)}` : ''; }

  // le personnage remplit le carnet et valide la mission pendant qu'il parle, sans deuxième requête
  onTool(name, a, npc, city) {
    const out = { mission_done: name === 'mission_done', new_words: [] };
    if (name === 'note_word' && a.word) out.new_words = [{ word: String(a.word).slice(0, 120), phonetic: String(a.phonetic || '').slice(0, 120), meaning: String(a.meaning || '').slice(0, 160) }];
    if (name === 'note_correction' && a.correct) out.fix = { said: String(a.said || '').slice(0, 160), correct: String(a.correct).slice(0, 160), tip: String(a.tip || '').slice(0, 200) };
    this.record(out, npc, city);
  }

  // phonétique et traduction de la dernière réplique, à la demande (n'attend jamais la voix, ne la retarde pas)
  async explain(record = false) {
    const npc = this.active, city = this.city, key = this.getKey(), line = this.last;
    if (!npc || !line || !key || line.translation || line.asked) return;
    line.asked = true;
    try {
      const out = await this.ask(key, npc, city, line.reply);
      line.phonetic = out.phonetic; line.translation = out.translation;
      if (this.active !== npc) return;
      if (record) this.record(out, npc, city);
      if (this.last === line && this.ui.lineIs(line.reply)) this.ui.npcLine(line);
    } catch (e) { line.asked = false; console.warn('traduction', e); if (this.active === npc) this.ui.status('Traduction indisponible : ' + e.message); }
  }

  end() {
    if (!this.active) return;
    try { this.rec && this.rec.abort(); } catch (_) {}
    this.stopLive();
    this.active.talking = false; this.active.char.speaking = false;
    this.active = null;
    this.loco.frozen = false; this.loco.override = null;
    this.ui.closePanel();
    this.onDuck(false);
  }

  listen() {
    if (!this.active) return;
    if (!this.SR) { this.ui.status('Micro vocal non disponible ici : écris ta réponse.'); this.ui.text.focus(); return; }
    const rec = (this.rec = new this.SR());
    rec.lang = this.city.lang === 'fr-SN' ? 'fr-FR' : this.city.lang; rec.interimResults = true; rec.maxAlternatives = 1;
    let final = '';
    this.ui.listening(true);
    rec.onresult = (e) => {
      let txt = '';
      for (const r of e.results) { txt += r[0].transcript; if (r.isFinal) final = txt; }
      this.ui.you(txt, true);
    };
    rec.onerror = (e) => { this.ui.status(e.error === 'not-allowed' ? 'Autorise le micro pour parler.' : 'Je n\'ai pas entendu, réessaie.'); };
    rec.onend = () => { this.ui.listening(false); if (final) this.say(final); };
    try { rec.start(); } catch (_) { this.ui.listening(false); }
  }

  async say(text) {
    this.ui.you(text, false);
    await this.turn(text);
  }

  systemPrompt(npc, city) {
    const place = npc.info.place && npc.info.place.name && !npc.info.guide ? ` Tu travailles à « ${npc.info.place.name} »${npc.info.place.type ? ' (' + npc.info.place.type + ')' : ''}, un vrai lieu de ce quartier.` : '';
    const level = this.getLevel();
    const mission = MISSIONS[npc.info.mission] || MISSIONS.presenter;
    const known = knownWords(city).join(', ');
    return `Tu es ${npc.info.name}, ${npc.info.role}, dans le quartier ${city.label} (vraie ville).${place}
Un jeune voyageur nommé ${HERO_PAPER.name || 'Azur'} (le joueur), avec une tunique bleue et une sacoche en cuir, apprend la langue locale en se promenant. Son niveau : ${level} (CECRL). Parle UNIQUEMENT en ${city.langName}, de façon naturelle, chaleureuse et vivante, comme dans la vraie vie, adaptée à son niveau (A1 : mots très simples, phrases de 5 à 8 mots ; C2 : langue riche et idiomatique). 1 à 2 phrases, puis une question pour le faire parler.
Mission du joueur avec toi : ${mission}. Guide la conversation vers cette mission sans la dire. S'il fait des fautes, reformule correctement sa phrase dans ta réponse sans faire de cours.${known ? ' Mots déjà appris (réutilise-les) : ' + known + '.' : ''}
${npc.info.guide && city.english ? `Tu es la guide et l'amie du joueur : il apprend l'anglais, alors tu lui parles en anglais simple et naturel, et tu lui souffles une phrase utile pour parler aux habitants. Ajoute quelques mots en français seulement s'il est perdu ou te le demande. Les habitants de ce carrefour : ${(this.cityNpcs || []).filter((n) => !n.guide).map((n) => n.name + ' (' + n.role + ')').join(', ')}.\n` : npc.info.guide ? `Tu es la guide : tu parles français au joueur, simplement, et tu lui apprends 1 ou 2 expressions utiles en ${city.cityLang} (avec leur prononciation) pour parler aux habitants. Les habitants de ce quartier : ${(this.cityNpcs || []).filter((n) => !n.guide).map((n) => n.name + ' (' + n.role + ')').join(', ')}.\n` : ''}Réponds en JSON :
"reply" = ta réplique en ${city.langName}${city.script || ''} ;
"phonetic" = ${city.phonetic} ;
"translation" = traduction en ${city.translateTo} ;
"mission_done" = true seulement quand le joueur a vraiment accompli la mission en ${city.langName} ;
"new_words" = 0 à 3 mots ou expressions utiles de ta réplique, nouveaux pour un niveau ${level}, chacun {"word", "phonetic", "meaning" (en ${city.translateTo})}.`;
  }

  async turn(userText) {
    const npc = this.active, city = this.city;
    if (!npc) return;
    if (userText) this.history.push({ role: 'user', parts: [{ text: userText }] });
    const key = this.getKey();
    let out;
    if (!key) {
      out = npc.info.guide ? guideLine(city, this.cityNpcs, this.history.length) : offlineLine(city, this.history.length, npc.info.mission);
    } else {
      this.ui.thinking(true);
      try { out = await this.ask(key, npc, city); }
      catch (e) { out = npc.info.guide ? guideLine(city, this.cityNpcs, this.history.length) : offlineLine(city, this.history.length, npc.info.mission); this.ui.status('Gemini : ' + e.message); }
      this.ui.thinking(false);
    }
    if (this.active !== npc) return;
    this.history.push({ role: 'model', parts: [{ text: out.reply }] });
    this.last = out;
    this.ui.npcLine(out);
    this.record(out, npc, city);
  }

  record(out, npc, city) {
    // carnet de vocabulaire + mission
    const nb = loadNotebook();
    let added = 0;
    for (const w of out.new_words || []) {
      if (!w || !w.word || nb.words.some((x) => x.word === w.word && x.lang === city.lang)) continue;
      nb.words.push({ word: w.word, phonetic: w.phonetic || '', meaning: w.meaning || '', lang: city.lang, city: city.label, who: npc.info.name, at: Date.now() });
      added++;
    }
    const mk = missionKey(npc, city);
    const newly = out.mission_done && !nb.done[mk];
    if (newly) nb.done[mk] = Date.now();
    if (out.fix) { nb.fixes = nb.fixes.filter((f) => f.said !== out.fix.said || f.correct !== out.fix.correct); nb.fixes.push({ ...out.fix, lang: city.lang, city: city.label, who: npc.info.name, at: Date.now() }); nb.fixes = nb.fixes.slice(-200); }
    saveNotebook(nb);
    if (added) this.ui.words(out.new_words.filter((w) => w && w.word));
    if (out.fix) this.ui.fix(out.fix);
    if (newly) { this.ui.missionDone(); this.onMission(npc); }
  }

  // spoken = réplique déjà dite à voix haute (Gemini Live) : on demande seulement son analyse
  async ask(key, npc, city, spoken = null) {
    let contents = this.history.length ? this.history : [{ role: 'user', parts: [{ text: '(Le joueur s\'approche et te regarde. Salue-le.)' }] }];
    if (spoken) contents = [...this.history.slice(0, -1), { role: 'user', parts: [{ text: `(Consigne du jeu : ta réplique vient d'être dite à voix haute, c'est exactement : « ${spoken} ». Renvoie le JSON pour CETTE réplique, avec "reply" identique.)` }] }];
    for (; this.modelIdx < MODELS.length; this.modelIdx++) {
      const model = MODELS[this.modelIdx];
      const body = {
        systemInstruction: { parts: [{ text: this.systemPrompt(npc, city) }] },
        contents,
        generationConfig: {
          temperature: 0.9, maxOutputTokens: 400,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              reply: { type: 'STRING' }, phonetic: { type: 'STRING' }, translation: { type: 'STRING' }, mission_done: { type: 'BOOLEAN' },
              new_words: { type: 'ARRAY', items: { type: 'OBJECT', properties: { word: { type: 'STRING' }, phonetic: { type: 'STRING' }, meaning: { type: 'STRING' } }, required: ['word', 'meaning'] } },
            },
            required: ['reply', 'phonetic', 'translation', 'mission_done', 'new_words'],
          },
          ...(model.startsWith('gemini-2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      };
      // clé dans l'en-tête, jamais dans l'adresse
      const res = await fetch(`${API}/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
      if (res.status === 404) continue; // modèle retiré : on essaie le suivant
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data.error && data.error.message) || 'HTTP ' + res.status);
      const txt = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
      const j = JSON.parse(txt);
      return { reply: j.reply || '…', phonetic: j.phonetic || '', translation: j.translation || '', mission_done: !!j.mission_done, new_words: Array.isArray(j.new_words) ? j.new_words.slice(0, 3) : [] };
    }
    throw new Error('aucun modèle Gemini disponible pour cette clé');
  }

}

function lastText(history) { const h = history[history.length - 1]; return h && h.role === 'model' ? h.parts[0].text : ''; }
function knownWords(city) { return loadNotebook().words.filter((w) => w.lang === city.lang).slice(-20).map((w) => w.word); }

// carnet de vocabulaire et missions réussies, gardés sur le téléphone
const NB = 'sz3d-ow-notebook';
// réglages partagés avec l'appli (même site) : modèles Live déjà trouvés pour ta clé
function loadStore() { try { return JSON.parse(localStorage.getItem('sz3d') || '{}') || {}; } catch (_) { return {}; } }
function saveStore(patch) { try { localStorage.setItem('sz3d', JSON.stringify({ ...loadStore(), ...patch })); } catch (_) {} }
async function liveModels(key) {
  const st = loadStore();
  if (st.models?.length && Date.now() - (st.modelsAt || 0) < 3 * 864e5) return st.models;
  try {
    const list = await listLiveModels(key);
    const models = list.length ? list : FALLBACK_MODELS.slice();
    saveStore({ models, modelsAt: Date.now() });
    return models;
  } catch (_) { return st.models?.length ? st.models : FALLBACK_MODELS.slice(); }
}
export function loadNotebook() {
  try { const n = JSON.parse(localStorage.getItem(NB) || '{}'); return { words: n.words || [], fixes: n.fixes || [], done: n.done || {} }; } catch (_) { return { words: [], fixes: [], done: {} }; }
}
function saveNotebook(n) { try { localStorage.setItem(NB, JSON.stringify(n)); } catch (_) {} }
function missionKey(npc, city) { return city.label + '|' + npc.info.name + '|' + npc.info.mission; }

// Shérazade sans clé Gemini : elle présente les habitants du quartier
function guideLine(city, npcs, i) {
  const others = (npcs || []).filter((n) => !n.guide);
  const n = others[Math.floor(i / 2) % Math.max(1, others.length)];
  if (i === 0) return { reply: `Bienvenue à ${city.label} ! Ici, on parle ${city.cityLang}. Va dire bonjour aux habitants, je t'aide si tu bloques.`, phonetic: '', translation: '' };
  return { reply: n ? `Va voir ${n.name}, ${n.role}. Les points roses sur la carte, ce sont les habitants.` : 'Promène-toi, les habitants sont les points roses sur la carte.', phonetic: '', translation: '' };
}

// sans clé Gemini : quelques répliques écrites pour que le jeu reste jouable
// Tokyo · Daimon sans clé Gemini : dialogues préparés pour chaque mission (version 1 du plan)
const EN_MISSION_LINES = {
  distributeur: [
    { reply: 'Hey! First time with a Japanese vending machine? They\'re everywhere here.', phonetic: 'hé ! feurst taïm wiz a djapa-niz ven-ding ma-chine ? zèr èv-ri-wèr hir', translation: 'Salut ! Première fois avec un distributeur japonais ? Il y en a partout ici.' },
    { reply: 'Blue buttons are cold drinks, red ones are hot. You can pay with coins or tap your Suica card.', phonetic: 'blou beu-tenz ar kold drinks, rèd ouanz ar hot. you kan pé wiz koïnz or tap yor sou-i-ka kard', translation: 'Les boutons bleus, ce sont les boissons froides, les rouges sont chaudes. Tu paies en pièces ou avec ta carte Suica.' },
    { reply: 'Try the hot milk tea, it\'s only 160 yen. Which one do you want?', phonetic: 'traï ze hot milk ti, its onn-li 160 yèn. ouitch ouann dou you ouann ?', translation: 'Essaie le thé au lait chaud, il ne coûte que 160 yens. Tu veux lequel ?' },
  ],
  konbini: [
    { reply: 'Irasshaimase! Welcome! Is that everything today?', phonetic: 'i-ra-chaï-ma-sé ! ouel-keum ! iz zat èv-ri-sing tou-dé ?', translation: 'Bienvenue ! C\'est tout pour aujourd\'hui ?' },
    { reply: 'Would you like me to heat up the onigiri? And do you need a bag?', phonetic: 'woud you laïk mi tou hit eup zi o-ni-gi-ri ? annd dou you nid a bag ?', translation: 'Je vous réchauffe l\'onigiri ? Et il vous faut un sac ?' },
    { reply: 'That\'s 380 yen, please. Cash or card?', phonetic: 'zats sri-heun-dred-èï-ti yèn, pliz. kach or kard ?', translation: 'Ça fait 380 yens, s\'il vous plaît. Espèces ou carte ?' },
  ],
  ramen: [
    { reply: 'Hey, welcome in! Sit anywhere you like. Here\'s the English menu.', phonetic: 'hé, ouel-keum inn ! sit è-ni-wèr you laïk. hirz zi inn-glich mè-niou', translation: 'Bienvenue ! Assieds-toi où tu veux. Voici le menu en anglais.' },
    { reply: 'Our special is tonkotsu, pork broth. Regular or large? Extra egg?', phonetic: 'a-wer spè-cheul iz tonn-kot-sou, pork bross. rè-gyou-ler or lardj ? èks-tra ègg ?', translation: 'Notre spécialité, c\'est le tonkotsu, bouillon de porc. Normal ou grand ? Un œuf en plus ?' },
    { reply: 'Great choice! Just tell me when you want the check.', phonetic: 'grét tchoïs ! djeust tèl mi ouènn you ouann ze tchèk', translation: 'Excellent choix ! Dis-moi quand tu veux l\'addition.' },
  ],
  tour: [
    { reply: 'Oh, excuse me! Sorry to bother you. Do you speak English?', phonetic: 'o, èks-kiouz mi ! so-ri tou bo-zeur you. dou you spik inn-glich ?', translation: 'Oh, excusez-moi ! Désolée de vous déranger. Vous parlez anglais ?' },
    { reply: 'I\'m totally lost. I\'m trying to get to Tokyo Tower. Is it far from here?', phonetic: 'aïm to-ta-li lost. aïm traï-ing tou gèt tou to-kyo ta-wer. iz it far from hir ?', translation: 'Je suis complètement perdue. J\'essaie d\'aller à la tour de Tokyo. C\'est loin d\'ici ?' },
    { reply: 'So I go straight, through the big red gate, and then...? Could you say that again?', phonetic: 'so aï go strét, srou ze big rèd guét, annd zènn ? koud you sé zat a-guènn ?', translation: 'Donc je vais tout droit, je passe la grande porte rouge, et ensuite… ? Vous pouvez répéter ?' },
  ],
  photo: [
    { reply: 'Hi! Mind if I take your picture? That bag is really cool.', phonetic: 'haï ! maïnd if aïték yor pik-tcheur ? zat bag iz ri-li koul', translation: 'Salut ! Ça te dérange si je te prends en photo ? Ta sacoche est vraiment cool.' },
    { reply: 'So where are you from? What brings you to Tokyo?', phonetic: 'so wèr ar you from ? ouat brinngz you tou to-kyo ?', translation: 'Tu viens d\'où ? Qu\'est-ce qui t\'amène à Tokyo ?' },
    { reply: 'Nice! What\'s your favorite thing about your hometown?', phonetic: 'naïs ! ouats yor fé-vo-rit sinng a-baout yor hom-taoun ?', translation: 'Sympa ! Qu\'est-ce que tu préfères dans ta ville ?' },
  ],
  guide: [
    { reply: 'Welcome to Tokyo, Azur! This is Daimon. Look, Tokyo Tower is right at the end of the avenue.', phonetic: 'ouel-keum tou to-kyo, a-zur ! ziss iz daï-monn. louk, to-kyo ta-wer iz raït at zi ènd ov zi a-vè-niou', translation: 'Bienvenue à Tokyo, Azur ! Ici, c\'est Daimon. Regarde, la tour de Tokyo est juste au bout de l\'avenue.' },
    { reply: 'Go and say hi to people. Just start with « Excuse me » and smile, it always works.', phonetic: 'go annd sé haï tou pi-peul. djeust start wiz èks-kiouz mi annd smaïl, it ol-wéz weurks', translation: 'Va dire bonjour aux gens. Commence par « Excuse me » en souriant, ça marche toujours.' },
  ],
};

function offlineLine(city, i, mission) {
  const M = city.english && EN_MISSION_LINES[mission];
  if (M) return M[Math.min(Math.floor(i / 2), M.length - 1)];
  const T = {
    'ar-MA': [
      { reply: 'السلام عليكم! مرحبا بيك فالسوق. شنو بغيتي؟', phonetic: 'salam 3alikoum ! merhba bik f souq. chnou bghiti ?', translation: 'Bonjour ! Bienvenue au souk. Qu\'est-ce que tu veux ?' },
      { reply: 'عندي توابل زوينين بزاف. بغيتي تشم الكمون؟', phonetic: '3endi twabel zwinin bezzaf. bghiti tchemm l-kamoun ?', translation: 'J\'ai de très belles épices. Tu veux sentir le cumin ?' },
      { reply: 'بشحال؟ غير عشرين درهم، ثمن مزيان!', phonetic: 'bchhal ? ghir 3echrin derham, taman mzyan !', translation: 'Combien ? Seulement vingt dirhams, un bon prix !' },
    ],
    'fr-FR': [
      { reply: 'Bonjour ! Bienvenue à Paris. Je peux vous aider ?', phonetic: 'bon-jour ! bien-ve-nu a pa-ri. je peu_vou_zè-dé ?', translation: 'Hello! Welcome to Paris. Can I help you?' },
      { reply: 'Vous voulez un café ou un chocolat chaud ?', phonetic: 'vou vou-lé_un ka-fé ou un cho-co-la cho ?', translation: 'Would you like a coffee or a hot chocolate?' },
      { reply: 'Très bien ! Ça fait trois euros, s\'il vous plaît.', phonetic: 'trè bien ! sa fè trwa_zeu-ro, sil vou plè', translation: 'Very good! That\'s three euros, please.' },
    ],
    'ja-JP': [
      { reply: 'いらっしゃいませ！渋谷へようこそ。', phonetic: 'irasshaimase! Shibuya e yōkoso.', translation: 'Bienvenue ! Bienvenue à Shibuya.' },
      { reply: '何かお探しですか？', phonetic: 'nanika osagashi desu ka?', translation: 'Vous cherchez quelque chose ?' },
      { reply: 'こちらは人気のお菓子ですよ。', phonetic: 'kochira wa ninki no okashi desu yo.', translation: 'Ceci est une friandise très populaire.' },
    ],
    'en': [
      { reply: 'Hi there! Lovely to meet you. Where are you from?', phonetic: 'haï zèr ! lov-li tou mit you. wèr ar you from ?', translation: 'Salut ! Ravi(e) de te rencontrer. Tu viens d\'où ?' },
      { reply: 'Oh, how wonderful! Is it your first time here?', phonetic: 'o, haou wonn-deur-foul ! iz it yor feurst taïm hir ?', translation: 'Oh, c\'est génial ! C\'est ta première fois ici ?' },
    ],
    'de-DE': [
      { reply: 'Grüß Gott! Schön, dich kennenzulernen. Woher kommst du?', phonetic: 'grüss gott ! cheun, dich kè-nenn-tsou-lèr-nenn. vo-hèr kommst dou ?', translation: 'Bonjour ! Ravi de te rencontrer. Tu viens d\'où ?' },
    ],
    'ar-TN': [
      { reply: 'عسلامة! مرحبا بيك في سيدي بوسعيد. شنوة أحوالك؟', phonetic: '3aslema ! marhba bik fi sidi bou sa3id. chnouwa a7walek ?', translation: 'Salut ! Bienvenue à Sidi Bou Saïd. Comment ça va ?' },
    ],
    'ar-DZ': [
      { reply: 'السلام! مرحبا بيك في القصبة. واش راك؟', phonetic: 'salam ! marhba bik fel qasba. wach rak ?', translation: 'Salut ! Bienvenue à la Casbah. Comment tu vas ?' },
    ],
    'fr-SN': [
      { reply: 'Nanga def ? Ça veut dire « comment ça va ? » en wolof. Bienvenue à Sandaga !', phonetic: 'nan-ga dèf ? sa veu dir ko-man sa va an wo-lof', translation: 'How are you? That means « how are you? » in Wolof. Welcome to Sandaga!' },
    ],
  };
  const L = T[city.lang] || T[city.lang.slice(0, 2)] || T['fr-FR'];
  return L[Math.floor(i / 2) % L.length];
}
