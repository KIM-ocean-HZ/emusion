import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, kindOf, markLevel, cursorFor, CURSORS, wordsFor, legendFor, glyph } from '../js/marks.js';

const thing = (over) => ({ state: 'stirring', att: 0, ...over });

// ---- what a thing answers to ----

test('a thing that can be touched is marked by how its sound comes: held, or stroked', () => {
  assert.equal(kindOf({ material: 'water', mode: 'hold', play: true }), 'touch-hold');
  assert.equal(kindOf({ material: 'bark', mode: 'stroke', play: true }), 'touch-stroke');
});

test('a thing without a material plays its notes under a press, where the level lets it', () => {
  assert.equal(kindOf({ material: null, play: true }), 'play');
  assert.equal(kindOf({ material: null, play: false }), 'sing', 'otherwise it only sings when looked at');
});

test('in a headset nothing can be pressed: every thing is one that sings when looked at', () => {
  assert.equal(kindOf({ material: 'water', mode: 'hold', play: true, press: false }), 'sing');
  assert.equal(kindOf({ material: null, play: true, press: false }), 'sing');
});

test('where the music does not follow the listener, a thing that cannot be pressed has no mark', () => {
  assert.equal(kindOf({ material: null, play: false, follows: false }), null);
  assert.equal(kindOf({ material: 'snow', mode: 'stroke', follows: false }), 'touch-stroke', 'touching does not need it');
});

// ---- how clearly its mark shows ----

test('what can be pressed is marked before it wakes; what only sings is marked once it has woken', () => {
  for (const kind of ['touch-hold', 'touch-stroke', 'play']) {
    const asleep = markLevel(thing({ state: 'asleep' }), kind);
    const awake = markLevel(thing(), kind);
    assert.ok(asleep >= 0.5, `${kind}, asleep: ${asleep}`);
    assert.ok(awake > asleep && awake < 1, `${kind}: ${asleep} < ${awake}`);
  }
  assert.equal(markLevel(thing({ state: 'asleep' }), 'sing'), 0, 'looking at a sleeping thing does not make it sing');
  assert.ok(markLevel(thing(), 'sing') >= 0.5);
  assert.ok(markLevel(thing({ state: 'singing' }), 'sing') >= 0.5);
});

test('the mark under the pointer, or under the hand, stands out', () => {
  for (const kind of KINDS) {
    assert.equal(markLevel(thing(), kind, { hovered: true }), 1, kind);
    assert.equal(markLevel(thing({ state: 'asleep' }), 'touch-hold', { held: true }), 1);
  }
  assert.equal(markLevel(thing({ state: 'asleep' }), 'sing', { hovered: true }), 0, 'nothing to show on what cannot answer yet');
});

test('a thing with no mark shows none, and during the first-minute guide only what has woken is marked', () => {
  assert.equal(markLevel(thing(), null), 0);
  assert.equal(markLevel(thing({ state: 'asleep' }), 'touch-stroke', { teaching: true }), 0);
  assert.ok(markLevel(thing(), 'touch-stroke', { teaching: true }) > 0);
});

// ---- the pointer ----

test('the pointer says what a press would do: turn the view, walk on, or hold a thing', () => {
  assert.equal(cursorFor({ over: null }), 'look');
  assert.equal(cursorFor({ over: 'sing' }), 'look', 'a press on a thing that only sings turns the view');
  assert.equal(cursorFor({ over: 'light' }), 'walk');
  assert.equal(cursorFor({ over: 'touch-hold' }), 'touch-hold');
  assert.equal(cursorFor({ over: 'touch-stroke' }), 'touch-stroke');
  assert.equal(cursorFor({ over: 'play' }), 'play');
});

test('while the hand is busy the pointer shows what it is doing, whatever passes under it', () => {
  assert.equal(cursorFor({ over: 'touch-hold', gesture: 'dragging' }), 'looking');
  assert.equal(cursorFor({ over: null, gesture: 'dragging' }), 'looking');
  assert.equal(cursorFor({ over: null, gesture: 'holding', held: 'touch-stroke' }), 'touch-stroke-held');
  assert.equal(cursorFor({ over: 'play', gesture: 'holding', held: 'touch-hold' }), 'touch-hold-held');
  assert.equal(cursorFor({ over: 'play', gesture: 'holding', held: 'play' }), 'play-held');
  assert.equal(cursorFor({ over: 'touch-stroke', gesture: 'waiting' }), 'touch-stroke', 'a press not yet decided keeps the thing\'s pointer');
});

test('every pointer has a shape: the system\'s own for turning and walking, drawn ones for holding', () => {
  const names = ['look', 'looking', 'walk', 'touch-hold', 'touch-stroke', 'play', 'touch-hold-held', 'touch-stroke-held', 'play-held'];
  for (const name of names) assert.ok(CURSORS[name], name);
  assert.equal(CURSORS.look, 'grab');
  assert.equal(CURSORS.looking, 'grabbing');
  assert.equal(CURSORS.walk, 'pointer');
  for (const name of names.slice(3)) {
    assert.match(CURSORS[name], /^url\("data:image\/svg\+xml,[^"]+"\) 16 16, pointer$/, `${name}: drawn, pointing with its middle, and a plain hand where drawn pointers are not shown`);
  }
  assert.equal(new Set(names.map((n) => CURSORS[n])).size, names.length, 'no two alike');
});

// ---- the words beside the pointer ----

const fresh = () => new Set();

test('resting the pointer on a thing says what to do with it, until the listener has done it', () => {
  const say = (over, more) => wordsFor({ over, awake: true, learned: fresh(), ...more })?.text;
  assert.match(say('touch-hold'), /press and hold/i);
  assert.match(say('touch-stroke'), /press and hold.*stroke/i);
  assert.match(say('play'), /press and hold.*play/i);
  assert.match(say('sing'), /rest.*sings/i);
  assert.notEqual(say('touch-hold'), say('touch-stroke'));
  assert.equal(say(null), undefined);
  assert.equal(say('light'), undefined, 'a light on the path has its own label');
  for (const kind of KINDS) assert.equal(wordsFor({ over: kind, awake: true, learned: new Set([kind]) }), null, `${kind}, once learned`);
});

test('a sleeping thing that only sings is not explained: it cannot answer yet', () => {
  assert.equal(wordsFor({ over: 'sing', awake: false, learned: fresh() }), null);
  assert.ok(wordsFor({ over: 'touch-stroke', awake: false, learned: fresh() }), 'what can be pressed can be pressed asleep');
});

test('once a surface is held, the words ask for the stroke, and go when the hand moves', () => {
  const held = { gesture: 'holding', held: 'touch-stroke', learned: fresh() };
  assert.match(wordsFor({ ...held, moved: false }).text, /stroke/i);
  assert.equal(wordsFor({ ...held, moved: true }), null);
  assert.match(wordsFor({ gesture: 'holding', held: 'touch-stroke', learned: new Set(['touch-stroke']), moved: false }).text, /stroke/i,
    'a still hand on a surface is silent, so this is said every time');
});

test('holding water or playing notes is explained until it is learned', () => {
  assert.match(wordsFor({ gesture: 'holding', held: 'touch-hold', learned: fresh(), moved: false }).text, /move/i);
  assert.equal(wordsFor({ gesture: 'holding', held: 'touch-hold', learned: new Set(['touch-hold']), moved: false }), null);
  assert.match(wordsFor({ gesture: 'holding', held: 'play', learned: fresh(), moved: false }).text, /higher/i);
  assert.equal(wordsFor({ gesture: 'holding', held: 'play', learned: fresh(), moved: true }), null);
});

test('nothing is said while the view is being turned, and a finger gets no hover words', () => {
  assert.equal(wordsFor({ over: 'touch-hold', awake: true, gesture: 'dragging', learned: fresh() }), null);
  assert.equal(wordsFor({ over: 'touch-hold', awake: true, learned: fresh(), input: 'touch' }), null);
  assert.ok(wordsFor({ gesture: 'holding', held: 'touch-stroke', learned: fresh(), moved: false, input: 'touch' }));
});

// ---- the key ----

test('the key lists the marks a place has, the pressable ones first, each with its words', () => {
  const key = legendFor(['sing', 'touch-stroke', 'touch-hold', 'touch-stroke', null, 'play']);
  assert.deepEqual(key.map((k) => k.kind), ['touch-hold', 'touch-stroke', 'play', 'sing']);
  for (const k of key) assert.ok(k.text.length > 4 && k.text.length < 40, k.text);
  assert.deepEqual(legendFor(['sing', 'sing']).map((k) => k.kind), ['sing']);
  assert.deepEqual(legendFor([]), []);
});

test('every kind has its own drawing, used for its mark and its pointer alike', () => {
  const drawings = KINDS.map((k) => glyph(k));
  for (const d of drawings) assert.match(d, /^<(circle|path|ellipse|g)/);
  assert.equal(new Set(drawings).size, KINDS.length);
  assert.throws(() => glyph('nothing'));
});
