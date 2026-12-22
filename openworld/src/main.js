// Shérazade 3D Open-World — boucle principale et sélecteur de ville.
import * as THREE from 'three';
import { CITIES, LEVELS, HERO_PAPER, loadKeys, saveKeys, MOBILE } from './config.js';
import { MANIFEST, diagnose } from './assets/assetManifest.js';
import { StreetLife } from './world/StreetLife.js';
import { PaintedWorld } from './world/PaintedWorld.js';
import { GoogleMaps3D } from './world/GoogleMaps3D.js';
import { OpenMap } from './world/OpenMap.js';
import { Landmarks } from './world/Landmarks.js';
import { TokyoDress } from './world/TokyoDress.js';
import { AnimePipeline, makeLights, makeSky } from './shaders/AnimePipeline.js';
import { Character } from './player/Character.js';
import { PaperCharacter } from './player/PaperCharacter.js';
import { PuppetCharacter } from './player/PuppetCharacter.js';
import { setEndpointForTests } from '../../src/live.js';
// tests automatiques : faux serveur Gemini Live (?mockws=ws://…)
{ const q = new URLSearchParams(location.search); if (q.get('mockws')) setEndpointForTests(q.get('mockws'), q.get('mockapi')); }
import { firstOf } from './assets/assetManifest.js';
import { Locomotion } from './player/Locomotion.js';
import { spawnNPCs, nearestNPC, DialogueAgent, loadNotebook } from './npc/DialogueAgent.js';
import { Input, Minimap } from './ui/Hud.js';

const $ = (s) => document.querySelector(s);
const view = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 4000);
const pipeline = new AnimePipeline(renderer, null, camera, { mobile: MOBILE });
const input = new Input($('#hud'));
const minimap = new Minimap($('#minimap'));

const ui = makeDialogueUI();
const G = { scene: null, world: null, hero: null, loco: null, npcs: [], lights: null, sky: null, city: null, cityId: null, near: null, loading: false };
const dialogue = new DialogueAgent({
  ui, loco: null,
  getKey: () => loadKeys().gemini,
  getLevel: () => loadKeys().level,
  onDuck: (on) => ambience.duck(on),
  onMission: (npc) => toast('✨ Mission réussie avec ' + npc.info.name + ' !'),
});

// fond sonore de la ville (les ambiances de l'appli Shérazade 3D), baissé pendant les dialogues
const ambience = {
  el: new Audio(), vol: 0.35,
  play(id) { const src = MANIFEST.sounds[id]; if (!src) return; this.el.src = src; this.el.loop = true; this.el.volume = this.vol; this.el.play().catch(() => { this.pending = true; }); },
  duck(on) { this.el.volume = on ? this.vol * 0.2 : this.vol; },
};
addEventListener('pointerdown', () => { if (ambience.pending) { ambience.pending = false; ambience.el.play().catch(() => {}); } });

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); pipeline.setSize(innerWidth, innerHeight);
  if (G.world && G.world.fit) G.world.fit();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ---------------- chargement d'une ville ----------------
async function loadCity(id) {
  if (G.loading) return;
  G.loading = true;
  dialogue.end();
  const city = CITIES[id];
  showLoading(true, 'Arrivée à ' + city.label + '…', 0);
  // nettoie la ville précédente
  if (G.world) G.world.dispose();
  if (G.hero) G.hero.dispose();
  for (const n of G.npcs) n.char.dispose();
  if (G.life) G.life.dispose();
  G.npcs = []; G.life = null; G.loco = null;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(city.fog, city.fogNear || 90, city.fogFar || 900);
  G.scene = scene; G.city = city; G.cityId = id;
  pipeline.composer.setMainScene(scene);
  G.lights = makeLights(scene, city);
  G.sky = makeSky(scene, city);

  // 1. la carte : Google 3D si une clé est réglée, sinon (ou en cas de refus) la carte libre
  const keys = loadKeys();
  let world = null;
  if (keys.useGoogle && keys.gmaps && !city.painted) {
    try {
      showLoading(true, 'Google Maps 3D…', 0.05);
      world = new GoogleMaps3D({ key: keys.gmaps, city, renderer, camera, mobile: MOBILE });
      scene.add(world.group);
      camera.position.set(0, 40, 60); camera.lookAt(0, 0, 0);
      await world.start((p) => showLoading(true, 'Google Maps 3D…', 0.05 + p * 0.45));
    } catch (e) {
      console.warn(e);
      toast(e.message + ' — carte libre utilisée.');
      if (world) world.dispose();
      world = null;
    }
  }
  if (city.painted) {
    // décor peint : l'illustration en fond, caméra fixe calée sur sa perspective, pas de ciel ni de brume
    world = new PaintedWorld({ city, renderer, camera });
    scene.add(world.group);
    await world.start((p) => showLoading(true, 'Le décor…', p * 0.5));
    scene.background = world.tex; scene.fog = null;
    if (G.sky) G.sky.visible = false;
  } else if (!world) {
    world = new OpenMap({ city });
    scene.add(world.group);
    await world.start((p) => showLoading(true, 'Carte du quartier…', p * 0.5));
  }
  // repères célèbres à leur vraie place (tour de Tokyo, porte du Daimon…) sur la carte libre
  if (city.landmarks) try { new Landmarks({ city, world }).start(); } catch (e) { console.warn('repères', e); }
  // rue de Tokyo comme sur l'illustration : fils électriques, enseignes en japonais, passerelle, flaques, barrières
  if (city.tokyoStreet) try { G.dress = new TokyoDress({ city, world }).start(); } catch (e) { console.warn('habillage Tokyo', e); }
  G.world = world;
  pipeline.setStyle(world.kind, city.look || id);
  showAttribution(world);
  minimap.setWorld(world, city);

  // 2. le héros
  showLoading(true, 'Ton voyageur…', 0.55);
  // ton hero.glb/.vrm s'il existe ; sinon le voyageur en 3D animé (ou dessiné, au choix dans ⚙️)
  let hero = null;
  const ownHero = await firstOf(MANIFEST.hero.files);
  // décor peint : le héros est celui de ton illustration, découpé et animé (pas un modèle 3D)
  if (!ownHero && city.painted) {
    try { hero = await PuppetCharacter.load(); } catch (e) { console.warn('héros peint', e); }
  }
  if (!hero && !ownHero && keys.hero === 'dessin') {
    try { hero = await PaperCharacter.load(HERO_PAPER); hero.setTint(city.tint || 0xffffff); } catch (e) { console.warn('voyageur', e); }
  }
  if (!hero) hero = await Character.load({ urls: MANIFEST.hero.files, fallbackUrl: MANIFEST.hero.fallback, animBase: 'animations/', height: HERO_PAPER.height, look: HERO_PAPER.id, fitHeight: true });
  scene.add(hero.root);
  G.hero = hero;
  const loco = new Locomotion({ character: hero, camera, input, world });
  loco.place(world.spawn);
  G.loco = loco; dialogue.loco = loco;

  // 3. les habitants, devant les vrais commerces
  G.npcs = await spawnNPCs({ city, world, scene, style: city.painted ? 'dessin' : keys.hero, onProgress: (p) => showLoading(true, 'Les habitants…', 0.65 + p * 0.3) });
  // 4. décors et circulation (seulement avec de vrais modèles de public/props/)
  if (!city.painted) {
    G.life = new StreetLife({ scene, world, city, cityId: id });
    try { await G.life.start(G.npcs); } catch (e) { console.warn('vie de rue', e); }
  }
  ambience.play(city.ambience || (city.painted ? 'tokyo' : id));
  if (world.spawnYaw !== undefined) loco.yaw = world.spawnYaw;
  if (city.spawnPitch !== undefined) loco.pitch = city.spawnPitch; // regard levé (Daimon : la tour au bout de l'avenue)
  else if (G.npcs[0]) { const n = G.npcs[0].pos; loco.yaw = Math.atan2(-(n.x - loco.pos.x), -(n.z - loco.pos.z)); }
  $('#modeTag').textContent = world.kind === 'google' ? 'Google 3D' : 'Carte libre';
  $('#mapWrap').style.display = $('#modeTag').style.display = world.kind === 'painted' ? 'none' : ''; // décor peint : une seule rue, pas de carte
  if (world.fixedCamera) loco.facing = Math.PI; // de dos, il regarde vers le fond de la peinture
  showLoading(false);
  G.loading = false;
}

// ---------------- boucle ----------------
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (!G.loco || G.loading) { if (G.world && G.world.kind === 'google') G.world.update(); if (G.scene) pipeline.render(dt); return; }
  G.loco.update(dt);
  const p = G.loco.pos;
  for (const n of G.npcs) n.update(dt, p);
  if (G.life) G.life.update(dt, p);
  G.world.update();
  G.lights.follow(p);
  G.sky.position.copy(camera.position);
  // bouton Parler : visible seulement quand un habitant est à moins de 3 m
  const near = dialogue.active ? null : nearestNPC(G.npcs, p);
  if (near !== G.near) {
    G.near = near;
    input.talkBtn.classList.toggle('show', !!near);
    $('#talkName').textContent = near ? near.info.name : '';
  }
  if (input.consume('talkPressed') && near) dialogue.start(near, G.city);
  minimap.draw(p, G.loco.yaw, G.npcs, near);
  if (G.world.kind === 'google' && (frame.n = (frame.n || 0) + 1) % 60 === 0) showAttribution(G.world);
  pipeline.render(dt);
}
requestAnimationFrame(frame);

// ---------------- interface ----------------
function showLoading(on, text = '', p = 0) {
  $('#loading').classList.toggle('show', on);
  if (text) $('#loadText').textContent = text;
  $('#loadBar').style.width = Math.round(p * 100) + '%';
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 5000);
}
function showAttribution(world) {
  const a = world.attribution();
  $('#gLogo').style.display = a.logo ? '' : 'none';
  if (a.logo) $('#gLogo').src = a.logo;
  $('#attr').textContent = a.text;
}

// sélecteur de ville
const sel = $('#city');
for (const [id, c] of Object.entries(CITIES)) sel.add(new Option((c.flag ? c.flag + ' ' : '') + c.label, id));
sel.addEventListener('change', () => { loadCity(sel.value); sel.blur(); });

// réglages (clés)
$('#gear').addEventListener('click', () => {
  const k = loadKeys();
  $('#kGemini').value = k.gemini; $('#kMaps').value = k.gmaps; $('#kUseG').checked = k.useGoogle || (!!k.gmaps && k.useGoogle !== false);
  $('#kLevel').value = k.level; $('#kHero').value = k.hero;
  $('#settings').showModal();
});
$('#settingsForm').addEventListener('submit', (e) => {
  if (e.submitter && e.submitter.value === 'cancel') return;
  const before = loadKeys();
  saveKeys({ gemini: $('#kGemini').value.trim(), gmaps: $('#kMaps').value.trim(), useGoogle: $('#kUseG').checked, level: $('#kLevel').value, hero: $('#kHero').value });
  const after = loadKeys();
  if (before.gmaps !== after.gmaps || before.useGoogle !== after.useGoogle || before.hero !== after.hero) loadCity(G.cityId);
});

for (const l of LEVELS) $('#kLevel').add(new Option(l, l));

// carnet de vocabulaire
$('#openNotebook').addEventListener('click', () => {
  const nb = loadNotebook();
  const list = $('#nbList'); list.innerHTML = '';
  if (!nb.words.length) list.innerHTML = '<p class="muted">Pas encore de mots : parle avec les habitants !</p>';
  for (const w of [...nb.words].reverse()) {
    const li = document.createElement('div'); li.className = 'nbRow';
    li.innerHTML = '<b></b><i></i><span></span><small></small>';
    li.children[0].textContent = w.word; li.children[1].textContent = w.phonetic; li.children[2].textContent = w.meaning; li.children[3].textContent = w.city + ' · ' + w.who;
    list.appendChild(li);
  }
  if (nb.fixes.length) {
    const h = document.createElement('h4'); h.textContent = 'Corrections'; list.appendChild(h);
    for (const f of nb.fixes.slice(-40).reverse()) {
      const li = document.createElement('div'); li.className = 'nbRow';
      li.innerHTML = '<b></b><i></i><small></small>';
      li.children[0].textContent = f.correct; li.children[1].textContent = f.said ? 'au lieu de : ' + f.said : ''; li.children[2].textContent = (f.tip ? f.tip + ' · ' : '') + f.city + ' · ' + f.who;
      list.appendChild(li);
    }
  }
  $('#nbMissions').textContent = Object.keys(nb.done).length + ' mission(s) réussie(s)';
  $('#settings').close(); $('#notebook').showModal();
});

// écran de diagnostic des fichiers (ce qui est là, ce qui manque, ce qui le remplace)
async function showDiagnostic() {
  const box = $('#diagList'); box.innerHTML = '<p class="muted">Vérification…</p>';
  $('#settings').close(); $('#diag').showModal();
  const rows = await diagnose(CITIES);
  box.innerHTML = '';
  let group = '';
  for (const r of rows) {
    if (r.group !== group) { group = r.group; const h = document.createElement('h4'); h.textContent = group; box.appendChild(h); }
    const d = document.createElement('div'); d.className = 'dRow ' + (r.ok ? 'ok' : 'miss');
    d.innerHTML = '<span></span><code></code><small></small>';
    d.children[0].textContent = r.ok ? '✅' : '⚠️'; d.children[1].textContent = r.name; d.children[2].textContent = r.note;
    box.appendChild(d);
  }
  if (G.hero) {
    const d = document.createElement('p'); d.className = 'muted';
    d.textContent = 'Héros chargé : ' + G.hero.source + ' · animations : ' + (Object.entries(G.hero.animSources).map(([k, v]) => k + ' ← ' + v).join(', ') || 'procédurales') + (G.hero.clipMode ? ` · vitesses mesurées marche ${G.hero.clipSpeed.walk.toFixed(2)} m/s, course ${G.hero.clipSpeed.run.toFixed(2)} m/s` : '');
    box.appendChild(d);
  }
}
$('#openDiag').addEventListener('click', showDiagnostic);
if (location.search.includes('diag')) setTimeout(showDiagnostic, 500);

function makeDialogueUI() {
  const box = $('#dialog');
  const api = {
    mic: $('#micBtn'), close: $('#closeDlg'), send: $('#dlgForm'), text: $('#dlgText'),
    slow: $('#slowBtn'), repeat: $('#repeatBtn'), translate: $('#trBtn'), retry: $('#retryBtn'),
    toggleTranslation() { return box.classList.toggle('showTr'); },
    translationOpen() { return box.classList.contains('showTr'); },
    lineIs(t) { return $('#dlgLine').textContent === t; },
    // voix Gemini, ou conversation par écrit (avec un bouton pour réessayer la voix)
    voiceMode(on, canRetry = true) { api.slow.hidden = api.repeat.hidden = !on; api.retry.hidden = on || !canRetry; },
    fix(f) {
      const w = $('#dlgWords'); w.textContent = '✏️ ' + (f.said ? f.said + ' → ' : '') + f.correct + (f.tip ? ' (' + f.tip + ')' : '');
      w.classList.add('show'); clearTimeout(w.t); w.t = setTimeout(() => w.classList.remove('show'), 8000);
    },
    words(list) {
      const w = $('#dlgWords'); w.textContent = '📒 ' + list.map((x) => x.word + (x.meaning ? ' = ' + x.meaning : '')).join(' · ');
      w.classList.add('show'); clearTimeout(w.t); w.t = setTimeout(() => w.classList.remove('show'), 6000);
    },
    missionDone() { $('#dlgMission').classList.add('done'); $('#dlgMission').textContent = '✅ Mission réussie !'; },
    open(info, city, mission, done) {
      box.classList.add('show'); $('#hud').classList.add('talking');
      $('#dlgName').textContent = info.name;
      const face = $('#dlgFace');
      face.style.display = info.paper ? '' : 'none';
      face.onerror = () => { face.style.display = 'none'; }; // pas encore de planche dessinée pour ce personnage
      if (info.paper) face.src = 'characters/' + info.paper + '-face.webp';
      $('#dlgRole').textContent = info.role + (info.place && info.place.name ? ' · ' + info.place.name : '');
      $('#dlgLine').textContent = '…'; $('#dlgPhon').textContent = ''; $('#dlgTr').textContent = '';
      $('#dlgYou').textContent = ''; $('#dlgStatus').textContent = '';
      api.text.placeholder = 'Réponds en ' + city.langName + '…';
      $('#dlgMission').classList.toggle('done', !!done);
      $('#dlgMission').textContent = (done ? '✅ ' : '🎯 Mission : ') + (mission || '');
      $('#dlgWords').classList.remove('show');
      box.classList.remove('showTr'); api.voiceMode(true);
    },
    closePanel() { box.classList.remove('show'); $('#hud').classList.remove('talking'); },
    npcLine(o) { $('#dlgLine').textContent = o.reply; $('#dlgPhon').textContent = o.phonetic; $('#dlgTr').textContent = o.translation; },
    you(t, interim) { $('#dlgYou').textContent = t ? 'Toi : ' + t : ''; $('#dlgYou').classList.toggle('interim', !!interim); },
    status(t) { $('#dlgStatus').textContent = t; },
    thinking(on) { box.classList.toggle('thinking', on); },
    listening(on) { api.mic.classList.toggle('on', on); if (on) api.status(''); },
  };
  return api;
}

// première ville : celle de l'adresse (#tokyo, #paris…) ou Marrakech
const start = (location.hash.slice(1) in CITIES) ? location.hash.slice(1) : 'marrakech';
sel.value = start;
loadCity(start).catch((e) => { console.error(e); showLoading(true, 'Erreur : ' + e.message, 0); });

// pour les tests automatiques
window.__dialogue = dialogue; window.__game = G; window.__pipe = pipeline;
