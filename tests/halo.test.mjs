import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haloLevels } from '../js/halo.js';

const thing = (over) => ({ state: 'stirring', att: 0, dwell: 0, memory: 0, ...over });
const at = { dwell: 0.9, t: 0 };

test('there is only light: no rings to fill, nothing else drawn on the picture', () => {
  for (const state of ['asleep', 'stirring', 'singing', 'remembered']) {
    assert.deepEqual(Object.keys(haloLevels(thing({ state, att: 1, dwell: 0.5, memory: 1 }), at)), ['glow']);
  }
});

test('a sleeping thing shows nothing until it is pointed at, and then only a faint light', () => {
  assert.deepEqual(haloLevels(thing({ state: 'asleep' }), at), { glow: 0 });
  const pointed = haloLevels(thing({ state: 'asleep', att: 1 }), at);
  assert.ok(pointed.glow > 0 && pointed.glow < 0.2, `glow ${pointed.glow}`);
});

test('a woken thing nobody looks at shows nothing: nothing stays on the scenery', () => {
  assert.equal(haloLevels(thing(), at).glow, 0);
});

test('the light gathers as the pointer rests on it, and is clear while it sings and is looked at', () => {
  const glancing = haloLevels(thing({ att: 1, dwell: 0.1 }), at).glow;
  const resting = haloLevels(thing({ att: 1, dwell: 0.6 }), at).glow;
  const singing = haloLevels(thing({ state: 'singing', att: 1 }), at).glow;
  assert.ok(glancing < resting && resting < singing, `${glancing} < ${resting} < ${singing}`);
  assert.ok(singing >= 0.45, 'clear enough to see at a glance');
  assert.equal(haloLevels(thing({ att: 1, dwell: 5 }), at).glow, haloLevels(thing({ att: 1, dwell: 0.9 }), at).glow, 'and no more once it has rested long enough');
  assert.equal(haloLevels(thing({ att: 1, dwell: 0.75 }), { dwell: 1.5, t: 0 }).glow, haloLevels(thing({ att: 1, dwell: 0.45 }), at).glow, 'against the level\'s own dwell time');
});

test('a singing thing nobody looks at only glows faintly, breathing with the beat', () => {
  const looked = haloLevels(thing({ state: 'singing', att: 1 }), at).glow;
  const glows = [0, 0.3, 0.6, 0.9].map((t) => haloLevels(thing({ state: 'singing', att: 0 }), { ...at, t }).glow);
  assert.ok(Math.max(...glows) < 0.25 && Math.min(...glows) > 0.05, `faint: ${glows.map((g) => g.toFixed(2)).join(', ')}`);
  assert.ok(Math.max(...glows) - Math.min(...glows) > 0.05, 'and it breathes');
  assert.ok(looked > 2 * Math.max(...glows));
});

test('a remembered thing keeps a little light, fading with its memory', () => {
  const fresh = haloLevels(thing({ state: 'remembered', memory: 1 }), at).glow;
  const faded = haloLevels(thing({ state: 'remembered', memory: 0.1 }), at).glow;
  assert.ok(fresh > faded && faded >= haloLevels(thing(), at).glow && fresh < 0.15);
});

test('the thing the tutorial points to breathes brighter than the others', () => {
  const plain = haloLevels(thing(), { ...at, t: 0.75 });
  const beacon = haloLevels(thing(), { ...at, t: 0.75, beacon: true });
  assert.ok(beacon.glow > plain.glow + 0.2);
});

test('a thing that has come close (Up close) shows a clear, steady light, awake or asleep', () => {
  const asleep = haloLevels(thing({ state: 'asleep' }), { ...at, touched: true });
  const awake = haloLevels(thing(), { ...at, touched: true });
  assert.ok(asleep.glow >= 0.3 && awake.glow >= 0.4, `${asleep.glow}, ${awake.glow}`);
  assert.equal(haloLevels(thing(), { ...at, touched: true, t: 1.3 }).glow, awake.glow, 'it does not pulse: the sound is the movement');
  assert.ok(haloLevels(thing(), at).glow < awake.glow);
});
