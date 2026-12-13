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
  "salim":{"eyes":[[817,368,19,13],[916,363,18,13]],"mouth":[871,444,29,7],"skin":["#cc9670","#ce9670"],"mskin":"#cc9670","lash":"#2b1713"},
  "scheherazade":{"eyes":[[831,388,22,13],[920,388,22,13]],"mouth":[876,457,25,7],"skin":["#eabf9f","#eabfa0"],"mskin":"#cf9980","lash":"#1c130f"},
  "samir":{"eyes":[[834,353,19,11],[917,353,19,11]],"mouth":[881,426,35,6],"skin":["#ce9972","#cf9973"],"mskin":"#cb9673","lash":"#1b0e07"},
  "zineb":{"eyes":[[818,359,20,12],[901,350,21,13]],"mouth":[867,418,21,7],"skin":["#d19a79","#d49470"],"mskin":"#ce916c","lash":"#1b150f"},
  "rachid":{"eyes":[[837,341,16,10],[914,341,16,10]],"mouth":[876,414,32,6],"skin":["#ddaa83","#deaa85"],"mskin":"#ce8f71","lash":"#1a0f07"},
  "rachid2":{"eyes":[[830,322,18,11],[910,321,18,11]],"mouth":[870,393,28,6],"skin":["#cf9c74","#cd976f"],"mskin":"#bd8260","lash":"#1b0f08"},
  "lynda":{"eyes":[[834,384,20,12],[920,384,20,12]],"mouth":[877,458,27,6],"skin":["#dfa781","#dfa782"],"mskin":"#c88a6e","lash":"#1e0e08"},
  "lynda2":{"eyes":[[831,352,20,12],[923,352,20,12]],"mouth":[877,417,24,6],"skin":["#d9a47c","#d8a17b"],"mskin":"#bf8866","lash":"#1e1711"},
  "wei":{"eyes":[[832,374,21,13],[922,374,21,13]],"mouth":[877,460,26,5],"skin":["#ebc39f","#ebc3a0"],"mskin":"#eec5a4","lash":"#130a05"},
  "wei2":{"eyes":[[823,352,21,13],[914,349,21,13]],"mouth":[872,424,26,6],"skin":["#f1ceae","#f1cdab"],"mskin":"#ce9f85","lash":"#15100d"},
  "mei":{"eyes":[[822,364,23,14],[923,364,23,14]],"mouth":[876,444,28,7],"skin":["#f2c2a2","#f2c5a8"],"mskin":"#dd9981","lash":"#190c09"},
  "lea":{"eyes":[[804,480,33,23],[940,480,33,23]],"mouth":[874,571,30,7],"skin":["#f6ccb5","#f6d0b8"],"mskin":"#f7dcc8","lash":"#2f1d19"},
  "lily":{"eyes":[[808,534,32,22],[944,534,32,22]],"mouth":[874,618,35,6],"skin":["#f7ccb7","#f7ceb9"],"mskin":"#f7dbc9","lash":"#412c24"},
  "harry":{"eyes":[[807,464,29,20],[944,464,29,20]],"mouth":[876,554,42,7],"skin":["#f2bfa1","#f3c2a5"],"mskin":"#e6b9a0","lash":"#27170f"},
  "hugo":{"eyes":[[808,513,32,21],[940,513,32,21]],"mouth":[876,600,39,6],"skin":["#f5c7a6","#f5c9a9"],"mskin":"#f5d1b6","lash":"#2f1d15"},
  "haruto":{"eyes":[[811,486,32,21],[942,486,32,20]],"mouth":[878,574,35,6],"skin":["#f5cead","#f4cead"],"mskin":"#e9c0a8","lash":"#1d1815"},
  "mia":{"eyes":[[810,479,30,21],[941,479,30,21]],"mouth":[876,563,31,6],"skin":["#f7ceb5","#f7cfb6"],"mskin":"#eac4af","lash":"#3d2a20"},
  "felix":{"eyes":[[804,477,32,23],[943,477,32,23]],"mouth":[876,566,41,7],"skin":["#f4c5a8","#f3c6a9"],"mskin":"#f7d7be","lash":"#352215"},
  "hina":{"eyes":[[806,477,30,22],[938,477,30,22]],"mouth":[876,559,30,6],"skin":["#f8cfb4","#f8d4bb"],"mskin":"#fad9c0","lash":"#221310"},
  "carmen":{"eyes":[[808,491,31,22],[936,491,31,22]],"mouth":[871,584,39,7],"skin":["#eab08c","#eab38f"],"mskin":"#e6aa89","lash":"#241510"},
  "moussa":{"eyes":[[831,352,19,11],[919,352,19,11]],"mouth":[877,428,28,6],"skin":["#93634c","#93634d"],"mskin":"#94624f","lash":"#110502"},
  "aminata":{"eyes":[[828,344,21,13],[923,344,21,13]],"mouth":[876,423,35,7],"skin":["#a36a4d","#a2684c"],"mskin":"#95503d","lash":"#0b0501"},
  "malik":{"eyes":[[802,474,34,23],[948,474,34,23]],"mouth":[878,566,53,8],"skin":["#9b6449","#9a6448"],"mskin":"#a87055","lash":"#0d0705"},
  "mei2":{"eyes":[[858,397,20,12],[939,403,20,12]],"mouth":[897,463,17,4],"skin":["#f4d6c1","#f3d8c3"],"mskin":"#f5decb","lash":"#221510"},
  "aya":{"eyes":[[802,542,36,25],[947,542,36,25]],"mouth":[878,636,47,7],"skin":["#aa644b","#a8654a"],"mskin":"#b87054","lash":"#180c08"},
  "moka":{"eyes":[[793,436,35,26],[951,436,35,26]],"mouth":[872,539,59,9],"skin":["#f7ecd9","#f5e5cd"],"mskin":"#f8ecd7","lash":"#281509"},
  "kitsu":{"eyes":[[811,417,29,17],[940,420,29,17]],"mouth":[876,520,56,9],"skin":["#f3ebd9","#f5ead9"],"mskin":"#efe3cd","lash":"#1d0d08"},
  "garou":{"eyes":[[819,370,24,14],[934,370,24,14]],"mouth":[876,497,66,9],"skin":["#e4e0d5","#e1dcd1"],"mskin":"#aaa8a3","lash":"#0f0a04"},
  "pompon":{"eyes":[[783,687,37,30],[970,687,37,30]],"mouth":[878,808,45,12],"skin":["#d4a76d","#d1a166"],"mskin":"#f2e1c2","lash":"#160e06"},
  "sultan":{"eyes":[[813,374,22,13],[934,374,22,13]],"mouth":[879,508,55,7],"skin":["#cb985b","#c59155"],"mskin":"#ecdbb8","lash":"#1a0e02"},
  "bambou":{"eyes":[[797,439,21,16],[949,439,21,16]],"mouth":[876,557,89,8],"skin":["#ede9dc","#ede9dc"],"mskin":"#ece8dc","lash":"#080805"},
  "marine":{"eyes":[[796,473,41,35],[950,473,41,35]],"mouth":[876,555,30,6],"skin":["#fbe7d6","#fce8d9"],"mskin":"#fae6d5","lash":"#2c2a2a"},
  "flamme":{"eyes":[[789,584,41,40],[956,584,41,40]],"mouth":[876,682,39,5],"skin":["#fbd6b9","#fbd9bb"],"mskin":"#f9d6b9","lash":"#33120b"},
  "brise":{"eyes":[[807,487,40,34],[951,487,40,34]],"mouth":[879,567,29,6],"skin":["#fce9da","#fce9d9"],"mskin":"#fdeadb","lash":"#2f2525"},
  "nyx":{"eyes":[[802,519,41,38],[945,519,41,38]],"mouth":[876,603,29,5],"skin":["#fbe6d8","#fbe6d8"],"mskin":"#fae4d7","lash":"#1d1217"},
  "aurore":{"eyes":[[795,502,44,39],[958,502,44,39]],"mouth":[875,587,30,5],"skin":["#fce9d5","#fdead5"],"mskin":"#fce9d4","lash":"#482919"},
  "givre":{"eyes":[[795,528,42,38],[948,528,42,38]],"mouth":[876,614,29,5],"skin":["#fdebdc","#fdeadc"],"mskin":"#fbe5d9","lash":"#242933"}};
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
  "salim":{"crop":[559,158,640,1932],"top":170,"feet":2078},
  "scheherazade":{"crop":[517,189,700,1868],"top":201,"feet":2045},
  "samir":{"crop":[538,180,675,1916],"top":192,"feet":2084},
  "zineb":{"crop":[495,188,803,1772],"top":200,"feet":1948},
  "rachid":{"crop":[457,185,843,1901],"top":197,"feet":2074},
  "rachid2":{"crop":[443,139,949,1858],"top":151,"feet":1985},
  "lynda":{"crop":[455,214,721,1866],"top":226,"feet":2068},
  "lynda2":{"crop":[449,171,854,1810],"top":183,"feet":1969},
  "wei":{"crop":[533,177,686,1965],"top":189,"feet":2130},
  "wei2":{"crop":[494,126,832,1951],"top":138,"feet":2065},
  "mei":{"crop":[585,158,582,1947],"top":170,"feet":2093},
  "lea":{"crop":[511,184,730,1912],"top":196,"feet":2084},
  "lily":{"crop":[497,240,758,1832],"top":252,"feet":2060},
  "harry":{"crop":[534,206,684,1887],"top":218,"feet":2081},
  "hugo":{"crop":[587,222,576,1872],"top":234,"feet":2082},
  "haruto":{"crop":[449,196,829,1852],"top":208,"feet":2036},
  "mia":{"crop":[562,237,632,1805],"top":249,"feet":2030},
  "felix":{"crop":[572,177,608,1920],"top":189,"feet":2085},
  "hina":{"crop":[497,222,758,1824],"top":234,"feet":2034},
  "carmen":{"crop":[477,210,799,1814],"top":222,"feet":2012},
  "moussa":{"crop":[497,190,760,1907],"top":202,"feet":2085},
  "aminata":{"crop":[394,154,828,1956],"top":166,"feet":2098},
  "malik":{"crop":[542,184,666,1913],"top":196,"feet":2085},
  "mei2":{"crop":[359,158,984,1812],"top":170,"feet":1958},
  "aya":{"crop":[478,181,795,1907],"top":193,"feet":2076},
  "moka":{"crop":[526,171,967,1952],"top":183,"feet":2111},
  "kitsu":{"crop":[302,140,1137,1955],"top":152,"feet":2083},
  "garou":{"crop":[478,153,828,1991],"top":165,"feet":2132},
  "pompon":{"crop":[500,114,752,2005],"top":126,"feet":2107},
  "sultan":{"crop":[427,135,862,1981],"top":147,"feet":2104},
  "bambou":{"crop":[264,203,1235,1804],"top":215,"feet":1995},
  "marine":{"crop":[237,174,1266,1939],"top":186,"feet":2101},
  "flamme":{"crop":[409,230,959,1866],"top":242,"feet":2084},
  "brise":{"crop":[143,199,1401,1898],"top":211,"feet":2085},
  "nyx":{"crop":[437,215,872,1843],"top":227,"feet":2046},
  "aurore":{"crop":[325,180,1101,1932],"top":192,"feet":2100},
  "givre":{"crop":[309,224,1134,1884],"top":236,"feet":2096}};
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
    const o = clamp(v.open || Math.max(v.aa || 0, v.oh || 0, v.ou || 0, v.ih || 0, v.ee || 0), 0, 1);
    const w = clamp((v.ee || 0) + (v.ih || 0) * 0.6 - (v.ou || 0) * 0.8 - (v.oh || 0) * 0.4, -1, 1);
    this.open = damp(this.open, o, o > this.open ? 40 : 26, dt);
    this.wide = damp(this.wide, w, 20, dt);
    this.talk = damp(this.talk, ctx.speaking ? 1 : 0, ctx.speaking ? 14 : 3, dt);
    // Kuchi-paku, like in anime: a few clean mouth shapes, each held a short while (no flicker)
    // 0 closed (the picture itself) · 1 slightly open · 2 open "A/E" · 3 round "O/U" · 4 wide "I"
    let want = 0;
    if (ctx.speaking && o > 0.12) {
      const sum = (v.aa || 0) + (v.ih || 0) + (v.ou || 0) + (v.ee || 0) + (v.oh || 0) + 1e-6;
      const a = (v.aa || 0) / sum, round = ((v.ou || 0) + (v.oh || 0)) / sum, flat = ((v.ee || 0) + (v.ih || 0) * 0.9) / sum;
      if (o < 0.3) want = round > 0.5 ? 3 : 1;
      else if (round > 0.45 && round >= a) want = 3;
      else if (flat > 0.5 && a < 0.35) want = 4;
      else want = o < 0.45 && a < 0.4 ? 1 : 2;
    }
    this.shapeHold = (this.shapeHold || 0) - dt;
    // lips close at once for m, b, p and between words (only a very short hold), other shapes hold ~80 ms
    const closing = want === 0 && this.shape !== 0 && this.shapeHold < 0.04;
    if (want !== this.shape && (this.shapeHold <= 0 || closing)) { this.shape = want; this.shapeHold = want === 0 ? 0.05 : 0.08; }
    if (this.shape === undefined) this.shape = 0;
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
    this.bodyUpdate(ctx, o, dt);
  }

  // body language for the whole picture: weight shifts, beats on stressed syllables,
  // leaning in to listen, a little bounce on a lively sentence (the stage applies it to the cut-out)
  bodyUpdate(ctx, o, dt) {
    const B = this.body || (this.body = { tilt: 0, tiltV: 0, bob: 0, bobV: 0, lean: 0, env: 0, lastBeat: 0, side: 1, shiftT: 3, shift: 0, talkT: 0 });
    const sp = !!ctx.speaking;
    B.talkT = sp ? B.talkT + dt : 0;
    // a beat: the voice gets clearly louder than its recent level (a stressed word)
    B.env += (o - B.env) * (1 - Math.exp(-dt * 3));
    if (sp && o > 0.35 && o > B.env + 0.22 && this.t - B.lastBeat > 0.45) {
      B.lastBeat = this.t;
      const big = Math.random() < 0.3;
      B.tiltV += B.side * (big ? 0.11 : 0.06); B.side = Math.random() < 0.7 ? -B.side : B.side;
      B.bobV += big ? 0.22 : 0.12;
      this.nodV += big ? 9 : 5; // the head goes with it
    }
    // punctuation in what she says: a question tilts the head and leans in, an exclamation bounces
    const tail = ctx.botTextTail || '';
    if (tail !== B.tail) {
      const ch = tail.trim().slice(-1);
      if ((ch === '?' || ch === '？' || ch === '؟') && B.lastP !== tail.length) { this.hello = Math.max(this.hello, 0.45); B.ask = 1.6; B.lastP = tail.length; }
      if (ch === '!' && B.lastP !== tail.length) { B.bobV += 0.35; B.tiltV += B.side * 0.08; B.lastP = tail.length; }
      B.tail = tail;
    }
    B.ask = Math.max(0, (B.ask || 0) - dt);
    // start of a sentence: a small breath-in lift
    if (sp && B.talkT > 0 && B.talkT < dt * 1.5) B.bobV += 0.18;
    // weight shift from one leg to the other every few seconds
    B.shiftT -= dt;
    if (B.shiftT < 0) { B.shiftT = (sp ? 2.5 : 4) + Math.random() * 5; B.shift = (Math.random() * 2 - 1) * 0.022; }
    const sway = Math.sin(this.t * 0.7) * 0.006 + (sp ? Math.sin(this.t * 1.9) * 0.008 : 0);
    // springs
    B.tiltV += ((B.shift + sway) - B.tilt) * 30 * dt - B.tiltV * 7 * dt;
    B.tilt += B.tiltV * dt;
    B.bobV += -B.bob * 90 * dt - B.bobV * 11 * dt;
    B.bob += B.bobV * dt;
    // lean in while you talk to her, back a bit while she talks
    const leanGoal = ctx.userTalking || B.ask > 0 ? 0.07 : sp ? -0.01 : 0;
    B.lean += (leanGoal - B.lean) * (1 - Math.exp(-dt * 2.5));
  }
}
