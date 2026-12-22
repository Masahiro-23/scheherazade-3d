// The six flagship situations: data checks, then one played in the app.
// node tests/mock.mjs & npm run serve & node tests/situations.mjs [screenshot folder]
import assert from 'node:assert/strict';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { SCENES, sheetOf, isWon, scenePrompt, MISSION_COUNT } from '../src/scenarios.js';
import { SITUATIONS } from '../src/situations.js';
import { CHARACTERS, DECORS } from '../src/characters.js';
import { parseDebrief } from '../src/debrief.js';

assert.equal(SITUATIONS.length, 6);
for (const sc of SCENES) for (const [level, count] of Object.entries(MISSION_COUNT)) {
  const sh = sheetOf(sc, level), at = sc.id + ' ' + level;
  assert.equal(sh.missions.length, count, at);
  assert.equal(new Set(sh.missions.map((m) => m[0])).size, count, 'double mission ' + at);
  assert.ok(sh.keys.length && sh.words.length && sh.criteria.length === 3, at);
  assert.ok(CHARACTERS[sc.char] && DECORS.some((d) => d.id === sc.decor), at);
  assert.ok(!isWon(sh, new Set()) && isWon(sh, new Set(sh.keys)), at);
  if (sc.levels) {
    assert.ok(sc.levels[level].story && sc.levels[level].play && sh.words.every((w) => w.includes(' : ')), at);
    assert.ok(scenePrompt(sc, { level, langName: 'X' }).includes(sc.levels[level].play), at);
  }
}
assert.equal(parseDebrief('no json', 3), null);
assert.deepEqual(parseDebrief('{"strong":"a","scores":[9,1,1]}', 3).scores, []);
console.log('sheets ok');

const dir = process.argv[2] || '/tmp';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['microphone'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { if (!localStorage.getItem('sz3d')) localStorage.setItem('sz3d', JSON.stringify({ key: 'test', level: 'A1', walk: false })); });
await page.goto('http://localhost:8080/?nosw&mockws=' + encodeURIComponent('ws://localhost:8787/ws') + '&mockapi=' + encodeURIComponent('http://localhost:8787/v1beta'));
await page.waitForFunction(() => document.getElementById('loading').classList.contains('done'), null, { timeout: 120000 });
await page.click('#scenesBtn');
assert.equal(await page.locator('.sgroup').first().locator('.scard').count(), 6);
await page.screenshot({ path: dir + '/1-choix.png' });
const say = async (t) => { if (!(await page.isVisible('#typeInput'))) await page.click('#keyboardBtn'); await page.fill('#typeInput', t); await page.press('#typeInput', 'Enter'); await page.waitForTimeout(2600); };

// not won: the essential missions are missing
await page.locator('.sgroup .scard').first().click();
await page.screenshot({ path: dir + '/2-fiche.png' });
await page.click('#briefGo');
await page.waitForFunction(() => document.body.classList.contains('incall') && document.getElementById('botLine').textContent.length > 5, null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.screenshot({ path: dir + '/3-appel.png' });
await say('salam');
await say('tick 1');
await page.click('#callBtn');
await page.waitForSelector('#repDebrief h3', { timeout: 20000 });
assert.match(await page.textContent('.verdict'), /il manque 3 missions/);
await page.click('#repAgain');

// won, then the next level is offered
await page.waitForFunction(() => document.body.classList.contains('incall'), null, { timeout: 60000 });
await page.waitForTimeout(5000);
await say('bchhal hada?');
await say('tick 1 2 3 4!');
await page.waitForSelector('#report:not([hidden]) #repDebrief h3', { timeout: 30000 });
assert.match(await page.textContent('.verdict'), /réussie au niveau A1/);
assert.match(await page.textContent('#repNext'), /A2/);
await page.screenshot({ path: dir + '/4-bilan.png' });
await page.click('#closeReport');
await page.click('#scenesBtn');
await page.locator('.sgroup .scard').first().click();
assert.match(await page.textContent('#briefLevel'), /A1 ✓/);
assert.deepEqual(errors, []);
console.log('app ok');
await browser.close();
