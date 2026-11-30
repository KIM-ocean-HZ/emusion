import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../js/synth.js';
import { KINDS_FOR_TEST } from './kinds.mjs';

test('the instruments the scenes may use are the ones synth.js defines', () => {
  assert.deepEqual([...KINDS].sort(), [...KINDS_FOR_TEST].sort());
});
