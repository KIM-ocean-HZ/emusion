#!/usr/bin/env node
// Opens the page in Google Chrome with "Touch things" on (the owner's ASMR experiment, js/feel.js)
// and checks what a hand does: every thing carries a mark that says what it answers to, and the
// pointer and the words beside it say the same; a press that stays put on a thing touches it (a
// ring closes round the pointer meanwhile; its own close-up recording is heard, louder as the
// hand moves, from the side the hand is on, and nothing else is turned down for it), a surface
// answers the hand landing on it and asks for the stroke, letting go wakes the thing, a thing
// that cannot be touched still plays notes, the guide touches a thing by itself, the classic set
// plays other recordings, and without the option nothing of this happens.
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
const { SCENES } = await import('../js/scenes.js');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 6;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function open(query, { look = 'free', level = 'low', before = null, device = null } = {}) {
  const page = device ? await (await browser.newContext(device)).newPage() : await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  if (before) await before(page);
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
const lastLog = (page) => page.evaluate(() => { const log = JSON.parse(localStorage.getItem('videoRoomLog')) || []; return log[log.length - 1]; });
const shown = (page, id) => page.evaluate((id) => document.getElementById(id).checkVisibility(), id);
// Presses the sea and holds it still for a moment: what is touched, and what is played.
async function pressSea(page) {
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);
  await turnTo(page, 'sea');
  await page.waitForTimeout(600);
  const sea = await screenOf(page, 'sea');
  await now(page); // (the meter on the touch is put in before the press, so that it has something to read)
  await page.mouse.move(sea.x, sea.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(1200);
  const held = await now(page);
  await page.mouse.up();
  return held;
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
  // The same moment after the touch's ceiling, as it goes out.
  if (!window.outMeter) {
    window.outMeter = music.ctx.createAnalyser();
    window.outMeter.fftSize = 2048;
    music.touchTrim.connect(window.outMeter);
  }
  window.outMeter.getFloatTimeDomainData(buf);
  let out = 0;
  for (const x of buf) out += x * x;
  const lc = document.getElementById('camera').components['look-controls'];
  // How far the hand on a thing is from its middle, in degrees.
  let off = null;
  if (s.feel?.at) {
    const THREE = window.AFRAME.THREE;
    const scene = document.querySelector('a-scene');
    const rect = scene.canvas.getBoundingClientRect();
    const eye = new THREE.Vector3();
    scene.camera.getWorldPosition(eye);
    const d = new THREE.Vector3(((s.feel.at.x - rect.left) / rect.width) * 2 - 1, 1 - ((s.feel.at.y - rect.top) / rect.height) * 2, 0.5).unproject(scene.camera).sub(eye).normalize();
    const c = s.feel.th.dir;
    off = (Math.acos(Math.max(-1, Math.min(1, d.x * c.x + d.y * c.y + d.z * c.z))) * 180) / Math.PI;
  }
  return {
    t: music.sessionTime(),
    off,
    feel: s.feel ? { thing: s.feel.th.id, material: s.feel.material, by: s.feel.by } : null,
    gain: music.touch ? music.touch.gain.gain.value : null,
    pan: music.touch?.pan.pan ? music.touch.pan.pan.value : null,
    tone: music.touch ? music.touch.tone.frequency.value : null,
    rms: Math.sqrt(sum / buf.length),
    out: Math.sqrt(out / buf.length),
    bus: music.touchBus.gain.value,
    sound: music.touch ? [...window.videoRoom.feelBank.buffers].find(([, b]) => b === music.touch.src.buffer)?.[0] ?? null : null,
    levels: [music.music.gain.value, music.nature.gain.value, music.auto.gain.value].map((x) => Math.round(x * 1000) / 1000),
    cursor: document.querySelector('a-scene').canvas.style.cursor,
    ring: document.getElementById('pressRing').hidden ? null : document.getElementById('pressRing').className,
    words: document.getElementById('handWords').classList.contains('on') ? document.getElementById('handWords').textContent : null,
    marks: Object.fromEntries(s.things.map((th, i) => {
      const el = document.querySelectorAll('#marks .mark')[i];
      return [th.id, el ? { kind: el.className.replace(/^mark ?| on$/g, ''), level: Number(el.style.opacity) } : null];
    })),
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

  // What can be pressed is marked, each kind with its own sign, before anything is tried.
  await turnTo(page, 'sea');
  await page.waitForTimeout(600);
  const sea = await screenOf(page, 'sea');
  const before = await now(page);
  const m = before.marks;
  check(m.sea.kind === 'touch-hold' && m['palms-left'].kind === 'touch-stroke' && m.rocks.kind === 'touch-stroke' && m.sun.kind === 'play',
    `every thing carries the mark of what it answers to (${Object.entries(m).map(([id, x]) => `${id}: ${x.kind}`).join(', ')})`);
  const inView = Object.entries(m).filter(([id]) => ['sea', 'sun', 'rocks'].includes(id));
  check(inView.every(([, x]) => x.level >= 0.6), `and those in view show it whether they have woken or not (${inView.map(([id, x]) => `${id} ${x.level}`).join(', ')})`);
  check(before.cursor === 'grab', `away from things the pointer is a hand to turn the view with (${before.cursor})`);
  check(Math.abs(before.bus - TOUCH.level) < 1e-5, `the touch is set ${TOUCH.level} times above a recording's own level, to stand over the music`);

  // The sea: water, which is heard softly as soon as it is held.
  // (Pressed at once: a pointer that rests on the sea first makes it sing, as it always did.)
  await page.mouse.move(sea.x, sea.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(150);
  const over = await now(page);
  check(/^url\("data:image\/svg/.test(over.cursor) && /press and hold/i.test(over.words || '') && over.marks.sea.level === 1,
    `over the sea the pointer becomes its mark, the words say what to do and the mark stands out (“${over.words}”)`);
  check(over.ring === 'filling' && over.feel === null, `a ring closes round the pointer while the press becomes a touch (${over.ring})`);
  await page.waitForTimeout(1350);
  const held = await now(page);
  check(/^held/.test(held.ring || '') && held.cursor !== over.cursor, `and stays under the hand once it has (${held.ring})`);
  check(held.feel?.material === 'water' && held.feel.by === 'hand', `a press that stays put on the sea touches it (${JSON.stringify(held.feel)})`);
  check(held.gain > 0.2 && held.gain < 0.5 && held.rms > 0.002, `water is heard softly even under a still hand (gain ${held.gain?.toFixed(2)}, sounding at ${held.rms.toFixed(4)})`);
  // Under its ceiling the touch goes out as loud as it is set: the ceiling adds nothing of its own.
  const through = [];
  for (let k = 0; k < 12; k++) {
    const x = await now(page);
    if (x.rms > 0.002) through.push(20 * Math.log10(x.out / x.rms));
    await page.waitForTimeout(80);
  }
  const added = through.reduce((a, b) => a + b, 0) / Math.max(1, through.length);
  check(through.length >= 6 && added < 1 && added > -4, `its ceiling adds no loudness of its own (${added.toFixed(1)} dB through it, softly held)`);
  check(JSON.stringify(held.levels) === JSON.stringify(before.levels), `nothing else is turned down for it: the music, the place and the layers that play by themselves stay as they were (${before.levels.join(', ')} → ${held.levels.join(', ')})`);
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

  // Still held, the hand slides off the sea, up into the sky: its sound goes, softly, and comes
  // back when the hand does. Dragging away is not a way of making it louder.
  const seaR = SCENES[0].things.find((th) => th.id === 'sea').r;
  const trail = [];
  for (let k = 1; k <= 9; k++) {
    await page.mouse.move(sea.x, sea.y - 36 * k, { steps: 4 });
    await page.waitForTimeout(90);
    trail.push(await now(page));
  }
  await page.waitForTimeout(700);
  const away = await now(page);
  const near = trail.filter((x) => x.off <= seaR + TOUCH.edge);
  check(away.feel?.thing === 'sea' && away.off > seaR + TOUCH.edge + TOUCH.off && away.gain < 0.02,
    `slid ${Math.round(away.off)}° from the middle of the sea (its radius ${seaR}°), the hand no longer touches it: its sound has gone (gain ${away.gain.toFixed(3)}; on the way ${trail.map((x) => `${Math.round(x.off)}° ${x.gain.toFixed(2)}`).join(', ')})`);
  check(near.length >= 1 && near.every((x) => x.gain > 0.3), `while the hand is still on it, or just past its edge, it is heard as before (${near.map((x) => `${Math.round(x.off)}° ${x.gain.toFixed(2)}`).join(', ')})`);
  await page.mouse.move(sea.x, sea.y, { steps: 10 });
  await page.waitForTimeout(900);
  const back = await now(page);
  check(back.feel?.thing === 'sea' && back.gain > 0.25, `back on the sea, the water is heard again (gain ${back.gain.toFixed(2)})`);

  await page.mouse.up();
  const releasedAt = await sessionTime(page);
  await page.waitForTimeout(3500);
  const after = await now(page);
  check(after.feel === null && after.gain === null && after.rms < 0.001, 'letting go ends the touch');
  check(after.levels[0] === before.levels[0] && after.levels[1] === before.levels[1], `the music and the place were never turned down (${after.levels.join(', ')})`);
  const logged = after.felt[after.felt.length - 1];
  check(logged && logged[1] === 'sea' && logged[2] === 'water' && logged[4] === 'hand' && logged[3] > 2, `the touch is in the log (${JSON.stringify(logged)})`);
  check(after.states.sea === 'singing', `the sea, woken by the touch and still pointed at, now sings (${after.states.sea}, ${(after.t - releasedAt).toFixed(1)} s after letting go)`);

  // The rocks: stones, silent until the hand moves.
  await page.mouse.move(330, 90);
  await turnTo(page, 'rocks');
  await page.waitForTimeout(700);
  const rocks = await screenOf(page, 'rocks');
  await page.mouse.move(rocks.x, rocks.y, { steps: 3 });
  await page.waitForTimeout(700);
  const overRocks = await now(page);
  check(/stroke/i.test(overRocks.words || '') && overRocks.cursor !== over.cursor, `over the rocks the words and the pointer are those of a surface (“${overRocks.words}”)`);
  await page.mouse.down();
  let landed = 0;
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(100);
    landed = Math.max(landed, (await now(page)).gain ?? 0);
  }
  check(landed > 0.15 && landed < 0.5, `the hand landing on them is heard: a soft breath of their sound (gain up to ${landed.toFixed(2)})`);
  await page.waitForTimeout(900);
  const still = await now(page);
  check(still.feel?.material === 'stones' && still.gain < 0.08, `after it a still hand on the rocks makes no sound (gain ${still.gain?.toFixed(2)})`);
  check(/ask/.test(still.ring || '') && /stroke/i.test(still.words || ''), `and the ring and the words ask for the stroke (${still.ring}, “${still.words}”)`);
  await page.mouse.move(rocks.x + 90, rocks.y, { steps: 8 });
  await page.mouse.move(rocks.x - 90, rocks.y, { steps: 8 });
  const moved = await now(page);
  check(moved.gain > 0.5 && moved.rms > 0.003, `moving it does: ${MATERIALS.stones.what} (gain ${moved.gain.toFixed(2)}, sounding at ${moved.rms.toFixed(4)})`);
  check(!/ask/.test(moved.ring || '') && moved.words === null, 'and they stop asking once the hand moves');
  await page.mouse.up();
  await page.waitForTimeout(600);

  // The sun cannot be touched: a press plays its notes, as without the option.
  await page.mouse.move(330, 90);
  await turnTo(page, 'sun');
  await page.waitForTimeout(700);
  const sun = await screenOf(page, 'sun');
  const playsBefore = (await now(page)).plays;
  await page.mouse.move(sun.x, sun.y, { steps: 3 });
  await page.waitForTimeout(700);
  const overSun = await now(page);
  check(/play/i.test(overSun.words || '') && ![over.cursor, overRocks.cursor, 'grab'].includes(overSun.cursor), `over the sun the pointer and the words are those of a thing that plays notes (“${overSun.words}”)`);
  await page.mouse.down();
  await page.waitForTimeout(900);
  const onSun = await now(page);
  await page.mouse.up();
  check(onSun.feel === null && onSun.plays > playsBefore, `the sun cannot be touched: a press plays its notes (${onSun.plays - playsBefore} note)`);
  // Dragging the view from an empty part of the picture.
  await page.waitForTimeout(400);
  await page.mouse.move(sun.x + 330, sun.y + 60, { steps: 3 });
  await page.mouse.down();
  await page.mouse.move(sun.x + 380, sun.y + 70, { steps: 4 });
  const dragging = await now(page);
  await page.mouse.up();
  check(dragging.cursor === 'grabbing' && dragging.ring === null, `a press on nothing turns the view: a closed hand, and no ring (${dragging.cursor})`);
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
  check(during.every((x) => x.states[first.id] === 'singing'), `${first.id} goes on singing underneath, as loud as before (music at ${Math.min(...during.map((x) => x.levels[0]))} of ${samples[0].levels[0]})`);
  const end = samples[samples.length - 1];
  check(end.feel === null && end.felt.some((f) => f[1] === first.id && f[4] === 'guide'), `then it lets go, and the touch is in the log (${JSON.stringify(end.felt)})`);
  await shot(page, 'touch-guide');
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
  check(needed.every((id) => MATERIALS[id]?.kind === 'classic' || id.endsWith('-classic')), `the beach's classic recordings are loaded (${needed.join(', ')})`);
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await page.mouse.move(330, 90);
  await waitUntil(page, 3);
  await turnTo(page, 'sea');
  await page.waitForTimeout(600);
  const sea = await screenOf(page, 'sea');
  await now(page); // (the meter on the touch is put in before the press, so that it has something to read)
  await page.mouse.move(sea.x, sea.y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(1200);
  const held = await now(page);
  await page.mouse.up();
  check(held.feel?.material === 'water' && held.sound === 'water-classic' && held.rms > 0.002, `the sea is still water to the touch, heard as its classic recording (${held.sound}, sounding at ${held.rms.toFixed(4)}, ${JSON.stringify(held.feel)})`);
  check(Math.abs(held.bus - TOUCH.level * 1.5) < 1e-6, `?touch=1.5 makes the touch half as loud again (${held.bus})`);
  const set = await page.evaluate(() => window.videoRoom.state.session.feelSet);
  check(set === 'classic', 'and the session remembers which set it played, for the log');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the up-close sound during a session: the first row of Sounds ----------
{
  const { page, errors } = await open('&feel=1');
  await page.waitForFunction(() => window.videoRoom.feelBank.has('water'), null, { timeout: 30000 });
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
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
  check(panel.first === 'Up close' && panel.on && panel.level === 100, `the Sounds panel begins with the touch, switched on at its own level (“${panel.first}”, ${panel.level})`);
  await page.locator('#touchVol').fill('50');
  await page.waitForTimeout(500);
  const half = await now(page);
  check(Math.abs(half.bus - TOUCH.level * 0.5) < 0.05, `turned down, the touch is softer (${half.bus.toFixed(2)} of ${TOUCH.level})`);
  await page.locator('#touchOn').uncheck();
  await page.waitForTimeout(300);
  await page.click('#soundsBtn');
  const off = await page.evaluate(() => window.videoRoom.state.session.feelOn);
  const pressed = await pressSea(page);
  check(off === false && pressed.feel === null && pressed.plays >= 1, `switched off, a press on the sea plays its notes again (${pressed.plays} note)`);
  check(pressed.marks.sea.kind === 'play', `and its mark says so (${pressed.marks.sea.kind})`);
  check(JSON.stringify(pressed.levels.slice(0, 2)) === JSON.stringify(before.levels.slice(0, 2)) && pressed.t > before.t, `the music and the place go on as they were (${before.levels.slice(0, 2).join(', ')} → ${pressed.levels.slice(0, 2).join(', ')})`);
  await page.click('#soundsBtn');
  await page.locator('#touchOn').check();
  await page.click('#soundsBtn');
  const again = await pressSea(page);
  check(again.feel?.material === 'water' && Math.abs(again.bus - TOUCH.level * 0.5) < 0.05, `switched on again, the sea is touched, at the level it was turned down to (${again.bus.toFixed(2)})`);
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const logged = await lastLog(page);
  const changes = logged.actions.filter((a) => a[1] === 'touch').map((a) => a.slice(2).join(' '));
  check(changes.join(', ') === 'level 50, off, on' && logged.feel?.length >= 1, `the log keeps each change (${changes.join(', ')}) and the touches (${logged.feel?.length})`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}
{
  // On a phone: two taps, and the music goes on.
  const { page, errors } = await open('&feel=1', { device: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } });
  await page.locator('#startLook').tap();
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await page.waitForTimeout(2500);
  const music = () => page.evaluate(() => ({ level: window.videoRoom.music.music.gain.value, t: window.videoRoom.music.sessionTime(), ending: window.videoRoom.state.ending }));
  const before = await music();
  await page.locator('#soundsBtn').tap();
  await page.waitForTimeout(300);
  const box = await page.evaluate(() => { const r = document.getElementById('touchOn').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
  check(box.top >= 0 && box.bottom <= 844, `on a phone the switch is on the screen as soon as Sounds is open (${Math.round(box.top)}–${Math.round(box.bottom)} px)`);
  await page.locator('#touchOn').tap();
  await page.waitForTimeout(1500);
  const after = await music();
  const off = await page.evaluate(() => window.videoRoom.state.session.feelOn);
  check(off === false && !after.ending && after.t > before.t + 1 && after.level === before.level, `a tap on Sounds and a tap on the switch turn the touch off, and the music goes on as it was (${before.level} → ${after.level})`);
  await shot(page, 'touch-sounds-phone');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the listener's last choice decides, not the link ----------
{
  // A link that starts the option on with the classic set, changed by the listener: first to the
  // other set, then off. What is shown is what is played, and what is logged.
  const { page, errors } = await open('&feel=classic');
  await page.selectOption('#feelSet', 'natural');
  const note = await page.evaluate(() => document.getElementById('feelNote').textContent);
  check(/as they were recorded/.test(note), `choosing the other set changes what the note says (“${note}”)`);
  await page.locator('#feel').uncheck();
  check(!(await shown(page, 'feelSetRow')) && !(await shown(page, 'feelNote')), 'switched off, the choice of set and its note go away');
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  check((await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'a session started then does not touch things, though the link asked for the classic set');
  const held = await pressSea(page);
  check(held.feel === null && held.gain === null && held.plays >= 1, `a press on the sea plays its notes (${held.plays} note)`);
  await page.keyboard.press('e');
  await page.waitForTimeout(300);
  const logged = await lastLog(page);
  check(logged.feel === undefined && logged.feelSet === undefined, 'and the log says nothing was touched');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}
{
  // The same link, with the listener choosing the other set and leaving the option on.
  const { page, errors } = await open('&feel=classic');
  await page.selectOption('#feelSet', 'natural');
  const needed = soundsOf(SCENES[0], 'natural');
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  const held = await pressSea(page);
  check(held.feel?.material === 'water' && held.sound === 'water', `the set the listener chose is the one played: the sea is heard as ${held.sound}`);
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
  check(offered.disabled && !offered.on && /not been prepared/.test(offered.label), `without its recordings the option is shown switched off on the start screen, cannot be switched on, and says why (“${offered.label}”)`);
  check(!(await shown(page, 'feelSetRow')), 'and offers no choice of set');
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  check((await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'a session then touches nothing, as the page said');
  const other = errors.filter((e) => !/status of 404/.test(e)); // (the missing list is reported by the browser)
  check(other.length === 0, `no other errors in the page${other.length ? `: ${other.join(' | ')}` : ''}`);
  await page.close();
}
{
  const { page, errors } = await open('&feel=0');
  await page.waitForTimeout(1500);
  check(!(await shown(page, 'feelRow')) && !(await shown(page, 'feelSetRow')), '?feel=0 does not offer the option at all');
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
  check(pressed.feel === null && pressed.gain === null && pressed.plays >= 1, `then a press plays the sea's notes as before, and nothing is touched (${pressed.plays} note)`);
  check(Object.values(pressed.marks).every((x) => x.kind === 'play'), `and every thing carries the mark of one that plays notes (${Object.values(pressed.marks).map((x) => x.kind).join(', ')})`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
