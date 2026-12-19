// Vie de rue : les rues réelles du quartier sont habillées de vrais modèles 3D (Kenney et Quaternius,
// licence CC0, dans public/props/) : étals, lanternes, tonneaux, charrettes, auvents, distributeurs,
// lampadaires, feux, poteaux électriques, terrasses, arbres... Ajoutez aussi une foule de passants
// animés (vraie marche) et des voitures qui roulent sur les vraies rues.
// Chaque type d'objet = 1 InstancedMesh (1 appel de dessin), pour tenir 60 i/s sur téléphone.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { toonRamp } from '../shaders/AnimePipeline.js';

const loader = new GLTFLoader();
const DEG = Math.PI / 180, M_PER_DEG = 111319.49;
const CAR_ROADS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk', 'living_street']);
const FOOT = /footway|pedestrian|steps|path|cycleway|track/;
const URL = (n) => `props/${n}.glb`;

// taille réelle (m) de chaque modèle : hauteur, ou longueur pour les véhicules ('l')
const SIZE = {
  'ft-lantern': 0.55, 'ft-stall': 2.4, 'ft-stall-red': 2.4, 'ft-stall-green': 2.4, 'ft-stall-bench': 0.9, 'ft-cart': 1.5, 'ft-banner-red': 2.2, 'ft-banner-green': 2.2,
  'ft-overhang': 1.2, 'ft-tree': 4.5, 'ft-tree-high-round': 6, 'mv-MarketStand_1': 2.5, 'mv-MarketStand_2': 2.5, 'mv-Crate': 0.55, 'mv-Cart': 1.5,
  'fd-barrel': 0.9, 'fd-bag': 0.6, 'fd-tajine': 0.35, 'fd-pumpkin': 0.4, 'fd-watermelon': 0.35,
  'rd-light-curved': 6, 'rd-light-square': 5, 'rd-traffic-light': 4.2, 'rd-electricity-pole': 8.5,
  'ms-gacha-machine': 1.5, 'ms-freezers-standing': 1.9, 'ms-display-fruit': 1.1, 'ms-display-flowers': 1.1,
  'cc-detail-parasol-a': 2.4, 'cc-detail-parasol-b': 2.4, 'fu-Table': 0.75, 'fu-Chair': 0.9, 'fu-Plant': 1.1, 'fu-Vase': 0.7,
  'pt-Bicycle': 1.0, 'pt-Bus': 'l11', 'pt-Taxi': 'l4.4', 'car-taxi': 'l4.4', 'car-sedan': 'l4.5', 'car-van': 'l4.8', 'car-hatchback-sports': 'l4.2',
  'car-suv': 'l4.7', 'car-delivery': 'l5.5', 'car-truck': 'l6', 'car-police': 'l4.5',
};

// habillage par style de ville
const DRESS = {
  medina: { stalls: ['ft-stall-red', 'ft-stall-green', 'ft-stall-red', 'ft-stall'], goods: ['fd-barrel', 'mv-Crate', 'fd-bag', 'ft-cart', 'mv-Crate', 'fd-bag'], wall: 'ft-lantern', canopy: true, plaza: true, step: 5, crowd: 26, cars: [] },
  sidibou: { stalls: ['ft-stall'], goods: ['fu-Vase', 'fu-Plant', 'fd-barrel'], wall: 'ft-lantern', trees: ['ft-tree'], step: 7, crowd: 12, cars: ['car-sedan', 'car-hatchback-sports'] },
  dakar: { stalls: ['ft-stall-green', 'ft-stall-red', 'ft-stall'], goods: ['fd-barrel', 'mv-Crate', 'fd-watermelon', 'ft-cart', 'fd-bag'], canopy: true, plaza: true, step: 5, crowd: 20, cars: ['car-van', 'car-taxi', 'car-truck', 'car-sedan'] },
  tokyo: { goods: ['ms-gacha-machine', 'ms-freezers-standing', 'pt-Bicycle', 'fu-Plant'], lights: 'rd-light-curved', junction: 'rd-traffic-light', wall: 'ft-lantern', step: 9, crowd: 24, cars: ['car-taxi', 'car-sedan', 'car-van', 'car-hatchback-sports', 'car-delivery'] },
  paris: { terrace: true, goods: ['ms-display-flowers', 'fu-Plant', 'pt-Bicycle'], lights: 'rd-light-square', trees: ['ft-tree-high-round'], junction: 'rd-traffic-light', step: 8, crowd: 16, cars: ['car-hatchback-sports', 'car-sedan', 'car-van', 'car-taxi'] },
  munich: { terrace: true, goods: ['ms-display-flowers', 'fd-barrel', 'pt-Bicycle'], lights: 'rd-light-square', trees: ['ft-tree-high-round'], step: 8, crowd: 14, cars: ['car-sedan', 'car-suv', 'car-van'] },
  london: { terrace: true, goods: ['ms-display-flowers', 'fu-Plant'], lights: 'rd-light-square', junction: 'rd-traffic-light', step: 8, crowd: 16, cars: ['pt-Bus', 'car-taxi', 'car-sedan', 'car-van'] },
};
const PEOPLE = {
  any: ['qm-Male_Casual', 'qm-Male_LongSleeve', 'qm-Male_Shirt', 'qm-Male_Suit', 'qw-Female_Alternative', 'qw-Female_Dress', 'qw-Female_TankTop'],
  medina: ['qm-Male_LongSleeve', 'qm-Male_Shirt', 'qw-Female_Dress', 'qw-Female_Alternative', 'qm-Male_Casual'],
};

function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function toon(m) {
  const t = new THREE.MeshToonMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, gradientMap: toonRamp(), vertexColors: !!m.vertexColors, side: m.side });
  if (m.emissive && m.emissiveIntensity && m.emissive.getHex()) { t.emissive = m.emissive.clone(); t.emissiveIntensity = m.emissiveIntensity; }
  return t;
}

// un .glb -> géométrie fusionnée (groupes par matériau) à la bonne taille, pieds à y=0, centrée
const assetCache = new Map();
function loadAsset(name) {
  if (assetCache.has(name)) return assetCache.get(name);
  const p = loader.loadAsync(URL(name)).then((g) => {
    g.scene.updateMatrixWorld(true);
    const geos = [], mats = [];
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (geo.index) geo = geo.toNonIndexed();
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      if (!geo.attributes.color) { const c = new Float32Array(geo.attributes.position.count * 3).fill(1); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      for (const m of [].concat(o.material)) { geos.push(geo); mats.push(toon(m)); break; }
    });
    if (!geos.length) return null;
    const merged = mergeGeometries(geos, true);
    merged.computeBoundingBox();
    const b = merged.boundingBox, sz = SIZE[name] || 1;
    const isLen = typeof sz === 'string';
    const want = isLen ? parseFloat(sz.slice(1)) : sz;
    const dim = isLen ? Math.max(b.max.x - b.min.x, b.max.z - b.min.z) : b.max.y - b.min.y;
    const s = want / (dim || 1);
    merged.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    merged.scale(s, s, s);
    merged.computeBoundingBox();
    // véhicules : on les tourne pour que l'avant soit vers +Z
    if (isLen && b.max.x - b.min.x > b.max.z - b.min.z) merged.rotateY(Math.PI / 2);
    return { geo: merged, mats, foot: merged.boundingBox };
  }).catch((e) => { console.warn('décor', name, e.message); return null; });
  assetCache.set(name, p);
  return p;
}

// rues réelles du quartier (même fichier que la carte libre), dans le repère de la ville
export async function loadRoads(city) {
  try {
    const doc = await (await fetch(`geo/${city.geo}.json`)).json();
    const ox = (doc.lon0 - city.lon) * M_PER_DEG * Math.cos(city.lat * DEG), oz = (city.lat - doc.lat0) * M_PER_DEG;
    return doc.segments.filter((s) => s.kind === 'road').map((s) => ({ cls: s.cls, w: 6, pts: s.pts.map(([x, z]) => [x + ox, z + oz]) }));
  } catch (_) { return []; }
}

export class StreetLife {
  constructor({ scene, world, city, cityId }) {
    this.scene = scene; this.world = world; this.city = city; this.cityId = cityId;
    this.group = new THREE.Group(); scene.add(this.group);
    this.movers = []; this.walkers = []; this.inst = new Map();
    this.style = world.style || ({ marrakech: 'medina', alger: 'medina', tunis: 'sidibou', tokyo: 'tokyo', paris: 'paris', dakar: 'dakar', munich: 'munich', londres: 'london' }[cityId]) || 'medina';
  }

  // une instance de plus d'un modèle (rassemblées en InstancedMesh à la fin)
  _put(name, x, y, z, rotY, s = 1) {
    if (!this.inst.has(name)) this.inst.set(name, []);
    this.inst.get(name).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, s, s)));
  }
  // la cellule est-elle libre (pas un bâtiment, pas déjà un objet) ? On la réserve (collision du joueur)
  _free(x, z, r = 0.6) {
    const W = this.world;
    if (!W.occ) return true;
    for (let dx = -r; dx <= r; dx += 0.5) for (let dz = -r; dz <= r; dz += 0.5) if (!W.free(x + dx, z + dz)) return false;
    return true;
  }
  _reserve(x, z, r = 0.6) { const W = this.world; if (!W.occ) return; for (let dx = -r; dx <= r; dx += 0.5) for (let dz = -r; dz <= r; dz += 0.5) { const c = W._cell(x + dx, z + dz); if (c >= 0) W.occ[c] = 1; } }

  async start(npcs) {
    const W = this.world, D = { ...(DRESS[this.style] || DRESS.medina), ...((this.city && this.city.life) || {}) };
    const roads = W.roads || (await loadRoads(this.city));
    const sp = W.spawn || new THREE.Vector3();
    const keepClear = [sp, ...npcs.map((n) => n.home)];
    const clear = (x, z, r = 2.6) => keepClear.every((p) => Math.hypot(p.x - x, p.z - z) > r);
    const R = rnd(this.city.geo.length * 7919 + 13);
    const near = roads.filter((r) => r.pts.some(([x, z]) => Math.hypot(x - sp.x, z - sp.z) < 170));
    const groundY = (x, z) => W.groundAt(x, z, 2) ?? 0;
    const canopies = [];
    const junctions = new Map();

    for (const r of near) {
      const car = CAR_ROADS.has(r.cls) && !FOOT.test(r.cls);
      const w = r.w || 4;
      let carry = R() * D.step;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
        if (car && D.junction) for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) { const k = Math.round(e[0]) + ',' + Math.round(e[1]); junctions.set(k, (junctions.get(k) || []).concat([[e, ux, uz, w]])); }
        for (let d = carry; d < L; d += D.step * (0.7 + R() * 0.6)) {
          const cx = ax + ux * d, cz = az + uz * d;
          if (Math.hypot(cx - sp.x, cz - sp.z) > 150) continue;
          for (const side of [1, -1]) {
            if (R() < (car ? 0.55 : 0.3)) continue;
            // contre la façade, juste au bord de la rue (dans les ruelles étroites : à l'intérieur du bord)
            let px = 0, pz = 0, ok = false;
            for (const off of w < 4.5 ? [w / 2 + 0.7, w / 2 + 0.2] : [w / 2 + 0.7, w / 2 + 0.2, w / 2 - 0.6]) { // ruelle étroite : on laisse le passage libre
              px = cx + nx * side * off; pz = cz + nz * side * off;
              // seulement contre une façade (un mur à moins de 2 m derrière) : jamais au milieu d'une place
              const wall = !W.occ || [1, 1.6, 2.2].some((b) => !W.free(px + nx * side * b, pz + nz * side * b));
              if (wall && this._free(px, pz, 0.5) && clear(px, pz)) { ok = true; break; }
            }
            if (!ok) continue;
            const face = Math.atan2(-nx * side, -nz * side); // regarde la rue
            const y = groundY(px, pz);
            const roll = R();
            if (car && D.poles && roll < 0.35) { this._put(D.poles, px, y, pz, face); this._reserve(px, pz, 0.3); continue; }
            if (car && D.lights && roll < 0.3) { this._put(D.lights, px, y, pz, face + Math.PI); this._reserve(px, pz, 0.3); continue; }
            if (D.trees && roll < 0.5 && car) { this._put(D.trees[Math.floor(R() * D.trees.length)], px, y, pz, R() * 6.28, 0.85 + R() * 0.3); this._reserve(px, pz, 0.5); continue; }
            if (D.terrace && roll < 0.85 && this._free(px + nx * side * 1.2, pz + nz * side * 1.2, 1.2)) {
              // terrasse de café : parasol, table et chaises
              this._put('cc-detail-parasol-' + (R() < 0.5 ? 'a' : 'b'), px, y, pz, face);
              this._put('fu-Table', px, y, pz, face);
              for (let k = 0; k < 2; k++) { const a = face + (k ? Math.PI : 0) + Math.PI / 2; this._put('fu-Chair', px + Math.sin(a) * 0.7, y, pz + Math.cos(a) * 0.7, a + Math.PI); }
              this._reserve(px, pz, 1.0); continue;
            }
            if (D.stalls && !car && roll < 0.6) {
              const st = D.stalls[Math.floor(R() * D.stalls.length)];
              this._put(st, px, y, pz, face); this._reserve(px, pz, 0.9);
              // marchandise posée devant l'étal
              const g = D.goods[Math.floor(R() * D.goods.length)];
              this._put(g, px - nx * side * 0.9 + ux * 0.6, y, pz - nz * side * 0.9 + uz * 0.6, R() * 6.28);
              continue;
            }
            const g = D.goods[Math.floor(R() * D.goods.length)];
            this._put(g, px, y, pz, face + (R() - 0.5) * 0.6); this._reserve(px, pz, 0.4);
            if (D.wall && R() < (this.style === 'tokyo' ? 0.2 : 0.6)) this._put(D.wall, px + ux * 0.8, y + 2.6, pz + uz * 0.8, face);
          }
          // toiles tendues au-dessus des ruelles du souk
          if (D.canopy && !car && w < 7 && R() < 0.5 && W.occ && !W.free(cx + nx * (w / 2 + 1.2), cz + nz * (w / 2 + 1.2)) && !W.free(cx - nx * (w / 2 + 1.2), cz - nz * (w / 2 + 1.2))) canopies.push({ x: cx, z: cz, ux, uz, w: w + 1.4, y: groundY(cx, cz) });
        }
        carry = 0;
      }
    }
    // grandes places (Jemaa el-Fna, Sandaga) : îlots d'étals avec lanternes, comme un marché
    if (D.plaza && W.occ) {
      for (let gx = -70; gx <= 70; gx += 6.5) for (let gz = -70; gz <= 70; gz += 6.5) {
        const px = sp.x + gx + (R() - 0.5) * 3, pz = sp.z + gz + (R() - 0.5) * 3;
        if (R() > 0.42 || !clear(px, pz, 5)) continue;
        if (!this._free(px, pz, 3)) continue; // loin des murs et des rues étroites
        const y = groundY(px, pz), a = R() * 6.28;
        const st = D.stalls[Math.floor(R() * D.stalls.length)];
        this._put(st, px, y, pz, a); this._reserve(px, pz, 1.0);
        for (let k = 0; k < 2; k++) { const b = a + (k ? 0.9 : -0.9); this._put(D.goods[Math.floor(R() * D.goods.length)], px + Math.sin(b) * 1.5, y, pz + Math.cos(b) * 1.5, R() * 6.28); }
        if (D.wall) this._put(D.wall, px, y + 2.2, pz, a);
        this.standSpots = (this.standSpots || []).concat([[px + Math.sin(a) * 1.8, pz + Math.cos(a) * 1.8, a + Math.PI]]);
      }
    }
    // feux tricolores aux carrefours
    if (D.junction) for (const list of junctions.values()) {
      if (list.length < 3) continue;
      for (const [e, ux, uz, w] of list.slice(0, 2)) {
        const px = e[0] + (-uz) * (w / 2 + 0.8), pz = e[1] + ux * (w / 2 + 0.8);
        if (this._free(px, pz, 0.3) && clear(px, pz, 2)) { this._put(D.junction, px, groundY(px, pz), pz, Math.atan2(ux, uz)); this._reserve(px, pz, 0.3); }
      }
    }
    await this._build();
    if (canopies.length) this._canopies(canopies.slice(0, 140));
    // voitures et foule
    const carRoads = roads.filter((r) => CAR_ROADS.has(r.cls) && !FOOT.test(r.cls));
    for (const c of D.cars) await this._fleet(c, carRoads, { count: c === 'pt-Bus' ? 2 : Math.max(2, Math.round((D.carCount || 12) / D.cars.length)), speed: [5, 9] });
    await this._crowd(roads, D.crowd, keepClear);
  }

  async _build() {
    for (const [name, mats] of this.inst) {
      const a = await loadAsset(name);
      if (!a) continue;
      const mesh = new THREE.InstancedMesh(a.geo, a.mats.length === 1 ? a.mats[0] : a.mats, mats.length);
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = !/fd-|mv-Crate|fu-/.test(name); mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      // lanternes allumées
      if (/lantern/.test(name)) for (const m of [].concat(mesh.material)) { m.emissive = new THREE.Color(0xffb84a); m.emissiveIntensity = this.style === 'tokyo' ? 1.6 : 0.7; }
      this.group.add(mesh);
    }
  }

  // toiles de souk : bandes de tissu rayé qui pendent d'un mur à l'autre (un seul maillage)
  _canopies(list) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const cols = [['#c8572a', '#f0d79a'], ['#2f6fa8', '#f2eee2'], ['#a8322a', '#e8b83a'], ['#3a8a5a', '#f0d79a']];
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { g.fillStyle = cols[k][i % 2]; g.fillRect(k * 16, i * 32, 16, 32); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const pos = [], uv = [];
    const seg = 8;
    for (const [n, q] of list.entries()) {
      const k = n % 4, depth = 1.3, nx = -q.uz, nz = q.ux;
      for (let s = 0; s < seg; s++) {
        const t0 = s / seg - 0.5, t1 = (s + 1) / seg - 0.5;
        const sag = (t) => 3.7 - (0.25 - t * t) * 1.6;
        const P = (t, dd) => [q.x + nx * t * q.w + q.ux * dd, q.y + sag(t), q.z + nz * t * q.w + q.uz * dd];
        const a = P(t0, -depth / 2), b = P(t1, -depth / 2), cc = P(t1, depth / 2), d = P(t0, depth / 2);
        pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
        const u0 = k / 4 + 0.01, u1 = (k + 1) / 4 - 0.01;
        uv.push(u0, t0 + 0.5, u0, t1 + 0.5, u1, t1 + 0.5, u0, t0 + 0.5, u1, t1 + 0.5, u1, t0 + 0.5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp(), side: THREE.DoubleSide }));
    m.castShadow = true; m.receiveShadow = true;
    this.group.add(m);
  }

  async _fleet(name, roads, { count, speed }) {
    if (!roads.length) return;
    const a = await loadAsset(name);
    if (!a) return;
    const mesh = new THREE.InstancedMesh(a.geo, a.mats.length === 1 ? a.mats[0] : a.mats, count);
    mesh.castShadow = true; mesh.frustumCulled = false;
    this.group.add(mesh);
    const sp = this.world.spawn || new THREE.Vector3();
    const near = roads.filter((r) => r.pts.some(([x, z]) => Math.hypot(x - sp.x, z - sp.z) < 160));
    const base = near.length ? near : roads;
    // les grandes avenues ont plus de circulation que les ruelles
    const list = base.flatMap((r) => ((r.w || 6) >= 10 ? [r, r, r, r] : [r]));
    for (let i = 0; i < count; i++) {
      const r = list[Math.floor(Math.random() * list.length)];
      const side = ((r.w || 6) / 4) * (Math.random() < 0.5 ? 1 : -1);
      this.movers.push({ mesh, i, road: r, seg: Math.floor(Math.random() * (r.pts.length - 1)), t: Math.random(), dir: side > 0 ? 1 : -1, v: speed[0] + Math.random() * (speed[1] - speed[0]), side });
    }
  }

  // foule : passants animés (Quaternius, vraie marche), quelques-uns arrêtés devant les étals
  async _crowd(roads, count, keepClear) {
    const W = this.world, sp = W.spawn || new THREE.Vector3();
    const walk = roads.filter((r) => r.pts.some(([x, z]) => Math.hypot(x - sp.x, z - sp.z) < 120));
    if (!walk.length || !count) return;
    const names = PEOPLE[this.style] || PEOPLE.any;
    const models = {};
    await Promise.all(names.map(async (n) => { try { models[n] = await loader.loadAsync(URL(n)); } catch (_) {} }));
    const ok = names.filter((n) => models[n]);
    if (!ok.length) return;
    const tints = this.style === 'medina' ? [0xf1ead8, 0xd18a2c, 0x2f4f86, 0x7a2433, 0x3a6a4a, 0xc8b490] : this.style === 'tokyo' ? [0x2a2a30, 0xf2f2ee, 0x3d5a85, 0xc8b48a, 0x5a6440, 0xe2b12a] : [0x2a3550, 0xf2f2ee, 0x8a1c24, 0x5a6440, 0xc8b48a, 0x24304e];
    for (let i = 0; i < count; i++) {
      const name = ok[i % ok.length], src = models[name];
      const root = cloneSkinned(src.scene);
      const tint = new THREE.Color(tints[i % tints.length]);
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.frustumCulled = false;
        o.material = [].concat(o.material).map((m, k) => { const t = toon(m); if (k === 0 || /shirt|cloth|dress|top|body/i.test(m.name || '')) { if (/shirt|cloth|dress|top/i.test(m.name || '')) t.color.lerp(tint, 0.65); } return t; });
        if (o.material.length === 1) o.material = o.material[0];
      });
      const box = new THREE.Box3().setFromObject(root), h = box.max.y - box.min.y || 1;
      root.scale.setScalar((1.58 + Math.random() * 0.24) / h);
      const mixer = new THREE.AnimationMixer(root);
      const clip = (re) => src.animations.find((c) => re.test(c.name));
      const stand = Math.random() < (this.standSpots && this.standSpots.length ? 0.45 : 0.25);
      const c = stand ? clip(/Idle|Standing/) : clip(/_Walk$/);
      if (c) { const a = mixer.clipAction(c); a.play(); a.time = Math.random() * c.duration; }
      const r = walk[Math.floor(Math.random() * walk.length)];
      const wkr = { root, mixer, road: r, seg: Math.floor(Math.random() * (r.pts.length - 1)), t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, v: 1.05 + Math.random() * 0.35, side: (Math.random() - 0.5) * Math.max(1, (r.w || 3) * 0.6), stand, acc: 0, k: i };
      this._placeWalker(wkr, 0);
      // clients arrêtés devant les étals de la place
      if (stand && this.standSpots && this.standSpots.length) {
        const [x, z, a] = this.standSpots.splice(Math.floor(Math.random() * this.standSpots.length), 1)[0];
        wkr.fixed = true; root.position.set(x, W.groundAt(x, z, 2) ?? 0, z); root.rotation.y = a;
      }
      if (keepClear.some((p) => p.distanceTo(root.position) < 2)) wkr.t = (wkr.t + 0.5) % 1;
      this.group.add(root);
      this.walkers.push(wkr);
    }
  }

  _placeWalker(a, dt) {
    const pts = a.road.pts;
    let [ax, az] = pts[a.seg], [bx, bz] = pts[a.seg + 1];
    let L = Math.hypot(bx - ax, bz - az) || 1;
    if (!a.stand) {
      a.t += (a.v * dt / L) * a.dir;
      if (a.t > 1 || a.t < 0) {
        a.seg += a.dir;
        if (a.seg < 0 || a.seg >= pts.length - 1) { a.dir *= -1; a.seg = Math.max(0, Math.min(pts.length - 2, a.seg)); }
        a.t = a.dir > 0 ? 0 : 1;
        [ax, az] = pts[a.seg]; [bx, bz] = pts[a.seg + 1]; L = Math.hypot(bx - ax, bz - az) || 1;
      }
    }
    const dx = (bx - ax) / L * a.dir, dz = (bz - az) / L * a.dir;
    const x = ax + (bx - ax) * a.t + dz * a.side, z = az + (bz - az) * a.t - dx * a.side;
    if (a.y === undefined || Math.random() < 0.05) { const g = this.world.groundAt(x, z, (a.y || 0) + 1); a.y = g ?? a.y ?? 0; }
    a.root.position.set(x, a.y, z);
    const want = a.stand ? Math.atan2(-dz, dx) : Math.atan2(dx, dz);
    a.root.rotation.y = want;
  }

  update(dt, player) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const dirty = new Set();
    for (const a of this.movers) {
      const pts = a.road.pts;
      let [ax, az] = pts[a.seg], [bx, bz] = pts[a.seg + 1];
      let L = Math.hypot(bx - ax, bz - az) || 1;
      // les voitures ralentissent près du joueur
      const slow = player && a.x !== undefined && Math.hypot(player.x - a.x, player.z - a.z) < 6 ? 0.15 : 1;
      a.t += (a.v * slow * dt / L) * a.dir;
      if (a.t > 1 || a.t < 0) {
        a.seg += a.dir;
        if (a.seg < 0 || a.seg >= pts.length - 1) { a.dir *= -1; a.side *= -1; a.seg = Math.max(0, Math.min(pts.length - 2, a.seg)); }
        a.t = a.dir > 0 ? 0 : 1;
        [ax, az] = pts[a.seg]; [bx, bz] = pts[a.seg + 1]; L = Math.hypot(bx - ax, bz - az) || 1;
      }
      const dx = (bx - ax) / L * a.dir, dz = (bz - az) / L * a.dir;
      const x = ax + (bx - ax) * a.t + dz * Math.abs(a.side), z = az + (bz - az) * a.t - dx * Math.abs(a.side);
      a.x = x; a.z = z;
      if (a.y === undefined || Math.random() < 0.08) { const g = this.world.groundAt(x, z, (a.y || 0) + 1); if (g !== null) a.y = g; }
      p.set(x, (a.y || 0) + 0.03, z);
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      m4.compose(p, q, one);
      a.mesh.setMatrixAt(a.i, m4);
      dirty.add(a.mesh);
    }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
    // passants : animation pleine de près, allégée au loin, cachés très loin
    this._f = (this._f || 0) + 1;
    for (const a of this.walkers) {
      const far = player ? Math.hypot(player.x - a.root.position.x, player.z - a.root.position.z) : 0;
      a.root.visible = far < 110;
      a.acc += dt;
      if (far > 45 && (this._f + a.k) % 4) continue;
      if (!a.fixed) this._placeWalker(a, a.acc);
      if (a.root.visible) a.mixer.update(a.acc);
      a.acc = 0;
    }
  }

  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); }); }
}
