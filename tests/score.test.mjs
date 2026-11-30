import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention, DWELL } from '../js/score.js';

const tl = timeline(240, { arrive: 50, settle: 40, gap: 18 });

function run(th, seconds, { t0, attention, canSing = true, dt = 0.05 }) {
  const actions = [];
  for (let s = 0; s < seconds; s += dt) {
    const t = t0 + s;
    const a = stepThing(th, { dt, t, attention, phase: phaseAt(t, tl), canSing });
    if (a) actions.push([a, Math.round(t * 10) / 10]);
  }
  return actions;
}

test('the session moves from arrive to awaken to settle to end', () => {
  assert.equal(phaseAt(0, tl), 'arrive');
  assert.equal(phaseAt(49.9, tl), 'arrive');
  assert.equal(phaseAt(50, tl), 'awaken');
  assert.equal(phaseAt(200, tl), 'settle');
  assert.equal(phaseAt(240, tl), 'end');
});

test('things wake in order, one gap apart, once the awaken part begins', () => {
  const a = createThing({ id: 'a' }, 0, tl);
  const c = createThing({ id: 'c' }, 2, tl);
  assert.equal(a.wakeAt, 50);
  assert.equal(c.wakeAt, 86);
  assert.deepEqual(run(c, 40, { t0: 60, attention: 0 }), [['wake', 86]]);
});

test('looking during arrive does nothing', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  assert.deepEqual(run(th, 20, { t0: 10, attention: 1 }), []);
  assert.equal(th.state, 'asleep');
});

test('a woken thing sings after about DWELL seconds of attention, not at a glance', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  run(th, 1, { t0: 50, attention: 0 });
  assert.equal(th.state, 'stirring');
  run(th, 0.6, { t0: 51, attention: 1 });
  run(th, 2, { t0: 51.6, attention: 0 });
  assert.equal(th.state, 'stirring', 'a glance is not enough');
  const actions = run(th, 3, { t0: 54, attention: 1 });
  assert.equal(actions[0][0], 'sing');
  const delay = actions[0][1] - 54;
  assert.ok(delay >= DWELL && delay < DWELL + 1.2, `sang after ${delay} s`);
});

test('it stops singing shortly after attention leaves, then is remembered and fades', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  run(th, 1, { t0: 50, attention: 0 });
  run(th, 4, { t0: 51, attention: 1 });
  assert.equal(th.state, 'singing');
  run(th, 0.5, { t0: 55, attention: 0 });
  assert.equal(th.state, 'singing', 'it does not drop at once');
  const actions = run(th, 3, { t0: 55.5, attention: 0 });
  assert.equal(actions[0][0], 'rest');
  assert.equal(th.state, 'remembered');
  run(th, 120, { t0: 58.5, attention: 0 });
  assert.equal(th.state, 'stirring', 'memory fades back to stirring');
});

test('a woken thing notices a glance at once, but only once in a while', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  run(th, 1, { t0: 50, attention: 0 });
  const first = run(th, 0.5, { t0: 51, attention: 1 });
  assert.equal(first[0]?.[0], 'notice');
  assert.ok(first[0][1] - 51 < 0.4, `noticed after ${first[0][1] - 51} s`);
  run(th, 0.5, { t0: 51.5, attention: 0 });
  const again = run(th, 0.5, { t0: 52, attention: 1 });
  assert.equal(again.length, 0, 'no second notice within a few seconds');
});

test('a thing cannot start singing when no voice is free', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  run(th, 1, { t0: 50, attention: 0 });
  run(th, 5, { t0: 51, attention: 1, canSing: false });
  assert.equal(th.state, 'stirring');
});

test('everything stops singing when the settle part begins', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  run(th, 1, { t0: 50, attention: 0 });
  run(th, 4, { t0: 51, attention: 1 });
  assert.equal(th.state, 'singing');
  const actions = run(th, 1, { t0: 199.5, attention: 1 });
  assert.equal(actions[0][0], 'rest');
});

test('without gaze, things take turns at full attention', () => {
  const things = [0, 1, 2].map((i) => ({ ...createThing({ id: `t${i}` }, i, tl), state: 'stirring' }));
  assert.deepEqual(scriptedAttention(things, 55, tl), { t0: 1, t1: 0, t2: 0 });
  assert.deepEqual(scriptedAttention(things, 66, tl), { t0: 0, t1: 0, t2: 0 });
  assert.deepEqual(scriptedAttention(things, 75, tl), { t0: 0, t1: 1, t2: 0 });
  assert.deepEqual(scriptedAttention(things, 20, tl), { t0: 0, t1: 0, t2: 0 });
});
