#!/usr/bin/env node
// Opens the page in Google Chrome on a laptop-sized window and as a phone, and checks what a
// listener can do during a session: End, Guide and Sounds are all on the screen, apart from each
// other; a first press on End only asks again (and the question goes away by itself), a second
// one ends the session softly; and the session's log says whether it was ended early and whether
// the listener chose how they feel or left the level that was preselected.
//
//   node serve.mjs --http &              (in this folder)
//   node tools/controls-check.mjs [folder for screenshots]
//
// Needs the videos (npm run setup), Google Chrome, and Playwright installed in this folder
// (or PLAYWRIGHT_FROM=/path/to/package.json).

import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.PLAYWRIGHT_FROM || new URL('../package.json', import.meta.url));
const { chromium, devices } = require('playwright');

const shots = process.argv[2];
const base = process.env.URL || 'http://localhost:8080/';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle'] });
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };

const DEVICES = [
  ['laptop', { viewport: { width: 1280, height: 720 } }],
  ['phone', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }],
];

for (const [name, device] of DEVICES) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const wait = (ms) => page.waitForTimeout(ms);
  const press = (selector) => (name === 'phone' ? page.locator(selector).tap() : page.locator(selector).click());
  await page.goto(`${base}?q=sd&arrive=6&gap=5&tutorial=0&min=3`);
  await page.waitForFunction(() => window.videoRoom?.ready(), null, { timeout: 90000 });
  // The first session leaves the level as it was preselected; the second chooses one.
  for (const choose of [false, true]) {
    if (choose) {
      await Promise.all([page.waitForEvent('load'), press('#again')]);
      await page.waitForFunction(() => window.videoRoom?.ready(), null, { timeout: 90000 });
      await page.locator('input[name="level"][value="low"]').check({ force: true });
    }
    await press('#startLook');
    await page.waitForFunction(() => window.videoRoom.state.session, null, { timeout: 15000 });
    await wait(2500);

    const boxes = await page.evaluate(() => Object.fromEntries(['endBtn', 'guideBtn', 'soundsBtn'].map((id) => {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      return [id, { shown: !el.hidden && el.checkVisibility(), left: r.left, right: r.right, top: r.top, bottom: r.bottom }];
    })));
    const inView = (b) => b.shown && b.left >= 0 && b.top >= 0 && b.right <= innerWidthOf(device) && b.bottom <= innerHeightOf(device);
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    if (!choose) {
      check(Object.values(boxes).every(inView), `${name}: End, Guide and Sounds are all on the screen during a session`);
      check(apart(boxes.endBtn, boxes.guideBtn) && apart(boxes.endBtn, boxes.soundsBtn) && apart(boxes.guideBtn, boxes.soundsBtn),
        `${name}: and none of them runs into another (${Object.entries(boxes).map(([id, b]) => `${id} ${Math.round(b.left)}–${Math.round(b.right)}×${Math.round(b.top)}–${Math.round(b.bottom)}`).join(', ')})`);
      if (shots) await page.screenshot({ path: join(shots, `controls-${name}.png`) });

      // A first press only asks; left alone, the question goes away.
      await press('#endBtn');
      await wait(300);
      const asked = await page.evaluate(() => ({ text: document.getElementById('endBtn').textContent, ending: window.videoRoom.state.ending }));
      check(!asked.ending && /again to end/i.test(asked.text), `${name}: a first press on End asks again and does not end (“${asked.text}”)`);
      await wait(4300);
      const after = await page.evaluate(() => ({ text: document.getElementById('endBtn').textContent, ending: window.videoRoom.state.ending }));
      check(!after.ending && after.text === 'End', `${name}: left alone, the question goes away and the session goes on`);
    }

    // Two presses end it, softly.
    await press('#endBtn');
    await wait(400);
    await press('#endBtn');
    await wait(500);
    const ending = await page.evaluate(() => ({ ending: window.videoRoom.state.ending, master: window.videoRoom.music.master.gain.value, hidden: document.getElementById('endBtn').hidden }));
    check(ending.ending && ending.master > 0.05 && ending.hidden, `${name}: a second press ends it, softly: the music is fading, not cut (${ending.master.toFixed(2)})`);
    await page.waitForSelector('#end:not([hidden])', { timeout: 8000 });
    const logged = await page.evaluate(() => { const log = JSON.parse(localStorage.getItem('videoRoomLog')); return log[log.length - 1]; });
    check(logged.endedEarly === true, `${name}: the log says it was ended early`);
    check(logged.levelChosen === choose && logged.level === (choose ? 'low' : 'medium'),
      `${name}: and that the level was ${choose ? 'chosen by the listener' : 'left as preselected'} (${logged.level}, levelChosen ${logged.levelChosen})`);
  }
  check(errors.length === 0, `${name}: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await context.close();
}

function innerWidthOf(device) { return device.viewport.width; }
function innerHeightOf(device) { return device.viewport.height; }

await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nAll checks passed');
