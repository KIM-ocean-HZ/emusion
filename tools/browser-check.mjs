#!/usr/bin/env node
// Opens the page in Google Chrome, starts a short session, turns the view to the first thing in
// the scene and checks that it wakes, sings when looked at, lets go when the view turns away,
// that the picture and the sound are being analysed, and that sound comes out.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/browser-check.mjs [scene] [screenshot.png]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';

// Playwright comes from the app's dependencies (or from wherever PLAYWRIGHT_FROM, a package.json
// path, points: useful in a separate worktree without its own node_modules).
const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const sceneIndex = Number(process.argv[2] || 0);
const shot = process.argv[3];
const base = process.env.URL || 'http://localhost:8080/';
const ARRIVE = 14; // long enough to measure the sound before the first thing wakes
const url = `${base}?debug=1&q=sd&arrive=${ARRIVE}&gap=4&settle=8&min=1&tutorial=0`;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
const sessionTime = () => page.evaluate(() => window.videoRoom.music.sessionTime());
async function waitUntil(seconds) {
  while ((await sessionTime()) < seconds) await wait(200);
}

await page.goto(url);
await page.locator('.card').nth(sceneIndex).click();
// Let the scene's recorded instruments load first.
await page.waitForFunction(() => {
  const { music, state, instrumentsOf } = window.videoRoom;
  return instrumentsOf(state.scene).every((id) => music.bank.has(id));
}, null, { timeout: 60000 }).then(() => check(true, 'the recorded instruments load'), () => check(false, 'the recorded instruments load'));
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
await page.evaluate(() => {
  const m = window.videoRoom.music;
  window.__an = m.ctx.createAnalyser();
  window.__an.fftSize = 2048;
  m.master.connect(window.__an);
  // Left and right of the output, to check that turning moves the sound across the ears.
  const split = m.ctx.createChannelSplitter(2);
  m.master.connect(split);
  window.__lr = [0, 1].map((ch) => { const a = m.ctx.createAnalyser(); a.fftSize = 2048; split.connect(a, ch); return a; });
});
const turn = (yawDeg, pitchDeg = 0) => page.evaluate(([y, p]) => {
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = (y * Math.PI) / 180;
  lc.pitchObject.rotation.x = (p * Math.PI) / 180;
}, [yawDeg, pitchDeg]);
// Left minus right, in dB: of the whole output, of the nature sound above `highpass` Hz, or of
// one placed part of the place's sound.
const balance = (source, highpass) => page.evaluate(async ([source, highpass]) => {
  const m = window.videoRoom.music;
  let pair = window.__lr;
  let tap = null;
  if (highpass) {
    tap = m.ctx.createChannelSplitter(2);
    pair = [0, 1].map((ch) => {
      const hp = m.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = highpass;
      const a = m.ctx.createAnalyser();
      a.fftSize = 2048;
      tap.connect(hp, ch).connect(a);
      return a;
    });
    m.nature.connect(tap); // the nature sound only: placed music is meant to move as you turn
    await new Promise((r) => setTimeout(r, 150));
  }
  if (source) {
    tap = m.ctx.createChannelSplitter(2);
    m.place[source][0].panner.connect(tap);
    pair = [0, 1].map((ch) => { const a = m.ctx.createAnalyser(); a.fftSize = 2048; tap.connect(a, ch); return a; });
    await new Promise((r) => setTimeout(r, 150));
  }
  const buf = new Float32Array(2048);
  const sums = [0, 0];
  for (let i = 0; i < 15; i++) {
    pair.forEach((a, ch) => { a.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; sums[ch] += s; });
    await new Promise((r) => setTimeout(r, 60));
  }
  if (tap && source) m.place[source][0].panner.disconnect(tap);
  if (tap && highpass) m.nature.disconnect(tap);
  return 10 * Math.log10((sums[0] + 1e-12) / (sums[1] + 1e-12));
}, [source, highpass]);

const info = await page.evaluate(() => {
  const s = window.videoRoom.state.session;
  return { scene: s.scene.id, first: s.things[0].id, things: s.things.length, hasBands: Boolean(s.bands) };
});
console.log(`scene ${info.scene}; first thing: ${info.first}`);
check(info.hasBands, 'the video sound passes through the audio graph');

await wait(2500);
// The place's sound surrounds you and does not swing to one side as you turn; the parts of it
// that come from something visible (the sea, the stream) stay at that thing.
const anchored = await page.evaluate(() => {
  const { state, music } = window.videoRoom;
  const first = state.scene.sounds.find((x) => x.band); // the main recording, placed by its band
  const th = first && state.session.things.find((t) => t.id === first.at);
  return th ? { id: th.id, yaw: (Math.atan2(-th.dir.x, -th.dir.z) * 180) / Math.PI } : null;
});
await turn(0);
await wait(600);
const front = await balance();
// Everything except the placed band: mute it for this measurement.
// (Its base level is zeroed too, or the engine's attention updates would bring it back.)
const mutePlaced = (on) => page.evaluate((on) => {
  for (const z of Object.values(window.videoRoom.music.place || {}).flat()) {
    if (on) { z.saved = z.base; z.base = 0; z.level = -1; } else { z.base = z.saved; z.level = -1; }
    z.gain.gain.cancelScheduledValues(0);
    z.gain.gain.value = z.base;
  }
}, on);
await mutePlaced(true);
await wait(300);
// The recordings' own content moves (a bird calls on one side), so alternate the two headings a
// few times and compare their averages: a real swing with the head survives, content drift cancels.
const alternate = await page.evaluate(async () => {
  const m = window.videoRoom.music;
  const lc = document.getElementById('camera').components['look-controls'];
  const tap = m.ctx.createChannelSplitter(2);
  const pair = [0, 1].map((ch) => {
    const hp = m.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3000;
    const a = m.ctx.createAnalyser();
    a.fftSize = 2048;
    tap.connect(hp, ch).connect(a);
    return a;
  });
  m.nature.connect(tap);
  const buf = new Float32Array(2048);
  const sums = { front: [0, 0], right: [0, 0] };
  for (let round = 0; round < 6; round++) {
    for (const [name, yaw] of [['front', 0], ['right', -Math.PI / 2]]) {
      lc.yawObject.rotation.y = yaw;
      lc.pitchObject.rotation.x = 0;
      await new Promise((r) => setTimeout(r, 250));
      for (let i = 0; i < 4; i++) {
        pair.forEach((a, ch) => { a.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; sums[name][ch] += s; });
        await new Promise((r) => setTimeout(r, 50));
      }
    }
  }
  m.nature.disconnect(tap);
  const db = ([l, r]) => 10 * Math.log10((l + 1e-12) / (r + 1e-12));
  return { front: db(sums.front), right: db(sums.right) };
});
const frontHigh = alternate.front;
const rightHigh = alternate.right;
await turn(-90);
await wait(300);
await mutePlaced(false);
await wait(300);
const right = await balance();
// Leaves, birds and spray come from all around: they must not swing to one side with the head.
// (The whole output may lean towards a dominant placed source, such as the surf in front.)
check(Math.abs(frontHigh) < 3 && Math.abs(rightHigh - frontHigh) < 3, `nature sounds from all around do not swing to one side as you turn (above 3 kHz, without the placed band: left−right ${frontHigh.toFixed(1)} dB facing front, ${rightHigh.toFixed(1)} dB turned right)`);
console.log(`     (whole output: ${front.toFixed(1)} dB facing front, ${right.toFixed(1)} dB turned right)`);
if (anchored) {
  // Face the source, then turn 90° right of it: it must be centred, then in the left ear.
  await turn(anchored.yaw);
  await wait(600);
  const facing = await balance(anchored.id);
  await turn(anchored.yaw - 90);
  await wait(600);
  const turned = await balance(anchored.id);
  check(Math.abs(facing) < 2 && turned > 4, `the ${anchored.id}'s sound comes from the ${anchored.id} (left−right ${facing.toFixed(1)} dB facing it, ${turned.toFixed(1)} dB with it on your left)`);
}
await turn(180); // look away from the first thing until it wakes
const early = await page.evaluate(() => ({
  running: window.videoRoom.music.running,
  videoTime: document.getElementById('vid').currentTime,
  paused: document.getElementById('vid').paused,
}));
check(early.running, 'audio is running');
check(!early.paused && early.videoTime > 1, `the video plays (at ${early.videoTime.toFixed(1)} s)`);

await waitUntil(ARRIVE + 0.3);
const woke = await page.evaluate(() => window.videoRoom.state.session.things[0].state);
check(woke !== 'asleep', `the first thing wakes when the arrive part ends (${woke})`);
// Now turn the view to it.
await page.evaluate(() => {
  const d = window.videoRoom.state.session.things[0].dir;
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y = Math.atan2(-d.x, -d.z);
  lc.pitchObject.rotation.x = Math.asin(d.y);
});
const lookedAt = await sessionTime();
await waitUntil(lookedAt + 2.2);
const sang = await page.evaluate(() => {
  const s = window.videoRoom.state.session;
  const th = s.things[0];
  const v = window.videoRoom.music.voices[th.id];
  const notice = s.actions.find((a) => a[1] === th.id && a[2] === 'notice');
  const sing = s.actions.find((a) => a[1] === th.id && a[2] === 'sing');
  return { state: th.state, att: th.att, focus: v.focus, notice: notice?.[0], sing: sing?.[0] };
});
check(sang.notice != null && sang.notice - lookedAt < 0.6, `it answers the moment the gaze lands on it (after ${sang.notice != null ? (sang.notice - lookedAt).toFixed(1) : '–'} s)`);
check(sang.sing != null && sang.sing - lookedAt < 1.6, `and starts to sing soon after (after ${sang.sing != null ? (sang.sing - lookedAt).toFixed(1) : '–'} s)`);
check(sang.state === 'singing', `looking at it makes it sing (${sang.state}, attention ${sang.att.toFixed(2)})`);
check(sang.focus > 0.8, `its voice is brought close (focus ${sang.focus.toFixed(2)})`);

// Sound level at the output while it sings.
const rms = await page.evaluate(async () => {
  const an = window.__an;
  const buf = new Float32Array(an.fftSize);
  let peak = 0;
  for (let i = 0; i < 20; i++) {
    an.getFloatTimeDomainData(buf);
    let s = 0;
    for (const x of buf) s += x * x;
    peak = Math.max(peak, Math.sqrt(s / buf.length));
    await new Promise((r) => setTimeout(r, 100));
  }
  return peak;
});
check(rms > 0.002, `sound comes out (RMS ${rms.toFixed(4)})`);

const watched = await page.evaluate(() => {
  const s = window.videoRoom.state.session;
  return { ready: s.sampler.ready, brightness: s.brightness, low: s.levels.low, high: s.levels.high };
});
check(watched.ready && watched.brightness > 0, `the picture is analysed (brightness ${watched.brightness.toFixed(2)})`);
check(watched.low > 0 || watched.high > 0, `the sound is analysed (low ${watched.low.toFixed(4)}, high ${watched.high.toFixed(4)})`);
if (shot) await page.screenshot({ path: shot });

// Turn away: it should let go and be remembered.
await page.evaluate(() => {
  const lc = document.getElementById('camera').components['look-controls'];
  lc.yawObject.rotation.y += Math.PI;
  lc.pitchObject.rotation.x = 0;
});
await wait(2500);
const after = await page.evaluate(() => window.videoRoom.state.session.things[0].state);
check(after === 'remembered', `looking away lets it go into memory (${after})`);

const log = await page.evaluate(() => ({
  actions: window.videoRoom.state.session.actions.slice(0, 12),
  counts: window.videoRoom.music.counts,
}));
console.log('actions so far:', JSON.stringify(log.actions));
console.log('video events heard:', JSON.stringify(log.counts));
// The panel offers only this place's own sounds.
const offered = await page.evaluate(() => {
  const { state } = window.videoRoom;
  const rows = [...document.querySelectorAll('#mixerRows input[type=range]')].map((r) => r.dataset.id);
  return { rows, own: state.scene.sounds.map((x) => x.id) };
});
check(offered.rows.length >= 4 && offered.rows.every((id) => id === 'video' || offered.own.includes(id)), `the panel offers only this place's sounds (${offered.rows.join(', ')})`);
// Switching on one that is off by default makes it sound.
const added = await page.evaluate(async () => {
  const row = [...document.querySelectorAll('#mixerRows input[type=range]')].find((r) => r.dataset.id !== 'video' && Number(r.value) === 0);
  if (!row) return null;
  const id = row.dataset.id;
  row.value = 60;
  row.dispatchEvent(new Event('input'));
  await new Promise((r) => setTimeout(r, 2500));
  const { music, natureEls } = window.videoRoom;
  const an = music.ctx.createAnalyser();
  an.fftSize = 2048;
  music.natureGains[id].connect(an);
  let peak = 0;
  const buf = new Float32Array(2048);
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 150));
    an.getFloatTimeDomainData(buf);
    let s = 0;
    for (const x of buf) s += x * x;
    peak = Math.max(peak, Math.sqrt(s / buf.length));
  }
  return { id, playing: !natureEls[id].paused, rms: peak };
});
check(added && added.playing && added.rms > 0.0005, `a sound of the place switched on during the session plays (${added ? `${added.id}, rms ${added.rms.toFixed(4)}` : 'none is off by default'})`);
check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
