import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Tutorial } from '../js/tutorial.js';

const asleep = { state: 'asleep' };
const awake = { state: 'stirring' };
const singing = { state: 'singing' };
const remembered = { state: 'remembered' };
const run = (tut, from, to, input) => {
  let step;
  for (let t = from; t <= to + 1e-9; t += 0.1) step = tut.update({ t, turned: 0, first: asleep, played: 0, ...input });
  return step;
};

test('it begins by asking the listener to look around, and moves on once they have turned', () => {
  const tut = new Tutorial({ input: 'mouse' });
  assert.equal(tut.step, 'look');
  assert.match(tut.caption().text, /drag/i);
  assert.equal(tut.update({ t: 2, turned: 12, first: asleep, played: 0 }), 'look');
  assert.equal(tut.update({ t: 3, turned: 31, first: asleep, played: 0 }), 'point');
});

test('the first step never traps a listener who does not turn', () => {
  const tut = new Tutorial({ input: 'mouse' });
  assert.equal(run(tut, 0, 13), 'look');
  assert.equal(run(tut, 13, 15), 'point');
});

test('the light is pointed out while the listener is asked to rest on it, and only then', () => {
  const tut = new Tutorial({ input: 'mouse' });
  assert.equal(tut.beacon, false);
  tut.update({ t: 3, turned: 40, first: asleep, played: 0 });
  assert.equal(tut.caption(), null, 'nothing is said until the thing has woken');
  tut.update({ t: 6.2, turned: 40, first: awake, played: 0 });
  assert.equal(tut.beacon, true);
  assert.match(tut.caption().text, /light/i);
  tut.update({ t: 9, turned: 40, first: singing, played: 0 });
  assert.equal(tut.step, 'heard');
  assert.equal(tut.beacon, false);
});

test('when the thing sings it says so, then teaches letting go, then playing, then leaves', () => {
  const tut = new Tutorial({ input: 'mouse' });
  tut.update({ t: 3, turned: 40, first: awake, played: 0 });
  assert.equal(tut.update({ t: 8, turned: 40, first: singing, played: 0 }), 'heard');
  assert.match(tut.caption().text, /heard you/i);
  assert.equal(tut.update({ t: 10, turned: 40, first: singing, played: 0 }), 'heard', 'it stays long enough to read');
  assert.equal(tut.update({ t: 12.1, turned: 40, first: singing, played: 0 }), 'release');
  assert.match(tut.caption().sub, /nothing you have to do/i);
  assert.equal(tut.update({ t: 14, turned: 40, first: remembered, played: 0 }), 'release');
  assert.equal(tut.update({ t: 16.2, turned: 40, first: remembered, played: 0 }), 'play', 'two seconds after it was let go');
  assert.match(tut.caption().text, /press and hold/i);
  assert.equal(tut.update({ t: 17, turned: 40, first: remembered, played: 1 }), 'play');
  assert.equal(tut.update({ t: 19.1, turned: 40, first: remembered, played: 1 }), 'done', 'two seconds after the first note played');
  assert.equal(tut.caption(), null);
});

test('no step waits for ever: a listener who does nothing is left alone within a minute', () => {
  const tut = new Tutorial({ input: 'mouse' });
  assert.equal(run(tut, 0, 60, { first: awake }), 'done');
});

test('a listener who points but never lets go still gets through', () => {
  const tut = new Tutorial({ input: 'mouse' });
  tut.update({ t: 1, turned: 40, first: awake, played: 0 });
  assert.equal(run(tut, 1, 40, { first: singing, turned: 40 }), 'done');
});

test('it can be skipped at any moment', () => {
  const tut = new Tutorial({ input: 'mouse' });
  tut.update({ t: 3, turned: 40, first: awake, played: 0 });
  tut.skip();
  assert.equal(tut.step, 'done');
  assert.equal(tut.caption(), null);
  assert.equal(tut.beacon, false);
});

test('where a press does not play (the most stressed level) the playing step is left out', () => {
  const tut = new Tutorial({ input: 'mouse', play: false });
  tut.update({ t: 1, turned: 40, first: awake, played: 0 });
  tut.update({ t: 2, turned: 40, first: singing, played: 0 });
  assert.equal(run(tut, 2, 30, { first: remembered, turned: 40 }), 'done');
  assert.ok(!tut.seen.includes('play'));
});

test('the words fit the device: a mouse, a phone, a headset', () => {
  const words = (input, step) => {
    const tut = new Tutorial({ input });
    if (step === 'point') tut.update({ t: 1, turned: 40, first: awake, played: 0 });
    return tut.caption().text;
  };
  assert.match(words('mouse', 'look'), /press and drag/i);
  assert.match(words('touch', 'look'), /move the phone|swipe/i);
  assert.match(words('vr', 'look'), /look around/i);
  assert.match(words('mouse', 'point'), /pointer/i);
  assert.match(words('touch', 'point'), /middle/i);
  assert.match(words('vr', 'point'), /look at/i);
});

test('a guided session only says that the view moves by itself, briefly', () => {
  const tut = new Tutorial({ input: 'mouse', guided: true });
  assert.equal(tut.step, 'drift');
  assert.match(tut.caption().text, /by itself|on its own/i);
  assert.equal(tut.beacon, false);
  assert.equal(run(tut, 0, 9), 'drift');
  assert.equal(run(tut, 9, 13), 'done');
});

test('with touching switched on, the last step teaches touching instead of playing notes', () => {
  const tut = new Tutorial({ input: 'mouse', feel: true });
  tut.step = 'play';
  const words = tut.caption();
  assert.match(words.text, /press and hold/i);
  assert.match(`${words.text} ${words.sub}`, /stroke|move/i);
  assert.doesNotMatch(`${words.text} ${words.sub}`, /note/i);
  const plain = new Tutorial({ input: 'mouse' });
  plain.step = 'play';
  assert.match(`${plain.caption().text} ${plain.caption().sub}`, /note|play/i);
});
