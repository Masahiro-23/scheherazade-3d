// A short beard + moustache, shaped by projecting a grid onto the character's own face.
import * as THREE from 'three';

function beardTexture() {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  // density mask: u = across the face (0 left ear .. 1 right ear), v = 0 under chin .. 1 top
  const MOUTH = 0.72;
  const mask = (u, v) => {
    const x = (u - 0.5) * 2; // -1..1
    const ax = Math.abs(x);
    // jaw + chin: under the lower lip in the middle, rising to sideburns at the ears
    const line = MOUTH - 0.065 + 0.04 * Math.min(1, ax / 0.35) + 0.13 * Math.pow(Math.max(0, ax - 0.3) / 0.7, 1.3);
    let m = v < line ? 1 : Math.max(0, 1 - (v - line) / 0.035);
    // thin moustache above the upper lip, joined to the chin by the mouth corners
    const mous = ax < 0.3 && v > MOUTH + 0.036 && v < MOUTH + 0.078 ? 1 - Math.max(0, ax - 0.22) / 0.08 : 0;
    const corner = ax > 0.2 && ax < 0.32 && v > MOUTH - 0.08 && v < MOUTH + 0.1 ? 0.8 : 0;
    m = Math.max(m, mous, corner);
    // keep the lips clear
    const mx = x / 0.22, my = (v - MOUTH) / 0.034;
    if (mx * mx + my * my < 1) m = 0;
    m *= Math.min(1, (1 - ax) / 0.1);
    return Math.max(0, Math.min(1, m));
  };
  for (let i = 0; i < 26000; i++) {
    const u = Math.random(), v = Math.random();
    const m = mask(u, v);
    if (m <= 0 || Math.random() > m) continue;
    const x = u * W, y = (1 - v) * H;
    const len = 5 + Math.random() * 7;
    const ang = Math.PI / 2 + (u - 0.5) * 0.9 + (Math.random() - 0.5) * 0.5;
    const shade = 18 + Math.random() * 30;
    g.strokeStyle = `rgba(${shade + 18},${shade + 6},${shade},${0.5 + Math.random() * 0.4})`;
    g.lineWidth = 1.2 + Math.random() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  // solid base under the strands so it reads as a beard at a distance
  const img = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = mask(x / W, 1 - y / H);
    const k = (y * W + x) * 4;
    if (m > 0.3 && img.data[k + 3] < 150) {
      img.data[k] = 52; img.data[k + 1] = 38; img.data[k + 2] = 30; img.data[k + 3] = Math.max(img.data[k + 3], Math.round(150 * m));
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function addBeard(av, opts = {}) {
  const head = av.humanoid.getRawBoneNode('head');
  let face = null;
  av.scene.traverse((o) => {
    if (!o.isMesh || face) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some((m) => m.name === (opts.skin || 'body_bake')) && /head/.test(o.name)) face = o;
  });
  if (!face || !head) return null;
  av.root.updateMatrixWorld(true);
  const hp = head.getWorldPosition(new THREE.Vector3());
  // ray origin inside the head, around the mouth height
  const C = new THREE.Vector3(0, hp.y + (opts.mouthUp || 0.03), hp.z - 0.005);
  const ray = new THREE.Raycaster();
  // Raycasting a skinned mesh re-skins every vertex for every ray (very slow on a phone).
  // Skin the face once, keep only the triangles around the mouth, and cast against that.
  const fg = face.geometry, idx = fg.index, nv = fg.attributes.position.count;
  const wp = new Float32Array(nv * 3), tv = new THREE.Vector3();
  face.updateMatrixWorld(true);
  if (face.skeleton) face.skeleton.update();
  for (let i = 0; i < nv; i++) { face.getVertexPosition(i, tv); tv.applyMatrix4(face.matrixWorld); wp[i * 3] = tv.x; wp[i * 3 + 1] = tv.y; wp[i * 3 + 2] = tv.z; }
  const near = [], R2 = 0.16 * 0.16;
  const triCount = idx ? idx.count / 3 : nv / 3;
  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const cx = (wp[a * 3] + wp[b * 3] + wp[c * 3]) / 3 - C.x, cy = (wp[a * 3 + 1] + wp[b * 3 + 1] + wp[c * 3 + 1]) / 3 - C.y, cz = (wp[a * 3 + 2] + wp[b * 3 + 2] + wp[c * 3 + 2]) / 3 - C.z;
    if (cx * cx + cy * cy + cz * cz > R2) continue;
    for (const v of [a, b, c]) near.push(wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]);
  }
  const probeGeo = new THREE.BufferGeometry();
  probeGeo.setAttribute('position', new THREE.Float32BufferAttribute(near, 3));
  const probe = new THREE.Mesh(probeGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld(true);
  const NU = 34, NV = 16;
  const pos = new Float32Array(NU * NV * 3);
  const uv = new Float32Array(NU * NV * 2);
  const ok = new Uint8Array(NU * NV);
  const dir = new THREE.Vector3();
  const phiMax = 1.5;
  for (let j = 0; j < NV; j++) {
    const v = j / (NV - 1);
    for (let i = 0; i < NU; i++) {
      const u = i / (NU - 1);
      const phi = (u - 0.5) * 2 * phiMax;
      // bottom rows aim down under the chin, top rows aim level (sides go higher for sideburns)
      const side = Math.abs(u - 0.5) * 2;
      const alpha = -1.05 + v * (1.05 + 0.18 + side * 0.55);
      dir.set(Math.sin(phi) * Math.cos(alpha), Math.sin(alpha), Math.cos(phi) * Math.cos(alpha)).normalize();
      ray.set(C, dir);
      ray.far = 0.3;
      const hits = ray.intersectObject(probe, false);
      const k = j * NU + i;
      if (hits.length) {
        const h = hits[hits.length - 1]; // outermost surface
        const n = dir.clone();
        const p = h.point.clone().addScaledVector(n, 0.0035 + 0.003 * (1 - v));
        pos.set([p.x, p.y, p.z], k * 3);
        ok[k] = 1;
      } else {
        const p = C.clone().addScaledVector(dir, 0.09);
        pos.set([p.x, p.y, p.z], k * 3);
      }
      uv.set([u, v], k * 2);
    }
  }
  probeGeo.dispose(); probe.material.dispose();
  const index = [];
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NU - 1; i++) {
    const a = j * NU + i, b = a + 1, c = a + NU, d = c + 1;
    if (ok[a] && ok[b] && ok[c] && ok[d]) index.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: beardTexture(), alphaTest: 0.03, transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, color: 0xffffff });
  mat.name = 'beard';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'beard';
  mesh.frustumCulled = false;
  av.root.add(mesh);
  head.attach(mesh); // follow the head from now on, keeping its world placement
  av.materials.push(mat);
  mat.userData.origColor = mat.color.clone();
  return mesh;
}
