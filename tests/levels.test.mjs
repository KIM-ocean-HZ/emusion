import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, simplifyChord, tempoAt } from '../js/levels.js';

test('the more stressed the listener, the less the experience asks', () => {
  const { high, medium, low } = LEVELS;
  assert.ok(high.music.bpm[0] < medium.music.bpm[0] && medium.music.bpm[0] < low.music.bpm[0], 'slower');
  assert.ok(high.music.melody < medium.music.melody && medium.music.melody <= low.music.melody, 'sparser');
  assert.ok(high.music.groove <= medium.music.groove && medium.music.groove <= low.music.groove, 'less pulse');
  assert.ok(high.interaction.things < medium.interaction.things && medium.interaction.things <= low.interaction.things, 'fewer things');
  assert.ok(high.interaction.dwell > medium.interaction.dwell && medium.interaction.dwell > low.interaction.dwell, 'longer gaze needed');
  assert.ok(high.interaction.maxSinging <= medium.interaction.maxSinging);
  assert.ok(high.music.nature > low.music.nature, 'nature forward when stressed');
  for (const l of Object.values(LEVELS)) assert.ok(l.music.bpm[1] <= l.music.bpm[0], `${l.id} slows down`);
});

test('tempo eases from start to end', () => {
  const l = LEVELS.medium;
  assert.equal(tempoAt(l, 0, 240), 48);
  assert.equal(tempoAt(l, 240, 240), 44);
  const mid = tempoAt(l, 120, 240);
  assert.ok(mid < 48 && mid > 44);
});

test('simple chords keep root, fifth and octave, and at most a suspension', () => {
  assert.deepEqual(simplifyChord([0, 7, 11, 16]).sort((a, b) => a - b), [0, 7, 12]);
  assert.deepEqual(simplifyChord([-5, 0, 2, 7]).sort((a, b) => a - b), [-5, 0, 2, 7]);
  assert.deepEqual(simplifyChord([-3, 4, 7, 11]).sort((a, b) => a - b), [-3, 4, 9, 11]); // A, E, A and an added B: no third
});

test('the layers over the picture ask less of a stressed listener: less colour change, and no motes', () => {
  const { high, medium, low } = LEVELS;
  assert.ok(high.effects.colour > 0 && high.effects.colour < medium.effects.colour && medium.effects.colour <= low.effects.colour);
  assert.equal(high.effects.motes, 0);
  assert.ok(medium.effects.motes > 0 && medium.effects.motes <= low.effects.motes);
});
