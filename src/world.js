// Open world "Balade": a third-person walk in a real street (OpenStreetMap), drawn like a Japanese anime
// (flat cel shading + ink outlines), with three characters to meet, stalls, café terraces, passers-by and cars.
// Near a character a "Parler" button appears: it freezes the walk, frames a close-up, and hands over to
// the live voice call (main.js).
import * as THREE from 'three';
import { PORTRAIT_FRAG } from './stage.js';
import { PORTRAITS, CUTOUTS, PortraitAnim, PORTRAIT_SIZE } from './portraits.js';
import { loadAvatar } from './avatar.js';
import { CHARACTERS } from './characters.js';
import { fetchOSM, proceduralCity, buildGrid, findSpawn, placeNPCs, seedOf, projector, DATA_R, WALK_R, setRadii } from './citymap.js';
import { geoToCity, buildGeoGrid, geoSpawn, geoPlaceNPCs, checkWalk, GEO_LIMIT, GEO_WALK } from './geo.js';
import { idbGet, idbSet } from './store.js';
import { applyCostume } from './costume.js';
import { StreetLife } from './streetlife.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const angDamp = (cur, target, k, dt) => { let d = ((target - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return cur + d * (1 - Math.exp(-k * dt)); };
const MAP_V = 3; // bump to load the maps again

export const TRIGGER_R = 3.2;
export const PLAYER_R = 0.32;  // capsule radius (m)
const STEP = 1 / 60;          // fixed physics step (s)   // walking this close to a character starts the conversation

function mergeGeos(list) {
  const pos = [], nor = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

// ---------- anime look ----------
function toonRamp() {
  // 3 flat tones, like cel animation
  const t = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

// window / wall pattern drawn once per style; tinted by each building's colour
function facadeTexture(style, trim) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  const glass = '#3b4e66', frame = trim || '#f4f1ea';
  if (style === 'brick') {
    g.fillStyle = '#e9e0d8';
    for (let y = 0; y < 128; y += 8) { g.fillRect(0, y, 128, 1); for (let x = (y / 8) % 2 ? 0 : 8; x < 128; x += 16) g.fillRect(x, y, 1, 8); }
    g.fillStyle = '#f7f5f0'; g.fillRect(36, 22, 56, 82);
    g.fillStyle = glass; g.fillRect(42, 28, 44, 34); g.fillRect(42, 66, 44, 32);
    g.fillStyle = '#f7f5f0'; g.fillRect(62, 28, 4, 70);
  } else if (style === 'arch') {
    // small arched windows / doors with coloured shutters
    g.fillStyle = trim || '#2266b8';
    g.beginPath(); g.moveTo(40, 104); g.lineTo(40, 52); g.arc(64, 52, 24, Math.PI, 0); g.lineTo(88, 104); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(63, 40, 2, 64);
    for (let y = 56; y < 104; y += 7) g.fillRect(42, y, 44, 1.5);
  } else if (style === 'jp') {
    // dark wood with paper lattice (shoji) and a low eave line
    g.fillStyle = '#e9e2cf'; g.fillRect(14, 30, 100, 70);
    g.fillStyle = '#2b1d14';
    for (let x = 14; x <= 114; x += 20) g.fillRect(x - 1, 30, 3, 70);
    for (let y = 30; y <= 100; y += 14) g.fillRect(14, y - 1, 100, 2);
    g.fillRect(0, 10, 128, 6);
  } else if (style === 'cn') {
    g.fillStyle = '#d8b25a'; g.fillRect(0, 8, 128, 6);
    g.fillStyle = '#f3e3c0'; g.fillRect(30, 30, 68, 66);
    g.strokeStyle = '#5a1a14'; g.lineWidth = 3;
    for (let k = 0; k < 4; k++) { g.strokeRect(34 + k * 4, 34 + k * 4, 60 - k * 8, 58 - k * 8); }
  } else {
    // tall European windows with shutters and a ledge
    g.fillStyle = trim || '#7a8a6a';
    g.fillRect(28, 20, 12, 84); g.fillRect(88, 20, 12, 84);
    g.fillStyle = frame; g.fillRect(40, 20, 48, 84);
    g.fillStyle = glass; g.fillRect(44, 24, 40, 76);
    g.fillStyle = frame; g.fillRect(62, 24, 4, 76); g.fillRect(44, 58, 40, 3);
    g.fillStyle = '#d9d2c4'; g.fillRect(24, 104, 80, 6);
  }
  // a little light on the glass (anime highlight)
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(46, 30); g.lineTo(58, 30); g.lineTo(46, 46); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

function groundTexture(base) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  // flagstones, drawn like a background painting: flat stones and thin joints
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 ? 24 : 0;
    for (let x = -off; x < 256; x += 48) {
      const v = 236 + Math.floor(r() * 18);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1.5, y + 1.5, 45, 29);
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.10)';
  for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 1.5);
  void base;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(140, 140);
  return t;
}

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG = `
varying vec3 vDir; uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform float time;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(hor, top, pow(h, 0.55));
  // anime sun: a clean disc and a soft halo
  float sd = dot(d, normalize(sunDir));
  col += vec3(1.0, 0.95, 0.85) * smoothstep(0.9975, 0.9985, sd) * 0.8 + vec3(1.0, 0.9, 0.75) * pow(max(sd, 0.0), 40.0) * 0.25;
  // flat cel clouds with a shaded underside
  if (d.y > 0.02) {
    vec2 uv = d.xz / (d.y + 0.12) * 1.6 + vec2(time * 0.008, 0.0);
    float n = fbm(uv);
    float c = smoothstep(0.56, 0.6, n);
    float shade = smoothstep(0.6, 0.7, fbm(uv + vec2(0.06, 0.09)));
    vec3 cc = mix(vec3(0.86, 0.9, 1.0), vec3(1.0), shade);
    col = mix(col, cc, c * smoothstep(0.02, 0.2, d.y));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// post pass: ink outlines where the depth jumps (silhouettes and building edges) + a light anime grade
const POST_FRAG = `
varying vec2 vUv; uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 texel; uniform float cnear; uniform float cfar; uniform float px; uniform vec3 ink; uniform float poster;
float inv(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = d * 2.0 - 1.0; float lin = (2.0 * cnear * cfar) / (cfar + cnear - z * (cfar - cnear)); return 1.0 / lin; }
void main(){
  vec4 c = texture2D(tColor, vUv);
  vec2 o = texel * px;
  float w0 = inv(vUv);
  float w1 = inv(vUv + vec2(o.x, 0.0)), w2 = inv(vUv - vec2(o.x, 0.0)), w3 = inv(vUv + vec2(0.0, o.y)), w4 = inv(vUv - vec2(0.0, o.y));
  // a flat surface has a linear 1/z: only real edges are left by this second difference
  float lap = abs(w1 + w2 - 2.0 * w0) + abs(w3 + w4 - 2.0 * w0);
  float sil = max(max(abs(w1 - w0), abs(w2 - w0)), max(abs(w3 - w0), abs(w4 - w0)));
  float e = max(lap, sil * 0.5) / max(w0, 1e-4);
  float dist = 1.0 / max(w0, 1e-4);
  float edge = smoothstep(0.035, 0.09, e) * (1.0 - smoothstep(70.0, 150.0, dist));
  vec3 col = c.rgb;
  if (poster > 0.5) {
    // photos (Google 3D) turned into anime colours: a few flat bands of light, richer hues
    vec3 s = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    float L = dot(s, vec3(0.299, 0.587, 0.114));
    float Lq = floor(L * 5.0 + 0.5) / 5.0;
    Lq = mix(L, Lq, 0.7) * 1.06 + 0.03;
    s = clamp(s / max(L, 1e-3) * Lq, 0.0, 1.0);
    s = mix(vec3(dot(s, vec3(0.299, 0.587, 0.114))), s, 1.3);
    col = pow(clamp(s, 0.0, 1.0), vec3(2.2));
  }
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.12);
  col = mix(col, ink, edge * 0.92);
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * 0.35;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// a picture character standing in the street (same living-picture shader as on the projector)
const BB_VERT = `varying vec2 vUv; varying float vWorldY; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorldY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
// the street is drawn in linear light: the picture's own colours are converted at the end
const NPC_FRAG = PORTRAIT_FRAG.replace('void main(){', 'void portraitMain(){') + `
void main(){ portraitMain(); float a = max(gl_FragColor.a, 1e-4); gl_FragColor.rgb = pow(clamp(gl_FragColor.rgb / a, 0.0, 1.0), vec3(2.2)) * a; }`;

function npcMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: BB_VERT, fragmentShader: NPC_FRAG, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      tImg: { value: null }, imgSize: { value: new THREE.Vector2(...PORTRAIT_SIZE) }, aspect: { value: 1 }, view: { value: new THREE.Vector3() }, time: { value: 0 },
      eyeL: { value: new THREE.Vector4() }, eyeR: { value: new THREE.Vector4() }, skinL: { value: new THREE.Color() }, skinR: { value: new THREE.Color() }, lash: { value: new THREE.Color() },
      mouth: { value: new THREE.Vector4() }, mskin: { value: new THREE.Color() }, om: { value: 0 }, blink: { value: 0 }, open: { value: 0 }, wide: { value: 0 }, talk: { value: 0 }, shape: { value: 0 },
      headOff: { value: new THREE.Vector2() }, headC: { value: new THREE.Vector2() }, headR: { value: 100 }, breath: { value: 0 }, feetY: { value: 2000 },
      sat: { value: 1.05 }, contrast: { value: 1.02 }, bright: { value: 1 }, glow: { value: 0 }, tint: { value: new THREE.Color('#4cc9ff') },
      glitch: { value: 0 }, flick: { value: 1 }, px: { value: new THREE.Vector2() }, bb: { value: 1 }, texRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      garOn: { value: 0 }, garHSV: { value: new THREE.Vector3() }, hairOn: { value: 0 }, hairCol: { value: new THREE.Color() }, hairLum: { value: 0.4 }, tHair: { value: null }, hairRect: { value: new THREE.Vector4(0, 0, 1, 1) }, hasHair: { value: 0 }, chinY: { value: 0 }, tMask: { value: null }, maskRect: { value: new THREE.Vector4(0, 0, 1, 1) }, hasMask: { value: 0 },
      clipY: { value: -100 }, ink: { value: 1 },
    },
  });
}

function labelSprite(text, star) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.font = '600 60px system-ui, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 120);
  const x = (512 - w) / 2;
  g.fillStyle = star ? '#ffcf4a' : '#ffffff';
  g.strokeStyle = '#1a1a2e'; g.lineWidth = 8;
  g.beginPath(); g.roundRect(x, 12, w, 96, 48); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(236, 106); g.lineTo(256, 146); g.lineTo(276, 106); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = star ? '#ffcf4a' : '#ffffff'; g.fillRect(240, 100, 32, 10);
  g.fillStyle = '#1a1a2e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText((star ? '★ ' : '💬 ') + text, 256, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // same size on screen at any distance, so you can read who is who from afar
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, sizeAttenuation: false }));
  s.scale.set(0.16, 0.05, 1);
  s.renderOrder = 10;
  return s;
}

// ---------- the world ----------
export class World {
  constructor(stage, hooks = {}) {
    this.stage = stage;
    this.renderer = stage.renderer;
    this.hooks = hooks;
    this.active = false;
    this.mode = 'walk'; // walk | talk
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
    this.ramp = toonRamp();
    this.keys = new Set();
    this.joy = { x: 0, y: 0, on: false };
    // camera: 3.3 m behind, pivot at chest height, its own yaw (the body does not drag it around)
    this.cam = { yaw: Math.PI, pitch: 0.26, dist: 3.3, yawG: Math.PI, pitchG: 0.26, distG: 3.3, dragAt: -9 };
    this.acc = 0; // fixed-step accumulator (1/60 s)
    this.player = { pos: new THREE.Vector3(), heading: 0, speed: 0, frozen: false };
    this.time = 0;
    this.npcs = [];
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.Camera();
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: POST_FRAG,
      uniforms: { tColor: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() }, cnear: { value: 0.1 }, cfar: { value: 600 }, px: { value: 1 }, ink: { value: new THREE.Color('#1b1626') }, poster: { value: 0 } },
      depthTest: false, depthWrite: false,
    });
    const q = new THREE.Mesh(stage.tri, this.postMat); q.frustumCulled = false;
    this.postScene.add(q);
    this.tmp = new THREE.Vector3();
    this.bindKeys();
  }

  get talking() { return this.mode === 'talk'; }

  // ---------- building the street ----------
  async enter(world, opts = {}) {
    this.def = world;
    this.opts = opts;
    const prog = this.hooks.progress || (() => {});
    prog(0.05, 'Je charge la carte de ' + world.label + '…');
    this.active = false; // no frame drawn while the next place is being built (city to city switch)
    this.dispose();
    this.scene = new THREE.Scene();
    const L = world.look;
    const sky = [new THREE.Color(L.sky[0]), new THREE.Color(L.sky[1])];
    this.scene.fog = new THREE.Fog(sky[1].clone().lerp(sky[0], 0.15), 55, 175);
    this.scene.background = null;

    // light: warm sun + sky fill (toon materials turn it into flat tones)
    const sun = new THREE.DirectionalLight(new THREE.Color(L.sun || '#fff2dd'), 2.6);
    this.sunDir = new THREE.Vector3(0.55, 0.75, 0.35).normalize();
    sun.position.copy(this.sunDir).multiplyScalar(50);
    this.scene.add(sun, sun.target);
    this.scene.add(new THREE.HemisphereLight(sky[0].clone().lerp(new THREE.Color('#ffffff'), 0.5), new THREE.Color(L.ground).multiplyScalar(0.6), 1.15));

    // sky dome
    this.skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: sky[0] }, hor: { value: sky[1] }, sunDir: { value: this.sunDir }, time: { value: 0 } } });
    const skyM = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), this.skyMat);
    skyM.frustumCulled = false; skyM.renderOrder = -10;
    this.scene.add(skyM);

    // map: the real open data bundled with the app (geographic mode), else cached / live OpenStreetMap,
    // else a generated town
    let city = null;
    this.geoCheck = null;
    setRadii(150, 95);
    if (!world.custom && opts.geo !== false) {
      prog(0.15, 'J’ouvre le plan réel du quartier…');
      try {
        const asset = this.hooks.asset || ((x) => x);
        const r = await fetch(asset('geo/' + world.id + '.json'));
        if (!r.ok) throw new Error('HTTP ' + r.status);
        city = geoToCity(await r.json(), world);
        setRadii(GEO_LIMIT, GEO_WALK);
      } catch (e) { console.info('[world] no bundled map for', world.id, e && e.message); city = null; }
    }
    const ck = 'osm-' + MAP_V + '-' + world.id;
    if (!city) try { city = await idbGet(ck); } catch (_) {}
    if (!city && !opts.offline) {
      prog(0.2, 'Je télécharge les vraies rues (OpenStreetMap)…');
      try { city = await fetchOSM(world, { endpoints: opts.endpoints }); try { await idbSet(ck, city); } catch (_) {} } catch (e) { console.info('[world] map unavailable, generated town', e && e.message); }
    }
    if (!city) city = proceduralCity(world);
    // optional Google 3D city: the real buildings come from Google, our streets and props stay on top
    this.google = null; this.googleError = null;
    this.postMat.uniforms.poster.value = 0;
    if (opts.google && opts.google.key) {
      prog(0.3, 'J’ouvre la vraie ville en 3D (Google)…');
      try { this.google = await this.loadGoogle(world, opts.google.key, city); }
      catch (e) { console.info('[world] Google 3D unavailable', e && e.message); this.googleError = (e && e.message) || String(e); if (this.hooks.onGoogleFail) this.hooks.onGoogleFail(this.googleError); }
      // a generated town does not match the real buildings: no invisible walls then
      if (this.google && city.source !== 'osm' && city.source !== 'geo') city = { ...city, buildings: [], source: 'google' };
      else if (this.google) city = { ...city, source: 'google' };
    }
    this.city = city;
    prog(0.5, 'Je construis le quartier…');
    this.grid = city.source === 'geo' ? buildGeoGrid(city) : buildGrid(city);
    if (!this.google) {
      this.buildGround(L);
      this.buildRoads(city, L);
      this.buildBuildings(city, L);
    } else this.postMat.uniforms.poster.value = 1;
    this.buildProps(L);
    if (!this.google) for (const lm of world.landmarks || []) this.buildLandmark(lm);

    // the player: a 3D character with its own cel shading
    prog(0.6, 'Ton personnage arrive…');
    const pdef = CHARACTERS[opts.playerChar] || CHARACTERS.samir;
    this.avatar = await loadAvatar(pdef.file, { hide: pdef.hide, canWalk: false, scale: pdef.scale, headScale: pdef.headScale, onProgress: (p) => prog(0.6 + p * 0.25) });
    this.avatar.loco = { speed: 0, run: 0, air: 0, land: 0 };
    // the original traveller: cream and indigo tunic with geometric stars, light scarf, leather satchel, boots
    try { applyCostume(this.avatar, { base: pdef.base || 'm', skin: 'olive', hair: pdef.base === 'f' ? '#3a2416' : '#4a2c18' }, 'voyageur'); } catch (e) { console.warn('[world] costume', e); }
    this.toonAvatar(this.avatar);
    this.playerGroup = new THREE.Group();
    this.playerGroup.add(this.avatar.root);
    this.shadow = this.blob(0.42);
    this.playerGroup.add(this.shadow);
    this.scene.add(this.playerGroup);
    const geo = city.source === 'geo';
    const sp = geo ? geoSpawn(this.grid) : findSpawn(this.grid);
    this.player.pos.set(sp[0], 0, sp[1]);
    this.spawn = Object.assign(sp.slice(), { heading: sp.heading });
    Object.assign(this.player, { vel: new THREE.Vector3(), y: 0, vy: 0, run: 0, air: 0, land: 0, speed: 0 });

    // the characters to meet
    prog(0.88, 'Les habitants arrivent…');
    const spots = geo ? geoPlaceNPCs(this.grid, sp, world.npcs.length, seedOf(world.id)).map((q) => [q[0], q[1]]) : placeNPCs(this.grid, sp, world.npcs.length, seedOf(world.id));
    // the walk is checked on the real plan: 20 m of path from the start, every character reachable
    if (geo) { this.geoCheck = checkWalk(this.grid, sp, spots); if (!this.geoCheck.ok) console.warn('[world] walk check failed', this.geoCheck); }
    const scenes = opts.scenes || {};
    await Promise.all(world.npcs.map(async ([sceneId, charId], i) => {
      const sc = scenes[sceneId];
      if (!sc) return;
      const cid = charId || sc.char;
      const npc = await this.makeNPC(cid, sc, spots[i], sp);
      if (npc) { npc.index = i; this.npcs.push(npc); }
    }));
    this.npcs.sort((a, b) => a.index - b.index);
    // stalls, terraces, passers-by and traffic
    prog(0.94, 'La rue s’anime…');
    this.life = new StreetLife(this);
    try { this.lifeInfo = this.life.build([sp, ...spots]); } catch (e) { console.warn('[world] street life', e); this.lifeInfo = null; }
    this.buildMinimap();
    // start facing the nearest character
    const near = this.npcs.slice().sort((a, b) => a.pos.distanceTo(this.player.pos) - b.pos.distanceTo(this.player.pos))[0];
    // geographic mode: face down the street (longest clear line), not into a wall
    this.player.heading = geo && sp.heading !== undefined ? sp.heading : near ? Math.atan2(near.pos.x - sp[0], near.pos.z - sp[1]) : 0;
    this.cam.yaw = this.cam.yawG = this.player.heading;
    this.mode = 'walk';
    this.player.frozen = false;
    this.active = true;
    this.resize();
    prog(1, '');
    return { source: city.source, buildings: city.buildings.length, check: this.geoCheck, attribution: city.source === 'geo' ? '© OpenStreetMap contributors · Overture Maps' : city.source === 'osm' ? '© OpenStreetMap contributors' : '' };
  }

  toonAvatar(av) {
    av.root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m && m.isMeshToonMaterial && !m.gradientMap) { m.gradientMap = this.ramp; m.needsUpdate = true; }
        if (!m || !m.isMToonMaterial) continue;
        // crisper two-tone shading and a thicker ink line, like an anime key frame
        m.shadingToonyFactor = Math.max(m.shadingToonyFactor || 0, 0.97);
        if (m.isOutline || m.outlineWidthMode) {
          if (m.outlineWidthFactor !== undefined && m.outlineWidthMode !== 'none') m.outlineWidthFactor = Math.max(m.outlineWidthFactor * 2.4, 0.0022);
          if (m.outlineColorFactor) m.outlineColorFactor.set('#1b1626');
          if (m.outlineLightingMixFactor !== undefined) m.outlineLightingMixFactor = 0.2;
        }
        if (m.parametricRimColorFactor) m.parametricRimColorFactor.set(0x000000);
      }
    });
  }

  blob(r) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(20,16,40,0.55)'); gr.addColorStop(0.7, 'rgba(20,16,40,0.35)'); gr.addColorStop(1, 'rgba(20,16,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1;
    return m;
  }

  buildGround(L) {
    const m = new THREE.MeshToonMaterial({ color: new THREE.Color(L.ground), map: groundTexture(L.ground), gradientMap: this.ramp });
    const g = new THREE.PlaneGeometry(DATA_R * 6, DATA_R * 6);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, m);
    this.scene.add(mesh);
  }

  buildRoads(city, L) {
    const pos = [], nor = [], uvs = [];
    for (const r of city.roads) {
      const hw = r.w / 2;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i], b = r.pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        const nx = -dz / len * hw, nz = dx / len * hw;
        // slightly longer so joints overlap
        const ex = dx / len * hw * 0.5, ez = dz / len * hw * 0.5;
        const p = [[a[0] - nx - ex, a[1] - nz - ez], [a[0] + nx - ex, a[1] + nz - ez], [b[0] + nx + ex, b[1] + nz + ez], [b[0] - nx + ex, b[1] - nz + ez]];
        const y = 0.012 + (hw > 3 ? 0 : 0.004);
        for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(p[k][0], y, p[k][1]); nor.push(0, 1, 0); uvs.push(p[k][0] / 3.2, p[k][1] / 3.2); }
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const tex = groundTexture(L.road); tex.repeat.set(1, 1);
    const m = new THREE.MeshToonMaterial({ color: new THREE.Color(L.road).lerp(new THREE.Color(L.ground), 0.25), map: tex, gradientMap: this.ramp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    this.scene.add(new THREE.Mesh(g, m));
  }

  // all the buildings in ONE mesh (one draw call: smooth on a phone), walls with windows, flat roofs
  buildBuildings(city, L) {
    const pos = [], nor = [], uv = [], col = [];
    const walls = L.walls.map((h) => new THREE.Color(h));
    const roof = new THREE.Color(L.roof);
    const rnd = (() => { let s = seedOf(this.def.id + 'b'); return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    const tri = (a, b, c, n, ua, ub, uc, colr) => {
      // keep the front face outside
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
      for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u[0], u[1]); col.push(colr.r, colr.g, colr.b); }
    };
    for (const bld of city.buildings) {
      const p = bld.pts, h = bld.h;
      const c = walls[Math.floor(rnd() * walls.length)].clone().multiplyScalar(0.92 + rnd() * 0.16);
      const floors = Math.max(1, Math.round((h - 0.8) / 3.2));
      // outer walls, then the walls of the inner courtyards (holes run the other way round,
      // so the same normal formula faces into the courtyard)
      for (const ring of [p, ...(bld.holes || [])]) {
      let run = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const n = [-dz / len, 0, dx / len];
        // windows: one per ~3.6 m of wall and per floor
        const u0 = run / 3.6, u1 = (run + len) / 3.6;
        const v1 = floors * (h / (floors * 3.2 + 0.8)) * 1.0;
        const A0 = [a[0], 0, a[1]], B0 = [b[0], 0, b[1]], A1 = [a[0], h, a[1]], B1 = [b[0], h, b[1]];
        const vTop = v1 * (h / 3.2) / Math.max(1e-3, h / 3.2);
        tri(A0, B0, B1, n, [u0, 0], [u1, 0], [u1, h / 3.2], c);
        tri(A0, B1, A1, n, [u0, 0], [u1, h / 3.2], [u0, h / 3.2], c);
        void vTop;
        run += len;
      }
      }
      // roof (plain part of the texture)
      const contour = p.map((q) => new THREE.Vector2(q[0], q[1]));
      const holes = (bld.holes || []).map((r) => r.map((q) => new THREE.Vector2(q[0], q[1])));
      const all = [p, ...(bld.holes || [])].flat();
      let faces;
      try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (_) { faces = []; }
      const rc = roof.clone().multiplyScalar(0.9 + rnd() * 0.2);
      for (const f of faces) {
        const [a, b, cc] = f.map((k) => [all[k][0], h, all[k][1]]);
        tri(a, b, cc, [0, 1, 0], [0.02, 0.98], [0.03, 0.98], [0.02, 0.97], rc);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    const m = new THREE.MeshToonMaterial({ map: facadeTexture(L.win, L.trim), vertexColors: true, gradientMap: this.ramp });
    this.buildings = new THREE.Mesh(g, m);
    this.scene.add(this.buildings);
  }

  // street furniture repeated many times: instanced meshes (one draw call per kind)
  buildProps(L) {
    const spots = [];
    const rnd = (() => { let s = seedOf(this.def.id + 'p'); return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    // along the streets, on free ground, not too close to each other
    for (const r of this.city.roads) {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i], b = r.pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = 6; t < len; t += 14) {
          const k = t / len, x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
          const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len, side = rnd() < 0.5 ? -1 : 1;
          const px = x + nx * (r.w / 2 + 0.9) * side, pz = z + nz * (r.w / 2 + 0.9) * side;
          if (Math.hypot(px, pz) > WALK_R + 30 || this.grid.height(px, pz)) continue;
          if (spots.some((s) => Math.hypot(s[0] - px, s[1] - pz) < 7)) continue;
          spots.push([px, pz]);
        }
      }
    }
    // the generated town has trees around the square too
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, x = Math.cos(a) * 12, z = Math.sin(a) * 12; if (!this.grid.height(x, z)) spots.push([x, z]); }
    const lamps = [], trees = [];
    spots.forEach((s, i) => (i % 3 === 0 ? trees : lamps).push(s));
    this.blocked = [];
    const toon = (c) => new THREE.MeshToonMaterial({ color: new THREE.Color(c), gradientMap: this.ramp });
    const inst = (geo, mat, list, y = 0, scale = () => 1) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
      list.forEach((s, i) => { const k = scale(i); S.set(k, k, k); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28); P.set(s[0], y, s[1]); M.compose(P, Q, S); im.setMatrixAt(i, M); });
      im.instanceMatrix.needsUpdate = true;
      this.scene.add(im);
    };
    // lamps: an iron post or a hanging paper lantern
    const pole = new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8); pole.translate(0, 1.7, 0);
    inst(pole, toon('#2d2f36'), lamps);
    if (L.lamp === 'lantern') {
      const lan = new THREE.SphereGeometry(0.26, 12, 8); lan.scale(1, 1.3, 1); lan.translate(0, 3.2, 0);
      inst(lan, new THREE.MeshBasicMaterial({ color: new THREE.Color(this.def.id === 'jp' ? '#fff2d6' : '#e8402e') }), lamps);
    } else {
      const head = new THREE.CylinderGeometry(0.16, 0.28, 0.42, 6); head.translate(0, 3.55, 0);
      inst(head, new THREE.MeshBasicMaterial({ color: '#fff3c4' }), lamps);
    }
    // trees: palm, cherry blossom or round tree, made of a few simple volumes
    const trunk = new THREE.CylinderGeometry(0.12, 0.2, L.tree === 'palm' ? 5 : 2.6, 7); trunk.translate(0, L.tree === 'palm' ? 2.5 : 1.3, 0);
    inst(trunk, toon(L.tree === 'palm' ? '#8a6a45' : '#6b4a32'), trees, 0, (i) => 0.85 + (i % 4) * 0.1);
    let crown;
    if (L.tree === 'palm') { crown = new THREE.ConeGeometry(2.0, 1.1, 7, 1, true); crown.rotateX(Math.PI); crown.translate(0, 5.1, 0); }
    else {
      const parts = [[0, 3.3, 0, 1.25], [0.75, 2.95, 0.2, 0.9], [-0.7, 3.0, -0.25, 0.95], [0.1, 3.95, -0.1, 0.85]].map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.translate(x, y, z); return g; });
      crown = mergeGeos(parts);
    }
    const cc = L.tree === 'sakura' ? '#f6b6cf' : L.tree === 'palm' ? '#3f8f4a' : '#4c9a4a';
    const cm = toon(cc); if (L.tree === 'palm') cm.side = THREE.DoubleSide;
    inst(crown, cm, trees, 0, (i) => 0.85 + (i % 4) * 0.1);
    for (const t of trees) this.blocked.push([t[0], t[1], 0.35]);
    for (const t of lamps) this.blocked.push([t[0], t[1], 0.2]);
  }

  async loadGoogle(world, key, city) {
    const { GoogleTiles } = await import('./gtiles.js');
    const g = new GoogleTiles({ key, lat: world.lat, lon: world.lon, renderer: this.renderer, camera: this.camera, assetBase: (this.hooks.asset || ((p) => p))(''), mobile: this.stage.w < 700 });
    this.scene.add(g.group);
    this.camera.position.set(0, 60, 40); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld();
    this.resize();
    // the tiles only download while the renderer is updated
    const pump = setInterval(() => { try { g.update(); } catch (_) {} }, 100);
    try {
      await g.ready;
      // look at the start from above so the tiles under it load first
      const sp = findSpawn(buildGrid(city));
      this.camera.position.set(sp[0], 40, sp[1] + 30); this.camera.lookAt(sp[0], 0, sp[1]);
      this.camera.updateMatrixWorld();
      this.resize();
      g.spawn = sp;
      if (!(await g.settle(18000))) throw new Error('Google 3D : la rue n’a pas chargé');
      return g;
    } catch (e) { this.scene.remove(g.group); g.dispose(); throw e; } finally { clearInterval(pump); }
  }

  // famous monuments seen from the street (drawn in the same anime style, never hidden by the haze)
  buildLandmark(lm) {
    if (lm.kind !== 'eiffel') return;
    const [x, z] = projector(this.def.lat, this.def.lon)(lm.lat, lm.lon);
    // lattice: a see-through criss-cross texture on every girder
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(0, 0, 64, 64);
    g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 18);
    const mat = new THREE.MeshToonMaterial({ color: '#7d5a43', alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: this.ramp, fog: false });
    const solid = new THREE.MeshToonMaterial({ color: '#6e4e3a', gradientMap: this.ramp, fog: false });
    const grp = new THREE.Group();
    const girder = (a, b, w0, w1, m = mat) => { // tapered square beam from a to b
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const geo = new THREE.CylinderGeometry(w1 / Math.SQRT2, w0 / Math.SQRT2, len, 4, 1, true); geo.rotateY(Math.PI / 4);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.copy(a).addScaledVector(d, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      grp.add(mesh);
    };
    const V = (px, py, pz) => new THREE.Vector3(px, py, pz);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      girder(V(sx * 56, 0, sz * 56), V(sx * 24, 57, sz * 24), 24, 13);   // the four big curved feet (in two parts)
      girder(V(sx * 24, 57, sz * 24), V(sx * 12, 115, sz * 12), 12, 8);
      girder(V(sx * 12, 115, sz * 12), V(sx * 3.5, 276, sz * 3.5), 7, 3);
    }
    // arches between the feet and the two platforms
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      const arch = new THREE.TorusGeometry(34, 2.2, 6, 24, Math.PI); arch.scale(1, 0.62, 1);
      const m = new THREE.Mesh(arch, solid); m.position.set(Math.cos(a) * 40, 18, Math.sin(a) * 40); m.rotation.y = -a + Math.PI / 2; grp.add(m);
    }
    const plat = (y, w, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), solid); m.position.y = y; grp.add(m); };
    plat(57, 66, 4); plat(115, 38, 3); plat(276, 12, 5);
    girder(V(0, 276, 0), V(0, 300, 0), 6, 4, solid);
    girder(V(0, 300, 0), V(0, 330, 0), 1.4, 0.4, solid);
    grp.position.set(x, 0, z);
    grp.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    this.scene.add(grp);
    if (Math.hypot(x, z) < DATA_R) this.blocked.push([x, z, 60]);
  }

  // a real 3D inhabitant (VRM): blinks, lip-sync from the voice, gestures while talking
  async makeNPC3D(cid, def, scene, spot) {
    const asset = this.hooks.asset || ((p) => p);
    let av;
    try { av = await loadAvatar(asset(def.file), { hide: def.hide, canWalk: false, scale: def.scale, headScale: def.headScale }); } catch (e) { console.warn('[world] 3D inhabitant', cid, e); return null; }
    av.loco = { speed: 0, run: 0, air: 0, land: 0 };
    try { applyCostume(av, def, def.costume || def.country); } catch (e) { console.warn('[world] costume', cid, e); }
    this.toonAvatar(av);
    const inner = new THREE.Group(); inner.add(av.root);
    const root = new THREE.Group();
    root.position.set(spot[0], 0, spot[1]);
    root.add(inner, this.blob(0.38));
    const height = 1.64;
    const daily = this.opts.daily === scene.id;
    const label = labelSprite(def.name, daily);
    label.position.set(0, height + 0.42, 0);
    root.add(label);
    this.scene.add(root);
    const anim = { greet: () => av.playGesture && av.playGesture('wave'), body: null };
    return { id: cid, def, scene, root, inner, av, anim, label, pos: root.position, height, eyeY: 1.5, armed: true, daily, home: [spot[0], spot[1]], goal: null, wait: 2 + Math.random() * 4, phase: 0, walking: 0, face: 0 };
  }

  async makeNPC(cid, scene, spot, spawn) {
    const def = CHARACTERS[cid];
    if (def && def.npc3d) return this.makeNPC3D(cid, def, scene, spot);
    if (!def || !PORTRAITS[cid] || !CUTOUTS[cid]) return null;
    const asset = this.hooks.asset || ((p) => p);
    let tex;
    try { tex = await new THREE.TextureLoader().loadAsync(asset('portraits/' + cid + '-cut.webp')); } catch (e) { console.warn('[world] picture', cid, e); return null; }
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
    const d = { ...PORTRAITS[cid], headTop: CUTOUTS[cid].top };
    const cut = CUTOUTS[cid];
    const anim = new PortraitAnim(d);
    const mat = npcMaterial();
    const u = mat.uniforms;
    u.tImg.value = tex;
    u.texRect.value.fromArray(cut.crop);
    u.feetY.value = cut.feet;
    u.eyeL.value.fromArray(d.eyes[0]); u.eyeR.value.fromArray(d.eyes[1]);
    const raw = (c, hex) => c.setStyle(hex, THREE.LinearSRGBColorSpace);
    raw(u.skinL.value, d.skin[0]); raw(u.skinR.value, d.skin[1]); raw(u.mskin.value, d.mskin); raw(u.lash.value, d.lash);
    u.mouth.value.fromArray(d.mouth); u.om.value = d.om ? 1 : 0;
    u.headC.value.fromArray(anim.headC); u.headR.value = anim.headR;
    const height = def.age === 'child' ? 1.25 : def.base === 'f' ? 1.64 : 1.74;
    const s = height / (cut.feet - cut.top);
    const cx = (d.eyes[0][0] + d.eyes[1][0]) / 2;
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(cut.crop[2] * s, cut.crop[3] * s, 1);
    // the picture is placed so its feet touch the ground and its eyes are on the vertical axis
    const inner = new THREE.Group();
    mesh.position.set((cut.crop[0] + cut.crop[2] / 2 - cx) * s, (cut.feet - (cut.crop[1] + cut.crop[3])) * s + 0.01, 0);
    mesh.renderOrder = 5; mesh.frustumCulled = false;
    inner.add(mesh);
    inner.rotation.order = 'YXZ';
    const root = new THREE.Group();
    root.position.set(spot[0], 0, spot[1]);
    root.add(inner);
    root.add(this.blob(0.38));
    const eyeY = (cut.feet - (d.eyes[0][1] + d.eyes[1][1]) / 2) * s;
    const daily = this.opts.daily === scene.id;
    const label = labelSprite(def.name, daily);
    label.position.set(0, height + 0.42, 0);
    root.add(label);
    this.scene.add(root);
    void spawn;
    return { id: cid, def, scene, root, inner, mesh, mat, anim, tex, label, pos: root.position, height, eyeY, armed: true, daily, home: [spot[0], spot[1]], goal: null, wait: 2 + Math.random() * 4, phase: 0, walking: 0 };
  }

  setDaily(sceneId) {
    for (const n of this.npcs) {
      const want = n.scene.id === sceneId;
      if (want === n.daily) continue;
      n.daily = want;
      n.root.remove(n.label); n.label.material.map.dispose(); n.label.material.dispose();
      n.label = labelSprite(n.def.name, want); n.label.position.set(0, n.height + 0.42, 0); n.root.add(n.label);
    }
  }

  // ---------- input ----------
  bindKeys() {
    const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable); };
    window.addEventListener('keydown', (e) => {
      if (!this.active || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'z', 'q', 's', 'd', 'w', 'a', 'shift'].includes(k)) { this.keys.add(k); e.preventDefault(); }
      if (k === ' ' && !e.repeat) { this.jump(); e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // el: the full-screen layer for the walk; knob: the joystick drawing
  bindTouch(el, joyEl, knobEl) {
    const pts = new Map();
    let joyId = null, joy0 = null, look = null, pinch = null;
    const R = 56;
    el.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
      if (pts.size === 2 && joyId === null) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), dist: this.cam.distG }; look = null; return; }
      // left lower part of the screen (touch): a joystick appears under the finger
      if (e.pointerType !== 'mouse' && joyId === null && e.clientX < w * 0.5 && e.clientY > h * 0.35 && this.mode === 'walk') {
        joyId = e.pointerId; joy0 = { x: e.clientX, y: e.clientY };
        joyEl.style.left = (e.clientX - 70) + 'px'; joyEl.style.top = (e.clientY - 70) + 'px';
        joyEl.classList.add('on'); knobEl.style.transform = 'translate(0px,0px)';
        this.joy.on = true; this.joy.x = this.joy.y = 0;
        return;
      }
      look = { x: e.clientX, y: e.clientY, yaw: this.cam.yawG, pitch: this.cam.pitchG, id: e.pointerId };
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) { const [p, q] = [...pts.values()]; this.cam.distG = clamp(pinch.dist * pinch.d / Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), 2.4, 9); return; }
      if (e.pointerId === joyId) {
        let dx = e.clientX - joy0.x, dy = e.clientY - joy0.y;
        const l = Math.hypot(dx, dy);
        if (l > R) { dx *= R / l; dy *= R / l; }
        knobEl.style.transform = `translate(${dx}px,${dy}px)`;
        this.joy.x = dx / R; this.joy.y = -dy / R;
        return;
      }
      if (look && e.pointerId === look.id) {
        const dx = e.clientX - look.x, dy = e.clientY - look.y;
        this.cam.yawG = look.yaw - dx * 0.0065;
        this.cam.pitchG = clamp(look.pitch + dy * 0.004, -0.22, 1.1);
        this.cam.dragAt = this.time;
      }
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (e.pointerId === joyId) { joyId = null; this.joy.on = false; this.joy.x = this.joy.y = 0; joyEl.classList.remove('on'); }
      if (look && e.pointerId === look.id) look = null;
      if (pts.size < 2) pinch = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { if (!this.active) return; e.preventDefault(); this.cam.distG = clamp(this.cam.distG * Math.exp(e.deltaY * 0.0012), 2.4, 9); }, { passive: false });
  }

  // ---------- conversation ----------
  startTalk(npc) {
    // what hanging up gives back: position, heading and camera as they were
    this.beforeTalk = { pos: this.player.pos.clone(), heading: this.player.heading, yaw: this.cam.yawG, pitch: this.cam.pitchG, dist: this.cam.distG };
    this.mode = 'talk';
    this.activeNpc = npc;
    npc.armed = false;
    this.player.frozen = true;
    this.player.speed = 0;
    if (this.player.vel) this.player.vel.set(0, 0, 0);
    this.keys.clear(); this.joy.x = this.joy.y = 0;
    // stand politely in front of them
    const dir = this.tmp.copy(this.player.pos).sub(npc.pos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    this.talkGoal = npc.pos.clone().addScaledVector(dir, 1.9);
    if (this.grid.at(this.talkGoal.x, this.talkGoal.z)) this.talkGoal.copy(this.player.pos);
    this.talkDir = dir.clone();
    npc.anim.greet();
    if (this.hooks.onTalk) this.hooks.onTalk(npc);
  }

  // hanging up gives back, immediately: the controls, the camera and the position from before the talk
  endTalk() {
    if (this.mode !== 'talk') return;
    this.mode = 'walk';
    this.player.frozen = false;
    const b = this.beforeTalk;
    if (b && !this.blockedAt(b.pos.x, b.pos.z)) { this.player.pos.copy(b.pos); this.player.heading = b.heading; }
    if (this.player.vel) this.player.vel.set(0, 0, 0);
    this.player.speed = 0;
    this.prevPos = this.player.pos.clone(); this.prevHeading = this.player.heading; this.acc = 0;
    const C = this.cam;
    if (b) { C.yaw = C.yawG = b.yaw; C.pitch = C.pitchG = b.pitch; C.dist = C.distG = b.dist; }
    this.armLen = undefined; this.lookAt = null;
    this.keys.clear(); this.joy.x = this.joy.y = 0;
    this.talkGoal = null;
    this.activeNpc = null;
    this.beforeTalk = null;
    // snap the camera now, not over the next second
    this.placePlayer(1);
    this.updateCamera(0);
  }

  // ---------- frame ----------
  // capsule of radius 0.32 m against the walls: the centre and 8 points on its rim
  blockedAt(x, z) {
    const r = PLAYER_R;
    if (this.grid.at(x, z)) return true;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (this.grid.at(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true; }
    for (const b of this.blocked) if (Math.hypot(b[0] - x, b[1] - z) < b[2] + 0.3) return true;
    for (const n of this.npcs) if (Math.hypot(n.pos.x - x, n.pos.z - z) < 0.6) return true;
    if (this.life && this.life.hit(x, z)) return true;
    return false;
  }

  jump() {
    const P = this.player;
    if (!this.active || P.frozen || P.y > 0.001 || P.vy > 0) return;
    P.vy = 6.2;
    this.hooks.onJump && this.hooks.onJump();
  }

  // Walk with weight: speed builds up and dies down (inertia), the body turns smoothly towards
  // where it goes, running when the stick is pushed far (or Shift), jumping with gravity.
  updatePlayer(dt) {
    const P = this.player, K = this.keys;
    let ix = 0, iy = 0;
    if (!P.frozen) {
      iy = (K.has('z') || K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
      ix = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('q') || K.has('a') || K.has('arrowleft') ? 1 : 0);
      if (this.joy.on) { ix = this.joy.x; iy = this.joy.y; }
    }
    let mag = Math.min(1, Math.hypot(ix, iy));
    if (mag < 0.12) mag = 0;
    const sprint = !P.frozen && mag > 0 && (K.has('shift') || (this.joy.on && mag > 0.9) || this.runLock);
    const WALK = 1.65, RUN = 4.8;
    // analog stick: a light push is a slow walk, a full push runs
    const target = mag === 0 ? 0 : sprint ? RUN : WALK * Math.max(0.4, Math.min(1, mag / 0.85));
    const cy = this.cam.yaw;
    const fx = Math.sin(cy), fz = Math.cos(cy), rx = -Math.cos(cy), rz = Math.sin(cy);
    let mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
    const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const v = P.vel || (P.vel = new THREE.Vector3());
    const air = P.y > 0.001;
    // less control in the air
    const k = (mag > 0 ? 10 : 12) * (air ? 0.25 : 1);
    v.x = damp(v.x, mx * target * (mag > 0 ? 1 : 0), k, dt);
    v.z = damp(v.z, mz * target * (mag > 0 ? 1 : 0), k, dt);
    let sp = Math.hypot(v.x, v.z);
    if (sp < 0.03 && mag === 0) { v.x = v.z = 0; sp = 0; }
    if (sp > 0.05) P.heading = angDamp(P.heading, Math.atan2(v.x, v.z), 12, dt);
    if (sp > 0) {
      const dx = v.x * dt, dz = v.z * dt;
      // slide along walls: try both axes, then each on its own
      const nx = P.pos.x + dx, nz = P.pos.z + dz;
      // already overlapping something (a stall moved in, a restored spot): free to step out
      if (this.blockedAt(P.pos.x, P.pos.z) || !this.blockedAt(nx, nz)) { P.pos.x = nx; P.pos.z = nz; }
      else if (!this.blockedAt(nx, P.pos.z)) { P.pos.x = nx; v.z *= 0.6; }
      else if (!this.blockedAt(P.pos.x, nz)) { P.pos.z = nz; v.x *= 0.6; }
      else { v.x *= 0.3; v.z *= 0.3; }
      this.bumps = (this.bumps || 0) + (this.blockedAt(nx, nz) ? 1 : 0);
    }
    P.speed = Math.hypot(v.x, v.z);
    // run blend follows the real speed, so walk and run fade into each other
    P.run = damp(P.run || 0, clamp((P.speed - WALK) / (RUN - WALK), 0, 1), 8, dt);
    // jump and gravity; feet back on the ground on landing
    P.y = P.y || 0; P.vy = P.vy || 0;
    if (P.vy !== 0 || P.y > 0) {
      P.vy -= 18 * dt;
      P.y += P.vy * dt;
      if (P.y <= 0) {
        if (P.vy < -2) P.land = Math.min(1, -P.vy / 7);
        P.y = 0; P.vy = 0;
      }
    }
    P.land = Math.max(0, (P.land || 0) - dt * 5);
    P.air = damp(P.air || 0, P.y > 0.05 ? 1 : 0, 14, dt);
    if (this.mode === 'talk' && this.talkGoal) {
      v.set(0, 0, 0);
      P.pos.x = damp(P.pos.x, this.talkGoal.x, 3, dt); P.pos.z = damp(P.pos.z, this.talkGoal.z, 3, dt);
      P.heading = angDamp(P.heading, Math.atan2(-this.talkDir.x, -this.talkDir.z), 6, dt);
      // short steps while getting into place, without sliding
      P.speed = Math.min(1, Math.hypot(this.talkGoal.x - P.pos.x, this.talkGoal.z - P.pos.z) * 3);
    }
    P.pos.y = P.y;
  }

  // the body drawn between the last two physics steps, so 90/120 Hz screens stay smooth
  placePlayer(alpha) {
    const P = this.player, prev = this.prevPos || P.pos;
    this.playerGroup.position.lerpVectors(prev, P.pos, alpha);
    this.playerGroup.rotation.y = this.prevHeading === undefined ? P.heading : this.prevHeading + ((((P.heading - this.prevHeading) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * alpha;
    // the blob shadow stays on the ground and shrinks in the air
    if (this.shadow) { this.shadow.position.y = 0.02 - P.y; const sh = 1 / (1 + P.y * 0.6); this.shadow.scale.set(sh, sh, sh); }
    this.avatar.loco = { speed: P.speed, run: P.run, air: P.air, land: P.land };
  }

  updateCamera(dt) {
    const C = this.cam, P = this.player, cam = this.camera;
    if (this.mode === 'talk' && this.activeNpc) {
      // JRPG close-up: just beside your shoulder, on the character's face
      const n = this.activeNpc, d = this.talkDir;
      const right = new THREE.Vector3(d.z, 0, -d.x);
      const face = new THREE.Vector3(n.pos.x, n.eyeY - 0.06 + (n.gy || 0), n.pos.z);
      const want = face.clone().addScaledVector(d, 1.35).addScaledVector(right, 0.42).add(new THREE.Vector3(0, 0.05, 0));
      const k = 1 - Math.exp(-dt * 4);
      cam.position.lerp(want, k);
      this.lookAt = (this.lookAt || face.clone()).lerp(face.clone().addScaledVector(right, 0.12), k);
      cam.lookAt(this.lookAt);
      return;
    }
    // follow behind the player; the camera swings back behind them when they walk
    // the camera eases back behind you only when you walk away from it or sideways: walking
    // towards the camera keeps it where it is (no 180 degree swing), and never while a finger turns it
    const moving = P.speed > 0.4 && this.time - C.dragAt > 1.4;
    const off = Math.abs(((P.heading - C.yawG + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (moving && off < 1.9) C.yawG = angDamp(C.yawG, P.heading, 1.3 * Math.min(1, P.speed / 2.3) * (1 - off / 1.9), dt);
    C.yaw = angDamp(C.yaw, C.yawG, 10, dt);
    C.pitch = damp(C.pitch, C.pitchG, 10, dt);
    C.dist = damp(C.dist, C.distG, 6, dt);
    const pg = this.playerGroup.position;
    const target = new THREE.Vector3(pg.x, 1.32 + (P.y || 0) * 0.55 + (this.gy || 0), pg.z); // chest
    const dir = new THREE.Vector3(-Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), -Math.cos(C.yaw) * Math.cos(C.pitch));
    // never inside a building: shorten the arm where it meets a wall
    let dist = C.dist;
    // sphere sweep (radius 0.25 m) along the arm: the camera stops before the first wall it would touch
    const SR = 0.25;
    sweep: for (let t = 0.5; t <= C.dist; t += 0.15) {
      const x = target.x + dir.x * t, y = target.y + dir.y * t, z = target.z + dir.z * t;
      for (let k = 0; k < 9; k++) {
        const ox = k < 8 ? Math.cos(k * Math.PI / 4) * SR : 0, oz = k < 8 ? Math.sin(k * Math.PI / 4) * SR : 0;
        if (this.grid.height(x + ox, z + oz) > y - SR || Math.hypot(x, z) > DATA_R - 2) { dist = Math.max(0.8, t - 0.2); break sweep; }
      }
    }
    const fovG = (this.stage.w < this.stage.h ? 62 : 50) + (P.run || 0) * 6;
    if (Math.abs(cam.fov - fovG) > 0.05) { cam.fov = damp(cam.fov, fovG, 4, dt); cam.updateProjectionMatrix(); }
    this.armLen = damp(this.armLen || dist, dist, dist < (this.armLen || dist) ? 20 : 3, dt);
    cam.position.copy(target).addScaledVector(dir, this.armLen);
    cam.position.y = Math.max(0.3, cam.position.y);
    cam.lookAt(target.x, target.y + 0.12 - Math.min(0, C.pitch) * 2.5, target.z);
    this.lookAt = null;
  }

  // who is close enough to talk to (the "Parler" button shows their name)
  checkTriggers() {
    let best = null, bd = TRIGGER_R;
    if (this.mode === 'walk') {
      const P = this.player.pos;
      for (const n of this.npcs) {
        const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z);
        if (d < bd) { bd = d; best = n; }
      }
    }
    if (best !== this.near) { this.near = best; this.hooks.onNear && this.hooks.onNear(best); }
  }

  talkNear() {
    if (this.mode !== 'walk' || !this.near || this.player.frozen) return false;
    this.startTalk(this.near);
    return true;
  }

  // feet on the real ground of the Google tiles (vertical ray, a few times a second)
  groundFollow(dt) {
    const g = this.google, P = this.player.pos;
    this.gT = (this.gT || 0) - dt;
    if (this.gT < 0) {
      this.gT = 0.12;
      const h = g.groundAt(P.x, P.z);
      if (h !== null && Math.abs(h - (this.gy || 0)) < 4) this.gyT = h;
      for (const n of this.npcs) { const hn = g.groundAt(n.pos.x, n.pos.z); if (hn !== null && Math.abs(hn) < 6) n.gy = hn; }
    }
    this.gy = damp(this.gy || 0, this.gyT || 0, 10, dt);
    this.playerGroup.position.y = P.y + this.gy;
    for (const n of this.npcs) n.root.position.y = n.gy || 0;
  }

  // the characters stroll slowly around their place, pause, and stop to look at you when you come near
  updateNPCs(dt) {
    const P = this.player.pos;
    for (const n of this.npcs) {
      const talking = this.mode === 'talk' && n === this.activeNpc;
      const dp = Math.hypot(n.pos.x - P.x, n.pos.z - P.z);
      let moving = false;
      if (talking || dp < 5) { n.goal = null; n.wait = Math.max(n.wait, 1.5); }
      else if (n.wait > 0) n.wait -= dt;
      else if (!n.goal) {
        for (let k = 0; k < 8; k++) {
          const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 2.6;
          const x = n.home[0] + Math.cos(a) * r, z = n.home[1] + Math.sin(a) * r;
          let ok = !this.grid.at(x, z);
          for (let t = 0.25; ok && t <= 1; t += 0.25) { const qx = n.pos.x + (x - n.pos.x) * t, qz = n.pos.z + (z - n.pos.z) * t; if (this.grid.at(qx, qz) || this.blocked.some((b) => Math.hypot(b[0] - qx, b[1] - qz) < b[2] + 0.35)) ok = false; }
          if (ok) { n.goal = [x, z]; break; }
        }
        if (!n.goal) n.wait = 2;
      } else {
        const dx = n.goal[0] - n.pos.x, dz = n.goal[1] - n.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.08) { n.goal = null; n.wait = 3 + Math.random() * 5; }
        else { const st = Math.min(d, 0.62 * dt); n.pos.x += dx / d * st; n.pos.z += dz / d * st; moving = true; }
      }
      n.walking = damp(n.walking, moving ? 1 : 0, 6, dt);
      if (moving) n.phase += dt * 7;
    }
  }

  nearestInfo(sceneId) {
    const n = this.npcs.find((x) => x.scene.id === sceneId);
    if (!n) return null;
    return { name: n.def.name, dist: Math.round(n.pos.distanceTo(this.player.pos)) };
  }

  emotion(name) {
    const n = this.activeNpc;
    if (!n) return;
    const B = n.anim.body;
    if (name === 'happy') { n.anim.greet(); if (B) B.bobV += 0.12; }
    else if (name === 'surprised') { if (B) { B.bobV += 0.18; B.tiltV += 0.04; } }
    else if (name === 'thinking' && !n.av) { n.anim.hello = Math.max(n.anim.hello, 0.5); }
    if (n.av && n.av.setEmotion) n.av.setEmotion(name);
  }

  // ---------- round mini-map (top-left), turning with the camera, north marked ----------
  buildMinimap() {
    const R = WALK_R + 25, N = 512, k = N / (R * 2);
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d');
    const L = this.def.look;
    g.fillStyle = new THREE.Color(L.ground).lerp(new THREE.Color('#ffffff'), 0.35).getStyle(); g.fillRect(0, 0, N, N);
    const X = (x) => (x + R) * k;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const r of this.city.roads) {
      g.strokeStyle = r.cars ? '#ffffff' : 'rgba(255,255,255,0.75)'; g.lineWidth = Math.max(1.5, r.w * k);
      g.beginPath(); r.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1])))); g.stroke();
    }
    g.fillStyle = new THREE.Color(L.walls[0]).lerp(new THREE.Color('#5a5470'), 0.55).getStyle();
    g.strokeStyle = 'rgba(27,22,38,0.55)'; g.lineWidth = 1;
    for (const b of this.city.buildings) { g.beginPath(); b.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1])))); g.closePath(); g.fill(); g.stroke(); }
    for (const d of (this.life && this.life.dots) || []) { g.fillStyle = d.kind === 'cafe' ? '#c8402e' : d.kind === 'market' ? '#f08a24' : '#2f63c9'; g.beginPath(); g.arc(X(d.x), X(d.z), 3.2, 0, 7); g.fill(); }
    this.mini = { c, R, k };
  }

  drawMinimap(canvas) {
    if (!this.mini || !canvas) return;
    const D = canvas.width, g = canvas.getContext('2d'), m = this.mini;
    const view = 42; // metres from the centre to the edge of the circle
    const sc = (D / 2) / view, P = this.player.pos, yaw = this.cam.yaw;
    g.save();
    g.clearRect(0, 0, D, D);
    g.beginPath(); g.arc(D / 2, D / 2, D / 2 - 1, 0, 7); g.clip();
    g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, D, D);
    g.translate(D / 2, D / 2);
    g.rotate(yaw + Math.PI); // where the camera looks is up
    g.scale(sc, sc);
    g.translate(-P.x, -P.z);
    g.imageSmoothingEnabled = true;
    g.drawImage(m.c, -m.R, -m.R, m.R * 2, m.R * 2);
    // moving things
    if (this.life) {
      g.fillStyle = '#4a4f5c';
      for (const c of this.life.cars) { g.save(); g.translate(c.x, c.z); g.rotate(-c.yaw); g.fillRect(-0.9, -2, 1.8, 4); g.restore(); }
    }
    for (const n of this.npcs) {
      g.fillStyle = n.daily ? '#ffcf4a' : '#ffffff'; g.strokeStyle = '#1b1626'; g.lineWidth = 0.7;
      g.beginPath(); g.arc(n.pos.x, n.pos.z, n.daily ? 2.6 : 2.1, 0, 7); g.fill(); g.stroke();
    }
    // you: an arrow
    g.translate(P.x, P.z); g.rotate(Math.PI - this.player.heading);
    g.fillStyle = '#ff5a4a'; g.strokeStyle = '#ffffff'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(0, -3.4); g.lineTo(2.4, 2.6); g.lineTo(0, 1.4); g.lineTo(-2.4, 2.6); g.closePath(); g.fill(); g.stroke();
    g.restore();
    return { nx: -Math.sin(yaw), ny: Math.cos(yaw) }; // where north is on the circle (unit vector, screen y down)
  }

  resize() {
    const w = this.stage.w, h = this.stage.h, pr = this.stage.pr;
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 62 : 50;
    this.camera.updateProjectionMatrix();
    const rw = Math.max(2, Math.round(w * pr)), rh = Math.max(2, Math.round(h * pr));
    if (this.rt && this.rt.width === rw && this.rt.height === rh) return;
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    const depth = new THREE.DepthTexture(rw, rh);
    depth.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { depthTexture: depth, colorSpace: THREE.SRGBColorSpace, samples: 0 });
    this.postMat.uniforms.tColor.value = this.rt.texture;
    this.postMat.uniforms.tDepth.value = depth;
    this.postMat.uniforms.texel.value.set(1 / rw, 1 / rh);
    this.postMat.uniforms.px.value = Math.max(1, pr * 0.9);
  }

  // ctx: same as the stage (speaking, visemes, userTalking, thinking, botTextTail)
  render(dt, ctx) {
    if (!this.active || !this.scene) return;
    this.time += dt;
    this.stage.adaptQuality(dt); // lowers the resolution on a slow phone, like the hologram view
    this.skyMat.uniforms.time.value = this.time;
    if (this.rt && (this.rt.width !== Math.round(this.stage.w * this.stage.pr) || this.rt.height !== Math.round(this.stage.h * this.stage.pr))) this.resize();
    // physics at a fixed 1/60 s step, whatever the screen rate
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= STEP) {
      this.prevPos = (this.prevPos || new THREE.Vector3()).copy(this.player.pos);
      this.prevHeading = this.player.heading;
      this.updatePlayer(STEP);
      this.acc -= STEP;
      this.steps = (this.steps || 0) + 1;
    }
    this.placePlayer(this.acc / STEP);
    if (this.google) this.groundFollow(dt);
    this.updateNPCs(dt);
    this.checkTriggers();
    if (this.life) this.life.update(dt, this.player.pos, this.time);
    this.updateCamera(dt);
    // player body: walk cycle, and lip-sync off (the characters talk, not you)
    this.avatar.update({ dt, speaking: false, visemes: null, userTalking: false, thinking: false, camera: null, botTextTail: '' });
    const cam = this.camera;
    for (const n of this.npcs) {
      const talking = this.mode === 'talk' && n === this.activeNpc;
      const c = talking ? ctx : { dt, speaking: false, visemes: null, userTalking: false, thinking: false, botTextTail: '' };
      c.dt = dt;
      if (n.av) {
        // 3D inhabitant: turns towards you when you come close, else where they walk
        const P = this.player.pos, dp = Math.hypot(P.x - n.pos.x, P.z - n.pos.z);
        const want = talking || dp < 5 ? Math.atan2(P.x - n.pos.x, P.z - n.pos.z) : n.goal ? Math.atan2(n.goal[0] - n.pos.x, n.goal[1] - n.pos.z) : n.face;
        n.face = angDamp(n.face, want, 5, dt);
        n.inner.rotation.y = n.face;
        n.av.loco = { speed: n.walking * 0.62, run: 0, air: 0, land: 0 };
        n.av.update({ ...c, camera: talking ? cam : null });
        n.label.visible = !talking;
        { const k = n === this.near ? 1.15 : 1; n.label.scale.set(0.16 * k, 0.05 * k, 1); }
        continue;
      }
      n.anim.update(c);
      const u = n.mat.uniforms, a = n.anim, B = a.body || { tilt: 0, bob: 0, lean: 0 };
      u.time.value = this.time;
      u.blink.value = a.blink; u.open.value = a.open; u.wide.value = a.wide; u.talk.value = a.talk; u.shape.value = a.shape || 0;
      u.headOff.value.set(a.head.x, a.head.y); u.breath.value = a.breath;
      // the picture turns to face the camera (yaw only) and keeps its body language
      const yaw = Math.atan2(cam.position.x - n.pos.x, cam.position.z - n.pos.z);
      n.inner.rotation.y = yaw;
      n.inner.rotation.z = B.tilt + Math.sin(n.phase) * 0.035 * n.walking;
      n.inner.position.y = B.bob * 0.06 + Math.abs(Math.sin(n.phase)) * 0.045 * n.walking;
      n.label.visible = !talking;
      { const k = n === this.near ? 1.15 : 1; n.label.scale.set(0.16 * k, 0.05 * k, 1); }
    }
    if (this.google) this.google.update();
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    r.render(this.scene, cam);
    r.setRenderTarget(null);
    r.clear(true, true, true);
    this.postMat.uniforms.cnear.value = cam.near; this.postMat.uniforms.cfar.value = cam.far;
    r.render(this.postScene, this.postCam);
  }

  exit() {
    this.active = false;
    this.near = null;
    this.life = null;
    this.mode = 'walk';
    this.activeNpc = null;
    this.keys.clear();
    this.dispose();
  }

  dispose() {
    if (this.google) { this.google.dispose(); this.google = null; }
    this.gy = this.gyT = 0;
    if (this.avatar) { this.avatar.dispose(); this.avatar = null; }
    for (const n of this.npcs) { if (n.av) n.av.dispose(); else { n.tex.dispose(); n.mat.dispose(); } n.label.material.map.dispose(); n.label.material.dispose(); }
    this.npcs = [];
    if (this.scene) {
      this.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
      });
      this.scene = null;
    }
  }
}
