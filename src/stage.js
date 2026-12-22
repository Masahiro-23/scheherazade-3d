// The hologram stage: projector pad, light beam, floating particles,
// and the avatar rendered as a hologram (scanlines, glow, flicker, glitches).
import * as THREE from 'three';

const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BG_FRAG = `
varying vec2 vUv; uniform float time; uniform vec3 tint; uniform float aspect;
uniform sampler2D decor; uniform float hasDecor; uniform float imgAspect; uniform float dim; uniform float par; uniform float focus;
uniform float fp; uniform mat3 camRot; uniform vec2 tanHalf; uniform float arc;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 p = vUv - vec2(0.5, 0.42); p.x *= aspect;
  float r = length(p);
  vec3 deep = vec3(0.012, 0.016, 0.045);
  vec3 col = deep + tint * 0.10 * exp(-r*2.6) + vec3(0.02,0.01,0.05) * (1.0 - vUv.y);
  // star dust
  vec2 q = vUv * vec2(60.0*aspect, 60.0);
  vec2 g = floor(q); vec2 f = fract(q) - 0.5;
  float s = h(g); float tw = 0.5 + 0.5*sin(time*1.5 + s*40.0);
  vec2 o = vec2(h(g+3.1), h(g+7.7)) - 0.5;
  float dot1 = smoothstep(0.09, 0.0, length(f - o*0.6));
  col += vec3(0.6,0.75,1.0) * step(0.975, s) * dot1 * tw * 0.6 * smoothstep(0.0, 0.5, vUv.y);
  vec3 dir = vec3(0.0, 0.0, -1.0);
  if (fp > 0.5) {
    // first person: the scenery is wrapped around the viewer like a panorama
    dir = camRot * normalize(vec3((vUv.x * 2.0 - 1.0) * tanHalf.x, (vUv.y * 2.0 - 1.0) * tanHalf.y, -1.0));
    float hz = dir.y / max(length(dir.xz), 1e-3);
    col = deep + tint * 0.08 * exp(-abs(hz) * 3.0) + vec3(0.02,0.01,0.05) * smoothstep(0.3, -1.0, hz);
    col += vec3(0.6,0.75,1.0) * step(0.975, s) * dot1 * tw * 0.6 * smoothstep(-0.2, 0.3, hz);
  }
  if (hasDecor > 0.001 && fp > 0.5) {
    float az = atan(dir.x, -dir.z);
    float hz = dir.y / max(length(dir.xz), 1e-3);
    vec2 uv = vec2(0.5 + az / arc, focus + hz * imgAspect / arc);
    // past the edges the room goes on as a mirror image, slowly fading into the dark
    float past = max(max(-uv.x, uv.x - 1.0), 0.0) * 1.2 + max(max(-uv.y, uv.y - 1.0), 0.0) * 2.5;
    vec2 m = 1.0 - abs(1.0 - mod(uv, 2.0));
    vec2 gx = dFdx(uv), gy = dFdy(uv);
    if (abs(gx.x) > 0.5) gx = vec2(0.0); if (abs(gy.x) > 0.5) gy = vec2(0.0);
    vec3 img = textureGrad(decor, clamp(m, vec2(0.001), vec2(0.999)), gx, gy).rgb;
    float fade = 1.0 - 0.7 * smoothstep(0.0, 0.45, past);
    float ground = mix(0.62, 1.0, smoothstep(-0.9, -0.1, hz));
    vec3 dc = img * dim * fade * ground + tint * 0.025;
    col = mix(col, dc, hasDecor);
  } else if (hasDecor > 0.001) {
    // landscape behind the hologram: cover the screen, slow drift, dimmed so the hologram shines
    float zoom = 1.08 + 0.015 * sin(time * 0.07);
    vec2 d = vUv - 0.5;
    if (aspect < imgAspect) d.x *= aspect / imgAspect; else d.y *= imgAspect / aspect;
    d /= zoom;
    float halfH = (aspect < imgAspect ? 0.5 : 0.5 * imgAspect / aspect) / zoom;
    float fy = clamp(focus, halfH, 1.0 - halfH);
    vec2 tuv = clamp(vec2(0.5 + par, fy) + d, vec2(0.001), vec2(0.999));
    vec3 img = texture2D(decor, tuv).rgb;
    float ground = mix(0.5, 1.0, smoothstep(0.02, 0.38, vUv.y));
    vec2 pc = vUv - vec2(0.5, 0.55); pc.x *= aspect;
    float behind = 1.0 - 0.22 * exp(-dot(pc, pc) * 9.0);
    vec3 dc = img * dim * ground * behind + tint * 0.025;
    col = mix(col, dc, hasDecor);
  }
  // vignette
  col *= 1.0 - (fp > 0.5 ? 0.35 : 0.55) * smoothstep(0.35, 1.0, r);
  gl_FragColor = vec4(col, 1.0);
}`;

// Scene poses: where the character is (standing, behind a counter, seated at a table, on cushions at a low table)
// and where you are. clip = height under which a picture is hidden (behind the furniture).
const POSES = {
  stand: null,
  counter: { furn: 'counter', clip: 1.0, eye: 1.6, z: 1.5 },
  table: { furn: 'table', seat: 0.47, clip: 0.76, eye: 1.2, z: 1.4, chair: true },
  low: { furn: 'low', seat: 0.14, clip: 0.36, eye: 1.0, z: 1.3 },
  serve: { furn: 'near', clip: -100, eye: 1.2, z: 1.55 },
};

// Real furniture for the scenes (wood, brass, tiles, cloth, ceramic), lit like the scenery: opaque, solid, no hologram.
const FURN_FRAG = `
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vL;
uniform vec3 base; uniform vec3 base2; uniform float kind; uniform float shine; uniform float light;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 an = abs(n);
  // coordinates on the surface, whatever its orientation
  vec2 q = an.y > 0.5 ? vL.xz : an.x > 0.5 ? vL.zy : vL.xy;
  vec3 col = base;
  if (kind < 0.5) {            // wood: long grain + rings + planks
    vec2 g = an.y > 0.5 ? vL.xz : an.x > 0.5 ? vec2(vL.y, vL.z) : vec2(vL.x, vL.y);
    float grain = fbm(vec2(g.x * 2.0, g.y * 38.0));
    float rings = 0.5 + 0.5 * sin((g.y * 28.0 + grain * 6.0));
    float plank = smoothstep(0.0, 0.012, abs(fract(g.y * 5.0) - 0.5) - 0.488);
    col = mix(base2, base, 0.35 + 0.45 * rings * grain + 0.2 * grain);
    col *= 1.0 - 0.25 * plank;
  } else if (kind < 1.5) {     // brass / copper, hammered and engraved
    float r = length(vL.xz);
    float eng = smoothstep(0.45, 0.55, 0.5 + 0.5 * sin(r * 90.0 + 6.0 * sin(atan(vL.z, vL.x) * 8.0)));
    col = mix(base, base2, 0.25 * eng + 0.25 * fbm(q * 30.0));
  } else if (kind < 2.5) {     // zellige tiles
    vec2 t = q * 9.0; vec2 c = floor(t), f = fract(t);
    float k = h2(c);
    vec3 tile = k < 0.33 ? base : k < 0.66 ? base2 : vec3(0.92, 0.9, 0.84);
    float joint = step(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), 0.06);
    col = mix(tile * (0.85 + 0.3 * n2(t * 3.0)), vec3(0.85, 0.82, 0.76), joint);
  } else if (kind < 3.5) {     // woven cloth
    float w = 0.5 + 0.25 * sin(q.x * 260.0) + 0.25 * sin(q.y * 260.0);
    float stripe = step(0.5, fract(q.x * 3.0));
    col = mix(base, base2, stripe * 0.6) * (0.85 + 0.15 * w);
  } else {                     // glazed ceramic / glass
    col = base;
  }
  // light: a soft key from the upper left, a warm sky above, the floor bounce below
  vec3 L = normalize(vec3(-0.45, 0.85, 0.55));
  float dif = max(dot(n, L), 0.0);
  float sky = 0.5 + 0.5 * n.y;
  vec3 v = normalize(cameraPosition - vW);
  float spec = pow(max(dot(reflect(-L, n), v), 0.0), mix(8.0, 60.0, shine)) * shine;
  float ao = mix(0.55, 1.0, smoothstep(0.0, 0.35, vW.y));
  vec3 lit = col * (0.32 + 0.55 * dif + 0.28 * sky) * ao + vec3(1.0, 0.95, 0.85) * spec * 0.6;
  if (kind > 0.5 && kind < 1.5) {  // metal: coloured reflections of a warm room, bright rim
    float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    float env = 0.55 + 0.45 * sin(dot(reflect(-v, n), vec3(3.0, 5.0, 2.0)));
    lit = col * (0.25 + 0.6 * dif) * ao + base * (0.45 * env + 1.2 * spec + 0.6 * fr);
  }
  gl_FragColor = vec4(lit * light, 1.0);
}`;

const PAD_FRAG = `
varying vec2 vUv; uniform float time; uniform vec3 tint; uniform vec3 gold;
#define PI 3.14159265
float ring(float r, float c, float w){ return smoothstep(w, 0.0, abs(r - c)); }
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float rot = a + time * 0.25;
  float rot2 = a - time * 0.4;
  // eight-pointed star (khatam) pattern in the middle ring
  float star = abs(cos(4.0 * rot)) * 0.25 + 0.5;
  float v = 0.0;
  v += ring(r, 0.97, 0.025) * 1.0;
  v += ring(r, 0.88, 0.008) * 0.8;
  v += ring(r, 0.80, 0.006) * (0.4 + 0.6 * step(0.5, fract(rot2 * 12.0 / PI)));
  v += ring(r, star * 0.95, 0.012) * 0.9;
  v += ring(r, (abs(cos(4.0 * rot + PI*0.25)) * 0.25 + 0.5) * 0.95, 0.012) * 0.6;
  v += ring(r, 0.36, 0.01) * 0.7;
  v += step(0.92, fract(rot * 24.0 / PI)) * ring(r, 0.92, 0.035) * 0.8;
  float glow = exp(-r * 3.0) * 0.55 + smoothstep(1.0, 0.7, r) * 0.08;
  float pulse = 0.85 + 0.15 * sin(time * 2.0 - r * 8.0);
  vec3 col = tint * (v * pulse + glow) + gold * ring(r, 0.97, 0.01) * 0.6;
  float alpha = clamp(v * 0.9 + glow, 0.0, 1.0);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

const BEAM_FRAG = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float time; uniform vec3 tint; uniform float strength;
void main(){
  float y = vUv.y;
  float side = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
  float streak = 0.6 + 0.4 * sin(vUv.x * 80.0 + time * 1.7) * sin(vUv.x * 23.0 - time * 0.9);
  float a = (1.0 - y) * (1.0 - y) * (0.12 + 0.35 * side) * streak * strength;
  gl_FragColor = vec4(tint * a, a);
}`;
const BEAM_VERT = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;

const PART_VERT = `attribute float seed; uniform float time; uniform float size; varying float vA;
void main(){
  vec3 p = position;
  float life = fract(seed * 7.13 + time * (0.05 + seed * 0.06));
  p.y = life * 2.2;
  float ang = seed * 50.0 + time * 0.3;
  p.x += sin(ang) * 0.04; p.z += cos(ang) * 0.04;
  vA = sin(life * 3.14159) * (0.4 + seed * 0.6);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = size * (0.5 + seed) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const PART_FRAG = `uniform vec3 tint; varying float vA;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(tint * a, a); }`;

const COMP_FRAG = `
varying vec2 vUv;
uniform sampler2D tAv; uniform vec2 texel; uniform float time; uniform float holo; uniform float keep;
uniform vec3 tint; uniform float glitch; uniform float flick; uniform float feetY; uniform float glowAmt;
uniform float colorAmt; uniform float satBoost; uniform float contrast; uniform float bright;
float h(float x){ return fract(sin(x) * 43758.5453); }
void main(){
  vec2 uv = vUv;
  float slice = floor(uv.y * 48.0);
  float gl = glitch * step(0.86, h(slice + floor(time * 14.0)));
  uv.x += gl * (h(slice * 3.1 + time) - 0.5) * 0.03;
  vec4 c = texture2D(tAv, uv);
  float ca = holo * (0.0012 + gl * 0.006);
  vec4 cr = texture2D(tAv, uv + vec2(ca, 0.0));
  vec4 cb = texture2D(tAv, uv - vec2(ca, 0.0));
  c.r = mix(c.r, cr.r, holo); c.b = mix(c.b, cb.b, holo);
  float a = max(c.a, max(cr.a, cb.a) * holo);
  float halo = 0.0;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * 0.7853982;
    vec2 d = vec2(cos(an), sin(an));
    halo += texture2D(tAv, uv + d * texel * 3.0).a + 0.6 * texture2D(tAv, uv + d * texel * 8.0).a;
  }
  halo /= 12.8;
  float outer = clamp(halo - c.a, 0.0, 1.0);
  float inner = clamp(c.a - halo, 0.0, 1.0);
  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  float scan = 0.8 + 0.2 * sin(gl_FragCoord.y * 1.35 - time * 9.0);
  float band = smoothstep(0.96, 1.0, sin(uv.y * 2.6 - time * 1.1)) * 0.45;
  vec3 mono = tint * (0.18 * c.a + 1.15 * lum);
  vec3 colr = mix(vec3(lum), c.rgb, satBoost);
  colr = ((colr - 0.45 * c.a) * contrast + 0.45 * c.a) * bright;
  vec3 holoCol = mix(mono, colr + tint * 0.05 * c.a, colorAmt);
  holoCol = holoCol * scan + tint * (band * c.a + inner * mix(1.4, 0.5, colorAmt));
  vec3 col = mix(colr, holoCol, holo);
  float k = mix(1.0, (0.8 + 0.12 * scan) * flick, holo);
  col *= k; a *= k;
  float fade = mix(1.0, smoothstep(feetY - 0.01, feetY + 0.07, vUv.y), holo);
  col *= fade; a *= fade;
  col += tint * outer * glowAmt * mix(0.25, 1.0, holo);
  a += outer * glowAmt * mix(0.15, 0.5, holo);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}`;

// Illustrated hologram (one of Hakim's pictures), brought to life on the GPU:
// breathing, head moves, blinking eyelids and a mouth that follows the voice.
export const PORTRAIT_FRAG = `
varying vec2 vUv;
uniform sampler2D tImg; uniform vec2 imgSize; uniform float aspect; uniform vec3 view; uniform float time;
uniform vec4 eyeL; uniform vec4 eyeR; uniform vec3 skinL; uniform vec3 skinR; uniform vec3 lash;
uniform vec4 mouth; uniform vec3 mskin; uniform float om; uniform float blink; uniform float open; uniform float wide; uniform float talk; uniform float shape;
uniform vec2 headOff; uniform vec2 headC; uniform float headR; uniform float breath; uniform float feetY;
uniform float sat; uniform float contrast; uniform float bright; uniform float glow; uniform vec3 tint;
uniform float glitch; uniform float flick; uniform vec2 px; uniform float bb; uniform vec4 texRect;
uniform float garOn; uniform vec3 garHSV; uniform float hairOn; uniform vec3 hairCol; uniform float hairLum; uniform sampler2D tHair; uniform vec4 hairRect; uniform float hasHair; uniform float chinY; uniform sampler2D tMask; uniform vec4 maskRect; uniform float hasMask;
uniform float clipY; varying float vWorldY; uniform float ink;
float h1(float x){ return fract(sin(x) * 43758.5453); }
vec3 rgb2hsv(vec3 c){ vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
vec4 imgA(vec2 p){ return texture2D(tImg, vec2((p.x - texRect.x) / texRect.z, 1.0 - (p.y - texRect.y) / texRect.w)); }
vec3 img(vec2 p){ return imgA(p).rgb; }
vec2 uvOf(vec2 p){ return vec2((p.x - texRect.x) / texRect.z, 1.0 - (p.y - texRect.y) / texRect.w); }
// read the picture at q with the sharpness of the pixel p (no blur where the picture is squeezed)
vec3 imgAt(vec2 q, vec2 p){ vec2 u = uvOf(p); return textureGrad(tImg, uvOf(q), dFdx(u), dFdy(u)).rgb; }
void eyeLid(inout vec3 col, vec2 p, vec4 e, vec3 skin){
  if (blink < 0.02) return;
  vec2 q = (p - e.xy) / vec2(e.z * 1.25, e.w * 1.45);
  float inE = 1.0 - smoothstep(0.8, 1.0, length(q));
  // upper lid comes down along a gentle curve; closed = a soft lash line low in the eye
  float edge = mix(-1.05, 0.5, blink) + 0.18 * q.x * q.x * blink;
  float cover = inE * smoothstep(edge + 0.07, edge - 0.05, q.y);
  col = mix(col, skin, cover);
  float line = inE * smoothstep(0.17, 0.03, abs(q.y - edge)) * (1.0 - smoothstep(0.7, 0.95, abs(q.x)));
  col = mix(col, lash, line * smoothstep(0.1, 0.4, blink) * 0.95);
}
void main(){
  vec2 p = bb > 0.5 ? texRect.xy + vec2(vUv.x, 1.0 - vUv.y) * texRect.zw
                    : vec2(view.x + (vUv.x - 0.5) * view.z * aspect, view.y - (vUv.y - 0.5) * view.z);
  float slice = floor((bb > 0.5 ? 1.0 - p.y / imgSize.y : vUv.y) * 70.0);
  float g = glitch * step(0.86, h1(slice + floor(time * 14.0)));
  p.x += g * (h1(slice * 3.1 + time) - 0.5) * 26.0;
  // breathing (body column rises a little, feet stay) and head moves
  float colMask = 1.0 - smoothstep(headR * 1.6, headR * 3.2, abs(p.x - headC.x));
  float above = clamp((feetY - p.y) / max(1.0, feetY - headC.y), 0.0, 1.0);
  p.y += breath * 3.0 * above * colMask;
  float hw = 1.0 - smoothstep(headR * 0.55, headR, length(p - headC));
  p -= headOff * hw;
  bool outside = p.x < texRect.x || p.y < texRect.y || p.x > texRect.x + texRect.z || p.y > texRect.y + texRect.w;
  if (outside && bb < 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  if (bb > 0.5 && vWorldY < clipY) { gl_FragColor = vec4(0.0); return; }
  vec4 c4 = outside ? vec4(0.0) : imgA(p);
  vec3 col = c4.rgb;
  float alpha = bb > 0.5 ? c4.a : 1.0;
  // soft hologram bloom (and, on scenery, a glowing outline)
  vec3 bl = vec3(0.0); float ha = 0.0;
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; vec4 s4 = imgA(p + vec2(cos(a), sin(a)) * 7.0); bl += s4.rgb; ha += s4.a; }
  bl /= 8.0; ha /= 8.0;
  eyeLid(col, p, eyeL, skinL);
  eyeLid(col, p, eyeR, skinR);
  // Kuchi-paku mouth: clean drawn shapes swapped in, never a stretched picture
  float sh = shape;
  bool drawn = om > 0.5 ? sh < 1.5 : sh > 0.5;      // a drawn open smile is kept for the open shapes
  if (drawn) {
    float W = mouth.z, H = max(mouth.w, 5.0);
    float y0 = mouth.y - (om > 0.5 ? H * 0.75 : 0.0);  // line between the lips (top of a drawn open smile)
    float fw = max(fwidth(p.x), 0.35);
    // 1. hide the drawn mouth under the skin around it (same row, left and right)
    vec2 pr = om > 0.5 ? vec2(W * 1.2 + 3.0, max(H * 1.35, W * 0.7) + 3.0) : vec2(W * 1.18 + 3.0, H * 1.25 + 3.0);
    vec2 pc = vec2(mouth.x, mouth.y);
    float dyp = clamp((p.y - pc.y) / pr.y, -0.98, 0.98);
    float dxp = clamp((p.x - pc.x) / pr.x, -0.98, 0.98);
    float hx = pr.x * sqrt(1.0 - dyp * dyp) + 1.5;
    float hy = pr.y * sqrt(1.0 - dxp * dxp) + 1.5;
    // fill from the four edges of the patch, nearest edges weigh most (no streaks)
    float wl = 1.0 / max(p.x - (pc.x - hx), 0.5), wr = 1.0 / max((pc.x + hx) - p.x, 0.5);
    float wt = 0.3 / max(p.y - (pc.y - hy), 0.5), wb = 0.3 / max((pc.y + hy) - p.y, 0.5);
    vec3 skin = (imgAt(vec2(pc.x - hx, p.y), p) * wl + imgAt(vec2(pc.x + hx, p.y), p) * wr
               + imgAt(vec2(p.x, pc.y - hy), p) * wt + imgAt(vec2(p.x, pc.y + hy), p) * wb) / (wl + wr + wt + wb);
    float inPatch = 1.0 - smoothstep(0.82, 1.0, length((p - pc) / pr));
    col = mix(col, skin, inPatch);
    // 2. the new shape, as a signed distance (picture pixels)
    float rx, ry, cy, flatTop = 0.0;
    if (sh < 0.5)      { rx = W * 0.92; ry = 1.0;        cy = y0; }                 // closed smile (only for drawn open smiles)
    else if (sh < 1.5) { rx = W * 0.5;  ry = W * 0.2 + 1.0; cy = y0 + ry * 0.75; }
    else if (sh < 2.5) { rx = W * 0.74; ry = W * 0.58 + 1.5; cy = y0; flatTop = 1.0; } // "A": D shape hanging from the lip line
    else if (sh < 3.5) { rx = W * 0.36; ry = W * 0.42 + 1.5; cy = y0 + ry * 0.85; }  // "O"
    else               { rx = W * 0.86; ry = W * 0.3 + 1.0;  cy = y0; flatTop = 1.0; } // "I": wide, teeth showing
    vec2 q = vec2(p.x - mouth.x, p.y - cy);
    float smile = 0.10 * W * (q.x / max(rx, 1.0)) * (q.x / max(rx, 1.0));        // corners lifted a little
    float d;
    if (flatTop > 0.5) {
      vec2 e = vec2(q.x / rx, max(q.y + smile, 0.0) / ry);
      float dl = (length(e) - 1.0) * min(rx, ry);
      d = max(dl, -(q.y + smile));
    } else if (sh < 0.5) {
      float u = clamp(abs(q.x) / rx, 0.0, 1.0);
      d = max(abs(q.y + smile * 1.6) - mix(1.1, 0.45, u * u), abs(q.x) - rx);
    } else {
      d = (length(vec2(q.x / rx, q.y / ry)) - 1.0) * min(rx, ry);
    }
    float inside = clamp(0.5 - d / fw, 0.0, 1.0);
    float lw = max(1.15, fw * 0.9);
    float line = clamp(0.5 - (abs(d) - lw * 0.5) / fw, 0.0, 1.0);
    if (sh > 0.5) {
      // inside: deep coral, a lighter tongue at the bottom, a clean white band of teeth for A and I
      float vy = clamp((p.y - (cy - (flatTop > 0.5 ? 0.0 : ry))) / max(ry * (flatTop > 0.5 ? 1.0 : 2.0), 1.0), 0.0, 1.0);
      vec3 mc = mix(vec3(0.36, 0.08, 0.11), vec3(0.86, 0.42, 0.44), smoothstep(0.55, 0.9, vy) * (1.0 - smoothstep(0.5, 0.95, abs(q.x) / rx)));
      float teeth = (sh > 1.5 && sh < 2.5) ? 0.2 : (sh > 3.5 ? 0.55 : 0.0);
      float tb = clamp(0.5 - (vy - teeth) * ry / fw, 0.0, 1.0) * step(0.01, teeth);
      mc = mix(mc, vec3(0.98, 0.97, 0.95), tb);
      col = mix(col, mc, inside);
    }
    if (sh < 0.5) col = mix(col, lash * 0.9, inside * 0.95);      // closed: one tapered ink line
    else col = mix(col, lash * 0.9, line);
  }
  // where the hair is (mask made by tools/hairmasks.py): never dyed with the clothes, dyed on its own
  float hm = 0.0;
  if (hasHair > 0.5) {
    vec2 hu = vec2((p.x - hairRect.x) / hairRect.z, 1.0 - (p.y - hairRect.y) / hairRect.w);
    if (hu.x > 0.0 && hu.y > 0.0 && hu.x < 1.0 && hu.y < 1.0) hm = texture2D(tHair, hu).r;
  }
  // clothes dyed in another colour: below the chin, on the character, where it is not skin
  if (garOn > 0.5) {
    float onChar = bb > 0.5 ? alpha : hasMask > 0.5 ? texture2D(tMask, vec2((p.x - maskRect.x) / maskRect.z, 1.0 - (p.y - maskRect.y) / maskRect.w)).a : 0.0;
    if (p.x < maskRect.x || p.y < maskRect.y || p.x > maskRect.x + maskRect.z || p.y > maskRect.y + maskRect.w) onChar *= bb;
    float m = onChar * smoothstep(chinY, chinY + 30.0, p.y);
    float ds = min(min(distance(col, skinL), distance(col, mskin)), min(distance(col, skinL * 0.8), distance(col, skinL * 0.62)));
    m *= smoothstep(0.06, 0.15, ds) * (1.0 - smoothstep(0.05, 0.5, hm));
    vec3 hv = rgb2hsv(col);
    vec3 dyed = hsv2rgb(vec3(garHSV.x, garHSV.y * mix(0.75, 1.0, hv.y), clamp(hv.z * garHSV.z / 0.82, 0.0, 1.0)));
    col = mix(col, dyed, m * 0.93);
  }
  if (hairOn > 0.5 && hm > 0.01) {
    // keep the drawing's shading: each pixel keeps its brightness relative to the hair's average
    float hl = dot(col, vec3(0.299, 0.587, 0.114));
    float r = hl / max(hairLum, 0.04);
    vec3 dyedH = hairCol * mix(r, 1.0, 0.25);
    dyedH += max(r - 1.0, 0.0) * 0.35;                 // highlights stay bright
    float ds2 = min(distance(col, skinL), distance(col, mskin));
    col = mix(col, clamp(dyedH, 0.0, 1.0), hm * 0.92 * smoothstep(0.04, 0.12, ds2));
  }
  // colour controls
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, sat);
  col = (col - 0.5) * contrast + 0.5;
  col *= bright;
  col += max(bl - 0.5, 0.0) * glow * 0.9 * (0.4 + 0.6 * tint);
  float scan = 1.0 - glow * 0.07 * (0.5 + 0.5 * sin(gl_FragCoord.y * 1.35 - time * 9.0));
  float band = smoothstep(0.985, 1.0, sin(p.y / imgSize.y * 3.0 - time * 0.8)) * colMask * glow * 0.12;
  col = col * scan * mix(1.0, flick, glow) + tint * band;
  if (bb > 0.5) {
    float outer = clamp(ha - alpha, 0.0, 1.0) * (0.35 + glow);
    vec3 pc = clamp(col, 0.0, 1.0) * alpha + tint * outer * 0.8;
    if (ink > 0.5) {
      // anime ink line around the figure (open-world streets)
      float line = clamp((ha - alpha) * 3.0, 0.0, 1.0);
      pc = clamp(col, 0.0, 1.0) * alpha + vec3(0.07, 0.06, 0.12) * line * (1.0 - alpha);
      gl_FragColor = vec4(pc, clamp(alpha + line * (1.0 - alpha), 0.0, 1.0));
      return;
    }
    gl_FragColor = vec4(pc, clamp(alpha + outer * 0.5, 0.0, 1.0));
    return;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.autoClear = false;
    this.renderer = renderer;
    this.tint = new THREE.Color('#4cc9ff');
    this.gold = new THREE.Color('#ffc861');
    this.holo = 1;
    this.keep = 0.35;
    this.quality = 1;
    this.maxPR = Math.min(window.devicePixelRatio || 1, 2);
    this.pr = Math.min(this.maxPR, 1.75);
    this.time = 0;
    this.framing = 'bust';
    this.camT = new THREE.Vector3(0, 1.3, 0);
    this.camP = new THREE.Vector3(0, 1.35, 1.6);
    this.camGoal = { y: 1.3, dist: 1.6, ty: 1.3 };
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    // first person: the viewer stands in the room, in front of the hologram, and looks around
    this.fp = false;
    this.view = { yaw: 0, pitch: 0, yawG: 0, pitchG: 0, hx: 0, hy: 0, x: 0, z: 1.55, xG: 0, zG: 1.55, gyro: null };
    this.keys = new Set();
    this.camera.position.copy(this.camP);

    // background (full screen gradient)
    this.bgScene = new THREE.Scene();
    this.bgMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: BG_FRAG, uniforms: {
      time: { value: 0 }, tint: { value: this.tint }, aspect: { value: 1 },
      decor: { value: null }, hasDecor: { value: 0 }, imgAspect: { value: 0.5 }, dim: { value: 0.6 }, par: { value: 0 }, focus: { value: 0.55 },
      fp: { value: 0 }, camRot: { value: new THREE.Matrix3() }, tanHalf: { value: new THREE.Vector2(1, 1) }, arc: { value: 2.6 },
    }, depthWrite: false, depthTest: false });
    this.decorWant = 0;
    this.decorLoader = new THREE.TextureLoader();
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.tri = tri;
    const bg = new THREE.Mesh(tri, this.bgMat);
    bg.frustumCulled = false;
    this.bgFS = new THREE.Scene();
    this.bgFS.add(bg);

    // projector pad + beam + particles (world space)
    const padMat = new THREE.ShaderMaterial({ vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`, fragmentShader: PAD_FRAG, uniforms: { time: { value: 0 }, tint: { value: this.tint }, gold: { value: this.gold } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.pad = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), padMat);
    this.pad.rotation.x = -Math.PI / 2;
    this.pad.position.y = 0.002;
    this.bgScene.add(this.pad);
    // base disc
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.8, 0.06, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x0a1630, transparent: true, opacity: 0.85 }));
    this.base = base;
    base.position.y = -0.03;
    this.bgScene.add(base);
    const beamMat = new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: { time: { value: 0 }, tint: { value: this.tint }, strength: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 2.3, 64, 1, true), beamMat);
    this.beam.geometry.translate(0, 1.15, 0);
    this.bgScene.add(this.beam);
    const N = 260;
    const pg = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(Math.random()) * 0.7, a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i] = Math.random();
    }
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.partMat = new THREE.ShaderMaterial({ vertexShader: PART_VERT, fragmentShader: PART_FRAG, uniforms: { time: { value: 0 }, tint: { value: this.tint }, size: { value: 30 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.parts = new THREE.Points(pg, this.partMat);
    this.parts.frustumCulled = false;
    this.bgScene.add(this.parts);

    // avatar scene, rendered into its own layer
    this.avScene = new THREE.Scene();
    this.key = new THREE.DirectionalLight(0xffffff, 2.2);
    this.key.position.set(0.6, 2.2, 2.4);
    this.avScene.add(this.key);
    this.fill = new THREE.HemisphereLight(0xcfe3ff, 0x1a1030, 1.1);
    this.avScene.add(this.fill);
    this.avScene.add(new THREE.AmbientLight(0xffffff, 0.35));
    this.rt = null;

    this.compMat = new THREE.ShaderMaterial({
      vertexShader: FS_VERT, fragmentShader: COMP_FRAG,
      uniforms: {
        tAv: { value: null }, texel: { value: new THREE.Vector2() }, time: { value: 0 }, holo: { value: 1 }, keep: { value: this.keep },
        tint: { value: this.tint }, glitch: { value: 0 }, flick: { value: 1 }, feetY: { value: 0 }, glowAmt: { value: 0.9 },
        colorAmt: { value: 1 }, satBoost: { value: 1 }, contrast: { value: 1 }, bright: { value: 1 },
      },
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const comp = new THREE.Mesh(tri, this.compMat);
    comp.frustumCulled = false;
    this.compScene = new THREE.Scene();
    this.compScene.add(comp);
    this.fsCam = new THREE.Camera();

    // illustrated hologram layer
    this.portMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; varying float vWorldY; void main(){ vUv = uv; vWorldY = 0.0; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: PORTRAIT_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tImg: { value: null }, imgSize: { value: new THREE.Vector2(1, 1) }, aspect: { value: 1 }, view: { value: new THREE.Vector3() }, time: { value: 0 },
        eyeL: { value: new THREE.Vector4() }, eyeR: { value: new THREE.Vector4() }, skinL: { value: new THREE.Color() }, skinR: { value: new THREE.Color() }, lash: { value: new THREE.Color() },
        mouth: { value: new THREE.Vector4() }, mskin: { value: new THREE.Color() }, om: { value: 0 }, blink: { value: 0 }, open: { value: 0 }, wide: { value: 0 }, talk: { value: 0 }, shape: { value: 0 },
        headOff: { value: new THREE.Vector2() }, headC: { value: new THREE.Vector2() }, headR: { value: 100 }, breath: { value: 0 }, feetY: { value: 2000 },
        sat: { value: 1 }, contrast: { value: 1 }, bright: { value: 1 }, glow: { value: 0.5 }, tint: { value: this.tint },
        glitch: { value: 0 }, flick: { value: 1 }, px: { value: new THREE.Vector2() }, bb: { value: 0 }, texRect: { value: new THREE.Vector4(0, 0, 1, 1) },
        garOn: { value: 0 }, garHSV: { value: new THREE.Vector3() }, hairOn: { value: 0 }, hairCol: { value: new THREE.Color() }, hairLum: { value: 0.4 }, tHair: { value: null }, hairRect: { value: new THREE.Vector4(0, 0, 1, 1) }, hasHair: { value: 0 }, chinY: { value: 0 }, tMask: { value: null }, maskRect: { value: new THREE.Vector4(0, 0, 1, 1) }, hasMask: { value: 0 },
        clipY: { value: -100 }, ink: { value: 0 },
      },
    });
    // the same picture as a cut-out standing on the projector, in front of the scenery
    this.bbMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; varying float vWorldY; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorldY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: PORTRAIT_FRAG, uniforms: this.portMat.uniforms, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const bbGeo = new THREE.PlaneGeometry(1, 1); bbGeo.translate(0, 0.5, 0);
    this.billboard = new THREE.Mesh(bbGeo, this.bbMat);
    this.billboard.frustumCulled = false;
    this.billboard.visible = false;
    this.billboard.renderOrder = 1;
    this.bgScene.add(this.billboard);
    this.beam.renderOrder = 2; this.parts.renderOrder = 3;
    // real furniture for the scenes (seen) + its depth only in the 3D characters' layer (hides their legs)
    const furnVert = `varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vL; void main(){ vUv = uv; vL = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const fm = (kind, a, b, shine = 0.1) => new THREE.ShaderMaterial({ vertexShader: furnVert, fragmentShader: FURN_FRAG,
      side: THREE.DoubleSide, uniforms: { base: { value: new THREE.Color(a) }, base2: { value: new THREE.Color(b) }, kind: { value: kind }, shine: { value: shine }, light: { value: 1 }, time: { value: 0 } } });
    this.mats = {
      wood: fm(0, '#8a5a34', '#5a3519', 0.15), dark: fm(0, '#5a3720', '#2e1a0c', 0.25), light: fm(0, '#c99a66', '#9a6c40', 0.12),
      brass: fm(1, '#e0b04a', '#9a6e22', 0.8), zellige: fm(2, '#1f6f8b', '#2f8a5a', 0.4), cloth: fm(3, '#9b2335', '#d9a23a', 0.02),
      cloth2: fm(3, '#21477a', '#c9b27a', 0.02), linen: fm(3, '#efe7d6', '#e3d6bd', 0.02), ceramic: fm(4, '#f4f1ea', '#f4f1ea', 0.7),
      glass: fm(4, '#a9d8c0', '#a9d8c0', 0.95), marble: fm(4, '#d9d2c5', '#d9d2c5', 0.5), green: fm(4, '#3e7d3a', '#3e7d3a', 0.2), tea: fm(4, '#8a4a12', '#8a4a12', 0.9),
    };
    this.furnMat = this.mats.wood; // kept for the time uniform
    this.furn = new THREE.Group(); this.furn.renderOrder = 4; this.furn.visible = false;
    this.bgScene.add(this.furn);
    this.occMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.occ = new THREE.Group(); this.occ.visible = false;
    this.avScene.add(this.occ);
    this.pose = null; this.poseId = 'stand';
    const pm = new THREE.Mesh(this.tri, this.portMat);
    pm.frustumCulled = false;
    this.portScene = new THREE.Scene();
    this.portScene.add(pm);
    this.portrait = null;
    this.portView = { x: 0, y: 0, h: 1 };
    this.look = { sat: 1, contrast: 1, bright: 1, glow: 0.5 };

    this.avatar = null;
    this.glitchT = 3;
    this.glitchV = 0;
    this.fps = 60;
    this.frames = 0;
    this.fpsT = 0;
    this.lowFor = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.setupTouch();
  }

  // url = null for the starry night
  setDecor(url, focus) {
    if (url && url === this.decorUrl && this.decorWant) return;
    this.decorUrl = url;
    if (!url) { this.decorWant = 0; return; }
    const u = this.bgMat.uniforms;
    this.decorLoader.load(url, (tex) => {
      if (this.decorUrl !== url) { tex.dispose(); return; }
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      const old = u.decor.value;
      u.hasDecor.value = 0;
      u.decor.value = tex;
      u.imgAspect.value = tex.image.width / tex.image.height;
      u.focus.value = focus || (u.imgAspect.value > 1.2 ? 0.5 : 0.55);
      u.arc.value = u.imgAspect.value > 1.2 ? 2.6 : 1.15;
      if (old) old.dispose();
      this.decorWant = 1;
    }, undefined, () => { this.decorWant = 0; });
  }

  // p = { tex, anim (PortraitAnim), data } or null
  setPortrait(p) {
    const u = this.portMat.uniforms;
    if (this.portrait && this.portrait.tex !== (p && p.tex)) this.portrait.tex.dispose();
    this.portrait = p;
    this.wander = null; this.billboard.rotation.z = 0; this.billboard.position.z = 0;
    for (const o of [this.pad, this.beam, this.parts, this.base]) if (o) o.position.x = 0;
    if (!p) { this.billboard.visible = false; this.figure = null; return; }
    if (this.avatar) { this.avatar.dispose(); this.avatar = null; }
    const d = p.data, W = 1752, H = 2336;
    u.tImg.value = p.tex;
    u.imgSize.value.set(W, H);
    const cut = p.cut; // { crop, top, feet } when the picture is a cut-out on the scenery
    u.bb.value = cut ? 1 : 0;
    if (cut) {
      u.texRect.value.fromArray(cut.crop);
      const s = (p.height || 1.68) / (cut.feet - cut.top);
      const cx = (d.eyes[0][0] + d.eyes[1][0]) / 2;
      this.billboard.scale.set(cut.crop[2] * s, cut.crop[3] * s, 1);
      this.billboard.position.set((cut.crop[0] + cut.crop[2] / 2 - cx) * s, (cut.feet - (cut.crop[1] + cut.crop[3])) * s + 0.01, 0);
      const topY = (cut.feet - cut.top) * s, hipY = topY * 0.52;
      this.figure = { topY, hipY, topY0: topY, hipY0: hipY, baseY: this.billboard.position.y, x0: this.billboard.position.x, y0: this.billboard.position.y };
    } else {
      u.texRect.value.set(0, 0, W, H);
      this.figure = null;
    }
    this.billboard.visible = !!cut;
    u.feetY.value = cut ? cut.feet : H * 0.83;
    u.eyeL.value.fromArray(d.eyes[0]); u.eyeR.value.fromArray(d.eyes[1]);
    // colours go to the shader as the picture's own (sRGB) values, without conversion
    const raw = (c, hex) => c.setStyle(hex, THREE.LinearSRGBColorSpace);
    raw(u.skinL.value, d.skin[0]); raw(u.skinR.value, d.skin[1]);
    raw(u.mskin.value, d.mskin);
    raw(u.lash.value, d.lash);
    u.mouth.value.fromArray(d.mouth);
    u.om.value = d.om ? 1 : 0;
    u.headC.value.fromArray(p.anim.headC); u.headR.value = p.anim.headR;
    const eyeY = (d.eyes[0][1] + d.eyes[1][1]) / 2;
    u.chinY.value = d.mouth[1] + (d.mouth[1] - eyeY) * 0.95;
    if (u.tMask.value && u.tMask.value !== p.mask) u.tMask.value.dispose();
    u.tMask.value = p.mask || null; u.hasMask.value = p.mask ? 1 : 0;
    u.maskRect.value.fromArray(p.maskRect || (cut ? cut.crop : [0, 0, W, H]));
    if (u.tHair.value && u.tHair.value !== p.hair) u.tHair.value.dispose();
    u.tHair.value = p.hair || null; u.hasHair.value = p.hair ? 1 : 0;
    if (p.hairInfo) { u.hairRect.value.fromArray(p.hairInfo.rect); u.hairLum.value = p.hairInfo.lum; }
    this.applyPose();
    this.updateFraming(true);
  }

  // clothes colour: null = original, otherwise a CSS colour
  setGarment(hex) {
    const u = this.portMat.uniforms;
    u.garOn.value = hex ? 1 : 0;
    if (hex) { const c = new THREE.Color(); c.setStyle(hex, THREE.LinearSRGBColorSpace); const hsv = {}; c.getHSL(hsv); const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); u.garHSV.value.set(hsv.h, mx > 0 ? (mx - mn) / mx : 0, mx); }
  }

  // hair colour: null = original, otherwise a CSS colour
  setHair(hex) {
    const u = this.portMat.uniforms;
    u.hairOn.value = hex ? 1 : 0;
    if (hex) u.hairCol.value.setStyle(hex, THREE.LinearSRGBColorSpace);
    if (this.avatar && this.avatar.setHairColor) this.avatar.setHairColor(hex);
  }

  // look = { sat, contrast, bright, glow } (0..2), for both the pictures and the 3D characters
  setLook(look) {
    Object.assign(this.look, look);
    const u = this.portMat.uniforms;
    u.sat.value = this.look.sat; u.contrast.value = this.look.contrast; u.bright.value = this.look.bright; u.glow.value = this.look.glow;
    const c = this.compMat.uniforms;
    c.colorAmt.value = Math.min(1, this.look.sat); c.satBoost.value = Math.max(1, this.look.sat);
    c.contrast.value = this.look.contrast; c.bright.value = this.look.bright; c.glowAmt.value = 0.3 + this.look.glow * 1.2;
  }

  setDecorDim(v) { this.bgMat.uniforms.dim.value = v; for (const m of Object.values(this.mats || {})) m.uniforms.light.value = 0.55 + 0.6 * v; }

  setTint(hex) { this.tint.set(hex); if (this.avatar) this.avatar.setRim(this.tint, this.holo ? 0.9 : 0.25); }

  setHolo(on, keep) {
    this.holo = on ? 1 : 0;
    if (keep !== undefined) this.keep = keep;
    this.compMat.uniforms.holo.value = this.holo;
    this.compMat.uniforms.keep.value = this.keep;
    if (this.avatar) this.avatar.setRim(this.tint, this.holo ? 0.9 : 0.25);
  }

  setAvatar(av) {
    if (this.portrait) { this.portrait.tex.dispose(); this.portrait = null; this.portGoal = null; this.billboard.visible = false; this.figure = null; }
    if (this.avatar) this.avatar.dispose();
    this.avatar = av;
    if (av) {
      this.avScene.add(av.root);
      av.setRim(this.tint, this.holo ? 0.9 : 0.25);
      this.applyPose();
      this.updateFraming(true);
    }
  }

  setFraming(f) { this.framing = f; this.updateFraming(false); }

  updateFraming(snap) {
    // first person: keep looking at the (new) character's face
    if (this.fp) { if (!this.dragging) this.view.pitchG = this.restPitch(this.view.zG); return; }
    if (this.portrait && !this.portrait.cut) {
      const u = this.portMat.uniforms, W = u.imgSize.value.x, H = u.imgSize.value.y, d = this.portrait.data;
      const eyeY = (d.eyes[0][1] + d.eyes[1][1]) / 2, cx = (d.eyes[0][0] + d.eyes[1][0]) / 2;
      const aspect = this.w / this.h;
      let g;
      if (this.framing === 'full') {
        // whole character + projector, without the name plate at the very bottom
        const h = Math.min(H * 0.9, aspect > W / H ? W / aspect : H * 0.9);
        g = { x: W / 2, y: h / 2, h };
      } else {
        // children are drawn with bigger heads: scale the bust with the distance between the eyes
        const k = Math.min(2, Math.max(1, Math.abs(d.eyes[1][0] - d.eyes[0][0]) / 85));
        const top = Math.min(eyeY - 230 * k, d.headTop != null ? d.headTop - 35 : 1e9), bottom = Math.min(eyeY + 600 + 160 * (k - 1), H * 0.8);
        const h = (bottom - top) / (this.usable || 0.7);
        g = { x: cx, y: top + h / 2, h };
      }
      g.x = Math.min(Math.max(g.x, g.h * aspect / 2), W - g.h * aspect / 2);
      if (g.h * aspect > W) g.x = W / 2;
      this.portGoal = g;
      if (snap) Object.assign(this.portView, g);
      return;
    }
    const av = this.avatar || this.figure;
    const top = av ? av.topY - (av.drop || 0) : 1.6;
    const hip = av ? av.hipY - (av.drop || 0) : 0.9;
    const aspect = this.w / this.h;
    const fov = this.camera.fov * Math.PI / 180;
    const usable = this.usable || 0.66; // part of the screen above the controls
    let lo, hi;
    if (this.framing === 'full') { lo = -0.12; hi = Math.max(top, 1.5) + 0.12; }
    else if (this.pose) { lo = Math.max(this.pose.clip, 0) - 0.15; hi = top + 0.5; }
    else { lo = hip + (top - hip) * 0.3; hi = top + (this.inScene ? 0.42 : 0.13); } // in a scene, leave room above the head for the missions card
    let span = (hi - lo) / usable;
    // make sure the shoulders fit horizontally on narrow screens
    const needW = this.framing === 'full' ? 1.1 : 0.6;
    const spanFromW = needW / aspect;
    span = Math.max(span, spanFromW);
    const dist = span / 2 / Math.tan(fov / 2);
    // visible band is [hi - span, hi]; the body fills its top 'usable' part, the controls sit below
    // in a scene, the face sits in the middle of the screen (the scene card covers the top)
    const ty = this.pose && this.framing !== 'full' ? top - 0.08 : hi - span / 2;
    this.camGoal = { dist, ty, y: ty + (this.framing === 'full' ? 0.15 : 0.04) };
    if (snap) {
      this.camT.set(0, this.camGoal.ty, 0);
      this.camP.set(0, this.camGoal.y, this.camGoal.dist);
    }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = this.fp ? (w < h ? 64 : 56) : 30;
    this.camera.updateProjectionMatrix();
    this.bgMat.uniforms.aspect.value = w / h;
    this.portMat.uniforms.aspect.value = w / h;
    const rw = Math.round(w * this.pr), rh = Math.round(h * this.pr);
    if (this.rt) this.rt.dispose();
    const samples = this.quality >= 1 ? 4 : this.quality >= 0.75 ? 2 : 0;
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { samples, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
    this.compMat.uniforms.tAv.value = this.rt.texture;
    this.compMat.uniforms.texel.value.set(this.pr / rw, this.pr / rh);
    this.partMat.uniforms.size.value = 26 * this.pr;
    this.updateFraming(false);
  }

  // ---------- scene poses ----------
  setPose(id, inScene = false) {
    this.inScene = inScene;
    this.poseId = POSES[id] ? id : 'stand';
    this.pose = POSES[this.poseId];
    this.buildFurniture();
    this.applyPose();
    if (this.fp) this.recenter(true); else this.updateFraming(true);
  }

  buildFurniture() {
    for (const g of [this.furn, this.occ]) { for (const m of [...g.children]) { g.remove(m); m.geometry.dispose(); } }
    const P = this.pose;
    this.furn.visible = this.occ.visible = !!P;
    if (!P) return;
    const M = this.mats;
    const add = (geo, mat, occ) => {
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 4; m.frustumCulled = false; this.furn.add(m);
      if (occ) { const o = new THREE.Mesh(geo.clone(), this.occMat); o.renderOrder = -1; this.occ.add(o); }
    };
    const box = (w, h, d, x, y, z, mat = M.wood, occ = true) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); add(g, mat, occ); };
    const cyl = (r1, r2, h, x, y, z, mat, seg = 24, occ = false) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); g.translate(x, y, z); add(g, mat, occ); };
    const lathe = (pts, x, y, z, mat) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 24); g.computeVertexNormals(); g.translate(x, y, z); add(g, mat, false); };
    const cup = (x, y, z, s = 1) => { cyl(0.07 * s, 0.07 * s, 0.006, x, y + 0.003, z, M.ceramic); lathe([[0, 0], [0.03 * s, 0], [0.04 * s, 0.05 * s], [0.042 * s, 0.07 * s], [0.038 * s, 0.07 * s], [0.035 * s, 0.05 * s], [0, 0.008]], x, y + 0.006, z, M.ceramic); };
    const teaGlass = (x, y, z) => { lathe([[0, 0], [0.024, 0], [0.028, 0.03], [0.026, 0.08], [0.023, 0.08], [0.023, 0.03], [0, 0.005]], x, y, z, M.glass); cyl(0.022, 0.024, 0.05, x, y + 0.025, z, M.tea, 16); };
    const teapot = (x, y, z) => {
      lathe([[0, 0], [0.06, 0], [0.075, 0.04], [0.07, 0.08], [0.04, 0.11], [0.03, 0.13], [0.035, 0.15], [0.012, 0.19], [0, 0.2]], x, y, z, M.brass);
      const sp = new THREE.CylinderGeometry(0.008, 0.016, 0.13, 8); sp.rotateZ(-0.9); sp.translate(x + 0.1, y + 0.1, z); add(sp, M.brass, false);
    };
    const plant = (x, y, z) => { lathe([[0, 0], [0.05, 0], [0.06, 0.1], [0.055, 0.1], [0, 0.09]], x, y, z, M.ceramic); for (let i = 0; i < 6; i++) { const l = new THREE.SphereGeometry(0.035, 8, 6); l.scale(1, 1.8, 0.4); l.rotateZ((i - 2.5) * 0.35); l.translate(x + (i - 2.5) * 0.018, y + 0.16 + (i % 2) * 0.03, z); add(l, M.green, false); } };
    if (P.furn === 'counter') {
      // a bar counter: panelled wooden front, polished top, kick plate; a cup and a plant on it
      box(1.7, 0.92, 0.5, 0, 0.5, 0.48, M.wood);
      box(1.72, 0.08, 0.52, 0, 0.04, 0.5, M.dark, false);
      for (let i = -3; i <= 3; i++) box(0.02, 0.7, 0.01, i * 0.24, 0.5, 0.735, M.dark, false);
      box(1.86, 0.05, 0.64, 0, 0.985, 0.48, M.marble, false);
      cup(0.35, 1.01, 0.55); plant(-0.6, 1.01, 0.42);
    }
    if (P.furn === 'table') {
      // a wooden table with a linen runner, two cups and a small vase
      box(1.15, 0.045, 0.8, 0, 0.74, 0.52, M.wood);
      for (const [x, z] of [[-0.5, 0.18], [0.5, 0.18], [-0.5, 0.86], [0.5, 0.86]]) box(0.05, 0.72, 0.05, x, 0.36, z, M.dark, x > 0 ? false : true);
      box(0.3, 0.004, 0.8, 0, 0.765, 0.52, M.linen, false);
      cup(-0.25, 0.763, 0.7); cup(0.22, 0.763, 0.36, 0.9);
      lathe([[0, 0], [0.03, 0], [0.04, 0.05], [0.015, 0.12], [0.02, 0.14], [0, 0.14]], 0.02, 0.763, 0.5, M.glass);
      for (let i = 0; i < 3; i++) { const f = new THREE.SphereGeometry(0.025, 8, 6); f.translate(0.02 + (i - 1) * 0.03, 0.92 + (i % 2) * 0.02, 0.5); add(f, M.cloth, false); }
    }
    if (P.furn === 'low') {
      // a Moroccan low table: round engraved brass tray on a carved wooden base, mint tea, cushions
      cyl(0.62, 0.62, 0.025, 0, 0.335, 0.5, M.brass, 48, true);
      cyl(0.63, 0.63, 0.03, 0, 0.35, 0.5, M.brass, 48);
      cyl(0.44, 0.5, 0.31, 0, 0.16, 0.5, M.dark, 8, true);
      teapot(-0.05, 0.36, 0.5);
      teaGlass(0.22, 0.36, 0.62); teaGlass(-0.25, 0.36, 0.68); teaGlass(0.15, 0.36, 0.3);
      // her cushion, and the pouf at your side
      const c = new THREE.CylinderGeometry(0.34, 0.36, 0.12, 24); c.translate(0, 0.06, -0.05); add(c, M.cloth, false);
      box(1.4, 0.01, 1.2, 0, 0.005, 0.3, M.cloth2, false);
    }
    if (P.chair) {
      box(0.46, 0.05, 0.44, 0, 0.45, -0.02, M.wood, false);
      for (const [x, z] of [[-0.2, 0.17], [0.2, 0.17], [-0.2, -0.21], [0.2, -0.21]]) box(0.04, 0.45, 0.04, x, 0.225, z, M.dark, false);
      box(0.46, 0.5, 0.04, 0, 0.72, -0.24, M.wood, false);
    }
    if (P.furn === 'near') {
      // your own table in first person: a plate and a cup in front of you
      box(0.95, 0.045, 0.6, 0, 0.74, 0.92, M.wood, false);
      cyl(0.13, 0.11, 0.015, 0, 0.77, 0.95, M.ceramic, 32); cup(0.3, 0.763, 0.85);
    }
    // the floor hides what sinks below it
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), this.occMat); fl.renderOrder = -1; this.occ.add(fl);
  }

  // place the character for the pose (3D: sit / stand, picture: lowered and hidden behind the furniture)
  applyPose() {
    const P = this.pose, av = this.avatar;
    if (av) {
      av.seat = 0; // seated = lowered and hidden behind the table, like the pictures
      av.drop = P && P.seat != null ? Math.max(0, (av.hipY || 0.9) - P.seat) : 0;
      if (P) av.setCanWalk(false);
    }
    const u = this.portMat.uniforms;
    u.clipY.value = P && this.portrait && this.portrait.cut ? P.clip : -100;
    if (this.portrait && this.portrait.cut && this.figure) {
      const drop = P && P.seat != null ? Math.max(0, this.figure.hipY0 - P.seat) : 0;
      this.billboard.position.y = this.figure.y0 = this.figure.baseY - drop;
      this.figure.topY = this.figure.topY0 - drop; this.figure.hipY = this.figure.hipY0 - drop;
    }
    // the 'near' table is the viewer's own table: only in first person
    if (P && P.furn === 'near') this.furn.visible = this.fp;
  }

  // ---------- first person ----------
  setFirstPerson(on) {
    this.fp = !!on;
    this.bgMat.uniforms.fp.value = this.fp ? 1 : 0;
    this.resize();
    this.applyPose();
    if (this.fp) this.recenter(true);
    else { this.camera.rotation.set(0, 0, 0); this.updateFraming(true); }
  }

  // stand in front of the character again, looking at it
  recenter(snap) {
    const v = this.view;
    v.xG = 0; v.zG = this.restDist(); v.yawG = 0; v.pitchG = this.restPitch(v.zG); v.hx = 0; v.hy = 0;
    if (v.gyro) v.gyro.ref = null;
    if (snap) { v.x = v.xG; v.z = v.zG; v.yaw = v.yawG; v.pitch = v.pitchG; }
  }

  eyeY() { return this.pose ? this.pose.eye : 1.6; }
  restDist() { return this.pose ? this.pose.z : this.w < this.h ? 1.75 : 1.5; }
  // look a little below the face, so that the whole bust shows above the controls
  restPitch(dist) {
    const av = this.avatar || this.figure;
    const top = av ? av.topY - (av.drop || 0) : 1.6;
    // (in a scene, the face sits a little lower: the scene card is at the top of the screen)
    return Math.atan2((this.pose ? top + 0.05 : top * 0.7) - this.eyeY(), dist || 1.6);
  }

  yawLimit() {
    const tx = Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect;
    const arc = this.bgMat.uniforms.hasDecor.value > 0.5 || this.decorWant ? this.bgMat.uniforms.arc.value : 3.4;
    return Math.max(0.35, arc / 2 + 0.45 - Math.atan(tx));
  }

  // phone gyroscope: turn the phone to look around
  setGyro(on) {
    const v = this.view;
    if (v.gyro) { window.removeEventListener('deviceorientation', v.gyro.fn); v.gyro = null; }
    if (!on) return;
    const g = { ref: null, fn: null };
    g.fn = (e) => {
      if (e.alpha == null || !this.fp) return;
      const a = e.alpha * Math.PI / 180, b = (e.beta || 0) * Math.PI / 180;
      if (!g.ref) g.ref = { a, b, yaw: v.yawG, pitch: v.pitchG };
      let da = a - g.ref.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      v.yawG = g.ref.yaw - da;
      v.pitchG = g.ref.pitch + (b - g.ref.b);
    };
    window.addEventListener('deviceorientation', g.fn);
    v.gyro = g;
  }

  setupTouch() {
    const el = this.canvas, v = this.view;
    const pts = new Map();
    let down = null, lastTap = 0, pinch = null;
    const radPerPx = () => 2 * Math.atan(Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect) / (this.w || 1);
    el.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && this.fp) { const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), z: v.zG }; down = null; return; }
      down = { x: e.clientX, y: e.clientY, yaw: this.fp ? v.yawG : this.avatar ? this.avatar.userYaw : 0, pitch: v.pitchG, t: performance.now(), mouse: e.pointerType === 'mouse' };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fp && e.pointerType === 'mouse') {
        // the mouse acts like the head: move it to the right to look to the right
        v.hx = Math.max(-1, Math.min(1, (e.clientX / (this.w || 1)) * 2 - 1));
        v.hy = Math.max(-1, Math.min(1, (e.clientY / (this.h || 1)) * 2 - 1));
      }
      if (pinch && pts.size === 2) {
        const [p, q] = [...pts.values()];
        v.zG = Math.max(1.05, Math.min(3.2, pinch.z * pinch.d / Math.max(20, Math.hypot(p.x - q.x, p.y - q.y))));
        return;
      }
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (this.fp) {
        if (Math.hypot(dx, dy) > 8) {
          // drag the room (touch) or turn the head (mouse)
          const k = radPerPx() * (down.mouse ? 1.4 : 1);
          v.yawG = down.yaw + (down.mouse ? dx : -dx) * k;
          v.pitchG = down.pitch + (down.mouse ? -dy : dy) * k;
          if (v.gyro) v.gyro.ref = null;
          this.dragging = true;
        }
        return;
      }
      if (!this.avatar) return;
      if (Math.abs(dx) > 8) { this.avatar.userYaw = down.yaw + dx * 0.012; this.dragging = true; }
    });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { v.hx *= 0.5; v.hy *= 0.5; } });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const now = performance.now();
      if (moved < 10 && now - down.t < 300) {
        if (now - lastTap < 320) {
          if (this.fp) this.recenter(false);
          else { this.setFraming(this.framing === 'bust' ? 'full' : 'bust'); if (this.onFraming) this.onFraming(this.framing); }
          lastTap = 0;
        } else { lastTap = now; if (this.onTap) this.onTap(); }
      }
      down = null; this.dragging = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => {
      if (!this.fp) return;
      e.preventDefault();
      v.zG = Math.max(1.05, Math.min(3.2, v.zG * Math.exp(e.deltaY * 0.0012)));
    }, { passive: false });
    const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
    window.addEventListener('keydown', (e) => {
      if (!this.fp || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'z', 'q', 's', 'd', 'w', 'a'].includes(k)) { this.keys.add(k); e.preventDefault(); }
      if (k === 'c' || k === 'home') this.recenter(false);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // first-person camera: smooth head turn, a few steps around, character keeps eye contact
  updateView(dt) {
    const v = this.view, K = this.keys;
    const turn = (K.has('arrowright') ? 1 : 0) - (K.has('arrowleft') ? 1 : 0);
    const fwd = (K.has('arrowup') || K.has('z') || K.has('w') ? 1 : 0) - (K.has('arrowdown') || K.has('s') ? 1 : 0);
    const side = (K.has('d') ? 1 : 0) - (K.has('q') || K.has('a') ? 1 : 0);
    v.yawG += turn * dt * 1.1;
    if (fwd || side) {
      const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
      v.xG += (sy * fwd + cy * side) * dt * 0.9;
      v.zG += (-cy * fwd + sy * side) * dt * 0.9;
    }
    // stay in front of the projector
    const r = Math.hypot(v.xG, v.zG);
    if (r < 1.05) { v.xG *= 1.05 / r; v.zG *= 1.05 / r; }
    v.xG = Math.max(-1.6, Math.min(1.6, v.xG));
    v.zG = Math.max(this.pose ? this.pose.z - 0.3 : 0.55, Math.min(3.2, v.zG));
    const lim = this.yawLimit();
    v.yawG = Math.max(-lim, Math.min(lim, v.yawG));
    v.pitchG = Math.max(-0.6, Math.min(0.35, v.pitchG));
    const k = 1 - Math.exp(-dt * 6), kp = 1 - Math.exp(-dt * 3);
    // the mouse position adds a head turn on top (only with a mouse)
    const hy = Math.max(-lim, Math.min(lim, v.yawG + v.hx * 0.55)), hp = v.pitchG - v.hy * 0.14;
    v.yaw += (hy - v.yaw) * k; v.pitch += (hp - v.pitch) * k;
    v.x += (v.xG - v.x) * kp; v.z += (v.zG - v.z) * kp;
    const t = this.time;
    const cam = this.camera;
    cam.position.set(v.x + Math.sin(t * 0.21) * 0.006, this.eyeY() + Math.sin(t * 0.33) * 0.004, v.z);
    // the head turn is measured from "facing the hologram"
    const base = Math.atan2(-v.x, v.z);
    cam.rotation.set(v.pitch, base - v.yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    const u = this.bgMat.uniforms;
    u.camRot.value.setFromMatrix4(cam.matrixWorld);
    const ty = Math.tan(cam.fov * Math.PI / 360);
    u.tanHalf.value.set(ty * cam.aspect, ty);
    // the picture turns to face the viewer, a 3D character turns its body towards them
    if (this.billboard.visible) this.billboard.rotation.y += (Math.atan2(v.x - this.billboard.position.x, v.z) - this.billboard.rotation.y) * kp;
    const av = this.avatar;
    if (av && !av.walk) {
      const to = Math.atan2(v.x - av.root.position.x, v.z - av.root.position.z) * 0.8 - av.yaw;
      av.userYaw += (to - av.userYaw) * (1 - Math.exp(-dt * 1.5));
    }
  }

  adaptQuality(dt) {
    this.frames++; this.fpsT += dt;
    if (this.fpsT >= 2) {
      this.fps = this.frames / this.fpsT;
      this.frames = 0; this.fpsT = 0;
      if (this.autoQuality && document.visibilityState === 'visible') {
        if (this.fps < 40 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.quality = Math.max(0.5, this.quality - 0.25); this.resize(); }
        else if (this.fps > 57 && this.pr < this.maxPR && this.quality < 1) { this.lowFor++; if (this.lowFor > 4) { this.lowFor = 0; this.pr = Math.min(this.maxPR, this.pr + 0.25); this.quality = Math.min(1, this.quality + 0.25); this.resize(); } }
      }
    }
  }

  render(dt, avatarCtx) {
    this.time += dt;
    const t = this.time;
    this.adaptQuality(dt);
    for (const m of [this.bgMat, this.pad.material, this.beam.material, this.partMat, this.compMat]) m.uniforms.time.value = t;
    const bu = this.bgMat.uniforms;
    bu.hasDecor.value += (this.decorWant - bu.hasDecor.value) * (1 - Math.exp(-dt * 3));
    if (bu.hasDecor.value < 0.002 && !this.decorWant) bu.hasDecor.value = 0;
    this.base.material.opacity = 0.85 * (1 - 0.85 * bu.hasDecor.value);
    bu.par.value = Math.max(-0.03, Math.min(0.03, this.camT.x * 0.04 + Math.sin(t * 0.05) * 0.012));

    // occasional hologram glitch + flicker
    this.glitchT -= dt;
    if (this.glitchT < 0) { this.glitchT = 3 + Math.random() * 7; this.glitchV = 1; }
    this.glitchV = Math.max(0, this.glitchV - dt * 5);
    this.compMat.uniforms.glitch.value = this.glitchV * this.holo;
    this.compMat.uniforms.flick.value = 0.96 + 0.04 * Math.sin(t * 37) * Math.sin(t * 11.3);
    this.beam.material.uniforms.strength.value = 0.65 + 0.35 * this.holo;

    if (this.portrait) {
      const p = this.portrait, u = this.portMat.uniforms, a = p.anim;
      if (p.cut) {
        a.update(avatarCtx);
        this.moveFigure(dt, a, avatarCtx);
        u.time.value = t;
        u.blink.value = a.blink; u.open.value = a.open; u.wide.value = a.wide; u.talk.value = a.talk; u.shape.value = a.shape || 0;
        u.headOff.value.set(a.head.x, a.head.y); u.breath.value = a.breath;
        u.glitch.value = this.glitchV * Math.min(1, this.look.glow * 1.5);
        u.flick.value = this.compMat.uniforms.flick.value;
      }
    }
    if (this.portrait && !this.portrait.cut) {
      const p = this.portrait, u = this.portMat.uniforms, a = p.anim;
      a.update(avatarCtx);
      u.time.value = t;
      u.blink.value = a.blink; u.open.value = a.open; u.wide.value = a.wide; u.talk.value = a.talk; u.shape.value = a.shape || 0;
      u.headOff.value.set(a.head.x, a.head.y); u.breath.value = a.breath;
      u.glitch.value = this.glitchV * Math.min(1, this.look.glow * 1.5);
      u.flick.value = this.compMat.uniforms.flick.value;
      const g = this.portGoal || this.portView, v = this.portView, k = 1 - Math.exp(-dt * 4);
      v.x += (g.x - v.x) * k; v.y += (g.y - v.y) * k; v.h += (g.h - v.h) * k;
      u.view.value.set(v.x, v.y, v.h);
      const r = this.renderer;
      r.setRenderTarget(null);
      r.setClearColor(0x000000, 1);
      r.clear(true, true, true);
      r.render(this.portScene, this.fsCam);
      return;
    }

    // avatar animation
    const av = this.avatar;
    if (av) {
      avatarCtx.camera = this.camera;
      if (!this.dragging && !this.fp) av.userYaw *= Math.exp(-dt * 0.8);
      av.update(avatarCtx);
      for (const o of [this.pad, this.beam, this.parts, this.base]) o.position.x = 0; // pad stays; she walks on it
    }

    if (this.fp) this.updateView(dt);
    else this.followCam(dt, av);
    this.renderLayers(av);
  }

  // the picture walks left and right on its own (stand, serve, behind a counter), with steps,
  // leans into the walk and keeps its body language; the projector light goes with it
  setCanWander(on) { this.canWander = !!on; }

  moveFigure(dt, a, ctx) {
    const f = this.figure, bb = this.billboard;
    if (!f) return;
    const W = this.wander || (this.wander = { x: 0, v: 0, goal: 0, wait: 3, step: 0 });
    const P = this.pose;
    // how far she may go: less in a close-up so she never leaves the screen (the camera follows half of it)
    const cam = this.camera, hw = (this.camGoal.dist || 1.6) * Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
    const range = Math.min(!P || P.furn === 'near' ? 0.6 : P.furn === 'counter' ? 0.4 : 0, hw * 0.9);
    const can = this.canWander !== false && range > 0;
    W.wait -= dt;
    if (!can) W.goal = 0;
    else if (W.wait < 0 && !ctx.speaking && !ctx.userTalking) {
      // a new spot: far enough from here to be a real walk, sometimes back to the centre
      let g = Math.random() < 0.3 ? 0 : (Math.random() * 2 - 1) * range;
      if (Math.abs(g - W.x) < range * 0.45) g = W.x > 0 ? -range * (0.5 + Math.random() * 0.5) : range * (0.5 + Math.random() * 0.5);
      W.goal = g; W.wait = 6 + Math.random() * 9;
    } else if (ctx.speaking && Math.abs(W.goal - W.x) > 0.05 && Math.random() < dt * 0.6) W.goal = W.x + Math.sign(W.goal - W.x) * 0.05; // stops to talk
    const d = W.goal - W.x;
    const want = Math.max(-0.5, Math.min(0.5, d * 2.5));
    W.v += (want - W.v) * (1 - Math.exp(-dt * 3.5));
    if (Math.abs(d) < 0.004 && Math.abs(W.v) < 0.01) W.v = 0;
    W.x += W.v * dt;
    const speed = Math.min(1, Math.abs(W.v) / 0.3);
    W.step += dt * 5.5 * speed;
    const B = a.body || { tilt: 0, bob: 0, lean: 0 };
    const stepBob = Math.abs(Math.sin(W.step * Math.PI)) * 0.03 * speed;
    const stepRock = Math.sin(W.step * Math.PI) * 0.025 * speed;
    bb.position.x = f.x0 + W.x;
    bb.position.y = f.y0 + B.bob * 0.06 + stepBob;
    bb.position.z = B.lean;
    bb.rotation.z = B.tilt + stepRock - W.v * 0.06;
    for (const o of [this.pad, this.beam, this.parts, this.base]) if (o) o.position.x = W.x;
  }

  followCam(dt, av) {
    const t = this.time;
    // camera: smooth follow + gentle drift
    const g = this.camGoal;
    const follow = av ? av.root.position.x * 0.45 : this.billboard.visible && this.wander ? this.wander.x * 0.5 : 0;
    this.camT.x += (follow - this.camT.x) * (1 - Math.exp(-dt * 2));
    this.camT.y += (g.ty - this.camT.y) * (1 - Math.exp(-dt * 3));
    const driftX = Math.sin(t * 0.13) * 0.05, driftY = Math.sin(t * 0.17) * 0.015;
    const wantP = new THREE.Vector3(this.camT.x + driftX, g.y + driftY, g.dist);
    this.camP.lerp(wantP, 1 - Math.exp(-dt * 3));
    this.camera.position.copy(this.camP);
    this.camera.lookAt(this.camT);
    this.billboard.rotation.y = 0;
  }

  renderLayers(av) {
    // where the feet are on screen (to fade the hologram into the beam)
    const feet = new THREE.Vector3(0, 0.02, 0).project(this.camera);
    this.compMat.uniforms.feetY.value = feet.y * 0.5 + 0.5;

    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    if (av) {
      // behind a table or a counter: nothing of the character shows below its top
      const P = this.pose;
      if (P && P.clip > -50) {
        this.clipPlane = this.clipPlane || new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this.clipPlane.constant = -P.clip;
        this.avScene.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!m.clipping) { m.clipping = true; m.needsUpdate = true; } });
        r.clippingPlanes = [this.clipPlane];
      }
      r.render(this.avScene, this.camera);
      r.clippingPlanes = [];
    }
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, true);
    r.render(this.bgFS, this.fsCam);
    r.render(this.bgScene, this.camera);
    // (a multisampled target keeps its last picture when nothing is drawn into it: skip it then)
    if (av) r.render(this.compScene, this.fsCam);
  }
}
