// Illustrated holograms (Hakim's own images): where the eyes and mouth are, in image pixels
// [x, y, half-width, half-height], the skin around them (for blinking / talking) and the lash colour.
export const PORTRAITS = {
  "yukito":{"eyes":[[828,345,17,11],[918,345,17,11]],"mouth":[877,412,24,8],"skin":["#c0e3f4","#c0e3f4"],"mskin":"#c5e5f5","lash":"#456882"},
  "louis":{"eyes":[[833,332,17,11],[921,332,17,11]],"mouth":[876,396,20,8],"skin":["#bbdbea","#c4e2f0"],"mskin":"#c2e2ef","lash":"#4f738c"},
  "karim":{"eyes":[[867,335,16,9],[932,338,16,9]],"mouth":[895,401,17,7],"skin":["#db9f6a","#dba979"],"mskin":"#d59866","lash":"#503627"},
  "hedi":{"eyes":[[823,352,17,12],[908,352,17,12]],"mouth":[870,421,30,14],"skin":["#ddbb9b","#ddb796"],"mskin":"#deba9b","lash":"#886459"},
  "javier":{"eyes":[[813,363,16,10],[878,351,16,10]],"mouth":[875,419,32,11],"skin":["#eac6a3","#e6bd96"],"mskin":"#e7c19e","lash":"#2c343c"},
  "amira":{"eyes":[[806,376,19,14],[893,366,19,14]],"mouth":[856,433,18,7],"skin":["#df956b","#e0976a"],"mskin":"#e1a371","lash":"#1d1009"},
  "camille":{"eyes":[[855,449,20,15],[935,452,20,15]],"mouth":[892,510,20,8],"skin":["#f8dec9","#f6dcc6"],"mskin":"#f8dec9","lash":"#2d2e2d"},
  "oliver":{"eyes":[[827,368,18,12],[902,358,18,12]],"mouth":[871,433,25,9],"skin":["#f7d3b8","#f7d5b9"],"mskin":"#f9d8bd","lash":"#6a5b51"},
  "charlotte":{"eyes":[[836,368,20,16],[918,366,20,16]],"mouth":[873,437,21,12],"skin":["#fbe1d2","#f9e3d0"],"mskin":"#fbe0cf","lash":"#413027"},
  "lukas":{"eyes":[[868,374,18,11],[938,376,18,11]],"mouth":[895,446,26,13],"skin":["#f5d4ba","#f6ddc7"],"mskin":"#f5d8c0","lash":"#2d3132"},
  "greta":{"eyes":[[831,382,19,15],[913,382,19,15]],"mouth":[871,447,23,12],"skin":["#f8d6c6","#f9d0c0"],"mskin":"#fbe1d3","lash":"#412923"}};
// Cut-out version (transparent background) for the other scenery: crop [x, y, w, h], top of head and feet rows.
export const CUTOUTS = {"yukito":{"crop":[523,156,714,1766],"top":168,"feet":1910},
  "louis":{"crop":[487,168,777,1709],"top":180,"feet":1865},
  "karim":{"crop":[503,166,768,1749],"top":178,"feet":1903},
  "hedi":{"crop":[570,174,626,1797],"top":186,"feet":1959},
  "javier":{"crop":[623,186,587,1797],"top":198,"feet":1971},
  "amira":{"crop":[539,187,708,1819],"top":199,"feet":1994},
  "camille":{"crop":[504,162,644,1810],"top":174,"feet":1960},
  "oliver":{"crop":[509,184,673,1809],"top":196,"feet":1981},
  "charlotte":{"crop":[543,177,702,1803],"top":189,"feet":1968},
  "lukas":{"crop":[573,190,680,1762],"top":202,"feet":1940},
  "greta":{"crop":[576,212,605,1764],"top":224,"feet":1964}};
export const PORTRAIT_SIZE = [1752, 2336];

// Life for a still picture: blinking, lip-sync, breathing, small head moves.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));

export class PortraitAnim {
  constructor(data) {
    this.d = data;
    this.t = Math.random() * 10;
    this.blinkT = 1.5;
    this.blinkStart = -9;
    this.open = 0; this.wide = 0; this.talk = 0;
    this.head = { x: 0, y: 0 };
    this.nod = 0; this.nodV = 0;
    this.hello = 0;
    const [l, r] = data.eyes;
    this.headC = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 + (data.mouth[1] - l[1]) * 0.35];
    this.headR = Math.abs(r[0] - l[0]) * 1.9;
  }

  greet() { this.hello = 1; }

  update(ctx) {
    const dt = ctx.dt;
    this.t += dt;
    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blinkStart = this.t; this.blinkT = Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 4; }
    const bt = this.t - this.blinkStart;
    this.blink = bt < 0.06 ? bt / 0.06 : bt < 0.18 ? 1 - (bt - 0.06) / 0.12 : 0;
    // mouth from the sound you hear
    const v = ctx.visemes || {};
    const o = clamp(Math.max(v.aa || 0, (v.oh || 0) * 0.85, (v.ou || 0) * 0.55, (v.ih || 0) * 0.55, (v.ee || 0) * 0.5), 0, 1);
    const w = clamp((v.ee || 0) + (v.ih || 0) * 0.6 - (v.ou || 0) * 0.8 - (v.oh || 0) * 0.4, -1, 1);
    this.open = damp(this.open, o, o > this.open ? 40 : 26, dt);
    this.wide = damp(this.wide, w, 20, dt);
    this.talk = damp(this.talk, ctx.speaking ? 1 : 0, ctx.speaking ? 14 : 3, dt);
    // head: idle sway, nods while listening, livelier while talking, hello tilt
    const sp = ctx.speaking ? 1 : 0;
    if (ctx.userTalking && Math.random() < dt * 0.5) this.nodV += 6;
    this.nodV += (-this.nod * 60 - this.nodV * 9) * dt;
    this.nod += this.nodV * dt;
    this.hello = Math.max(0, this.hello - dt * 0.7);
    const hx = Math.sin(this.t * 0.6) * 1.2 + Math.sin(this.t * 2.3) * 0.8 * sp + Math.sin(this.hello * 9) * 3 * this.hello;
    const hy = Math.sin(this.t * 0.45 + 1) * 0.8 + this.nod * 3 + Math.abs(Math.sin(this.t * 4.1)) * 1.2 * sp * this.open;
    this.head.x = damp(this.head.x, hx, 6, dt);
    this.head.y = damp(this.head.y, hy, 6, dt);
    this.breath = Math.sin(this.t * (ctx.speaking ? 1.9 : 1.4)) * 0.5 + 0.5;
  }
}
