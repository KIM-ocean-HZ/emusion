import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnsetDetector } from '../js/detect.js';

// Feeds a level function sampled every 50 ms and returns the event times.
function events(detector, level, seconds) {
  const out = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const s = detector.push(level(t), t);
    if (s > 0) out.push(Math.round(t * 10) / 10);
  }
  return out;
}

test('a steady sound gives no events', () => {
  assert.deepEqual(events(new OnsetDetector(), () => 0.3, 30), []);
});

test('short bursts are found, whatever the overall loudness', () => {
  const burst = (scale) => (t) => scale * (t % 8 > 4 && t % 8 < 4.4 ? 1 : 0.2);
  const quiet = events(new OnsetDetector({ refractory: 3 }), burst(0.01), 40);
  const loud = events(new OnsetDetector({ refractory: 3 }), burst(10), 40);
  assert.deepEqual(quiet, loud);
  assert.ok(quiet.length >= 4, `found ${quiet.length}`);
  // Times are rounded to 0.1 s, so the first sample of a burst can read as 4.0.
  for (const t of quiet) assert.ok(t % 8 >= 3.95 && t % 8 < 4.5, `event at ${t}`);
});

test('the refractory time keeps events apart', () => {
  const pulses = (t) => (t % 2 < 0.3 ? 1 : 0.1);
  const found = events(new OnsetDetector({ refractory: 5 }), pulses, 30);
  for (let i = 1; i < found.length; i++) assert.ok(found[i] - found[i - 1] >= 5);
});

test('silence never triggers', () => {
  assert.deepEqual(events(new OnsetDetector(), () => 0, 10), []);
});
