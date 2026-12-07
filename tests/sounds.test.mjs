import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES } from '../js/scenes.js';
import { SOUNDS, GROUPS, paletteOf, defaultMix } from '../js/sounds.js';

test('every place offers only its own sounds: four to six, each a known recording', () => {
  for (const s of SCENES) {
    assert.ok(s.sounds.length >= 4 && s.sounds.length <= 6, `${s.id} has ${s.sounds.length} sounds`);
    const ids = s.sounds.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `${s.id}: no sound twice`);
    for (const x of s.sounds) {
      assert.ok(SOUNDS[x.id], `${s.id}: ${x.id} is in the catalogue`);
      assert.ok(x.level >= 0 && x.level <= 1, `${s.id}/${x.id} level`);
    }
    assert.ok(s.sounds.filter((x) => x.level > 0).length >= 3, `${s.id}: at least three sound by default`);
  }
});

test('a place\'s sounds come from where they are seen: placed at real things, one of them by its band', () => {
  for (const s of SCENES) {
    const things = new Set(s.things.map((t) => t.id));
    for (const x of s.sounds) if (x.at) assert.ok(things.has(x.at), `${s.id}: ${x.id} is placed at a real thing (${x.at})`);
    const banded = s.sounds.filter((x) => x.band);
    assert.equal(banded.length, 1, `${s.id}: one main recording is split by band`);
    assert.ok(banded[0].at && banded[0].band[0] < banded[0].band[1] && banded[0].level > 0);
    assert.ok(s.sounds.filter((x) => x.at).length >= 2, `${s.id}: at least two sounds have a place`);
  }
});

test('no place offers a sound of another kind of place', () => {
  const beach = SCENES.find((s) => s.id === 'beach').sounds.map((x) => x.id);
  assert.ok(!beach.includes('night') && !beach.includes('rainforest') && !beach.includes('stream'));
  const winter = SCENES.find((s) => s.id === 'winter').sounds.map((x) => x.id);
  assert.ok(!winter.includes('waves') && !winter.includes('cicadas') && !winter.includes('rainforest'));
  // The English dawn chorus belongs to none of these ten places.
  for (const s of SCENES) assert.ok(!s.sounds.some((x) => x.id === 'dawn-chorus'), s.id);
});

test('the catalogue is complete: every recording has a name, a kind and a BBC number', () => {
  const numbers = new Set();
  for (const [id, sound] of Object.entries(SOUNDS)) {
    assert.ok(sound.label && sound.note, id);
    assert.ok(sound.group in GROUPS, `${id}: ${sound.group}`);
    assert.match(sound.bbc, /^(NHU)?\d{7,8}$/, id);
    assert.ok(!numbers.has(sound.bbc), `${id}: ${sound.bbc} is used once`);
    numbers.add(sound.bbc);
  }
});

test('the panel lists a place\'s sounds by kind, with names and default levels', () => {
  const beach = SCENES.find((s) => s.id === 'beach');
  const palette = paletteOf(beach);
  assert.deepEqual(palette.map((p) => p.group), [...palette.map((p) => p.group)].sort((a, b) => Object.keys(GROUPS).indexOf(a) - Object.keys(GROUPS).indexOf(b)));
  assert.equal(palette[0].id, 'waves');
  assert.equal(palette[0].label, 'Gentle waves');
  assert.equal(palette[palette.length - 1].group, 'people');
  assert.deepEqual(paletteOf(beach, new Set(['waves', 'terns'])).map((p) => p.id), ['waves', 'terns'], 'only recordings that have been downloaded');
});

test('a place\'s default mix has each of its sounds at its own level and the video\'s sound off', () => {
  const beach = SCENES.find((s) => s.id === 'beach');
  const mix = defaultMix(beach);
  assert.equal(mix.video, 0);
  assert.equal(mix.waves, 0.9);
  assert.equal(mix['beach-voices'], 0, 'offered, but off until chosen');
  assert.equal(Object.keys(mix).length, beach.sounds.length + 1);
});
