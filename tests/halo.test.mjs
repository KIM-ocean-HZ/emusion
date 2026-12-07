import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haloLevels } from '../js/halo.js';

const thing = (over) => ({ state: 'stirring', att: 0, dwell: 0, memory: 0, ...over });
const at = { dwell: 0.9, t: 0 };

test('a sleeping thing shows nothing until it is pointed at, and then only a faint light', () => {
  assert.deepEqual(haloLevels(thing({ state: 'asleep' }), at), { glow: 0, ring: 0, awake: 0 });
  const pointed = haloLevels(thing({ state: 'asleep', att: 1 }), at);
  assert.ok(pointed.glow > 0 && pointed.glow < 0.2, `glow ${pointed.glow}`);
  assert.equal(pointed.ring, 0);
});

test('a woken thing is marked, and its ring fills as the pointer rests on it', () => {
  const resting = haloLevels(thing(), at);
  assert.equal(resting.awake, 1);
  assert.equal(resting.ring, 0);
  assert.equal(haloLevels(thing({ att: 1, dwell: 0.45 }), at).ring, 0.5);
  assert.equal(haloLevels(thing({ att: 1, dwell: 5 }), at).ring, 1, 'never more than full');
  assert.equal(haloLevels(thing({ att: 1, dwell: 0.75 }), { dwell: 1.5, t: 0 }).ring, 0.5, 'against the level\'s own dwell time');
});

test('the light grows from resting, to pointed at, to singing', () => {
  const resting = haloLevels(thing(), at).glow;
  const pointed = haloLevels(thing({ att: 1, dwell: 0.6 }), at).glow;
  const singing = haloLevels(thing({ state: 'singing', att: 1 }), at);
  assert.ok(resting < pointed && pointed < singing.glow, `${resting} < ${pointed} < ${singing.glow}`);
  assert.ok(singing.glow >= 0.5, 'clear enough to see at a glance');
  assert.equal(singing.ring, 1);
});

test('a remembered thing keeps some light, fading with its memory', () => {
  const fresh = haloLevels(thing({ state: 'remembered', memory: 1 }), at).glow;
  const faded = haloLevels(thing({ state: 'remembered', memory: 0.1 }), at).glow;
  assert.ok(fresh > faded && faded >= haloLevels(thing(), at).glow);
});

test('the thing the tutorial points to breathes brighter than the others', () => {
  const plain = haloLevels(thing(), { ...at, t: 0.75 });
  const beacon = haloLevels(thing(), { ...at, t: 0.75, beacon: true });
  assert.ok(beacon.glow > plain.glow + 0.2);
});

test('a thing being touched shows a clear, steady light, awake or asleep', () => {
  const asleep = haloLevels(thing({ state: 'asleep' }), { ...at, touched: true });
  const awake = haloLevels(thing(), { ...at, touched: true });
  assert.ok(asleep.glow >= 0.3 && awake.glow >= 0.4, `${asleep.glow}, ${awake.glow}`);
  assert.equal(haloLevels(thing(), { ...at, touched: true, t: 1.3 }).glow, awake.glow, 'it does not pulse: the hand is the movement');
  assert.equal(asleep.ring, 0);
  assert.ok(haloLevels(thing(), at).glow < awake.glow);
});
