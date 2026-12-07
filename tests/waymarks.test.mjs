import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waymarkLevels, WAYMARK } from '../js/waymarks.js';

test('a light on the path is not there until it is shown', () => {
  const l = waymarkLevels({ t: 12.3, shown: 0, pointed: 1 });
  assert.equal(l.glow, 0);
  assert.equal(l.ripple, 0);
  assert.equal(l.ring, 0);
});

test('left alone, the light is soft and sends out a slow ripple: it can be found, and it does not call', () => {
  let brightest = 0;
  let dimmest = 1;
  for (let t = 0; t < 2 * WAYMARK.period; t += 0.05) {
    const l = waymarkLevels({ t, shown: 1, pointed: 0 });
    brightest = Math.max(brightest, l.glow);
    dimmest = Math.min(dimmest, l.glow);
    assert.equal(l.ring, 0);
    assert.equal(l.ripple, 1);
  }
  assert.ok(dimmest >= 0.2 && brightest <= 0.5, `its glow stays between ${dimmest.toFixed(2)} and ${brightest.toFixed(2)}`);
  assert.ok(WAYMARK.period >= 3, 'one ripple every few seconds, no faster');
  const a = waymarkLevels({ t: 1, shown: 1 }).phase;
  const b = waymarkLevels({ t: 2, shown: 1 }).phase;
  assert.ok(Math.abs(b - a - 1 / WAYMARK.period) < 1e-9, 'the ripple moves outward steadily');
  assert.ok(Math.abs(waymarkLevels({ t: 1 + WAYMARK.period, shown: 1 }).phase - a) < 1e-9, 'and begins again');
});

test('pointed at, the light is clear and holds still: a steady ring, no ripple', () => {
  const l = waymarkLevels({ t: 3, shown: 1, pointed: 1 });
  assert.ok(l.glow >= 0.8);
  assert.equal(l.ring, 1);
  assert.equal(l.ripple, 0);
  const half = waymarkLevels({ t: 3, shown: 1, pointed: 0.5 });
  assert.ok(half.glow > waymarkLevels({ t: 3, shown: 1, pointed: 0 }).glow && half.glow < l.glow);
});

test('in a headset, looking at the light fills its ring; the walk begins when it is full', () => {
  assert.equal(waymarkLevels({ t: 0, shown: 1, pointed: 1, gaze: 0.4 }).progress, 0.4);
  assert.equal(waymarkLevels({ t: 0, shown: 1, pointed: 1, gaze: 1.7 }).progress, 1);
  assert.equal(waymarkLevels({ t: 0, shown: 1, pointed: 1 }).progress, 0);
});
