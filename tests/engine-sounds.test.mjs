// Where the music engine puts a place's own sounds. Run against the stand-in for the Web Audio API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeContext } from './fake-audio.mjs';
import { SCENES } from '../js/scenes.js';
import { defaultMix } from '../js/sounds.js';
import { timeline, createThing } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { uvToDirection } from '../js/geometry.js';

globalThis.window = { AudioContext: FakeContext };
const { MusicEngine } = await import('../js/engine.js');

function session(levelId = 'medium') {
  const scene = SCENES.find((s) => s.id === 'beach');
  const level = LEVELS[levelId];
  const music = new MusicEngine();
  music.unlock();
  const tl = timeline(240, { arrive: level.interaction.arrive, gap: level.interaction.gap, settle: 35 });
  const things = scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const mix = defaultMix(scene);
  for (const s of scene.sounds) if (mix[s.id] > 0) music.attachNature(s.id, {});
  music.start(scene, things, tl, { seed: 1, level, mix });
  clearInterval(music.timer);
  return { music, scene, things, mix };
}

test('each sound plays at its own level', () => {
  const { music, mix } = session();
  assert.equal(music.natureGains.waves.gain.value, mix.waves);
  assert.equal(music.natureGains['palm-fronds'].gain.value, 0.35);
  assert.equal(music.natureGains['beach-voices'], undefined, 'a sound that is off is not loaded');
});

test('a sound with a place comes from its thing; one without surrounds the listener', () => {
  const { music } = session();
  assert.equal(music.place.sea.length, 1, 'the surf band of the waves is at the sea');
  assert.equal(music.place['palms-right'].length, 1, 'the wind in the palms is at the palms');
  assert.equal(music.place['palms-left'].length, 1, 'the island birds are in the other palms');
  const placedThings = Object.keys(music.place).sort();
  assert.deepEqual(placedThings, ['palms-left', 'palms-right', 'sea'], 'terns and sea wind have no place');
});

test('a sound keeps its place even when its thing does not wake at this level', () => {
  const { music, scene, things } = session('high'); // only the sea and the sun wake
  assert.ok(!things.some((th) => th.id === 'palms-right'));
  const def = scene.things.find((t) => t.id === 'palms-right');
  const dir = uvToDirection(def.u, def.v);
  const p = music.place['palms-right'][0].panner;
  assert.ok(Math.abs(p.positionX.value - 3 * dir.x) < 1e-9 && Math.abs(p.positionZ.value - 3 * dir.z) < 1e-9, 'three metres away in the palms\' direction');
});

test('attending to a thing brings its sounds forward, and they fall back afterwards', () => {
  const { music } = session();
  const fronds = music.place['palms-right'][0];
  const resting = fronds.gain.gain.value;
  music.attend({ 'palms-right': 1 });
  assert.ok(fronds.gain.gain.value > resting + 0.2, `${resting} → ${fronds.gain.gain.value}`);
  music.attend({ 'palms-right': 0 });
  assert.equal(fronds.gain.gain.value, resting);
});

test('a sound switched on during the session takes its place too', () => {
  const { music } = session();
  music.addNature('beach-voices', {}, 0.3);
  assert.equal(music.natureGains['beach-voices'].gain.value, 0.3);
  music.setNature('beach-voices', 0);
  assert.equal(music.natureGains['beach-voices'].gain.value, 0);
});
