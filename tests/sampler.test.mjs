// Checks how SampleBank turns a note into playback, with a stand-in AudioContext.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = {};
const { SampleBank } = await import('../js/sampler.js');

class Param {
  constructor(v = 0) { this.value = v; this.events = []; }
  setValueAtTime(v, t) { this.events.push(['set', v, t]); return this; }
  linearRampToValueAtTime(v, t) { this.events.push(['ramp', v, t]); return this; }
  setTargetAtTime(v, t) { this.events.push(['target', v, t]); return this; }
}
function fakeCtx() {
  const sources = [];
  return {
    sources,
    createGain: () => ({ gain: new Param(1), connect(n) { return n; } }),
    createBiquadFilter: () => ({ frequency: new Param(), connect(n) { return n; } }),
    createBufferSource: () => {
      const s = { playbackRate: new Param(1), connect(n) { return n; }, start(t, off = 0) { s.t = t; s.offset = off; }, stop(t) { s.stopAt = t; } };
      sources.push(s);
      return s;
    },
  };
}

function bank(instrument, durations) {
  const b = new SampleBank();
  b.manifest = { instruments: { x: instrument } };
  instrument.samples.forEach((s, i) => b.buffers.set(s.file, { duration: durations[i] }));
  return b;
}

test('a note uses the nearest recorded pitch, re-pitched', () => {
  const b = bank({ sustain: false, samples: [{ midi: 60, file: 'a' }, { midi: 67, file: 'b' }] }, [3, 3]);
  const ctx = fakeCtx();
  assert.ok(b.play('x', ctx, {}, 1, 65, 0.8));
  assert.equal(ctx.sources.length, 1);
  assert.ok(Math.abs(ctx.sources[0].playbackRate.value - 2 ** (-2 / 12)) < 1e-9, 'G sample down two semitones');
});

test('an instrument that is not loaded is refused, so the caller can fall back', () => {
  const b = new SampleBank();
  b.manifest = { instruments: { x: { samples: [{ midi: 60, file: 'a' }] } } };
  assert.equal(b.play('x', fakeCtx(), {}, 0, 60, 1), false);
  assert.equal(b.play('missing', fakeCtx(), {}, 0, 60, 1), false);
});

test('a sustained note longer than its recording is carried on by overlapping copies', () => {
  const b = bank({ sustain: true, samples: [{ midi: 60, file: 'a' }] }, [5]);
  const ctx = fakeCtx();
  b.play('x', ctx, {}, 10, 60, 1, 11.5);
  assert.ok(ctx.sources.length >= 3, `${ctx.sources.length} copies`);
  for (let i = 1; i < ctx.sources.length; i++) {
    assert.ok(ctx.sources[i].t < ctx.sources[i - 1].stopAt, 'each copy starts before the previous one stops');
    assert.ok(ctx.sources[i].offset > 0, 'later copies skip the attack');
  }
  const last = ctx.sources[ctx.sources.length - 1];
  assert.ok(last.stopAt >= 10 + 11.5, 'the note lasts at least as long as asked');
});

test('a sustained note shorter than its recording is one copy with a release', () => {
  const b = bank({ sustain: true, samples: [{ midi: 60, file: 'a' }] }, [7]);
  const ctx = fakeCtx();
  b.play('x', ctx, {}, 0, 60, 1, 3);
  assert.equal(ctx.sources.length, 1);
  assert.ok(ctx.sources[0].stopAt > 3 && ctx.sources[0].stopAt <= 7);
});
