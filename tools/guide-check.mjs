#!/usr/bin/env node
// Opens the page in Google Chrome with "Guide me" and watches the first minute and a quarter of
// the model performance: the view rests, then turns where it can be seen (never dark, never pushed
// in), each thing sings when the written arrangement says so, the line at the foot of the picture
// says when the view will move and to what, a press plays without stopping the guide, and a drag
// takes over at once.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/guide-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const shots = process.argv[2];
const sceneIndex = Number(process.env.SCENE || 0);
const base = process.env.URL || 'http://localhost:8080/';
const WATCH = 76; // seconds of the session to watch

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };

await page.goto(`${base}?q=sd&min=3&tutorial=0`);
await page.locator('.card').nth(sceneIndex).click();
await page.evaluate(() => { document.getElementById('more').open = true; });
await page.locator('input[name="look"][value="guide"]').check({ force: true });
await page.waitForFunction(() => {
  const { music, state, instrumentsOf } = window.videoRoom;
  return instrumentsOf(state.scene).every((id) => music.bank.has(id));
}, null, { timeout: 60000 });
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });

const plan = await page.evaluate(() => {
  const { state, explorer } = window.videoRoom;
  const s = state.session;
  return {
    cues: s.cues,
    moves: explorer.guide.moves.map((m) => ({ kind: m.kind, t0: m.t0, t1: m.t1 })),
    things: s.things.map((t) => ({ id: t.id, wakeAt: t.wakeAt })),
    guided: explorer.guided,
  };
});
console.log(`arrangement: ${plan.cues.map((c) => `${c.id} ${c.from.toFixed(0)}–${c.to.toFixed(0)}`).join(', ')}`);
console.log(`moves: ${plan.moves.map((m) => `${m.kind} ${m.t0.toFixed(0)}–${m.t1.toFixed(0)}`).join(', ')}`);
check(plan.guided, 'the session is guided');

// Watch it: the view, the darkness, the push-in and who is singing, four times a second.
const samples = [];
let dipShot = false;
for (;;) {
  const x = await page.evaluate(() => {
    const { state, music, explorer } = window.videoRoom;
    const lc = document.getElementById('camera').components['look-controls'];
    const fader = document.getElementById('fader').getObject3D('mesh');
    const line = document.getElementById('guideLine');
    const next = line.querySelector('.next');
    return {
      line: line.checkVisibility() ? { ticks: line.querySelectorAll('.stop').length, soon: line.querySelectorAll('.stop.soon').length, next: next.classList.contains('on') ? next.textContent : '' } : null,
      t: music.sessionTime(),
      yaw: lc.yawObject.rotation.y,
      pitch: lc.pitchObject.rotation.x,
      dark: fader ? fader.material.opacity : 0,
      zoom: document.querySelector('a-scene').camera.zoom,
      singing: state.session.things.filter((th) => th.state === 'singing').map((th) => th.id),
      guiding: explorer.guiding(),
    };
  });
  samples.push(x);
  if (!dipShot && x.dark > 0.6 && x.t > 5) { dipShot = true; await shot('guide-dip'); }
  if (x.t >= WATCH) break;
  await wait(250);
}
await shot('guide-rest');

const DEG = 180 / Math.PI;
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
let still = 0;
let seen = 0;
let fastest = 0;
for (let i = 1; i < samples.length; i++) {
  const [a, b] = [samples[i - 1], samples[i]];
  const dt = b.t - a.t;
  if (dt <= 0 || b.t < 4) continue; // the first seconds fade in from black
  const speed = (Math.hypot(wrap(b.yaw - a.yaw), b.pitch - a.pitch) * DEG) / dt;
  if (b.dark < 0.5) {
    seen += dt;
    if (speed < 0.2) still += dt;
    fastest = Math.max(fastest, speed);
  }
}
check(still / seen > 0.7, `the picture rests for most of the time (${(100 * still / seen).toFixed(0)}% of what was watched)`);
check(fastest < 21, `and turns where it can be seen, never fast (at most ${fastest.toFixed(1)}°/s)`);
// The owner, 10 December: it was tiring not to know when the view would move. The line says.
const lined = samples.filter((x) => x.t > 4);
check(lined.every((x) => x.line), 'the line at the foot of the picture is there throughout');
check(lined[0]?.line?.ticks === plan.moves.length, `with a tick for each move the guide will make (${lined[0]?.line?.ticks} of ${plan.moves.length})`);
for (const m of plan.moves.filter((q) => q.t0 > 8 && q.t0 < WATCH - 1)) {
  const told = samples.filter((x) => x.t >= m.t0 - 3.5 && x.t < m.t0 - 0.3);
  check(told.length && told.every((x) => x.line?.soon === 1 && /^Next: /.test(x.line.next)), `a few seconds before the move at ${m.t0.toFixed(0)} s, its tick brightens and says where to (“${told[told.length - 1]?.line?.next}”)`);
  const quiet = samples.filter((x) => x.t > m.t1 + 0.5 && x.t < m.t1 + 3);
  if (quiet.length) check(quiet.every((x) => !x.line?.next), 'and says nothing once the view has got there');
}
// The owner, 10 December: no dips to dark, and no push-in (the picture kept growing and shrinking).
const darkest = Math.max(...samples.filter((x) => x.t > 5).map((x) => x.dark));
check(plan.moves.every((m) => m.kind === 'pan') && darkest < 0.02, `every move is a turn that can be seen: the picture never goes dark (${darkest.toFixed(2)} at the darkest)`);
const zooms = samples.map((x) => x.zoom);
check(Math.max(...zooms) === 1 && Math.min(...zooms) === 1, 'and it is never pushed in: it does not grow and shrink'); 

// Each voice the arrangement has brought in so far did sing, soon after its cue.
for (const c of plan.cues.filter((q) => q.from + 4 < WATCH)) {
  const first = samples.find((x) => x.t >= c.from && x.singing.includes(c.id));
  check(first && first.t - c.from < 3.5, `${c.id} sings when the arrangement says so (${c.from.toFixed(0)} s: ${first ? `after ${(first.t - c.from).toFixed(1)} s` : 'never'})`);
}
const early = samples.filter((x) => x.t < plan.cues[0].from - 1 && x.singing.length);
check(early.length === 0, 'nothing sings before the arrangement begins');

// A press on a thing plays it, and the guide goes on.
const target = await page.evaluate(() => {
  const s = window.videoRoom.state.session;
  const scene = document.querySelector('a-scene');
  const THREE = window.AFRAME.THREE;
  const eye = new THREE.Vector3();
  scene.camera.getWorldPosition(eye);
  const rect = scene.canvas.getBoundingClientRect();
  const placed = s.things.map((th) => ({ th, v: new THREE.Vector3(th.dir.x, th.dir.y, th.dir.z).multiplyScalar(50).add(eye).project(scene.camera) }))
    .filter(({ v }) => Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.8 && v.z < 1)
    .sort((a, b) => Math.hypot(a.v.x, a.v.y) - Math.hypot(b.v.x, b.v.y));
  const p = placed[0];
  return p ? { id: p.th.id, x: rect.left + ((p.v.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.v.y) / 2) * rect.height } : null;
});
if (target) {
  const plays = () => page.evaluate(() => window.videoRoom.state.session.actions.filter((a) => a[2] === 'play').length);
  const played = await plays();
  await page.mouse.move(target.x, target.y);
  await page.mouse.down();
  await wait(800);
  const during = await page.evaluate(() => window.videoRoom.explorer.guiding());
  await page.mouse.up();
  await wait(300);
  const after = await page.evaluate(() => window.videoRoom.explorer.guiding());
  check((await plays()) > played && during && after, `a press on ${target.id} plays it, and the guide goes on (guiding during the press: ${during}, after: ${after})`);
} else {
  check(false, 'a thing in the picture to press while the guide goes on');
}

// A drag takes over at once; the arrangement plays on.
const before = samples[samples.length - 1];
await page.mouse.move(640, 90);
await page.mouse.down();
await page.mouse.move(420, 90, { steps: 8 });
await page.mouse.up();
await wait(400);
const taken = await page.evaluate(() => ({
  guiding: window.videoRoom.explorer.guiding(),
  yaw: document.getElementById('camera').components['look-controls'].yawObject.rotation.y,
  dark: document.getElementById('fader').getObject3D('mesh').material.opacity,
}));
check(!taken.guiding && Math.abs(wrap(taken.yaw - before.yaw)) * DEG > 5 && taken.dark < 0.05, 'dragging takes the view from the guide at once');

check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
