import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention, wakeNow, arrange, arrangedAttention, wakeForArrangement, itinerary, ARRANGE, DWELL } from '../js/score.js';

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

test('looking during arrive does not wake a thing, but it stirs in its sleep, once in a while', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  const actions = run(th, 5, { t0: 10, attention: 1 });
  assert.deepEqual(actions.map((a) => a[0]), ['stir']);
  assert.ok(actions[0][1] - 10 < 0.4, `stirred after ${actions[0][1] - 10} s`);
  assert.equal(th.state, 'asleep');
  run(th, 1, { t0: 15, attention: 0 });
  assert.deepEqual(run(th, 1, { t0: 16, attention: 1 }).map((a) => a[0]), ['stir'], 'again after a rest of some seconds');
});

test('a sleeping thing stays silent where stirring is switched off', () => {
  const th = createThing({ id: 'a' }, 0, tl);
  const actions = [];
  for (let t = 10; t < 15; t += 0.05) {
    const a = stepThing(th, { dt: 0.05, t, attention: 1, phase: phaseAt(t, tl), canSing: true, stir: false });
    if (a) actions.push(a);
  }
  assert.deepEqual(actions, []);
});

test('touching a sleeping thing wakes it at once, once the awaken part has begun', () => {
  const c = createThing({ id: 'c' }, 2, tl); // would wake at 86 s
  wakeNow(c, 55);
  assert.deepEqual(run(c, 1, { t0: 55, attention: 0 }), [['wake', 55]]);
  const early = createThing({ id: 'd' }, 3, tl);
  wakeNow(early, 20); // during arrive: it waits for the awaken part
  assert.deepEqual(run(early, 40, { t0: 20, attention: 0 }), [['wake', 50]]);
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

// ---- the written arrangement the guide performs ----

const names = (n) => ['a', 'b', 'c', 'd', 'e'].slice(0, n).map((id) => ({ id }));
const singingAt = (cues, t) => cues.filter((c) => c.from <= t && t < c.to).map((c) => c.id);

test('the arrangement opens and closes with the first thing alone, inside the awaken part', () => {
  for (const [n, maxSinging] of [[2, 1], [4, 2], [5, 3]]) {
    const cues = arrange(names(n), tl, { maxSinging });
    const first = Math.min(...cues.map((c) => c.from));
    const last = Math.max(...cues.map((c) => c.to));
    assert.ok(first >= tl.arrive && first <= tl.arrive + 6, `${n} things: starts at ${first}`);
    assert.ok(last <= tl.settleAt && last >= tl.settleAt - 8, `${n} things: ends at ${last}`);
    assert.deepEqual(singingAt(cues, first + 1), ['a']);
    assert.deepEqual(singingAt(cues, last - 1), ['a']);
  }
});

test('the arrangement never asks for more voices than the level allows, and everything sings', () => {
  for (const total of [180, 240, 300]) {
    for (const [n, maxSinging, arrive, gap] of [[2, 1, 45, 24], [4, 2, 30, 16], [5, 3, 20, 11]]) {
      const line = timeline(total, { arrive, settle: 35, gap });
      const cues = arrange(names(n), line, { maxSinging });
      for (let t = 0; t < total; t += 0.5) assert.ok(singingAt(cues, t).length <= maxSinging, `${n} things at ${t} s`);
      assert.deepEqual([...new Set(cues.map((c) => c.id))].sort(), names(n).map((x) => x.id));
      for (const c of cues) assert.ok(c.to - c.from >= 12, `${c.id} sings for ${(c.to - c.from).toFixed(1)} s of a ${total} s session`);
    }
  }
});

test('one voice at a time for the most stressed level: the two things answer each other', () => {
  const cues = arrange(names(2), tl, { maxSinging: 1 });
  assert.deepEqual(cues.map((c) => c.id), ['a', 'b', 'a', 'b', 'a']);
});

test('the arrangement grows: more is sung together after its middle than before, then it thins', () => {
  const cues = arrange(names(4), tl, { maxSinging: 2 });
  const from = Math.min(...cues.map((c) => c.from));
  const to = Math.max(...cues.map((c) => c.to));
  const mean = (a, b) => {
    let sum = 0;
    let k = 0;
    for (let t = from + a * (to - from); t < from + b * (to - from); t += 0.5) { sum += singingAt(cues, t).length; k++; }
    return sum / k;
  };
  assert.ok(mean(0.5, 0.87) > mean(0, 0.5) + 0.3, `${mean(0, 0.5).toFixed(2)} then ${mean(0.5, 0.87).toFixed(2)}`);
  assert.ok(mean(0.9, 1) < mean(0.5, 0.87));
});

test('with three voices allowed, all three sing together once, about two thirds of the way through', () => {
  const cues = arrange(names(5), tl, { maxSinging: 3 });
  const from = Math.min(...cues.map((c) => c.from));
  const to = Math.max(...cues.map((c) => c.to));
  const full = [];
  for (let t = from; t < to; t += 0.5) if (singingAt(cues, t).length === 3) full.push((t - from) / (to - from));
  assert.ok(full.length > 10, 'there is a tutti');
  assert.ok(full[0] > 0.55 && full[full.length - 1] < 0.8, `tutti from ${full[0].toFixed(2)} to ${full[full.length - 1].toFixed(2)}`);
});

test('each thing wakes a few seconds before it first sings, the first as the arrive part ends', () => {
  const things = names(4).map((def, i) => createThing(def, i, tl));
  const cues = arrange(things, tl, { maxSinging: 2 });
  wakeForArrangement(things, cues, tl);
  assert.equal(things[0].wakeAt, tl.arrive);
  for (const th of things) {
    const first = Math.min(...cues.filter((c) => c.id === th.id).map((c) => c.from));
    assert.ok(first - th.wakeAt >= 3 && first - th.wakeAt <= 5, `${th.id} wakes ${first - th.wakeAt} s before singing`);
  }
});

test('the arrangement gives full attention to the things whose turn it is, and none to the others', () => {
  const things = names(4);
  const cues = arrange(things, tl, { maxSinging: 2 });
  assert.deepEqual(arrangedAttention(cues, things, tl.arrive + 8), { a: 1, b: 0, c: 0, d: 0 });
  assert.deepEqual(arrangedAttention(cues, things, 5), { a: 0, b: 0, c: 0, d: 0 });
  assert.deepEqual(arrangedAttention(cues, things, tl.settleAt + 5), { a: 0, b: 0, c: 0, d: 0 });
});

// ---- a walk: each node writes its own sections, and the guide shares the time between nodes ----

test('a node\'s own sections are followed: who sings together, in the order written', () => {
  const cues = arrange(names(3), tl, { maxSinging: 2, plan: [['a'], ['b'], ['a', 'b'], ['c']] });
  assert.deepEqual(cues.map((c) => c.id), ['a', 'b', 'a', 'c']);
  const [a1, b, a2, c] = cues;
  assert.ok(a1.to < b.from && b.from < a2.from && a2.from < b.to, 'b sings through its two sections, and a joins it for the second');
  assert.ok(Math.abs(a2.to - b.to) < 1e-9 && c.from > b.to);
});

test('a node\'s sections never ask more of a level than it gives: fewer voices, fewer things', () => {
  const plan = [['a'], ['b'], ['a', 'b'], ['c']];
  const one = arrange(names(3), tl, { maxSinging: 1, plan });
  for (let t = 0; t < tl.total; t += 0.5) assert.ok(singingAt(one, t).length <= 1);
  assert.deepEqual([...new Set(one.map((c) => c.id))].sort(), ['a', 'b', 'c']);
  const two = arrange(names(2), tl, { maxSinging: 2, plan }); // the third thing does not wake at this level
  assert.ok(!two.some((c) => c.id === 'c'));
  assert.ok(Math.max(...two.map((c) => c.to)) > tl.settleAt - 8, 'the sections that remain share the whole time');
});

test('the guide shares a walk\'s time equally between its nodes, from the end of the arrive part to the settle part', () => {
  const parts = itinerary(['trail', 'mouth', 'cavern'], tl); // arrive 50 s, settle at 200 s
  assert.deepEqual(parts.map((p) => p.node), ['trail', 'mouth', 'cavern']);
  assert.deepEqual(parts.map((p) => [p.from, p.to]), [[50, 100], [100, 150], [150, 200]]);
});

test('a short session walks less far: no stay is shorter than three quarters of a minute', () => {
  const short = timeline(180, { arrive: 30, settle: 35 }); // 115 s to share
  assert.deepEqual(itinerary(['trail', 'mouth', 'cavern'], short).map((p) => [p.node, p.from, p.to]), [['trail', 30, 87.5], ['mouth', 87.5, 145]]);
  const tiny = timeline(100, { arrive: 30, settle: 35 }); // 35 s: it stays where it starts
  assert.deepEqual(itinerary(['trail', 'mouth', 'cavern'], tiny).map((p) => [p.node, p.from, p.to]), [['trail', 30, 65]]);
});

test('a node\'s arrangement is written into its share of the walk', () => {
  const [, second] = itinerary(['trail', 'mouth', 'cavern'], tl); // 100–150 s
  const cues = arrange(names(3), { ...tl, arrive: second.from, settleAt: second.to }, { maxSinging: 2, plan: [['a'], ['a', 'b'], ['c']] });
  assert.ok(Math.abs(cues[0].from - (second.from + ARRANGE.lead)) < 1e-9, 'the first voice enters a few seconds after arriving');
  assert.ok(Math.max(...cues.map((c) => c.to)) <= second.to - ARRANGE.tail, 'and the last has let go before the walk goes on');
});

test('when a section has more voices than the level allows, the ones just arriving are kept', () => {
  const plan = [['a'], ['a', 'b'], ['c']];
  const one = arrange(names(3), tl, { maxSinging: 1, plan });
  assert.deepEqual(one.map((c) => c.id), ['a', 'b', 'c'], 'b takes over from a, where at a calmer level it would join it');
  const two = arrange(names(3), tl, { maxSinging: 2, plan });
  assert.deepEqual(singingAt(two, two[1].from + 1).sort(), ['a', 'b']);
});
