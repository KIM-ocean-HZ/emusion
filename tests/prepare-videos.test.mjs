import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, parseArgs, filterGraph, encoderArgs, formatFor } from '../tools/prepare-videos.mjs';
import { SCENES } from '../js/scenes.js';
import { WALK_VIDEOS } from '../js/walks.js';

test('every video the page can play has a source clip, with the same looping', () => {
  const wanted = [...SCENES.map((s) => ({ video: s.video, loop: Boolean(s.loop) })), ...WALK_VIDEOS];
  assert.equal(SOURCES.length, wanted.length);
  for (const v of wanted) {
    const source = SOURCES.find((s) => s.scene === v.video);
    assert.ok(source, `${v.video} has a source`);
    assert.equal(source.loop, v.loop, `${v.video} loops as the page expects`);
    assert.ok(source.end > source.start);
  }
});

test('a clip whose smaller formats are not panoramas is always taken from its 8K panorama', () => {
  const beach = SOURCES.find((s) => s.scene === 'beach');
  const node = SOURCES.find((s) => s.scene === 'silver-a');
  assert.ok(node.pano, 'the Silver Falls video offers its lower sizes as flat 16:9 pictures');
  assert.equal(formatFor(node, ['sd']), '571+251');
  assert.equal(formatFor(node, ['uhd', 'hd', 'sd']), '571+251');
  assert.notEqual(formatFor(beach, ['hd', 'sd']), formatFor(beach, ['uhd', 'hd', 'sd']), 'other places fetch 8K only when 5.7K is wanted');
  assert.ok(formatFor(beach, ['hd', 'sd']).startsWith('401+251'));
});

test('the nodes of a walk are stretches of one video, in order, and halve its 50 frames a second', () => {
  const nodes = SOURCES.filter((s) => s.scene.startsWith('silver-'));
  assert.equal(nodes.length, 3);
  assert.equal(new Set(nodes.map((s) => s.id)).size, 1, 'one video');
  for (const s of nodes) {
    assert.equal(s.fps, 25);
    assert.ok(s.end - s.start >= 60 && s.end - s.start <= 140, `${s.scene} lasts ${s.end - s.start} s`);
  }
  for (const a of nodes) for (const b of nodes) if (a !== b) assert.ok(a.end <= b.start || b.end <= a.start, `${a.scene} and ${b.scene} do not overlap`);
});

test('options: 4K and 2K by default, 2K with --small, 5.7K added with --uhd', () => {
  assert.deepEqual(parseArgs([]).tiers, ['hd', 'sd']);
  assert.deepEqual(parseArgs(['--small']).tiers, ['sd']);
  assert.deepEqual(parseArgs(['--uhd']).tiers, ['uhd', 'hd', 'sd']);
  assert.deepEqual(parseArgs(['--only=beach,dawn']).places, ['beach', 'dawn']);
  assert.equal(parseArgs([]).places.length, SOURCES.length);
  assert.throws(() => parseArgs(['--only=temple']), /Unknown place/);
  assert.throws(() => parseArgs(['--small', '--uhd']), /not both/);
  assert.throws(() => parseArgs(['--fast']), /Unknown option/);
});

test('the graph makes one picture and one sound for each size asked for', () => {
  for (const loop of [true, false]) {
    for (const tiers of [['sd'], ['hd', 'sd'], ['uhd', 'hd', 'sd']]) {
      const g = filterGraph({ tiers, loop, fps: 30, duration: 120 });
      assert.match(g, new RegExp(`split=${tiers.length}${tiers.map((t) => `\\[${t}0\\]`).join('')}`));
      assert.match(g, new RegExp(`asplit=${tiers.length}`));
      for (const t of tiers) {
        assert.ok(g.includes(`[${t}]`) && g.includes(`[a${t}]`), `${t} picture and sound (loop ${loop})`);
      }
      assert.equal(g.includes('[uhd]'), tiers.includes('uhd'));
    }
  }
  const looped = filterGraph({ tiers: ['sd'], loop: true, fps: 24, duration: 120 });
  assert.ok(looped.includes('trim=start=118:end=120') && looped.includes('fade=t=in:st=0:d=2'), 'the last 2 s fade into the start');
  assert.ok(looped.includes('fps=24'), 'keeps the source frame rate');
});

test('the Mac uses its hardware encoder; elsewhere x264 and x265 with a buffer', () => {
  assert.ok(encoderArgs('hd', true).includes('h264_videotoolbox'));
  assert.ok(encoderArgs('uhd', true).includes('hevc_videotoolbox'));
  const soft = encoderArgs('hd', false);
  assert.ok(soft.includes('libx264') && soft.includes('-bufsize'));
  assert.ok(encoderArgs('uhd', false).includes('libx265'));
  assert.equal(encoderArgs('sd', true)[encoderArgs('sd', true).indexOf('-b:v') + 1], '10M');
  assert.equal(encoderArgs('hd', false)[encoderArgs('hd', false).indexOf('-b:v') + 1], '35M');
});
