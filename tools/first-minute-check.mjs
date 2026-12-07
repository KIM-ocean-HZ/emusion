#!/usr/bin/env node
// Opens the page in Google Chrome as a first-time visitor and walks through the first-minute
// guide: look around, rest the pointer on the light, hear it answer, let go, play it. Then
// checks that the session carries on as an ordinary one and that the guide is not shown again.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/first-minute-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const words = () => page.evaluate(() => {
  const el = document.getElementById('coach');
  return el.hidden || el.classList.contains('gone') ? '' : document.getElementById('coachText').textContent;
});
const waitWords = async (pattern, seconds) => {
  for (let i = 0; i < seconds * 5; i++) {
    const w = await words();
    if (pattern.test(w)) return w;
    await wait(200);
  }
  return null;
};
const state = () => page.evaluate(() => {
  const s = window.videoRoom.state.session;
  return {
    step: s.tutorial?.step ?? null,
    things: s.things.map((t) => ({ id: t.id, state: t.state, wakeAt: t.wakeAt })),
    auto: window.videoRoom.music.auto.gain.value,
    t: window.videoRoom.music.sessionTime(),
  };
});
const turnTo = (id) => page.evaluate((id) => {
  const d = window.videoRoom.state.session.things.find((t) => t.id === id).dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z);
  lc.pitchObject.rotation.x = Math.asin(d.y);
}, id);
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

await page.goto(`${base}?q=sd&min=2`);
await wait(600);
await shot('1-start-screen');
const startScreen = await page.evaluate(() => {
  const inView = (id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight;
  };
  return {
    teach: document.getElementById('teach').checked,
    mixerShown: document.getElementById('mixer').checkVisibility(),
    lookShown: document.querySelector('input[name="look"]').checkVisibility(),
    startInView: inView('startLook'),
  };
});
check(startScreen.teach, 'a first visit is offered the first-minute guide');
check(!startScreen.mixerShown && !startScreen.lookShown, 'the sounds, the way of looking and the length are tucked under "More settings"');
check(startScreen.startInView, 'Start is in view without scrolling');

await page.locator('.card').nth(0).click();
await page.waitForFunction(() => {
  const { music, state, instrumentsOf } = window.videoRoom;
  return instrumentsOf(state.scene).every((id) => music.bank.has(id));
}, null, { timeout: 60000 });
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
// Away from the first thing, with the pointer resting on nothing.
await page.evaluate(() => { document.getElementById('camera').components['look-controls'].yawObject.rotation.y = Math.PI; });
await page.mouse.move(330, 90);

const first = await waitWords(/drag/i, 4);
check(Boolean(first), `it opens by asking the listener to look around ("${first}")`);
await wait(3500);
await shot('2-look-around');
let s = await state();
check(s.step === 'look' && s.things.every((t) => t.state === 'asleep'), `nothing wakes before the listener has looked around (${s.t.toFixed(1)} s in, step ${s.step})`);
check(s.auto < 0.5, `the self-running layers are kept low meanwhile (${s.auto.toFixed(2)})`);

// Two drags across empty sky: about 60° in all.
for (let i = 0; i < 2; i++) {
  await page.mouse.move(700, 80);
  await page.mouse.down();
  await page.mouse.move(400, 80, { steps: 12 });
  await page.mouse.up();
  await wait(500);
}
const second = await waitWords(/light/i, 12);
check(Boolean(second), `after turning, and once the first thing has woken, it points to the light ("${second}")`);
s = await state();
check(s.things[0].state !== 'asleep' && s.things.slice(1).every((t) => t.state === 'asleep'), `only the first thing is awake (${s.things.map((t) => t.state).join(', ')})`);

await turnTo(s.things[0].id);
await page.mouse.move(330, 90);
await wait(900);
const glow = await page.evaluate(() => {
  const ss = window.videoRoom.state.session;
  return ss.halos.items.get(ss.things[0].id).mesh.material.uniforms.uGlow.value;
});
check(glow > 0.3, `its light stands out (glow ${glow.toFixed(2)})`);
await shot('3-the-light');

const at = await screenOf(s.things[0].id);
await page.mouse.move(at.x, at.y, { steps: 5 });
const third = await waitWords(/heard you/i, 6);
check(Boolean(third), `resting the pointer on it makes it sing, and the guide says so ("${third}")`);
await shot('4-it-heard-you');
const fourth = await waitWords(/drifts back/i, 8);
check(Boolean(fourth), `then it teaches letting go ("${fourth}")`);
await page.mouse.move(330, 90, { steps: 5 });
const fifth = await waitWords(/press and hold/i, 8);
check(Boolean(fifth), `and, once let go, playing ("${fifth}")`);
await page.mouse.move(at.x, at.y, { steps: 5 });
await page.mouse.down();
await wait(500);
await page.mouse.up();
await page.waitForFunction(() => !window.videoRoom.state.session.tutorial, null, { timeout: 12000 }).catch(() => {});
await wait(1200);
s = await state();
check(s.step === null, 'after a first note the guide is finished');
check(await page.evaluate(() => document.getElementById('coach').hidden), 'and its words are gone');
check(s.things.slice(1).every((t) => Number.isFinite(t.wakeAt) && t.wakeAt > s.t - 3), `the other things now wake in turn (at ${s.things.slice(1).map((t) => t.wakeAt.toFixed(0)).join(', ')} s; now ${s.t.toFixed(0)} s)`);
const log = await page.evaluate(() => window.videoRoom.state.session.actions.find((a) => a[1] === 'tutorial'));
check(log && /look>point>heard>release>play/.test(log[3]), `the session log records the steps taken (${log?.[3]})`);
check(await page.evaluate(() => localStorage.getItem('emusionTutorialSeen') === '1'), 'the device remembers that the guide has been seen');

// A second visit: no guide, the short hint instead.
await page.reload();
await wait(500);
check(!(await page.evaluate(() => document.getElementById('teach').checked)), 'on the next visit the guide is not offered again (it can be switched back on under "More settings")');
await page.locator('.card').nth(0).click();
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
await wait(1500);
const again = await page.evaluate(() => ({
  coach: document.getElementById('coach').hidden,
  hint: !document.getElementById('lookHint').hidden,
  arrive: window.videoRoom.state.session.tl.arrive,
}));
check(again.coach && again.hint && again.arrive === 30, `a returning listener gets the short hint and the usual half-minute to settle (arrive ${again.arrive} s)`);

// "Very stressed" starts guided: the guide only says that the view moves by itself.
await page.goto(`${base}?q=sd&min=2&tutorial=1`);
await page.locator('.card').nth(0).click();
await page.locator('input[name="level"][value="high"]').check({ force: true });
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
const drift = await waitWords(/by itself/i, 4);
check(Boolean(drift), `a guided session only says that the view moves by itself ("${drift}")`);
await shot('5-guided');

check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
