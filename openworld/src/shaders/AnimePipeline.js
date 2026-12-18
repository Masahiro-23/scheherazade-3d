// Rendu « animé japonais » : la scène (tuiles photoréalistes Google ou carte libre + personnages)
// passe dans un EffectComposer (bibliothèque postprocessing) avec un effet maison qui fait :
//  1. cel-shading en 4 paliers de lumière, saturation un peu relevée, tons chauds ;
//  2. contours d'encre fins : Sobel sur la profondeur (silhouettes, arêtes des bâtiments) + Sobel sur la
//     luminance (détails des façades), atténué au loin pour éviter le bruit des photos.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, Effect, EffectAttribute, BlendFunction, SMAAEffect, BloomEffect } from 'postprocessing';

const FRAG = /* glsl */ `
uniform float bands;
uniform float saturation;
uniform vec3 lightTint;     // doré chaud dans les lumières
uniform vec3 shadowTint;    // bleu-violet léger dans les ombres
uniform vec3 inkColor;      // brun-nuit / indigo, jamais noir pur
uniform float inkStrength;
uniform float depthEdge;
uniform float normalEdge;
uniform float lumaEdge;
uniform float lumaFar;
uniform float keepBackground;
uniform float far;
uniform mat4 projInv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

vec3 viewPos(vec2 uv) {
  float z = getViewZ(readDepth(uv));
  vec4 p = projInv * vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  return p.xyz / p.w * (z / (p.z / p.w));
}
// normale reconstruite depuis la profondeur (évite une seconde passe de rendu des tuiles sur mobile)
vec3 normalAt(vec2 uv, vec2 t) {
  vec3 c = viewPos(uv), r = viewPos(uv + vec2(t.x, 0.0)), u = viewPos(uv + vec2(0.0, t.y));
  return normalize(cross(r - c, u - c));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (keepBackground > 1.5 || (depth >= 0.99999 && keepBackground > 0.5)) { outputColor = inputColor; return; } // décor peint : la peinture reste intacte
  vec3 c = inputColor.rgb;
  // --- cel-shading : 4 paliers nets de luminance, la teinte est gardée ---
  float l = luma(c);
  float step = floor(l * bands) / bands;
  float q = step + smoothstep(0.42, 0.58, fract(l * bands)) / bands;
  q = max(q, 0.07);
  // façades et sols sont déjà peints : paliers adoucis pour ne pas faire de taches sur les détails
  q = mix(l, q, 0.5);
  vec3 cel = c * (q / max(l, 1e-3));
  // ombres teintées bleu-violet, lumières dorées
  float lit = smoothstep(0.25, 0.75, q);
  cel *= mix(shadowTint, lightTint, lit);
  float g = luma(cel);
  cel = mix(vec3(g), cel, saturation);

  // --- contours : Sobel profondeur + normales + luminance ---
  vec2 t = texelSize;
  float z = -getViewZ(depth);
  float zl = -getViewZ(readDepth(uv - vec2(t.x, 0.0))), zr = -getViewZ(readDepth(uv + vec2(t.x, 0.0)));
  float zd = -getViewZ(readDepth(uv - vec2(0.0, t.y))), zu = -getViewZ(readDepth(uv + vec2(0.0, t.y)));
  float dz = (abs(zl + zr - 2.0 * z) + abs(zd + zu - 2.0 * z)) / max(z, 0.5);
  float eDepth = smoothstep(depthEdge, depthEdge * 2.5, dz);

  // arêtes par les normales : seulement de près (au loin la profondeur n'est pas assez précise
  // et ferait des rayures sur le sol)
  float eNorm = 0.0;
  if (z < 30.0) {
    vec2 t2 = t * 2.0;
    vec3 n0 = normalAt(uv, t2), n1 = normalAt(uv + vec2(t2.x * 1.5, 0.0), t2), n2 = normalAt(uv + vec2(0.0, t2.y * 1.5), t2);
    eNorm = smoothstep(normalEdge, normalEdge * 1.8, (1.0 - dot(n0, n1)) + (1.0 - dot(n0, n2))) * (1.0 - smoothstep(8.0, 30.0, z));
  }

  float tl = luma(texture2D(inputBuffer, uv + t * vec2(-1.0, 1.0)).rgb);
  float tc = luma(texture2D(inputBuffer, uv + t * vec2(0.0, 1.0)).rgb);
  float tr = luma(texture2D(inputBuffer, uv + t * vec2(1.0, 1.0)).rgb);
  float ml = luma(texture2D(inputBuffer, uv + t * vec2(-1.0, 0.0)).rgb);
  float mr = luma(texture2D(inputBuffer, uv + t * vec2(1.0, 0.0)).rgb);
  float bl = luma(texture2D(inputBuffer, uv + t * vec2(-1.0, -1.0)).rgb);
  float bc = luma(texture2D(inputBuffer, uv + t * vec2(0.0, -1.0)).rgb);
  float br = luma(texture2D(inputBuffer, uv + t * vec2(1.0, -1.0)).rgb);
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -bl - 2.0 * bc - br + tl + 2.0 * tc + tr;
  float eLuma = smoothstep(lumaEdge, lumaEdge * 2.2, length(vec2(gx, gy))) * (1.0 - smoothstep(lumaFar * 0.3, lumaFar, z)); // carte libre : de près seulement ; Google : contours des aplats peints jusqu'au loin

  float fade = 1.0 - smoothstep(far * 0.3, far, z);     // horizon propre : traits atténués au loin
  float ink = max(max(eDepth * mix(0.35, 1.0, fade), eNorm * 0.8), eLuma * 0.6 * fade) * inkStrength;
  if (z > far * 6.0) ink = 0.0;                          // ciel
  outputColor = vec4(mix(cel, inkColor, clamp(ink, 0.0, 1.0)), inputColor.a);
}
`;


// --- Google 3D : filtre « peinture » (Kuwahara à 4 secteurs) ---
// Les tuiles Google sont des photos aériennes plaquées sur un maillage bosselé : ce filtre remplace le
// grain de la photo par des aplats aux bords nets, comme des coups de pinceau (rendu dessin animé peint).
// Seulement sur la ville (pas le ciel, pas les personnages tout près de la caméra).
const PAINT_FRAG = /* glsl */ `
uniform float radius;
uniform float nearFade;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (depth >= 0.99999) { outputColor = inputColor; return; }
  float z = -getViewZ(depth);
  vec2 t = texelSize;
  vec3 m[4]; vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }
  int R = int(radius);
  float n = 0.0;
  for (int j = 0; j <= 4; j++) {
    if (j > R) break;
    for (int i = 0; i <= 4; i++) {
      if (i > R) break;
      vec3 a = texture2D(inputBuffer, uv + vec2(-float(i), -float(j)) * t).rgb;
      vec3 b = texture2D(inputBuffer, uv + vec2( float(i), -float(j)) * t).rgb;
      vec3 c = texture2D(inputBuffer, uv + vec2(-float(i),  float(j)) * t).rgb;
      vec3 d = texture2D(inputBuffer, uv + vec2( float(i),  float(j)) * t).rgb;
      m[0] += a; s[0] += a * a; m[1] += b; s[1] += b * b; m[2] += c; s[2] += c * c; m[3] += d; s[3] += d * d;
      n += 1.0;
    }
  }
  float best = 1e9; vec3 col = inputColor.rgb;
  for (int k = 0; k < 4; k++) {
    vec3 mu = m[k] / n; vec3 v = abs(s[k] / n - mu * mu);
    float sig = v.r + v.g + v.b;
    if (sig < best) { best = sig; col = mu; }
  }
  // tout près (le héros, les habitants) : on garde le modèle net
  outputColor = vec4(mix(inputColor.rgb, col, smoothstep(nearFade, nearFade + 5.0, z)), inputColor.a);
}
`;
export class PaintEffect extends Effect {
  constructor({ radius = 3, nearFade = 6 } = {}) {
    super('PaintEffect', PAINT_FRAG, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['radius', new THREE.Uniform(radius)], ['nearFade', new THREE.Uniform(nearFade)]]),
    });
  }
}

// ambiances par ville
export const LOOKS = {
  marrakech: { saturation: 1.3, lightTint: [1.08, 1.0, 0.86], shadowTint: [0.86, 0.82, 1.0], ink: 0x3a2030, bloom: 0 },
  paris: { saturation: 1.25, lightTint: [1.04, 1.02, 0.96], shadowTint: [0.84, 0.88, 1.04], ink: 0x2a2440, bloom: 0 },
  tokyo: { saturation: 1.35, lightTint: [1.08, 0.96, 0.92], shadowTint: [0.8, 0.8, 1.1], ink: 0x241a3e, bloom: 0.9 },
  // Google 3D à Tokyo : l'heure bleue de l'illustration de Hakim (lumières orangées, ombres violettes, néons qui brillent)
  tokyo_google: { saturation: 1.4, lightTint: [1.1, 0.9, 0.8], shadowTint: [0.62, 0.6, 0.95], ink: 0x1e1636, bloom: 0.8, threshold: 0.7 },
};

export class AnimeEffect extends Effect {
  constructor({ bands = 4, saturation = 1.3, ink = 0x2e1f3a, inkStrength = 0.85, depthEdge = 0.06, normalEdge = 0.5, lumaEdge = 0.32, far = 140 } = {}) {
    super('AnimeEffect', FRAG, {
      attributes: EffectAttribute.DEPTH,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['bands', new THREE.Uniform(bands)],
        ['saturation', new THREE.Uniform(saturation)],
        ['lightTint', new THREE.Uniform(new THREE.Vector3(1.06, 1.0, 0.9))],
        ['shadowTint', new THREE.Uniform(new THREE.Vector3(0.85, 0.84, 1.02))],
        ['inkColor', new THREE.Uniform(new THREE.Color(ink))],
        ['inkStrength', new THREE.Uniform(inkStrength)],
        ['depthEdge', new THREE.Uniform(depthEdge)],
        ['normalEdge', new THREE.Uniform(normalEdge)],
        ['lumaEdge', new THREE.Uniform(lumaEdge)],
        ['lumaFar', new THREE.Uniform(22)],
        ['keepBackground', new THREE.Uniform(0)],
        ['far', new THREE.Uniform(far)],
        ['projInv', new THREE.Uniform(new THREE.Matrix4())],
      ]),
    });
  }
  update(renderer, inputBuffer, dt) {
    if (this.camera) this.uniforms.get('projInv').value.copy(this.camera.projectionMatrixInverse);
  }
}

export class AnimePipeline {
  constructor(renderer, scene, camera, { mobile = false } = {}) {
    this.mobile = mobile; this.camera = camera;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.composer.addPass(new RenderPass(scene, camera));
    this.anime = new AnimeEffect();
    this.anime.camera = camera;
    this.bloom = new BloomEffect({ luminanceThreshold: 0.78, luminanceSmoothing: 0.12, intensity: 0.9, mipmapBlur: true, radius: 0.6 });
    this.smaa = mobile ? null : new SMAAEffect();
    this.paint = new PaintEffect({ radius: mobile ? 2 : 3 });
    this.paintPass = new EffectPass(camera, this.paint);
    this.paintPass.enabled = false;
    this.composer.addPass(this.paintPass);
    this._build(false);
  }
  _build(bloom) {
    if (this.pass) { this.composer.removePass(this.pass); this.pass.dispose(); }
    const fx = [this.anime];
    if (bloom) fx.unshift(this.bloom);  // bloom doux sur les enseignes et néons, avant l'encrage
    if (this.smaa) fx.push(this.smaa);
    this.pass = new EffectPass(this.camera, ...fx);
    this.composer.addPass(this.pass);
    this.hasBloom = bloom;
  }
  // réglages selon la ville et la source de la carte (les photos Google veulent des traits plus discrets)
  setStyle(kind, cityId) {
    const u = this.anime.uniforms, L = (kind === 'google' && LOOKS[cityId + '_google']) || LOOKS[cityId] || LOOKS.marrakech;
    this.paintPass.enabled = kind === 'google';
    u.get('lumaFar').value = kind === 'google' ? 160 : 22;
    u.get('saturation').value = kind === 'google' ? L.saturation : 1 + (L.saturation - 1) * 0.35;
    u.get('lightTint').value.set(...L.lightTint);
    u.get('shadowTint').value.set(...L.shadowTint);
    u.get('inkColor').value.set(L.ink);
    u.get('lumaEdge').value = kind === 'google' ? 0.38 : 0.95; // carte libre : façades déjà encrées à la main
    u.get('normalEdge').value = kind === 'google' ? 0.35 : 0.6; // maillage photo Google bosselé : peu de traits d'après les normales
    // décor peint : le rendu anime ne touche que les personnages (encre, aplats), pas la peinture
    const painted = kind === 'painted';
    u.get("keepBackground").value = painted ? 2 : 0; // décor peint : tout est déjà dessiné (peinture, héros, habitants), rien à retoucher
    if (painted) { u.get('saturation').value = 1.08; u.get('lumaEdge').value = 0.45; u.get('normalEdge').value = 0.5; u.get('inkColor').value.set(0x2a1a22); }
    const noBloom = painted || (kind === 'google' && !L.threshold); // halo seulement sur les vraies lumières (néons) en Google 3D
    this.bloom.luminanceMaterial.threshold = L.threshold || 0.78;
    const b = !noBloom && L.bloom > 0;
    this.bloom.intensity = noBloom ? 0 : L.bloom;
    if (b !== this.hasBloom) this._build(b);
  }
  setSize(w, h) { this.composer.setSize(w, h); }
  render(dt) { this.composer.render(dt); }
}

// lumière : soleil chaud + ciel, ombre portée douce qui suit le joueur
export function makeLights(scene, city) {
  // lumière du ciel désaturée : les zones à l'ombre restent lisibles (pas d'ombre bleu roi)
  const skyLight = new THREE.Color(0xffffff).lerp(new THREE.Color(city.sky[1]), 0.3);
  const hemi = new THREE.HemisphereLight(skyLight, city.palette.ground, city.hemi ?? 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(city.sun.color, city.sun.intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -18;
  sun.shadow.camera.right = sun.shadow.camera.top = 18;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const dir = new THREE.Vector3(...city.sun.dir).normalize();
  return {
    hemi, sun,
    follow(p) { sun.position.copy(p).addScaledVector(dir, 60); sun.target.position.copy(p); },
    dispose() { scene.remove(hemi, sun, sun.target); sun.dispose(); hemi.dispose(); },
  };
}

// dégradé de toon à 4 paliers pour les matériaux de la carte libre
let ramp = null;
export function toonRamp() {
  if (ramp) return ramp;
  const data = new Uint8Array([125, 170, 215, 255]);
  ramp = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

// ciel en dégradé (horizon -> zénith), en fond d'écran : aucune géométrie
export function makeSky(scene, city) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  grd.addColorStop(0, hex(city.sky[1])); grd.addColorStop(0.62, hex(city.sky[0])); grd.addColorStop(1, hex(city.fog));
  g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  return { position: new THREE.Vector3(), dispose: () => tex.dispose() };
}
