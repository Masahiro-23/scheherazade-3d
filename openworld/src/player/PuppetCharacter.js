// Le héros de ton illustration, animé comme une marionnette de papier (technique « cut-out » des
// jeux en 2D peinte) : le dessin est découpé en 5 morceaux (corps + sacoche, bras gauche, bras droit,
// jambe gauche, jambe droite) qui bougent chacun autour de leur articulation. Ce sont les pixels de ta
// peinture : aucune forme géométrique, aucun modèle 3D. La carte se tourne toujours vers la caméra et
// ses matériaux n'écrivent pas dans la profondeur, donc la passe « anime » laisse le dessin intact.
// Même interface que Character / PaperCharacter (root, update, jump, speaking, talking, dispose).
import * as THREE from 'three';

// découpage fait dans ton image (tools/hero_layers.py) : coordonnées en pixels du dessin 338 x 979
export const HERO_PEINT = {
  id: 'hero-peint', w: 338, h: 979, ground: 951, top: 3, height: 1.7,
  layers: {
    legL: { pivot: [128, 640], base: 23, order: 10 },   // pied gauche relevé dans le dessin : on le pose au sol
    legR: { pivot: [214, 640], base: -23, order: 10 },
    body: { pivot: [169, 951], order: 11 },
    armL: { pivot: [45, 322], order: 12 },
    armR: { pivot: [285, 312], order: 12 },
  },
};

const loader = new THREE.TextureLoader();
function load(url) {
  return new Promise((res, rej) => loader.load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    res(t);
  }, undefined, rej));
}

let blobTex = null;
function blob(r) {
  if (!blobTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(25,12,30,0.55)'); grd.addColorStop(1, 'rgba(25,12,30,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r * 0.55), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 1;
  return m;
}

export class PuppetCharacter {
  static async load(def = HERO_PEINT, base = 'characters/') {
    const c = new PuppetCharacter();
    await c._load(def, base);
    return c;
  }

  async _load(def, base) {
    this.def = def; this.source = `${base}${def.id}-*.webp (le héros de ton illustration)`;
    this.animSources = { marche: 'marionnette du dessin' }; this.clipMode = false; this.clipSpeed = { walk: 1.65, run: 4.8 }; this.vrm = null;
    this.height = def.height;
    const s = (this.px = def.height / (def.ground - def.top)); // mètres par pixel
    const toCard = (x, y) => new THREE.Vector2((x - def.w / 2) * s, (def.ground - y) * s);
    const root = (this.root = new THREE.Group());
    this.pivot = new THREE.Group(); root.add(this.pivot);  // se tourne vers la caméra
    this.card = new THREE.Group(); this.pivot.add(this.card); // rebond et balancement
    this.parts = {}; this.mats = [];
    const names = Object.keys(def.layers);
    const texs = await Promise.all(names.map((n) => load(`${base}${def.id}-${n}.webp`)));
    const geo = new THREE.PlaneGeometry(def.w * s, def.h * s);
    const centre = toCard(def.w / 2, def.h / 2);
    names.forEach((n, i) => {
      const L = def.layers[n];
      const mat = new THREE.MeshBasicMaterial({ map: texs[i], transparent: true, alphaTest: 0.02, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = L.order; mesh.frustumCulled = false;
      const p = toCard(L.pivot[0], L.pivot[1]);
      const g = new THREE.Group();
      g.position.set(p.x, p.y, 0);
      mesh.position.set(centre.x - p.x, centre.y - p.y, 0);
      g.add(mesh);
      g.userData.base = new THREE.Vector3(p.x, p.y - (L.base || 0) * s, 0);
      g.position.copy(g.userData.base);
      this.card.add(g); this.parts[n] = g; this.mats.push(mat);
    });
    this.geo = geo;
    this.blob = blob(0.75); root.add(this.blob);
    this.phase = 0; this.amp = 0; this.t = 0; this.talking = 0; this.speaking = false; this.air = 0; this.lean = 0;
    this.card.children[0].children[0].onBeforeRender = (r, sc, camera) => this._face(camera);
    return this;
  }

  setTint(color) { for (const m of this.mats) m.color.set(color); }

  _face(camera) {
    const wp = this._wp || (this._wp = new THREE.Vector3());
    this.root.getWorldPosition(wp);
    const toCam = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z);
    this.pivot.rotation.y = toCam - this.root.rotation.y;
    // de côté : il se penche un peu vers où il marche
    let rel = this.root.rotation.y - toCam; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    this._side = Math.sin(rel);
  }

  update(dt, { speed = 0, walkSpeed = 1.6, runSpeed = 4.8, airborne = false, talking = false } = {}) {
    const { MathUtils: M } = THREE, s = this.px, P = this.parts;
    this.t += dt;
    this.talking = M.damp(this.talking, talking ? 1 : 0, 6, dt);
    this.air = M.damp(this.air, airborne ? 1 : 0, 12, dt);
    const move = Math.min(1, speed / walkSpeed), run = M.clamp((speed - walkSpeed) / (runSpeed - walkSpeed), 0, 1);
    // un pas tous les 0,7 m (marche) à 1,2 m (course) : la cadence suit le sol, pas de glissade
    const stride = M.lerp(0.7, 1.2, run);
    this.phase += (speed * dt) / stride * Math.PI;
    this.amp = M.damp(this.amp, move, move > this.amp ? 8 : 5, dt); // à l'arrêt les deux pieds se reposent au sol
    const a = this.amp, sn = Math.sin(this.phase);
    // jambes : en s'éloignant, le pied qui avance remonte (plus loin), l'autre descend (plus près)
    const legA = (22 + 12 * run) * a;
    for (const [n, ph] of [['legL', 0], ['legR', Math.PI]]) {
      const g = P[n], o = Math.sin(this.phase + ph) * legA;
      g.position.y = g.userData.base.y + o * s;
      const far = Math.max(0, o) / 34; // le pied lointain rapetisse un peu
      g.scale.setScalar(1 - far * 0.05);
      g.rotation.z = Math.sin(this.phase + ph) * 0.03 * a * (n === 'legL' ? 1 : -1);
    }
    // bras : balancier opposé aux jambes, plus ample en courant
    const armA = (0.07 + 0.08 * run) * a;
    P.armL.rotation.z = sn * armA; P.armR.rotation.z = sn * armA * 0.7; // la sacoche retient le bras droit
    P.armL.scale.y = 1 - Math.max(0, -sn) * 0.04 * a; P.armR.scale.y = 1 - Math.max(0, sn) * 0.04 * a;
    // corps : plus haut quand les pieds se croisent, balancement d'une hanche à l'autre
    const breathe = Math.sin(this.t * 2.1) * 0.006 * (1 - a);
    const say = this.speaking ? Math.abs(Math.sin(this.t * 11)) * 0.008 : 0;
    const bob = (1 - Math.abs(sn)) * (8 + 6 * run) * a * s;
    P.body.position.y = P.body.userData.base.y + bob;
    P.body.scale.y = 1 + breathe + say;
    P.armL.position.y = P.armL.userData.base.y + bob + breathe * 0.6;
    P.armR.position.y = P.armR.userData.base.y + bob + breathe * 0.6;
    this.lean = M.damp(this.lean, -(this._side || 0) * move * (0.05 + 0.04 * run), 5, dt);
    this.card.rotation.z = sn * 0.012 * a + this.lean + Math.sin(this.t * 2.6) * 0.015 * this.talking;
    this.card.position.y = this.air * 0.04;
    this.blob.scale.setScalar(1 - this.air * 0.3);
  }

  jump() {}

  dispose() {
    this.root.removeFromParent();
    this.geo.dispose(); for (const m of this.mats) { m.map?.dispose(); m.dispose(); }
    this.blob.geometry.dispose(); this.blob.material.dispose();
  }
}
