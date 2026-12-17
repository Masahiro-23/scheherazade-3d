// Vie de rue légère : décors posés devant les vrais commerces (étals, tables, lanternes) et quelques
// passants / véhicules qui circulent sur les vraies rues, en InstancedMesh (1 appel de dessin par type).
// Uniquement avec de vrais modèles .glb de public/props/ : si un fichier manque, ce décor n'est pas
// affiché (l'écran de diagnostic le signale), jamais remplacé par une forme géométrique.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MANIFEST, exists } from '../assets/assetManifest.js';

const loader = new GLTFLoader();
const DEG = Math.PI / 180, M_PER_DEG = 111319.49;
const CAR_ROADS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk', 'living_street']);
const WALK_ROADS = new Set(['pedestrian', 'footway', 'living_street', 'residential', 'service', 'path']);

// un .glb -> une géométrie + un matériau (pour InstancedMesh), taille ramenée à `size` mètres de long/haut
async function loadInstanceable(url, size, axis = 'y') {
  const g = await loader.loadAsync(url);
  g.scene.updateMatrixWorld(true);
  const geos = [], mats = [];
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geos.push(geo); mats.push(o.material);
  });
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, true);
  merged.computeBoundingBox();
  const b = merged.boundingBox, dim = axis === 'y' ? b.max.y - b.min.y : Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  const s = size / (dim || 1);
  merged.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  merged.scale(s, s, s);
  return { geo: merged, mat: mats.length === 1 ? mats[0] : mats };
}

// rues réelles du quartier (même fichier que la carte libre), dans le repère de la ville
export async function loadRoads(city) {
  try {
    const doc = await (await fetch(`geo/${city.geo}.json`)).json();
    const ox = (doc.lon0 - city.lon) * M_PER_DEG * Math.cos(city.lat * DEG), oz = (city.lat - doc.lat0) * M_PER_DEG;
    return doc.segments.filter((s) => s.kind === 'road').map((s) => ({ cls: s.cls, pts: s.pts.map(([x, z]) => [x + ox, z + oz]) }));
  } catch (_) { return []; }
}

export class StreetLife {
  constructor({ scene, world, city, cityId }) {
    this.scene = scene; this.world = world; this.city = city; this.cityId = cityId;
    this.group = new THREE.Group(); scene.add(this.group);
    this.movers = [];
  }

  async start(npcs) {
    const P = MANIFEST.props.files;
    const roads = this.world.roads || (await loadRoads(this.city));
    // 1. décors devant les commerces où se tiennent les PNJ
    const propFor = { marrakech: ['spice_stall', 'lantern'], paris: ['cafe_table'], tokyo: ['lantern'] }[this.cityId] || [];
    for (const name of propFor) {
      if (!(await exists(P[name]))) continue;
      const g = await loader.loadAsync(P[name]);
      const box = new THREE.Box3().setFromObject(g.scene), h = box.max.y - box.min.y || 1;
      const target = name === 'lantern' ? 0.6 : name === 'cafe_table' ? 0.8 : 1.6;
      for (const n of npcs) {
        const o = g.scene.clone(true);
        o.scale.setScalar(target / h);
        const a = Math.random() * Math.PI * 2;
        const x = n.home.x + Math.cos(a) * 1.6, z = n.home.z + Math.sin(a) * 1.6;
        const y = this.world.groundAt(x, z, n.home.y) ?? n.home.y;
        o.position.set(x, y + (name === 'lantern' ? 2.4 : 0), z);
        o.rotation.y = a + Math.PI;
        o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
        this.group.add(o);
      }
    }
    // 2. véhicules et passants instanciés sur les vraies rues
    const carFile = this.cityId === 'tokyo' && (await exists(P.japanese_taxi)) ? P.japanese_taxi : P.car;
    await this._fleet(carFile, roads.filter((r) => CAR_ROADS.has(r.cls)), { count: 10, size: 4.3, axis: 'xz', speed: [5, 9] });
    await this._fleet(P.pedestrian, roads.filter((r) => WALK_ROADS.has(r.cls)), { count: 16, size: 1.7, axis: 'y', speed: [1.0, 1.5], side: 2.2 });
  }

  async _fleet(url, roads, { count, size, axis, speed, side = 1.6 }) {
    if (!roads.length || !(await exists(url))) return;
    const asset = await loadInstanceable(url, size, axis);
    if (!asset) return;
    const mesh = new THREE.InstancedMesh(asset.geo, asset.mat, count);
    mesh.castShadow = true; mesh.frustumCulled = false;
    this.group.add(mesh);
    const near = roads.filter((r) => r.pts.some(([x, z]) => Math.hypot(x, z) < 160));
    const list = near.length ? near : roads;
    for (let i = 0; i < count; i++) {
      const r = list[Math.floor(Math.random() * list.length)];
      this.movers.push({ mesh, i, road: r, seg: Math.floor(Math.random() * (r.pts.length - 1)), t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, v: speed[0] + Math.random() * (speed[1] - speed[0]), side: side * (Math.random() < 0.5 ? 1 : -1) });
    }
  }

  update(dt) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const dirty = new Set();
    for (const a of this.movers) {
      const pts = a.road.pts;
      let [ax, az] = pts[a.seg], [bx, bz] = pts[a.seg + 1];
      const L = Math.hypot(bx - ax, bz - az) || 1;
      a.t += (a.v * dt / L) * a.dir;
      if (a.t > 1 || a.t < 0) {
        a.seg += a.dir;
        if (a.seg < 0 || a.seg >= pts.length - 1) { a.dir *= -1; a.seg = Math.max(0, Math.min(pts.length - 2, a.seg)); a.t = a.dir > 0 ? 0 : 1; }
        else a.t = a.dir > 0 ? 0 : 1;
        [ax, az] = pts[a.seg]; [bx, bz] = pts[a.seg + 1];
      }
      const dx = (bx - ax) / L * a.dir, dz = (bz - az) / L * a.dir;
      const x = ax + (bx - ax) * a.t + dz * a.side * 0.5, z = az + (bz - az) * a.t - dx * a.side * 0.5;
      // sol : seulement de temps en temps (raycast coûteux sur les tuiles)
      if (!a.y || Math.random() < 0.08) { const g = this.world.groundAt(x, z, (a.y || 0) + 1); if (g !== null) a.y = g; }
      p.set(x, a.y || 0, z);
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      m4.compose(p, q, one);
      a.mesh.setMatrixAt(a.i, m4);
      dirty.add(a.mesh);
    }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
}
