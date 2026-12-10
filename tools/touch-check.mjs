#!/usr/bin/env node
// Opens the page in Google Chrome with Up close on (js/feel.js) and checks the two hands of the
// room (the owner's choices of 10 December): moving the pointer across a thing brings it close at
// once, its own close-up recording beside the ears, under the pointer, with nothing else turned
// down; staying on it keeps it close for as long as the pointer stays, a slow hand carrying it
// from ear to ear; leaving lets it go, and coming back brings it back at once; a press plays notes
// and only notes; dry leaves answer each pass with a rustle of their own; a thing with no material
// never comes close; the pointer over a thing that comes close is not the pointer over one that
// only plays. Then: the guide brings things close by itself, and the listener's own hand works
// while it goes on; the sea's classic sound is the sea's own, and no classic sound anywhere has
// water in it; the Sounds panel can turn it down and off (on a phone too); turning the view on a
// phone brings a thing close and carries it from ear to ear; what the listener last chose decides,
// not the link; without its recordings it says so; ?feel=0 leaves it out; without it nothing
// comes close.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/touch-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), the touch recordings (node tools/prepare-touch.mjs), Google
// Chrome, and Playwright installed in this folder (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium, devices } = require('playwright');
const { TOUCH, FEEL, MATERIALS, soundsOf } = await import('../js/feel.js');
const { CURSORS } = await import('../js/marks.js');
const { SCENES } = await import('../js/scenes.js');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 6;
const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } };

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function open(query, { look = 'free', level = 'low', before = null, device = null, scene = 0 } = {}) {
  const page = device ? await (await browser.newContext(device)).newPage() : await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  if (before) await before(page);
  await page.goto(`${base}?q=sd&arrive=${ARRIVE}&gap=5&tutorial=0&min=3${query}`);
  await page.locator('.card').nth(scene).click();
  await page.evaluate(() => { document.getElementById('more').open = true; });
  await page.locator(`input[name="level"][value="${level}"]`).check({ force: true });
  await page.locator(`input[name="look"][value="${look}"]`).check({ force: true });
  await page.waitForFunction(() => window.videoRoom.ready(), null, { timeout: 90000 });
  return { page, errors };
}
async function begin(page) {
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  // Every rustle that is set off, with its time.
  await page.evaluate(() => {
    const { music } = window.videoRoom;
    const own = music.touchRustle.bind(music);
    window.rustles = [];
    music.touchRustle = (o) => { const ok = own(o); if (ok) window.rustles.push(music.sessionTime()); return ok; };
  });
}
const sessionTime = (page) => page.evaluate(() => window.videoRoom.music.sessionTime());
async function waitUntil(page, seconds) {
  while ((await sessionTime(page)) < seconds) await page.waitForTimeout(100);
}
// Waits until `test(now)` holds, for at most `seconds`; returns what was seen last.
async function waitFor(page, test, seconds) {
  const end = (await sessionTime(page)) + seconds;
  for (;;) {
    const x = await now(page);
    if (test(x) || x.t > end) return x;
    await page.waitForTimeout(100);
  }
}
const lastLog = (page) => page.evaluate(() => { const log = JSON.parse(localStorage.getItem('videoRoomLog')) || []; return log[log.length - 1]; });
const shown = (page, id) => page.evaluate((id) => document.getElementById(id).checkVisibility(), id);
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const turnTo = (page, id, yawOffset = 0) => page.evaluate(([id, yawOffset]) => {
  const d = window.videoRoom.state.session.things.find((t) => t.id === id).dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z) + yawOffset;
  lc.pitchObject.rotation.x = Math.asin(d.y);
}, [id, yawOffset]);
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
// Turns to a thing and moves the pointer across it, from beside it to its middle; returns where
// it is in the window.
async function sweepOn(page, id, from = -170) {
  await turnTo(page, id);
  await page.waitForTimeout(300);
  const at = await screenOf(page, id);
  await page.mouse.move(at.x + from, at.y, { steps: 2 });
  await page.waitForTimeout(250);
  await page.mouse.move(at.x, at.y, { steps: 12 });
  return at;
}
// Turns to a thing and puts the pointer on it without moving it across anything (it jumps there).
async function landOn(page, id) {
  await turnTo(page, id);
  await page.waitForTimeout(300);
  const at = await screenOf(page, id);
  await page.mouse.move(at.x, at.y);
  return at;
}
const cursor = (page) => page.evaluate(() => document.querySelector('a-scene').canvas.style.cursor);
// The pan of the close sound over a few seconds.
async function pansOver(page, seconds) {
  const out = [];
  const end = (await sessionTime(page)) + seconds;
  while ((await sessionTime(page)) < end) {
    out.push((await now(page)).pan);
    await page.waitForTimeout(120);
  }
  return out.filter((x) => x != null);
}
// What is going on, read from the page. The close sound's loudness is measured on its own bus.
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
  return {
    t: music.sessionTime(),
    feel: s.feel ? { thing: s.feel.th.id, material: s.feel.material, by: s.feel.by } : null,
    gain: music.touch?.gain ? music.touch.gain.gain.value : null,
    steady: Boolean(music.touch?.src),
    pan: music.touch?.pan.pan ? music.touch.pan.pan.value : null,
    rms: Math.sqrt(sum / buf.length),
    bus: music.touchBus.gain.value,
    sound: music.touch ? [...window.videoRoom.feelBank.buffers].find(([, b]) => b === (music.touch.src?.buffer ?? music.touch.buffer))?.[0] ?? null : null,
    levels: [music.music.gain.value, music.nature.gain.value].map((x) => Math.round(x * 1000) / 1000),
    states: Object.fromEntries(s.things.map((th) => [th.id, th.state])),
    felt: s.felt,
    plays: s.actions.filter((a) => a[2] === 'play').length,
    rustles: (window.rustles || []).length,
    source: s.source,
  };
});

// ---------- moving across, staying, leaving, pressing ----------
{
  const { page, errors } = await open('&feel=1');
  const offered = await page.evaluate(() => ({
    row: document.getElementById('feelRow').checkVisibility(),
    on: document.getElementById('feel').checked,
    note: document.getElementById('feelNote').hidden ? '' : document.getElementById('feelNote').textContent,
  }));
  check(offered.row && offered.on, 'Up close is offered on the start screen where its recordings are prepared, and ?feel=1 switches it on');
  check(/freetousesounds\.com.*CC BY-SA 3\.0/.test(offered.note), `the recordings' makers are credited as their licences ask (“${offered.note}”)`);
  const needed = soundsOf(SCENES[0], 'natural');
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);

  // The pointer over the sea says that it comes close. (Then up into the sky, away from it.)
  const before = await now(page);
  const landed = await landOn(page, 'sea');
  await page.waitForTimeout(400);
  check((await cursor(page)) === CURSORS.close, 'the pointer over the sea says that it comes close (sound going out to both sides)');
  await page.mouse.move(landed.x, 60, { steps: 6 });
  await waitFor(page, (x) => !x.feel, 2);

  // Moving across it brings it close at once.
  const movedAt = await sessionTime(page);
  await page.mouse.move(landed.x - 60, landed.y, { steps: 8 });
  await page.mouse.move(landed.x, landed.y, { steps: 8 });
  const close = await waitFor(page, (x) => x.feel, 1.5);
  check(close.feel?.thing === 'sea' && close.feel.by === 'hand' && close.t - movedAt <= 0.6, `moving across the sea brings it close at once (${(close.t - movedAt).toFixed(2)} s; ${JSON.stringify(close.feel)})`);
  await page.waitForTimeout(300);
  const heard = await now(page);
  check(heard.rms > 0.002 && heard.gain > 0.2 && heard.gain <= 1, `its sound is heard beside the ears (gain ${heard.gain.toFixed(2)}, sounding at ${heard.rms.toFixed(4)})`);
  check(JSON.stringify(heard.levels) === JSON.stringify(before.levels), `nothing else is turned down for it (music and place ${before.levels.join(', ')} → ${heard.levels.join(', ')})`);
  check(heard.plays === 0, 'and nothing was pressed: no notes were played');
  check(heard.sound === 'water', `the sea is heard as the calm water among the things themselves (${heard.sound})`);

  // Under the pointer, and well apart: on the side the pointer is on.
  let loudest = heard;
  for (let k = 0; k < 6; k++) {
    await page.mouse.move(landed.x + (k % 2 ? -100 : 100), landed.y + 6, { steps: 8 });
    const x = await now(page);
    if ((x.gain ?? 0) > loudest.gain) loudest = x;
  }
  check(loudest.gain > heard.gain + 0.15, `moving across it more quickly makes it louder (gain ${heard.gain.toFixed(2)} → ${loudest.gain.toFixed(2)})`);
  await page.mouse.move(landed.x - 110, landed.y, { steps: 6 });
  await page.waitForTimeout(350);
  const left = (await now(page)).pan;
  await page.mouse.move(landed.x + 110, landed.y, { steps: 6 });
  await page.waitForTimeout(350);
  const right = (await now(page)).pan;
  check(left < -0.3 && right > 0.3 && Math.abs(left) <= TOUCH.pan && Math.abs(right) <= TOUCH.pan, `it is heard on the side the pointer is on, well apart (${left.toFixed(2)} on the left, ${right.toFixed(2)} on the right)`);

  // Staying on it keeps it, longer than it used to last at all, and the slow hand carries it from ear to ear.
  await page.mouse.move(landed.x, landed.y, { steps: 4 });
  const stayFrom = await sessionTime(page);
  const pans = await pansOver(page, 12);
  const stayed = await now(page);
  check(stayed.feel?.thing === 'sea' && stayed.t - stayFrom >= 11.5, `staying on it keeps it close (still close after ${(stayed.t - stayFrom).toFixed(0)} s: it used to go after 7)`);
  check(Math.min(...pans) < -0.5 && Math.max(...pans) > 0.5, `and a slow hand carries it from one ear to the other (pan ${Math.min(...pans).toFixed(2)} to ${Math.max(...pans).toFixed(2)})`);
  check(stayed.gain > 0.2, `still heard (gain ${stayed.gain.toFixed(2)})`);
  await shot(page, 'close-sea');

  // Leaving lets it go; coming back brings it back at once.
  await page.mouse.move(330, 90, { steps: 6 });
  await page.waitForTimeout(900);
  const away = await now(page);
  check(away.feel === null, `leaving it lets it go (${JSON.stringify(away.feel)})`);
  const logged = away.felt[away.felt.length - 1];
  check(logged?.[1] === 'sea' && logged[4] === 'hand' && logged[3] >= 12, `and it is in the log, with how long it stayed (${JSON.stringify(logged)})`);
  const backAt = await sessionTime(page);
  await sweepOn(page, 'sea');
  const back = await waitFor(page, (x) => x.feel, 1.5);
  check(back.feel?.thing === 'sea' && back.t - backAt <= 1.2, `coming back brings it back at once, with no waiting (${(back.t - backAt).toFixed(2)} s)`);

  // A press plays notes, and only notes: what was close goes, and nothing comes close until the pointer moves on.
  await page.mouse.down();
  await page.waitForTimeout(700);
  const pressing = await now(page);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const released = await now(page);
  check(pressing.plays >= 1 && pressing.feel === null && pressing.gain === null, `a press on the sea plays its notes, and the close sound goes (${pressing.plays} note; ${JSON.stringify(pressing.feel)})`);
  check(released.feel === null, 'after the press, it does not come back by itself');
  check((await cursor(page)) === CURSORS.close, 'and the pointer goes back to saying that it comes close');
  const sea = await screenOf(page, 'sea');
  await page.mouse.move(sea.x + 70, sea.y, { steps: 8 });
  await page.mouse.move(sea.x, sea.y, { steps: 8 });
  const again = await waitFor(page, (x) => x.feel, 1.5);
  check(again.feel?.thing === 'sea', 'it comes back once the pointer moves across it again');
  check(JSON.stringify((await now(page)).levels) === JSON.stringify(before.levels), 'the music and the place were never turned down');

  // The palms: dry leaves, which answer the first pass, each pass after it, and each crossing of
  // the slow hand, with a rustle of their own.
  await page.mouse.move(330, 90, { steps: 4 });
  await page.waitForTimeout(900);
  const was = (await now(page)).rustles;
  const palms = await sweepOn(page, 'palms-left');
  const leaves = await waitFor(page, (x) => x.feel?.thing === 'palms-left', 1.5);
  check(leaves.feel?.material === 'dry-leaves' && !leaves.steady, 'the palms come close as dry leaves, with no steady sound of their own');
  check(leaves.rustles > was, `the first pass across them is answered at once (${leaves.rustles - was})`);
  const passed = (await now(page)).rustles;
  for (let k = 0; k < 4; k++) await page.mouse.move(palms.x + (k % 2 ? -70 : 70), palms.y, { steps: 10 });
  const swayed = await now(page);
  check(swayed.rustles - passed >= 3, `each pass after it is answered too (${swayed.rustles - passed} for four passes)`);
  await page.mouse.move(palms.x, palms.y, { steps: 4 });
  await page.waitForTimeout((TOUCH.takes + TOUCH.over + TOUCH.turn) * 1000 + 400);
  const resting = await now(page);
  check(resting.feel?.thing === 'palms-left' && resting.rustles > swayed.rustles, `resting on them, the slow hand's crossings rustle (${resting.rustles - swayed.rustles})`);
  const times = await page.evaluate(() => window.rustles);
  const closest = Math.min(...times.slice(1).map((x, i) => x - times[i]));
  check(closest >= TOUCH.gap - 0.02, `never piled on one another (${closest.toFixed(2)} s apart at the closest)`);

  // The sun has no material: moving across it brings nothing close, and its pointer says it plays.
  await page.mouse.move(330, 90, { steps: 4 });
  await page.waitForTimeout(900);
  const sun = await sweepOn(page, 'sun');
  await page.waitForTimeout(600);
  check((await now(page)).feel === null, 'the sun never comes close: it has no sound of its own');
  check((await cursor(page)) === CURSORS.play, 'and the pointer over it is the one that plays, not the one that comes close');
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const pressed = await now(page);
  check(pressed.plays >= 2 && pressed.feel === null, `a press on it plays its notes (${pressed.plays} notes so far)`);
  void sun;
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the guide brings things close ----------
{
  const { page, errors } = await open('&feel=1', { look: 'guide', level: 'medium' });
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water'), null, { timeout: 30000 });
  await begin(page);
  const plan = await page.evaluate(() => ({ touches: window.videoRoom.state.session.touches, cues: window.videoRoom.state.session.cues }));
  const first = plan.touches[0];
  console.log(`     the guide brings close: ${plan.touches.map((x) => `${x.id} (${x.material}) ${x.from.toFixed(0)}–${x.to.toFixed(0)} s`).join(', ')}`);
  check(plan.touches.length >= 2 && first.from > plan.cues[0].from + 3, 'the guide plans to bring each thing close once, a little into the first time it sings');
  const samples = [];
  for (;;) {
    const x = await now(page);
    samples.push(x);
    if (x.t > first.to + 3) break;
    await page.waitForTimeout(200);
  }
  const during = samples.filter((x) => x.t > first.from + 0.5 && x.t < first.to - 0.5);
  const close = during.filter((x) => x.feel?.by === 'guide' && x.feel.thing === first.id);
  check(close.length >= during.length * 0.8, `it brings ${first.id} close when it said it would (${close.length} of ${during.length} looks)`);
  const peak = Math.max(...during.map((x) => x.gain ?? 0));
  check(peak > 0.25 && peak < 0.9, `its hand is slow: the sound swells and never shouts (gain at most ${peak.toFixed(2)})`);
  check(during.every((x) => x.states[first.id] === 'singing'), `${first.id} goes on singing underneath`);
  const end = samples[samples.length - 1];
  check(end.feel === null && end.felt.some((f) => f[1] === first.id && f[4] === 'guide'), `then it lets go, and it is in the log (${JSON.stringify(end.felt)})`);
  // The listener's own hand works while the guide goes on: moving across a thing brings it close,
  // a press plays, and the guide is not stopped by either.
  const guiding = () => page.evaluate(() => window.videoRoom.explorer.guiding());
  await page.waitForFunction(() => (window.videoRoom.explorer.guideFade || 0) < 0.05, null, { timeout: 15000 });
  // The thing that comes close nearest the middle of the picture.
  const id = await page.evaluate(() => {
    const s = window.videoRoom.state.session;
    const scene = document.querySelector('a-scene');
    const THREE = window.AFRAME.THREE;
    const eye = new THREE.Vector3();
    scene.camera.getWorldPosition(eye);
    const placed = s.things.map((th) => ({ th, v: new THREE.Vector3(th.dir.x, th.dir.y, th.dir.z).multiplyScalar(50).add(eye).project(scene.camera) }))
      .filter(({ th, v }) => ['sea', 'rocks', 'palms-left', 'palms-right'].includes(th.id) && Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.85 && v.z < 1)
      .sort((a, b) => Math.hypot(a.v.x, a.v.y) - Math.hypot(b.v.x, b.v.y));
    return placed[0]?.th.id ?? null;
  });
  if (id) {
    const at = await screenOf(page, id);
    await page.mouse.move(at.x - 120, at.y, { steps: 3 });
    await page.mouse.move(at.x, at.y, { steps: 12 });
    const mine = await waitFor(page, (x) => x.feel?.by === 'hand', 1.5);
    const kept = await guiding();
    check(mine.feel?.thing === id && kept, `with the guide on, moving the pointer across ${id} brings it close, and the guide goes on (${JSON.stringify(mine.feel)}, guiding: ${kept})`);
    const playsBefore = (await now(page)).plays;
    const at2 = await screenOf(page, id);
    await page.mouse.move(at2.x, at2.y);
    await page.mouse.down();
    await page.waitForTimeout(800);
    const during = await guiding();
    await page.mouse.up();
    await page.waitForTimeout(400);
    const after = await now(page);
    check(after.plays > playsBefore && during && (await guiding()), `a press plays it (${after.plays - playsBefore} note), and the guide is not stopped (guiding during the press: ${during})`);
  } else {
    check(false, 'a thing in the picture to try the hand on while the guide goes on');
  }
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the classic set ----------
{
  const { page, errors } = await open('&feel=classic&touch=1.5');
  const offered = await page.evaluate(() => ({
    row: !document.getElementById('feelSetRow').hidden,
    set: document.getElementById('feelSet').value,
    sets: [...document.getElementById('feelSet').options].map((o) => o.textContent),
    note: document.getElementById('feelNote').textContent,
  }));
  check(offered.row && offered.set === 'classic' && offered.sets.length === 2, `the two sets can be chosen between, and ?feel=classic chooses the classic one (${offered.sets.join(' / ')})`);
  check(/classic ASMR/i.test(offered.note) && /CC BY-SA 3\.0/.test(offered.note), `the note says what the set is and credits it (“${offered.note}”)`);
  const needed = soundsOf(SCENES[0], 'classic');
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, 3);
  await sweepOn(page, 'sea');
  const close = await waitFor(page, (x) => x.feel, 1.5);
  await page.waitForTimeout(500);
  const heard = await now(page);
  check(close.feel?.material === 'sea' && heard.sound === 'sea-classic' && heard.rms > 0.002, `the sea is heard as a classic sea of its own, not the tea cups (${heard.sound}, sounding at ${heard.rms.toFixed(4)})`);
  check(Math.abs(heard.bus - TOUCH.level * 1.5) < 1e-6, `?touch=1.5 makes it half as loud again (${heard.bus})`);
  check((await page.evaluate(() => window.videoRoom.state.session.feelSet)) === 'classic', 'and the session remembers which set it played, for the log');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the classic set: no water sound anywhere (the owner, 10 December) ----------
{
  const requests = [];
  const winter = SCENES.findIndex((x) => x.id === 'winter');
  const { page, errors } = await open('&feel=classic', { scene: winter, before: (pg) => pg.on('request', (r) => requests.push(r.url())) });
  const listed = await page.evaluate(async () => (await window.videoRoom.feelBank.available()).filter((m) => m.kind === 'classic').map((m) => `${m.id}: ${m.from?.title}`));
  check(listed.length >= 9 && listed.every((x) => !/tea cup/i.test(x)), `no classic recording has water in it: the tea cups are gone (${listed.length} recordings)`);
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water-classic'), null, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await sweepOn(page, 'stream');
  const close = await waitFor(page, (x) => x.feel, 1.5);
  await page.waitForTimeout(400);
  const heard = await now(page);
  check(close.feel?.material === 'water' && heard.sound === 'water-classic' && heard.rms > 0.002, `the winter stream comes close as the grains that stand for all water (${heard.sound}, sounding at ${heard.rms.toFixed(4)})`);
  check(requests.some((u) => /water-classic\.flac\?v=/.test(u)), 'fetched under the address of its latest making, so a browser never plays the tea cups it kept');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- turning it down and off during a session: the first row of Sounds ----------
{
  const { page, errors } = await open('&feel=1');
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water'), null, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  const before = await now(page);
  await page.click('#soundsBtn');
  await page.waitForTimeout(300);
  const panel = await page.evaluate(() => ({
    first: [...document.querySelectorAll('#mixerFloat h2')].find((h) => h.checkVisibility())?.textContent,
    on: document.getElementById('touchOn').checked,
    level: Number(document.getElementById('touchVol').value),
  }));
  check(panel.first === 'Up close' && panel.on && panel.level === 100, `the Sounds panel begins with Up close, switched on at its own level (“${panel.first}”, ${panel.level})`);
  await page.locator('#touchVol').fill('50');
  await page.waitForTimeout(500);
  const half = await now(page);
  check(Math.abs(half.bus - TOUCH.level * 0.5) < 0.05, `turned down, it is softer (${half.bus.toFixed(2)} of ${TOUCH.level})`);
  await page.locator('#touchOn').uncheck();
  await page.waitForTimeout(300);
  await page.click('#soundsBtn');
  await sweepOn(page, 'sea');
  await page.waitForTimeout(1500);
  const off = await now(page);
  check(off.feel === null && (await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'switched off, moving across the sea does not bring it close');
  check((await cursor(page)) === CURSORS.play, 'and the pointer over it is the one that plays');
  check(JSON.stringify(off.levels) === JSON.stringify(before.levels) && off.t > before.t, `the music and the place go on as they were (${before.levels.join(', ')} → ${off.levels.join(', ')})`);
  await page.mouse.move(330, 90);
  await page.click('#soundsBtn');
  await page.locator('#touchOn').check();
  await page.click('#soundsBtn');
  await sweepOn(page, 'sea');
  const again = await waitFor(page, (x) => x.feel, 1.5);
  check(again.feel?.thing === 'sea' && Math.abs(again.bus - TOUCH.level * 0.5) < 0.05, `switched on again, the sea comes close, at the level it was turned down to (${again.bus.toFixed(2)})`);
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const logged = await lastLog(page);
  const changes = logged.actions.filter((a) => a[1] === 'touch').map((a) => a.slice(2).join(' '));
  check(changes.join(', ') === 'level 50, off, on' && logged.feel?.length >= 1, `the log keeps each change (${changes.join(', ')}) and what came close (${logged.feel?.length})`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- on a phone ----------
{
  const { page, errors } = await open('&feel=1', { device: PHONE });
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water'), null, { timeout: 30000 });
  await page.locator('#startLook').tap();
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await waitUntil(page, ARRIVE + 1);
  // Turning the view across the sea brings it close; the middle of the view says it will.
  await turnTo(page, 'sea', -0.5); // (to its right, where nothing is)
  await page.waitForTimeout(500);
  check((await now(page)).feel === null, 'on a phone, nothing comes close while the view is elsewhere');
  for (let k = 0; k <= 16; k++) {
    await turnTo(page, 'sea', -0.5 * (1 - k / 16));
    await page.waitForTimeout(40);
  }
  const close = await waitFor(page, (x) => x.feel, 1.5);
  check(close.feel?.thing === 'sea' && close.feel.by === 'hand' && close.source === 'view', `turning the view across the sea brings it close (${JSON.stringify(close.feel)})`);
  check(await page.evaluate(() => document.getElementById('reticle').classList.contains('close')), 'and the dot in the middle of the view shows sound going out to both sides');
  // Holding the phone still keeps it, the slow hand carrying it from ear to ear.
  const still = await pansOver(page, 5);
  check((await now(page)).feel?.thing === 'sea' && Math.max(...still) - Math.min(...still) > 1, `held still, it stays, carried from ear to ear (pan ${Math.min(...still).toFixed(2)} to ${Math.max(...still).toFixed(2)})`);
  // A sway of the view, left and right: it moves between the ears with it, and is louder.
  const quiet = await now(page);
  const pans = [];
  let loud = 0;
  for (let k = 0; k < 24; k++) {
    await turnTo(page, 'sea', 0.18 * Math.sin((k / 24) * 4 * Math.PI));
    await page.waitForTimeout(45);
    const x = await now(page);
    pans.push(x.pan);
    loud = Math.max(loud, x.gain ?? 0);
  }
  check(Math.max(...pans) - Math.min(...pans) > 0.7, `swaying the view carries it from ear to ear (pan ${Math.min(...pans).toFixed(2)} to ${Math.max(...pans).toFixed(2)})`);
  check(loud > 0.9 && loud > quiet.gain, `and makes it louder (gain ${quiet.gain.toFixed(2)} → ${loud.toFixed(2)})`);
  // Two taps turn it off, and the music goes on.
  const music = () => page.evaluate(() => ({ level: window.videoRoom.music.music.gain.value, t: window.videoRoom.music.sessionTime(), ending: window.videoRoom.state.ending }));
  const before = await music();
  await page.locator('#soundsBtn').tap();
  await page.waitForTimeout(300);
  const box = await page.evaluate(() => { const r = document.getElementById('touchOn').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
  check(box.top >= 0 && box.bottom <= 844, `the switch is on the screen as soon as Sounds is open (${Math.round(box.top)}–${Math.round(box.bottom)} px)`);
  await page.locator('#touchOn').tap();
  await page.waitForTimeout(1500);
  const after = await music();
  const state = await page.evaluate(() => ({ on: window.videoRoom.state.session.feelOn, close: Boolean(window.videoRoom.state.session.feel) }));
  check(!state.on && !state.close && !after.ending && after.t > before.t + 1 && after.level === before.level, `a tap on Sounds and a tap on the switch turn it off, and the music goes on as it was (${before.level} → ${after.level})`);
  await shot(page, 'touch-sounds-phone');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the listener's last choice decides, not the link ----------
{
  // A link that starts Up close with the classic set, changed by the listener: first to the
  // other set, then off. What is shown is what is played, and what is logged.
  const { page, errors } = await open('&feel=classic');
  await page.selectOption('#feelSet', 'natural');
  const note = await page.evaluate(() => document.getElementById('feelNote').textContent);
  check(/as they were recorded/.test(note), `choosing the other set changes what the note says (“${note}”)`);
  await page.locator('#feel').uncheck();
  check(!(await shown(page, 'feelSetRow')) && !(await shown(page, 'feelNote')), 'switched off, the choice of set and its note go away');
  await begin(page);
  check((await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'a session started then has Up close off, though the link asked for the classic set');
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await sweepOn(page, 'sea');
  await page.waitForTimeout(1500);
  check((await now(page)).feel === null, 'moving across the sea does not bring it close');
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const logged = await lastLog(page);
  check(logged.feel === undefined && logged.feelSet === undefined, 'and the log says nothing came close');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}
{
  // The same link, with the listener choosing the other set and leaving it on.
  const { page, errors } = await open('&feel=classic');
  await page.selectOption('#feelSet', 'natural');
  const needed = soundsOf(SCENES[0], 'natural');
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await sweepOn(page, 'sea');
  await waitFor(page, (x) => x.feel, 1.5);
  await page.waitForTimeout(300);
  const heard = await now(page);
  check(heard.feel?.material === 'sea' && heard.sound === 'water', `the set the listener chose is the one played: the sea is heard as ${heard.sound}`);
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const logged = await lastLog(page);
  check(logged.feelSet === 'natural' && logged.feel?.some((f) => f[1] === 'sea'), `and logged (${logged.feelSet}, ${JSON.stringify(logged.feel)})`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- where the recordings have not been prepared, and ?feel=0 ----------
{
  const missing = (page) => page.route('**/assets/touch/manifest.json', (r) => r.fulfill({ status: 404, body: '' }));
  const { page, errors } = await open('&feel=1', { before: missing });
  await page.waitForFunction(() => !document.getElementById('feelRow').hidden, null, { timeout: 10000 });
  const offered = await page.evaluate(() => ({
    disabled: document.getElementById('feel').disabled,
    on: document.getElementById('feel').checked,
    label: document.getElementById('feelRow').checkVisibility() ? document.getElementById('feelLabel').textContent : '',
  }));
  check(offered.disabled && !offered.on && /not been prepared/.test(offered.label), `without its recordings Up close is shown switched off on the start screen, cannot be switched on, and says why (“${offered.label}”)`);
  check(!(await shown(page, 'feelSetRow')), 'and offers no choice of set');
  await begin(page);
  check((await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'a session then has nothing come close, as the page said');
  const other = errors.filter((e) => !/status of 404/.test(e)); // (the missing list is reported by the browser)
  check(other.length === 0, `no other errors in the page${other.length ? `: ${other.join(' | ')}` : ''}`);
  await page.close();
}
{
  const { page, errors } = await open('&feel=0');
  await page.waitForTimeout(1500);
  check(!(await shown(page, 'feelRow')) && !(await shown(page, 'feelSetRow')), '?feel=0 does not offer Up close at all');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- without Up close ----------
{
  const { page, errors } = await open('');
  check(!(await page.evaluate(() => document.getElementById('feel').checked)), 'Up close is off unless it is switched on');
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await sweepOn(page, 'sea');
  await page.waitForTimeout(1500);
  const rested = await now(page);
  check((await cursor(page)) === CURSORS.play, 'the pointer over the sea is the one that plays');
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const pressed = await now(page);
  check(rested.feel === null && pressed.feel === null && pressed.gain === null && pressed.plays >= 1, `then nothing comes close, and a press on the sea plays its notes as before (${pressed.plays} note)`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
