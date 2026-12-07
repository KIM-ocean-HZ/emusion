#!/usr/bin/env node
// Opens the page in Google Chrome and checks that the picture shows the music (js/layers.js):
// it opens slightly muted, colour returns around a thing that sings, the notes of a singing thing
// rise as motes of light, and ?layers=0 shows the plain picture.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/layers-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 6;
const query = `q=sd&arrive=${ARRIVE}&gap=5&settle=8&min=2&tutorial=0`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

async function open(extra, level = 'medium') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(`${base}?${query}${extra}`);
  await page.locator('.card').nth(0).click();
  await page.evaluate(() => { document.getElementById('more').open = true; });
  await page.locator(`input[name="level"][value="${level}"]`).check({ force: true });
  await page.locator('input[name="look"][value="free"]').check({ force: true });
  await page.waitForFunction(() => {
    const { music, state, instrumentsOf } = window.videoRoom;
    return instrumentsOf(state.scene).every((id) => music.bank.has(id));
  }, null, { timeout: 60000 });
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
  await page.mouse.move(330, 90); // the pointer rests on nothing, away from the edges
  return { page, errors };
}

const sessionTime = (page) => page.evaluate(() => window.videoRoom.music.sessionTime());
async function waitUntil(page, seconds) {
  while ((await sessionTime(page)) < seconds) await page.waitForTimeout(100);
}
const turnTo = (page, id) => page.evaluate((id) => {
  const d = window.videoRoom.state.session.things.find((t) => t.id === id).dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z);
  lc.pitchObject.rotation.x = Math.asin(d.y);
}, id);

// How colourful the middle of the picture is (mean saturation, 0–1), drawn with the colour layer
// at the given strength: the same video frame can be drawn with and without it.
const saturation = (page, strength) => page.evaluate((strength) => {
  const scene = document.querySelector('a-scene');
  const { colour } = window.videoRoom.state.session;
  const u = colour.uniforms.uEmuStrength;
  const was = u.value;
  if (strength != null) u.value = strength;
  const hidden = [];
  // Only the video: the lights on things and the motes are not part of this measurement.
  scene.object3D.traverse((o) => { if ((o.isPoints || o.material?.uniforms?.uGlow) && o.visible) { o.visible = false; hidden.push(o); } });
  scene.renderer.render(scene.object3D, scene.camera);
  const gl = scene.renderer.getContext();
  const [w, h] = [240, 160];
  const px = new Uint8Array(4 * w * h);
  gl.readPixels((gl.drawingBufferWidth - w) >> 1, (gl.drawingBufferHeight - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const o of hidden) o.visible = true;
  u.value = was;
  let sum = 0;
  let light = 0;
  for (let i = 0; i < px.length; i += 4) {
    const hi = Math.max(px[i], px[i + 1], px[i + 2]);
    const lo = Math.min(px[i], px[i + 1], px[i + 2]);
    sum += hi ? (hi - lo) / hi : 0;
    light += hi;
  }
  return { saturation: sum / (w * h), light: light / (w * h) / 255 };
}, strength);

// ---- with the layers ----
{
  const { page, errors } = await open('');
  const made = await page.evaluate(() => {
    const s = window.videoRoom.state.session;
    return { colour: Boolean(s.colour), motes: Boolean(s.motes), strength: s.colour?.uniforms.uEmuStrength.value, wants: s.level.effects };
  });
  check(made.colour && made.motes && made.strength === made.wants.colour, `the session has both layers, as strong as its level says (colour ${made.strength})`);

  const ids = await page.evaluate(() => window.videoRoom.state.session.things.map((t) => t.id));
  await turnTo(page, ids[0]);
  await waitUntil(page, 4.5); // the picture has faded in; nothing is awake yet
  const plain = await saturation(page, 0);
  const muted = await saturation(page, null);
  check(plain.light > 0.05, `the video is showing (brightness ${plain.light.toFixed(2)})`);
  const ratio = muted.saturation / plain.saturation;
  check(ratio > 0.55 && ratio < 0.82, `the picture opens muted: ${(100 * ratio).toFixed(0)}% of its own colour where nothing has sung`);
  if (shots) await page.screenshot({ path: join(shots, 'layers-muted.png') });

  // Point at the first thing until it sings, and let it sing for a while.
  await waitUntil(page, ARRIVE + 0.6);
  const at = await page.evaluate((id) => {
    const THREE = window.AFRAME.THREE;
    const scene = document.querySelector('a-scene');
    const th = window.videoRoom.state.session.things.find((t) => t.id === id);
    const eye = new THREE.Vector3();
    scene.camera.getWorldPosition(eye);
    const v = new THREE.Vector3(th.dir.x, th.dir.y, th.dir.z).multiplyScalar(50).add(eye).project(scene.camera);
    const rect = scene.canvas.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }, ids[0]);
  await page.mouse.move(at.x, at.y, { steps: 4 });
  await page.waitForFunction((id) => window.videoRoom.state.session.things.find((t) => t.id === id).state === 'singing', ids[0], { timeout: 8000 });
  await page.waitForTimeout(7000);
  const woken = await page.evaluate(() => {
    const s = window.videoRoom.state.session;
    const life = s.motes.life.array;
    const t = window.videoRoom.music.sessionTime();
    let alive = 0;
    let born = 0;
    for (let i = 0; i < life.length; i += 3) {
      if (life[i] > -50) born++;
      if (life[i] <= t && t <= life[i] + life[i + 1]) alive++;
    }
    return { wake: s.colour.wake[0], place: s.colour.place, born, alive, state: s.things[0].state };
  });
  check(woken.wake > 0.8, `colour has come to the thing that sings (${woken.wake.toFixed(2)} of full)`);
  check(woken.place > 0.02 && woken.place < 0.6, `and the whole place has warmed a little with it (${woken.place.toFixed(2)})`);
  const sung = await saturation(page, null);
  const sungPlain = await saturation(page, 0);
  const back = sung.saturation / sungPlain.saturation;
  check(back > 0.93, `around it the picture has its colour back: ${(100 * back).toFixed(0)}% of its own`);
  check(woken.born >= 3 && woken.alive >= 1, `its notes rise as motes of light (${woken.born} so far, ${woken.alive} in the air)`);
  if (shots) await page.screenshot({ path: join(shots, 'layers-singing.png') });
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---- the most stressed level: a fainter colour layer and no motes ----
{
  const { page, errors } = await open('', 'high');
  const made = await page.evaluate(() => {
    const s = window.videoRoom.state.session;
    return { strength: s.colour?.uniforms.uEmuStrength.value, motes: Boolean(s.motes) };
  });
  check(made.strength === 0.5 && !made.motes, `a very stressed listener gets a fainter colour layer and no motes (colour ${made.strength})`);
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---- without them ----
{
  const { page, errors } = await open('&layers=0');
  await waitUntil(page, 4.5);
  const off = await page.evaluate(() => {
    const s = window.videoRoom.state.session;
    return { colour: Boolean(s.colour), motes: Boolean(s.motes), key: document.getElementById('sphere').getObject3D('mesh').material.customProgramCacheKey() };
  });
  check(!off.colour && !off.motes && off.key !== 'emusion-colour', '?layers=0 shows the plain picture: the video sphere keeps its own shader');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
