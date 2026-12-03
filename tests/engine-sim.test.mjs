// Runs whole sessions of the music engine against a stand-in for the Web Audio API, to check that
// every part of a session (arrive, awaken, settle, end) runs without errors in every scene, with
// and without gaze, and that the music behaves as designed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES } from '../js/scenes.js';
import { timeline, phaseAt, createThing, stepThing, scriptedAttention } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { uvToDirection, angleBetween, attentionFor } from '../js/geometry.js';

// ---- a minimal stand-in for AudioContext that records started oscillators ----
class Param {
  constructor(v = 0) { this.value = v; }
  setValueAtTime(v) { this.value = v; return this; }
  linearRampToValueAtTime(v) { this.value = v; return this; }
  setTargetAtTime(v) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
class Node {
  constructor(ctx) { this.ctx = ctx; }
  connect(n) { return n; }
  disconnect() {}
}
class FakeContext {
  constructor() {
    this.currentTime = 0;
    this.sampleRate = 8000;
    this.state = 'running';
    this.destination = new Node(this);
    this.listener = { forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(), upX: new Param(), upY: new Param(), upZ: new Param() };
    this.started = [];
  }
  resume() { return Promise.resolve(); }
  createGain() { const n = new Node(this); n.gain = new Param(1); return n; }
  createBiquadFilter() { const n = new Node(this); n.frequency = new Param(); n.Q = new Param(); n.gain = new Param(); return n; }
  createDynamicsCompressor() { const n = new Node(this); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(); return n; }
  createConvolver() { return new Node(this); }
  createChannelSplitter() { return new Node(this); }
  createChannelMerger() { return new Node(this); }
  createDelay() { const n = new Node(this); n.delayTime = new Param(); return n; }
  createPanner() { const n = new Node(this); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); return n; }
  createBuffer(ch, len) { return { sampleRate: this.sampleRate, getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { const n = new Node(this); n.start = () => {}; n.stop = () => {}; return n; }
  createOscillator() {
    const n = new Node(this);
    n.frequency = new Param();
    n.start = (t) => { this.started.push({ t, hz: () => n.frequency.value }); };
    n.stop = () => {};
    return n;
  }
}

globalThis.window = { AudioContext: FakeContext };
const { MusicEngine } = await import('../js/engine.js');

// Looks at each woken thing in turn for 12 s, then at nothing for 6 s.
function gazePlan(things, t, tl) {
  const k = Math.floor(Math.max(0, t - tl.arrive) / 18);
  const target = things[k % things.length];
  const looking = (t - tl.arrive) % 18 < 12;
  return looking ? target.dir : { x: 0, y: -1, z: 0 };
}

function runSession(scene, { interactive, level, minutes = 4, seed = 1 }) {
  const music = new MusicEngine();
  music.unlock();
  const ctx = music.ctx;
  const it = level.interaction;
  const tl = timeline(minutes * 60, { arrive: it.arrive, gap: it.gap, settle: 35 });
  const things = scene.things.slice(0, it.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  music.start(scene, things, tl, { seed, level, mix: scene.nature });
  clearInterval(music.timer); // drive the clock by hand instead
  const dt = 0.05;
  const sang = new Set();
  let maxSinging = 0;
  for (let now = 0; now < tl.total + 2; now += dt) {
    ctx.currentTime = now;
    const t = music.sessionTime();
    const phase = phaseAt(t, tl);
    const gaze = gazePlan(things, t, tl);
    const att = interactive
      ? Object.fromEntries(things.map((th) => [th.id, attentionFor(angleBetween(gaze, th.dir), th.def.r)]))
      : scriptedAttention(things, t, tl);
    let singing = things.filter((th) => th.state === 'singing').length;
    for (const th of things) {
      const a = stepThing(th, { dt, t, attention: att[th.id], phase, canSing: singing < it.maxSinging, dwell: it.dwell, notice: it.notice });
      if (a === 'sing') { singing++; sang.add(th.id); }
      if (a === 'rest') singing--;
      if (a) music.onAction(th, a);
    }
    music.attend(Object.fromEntries(things.map((th) => [th.id, th.att])));
    maxSinging = Math.max(maxSinging, singing);
    if (scene.events.length && Math.round(now * 20) % 20 === 0) music.event(scene.events[0].kind, 0.7, scene.events[0].thing);
    if (scene.ladder) music.setLadder(Math.floor(t / 60));
    music.setBrightness(0.5);
    music.pump(); // as its timer would
  }
  const bpm = [music.bpmAt(music.t0), music.bpmAt(music.t0 + tl.total)];
  music.stop();
  return { ctx, things, sang, maxSinging, counts: music.counts, tl, bpm };
}

for (const scene of SCENES) {
  for (const [levelId, level] of Object.entries(LEVELS)) {
  for (const interactive of [true, false]) {
    test(`${scene.id}, ${levelId} stress, ${interactive ? 'with' : 'without'} gaze: a whole session runs and every thing gets to sing`, () => {
      const r = runSession(scene, { interactive, level });
      assert.equal(r.sang.size, r.things.length, `sang: ${[...r.sang].join(', ')}`);
      assert.equal(r.things.length, Math.min(level.interaction.things, scene.things.length));
      assert.ok(r.maxSinging <= level.interaction.maxSinging);
      assert.ok(Math.abs(r.bpm[0] - level.music.bpm[0]) < 0.01 && Math.abs(r.bpm[1] - level.music.bpm[1]) < 0.01, `tempo eases ${r.bpm}`);
      assert.ok(r.ctx.started.length > 200, `${r.ctx.started.length} oscillators started`);
      const late = r.ctx.started.filter((o) => o.t > r.tl.total + 0.2);
      assert.equal(late.length, 0, 'nothing is scheduled after the end');
      for (const th of r.things) assert.notEqual(th.state, 'singing', `${th.id} stopped singing by the end`);
    });
  }
}
}

// The live scene (live.html): the music follows the world clock instead of easing its tempo.
for (const [levelId, level] of Object.entries(LEVELS)) {
  test(`live, ${levelId} stress: on the world clock, the tempo holds, the woken places sing, and each chord is the shared one`, async () => {
    const { LIVE } = await import('../js/live-places.js');
    const { nightMotif } = await import('../js/world.js');
    const { chordAt, PHRASE, BPM } = await import('../js/theory.js');
    const { simplifyChord } = await import('../js/levels.js');
    const music = new MusicEngine();
    music.unlock();
    const ctx = music.ctx;
    ctx.currentTime = 100;
    const it = level.interaction;
    const tl = timeline(240, { arrive: it.arrive, gap: it.gap, settle: 35 });
    const wake = LIVE.wake[levelId];
    // Alternate day and night voices, as different places would be at one moment.
    const things = LIVE.places.map((p, i) => {
      const v = i % 2 ? p.night : p.day;
      const def = { id: p.id, label: p.title, instrument: v.instrument, octave: v.octave || 0, gain: v.gain ?? 1, motif: i % 2 ? nightMotif(p.motif) : p.motif };
      const a = (i * 60 * Math.PI) / 180;
      const th = { ...createThing(def, i, tl), dir: { x: Math.sin(a), y: 0, z: -Math.cos(a) } };
      if (i >= wake) th.wakeAt = Infinity;
      return th;
    });
    const wall = 1796208127.3;
    music.start(LIVE, things, tl, { seed: 5, level, mix: {}, clock: wall });
    clearInterval(music.timer);
    assert.equal(music.phraseBase, Math.floor(wall / PHRASE));
    const sang = new Set();
    const heard = [];
    for (let now = 100; now < 100 + tl.total + 2; now += 0.05) {
      ctx.currentTime = now;
      const t = music.sessionTime();
      const phase = phaseAt(t, tl);
      const gaze = gazePlan(things.slice(0, wake), t, tl);
      let singing = things.filter((th) => th.state === 'singing').length;
      for (const th of things) {
        const a = stepThing(th, { dt: 0.05, t, attention: attentionFor(angleBetween(gaze, th.dir), 12, 20), phase, canSing: singing < it.maxSinging, dwell: it.dwell, notice: it.notice });
        if (a === 'sing') { singing++; sang.add(th.id); }
        if (a === 'rest') singing--;
        if (a) music.onAction(th, a);
      }
      music.attend(Object.fromEntries(things.map((th) => [th.id, th.att])));
      if (Math.round(now * 20) % 160 === 0) music.event('ripple', 0.6, things[1].id, LIVE.rain);
      music.pump();
      if (music.phraseNumber != null && heard[heard.length - 1]?.n !== music.phraseNumber) heard.push({ n: music.phraseNumber, chord: music.chord, phase });
    }
    const bpm = [music.bpmAt(music.t0), music.bpmAt(music.t0 + tl.total)];
    music.stop();
    assert.deepEqual(bpm, [BPM, BPM], 'the tempo holds at the shared 48 bpm');
    assert.equal(sang.size, wake, `sang: ${[...sang].join(', ')}`);
    for (const th of things.slice(wake)) assert.equal(th.state, 'asleep', `${th.id} stays asleep at this level`);
    assert.ok(heard.length >= 20, `${heard.length} breaths`);
    heard.forEach((h, i) => {
      if (i) assert.equal(h.n, heard[i - 1].n + 1, 'breaths are consecutive shared phrases');
      if (h.phase === 'settle') return;
      const shared = chordAt(LIVE.progressions[0], Math.floor(h.n / LIVE.chordEvery));
      assert.deepEqual(h.chord, level.music.simpleChords ? simplifyChord(shared) : shared, `breath ${h.n}`);
    });
    assert.equal(heard[0].n, Math.floor(wall / PHRASE) + 1, 'the first full breath is the next shared phrase');
    const early = ctx.started.filter((o) => o.t != null && o.t < 100);
    assert.equal(early.length, 0, 'nothing is scheduled before the start (the tape echo\'s wobble starts at once, with no time)');
  });
}
