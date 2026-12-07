#!/usr/bin/env node
// Opens the page in Google Chrome with "Touch things" on (the owner's ASMR experiment, js/feel.js)
// and checks what a hand does: a press that stays put on a thing touches it (its own close-up
// recording is heard, louder as the hand moves, from the side the hand is on, while the music
// steps right back), letting go brings the music back and wakes the thing, a thing that cannot be
// touched still plays notes, the guide touches a thing by itself, and without the option nothing
// of this happens.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/touch-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), the touch recordings (node tools/prepare-touch.mjs), Google
// Chrome, and Playwright installed in this folder (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');
const { TOUCH, FEEL, MATERIALS } = await import('../js/feel.js');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 6;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function open(query, { look = 'free', level = 'low' } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(`${base}?q=sd&arrive=${ARRIVE}&gap=5&tutorial=0&min=3${query}`);
  await page.locator('.card').nth(0).click();
  await page.evaluate(() => { document.getElementById('more').open = true; });
  await page.locator(`input[name="level"][value="${level}"]`).check({ force: true });
  await page.locator(`input[name="look"][value="${look}"]`).check({ force: true });
  await page.waitForFunction(() => window.videoRoom.ready(), null, { timeout: 90000 });
  return { page, errors };
}
const sessionTime = (page) => page.evaluate(() => window.videoRoom.music.sessionTime());
async function waitUntil(page, seconds) {
  while ((await sessionTime(page)) < seconds) await page.waitForTimeout(100);
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const turnTo = (page, id) => page.evaluate((id) => {
  const d = window.videoRoom.state.session.things.find((t) => t.id === id).dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z);
  lc.pitchObject.rotation.x = Math.asin(d.y);
}, id);
const screenOf = (page, id) => page.evaluate((id) => {
  const THREE = window.AFRAME.THREE;
  const scene = document.querySelector('a-scene');
  const th = window.videoRoom.state.session.things.find((t) => t.id === id);
  const eye = new THREE.Vector3();
  scene.camera.getWorldPosition(eye);
  const v = new THREE.Vector3(th.dir.x, th.dir.y, th.dir.z).multiplyScalar(50).add(eye).project(scene.camera);
  const rect = scene.canvas.getBoundingClientRect();
  return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
}, id);
// What is going on, read from the page. The touch's loudness is measured on its own bus.
const now = (page) => page.evaluate(() => {
  const { state, music } = window.videoRoom;
  const s = state.session;
  if (!window.touchMeter) {
    window.touchMeter = music.ctx.createAnalyser();
    window.touchMeter.fftSize = 2048;
    music.touchBus.connect(window.touchMeter);
  }
  const buf = new Float32Array(window.touchMeter.fftSize);
  window.touchMeter.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const x of buf) sum += x * x;
  const lc = document.getElementById('camera').components['look-controls'];
  return {
    t: music.sessionTime(),
    feel: s.feel ? { thing: s.feel.th.id, material: s.feel.material, by: s.feel.by } : null,
    gain: music.touch ? music.touch.gain.gain.value : null,
    pan: music.touch?.pan.pan ? music.touch.pan.pan.value : null,
    tone: music.touch ? music.touch.tone.frequency.value : null,
    rms: Math.sqrt(sum / buf.length),
    hush: music.hush.gain.value,
    place: music.placeHush.gain.value,
    states: Object.fromEntries(s.things.map((th) => [th.id, th.state])),
    felt: s.felt,
    plays: s.actions.filter((a) => a[2] === 'play').length,
    yaw: lc.yawObject.rotation.y,
  };
});

// ---------- the option, and a hand ----------
{
  const { page, errors } = await open('&feel=1');
  const offered = await page.evaluate(() => ({
    row: !document.getElementById('feelRow').hidden,
    on: document.getElementById('feel').checked,
    note: document.getElementById('feelNote').hidden ? '' : document.getElementById('feelNote').textContent,
  }));
  check(offered.row && offered.on, 'the option is offered where the recordings are prepared, and ?feel=1 switches it on');
  check(/freetousesounds\.com.*CC BY-SA 3\.0/.test(offered.note), `the recordings' makers are credited as their licences ask (“${offered.note}”)`);
  const needed = [...new Set(Object.values(FEEL.beach))];
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  check(true, `the beach's recordings are loaded (${needed.join(', ')})`);
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);

  // The sea: water, which is heard softly as soon as it is held.
  await turnTo(page, 'sea');
  await page.waitForTimeout(600);
  const sea = await screenOf(page, 'sea');
  const before = await now(page);
  await page.mouse.move(sea.x, sea.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(1500);
  const held = await now(page);
  check(held.feel?.material === 'water' && held.feel.by === 'hand', `a press that stays put on the sea touches it (${JSON.stringify(held.feel)})`);
  check(held.gain > 0.2 && held.gain < 0.5 && held.rms > 0.002, `water is heard softly even under a still hand (gain ${held.gain?.toFixed(2)}, sounding at ${held.rms.toFixed(4)})`);
  check(held.hush < TOUCH.music + 0.08 && held.place < TOUCH.place + 0.06 && before.hush > 0.95, `the music steps right back, and the place a little (music ${before.hush.toFixed(2)} → ${held.hush.toFixed(2)}, place → ${held.place.toFixed(2)})`);
  check(held.plays === 0 && held.states.sea !== 'singing', `no notes are played and the sea does not sing meanwhile (${held.states.sea})`);

  // Stroking: to and fro across it.
  let loudest = held;
  for (let k = 0; k < 6; k++) {
    await page.mouse.move(sea.x + (k % 2 ? -110 : 110), sea.y + 10, { steps: 9 });
    const x = await now(page);
    if (x.gain > loudest.gain) loudest = x;
  }
  check(loudest.gain > 0.75 && loudest.rms > held.rms * 1.5, `stroking makes it louder, with the hand's speed (gain ${held.gain.toFixed(2)} → ${loudest.gain.toFixed(2)}, sounding at ${loudest.rms.toFixed(4)})`);
  check(loudest.tone > 8000, `and brighter (${Math.round(loudest.tone)} Hz)`);
  // Where the hand is on it: to the left, then to the right (the sound takes a moment to follow).
  await page.mouse.move(sea.x - 130, sea.y, { steps: 6 });
  await page.waitForTimeout(450);
  const left = (await now(page)).pan;
  await page.mouse.move(sea.x + 130, sea.y, { steps: 6 });
  await page.waitForTimeout(450);
  const right = (await now(page)).pan;
  check(left < -0.08 && right > 0.08 && Math.abs(left) <= TOUCH.pan && right <= TOUCH.pan, `the sound follows the hand from side to side, never hard over (${left.toFixed(2)} on the left, ${right.toFixed(2)} on the right)`);
  check(Math.abs(loudest.yaw - before.yaw) < 0.002, 'the view holds still under the hand');
  await shot(page, 'touch-stroking');
  await page.mouse.move(sea.x, sea.y, { steps: 4 });
  await page.waitForTimeout(900);
  const rested = await now(page);
  check(rested.gain < 0.45, `and settles when the hand rests (gain ${rested.gain.toFixed(2)})`);

  await page.mouse.up();
  const releasedAt = await sessionTime(page);
  await page.waitForTimeout(3500);
  const after = await now(page);
  check(after.feel === null && after.gain === null && after.rms < 0.001, 'letting go ends the touch');
  check(after.hush > 0.9 && after.place > 0.95, `and the music comes back (${after.hush.toFixed(2)})`);
  const logged = after.felt[after.felt.length - 1];
  check(logged && logged[1] === 'sea' && logged[2] === 'water' && logged[4] === 'hand' && logged[3] > 2, `the touch is in the log (${JSON.stringify(logged)})`);
  check(after.states.sea === 'singing', `the sea, woken by the touch and still pointed at, now sings (${after.states.sea}, ${(after.t - releasedAt).toFixed(1)} s after letting go)`);

  // The rocks: stones, silent until the hand moves.
  await page.mouse.move(330, 90);
  await turnTo(page, 'rocks');
  await page.waitForTimeout(700);
  const rocks = await screenOf(page, 'rocks');
  await page.mouse.move(rocks.x, rocks.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(1200);
  const still = await now(page);
  check(still.feel?.material === 'stones' && still.gain < 0.08 && still.rms < 0.002, `a still hand on the rocks makes no sound (gain ${still.gain?.toFixed(2)})`);
  await page.mouse.move(rocks.x + 90, rocks.y, { steps: 8 });
  await page.mouse.move(rocks.x - 90, rocks.y, { steps: 8 });
  const moved = await now(page);
  check(moved.gain > 0.5 && moved.rms > 0.003, `moving it does: ${MATERIALS.stones.what} (gain ${moved.gain.toFixed(2)}, sounding at ${moved.rms.toFixed(4)})`);
  await page.mouse.up();
  await page.waitForTimeout(600);

  // The sun cannot be touched: a press plays its notes, as without the option.
  await page.mouse.move(330, 90);
  await turnTo(page, 'sun');
  await page.waitForTimeout(700);
  const sun = await screenOf(page, 'sun');
  const playsBefore = (await now(page)).plays;
  await page.mouse.move(sun.x, sun.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(900);
  const onSun = await now(page);
  await page.mouse.up();
  check(onSun.feel === null && onSun.plays > playsBefore, `the sun cannot be touched: a press plays its notes (${onSun.plays - playsBefore} note)`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the guide touches ----------
{
  const { page, errors } = await open('&feel=1', { look: 'guide', level: 'medium' });
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water'), null, { timeout: 30000 });
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  const plan = await page.evaluate(() => ({ touches: window.videoRoom.state.session.touches, cues: window.videoRoom.state.session.cues }));
  const first = plan.touches[0];
  console.log(`     the guide's touches: ${plan.touches.map((x) => `${x.id} (${x.material}) ${x.from.toFixed(0)}–${x.to.toFixed(0)} s`).join(', ')}`);
  check(plan.touches.length >= 2 && first.from > plan.cues[0].from + 3, 'the guide plans to touch each thing once, a little into the first time it sings');
  const samples = [];
  for (;;) {
    const x = await now(page);
    samples.push(x);
    if (x.t > first.to + 3) break;
    await page.waitForTimeout(200);
  }
  const during = samples.filter((x) => x.t > first.from + 0.5 && x.t < first.to - 0.5);
  const touched = during.filter((x) => x.feel?.by === 'guide' && x.feel.thing === first.id);
  check(touched.length >= during.length * 0.8, `it touches ${first.id} when it said it would (${touched.length} of ${during.length} looks)`);
  const peak = Math.max(...during.map((x) => x.gain ?? 0));
  const loud = Math.max(...during.map((x) => x.rms));
  check(peak > 0.25 && peak < 0.9 && loud > 0.002, `its hand is slow: the sound swells and never shouts (gain at most ${peak.toFixed(2)})`);
  check(during.every((x) => x.states[first.id] === 'singing'), `${first.id} goes on singing underneath, softly (music at ${Math.min(...during.map((x) => x.hush)).toFixed(2)})`);
  const end = samples[samples.length - 1];
  check(end.feel === null && end.felt.some((f) => f[1] === first.id && f[4] === 'guide') && end.hush > 0.85, `then it lets go, the music returns and the touch is in the log (${JSON.stringify(end.felt)})`);
  await shot(page, 'touch-guide');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- without the option ----------
{
  const { page, errors } = await open('');
  const offered = await page.evaluate(() => ({ on: document.getElementById('feel').checked, note: document.getElementById('feelNote').hidden }));
  check(!offered.on && offered.note, 'the option is off unless it is switched on');
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await turnTo(page, 'sea');
  await page.waitForTimeout(600);
  const sea = await screenOf(page, 'sea');
  await page.mouse.move(sea.x, sea.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(900);
  const pressed = await now(page);
  await page.mouse.up();
  check(pressed.feel === null && pressed.gain === null && pressed.plays >= 1 && pressed.hush > 0.95, `then a press plays the sea's notes as before, and nothing is touched (${pressed.plays} note)`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
