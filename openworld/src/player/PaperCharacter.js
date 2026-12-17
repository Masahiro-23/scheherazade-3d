// Personnage « dessin » : tes fiches de personnage (vue de face, de profil, de dos) découpées et posées
// dans la ville comme une carte qui se tourne toujours vers la caméra, à la manière des jeux 2,5D.
// La vue affichée dépend de l'angle entre le regard du personnage et la caméra (face / profil / dos),
// le profil est retourné en miroir pour l'autre côté. La marche fait rebondir et balancer le dessin au
// rythme des pas (cadence liée à la distance parcourue), la parole le fait s'animer légèrement.
// Même interface que Character (root, update, jump, speaking, talking, dispose).
import * as THREE from 'three';

const texLoader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url) {
  if (!texCache.has(url)) {
    texCache.set(url, new Promise((res, rej) => texLoader.load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      res(t);
    }, undefined, rej)));
  }
  return texCache.get(url);
}

// ombre douce sous les pieds
let blobTex = null;
function blob(r) {
  if (!blobTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(40,20,30,0.5)'); grd.addColorStop(1, 'rgba(40,20,30,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r * 0.7), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

export class PaperCharacter {
  // def: { id, height, sideFaces: 'left'|'right' }, base: 'characters/'
  static async load(def, base = 'characters/') {
    const c = new PaperCharacter();
    await c._load(def, base);
    return c;
  }

  async _load(def, base) {
    this.def = def; this.source = `${base}${def.id}-*.webp (ton dessin)`;
    this.animSources = {}; this.clipMode = false; this.clipSpeed = { walk: 1.65, run: 4.8 }; this.vrm = null;
    const [front, side, back] = await Promise.all(['front', 'side', 'back'].map((v) => tex(`${base}${def.id}-${v}.webp`)));
    this.tex = { front, side, back };
    this.height = def.height || 1.7;
    const root = (this.root = new THREE.Group());
    // la carte : une seule face, ancrée aux pieds, dont la largeur suit l'image affichée
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
    this.mat = new THREE.MeshBasicMaterial({ map: front, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xffffff });
    this.card = new THREE.Mesh(geo, this.mat);
    this.card.frustumCulled = false;
    this.pivot = new THREE.Group(); // tourne vers la caméra
    this.pivot.add(this.card);
    root.add(this.pivot);
    this.blob = blob(this.height * 0.42);
    root.add(this.blob);
    this.view = 'front'; this.mirror = false;
    this._setView('front', false);
    this.phase = 0; this.t = Math.random() * 10; this.talking = 0; this.speaking = false; this.air = 0;
    // la carte se tourne vers la caméra juste avant d'être dessinée
    this.card.onBeforeRender = (r, s, camera) => this._face(camera);
    return this;
  }

  // teinte de la ville (crépuscule à Tokyo, soleil doré à Marrakech) pour que le dessin s'intègre
  setTint(color) { this.mat.color.set(color); }

  _setView(v, mirror) {
    if (v === this.view && mirror === this.mirror && this._w) return;
    this.view = v; this.mirror = mirror;
    const t = this.tex[v];
    this.mat.map = t; this.mat.needsUpdate = true;
    const img = t.image, aspect = img.width / img.height;
    this._w = this.height * aspect;
    this.card.scale.set(this._w * (mirror ? -1 : 1), this.height, 1);
  }

  _face(camera) {
    const wp = this._wp || (this._wp = new THREE.Vector3());
    this.root.getWorldPosition(wp);
    const dx = camera.position.x - wp.x, dz = camera.position.z - wp.z;
    const toCam = Math.atan2(dx, dz);
    // la carte regarde la caméra (rotation autour de la verticale seulement)
    this.pivot.rotation.y = toCam - this.root.rotation.y;
    // angle entre la direction du personnage et la caméra -> quelle vue montrer (avec hystérésis)
    let rel = toCam - this.root.rotation.y; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const a = Math.abs(rel), h = 0.12;
    let v = this.view;
    if (a < 0.9 - (v === 'front' ? -h : h)) v = 'front';
    else if (a > 2.25 + (v === 'back' ? -h : h)) v = 'back';
    else v = 'side';
    // profil : le dessin regarde vers la gauche de l'image ; s'il marche vers la droite de l'écran, miroir
    const facesLeft = (this.def.sideFaces || 'left') === 'left';
    const mirror = v === 'side' ? (rel > 0) === facesLeft : false;
    this._setView(v, mirror);
  }

  update(dt, { speed = 0, walkSpeed = 1.6, runSpeed = 4.8, airborne = false, talking = false } = {}) {
    this.t += dt;
    this.talking = THREE.MathUtils.damp(this.talking, talking ? 1 : 0, 6, dt);
    this.air = THREE.MathUtils.damp(this.air, airborne ? 1 : 0, 12, dt);
    const move = Math.min(1, speed / walkSpeed), run = THREE.MathUtils.clamp((speed - walkSpeed) / (runSpeed - walkSpeed), 0, 1);
    // un pas tous les 0,65 m (marche) à 1,1 m (course) : le rebond suit le sol, pas le temps
    const stride = THREE.MathUtils.lerp(0.65, 1.1, run);
    this.phase += (speed * dt) / stride * Math.PI;
    const step = Math.abs(Math.sin(this.phase));
    const H = this.height;
    const bob = (step * (0.025 + 0.035 * run)) * H * move * (1 - this.air);
    const sway = Math.sin(this.phase) * (0.035 + 0.02 * run) * move;
    const breathe = Math.sin(this.t * 2.1) * 0.008 * (1 - move);
    const say = this.speaking ? Math.abs(Math.sin(this.t * 11)) * 0.012 : 0;
    const gest = Math.sin(this.t * 2.6) * 0.02 * this.talking;
    const squash = 1 - step * 0.025 * move + breathe + say + this.air * 0.05;
    this.card.position.y = bob;
    this.card.rotation.z = sway + gest;
    this.card.scale.y = H * squash;
    this.card.scale.x = this._w * (this.mirror ? -1 : 1) * (1 + (1 - squash) * 0.5);
    this.blob.scale.setScalar(1 - this.air * 0.3);
  }

  jump() {}

  dispose() {
    this.root.removeFromParent();
    this.card.geometry.dispose(); this.mat.dispose(); this.blob.geometry.dispose(); this.blob.material.dispose();
  }
}
