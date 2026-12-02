import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Guide, GUIDE, edgeSpeed, wrap, yawPitchOf } from '../js/explore.js';
import { uvToDirection, angleBetween, attentionFor } from '../js/geometry.js';
import { timeline, phaseAt, createThing, stepThing } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { SCENES } from '../js/scenes.js';

const DEG = Math.PI / 180;
const forwardOf = ({ yaw, pitch }) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

test('yaw grows to the left and wraps into (-π, π]', () => {
  assert.ok(Math.abs(yawPitchOf({ x: 0, y: 0, z: -1 }).yaw) < 1e-12);
  assert.ok(Math.abs(yawPitchOf({ x: 1, y: 0, z: 0 }).yaw + Math.PI / 2) < 1e-9, 'right is negative');
  assert.ok(Math.abs(yawPitchOf({ x: 0, y: 1, z: 0 }).pitch - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(wrap(3 * Math.PI / 2) + Math.PI / 2) < 1e-9);
  const v = { yaw: 0.7, pitch: -0.2 };
  const back = yawPitchOf(forwardOf(v));
  assert.ok(Math.abs(back.yaw - v.yaw) < 1e-9 && Math.abs(back.pitch - v.pitch) < 1e-9);
});

test('edge glide is still in the middle and slow at the edges', () => {
  for (const nx of [-0.6, -0.3, 0, 0.3, 0.6]) assert.equal(edgeSpeed(nx), 0);
  assert.ok(edgeSpeed(1) > 0 && edgeSpeed(-1) < 0, 'right edge turns right');
  assert.ok(edgeSpeed(1) <= 25, 'no faster than a slow turn');
  assert.ok(edgeSpeed(0.81) < edgeSpeed(1) / 3, 'eases in');
});

// A whole guided session: the guide, the things' states and the attention they get from the view.
function simulate(scene, levelId, seconds = 360, { handsFrom = Infinity, handsTo = -Infinity } = {}) {
  const level = LEVELS[levelId];
  const tl = timeline(seconds, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const things = scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const guide = new Guide(things);
  const view = { yaw: guide.opening(), pitch: 0 };
  const dt = 1 / 30;
  let lastV = 0;
  const out = { maxTurn: 0, maxTilt: 0, maxAccel: 0, sang: new Set(), still: 0, travelled: 0, things };
  for (let t = 0; t < seconds; t += dt) {
    const phase = phaseAt(t, tl);
    const active = !(t >= handsFrom && t < handsTo);
    const d = guide.step(dt, t, view, { active, phase });
    view.yaw += d.yaw;
    view.pitch += d.pitch;
    const v = Math.hypot(d.yaw, d.pitch) / dt / DEG;
    out.maxTurn = Math.max(out.maxTurn, Math.abs(d.yaw) / dt / DEG);
    out.maxTilt = Math.max(out.maxTilt, Math.abs(d.pitch) / dt / DEG);
    out.maxAccel = Math.max(out.maxAccel, Math.abs(v - lastV) / dt);
    lastV = v;
    out.travelled += Math.abs(d.yaw) / DEG;
    if (active && guide.mode === 'linger' && phase === 'awaken') out.still += dt;
    let singing = things.filter((th) => th.state === 'singing').length;
    const fwd = forwardOf(view);
    for (const th of things) {
      const a = attentionFor(angleBetween(fwd, th.dir), th.def.r);
      const action = stepThing(th, { dt, t, attention: a, phase, canSing: singing < level.interaction.maxSinging, dwell: level.interaction.dwell, notice: level.interaction.notice });
      if (action === 'sing') { singing++; out.sang.add(th.id); }
      if (action === 'rest') singing--;
    }
  }
  return out;
}

test('left alone, the guide brings every woken thing to sing, slowly and smoothly', () => {
  for (const scene of SCENES) {
    for (const levelId of ['high', 'medium']) {
      const r = simulate(scene, levelId);
      assert.equal(r.sang.size, r.things.length, `${scene.id}/${levelId}: every thing sings (${[...r.sang]})`);
      assert.ok(r.maxTurn <= GUIDE.cruise + 0.3, `${scene.id}/${levelId}: turns no faster than ${GUIDE.cruise}°/s (${r.maxTurn.toFixed(2)})`);
      assert.ok(r.maxTilt <= 5.3, `${scene.id}/${levelId}: tilts slowly (${r.maxTilt.toFixed(2)}°/s)`);
      assert.ok(r.maxAccel <= 6, `${scene.id}/${levelId}: gentle starts and stops (${r.maxAccel.toFixed(2)}°/s²)`);
      assert.ok(r.still > 20, `${scene.id}/${levelId}: it lingers (${r.still.toFixed(0)} s)`);
      assert.ok(r.travelled > 300, `${scene.id}/${levelId}: it shows the whole place (${r.travelled.toFixed(0)}°)`);
    }
  }
});

test('the guide gets out of the way at once when the hands take over', () => {
  const scene = SCENES[0];
  const level = LEVELS.high;
  const tl = timeline(300, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const things = scene.things.slice(0, 2).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const guide = new Guide(things);
  const view = { yaw: 0, pitch: 0 };
  const dt = 1 / 60;
  for (let t = 0; t < 20; t += dt) {
    const d = guide.step(dt, t, view, { phase: 'settle' });
    view.yaw += d.yaw;
  }
  assert.ok(Math.abs(guide.v.yaw) > 1.5 * DEG, 'moving');
  for (let t = 20; t < 21; t += dt) guide.step(dt, t, view, { active: false, phase: 'settle' });
  assert.ok(Math.abs(guide.v.yaw) < 0.05 * DEG, 'stopped within a second');
});
