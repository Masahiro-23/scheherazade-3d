import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 412, height: 860 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:8080/?nokey&nosw');
await page.waitForFunction(() => document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
const r = await page.evaluate(async () => {
  window.__sz.stage.render = () => {}; const a = window.__sz.audio; await a.init();
  const tap = a.ctx.createAnalyser(); tap.fftSize = 256; a.out.connect(tap); const buf = new Float32Array(256);
  const sr = 24000, n = sr * 3, x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr; x[i] = (t % 0.5) < 0.2 ? 0.3 * Math.sin(2 * Math.PI * 220 * t) : 0; }
  for (let i = 0; i < n; i += 960) a.playFloat(x.slice(i, i + 960));
  const rows = [];
  const t0 = performance.now();
  await new Promise((res) => { const loop = () => { tap.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; const v = a.visemes(); rows.push([performance.now() - t0, Math.sqrt(e / 256) > 0.05 ? 1 : 0, v.open > 0.2 ? 1 : 0]); if (performance.now() - t0 < 3200) setTimeout(loop, 5); else res(); }; loop(); });
  const on = (col) => rows.filter((r, i) => i && r[col] && !rows[i - 1][col]).map((r) => Math.round(r[0]));
  const off = (col) => rows.filter((r, i) => i && !r[col] && rows[i - 1][col]).map((r) => Math.round(r[0]));
  return { tapOn: on(1), mouthOn: on(2), tapOff: off(1), mouthOff: off(2), outLat: a.ctx.outputLatency, baseLat: a.ctx.baseLatency };
});
console.log(JSON.stringify(r));
await browser.close();
