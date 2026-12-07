import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attentionSource } from '../js/attention.js';

const mouse = { hasPointer: true, overScene: true, sinceMove: 2, steering: false, vr: false, guiding: false };

test('on a computer the pointer says what the listener attends to', () => {
  assert.equal(attentionSource(mouse), 'pointer');
});

test('the centre of the view is used when there is no usable pointer', () => {
  assert.equal(attentionSource({ ...mouse, hasPointer: false }), 'view', 'a phone has no pointer');
  assert.equal(attentionSource({ ...mouse, vr: true }), 'view', 'in a headset the head points');
  assert.equal(attentionSource({ ...mouse, overScene: false }), 'view', 'the pointer is over a button or outside the window');
});

test('a pointer that is steering the view does not also play the music', () => {
  assert.equal(attentionSource({ ...mouse, steering: true }), 'view');
});

test('a pointer left lying for half a minute stops counting, and counts again as soon as it moves', () => {
  assert.equal(attentionSource({ ...mouse, sinceMove: 29 }), 'pointer');
  assert.equal(attentionSource({ ...mouse, sinceMove: 31 }), 'view');
  assert.equal(attentionSource({ ...mouse, sinceMove: 0 }), 'pointer');
});

test('while the guide moves the view, the view is what counts', () => {
  assert.equal(attentionSource({ ...mouse, guiding: true }), 'view');
});
