import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALKS, WALK_VIDEOS, WALKING, nodeScene, walkAsPlace, linkAt, stayAt, stayCues, walkPicture } from '../js/walks.js';
import { uvToDirection, angleBetween } from '../js/geometry.js';
import { timeline, createThing, ARRANGE, WALK } from '../js/score.js';
import { Guide, GUIDE, wrap, yawPitchOf } from '../js/explore.js';
import { LEVELS } from '../js/levels.js';
import { SCENES } from '../js/scenes.js';
import { SOUNDS } from '../js/sounds.js';
import { FALLBACK } from '../js/synth.js';

test('every node of a walk is a complete score, like a place', () => {
  for (const walk of WALKS) {
    assert.ok(walk.nodes.length >= 3, `${walk.id} has ${walk.nodes.length} nodes`);
    assert.ok(walk.credit.url.startsWith('https://'));
    const ids = walk.nodes.map((n) => n.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) {
      const s = nodeScene(walk, id);
      const where = `${walk.id}/${id}`;
      assert.equal(s.id, where);
      assert.ok(s.video && s.title);
      assert.ok(s.progressions.length >= 1 && s.progressions[0].every((c) => c.length >= 3), where);
      assert.ok(Array.isArray(s.home) && s.pad && typeof s.key === 'number', where);
      assert.ok(s.things.length >= 3 && s.things.length <= 5, `${where} has ${s.things.length} things`);
      const thingIds = new Set(s.things.map((t) => t.id));
      assert.equal(thingIds.size, s.things.length);
      for (const th of s.things) {
        assert.ok(th.u >= 0 && th.u <= 1 && th.v >= 0 && th.v <= 1 && th.r > 0 && th.r < 30, `${where}/${th.id}`);
        assert.ok(th.instrument in FALLBACK, `${where}/${th.id}: ${th.instrument}`);
        assert.equal(th.motif.length, 16);
        assert.ok(th.motif.some((d) => d != null));
      }
      assert.ok(s.sounds.length >= 3 && s.sounds.length <= 6, where);
      for (const x of s.sounds) {
        assert.ok(SOUNDS[x.id], `${where}: ${x.id} is in the catalogue`);
        if (x.at) assert.ok(thingIds.has(x.at), `${where}: ${x.id} at ${x.at}`);
      }
      assert.equal(s.sounds.filter((x) => x.band).length, 1, `${where}: one main recording`);
      assert.ok(s.nadir > 0 && s.nadir < 0.3, `${where}: the person under the camera is veiled`);
      for (const ev of s.events) assert.ok(thingIds.has(ev.thing));
    }
  }
});

test('the nodes of a walk are joined both ways along the trail, and every light is on the frame', () => {
  for (const walk of WALKS) {
    const ids = walk.nodes.map((n) => n.id);
    for (const node of walk.nodes) {
      assert.ok(node.links.length >= 1, `${node.id} leads somewhere`);
      for (const link of node.links) {
        assert.ok(ids.includes(link.to) && link.to !== node.id, `${node.id} → ${link.to}`);
        assert.ok(link.u >= 0 && link.u <= 1 && link.v > 0.3 && link.v < 0.8, `${node.id} → ${link.to}: the light is near the horizon`);
        assert.ok(link.face >= 0 && link.face <= 1 && link.label);
        const back = walk.nodes.find((n) => n.id === link.to).links.some((l) => l.to === node.id);
        assert.ok(back, `one can walk back from ${link.to} to ${node.id}`);
        // The light must not sit on a thing, or pointing at it would also play the thing.
        for (const th of node.things) {
          const d = Math.hypot(((link.u - th.u + 0.5) % 1 - 0.5) * 360, (link.v - th.v) * 180);
          assert.ok(d > th.r, `${node.id}: the light to ${link.to} is ${d.toFixed(0)}° from ${th.id}`);
        }
      }
    }
    // From the first node every node can be reached.
    const seen = new Set([ids[0]]);
    for (let grew = true; grew;) {
      grew = false;
      for (const node of walk.nodes) {
        if (!seen.has(node.id)) continue;
        for (const l of node.links) if (!seen.has(l.to)) { seen.add(l.to); grew = true; }
      }
    }
    assert.equal(seen.size, ids.length);
  }
});

test('a walk is listed like a place, by its first node, and does not reuse a place\'s name', () => {
  const place = walkAsPlace(WALKS[0]);
  assert.equal(place.id, 'silverfalls');
  assert.equal(place.title, 'Waterfall trail');
  assert.equal(place.video, 'silver-a');
  assert.deepEqual(place.nodes, ['trail', 'mouth', 'cavern']);
  assert.ok(place.things.length >= 3 && place.walk);
  for (const s of SCENES) {
    assert.notEqual(s.id, place.id);
    for (const v of WALK_VIDEOS) assert.notEqual(s.video, v.video);
  }
});

test('the nodes of a walk share a key, so that walking never jolts the harmony', () => {
  for (const walk of WALKS) {
    const keys = new Set(walk.nodes.map((n) => nodeScene(walk, n.id).key));
    assert.equal(keys.size, 1);
  }
});

// ---- finding the lights on the path ----

test('a light on the path is found by pointing at it, and by nothing else', () => {
  const mouth = WALKS[0].nodes.find((n) => n.id === 'mouth');
  for (const link of mouth.links) {
    assert.equal(linkAt(mouth.links, uvToDirection(link.u, link.v))?.to, link.to);
    assert.equal(linkAt(mouth.links, uvToDirection(link.u + (WALKING.reach - 1) / 360, link.v))?.to, link.to, 'a little beside it still counts');
    assert.equal(linkAt(mouth.links, uvToDirection(link.u + (WALKING.reach + 2) / 360, link.v)), null);
  }
  for (const th of mouth.things) assert.equal(linkAt(mouth.links, uvToDirection(th.u, th.v)), null, `pointing at ${th.id} is not walking`);
  assert.equal(linkAt([], uvToDirection(0.5, 0.5)), null);
});

// ---- the picture during a walk ----

test('a walk is a step forward into the dark and out of it: the picture pushes in as it fades, and comes back at rest', () => {
  assert.deepEqual(walkPicture(0), { stage: 'out', fade: 0, zoom: 1 });
  let last = walkPicture(0);
  for (let x = 0.05; x <= WALKING.out; x += 0.05) {
    const p = walkPicture(x);
    assert.ok(p.fade >= last.fade && p.zoom >= last.zoom, 'only ever darker and nearer');
    last = p;
  }
  const dark = walkPicture(WALKING.out + 0.01);
  assert.equal(dark.stage, 'dark');
  assert.equal(dark.fade, 1);
  assert.equal(walkPicture(30).fade, 1, 'it waits in the dark for as long as the next picture is not ready');
  const back = walkPicture(WALKING.out + WALKING.dark, 0);
  assert.equal(back.stage, 'in');
  assert.equal(back.fade, 1);
  assert.ok(back.zoom > 1 && back.zoom < dark.zoom, 'the step is completed on the other side');
  const done = walkPicture(20, WALKING.in);
  assert.deepEqual(done, { stage: 'done', fade: 0, zoom: 1 });
  assert.ok(WALKING.out + WALKING.dark + WALKING.in <= 4, 'the whole walk takes a few seconds');
});

// ---- the guide walks the trail ----

test('each node writes its own sections for the guide: its own things, one voice to open, two at most', () => {
  for (const walk of WALKS) {
    for (const node of walk.nodes) {
      const ids = node.things.map((t) => t.id);
      assert.ok(node.arrangement.length >= 2 && node.arrangement.length <= 4, `${node.id}: ${node.arrangement.length} sections`);
      assert.equal(node.arrangement[0].length, 1, `${node.id} opens with one voice`);
      for (const set of node.arrangement) {
        assert.ok(set.length >= 1 && set.length <= 2);
        for (const id of set) assert.ok(ids.includes(id), `${node.id}: ${id}`);
      }
      // The first two things are the ones the most stressed level wakes: they carry the piece.
      assert.ok(ids.slice(0, 2).includes(node.arrangement[0][0]), `${node.id} opens with a thing every level wakes`);
    }
  }
});

test('the guide\'s stay at a node: the time left is shared along the rest of the trail', () => {
  const walk = WALKS[0];
  const tl = timeline(240, { arrive: 30, settle: 30 }); // 180 s to share
  assert.deepEqual(stayAt(walk, 'trail', 0, tl), { from: 30, to: 90, next: 'mouth' });
  assert.deepEqual(stayAt(walk, 'mouth', 90, tl), { from: 90, to: 150, next: 'cavern' });
  assert.deepEqual(stayAt(walk, 'cavern', 150, tl), { from: 150, to: 210, next: null });
  // The listener walked on early: the guide shares what is left between the two nodes that remain.
  assert.deepEqual(stayAt(walk, 'mouth', 50, tl), { from: 50, to: 130, next: 'cavern' });
  // Walked back: it will walk forward again in time.
  assert.equal(stayAt(walk, 'trail', 100, tl).next, 'mouth');
  // Too late to go on: it stays to the end of the piece.
  assert.deepEqual(stayAt(walk, 'mouth', 150, tl), { from: 150, to: 210, next: null });
  assert.equal(stayAt(walk, 'mouth', 220, tl).next, null);
});

test('a stay too short to play anything in has no arrangement', () => {
  const walk = WALKS[0];
  const things = nodeScene(walk, 'mouth').things.map((def) => ({ id: def.id }));
  assert.deepEqual(stayCues(walk, 'mouth', things, { from: 200, to: 208, next: null }, { maxSinging: 2 }), []);
  const cues = stayCues(walk, 'mouth', things, { from: 90, to: 150, next: 'cavern' }, { maxSinging: 2 });
  assert.ok(Math.abs(cues[0].from - (90 + ARRANGE.lead)) < 1e-9);
  assert.ok(Math.max(...cues.map((c) => c.to)) <= 150 - ARRANGE.tail);
});

const DEG = Math.PI / 180;

// A whole guided walk, as the page runs it: a guide for each stay, planned on arriving.
function guidedWalk(walk, levelId, seconds = 240) {
  const level = LEVELS[levelId];
  const tl = timeline(seconds, { arrive: level.interaction.arrive, settle: 35, gap: level.interaction.gap });
  const out = { stays: [], dips: 0, seen: 0, still: 0, fastest: 0, entries: [], tl };
  const dt = 1 / 30;
  let nodeId = walk.nodes[0].id;
  let t = 0;
  while (nodeId) {
    const scene = nodeScene(walk, nodeId);
    const stay = stayAt(walk, nodeId, t, tl);
    const things = scene.things.slice(0, level.interaction.things).map((def, i) => ({ ...createThing(def, i, tl), dir: uvToDirection(def.u, def.v) }));
    const cues = stayCues(walk, nodeId, things, stay, { maxSinging: level.interaction.maxSinging });
    const guide = new Guide(things, { cues, tl: { ...tl, settleAt: stay.next ? Infinity : tl.settleAt } }, t > 0 ? { start: t, establish: 0 } : {});
    const view = guide.opening();
    const until = stay.next ? stay.to : tl.total;
    let wasDark = false;
    for (let x = t; x < until; x += dt) {
      const g = guide.step(dt, x, view, { active: true });
      view.yaw += g.yaw;
      view.pitch += g.pitch;
      const speed = Math.hypot(g.yaw, g.pitch) / dt / DEG;
      if (g.fade < 0.5) {
        out.seen += dt;
        if (speed < 0.15) out.still += dt;
        out.fastest = Math.max(out.fastest, speed);
      }
      if (g.fade >= 0.9 && !wasDark) out.dips++;
      wasDark = g.fade >= 0.9;
      // Once a thing first sings at this node: how soon is it in the picture?
      for (const th of things) {
        const mine = cues.filter((c) => c.id === th.id);
        if (!mine.length) continue;
        const at = Math.min(...mine.map((c) => c.from));
        const lag = GUIDE.panMax / 2 + 2;
        if (x < at || x > at + lag || out.entries.some((e) => e.node === nodeId && e.id === th.id)) continue;
        const d = yawPitchOf(th.dir);
        const yaw = Math.abs(wrap(d.yaw - view.yaw)) / DEG;
        const pitch = Math.abs(d.pitch - view.pitch) / DEG;
        if ((yaw <= 36 && pitch <= 36) || x + dt > at + lag) out.entries.push({ node: nodeId, id: th.id, yaw, pitch, fade: g.fade, after: x - at });
      }
    }
    out.stays.push({ node: nodeId, ...stay, cues });
    t = stay.to;
    nodeId = stay.next;
  }
  return out;
}

test('the guide walks the whole trail calmly at every level: long stays, a picture that rests, no dips', () => {
  for (const walk of WALKS) {
    for (const levelId of ['high', 'medium', 'low']) {
      const r = guidedWalk(walk, levelId);
      const where = `${walk.id}/${levelId}`;
      assert.deepEqual(r.stays.map((s) => s.node), walk.nodes.map((n) => n.id), `${where} reaches the end of the trail in four minutes`);
      for (const s of r.stays) {
        assert.ok(s.to - s.from >= WALK.stay, `${where}: ${(s.to - s.from).toFixed(0)} s at ${s.node}`);
        assert.ok(s.cues.length >= 2, `${where}: ${s.node} has an arrangement`);
      }
      assert.ok(r.still / r.seen >= 0.72, `${where}: still for ${(100 * r.still / r.seen).toFixed(0)}% of what is seen`);
      // Turns that can be seen (the owner's choice of 10 December), never fast.
      assert.ok(r.fastest <= 1.5 * GUIDE.panFast + 0.5, `${where}: turns at most ${r.fastest.toFixed(2)}°/s in view`);
      // The walks themselves are the only dark moments.
      assert.equal(r.dips, 0, `${where}: ${r.dips} dips besides the walks themselves`);
      for (const e of r.entries) {
        assert.ok(e.yaw <= 36 && e.pitch <= 36 && e.fade < 0.5, `${where}: ${e.node}/${e.id} is still ${e.yaw.toFixed(0)}° to the side, ${e.pitch.toFixed(0)}° above or below ${e.after.toFixed(1)} s after it enters`);
      }
    }
  }
});

test('a three-minute guided walk goes less far, and still never hurries', () => {
  const r = guidedWalk(WALKS[0], 'medium', 180);
  assert.deepEqual(r.stays.map((s) => s.node), ['trail', 'mouth']);
  for (const s of r.stays) assert.ok(s.to - s.from >= WALK.stay);
  assert.ok(GUIDE.rest > 0);
});
