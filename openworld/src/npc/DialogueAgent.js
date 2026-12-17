// PNJ et dialogues.
//  - Les PNJ sont de vrais modèles (.glb / .vrm) placés devant de vrais commerces (Places API ou carte
//    libre). Ils font de courts trajets sur le trottoir avec des pauses naturelles (Walk -> Idle).
//  - Joueur à moins de 3 m + bouton Parler : le joueur est figé, le PNJ se tourne vers lui, la caméra
//    passe en plan rapproché JRPG, et la conversation se fait à la voix : micro (Web Speech API) ->
//    Gemini -> réplique affichée (texte, phonétique, traduction) + lue à voix haute.
import * as THREE from 'three';
import { Character } from '../player/Character.js';
import { MANIFEST } from '../assets/assetManifest.js';
import { MISSIONS } from '../config.js';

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
    this.talking = false;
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
    const head = this.talking ? new THREE.Vector3(player.x, player.y + 1.5, player.z) : null;
    this.char.update(dt, { speed: this.speed, walkSpeed: 1.3, runSpeed: 4, talking: this.talking, look: head ? this._lookObj(head) : null });
  }

  _lookObj(p) { (this._lo ??= new THREE.Object3D()).position.copy(p); return this._lo; }

  _turnTo(a, dt, k) {
    let d = a - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * (1 - Math.exp(-k * dt));
  }

  // un petit trajet de 3 à 7 m autour du commerce, seulement si le chemin est libre
  _pickTarget() {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4;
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
export async function spawnNPCs({ city, world, scene, onProgress }) {
  const spots = pickSpots(world, city.npc.length);
  const npcs = [];
  for (let i = 0; i < city.npc.length; i++) {
    const info = { ...city.npc[i] };
    const spot = spots[i];
    info.place = spot.place;
    const char = await Character.load({
      urls: MANIFEST.npc.pattern(info.model),
      fallbackUrl: MANIFEST.npc.fallback[info.fallback],
      animBase: 'animations/', prefix: MANIFEST.npc.animPrefix, height: 1.68, clone: true,
    });
    scene.add(char.root);
    npcs.push(new NPC(char, info, spot.pos, world));
    onProgress && onProgress((i + 1) / city.npc.length);
  }
  return npcs;
}

function pickSpots(world, n) {
  const sp = world.spawn;
  const out = [];
  const places = [...(world.places || [])]
    .map((p) => ({ ...p, d: Math.hypot(p.x - sp.x, p.z - sp.z) }))
    .filter((p) => p.d > 4 && p.d < 70)
    .sort((a, b) => a.d - b.d);
  for (const p of places) {
    if (out.length >= n) break;
    if (out.some((o) => o.pos.distanceTo(new THREE.Vector3(p.x, o.pos.y, p.z)) < 6)) continue;
    const pos = world.walkable ? world.walkable(p.x, p.z, 6) : groundPoint(world, p.x, p.z);
    if (pos) out.push({ pos, place: p });
  }
  // pas assez de commerces trouvés : autour du point de départ
  for (let k = 0; out.length < n && k < 40; k++) {
    const a = k * 2.4, r = 6 + k * 0.8;
    const x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r;
    const pos = world.walkable ? world.walkable(x, z, 4) : groundPoint(world, x, z);
    if (pos && !out.some((o) => o.pos.distanceTo(pos) < 5)) out.push({ pos, place: null });
  }
  while (out.length < n) out.push({ pos: sp.clone().add(new THREE.Vector3(3 * out.length, 0, 3)), place: null });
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
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.SR = SR || null;
    ui.mic.addEventListener('click', () => this.listen());
    ui.close.addEventListener('click', () => this.end());
    ui.slow.addEventListener('click', () => { if (this.last && this.active) this.speak(this.last.reply, this.active, 0.62); });
    ui.repeat.addEventListener('click', () => { if (this.last && this.active) this.speak(this.last.reply, this.active); });
    ui.translate.addEventListener('click', () => ui.toggleTranslation());
    ui.send.addEventListener('submit', (e) => { e.preventDefault(); const v = ui.text.value.trim(); if (v) { ui.text.value = ''; this.say(v); } });
  }

  async start(npc, city) {
    if (this.active) return;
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
    await this.turn(null); // le PNJ salue en premier
  }

  end() {
    if (!this.active) return;
    try { this.rec && this.rec.abort(); } catch (_) {}
    speechSynthesis.cancel();
    this.active.talking = false; this.active.char.speaking = false;
    this.active = null;
    this.loco.frozen = false; this.loco.override = null;
    this.ui.closePanel();
    this.onDuck(false);
  }

  listen() {
    if (!this.active) return;
    if (!this.SR) { this.ui.status('Micro vocal non disponible ici : écris ta réponse.'); this.ui.text.focus(); return; }
    speechSynthesis.cancel(); this.active.char.speaking = false;
    const rec = (this.rec = new this.SR());
    rec.lang = this.city.lang; rec.interimResults = true; rec.maxAlternatives = 1;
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
    const place = npc.info.place && npc.info.place.name ? ` Tu travailles à « ${npc.info.place.name} »${npc.info.place.type ? ' (' + npc.info.place.type + ')' : ''}, un vrai lieu de ce quartier.` : '';
    const level = this.getLevel();
    const mission = MISSIONS[npc.info.mission] || MISSIONS.presenter;
    const known = loadNotebook().words.filter((w) => w.lang === city.lang).slice(-20).map((w) => w.word).join(', ');
    return `Tu es ${npc.info.name}, ${npc.info.role}, dans le quartier ${city.label} (vraie ville).${place}
Un jeune voyageur (le joueur) apprend la langue locale en se promenant. Son niveau : ${level} (CECRL). Parle UNIQUEMENT en ${city.langName}, de façon naturelle, chaleureuse et vivante, comme dans la vraie vie, adaptée à son niveau (A1 : mots très simples, phrases de 5 à 8 mots ; C2 : langue riche et idiomatique). 1 à 2 phrases, puis une question pour le faire parler.
Mission du joueur avec toi : ${mission}. Guide la conversation vers cette mission sans la dire. S'il fait des fautes, reformule correctement sa phrase dans ta réponse sans faire de cours.${known ? ' Mots déjà appris (réutilise-les) : ' + known + '.' : ''}
Réponds en JSON :
"reply" = ta réplique en ${city.langName}${city.lang === 'ar-MA' ? ' écrite en arabe' : city.lang === 'ja-JP' ? ' en japonais (kana/kanji)' : ''} ;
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
      out = offlineLine(city, this.history.length);
      this.ui.status('Ajoute ta clé Gemini (⚙️) pour une vraie conversation.');
    } else {
      this.ui.thinking(true);
      try { out = await this.ask(key, npc, city); }
      catch (e) { out = offlineLine(city, this.history.length); this.ui.status('Gemini : ' + e.message); }
      this.ui.thinking(false);
    }
    if (this.active !== npc) return;
    this.history.push({ role: 'model', parts: [{ text: out.reply }] });
    this.last = out;
    this.ui.npcLine(out);
    this.speak(out.reply, npc);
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
    saveNotebook(nb);
    if (added) this.ui.words(out.new_words.filter((w) => w && w.word));
    if (newly) { this.ui.missionDone(); this.onMission(npc); }
  }

  async ask(key, npc, city) {
    const contents = this.history.length ? this.history : [{ role: 'user', parts: [{ text: '(Le joueur s\'approche et te regarde. Salue-le.)' }] }];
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

  speak(text, npc, rate = 0.95) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const lang = this.city.lang;
    u.lang = lang;
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) || null;
    u.rate = rate;
    u.onstart = () => { npc.char.speaking = true; };
    u.onend = u.onerror = () => { npc.char.speaking = false; };
    npc.char.speaking = true;
    speechSynthesis.speak(u);
  }
}

// carnet de vocabulaire et missions réussies, gardés sur le téléphone
const NB = 'sz3d-ow-notebook';
export function loadNotebook() {
  try { const n = JSON.parse(localStorage.getItem(NB) || '{}'); return { words: n.words || [], done: n.done || {} }; } catch (_) { return { words: [], done: {} }; }
}
function saveNotebook(n) { try { localStorage.setItem(NB, JSON.stringify(n)); } catch (_) {} }
function missionKey(npc, city) { return city.label + '|' + npc.info.name + '|' + npc.info.mission; }

// sans clé Gemini : quelques répliques écrites pour que le jeu reste jouable
function offlineLine(city, i) {
  const L = {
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
  }[city.lang];
  return L[Math.floor(i / 2) % L.length];
}
