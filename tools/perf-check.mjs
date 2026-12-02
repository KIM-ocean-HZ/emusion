#!/usr/bin/env node
// Plays one scene for several minutes in Google Chrome (a visible window, so the real GPU and
// video decoder are used) and reports, every 30 seconds, what would make it stutter:
//
//   frames    animation frames, the slowest one, and how many took longer than 50 ms
//   video     frames the video player dropped, and times it ran out of data ("waiting")
//   audio     the longest pause between two audio render calls, and how many were longer
//             than 25 ms (a sign that the audio thread could not keep up)
//   nodes     Web Audio nodes created, and how many are still alive (not yet collected)
//   heap      JavaScript memory in use
//
// Halfway through it switches on extra nature sounds, as a listener would from the Sounds panel.
// The probe itself causes one long audio gap at session time 0 (starting an AudioWorklet moves
// the audio onto a new thread); audioMaxAt says when the longest gap was.
//
//   node serve.mjs --http &             (in this folder)
//   node tools/perf-check.mjs [scene] [minutes] [extra nature sounds]
//   e.g. node tools/perf-check.mjs 0 6 3
//
// Needs the videos, the nature recordings, Google Chrome, and Playwright installed in this folder (or
// PLAYWRIGHT_FROM=/path/to/package.json). Add &q=hd etc. through URL_EXTRA to force a quality.

import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const sceneIndex = Number(process.argv[2] || 0);
const minutes = Number(process.argv[3] || 6);
const extra = Number(process.argv[4] ?? 3);
const base = process.env.URL || 'http://localhost:8080/';
const url = `${base}?min=${minutes + 1}${process.env.URL_EXTRA || ''}`;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.env.HEADLESS === '1',
  args: ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

// Counts Web Audio nodes as the page makes them, and notices when they are garbage-collected.
await page.addInitScript(() => {
  const stats = { created: 0, alive: 0 };
  window.__nodes = stats;
  const gone = new FinalizationRegistry(() => { stats.alive--; });
  const proto = BaseAudioContext.prototype;
  for (const name of Object.getOwnPropertyNames(proto)) {
    if (!/^create(?!PeriodicWave|Buffer$)/.test(name)) continue;
    const original = proto[name];
    proto[name] = function counted(...args) {
      const node = original.apply(this, args);
      stats.created++;
      stats.alive++;
      gone.register(node, 0);
      return node;
    };
  }
  window.__frames = [];
  let last = 0;
  const tick = (t) => {
    if (last) window.__frames.push(t - last);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

await page.goto(url);
await page.locator('.card').nth(sceneIndex).click();
await page.waitForFunction(() => {
  const { music, state, instrumentsOf } = window.videoRoom;
  return instrumentsOf(state.scene).every((id) => music.bank.has(id));
}, null, { timeout: 60000 }).catch(() => {});
await page.click('#startLook');
await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 30000 });

// The audio-thread probe: an AudioWorklet that notes the wall-clock gap between render calls.
await page.evaluate(async () => {
  const code = `class Probe extends AudioWorkletProcessor {
    constructor() { super(); this.last = 0; this.max = 0; this.at = 0; this.over = 0; this.n = 0; }
    process() {
      const now = Date.now();
      if (this.last) { const g = now - this.last; if (g > this.max) { this.max = g; this.at = currentTime; } if (g > 25) this.over++; }
      this.last = now;
      if (++this.n % 375 === 0) { this.port.postMessage({ max: this.max, at: this.at, over: this.over }); this.max = 0; this.over = 0; }
      return true;
    }
  }
  registerProcessor('probe', Probe);`;
  const m = window.videoRoom.music;
  await m.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
  const probe = new AudioWorkletNode(m.ctx, 'probe');
  const silent = m.ctx.createGain();
  silent.gain.value = 0;
  probe.connect(silent).connect(m.ctx.destination);
  window.__audio = { max: 0, at: 0, over: 0 };
  window.__probeStart = m.sessionTime();
  probe.port.onmessage = (e) => {
    if (e.data.max > window.__audio.max) {
      window.__audio.max = e.data.max;
      window.__audio.at = Math.round(e.data.at - m.t0);
    }
    window.__audio.over += e.data.over;
  };
  window.__waiting = 0;
  document.getElementById('vid').addEventListener('waiting', () => { window.__waiting++; });
  window.__dropped = 0;
  window.__total = 0;
});

const take = () => page.evaluate(() => {
  const f = window.__frames.splice(0).sort((a, b) => a - b);
  const v = document.getElementById('vid');
  const q = v.getVideoPlaybackQuality();
  const out = {
    t: Math.round(window.videoRoom.music.sessionTime()),
    fps: Math.round(f.length / 30),
    p95: Math.round(f[Math.floor(f.length * 0.95)] || 0),
    maxFrame: Math.round(f[f.length - 1] || 0),
    slow: f.filter((x) => x > 50).length,
    dropped: q.droppedVideoFrames - window.__dropped,
    waiting: window.__waiting,
    audioMax: window.__audio.max,
    audioMaxAt: window.__audio.at,
    audioLate: window.__audio.over,
    created: window.__nodes.created,
    alive: window.__nodes.alive,
    heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6),
    nature: Object.entries(window.videoRoom.natureEls).filter(([, el]) => !el.paused).map(([id]) => id).join(','),
  };
  window.__dropped = q.droppedVideoFrames;
  window.__audio = { max: 0, at: 0, over: 0 };
  window.__waiting = 0;
  return out;
});

const rows = [];
const periods = Math.round((minutes * 60) / 30);
console.log(`(the audio probe started at session time ${(await page.evaluate(() => window.__probeStart)).toFixed(1)} s)`);
for (let i = 0; i < periods; i++) {
  if (i === Math.floor(periods / 2) && extra > 0) {
    const added = await page.evaluate((n) => {
      document.getElementById('soundsBtn').click();
      const off = [...document.querySelectorAll('#mixerRows input[type=checkbox]')]
        .filter((b) => !b.checked && b.dataset.id !== 'video').slice(0, n);
      for (const b of off) { b.checked = true; b.dispatchEvent(new Event('change')); }
      document.getElementById('soundsBtn').click();
      return off.map((b) => b.dataset.id);
    }, extra);
    console.log(`-- switched on: ${added.join(', ')}`);
  }
  await page.waitForTimeout(30000);
  const r = await take();
  rows.push(r);
  console.log(JSON.stringify(r));
}
if (errors.length) console.log('page errors:', errors);
await browser.close();
