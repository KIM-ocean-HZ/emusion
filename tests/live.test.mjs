// The live scene's score, and the shared world clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LIVE, SPARE_CAMERAS } from '../js/live-places.js';
import { FALLBACK } from '../js/synth.js';
import { clockGrid, chordAt, PHRASE, STEP } from '../js/theory.js';

const manifestPath = new URL('../assets/samples/manifest.json', import.meta.url);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;

const validZone = (tz) => {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

test('the live score: six places, each complete', () => {
  assert.equal(LIVE.places.length, 6);
  assert.equal(LIVE.chordNames.length, LIVE.progressions[0].length);
  const ids = new Set();
  const youtube = new Set();
  for (const p of LIVE.places) {
    assert.ok(!ids.has(p.id), `unique id ${p.id}`);
    ids.add(p.id);
    assert.ok(!youtube.has(p.youtube), `${p.id}: a stream used once`);
    youtube.add(p.youtube);
    assert.match(p.youtube, /^[\w-]{11}$/, `${p.id}: a YouTube video ID`);
    assert.ok(Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180, `${p.id}: position`);
    assert.ok(Number.isFinite(p.elevation) && p.elevation >= 0 && p.elevation < 5000, `${p.id}: elevation`);
    assert.ok(validZone(p.tz), `${p.id}: time zone ${p.tz}`);
    assert.ok(p.volume >= 0 && p.volume <= 100, `${p.id}: volume`);
    for (const v of [p.day, p.night]) assert.ok(v.instrument in FALLBACK, `${p.id}: ${v.instrument} has a synthesised stand-in`);
    assert.equal(p.motif.length, 16, `${p.id}: motif has 16 steps`);
    assert.ok(p.motif.some((d) => d != null));
    assert.ok(p.credit.url.endsWith(p.youtube), `${p.id}: credit links to the stream`);
    assert.ok(p.credit.by && p.credit.title);
  }
  for (const s of SPARE_CAMERAS) {
    assert.match(s.youtube, /^[\w-]{11}$/);
    assert.ok(validZone(s.tz), `spare ${s.title}: time zone`);
    assert.ok(!youtube.has(s.youtube), `spare ${s.title} is not already in use`);
  }
});

test('every stress level says how many places wake', async () => {
  const { LEVELS } = await import('../js/levels.js');
  for (const id of Object.keys(LEVELS)) assert.ok(LIVE.wake[id] >= 1 && LIVE.wake[id] <= LIVE.places.length, id);
  assert.ok(LIVE.chordEvery >= 1);
});

test('the six places each have their own daytime lead', () => {
  const leads = LIVE.places.map((p) => p.day.instrument);
  assert.equal(new Set(leads).size, leads.length);
});

test('every live instrument has recorded samples', { skip: !manifest && 'no sample manifest yet' }, () => {
  const used = [LIVE.rain, LIVE.snow, ...LIVE.groove.map((g) => g.instrument), ...LIVE.loops.instruments.filter((id) => id !== 'fmbell'),
    ...LIVE.places.flatMap((p) => [p.day.instrument, p.night.instrument])];
  for (const id of used) assert.ok(manifest.instruments?.[id]?.samples?.length, `${id} is in the sample manifest`);
});

test('the world clock: phrases start on multiples of 10 s since the epoch', () => {
  const wall = 1796208127.3; // 2 December 2026, 10:42:07.3 UTC
  const g = clockGrid(wall, 50, 50.15);
  assert.equal(g.phraseBase, Math.floor(wall / PHRASE));
  near(g.origin, 50 - 7.3, 1e-6);
  assert.ok(g.firstTime >= 50.15 - 1e-9 && g.firstTime < 50.15 + STEP / 2);
  near((g.firstTime - g.origin) / (STEP / 2), g.firstStep, 1e-6);
});

test('two listeners who start at different moments hear the same chord at the same wall-clock time', () => {
  const prog = LIVE.progressions[0];
  // The chord a listener hears at wall time W, having started at wall time S with audio clock A.
  const chordHeard = (S, A, W) => {
    const g = clockGrid(S, A, A + 0.15);
    const audioAtW = A + (W - S);
    const index = Math.floor((audioAtW - g.origin) / PHRASE + 1e-9);
    return chordAt(prog, Math.floor((g.phraseBase + index) / LIVE.chordEvery));
  };
  for (const W of [1796208200, 1796208213.4, 1796208266.9]) {
    assert.deepEqual(chordHeard(1796208127.3, 12, W), chordHeard(1796208190.05, 3000, W));
    assert.deepEqual(chordHeard(1796208127.3, 12, W), chordAt(prog, Math.floor(Math.floor(W / PHRASE) / LIVE.chordEvery)));
  }
});

function near(a, b, tol) {
  assert.ok(Math.abs(a - b) <= tol, `${a} not within ${tol} of ${b}`);
}
