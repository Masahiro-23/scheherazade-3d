// Life in the streets of the open world, all from free OpenStreetMap data:
// - shops and cafés become fruit stalls, terraces with tables, parasols and seated clients;
// - passers-by walk along the pavements, pause in front of shops, and wait when you are in the way;
// - cars and taxis drive on the real roads (one lane each way), stop for you, turn round at the end.
// Every kind of object is ONE InstancedMesh (one draw call), so it stays smooth on a phone.
import * as THREE from 'three';
import { WALK_R, clearAt, seedOf } from './citymap.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function rng(seed) { let s = seed % 2147483647 || 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function mergeColored(parts) {
  // parts: [geometry, hexColour] -> one geometry with vertex colours
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [g0, hex] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    c.set(hex);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };

// colours per country: clothes, taxis
const CLOTHES = ['#e85d5d', '#3d6fd6', '#f2c14e', '#4fae7a', '#f4f1ea', '#8a5bd1', '#2b2f3a', '#e98b3a', '#5ec2d6', '#d96aa7', '#7a5a3a', '#c9d3e6'];
const SKINS = { ja: ['#f6dcc6', '#f1d2b8'], zh: ['#f4d8c0', '#efcfb2'], ma: ['#d9a77f', '#c98f66', '#e8bf9a'], dz: ['#d9a77f', '#e8bf9a'], tn: ['#d9a77f', '#e8bf9a'], sn: ['#7a4a33', '#5e3826', '#8f5a3e'], def: ['#f2d3bd', '#e0b391', '#c98f66', '#8f5a3e'] };
const TAXI = { jp: '#2c3e66', shibuya: '#2c3e66', ma: '#d8c48e', fr: '#f4f1ea', eiffel: '#f4f1ea', gb: '#18181c', es: '#f4f4f4', de: '#efe6c4', cn: '#e8c23a', tn: '#f2d335', dz: '#f2d335', it: '#f4f4f4', sn: '#f2c41a' };
const CAR_COLS = ['#d64545', '#f4f4f0', '#3a3d46', '#2f63c9', '#9aa2ad', '#2a8a5a', '#e0b13a', '#f08a3a'];

export class StreetLife {
  constructor(world) {
    this.w = world;
    this.peds = []; this.cars = []; this.dots = [];
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.P = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0);
  }

  toon(hex, o = {}) { return new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: this.w.ramp, ...o }); }

  // a pile of instances for one geometry; returns the InstancedMesh
  instanced(geo, mat, list, colors) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    if (colors) { const c = new THREE.Color(); colors.forEach((h, i) => im.setColorAt(i, c.set(h))); im.instanceColor.needsUpdate = true; }
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    this.w.scene.add(im);
    return im;
  }
  mat4(x, y, z, yaw = 0, s = 1, sy) { const M = new THREE.Matrix4(); this.Q.setFromAxisAngle(this.Y, yaw); this.S.set(s, sy ?? s, s); this.P.set(x, y, z); return M.compose(this.P, this.Q, this.S); }

  build(avoid) {
    const W = this.w, grid = W.grid, def = W.def;
    // long straight streets cut in 8 m pieces, so the parts out of reach or under a building can be skipped
    const city = { ...W.city, roads: W.city.roads.map((r) => ({ ...r, pts: subdivide(r.pts, 8) })) };
    const rnd = rng(seedOf(def.id + '-life'));
    this.rnd = rnd;
    const lang = def.lang;
    const skins = SKINS[lang] || SKINS.def;
    this.skins = skins;
    // ---- 1. anchors in front of shops and cafés: free ground, back to a wall, room around
    const anchors = [];
    const far = (x, z, r) => anchors.every((a) => Math.hypot(a.x - x, a.z - z) > r) && avoid.every((a) => Math.hypot(a[0] - x, a[1] - z) > 3.2);
    const wallDir = (x, z) => {
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        for (let t = 0.5; t < 4.5; t += 0.5) if (grid.at(x + dx * t, z + dz * t)) { if (!best || t < best.t) best = { t, a }; break; }
      }
      return best;
    };
    const pois = (city.pois || []).filter((p) => Math.hypot(p.x, p.z) < WALK_R - 4).slice(0, 60);
    for (const p of pois) {
      if (anchors.length >= 22) break;
      let spot = null;
      for (let r = 0; r < 9 && !spot; r += 1) {
        const n = Math.max(1, Math.round(r * 5));
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
          if (!clearAt(grid, x, z, p.kind === 'cafe' ? 1.9 : 1.5) || !far(x, z, p.kind === 'cafe' ? 7 : 5)) continue;
          spot = [x, z]; break;
        }
      }
      if (!spot) continue;
      const wd = wallDir(spot[0], spot[1]);
      // the stall / terrace faces away from the wall (towards the street)
      const yaw = wd ? Math.atan2(-Math.cos(wd.a), -Math.sin(wd.a)) : rnd() * 6.28;
      anchors.push({ x: spot[0], z: spot[1], kind: p.kind, yaw, name: p.name });
    }
    this.anchors = anchors;
    const mats = {
      wood: this.toon('#8a5a36'), darkwood: this.toon('#5a3a22'), metal: this.toon('#3a3d44'), white: this.toon('#f4f1ea'),
    };
    // stalls
    const stall = { top: [], crate: [], fruit: [], fruitC: [], canopy: [], canopyC: [], pole: [], table: [], chair: [], parasol: [], parasolC: [] };
    const fruitCols = def.id === 'jp' || def.id === 'shibuya' ? ['#e8402e', '#f6b6cf', '#f2c14e', '#7cc24a'] : ['#f08a24', '#e8402e', '#f2d335', '#7cc24a', '#8a3a7a'];
    const awn = { ma: ['#c8402e', '#f2c14e'], tn: ['#2f6fd6', '#f4f1ea'], dz: ['#2a8a5a', '#f4f1ea'], fr: ['#b8202a', '#f4f1ea'], eiffel: ['#b8202a', '#f4f1ea'], gb: ['#1f5a3a', '#f4f1ea'], jp: ['#3a3f5c', '#f4f1ea'], shibuya: ['#e8402e', '#f4f1ea'], es: ['#e8a33a', '#f4f1ea'], de: ['#2f63c9', '#f4f1ea'], cn: ['#c8202a', '#f2c14e'], it: ['#2a7a4a', '#f4f1ea'], sn: ['#f2c14e', '#2a8a5a'] }[def.id] || ['#c8402e', '#f4f1ea'];
    const blocked = W.blocked;
    const seated = [];
    const standing = [];
    for (const a of anchors) {
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw);
      const loc = (lx, lz) => [a.x + lx * c + lz * s, a.z - lx * s + lz * c]; // local (x right, z forward) -> world
      if (a.kind === 'market' || a.kind === 'shop') {
        stall.top.push(this.mat4(a.x, 0, a.z, a.yaw));
        stall.canopy.push(this.mat4(a.x, 0, a.z, a.yaw)); stall.canopyC.push(awn[(anchors.indexOf(a)) % 2]);
        for (const [lx, lz] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) { const p = loc(lx, lz); stall.pole.push(this.mat4(p[0], 0, p[1], a.yaw)); }
        // crates of fruit on the table and on the ground in front
        const nc = a.kind === 'market' ? 3 : 2;
        for (let i = 0; i < nc; i++) {
          const lx = (i - (nc - 1) / 2) * 0.58;
          const p = loc(lx, 0.05); stall.crate.push(this.mat4(p[0], 0.82, p[1], a.yaw));
          const fc = a.kind === 'market' ? fruitCols[Math.floor(rnd() * fruitCols.length)] : ['#f4f1ea', '#d9b07a', '#c8402e', '#5ec2d6'][Math.floor(rnd() * 4)];
          for (let f = 0; f < 6; f++) { const q = loc(lx + (f % 3 - 1) * 0.14, 0.05 + (f < 3 ? -0.08 : 0.08)); stall.fruit.push(this.mat4(q[0], 1.0, q[1], 0, 1)); stall.fruitC.push(fc); }
        }
        if (a.kind === 'market') for (let i = 0; i < 2; i++) { const p = loc(-0.4 + i * 0.8, 0.85); stall.crate.push(this.mat4(p[0], 0, p[1], a.yaw + 0.2)); for (let f = 0; f < 6; f++) { const q = loc(-0.4 + i * 0.8 + (f % 3 - 1) * 0.14, 0.85 + (f < 3 ? -0.08 : 0.08)); stall.fruit.push(this.mat4(q[0], 0.2, q[1])); stall.fruitC.push(fruitCols[(i + f) % fruitCols.length]); } }
        // the seller behind the stall
        const sp = loc(0, -0.9); standing.push({ x: sp[0], z: sp[1], yaw: a.yaw });
        blocked.push([a.x, a.z, 1.15]);
      } else {
        // café terrace: 2 or 3 round tables, chairs, parasols; clients sitting, a waiter standing
        const nt = 2 + (rnd() < 0.5 ? 1 : 0);
        for (let i = 0; i < nt; i++) {
          const lx = (i - (nt - 1) / 2) * 2.1, lz = 0.2 + (i % 2) * 0.5;
          const p = loc(lx, lz);
          if (!clearAt(grid, p[0], p[1], 0.9)) continue;
          stall.table.push(this.mat4(p[0], 0, p[1], 0));
          stall.parasol.push(this.mat4(p[0], 0, p[1], rnd() * 6.28)); stall.parasolC.push(awn[i % 2]);
          for (const side of [-1, 1]) {
            const q = loc(lx + side * 0.62, lz);
            const yaw = a.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
            stall.chair.push(this.mat4(q[0], 0, q[1], yaw));
            if (rnd() < 0.62) seated.push({ x: q[0], z: q[1], yaw });
          }
          blocked.push([p[0], p[1], 1.0]);
        }
        const wp = loc(nt * 1.05 + 0.4, 0.6); if (clearAt(grid, wp[0], wp[1], 0.4)) standing.push({ x: wp[0], z: wp[1], yaw: a.yaw + Math.PI / 2, waiter: true });
      }
      this.dots.push({ x: a.x, z: a.z, kind: a.kind });
    }
    // geometries (made once)
    const topG = mergeColored([[at(new THREE.BoxGeometry(2.0, 0.08, 1.0), 0, 0.8, 0), '#9a6a40'], [at(new THREE.BoxGeometry(1.95, 0.7, 0.05), 0, 0.43, 0.47), '#7a4e2c']]);
    this.instanced(topG, this.toon('#ffffff', { vertexColors: true }), stall.top);
    const poleG = at(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6), 0, 1.15, 0);
    this.instanced(poleG, mats.darkwood, stall.pole);
    // striped canopy (a slanted roof, white stripes painted in a texture)
    const canG = new THREE.PlaneGeometry(2.3, 1.4, 1, 1); canG.rotateX(-Math.PI / 2 + 0.28); canG.translate(0, 2.3, 0.05);
    this.instanced(canG, this.toon('#ffffff', { map: stripeTex(), side: THREE.DoubleSide }), stall.canopy, stall.canopyC);
    const crateG = mergeColored([[at(new THREE.BoxGeometry(0.52, 0.18, 0.36), 0, 0.09, 0), '#b07a45'], [at(new THREE.BoxGeometry(0.54, 0.03, 0.38), 0, 0.16, 0), '#8a5a32']]);
    this.instanced(crateG, this.toon('#ffffff', { vertexColors: true }), stall.crate);
    this.instanced(new THREE.IcosahedronGeometry(0.075, 1), this.toon('#ffffff'), stall.fruit, stall.fruitC);
    const tableG = mergeColored([[at(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 16), 0, 0.74, 0), '#f4f1ea'], [at(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), 0, 0.37, 0), '#3a3d44'], [at(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), 0, 0.015, 0), '#3a3d44']]);
    this.instanced(tableG, this.toon('#ffffff', { vertexColors: true }), stall.table);
    const chairG = mergeColored([[at(new THREE.BoxGeometry(0.42, 0.04, 0.42), 0, 0.45, 0), '#c8402e'], [at(new THREE.BoxGeometry(0.42, 0.45, 0.04), 0, 0.68, -0.2), '#c8402e'], ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z]) => [at(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 5), x, 0.225, z), '#3a3d44'])]);
    this.instanced(chairG, this.toon('#ffffff', { vertexColors: true }), stall.chair);
    const paraG = new THREE.ConeGeometry(1.25, 0.45, 8, 1, true); paraG.translate(0, 2.35, 0);
    this.instanced(paraG, this.toon('#ffffff', { side: THREE.DoubleSide }), stall.parasol, stall.parasolC);
    this.instanced(at(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 5), 0, 1.15, 0), mats.metal, stall.parasol);

    // ---- 2. people: one body mesh (clothes colour per person), heads, hair
    const still = [...seated.map((p) => ({ ...p, sit: true })), ...standing];
    // ---- 3. passers-by on the pavements
    const paths = [];
    for (const r of city.roads) {
      const off = r.cars ? r.w / 2 + 0.9 : 0;
      for (const side of r.cars ? [-1, 1] : [0]) {
        const pts = [];
        for (let i = 0; i < r.pts.length; i++) {
          const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)];
          const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
          pts.push([r.pts[i][0] - dz / l * off * side, r.pts[i][1] + dx / l * off * side]);
        }
        // keep the walkable stretches
        let cur = [];
        const flush = () => { if (cur.length > 1 && pathLen(cur) > 12) paths.push(cur); cur = []; };
        for (const p of pts) { if (grid.at(p[0], p[1]) || Math.hypot(p[0], p[1]) > WALK_R - 2) flush(); else cur.push(p); }
        flush();
      }
    }
    this.paths = paths.map(densify).filter((p) => p.length > 1);
    const nPeds = Math.min(this.paths.length ? 28 : 0, 6 + this.paths.length * 2);
    for (let i = 0; i < nPeds; i++) {
      const path = this.paths[Math.floor(rnd() * this.paths.length)];
      const L = pathLen(path);
      this.peds.push({ path, L, s: rnd() * L, dir: rnd() < 0.5 ? 1 : -1, v: 0.95 + rnd() * 0.45, wait: 0, x: 0, z: 0, yaw: 0, phase: rnd() * 6, side: (rnd() - 0.5) * 0.8 });
    }
    const people = still.length + this.peds.length;
    this.nStill = still.length;
    this.still = still;
    if (people) {
      // a simple anime-style passer-by: legs, coat, arms, head, hair, all toon shaded
      const bodyG = mergeColored([
        [at(new THREE.CylinderGeometry(0.07, 0.06, 0.8, 6), -0.09, 0.4, 0), '#2b2f3a'], [at(new THREE.CylinderGeometry(0.07, 0.06, 0.8, 6), 0.09, 0.4, 0), '#2b2f3a'],
        [at(new THREE.CapsuleGeometry(0.19, 0.42, 3, 8), 0, 1.08, 0), '#ffffff'],
        [at(new THREE.CylinderGeometry(0.05, 0.045, 0.6, 5), -0.25, 1.06, 0), '#ffffff'], [at(new THREE.CylinderGeometry(0.05, 0.045, 0.6, 5), 0.25, 1.06, 0), '#ffffff'],
        [at(new THREE.BoxGeometry(0.13, 0.07, 0.24), -0.09, 0.035, 0.04), '#1b1626'], [at(new THREE.BoxGeometry(0.13, 0.07, 0.24), 0.09, 0.035, 0.04), '#1b1626'],
      ]);
      this.bodies = this.instanced(bodyG, this.toon('#ffffff', { vertexColors: true }), new Array(people).fill(new THREE.Matrix4()), Array.from({ length: people }, () => CLOTHES[Math.floor(rnd() * CLOTHES.length)]));
      const headG = mergeColored([[at(new THREE.SphereGeometry(0.15, 12, 10), 0, 1.6, 0), '#ffffff'], [at(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), 0, 1.44, 0), '#ffffff']]);
      this.heads = this.instanced(headG, this.toon('#ffffff', { vertexColors: true }), new Array(people).fill(new THREE.Matrix4()), Array.from({ length: people }, () => skins[Math.floor(rnd() * skins.length)]));
      const hairG = new THREE.SphereGeometry(0.162, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); hairG.translate(0, 1.62, -0.012);
      this.hairs = this.instanced(hairG, this.toon('#ffffff'), new Array(people).fill(new THREE.Matrix4()), Array.from({ length: people }, () => ['#1b1410', '#2a1c12', '#4a2e1c', '#7a5a3a', '#c9a46a', '#141214'][Math.floor(rnd() * 6)]));
      // the still ones are placed once
      still.forEach((p, i) => this.setPerson(i, p.x, p.sit ? -0.12 : 0, p.z, p.yaw, p.sit ? 0.86 : 1, 0, p.sit));
      for (const p of standing) blocked.push([p.x, p.z, 0.3]);
    }

    // ---- 4. cars and taxis on the real roads
    const lanes = [];
    for (const r of city.roads) {
      if (!r.cars || r.w < 5) continue;
      let cur = [];
      const flush = () => { if (cur.length > 1 && pathLen(cur) > 30) lanes.push(cur); cur = []; };
      for (const q of r.pts) { if (Math.hypot(q[0], q[1]) < WALK_R + 25) cur.push(q); else flush(); }
      flush();
    }
    this.lanes = lanes.map(densify);
    const nCars = Math.min(12, this.lanes.length * 2);
    const taxi = TAXI[def.id] || '#f2d335';
    for (let i = 0; i < nCars; i++) {
      const lane = this.lanes[i % this.lanes.length];
      const L = pathLen(lane);
      this.cars.push({ lane, L, s: rnd() * L, dir: rnd() < 0.5 ? 1 : -1, v: 0, vmax: 5 + rnd() * 2.5, taxi: i % 3 === 0, x: 0, z: 0, yaw: 0, laneOff: 0, w: 0 });
    }
    if (this.cars.length) {
      const carG = mergeColored([
        [at(new THREE.BoxGeometry(1.7, 0.55, 3.9), 0, 0.55, 0), '#ffffff'],
        [at(new THREE.BoxGeometry(1.5, 0.5, 2.0), 0, 1.05, -0.2), '#ffffff'],
        [at(new THREE.BoxGeometry(1.52, 0.38, 1.7), 0, 1.07, -0.2), '#27304a'],
        [at(new THREE.BoxGeometry(1.4, 0.36, 2.02), 0, 1.07, -0.2), '#27304a'],
        ...[[-0.8, 1.25], [0.8, 1.25], [-0.8, -1.25], [0.8, -1.25]].map(([x, z]) => { const g = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12); g.rotateZ(Math.PI / 2); return [at(g, x, 0.33, z), '#16161a']; }),
        [at(new THREE.BoxGeometry(0.3, 0.12, 0.05), -0.6, 0.62, 1.96), '#fff6c8'], [at(new THREE.BoxGeometry(0.3, 0.12, 0.05), 0.6, 0.62, 1.96), '#fff6c8'],
        [at(new THREE.BoxGeometry(0.3, 0.1, 0.05), -0.6, 0.62, -1.96), '#e8402e'], [at(new THREE.BoxGeometry(0.3, 0.1, 0.05), 0.6, 0.62, -1.96), '#e8402e'],
      ]);
      this.carMesh = this.instanced(carG, this.toon('#ffffff', { vertexColors: true }), new Array(this.cars.length).fill(new THREE.Matrix4()), this.cars.map((c) => (c.taxi ? taxi : CAR_COLS[Math.floor(rnd() * CAR_COLS.length)])));
      const nt = this.cars.filter((c) => c.taxi).length;
      if (nt) this.signMesh = this.instanced(at(new THREE.BoxGeometry(0.5, 0.16, 0.22), 0, 1.38, -0.2), new THREE.MeshBasicMaterial({ color: '#ffe680' }), new Array(nt).fill(new THREE.Matrix4()));
    }
    return { stalls: anchors.length, people, cars: this.cars.length };
  }

  setPerson(i, x, y, z, yaw, s, swing, sit) {
    const M = this.M;
    this.Q.setFromAxisAngle(this.Y, yaw + (swing || 0) * 0.08);
    this.S.set(s, sit ? s * 0.98 : s, s); this.P.set(x, y, z);
    M.compose(this.P, this.Q, this.S);
    this.bodies.setMatrixAt(i, M); this.heads.setMatrixAt(i, M); this.hairs.setMatrixAt(i, M);
  }

  // obstacles that move (for the player's collisions)
  hit(x, z, r = 0.3) {
    for (const c of this.cars) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      for (const k of [-1.2, 0, 1.2]) if (Math.hypot(c.x + fx * k - x, c.z + fz * k - z) < 0.95 + r) return true;
    }
    for (const p of this.peds) if (Math.hypot(p.x - x, p.z - z) < 0.28 + r) return true;
    return false;
  }

  update(dt, player, t) {
    const px = player.x, pz = player.z;
    // passers-by
    this.peds.forEach((p, k) => {
      const i = this.nStill + k;
      let moving = false;
      if (p.wait > 0) p.wait -= dt;
      else {
        const a = pathAt(p.path, p.s), b = pathAt(p.path, clamp(p.s + p.dir * 0.8, 0, p.L));
        // somebody (you) right in front: wait politely
        const blockedByPlayer = Math.hypot(b[0] - px, b[1] - pz) < 0.9;
        if (!blockedByPlayer) { p.s += p.dir * p.v * dt; moving = true; }
        if (p.s <= 0 || p.s >= p.L) { p.dir *= -1; p.s = clamp(p.s, 0, p.L); p.wait = 0.6 + this.rnd() * 1.5; }
        else if (this.rnd() < dt * 0.04) p.wait = 1.5 + this.rnd() * 3; // stop and look at a shop window
        void a;
      }
      const a = pathAt(p.path, p.s), b = pathAt(p.path, clamp(p.s + p.dir * 0.5, 0, p.L));
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(dx, dz);
      p.yaw = p.yaw + (((yaw - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8);
      p.x = a[0] - dz / l * p.side; p.z = a[1] + dx / l * p.side;
      if (moving) p.phase += dt * p.v * 5.2;
      const bob = moving ? Math.abs(Math.sin(p.phase)) * 0.05 : 0;
      this.setPerson(i, p.x, bob, p.z, p.yaw, 1, moving ? Math.sin(p.phase) : 0, false);
    });
    if (this.bodies) { this.bodies.instanceMatrix.needsUpdate = true; this.heads.instanceMatrix.needsUpdate = true; this.hairs.instanceMatrix.needsUpdate = true; }
    // cars: drive on the right, slow down behind another car or when you are on the road
    let si = 0;
    for (const c of this.cars) {
      const ahead = pathAt(c.lane, clamp(c.s + c.dir * 5, 0, c.L));
      let want = c.vmax;
      const cur = pathAt(c.lane, c.s);
      const fx = ahead[0] - cur[0], fz = ahead[1] - cur[1], fl = Math.hypot(fx, fz) || 1;
      const off = 1.6 * (c.laneOff = c.laneOff + (1 - c.laneOff) * Math.min(1, dt * 2));
      const rx = fz / fl, rz = -fx / fl; // right-hand side of the road
      void rx; void rz;
      // you in front of the car (within 7 m, near its lane): it stops
      const vx = px - cur[0], vz = pz - cur[1];
      const along = (vx * fx + vz * fz) / fl, across = Math.abs((vx * fz - vz * fx) / fl);
      if (along > -1 && along < 8 && across < 3.2) want = 0;
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane || o.dir !== c.dir) continue;
        const d = (o.s - c.s) * c.dir;
        if (d > 0 && d < 7) want = Math.min(want, d < 4.5 ? 0 : o.v);
      }
      c.v += clamp(want - c.v, -9 * dt, 3 * dt);
      c.s += c.dir * c.v * dt;
      if (c.s <= 0 || c.s >= c.L) { c.dir *= -1; c.s = clamp(c.s, 0.01, c.L - 0.01); c.laneOff = -1; } // U-turn: swing over to the other lane
      const p = pathAt(c.lane, c.s), q = pathAt(c.lane, clamp(c.s + c.dir * 2, 0, c.L));
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(dx, dz);
      c.yaw = c.yaw === 0 && c.x === 0 ? yaw : c.yaw + (((yaw - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
      c.x = p[0] - dz / l * off; c.z = p[1] + dx / l * off;
      const sway = Math.sin(t * 9 + c.s) * 0.006 * Math.min(1, c.v);
      this.Q.setFromEuler(new THREE.Euler(sway, c.yaw, 0, 'YXZ')); this.S.set(1, 1, 1); this.P.set(c.x, 0, c.z);
      this.M.compose(this.P, this.Q, this.S);
      this.carMesh.setMatrixAt(this.cars.indexOf(c), this.M);
      if (c.taxi && this.signMesh) this.signMesh.setMatrixAt(si++, this.M);
    }
    if (this.carMesh) this.carMesh.instanceMatrix.needsUpdate = true;
    if (this.signMesh) this.signMesh.instanceMatrix.needsUpdate = true;
  }
}

function stripeTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#bdbdbd'; g.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function subdivide(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}
function pathLen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
// cumulative lengths for fast lookups
function densify(p) { const out = p.map((q) => [q[0], q[1], 0]); for (let i = 1; i < out.length; i++) out[i][2] = out[i - 1][2] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); return out; }
function pathAt(p, s) {
  let i = 1;
  while (i < p.length - 1 && p[i][2] < s) i++;
  const a = p[i - 1], b = p[i], l = b[2] - a[2] || 1, k = clamp((s - a[2]) / l, 0, 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
