import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, SOUNDS, SETS, DEFAULT_SET, soundOf, soundsOf, FEEL, TOUCH, materialOf, materialsOf, strokeGain, strokeTone, strokePan, onSurface, guideTouches, guideStroke, comesClose, swayStep, STILL, crossed } from '../js/feel.js';
import { SCENES } from '../js/scenes.js';
import { WALKS, nodeScene } from '../js/walks.js';

const everyScene = [...SCENES, ...WALKS.flatMap((w) => w.nodes.map((n) => nodeScene(w, n.id)))];

test('every recording says what it is, where it comes from and under what licence', () => {
  assert.deepEqual(Object.keys(SOUNDS).slice(0, Object.keys(MATERIALS).length), Object.keys(MATERIALS), 'each material\'s own recording goes by its name');
  for (const [id, m] of Object.entries(SOUNDS)) {
    assert.match(id, /^[a-z][a-z-]*$/);
    assert.ok(m.label && m.what, id);
    assert.ok(['natural', 'classic'].includes(m.kind), `${id}: ${m.kind}`);
    assert.ok(['stroke', 'hold'].includes(m.mode), `${id}: ${m.mode}`);
    const s = m.source;
    assert.ok(s.by && s.licence && s.title, `${id}: credit and licence`);
    assert.ok(Boolean(s.url) !== Boolean(s.file), `${id}: either a file to bring or an address to fetch`);
    if (s.url) {
      assert.match(s.url, /^https:\/\/archive\.org\/download\//, `${id}: fetched from its maker's own upload`);
      assert.match(s.licence, /^CC /, `${id}: an openly licensed recording`);
      assert.ok(s.page.startsWith('https://archive.org/details/') && s.end > s.start);
    }
  }
});

test('both kinds are there: recordings of the things themselves, and classic ASMR sounds that stand in for them', () => {
  const kinds = Object.values(MATERIALS).map((m) => m.kind);
  assert.ok(kinds.filter((k) => k === 'natural').length >= 4);
  assert.ok(kinds.filter((k) => k === 'classic').length >= 2);
  for (const m of Object.values(MATERIALS)) if (m.kind === 'classic') assert.ok(m.standsFor, `${m.label} says what it stands in for`);
});

test('things are given a material by what they are; what cannot be touched has none', () => {
  for (const [sceneId, map] of Object.entries(FEEL)) {
    const scene = everyScene.find((s) => s.id === sceneId);
    assert.ok(scene, `${sceneId} is a place or a spot of the walk`);
    for (const [thingId, material] of Object.entries(map)) {
      assert.ok(scene.things.some((t) => t.id === thingId), `${sceneId}/${thingId} exists`);
      assert.ok(MATERIALS[material], `${sceneId}/${thingId}: ${material}`);
    }
  }
  for (const scene of everyScene) {
    assert.ok(FEEL[scene.id], `${scene.id} has things to touch`);
    assert.ok(Object.keys(FEEL[scene.id]).length >= 2, `${scene.id}: at least two things can be touched`);
    assert.ok(materialsOf(scene).every((id) => MATERIALS[id]));
  }
  const beach = SCENES.find((s) => s.id === 'beach');
  assert.equal(materialOf(beach, 'sea'), 'water');
  assert.equal(materialOf(beach, 'sun'), null, 'the sun cannot be touched');
  assert.equal(materialOf(beach, 'nothing'), null);
  assert.deepEqual(materialsOf(beach).sort(), [...new Set(Object.values(FEEL.beach))].sort());
});

test('a stroke is as loud as the hand is quick, and silent when the hand rests', () => {
  assert.equal(strokeGain(0, 'stroke'), 0);
  let last = 0;
  for (let v = 1; v <= 120; v += 1) {
    const g = strokeGain(v, 'stroke');
    assert.ok(g > last && g <= 1, `rises with speed (${v}°/s: ${g})`);
    last = g;
  }
  assert.ok(strokeGain(6, 'stroke') > 0.2 && strokeGain(6, 'stroke') < 0.5, 'a slow stroke is soft');
  assert.ok(strokeGain(40, 'stroke') > 0.85, 'a quick one is full');
  assert.ok(strokeGain(400, 'stroke') <= 1, 'and no faster hand is any louder: nothing jumps');
});

test('something held (water) is heard softly even when the hand is still', () => {
  assert.ok(strokeGain(0, 'hold') > 0.2 && strokeGain(0, 'hold') < 0.5);
  assert.ok(strokeGain(40, 'hold') > strokeGain(0, 'hold'));
  assert.ok(strokeGain(400, 'hold') <= 1);
});

test('a quicker stroke is brighter, as rubbing something faster is', () => {
  assert.ok(strokeTone(0) >= 2000 && strokeTone(0) <= 4500);
  assert.ok(strokeTone(40) > 2 * strokeTone(0));
  assert.ok(strokeTone(400) <= 20000);
});

test('the sound sits where the hand is on the thing, and never hard to one side', () => {
  assert.equal(strokePan(0, 12), 0);
  assert.ok(strokePan(6, 12) > 0 && strokePan(-6, 12) < 0);
  assert.ok(Math.abs(strokePan(40, 12)) <= TOUCH.pan && Math.abs(strokePan(-400, 12)) <= TOUCH.pan);
  assert.ok(TOUCH.pan <= 0.7);
});

// ---- the guide touches for the listener ----

const things = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const feelOf = (id) => ({ a: 'water', b: 'leaves', c: null })[id];

test('a touch stays on the thing: all of it on the surface and just past its edge, fading softly to nothing beyond', () => {
  const r = 12; // the sea at the beach
  assert.equal(onSurface(0, r), 1);
  assert.equal(onSurface(r, r), 1, 'at its edge');
  assert.equal(onSurface(r + TOUCH.edge, r), 1, 'and as far past it as a press may land');
  const past = r + TOUCH.edge + TOUCH.off;
  assert.equal(onSurface(past, r), 0);
  assert.equal(onSurface(38, r), 0, 'a hand dragged 38 degrees from the middle of the sea is no longer touching it');
  let last = 1;
  for (let a = r + TOUCH.edge; a <= past; a += 0.25) {
    const x = onSurface(a, r);
    assert.ok(x <= last && last - x < 0.08, `it fades without a step (${a}°: ${x.toFixed(3)})`);
    last = x;
  }
  assert.ok(TOUCH.edge >= 2 && TOUCH.edge <= 6 && TOUCH.off >= 3 && TOUCH.off <= 10, 'a little room at the edge, and a soft fade');
  for (const scene of everyScene) {
    for (const th of scene.things) {
      if (materialOf(scene, th.id)) assert.equal(onSurface(th.r, th.r), 1, `${scene.id}/${th.id}: its whole surface can be stroked`);
    }
  }
});

test('the guide touches each thing once, a little into the first time it sings, if it can be touched', () => {
  const cues = [{ id: 'a', from: 34, to: 60 }, { id: 'b', from: 50, to: 80 }, { id: 'a', from: 90, to: 120 }, { id: 'c', from: 100, to: 130 }];
  const touches = guideTouches(cues, things, feelOf);
  assert.deepEqual(touches.map((x) => x.id), ['a', 'b']);
  const [a, b] = touches;
  assert.ok(a.from > 34 + 3 && a.to <= 60 - 1, `within its first section, not at its first note (${a.from}–${a.to})`);
  assert.ok(Math.abs(a.to - a.from - TOUCH.guide) < 1e-9);
  assert.equal(a.material, 'water');
  assert.ok(b.from >= a.to + TOUCH.rest, 'one touch at a time, with a rest between');
});

test('a section too short to touch in is left alone', () => {
  assert.deepEqual(guideTouches([{ id: 'a', from: 10, to: 16 }], things, feelOf), []);
});

test('the guide\'s hand moves like a slow breath: in from nothing, out to nothing, to and fro', () => {
  assert.equal(guideStroke(0).speed, 0);
  assert.ok(guideStroke(TOUCH.guide).speed < 0.5);
  let peak = 0;
  let left = 0;
  let right = 0;
  let last = guideStroke(0);
  for (let x = 0.05; x < TOUCH.guide; x += 0.05) {
    const s = guideStroke(x);
    peak = Math.max(peak, s.speed);
    left = Math.min(left, s.offset);
    right = Math.max(right, s.offset);
    assert.ok(Math.abs(s.speed - last.speed) < 2.5, 'its speed changes smoothly');
    last = s;
  }
  assert.ok(peak > 10 && peak < 30, `never quick (${peak.toFixed(1)}°/s at most)`);
  assert.ok(left < -0.3 && right > 0.3, 'it crosses the thing both ways');
});

test('a place that can be walked through needs the materials of all its spots', () => {
  const place = { id: 'silverfalls', walk: 'silverfalls', nodes: ['trail', 'mouth', 'cavern'] };
  assert.deepEqual(materialsOf(place).sort(), ['grass', 'leaves', 'water']);
});

test('the guide does not play the same recording twice running: a second thing of the same material is left to the listener', () => {
  const four = [{ id: 'falls' }, { id: 'pool' }, { id: 'cliff' }, { id: 'stream' }];
  const of = (id) => ({ falls: 'water', pool: 'water', cliff: 'grass', stream: 'water' })[id];
  const cues = [{ id: 'falls', from: 10, to: 40 }, { id: 'pool', from: 30, to: 70 }, { id: 'cliff', from: 75, to: 110 }, { id: 'stream', from: 115, to: 150 }];
  const touches = guideTouches(cues, four, of);
  assert.deepEqual(touches.map((x) => `${x.id}:${x.material}`), ['falls:water', 'cliff:grass', 'stream:water']);
});

// ---- the hand lands, and the music goes on ----

// ---- coming close by itself ----

test('a thing comes close once the eyes have rested on it a moment, not again for a while, and not right after another', () => {
  const settled = TOUCH.settle;
  assert.ok(settled >= 1.5 && settled <= 4, 'a moment: longer than a glance, shorter than a wait');
  assert.equal(comesClose({ restedFor: settled - 0.1 }), false, 'a glance passing over it is not enough');
  assert.equal(comesClose({ restedFor: settled }), true);
  assert.equal(comesClose({ restedFor: 60, sinceThis: TOUCH.again - 1 }), false, 'the same thing does not come close over and over');
  assert.equal(comesClose({ restedFor: 60, sinceThis: TOUCH.again }), true);
  assert.equal(comesClose({ restedFor: 60, sinceAny: TOUCH.rest - 0.5 }), false, 'a breath between two things coming close');
  assert.ok(TOUCH.again >= 15 && TOUCH.again <= 60 && TOUCH.rest >= 2);
});

test('a sway is followed pass by pass: a pass far enough one way is answered, and again further on', () => {
  let state = STILL;
  const run = (steps) => steps.map((d) => { const r = swayStep(state, d); state = r.state; return r.rustle; });
  // One way, half a degree a frame: answered once it has gone TOUCH.pass degrees.
  const first = run(Array(Math.ceil(TOUCH.pass / 0.5) + 2).fill(0.5));
  assert.equal(first.filter(Boolean).length, 1);
  assert.equal(first.indexOf(true), Math.ceil(TOUCH.pass / 0.5) - 1);
  // Going on the same way: answered again every TOUCH.further degrees, not at every step.
  const on = run(Array(Math.round(TOUCH.further / 0.5)).fill(0.5));
  assert.equal(on.filter(Boolean).length, 1);
  // Turning back begins a new pass, answered in its turn.
  const back = run(Array(Math.ceil(TOUCH.pass / 0.5) + 1).fill(-0.5));
  assert.equal(back.filter(Boolean).length, 1, 'each way of a sway is answered');
  // Small trembles back and forth never add up to a pass.
  state = STILL;
  const tremble = run(Array(200).fill(0).map((_, i) => (i % 2 ? 0.4 : -0.4)));
  assert.equal(tremble.filter(Boolean).length, 0);
  // Standing still changes nothing.
  const before = state;
  assert.deepEqual(swayStep(before, 0), { state: before, rustle: false });
});

test('the slow hand crosses the thing twice a turn, and dry leaves are the material that answers each crossing', () => {
  const half = TOUCH.turn / 2;
  assert.equal(crossed(half - 0.05, half + 0.05), true);
  assert.equal(crossed(half + 0.05, half + 0.1), false);
  assert.equal(crossed(0.2, 0.3), false);
  let n = 0;
  for (let x = 0; x < TOUCH.guide; x += 0.02) if (crossed(x, x + 0.02)) n++;
  assert.equal(n, Math.floor(TOUCH.guide / half), 'a few crossings while a thing is close');
  assert.equal(MATERIALS['dry-leaves'].answer, 'rustle');
  assert.deepEqual(Object.keys(MATERIALS).filter((m) => MATERIALS[m].answer), ['dry-leaves'], 'the others keep one steady sound that the movement makes louder');
  const { rise, hold, fall } = TOUCH.rustle;
  assert.ok(rise >= 0.06 && hold <= 0.3 && fall >= 0.08 && fall <= 0.3, 'a rustle swells in, never jumps, and dies away soon');
  assert.ok(TOUCH.gap >= 0.2, 'and two are never close enough together to pile up');
});

// ---- two sets of recordings ----

test('there are two sets to choose from: the things themselves, and classic ASMR sounds for everything', () => {
  assert.deepEqual(Object.keys(SETS), ['natural', 'classic']);
  assert.equal(DEFAULT_SET, 'natural');
  for (const set of Object.values(SETS)) assert.ok(set.label && set.hint);
  assert.notEqual(SETS.natural.label, SETS.classic.label);
});

test('in the first set every material plays its own recording', () => {
  for (const id of Object.keys(MATERIALS)) assert.equal(soundOf(id, 'natural'), id);
  assert.equal(soundOf('velvet', 'natural'), null);
  assert.equal(soundOf('water'), 'water', 'the first set is the one played unless another is asked for');
});

test('in the classic set every material plays a classic ASMR sound, and no recording of the thing itself is left', () => {
  for (const [id, m] of Object.entries(MATERIALS)) {
    const sound = soundOf(id, 'classic');
    assert.ok(SOUNDS[sound], `${id} → ${sound}`);
    assert.equal(SOUNDS[sound].kind, 'classic', `${id} → ${sound}`);
    assert.ok(SOUNDS[sound].standsFor, `${sound} says what it stands in for`);
    if (m.kind === 'classic') assert.equal(sound, id, `${id} was a classic sound already, and keeps it`);
    else assert.notEqual(sound, id, `${id} is no longer the thing itself`);
  }
  assert.equal(soundOf('velvet', 'classic'), null);
});

test('a classic recording made for a material is heard the way that material is: water at once, a surface as the hand moves', () => {
  for (const [id, sound] of Object.entries(SOUNDS)) {
    if (!sound.for) continue;
    assert.ok(MATERIALS[sound.for], `${id} is for ${sound.for}`);
    assert.equal(sound.mode, MATERIALS[sound.for].mode, id);
    assert.equal(soundOf(sound.for, 'classic'), id);
  }
  assert.ok(Object.values(SOUNDS).filter((x) => x.for).length >= 4, 'most materials have a classic recording of their own');
});

test('the recordings a place needs depend on the set', () => {
  const beach = SCENES.find((s) => s.id === 'beach');
  assert.deepEqual(soundsOf(beach, 'natural').sort(), materialsOf(beach).sort());
  const classic = soundsOf(beach, 'classic');
  assert.ok(classic.length >= 2 && classic.every((id) => SOUNDS[id].kind === 'classic'), classic.join(', '));
  assert.equal(classic.length, new Set(classic).size, 'each once');
  const walk = { id: 'silverfalls', walk: 'silverfalls', nodes: ['trail', 'mouth', 'cavern'] };
  assert.deepEqual(soundsOf(walk, 'natural').sort(), ['grass', 'leaves', 'water']);
});
