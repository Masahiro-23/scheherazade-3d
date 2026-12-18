// Décor peint jouable (technique des JRPG à décors précalculés) : l'illustration est l'image de fond,
// une caméra 3D fixe est calée exactement sur sa perspective (horizon, point de fuite, hauteur des
// yeux), et le héros 3D marche sur le sol invisible de la peinture, avec son ombre posée dessus.
// Les zones où l'on peut marcher sont dessinées en pixels sur l'image.
import * as THREE from 'three';

export class PaintedWorld {
  constructor({ city, renderer, camera }) {
    this.kind = 'painted';
    this.city = city; this.P = city.painted; this.camera = camera; this.renderer = renderer;
    this.group = new THREE.Group();
    this.collision = []; this.places = []; this.roads = []; this.footprints = [];
  }

  async start(onProgress) {
    const P = this.P;
    this.tex = await new THREE.TextureLoader().loadAsync(P.image);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    onProgress && onProgress(0.8);
    // virtual frame centred on the principal point (horizon, vanishing point): shift lens, verticals stay vertical
    this.fullW = 2 * Math.max(P.vpX, P.w - P.vpX);
    this.fullH = 2 * Math.max(P.horizonY, P.h - P.horizonY);
    this.ox = this.fullW / 2 - P.vpX; this.oy = this.fullH / 2 - P.horizonY;
    this.fixedCamera = { pos: new THREE.Vector3(0, P.eye, 0), yaw: 0 };
    // ombres portées sur la peinture (sol invisible qui ne garde que l'ombre)
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.38, color: 0x1a1030 }));
    sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true;
    this.group.add(sh);
    this.spawn = this.toGround(P.spawn[0], P.spawn[1]);
    this.spots = (P.spots || []).map(([u, v]) => this.toGround(u, v));
    this.attributionText = P.credit || '';
    this.fit();
  }

  // pixel de la peinture -> point du sol (m) ; et l'inverse
  toGround(u, v) {
    const P = this.P, z = -P.f * P.eye / Math.max(1, v - P.horizonY);
    return new THREE.Vector3((u - P.vpX) * -z / P.f, 0, z);
  }
  toImage(x, z) { const P = this.P; return [P.vpX + x * P.f / -z, P.horizonY + P.f * P.eye / -z]; }
  inside(x, z) {
    if (z > -0.5) return false;
    const [u, v] = this.toImage(x, z), poly = this.P.walk;
    let inn = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > v) !== (yj > v) && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inn = !inn;
    }
    return inn;
  }

  // cadrage « cover » de la peinture à la taille de l'écran, et la caméra qui va avec
  fit() {
    const P = this.P, A = innerWidth / innerHeight;
    let vw = P.w, vh = P.w / A;
    if (vh > P.h) { vh = P.h; vw = P.h * A; }
    const cx = Math.min(Math.max(0, (P.focusX ?? P.w / 2) - vw / 2), P.w - vw);
    const cy = Math.min(Math.max(0, (P.focusY ?? P.h / 2) - vh / 2), P.h - vh);
    const cam = this.camera;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.fullH / 2 / P.f));
    cam.aspect = vw / vh;
    cam.setViewOffset(this.fullW, this.fullH, this.ox + cx, this.oy + cy, vw, vh);
    cam.updateProjectionMatrix();
    this.tex.repeat.set(vw / P.w, vh / P.h);
    this.tex.offset.set(cx / P.w, 1 - (cy + vh) / P.h);
  }

  // l'API des autres cartes
  groundAt() { return 0; }
  free(x, z) { return this.inside(x, z); }
  walkable(x, z) { return this.inside(x, z) ? new THREE.Vector3(x, 0, z) : null; }
  blocked(x0, z0, x1, z1) { return !this.inside(x1, z1); }
  update() {}
  attribution() { return { logo: null, text: this.attributionText }; }
  dispose() {
    this.camera.clearViewOffset(); this.camera.fov = 55; this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.group.removeFromParent(); if (this.tex) this.tex.dispose();
  }
}
