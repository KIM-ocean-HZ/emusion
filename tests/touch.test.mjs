import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HoldGesture, degreeAt } from '../js/touch.js';

const _ = null;

test('a press on nothing touchable drags the view at once', () => {
  const g = new HoldGesture();
  assert.equal(g.down(100, 100, 0, false), 'drag');
  assert.equal(g.state, 'dragging');
  assert.equal(g.tick(1), null, 'it never turns into a touch');
  assert.equal(g.up(1.2), 'drop');
  assert.equal(g.state, 'idle');
});

test('a press on a thing that moves away quickly is a drag, starting where the press began', () => {
  const g = new HoldGesture();
  assert.equal(g.down(100, 100, 0, true), 'wait');
  assert.equal(g.move(103, 101, 0.05), null, 'a few pixels of tremor decide nothing');
  assert.equal(g.move(112, 100, 0.1), 'drag');
  assert.deepEqual(g.origin, { x: 100, y: 100 });
  assert.equal(g.tick(0.5), null, 'a drag does not become a touch later');
});

test('a press on a thing held still for 0.3 s becomes a touch; moving then strokes, and never drags', () => {
  const g = new HoldGesture();
  g.down(100, 100, 0, true);
  assert.equal(g.tick(0.2), null, 'not yet');
  assert.equal(g.move(102, 102, 0.25), null);
  assert.equal(g.tick(0.31), 'hold');
  assert.equal(g.state, 'holding');
  assert.equal(g.tick(0.4), null, 'the touch starts once');
  assert.equal(g.move(160, 140, 0.6), 'stroke');
  assert.equal(g.up(1), 'release');
  assert.equal(g.state, 'idle');
});

test('a quick press and release on a thing is a tap', () => {
  const g = new HoldGesture();
  g.down(100, 100, 0, true);
  assert.equal(g.up(0.15), 'tap');
  assert.equal(g.state, 'idle');
});

test('nothing happens without a press', () => {
  const g = new HoldGesture();
  assert.equal(g.move(5, 5, 0), null);
  assert.equal(g.tick(1), null);
  assert.equal(g.up(1), null);
});

// A thing 12° in radius whose motif runs from degree 0 to degree 4: the middle of its range is 2.
const thing = { r: 12, motif: [0, _, 2, _, 4, _, _, _, 2, _, 0, _, _, _, _, _] };

test('the pointer plays the middle of the thing\'s range at its centre, higher above and lower below', () => {
  assert.equal(degreeAt(thing, 0), 2);
  assert.equal(degreeAt(thing, 4), 3, 'a third of the radius is one step of the scale');
  assert.equal(degreeAt(thing, 12), 5, 'its upper edge is three steps up');
  assert.equal(degreeAt(thing, -12), -1);
});

test('the notes stop four steps from the middle and stay within the instruments\' range', () => {
  assert.equal(degreeAt(thing, 40), 6);
  assert.equal(degreeAt(thing, -40), -2);
  const high = { r: 10, motif: [7, _, _, _, 9, _, _, _, _, _, 8, _, _, _, _, _] }; // middle 8
  assert.equal(degreeAt(high, 30), 9, 'never above degree 9');
});
