#!/usr/bin/env node
// One command to get Emusion running on a new computer:
//
//   npm run setup                  (in this folder) 4K and 2K videos: about 11 GB
//   npm run setup -- --small       2K videos only: about 3 GB, enough for a laptop
//
// It checks Node, installs ffmpeg and yt-dlp if they are missing (with Homebrew on a Mac; on
// Windows and Linux it says what to run), downloads and encodes the videos (the ten places and
// the three spots of the walk: tools/prepare-videos.mjs, which takes the other options too),
// downloads the places' sound recordings
// (tools/prepare-ambience.mjs), and then says how to open Emusion. Safe to run again: whatever is
// already made is skipped. The instrument samples are already in Git.

import { spawnSync } from 'node:child_process';
import { statfsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const GB = 1e9;
const has = (tool, flag = '--version') => !spawnSync(tool, [flag]).error;
const run = (file, extra = []) => spawnSync(process.execPath, [file, ...extra], { cwd: root, stdio: 'inherit' }).status;

console.log('Emusion setup\n');

// 1. Node 20 or later.
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) {
  console.error(`Node ${process.versions.node} is too old: install Node 20 or later from https://nodejs.org and run this again.`);
  process.exit(1);
}

// 2. ffmpeg (with ffprobe) and yt-dlp.
const missing = () => [['ffmpeg', '-version'], ['ffprobe', '-version'], ['yt-dlp']].filter(([t, f]) => !has(t, f)).map(([t]) => t);
let lacking = missing();
if (lacking.length && process.platform === 'darwin' && has('brew')) {
  const formulae = [...new Set(lacking.map((t) => (t === 'ffprobe' ? 'ffmpeg' : t)))];
  console.log(`Installing ${formulae.join(' and ')} with Homebrew…`);
  spawnSync('brew', ['install', ...formulae], { stdio: 'inherit' });
  lacking = missing();
}
if (lacking.length) {
  const how = {
    darwin: 'Install Homebrew (https://brew.sh), then run this again; or run: brew install ffmpeg yt-dlp',
    win32: 'Run these, then open a new terminal and run this again:\n  winget install --id Gyan.FFmpeg -e\n  winget install --id yt-dlp.yt-dlp -e',
    linux: 'Install them with your package manager, for example:\n  sudo apt install ffmpeg\n  python3 -m pip install -U yt-dlp',
  }[process.platform] || 'Install ffmpeg (https://ffmpeg.org) and yt-dlp (https://github.com/yt-dlp/yt-dlp), then run this again.';
  console.error(`Missing: ${lacking.join(', ')}.\n${how}`);
  process.exit(1);
}
console.log('ffmpeg and yt-dlp are installed.');

// 3. Room on the disk: the finished files plus one place's download at a time.
const need = (args.includes('--small') ? 3 : args.includes('--uhd') ? 27 : 11) + 3;
try {
  const { bavail, bsize } = statfsSync(root);
  const free = (bavail * bsize) / GB;
  if (free < need) {
    console.error(`About ${need} GB of free space is needed and ${free.toFixed(1)} GB is free.${args.includes('--small') ? '' : ' Try: npm run setup -- --small'}`);
    process.exit(1);
  }
} catch { /* the free space is unknown: carry on */ }

// 4. The videos, then the nature sounds.
console.log('\nThis downloads from YouTube and encodes on this computer: expect a few minutes a place.\n');
const videos = run('tools/prepare-videos.mjs', args);
console.log('\nNature sounds (BBC Sound Effects, RemArc licence: educational use)…');
const sounds = run('tools/prepare-ambience.mjs');

if (videos !== 0 || sounds !== 0) {
  console.error(`\nNot everything was made (${[videos !== 0 && 'videos', sounds !== 0 && 'nature sounds'].filter(Boolean).join(' and ')}).`);
  console.error('Run "npm run setup" again: finished parts are skipped. If YouTube refuses, update yt-dlp first.');
  process.exit(1);
}
console.log(`
Emusion is ready. To open it on this computer:

  node serve.mjs --http        then open http://localhost:8080/ in Chrome, with headphones

To share a link with people elsewhere: npm run share (see the README).`);
