// The living character: loads a .vrm / .glb, then animates it every frame
// (breathing, blinking, gaze, lip-sync, talking gestures, listening nods, walking).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { buildHumanoidFromGLB, buildExpressionsFromGLB, restArmDrop } from './rig.js';
import { measure, clearCostume } from './costume.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const smooth = (x) => x * x * (3 - 2 * x);

// Gesture library: rotation offsets (radians) on normalized bones, right-handed versions.
// Left-handed versions are mirrored automatically.
const GESTURES = {
  explain: { dur: 1.6, pose: { rightUpperArm: [-0.35, 0.25, -0.2], rightLowerArm: [0, 1.0, 0], rightHand: [-0.9, 0, 0.1], spine: [0, -0.05, 0] } },
  offer: { dur: 1.5, pose: { rightUpperArm: [-0.55, 0.3, -0.3], rightLowerArm: [0, 0.6, 0], rightHand: [-1.2, 0, 0] } },
  both: { dur: 1.7, both: true, pose: { rightUpperArm: [-0.3, 0.15, -0.25], rightLowerArm: [0, 0.95, 0], rightHand: [-1.0, 0, 0.15], leftUpperArm: [-0.3, -0.15, 0.25], leftLowerArm: [0, -0.95, 0], leftHand: [-1.0, 0, -0.15] } },
  chest: { dur: 1.4, pose: { rightUpperArm: [-0.25, 0.75, -0.05], rightLowerArm: [0, 1.45, 0], rightHand: [-0.3, 0.2, 0], head: [0.05, 0, 0] } },
  point: { dur: 1.3, pose: { rightUpperArm: [-0.4, 0.2, -0.3], rightLowerArm: [0, 1.45, 0], rightHand: [-0.3, 0, -0.2] }, index: true },
  shrug: { dur: 1.3, both: true, pose: { rightShoulder: [0, 0, 0.12], leftShoulder: [0, 0, -0.12], rightUpperArm: [-0.15, 0.3, -0.25], leftUpperArm: [-0.15, -0.3, 0.25], rightLowerArm: [0, 0.9, 0], leftLowerArm: [0, -0.9, 0], rightHand: [-1.3, 0, 0], leftHand: [-1.3, 0, 0], head: [0, 0, 0.12] } },
  wave: { dur: 2.2, pose: { rightUpperArm: [-0.2, 0.0, -1.75], rightLowerArm: [0, 0.35, 0.9], rightHand: [0.6, 0, 0], head: [0, 0, 0.06] }, wave: true },
  think: { dur: 2.4, pose: { rightUpperArm: [-0.55, 0.45, -0.15], rightLowerArm: [0, 2.25, 0], rightHand: [-0.2, 0, 0.5], head: [-0.08, 0.15, 0.1] } },
};
const TALK_GESTURES = ['explain', 'offer', 'both', 'explain', 'chest', 'point', 'shrug', 'offer'];

function mirror(pose) {
  const out = {};
  for (const [k, v] of Object.entries(pose)) {
    let name = k;
    if (k.startsWith('right')) name = 'left' + k.slice(5);
    else if (k.startsWith('left')) name = 'right' + k.slice(4);
    out[name] = [v[0], -v[1], -v[2]];
  }
  return out;
}

export async function loadAvatar(source, opts = {}) {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await new Promise((resolve, reject) => {
    const onProgress = (e) => { if (opts.onProgress && e.total) opts.onProgress(e.loaded / e.total); };
    if (source instanceof ArrayBuffer) loader.parse(source, '', resolve, reject);
    else loader.load(source, resolve, onProgress, reject);
  });
  return new Avatar(gltf, opts);
}

export class Avatar {
  constructor(gltf, opts) {
    this.opts = opts;
    this.root = new THREE.Group();
    this.vrm = gltf.userData.vrm || null;
    let scene;
    if (this.vrm) {
      const vrm = this.vrm;
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene);
      VRMUtils.rotateVRM0(vrm);
      scene = vrm.scene;
      this.humanoid = vrm.humanoid;
      this.expr = vrm.expressionManager || null;
      this.lookAtTarget = new THREE.Object3D();
      if (vrm.lookAt) vrm.lookAt.target = this.lookAtTarget;
      this.isVRM = true;
    } else {
      scene = gltf.scene;
      this.humanoid = buildHumanoidFromGLB(scene);
      this.expr = buildExpressionsFromGLB(scene);
      this.isVRM = false;
      scene.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; });
        }
      });
    }
    this.scene = scene;
    scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    this.root.add(scene);
    // children: smaller body, slightly bigger head
    if (opts.scale && opts.scale !== 1) scene.scale.setScalar(opts.scale);
    if (opts.headScale && opts.headScale !== 1) {
      const hb = this.humanoid.getRawBoneNode('head');
      if (hb) hb.scale.multiplyScalar(opts.headScale);
    }
    this.root.updateMatrixWorld(true);
    if (this.vrm && this.vrm.springBoneManager && (opts.scale || opts.headScale)) {
      try { this.vrm.springBoneManager.setInitState(); } catch (_) {}
    }

    // Measurements
    const head = this.humanoid.getRawBoneNode('head');
    const hips = this.humanoid.getRawBoneNode('hips');
    const v = new THREE.Vector3();
    head.getWorldPosition(v);
    this.headY = v.y;
    hips.getWorldPosition(v);
    this.hipY = v.y;
    const box = new THREE.Box3().setFromObject(scene);
    this.topY = Math.max(box.max.y, this.headY + 0.1);
    this.armDrop = 1.25 - (this.isVRM ? 0 : restArmDrop(this.humanoid));

    // Hide unwanted parts (e.g. a robot arm) by mesh or material name
    const hide = opts.hide || [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (hide.some((h) => o.name.includes(h) || mats.some((m) => m.name && m.name.startsWith(h)))) o.visible = false;
    });

    // Remember original material colours so outfits can be changed and reverted
    this.materials = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (this.materials.includes(m)) continue;
        this.materials.push(m);
        m.userData.origColor = m.color ? m.color.clone() : null;
        m.userData.origShade = m.shadeColorFactor ? m.shadeColorFactor.clone() : null;
      }
    });

    // body measurements in the rest pose, used to fit costumes
    try { this.measure = measure(this); } catch (e) { console.warn('measure', e); }
    this.costumeParts = [];
    this.strideScale = 1;

    this.bones = {};
    for (const name of Object.keys(this.humanoid.humanBones)) {
      const n = this.humanoid.getNormalizedBoneNode(name);
      if (n) this.bones[name] = n;
    }
    this.hipsBase = this.bones.hips ? this.bones.hips.position.clone() : new THREE.Vector3();

    // animation state
    this.t = Math.random() * 100;
    this.blinkT = 2;
    this.blinkV = 0;
    this.vis = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
    this.exprV = { happy: 0, relaxed: 0, surprised: 0, sad: 0 };
    this.mood = { happy: 0.12, surprised: 0 };
    this.gesture = null;
    this.gestureCooldown = 0.8;
    this.talkEnergy = 0;
    this.prevOpen = 0;
    this.nod = 0;
    this.nodV = 0;
    this.listenNodT = 1;
    this.idleTime = 0;
    this.walk = null;
    this.walkPhase = 0;
    this.walkAmt = 0;
    this.nextWalk = 9 + Math.random() * 8;
    this.yaw = 0;
    this.userYaw = 0;
    this.gaze = new THREE.Vector2();
    this.gazeT = 0;
    this.headLook = new THREE.Vector2();
    this.canWalk = opts.canWalk !== false;
    this.weight = 0;
    this.weightT = 6;
  }

  setCanWalk(on) { this.canWalk = on; if (!on && this.walk) this.walk.phase = 'return'; }

  // outfit = { parts: { materialPrefix: '#hex' }, rim: '#hex' }
  applyOutfit(outfit) {
    const parts = (outfit && outfit.parts) || {};
    for (const m of this.materials) {
      if (!m.userData.origColor) continue;
      const key = Object.keys(parts).find((p) => m.name && m.name.startsWith(p));
      if (key) {
        const c = new THREE.Color(parts[key]);
        m.color.copy(c);
        if (m.shadeColorFactor) m.shadeColorFactor.copy(c).multiplyScalar(0.62);
      }
    }
  }

  setRim(color, strength) {
    const c = new THREE.Color(color);
    this.rim = [c.clone(), strength];
    const mats = this.materials.slice();
    for (const p of this.costumeParts || []) p.traverse((o) => { if (o.isMesh && o.material && !mats.includes(o.material)) mats.push(o.material); });
    for (const m of mats) {
      if (m.parametricRimColorFactor) {
        m.parametricRimColorFactor.copy(c).multiplyScalar(strength);
        m.parametricRimFresnelPowerFactor = 2.6;
        m.parametricRimLiftFactor = 0.0;
        m.rimLightingMixFactor = 1.0;
      } else if (m.emissive) {
        if (!m.userData.baseEmissive) m.userData.baseEmissive = m.emissive.clone();
        m.emissive.copy(c).multiplyScalar(strength * 0.15).add(m.userData.baseEmissive);
      }
    }
  }

  playGesture(name, mirrorIt) {
    const g = GESTURES[name];
    if (!g) return;
    const pose = mirrorIt && !g.both ? mirror(g.pose) : g.pose;
    this.gesture = { name, g, pose, t: 0, dur: g.dur * (0.85 + Math.random() * 0.35), mirrored: !!mirrorIt };
  }

  getHeadWorld(v) { return this.humanoid.getRawBoneNode('head').getWorldPosition(v); }

  setExpr(name, v) {
    if (!this.expr) return;
    if (this.expr.getExpression && !this.expr.getExpression(name)) return;
    this.expr.setValue(name, v);
  }

  // ctx: { dt, speaking, visemes, userTalking, thinking, camera, botText }
  update(ctx) {
    const dt = Math.min(ctx.dt, 0.05);
    this.t += dt;
    const t = this.t;
    const B = this.bones;
    const P = {}; // bone -> [x,y,z]
    const add = (bone, x, y, z) => {
      if (!B[bone]) return;
      const p = P[bone] || (P[bone] = [0, 0, 0]);
      p[0] += x; p[1] += y; p[2] += z;
    };

    const speaking = ctx.speaking;
    const vis = ctx.visemes || { open: 0 };
    // speech energy envelope
    this.talkEnergy = damp(this.talkEnergy, speaking ? vis.open : 0, speaking ? 10 : 4, dt);
    const onset = speaking && vis.open > 0.45 && this.prevOpen < 0.25;
    this.prevOpen = damp(this.prevOpen, vis.open, 6, dt);

    // ---------- base pose: relaxed standing ----------
    const breathe = Math.sin(t * 1.5);
    const drop = this.armDrop;
    add('leftUpperArm', 0.06, 0, -drop + breathe * 0.012);
    add('rightUpperArm', 0.06, 0, drop - breathe * 0.012);
    add('leftLowerArm', 0, -0.32, 0);
    add('rightLowerArm', 0, 0.32, 0);
    add('leftHand', 0, -0.1, -0.08);
    add('rightHand', 0, 0.1, 0.08);
    add('spine', breathe * 0.012, 0, 0);
    add('chest', breathe * 0.018, 0, 0);
    add('upperChest', breathe * 0.012, 0, 0);
    add('leftShoulder', 0, 0, -breathe * 0.012);
    add('rightShoulder', 0, 0, breathe * 0.012);
    // gentle weight shift
    this.weightT -= dt;
    if (this.weightT < 0) { this.weightT = 5 + Math.random() * 6; this.weightTarget = (Math.random() - 0.5) * 2; }
    this.weight = damp(this.weight, this.weightTarget || 0, 0.8, dt);
    const sway = Math.sin(t * 0.55) * 0.25 + this.weight;
    add('hips', 0, Math.sin(t * 0.37) * 0.03, sway * 0.025);
    add('spine', 0, -Math.sin(t * 0.37) * 0.02, -sway * 0.02);
    add('chest', 0, 0, -sway * 0.012);
    add('leftUpperLeg', 0, 0, 0.03 + sway * 0.02);
    add('rightUpperLeg', 0, 0, -0.03 + sway * 0.02);
    add('leftLowerLeg', Math.max(0, sway) * 0.08, 0, 0);
    add('rightLowerLeg', Math.max(0, -sway) * 0.08, 0, 0);
    add('leftUpperLeg', -Math.max(0, sway) * 0.04, 0, 0);
    add('rightUpperLeg', -Math.max(0, -sway) * 0.04, 0, 0);
    add('leftFoot', -Math.max(0, sway) * 0.04, 0, 0);
    add('rightFoot', -Math.max(0, -sway) * 0.04, 0, 0);

    // fingers: soft natural curl
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? -1 : 1;
      const idx = this.gesture && this.gesture.g.index && ((side === 'right') !== this.gesture.mirrored) ? 0.05 : 1;
      const curl = { Index: 0.25 * idx, Middle: 0.35, Ring: 0.42, Little: 0.5 };
      for (const [f, c] of Object.entries(curl)) {
        add(side + f + 'Proximal', 0, 0, s * c);
        add(side + f + 'Intermediate', 0, 0, s * c * 1.1);
        add(side + f + 'Distal', 0, 0, s * c * 0.7);
      }
      add(side + 'ThumbProximal', 0, s * 0.25, 0);
    }

    // ---------- talking ----------
    if (speaking) {
      this.idleTime = 0;
      const e = this.talkEnergy;
      add('spine', 0.02 + e * 0.03, Math.sin(t * 0.9) * 0.03 * e, 0);
      add('neck', e * 0.04 * Math.sin(t * 5.1), Math.sin(t * 1.3) * 0.05 * e, Math.sin(t * 0.8) * 0.03);
      add('head', e * 0.05 * Math.sin(t * 3.7 + 1), Math.sin(t * 1.7) * 0.06 * e, Math.sin(t * 1.1) * 0.03 * e);
      this.gestureCooldown -= dt;
      if (!this.gesture && this.gestureCooldown <= 0 && (onset || Math.random() < dt * 0.25)) {
        const name = TALK_GESTURES[(Math.random() * TALK_GESTURES.length) | 0];
        this.playGesture(name, Math.random() < 0.4);
        this.gestureCooldown = 1.0 + Math.random() * 1.6;
      }
      if (onset) this.nodV += 0.6;
    } else {
      this.gestureCooldown = Math.min(this.gestureCooldown, 0.3);
    }

    // ---------- listening ----------
    if (ctx.userTalking) {
      this.idleTime = 0;
      add('head', 0.03, 0, 0.09);
      add('neck', 0.02, 0, 0.03);
      add('spine', 0.03, 0, 0);
      this.listenNodT -= dt;
      if (this.listenNodT < 0) { this.listenNodT = 1.4 + Math.random() * 1.8; this.nodV += 0.9; }
    }
    if (ctx.thinking && !this.gesture && !speaking && Math.random() < dt * 0.4) this.playGesture('think', false);

    // nod spring
    this.nodV -= this.nod * 40 * dt;
    this.nodV *= Math.exp(-7 * dt);
    this.nod += this.nodV * dt * 6;
    add('head', this.nod * 0.12, 0, 0);
    add('neck', this.nod * 0.05, 0, 0);

    // ---------- gesture layer ----------
    if (this.gesture) {
      const G = this.gesture;
      G.t += dt;
      const inT = 0.35, outT = 0.55;
      let w = G.t < inT ? smooth(G.t / inT) : G.t > G.dur - outT ? smooth(clamp((G.dur - G.t) / outT, 0, 1)) : 1;
      if (speaking && G.name !== 'think') w *= 0.75 + this.talkEnergy * 0.35;
      for (const [bone, r] of Object.entries(G.pose)) add(bone, r[0] * w, r[1] * w, r[2] * w);
      if (G.g.wave) {
        const side = G.mirrored ? 'left' : 'right';
        const s = G.mirrored ? -1 : 1;
        add(side + 'LowerArm', 0, 0, s * Math.sin(G.t * 9) * 0.28 * w);
      }
      // gentle beat with the voice
      if (speaking && G.name !== 'wave') add(G.mirrored ? 'leftLowerArm' : 'rightLowerArm', 0, (G.mirrored ? -1 : 1) * this.talkEnergy * 0.15 * Math.sin(t * 6), 0);
      if (G.t >= G.dur) this.gesture = null;
    }

    // ---------- walking around the projector ----------
    if (this.seat) {
      // seated (scenes at a table): thighs forward, shins down, hands resting
      const k = this.seat;
      add('leftUpperLeg', -1.45 * k, 0, 0.05 * k); add('rightUpperLeg', -1.45 * k, 0, -0.05 * k);
      add('leftLowerLeg', 1.45 * k, 0, 0); add('rightLowerLeg', 1.45 * k, 0, 0);
      add('spine', 0.06 * k, 0, 0);
    } else this.updateWalk(dt, ctx, add);

    // ---------- gaze: look at the camera, with small natural saccades ----------
    this.gazeT -= dt;
    if (this.gazeT < 0) {
      this.gazeT = 0.6 + Math.random() * 2.2;
      const away = !speaking && !ctx.userTalking && Math.random() < 0.25;
      this.gaze.set((Math.random() - 0.5) * (away ? 0.5 : 0.08), (Math.random() - 0.5) * (away ? 0.25 : 0.05) + (ctx.thinking ? 0.18 : 0));
    }
    const cam = ctx.camera;
    if (cam) {
      const headW = new THREE.Vector3();
      this.getHeadWorld(headW);
      const local = cam.position.clone();
      this.root.worldToLocal(local);
      const hl = headW.clone();
      this.root.worldToLocal(hl);
      const d = local.sub(hl);
      let yawTo = Math.atan2(d.x, d.z);
      let pitchTo = -Math.atan2(d.y, Math.hypot(d.x, d.z));
      const facing = Math.abs(yawTo) < 1.3 ? 1 : 0;
      yawTo = clamp(yawTo, -0.8, 0.8) * facing;
      pitchTo = clamp(pitchTo, -0.4, 0.4) * facing;
      this.headLook.x = damp(this.headLook.x, yawTo + this.gaze.x, 5, dt);
      this.headLook.y = damp(this.headLook.y, pitchTo - this.gaze.y * 0.5, 5, dt);
      add('neck', this.headLook.y * 0.4, this.headLook.x * 0.4, 0);
      add('head', this.headLook.y * 0.45, this.headLook.x * 0.45, 0);
      if (this.isVRM && this.vrm.lookAt) {
        this.lookAtTarget.position.copy(cam.position);
        this.lookAtTarget.position.x += this.gaze.x * 2;
        this.lookAtTarget.position.y += this.gaze.y * 2;
      }
    }

    // write the pose
    for (const [bone, node] of Object.entries(B)) {
      const p = P[bone];
      if (p) node.rotation.set(p[0], p[1], p[2]);
      else if (bone !== 'hips' && bone !== 'leftEye' && bone !== 'rightEye' && bone !== 'jaw') node.rotation.set(0, 0, 0);
    }
    if (P.hips && B.hips) B.hips.rotation.set(P.hips[0], P.hips[1], P.hips[2]);

    // ---------- face ----------
    this.updateFace(dt, ctx, vis);

    // root: turntable from the user's finger, plus walking yaw
    this.root.rotation.y = this.yaw + this.userYaw;
    this.root.position.y = -(this.drop || 0);

    if (this.isVRM) this.vrm.update(dt);
    else {
      this.humanoid.update();
      if (this.expr) this.expr.update();
    }
  }

  // Open-world locomotion, driven from outside: loco = { speed (m/s), run (0..1), air (0..1), land (0..1) }.
  // The step cycle advances with the distance really travelled, so the feet never slide;
  // walk and run poses are blended by speed; jumping tucks the legs, landing bends the knees.
  updateLoco(dt, add) {
    const L = this.loco;
    this.walk = null;
    const h = Math.max(0.9, this.hipY || 0.9);
    // one full cycle = two steps; steps get longer when running, scaled with the leg length
    const cycle = (1.25 + 1.05 * L.run) * (h / 0.9);
    const grounded = 1 - L.air;
    if (L.speed > 0.02 && grounded > 0.5) this.walkPhase += (L.speed * dt / cycle) * Math.PI * 2;
    const a = clamp(L.speed / 1.3, 0, 1) * grounded;   // how much of a walk
    const r = clamp(L.run, 0, 1) * a;                   // how much of it is a run
    this.walkAmt = damp(this.walkAmt, a, 10, dt);
    const w = this.walkAmt;
    const s = Math.sin(this.walkPhase), c = Math.cos(this.walkPhase);
    if (w > 0.005) {
      const leg = 0.42 + 0.36 * r, knee = 0.6 + 0.75 * r, arm = 0.3 + 0.35 * r;
      add('leftUpperLeg', -leg * s * w - 0.12 * r, 0, 0);
      add('rightUpperLeg', leg * s * w - 0.12 * r, 0, 0);
      add('leftLowerLeg', (0.12 + 0.25 * r + knee * Math.max(0, -c)) * w, 0, 0);
      add('rightLowerLeg', (0.12 + 0.25 * r + knee * Math.max(0, c)) * w, 0, 0);
      add('leftFoot', (0.2 * s - 0.1 * r) * w, 0, 0);
      add('rightFoot', (-0.2 * s - 0.1 * r) * w, 0, 0);
      add('leftUpperArm', arm * s * w, 0, (0.06 + 0.12 * r) * w);
      add('rightUpperArm', -arm * s * w, 0, -(0.06 + 0.12 * r) * w);
      // running: elbows bent, arms pumping, body leaning into the run
      add('leftLowerArm', 0, -1.1 * r, 0);
      add('rightLowerArm', 0, 1.1 * r, 0);
      add('spine', (0.03 + 0.12 * r) * w, -0.05 * s * w, 0);
      add('chest', 0.04 * r, -0.04 * s * r, 0);
      add('hips', 0, (0.06 + 0.04 * r) * s * w, 0);
    }
    // in the air: knees up, arms out for balance
    if (L.air > 0.01) {
      const k = L.air;
      add('leftUpperLeg', -0.7 * k, 0, 0.05 * k); add('rightUpperLeg', -0.45 * k, 0, -0.05 * k);
      add('leftLowerLeg', 1.1 * k, 0, 0); add('rightLowerLeg', 0.8 * k, 0, 0);
      add('leftUpperArm', -0.2 * k, 0, 0.55 * k); add('rightUpperArm', -0.2 * k, 0, -0.55 * k);
      add('spine', 0.08 * k, 0, 0);
    }
    // landing: a short squash in the knees
    if (L.land > 0.01) {
      const k = L.land;
      add('leftUpperLeg', -0.45 * k, 0, 0); add('rightUpperLeg', -0.45 * k, 0, 0);
      add('leftLowerLeg', 0.9 * k, 0, 0); add('rightLowerLeg', 0.9 * k, 0, 0);
      add('leftFoot', -0.45 * k, 0, 0); add('rightFoot', -0.45 * k, 0, 0);
      add('spine', 0.12 * k, 0, 0);
    }
    if (this.bones.hips) {
      // the body goes down a little on each foot contact (twice per cycle), more when running
      const bob = Math.abs(Math.cos(this.walkPhase)) * (0.018 + 0.03 * r) * w;
      this.bones.hips.position.y = this.hipsBase.y - bob + 0.006 * w - L.land * 0.09 * (h / 0.9) + L.air * 0.03;
    }
  }

  updateWalk(dt, ctx, add) {
    if (this.loco) { this.updateLoco(dt, add); return; }
    const busy = ctx.speaking || ctx.userTalking || ctx.thinking;
    if (!busy) this.idleTime += dt;
    const W = this.walk;
    if (!W && this.canWalk && !busy && !this.gesture && this.idleTime > this.nextWalk) {
      const x = this.root.position.x;
      let tx = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3);
      if (Math.abs(x) > 0.2) tx = -Math.sign(x) * Math.random() * 0.15;
      this.walk = { phase: 'turn', tx, tz: (Math.random() - 0.5) * 0.3 };
      this.nextWalk = 10 + Math.random() * 12;
      this.idleTime = 0;
    }
    let moving = 0;
    if (this.walk) {
      const w = this.walk;
      const pos = this.root.position;
      if (busy && w.phase !== 'face') w.phase = 'face';
      const dx = w.tx - pos.x, dz = w.tz - pos.z;
      const dist = Math.hypot(dx, dz);
      const want = w.phase === 'face' || w.phase === 'return' && dist < 0.02 ? 0 : Math.atan2(dx, dz);
      if (w.phase === 'turn') {
        this.yaw = damp(this.yaw, want, 5, dt);
        moving = 0.35;
        if (Math.abs(this.yaw - want) < 0.08) w.phase = 'go';
      } else if (w.phase === 'go') {
        this.yaw = damp(this.yaw, want, 6, dt);
        const sp = Math.min(0.42 * dt, dist);
        pos.x += (dx / (dist || 1)) * sp;
        pos.z += (dz / (dist || 1)) * sp;
        moving = 1;
        if (dist < 0.02) w.phase = 'face';
      } else {
        this.yaw = damp(this.yaw, 0, 4, dt);
        moving = Math.abs(this.yaw) > 0.05 ? 0.35 : 0;
        if (Math.abs(this.yaw) < 0.02) { this.yaw = 0; this.walk = null; }
      }
    }
    this.walkAmt = damp(this.walkAmt, moving, 6, dt);
    if (this.walkAmt > 0.01) {
      this.walkPhase += dt * (moving >= 1 ? 7.2 : 5.0);
      const a = this.walkAmt * (this.strideScale || 1);
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      add('leftUpperLeg', -0.42 * s * a, 0, 0);
      add('rightUpperLeg', 0.42 * s * a, 0, 0);
      add('leftLowerLeg', (0.12 + 0.6 * Math.max(0, -c)) * a, 0, 0);
      add('rightLowerLeg', (0.12 + 0.6 * Math.max(0, c)) * a, 0, 0);
      add('leftFoot', (0.2 * s) * a, 0, 0);
      add('rightFoot', (-0.2 * s) * a, 0, 0);
      add('leftUpperArm', 0.3 * s * a, 0, 0.06 * a);
      add('rightUpperArm', -0.3 * s * a, 0, -0.06 * a);
      add('spine', 0.03 * a, -0.05 * s * a, 0);
      add('hips', 0, 0.06 * s * a, 0);
      if (this.bones.hips) this.bones.hips.position.y = this.hipsBase.y - Math.abs(Math.cos(this.walkPhase)) * 0.018 * a + 0.006 * a;
    } else if (this.bones.hips) {
      this.bones.hips.position.y = this.hipsBase.y;
    }
  }

  updateFace(dt, ctx, vis) {
    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0) {
      this.blinkStart = this.t;
      this.blinkT = Math.random() < 0.15 ? 0.25 : 1.8 + Math.random() * 4;
    }
    const bt = this.t - (this.blinkStart || -9);
    const blink = bt < 0.07 ? bt / 0.07 : bt < 0.17 ? 1 - (bt - 0.07) / 0.1 : 0;
    this.setExpr('blink', clamp(blink, 0, 1));

    // lip-sync
    // (visemes already follow the sound you hear, frame by frame; only a light smoothing here)
    const target = vis || { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
    // the five vowel shapes never add up past 0.8: summed blend shapes tear a 3D mouth
    let sum = 0;
    for (const k of ['aa', 'ih', 'ou', 'ee', 'oh']) {
      const tv = clamp(target[k] || 0, 0, 1);
      this.vis[k] = damp(this.vis[k], tv, tv > this.vis[k] ? 40 : 26, dt);
      sum += this.vis[k];
    }
    const norm = sum > 0.8 ? 0.8 / sum : 1;
    for (const k of ['aa', 'ih', 'ou', 'ee', 'oh']) this.setExpr(k, this.vis[k] * norm);

    // mood from what she says
    const txt = ctx.botTextTail || '';
    if (txt !== this.lastTxt) {
      this.lastTxt = txt;
      if (/(great|bravo|excellent|perfect|well done|wonderful|amazing|super|génial|parfait|haha|muy bien|mumtaz|zwin)/i.test(txt)) this.mood.happy = 0.55;
      if (/\?\s*$/.test(txt)) this.mood.surprised = 0.25;
    }
    this.mood.happy = damp(this.mood.happy, ctx.speaking ? 0.22 : ctx.userTalking ? 0.18 : 0.12, 0.6, dt);
    this.mood.surprised = damp(this.mood.surprised, 0, 1.2, dt);
    const happy = clamp(this.mood.happy - this.vis.aa * 0.3, 0, 0.6);
    this.exprV.happy = damp(this.exprV.happy, happy, 4, dt);
    this.exprV.surprised = damp(this.exprV.surprised, this.mood.surprised, 4, dt);
    this.setExpr('happy', this.exprV.happy * (this.isVRM ? 0.55 : 1));
    this.setExpr('surprised', this.exprV.surprised);
    this.setExpr('relaxed', ctx.speaking ? 0 : 0.15);
  }

  dispose() {
    this.root.removeFromParent();
    if (this.isVRM) VRMUtils.deepDispose(this.scene);
    else this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}
