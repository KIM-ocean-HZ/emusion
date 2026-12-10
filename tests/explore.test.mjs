import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Guide, GUIDE, edgeSpeed, wrap, yawPitchOf } from '../js/explore.js';
import { uvToDirection, angleBetween, attentionFor } from '../js/geometry.js';
import { timeline, phaseAt, createThing, stepThing, arrange, arrangedAttention, wakeForArrangement } from '../js/score.js';
import { LEVELS } from '../js/levels.js';
import { SCENES } from '../js/scenes.js';

const DEG = Math.PI / 180;
const LAG = GUIDE.panMax / 2 + 2; // seconds after a voice enters by which the view has reached it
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

// A whole guided session: the written arrangement gives the attention, the guide shows it.
function simulate(scene, levelId, seconds = 240, { handsFrom = Infinity, handsTo = -Infinity } = {}) {
  const level = LEVELS[levelId];
  const tl = timeline(seconds, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const things = scene.things.slice(0, level.interaction.things)
    .map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const cues = arrange(things, tl, { maxSinging: level.interaction.maxSinging });
  wakeForArrangement(things, cues, tl);
  const guide = new Guide(things, { cues, tl });
  const view = guide.opening();
  const home = { ...view };
  const dt = 1 / 30;
  const out = { still: 0, dark: 0, dips: 0, maxSeen: 0, maxZoom: 1, minZoom: 1, sang: new Set(), onEntry: [], sung: 0, unseen: 0, things, cues, tl, home, view };
  let wasDark = false;
  for (let t = 0; t < seconds; t += dt) {
    const phase = phaseAt(t, tl);
    const active = !(t >= handsFrom && t < handsTo);
    const g = guide.step(dt, t, view, { active, phase });
    view.yaw += g.yaw;
    view.pitch += g.pitch;
    const speed = Math.hypot(g.yaw, g.pitch) / dt / DEG;
    const seen = g.fade < 0.5;
    if (seen) out.maxSeen = Math.max(out.maxSeen, speed);
    if (seen && speed < 0.15) out.still += dt;
    if (!seen) out.dark += dt;
    if (g.fade >= 0.9 && !wasDark) out.dips++;
    wasDark = g.fade >= 0.9;
    out.maxZoom = Math.max(out.maxZoom, g.zoom);
    out.minZoom = Math.min(out.minZoom, g.zoom);
    // Once a thing first sings: how soon is it in the picture? (A short turn arrives before the
    // voice; a long one is under way as it begins.)
    for (const th of things) {
      const at = Math.min(...cues.filter((c) => c.id === th.id).map((c) => c.from));
      if (t < at || t > at + LAG || out.onEntry.some((e) => e.id === th.id)) continue;
      const d = yawPitchOf(th.dir);
      const yaw = Math.abs(wrap(d.yaw - view.yaw)) / DEG;
      const pitch = Math.abs(d.pitch - view.pitch) / DEG;
      if ((yaw <= 36 && pitch <= 36 && g.fade < 0.5) || t + dt > at + LAG) out.onEntry.push({ id: th.id, at, after: t - at, yaw, pitch, fade: g.fade });
    }
    // While something has been singing for a few seconds and the view is at rest: is a singing
    // thing in the picture? (The guide must not park on a silent thing while the music is elsewhere.)
    // A voice just entering, or about to, counts as singing: the view arrives a little before it.
    if (cues.some((c) => c.from + 4 <= t && t < c.to)) {
      out.sung += dt;
      const voices = cues.filter((c) => c.from - 3 <= t && t < c.to).map((c) => yawPitchOf(things.find((th) => th.id === c.id).dir));
      const shown = voices.some((d) => Math.abs(wrap(d.yaw - view.yaw)) / DEG <= 36 && Math.abs(d.pitch - view.pitch) / DEG <= 36);
      if (seen && speed < 0.15 && !shown) out.unseen += dt;
    }
    const att = arrangedAttention(cues, things, t);
    let singing = things.filter((th) => th.state === 'singing').length;
    for (const th of things) {
      const action = stepThing(th, { dt, t, attention: att[th.id], phase, canSing: singing < level.interaction.maxSinging, dwell: level.interaction.dwell, notice: level.interaction.notice });
      if (action === 'sing') { singing++; out.sang.add(th.id); }
      if (action === 'rest') singing--;
    }
    if (Math.abs(t - (handsTo + 1)) < dt / 2) out.afterHands = { ...view };
  }
  out.seconds = seconds;
  out.guide = guide;
  return out;
}

// The owner, 10 December: the slow pans that filled most of the time were tiring (when would it
// move?) and slow; then, the dips to dark and the push-in were not wanted either: the view should
// be seen to turn, and the picture should not grow and shrink.
test('the guide rests, then turns the view where it can be seen: never dark, never pushed in, never fast', () => {
  for (const scene of SCENES) {
    for (const levelId of ['high', 'medium', 'low']) {
      const r = simulate(scene, levelId);
      const where = `${scene.id}/${levelId}`;
      assert.ok(r.still / r.seconds >= 0.72, `${where}: still for ${(100 * r.still / r.seconds).toFixed(0)}% of the session`);
      assert.ok(r.maxSeen <= 1.5 * GUIDE.panFast + 0.5, `${where}: turns at most ${r.maxSeen.toFixed(2)}°/s`);
      assert.ok(r.guide.moves.every((m) => m.kind === 'pan'), `${where}: every move is a turn that can be seen`);
      for (const m of r.guide.moves.slice(1)) {
        // (a turn right round, and as far up or down as the guide goes, at its quickest)
        const longest = Math.max(GUIDE.panMax, Math.hypot(180, 2 * GUIDE.pitchMax) / GUIDE.panFast);
        assert.ok(m.t1 - m.t0 >= GUIDE.panMin - 1e-9 && m.t1 - m.t0 <= longest + 1e-9, `${where}: a turn of ${(m.t1 - m.t0).toFixed(1)} s`);
      }
      assert.equal(r.dark, 0, `${where}: the picture never goes dark`);
      assert.ok(r.minZoom === 1 && r.maxZoom === 1, `${where}: and is never pushed in (${r.minZoom}–${r.maxZoom})`);
    }
  }
});

test('the guide shows the arrangement: each thing is in the picture when it first sings, and the picture stays with the music', () => {
  for (const scene of SCENES) {
    for (const levelId of ['high', 'medium', 'low']) {
      const r = simulate(scene, levelId);
      const where = `${scene.id}/${levelId}`;
      assert.equal(r.sang.size, r.things.length, `${where}: every thing sings (${[...r.sang]})`);
      assert.equal(r.onEntry.length, r.things.length, `${where}: ${r.onEntry.length} first entries`);
      for (const e of r.onEntry) {
        // On a wide screen the picture reaches 56° to either side and 40° up and down.
        assert.ok(e.yaw <= 36 && e.pitch <= 36, `${where}: ${e.id}, first singing at ${e.at.toFixed(0)} s, is still ${e.yaw.toFixed(0)}° to the side and ${e.pitch.toFixed(0)}° above or below the middle of the view ${e.after.toFixed(1)} s later`);
      }
      assert.ok(r.unseen / r.sung <= 0.03, `${where}: for ${(100 * r.unseen / r.sung).toFixed(0)}% of the singing, the view rests where nothing sings`);
      assert.equal(r.dips, 0, `${where}: ${r.dips} dips to dark`);
    }
  }
});

test('a guided session opens beside its first view, with the first thing in the picture, and ends where it began', () => {
  for (const scene of SCENES) {
    const r = simulate(scene, 'medium');
    const first = yawPitchOf(r.things[0].dir);
    const side = Math.abs(wrap(r.home.yaw - first.yaw)) / DEG;
    // On a wide screen the picture reaches 56° to either side.
    assert.ok(side <= 50, `${scene.id}: at the opening the first thing is ${side.toFixed(0)}° to the side`);
    assert.ok(Math.abs(wrap(r.view.yaw - r.home.yaw)) / DEG < 1 && Math.abs(r.view.pitch - r.home.pitch) / DEG < 1, `${scene.id}: the last view is the first`);
  }
});

test('the opening is a slower pan, not a dip, wherever the first thing is: the place has only just appeared', () => {
  for (const scene of SCENES) {
    for (const levelId of ['high', 'medium', 'low']) {
      const level = LEVELS[levelId];
      const tl = timeline(240, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
      const things = scene.things.slice(0, level.interaction.things).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
      const guide = new Guide(things, { cues: arrange(things, tl, { maxSinging: level.interaction.maxSinging }), tl });
      assert.equal(guide.moves[0].kind, 'pan', `${scene.id}/${levelId}`);
      assert.ok(guide.moves[0].t1 - guide.moves[0].t0 >= 5, `${scene.id}/${levelId}: it takes ${(guide.moves[0].t1 - guide.moves[0].t0).toFixed(0)} s`);
    }
  }
});

test('the guide gets out of the way at once when the hands take over, and finds its place again afterwards', () => {
  const scene = SCENES[0];
  // The hands hold the view from 60 s to 80 s (the page then waits for them to rest before
  // calling the guide active again).
  const r = simulate(scene, 'medium', 240, { handsFrom: 60, handsTo: 80 });
  const free = simulate(scene, 'medium', 240);
  assert.ok(Math.abs(wrap(r.view.yaw - free.view.yaw)) / DEG < 1, 'it ends on the same view as an undisturbed session');
  // While the hands have it, the guide adds nothing.
  const level = LEVELS.medium;
  const tl = timeline(240, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const things = scene.things.slice(0, 4).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const guide = new Guide(things, { cues: arrange(things, tl, { maxSinging: 2 }), tl });
  const view = guide.opening();
  const dt = 1 / 60;
  let t = 0;
  for (; t < 20; t += dt) { const g = guide.step(dt, t, view, {}); view.yaw += g.yaw; view.pitch += g.pitch; }
  const g = guide.step(dt, t, view, { active: false });
  assert.equal(g.yaw, 0);
  assert.equal(g.pitch, 0);
  let fade = g.fade;
  for (let k = 0; k < 30; k++) fade = guide.step(dt, t + k * dt, view, { active: false }).fade;
  assert.ok(fade < 0.05, 'and any darkness lifts within half a second');
});

// ---- arriving at another node of a walk: the guide begins part-way through the session ----

test('a guide that begins part-way opens on its first thing and makes no move before it begins', () => {
  const scene = SCENES[0];
  const tl = timeline(240, { arrive: 30, settle: 35, gap: 16 });
  const things = scene.things.slice(0, 3).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const stay = { ...tl, arrive: 100, settleAt: Infinity };
  const cues = arrange(things, { ...stay, settleAt: 160 }, { maxSinging: 2 });
  const guide = new Guide(things, { cues, tl: stay }, { start: 100, establish: 0 });
  const open = guide.opening();
  const first = things.find((th) => th.id === cues[0].id);
  assert.ok(angleBetween(forwardOf(open), first.dir) <= first.def.r + GUIDE.frameYaw, 'the first voice is in the opening picture');
  assert.ok(guide.moves.every((m) => m.t0 >= 100), `no move begins before the arrival (${guide.moves.map((m) => m.t0.toFixed(0))})`);
  const at = guide.poseAt(100);
  assert.ok(Math.abs(wrap(at.yaw - open.yaw)) < 1e-9 && Math.abs(at.pitch - open.pitch) < 1e-9 && at.fade === 0, 'on arriving, the view is the opening view');
  assert.equal(at.zoom, 1, 'and the picture is not pushed in');
  assert.equal(guide.poseAt(130).zoom, 1);
  // With no settle part of its own (the walk goes on), it never turns back to where it began.
  const last = guide.moves[guide.moves.length - 1];
  assert.ok(!last || last.t1 <= 160 + GUIDE.panMax + 4, 'no move home after the stay');
});

test('a picture that has only just appeared rests: no move for a few seconds after an arrival, and no dip at all', () => {
  for (const scene of SCENES) {
    const tl = timeline(240, { arrive: 30, settle: 35, gap: 16 });
    const things = scene.things.slice(0, 4).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
    const cues = arrange(things, { arrive: 100, settleAt: 160 }, { maxSinging: 2 });
    const guide = new Guide(things, { cues, tl: { ...tl, arrive: 100, settleAt: Infinity } }, { start: 100, establish: 0 });
    const tell = (moves) => `${scene.id}: ${moves.map((m) => `${m.kind} at ${m.t0.toFixed(1)}`)}`;
    const early = guide.moves.filter((m) => m.t0 < 100 + GUIDE.rest - 1e-9);
    assert.equal(early.length, 0, tell(early));
    const dips = guide.moves.filter((m) => m.kind !== 'pan');
    assert.equal(dips.length, 0, tell(dips));
  }
});

test('the guide can say when it will move next, and to what', () => {
  const scene = SCENES[0];
  const level = LEVELS.medium;
  const tl = timeline(240, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const things = scene.things.slice(0, level.interaction.things).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
  const guide = new Guide(things, { cues: arrange(things, tl, { maxSinging: level.interaction.maxSinging }), tl });
  const stops = guide.stops();
  assert.equal(stops.length, guide.moves.length);
  assert.deepEqual(stops.map((x) => x.at), guide.moves.map((m) => m.t0), 'each is the moment a move begins');
  for (const x of stops.slice(0, -1)) assert.ok(things.some((th) => th.id === x.id), `${x.id} is a thing of the place`);
  assert.equal(stops[stops.length - 1].id, null, 'the last goes home');
});
