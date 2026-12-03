#!/usr/bin/env node
// Checks, with yt-dlp, that each live camera in js/live-places.js is streaming and may be embedded,
// and how the spare cameras are doing, so that a stream that has ended can be swapped before a
// session. Live video IDs change when a channel restarts its stream.
//
//   node tools/live-check.mjs                    is each stream live and embeddable?
//   node tools/live-check.mjs --frames sheet.png also a frame from each stream's live edge, labelled
//                                                with the place's local time and time of day
//
// "Live" is what the channel says. A channel may show recorded highlights while its camera is
// down (explore.org's Brooks Falls marks them HIGHLIGHT): look at the frames, and swap any place
// whose picture does not match its time of day (daylight where it is night, a summer scene in
// December).
//
// Needs yt-dlp and, for --frames, ffmpeg (brew install yt-dlp ffmpeg), as tools/prepare-videos.mjs
// does. Exits with 1 if any of the six is not live.

import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LIVE, SPARE_CAMERAS } from '../js/live-places.js';
import { localTime, moodAt } from '../js/world.js';

const run = promisify(execFile);
const framesArg = process.argv.indexOf('--frames');
const sheet = framesArg > 0 ? process.argv[framesArg + 1] : null;

async function check(id) {
  try {
    const { stdout } = await run('yt-dlp', [
      '--no-warnings', '--skip-download',
      '--print', '%(live_status)s\t%(playable_in_embed)s\t%(channel)s\t%(title)s',
      `https://www.youtube.com/watch?v=${id}`,
    ], { timeout: 90000 });
    const [live, embed, channel, title] = stdout.trim().split('\t');
    return { live, embed: embed === 'True', channel, title };
  } catch (err) {
    return { live: 'error', embed: false, channel: '', title: String(err.stderr || err.message).trim().split('\n').pop() };
  }
}

const line = (ok, name, r) => `${ok ? 'ok  ' : 'NO  '} ${name.padEnd(42)} ${r.live}${r.embed ? '' : ', not embeddable'} · ${r.channel} · ${r.title}`;

console.log('The six places:');
const main = await Promise.all(LIVE.places.map((p) => check(p.youtube)));
let bad = 0;
LIVE.places.forEach((p, i) => {
  const r = main[i];
  const ok = r.live === 'is_live' && r.embed;
  if (!ok) bad++;
  console.log(line(ok, `${p.id} (${p.youtube})`, r));
});

console.log('\nSpares (js/live-places.js, SPARE_CAMERAS):');
const spares = await Promise.all(SPARE_CAMERAS.map((s) => check(s.youtube)));
SPARE_CAMERAS.forEach((s, i) => console.log(line(spares[i].live === 'is_live' && spares[i].embed, `${s.title} (${s.youtube})`, spares[i])));

if (sheet) {
  await contactSheet(sheet);
  console.log(`\nFrames from the live edge: ${sheet}`);
}

if (bad) {
  console.log(`\n${bad} of the six ${bad === 1 ? 'is' : 'are'} not live. Find the channel's current stream on its YouTube page (Live tab),`
    + ' or copy a live spare into its place in js/live-places.js, then run this again.');
  process.exit(1);
}
console.log('\nAll six are live.');

// One frame from each of the six streams' live edge, labelled, in a 3 × 2 sheet.
async function contactSheet(file) {
  const dir = await mkdtemp(join(tmpdir(), 'live-frames-'));
  try {
    await Promise.all(LIVE.places.map(async (p, i) => {
      const label = `${p.title}  ${localTime(p.tz).replace(':', '.')} local  ${moodAt(p.lat, p.lon)}`.replace(/[':\\]/g, '');
      const out = join(dir, `${i}.png`);
      const text = `drawtext=text='${label}':x=6:y=246:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4`;
      try {
        const { stdout } = await run('yt-dlp', ['--no-warnings', '-g', '-f', 'best[height<=480]/bestvideo[height<=480]',
          `https://www.youtube.com/watch?v=${p.youtube}`], { timeout: 90000 });
        await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', stdout.trim().split('\n')[0], '-frames:v', '1',
          '-vf', `scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2,${text}`, out], { timeout: 90000 });
      } catch {
        await run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=480x270', '-frames:v', '1',
          '-vf', text.replace(label, `${label}  no frame`), out]);
      }
    }));
    await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(dir, '%d.png'), '-vf', 'tile=3x2', '-frames:v', '1', file]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
