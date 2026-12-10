#!/usr/bin/env node
// Opens the page in Google Chrome and walks through the place that can be walked through
// (js/walks.js): a light on the path shows where it leads, a click walks there (the picture dips
// to dark and the next spot appears, with its own things, sounds and veil), one can walk back,
// and with "Guide me" the guide walks on by itself when its stay is over.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/walk-check.mjs [folder for screenshots]
//
// Needs the walk's videos (node tools/prepare-videos.mjs --only=silver-a,silver-b,silver-c),
// Google Chrome, and Playwright installed in this folder (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');
const { WALKING } = await import('../js/walks.js');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const Q = process.env.QUALITY || 'sd'; // sd, hd or uhd: the size of video to walk through

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const DEG = 180 / Math.PI;
const wrap = (a) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };

async function open(query, { look = 'free', level = 'medium' } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(`${base}?${query}`);
  const card = page.locator('.card', { hasText: 'Waterfall trail' });
  await card.click();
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
// Turns the view towards a point on the frame (u across, v down).
const turnTo = (page, u, v) => page.evaluate(([u, v]) => {
  const yaw = (0.5 - u) * 2 * Math.PI; // the middle of the frame is straight ahead
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = yaw;
  lc.pitchObject.rotation.x = (0.5 - v) * Math.PI * 0.6;
}, [u, v]);
// Where the light towards `to` is in the window.
const lightOf = (page, to) => page.evaluate((to) => {
  const scene = document.querySelector('a-scene');
  const s = window.videoRoom.state.session;
  const mesh = s.waymarks.items.get(to).mesh;
  const v = mesh.position.clone().project(scene.camera);
  const rect = scene.canvas.getBoundingClientRect();
  return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height, shown: s.waymarks.shown };
}, to);
const where = (page) => page.evaluate(() => {
  const { state, music, natureEls } = window.videoRoom;
  const s = state.session;
  const lc = document.getElementById('camera').components['look-controls'];
  const fader = document.getElementById('fader').getObject3D('mesh');
  return {
    t: music.sessionTime(),
    node: s.scene.node,
    scene: s.scene.id,
    engine: music.scene.id,
    video: document.getElementById('vid').currentSrc.split('/').pop(),
    things: s.things.map((th) => th.id),
    states: s.things.map((th) => th.state),
    voices: Object.keys(music.voices),
    nadir: s.colour?.uniforms.uEmuNadir.value,
    walking: Boolean(s.walking),
    dark: fader.material.opacity,
    zoom: document.querySelector('a-scene').camera.zoom,
    yaw: lc.yawObject.rotation.y,
    lights: s.lightsOn,
    links: [...s.waymarks.items.keys()],
    walked: s.walked,
    rows: [...document.querySelectorAll('#mixerRows .mixrow span')].map((x) => x.textContent),
    playing: Object.entries(natureEls).filter(([, el]) => !el.paused).map(([id]) => id).sort(),
    nature: music.nature.gain.value,
    videoSound: music.videoGain.gain.value,
    label: document.getElementById('waylabel').hidden ? null : document.getElementById('waylabel').textContent,
    cursor: document.querySelector('a-scene').canvas.style.cursor,
    actions: s.actions.filter((a) => a[2] === 'walk'),
  };
});
// How bright the middle of the drawn picture is (0–1): the video is really on the sphere.
const brightness = (page) => page.evaluate(() => {
  const scene = document.querySelector('a-scene');
  scene.renderer.render(scene.object3D, scene.camera);
  const gl = scene.renderer.getContext();
  const px = new Uint8Array(4 * 120 * 80);
  gl.readPixels((gl.drawingBufferWidth - 120) >> 1, (gl.drawingBufferHeight - 80) >> 1, 120, 80, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += Math.max(px[i], px[i + 1], px[i + 2]);
  return sum / (120 * 80) / 255;
});

// The brightness of the middle of the picture when looking straight down, with the veil as the
// place sets it and with the veil lifted.
async function underfoot(page) {
  const was = await page.evaluate(() => {
    const lc = document.getElementById('camera').components['look-controls'];
    const pose = [lc.yawObject.rotation.y, lc.pitchObject.rotation.x];
    lc.pitchObject.rotation.x = -Math.PI / 2;
    return pose;
  });
  await page.waitForTimeout(250); // the view turns on the next frame
  const seen = await page.evaluate(() => {
    const scene = document.querySelector('a-scene');
    const u = window.videoRoom.state.session.colour.uniforms.uEmuNadir;
    const nadir = u.value;
    const read = () => {
      scene.renderer.render(scene.object3D, scene.camera);
      const gl = scene.renderer.getContext();
      const px = new Uint8Array(4 * 120 * 80);
      gl.readPixels((gl.drawingBufferWidth - 120) >> 1, (gl.drawingBufferHeight - 80) >> 1, 120, 80, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += Math.max(px[i], px[i + 1], px[i + 2]);
      return sum / (120 * 80) / 255;
    };
    const veiled = read();
    u.value = 0;
    const bare = read();
    u.value = nadir;
    return { veiled, bare };
  });
  await page.evaluate(([yaw, pitch]) => {
    const lc = document.getElementById('camera').components['look-controls'];
    lc.yawObject.rotation.y = yaw;
    lc.pitchObject.rotation.x = pitch;
  }, was);
  return seen;
}

// ---------- walking by hand ----------
{
  const ARRIVE = 6;
  const { page, errors } = await open(`q=${Q}&min=4&tutorial=0&arrive=${ARRIVE}&gap=5`);
  const listed = await page.evaluate(() => ({
    place: document.querySelector('.card input:checked').parentElement.textContent,
    rows: [...document.querySelectorAll('#mixerRows .mixrow span')].map((x) => x.textContent),
    credit: document.getElementById('credit').textContent,
  }));
  check(/Waterfall trail/.test(listed.place) && /A walk/.test(listed.place), `the walk is listed among the places, and says that it is one (${listed.place.trim().replace(/\s+/g, ' ')})`);
  check(listed.rows.includes('The falls from afar') && /360 VR Explore/.test(listed.credit), 'with its first spot\'s sounds and its credit');
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 20000 });
  await page.mouse.move(330, 90);

  const a = await where(page);
  check(a.scene === 'silverfalls/trail' && a.video === `silver-a-${Q}.mp4`, `the session begins on the trail (${a.scene}, ${a.video})`);
  check(Math.abs(a.nadir - 0.17) < 1e-6, `what stands under the camera is veiled (the lowest ${Math.round(100 * a.nadir)}% of the frame)`);
  check(!a.lights, 'no light on the path yet: first the place');
  await waitUntil(page, 4.5); // the picture has faded in
  const feet = await underfoot(page);
  check(feet.veiled < 0.08 && feet.bare > feet.veiled + 0.1, `looking straight down there is a soft dark patch, not the person who filmed (brightness ${feet.veiled.toFixed(2)}; ${feet.bare.toFixed(2)} without the veil)`);
  if (shots) {
    await page.evaluate(() => { document.getElementById('camera').components['look-controls'].pitchObject.rotation.x = -0.95; });
    await page.waitForTimeout(300);
    await shot(page, 'walk-veil');
    await page.evaluate(() => { document.getElementById('camera').components['look-controls'].pitchObject.rotation.x = 0; });
  }
  await waitUntil(page, ARRIVE + 5.5);
  const mouthLink = { u: 0.835, v: 0.57 };
  await turnTo(page, mouthLink.u, mouthLink.v);
  await page.waitForTimeout(1600);
  const light = await lightOf(page, 'mouth');
  check(light.shown > 0.6, `then a light shows where the path leads on (${light.shown.toFixed(2)})`);
  await page.mouse.move(light.x, light.y, { steps: 5 });
  await page.waitForTimeout(500);
  const pointed = await where(page);
  check(pointed.label === 'Walk on, towards the falls' && pointed.cursor === 'pointer', `pointing at it says where it leads (“${pointed.label}”, cursor ${pointed.cursor || 'default'})`);
  await shot(page, 'walk-light');

  // A press that drags away from the light turns the view; it does not walk.
  await page.mouse.down();
  await page.mouse.move(light.x - 160, light.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const dragged = await where(page);
  check(!dragged.walking && Math.abs(wrap(dragged.yaw - pointed.yaw)) * DEG > 4, 'pressing and dragging from the light still turns the view');

  // A click on the light walks.
  await turnTo(page, mouthLink.u, mouthLink.v);
  await page.waitForTimeout(400);
  const again = await lightOf(page, 'mouth');
  const before = await where(page);
  const bright = await brightness(page);
  await page.mouse.move(again.x, again.y, { steps: 3 });
  await page.mouse.click(again.x, again.y);
  const clickedAt = await sessionTime(page);
  await page.waitForTimeout(900);
  const leaving = await where(page);
  check(leaving.walking && leaving.dark > 0.3 && leaving.zoom > 1.01, `a click on it sets off: the picture pushes in and darkens (dark ${leaving.dark.toFixed(2)}, zoom ${leaving.zoom.toFixed(3)})`);
  check(leaving.nature < 0.5 * before.nature, `and the place's sound steps back (${before.nature.toFixed(2)} → ${leaving.nature.toFixed(2)})`);
  await shot(page, 'walk-leaving');
  await page.waitForFunction(() => window.videoRoom.state.session.scene.node === 'mouth', null, { timeout: 20000 });
  const arrivedAt = await sessionTime(page);
  const b = await where(page);
  check(arrivedAt - clickedAt < 4, `the next spot is reached in ${(arrivedAt - clickedAt).toFixed(1)} s`);
  check(b.video === `silver-b-${Q}.mp4` && b.engine === 'silverfalls/mouth', `its video plays and the music has moved with it (${b.video}, ${b.engine})`);
  check(b.things.join() === 'falls,pool,valley' && b.voices.sort().join() === 'falls,pool,valley', `its own things have their voices (${b.things})`);
  check(Math.abs(b.nadir - 0.2) < 1e-6 && b.links.sort().join() === 'cavern,trail', `its own veil and its own ways on (${b.links})`);
  check(Math.abs(wrap(b.yaw - (0.5 - 0.6) * 2 * Math.PI)) * DEG < 1, 'the view faces the way the path arrives');
  check(b.rows.includes('Waterfall') && !b.rows.includes('The falls from afar') && b.rows.includes('The video\'s own sound'), `the sounds panel offers this spot's sounds (${b.rows.join(', ')})`);
  await page.waitForTimeout(2600);
  const c = await where(page);
  const brightNow = await brightness(page);
  check(!c.walking && c.dark < 0.02 && Math.abs(c.zoom - 1) < 1e-3, `the picture has come back (dark ${c.dark.toFixed(2)})`);
  check(brightNow > 0.08, `and it is the new video that is seen (brightness ${brightNow.toFixed(2)}; it was ${bright.toFixed(2)})`);
  check(c.playing.join() === 'chickadees,stream-trickle,waterfall,wind-pines', `only this spot's recordings play (${c.playing})`);
  check(Math.abs(c.nature - before.nature) < 0.05 && c.videoSound > 0.3, `and its sound has come up again (${c.nature.toFixed(2)}, the video's own ${c.videoSound.toFixed(2)})`);
  check(c.walked.length === 2 && c.walked[1][1] === 'mouth' && c.actions[0][3] === 'hand', `the walk is in the log (${JSON.stringify(c.walked)})`);
  await shot(page, 'walk-arrived');

  // The new things wake in turn, and the first sings when pointed at.
  await page.waitForFunction(() => window.videoRoom.state.session.things[0].state !== 'asleep', null, { timeout: 8000 });
  const firstAt = await page.evaluate(() => {
    const THREE = window.AFRAME.THREE;
    const scene = document.querySelector('a-scene');
    const th = window.videoRoom.state.session.things[0];
    const lc = document.getElementById('camera').components['look-controls'];
    lc.yawObject.rotation.y = Math.atan2(-th.dir.x, -th.dir.z);
    lc.pitchObject.rotation.x = Math.asin(th.dir.y);
    scene.camera.updateMatrixWorld(true);
    return true;
  });
  await page.waitForTimeout(300);
  check(firstAt, 'the first thing of the new spot has woken');
  await page.mouse.move(640, 360, { steps: 3 });
  await page.waitForFunction(() => window.videoRoom.state.session.things[0].state === 'singing', null, { timeout: 8000 }).catch(() => {});
  const sang = await where(page);
  check(sang.states[0] === 'singing', `and sings when pointed at (${sang.states[0]})`);

  // And back again.
  await page.mouse.move(330, 90);
  await waitUntil(page, arrivedAt + WALKING.lights + 0.6);
  const backLink = { u: 0.29, v: 0.6 };
  await turnTo(page, backLink.u, backLink.v);
  await page.waitForTimeout(1500);
  const back = await lightOf(page, 'trail');
  await page.mouse.move(back.x, back.y, { steps: 3 });
  await page.waitForTimeout(300);
  const backLabel = await where(page);
  check(backLabel.label === 'Walk back to the trail', `the way back has its own light (“${backLabel.label}”)`);
  await page.mouse.click(back.x, back.y);
  await page.waitForFunction(() => window.videoRoom.state.session.scene.node === 'trail', null, { timeout: 20000 });
  await page.waitForTimeout(2600);
  const d = await where(page);
  check(d.video === `silver-a-${Q}.mp4` && d.things.join() === 'falls,pool,cliff' && d.walked.length === 3 && !d.walking, `walking back works (${d.video}; ${JSON.stringify(d.walked)})`);
  const log = await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
    const all = JSON.parse(localStorage.getItem('videoRoomLog') || '[]');
    return all[all.length - 1] || null;
  });
  if (log) {
    check(log.scene === 'silverfalls' && log.walked.length === 3 && 'mouth/falls' in log.things && 'trail/falls' in log.things,
      `the session log names the walk and each spot's things (${Object.keys(log.things).join(', ')})`);
  } else {
    console.log('     (the log is kept under another key: not checked here)');
  }
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---------- the guide walks ----------
{
  // Two minutes: 100 s to share, so the guide stays 50 s on the trail and walks on to the mouth.
  const { page, errors } = await open(`q=${Q}&min=2&tutorial=0&arrive=6&settle=14`, { look: 'guide' });
  await page.click('#startLook');
  await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 20000 });
  const plan = await page.evaluate(() => {
    const { state, explorer } = window.videoRoom;
    const s = state.session;
    return { stay: s.stay, cues: s.cues, guided: explorer.guided, moves: explorer.guide.moves.map((m) => `${m.kind}@${m.t0.toFixed(0)}`) };
  });
  console.log(`     stay ${JSON.stringify(plan.stay)}; cues ${plan.cues.map((c) => `${c.id} ${c.from.toFixed(0)}–${c.to.toFixed(0)}`).join(', ')}; moves ${plan.moves.join(' ')}`);
  check(plan.guided && plan.stay.next === 'mouth' && plan.stay.to - plan.stay.from >= 45, `the guide plans its stay on the trail and the walk on (${(plan.stay.to - plan.stay.from).toFixed(0)} s, then ${plan.stay.next})`);
  check(plan.cues.every((c) => ['falls', 'pool'].includes(c.id)), 'the trail\'s own sections are what it plays');

  const samples = [];
  for (;;) {
    const x = await page.evaluate(() => {
      const { state, music, explorer } = window.videoRoom;
      const s = state.session;
      const lc = document.getElementById('camera').components['look-controls'];
      const next = document.querySelector('#guideLine .next');
      return {
        t: music.sessionTime(), node: s.scene.node, walking: Boolean(s.walking), by: s.walking?.by,
        next: next.classList.contains('on') && next.checkVisibility() ? next.textContent : '',
        dark: document.getElementById('fader').getObject3D('mesh').material.opacity,
        yaw: lc.yawObject.rotation.y, pitch: lc.pitchObject.rotation.x,
        singing: s.things.filter((th) => th.state === 'singing').map((th) => th.id),
        guiding: explorer.guiding(),
      };
    });
    samples.push(x);
    if (x.t >= plan.stay.to + 14) break;
    await page.waitForTimeout(250);
  }
  for (const c of plan.cues) {
    const first = samples.find((x) => x.node === 'trail' && x.t >= c.from && x.singing.includes(c.id));
    check(first && first.t - c.from < 3.5, `on the trail, ${c.id} sings on its cue (${c.from.toFixed(0)} s: ${first ? `after ${(first.t - c.from).toFixed(1)} s` : 'never'})`);
  }
  const set = samples.find((x) => x.walking);
  const reached = samples.find((x) => x.node === 'mouth');
  check(set && set.by === 'guide' && Math.abs(set.t - (plan.stay.to - 1.6)) < 1.2, `when the stay is over the guide walks on by itself (at ${set ? set.t.toFixed(1) : '–'} s; the stay ends at ${plan.stay.to.toFixed(1)})`);
  check(reached && Math.abs(reached.t - plan.stay.to) < 2.5, `and arrives at the mouth of the cavern on time (${reached ? reached.t.toFixed(1) : '–'} s)`);
  const told = set ? samples.filter((x) => x.t >= set.t - 3.5 && x.t < set.t - 0.3) : [];
  check(told.length && told.every((x) => /^Next: Walk on/.test(x.next)), `a few seconds before, the line at the foot of the picture says it will walk on (“${told[told.length - 1]?.next}”)`);
  const after = await page.evaluate(() => {
    const { state, explorer } = window.videoRoom;
    const s = state.session;
    return { stay: s.stay, cues: s.cues, start: explorer.guide.o.start, moves: explorer.guide.moves.map((m) => `${m.kind}@${m.t0.toFixed(0)}`), actions: s.actions.filter((a) => a[2] === 'walk') };
  });
  console.log(`     stay ${JSON.stringify(after.stay)}; cues ${after.cues.map((c) => `${c.id} ${c.from.toFixed(0)}–${c.to.toFixed(0)}`).join(', ')}; moves ${after.moves.join(' ')}`);
  check(after.stay.next === null && after.start > 0 && after.cues.length >= 2, 'there it plans the rest of the piece: the mouth\'s own sections, to the end');
  const firstCue = after.cues[0];
  const sangThere = samples.find((x) => x.node === 'mouth' && x.t >= firstCue.from && x.singing.includes(firstCue.id));
  check(sangThere && sangThere.t - firstCue.from < 3.5, `and its first voice enters a few seconds after arriving (${firstCue.id} at ${firstCue.from.toFixed(0)} s: ${sangThere ? `after ${(sangThere.t - firstCue.from).toFixed(1)} s` : 'never'})`);
  // While it can be seen, the picture never turns fast (it turns where it can be seen, and only
  // the walk itself goes dark: the owner's choices of 10 December).
  let fastest = 0;
  for (let i = 1; i < samples.length; i++) {
    const [p, q] = [samples[i - 1], samples[i]];
    const dt = q.t - p.t;
    if (dt <= 0 || q.t < 4 || q.dark > 0.5 || p.dark > 0.5) continue;
    fastest = Math.max(fastest, (Math.hypot(wrap(q.yaw - p.yaw), q.pitch - p.pitch) * DEG) / dt);
  }
  check(fastest < 21, `the view never turns fast while it can be seen (at most ${fastest.toFixed(1)}°/s)`);
  await shot(page, 'walk-guided');
  check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
