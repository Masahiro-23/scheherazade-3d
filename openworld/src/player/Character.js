// Un personnage animé (héros ou PNJ) chargé depuis un vrai modèle : .glb (Tripo3D, Meshy, Mixamo…)
// ou .vrm (VRoid Studio). Aucune primitive géométrique : si un fichier manque, on prend un autre vrai
// modèle (les VRM de l'appli Shérazade 3D).
//
// Animation :
//  - si des clips existent (dans le .glb, ou idle/walk/run/jump/talking .glb/.fbx de Mixamo), ils sont
//    joués en « blend tree » continu Idle <-> Walk <-> Run, avec timeScale réglé sur la vitesse réelle ;
//    les clips Mixamo sont reciblés automatiquement sur un VRM ;
//  - sinon, une marche procédurale sur les os humanoïdes du VRM, dont la cadence suit la distance
//    parcourue (pas de patinage).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { dress } from './looks.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { MANIFEST, exists, firstOf } from '../assets/assetManifest.js';

const gltfLoader = new GLTFLoader();
gltfLoader.register((p) => new VRMLoaderPlugin(p));
const fbxLoader = new FBXLoader();
const cache = new Map();
const SAMIR_HIDE = ['robo_arm', 'arm_mat', 'arm_plastic', 'armgear_plastic', 'backpack', 'anim_logo', 'green_emit', 'robo_face', 'wear_metal', 'glass'];

function loadGLTF(url) {
  if (!cache.has(url)) cache.set(url, gltfLoader.loadAsync(url));
  return cache.get(url);
}

// --- Mixamo -> VRM (d'après l'exemple officiel de three-vrm) ---
const MIXAMO_TO_VRM = {
  mixamorigHips: 'hips', mixamorigSpine: 'spine', mixamorigSpine1: 'chest', mixamorigSpine2: 'upperChest',
  mixamorigNeck: 'neck', mixamorigHead: 'head',
  mixamorigLeftShoulder: 'leftShoulder', mixamorigLeftArm: 'leftUpperArm', mixamorigLeftForeArm: 'leftLowerArm', mixamorigLeftHand: 'leftHand',
  mixamorigRightShoulder: 'rightShoulder', mixamorigRightArm: 'rightUpperArm', mixamorigRightForeArm: 'rightLowerArm', mixamorigRightHand: 'rightHand',
  mixamorigLeftUpLeg: 'leftUpperLeg', mixamorigLeftLeg: 'leftLowerLeg', mixamorigLeftFoot: 'leftFoot', mixamorigLeftToeBase: 'leftToes',
  mixamorigRightUpLeg: 'rightUpperLeg', mixamorigRightLeg: 'rightLowerLeg', mixamorigRightFoot: 'rightFoot', mixamorigRightToeBase: 'rightToes',
};

function retargetMixamoToVRM(asset, clip, vrm) {
  const tracks = [];
  const restInv = new THREE.Quaternion(), parentRest = new THREE.Quaternion(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  const hipsNode = asset.getObjectByName('mixamorigHips');
  if (!hipsNode) return null;
  const motionHipsHeight = hipsNode.position.y || 1;
  const vrmHipsY = vrm.humanoid.getNormalizedBoneNode('hips').getWorldPosition(v).y;
  const vrmRootY = vrm.scene.getWorldPosition(v).y;
  const scale = Math.abs(vrmHipsY - vrmRootY) / motionHipsHeight;
  const v0 = vrm.meta && vrm.meta.metaVersion === '0';
  for (const track of clip.tracks) {
    const [rig, prop] = track.name.split('.');
    const bone = MIXAMO_TO_VRM[rig];
    const node = bone && vrm.humanoid.getNormalizedBoneNode(bone);
    const src = asset.getObjectByName(rig);
    if (!node || !src) continue;
    src.getWorldQuaternion(restInv).invert();
    src.parent.getWorldQuaternion(parentRest);
    if (track instanceof THREE.QuaternionKeyframeTrack) {
      const vals = track.values.slice();
      for (let i = 0; i < vals.length; i += 4) {
        q.fromArray(vals, i).premultiply(parentRest).multiply(restInv).toArray(vals, i);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${node.name}.${prop}`, track.times, vals.map((x, i) => (v0 && i % 2 === 0 ? -x : x))));
    } else if (track instanceof THREE.VectorKeyframeTrack && bone === 'hips' && prop === 'position') {
      const vals = track.values.map((x, i) => (v0 && i % 3 !== 1 ? -x : x) * scale);
      for (let i = 0; i < vals.length; i += 3) { vals[i] = vals[0]; vals[i + 2] = vals[2]; } // « In Place »
      tracks.push(new THREE.VectorKeyframeTrack(`${node.name}.${prop}`, track.times, vals));
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// « In Place » forcé : on enlève le déplacement horizontal des hanches (sinon le modèle glisse)
function inPlace(clip) {
  for (const t of clip.tracks) {
    if (!/\.position$/.test(t.name) || !/hips/i.test(t.name)) continue;
    const x0 = t.values[0], z0 = t.values[2];
    for (let i = 0; i < t.values.length; i += 3) { t.values[i] = x0; t.values[i + 2] = z0; }
  }
  return clip;
}

function pickClip(clips, re) { return clips.find((c) => re.test(c.name)); }

export class Character {
  // opts: { urls: [..], fallbackUrl, animBase: 'animations/', height: 1.7, shared: bool }
  static async load(opts) {
    const c = new Character();
    await c._load(opts);
    return c;
  }

  async _load({ urls = [], fallbackUrl, animBase = 'animations/', height = 1.7, clone = false, prefix = '', look = null, fitHeight = false }) {
    const url = (await firstOf(urls)) || fallbackUrl;
    this.source = url;
    let gltf;
    if (clone && !/\.vrm$/.test(url)) gltf = await loadGLTF(url);
    else gltf = await gltfLoader.loadAsync(url); // un VRM ne se clone pas : un chargement par personnage
    this.vrm = gltf.userData.vrm || null;
    const root = new THREE.Group();
    let model;
    if (this.vrm) {
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);
      VRMUtils.rotateVRM0(this.vrm); // tous les modèles regardent vers +Z
      model = this.vrm.scene;
      this.vrm.springBoneManager && this.vrm.springBoneManager.reset();
    } else {
      model = clone ? cloneSkinned(gltf.scene) : gltf.scene;
    }
    // le VRM « Samir » de l'appli a un bras robot et un sac à dos : on les cache (comme dans l'appli)
    const hide = /samir\.vrm$/.test(url) ? SAMIR_HIDE : [];
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      const mats = [].concat(o.material);
      if (hide.some((h) => o.name.includes(h) || mats.some((m) => m.name && m.name.startsWith(h)))) o.visible = false;
    });
    stylize(model, !!this.vrm);
    // taille normalisée (Tripo/Meshy exportent à n'importe quelle échelle), pieds à y = 0
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y || 1;
    if (!this.vrm) { const s = height / h; model.scale.setScalar(s); model.position.y = -box.min.y * s; }
    root.add(model);
    this.root = root; this.model = model;
    this.height = this.vrm ? h : height;
    // tenue d'après la planche du personnage (modèles de l'appli seulement, pas ton propre hero.glb)
    this.look = look && this.vrm && /models\/|fallback\//.test(url) && !/models\/(hero|npc_)/.test(url) ? (dress(this, look) ? look : null) : null;
    // les enfants et les grands n'ont pas la même taille : le VRM est mis à l'échelle de la planche
    if (this.vrm && fitHeight && height) { const s = height / h; model.scale.setScalar(s); this.height = height; }

    // --- clips ---
    this.mixer = new THREE.AnimationMixer(model);
    const found = {};
    this.animSources = {};
    const own = gltf.animations || [];
    const want = { idle: /idle|breath|stand/i, walk: /walk/i, run: /run|sprint/i, jump: /jump/i, talking: /talk|speak|convers/i };
    for (const k in want) { const c0 = pickClip(own, want[k]); if (c0) found[k] = c0; }
    for (const k of Object.keys(want)) {
      if (found[k]) continue;
      const base = MANIFEST.animations.files[k].replace('animations/', animBase + prefix);
      const list = MANIFEST.animations.ext.map((e) => `${base}.${e}`);
      if (prefix) list.push(...MANIFEST.animations.ext.map((e) => `${MANIFEST.animations.files[k]}.${e}`));
      for (const f of list) {
        if (!(await exists(f))) continue;
        try {
          const fbx = f.endsWith('.fbx');
          const asset = fbx ? await fbxLoader.loadAsync(f) : await loadGLTF(f);
          const clip = asset.animations && asset.animations[0];
          if (!clip) continue;
          found[k] = this._adapt(fbx ? asset : asset.scene, clip, model);
          if (found[k]) { this.animSources[k] = f; break; }
        } catch (e) { console.warn('animation', f, e); }
      }
    }
    // bibliothèque de mouvements capturés (format Mixamo) pour ce qui manque encore
    if ((!found.idle || !found.walk || !found.run) && (await exists(MANIFEST.animations.library))) {
      try {
        const lib = await loadGLTF(MANIFEST.animations.library);
        for (const k of ['idle', 'walk', 'run']) {
          if (found[k]) continue;
          const clip = lib.animations.find((c) => c.name === k);
          if (clip) { found[k] = this._adapt(lib.scene, clip, model); if (found[k]) this.animSources[k] = 'bibliothèque'; }
        }
      } catch (e) { console.warn('bibliothèque', e); }
    }
    this.actions = {};
    for (const k in found) {
      if (!found[k]) continue;
      const clip = inPlace(found[k].clone());
      const a = this.mixer.clipAction(clip);
      if (k === 'jump') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      a.enabled = true; a.setEffectiveWeight(0); a.play();
      if (k === 'jump') a.stop();
      this.actions[k] = a;
    }
    this.clipMode = !!(this.actions.walk && this.actions.idle);
    if (this.actions.idle) this.actions.idle.setEffectiveWeight(1);
    // vitesse réelle de chaque clip, mesurée sur le pied d'appui (m/s) : sert à régler timeScale
    this.clipSpeed = { walk: 1.65, run: 4.8 };
    if (this.clipMode) {
      for (const k of ['walk', 'run']) if (this.actions[k]) { const v = this._measure(this.actions[k].getClip()); if (v > 0.4 && v < 9) this.clipSpeed[k] = v; }
    }

    // --- procédural (VRM sans clips) ---
    this.phase = 0; this.t = 0;
    this.blob = makeBlobShadow();
    root.add(this.blob);
    this.weights = { idle: 1, walk: 0, run: 0 };
    this.talking = 0;
    return this;
  }

  // clip Mixamo -> ce modèle : reciblé sur un VRM, tel quel sur un modèle au squelette Mixamo
  _adapt(srcRoot, clip, model) {
    if (this.vrm) return retargetMixamoToVRM(srcRoot, clip, this.vrm);
    const names = new Set(); model.traverse((o) => names.add(o.name));
    // modèle au squelette Mixamo mais aux proportions propres (héros fait d'après ton dessin) : on garde les
    // rotations et le déplacement du bassin, pas les longueurs d'os du modèle d'origine
    const own = model.userData.ownProportions || (model.getObjectByName('mixamorigHips')?.userData?.ownProportions);
    const ok = clip.tracks.filter((t) => {
      const [node, prop] = t.name.split('.');
      if (!names.has(node)) return false;
      if (own && prop === 'scale') return false;
      if (own && prop === 'position' && node !== 'mixamorigHips') return false;
      return true;
    });
    const matched = clip.tracks.filter((t) => names.has(t.name.split('.')[0])).length;
    return matched > clip.tracks.length * 0.5 ? new THREE.AnimationClip(clip.name, clip.duration, ok) : null;
  }

  // anti-patinage : vitesse au sol du clip = vitesse du pied le plus bas (pied d'appui) qui recule
  _measure(clip) {
    const m = this.model;
    const find = (side) => (this.vrm ? this.vrm.humanoid.getRawBoneNode(side + 'Foot') : null)
      || m.getObjectByName('mixamorig' + (side === 'left' ? 'Left' : 'Right') + 'Foot')
      || (() => { let f = null; m.traverse((o) => { if (!f && o.isBone && new RegExp(side + '.*foot', 'i').test(o.name)) f = o; }); return f; })();
    const L = find('left'), R = find('right');
    if (!L || !R) return 0;
    const mixer = new THREE.AnimationMixer(m), a = mixer.clipAction(clip); a.play();
    const N = 48, dt = clip.duration / N, inv = new THREE.Matrix4(), pl = new THREE.Vector3(), pr = new THREE.Vector3();
    const pts = [];
    for (let i = 0; i <= N; i++) {
      mixer.setTime(i * dt);
      if (this.vrm) this.vrm.humanoid.update();
      this.root.updateMatrixWorld(true);
      inv.copy(this.root.matrixWorld).invert(); // repère du personnage : +Z = devant, en mètres
      L.getWorldPosition(pl).applyMatrix4(inv); R.getWorldPosition(pr).applyMatrix4(inv);
      pts.push([pl.clone(), pr.clone()]);
    }
    mixer.stopAllAction(); mixer.uncacheRoot(m);
    let sum = 0, cnt = 0;
    for (let i = 0; i < N; i++) {
      const low = pts[i][0].y < pts[i][1].y ? 0 : 1;
      const v = -(pts[i + 1][low].z - pts[i][low].z) / dt; // le pied d'appui recule à la vitesse du sol
      if (v > 0) { sum += v; cnt++; }
    }
    return cnt ? sum / cnt : 0;
  }

  // speed en m/s (réelle, après inertie), grounded, dt
  update(dt, { speed = 0, walkSpeed = 1.6, runSpeed = 4.8, airborne = false, talking = false, look = null } = {}) {
    this.t += dt;
    this.talking = THREE.MathUtils.damp(this.talking, talking ? 1 : 0, 6, dt);
    // poids continus du blend tree, amortis (pas de saut d'une pose à l'autre)
    let tw = 0, tr = 0;
    if (speed <= walkSpeed) tw = speed / walkSpeed;
    else { const k = Math.min(1, (speed - walkSpeed) / (runSpeed - walkSpeed)); tw = 1 - k; tr = k; }
    const ti = 1 - tw - tr;
    const W = this.weights;
    W.idle = THREE.MathUtils.damp(W.idle, ti, 10, dt);
    W.walk = THREE.MathUtils.damp(W.walk, tw, 10, dt);
    W.run = THREE.MathUtils.damp(W.run, tr, 10, dt);

    if (this.clipMode) {
      const A = this.actions;
      const air = airborne && A.jump ? 1 : 0;
      const ground = 1 - air;
      const talk = A.talking ? this.talking : 0;
      A.idle.setEffectiveWeight(W.idle * ground * (1 - talk));
      if (A.talking) A.talking.setEffectiveWeight(W.idle * ground * talk);
      A.walk.setEffectiveWeight(W.walk * ground);
      // timeScale = vitesse réelle / vitesse du clip : les pieds avancent exactement avec le sol
      A.walk.timeScale = THREE.MathUtils.clamp(speed / this.clipSpeed.walk, 0.4, 2.2);
      if (A.run) {
        A.run.setEffectiveWeight(W.run * ground);
        A.run.timeScale = THREE.MathUtils.clamp(speed / this.clipSpeed.run, 0.6, 2.2);
        // marche et course gardent la même phase de pas
        A.run.time = (A.walk.time / A.walk.getClip().duration) * A.run.getClip().duration;
      } else {
        A.walk.setEffectiveWeight((W.walk + W.run) * ground);
      }
      if (A.jump) A.jump.setEffectiveWeight(air);
      this.mixer.update(dt);
      if (airborne && !A.jump && this.vrm) this._airPose();
    } else if (this.vrm) {
      this._procedural(dt, speed, airborne, walkSpeed);
    } else {
      this.mixer.update(dt);
    }
    if (this.vrm) {
      if (look && this.vrm.lookAt) { this.vrm.lookAt.target = look; }
      this._mouth(dt);
      this.vrm.update(dt);
    }
  }

  // pas de clip de saut : jambes repliées par-dessus la pose du clip
  _airPose() {
    const H = this.vrm.humanoid, set = (n, x) => { const o = H.getNormalizedBoneNode(n); if (o) o.rotation.x = x; };
    set('leftUpperLeg', -0.55); set('rightUpperLeg', -0.15); set('leftLowerLeg', 1.0); set('rightLowerLeg', 0.45);
  }

  jump() {
    const a = this.actions.jump;
    if (a) { a.reset(); a.play(); }
  }

  // lèvres qui bougent pendant que le PNJ parle (VRM : expressions aa/oh)
  _mouth(dt) {
    const em = this.vrm.expressionManager;
    if (!em) return;
    const open = this.speaking ? (0.25 + 0.55 * Math.abs(Math.sin(this.t * 13) * Math.sin(this.t * 7.3))) : 0;
    this._mo = THREE.MathUtils.damp(this._mo || 0, open, 18, dt);
    try { em.setValue('aa', this._mo); em.setValue('oh', this._mo * 0.3 * (Math.sin(this.t * 5) > 0 ? 1 : 0)); } catch (_) {}
    // clignement
    const blink = (this.t % 4.1) < 0.12 ? 1 : 0;
    try { em.setValue('blink', blink); } catch (_) {}
  }

  _procedural(dt, speed, airborne, walkSpeed) {
    const H = this.vrm.humanoid;
    const b = (n) => H.getNormalizedBoneNode(n);
    const W = this.weights;
    const run = W.run, move = Math.min(1, W.walk + W.run);
    // la phase avance avec la distance parcourue : foulée 1,3 m en marche, 2,2 m en course
    const stride = THREE.MathUtils.lerp(1.3, 2.2, run);
    this.phase += (speed * dt) / stride * Math.PI * 2;
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const legA = (0.42 + 0.35 * run) * move, kneeA = (0.55 + 0.7 * run) * move, armA = (0.32 + 0.6 * run) * move;
    const breathe = Math.sin(this.t * 1.7) * 0.025 * (1 - move);
    const set = (n, x, y, z) => { const o = b(n); if (o) o.rotation.set(x, y, z); };
    if (airborne) {
      set('leftUpperLeg', -0.5, 0, 0); set('rightUpperLeg', -0.15, 0, 0);
      set('leftLowerLeg', 0.9, 0, 0); set('rightLowerLeg', 0.4, 0, 0);
      set('leftUpperArm', 0, 0, -0.9); set('rightUpperArm', 0, 0, 0.9);
    } else {
      set('leftUpperLeg', s * legA, 0, 0); set('rightUpperLeg', -s * legA, 0, 0);
      set('leftLowerLeg', Math.max(0, -c) * kneeA + 0.03, 0, 0); set('rightLowerLeg', Math.max(0, c) * kneeA + 0.03, 0, 0);
      set('leftFoot', -s * 0.15 * move, 0, 0); set('rightFoot', s * 0.15 * move, 0, 0);
      // bras le long du corps (pose A) qui balancent à l'opposé des jambes
      const talk = this.talking;
      const gest = Math.sin(this.t * 2.3) * 0.25 * talk;
      set('leftUpperArm', -s * armA + gest * 0.6, 0, -(1.2 - 0.15 * run - 0.35 * talk));
      set('rightUpperArm', s * armA - gest * 0.4, 0, 1.2 - 0.15 * run - 0.45 * talk);
      set('leftLowerArm', 0, -(0.15 + 0.6 * run + 0.5 * talk), 0);
      set('rightLowerArm', 0, 0.15 + 0.6 * run + 0.7 * talk + gest * 0.3, 0);
    }
    const bob = Math.abs(c) * (0.025 + 0.05 * run) * move;
    const hips = b('hips');
    if (hips) { hips.position.y = (this._hipsY ??= hips.position.y) - bob + (airborne ? 0 : 0); hips.rotation.y = s * 0.08 * move; }
    set('spine', 0.04 + 0.12 * run + breathe, -s * 0.06 * move, 0);
    set('chest', breathe, 0, 0);
    const head = b('head');
    if (head) head.rotation.set(-0.04 * run + Math.sin(this.t * 1.9) * 0.06 * this.talking, Math.sin(this.t * 0.6) * 0.05 * (1 - move), 0);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
  }
}

// ombre douce sous le personnage (fonctionne même sur les tuiles Google qui ne reçoivent pas d'ombre)
let blobTex = null;
function makeBlobShadow() {
  if (!blobTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grd.addColorStop(0, 'rgba(40,20,10,0.55)'); grd.addColorStop(1, 'rgba(40,20,10,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

// Matériaux des personnages : toon + liseré lumineux (rim light) sur les bords.
// VRM : on règle le rim du MToon ; .glb : MeshToonMaterial (texture d'origine gardée) + rim en shader.
const RIM = new THREE.Color(1.0, 0.86, 0.62);
let charRamp = null;
function stylize(model, isVRM) {
  if (!charRamp) {
    charRamp = new THREE.DataTexture(new Uint8Array([110, 175, 235, 255]), 4, 1, THREE.RedFormat);
    charRamp.minFilter = charRamp.magFilter = THREE.NearestFilter; charRamp.needsUpdate = true;
  }
  model.traverse((o) => {
    if (!o.isMesh) return;
    const mats = [].concat(o.material);
    const out = mats.map((m) => {
      if (isVRM || m.isMToonMaterial) {
        if (m.isMToonMaterial) {
          m.parametricRimColorFactor = RIM.clone().multiplyScalar(0.55);
          m.parametricRimFresnelPowerFactor = 3.5;
          m.parametricRimLiftFactor = 0.05;
          m.rimLightingMixFactor = 0.8;
        }
        return m;
      }
      const t = new THREE.MeshToonMaterial({ map: m.map || null, color: m.color || 0xffffff, gradientMap: charRamp, transparent: m.transparent, alphaTest: m.alphaTest || 0, side: m.side });
      t.onBeforeCompile = (sh) => {
        sh.uniforms.rimColor = { value: RIM };
        sh.fragmentShader = 'uniform vec3 rimColor;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
          'float rim = pow(1.0 - abs(dot(normal, normalize(-vViewPosition))), 3.0);\n' +
          'outgoingLight += rimColor * smoothstep(0.35, 0.8, rim) * 0.45;\n#include <opaque_fragment>');
      };
      m.dispose();
      return t;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}
