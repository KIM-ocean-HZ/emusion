import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SCENES } from '../js/scenes.js';
import { FALLBACK } from '../js/synth.js';

const manifestPath = new URL('../assets/samples/manifest.json', import.meta.url);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
const recorded = (id) => Boolean(manifest?.instruments?.[id]?.samples?.length);

test('every scene is a complete score', () => {
  assert.equal(SCENES.length, 4);
  const ids = new Set();
  for (const s of SCENES) {
    assert.ok(!ids.has(s.id), `unique id ${s.id}`);
    ids.add(s.id);
    assert.ok(s.progressions.length >= 1);
    for (const prog of s.progressions) assert.ok(prog.length >= 2 && prog.every((c) => c.length >= 3));
    assert.ok(Array.isArray(s.home));
    assert.ok(['synth', 'strings'].includes(s.pad), `${s.id} pad`);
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
    for (const z of s.listen || []) {
      assert.ok(thingIds.has(z.thing), `${s.id} listen zone at a real thing`);
      assert.ok(z.band[0] < z.band[1]);
    }
    for (const ev of s.events) {
      assert.ok(thingIds.has(ev.thing), `${s.id} event answers from a real thing`);
      assert.ok(['low', 'high'].includes(ev.band));
    }
    if (s.ladder) assert.equal(s.ladder.thresholds.length + 1, s.progressions.length);
    assert.ok(s.credit && s.credit.url.startsWith('https://'));
  }
});

test('every instrument a scene uses has recorded samples (after tools/prepare-samples.mjs)', { skip: !manifest && 'no sample manifest yet' }, () => {
  for (const s of SCENES) {
    const used = [
      ...s.things.map((t) => t.instrument),
      ...(s.groove || []).map((g) => g.instrument),
      ...s.events.flatMap((e) => [e.instrument, e.texture].filter(Boolean)),
      ...(s.pad === 'strings' ? ['cello', 'violas', 'violins'] : []),
    ];
    for (const id of used) assert.ok(recorded(id), `${s.id}: ${id} is in the sample manifest`);
  }
});

test('the four scenes do not share a lead instrument', () => {
  const leads = SCENES.map((s) => new Set(s.things.map((t) => t.instrument)));
  for (let i = 0; i < leads.length; i++) {
    for (let j = i + 1; j < leads.length; j++) {
      const shared = [...leads[i]].filter((x) => leads[j].has(x));
      assert.ok(shared.length <= 1, `${SCENES[i].id} and ${SCENES[j].id} share ${shared.join(', ')}`);
    }
  }
});
