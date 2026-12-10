// Touching a thing (the owner's experiment, js/feel.js): what the engine plays, how loud, and
// that it turns nothing else down meanwhile. Run against the stand-in for the Web Audio API.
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

test('a hand that slides off the thing lets its sound go, softly, and brings it back on returning', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'hold' });
  music.touchMove({ speed: 20, pan: 0, on: 1 });
  const full = music.touch.gain.gain.value;
  assert.equal(full, strokeGain(20, 'hold'));
  music.touchMove({ speed: 20, pan: 0, on: 0.5 });
  assert.equal(music.touch.gain.gain.value, full * 0.5);
  assert.ok(music.touch.gain.gain.timeConstant > 0.06, 'more slowly than a stroke changes it');
  music.touchMove({ speed: 0, pan: 0, on: 0 });
  assert.equal(music.touch.gain.gain.value, 0, 'off the thing even water held still is silent');
  music.touchMove({ speed: 20, pan: 0, on: 1 });
  assert.equal(music.touch.gain.gain.value, full, 'and back on it, the sound returns');
  music.touchMove({ speed: 20, pan: 0 });
  assert.equal(music.touch.gain.gain.value, full, 'a hand is on the thing unless said otherwise');
});

test('dry leaves have no steady sound: each pass sets off a rustle of its own, from anywhere in the recording', () => {
  const { music, ctx } = session();
  const made = ctx.gains.length;
  const others = () => ctx.gains.slice(0, made).map((g) => g.gain.value);
  const levels = others();
  const before = (ctx.sources || []).length;
  assert.equal(music.touchStart(recording, { mode: 'stroke', pan: 0.1, rustle: true }), true);
  assert.equal((ctx.sources || []).length, before, 'nothing sounds until a pass');
  music.touchMove({ speed: 30, pan: -0.2 });
  assert.equal(music.touch.pan.pan.value, -0.2, 'it is still placed where the thing is');
  assert.equal(music.touchRustle({ speed: 20 }), true);
  const src = ctx.sources[ctx.sources.length - 1];
  const gain = ctx.gains[ctx.gains.length - 1].gain;
  assert.equal(src.buffer, recording);
  assert.equal(src.loop, undefined, 'a rustle is played once, not round and round');
  assert.ok(src.offset >= 0 && src.offset < recording.duration, 'from somewhere in the recording');
  assert.equal(gain.history[0], 0, 'it swells in from nothing');
  assert.equal(Math.max(...gain.history), strokeGain(20, 'stroke'), 'as loud as a stroke of that speed, no louder');
  assert.equal(gain.value, 0, 'and dies away');
  assert.ok(src.stoppedAt > ctx.currentTime && src.stoppedAt < ctx.currentTime + 2);
  assert.equal(music.touchRustle({ speed: 20 }), false, 'two are never piled on each other');
  ctx.currentTime += TOUCH.gap;
  assert.equal(music.touchRustle({ speed: 20, on: 0.5 }), true);
  assert.equal(Math.max(...ctx.gains[ctx.gains.length - 1].gain.history), 0.5 * strokeGain(20, 'stroke'), 'softer as the eyes leave the thing');
  ctx.currentTime += TOUCH.gap;
  assert.equal(music.touchRustle({ speed: 0.1 }), false, 'a pass too slow to hear is not answered');
  assert.deepEqual(others(), levels, 'the music and the place are as they were');
  music.touchEnd();
  assert.equal(music.touch, null);
});

test('only a thing that answers with rustles sets them off', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'stroke' });
  assert.equal(music.touchRustle({ speed: 20 }), false);
  music.touchEnd();
  assert.equal(music.touchRustle({ speed: 20 }), false, 'nor does anything when nothing is close');
});

test('while a thing is touched nothing else is turned down: every level stays where it was', () => {
  const { music, ctx } = session();
  const levels = () => ctx.gains.slice(0, made).map((g) => g.gain.value);
  const made = ctx.gains.length;
  const before = levels();
  music.touchStart(recording, { mode: 'stroke' });
  music.touchMove({ speed: 30, pan: 0 });
  assert.deepEqual(levels(), before, 'the music, the place and all their parts are as loud as before');
  music.touchEnd();
  assert.deepEqual(levels(), before);
});

test('the touch itself is made loud enough to be heard over the music, and held under a ceiling', () => {
  const { music } = session();
  assert.equal(music.touchBus.gain.value, TOUCH.level);
  assert.ok(TOUCH.level >= 4 && TOUCH.level <= 6, `about 14 dB above what it was when the music stepped back for it (${TOUCH.level})`);
  const ceiling = music.touchLimit;
  assert.ok(ceiling.ratio.value >= 8 && ceiling.threshold.value <= -8, 'whatever stands above the ceiling is pressed flat');
  assert.ok(ceiling.attack.value <= 0.01, 'at once: nothing may suddenly be loud');
});

test('the ceiling adds no loudness of its own: what a browser\'s compressor makes up is taken off again', () => {
  // A compressor node makes everything louder by a fixed amount: 0.6 of what it would take off a
  // full-scale sound (Web Audio, "DynamicsCompressorNode"). With no knee that is exact.
  const { music } = session();
  const { threshold, ratio, knee } = music.touchLimit;
  assert.equal(knee.value, 0);
  const madeUp = 0.6 * -threshold.value * (1 - 1 / ratio.value); // dB
  assert.ok(madeUp > 5 && madeUp < 8, `${madeUp.toFixed(1)} dB`);
  assert.ok(Math.abs(20 * Math.log10(music.touchTrim.gain.value) + madeUp) < 0.01, `taken off: ${(20 * Math.log10(music.touchTrim.gain.value)).toFixed(2)} dB`);
});

test('a loud stroke cannot press the music down: the touch does not pass through the compressor that everything else shares', () => {
  const { music, ctx } = session();
  assert.deepEqual(music.touchBus.to, [music.touchLimit], 'the touch has its own ceiling');
  assert.deepEqual(music.touchLimit.to, [music.touchTrim]);
  assert.deepEqual(music.touchTrim.to, [ctx.destination], 'and goes straight out from there');
});

test('a session can ask for the touch a little louder or softer', () => {
  const scene = SCENES[0];
  const music = new MusicEngine();
  music.unlock();
  const tl = timeline(240, { arrive: 30, gap: 16, settle: 35 });
  const things = scene.things.slice(0, 2).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { seed: 3, level: LEVELS.medium, mix: {}, touchLevel: 1.5 });
  clearInterval(music.timer);
  assert.equal(music.touchBus.gain.value, TOUCH.level * 1.5);
});

test('during a session the listener can turn the touch down, off or up: it moves there smoothly, and nothing else moves', () => {
  const { music, ctx } = session();
  const made = ctx.gains.length;
  const others = () => ctx.gains.slice(0, made).filter((g) => g !== music.touchBus).map((g) => g.gain.value);
  const before = others();
  music.setTouchShare(0.5);
  assert.equal(music.touchBus.gain.value, TOUCH.level * 0.5);
  assert.ok(music.touchBus.gain.timeConstant >= 0.05, 'it does not jump');
  music.setTouchShare(0);
  assert.equal(music.touchBus.gain.value, 0, 'off is silent');
  music.setTouchShare(1.5);
  assert.equal(music.touchBus.gain.value, TOUCH.level * 1.5);
  assert.equal(music.touchLimit.threshold.value, TOUCH.ceiling, 'and the ceiling still holds');
  assert.deepEqual(others(), before, 'the music and the place are as they were');
});

test('the listener\'s share is of the level the session was set to, and a new session starts from all of it', () => {
  const scene = SCENES[0];
  const music = new MusicEngine();
  music.unlock();
  const tl = timeline(240, { arrive: 30, gap: 16, settle: 35 });
  const things = scene.things.slice(0, 2).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { seed: 3, level: LEVELS.medium, mix: {}, touchLevel: 1.5 });
  clearInterval(music.timer);
  music.setTouchShare(0.5);
  assert.equal(music.touchBus.gain.value, TOUCH.level * 0.75);
  music.start(scene, things, tl, { seed: 3, level: LEVELS.medium, mix: {}, touchLevel: 1 });
  clearInterval(music.timer);
  assert.equal(music.touchBus.gain.value, TOUCH.level);
  assert.equal(new MusicEngine().setTouchShare(0.5), undefined, 'before a session there is nothing to set');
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
});

test('a close sound is heard beside one ear: the other ear hears it a little later and duller (the owner, 10 December: the sides further apart)', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'hold', pan: 0 });
  const [left, right] = music.touch.ears.ears;
  assert.equal(left.delay.delayTime.value, 0);
  assert.equal(right.delay.delayTime.value, 0);
  assert.ok(left.dull.frequency.value >= 19999 && right.dull.frequency.value >= 19999, 'straight ahead, both ears hear all of it');
  music.touchMove({ speed: 10, pan: 0.9 });
  assert.equal(music.touch.pan.pan.value, 0.9);
  assert.ok(left.delay.delayTime.value > 0.0003, 'to the right: the left ear hears it later');
  assert.equal(right.delay.delayTime.value, 0);
  assert.ok(left.dull.frequency.value < 5000 && right.dull.frequency.value >= 19999, 'and duller');
  music.touchMove({ speed: 10, pan: -0.9 });
  assert.ok(right.delay.delayTime.value > 0.0003 && left.delay.delayTime.value === 0, 'and the other way round');
  assert.ok(left.delay.delayTime.timeConstant >= 0.05, 'moving smoothly, not jumping');
});

test('a quicker hand makes it louder, but over a tenth of a second at least: a flick is never a sudden sound', () => {
  const { music } = session();
  music.touchStart(recording, { mode: 'stroke', pan: 0 });
  music.touchMove({ speed: 300, pan: 0 });
  assert.ok(music.touch.gain.gain.value <= 1);
  assert.ok(music.touch.gain.gain.timeConstant >= 0.1);
});
