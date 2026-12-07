// How the music engine answers the listener directly: pointing, touching, playing a thing, and
// what it reports back for the picture. Run against the stand-in for the Web Audio API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeContext } from './fake-audio.mjs';
import { SCENES } from '../js/scenes.js';
import { timeline, createThing } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { uvToDirection } from '../js/geometry.js';
import { pentaMidi, midiToHz } from '../js/theory.js';

globalThis.window = { AudioContext: FakeContext };
const { MusicEngine } = await import('../js/engine.js');

const _ = null;

// A session of the beach at the calmest level, paused at `at` seconds with the first thing awake.
function session({ at = 40, level = LEVELS.low, seed = 3 } = {}) {
  const scene = SCENES[0];
  const music = new MusicEngine();
  music.unlock();
  const ctx = music.ctx;
  const tl = timeline(240, { arrive: level.interaction.arrive, gap: level.interaction.gap, settle: 35 });
  const things = scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { seed, level, mix: {} });
  clearInterval(music.timer);
  for (let now = 0; now <= at; now += 0.05) { ctx.currentTime = now; music.pump(); }
  things[0].state = 'stirring';
  return { music, ctx, things, scene, tl };
}

const startedSince = (ctx, n) => ctx.started.slice(n).filter((o) => o.t != null);

test('a woken thing answers the pointer at once, not on the next beat', () => {
  const { music, ctx, things } = session();
  const before = ctx.started.length;
  music.onAction(things[0], 'notice');
  const fresh = startedSince(ctx, before);
  assert.ok(fresh.length >= 1, 'a note is scheduled by the action itself');
  for (const o of fresh) assert.ok(o.t >= ctx.currentTime && o.t - ctx.currentTime < 0.06, `starts ${(o.t - ctx.currentTime).toFixed(3)} s later`);
});

test('a sleeping thing stirs at once too', () => {
  const { music, ctx, things } = session();
  const sleeper = things[3];
  assert.equal(sleeper.state, 'asleep');
  const before = ctx.started.length;
  music.onAction(sleeper, 'stir');
  const fresh = startedSince(ctx, before);
  assert.ok(fresh.length >= 1);
  assert.ok(fresh.every((o) => o.t - ctx.currentTime < 0.06));
});

test('while a thing sings for the listener the self-running layers step back, and return afterwards', () => {
  const { music, things } = session();
  assert.equal(music.auto.gain.value, 1);
  things[0].state = 'singing';
  music.attend({ [things[0].id]: 1 });
  assert.ok(music.auto.gain.value <= 0.6, `loops and fragments at ${music.auto.gain.value}`);
  things[0].state = 'remembered';
  music.attend({ [things[0].id]: 0 });
  assert.equal(music.auto.gain.value, 1);
});

test('the self-running layers also step back while the listener is touching', () => {
  const { music, things } = session();
  music.attend({ [things[0].id]: 0 }, { touching: true });
  assert.ok(music.auto.gain.value <= 0.6);
});

test('playing a thing sounds the note under the pointer at once, on the thing\'s own scale', () => {
  const { music, ctx, things, scene } = session();
  const before = ctx.started.length;
  const midi = music.playNow(things[0], 2);
  // The sea's voice sits at the scene's key; degree 2 of the major pentatonic is a major third up.
  assert.equal(midi, pentaMidi(scene.key, 2));
  assert.equal(midi, scene.key + 4);
  const fresh = startedSince(ctx, before);
  assert.ok(fresh.length >= 1 && fresh.every((o) => o.t - ctx.currentTime < 0.06));
  const hz = midiToHz(midi);
  assert.ok(fresh.some((o) => Math.abs(o.hz() - hz) < 0.5), 'the note itself is among the oscillators');
});

test('every note of a thing is reported once, when it is due, for the picture to show', () => {
  const { music, ctx, things } = session();
  music.takeNotes(ctx.currentTime + 10); // clear whatever the session had queued
  const midi = music.playNow(things[1], 4, 0.7);
  assert.deepEqual(music.takeNotes(ctx.currentTime), [], 'not before it sounds');
  const due = music.takeNotes(ctx.currentTime + 0.1);
  assert.equal(due.length, 1);
  assert.equal(due[0].id, things[1].id);
  assert.equal(due[0].midi, midi);
  assert.ok(due[0].velocity > 0);
  assert.deepEqual(music.takeNotes(ctx.currentTime + 0.1), [], 'only once');
});

test('a thing that was played takes up those notes, in its own rhythm, when it starts to sing', () => {
  const { music, things } = session();
  const sea = things[0]; // motif: 2 _ 4 _ 5 _ _ _ 4 _ 2 _ 1 _ _ _
  sea.offered = [0, 7];
  music.onAction(sea, 'sing');
  assert.deepEqual(sea.voice.line, [0, _, 7, _, 0, _, _, _, 7, _, 0, _, 7, _, _, _]);
  assert.equal(sea.offered, null, 'the next time it sings its own motif');
  music.onAction(sea, 'sing');
  assert.deepEqual(sea.voice.line, sea.def.motif);
});

test('one note is not a melody: the thing sings its own motif', () => {
  const { music, things } = session();
  things[0].offered = [5];
  music.onAction(things[0], 'sing');
  assert.deepEqual(things[0].voice.line, things[0].def.motif);
});

// The guide's "model performance" must be the same every time.
function performance(seed) {
  const { ctx } = session({ at: 120, seed });
  return ctx.started.filter((o) => o.t != null).map((o) => `${o.t.toFixed(3)}:${o.hz().toFixed(1)}`);
}

test('with the same seed the music is note for note the same; with another it differs', () => {
  const a = performance(11);
  assert.ok(a.length > 300);
  assert.deepEqual(performance(11), a);
  assert.notDeepEqual(performance(12), a);
});

test('the self-running layers can be held back while the first minute teaches, and are released afterwards', () => {
  const { music, things } = session();
  music.holdAuto(0.35);
  assert.ok(Math.abs(music.auto.gain.value - 0.35) < 1e-9, `held at ${music.auto.gain.value}`);
  things[0].state = 'singing';
  music.attend({ [things[0].id]: 1 });
  assert.ok(music.auto.gain.value < 0.2, 'and they still step back further for a singing thing');
  things[0].state = 'remembered';
  music.attend({ [things[0].id]: 0 });
  music.holdAuto(1);
  assert.equal(music.auto.gain.value, 1);
});
