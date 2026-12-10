import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, SOUNDS, CLASSIC, SETS, DEFAULT_SET, soundOf, soundsOf, FEEL, TOUCH, materialOf, materialsOf, strokeGain, strokeTone, strokePan, earsFor, onSurface, guideTouches, guideStroke, handBrings, slowHand, swayStep, STILL, crossed } from '../js/feel.js';
import { SCENES } from '../js/scenes.js';
import { WALKS, nodeScene } from '../js/walks.js';

const everyScene = [...SCENES, ...WALKS.flatMap((w) => w.nodes.map((n) => nodeScene(w, n.id)))];

test('every recording says what it is, where it comes from and under what licence', () => {
  const own = Object.keys(MATERIALS).filter((id) => !MATERIALS[id].same);
  assert.deepEqual(Object.keys(SOUNDS).slice(0, own.length), own, 'each material\'s own recording goes by its name');
  for (const [id, m] of Object.entries(MATERIALS)) if (m.same) assert.ok(SOUNDS[m.same] && !MATERIALS[m.same].same, `${id} plays ${m.same}'s`);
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
  assert.equal(materialOf(beach, 'sea'), 'sea');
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

test('the sound sits where it is, between the ears: well apart (the owner, 10 December), never in one ear alone', () => {
  assert.equal(strokePan(0), 0);
  assert.ok(strokePan(6) > 0 && strokePan(-6) < 0, 'right is right');
  assert.ok(Math.abs(strokePan(400)) <= TOUCH.pan && Math.abs(strokePan(-400)) <= TOUCH.pan);
  assert.ok(TOUCH.pan >= 0.85 && TOUCH.pan < 1, `as far as ${TOUCH.pan}`);
  assert.ok(strokePan(30) > 0.75, `a thing a third of the way to the edge of a wide picture is beside the ear (${strokePan(30).toFixed(2)})`);
  assert.ok(strokePan(5) < 0.3, 'and one near the middle is near the middle');
  let last = -1;
  for (let a = -90; a <= 90; a += 1) {
    const x = strokePan(a);
    assert.ok(x > last, 'it moves smoothly from side to side');
    last = x;
  }
});

test('the ear away from a sound hears it a little later and duller, as a head makes it', () => {
  const ahead = earsFor(0);
  assert.equal(ahead.delay, 0);
  assert.ok(ahead.dull >= 19999, 'straight ahead, both ears hear all of it');
  const right = earsFor(0.9);
  assert.equal(right.far, 'left');
  assert.equal(earsFor(-0.9).far, 'right');
  assert.ok(right.delay > 0.0003 && right.delay <= 0.0007, `later by ${(right.delay * 1000).toFixed(2)} ms (a head is about 0.6 ms across)`);
  assert.ok(right.dull < 5000 && right.dull >= TOUCH.shadow, `and dulled to ${right.dull.toFixed(0)} Hz`);
  assert.ok(earsFor(0.4).dull > earsFor(0.8).dull && earsFor(0.4).delay < earsFor(0.8).delay, 'the further to one side, the more');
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
  assert.ok(a.to - a.from >= 6 && a.to - a.from <= TOUCH.guide + 1e-9, `as long as the section leaves, and no longer than ${TOUCH.guide} s`);
  assert.ok(TOUCH.guide >= 10, 'long enough to be found (the owner, 10 December: seven seconds went just as he found it)');
  assert.equal(a.material, 'water');
  assert.ok(b.from >= a.to + TOUCH.rest, 'one touch at a time, with a rest between');
});

test('a section too short to touch in is left alone', () => {
  assert.deepEqual(guideTouches([{ id: 'a', from: 10, to: 16 }], things, feelOf), []);
});

test('the guide\'s hand comes in softly, crosses to and fro, and goes out softly', () => {
  const length = 12;
  assert.equal(guideStroke(0, length).speed, 0);
  assert.ok(guideStroke(length, length).speed < 0.5);
  let peak = 0;
  let left = 0;
  let right = 0;
  let last = guideStroke(0, length);
  for (let x = 0.05; x < length; x += 0.05) {
    const s = guideStroke(x, length);
    peak = Math.max(peak, s.speed);
    left = Math.min(left, s.offset);
    right = Math.max(right, s.offset);
    assert.ok(Math.abs(s.speed - last.speed) < 2.5, 'its speed changes smoothly');
    last = s;
  }
  assert.ok(peak > 10 && peak < 30, `never quick (${peak.toFixed(1)}°/s at most)`);
  assert.ok(left < -0.9 && right > 0.9, 'it crosses from one side to the other');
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

// ---- the listener's hand ----

test('moving across a thing brings it close at once; resting is not enough to begin, and a press keeps it away', () => {
  assert.equal(handBrings({ can: 'water', speed: TOUCH.wake, quiet: false }), true);
  assert.equal(handBrings({ can: 'water', speed: 40, quiet: false }), true, 'a quick sweep too');
  assert.equal(handBrings({ can: 'water', speed: TOUCH.wake / 2, quiet: false }), false, 'a hand at rest (or a phone held still) begins nothing');
  assert.equal(handBrings({ can: null, speed: 40, quiet: false }), false, 'a thing with no close-up sound');
  assert.equal(handBrings({ can: 'water', speed: 40, quiet: true }), false, 'while a press plays, and until the hand moves on');
  assert.ok(TOUCH.wake >= 1 && TOUCH.wake <= 5, 'a slow, deliberate movement is enough');
  assert.ok(TOUCH.leave <= 1, 'leaving lets it go soon');
});

test('staying on a thing keeps it close: a slow hand takes over softly, carries it from ear to ear, and never stops', () => {
  assert.equal(slowHand(0, 0).share, 0, 'not while the hand has only just stopped');
  assert.equal(slowHand(TOUCH.takes, 0).share, 0);
  assert.equal(slowHand(TOUCH.takes + TOUCH.over, 0).share, 1, 'then all of it, over a second');
  let last = 0;
  for (let x = 0; x <= TOUCH.takes + TOUCH.over; x += 0.05) {
    const { share } = slowHand(x, 0);
    assert.ok(share >= last && share - last < 0.1, 'softly');
    last = share;
  }
  // Ten minutes on: it is still there, slower and a little softer.
  const early = slowHand(2, 0);
  const late = slowHand(600, 0);
  assert.ok(late.share === 1 && late.speed > 0, 'it does not stop by itself');
  assert.ok(late.rate < early.rate && late.speed < early.speed, 'it settles');
  assert.ok(late.speed >= 0.6 * early.speed && late.rate >= 0.6 * early.rate, 'but only a little');
  assert.ok(slowHand(5, Math.PI / 2).offset > 0.99 && slowHand(5, -Math.PI / 2).offset < -0.99, 'it goes all the way to each side');
  assert.ok(TOUCH.reach >= 20, `carried ${TOUCH.reach}° to either side: beside one ear, then the other`);
  assert.ok(strokePan(TOUCH.reach) > 0.7);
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

test('a slow hand crosses the thing twice a turn, and dry leaves are the material that answers each crossing', () => {
  assert.equal(crossed(Math.PI - 0.1, Math.PI + 0.1), true);
  assert.equal(crossed(Math.PI + 0.1, Math.PI + 0.2), false);
  assert.equal(crossed(0.2, 0.3), false);
  let n = 0;
  for (let p = 0; p < 6 * Math.PI; p += 0.05) if (crossed(p, p + 0.05)) n++;
  assert.equal(n, 6, 'twice in each of three turns');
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

test('in the first set every material plays its own recording (the sea, the water\'s)', () => {
  for (const [id, m] of Object.entries(MATERIALS)) assert.equal(soundOf(id, 'natural'), m.same ?? id);
  assert.equal(soundOf('sea', 'natural'), 'water');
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
  assert.deepEqual(soundsOf(beach, 'natural').sort(), ['dry-leaves', 'stones', 'water']);
  const classic = soundsOf(beach, 'classic');
  assert.ok(classic.length >= 2 && classic.every((id) => SOUNDS[id].kind === 'classic'), classic.join(', '));
  assert.equal(classic.length, new Set(classic).size, 'each once');
  const walk = { id: 'silverfalls', walk: 'silverfalls', nodes: ['trail', 'mouth', 'cavern'] };
  assert.deepEqual(soundsOf(walk, 'natural').sort(), ['grass', 'leaves', 'water']);
});

test('the sea has a classic sound of its own, not the tea cups (the owner, 10 December: a loud water sound, noisy)', () => {
  const beach = SCENES.find((x) => x.id === 'beach');
  const coast = SCENES.find((x) => x.id === 'coast');
  for (const [scene, id] of [[beach, 'sea'], [coast, 'surf'], [coast, 'foam']]) {
    assert.equal(materialOf(scene, id), 'sea', `${scene.id}/${id}`);
  }
  assert.equal(soundOf('sea', 'classic'), 'sea-classic');
  assert.doesNotMatch(SOUNDS['sea-classic'].source.title, /tea cup/i);
  assert.equal(SOUNDS['sea-classic'].mode, 'hold', 'heard at once, as water is');
  const { lowpass, swell } = CLASSIC.sea;
  assert.ok(lowpass >= 3000 && lowpass <= 8000, 'its highs dulled');
  assert.ok(swell.waves >= 1 && Number.isInteger(swell.waves) && swell.depth > 0 && swell.depth <= 9, 'waves that rise and fall a few dB, a whole number of times in the loop, so that it joins');
  assert.equal(soundOf('water', 'classic'), 'water-classic', 'the other water has one of its own');
});

test('no classic sound has water in it: all water is the sea\'s grains (the owner, 10 December)', () => {
  for (const [id, sound] of Object.entries(SOUNDS)) {
    if (sound.kind !== 'classic') continue;
    assert.doesNotMatch(sound.source.title, /tea cup/i, `${id}: ${sound.source.title}`);
    assert.doesNotMatch(sound.what, /\bwater\b/i, `${id}: ${sound.what}`);
  }
  assert.equal(SOUNDS['water-classic'].source.url, SOUNDS['sea-classic'].source.url, 'the same grains as the sea, which the owner found good');
  const { water, sea } = CLASSIC;
  assert.ok(water.swell.depth < sea.swell.depth && water.swell.waves <= sea.swell.waves, 'but without its waves: running water breathes, it does not surge');
  assert.ok(water.lowpass <= sea.lowpass, 'and no brighter');
  assert.equal(water.firm, true, 'evened out as firmly as the sea came out');
  for (const scene of everyScene) {
    for (const [thing, material] of Object.entries(FEEL[scene.id] || {})) {
      if (material === 'water' || material === 'sea') assert.ok(['water-classic', 'sea-classic'].includes(soundOf(material, 'classic')), `${scene.id}/${thing}`);
    }
  }
});
