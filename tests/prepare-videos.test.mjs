import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, parseArgs, filterGraph, encoderArgs } from '../tools/prepare-videos.mjs';
import { SCENES } from '../js/scenes.js';

test('every place in the page has a source clip, with the same looping', () => {
  assert.equal(SOURCES.length, SCENES.length);
  for (const scene of SCENES) {
    const source = SOURCES.find((s) => s.scene === scene.video);
    assert.ok(source, `${scene.id} has a source`);
    assert.equal(source.loop, Boolean(scene.loop), `${scene.id} loops as the page expects`);
    assert.ok(source.end > source.start);
  }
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
