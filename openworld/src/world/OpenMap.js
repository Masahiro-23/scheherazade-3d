// Carte libre et gratuite, utilisée quand Google 3D n'est pas disponible (pas de clé, pas de facturation,
// hors ligne). Ce sont les vrais bâtiments et les vraies rues du quartier (Overture Maps = OpenStreetMap +
// empreintes de bâtiments), livrés avec le jeu dans public/geo/<id>.json (+ .glb extrudé).
// Ce ne sont pas des cubes posés au hasard : chaque volume est l'empreinte réelle d'un bâtiment.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { toonRamp } from '../shaders/AnimePipeline.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const DEG = Math.PI / 180, M_PER_DEG = 111319.49, CELL = 0.5;
const WALK_W = { pedestrian: 4.5, footway: 2.4, living_street: 4.5, residential: 6, unclassified: 6, service: 3.4, steps: 2.4, path: 2, cycleway: 2.4, tertiary: 8, secondary: 9, primary: 10, track: 3, unknown: 3, trunk: 11 };
const SUB_W = { alley: 2.6, sidewalk: 2.2, crosswalk: 3 };

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
export function placeKind(cat) {
  if (!cat) return null;
  if (/restaurant|cafe|coffee|eatery|bar|tea|juice|bakery|dessert|ice_cream|food/.test(cat)) return 'café / restaurant';
  if (/market|grocer|fruit|spice|butcher/.test(cat)) return 'marché';
  if (/store|shop|boutique|craft|gift|souvenir|apparel|jewel|antique|carpet|book|florist|shopping/.test(cat)) return 'boutique';
  return null;
}

export class OpenMap {
  constructor({ city }) {
    this.kind = 'open';
    this.city = city; this.lat0 = city.lat; this.lon0 = city.lon;
    this.group = new THREE.Group();
    this.collision = [];
    this.places = [];
  }

  toLocal(lat, lon) { return { x: (lon - this.lon0) * M_PER_DEG * Math.cos(this.lat0 * DEG), z: (this.lat0 - lat) * M_PER_DEG }; }

  async start(onProgress) {
    const id = this.city.geo;
    const [doc, gltf] = await Promise.all([
      fetch(`geo/${id}.json`).then((r) => { if (!r.ok) throw new Error('carte ' + id); return r.json(); }),
      new GLTFLoader().loadAsync(`geo/${id}.glb`),
    ]);
    onProgress && onProgress(0.6);
    // le fichier est centré sur son propre point : on le décale sur le point GPS de la ville
    const o = this.toLocal(doc.lat0, doc.lon0);
    this.ox = o.x; this.oz = o.z; this.R = doc.limit || 230;
    const P = this.city.palette;
    const walls = P.wall.map((c) => new THREE.Color(c)), roof = new THREE.Color(P.roof);

    // 1. bâtiments : toutes les empreintes fusionnées en un seul maillage (1 appel de dessin = 60 FPS)
    const geos = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((m) => {
      if (!m.isMesh) return;
      let g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      if (g.index) g = g.toNonIndexed();
      const wall = walls[hash(m.name || String(geos.length)) % walls.length];
      const n = g.attributes.normal, cnt = g.attributes.position.count, col = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) {
        const c = n.getY(i) > 0.7 ? roof : wall;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
      geos.push(g);
    });
    const merged = mergeGeometries(geos, false);
    merged.translate(this.ox, 0, this.oz);
    merged.computeBoundsTree();
    const bmat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
    const buildings = new THREE.Mesh(merged, bmat);
    buildings.castShadow = buildings.receiveShadow = true;
    this.group.add(buildings);
    this.collision.push(buildings);

    // 2. sol + rubans de rues (géométrie construite depuis les tracés réels)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(this.R * 2 + 400, this.R * 2 + 400), new THREE.MeshToonMaterial({ color: P.ground, gradientMap: toonRamp() }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(this.ox, 0, this.oz); ground.receiveShadow = true;
    this.group.add(ground);
    this.ground = ground;
    const pos = [];
    this.roads = [];
    for (const s of doc.segments) {
      if (s.kind !== 'road') continue;
      const w = (SUB_W[s.sub] || WALK_W[s.cls] || 3) * (s.cls === 'footway' || s.cls === 'pedestrian' ? 0.8 : 0.7);
      const pts = s.pts.map(([x, z]) => [x + this.ox, z + this.oz]);
      this.roads.push({ pts, w, cls: s.cls });
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
        pos.push(ax + nx, 0, az + nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz, ax + nx, 0, az + nz, bx - nx, 0, bz - nz, ax - nx, 0, az - nz);
      }
    }
    if (pos.length) {
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      rg.computeVertexNormals();
      const rm = new THREE.Mesh(rg, new THREE.MeshToonMaterial({ color: P.road, gradientMap: toonRamp(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
      rm.position.y = 0.02; rm.receiveShadow = true;
      this.group.add(rm);
    }

    // 3. grille de collision 0,5 m : bâtiments pleins, ruelles du souk recreusées
    const R = this.R, n = (this.n = Math.ceil((R * 2) / CELL));
    const occ = (this.occ = new Uint8Array(n * n));
    this.footprints = doc.buildings.map((b) => b.pts.map(([x, z]) => [x, z]));
    for (const pts of this.footprints) rasterPoly(pts, R, n, (i) => { occ[i] = 1; });
    for (const s of doc.segments) {
      if (s.kind !== 'road') continue;
      const w = SUB_W[s.sub] || WALK_W[s.cls];
      if (w) rasterLine(s.pts, Math.min(w, 4.5), R, n, (i) => { occ[i] = 0; });
    }
    // 4. commerces réels (cafés, marchés, boutiques) pour placer les PNJ
    this.places = (doc.places || []).map((p) => ({ x: p.x + this.ox, z: p.z + this.oz, name: p.name || '', cat: p.cat || '', type: placeKind(p.cat) }))
      .filter((p) => p.type && this.walkable(p.x, p.z, 3) !== null);
    // départ : le point GPS de la ville (ramené dans la zone couverte), dans une rue ouverte
    const lim = this.R - 30;
    const sx = this.ox + THREE.MathUtils.clamp(-this.ox, -lim, lim), sz = this.oz + THREE.MathUtils.clamp(-this.oz, -lim, lim);
    this.spawn = this.nearestFree(sx, sz) || new THREE.Vector3(this.ox, 0, this.oz);
    this.attributionText = '© OpenStreetMap contributors, Overture Maps Foundation (ODbL)';
  }

  // index de cellule pour un point local (ville) ; -1 hors carte
  _cell(x, z) {
    const lx = x - this.ox, lz = z - this.oz;
    const i = Math.floor((lx + this.R) / CELL), j = Math.floor((lz + this.R) / CELL);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }
  free(x, z) { const c = this._cell(x, z); return c >= 0 && !this.occ[c]; }

  // point libre le plus proche (cherche en spirale jusqu'à r mètres)
  walkable(x, z, r = 12) {
    for (let d = 0; d <= r; d += CELL) {
      const steps = Math.max(1, Math.round(d * 4));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.free(px, pz) && this.free(px + 0.4, pz) && this.free(px - 0.4, pz) && this.free(px, pz + 0.4) && this.free(px, pz - 0.4)) return new THREE.Vector3(px, 0, pz);
      }
    }
    return null;
  }
  // point libre le plus proche qui fait partie d'un grand espace (pas une cour fermée)
  nearestFree(x, z) {
    for (let d = 0; d <= 80; d += 2) {
      const steps = Math.max(1, Math.round(d * 1.5));
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const p = this.walkable(x + Math.cos(a) * d, z + Math.sin(a) * d, 1);
        if (p && this._regionSize(p.x, p.z, 4000) >= 4000) return p;
      }
    }
    return this.walkable(x, z, 60);
  }

  // taille (en cellules) de la zone libre connectée, plafonnée à `cap`
  _regionSize(x, z, cap) {
    const start = this._cell(x, z); if (start < 0 || this.occ[start]) return 0;
    const n = this.n, seen = new Set([start]), q = [start];
    while (q.length && seen.size < cap) {
      const c = q.pop(), i = c % n, j = (c / n) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const k = jj * n + ii; if (!this.occ[k] && !seen.has(k)) { seen.add(k); q.push(k); }
      }
    }
    return seen.size;
  }

  groundAt() { return 0; }

  blocked(x0, z0, x1, z1) {
    const r = 0.3;
    return !(this.free(x1, z1) && this.free(x1 + r, z1) && this.free(x1 - r, z1) && this.free(x1, z1 + r) && this.free(x1, z1 - r));
  }

  update() {}
  attribution() { return { logo: null, text: this.attributionText }; }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}

function rasterPoly(pts, R, n, cb) {
  let minZ = Infinity, maxZ = -Infinity;
  for (const q of pts) { if (q[1] < minZ) minZ = q[1]; if (q[1] > maxZ) maxZ = q[1]; }
  const toI = (v) => Math.floor((v + R) / CELL);
  for (let j = Math.max(0, toI(minZ)); j <= Math.min(n - 1, toI(maxZ)); j++) {
    const z = -R + (j + 0.5) * CELL, xs = [];
    for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) {
      const a = pts[i], c = pts[k];
      if ((a[1] > z) !== (c[1] > z)) xs.push(a[0] + (z - a[1]) / (c[1] - a[1]) * (c[0] - a[0]));
    }
    xs.sort((u, v) => u - v);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      const i0 = Math.max(0, Math.ceil((xs[s] + R) / CELL - 0.5)), i1 = Math.min(n - 1, Math.floor((xs[s + 1] + R) / CELL - 0.5));
      for (let i = i0; i <= i1; i++) cb(j * n + i);
    }
  }
}

function rasterLine(pts, w, R, n, cb) {
  const r = w / 2, toI = (v) => Math.floor((v + R) / CELL);
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    const i0 = Math.max(0, toI(Math.min(ax, bx) - r)), i1 = Math.min(n - 1, toI(Math.max(ax, bx) + r));
    const j0 = Math.max(0, toI(Math.min(az, bz) - r)), j1 = Math.min(n - 1, toI(Math.max(az, bz) + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -R + (i + 0.5) * CELL, z = -R + (j + 0.5) * CELL;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const ex = ax + dx * t - x, ez = az + dz * t - z;
      if (ex * ex + ez * ez <= r * r) cb(j * n + i);
    }
  }
}
