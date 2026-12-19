// Carte libre et gratuite, utilisée quand Google 3D n'est pas disponible (pas de clé, pas de facturation,
// hors ligne). Ce sont les vrais bâtiments et les vraies rues du quartier (Overture Maps = OpenStreetMap +
// empreintes de bâtiments), livrés avec le jeu dans public/geo/<id>.json (+ .glb extrudé).
// Ce ne sont pas des cubes posés au hasard : chaque volume est l'empreinte réelle d'un bâtiment.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { toonRamp } from '../shaders/AnimePipeline.js';
import { STYLE_OF, facadeMaterial, facadeAtlas, GROUND_OF, groundTex, roadTex, zebraTex } from './Facades.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const DEG = Math.PI / 180, M_PER_DEG = 111319.49, CELL = 0.5;
const WALK_W = { pedestrian: 4.5, footway: 2.4, living_street: 4.5, residential: 6, unclassified: 6, service: 3.4, steps: 2.4, path: 2, cycleway: 2.4, tertiary: 8, secondary: 9, primary: 10, track: 3, unknown: 3, trunk: 11 };
const SUB_W = { alley: 2.6, sidewalk: 2.2, crosswalk: 3 };

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
export function placeKind(cat) {
  if (!cat) return null;
  if (/vending/.test(cat)) return 'distributeurs';
  if (/convenience/.test(cat)) return 'konbini';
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
      const hb = hash(m.name || String(geos.length));
      const wall = walls[hb % walls.length];
      const n = g.attributes.normal, p = g.attributes.position, cnt = p.count, col = new Float32Array(cnt * 3);
      const fuv = new Float32Array(cnt * 2), fac = new Float32Array(cnt);
      // façade peinte : u = distance le long du mur (normale de la face), v = hauteur
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3(), fn = new THREE.Vector3();
      for (let t = 0; t + 2 < cnt; t += 3) {
        a.fromBufferAttribute(p, t); b.fromBufferAttribute(p, t + 1); c3.fromBufferAttribute(p, t + 2);
        fn.subVectors(c3, b).cross(a.clone().sub(b)).normalize();
        const isRoof = Math.abs(fn.y) > 0.7;
        const L = Math.hypot(fn.x, fn.z) || 1, tx = -fn.z / L, tz = fn.x / L;
        for (let k = 0; k < 3; k++) {
          const i = t + k, cc = isRoof ? roof : wall;
          col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
          const px = p.getX(i) + this.ox, pz = p.getZ(i) + this.oz;
          fuv[i * 2] = px * tx + pz * tz; fuv[i * 2 + 1] = p.getY(i);
          fac[i] = isRoof ? -1 : hb % 4;
        }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('fuv', new THREE.BufferAttribute(fuv, 2));
      g.setAttribute('fac', new THREE.BufferAttribute(fac, 1));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'fuv', 'fac'].includes(k)) g.deleteAttribute(k);
      geos.push(g);
    });
    const merged = mergeGeometries(geos, false);
    merged.translate(this.ox, 0, this.oz);
    merged.computeBoundsTree();
    const style = (this.style = STYLE_OF[id] || 'medina');
    // brique / béton (Londres, Tokyo) : la peinture couvre tout le mur, l'enduit de palette ne se voit pas
    const bmat = facadeMaterial(style, toonRamp());
    const buildings = new THREE.Mesh(merged, bmat);
    buildings.castShadow = buildings.receiveShadow = true;
    this.group.add(buildings);
    this.collision.push(buildings);

    // 2. sol + rubans de rues (géométrie construite depuis les tracés réels)
    const gsize = this.R * 2 + 400;
    const gtex = groundTex(GROUND_OF[style] || 'cobble', P.ground).clone();
    gtex.needsUpdate = true; gtex.repeat.set(gsize / 4, gsize / 4);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(gsize, gsize), new THREE.MeshToonMaterial({ map: gtex, gradientMap: toonRamp() }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(this.ox, 0, this.oz); ground.receiveShadow = true;
    this.group.add(ground);
    this.ground = ground;
    // rues : asphalte avec lignes pour les voitures, dalles / pavés pour les piétons (souk : tout piéton)
    const FOOT = /footway|pedestrian|steps|path|cycleway|track/;
    const parts = { car: { pos: [], uv: [] }, foot: { pos: [], uv: [] } };
    const nodes = new Map(); const key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
    this.roads = [];
    for (const s of doc.segments) {
      if (s.kind !== 'road') continue;
      // largeur réelle si la carte la donne (width, ou nombre de voies), sinon une largeur type selon la classe
      const real = s.width || (s.lanes ? s.lanes * 3.1 + 1 : 0) || (this.city.roadWidths && this.city.roadWidths[s.cls]) || 0;
      const w = real || (SUB_W[s.sub] || WALK_W[s.cls] || 3) * (s.cls === 'footway' || s.cls === 'pedestrian' ? 0.8 : 0.7);
      const pts = s.pts.map(([x, z]) => [x + this.ox, z + this.oz]);
      this.roads.push({ pts, w, cls: s.cls });
      const kind = style !== 'medina' && style !== 'sidibou' && !FOOT.test(s.cls) && !s.sub ? 'car' : 'foot';
      const R0 = parts[kind];
      let along = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
        const v0 = along / 8, v1 = (along + L) / 8; along += L;
        R0.pos.push(ax + nx, 0, az + nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz, ax + nx, 0, az + nz, bx - nx, 0, bz - nz, ax - nx, 0, az - nz);
        R0.uv.push(0, v0, 0, v1, 1, v1, 0, v0, 1, v1, 1, v0);
      }
      if (kind === 'car') for (const [end, nxt] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
        const k = key(end[0], end[1]); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push({ end, nxt, w });
      }
    }
    for (const kind of ['car', 'foot']) {
      const R0 = parts[kind]; if (!R0.pos.length) continue;
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(R0.pos, 3));
      rg.setAttribute('uv', new THREE.Float32BufferAttribute(R0.uv, 2));
      rg.computeVertexNormals();
      const rtex = roadTex(kind, P.road);
      const rm = new THREE.Mesh(rg, new THREE.MeshToonMaterial({ map: rtex, gradientMap: toonRamp(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: kind === 'car' ? -2 : -1 }));
      rm.position.y = kind === 'car' ? 0.03 : 0.02; rm.receiveShadow = true;
      this.group.add(rm);
    }
    // passages piétons à chaque carrefour (comme à Shibuya)
    const zpos = [], zuv = [];
    for (const list of nodes.values()) {
      if (list.length < 3) continue;
      for (const { end, nxt, w } of list) {
        const dx = nxt[0] - end[0], dz = nxt[1] - end[1], L = Math.hypot(dx, dz); if (L < 9) continue;
        const ux = dx / L, uz = dz / L, px = -uz * w / 2, pz = ux * w / 2;
        const c0 = [end[0] + ux * (w / 2 + 1), end[1] + uz * (w / 2 + 1)], c1 = [c0[0] + ux * 3, c0[1] + uz * 3];
        zpos.push(c0[0] + px, 0, c0[1] + pz, c1[0] + px, 0, c1[1] + pz, c1[0] - px, 0, c1[1] - pz, c0[0] + px, 0, c0[1] + pz, c1[0] - px, 0, c1[1] - pz, c0[0] - px, 0, c0[1] - pz);
        zuv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0);
      }
    }
    if (zpos.length) {
      const zg = new THREE.BufferGeometry();
      zg.setAttribute('position', new THREE.Float32BufferAttribute(zpos, 3));
      zg.setAttribute('uv', new THREE.Float32BufferAttribute(zuv, 2));
      zg.computeVertexNormals();
      const zt = zebraTex(); zt.rotation = 0;
      const zm = new THREE.Mesh(zg, new THREE.MeshToonMaterial({ map: zt, transparent: true, gradientMap: toonRamp(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false }));
      zm.position.y = 0.04; zm.receiveShadow = true;
      this.group.add(zm);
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
    // point de départ choisi (ex. Daimon : le trottoir d'où l'on voit la tour de Tokyo au bout de l'avenue)
    if (this.city.spawnAt) { const q = this.toLocal(this.city.spawnAt[0], this.city.spawnAt[1]); this.spawn = this.nearestFree(q.x, q.z) || this.spawn; }
    // médinas : on démarre dans une vraie ruelle du souk (murs des deux côtés), pas au milieu de la place
    if (this.city.startInAlley) {
      let best = null;
      for (const r of this.roads) {
        if (r.w > 4.5 || r.w < 2.4) continue;
        for (let i = 0; i + 1 < r.pts.length; i++) {
          const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
          if (L < 20) continue;
          const cx = (ax + bx) / 2, cz = (az + bz) / 2, nx = -(bz - az) / L, nz = (bx - ax) / L, o = r.w / 2 + 1.2;
          const d = Math.hypot(cx - this.spawn.x, cz - this.spawn.z);
          if (d > 140 || this.free(cx + nx * o, cz + nz * o) || this.free(cx - nx * o, cz - nz * o) || !this.free(cx, cz)) continue;
          if ((!best || d < best.d) && this._regionSize(cx, cz, 4000) >= 4000) best = { d, x: cx, z: cz, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
        }
      }
      if (best) { this.spawn = new THREE.Vector3(best.x, 0, best.z); this.spawnYaw = best.yaw; } // regard dans l'axe de la ruelle
    }
    this.attributionText = /OpenStreetMap \(Overpass/.test(doc.release || '') ? '© OpenStreetMap contributors (ODbL)' : '© OpenStreetMap contributors, Overture Maps Foundation (ODbL)';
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
