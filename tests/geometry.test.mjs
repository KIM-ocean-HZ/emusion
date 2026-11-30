import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uvToDirection, directionToUv, angleBetween, attentionFor } from '../js/geometry.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('the centre of the frame is straight ahead', () => {
  const d = uvToDirection(0.5, 0.5);
  close(d.x, 0);
  close(d.y, 0);
  close(d.z, -1);
});

test('a quarter to the right of centre is to the right, a quarter to the left is to the left', () => {
  close(uvToDirection(0.75, 0.5).x, 1);
  close(uvToDirection(0.25, 0.5).x, -1);
});

test('the frame edges are behind and the top is up', () => {
  close(uvToDirection(0, 0.5).z, 1);
  close(uvToDirection(1, 0.5).z, 1);
  close(uvToDirection(0.3, 0).y, 1);
  close(uvToDirection(0.3, 1).y, -1);
});

test('directionToUv inverts uvToDirection', () => {
  for (const [u, v] of [[0.52, 0.5], [0.1, 0.3], [0.87, 0.62], [0.33, 0.8]]) {
    const back = directionToUv(uvToDirection(u, v));
    close(back.u, u, 1e-9);
    close(back.v, v, 1e-9);
  }
});

test('angleBetween measures degrees', () => {
  close(angleBetween({ x: 0, y: 0, z: -1 }, { x: 1, y: 0, z: 0 }), 90);
  close(angleBetween({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -2 }), 0);
});

test('attention is full inside the radius and gone beyond the falloff', () => {
  assert.equal(attentionFor(5, 10), 1);
  assert.equal(attentionFor(10, 10), 1);
  assert.equal(attentionFor(35, 10, 25), 0);
  const mid = attentionFor(22.5, 10, 25);
  assert.ok(mid > 0.4 && mid < 0.6);
});
