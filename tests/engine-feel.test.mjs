// Touching a thing (the owner's experiment, js/feel.js): what the engine plays and what it turns
// down meanwhile. Run against the stand-in for the Web Audio API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeContext } from './fake-audio.mjs';
import { SCENES } from '../js/scenes.js';
import { timeline, createThing } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { uvToDirection } from '../js/geometry.js';
import { TOUCH, strokeGain, strokeTone } from '../js/feel.js';

globalThis.window = { AudioContext: FakeContext };
const { MusicEngine } = await import('../js/engine.js');

function session() {
  const scene = SCENES[0];
  const level = LEVELS.medium;
  const music = new MusicEngine();
  music.unlock();
  const ctx = music.ctx;
  const tl = timeline(240, { arrive: 30, gap: 16, settle: 35 });
  const things = scene.things.slice(0, 4).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { seed: 3, level, mix: {} });
  clearInterval(music.timer);
  ctx.currentTime = 40;
  return { music, ctx };
}
const recording = { duration: 11, numberOfChannels: 2 };

test('a touch plays the thing\'s own recording round and round, silent until the hand moves', () => {
  const { music, ctx } = session();
  const before = (ctx.sources || []).length;
  assert.equal(music.touchStart(recording, { mode: 'stroke', pan: 0.2 }), true);
  const src = ctx.sources[ctx.sources.length - 1];
  assert.equal(ctx.sources.length, before + 1);
  assert.equal(src.buffer, recording);
  assert.equal(src.loop, true);
  assert.ok(src.offset >= 0 && src.offset < recording.duration, 'it begins somewhere in the recording, not always at its start');
  assert.equal(music.touch.gain.gain.value, 0, 'a still hand on a surface makes no sound');
  assert.equal(music.touch.pan.pan.value, 0.2);
});

test('something held, like water, is heard softly at once', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'hold' });
  assert.equal(music.touch.gain.gain.value, strokeGain(0, 'hold'));
  assert.ok(music.touch.gain.gain.value > 0.2 && music.touch.gain.gain.value < 0.5);
});

test('the stroke follows the hand: louder and brighter as it quickens, and from where the hand is', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'stroke' });
  music.touchMove({ speed: 6, pan: -0.3 });
  const slow = { gain: music.touch.gain.gain.value, tone: music.touch.tone.frequency.value };
  assert.equal(slow.gain, strokeGain(6, 'stroke'));
  assert.equal(slow.tone, strokeTone(6));
  assert.equal(music.touch.pan.pan.value, -0.3);
  music.touchMove({ speed: 40, pan: 0.3 });
  assert.ok(music.touch.gain.gain.value > slow.gain && music.touch.tone.frequency.value > slow.tone);
  music.touchMove({ speed: 0, pan: 0.3 });
  assert.equal(music.touch.gain.gain.value, 0, 'and it stops when the hand rests');
});

test('while a thing is touched the music steps right back and the place a little; both return afterwards', () => {
  const { music } = session();
  assert.equal(music.hush.gain.value, 1);
  assert.equal(music.placeHush.gain.value, 1);
  music.touchStart(recording, { mode: 'stroke' });
  assert.equal(music.hush.gain.value, TOUCH.music);
  assert.equal(music.placeHush.gain.value, TOUCH.place);
  assert.ok(TOUCH.music <= 0.35, 'background music weakens the effect: most of it goes');
  music.touchEnd();
  assert.equal(music.hush.gain.value, 1);
  assert.equal(music.placeHush.gain.value, 1);
});

test('letting go fades the sound out and stops its recording a moment later', () => {
  const { music, ctx } = session();
  music.touchStart(recording, { mode: 'hold' });
  const { gain } = music.touch;
  const src = ctx.sources[ctx.sources.length - 1];
  music.touchMove({ speed: 30, pan: 0 });
  music.touchEnd();
  assert.equal(music.touch, null);
  assert.equal(gain.gain.value, 0);
  assert.ok(src.stoppedAt > ctx.currentTime && src.stoppedAt < ctx.currentTime + 2);
  music.touchMove({ speed: 30, pan: 0 }); // a late movement after letting go does nothing
  music.touchEnd();
});

test('a second touch replaces the first, and nothing is touched without a recording or before a session', () => {
  const { music, ctx } = session();
  music.touchStart(recording, { mode: 'stroke' });
  const first = ctx.sources[ctx.sources.length - 1];
  music.touchStart(recording, { mode: 'stroke' });
  assert.ok(first.stoppedAt != null, 'the first recording is stopped');
  assert.equal(music.touchStart(null), false);
  assert.equal(music.hush.gain.value, TOUCH.music, 'the touch that is still going keeps the music back');
  const fresh = new MusicEngine();
  assert.equal(fresh.touchStart(recording), false);
});

test('ending the session ends a touch', () => {
  const { music, ctx } = session();
  music.touchStart(recording, { mode: 'hold' });
  const src = ctx.sources[ctx.sources.length - 1];
  music.stop();
  assert.equal(music.touch, null);
  assert.ok(src.stoppedAt != null);
  assert.equal(music.hush.gain.value, 1);
});
