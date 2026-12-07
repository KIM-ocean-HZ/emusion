#!/usr/bin/env node
// Downloads the recordings the places' own sounds are made of (js/sounds.js) and makes loopable
// files of them. `npm run setup` runs it after the videos.
//
//   node tools/prepare-ambience.mjs [--only=waves,terns] [--again] [--report]
//
//   --only=a,b   only these sounds
//   --again      make files again even if they exist
//   --report     only print the table of what is already made
//
// Needs ffmpeg and internet. Source: BBC Sound Effects (mostly BBC Natural History Unit
// recordings), https://sound-effects.bbcrewind.co.uk, under the RemArc licence: personal,
// educational or research use only. The files are therefore not committed (see .gitignore); each
// copy of the project downloads its own.
//
// Each recording is trimmed, given a 3-second crossfade from its end into its start (so it loops
// without a seam), evened out if the catalogue marks it `tame` (a gentle compressor, for
// recordings with sudden calls, barks or voices: nothing should startle), set to the same
// loudness (-28 LUFS integrated, a fixed gain) and written as 48 kHz stereo AAC at 256 kbit/s to
// assets/ambience/<id>.m4a, with assets/ambience/manifest.json. The table printed at the end
// shows how far each file's loudest moment stands above its average ("jump"): a way to find,
// without listening to all of them, the ones that still need an ear.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from '../js/sounds.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'assets/ambience');
const CACHE = join(root, '.ambience-source');
const C = 3; // crossfade seconds
const TARGET = -28; // LUFS
// Evening out: once a recording is at its loudness, whatever stands more than 6 dB above that is
// reduced to a third of the excess.
const TAME = 'acompressor=threshold=-22dB:ratio=3:attack=10:release=300:knee=6';

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',').filter(Boolean);
const again = args.includes('--again');
const reportOnly = args.includes('--report');
const unknown = (only || []).filter((id) => !SOUNDS[id]);
if (unknown.length) {
  console.error(`Unknown sound: ${unknown.join(', ')} (see js/sounds.js)`);
  process.exit(2);
}

function probeDuration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}

// Integrated loudness (LUFS) and the loudest 0.4 s moment (LUFS) of a file.
function loudness(file) {
  const log = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).stderr.toString();
  const integrated = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  const momentary = [...log.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => Number(m[1])).filter((x) => x > -70);
  return {
    lufs: integrated.length ? Number(integrated[integrated.length - 1][1]) : null,
    peak: momentary.length ? Math.max(...momentary) : null,
  };
}

async function download(bbc, wav) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://sound-effects-media.bbcrewind.co.uk/wav/${bbc}.wav`);
      if (!res.ok) throw new Error(`${res.status}`);
      await writeFile(wav, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (err) {
      if (attempt === 3) throw new Error(`${bbc} could not be downloaded (${err.message})`);
    }
  }
}

function make(id, sound, wav) {
  // Skip 2 s at each end (handling noise), then loop with a crossfade, as for the videos.
  const total = probeDuration(wav);
  const S = 2;
  const D = Math.floor(total - 2 * S) - 0.5;
  const E = D - C;
  const tmp = join(CACHE, `${id}-loop.wav`);
  const graph = `[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=${S}:end=${S + D},asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3];`
    + `[a1]atrim=start=${C}:end=${E},asetpts=PTS-STARTPTS[body];`
    + `[a2]atrim=start=${E}:end=${D},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${C}:curve=qsin[tail];`
    + `[a3]atrim=start=0:end=${C},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${C}:curve=qsin[head];`
    + '[tail][head]amix=inputs=2:normalize=0[blend];[body][blend]concat=n=2:v=0:a=1[out]';
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', wav, '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s24le', tmp]);
  const before = loudness(tmp);
  const gain = before.lufs == null ? 0 : TARGET - before.lufs;
  let chain = `volume=${gain.toFixed(2)}dB`;
  if (sound.tame) {
    // Compressing lowers the loudness a little: measure again and make it up.
    const tamed = join(CACHE, `${id}-tamed.wav`);
    execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', tmp, '-af', `${chain},${TAME}`, '-c:a', 'pcm_s24le', tamed]);
    const after = loudness(tamed);
    chain += `,${TAME},volume=${(after.lufs == null ? 0 : TARGET - after.lufs).toFixed(2)}dB`;
  }
  const out = join(OUT, `${id}.m4a`);
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', tmp, '-af', `${chain},alimiter=limit=0.89:level=false`,
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out]);
  return out;
}

await mkdir(OUT, { recursive: true });
await mkdir(CACHE, { recursive: true });
const manifestPath = join(OUT, 'manifest.json');
const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).ambiences || [] : [];
const entries = [];
const failed = [];
for (const [id, sound] of Object.entries(SOUNDS)) {
  const out = join(OUT, `${id}.m4a`);
  const known = old.find((a) => a.id === id);
  const wanted = !only || only.includes(id);
  const upToDate = existsSync(out) && known?.bbc === sound.bbc && Boolean(known?.tame) === Boolean(sound.tame) && known?.jump != null;
  if (reportOnly || !wanted || (upToDate && !again)) {
    if (existsSync(out) && known) entries.push({ ...known, label: sound.label, group: sound.group });
    continue;
  }
  try {
    const wav = join(CACHE, `${sound.bbc}.wav`);
    if (!existsSync(wav)) {
      process.stdout.write(`${id}: downloading… `);
      await download(sound.bbc, wav);
    }
    make(id, sound, wav);
    const after = loudness(out);
    entries.push({
      id, label: sound.label, group: sound.group, file: `${id}.m4a`, seconds: Math.round(probeDuration(out) * 10) / 10, bbc: sound.bbc, note: sound.note,
      tame: Boolean(sound.tame), jump: after.peak == null ? null : Math.round((after.peak - after.lufs) * 10) / 10,
      url: `https://sound-effects.bbcrewind.co.uk/search?q=${sound.bbc}`,
    });
    console.log(`${id} made`);
  } catch (err) {
    console.error(`${id}: ${err.message}`);
    failed.push(id);
    if (existsSync(out) && known) entries.push(known);
  }
}

if (!reportOnly) {
  await writeFile(manifestPath, `${JSON.stringify({
    generated: new Date().toISOString().slice(0, 10),
    source: 'BBC Sound Effects (mostly BBC Natural History Unit), RemArc licence: personal, educational or research use',
    ambiences: entries,
  }, null, 1)}\n`);
}

console.log('\nsound              kind    seconds  jump (loudest moment above the average, dB)');
for (const e of entries) {
  console.log(`${e.id.padEnd(18)} ${e.group.padEnd(7)} ${String(e.seconds).padStart(7)}  ${e.jump == null ? '–' : `${String(e.jump).padStart(4)}${e.jump > 12 ? '  ← listen to this one' : ''}`}${e.tame ? '  (evened out)' : ''}`);
}
const missing = Object.keys(SOUNDS).filter((id) => !entries.some((e) => e.id === id));
if (missing.length) console.log(`\nNot made yet: ${missing.join(', ')}`);
if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}. Run this again to retry.`);
  process.exitCode = 1;
} else if (!reportOnly) {
  console.log(`\nassets/ambience written: ${entries.length} sounds.`);
}
