// Traditional costumes in 3D: fabric patterns painted on the clothes, plus hats,
// robes, skirts, sashes and jewellery built around the character's own body.
import * as THREE from 'three';

// ---------------------------------------------------------------- measuring
export function measure(av) {
  av.root.updateMatrixWorld(true);
  const H = av.humanoid;
  const wp = (b) => { const n = H.getRawBoneNode(b); return n ? n.getWorldPosition(new THREE.Vector3()) : null; };
  const neck = wp('neck') || wp('head');
  const hips = wp('hips');
  const knee = wp('leftLowerLeg');
  const foot = wp('leftFoot');
  const v = new THREE.Vector3();
  const head = { minX: 9, maxX: -9, minZ: 9, maxZ: -9, top: -9 };
  const waistY = hips.y + (neck.y - hips.y) * 0.12;
  const chestY = hips.y + (neck.y - hips.y) * 0.62;
  const band = (y) => ({ y, minX: 9, maxX: -9, minZ: 9, maxZ: -9, n: 0 });
  const waist = band(waistY), chest = band(chestY);
  const grow = (b, p) => { b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z); b.n++; };
  av.scene.traverse((o) => {
    if (!o.isMesh || !o.visible || o.name === 'beard') return;
    const pos = o.geometry.attributes.position;
    const step = pos.count > 40000 ? 3 : 1;
    for (let i = 0; i < pos.count; i += step) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(pos, i);
      o.localToWorld(v);
      if (v.y > neck.y + 0.03) { grow(head, v); head.top = Math.max(head.top, v.y); }
      if (Math.abs(v.y - waistY) < 0.025 && Math.abs(v.x) < 0.25) grow(waist, v);
      if (Math.abs(v.y - chestY) < 0.025 && Math.abs(v.x) < 0.25) grow(chest, v);
    }
  });
  const ell = (b, def) => (b.n ? { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, rx: (b.maxX - b.minX) / 2, rz: (b.maxZ - b.minZ) / 2, y: b.y } : { cx: 0, cz: 0, rx: def, rz: def * 0.75, y: b.y });
  return {
    neck, hips, knee, foot,
    head: { cx: (head.minX + head.maxX) / 2, cz: (head.minZ + head.maxZ) / 2, rx: (head.maxX - head.minX) / 2, rz: (head.maxZ - head.minZ) / 2, top: head.top, front: head.maxZ },
    waist: ell(waist, 0.13), chest: ell(chest, 0.15),
  };
}

// ---------------------------------------------------------------- fabrics
const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

// Fabric painters: fill a rectangle with a pattern.
const PAINT = {
  plain: (g, x, y, w, h, p) => { g.fillStyle = p.a; g.fillRect(x, y, w, h); },
  stripes: (g, x, y, w, h, p) => { g.fillStyle = p.b; g.fillRect(x, y, w, h); g.fillStyle = p.a; const n = p.n || 16, s = h / n; for (let i = 0; i < n; i++) g.fillRect(x, y + i * s, w, s * (p.r || 0.42)); },
  pinstripe: (g, x, y, w, h, p) => { g.fillStyle = p.b; g.fillRect(x, y, w, h); g.fillStyle = p.a; const n = p.n || 40, s = w / n; for (let i = 0; i < n; i++) g.fillRect(x + i * s, y, s * 0.18, h); },
  dots: (g, x, y, w, h, p) => { g.fillStyle = p.b; g.fillRect(x, y, w, h); g.fillStyle = p.a; const n = p.n || 10, s = w / n; for (let j = 0; j < h / s + 1; j++) for (let i = 0; i < n + 1; i++) { g.beginPath(); g.arc(x + i * s + (j % 2) * s / 2, y + j * s, s * 0.22, 0, 7); g.fill(); } },
  gingham: (g, x, y, w, h, p) => { g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); g.globalAlpha = 0.55; g.fillStyle = p.a; const n = p.n || 18, s = w / n; for (let i = 0; i < n; i += 2) { g.fillRect(x + i * s, y, s, h); } for (let j = 0; j < h / s; j += 2) g.fillRect(x, y + j * s, w, s); g.globalAlpha = 1; },
  tweed: (g, x, y, w, h, p) => { g.fillStyle = p.a; g.fillRect(x, y, w, h); for (let i = 0; i < w * h / 30; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,240,210,.12)'; g.fillRect(x + Math.random() * w, y + Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(120,40,20,.35)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + i * w / 6, y); g.lineTo(x + i * w / 6, y + h); g.stroke(); g.beginPath(); g.moveTo(x, y + i * h / 6); g.lineTo(x + w, y + i * h / 6); g.stroke(); } },
  floral: (g, x, y, w, h, p) => { g.fillStyle = p.b; g.fillRect(x, y, w, h); const n = Math.round(w * h / 1400); for (let i = 0; i < n; i++) { const cx = x + Math.random() * w, cy = y + Math.random() * h, r = 5 + Math.random() * 9; g.fillStyle = p.a; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + Math.cos(k * 1.256) * r * 0.7, cy + Math.sin(k * 1.256) * r * 0.7, r * 0.5, 0, 7); g.fill(); } g.fillStyle = p.c || '#f7d36b'; g.beginPath(); g.arc(cx, cy, r * 0.28, 0, 7); g.fill(); } },
  gold: (g, x, y, w, h, p) => { // rich fabric with gold embroidery band in the middle and at the edges
    g.fillStyle = p.a; g.fillRect(x, y, w, h);
    g.fillStyle = p.c || '#d9b24a';
    const bw = w * 0.07; g.fillRect(x + w / 2 - bw / 2, y, bw, h);
    g.fillRect(x, y + h - h * 0.05, w, h * 0.05);
    g.strokeStyle = p.c || '#d9b24a'; g.lineWidth = 2;
    for (let j = 0; j < 12; j++) { const cy = y + (j + 0.5) * h / 12; g.beginPath(); g.arc(x + w / 2 - bw * 1.4, cy, bw * 0.45, 0, 7); g.stroke(); g.beginPath(); g.arc(x + w / 2 + bw * 1.4, cy, bw * 0.45, 0, 7); g.stroke(); }
  },
  vest: (g, x, y, w, h, p) => { // shirt in the middle, embroidered vest on the sides
    g.fillStyle = p.b; g.fillRect(x, y, w, h);
    g.fillStyle = p.a; g.fillRect(x, y, w * 0.3, h); g.fillRect(x + w * 0.7, y, w * 0.3, h);
    g.fillStyle = p.c || '#d9b24a'; g.fillRect(x + w * 0.29, y, w * 0.025, h); g.fillRect(x + w * 0.685, y, w * 0.025, h);
  },
  bodice: (g, x, y, w, h, p) => { // white blouse on top, laced bodice below (dirndl)
    g.fillStyle = p.b; g.fillRect(x, y, w, h);
    g.fillStyle = p.a; g.fillRect(x + w * 0.12, y + h * 0.32, w * 0.76, h * 0.68);
    g.strokeStyle = p.c || '#c0392b'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const yy = y + h * (0.38 + i * 0.09); g.beginPath(); g.moveTo(x + w * 0.44, yy); g.lineTo(x + w * 0.56, yy + h * 0.045); g.moveTo(x + w * 0.56, yy); g.lineTo(x + w * 0.44, yy + h * 0.045); g.stroke(); }
  },
  suspenders: (g, x, y, w, h, p) => { PAINT.gingham(g, x, y, w, h, p); g.fillStyle = p.c || '#5a3a1c'; g.fillRect(x + w * 0.3, y, w * 0.07, h); g.fillRect(x + w * 0.63, y, w * 0.07, h); g.fillRect(x + w * 0.3, y + h * 0.45, w * 0.4, h * 0.06); },
  jacket: (g, x, y, w, h, p) => { // short bolero jacket over a white ruffled shirt
    g.fillStyle = p.b || '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = p.a; g.fillRect(x, y, w * 0.38, h); g.fillRect(x + w * 0.62, y, w * 0.38, h);
    g.fillStyle = '#c9c9c9'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x + w * 0.35, y + h * (0.15 + i * 0.1), 3, 0, 7); g.arc(x + w * 0.65, y + h * (0.15 + i * 0.1), 3, 0, 7); g.fill(); }
  },
  kimono: (g, x, y, w, h, p) => { // crossed collar (left over right) on any fabric
    PAINT[p.under || 'plain'](g, x, y, w, h, p);
    const band = (x0, x1, col, th) => { g.strokeStyle = col; g.lineWidth = th; g.beginPath(); g.moveTo(x + w * x0, y); g.lineTo(x + w * x1, y + h * 0.62); g.stroke(); };
    band(0.28, 0.56, p.collar || '#f4f1ea', w * 0.09); band(0.72, 0.44, p.collar || '#f4f1ea', w * 0.09);
    band(0.28, 0.56, p.c || '#c0392b', w * 0.02);
  },
  kabyle: (g, x, y, w, h, p) => { // Kabyle dress: light cloth with bright zig-zag bands (red, yellow, green)
    g.fillStyle = p.b || '#f6f0e2'; g.fillRect(x, y, w, h);
    const cols = p.cols || ['#c8202a', '#f2b51c', '#1f8a4c', '#1b1b1b'];
    const band = (yy, bh) => {
      g.fillStyle = cols[0]; g.fillRect(x, yy, w, bh);
      const n = 14, s = w / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = cols[1 + (i % 2)];
        g.beginPath(); g.moveTo(x + i * s, yy + bh * 0.85); g.lineTo(x + (i + 0.5) * s, yy + bh * 0.15); g.lineTo(x + (i + 1) * s, yy + bh * 0.85); g.fill();
        g.fillStyle = cols[3]; g.fillRect(x + (i + 0.45) * s, yy + bh * 0.45, s * 0.1, bh * 0.1);
      }
    };
    band(y + h * 0.1, h * 0.09); band(y + h * 0.45, h * 0.07); band(y + h * 0.86, h * 0.1);
  },
  tang: (g, x, y, w, h, p) => { // Chinese silk jacket: brocade, gold frog buttons down the middle
    g.fillStyle = p.a; g.fillRect(x, y, w, h);
    g.strokeStyle = p.c || '#d9b24a'; g.globalAlpha = 0.35; g.lineWidth = 2;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const cx = x + (i + 0.5 + (j % 2) * 0.5) * w / 6, cy = y + (j + 0.5) * h / 8; g.beginPath(); g.arc(cx, cy, w / 30, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, w / 60, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = p.c || '#d9b24a';
    for (let i = 0; i < 6; i++) { const yy = y + h * (0.12 + i * 0.13); g.fillRect(x + w * 0.4, yy, w * 0.2, h * 0.018); g.beginPath(); g.arc(x + w * 0.5, yy + h * 0.009, w * 0.018, 0, 7); g.fill(); }
  },
  traveler: (g, x, y, w, h, p) => { // cream tunic, indigo panels with geometric stars (original traveller hero)
    g.fillStyle = p.a; g.fillRect(x, y, w, h);
    g.fillStyle = p.b; g.fillRect(x, y + h * 0.82, w, h * 0.18); g.fillRect(x + w * 0.44, y, w * 0.12, h);
    const star = (cx, cy, r, col) => { g.fillStyle = col; for (const rot of [0, Math.PI / 4]) { g.save(); g.translate(cx, cy); g.rotate(rot); g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.restore(); } };
    const n = 6, s = w / n;
    for (let i = 0; i < n; i++) { star(x + (i + 0.5) * s, y + h * 0.91, s * 0.3, p.c || '#d6b25a'); star(x + (i + 0.5) * s, y + h * 0.91, s * 0.14, p.b); }
    for (let j = 0; j < 9; j++) { star(x + w * 0.5, y + (j + 0.5) * h * 0.82 / 9, w * 0.035, p.c || '#d6b25a'); }
    g.strokeStyle = p.b; g.lineWidth = 2; g.globalAlpha = 0.5;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { if (i === 2 || i === 3) continue; const cx = x + (i + 0.5) * w / 6, cy = y + (j + 0.5) * h * 0.8 / 7; g.strokeRect(cx - w / 40, cy - w / 40, w / 20, w / 20); }
    g.globalAlpha = 1;
  },
  apron: (g, x, y, w, h, p) => { g.fillStyle = p.a; g.fillRect(x, y, w, h); g.fillStyle = p.b; g.fillRect(x + w * 0.2, y, w * 0.6, h * 0.92); },
};

function fabricTex(spec, w = 512, h = 512) {
  const key = JSON.stringify(spec) + w + 'x' + h;
  return canvasTex(key, w, h, (g) => PAINT[spec.pattern || 'plain'](g, 0, 0, w, h, spec));
}

// Repaint a model texture: keep its shading (folds, seams), change the fabric.
// regions: [{ rect:[x0,y0,x1,y1] in 0..1, spec }] ; pixels outside every region keep their colour.
function getPixels(img) {
  const w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return { c, g, w, h, data: g.getImageData(0, 0, w, h) };
}
const pixelCache = new WeakMap();
function repaint(orig, regions, key) {
  if (texCache.has(key)) return texCache.get(key);
  const img = orig.image;
  if (!img || !img.width) return orig;
  let base = pixelCache.get(img);
  if (!base) { base = getPixels(img); pixelCache.set(img, base); }
  const { w, h } = base;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d', { willReadFrequently: true });
  g.putImageData(base.data, 0, 0);
  const src = base.data.data;
  for (const r of regions) {
    const x0 = Math.round(r.rect[0] * w), y0 = Math.round(r.rect[1] * h), x1 = Math.round(r.rect[2] * w), y1 = Math.round(r.rect[3] * h);
    const rw = x1 - x0, rh = y1 - y0;
    if (rw <= 0 || rh <= 0) continue;
    const pc = document.createElement('canvas'); pc.width = rw; pc.height = rh;
    const pg = pc.getContext('2d', { willReadFrequently: true });
    PAINT[r.spec.pattern || 'plain'](pg, 0, 0, rw, rh, r.spec);
    const pat = pg.getImageData(0, 0, rw, rh).data;
    const dst = g.getImageData(x0, y0, rw, rh);
    const d = dst.data;
    // shading from the original, normalised so dark fabrics can become light ones
    let lo = 255, hi = 0;
    for (let j = 0; j < rh; j += 4) for (let i = 0; i < rw; i += 4) { const k = ((y0 + j) * w + x0 + i) * 4; const l = (src[k] * 0.3 + src[k + 1] * 0.59 + src[k + 2] * 0.11); if (src[k + 3] > 10) { lo = Math.min(lo, l); hi = Math.max(hi, l); } }
    const span = Math.max(30, hi - lo);
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
      const k = ((y0 + j) * w + x0 + i) * 4, q = (j * rw + i) * 4;
      const l = (src[k] * 0.3 + src[k + 1] * 0.59 + src[k + 2] * 0.11);
      // optional filters: only the dark pixels (a dark sleeve next to skin), or only the bluish ones
      if ((r.dark && l > r.dark) || (r.blue && !(src[k + 2] > src[k] + 50)) || src[k + 3] < 10) { d[q] = src[k]; d[q + 1] = src[k + 1]; d[q + 2] = src[k + 2]; d[q + 3] = src[k + 3]; continue; }
      const s = r.flat ? 1 : 0.62 + 0.38 * Math.min(1, Math.max(0, (l - lo) / span));
      d[q] = pat[q] * s; d[q + 1] = pat[q + 1] * s; d[q + 2] = pat[q + 2] * s;
      d[q + 3] = 255; // close cut-outs of the old clothes (e.g. a logo made of holes)
    }
    g.putImageData(dst, x0, y0);
  }
  const t = new THREE.CanvasTexture(out);
  t.flipY = orig.flipY; t.colorSpace = orig.colorSpace; t.wrapS = orig.wrapS; t.wrapT = orig.wrapT;
  t.channel = orig.channel; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

// Map a texture's brightness onto a new colour (hair dye that can also lighten).
function dye(orig, hex, key) {
  if (texCache.has(key)) return texCache.get(key);
  const img = orig.image;
  if (!img || !img.width) return orig;
  let base = pixelCache.get(img);
  if (!base) { base = getPixels(img); pixelCache.set(img, base); }
  const { w, h } = base, src = base.data.data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d', { willReadFrequently: true });
  const id = g.createImageData(w, h), d = id.data;
  let lo = 255, hi = 0;
  for (let k = 0; k < src.length; k += 16) { const l = src[k] * 0.3 + src[k + 1] * 0.59 + src[k + 2] * 0.11; if (src[k + 3] > 10) { lo = Math.min(lo, l); hi = Math.max(hi, l); } }
  const span = Math.max(20, hi - lo);
  const c = new THREE.Color(hex);
  const tr = c.r * 255, tg = c.g * 255, tb = c.b * 255;
  for (let k = 0; k < src.length; k += 4) {
    const l = Math.min(1, Math.max(0, ((src[k] * 0.3 + src[k + 1] * 0.59 + src[k + 2] * 0.11) - lo) / span));
    const s = 0.45 + 0.85 * l;
    d[k] = Math.min(255, tr * s + 30 * l * l); d[k + 1] = Math.min(255, tg * s + 30 * l * l); d[k + 2] = Math.min(255, tb * s + 30 * l * l); d[k + 3] = src[k + 3];
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.flipY = orig.flipY; t.colorSpace = orig.colorSpace; t.wrapS = orig.wrapS; t.wrapT = orig.wrapT; t.channel = orig.channel;
  texCache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- 3D pieces
// Toon-shaded fabric (matches the anime look of the characters); metal stays physically shaded.
const mat = (hex, o = {}) => {
  const common = { color: hex, side: o.side ?? THREE.FrontSide, map: o.map || null, transparent: !!o.transparent, opacity: o.opacity ?? 1 };
  if ((o.metal ?? 0) > 0.3) return new THREE.MeshStandardMaterial({ ...common, roughness: o.rough ?? 0.4, metalness: o.metal, emissive: o.emissive || 0x000000 });
  const m = new THREE.MeshToonMaterial({ ...common, emissive: o.emissive || 0x000000 });
  return m;
};
const GOLD = () => mat(0xe0b54e, { rough: 0.28, metal: 0.9, emissive: 0x2a1a00 });

// Hats are built with their brim/base at y = 0, around a head of radius R, then placed
// on the head at hairline height.
function headGroup(av, M) {
  const g = new THREE.Group();
  const hh = M.head.top - M.neck.y;
  g.position.set(M.head.cx, M.head.top - hh * 0.3, M.head.cz + 0.004);
  return g;
}
const R_ = (M) => Math.max(M.head.rx, M.head.rz * 0.92);

const HATS = {
  fez: (M, o) => { // Moroccan fez / Tunisian chechia
    const R = R_(M);
    const h = R * (o.tall || 0.95);
    const g = new THREE.Group();
    const felt = mat(o.color || 0xa3121c);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.74, R * 0.9, h, 40, 1, false), felt);
    m.position.y = h / 2 - R * 0.05;
    g.add(m);
    if (o.tassel !== false) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, R * 0.8, 8), mat(0x111111));
      t.position.set(R * 0.5, h - R * 0.4, -R * 0.35); t.rotation.z = -0.5;
      g.add(t);
    }
    g.rotation.x = -0.08;
    return g;
  },
  beret: (M, o) => {
    const R = R_(M);
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 40, 16), mat(o.color || 0x1b2240));
    m.scale.set(1, 0.3, 1); m.position.y = R * 0.12;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.02, 8), m.material);
    s.position.y = R * 0.12 + R * 0.34;
    const g = new THREE.Group(); g.add(m, s); g.rotation.z = 0.2; g.rotation.x = -0.12;
    return g;
  },
  flatcap: (M, o) => {
    const R = R_(M);
    const t = fabricTex({ pattern: 'tweed', a: '#6b5137' }, 256, 256);
    const cloth = mat(0xffffff, { map: t, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
    m.scale.set(1, 0.48, 1.06);
    const brim = new THREE.Mesh(new THREE.CircleGeometry(R * 0.7, 30, 0, Math.PI), cloth);
    brim.rotation.x = -Math.PI / 2 + 0.22; brim.position.set(0, R * 0.04, R * 0.78);
    const g = new THREE.Group(); g.add(m, brim); g.rotation.x = 0.1;
    return g;
  },
  tyrolean: (M, o) => {
    const R = R_(M);
    const felt = mat(o.color || 0x2f5a2a, { side: THREE.DoubleSide });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.86, R * 0.8, 32), felt);
    crown.position.y = R * 0.4;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.32, R * 1.32, 0.008, 40), felt);
    brim.position.y = R * 0.02;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.85, R * 0.87, R * 0.16, 32, 1, true), mat(0x4a2c17));
    band.position.y = R * 0.1;
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.012, R * 1.1, 8), mat(0xf4f4f4));
    feather.position.set(-R * 0.78, R * 0.55, -R * 0.15); feather.rotation.z = 0.5;
    const g = new THREE.Group(); g.add(crown, brim, band, feather); g.rotation.x = -0.06;
    return g;
  },
  cordobes: (M, o) => {
    const R = R_(M);
    const black = mat(0x1a1a1c, { side: THREE.DoubleSide });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.86, R * 0.62, 36), black);
    crown.position.y = R * 0.31;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.65, R * 1.65, 0.01, 48), black);
    brim.position.y = R * 0.02;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.865, R * 0.87, R * 0.1, 36, 1, true), mat(0x3a3a3e));
    band.position.y = R * 0.08;
    const g = new THREE.Group(); g.add(crown, brim, band); g.rotation.x = -0.06;
    return g;
  },
  coiffe: (M, o) => { // tall white Breton lace coiffe
    const R = R_(M);
    const lace = mat(0xf7f6f0, { side: THREE.DoubleSide });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lace);
    cap.scale.set(1, 0.55, 1.02);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.3, R * 0.5, R * 1.7, 24, 1, true), lace);
    tower.position.y = R * 1.15;
    const top = new THREE.Mesh(new THREE.CircleGeometry(R * 0.3, 24), lace);
    top.rotation.x = -Math.PI / 2; top.position.y = R * 2.0;
    const g = new THREE.Group(); g.add(cap, tower, top); g.rotation.x = -0.12;
    return g;
  },
  bonnet: (M, o) => { // straw bonnet with ribbon
    const R = R_(M);
    const straw = mat(0xe8cf91, { side: THREE.DoubleSide });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), straw);
    crown.scale.set(1, 0.7, 1.02);
    const brim = new THREE.Mesh(new THREE.RingGeometry(R * 1.0, R * 1.55, 48), straw);
    brim.rotation.x = -Math.PI / 2 + 0.3; brim.position.set(0, R * 0.02, R * 0.12);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.05, R * 0.18, 32, 1, true), mat(o.color || 0xd98aa6, { side: THREE.DoubleSide }));
    ribbon.position.y = R * 0.1;
    const g = new THREE.Group(); g.add(crown, brim, ribbon);
    return g;
  },
  turban: (M, o) => { // rich turban with a jewelled crest (Salim)
    const R = R_(M);
    const cloth = mat(o.color || 0xf3efe4);
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(R * (1.0 - i * 0.1), R * 0.2, 12, 44), cloth);
      t.rotation.x = Math.PI / 2 + (i % 2 ? 0.14 : -0.1); t.position.y = R * 0.08 + i * R * 0.16;
      g.add(t);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 0.82, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
    dome.position.y = R * 0.45; dome.scale.y = 0.7; g.add(dome);
    // crest: gold fan, turquoise, red jewel, gold spike
    const crest = new THREE.Group();
    const fan = new THREE.Mesh(new THREE.CircleGeometry(R * 0.4, 24, Math.PI * 0.1, Math.PI * 0.8), mat(0xe0b54e, { rough: 0.3, metal: 0.85, side: THREE.DoubleSide }));
    const turq = new THREE.Mesh(new THREE.CircleGeometry(R * 0.28, 24, Math.PI * 0.15, Math.PI * 0.7), mat(0x3fb7b0, { side: THREE.DoubleSide }));
    turq.position.z = 0.002;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(R * 0.11, 1), new THREE.MeshStandardMaterial({ color: 0xc0101e, roughness: 0.15, metalness: 0.3, emissive: 0x400000 }));
    gem.scale.y = 1.5; gem.position.set(0, R * 0.02, 0.012);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(R * 0.06, R * 0.5, 8), GOLD());
    spike.position.set(0, R * 0.5, -0.005);
    crest.add(fan, turq, gem, spike);
    crest.position.set(0, R * 0.32, R * 1.08); crest.rotation.x = -0.2;
    g.add(crest);
    return g;
  },
  forehead: (M, o) => { // gold forehead chain with a gem (Maghreb bride jewellery)
    const R = R_(M);
    const g = new THREE.Group();
    const chain = new THREE.Mesh(new THREE.TorusGeometry(R * 0.96, 0.0035, 6, 48, Math.PI), GOLD());
    chain.rotation.x = Math.PI / 2 + 0.12; chain.rotation.z = Math.PI;
    chain.position.y = -R * 0.05;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), new THREE.MeshStandardMaterial({ color: o.gem || 0x0f9a5a, roughness: 0.2, metalness: 0.3, emissive: 0x101010 }));
    gem.position.set(0, -R * 0.2, R * 0.97);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), GOLD());
    drop.position.set(0, -R * 0.3, R * 0.97);
    g.add(chain, gem, drop);
    return g;
  },
  headband: (M, o) => { // woven Kabyle headband / scarf band around the head
    const R = R_(M);
    const t = fabricTex({ pattern: 'kabyle', b: o.base || '#c8202a', cols: ['#c8202a', '#f2b51c', '#1f8a4c', '#1b1b1b'] }, 256, 64);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.04, R * 0.32, 40, 1, true), mat(0xffffff, { map: t, side: THREE.DoubleSide }));
    m.position.y = -R * 0.1; m.rotation.x = -0.12;
    const g = new THREE.Group(); g.add(m);
    return g;
  },
  kanzashi: (M, o) => { // hair flowers + pins
    const R = R_(M);
    const g = new THREE.Group();
    const pink = mat(o.color || 0xf3a3c4);
    const white = mat(0xffffff);
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), i % 3 ? pink : white); f.position.set(R * 0.78 + Math.cos(i) * 0.022, R * 0.35 + Math.sin(i * 2) * 0.022, R * 0.15 + Math.sin(i) * 0.02); g.add(f); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, R * 0.9, 6), GOLD());
    pin.position.set(R * 0.55, R * 0.5, -R * 0.15); pin.rotation.z = 1.1; g.add(pin);
    return g;
  },
  rose: (M, o) => { // red rose (flamenco)
    const R = R_(M);
    const g = new THREE.Group();
    const red = mat(0xd0101f);
    for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.022 - i * 0.0016, 10, 8), red); p.position.set(R * 0.85 + Math.cos(i * 2.4) * 0.012, R * 0.3 + Math.sin(i * 2.4) * 0.012, R * 0.15); g.add(p); }
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat(0x2f7a2a)); leaf.scale.set(1.6, 0.5, 1); leaf.position.set(R * 0.85, R * 0.18, R * 0.2); g.add(leaf);
    return g;
  },
  earrings: (M, o) => {
    const g = new THREE.Group();
    const hh = M.head.top - M.neck.y;
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0025, 8, 24), GOLD()); e.position.set(s * M.head.rx * 0.62, -hh * 0.42, -0.005); g.add(e); }
    return g;
  },
};

// Waist & body pieces (attached to the hips, in world measurements)
function skirt(M, o) {
  const W = M.waist;
  const top = Math.max(W.rx, W.rz * 1.15) * (o.topScale || 1.12);
  const yTop = W.y + (o.raise || 0);
  const yBot = (o.len === 'knee' ? M.knee.y - 0.02 : o.len === 'calf' ? (M.knee.y + M.foot.y) / 2 : M.foot.y + 0.01);
  const h = yTop - yBot;
  const bottom = top * (o.flare || 1.6);
  const t = fabricTex(o.fabric || { pattern: 'plain', a: o.color || '#ffffff' }, 512, 512).clone();
  t.needsUpdate = true;
  t.repeat.set(o.rep || 2, 1);
  t.offset.x = 0.5; // embroidered band (middle of the tile) faces the front
  const geo = new THREE.CylinderGeometry(top, bottom, h, 48, 6, true);
  // gentle folds
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); const a = Math.atan2(z, x); const k = 1 + (0.02 + 0.06 * (0.5 - y / h)) * Math.sin(a * 16 + Math.sin(a * 5) * 0.8); p.setXYZ(i, x * k, y, z * k * (W.rz / Math.max(W.rx, 1e-3) * 0.5 + 0.55)); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(0xffffff, { map: t, side: THREE.DoubleSide, rough: 0.85 }));
  m.position.set(W.cx, yTop - h / 2, W.cz);
  const g = new THREE.Group(); g.add(m);
  if (o.ruffles) {
    for (let i = 0; i < o.ruffles; i++) {
      const fy = yBot + (i + 0.5) * 0.07;
      const f = (fy - yBot) / h;
      const rr = bottom + (top - bottom) * f;
      const rg = new THREE.CylinderGeometry(rr * 1.02, rr * 1.22, 0.07, 48, 1, true);
      const rm = new THREE.Mesh(rg, mat(0xffffff, { map: t, side: THREE.DoubleSide, rough: 0.8 }));
      rm.position.set(W.cx, fy, W.cz); rm.scale.z = m.scale.z;
      g.add(rm);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.22, 0.004, 6, 64), mat(0x111111));
      edge.rotation.x = Math.PI / 2; edge.position.set(W.cx, fy - 0.035, W.cz);
      g.add(edge);
    }
  }
  if (o.apron) {
    const ah = h * (o.apronLen || 0.85);
    const aw = top * 1.3;
    const ag = new THREE.CylinderGeometry(top * 1.03, top * 1.03 + (bottom - top) * (ah / h) * 1.04, ah, 24, 4, true, -aw / top / 2, aw / top);
    const am = new THREE.Mesh(ag, mat(o.apron, { side: THREE.DoubleSide, rough: 0.9 }));
    am.position.set(W.cx, yTop - ah / 2 - 0.005, W.cz);
    am.rotation.y = 0;
    g.add(am);
  }
  return g;
}

function sash(M, o) {
  const W = M.waist;
  const r = Math.max(W.rx, W.rz) * (o.scale || 1.06);
  const h = o.h || 0.05;
  const geo = new THREE.CylinderGeometry(r, r, h, 40, 1, true);
  const m = new THREE.Mesh(geo, o.gold ? GOLD() : mat(o.color || 0xa3121c, { side: THREE.DoubleSide, map: o.fabric ? fabricTex(o.fabric, 256, 64) : null }));
  m.scale.z = W.rz / W.rx * 1.05 + 0.05;
  m.position.set(W.cx, W.y + (o.raise || 0.02), W.cz);
  const g = new THREE.Group(); g.add(m);
  if (o.knot) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), m.material); k.position.set(W.cx + r * 0.6, W.y, W.cz + W.rz); g.add(k); }
  return g;
}

function collar(M, o) { // gold necklace (Salim)
  const n = M.neck;
  const t = new THREE.Mesh(new THREE.TorusGeometry(M.chest.rx * 0.55, 0.012, 8, 40), GOLD());
  t.rotation.x = Math.PI / 2 - 0.35; t.position.set(n.x, n.y - 0.035, n.z + 0.015); t.scale.set(1, 0.85, 1);
  return t;
}

function scarf(M, o) { // neckerchief
  const n = M.neck;
  const t = new THREE.Mesh(new THREE.TorusGeometry(M.chest.rx * (o.big ? 0.44 : 0.38), o.big ? 0.026 : 0.014, 8, 32), mat(o.color || 0xb3141c));
  t.rotation.x = Math.PI / 2 - 0.25; t.position.set(n.x, n.y - 0.02, n.z + 0.005);
  return t;
}

function satchel(M, o) { // leather bag on a strap across the chest, resting on the RIGHT hip (costume sheet)
  const g = new THREE.Group();
  const C2 = M.chest, W = M.waist;
  const leather = mat(o.color || 0x7a4a26), dark = mat(0x4a2a14);
  const sx = Math.max(C2.rx, W.rx) * 1.04, sz = Math.max(C2.rz, W.rz) * 1.12;
  const yTop = C2.y + (M.neck.y - C2.y) * 0.75, yBot = W.y - 0.07;
  const pts = [];
  for (let i = 0; i <= 24; i++) { // strap: left shoulder -> right hip, front and back (the model faces +z, its right is -x)
    const t = i / 24, a = t * Math.PI * 2;
    const y = yTop + (yBot - yTop) * (0.5 - 0.5 * Math.cos(a));
    const x = sx * 0.95 * Math.cos(a + Math.PI), z = sz * Math.sin(a);
    pts.push(new THREE.Vector3(C2.cx + x * (0.6 + 0.4 * Math.abs(Math.cos(a))), y, C2.cz + z));
  }
  const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.009, 6, true), dark);
  strap.scale.set(1, 1, 1.02);
  g.add(strap);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.065), leather);
  bag.position.set(W.cx - sx * 1.05, W.y - 0.06, W.cz + sz * 0.35); bag.rotation.y = -0.9;
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.07, 0.07), dark);
  flap.position.set(0, 0.045, 0.002); bag.add(flap);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), mat(0xd6b25a)); buckle.position.set(0, 0.015, 0.037); bag.add(buckle);
  g.add(bag);
  return g;
}

function boots(av, M, o) { // walking boots up the shin
  const out = [];
  for (const side of ['left', 'right']) {
    const leg = av.humanoid.getRawBoneNode(side + 'LowerLeg'), foot = av.humanoid.getRawBoneNode(side + 'Foot');
    if (!leg || !foot) continue;
    const a = leg.getWorldPosition(new THREE.Vector3()), f = foot.getWorldPosition(new THREE.Vector3());
    const len = a.distanceTo(f) * 0.5;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, len, 16, 1, true), mat(o.color || 0x5a3418, { side: THREE.DoubleSide }));
    m.position.copy(f.clone().lerp(a, 0.25));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(f).normalize());
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 20), mat(0x3a200e)); cuff.rotation.x = Math.PI / 2; cuff.position.y = len / 2; m.add(cuff);
    out.push([leg, m]);
    // the shoe part, pointing to the toes
    const toes = av.humanoid.getRawBoneNode(side + 'Toes');
    const tp = toes ? toes.getWorldPosition(new THREE.Vector3()) : f.clone().add(new THREE.Vector3(0, -0.06, 0.12));
    const fwd = new THREE.Vector3(tp.x - f.x, 0, tp.z - f.z);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1);
    fwd.normalize();
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.085, 0.25), mat(o.color || 0x5a3418));
    shoe.position.set(f.x + fwd.x * 0.06, Math.max(0.045, tp.y * 0.5 + 0.02), f.z + fwd.z * 0.06);
    shoe.rotation.y = Math.atan2(fwd.x, fwd.z);
    out.push([foot, shoe]);
  }
  return out;
}

function bracers(av, M, o) {
  const out = [];
  for (const side of ['left', 'right']) {
    const b = av.humanoid.getRawBoneNode(side + 'LowerArm');
    const hand = av.humanoid.getRawBoneNode(side + 'Hand');
    if (!b || !hand) continue;
    const a = b.getWorldPosition(new THREE.Vector3()), h = hand.getWorldPosition(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.07, 20, 1, true), mat(0xc8ccd2, { metal: 0.9, rough: 0.25, side: THREE.DoubleSide }));
    m.position.copy(a.clone().lerp(h, 0.72));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), h.clone().sub(a).normalize());
    out.push([b, m]);
  }
  return out;
}

// ---------------------------------------------------------------- costumes
// Female base = "f" (Scheherazade model), male base = "m" (Samir model).
// top / bottom: fabric for the shirt and the trousers/shorts.
const SUIT = [{ rect: [0.74, 0.43, 1, 0.665], spec: { pattern: 'plain', a: '#efe5cf' }, dark: 110, flat: true }, { rect: [0.57, 0.02, 1, 0.235], spec: { pattern: 'plain', a: '#6b4022' }, dark: 90 }, { rect: [0.78, 0, 1, 0.16], spec: { pattern: 'plain', a: '#e9c7a4' }, blue: true, flat: true }];
const C = {
  tn: {
    f: { label: 'Tunisienne', top: { pattern: 'gold', a: '#e8b3bf', c: '#d9b24a' }, skirt: { fabric: { pattern: 'gold', a: '#efc3cc', c: '#d9b24a' }, len: 'ankle', flare: 1.5, rep: 3 }, sash: { gold: true, h: 0.06 }, hats: [['forehead', { gem: 0xb0182a }], ['earrings', {}]], stride: 0.45 },
    m: { label: 'Tunisienne', top: { pattern: 'vest', a: '#7a1426', b: '#f3ead6', c: '#d9b24a' }, bottom: { pattern: 'plain', a: '#efe6d2' }, sash: { color: 0x8a1022, h: 0.07 }, hats: [['fez', { color: 0xa3121c, tall: 0.7, wide: 0.82 }]] },
  },
  ma: {
    f: { label: 'Marocaine', top: { pattern: 'gold', a: '#13704a', c: '#e1bb52' }, skirt: { fabric: { pattern: 'gold', a: '#13704a', c: '#e1bb52' }, len: 'ankle', flare: 1.55, rep: 2 }, sash: { gold: true, h: 0.075 }, hats: [['forehead', { gem: 0x0f9a5a }], ['earrings', {}]], stride: 0.45 },
    m: { label: 'Marocaine', top: { pattern: 'gold', a: '#f4efe2', c: '#2f8a52' }, bottom: { pattern: 'plain', a: '#f4efe2' }, skirt: { fabric: { pattern: 'gold', a: '#f4efe2', c: '#2f8a52' }, len: 'ankle', flare: 1.35, raise: 0.05, rep: 1 }, hats: [['fez', { color: 0xa3121c, tall: 1.05 }]], stride: 0.5 },
  },
  fr: {
    f: { label: 'Française', top: { pattern: 'plain', a: '#1d1d22' }, skirt: { fabric: { pattern: 'plain', a: '#1d1d22' }, len: 'ankle', flare: 1.5, apron: 0xf2f2ec }, hats: [['coiffe', {}]], stride: 0.45 },
    m: { label: 'Française', top: { pattern: 'stripes', a: '#1d2a5c', b: '#f6f6f2', n: 16 }, bottom: { pattern: 'plain', a: '#1c2446' }, scarf: { color: 0xb3141c }, hats: [['beret', { color: 0x1b2240 }]] },
  },
  gb: {
    f: { label: 'Anglaise', top: { pattern: 'floral', a: '#e79aa8', b: '#f3e9d6', c: '#8fbf7a' }, skirt: { fabric: { pattern: 'floral', a: '#e79aa8', b: '#f3e9d6', c: '#8fbf7a' }, len: 'ankle', flare: 1.7, rep: 3 }, hats: [['bonnet', { color: 0xd98aa6 }]], stride: 0.45 },
    m: { label: 'Anglaise', top: { pattern: 'tweed', a: '#7a5a3a' }, bottom: { pattern: 'tweed', a: '#5d4630' }, scarf: { color: 0x8a6a3a }, hats: [['flatcap', {}]] },
  },
  de: {
    f: { label: 'Allemande', top: { pattern: 'bodice', a: '#2f6b35', b: '#fbfbf7', c: '#c0392b' }, skirt: { fabric: { pattern: 'plain', a: '#2f6b35' }, len: 'calf', flare: 1.75, apron: 0xc0392b, apronLen: 0.8 }, hats: [], stride: 0.6 },
    m: { label: 'Allemande', top: { pattern: 'suspenders', a: '#c0392b', c: '#5a3a1c' }, bottom: { pattern: 'plain', a: '#6b4a2a' }, hats: [['tyrolean', {}]] },
  },
  jp: {
    f: { label: 'Japonaise', top: { pattern: 'kimono', under: 'floral', a: '#e0607e', b: '#f6c4cf', c: '#ffffff', collar: '#fff4f8' }, skirt: { fabric: { pattern: 'floral', a: '#e0607e', b: '#f6c4cf', c: '#ffffff' }, len: 'ankle', flare: 1.12, rep: 3 }, sash: { fabric: { pattern: 'gold', a: '#e7c56a', c: '#c0392b' }, color: 0xffffff, h: 0.13, raise: 0.06 }, hats: [['kanzashi', {}]], stride: 0.3 },
    m: { label: 'Japonaise', top: { pattern: 'kimono', a: '#1a1b21', collar: '#f1efe8', c: '#8d8f96' }, bottom: { pattern: 'pinstripe', a: '#2a2c33', b: '#6c707a' }, skirt: { fabric: { pattern: 'pinstripe', a: '#2a2c33', b: '#6c707a', n: 60 }, len: 'ankle', flare: 1.7, rep: 2 }, sash: { color: 0xe9e9e9, h: 0.06, knot: true, raise: 0.02 }, hats: [], stride: 0.55 },
  },
  es: {
    f: { label: 'Espagnole', top: { pattern: 'dots', a: '#141414', b: '#c4141f', n: 9 }, skirt: { fabric: { pattern: 'dots', a: '#141414', b: '#c4141f', n: 9 }, len: 'ankle', flare: 1.25, ruffles: 3, rep: 2 }, hats: [['rose', {}], ['earrings', {}]], stride: 0.35 },
    m: { label: 'Espagnole', top: { pattern: 'jacket', a: '#141414', b: '#f6f6f2' }, bottom: { pattern: 'plain', a: '#141414' }, sash: { color: 0xc4141f, h: 0.09 }, hats: [['cordobes', {}]] },
  },
  dz: {
    f: { label: 'Algérienne (kabyle)', top: { pattern: 'kabyle', b: '#f6f0e2' }, skirt: { fabric: { pattern: 'kabyle', b: '#f6f0e2' }, len: 'ankle', flare: 1.5, rep: 3 }, sash: { fabric: { pattern: 'stripes', a: '#c8202a', b: '#f2b51c', n: 10 }, color: 0xffffff, h: 0.08 }, hats: [['headband', {}], ['earrings', {}]], stride: 0.45 },
    m: { label: 'Algérienne (burnous)', top: { pattern: 'gold', a: '#f4efe4', c: '#b0182a' }, bottom: { pattern: 'plain', a: '#f4efe4' }, skirt: { fabric: { pattern: 'gold', a: '#f4efe4', c: '#b0182a' }, len: 'ankle', flare: 1.4, raise: 0.05, rep: 1 }, sash: { color: 0xb0182a, h: 0.06 }, hats: [['headband', {}]], stride: 0.5 },
  },
  cn: {
    f: { label: 'Chinoise (qipao)', top: { pattern: 'tang', a: '#b3121c', c: '#e2bd55' }, skirt: { fabric: { pattern: 'tang', a: '#b3121c', c: '#e2bd55' }, len: 'ankle', flare: 1.1, rep: 3 }, hats: [['kanzashi', { color: 0xd0101f }], ['earrings', {}]], stride: 0.3 },
    m: { label: 'Chinoise (tangzhuang)', top: { pattern: 'tang', a: '#1d2c6b', c: '#d9b24a' }, bottom: { pattern: 'plain', a: '#16161c' }, sash: { color: 0xa3121c, h: 0.05 }, hats: [] },
  },
  voyageur: {
    m: { label: 'Voyageur', top: { pattern: 'traveler', a: '#f1e8d4', b: '#283a7c', c: '#d6b25a' }, bottom: { pattern: 'plain', a: '#2a3160' }, skirt: { fabric: { pattern: 'traveler', a: '#f1e8d4', b: '#283a7c', c: '#d6b25a' }, len: 'knee', flare: 1.25, raise: 0.03, rep: 1, topScale: 1.08 }, sash: { color: 0x6b4022, h: 0.035, raise: 0.03 }, scarf: { color: 0xe9dcc0, big: true }, satchel: {}, boots: {},
      // the base model's dark under-suit becomes cream sleeves and indigo trousers, the gloves bare hands
      paint: { m: { body_bake: SUIT, body_nm: SUIT, huku_bake: [{ rect: [0.49, 0.455, 0.67, 0.88], spec: { pattern: 'plain', a: '#2a3160' } }] } },
      hats: [], stride: 0.75 },
    f: { label: 'Voyageuse', top: { pattern: 'traveler', a: '#f1e8d4', b: '#283a7c', c: '#d6b25a' }, skirt: { fabric: { pattern: 'traveler', a: '#f1e8d4', b: '#283a7c', c: '#d6b25a' }, len: 'calf', flare: 1.35, rep: 1 }, sash: { color: 0x6b4022, h: 0.035 }, scarf: { color: 0xe9dcc0, big: true }, satchel: {}, hats: [], stride: 0.55 },
  },
  salim: {
    m: { label: 'Prince des contes', top: { pattern: 'gold', a: '#f3efe6', c: '#7b4bb0' }, bottom: { pattern: 'plain', a: '#f3efe6' }, sash: { color: 0x6a3a9e, h: 0.08 }, hats: [['turban', {}], ['earrings', {}]], collar: true, bracers: true },
  },
};
export const COSTUMES = C;
export const COSTUME_ORDER = ['tn', 'ma', 'dz', 'fr', 'gb', 'de', 'jp', 'cn', 'es'];

// texture regions of each base model (0..1, image top-left origin)
const BASE = {
  f: {
    top: { mat: 'Tops', panels: [[0.2, 0.06, 0.8, 0.43], [0.2, 0.56, 0.8, 0.93]], sleeves: [[0, 0.07, 0.31, 0.27], [0.69, 0.07, 1, 0.27], [0, 0.57, 0.31, 0.77], [0.69, 0.57, 1, 0.77]] },
    bottom: { mat: 'Bottoms', panels: [[0, 0, 1, 0.36]] },
    hair: ['Hair', 'HairBack'], skin: ['Body_00', 'Face_00'],
  },
  m: {
    top: { mat: 'huku_bake', panels: [[0, 0.07, 0.245, 0.465], [0.245, 0.07, 0.49, 0.465]], sleeves: [[0.484, 0.09, 0.57, 0.465]] },
    bottom: { mat: 'huku_bake', panels: [[0, 0.455, 0.505, 0.88]] },
    hair: ['hair'], skin: ['body_bake'],
    // skin under the shirt, visible through the shirt's honeycomb cut-outs
    under: { mat: 'body_bake', rect: [0.54, 0.53, 0.77, 0.73] },
  },
};
const PANEL_PATTERNS = ['vest', 'jacket', 'bodice', 'suspenders', 'kimono', 'gold', 'kabyle', 'tang'];

export const SKINS = { light: null, fair: '#fff0e6', olive: '#f0d2b4', tan: '#e2b48e', brown: '#c99572', warm: '#f2cfb0', dark: '#9a6448' };

function matsByPrefix(av, prefix) {
  return av.materials.filter((m) => m.name && m.name.startsWith(prefix) && !m.name.includes('Outline'));
}
function outlineOf(av, m) { return av.materials.find((o) => o.name === m.name + ' (Outline)'); }

function setMap(av, m, tex, shade) {
  for (const x of [m, outlineOf(av, m)]) {
    if (!x) continue;
    if (x.userData.origMap === undefined) x.userData.origMap = x.map;
    x.map = tex;
    // the model's normal map carries details of the old clothes (logo, seams)
    if (x.normalMap && !shade && shade !== 'keep') { x.userData.origNormal = x.normalMap; x.normalMap = null; }
    if (x.shadeMultiplyTexture !== undefined) {
      if (x.userData.origShadeMap === undefined) x.userData.origShadeMap = x.shadeMultiplyTexture;
      // shaded side = darker version of the new fabric (the model's own shade map would show the old clothes)
      x.shadeMultiplyTexture = tex;
      if (x.shadeColorFactor && shade !== 'keep') {
        if (!x.userData.origShade) x.userData.origShade = x.shadeColorFactor.clone();
        x.shadeColorFactor.setRGB(shade || 0.74, (shade || 0.74) * 0.97, (shade || 0.74) * 1.05);
      }
    }
    x.needsUpdate = true;
  }
}

export function clearCostume(av) {
  if (av.costumeParts) for (const p of av.costumeParts) { p.removeFromParent(); p.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.userData.costume) o.material.dispose(); }); }
  av.costumeParts = [];
  for (const m of av.materials) {
    if (m.userData.origMap !== undefined) { m.map = m.userData.origMap; if (m.userData.origShadeMap !== undefined) m.shadeMultiplyTexture = m.userData.origShadeMap; m.needsUpdate = true; }
    if (m.userData.origNormal) { m.normalMap = m.userData.origNormal; m.userData.origNormal = null; m.needsUpdate = true; }
    if (m.userData.hiddenByCostume) { m.visible = true; m.userData.hiddenByCostume = false; }
    if (m.userData.origColor && m.color) m.color.copy(m.userData.origColor);
    if (m.userData.origShade && m.shadeColorFactor) m.shadeColorFactor.copy(m.userData.origShade);
    const oa = m.userData.origArm;
    if (oa) { m.map = oa.map; if (oa.color) m.color.copy(oa.color); if (oa.emissive && m.emissive) m.emissive.copy(oa.emissive); m.userData.origArm = null; m.needsUpdate = true; }
  }
  av.strideScale = 1;
}

// The boy model's shirt has a honeycomb of holes on the chest. Under it we slip a patch cut
// from the body, wearing the shirt's own (repainted) fabric, so the costume looks whole.
function patchHoles(av, base) {
  const shirtMat = matsByPrefix(av, base.top.mat)[0];
  const bodyMat = matsByPrefix(av, base.under.mat)[0];
  if (!shirtMat || !bodyMat) return null;
  const biggest = (mat) => { let m = null; av.scene.traverse((o) => { if (o.isSkinnedMesh && o.visible && (Array.isArray(o.material) ? o.material : [o.material]).includes(mat) && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; }); return m; };
  const shirt = biggest(shirtMat), body = biggest(bodyMat);
  if (!shirt || !body || !body.geometry.index) return null;
  const M = av.measure;
  av.root.updateMatrixWorld(true);
  const inRegion = (v) => v.x > 0.028 && v.x < 0.18 && v.y > M.chest.y - 0.12 && v.y < M.chest.y + 0.1 && v.z > M.chest.cz - 0.02;
  const posed = (mesh, i, v) => { mesh.getVertexPosition(i, v); mesh.localToWorld(v); return av.root.worldToLocal(v); };
  // shirt vertices near the chest, with their texture coordinates
  const sp = shirt.geometry.attributes.position, suv = shirt.geometry.attributes.uv;
  const sv = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) { posed(shirt, i, v); if (v.x > -0.09 && v.x < 0.21 && v.y > M.chest.y - 0.16 && v.y < M.chest.y + 0.18 && v.z > M.chest.cz - 0.02) sv.push([v.x, v.y, v.z, suv.getX(i), suv.getY(i)]); }
  if (sv.length < 10) return null;
  const bg = body.geometry, bp = bg.attributes.position, idx = bg.index.array;
  const bodyPos = new Map();
  const getP = (i) => { let p = bodyPos.get(i); if (!p) { p = posed(body, i, new THREE.Vector3()); bodyPos.set(i, p); } return p; };
  const tris = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b2 = idx[t + 1], c = idx[t + 2];
    if ((inRegion(getP(a)) || inRegion(getP(b2)) || inRegion(getP(c))) && Math.min(getP(a).x, getP(b2).x, getP(c).x) > 0.012 && Math.max(getP(a).y, getP(b2).y, getP(c).y) < M.chest.y + 0.125) tris.push(a, b2, c);
  }
  if (!tris.length) return null;
  const remap = new Map(); const order = [];
  for (const i of tris) if (!remap.has(i)) { remap.set(i, order.length); order.push(i); }
  const n = order.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const si = new (bg.attributes.skinIndex.array.constructor)(n * 4), sw = new Float32Array(n * 4);
  const bn = bg.attributes.normal;
  for (let k = 0; k < n; k++) {
    const i = order[k];
    const nx = bn ? bn.getX(i) : 0, ny = bn ? bn.getY(i) : 0, nz = bn ? bn.getZ(i) : 1;
    pos[k * 3] = bp.getX(i) + nx * 0.002; pos[k * 3 + 1] = bp.getY(i) + ny * 0.002; pos[k * 3 + 2] = bp.getZ(i) + nz * 0.002;
    nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
    for (let j = 0; j < 4; j++) { si[k * 4 + j] = bg.attributes.skinIndex.getComponent(i, j); sw[k * 4 + j] = bg.attributes.skinWeight.getComponent(i, j); }
    // texture coordinate of the nearest point of the shirt
    const p = getP(i);
    let best = 1e9, bu = 0, bv = 0;
    for (const q of sv) { const d = (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 + (q[2] - p.z) ** 2; if (d < best) { best = d; bu = q[3]; bv = q[4]; } }
    uv[k * 2] = bu; uv[k * 2 + 1] = bv;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(tris.map((i) => remap.get(i)));
  const patch = new THREE.SkinnedMesh(geo, shirtMat);
  patch.name = 'shirtPatch';
  patch.frustumCulled = false;
  patch.bind(body.skeleton, body.bindMatrix);
  patch.bindMode = body.bindMode;
  body.parent.add(patch);
  patch.position.copy(body.position); patch.quaternion.copy(body.quaternion); patch.scale.copy(body.scale);
  return patch;
}

// person: { base:'f'|'m', skin, hair } ; costumeId: 'tn'|'ma'|...|'salim'|'casual'
export function applyCostume(av, person, costumeId, color) {
  clearCostume(av);
  const base = BASE[person.base];
  if (!base) return;
  const M = av.measure || (av.measure = measure(av));
  // hair & skin
  if (person.hair) for (const pre of base.hair) for (const m of matsByPrefix(av, pre)) { if (m.userData.origMap || m.map) setMap(av, m, dye(m.userData.origMap || m.map, person.hair, 'dye' + pre + person.hair + person.base), 0.62); }
  const skin = SKINS[person.skin];
  if (skin) for (const pre of base.skin) for (const m of matsByPrefix(av, pre)) { m.color.set(skin); if (m.shadeColorFactor) m.shadeColorFactor.set(skin).multiplyScalar(0.8); }
  let spec = C[costumeId] && C[costumeId][person.base];
  if (!spec) return;
  if (color) {
    // the same costume, dyed: main cloth of the top and of the skirt / robe
    spec = JSON.parse(JSON.stringify(spec));
    if (spec.top) spec.top.a = color;
    if (spec.skirt && spec.skirt.fabric) spec.skirt.fabric.a = color;
    else if (spec.skirt) spec.skirt.color = color;
  }
  const ck = color || '';
  // fabrics: every panel of the shirt / trousers gets the new cloth, keeping the folds
  const regions = {};
  const add = (which, fabric) => {
    const r = base[which];
    const list = regions[r.mat] || (regions[r.mat] = []);
    for (const rect of r.panels) list.push({ rect, spec: fabric });
    if (r.sleeves) {
      const sl = fabric.sleeve || (PANEL_PATTERNS.includes(fabric.pattern) && fabric.pattern !== 'gold' && fabric.pattern !== 'tang' && fabric.pattern !== 'kimono' ? { pattern: 'plain', a: fabric.b || '#f4f1ea' } : fabric.pattern === 'kimono' ? { ...fabric, pattern: fabric.under || 'plain' } : fabric);
      for (const rect of r.sleeves) list.push({ rect, spec: sl });
    }
  };
  if (spec.top) add('top', spec.top);
  if (spec.bottom) add('bottom', spec.bottom);
  if (spec.paint && spec.paint[person.base]) for (const [matName, list] of Object.entries(spec.paint[person.base])) (regions[matName] || (regions[matName] = [])).push(...list);
  for (const [matName, regs] of Object.entries(regions)) {
    for (const m of matsByPrefix(av, matName)) {
      const orig = m.userData.origMap || m.map;
      if (!orig) continue;
      setMap(av, m, repaint(orig, regs, 'rp' + person.base + costumeId + matName + ck));
      if (!base.skin.includes(matName)) m.color.set(0xffffff);
    }
  }
  // 3D pieces
  const head = av.humanoid.getRawBoneNode('head');
  const hips = av.humanoid.getRawBoneNode('hips');
  const chest = av.humanoid.getRawBoneNode('upperChest') || av.humanoid.getRawBoneNode('chest') || av.humanoid.getRawBoneNode('spine');
  const parts = [];
  const attach = (bone, obj) => { av.root.add(obj); obj.updateMatrixWorld(true); bone.attach(obj); parts.push(obj); };
  for (const [kind, o] of spec.hats || []) {
    const h = HATS[kind](M, o);
    const g = headGroup(av, M); g.add(h);
    attach(head, g);
  }
  if (spec.skirt) attach(hips, skirt(M, spec.skirt));
  if (spec.sash) attach(hips, sash(M, spec.sash));
  if (spec.scarf) attach(chest, scarf(M, spec.scarf));
  if (spec.collar) attach(chest, collar(M, spec));
  if (spec.satchel) attach(chest, satchel(M, spec.satchel));
  if (spec.boots) for (const [bone, m] of boots(av, M, spec.boots)) attach(bone, m);
  if (spec.bracers) for (const [bone, m] of bracers(av, M, spec)) attach(bone, m);
  if (spec.sleeves && person.base === 'm') {
    for (const m of av.materials) {
      if (/^arm_(mat|plastic)/.test(m.name) || /^armgear/.test(m.name) || /^green_emit/.test(m.name)) {
        if (!m.userData.origArm) m.userData.origArm = { map: m.map, color: m.color && m.color.clone(), emissive: m.emissive && m.emissive.clone() };
        const hex = /^arm_(mat|plastic)/.test(m.name) ? spec.sleeves[0] : /^armgear/.test(m.name) ? spec.sleeves[1] : spec.sleeves[2];
        m.map = null; if (m.color) m.color.set(hex); if (m.shadeColorFactor) m.shadeColorFactor.set(hex).multiplyScalar(0.72); if (m.emissive) m.emissive.set(0x000000); if (m.emissiveMap) m.emissiveMap = null;
        m.needsUpdate = true;
      }
    }
  }
  if (base.under && spec.top) { try { const pt = patchHoles(av, base); if (pt) parts.push(pt); } catch (e) { console.warn('patch', e); } }
  for (const p of parts) p.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material && !av.materials.includes(o.material)) { o.material.userData.costume = true; } } });
  av.costumeParts = parts;
  av.strideScale = spec.stride || 1;
  if (av.rim) av.setRim(av.rim[0], av.rim[1]);
}
