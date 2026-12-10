#!/usr/bin/env node
// Opens the page in Google Chrome and checks what the listener's hand does: the mouse pointer
// shows attention (a thing answers at once and sings; a sleeping thing stirs), a press that stays
// put plays a thing and wakes it, and pressing and dragging still turns the view.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/hand-check.mjs [screenshot.png]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const shot = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 6;
const GAP = 5;
const url = `${base}?debug=1&q=sd&arrive=${ARRIVE}&gap=${GAP}&settle=8&min=2&tutorial=0`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
const sessionTime = () => page.evaluate(() => window.videoRoom.music.sessionTime());
async function waitUntil(seconds) {
  while ((await sessionTime()) < seconds) await wait(100);
}
const turnTo = (id) => page.evaluate((id) => {
  const d = window.videoRoom.state.session.things.find((t) => t.id === id).dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z);
  lc.pitchObject.rotation.x = Math.asin(d.y);
}, id);
const yaw = () => page.evaluate(() => document.getElementById('camera').components['look-controls'].yawObject.rotation.y);
// Where a thing is in the window.
const screenOf = (id) => page.evaluate((id) => {
  const THREE = window.AFRAME.THREE;
  const scene = document.querySelector('a-scene');
  const th = window.videoRoom.state.session.things.find((t) => t.id === id);
  const eye = new THREE.Vector3();
  scene.camera.getWorldPosition(eye);
  const v = new THREE.Vector3(th.dir.x, th.dir.y, th.dir.z).multiplyScalar(50).add(eye).project(scene.camera);
  const rect = scene.canvas.getBoundingClientRect();
  return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
}, id);
const thing = (id) => page.evaluate((id) => {
  const s = window.videoRoom.state.session;
  const th = s.things.find((t) => t.id === id);
  return { state: th.state, att: th.att, actions: s.actions.filter((a) => a[1] === id) };
}, id);
const firstAfter = (actions, kind, t) => actions.find((a) => a[2] === kind && a[0] >= t - 0.05);

await page.goto(url);
await page.locator('.card').nth(0).click();
await page.evaluate(() => { document.getElementById('more').open = true; });
await page.locator('input[name="level"][value="low"]').check({ force: true });
await page.locator('input[name="look"][value="free"]').check({ force: true });
await page.waitForFunction(() => {
  const { music, state, instrumentsOf } = window.videoRoom;
  return instrumentsOf(state.scene).every((id) => music.bank.has(id));
}, null, { timeout: 60000 });
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
const ids = await page.evaluate(() => window.videoRoom.state.session.things.map((t) => t.id));
const [first, , , , last] = ids;
console.log(`things: ${ids.join(', ')}`);

// --- pointing ---
// The pointer rests on nothing, away from the edges (where the view would glide). From its first
// movement on, it is the pointer that shows attention, not the centre of the view.
await page.mouse.move(330, 90);
await waitUntil(ARRIVE + 0.6);
await turnTo(first);
await wait(900);
const idle = await page.evaluate(() => ({ source: window.videoRoom.state.session.source, auto: window.videoRoom.music.auto.gain.value }));
check(idle.source === 'pointer', `with a mouse, the pointer shows attention (${idle.source})`);
const quiet = await thing(first);
check(quiet.state === 'stirring', `the first thing is awake but nobody points at it, though it is in the middle of the view (${quiet.state}; ${JSON.stringify(quiet.actions)})`);
// The picture carries nothing on things nobody looks at: no light, no ring, no mark.
const drawn = () => page.evaluate(() => {
  const s = window.videoRoom.state.session;
  const marks = [...document.querySelectorAll('#marks .mark')];
  return s.things.map((th, i) => ({ id: th.id, glow: s.halos.items.get(th.id).mesh.material.uniforms.uGlow.value, mark: Number(marks[i]?.style.opacity || 0), uniforms: Object.keys(s.halos.items.get(th.id).mesh.material.uniforms) }));
});
const bare = await drawn();
check(bare.every((x) => x.glow < 0.03 && x.mark === 0), `nothing is drawn on things nobody looks at (${bare.map((x) => `${x.id} ${x.glow.toFixed(2)}/${x.mark}`).join(', ')})`);
check(bare.every((x) => x.uniforms.join() === 'uGlow'), 'and a thing\'s light has no ring to fill');

const at = await screenOf(first);
const pointedAt = await sessionTime();
await page.mouse.move(at.x, at.y, { steps: 4 });
await wait(2600);
const pointed = await thing(first);
const notice = firstAfter(pointed.actions, 'notice', pointedAt);
const sing = firstAfter(pointed.actions, 'sing', pointedAt);
check(notice && notice[0] - pointedAt < 0.7, `it answers the pointer at once (after ${notice ? (notice[0] - pointedAt).toFixed(1) : '–'} s)`);
check(sing && sing[0] - pointedAt < 1.9, `and sings while the pointer rests on it (after ${sing ? (sing[0] - pointedAt).toFixed(1) : '–'} s)`);
const lit = await page.evaluate((id) => {
  const s = window.videoRoom.state.session;
  const u = s.halos.items.get(id).mesh.material.uniforms;
  return { glow: u.uGlow.value, auto: window.videoRoom.music.auto.gain.value };
}, first);
check(lit.glow > 0.4, `a clear light has gathered on it (glow ${lit.glow.toFixed(2)})`);
const shown = (await drawn()).find((x) => x.id === first);
check(shown.mark === 1, 'and the thing under the pointer shows its mark, since nothing has been played yet');
check(lit.auto < 0.8 && idle.auto > 0.95, `the self-running layers step back while it sings (${idle.auto.toFixed(2)} → ${lit.auto.toFixed(2)})`);
if (shot) {
  // As the listener sees it: without the debug rings and values.
  await page.evaluate(() => { document.getElementById('markers').setAttribute('visible', false); document.getElementById('hud').style.visibility = 'hidden'; });
  await wait(150);
  await page.screenshot({ path: shot });
  await page.evaluate(() => { document.getElementById('markers').setAttribute('visible', true); document.getElementById('hud').style.visibility = ''; });
}

await page.mouse.move(330, 90, { steps: 4 });
await wait(2400);
check((await thing(first)).state === 'remembered', 'moving the pointer away lets it go');
const left = (await drawn()).find((x) => x.id === first);
check(left.glow < 0.12 && left.mark === 0, `and its light fades to a trace, its mark gone (glow ${left.glow.toFixed(2)})`);

// --- a sleeping thing ---
const asleep = await thing(last);
check(asleep.state === 'asleep', `the last thing is still asleep (${asleep.state})`);
await turnTo(last);
await wait(400);
const where = await screenOf(last);
const stirredAt = await sessionTime();
await page.mouse.move(where.x, where.y, { steps: 4 });
await wait(900);
const stir = firstAfter((await thing(last)).actions, 'stir', stirredAt);
check(stir && stir[0] - stirredAt < 0.7, `a sleeping thing stirs when pointed at (after ${stir ? (stir[0] - stirredAt).toFixed(1) : '–'} s)`);

// --- pressing and holding plays it, and wakes it ---
const yawBefore = await yaw();
const pressedAt = await sessionTime();
await page.mouse.down();
await wait(450); // longer than the hold delay, without moving
await page.mouse.move(where.x, where.y - 45, { steps: 5 }); // up: a higher note
await wait(250);
const held = await thing(last);
const plays = held.actions.filter((a) => a[2] === 'play' && a[0] >= pressedAt - 0.05);
check(plays.length >= 2, `a press that stays put plays the thing, and moving up plays another note (${plays.map((a) => a[3]).join(', ')})`);
check(plays.length >= 2 && plays[plays.length - 1][3] > plays[0][3], 'higher on the thing is a higher note');
check(Math.abs((await yaw()) - yawBefore) < 0.002, 'the view stays still while playing');
await page.mouse.up();
await wait(2200);
const after = await thing(last);
check(after.actions.some((a) => a[2] === 'wake' && a[0] >= pressedAt) && after.state === 'singing', `on release it wakes and carries on (${after.state})`);
// Now that playing has been done once, its mark is not shown again, even under the pointer.
await page.mouse.move(where.x + 2, where.y + 2, { steps: 2 });
await wait(600);
check((await drawn()).every((x) => x.mark === 0), 'once a thing has been played, the marks that say so are not shown again');

// --- the keys still turn the view while a press plays, and the playing goes on (the owner, 10
// December: holding a thing's notes while looking round with W A S D) ---
await page.mouse.move(where.x, where.y, { steps: 2 });
await page.mouse.down();
await wait(450);
const pitchOf = () => page.evaluate(() => document.getElementById('camera').components['look-controls'].pitchObject.rotation.x);
const beforeKeys = { yaw: await yaw(), pitch: await pitchOf(), plays: (await thing(last)).actions.filter((a) => a[2] === 'play').length };
await page.keyboard.down('d');
await wait(700);
await page.keyboard.up('d');
await page.keyboard.down('s');
await wait(900);
await page.keyboard.up('s');
await wait(200);
const withKeys = await thing(last);
const turned = Math.abs((await yaw()) - beforeKeys.yaw) * 57.3;
const tilted = Math.abs((await pitchOf()) - beforeKeys.pitch) * 57.3;
const morePlays = withKeys.actions.filter((a) => a[2] === 'play').length - beforeKeys.plays;
const stillHeld = await page.evaluate(() => window.videoRoom.state.session.touch?.th.id ?? null);
check(turned > 8 && tilted > 8, `while it plays, D turns the view and S tilts it (${turned.toFixed(0)}°, ${tilted.toFixed(0)}°)`);
check(stillHeld === last && morePlays >= 1, `and the press goes on playing ${last}: tilting moves the hand over it, and plays other notes (${morePlays} more)`);
await page.mouse.up();
await wait(300);

// --- dragging still turns the view ---
await page.mouse.move(640, 80, { steps: 3 });
await wait(300);
const yaw0 = await yaw();
await page.mouse.down();
await page.mouse.move(520, 80, { steps: 6 });
await wait(200);
await page.mouse.up();
await wait(300);
check(Math.abs((await yaw()) - yaw0) > 0.05, 'pressing on nothing and dragging turns the view');
// A drag that starts on a thing is still a drag, as long as the pointer moves straight away.
await turnTo(first);
await wait(400);
const p = await screenOf(first);
const before = (await thing(first)).actions.filter((a) => a[2] === 'play').length;
const yaw1 = await yaw();
await page.mouse.move(p.x, p.y, { steps: 2 });
await page.mouse.down();
await page.mouse.move(p.x + 140, p.y, { steps: 5 });
await wait(150);
await page.mouse.up();
await wait(300);
check(Math.abs((await yaw()) - yaw1) > 0.05 && (await thing(first)).actions.filter((a) => a[2] === 'play').length === before, 'a drag that starts on a thing turns the view and plays nothing');

check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
