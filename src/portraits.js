// Illustrated holograms (Hakim's own images): where the eyes and mouth are, in image pixels
// [x, y, half-width, half-height], the skin around them (for blinking / talking) and the lash colour.
export const PORTRAITS = {
  "yukito":{"eyes":[[835,369,18,11],[915,371,18,11]],"mouth":[876,438,24,8],"skin":["#f6d3af","#f6d4ae"],"mskin":"#f8d6b2","lash":"#19160f"},
  "louis":{"eyes":[[833,332,17,11],[921,332,17,11]],"mouth":[876,396,20,8],"skin":["#bbdbea","#c4e2f0"],"mskin":"#c2e2ef","lash":"#4f738c"},
  "karim":{"eyes":[[867,335,16,9],[932,338,16,9]],"mouth":[895,401,17,7],"skin":["#db9f6a","#dba979"],"mskin":"#d59866","lash":"#503627"},
  "hedi":{"eyes":[[823,352,17,12],[908,352,17,12]],"mouth":[870,421,30,14],"skin":["#ddbb9b","#ddb796"],"mskin":"#deba9b","om":1,"lash":"#886459"},
  "javier":{"eyes":[[813,363,16,10],[878,351,16,10]],"mouth":[859,420,32,10],"om":1,"skin":["#eac6a3","#e6bd96"],"mskin":"#e7c19e","lash":"#2c343c"},
  "amira":{"eyes":[[806,376,19,14],[893,366,19,14]],"mouth":[856,433,18,7],"skin":["#df956b","#e0976a"],"mskin":"#e1a371","lash":"#1d1009"},
  "camille":{"eyes":[[855,449,20,15],[935,452,20,15]],"mouth":[892,510,20,8],"skin":["#f8dec9","#f6dcc6"],"mskin":"#f8dec9","lash":"#2d2e2d"},
  "oliver":{"eyes":[[827,368,18,12],[902,358,18,12]],"mouth":[871,433,25,9],"skin":["#f7d3b8","#f7d5b9"],"mskin":"#f9d8bd","lash":"#6a5b51"},
  "charlotte":{"eyes":[[836,368,20,16],[918,366,20,16]],"mouth":[873,437,21,12],"skin":["#fbe1d2","#f9e3d0"],"mskin":"#fbe0cf","om":1,"lash":"#413027"},
  "lukas":{"eyes":[[868,374,18,11],[938,376,18,11]],"mouth":[895,446,26,13],"skin":["#f5d4ba","#f6ddc7"],"mskin":"#f5d8c0","om":1,"lash":"#2d3132"},
  "greta":{"eyes":[[831,382,19,15],[913,382,19,15]],"mouth":[871,447,23,12],"skin":["#f8d6c6","#f9d0c0"],"mskin":"#fbe1d3","om":1,"lash":"#412923"},
  "ons":{"eyes":[[804,497,32,29],[943,497,32,29]],"mouth":[872,588,44,19],"skin":["#ecac8f","#ebae8f"],"mskin":"#eabd9b","lash":"#2e1b14","om":1},
  "ilyas":{"eyes":[[787,543,33,32],[933,533,33,32]],"mouth":[865,644,56,27],"skin":["#e09c75","#e0a179"],"mskin":"#deaa81","lash":"#271810","om":1},
  "salma":{"eyes":[[807,489,32,27],[943,489,32,27]],"mouth":[876,580,48,21],"skin":["#df9e7a","#dea07c"],"mskin":"#dfac84","lash":"#20140d","om":1},
  "idir":{"eyes":[[802,534,39,33],[955,529,39,33]],"mouth":[880,642,56,23],"skin":["#e2a67f","#e2a37c"],"mskin":"#e1b28d","lash":"#1f140f","om":1},
  "thiziri":{"eyes":[[807,472,33,28],[941,472,33,28]],"mouth":[876,571,47,20],"skin":["#e09c79","#e09f7b"],"mskin":"#e0ab84","lash":"#27150b","om":1},
  "xiaolong":{"eyes":[[795,554,36,33],[953,549,36,33]],"mouth":[878,657,61,26],"skin":["#f2c09c","#f2c4a2"],"mskin":"#f1d2b8","lash":"#231b19","om":1},
  "lanlan":{"eyes":[[817,494,28,27],[948,504,28,27]],"mouth":[872,590,37,21],"skin":["#f8ceb1","#f8c7ad"],"mskin":"#fadbc0","lash":"#281712","om":1},
  "youssef":{"eyes":[[812,557,34,33],[968,553,34,33]],"mouth":[894,667,53,24],"skin":["#eaa981","#eab38b"],"mskin":"#ebba94","lash":"#25130d","om":1},
  "sakura":{"eyes":[[815,386,20,13],[899,384,24,13]],"mouth":[862,451,19,8],"skin":["#faddce","#f9dec9"],"mskin":"#fbecdb","lash":"#292629"},
  "hedi2":{"eyes":[[902,328,19,13],[983,341,16,13]],"mouth":[928,410,31,23],"om":1,"skin":["#dead85","#e0bd9e"],"mskin":"#dfae88","lash":"#16110d"},
  "louis2":{"eyes":[[826,406,19,14],[914,405,17,13]],"mouth":[870,470,27,7],"skin":["#f5d6be","#f5d2b8"],"mskin":"#f5d1b6","lash":"#3d3029"},
  "yukito2":{"eyes":[[842,401,20,12],[925,405,17,10]],"mouth":[880,470,23,7],"skin":["#f8d5ad","#f9d8b3"],"mskin":"#f9d5ae","lash":"#14120a"},
  "sakura2":{"eyes":[[818,414,18,14],[899,413,24,15]],"mouth":[865,478,18,7],"skin":["#f9dcc6","#fbd7bc"],"mskin":"#fbdec6","lash":"#2a2226"},
  "javier2":{"eyes":[[816,335,19,13],[886,319,17,10]],"mouth":[867,391,31,10],"om":1,"skin":["#e9ba91","#e3ae81"],"mskin":"#e4b084","lash":"#211914"},
  "lucia":{"eyes":[[870,398,17,13],[948,414,15,13]],"mouth":[902,469,20,9],"skin":["#e49e76","#e7bfa4"],"mskin":"#e3ad86","lash":"#1b0c05"},
  "karim2":{"eyes":[[863,325,20,9],[935,329,15,8]],"mouth":[892,393,25,7],"skin":["#c88a64","#c99374"],"mskin":"#c28965","lash":"#1b0f09"},
  "salim":{"eyes":[[817,368,19,13],[916,363,18,13]],"mouth":[871,444,29,7],"skin":["#cc9670","#ce9670"],"mskin":"#cc9670","lash":"#2b1713"}};
// Cut-out version (transparent background) for the other scenery: crop [x, y, w, h], top of head and feet rows.
export const CUTOUTS = {
  "yukito":{"crop":[519,173,713,1795],"top":185,"feet":1956},
  "louis":{"crop":[487,168,777,1709],"top":180,"feet":1865},
  "karim":{"crop":[503,166,768,1749],"top":178,"feet":1903},
  "hedi":{"crop":[570,174,626,1797],"top":186,"feet":1959},
  "javier":{"crop":[623,186,587,1797],"top":198,"feet":1971},
  "amira":{"crop":[539,187,708,1819],"top":199,"feet":1994},
  "camille":{"crop":[504,162,644,1810],"top":174,"feet":1960},
  "oliver":{"crop":[509,184,673,1809],"top":196,"feet":1981},
  "charlotte":{"crop":[543,177,702,1803],"top":189,"feet":1968},
  "lukas":{"crop":[573,190,680,1762],"top":202,"feet":1940},
  "greta":{"crop":[576,212,605,1764],"top":224,"feet":1964},
  "ons":{"crop":[433,224,886,1652],"top":236,"feet":1864},
  "ilyas":{"crop":[293,169,1155,1723],"top":181,"feet":1880},
  "salma":{"crop":[367,223,1019,1710],"top":235,"feet":1921},
  "idir":{"crop":[391,183,975,1775],"top":195,"feet":1946},
  "thiziri":{"crop":[383,192,985,1725],"top":204,"feet":1905},
  "xiaolong":{"crop":[377,187,1022,1678],"top":199,"feet":1853},
  "lanlan":{"crop":[327,229,1098,1654],"top":241,"feet":1871},
  "youssef":{"crop":[466,197,904,1672],"top":209,"feet":1857},
  "sakura":{"crop":[622,169,532,1819],"top":181,"feet":1976},
  "hedi2":{"crop":[510,141,629,1883],"top":153,"feet":2012},
  "louis2":{"crop":[620,236,545,1751],"top":248,"feet":1975},
  "yukito2":{"crop":[521,208,680,1783],"top":220,"feet":1979},
  "sakura2":{"crop":[640,210,508,1745],"top":222,"feet":1943},
  "javier2":{"crop":[628,150,604,1860],"top":162,"feet":1998},
  "lucia":{"crop":[503,183,805,1808],"top":195,"feet":1979},
  "karim2":{"crop":[482,147,712,1836],"top":159,"feet":1971},
  "salim":{"crop":[559,158,640,1932],"top":170,"feet":2078}};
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
