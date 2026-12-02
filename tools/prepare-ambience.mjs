#!/usr/bin/env node
// Downloads the natural ambience recordings the listener can choose from and makes loopable files.
//
//   node tools/prepare-ambience.mjs        (run from this folder; needs ffmpeg and internet)
//
// Source: BBC Sound Effects (BBC Natural History Unit recordings), https://sound-effects.bbcrewind.co.uk,
// under the RemArc licence: personal, educational or research use only. The files are therefore
// not committed (see .gitignore); each copy of the project downloads its own.
//
// Each recording is trimmed, given a 3-second crossfade from its end into its start (so it loops
// without a seam), set to the same loudness (-28 LUFS integrated, a fixed gain), and written as
// 48 kHz stereo AAC at 256 kbit/s to assets/ambience/<id>.m4a, plus assets/ambience/manifest.json.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'assets/ambience');
const CACHE = join(root, '.ambience-source');
const C = 3; // crossfade seconds

export const AMBIENCES = [
  { id: 'waves', label: 'Gentle waves', bbc: 'NHU05043120', note: 'Waves gently lapping on a sandy beach in a small cove; bellbirds' },
  { id: 'rainforest', label: 'Rainforest', bbc: 'NHU05102006', note: 'Rainforest with various birds and a chorus of insects' },
  { id: 'rain', label: 'Light rain on leaves', bbc: 'NHU05033017', note: 'Midday in dense woodland: light rain dripping on leaves, birds calling' },
  { id: 'stream', label: 'Mountain stream', bbc: 'NHU05072102', note: 'Fast, shallow stream with a rocky bed, melt-water from the mountains' },
  { id: 'breeze', label: 'Breeze in the trees', bbc: 'NHU05067036', note: 'Summer early morning: gentle breeze through leaves, reed warblers' },
  { id: 'dawn-chorus', label: 'Dawn chorus', bbc: 'NHU05104268', note: 'English dawn chorus: song thrush, blackbird, wren, robin, wood pigeon' },
  { id: 'night', label: 'Night crickets', bbc: 'NHU05035029', note: 'Night: many crickets and other insects' },
  { id: 'lake', label: 'Lake shore', bbc: 'NHU05065144', note: 'Evening: gently lapping water at a lake, sparrows and yellowthroats, distant bullfrog' },
];

function probeDuration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}

// Integrated loudness of the file in LUFS.
function loudness(file) {
  const log = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString();
  const m = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  return m.length ? Number(m[m.length - 1][1]) : null;
}

await mkdir(OUT, { recursive: true });
await mkdir(CACHE, { recursive: true });
const manifest = {
  generated: new Date().toISOString().slice(0, 10),
  source: 'BBC Sound Effects (BBC Natural History Unit), RemArc licence: personal, educational or research use',
  ambiences: [],
};
for (const a of AMBIENCES) {
  const wav = join(CACHE, `${a.bbc}.wav`);
  if (!existsSync(wav)) {
    const res = await fetch(`https://sound-effects-media.bbcrewind.co.uk/wav/${a.bbc}.wav`);
    if (!res.ok) throw new Error(`${a.bbc}: ${res.status}`);
    await writeFile(wav, Buffer.from(await res.arrayBuffer()));
  }
  // Skip 2 s at each end (handling noise), then loop with a crossfade, as for the videos.
  const total = probeDuration(wav);
  const S = 2;
  const D = Math.floor(total - 2 * S) - 0.5;
  const E = D - C;
  const tmp = join(CACHE, `${a.id}-loop.wav`);
  const graph = `[0:a]aresample=48000,atrim=start=${S}:end=${S + D},asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3];`
    + `[a1]atrim=start=${C}:end=${E},asetpts=PTS-STARTPTS[body];`
    + `[a2]atrim=start=${E}:end=${D},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${C}:curve=qsin[tail];`
    + `[a3]atrim=start=0:end=${C},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${C}:curve=qsin[head];`
    + `[tail][head]amix=inputs=2:normalize=0[blend];[body][blend]concat=n=2:v=0:a=1[out]`;
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', wav, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s24le', tmp]);
  const lufs = loudness(tmp);
  const gain = lufs == null ? 0 : -28 - lufs;
  const out = join(OUT, `${a.id}.m4a`);
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', tmp, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false`,
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out]);
  const seconds = Math.round(probeDuration(out) * 10) / 10;
  manifest.ambiences.push({ id: a.id, label: a.label, file: `${a.id}.m4a`, seconds, bbc: a.bbc, note: a.note,
    url: `https://sound-effects.bbcrewind.co.uk/search?q=${a.bbc}` });
  console.log(`${a.id.padEnd(12)} ${seconds} s  (${lufs?.toFixed(1)} LUFS → -28)`);
}
await writeFile(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
console.log('assets/ambience written.');
