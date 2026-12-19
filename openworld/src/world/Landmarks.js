// Repères célèbres posés à leur vraie position GPS sur la carte libre (OpenStreetMap ne donne que des volumes) :
// la tour de Tokyo, visible au bout de l'avenue Daimon-dōri, et la grande porte rouge du Daimon de Zōjō-ji,
// sous laquelle on passe. Modèles construits ici (aucun fichier à télécharger), même rendu toon que la ville.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toonRamp } from '../shaders/AnimePipeline.js';

const ORANGE = new THREE.Color(0xf2552c), WHITE = new THREE.Color(0xf4efe6), RED = new THREE.Color(0xc8321e), ROOF = new THREE.Color(0x3c3f48);

// une poutre (boîte) de a à b, épaisseur t, colorée
function beam(a, b, t, color) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.BoxGeometry(t, L, t);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, color);
}
function box(w, h, d, x, y, z, color) { return paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color); }
function paint(g, color) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

// Tour de Tokyo (333 m) : quatre pieds en treillis qui se rejoignent, bandes orange et blanches,
// grand observatoire à 150 m et observatoire du sommet à 250 m, antenne.
function tokyoTower() {
  const parts = [];
  const H = 333, levels = 24;
  const half = (y) => y < 150 ? 44 * Math.pow(1 - y / 175, 1.35) + 6 : y < 250 ? 6.2 - (y - 150) * 0.03 : 3.2 - (y - 250) * 0.03; // demi-largeur
  const bandColor = (y) => (Math.floor(y / 333 * 11) % 2 ? WHITE : ORANGE);
  let prev = null;
  for (let i = 0; i <= levels; i++) {
    const y = (i / levels) * 250, h = half(y);
    const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => new THREE.Vector3(x, y, z));
    if (prev) {
      const col = bandColor(y);
      const t = Math.max(0.8, h * 0.06);
      for (let k = 0; k < 4; k++) {
        const a0 = prev[k], b0 = prev[(k + 1) % 4], a1 = corners[k], b1 = corners[(k + 1) % 4];
        parts.push(beam(a0, a1, t * 1.6, col));                 // pied
        parts.push(beam(a0, b1, t * 0.6, col), beam(b0, a1, t * 0.6, col)); // croisillons
        parts.push(beam(a1, b1, t * 0.7, col));                 // ceinture
      }
    }
    prev = corners;
  }
  // observatoires
  parts.push(box(22, 10, 22, 0, 150, 0, WHITE), box(24, 1.5, 24, 0, 145, 0, ORANGE), box(24, 1.5, 24, 0, 155.5, 0, ORANGE));
  parts.push(box(11, 6, 11, 0, 250, 0, WHITE), box(12, 1, 12, 0, 247, 0, ORANGE));
  // flèche et antenne
  for (let y = 253; y < H; y += 10) parts.push(box(2.2 - (y - 253) * 0.02, 10, 2.2 - (y - 253) * 0.02, 0, y + 5, 0, bandColor(y)));
  return mergeGeometries(parts, false);
}

// Daimon de Zōjō-ji : portail rouge qui enjambe l'avenue (piliers, linteaux, toit de tuiles gris foncé)
function daimonGate(span) {
  const parts = [], W = span + 4, Hp = 8.5, d = 5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(1.1, Hp, 1.1, sx * (W / 2 - 0.8), Hp / 2, sz * (d / 2 - 0.6), RED));
  // piliers centraux plus fins (le Daimon a trois passages) mais en dehors de la chaussée : seulement aux bords
  parts.push(box(W, 1.0, 1.2, 0, Hp - 0.5, d / 2 - 0.6, RED), box(W, 1.0, 1.2, 0, Hp - 0.5, -(d / 2 - 0.6), RED));
  parts.push(box(W, 0.7, d, 0, Hp + 0.35, 0, RED));
  parts.push(box(W - 1.5, 0.5, 0.4, 0, Hp - 2.2, d / 2 - 0.6, RED), box(W - 1.5, 0.5, 0.4, 0, Hp - 2.2, -(d / 2 - 0.6), RED));
  // toit : deux pans inclinés qui débordent, faîtage
  const roofL = new THREE.BoxGeometry(W + 3, 0.6, d / 2 + 1.6);
  const r1 = roofL.clone().rotateX(0.42).translate(0, Hp + 1.9, -(d / 4 + 0.5));
  const r2 = roofL.clone().rotateX(-0.42).translate(0, Hp + 1.9, d / 4 + 0.5);
  parts.push(paint(r1, ROOF), paint(r2, ROOF), box(W + 3.4, 0.8, 0.9, 0, Hp + 2.75, 0, ROOF));
  return mergeGeometries(parts, false);
}

export class Landmarks {
  constructor({ city, world }) { this.city = city; this.world = world; this.group = new THREE.Group(); this.group.name = 'landmarks'; }

  start() {
    const { city, world } = this;
    if (!city.landmarks || world.kind !== 'open' || !world.toLocal) return this;
    for (const L of city.landmarks) {
      const p = world.toLocal(L.lat, L.lon);
      if (L.kind === 'tokyoTower') {
        // très loin : pas de brume (sinon invisible), mais une teinte de crépuscule pour qu'elle reste dans le ciel
        const fogC = new THREE.Color(city.fog || 0x8a6e86);
        const g = tokyoTower();
        const c = g.attributes.color;
        for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.75 + fogC.r * 0.25, c.getY(i) * 0.75 + fogC.g * 0.25, c.getZ(i) * 0.75 + fogC.b * 0.25);
        const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), fog: false, emissive: 0xff7a3a, emissiveIntensity: 0.28 }));
        m.position.set(p.x, 0, p.z); m.name = L.name;
        this.group.add(m);
        this.tower = m;
        // au départ, le héros regarde la tour
        if (city.faceLandmark === L.kind && world.spawn) world.spawnYaw = Math.atan2(-(p.x - world.spawn.x), -(p.z - world.spawn.z));
      } else if (L.kind === 'daimonGate') {
        // la porte enjambe la rue la plus proche : on prend sa direction et sa largeur
        const road = nearestRoad(world.roads || [], p.x, p.z);
        const span = road ? Math.max(10, road.w + 6) : 16;
        const g = daimonGate(span);
        const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() }));
        m.castShadow = m.receiveShadow = true;
        const yaw = road ? Math.atan2(road.dz, road.dx) : (L.yaw || 0);
        const cx = road ? road.x : p.x, cz = road ? road.z : p.z;
        m.position.set(cx, 0, cz); m.rotation.y = -yaw - Math.PI / 2; m.name = L.name; // la largeur de la porte barre la rue
        this.group.add(m);
        // piliers : on ne passe pas au travers
        if (world.occ && world._cell) {
          const ux = Math.cos(yaw), uz = Math.sin(yaw), vx = -uz, vz = ux, W = span + 4;
          for (const s of [-1, 1]) for (const t of [-1, 1]) {
            const px = cx + vx * s * (W / 2 - 0.8) + ux * t * 1.9, pz = cz + vz * s * (W / 2 - 0.8) + uz * t * 1.9;
            for (let dx = -0.75; dx <= 0.75; dx += 0.25) for (let dz = -0.75; dz <= 0.75; dz += 0.25) { const k = world._cell(px + dx, pz + dz); if (k >= 0) world.occ[k] = 1; }
          }
        }
      }
    }
    world.group.add(this.group);
    return this;
  }
}

function nearestRoad(roads, x, z) {
  let best = null;
  for (const r of roads) {
    if (/footway|steps|path|cycleway/.test(r.cls)) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(qx - x, qz - z);
      if (!best || d < best.d) { const L = Math.sqrt(L2); best = { d, x: qx, z: qz, dx: dx / L, dz: dz / L, w: r.w }; }
    }
  }
  return best && best.d < 25 ? best : null;
}
