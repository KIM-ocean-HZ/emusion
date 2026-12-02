import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SCENES } from '../js/scenes.js';
import { FALLBACK } from '../js/synth.js';

const manifestPath = new URL('../assets/samples/manifest.json', import.meta.url);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const recorded = (id) => Boolean(manifest?.instruments?.[id]?.samples?.length);

test('every scene is a complete score', () => {
  assert.equal(SCENES.length, 10);
  const ids = new Set();
  for (const s of SCENES) {
    assert.ok(!ids.has(s.id), `unique id ${s.id}`);
    ids.add(s.id);
    assert.ok(s.progressions.length >= 1);
    for (const prog of s.progressions) assert.ok(prog.length >= 2 && prog.every((c) => c.length >= 3));
    assert.ok(Array.isArray(s.home));
    assert.ok(s.pad && typeof s.pad.synth === 'number', `${s.id} pad`);
    assert.ok(s.nature && Object.keys(s.nature).length >= 1, `${s.id} has default nature sounds`);
    assert.ok(s.anchor && s.anchor.ambience in s.nature, `${s.id} anchors one of its own nature sounds`);
    assert.ok(s.anchor.band[0] < s.anchor.band[1]);
    assert.equal(s.loops.notes.length, s.loops.periods.length);
    for (const id of [...s.loops.instruments, s.fragments.instrument]) assert.ok(id in FALLBACK, `${s.id}: ${id} has a stand-in`);
    // Loop periods must not line up: no period is a multiple of another (to 0.5 s).
    for (const a of s.loops.periods) for (const b of s.loops.periods) if (a < b) assert.ok(Math.abs(b / a - Math.round(b / a)) * a > 0.5, `${a} and ${b} line up`);
    assert.equal(s.things.length, 5);
    const thingIds = new Set(s.things.map((t) => t.id));
    assert.equal(thingIds.size, 5);
    for (const th of s.things) {
      assert.ok(th.u >= 0 && th.u <= 1 && th.v >= 0 && th.v <= 1, `${s.id}/${th.id} position`);
      assert.ok(th.r > 0 && th.r < 30);
      assert.ok(th.instrument in FALLBACK, `${s.id}/${th.id} instrument ${th.instrument} has a synthesised stand-in`);
      assert.equal(th.motif.length, 16, `${s.id}/${th.id} motif has 16 steps`);
      assert.ok(th.motif.some((d) => d != null));
    }
    for (const g of s.groove || []) {
      assert.equal(g.pattern.length, 16, `${s.id} groove ${g.instrument} has 16 sixteenths`);
      if (g.at) assert.ok(thingIds.has(g.at), `${s.id} groove sits at a real thing`);
      if (!g.unpitched) assert.ok(g.instrument in FALLBACK);
    }
    assert.ok(thingIds.has(s.anchor.thing), `${s.id} anchor at a real thing`);
    for (const ev of s.events) {
      assert.ok(thingIds.has(ev.thing), `${s.id} event answers from a real thing`);
      assert.ok(['low', 'high'].includes(ev.band));
    }
    if (s.ladder) assert.equal(s.ladder.thresholds.length + 1, s.progressions.length);
    if (s.scale) assert.ok(s.scale.length === 5 && s.scale[0] === 0, `${s.id} scale has five notes from the tonic`);
    assert.ok(s.credit && s.credit.url.startsWith('https://'));
  }
});

test('every instrument a scene uses has recorded samples (after tools/prepare-samples.mjs)', { skip: !manifest && 'no sample manifest yet' }, () => {
  for (const s of SCENES) {
    const used = [
      ...s.things.map((t) => t.instrument),
      ...(s.groove || []).map((g) => g.instrument),
      ...s.events.flatMap((e) => [e.instrument, e.texture].filter(Boolean)),
      ...(s.pad.strings ? ['cello', 'violas'] : []),
      ...s.loops.instruments,
      s.fragments.instrument,
    ];
    for (const id of used) if (id !== 'fmbell') assert.ok(recorded(id), `${s.id}: ${id} is in the sample manifest`);
  }
});

test('no two scenes share more than two lead instruments', () => {
  const leads = SCENES.map((s) => new Set(s.things.map((t) => t.instrument)));
  for (let i = 0; i < leads.length; i++) {
    for (let j = i + 1; j < leads.length; j++) {
      const shared = [...leads[i]].filter((x) => leads[j].has(x));
      assert.ok(shared.length <= 2, `${SCENES[i].id} and ${SCENES[j].id} share ${shared.join(', ')}`);
    }
  }
});
