#!/usr/bin/env node
// Opens the page in Google Chrome with Up close on (js/feel.js) and checks that things come close
// to the listener without anything being pressed: a thing the pointer (or the view) rests on comes
// close after a moment, its own close-up recording heard softly near the ears and crossing between
// them, with nothing else turned down; it goes by itself and does not come straight back; a sway
// across it is answered (louder, and from the side the pointer is on); looking away lets it go;
// dry leaves answer each pass with a rustle of their own; a thing with no material never comes
// close; a press still plays notes. Then: the guide brings things close by itself; the classic set
// plays other recordings; the Sounds panel can turn it down and off (on a phone too); a sway of the
// view on a phone carries it from ear to ear; what the listener last chose decides, not the link;
// without its recordings it says so; ?feel=0 leaves it out; without it nothing comes close.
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
const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } };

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
// Turns to a thing and rests the pointer on it; returns where it is in the window.
async function restOn(page, id) {
  await turnTo(page, id);
  await page.waitForTimeout(400);
  const at = await screenOf(page, id);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  return at;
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

// ---------- coming close by itself ----------
{
  const { page, errors } = await open('&feel=1');
  const offered = await page.evaluate(() => ({
    row: document.getElementById('feelRow').checkVisibility(),
    on: document.getElementById('feel').checked,
    note: document.getElementById('feelNote').hidden ? '' : document.getElementById('feelNote').textContent,
  }));
  check(offered.row && offered.on, 'Up close is offered on the start screen where its recordings are prepared, and ?feel=1 switches it on');
  check(/freetousesounds\.com.*CC BY-SA 3\.0/.test(offered.note), `the recordings' makers are credited as their licences ask (“${offered.note}”)`);
  const needed = [...new Set(Object.values(FEEL.beach))];
  await page.waitForFunction((ids) => ids.every((id) => window.videoRoom.feelBank.has(id)), needed, { timeout: 30000 });
  await begin(page);
  await page.mouse.move(330, 90);
  await waitUntil(page, ARRIVE + 1);

  // The sea: rest the pointer on it, and nothing else.
  const sea = await restOn(page, 'sea');
  const restedAt = await sessionTime(page);
  const before = await now(page);
  await page.waitForTimeout(1200);
  const glance = await now(page);
  check(glance.feel === null, `a glance is not enough: after ${(glance.t - restedAt).toFixed(1)} s nothing has come close`);
  const close = await waitFor(page, (x) => x.feel, TOUCH.settle + 2);
  const after = close.t - restedAt;
  check(close.feel?.thing === 'sea' && close.feel.by === 'look' && after >= TOUCH.settle - 0.2 && after <= TOUCH.settle + 1.2,
    `the sea, rested on, comes close by itself ${after.toFixed(1)} s later (${JSON.stringify(close.feel)})`);
  await page.waitForTimeout(400);
  const heard = await now(page);
  check(heard.rms > 0.002 && heard.gain > 0.2 && heard.gain <= 1, `its water is heard near the ears at once, softly (gain ${heard.gain.toFixed(2)}, sounding at ${heard.rms.toFixed(4)})`);
  check(JSON.stringify(heard.levels) === JSON.stringify(before.levels), `nothing else is turned down for it (music and place ${before.levels.join(', ')} → ${heard.levels.join(', ')})`);
  check(heard.plays === 0, 'and nothing was pressed: no notes were played');

  // A sway of the pointer across it is answered: louder, and from the side the pointer is on.
  let loudest = heard;
  for (let k = 0; k < 6; k++) {
    await page.mouse.move(sea.x + (k % 2 ? -90 : 90), sea.y + 8, { steps: 8 });
    const x = await now(page);
    if ((x.gain ?? 0) > loudest.gain) loudest = x;
  }
  check(loudest.gain > heard.gain + 0.2, `a sway across it makes it louder (gain ${heard.gain.toFixed(2)} → ${loudest.gain.toFixed(2)})`);
  await page.mouse.move(sea.x - 110, sea.y, { steps: 6 });
  await page.waitForTimeout(400);
  const left = (await now(page)).pan;
  await page.mouse.move(sea.x + 110, sea.y, { steps: 6 });
  await page.waitForTimeout(400);
  const right = (await now(page)).pan;
  check(left < right - 0.15 && Math.abs(left) <= TOUCH.pan && Math.abs(right) <= TOUCH.pan, `and it is heard on the side the pointer is on, never hard over (${left.toFixed(2)} on the left, ${right.toFixed(2)} on the right)`);
  await page.mouse.move(sea.x, sea.y, { steps: 4 });
  await shot(page, 'close-sea');

  // It goes by itself, and does not come straight back.
  const gone = await waitFor(page, (x) => !x.feel, TOUCH.guide + 2);
  const logged = gone.felt[gone.felt.length - 1];
  check(gone.feel === null && logged?.[1] === 'sea' && logged[4] === 'look' && logged[3] >= TOUCH.guide - 1.5,
    `it goes by itself after a few seconds, and is in the log (${JSON.stringify(logged)})`);
  await page.waitForTimeout(TOUCH.rest * 1000 + 500);
  check((await now(page)).feel === null, `still rested on, it does not come straight back (not for ${TOUCH.again} s)`);
  check(JSON.stringify((await now(page)).levels) === JSON.stringify(before.levels), 'the music and the place were never turned down');

  // The rocks: a surface, heard as the slow hand crosses it. Looking away lets it go.
  await restOn(page, 'rocks');
  const rocks = await waitFor(page, (x) => x.feel?.thing === 'rocks', TOUCH.settle + 2);
  let rocksPeak = 0;
  for (let k = 0; k < 14; k++) {
    await page.waitForTimeout(150);
    rocksPeak = Math.max(rocksPeak, (await now(page)).gain ?? 0);
  }
  check(rocks.feel?.material === 'stones' && rocksPeak > 0.3, `the rocks come close too, and the slow hand crossing them is heard (${MATERIALS.stones.what}; gain up to ${rocksPeak.toFixed(2)})`);
  await page.mouse.move(330, 90, { steps: 6 });
  await page.waitForTimeout(900);
  const away = await now(page);
  check(away.gain !== null && away.gain < 0.03, `looking away lets it go (gain ${away.gain?.toFixed(3)})`);
  const ended = await waitFor(page, (x) => !x.feel, 3);
  check(ended.feel === null && ended.t < rocks.t + TOUCH.guide - 1, 'and soon ends it');

  // The palms: dry leaves, which answer each crossing of the slow hand, and each pass of a sway,
  // with a rustle of their own.
  await page.waitForTimeout(TOUCH.rest * 1000);
  const palms = await restOn(page, 'palms-left');
  const leaves = await waitFor(page, (x) => x.feel?.thing === 'palms-left', TOUCH.settle + 2);
  check(leaves.feel?.material === 'dry-leaves' && !leaves.steady, 'the palms come close as dry leaves, with no steady sound of their own');
  await page.waitForTimeout(TOUCH.turn * 1000 + 300);
  const byHand = (await now(page)).rustles;
  check(byHand >= 1, `the slow hand crossing them sets off rustles (${byHand})`);
  for (let k = 0; k < 4; k++) await page.mouse.move(palms.x + (k % 2 ? -70 : 70), palms.y, { steps: 10 });
  const swayed = await now(page);
  check(swayed.rustles - byHand >= 3, `and each pass of a sway is answered by one (${swayed.rustles - byHand} for four passes)`);
  const times = await page.evaluate(() => window.rustles);
  const closest = Math.min(...times.slice(1).map((x, i) => x - times[i]));
  check(closest >= TOUCH.gap - 0.02, `never piled on one another (${closest.toFixed(2)} s apart at the closest)`);
  await page.mouse.move(330, 90, { steps: 4 });

  // The sun has no material: it never comes close. A press on it plays its notes.
  await waitFor(page, (x) => !x.feel, TOUCH.guide);
  await page.waitForTimeout(TOUCH.rest * 1000);
  const sun = await restOn(page, 'sun');
  await page.waitForTimeout((TOUCH.settle + 1.5) * 1000);
  const onSun = await now(page);
  check(onSun.feel === null, 'the sun, rested on, never comes close: it has no sound of its own');
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const pressed = await now(page);
  check(pressed.plays >= 1 && pressed.feel === null, `a press plays notes, as without Up close (${pressed.plays} note)`);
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
  await restOn(page, 'sea');
  const close = await waitFor(page, (x) => x.feel, TOUCH.settle + 2);
  await page.waitForTimeout(500);
  const heard = await now(page);
  check(close.feel?.material === 'water' && heard.sound === 'water-classic' && heard.rms > 0.002, `the sea is still water, heard as its classic recording (${heard.sound}, sounding at ${heard.rms.toFixed(4)})`);
  check(Math.abs(heard.bus - TOUCH.level * 1.5) < 1e-6, `?touch=1.5 makes it half as loud again (${heard.bus})`);
  check((await page.evaluate(() => window.videoRoom.state.session.feelSet)) === 'classic', 'and the session remembers which set it played, for the log');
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
  await restOn(page, 'sea');
  await page.waitForTimeout((TOUCH.settle + 1.5) * 1000);
  const off = await now(page);
  check(off.feel === null && (await page.evaluate(() => window.videoRoom.state.session.feelOn)) === false, 'switched off, the sea rested on does not come close');
  check(JSON.stringify(off.levels) === JSON.stringify(before.levels) && off.t > before.t, `the music and the place go on as they were (${before.levels.join(', ')} → ${off.levels.join(', ')})`);
  await page.mouse.move(330, 90);
  await page.click('#soundsBtn');
  await page.locator('#touchOn').check();
  await page.click('#soundsBtn');
  await restOn(page, 'sea');
  const again = await waitFor(page, (x) => x.feel, TOUCH.settle + 2);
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
  // The view rests on the sea: it comes close by itself.
  await turnTo(page, 'sea');
  const close = await waitFor(page, (x) => x.feel, TOUCH.settle + 2.5);
  check(close.feel?.thing === 'sea' && close.feel.by === 'look' && close.source === 'view', `on a phone, the sea the view rests on comes close by itself (${JSON.stringify(close.feel)})`);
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
  check(Math.max(...pans) - Math.min(...pans) > 0.3, `swaying the view carries it from ear to ear (pan ${Math.min(...pans).toFixed(2)} to ${Math.max(...pans).toFixed(2)})`);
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
  await restOn(page, 'sea');
  await page.waitForTimeout((TOUCH.settle + 1.5) * 1000);
  check((await now(page)).feel === null, 'the sea rested on does not come close');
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
  await restOn(page, 'sea');
  await waitFor(page, (x) => x.feel, TOUCH.settle + 2);
  await page.waitForTimeout(300);
  const heard = await now(page);
  check(heard.feel?.material === 'water' && heard.sound === 'water', `the set the listener chose is the one played: the sea is heard as ${heard.sound}`);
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
  await restOn(page, 'sea');
  await page.waitForTimeout((TOUCH.settle + 1.5) * 1000);
  const rested = await now(page);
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
