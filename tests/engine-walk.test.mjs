// Walking from one node of a place to the next: what the music engine keeps and what it changes.
// Run against the stand-in for the Web Audio API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeContext } from './fake-audio.mjs';
import { WALKS, nodeScene } from '../js/walks.js';
import { defaultMix } from '../js/sounds.js';
import { timeline, createThing } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { uvToDirection } from '../js/geometry.js';

globalThis.window = { AudioContext: FakeContext };
const { MusicEngine } = await import('../js/engine.js');

const walk = WALKS[0];
const level = LEVELS.low;
const thingsOf = (scene, tl, from = 0) => scene.things.map((def, i) => ({ ...createThing(def, i, tl), wakeAt: from + 4 * i, dir: uvToDirection(def.u, def.v) }));

function begin() {
  const music = new MusicEngine();
  music.unlock();
  const ctx = music.ctx;
  const tl = timeline(240, { arrive: 20, gap: 11, settle: 35 });
  const trail = nodeScene(walk, 'trail');
  const things = thingsOf(trail, tl, 20);
  for (const s of trail.sounds) music.attachNature(s.id, {});
  music.start(trail, things, tl, { seed: 5, level, mix: defaultMix(trail) });
  clearInterval(music.timer);
  const run = (to) => { for (let now = ctx.currentTime; now <= to; now += 0.05) { ctx.currentTime = now; music.pump(); } };
  run(50);
  return { music, ctx, tl, trail, things, run };
}

test('walking on keeps the clock, the tempo and the bed, and gives the new things their voices', () => {
  const { music, ctx, tl, run } = begin();
  const t0 = music.t0;
  const step = music.step;
  const mouth = nodeScene(walk, 'mouth');
  const things = thingsOf(mouth, tl, 52);
  for (const s of mouth.sounds) music.attachNature(s.id, {});
  music.moveTo(mouth, things, defaultMix(mouth));
  assert.equal(music.t0, t0, 'the session clock goes on');
  assert.equal(music.step, step, 'and so does the beat');
  assert.equal(music.scene, mouth);
  assert.deepEqual(Object.keys(music.voices).sort(), ['falls', 'pool', 'valley']);
  run(60);
  const before = ctx.started.length;
  things[0].state = 'singing';
  music.onAction(things[0], 'sing');
  run(72);
  assert.ok(ctx.started.length > before + 5, 'a thing of the new node sings');
});

test('the harmony follows the new node from its next phrase', () => {
  const { music, tl, run } = begin();
  const cavern = nodeScene(walk, 'cavern');
  music.moveTo(cavern, thingsOf(cavern, tl, 52), defaultMix(cavern));
  run(75); // well past the next phrase boundary
  const chords = cavern.progressions[0].map((c) => JSON.stringify(c));
  assert.ok(chords.includes(JSON.stringify(music.chord)), `${JSON.stringify(music.chord)} is one of the cavern's chords`);
  const trailOnly = JSON.stringify([-5, 2, 7, 11]); // a chord the trail has and the cavern has not
  assert.notEqual(JSON.stringify(music.chord), trailOnly);
});

test('the place\'s sounds are routed for the new node', () => {
  const { music, tl } = begin();
  assert.deepEqual(Object.keys(music.place).sort(), ['cliff', 'falls', 'pool']);
  const cavern = nodeScene(walk, 'cavern');
  for (const s of cavern.sounds) music.attachNature(s.id, {});
  music.moveTo(cavern, thingsOf(cavern, tl, 52), defaultMix(cavern));
  assert.deepEqual(Object.keys(music.place).sort(), ['curtain', 'maple', 'wall']);
  assert.equal(music.natureGains['waterfall-deep'].gain.value, 0.9);
  assert.equal(music.natureGains['waterfall-far'].gain.value, 0, 'a sound that does not belong to the new node is silent');
});

test('the place\'s sound dips for the walk and comes back', () => {
  const { music, tl } = begin();
  const full = music.nature.gain.value;
  music.leaving(1);
  assert.ok(music.nature.gain.value < 0.4 * full, `it dips to ${music.nature.gain.value}`);
  const mouth = nodeScene(walk, 'mouth');
  music.moveTo(mouth, thingsOf(mouth, tl, 52), defaultMix(mouth));
  assert.equal(music.nature.gain.value, full);
});

test('a whole session with two walks runs to its end without a note after it', () => {
  const { music, ctx, tl, run } = begin();
  for (const [id, at] of [['mouth', 90], ['cavern', 150]]) {
    run(at);
    const scene = nodeScene(walk, id);
    const things = thingsOf(scene, tl, at + 2);
    music.moveTo(scene, things, defaultMix(scene));
    things[0].state = 'singing';
    music.onAction(things[0], 'sing');
  }
  run(tl.total + 2);
  assert.equal(ctx.started.filter((o) => o.t > tl.total + 0.2).length, 0);
});

test('the video\'s own sound goes with the place: silent while the picture changes, back at the new node\'s level', () => {
  const { music, tl } = begin();
  music.setNature('video', 0.45);
  assert.equal(music.videoGain.gain.value, 0.45);
  music.leaving(1);
  assert.equal(music.videoGain.gain.value, 0, 'no sound of the old picture is heard under the new one');
  assert.ok(music.nature.gain.value <= 0.1, `the recordings step right back while they are exchanged (${music.nature.gain.value})`);
  const mouth = nodeScene(walk, 'mouth');
  music.moveTo(mouth, thingsOf(mouth, tl, 52), { ...defaultMix(mouth), video: 0.3 });
  assert.equal(music.videoGain.gain.value, 0.3);
});

test('a walk that cannot be made (the next video does not load) brings the place\'s sound back', () => {
  const { music } = begin();
  const full = music.nature.gain.value;
  music.setNature('video', 0.45);
  music.leaving(1);
  music.stayed({ video: 0.45 });
  assert.equal(music.nature.gain.value, full);
  assert.equal(music.videoGain.gain.value, 0.45);
  assert.deepEqual(Object.keys(music.place).sort(), ['cliff', 'falls', 'pool'], 'nothing else has changed');
});
