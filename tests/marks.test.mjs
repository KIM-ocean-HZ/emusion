import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, kindOf, teaches, markLevel, cursorFor, CURSORS, wordsFor, glyph } from '../js/marks.js';

const thing = (over) => ({ state: 'stirring', att: 0, ...over });

// ---- what a thing answers to ----

test('a thing that comes close (Up close) is a kind of its own, whatever else it does', () => {
  assert.equal(kindOf({ close: true, play: true }), 'close');
  assert.equal(kindOf({ close: true, play: false }), 'close');
});

test('a thing without a close-up sound plays its notes under a press, where the level lets it', () => {
  assert.equal(kindOf({ play: true }), 'play');
  assert.equal(kindOf({ play: false }), 'sing', 'otherwise it only sings when looked at');
});

test('in a headset nothing can be pressed, but turning the head across a thing still brings it close', () => {
  assert.equal(kindOf({ play: true, press: false }), 'sing');
  assert.equal(kindOf({ close: true, play: true, press: false }), 'close');
});

test('where the music does not follow the listener, a thing that cannot be pressed has no mark', () => {
  assert.equal(kindOf({ play: false, follows: false }), null);
  assert.equal(kindOf({ close: true, follows: false }), 'close', 'coming close does not need it');
});

test('a thing that comes close teaches that first, and then the press, where a press plays', () => {
  assert.equal(teaches('close'), 'close');
  assert.equal(teaches('close', { learned: new Set(['close']), play: true }), 'play');
  assert.equal(teaches('close', { learned: new Set(['close']), play: false }), 'close', 'with nothing to press, there is nothing more to teach');
  assert.equal(teaches('close', { held: true }), 'play', 'one being played shows the press');
  assert.equal(teaches('play', { learned: new Set(['close']), play: true }), 'play');
  assert.equal(teaches('sing'), 'sing');
  assert.equal(teaches(null), null);
});

// ---- how clearly its mark shows ----

test('nothing is marked that is not looked at: the scenery carries no signs', () => {
  for (const kind of KINDS) {
    assert.equal(markLevel(thing(), kind), 0, kind);
    assert.equal(markLevel(thing({ state: 'singing' }), kind), 0, kind);
  }
});

test('the thing pointed or looked at shows its mark, until what it says has been done once', () => {
  for (const kind of KINDS) {
    assert.equal(markLevel(thing(), kind, { hovered: true }), 1, kind);
    assert.equal(markLevel(thing(), kind, { hovered: true, learned: new Set([kind]) }), 0, `${kind}, once learned`);
  }
  assert.equal(markLevel(thing(), 'play', { hovered: true, learned: new Set(['sing']) }), 1, 'only what was learned goes');
  assert.equal(markLevel(thing({ state: 'asleep' }), 'play', { hovered: true }), 1, 'a press reaches a sleeping thing');
  assert.equal(markLevel(thing({ state: 'asleep' }), 'close', { hovered: true }), 1, 'and a sleeping thing still comes close');
  assert.equal(markLevel(thing({ state: 'asleep' }), 'sing', { hovered: true }), 0, 'looking at a sleeping thing does not make it sing');
});

test('a thing being played keeps its mark; one with no mark shows none; the first-minute guide speaks for itself', () => {
  assert.equal(markLevel(thing({ state: 'asleep' }), 'play', { held: true, learned: new Set(['play']) }), 1);
  assert.equal(markLevel(thing(), null, { hovered: true }), 0);
  assert.equal(markLevel(thing(), 'play', { hovered: true, teaching: true }), 0);
});

// ---- the pointer ----

test('the pointer says what the thing under it does: comes close, or plays; elsewhere it turns the view or walks on', () => {
  assert.equal(cursorFor({ over: null }), 'look');
  assert.equal(cursorFor({ over: 'sing' }), 'look', 'a press on a thing that only sings turns the view');
  assert.equal(cursorFor({ over: 'light' }), 'walk');
  assert.equal(cursorFor({ over: 'close' }), 'close');
  assert.equal(cursorFor({ over: 'play' }), 'play');
});

test('the two hands look different: the pointer that brings a thing close is not the one that plays (the owner, 10 December)', () => {
  assert.notEqual(CURSORS.close, CURSORS.play);
  const drawing = (name) => decodeURIComponent(CURSORS[name]);
  assert.match(drawing('play'), /<ellipse/, 'a note to play');
  assert.doesNotMatch(drawing('close'), /<ellipse/, 'no note on the one that comes close');
  assert.match(drawing('close'), /A6\.2 6\.2 0 0 0[^"]*"\/><path d="M21\.6/, 'but sound going out to both sides');
  assert.equal(cursorFor({ over: 'close', gesture: 'holding', held: 'play' }), 'play-held', 'pressing a thing that comes close plays it, and the pointer says so');
});

test('while the hand is busy the pointer shows what it is doing, whatever passes under it', () => {
  assert.equal(cursorFor({ over: 'close', gesture: 'dragging' }), 'looking');
  assert.equal(cursorFor({ over: null, gesture: 'dragging' }), 'looking');
  assert.equal(cursorFor({ over: null, gesture: 'holding', held: 'play' }), 'play-held');
  assert.equal(cursorFor({ over: 'close', gesture: 'waiting' }), 'close', 'a press not yet decided keeps the thing\'s pointer');
});

test('every pointer has a shape: the system\'s own for turning and walking, drawn ones for things', () => {
  const names = ['look', 'looking', 'walk', 'close', 'play', 'play-held'];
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
  assert.match(say('close'), /move across.*close/i);
  assert.doesNotMatch(say('close'), /press/i, 'nothing is pressed for it');
  assert.match(say('play'), /press and hold.*play/i);
  assert.match(say('sing'), /rest.*sings/i);
  assert.equal(say(null), undefined);
  assert.equal(say('light'), undefined, 'a light on the path has its own label');
  for (const kind of KINDS) assert.equal(wordsFor({ over: kind, awake: true, learned: new Set([kind]), play: false }), null, `${kind}, once learned`);
});

test('once Up close has been found, a thing that comes close says how to play it, and then nothing', () => {
  assert.match(wordsFor({ over: 'close', learned: new Set(['close']), play: true }).text, /press and hold/i);
  assert.equal(wordsFor({ over: 'close', learned: new Set(['close', 'play']), play: true }), null);
  assert.equal(wordsFor({ over: 'close', learned: new Set(['close']), play: false }), null, 'where a press plays nothing, nothing more is said');
});

test('a sleeping thing that only sings is not explained: it cannot answer yet', () => {
  assert.equal(wordsFor({ over: 'sing', awake: false, learned: fresh() }), null);
  assert.ok(wordsFor({ over: 'close', awake: false, learned: fresh() }), 'a sleeping thing still comes close');
  assert.ok(wordsFor({ over: 'play', awake: false, learned: fresh() }), 'and can be played asleep');
});

test('playing is explained until it is learned, and the words go when the hand moves', () => {
  assert.match(wordsFor({ gesture: 'holding', held: 'play', learned: fresh(), moved: false }).text, /higher/i);
  assert.equal(wordsFor({ gesture: 'holding', held: 'play', learned: fresh(), moved: true }), null);
  assert.equal(wordsFor({ gesture: 'holding', held: 'play', learned: new Set(['play']), moved: false }), null);
});

test('nothing is said while the view is being turned, and a finger gets no hover words', () => {
  assert.equal(wordsFor({ over: 'close', awake: true, gesture: 'dragging', learned: fresh() }), null);
  assert.equal(wordsFor({ over: 'close', awake: true, learned: fresh(), input: 'touch' }), null);
  assert.ok(wordsFor({ gesture: 'holding', held: 'play', learned: fresh(), moved: false, input: 'touch' }));
});

test('every kind has its own drawing, used for its mark and its pointer alike', () => {
  const drawings = KINDS.map((k) => glyph(k));
  for (const d of drawings) assert.match(d, /^<(circle|path|ellipse|g)/);
  assert.equal(new Set(drawings).size, KINDS.length);
  assert.throws(() => glyph('nothing'));
});
