#!/usr/bin/env node
// Opens the live scene in Google Chrome and checks, against the real streams and weather, that
// the live players start, the weather arrives, the music follows the world clock, the place you
// look at wakes, sings and is heard louder than the others, and lets go when you look away.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/live-browser-check.mjs [screenshot-prefix]
//
// Needs Google Chrome, Playwright (installed in this folder, or in the one named by PLAYWRIGHT_FROM, as for
// tools/browser-check.mjs) and a network connection. Live streams come and go, so a stream that has
// ended is reported, not failed, as long as four of the six play.

import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium } = require('playwright');

const shot = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';
const url = `${base}live.html?debug=1&arrive=6&gap=4&settle=8&min=1`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  // YouTube's own frames log their own errors; only this page's count.
  if (m.type() === 'error' && (m.location().url || '').startsWith(base)) errors.push(`console: ${m.text()}`);
});

const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
const sessionTime = () => page.evaluate(() => window.liveRoom.music.sessionTime());
const placesInfo = () => page.evaluate(() => window.liveRoom.places.map((p) => ({
  id: p.id, angle: p.angle, stream: p.stream, weather: Boolean(p.weather), mood: p.mood,
  playerVolume: p.playerVolume, ytVolume: p.ready ? p.player.getVolume() : null, muted: p.ready ? p.player.isMuted() : null,
})));

await page.goto(url);
await page.waitForFunction(() => window.liveRoom.places.filter((p) => p.stream === 'live').length >= 4, null, { timeout: 45000 })
  .catch(() => {});
let info = await placesInfo();
const live = info.filter((p) => p.stream === 'live').map((p) => p.id);
check(live.length >= 4, `at least four of the six streams play (${live.length}: ${live.join(', ')})`);
for (const p of info) if (p.stream !== 'live') console.log(`     ${p.id}: ${p.stream}`);
await page.waitForFunction(() => window.liveRoom.places.every((p) => p.weather), null, { timeout: 20000 }).catch(() => {});
info = await placesInfo();
check(info.every((p) => p.weather), 'the weather arrives for every place');
console.log(`     moods now: ${info.map((p) => `${p.id} ${p.mood}`).join(', ')}`);
if (shot) await page.screenshot({ path: `${shot}-start.png` });

await page.waitForFunction(() => {
  const { music, LIVE } = window.liveRoom;
  const ids = new Set([LIVE.rain, LIVE.snow, ...LIVE.places.flatMap((p) => [p.day.instrument, p.night.instrument])]);
  return [...ids].every((id) => music.bank.has(id));
}, null, { timeout: 60000 }).then(() => check(true, 'the recorded instruments load'), () => check(false, 'the recorded instruments load'));

await page.click('#startLive');
await page.waitForFunction(() => window.liveRoom.state.session, null, { timeout: 15000 });
const clock = await page.evaluate(() => ({ base: window.liveRoom.music.phraseBase, now: Math.floor(Date.now() / 10000) }));
check(Math.abs(clock.base - clock.now) <= 1, `the music follows the world clock (shared phrase ${clock.base})`);
await page.evaluate(() => {
  const m = window.liveRoom.music;
  window.__an = m.ctx.createAnalyser();
  window.__an.fftSize = 2048;
  m.master.connect(window.__an);
});

// Look at the place that wakes first.
const first = await page.evaluate(() => {
  const s = window.liveRoom.state.session;
  const th = s.things.find((x) => x.order === 0);
  window.liveRoom.view.yaw = th.place.angle;
  window.liveRoom.view.pitch = 0;
  return { id: th.id, angle: th.place.angle };
});
console.log(`     looking at ${first.id} (${Math.round(first.angle)}°)`);
while ((await sessionTime()) < 6.5) await wait(200);
const thing = (id) => page.evaluate((x) => {
  const th = window.liveRoom.state.session.things.find((t) => t.id === x);
  return { state: th.state, att: th.att, sungAt: th.sungAt.slice() };
}, id);
let sang = false;
for (let i = 0; i < 25 && !sang; i++) {
  await wait(200);
  sang = (await thing(first.id)).state === 'singing';
}
check(sang, `${first.id} sings while looked at`);
await wait(800);
info = await placesInfo();
const target = info.find((p) => p.id === first.id);
const others = info.filter((p) => p.id !== first.id);
const firstLive = target.stream === 'live';
check(!firstLive || others.every((p) => p.playerVolume < target.playerVolume),
  `its own sound is louder than the others (${target.playerVolume} vs ${others.map((p) => p.playerVolume).join(', ')})`);
check(info.filter((p) => p.stream === 'live').every((p) => p.muted === false),
  `the live players are unmuted after Start (YouTube volumes ${info.map((p) => p.ytVolume).join(', ')})`);
const behind = await page.evaluate(() => window.liveRoom.places.filter((p) => p.stream === 'live')
  .map((p) => ({ id: p.id, s: Math.round(p.player.getDuration() - p.player.getCurrentTime()), resynced: p.resynced || 0 })));
check(behind.every((b) => b.s <= 30), `every live player is at its live edge (seconds behind: ${behind.map((b) => `${b.id} ${b.s}${b.resynced ? ', moved up' : ''}`).join('; ')})`);
const level = await page.evaluate(() => {
  const a = new Float32Array(window.__an.fftSize);
  window.__an.getFloatTimeDomainData(a);
  return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
});
check(level > 0.0005, `the music is sounding (rms ${level.toFixed(4)})`);
if (shot) await page.screenshot({ path: `${shot}-singing.png` });

// Look away: it should let go.
await page.evaluate((a) => { window.liveRoom.view.yaw = a + 180; }, first.angle);
let letGo = false;
for (let i = 0; i < 15 && !letGo; i++) {
  await wait(200);
  letGo = (await thing(first.id)).state === 'remembered';
}
check(letGo, `${first.id} lets go when the view turns away`);
if (shot) {
  await page.evaluate(() => { window.liveRoom.view.yaw += 60; });
  await wait(600);
  await page.screenshot({ path: `${shot}-behind.png` });
}

check(errors.length === 0, `no errors on the page${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll checks passed.');
