// Habillage « rue de Tokyo au crépuscule » d'après l'illustration de Hakim, posé sur les vraies rues de la carte :
//  - poteaux électriques et fils qui pendent au-dessus des rues (et qui traversent aux carrefours) ;
//  - enseignes verticales lumineuses en japonais accrochées aux façades, bandeaux de boutiques au rez-de-chaussée ;
//  - passerelle piétonne (歩道橋) au-dessus de l'avenue ;
//  - chaussée mouillée : flaques qui reflètent le ciel orangé et les néons ;
//  - barrières vertes au bord des trottoirs près des carrefours.
// Tout est généré ici (aucun fichier à télécharger) et fusionné en quelques maillages (quelques appels de dessin).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toonRamp } from '../shaders/AnimePipeline.js';

const CAR = /primary|secondary|tertiary|residential|unclassified|trunk|living_street/;
const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Meiryo",sans-serif';

function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function paint(g, hex) {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const box = (w, h, d, x, y, z, hex, rotY = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(rotY).translate(x, y, z), hex);
function beam(a, b, t, hex) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.BoxGeometry(t, L, t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return paint(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), hex);
}

// ---------- atlas des enseignes (textes japonais courants, noms inventés, aucune marque) ----------
const VSIGNS = [
  ['ラーメン', '#c8231e', '#fff4d8'], ['カラオケ', '#1d2a6e', '#ffe14a'], ['居酒屋', '#f4efe2', '#b01c1c'], ['焼肉', '#141414', '#ff5a3a'],
  ['くすり', '#ffe14a', '#1a3f9e'], ['寿司', '#f4efe2', '#1d2a6e'], ['喫茶', '#2f6a44', '#fff4d8'], ['焼鳥', '#e8771e', '#141414'],
  ['餃子', '#c8231e', '#ffe14a'], ['ホテル', '#1d5fae', '#ffffff'], ['美容室', '#f2b8c6', '#5a1e3a'], ['酒場', '#3a2414', '#ffcf6a'],
  ['そば', '#f4efe2', '#2a2a2a'], ['歯科', '#ffffff', '#1d8a5a'], ['古本', '#6a3a1e', '#fff4d8'], ['麻雀', '#1d6a3a', '#ffffff'],
];
const HSIGNS = [
  ['ラーメン 大門', '#c8231e', '#fff4d8'], ['居酒屋 さくら', '#2a1a12', '#ffcf6a'], ['カラオケ 24h', '#1d2a6e', '#ffe14a'], ['そば・うどん', '#f4efe2', '#1d2a6e'],
  ['焼肉 ひかり', '#141414', '#ff7a4a'], ['喫茶 つきあかり', '#2f6a44', '#fff4d8'], ['ドラッグ くすり', '#ffe14a', '#1a3f9e'], ['寿司 芝', '#f4efe2', '#b01c1c'],
];
let ATLAS = null;
function signAtlas() {
  if (ATLAS) return ATLAS;
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  // haut : 16 enseignes verticales (8 x 2), 128 x 384 chacune
  VSIGNS.forEach(([txt, bg, fg], i) => {
    const x = (i % 8) * 128, y = Math.floor(i / 8) * 384;
    g.fillStyle = bg; g.fillRect(x + 6, y + 6, 116, 372);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 14, y + 14, 100, 356);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const chars = [...txt], fs = Math.min(84, 320 / chars.length);
    g.font = `900 ${fs}px ${JP}`;
    chars.forEach((ch, k) => g.fillText(ch, x + 64, y + 192 + (k - (chars.length - 1) / 2) * fs * 1.05));
  });
  // bas : 8 bandeaux horizontaux (2 x 4), 512 x 64
  HSIGNS.forEach(([txt, bg, fg], i) => {
    const x = (i % 2) * 512, y = 768 + Math.floor(i / 2) * 64;
    g.fillStyle = bg; g.fillRect(x + 4, y + 4, 504, 56);
    g.fillStyle = fg; g.font = `800 40px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, x + 256, y + 33);
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  ATLAS = { tex, v: (i) => [(i % 8) * 128 / S, 1 - (Math.floor(i / 8) * 384 + 384) / S, 128 / S, 384 / S], h: (i) => [(i % 2) * 512 / S, 1 - (768 + Math.floor(i / 2) * 64 + 64) / S, 512 / S, 64 / S] };
  return ATLAS;
}

// un rectangle texturé (centre c, largeur w, hauteur h) tourné vers n, texte lisible depuis ce côté
function quad(out, c, _u, w, h, n, uv) {
  const [u0, v0, du, dv] = uv;
  const L = Math.hypot(n.x, n.z) || 1, nx = n.x / L, nz = n.z / L;
  const rx = nz, rz = -nx, hw = w / 2, e = 0.012; // droite vue de face ; léger décalage pour les doubles faces
  const cx = c.x + nx * e, cz = c.z + nz * e;
  const BL = [cx - rx * hw, c.y - h / 2, cz - rz * hw], BR = [cx + rx * hw, c.y - h / 2, cz + rz * hw];
  const TR = [cx + rx * hw, c.y + h / 2, cz + rz * hw], TL = [cx - rx * hw, c.y + h / 2, cz - rz * hw];
  out.pos.push(...BL, ...BR, ...TR, ...BL, ...TR, ...TL);
  out.uv.push(u0, v0, u0 + du, v0, u0 + du, v0 + dv, u0, v0, u0 + du, v0 + dv, u0, v0 + dv);
}

// flaque : reflet flou du ciel orangé, des néons et d'un bout de façade
function puddleTex() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, '#1a1e38'); grd.addColorStop(0.4, '#3c3458'); grd.addColorStop(0.55, '#d08a62'); grd.addColorStop(0.66, '#5a3e5a'); grd.addColorStop(1, '#16141f');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  const neon = ['#ff4a3a', '#ffe14a', '#4ad8ff', '#ff7ad8', '#ffffff'];
  for (let i = 0; i < 14; i++) { g.fillStyle = neon[i % neon.length]; g.globalAlpha = 0.55; g.fillRect(Math.random() * S, Math.random() * S * 0.8, 3 + Math.random() * 6, 20 + Math.random() * 70); }
  g.globalAlpha = 1;
  // bords doux et irréguliers
  const m = document.createElement('canvas'); m.width = m.height = S; const mg = m.getContext('2d');
  const r = mg.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.75, 'rgba(0,0,0,0.85)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  mg.fillStyle = r; mg.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TokyoDress {
  constructor({ city, world }) { this.city = city; this.world = world; this.group = new THREE.Group(); this.group.name = 'tokyoDress'; this.disposables = []; }

  start() {
    const W = this.world, city = this.city;
    if (W.kind !== 'open' || !W.roads) return this;
    const sp = W.spawn || new THREE.Vector3();
    const R = rnd(4242);
    const RADIUS = 170;
    const near = (x, z) => Math.hypot(x - sp.x, z - sp.z) < RADIUS;
    const solid = [], signs = { pos: [], uv: [] };
    const ray = new THREE.Raycaster(); ray.far = 22;
    const buildings = W.collision[0];
    const occ = (x, z, r) => { if (!W.occ) return; for (let dx = -r; dx <= r; dx += 0.5) for (let dz = -r; dz <= r; dz += 0.5) { const c = W._cell(x + dx, z + dz); if (c >= 0) W.occ[c] = 1; } };
    const atlas = signAtlas();
    const poles = [];
    const ends = new Map(); const key = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);

    for (const r of W.roads) {
      if (!CAR.test(r.cls)) continue;
      const [s0, s1] = [r.pts[0], r.pts[r.pts.length - 1]];
      for (const e of [s0, s1]) { const k = key(e[0], e[1]); ends.set(k, (ends.get(k) || 0) + 1); }
      let since = R() * 20, sinceSign = R() * 6, side = R() < 0.5 ? 1 : -1;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
        for (let t = 0; t < L; t += 1) {
          const x = ax + ux * t, z = az + uz * t;
          if (!near(x, z)) { since = 0; continue; }
          since += 1; sinceSign += 1;
          // poteaux électriques tous les ~26 m, au bord de la chaussée
          if (since >= 26) {
            const off = r.w / 2 + 0.9, px = x + nx * off * side, pz = z + nz * off * side;
            if (W.free(px, pz) && W.free(px + 0.5, pz) && W.free(px, pz + 0.5)) { poles.push({ x: px, z: pz, ux, uz, road: r }); occ(px, pz, 0.3); since = 0; }
          }
          // enseignes : on cherche la façade de chaque côté, perpendiculairement à la rue
          if (sinceSign >= 5.5 && buildings) {
            sinceSign = 0;
            for (const sd of [1, -1]) {
              if (R() < 0.35) continue;
              const o = new THREE.Vector3(x + nx * sd * (r.w / 2), 5, z + nz * sd * (r.w / 2));
              ray.set(o, new THREE.Vector3(nx * sd, 0, nz * sd));
              const hit = ray.intersectObject(buildings, false)[0];
              if (!hit || hit.distance < 0.8) continue;
              const wx = hit.point.x, wz = hit.point.z, toStreet = new THREE.Vector3(-nx * sd, 0, -nz * sd);
              if (R() < 0.62) {
                // enseigne verticale « en drapeau » : perpendiculaire au mur, lisible depuis la rue
                const H = 3 + R() * 3, y0 = 3.6 + R() * 6, out = 0.55;
                const c = new THREE.Vector3(wx + toStreet.x * (out + 0.05), y0 + H / 2, wz + toStreet.z * (out + 0.05));
                const idx = Math.floor(R() * VSIGNS.length), uv = atlas.v(idx);
                const fwd = new THREE.Vector3(ux, 0, uz);
                quad(signs, c, toStreet, out * 2 * 0.95, H, fwd, uv);
                quad(signs, c, toStreet, out * 2 * 0.95, H, fwd.clone().negate(), uv);
                solid.push(box(0.06, 0.06, out * 1.1, wx + toStreet.x * out * 0.5, y0 + H - 0.1, wz + toStreet.z * out * 0.5, 0x2a2a30, Math.atan2(toStreet.x, toStreet.z)));
              } else {
                // bandeau de boutique au-dessus de la devanture, face à la rue
                const w = 3 + R() * 3, idx = Math.floor(R() * HSIGNS.length);
                const c = new THREE.Vector3(wx + toStreet.x * 0.12, 3.15 + R() * 0.3, wz + toStreet.z * 0.12);
                quad(signs, c, new THREE.Vector3(ux, 0, uz), w, w / 8, toStreet, atlas.h(idx));
              }
            }
          }
        }
        side = -side * (R() < 0.85 ? -1 : 1); // la ligne reste le plus souvent du même côté
      }
    }

    // poteaux (béton gris, traverses, transformateur parfois) + fils entre poteaux voisins
    const wires = [];
    for (const p of poles) {
      solid.push(box(0.32, 9.5, 0.32, p.x, 4.75, p.z, 0x8a8a90));
      const rot = Math.atan2(p.ux, p.uz);
      solid.push(box(1.9, 0.14, 0.14, p.x, 8.6, p.z, 0x4a4a52, rot + Math.PI / 2), box(1.4, 0.12, 0.12, p.x, 7.9, p.z, 0x4a4a52, rot + Math.PI / 2));
      if (R() < 0.35) solid.push(box(0.6, 0.9, 0.6, p.x + p.ux * 0.4, 6.6, p.z + p.uz * 0.4, 0x6a6e78));
    }
    const sag = (a, b, ya, yb, dip) => {
      const pts = [];
      for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, ya + (yb - ya) * t - Math.sin(Math.PI * t) * dip, a.z + (b.z - a.z) * t)); }
      return pts;
    };
    const linked = new Set();
    for (const p of poles) {
      // les 2 poteaux les plus proches à moins de 40 m : fils qui pendent (3 hauteurs)
      const others = poles.filter((q) => q !== p).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) })).filter((o) => o.d < 40 && o.d > 4).sort((a, b) => a.d - b.d).slice(0, 2);
      for (const { q, d } of others) {
        const k = [poles.indexOf(p), poles.indexOf(q)].sort().join('-'); if (linked.has(k)) continue; linked.add(k);
        for (const [h, off] of [[8.6, 0.85], [8.6, -0.85], [7.9, 0.5]]) {
          const ox = -p.uz * off, oz = p.ux * off;
          wires.push(sag({ x: p.x + ox, z: p.z + oz }, { x: q.x + ox, z: q.z + oz }, h, h, 0.25 + d * 0.012));
        }
      }
    }
    const wirePos = [];
    for (const w of wires) for (let i = 0; i + 1 < w.length; i++) wirePos.push(w[i].x, w[i].y, w[i].z, w[i + 1].x, w[i + 1].y, w[i + 1].z);
    if (wirePos.length) {
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
      const wm = new THREE.LineBasicMaterial({ color: 0x1a1622 });
      const lines = new THREE.LineSegments(wg, wm); lines.name = 'fils';
      this.group.add(lines); this.disposables.push(wg, wm);
    }

    // passerelle piétonne au-dessus de la rue la plus proche du point demandé
    if (city.footbridge && W.toLocal) {
      const q = W.toLocal(city.footbridge[0], city.footbridge[1]);
      const road = nearestCarRoad(W.roads, q.x, q.z);
      if (road) this._footbridge(solid, road, occ);
    }

    // barrières vertes le long des trottoirs, près des carrefours
    for (const r of W.roads) {
      if (!CAR.test(r.cls)) continue;
      for (const [e, nxt] of [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]]) {
        if ((ends.get(key(e[0], e[1])) || 0) < 3 || !near(e[0], e[1])) continue;
        const L = Math.hypot(nxt[0] - e[0], nxt[1] - e[1]); if (L < 14) continue;
        const ux = (nxt[0] - e[0]) / L, uz = (nxt[1] - e[1]) / L, nx = -uz, nz = ux;
        for (const sd of [1, -1]) {
          const off = r.w / 2 + 0.45, start = r.w / 2 + 5, len = Math.min(10, L - start - 2);
          if (len < 3) continue;
          const a = new THREE.Vector3(e[0] + ux * start + nx * off * sd, 0, e[1] + uz * start + nz * off * sd);
          const b = a.clone().add(new THREE.Vector3(ux * len, 0, uz * len));
          if (!W.free(a.x, a.z) || !W.free(b.x, b.z)) continue;
          for (const y of [0.55, 0.95]) solid.push(beam(new THREE.Vector3(a.x, y, a.z), new THREE.Vector3(b.x, y, b.z), 0.06, 0x3f8a52));
          for (let t = 0; t <= len; t += 2) solid.push(box(0.07, 1.0, 0.07, a.x + ux * t, 0.5, a.z + uz * t, 0x3f8a52));
        }
      }
    }

    // flaques sur la chaussée (mouillée après l'averse) : reflets du ciel et des néons
    const ptex = puddleTex(); this.disposables.push(ptex);
    const pmat = new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.72, toneMapped: false });
    const pgeos = [];
    for (const r of W.roads) {
      if (!CAR.test(r.cls)) continue;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
        for (let t = R() * 8; t < L; t += 6 + R() * 10) {
          const x = ax + (bx - ax) * t / L, z = az + (bz - az) * t / L;
          if (!near(x, z) || Math.hypot(x - sp.x, z - sp.z) > 110) continue;
          const nx = -(bz - az) / L, nz = (bx - ax) / L, o = (R() - 0.5) * r.w * 0.8;
          const s = 0.8 + R() * 2.2;
          pgeos.push(new THREE.PlaneGeometry(s * (1.4 + R()), s).rotateX(-Math.PI / 2).rotateY(R() * 3.14).translate(x + nx * o, 0.055, z + nz * o));
        }
      }
    }
    if (pgeos.length) { const pm = new THREE.Mesh(mergeGeometries(pgeos), pmat); pm.name = 'flaques'; this.group.add(pm); this.disposables.push(pm.geometry, pmat); }

    // enseignes : lumineuses (non éclairées par le soleil, elles brillent et nourrissent le bloom)
    if (signs.pos.length) {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(signs.pos, 3));
      sg.setAttribute('uv', new THREE.Float32BufferAttribute(signs.uv, 2));
      sg.computeVertexNormals();
      const sm = new THREE.MeshBasicMaterial({ map: atlas.tex, toneMapped: false, color: new THREE.Color(1.25, 1.2, 1.15) });
      const smesh = new THREE.Mesh(sg, sm); smesh.name = 'enseignes';
      this.group.add(smesh); this.disposables.push(sg, sm);
    }
    if (solid.length) {
      const m = new THREE.Mesh(mergeGeometries(solid, false), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() }));
      m.castShadow = true; m.receiveShadow = true; m.name = 'mobilier';
      this.group.add(m); this.disposables.push(m.geometry, m.material);
    }
    this.counts = { poles: poles.length, wires: wires.length, signs: signs.pos.length / 18, puddles: pgeos.length };
    W.group.add(this.group);
    return this;
  }

  // 歩道橋 : tablier au-dessus de la chaussée, garde-corps, escaliers des deux côtés le long du trottoir
  _footbridge(solid, road, occ) {
    const { x, z, dx, dz, w } = road;
    const nx = -dz, nz = dx, span = w + 7, H = 5.4, deck = 2.4, col = 0x7d8a86, rail = 0x5f6b68;
    const rotAcross = Math.atan2(nx, nz);
    // tablier et garde-corps (en travers de la rue)
    solid.push(box(deck, 0.45, span, x, H, z, col, rotAcross));
    for (const s of [-1, 1]) {
      const ox = dx * s * (deck / 2), oz = dz * s * (deck / 2);
      solid.push(box(0.08, 1.1, span, x + ox, H + 0.75, z + oz, rail, rotAcross));
      for (let t = -span / 2; t <= span / 2; t += 1.2) solid.push(box(0.05, 1.1, 0.05, x + ox + nx * t, H + 0.75, z + oz + nz * t, rail));
    }
    // piles et escaliers : à chaque bout, l'escalier descend le long du trottoir (dans le sens de la rue)
    for (const s of [-1, 1]) {
      const ex = x + nx * s * (span / 2 - 0.6), ez = z + nz * s * (span / 2 - 0.6);
      solid.push(box(0.5, H, 0.5, ex, H / 2, ez, col));
      const len = 9, sx = ex + dx * 0.0, sz = ez + dz * 0.0;
      const top = new THREE.Vector3(sx + nx * s * 1.2, H, sz + nz * s * 1.2), bot = top.clone().add(new THREE.Vector3(dx * len, -H, dz * len));
      // volée inclinée + marches
      const steps = 18;
      for (let k = 0; k < steps; k++) {
        const t = k / steps, px = top.x + (bot.x - top.x) * t, pz = top.z + (bot.z - top.z) * t, py = H - H * t;
        solid.push(box(1.8, 0.22, len / steps + 0.05, px, py - 0.1, pz, col, Math.atan2(dx, dz)));
      }
      for (const r of [-1, 1]) {
        const o = new THREE.Vector3(nx * r * 0.95, 1.0, nz * r * 0.95);
        solid.push(beam(top.clone().add(o), bot.clone().add(o), 0.07, rail));
      }
      solid.push(box(0.4, H * 0.5, 0.4, (top.x + bot.x) / 2, H * 0.25, (top.z + bot.z) / 2, col));
      // l'escalier occupe le trottoir : on ne le traverse pas
      for (let k = 0; k <= 9; k++) occ(top.x + dx * k, top.z + dz * k, 0.9);
    }
  }

  dispose() { this.group.removeFromParent(); for (const d of this.disposables) d.dispose && d.dispose(); }
}

function nearestCarRoad(roads, x, z) {
  let best = null;
  for (const r of roads) {
    if (!CAR.test(r.cls)) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(qx - x, qz - z);
      if (!best || d < best.d) { const L = Math.sqrt(L2); best = { d, x: qx, z: qz, dx: dx / L, dz: dz / L, w: r.w }; }
    }
  }
  return best && best.d < 30 ? best : null;
}
