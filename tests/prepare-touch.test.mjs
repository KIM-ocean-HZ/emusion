import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelsOf, steadiness, steadiest, soften, STEADY, parseArgs, sourceOf } from '../tools/prepare-touch.mjs';
import { MATERIALS } from '../js/feel.js';

// 50 ms windows of a level in dB, from a list of [seconds, dB] stretches.
const env = (...parts) => parts.flatMap(([seconds, db]) => new Array(Math.round(seconds / 0.05)).fill(db));
// A level that wobbles a little, as a texture does.
const wobble = (seconds, db, depth = 1.5) => Array.from({ length: Math.round(seconds / 0.05) }, (_, i) => db + depth * Math.sin(i * 1.7));

test('the level of a sound is read in short windows', () => {
  const rate = 8000;
  const loud = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / rate));
  const quiet = loud.map((x) => x / 10);
  const levels = levelsOf(Float32Array.from([...loud, ...quiet]), rate);
  assert.equal(levels.length, 40);
  assert.ok(Math.abs(levels[5] - (20 * Math.log10(0.5) - 3.01)) < 0.2, `a sine at half scale is about -9 dB (${levels[5].toFixed(2)})`);
  assert.ok(Math.abs(levels[5] - levels[30] - 20) < 0.2, 'a tenth of the size is 20 dB lower');
  assert.ok(levelsOf(new Float32Array(rate), rate).every((x) => x <= -100), 'silence is very low, not an error');
});

test('a steady texture has a small jump; a splash in quiet water has a large one', () => {
  const texture = steadiness(wobble(10, -40));
  assert.ok(texture.jump < 2 && texture.dip < 3 && texture.attack < 4, JSON.stringify(texture));
  const splash = steadiness([...wobble(4, -60), ...env([0.2, -25]), ...wobble(4, -58)]);
  assert.ok(splash.jump > 30, `the splash stands ${splash.jump.toFixed(0)} dB above what surrounds it`);
  assert.ok(splash.attack > 25, 'and arrives at once');
});

test('a rise out of silence counts as one size, however deep the silence', () => {
  const fromHiss = steadiness([...wobble(2, -40), ...env([0.3, -75]), ...wobble(2, -40)]);
  const fromNothing = steadiness([...wobble(2, -40), ...env([0.3, -120]), ...wobble(2, -40)]);
  assert.ok(Math.abs(fromHiss.attack - fromNothing.attack) < 2 && fromNothing.attack <= 32, `${fromHiss.attack.toFixed(0)} and ${fromNothing.attack.toFixed(0)} dB`);
  // A burst that stops just short of the typical level is still an attack.
  const burst = steadiness([...wobble(3, -40), ...env([0.3, -80]), ...env([0.2, -44]), ...wobble(3, -40)]);
  assert.ok(burst.attack > 20, `${burst.attack.toFixed(0)} dB`);
});

test('even taps of one size are steady in the sense that matters: none is suddenly louder than the others', () => {
  // A tap every 0.4 s: 0.05 s at -30 dB, the rest near silence.
  const taps = [];
  for (let i = 0; i < 20; i++) taps.push(...env([0.05, -30], [0.35, -70]));
  const even = steadiness(taps);
  const odd = steadiness([...taps.slice(0, 80), ...env([0.05, -12]), ...taps.slice(81)]);
  assert.ok(odd.jump > even.jump + 10, `one tap 18 dB louder than the rest is found (${even.jump.toFixed(0)} against ${odd.jump.toFixed(0)} dB)`);
});

test('the steadiest stretch of a recording is found, and it is not a silent one', () => {
  const recording = [
    ...wobble(6, -45), ...env([0.3, -20]), ...wobble(5, -44), // a bang in the first part
    ...env([8, -90]), // a pause: steady, but nothing
    ...wobble(12, -42, 1), // the stretch to find, from 19.3 s
    ...env([0.1, -15]), ...wobble(4, -43),
  ];
  const best = steadiest(recording, 8);
  assert.ok(best.start >= 19.2 && best.start <= 23.4, `found at ${best.start.toFixed(1)} s`);
  assert.ok(best.jump < 3);
  assert.equal(best.seconds, 8);
});

test('a recording shorter than the stretch asked for gives what it has, and a far too short one gives nothing', () => {
  const short = steadiest(wobble(5, -40), 12);
  assert.ok(short && short.start === 0 && Math.abs(short.seconds - 5) < 0.06);
  assert.equal(steadiest(wobble(1.5, -40), 12), null);
});

test('the rule for what may be used is strict: nothing that stands far above its own level', () => {
  assert.ok(STEADY.jump <= 10, `at most ${STEADY.jump} dB`);
  assert.ok(STEADY.least >= 3);
});

test('a recording is looked for by its catalogue name or by the material\'s own name; open ones are fetched', () => {
  const files = ['/x/bundle/Sonocaine - The Rustle/SON_The_Rustle_004 - Grass Rustling Heavy.wav', '/x/mine/leaves.flac', '/x/mine/readme.txt'];
  assert.deepEqual(sourceOf('grass', MATERIALS.grass, files), { kind: 'file', path: files[0] });
  assert.deepEqual(sourceOf('leaves', MATERIALS.leaves, files), { kind: 'file', path: '/x/mine/leaves.flac' }, 'a recording of one\'s own, named after the material, is used first');
  assert.deepEqual(sourceOf('water', MATERIALS.water, files), { kind: 'missing' });
  const bark = sourceOf('bark', MATERIALS.bark, files);
  assert.equal(bark.kind, 'url');
  assert.ok(bark.url.startsWith('https://archive.org/download/') && bark.seconds > 10);
  assert.deepEqual(sourceOf('bark', MATERIALS.bark, ['/x/mine/bark.wav']), { kind: 'file', path: '/x/mine/bark.wav' });
});

test('the options are read, and an unknown one is refused', () => {
  const o = parseArgs(['--from=/a', '--from=/b', '--only=bark,sand', '--again']);
  assert.deepEqual(o.from, ['/a', '/b']);
  assert.deepEqual(o.only, ['bark', 'sand']);
  assert.ok(o.again && !o.report);
  assert.throws(() => parseArgs(['--only=velvet']), /velvet/);
  assert.deepEqual(parseArgs(['--only=water-classic']).only, ['water-classic'], 'a classic recording made for a material can be asked for by its own name');
  assert.throws(() => parseArgs(['--loud']), /--loud/);
});

// ---- softening: nothing may arrive at once ----

const RATE = 48000;
const tone = (seconds, amp, f = 900) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / RATE));
const join = (...parts) => { const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

test('a sound that begins at once is made to come in: its level rises no faster than the rule allows', () => {
  const burst = join(new Float32Array(RATE / 2), tone(0.5, 0.5), new Float32Array(RATE / 2), tone(0.5, 0.5));
  const soft = soften([burst, burst], RATE)[0];
  const before = steadiness(levelsOf(burst, RATE));
  const after = steadiness(levelsOf(soft, RATE));
  assert.ok(before.attack >= 29, `before: ${before.attack.toFixed(0)} dB in one window`);
  assert.ok(after.attack <= STEADY.attack, `after: ${after.attack.toFixed(1)} dB (at most ${STEADY.attack})`);
  // It still reaches its full level a moment later, and is never made louder.
  const late = levelsOf(soft.subarray(RATE / 2 + RATE / 4, RATE), RATE);
  const full = levelsOf(burst.subarray(RATE / 2 + RATE / 4, RATE), RATE);
  assert.ok(Math.abs(late[2] - full[2]) < 0.3, 'a quarter of a second in, it is as it was');
  for (let i = 0; i < burst.length; i += 97) assert.ok(Math.abs(soft[i]) <= Math.abs(burst[i]) + 1e-6);
});

test('a steady sound is left as it is', () => {
  const steady = tone(2, 0.3);
  const soft = soften([steady, steady], RATE)[1];
  const a = levelsOf(steady, RATE);
  const b = levelsOf(soft, RATE);
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < 0.2, `window ${i}: ${a[i].toFixed(2)} → ${b[i].toFixed(2)}`);
});

test('softening treats the recording as the loop it is: a sound running through the seam is not faded in again', () => {
  const steady = tone(1, 0.3);
  const soft = soften([steady, steady], RATE)[0];
  assert.ok(Math.abs(levelsOf(soft, RATE)[0] - levelsOf(steady, RATE)[0]) < 0.2, 'its first window is as loud as the rest');
});

test('the rule also limits how fast anything may arrive', () => {
  assert.ok(STEADY.attack <= 18 && STEADY.rise <= 4, `${STEADY.attack} dB a window, ${STEADY.rise} dB every 10 ms`);
});
