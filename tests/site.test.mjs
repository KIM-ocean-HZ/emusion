import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { siteFiles, modulesOf } from '../site.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shared = siteFiles(root);

test('the shared site serves the page, its code and its media', () => {
  for (const rel of [
    'index.html', 'style.css', 'vendor/aframe-v1.8.0.min.js', 'js/app.js', 'js/engine.js', 'js/theory.js', 'js/explore.js',
    'assets/video/beach-sd.mp4', 'assets/posters/beach.jpg', 'assets/ambience/manifest.json',
    'assets/ambience/waves.m4a', 'assets/samples/harp/manifest.json',
  ]) assert.ok(shared(rel), `${rel} is shared`);
});

test('every module the page imports is shared, so the page never meets a 404', () => {
  for (const rel of modulesOf(root)) assert.ok(shared(rel), rel);
  assert.ok(modulesOf(root).size >= 10, 'follows imports through the modules');
});

test('the Live test page, tests, tools, notes and secrets stay on this computer', () => {
  for (const rel of [
    'live.html', 'live.css', 'js/live.js', 'js/world.js', 'js/live-places.js',
    'tests/site.test.mjs', 'tools/share.mjs', 'serve.mjs', 'site.mjs', 'package.json', 'README.md',
    '.cert/key.pem', 'assets/.source/x.mp4', 'assets/video/README.md', 'assets/video/beach.mkv', '../x.mp4',
  ]) assert.ok(!shared(rel), `${rel} is not shared`);
});

test('only modules the page reaches are shared', () => {
  const reached = modulesOf(root);
  for (const name of readdirSync(`${root}js`)) {
    if (!name.endsWith('.js')) continue;
    assert.equal(shared(`js/${name}`), reached.has(`js/${name}`), name);
  }
});

test('the shared site serves the touch recordings when a copy has them', async () => {
  const { siteFiles } = await import('../site.mjs');
  const { fileURLToPath } = await import('node:url');
  const allowed = siteFiles(fileURLToPath(new URL('..', import.meta.url)));
  assert.ok(allowed('assets/touch/bark.flac'));
  assert.ok(allowed('assets/touch/manifest.json'));
  assert.ok(!allowed('.touch-source/anything.wav'), 'never the recordings they were made from');
  assert.ok(!allowed('tools/prepare-touch.mjs'));
});
