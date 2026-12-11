// Turns any humanoid model into the same controllable rig.
// .vrm files come with everything; plain .glb (Mixamo / MetaPerson / Avaturn style)
// get their bones and face shapes matched by name.
import * as THREE from 'three';
import {
  VRMHumanoid, VRMExpressionManager, VRMExpression, VRMExpressionMorphTargetBind,
} from '@pixiv/three-vrm';

const BONE_ALIASES = {
  hips: ['hips', 'pelvis', 'hip', 'root_hips'],
  spine: ['spine', 'spine01', 'spine_01', 'spine1_low', 'abdomen'],
  chest: ['spine1', 'spine02', 'spine_02', 'chest'],
  upperChest: ['spine2', 'spine03', 'spine_03', 'upperchest', 'chest2'],
  neck: ['neck', 'neck01', 'neck_01', 'neck1'],
  head: ['head'],
  leftShoulder: ['leftshoulder', 'shoulderl', 'lclavicle', 'claviclel', 'leftclavicle', 'lshoulder'],
  leftUpperArm: ['leftarm', 'upperarml', 'lupperarm', 'leftupperarm', 'larm', 'shoulder_l2'],
  leftLowerArm: ['leftforearm', 'lowerarml', 'lforearm', 'leftlowerarm', 'forearml', 'lelbow'],
  leftHand: ['lefthand', 'handl', 'lhand'],
  rightShoulder: ['rightshoulder', 'shoulderr', 'rclavicle', 'clavicler', 'rightclavicle', 'rshoulder'],
  rightUpperArm: ['rightarm', 'upperarmr', 'rupperarm', 'rightupperarm', 'rarm'],
  rightLowerArm: ['rightforearm', 'lowerarmr', 'rforearm', 'rightlowerarm', 'forearmr', 'relbow'],
  rightHand: ['righthand', 'handr', 'rhand'],
  leftUpperLeg: ['leftupleg', 'thighl', 'lthigh', 'leftupperleg', 'lefthip', 'upperlegl'],
  leftLowerLeg: ['leftleg', 'calfl', 'lcalf', 'leftlowerleg', 'leftknee', 'lowerlegl', 'shinl'],
  leftFoot: ['leftfoot', 'footl', 'lfoot', 'leftankle'],
  leftToes: ['lefttoebase', 'balll', 'ltoe0', 'lefttoe', 'toesl'],
  rightUpperLeg: ['rightupleg', 'thighr', 'rthigh', 'rightupperleg', 'righthip', 'upperlegr'],
  rightLowerLeg: ['rightleg', 'calfr', 'rcalf', 'rightlowerleg', 'rightknee', 'lowerlegr', 'shinr'],
  rightFoot: ['rightfoot', 'footr', 'rfoot', 'rightankle'],
  rightToes: ['righttoebase', 'ballr', 'rtoe0', 'righttoe', 'toesr'],
};
const FINGERS = { Thumb: 'Thumb', Index: 'Index', Middle: 'Middle', Ring: 'Ring', Pinky: 'Little' };
const SEG = ['Proximal', 'Intermediate', 'Distal'];
for (const side of ['left', 'right']) {
  for (const [src, dst] of Object.entries(FINGERS)) {
    SEG.forEach((seg, i) => {
      const name = side + dst + (dst === 'Thumb' && i === 0 ? 'Metacarpal' : dst === 'Thumb' && i === 1 ? 'Proximal' : dst === 'Thumb' ? 'Distal' : seg);
      BONE_ALIASES[name] = [side + 'hand' + src.toLowerCase() + (i + 1), (side === 'left' ? 'l' : 'r') + src.toLowerCase() + (i + 1)];
    });
  }
}

function clean(n) {
  return n.toLowerCase().replace(/^mixamorig\d*[:_]?/, '').replace(/^(cc_base_|bip0?1_?|def-|armature_|rig_|j_bip_[clr]_)/, '').replace(/[\s_.:\-]/g, '');
}

export function buildHumanoidFromGLB(scene) {
  const byName = new Map();
  scene.traverse((o) => { if (o.isBone || o.type === 'Bone' || o.isObject3D) byName.set(clean(o.name), o); });
  const human = {};
  for (const [bone, aliases] of Object.entries(BONE_ALIASES)) {
    for (const a of aliases) {
      const n = byName.get(a.replace(/[_]/g, ''));
      if (n && (n.isBone || n.children.length)) { human[bone] = { node: n }; break; }
    }
  }
  const required = ['hips', 'spine', 'head', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
  const missing = required.filter((b) => !human[b]);
  if (missing.length) throw new Error('Squelette non reconnu (manque : ' + missing.join(', ') + ')');
  const humanoid = new VRMHumanoid(human, { autoUpdateHumanBones: true });
  scene.add(humanoid.normalizedHumanBonesRoot);
  return humanoid;
}

const MORPHS = {
  aa: [['viseme_aa', 1], ['jawopen', 0.55], ['mouthopen', 1], ['a', 1], ['vrc.v_aa', 1]],
  ih: [['viseme_i', 1], ['viseme_ih', 1], ['i', 1], ['vrc.v_ih', 1]],
  ou: [['viseme_u', 1], ['mouthpucker', 0.8], ['u', 1], ['vrc.v_ou', 1]],
  ee: [['viseme_e', 1], ['mouthstretchleft', 0.4], ['mouthstretchright', 0.4], ['e', 1], ['vrc.v_e', 1]],
  oh: [['viseme_o', 1], ['mouthfunnel', 0.7], ['o', 1], ['vrc.v_oh', 1]],
  blink: [['eyeblinkleft', 1], ['eyeblinkright', 1], ['eyesclosed', 1], ['blink', 1], ['vrc.blink', 1]],
  happy: [['mouthsmileleft', 0.7], ['mouthsmileright', 0.7], ['mouthsmile', 0.7], ['cheeksquintleft', 0.3], ['cheeksquintright', 0.3], ['smile', 0.7]],
  surprised: [['browinnerup', 0.8], ['browouterupleft', 0.5], ['browouterupright', 0.5], ['eyewideleft', 0.4], ['eyewideright', 0.4]],
  sad: [['browdownleft', 0.3], ['browdownright', 0.3], ['mouthfrownleft', 0.5], ['mouthfrownright', 0.5]],
  relaxed: [['mouthsmileleft', 0.3], ['mouthsmileright', 0.3]],
};

export function buildExpressionsFromGLB(scene) {
  const manager = new VRMExpressionManager();
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) meshes.push(o); });
  for (const [expr, list] of Object.entries(MORPHS)) {
    const e = new VRMExpression(expr);
    let found = false;
    for (const mesh of meshes) {
      const dict = {};
      for (const [k, v] of Object.entries(mesh.morphTargetDictionary)) dict[k.toLowerCase()] = v;
      // pick the first alias family that exists in this mesh (avoid double binding)
      const usedGroups = new Set();
      for (const [name, w] of list) {
        if (dict[name] === undefined) continue;
        const group = name.startsWith('viseme') ? 'v' : name.length <= 2 ? 's' : name.startsWith('vrc') ? 'vrc' : 'arkit';
        if (usedGroups.size && !usedGroups.has(group)) continue;
        usedGroups.add(group);
        e.addBind(new VRMExpressionMorphTargetBind({ primitives: [mesh], index: dict[name], weight: w }));
        found = true;
      }
    }
    if (found) { manager.registerExpression(e); scene.add(e); }
  }
  return manager;
}

// Angle (radians) of the arm below horizontal in the model's rest pose (0 for a T-pose).
export function restArmDrop(humanoid) {
  const ua = humanoid.getRawBoneNode('leftUpperArm');
  const la = humanoid.getRawBoneNode('leftLowerArm');
  if (!ua || !la) return 0;
  const a = new THREE.Vector3(); const b = new THREE.Vector3();
  ua.getWorldPosition(a); la.getWorldPosition(b);
  const d = b.sub(a);
  return Math.atan2(-d.y, Math.abs(d.x) + 1e-6);
}
