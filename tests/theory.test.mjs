import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PHRASE, pentaMidi, chordAt, snapToChord, fitToChord, vary, sparse, harmonyLine, nextGridTime, seeded, withPitches,
} from '../js/theory.js';

const MOTIF = [4, null, 3, null, 2, null, null, 1, 2, null, 0, null, null, null, null, null];

test('a phrase lasts one ten-second breath', () => {
  assert.equal(PHRASE, 10);
});

test('pentatonic degrees map to the major pentatonic, across octaves', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((d) => pentaMidi(60, d)), [60, 62, 64, 67, 69, 72]);
  assert.equal(pentaMidi(60, -1), 57);
  assert.equal(pentaMidi(60, -5), 48);
});

test('chords repeat through the progression', () => {
  const prog = [[0, 4, 7], [5, 9, 12]];
  assert.deepEqual(chordAt(prog, 0), [0, 4, 7]);
  assert.deepEqual(chordAt(prog, 3), [5, 9, 12]);
  assert.deepEqual(chordAt(prog, -1), [5, 9, 12]);
});

test('snapToChord finds the nearest chord tone in any octave', () => {
  assert.equal(snapToChord(62, 60, [0, 4, 7]), 60); // D → C (tie goes down)
  assert.equal(snapToChord(66, 60, [0, 4, 7]), 67); // F# → G
  assert.equal(snapToChord(71, 60, [0, 4, 7]), 72); // B → C above
});

test('fitToChord moves only strong steps and semitone rubs', () => {
  const C = [0, 4, 7];
  assert.equal(fitToChord(62, 60, C, false), 62); // D over C major is fine off the beat
  assert.equal(fitToChord(65, 60, C, false), 64); // F rubs against E
  assert.equal(fitToChord(62, 60, C, true), 60); // on the beat it lands on a chord tone
});

test('variation 0 is the motif; others keep its length, rhythm grid and range', () => {
  const rand = seeded(7);
  assert.deepEqual(vary(MOTIF, 0, rand), MOTIF);
  for (let k = 1; k < 12; k++) {
    const v = vary(MOTIF, k, rand);
    assert.equal(v.length, 16);
    for (const d of v) if (d != null) assert.ok(d >= -2 && d <= 9, `degree ${d} in range`);
    // Notes of the motif stay notes (variations add, move or mirror; they never delete).
    MOTIF.forEach((d, i) => { if (d != null) assert.notEqual(v[i], null); });
  }
});

test('variations differ from the motif', () => {
  const rand = seeded(3);
  assert.notDeepEqual(vary(MOTIF, 1, rand), MOTIF);
  assert.notDeepEqual(vary(MOTIF, 3, rand), MOTIF);
});

test('sparse and harmony lines only use on-beat steps', () => {
  const rand = seeded(1);
  sparse(MOTIF, rand).forEach((d, i) => { if (d != null) assert.equal(i % 2, 0); });
  const h = harmonyLine(MOTIF);
  h.forEach((d, i) => { if (d != null) { assert.equal(i % 2, 0); assert.equal(d, MOTIF[i] - 2); } });
});

test('nextGridTime rounds up to the grid', () => {
  assert.equal(nextGridTime(0, 2, 0.625), 2);
  assert.equal(nextGridTime(2, 2, 0.625), 2);
  assert.equal(nextGridTime(2.1, 2, 0.625), 2.625);
  assert.ok(Math.abs(nextGridTime(12.5, 2.5, 10) - 12.5) < 1e-9);
});

test('a thing takes up the notes it was given, in its own rhythm', () => {
  const _ = null;
  assert.deepEqual(withPitches(MOTIF, [0, 7]), [0, _, 7, _, 0, _, _, 7, 0, _, 7, _, _, _, _, _]);
  assert.deepEqual(withPitches(MOTIF, [12, -9]), [9, _, -2, _, 9, _, _, -2, 9, _, -2, _, _, _, _, _], 'kept within the written range');
  assert.deepEqual(withPitches(MOTIF, []), MOTIF, 'nothing given: its own motif');
  assert.notEqual(withPitches(MOTIF, []), MOTIF, 'a copy, so the score is never changed');
});
