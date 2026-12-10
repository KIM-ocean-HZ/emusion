#!/usr/bin/env node
// Makes the close-up recordings that "Touch things" plays (js/feel.js), for the owner's spatial
// ASMR experiment.
//
//   node tools/prepare-touch.mjs [--from=<folder>]… [--only=bark,sand] [--again] [--report]
//
//   --from=<folder>   where to look for recordings that cannot be fetched (the Sonniss GDC
//                     bundles: get them from https://sonniss.com/gameaudiogdc and give the folder
//                     they are unpacked in). May be given several times; .touch-source/ in this
//                     project is always looked in. A file named after a material (leaves.wav,
//                     bark.flac…) is used for that material before anything else, so any
//                     recording of one's own can be tried.
//   --only=a,b        only these recordings (a material's own goes by the material's name, a
//                     classic one made for a material by <material>-classic)
//   --again           make files again even if they exist
//   --report          only print the table of what is already made
//
// Needs ffmpeg, and internet for the classic ASMR recordings, which are fetched from their
// maker's own upload on archive.org (Creative Commons Attribution-ShareAlike: credited in the
// README; only the stretch used is downloaded). Nothing made here is committed (see .gitignore).
//
// Nothing here may suddenly be loud. So for each recording:
//   1. the pauses of a performed recording are taken out (`gaps`), leaving its texture;
//   2. the stretch whose level changes least is found (steadiest) and only that is kept;
//   3. it is made to loop without a seam, and softened: whatever comes in faster than 3 dB every
//      10 ms (a burst out of a pause) is made to come in over about a tenth of a second;
//   4. it is set to one loudness (-30 LUFS), and what still stands above its level is evened out
//      by a compressor;
//   5. the result is measured again, and a file whose loudest 50 ms still stands more than
//      STEADY.jump dB above its own typical level, or whose level rises more than STEADY.attack dB
//      from one 50 ms window to the next, is left out, not used.
// The table printed at the end shows those measurements. They say that nothing jumps; they do not
// say that a sound is pleasant: that needs an ear.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SOUNDS } from '../js/feel.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = ['.wav', '.flac', '.aif', '.aiff', '.mp3', '.m4a', '.ogg'];
const WINDOW = 0.05; // seconds: the level is read in windows this long
const LENGTH = 12; // seconds of each recording that are kept
const TARGET = -30; // LUFS

export const STEADY = {
  jump: 9, // dB: the loudest 50 ms may stand this far above the typical level, no further
  attack: 16, // dB: the level may rise this much from one 50 ms window to the next, no more
  rise: 3, // dB every 10 ms: how fast softening lets anything come in
  least: 3, // seconds: a recording shorter than this is not used
};

// ---------- measuring (no files in this part, so it can be tested) ----------

// The level (dB, RMS) of each 50 ms window of a sound (samples between -1 and 1).
export function levelsOf(samples, rate, window = WINDOW) {
  const n = Math.max(1, Math.round(window * rate));
  const out = [];
  for (let i = 0; i + n <= samples.length; i += n) {
    let sum = 0;
    for (let k = i; k < i + n; k++) sum += samples[k] * samples[k];
    out.push(10 * Math.log10(sum / n + 1e-12));
  }
  return out;
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))))];
}

// How steady a stretch of levels is.
//   typical   the level of what sounds: the median of the windows within 15 dB of the loudest
//             twentieth (so the silence between taps does not count as the level)
//   jump      how far the loudest window stands above that
//   dip       how far the quietest twentieth lies below it (pauses)
//   attack    the largest rise from one window to the next, into a window that reaches the
//             typical level or nearly (within 6 dB). A rise out of silence counts from 30 dB below
//             the typical level, so "out of nothing" reads as 30 however deep the silence was.
export function steadiness(env) {
  const top = percentile(env, 95);
  const sounding = env.filter((x) => x >= top - 15);
  const typical = percentile(sounding, 50);
  let attack = 0;
  for (let i = 1; i < env.length; i++) {
    if (env[i] > typical - 6) attack = Math.max(attack, env[i] - Math.max(env[i - 1], typical - 30));
  }
  return { typical, jump: Math.max(...env) - typical, dip: typical - percentile(env, 5), attack };
}

// The steadiest stretch of `seconds` in a recording's levels: { start, seconds, typical, jump,
// dip, attack }, or null if the recording is too short to use. A stretch much quieter than the
// recording's own sounding level (a pause) is not a candidate.
export function steadiest(env, seconds, window = WINDOW) {
  const total = env.length * window;
  if (total < STEADY.least) return null;
  const n = Math.round(seconds / window);
  if (env.length <= n) return { start: 0, seconds: total, ...steadiness(env) };
  const loud = percentile(env, 90);
  const step = Math.max(1, Math.round(0.25 / window));
  let best = null;
  for (let i = 0; i + n <= env.length; i += step) {
    const m = steadiness(env.slice(i, i + n));
    if (m.typical < loud - 12) continue;
    const score = m.jump + 0.5 * m.dip + 0.1 * m.attack;
    if (!best || score < best.score) best = { start: i * window, seconds, ...m, score };
  }
  if (!best) return null;
  delete best.score;
  return best;
}

// Makes nothing arrive at once. The level of the sound (read in 5 ms blocks, all channels
// together) may rise by at most STEADY.rise dB every 10 ms; where the recording rises faster (a
// burst out of a pause), it is turned down for the moment it takes to catch up, so the burst
// comes in over about a tenth of a second. Nothing is made louder, and a steady sound is left as
// it is. `channels` are Float32Arrays of one length; the sound is taken to be a loop, so what runs
// through its seam is not faded in again. Returns new arrays.
export function soften(channels, rate, rise = STEADY.rise) {
  const n = Math.max(1, Math.round(0.005 * rate));
  const blocks = Math.floor(channels[0].length / n);
  if (blocks < 4) return channels.map((ch) => Float32Array.from(ch));
  const level = new Float64Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let sum = 0;
    for (const ch of channels) for (let i = b * n; i < (b + 1) * n; i++) sum += ch[i] * ch[i];
    level[b] = 10 * Math.log10(sum / (n * channels.length) + 1e-12);
  }
  // A rise out of silence starts from 36 dB below the sounding level, not from nothing.
  const top = percentile(level, 95);
  const floor = percentile([...level].filter((x) => x >= top - 15), 50) - 36;
  const step = rise / 2; // per 5 ms block
  const gain = new Float64Array(blocks);
  let allowed = floor;
  for (let pass = 0; pass < 2; pass++) { // twice round the loop: the start follows from the end
    for (let b = 0; b < blocks; b++) {
      allowed = Math.min(level[b], Math.max(allowed, floor) + step);
      gain[b] = 10 ** ((allowed - level[b]) / 20);
    }
  }
  return channels.map((ch) => {
    const out = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      const x = (i + 0.5) / n - 0.5; // in blocks, from the middle of the first
      const b = Math.floor(x);
      const t = x - b;
      const g = gain[((b % blocks) + blocks) % blocks] * (1 - t) + gain[(((b + 1) % blocks) + blocks) % blocks] * t;
      out[i] = ch[i] * g;
    }
    return out;
  });
}

// Where a material's recording comes from, given every file found in the folders brought:
// one named after the material first, then the catalogue's file, then the address to fetch.
export function sourceOf(id, material, files) {
  const isAudio = (f) => AUDIO.includes(extname(f).toLowerCase());
  const own = files.find((f) => isAudio(f) && basename(f, extname(f)).toLowerCase() === id);
  if (own) return { kind: 'file', path: own };
  const s = material.source;
  if (s.file) {
    const found = files.find((f) => basename(f).toLowerCase() === s.file.toLowerCase());
    return found ? { kind: 'file', path: found } : { kind: 'missing' };
  }
  return { kind: 'url', url: s.url, start: s.start, seconds: s.end - s.start };
}

export function parseArgs(argv) {
  const o = { from: [], only: null, again: false, report: false };
  for (const a of argv) {
    if (a.startsWith('--from=')) o.from.push(a.slice(7));
    else if (a.startsWith('--only=')) o.only = a.slice(7).split(',').filter(Boolean);
    else if (a === '--again') o.again = true;
    else if (a === '--report') o.report = true;
    else throw new Error(`Unknown option: ${a}`);
  }
  const unknown = (o.only || []).filter((id) => !SOUNDS[id]);
  if (unknown.length) throw new Error(`Unknown recording: ${unknown.join(', ')} (see js/feel.js)`);
  return o;
}

// ---------- making ----------

// (ffmpeg's own messages are shown only if it fails: a recording cut short still decodes.)
const ff = (args) => execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });

function duration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}

// The levels of a file, read at 16 kHz in one channel.
function envelopeOf(file) {
  const raw = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'pipe'] });
  return levelsOf(new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4)), 16000);
}

function loudnessOf(file) {
  const log = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).stderr.toString();
  const all = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  return all.length ? Number(all[all.length - 1][1]) : null;
}

function filesUnder(folders) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 8 || out.length > 200000) return;
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else out.push(p);
    }
  };
  for (const f of folders) walk(resolve(f), 0);
  return out;
}

const PCM = ['-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le'];

function make(id, material, src, { work, out }) {
  // 1. The source, as a working file. Only the stretch asked for is read from the network.
  const raw = join(work, `${id}-raw.wav`);
  // (a recording may ask for the rumble under it to be taken out: `highpass`, in Hz, applied
  // twice for a steeper cut; and for its highs to be dulled: `lowpass`, likewise)
  const cuts = [material.highpass ? `highpass=f=${material.highpass},highpass=f=${material.highpass}` : 'highpass=f=35'];
  if (material.lowpass) cuts.push(`lowpass=f=${material.lowpass},lowpass=f=${material.lowpass}`);
  const clean = cuts.join(',');
  if (src.kind === 'url') ff(['-ss', String(src.start), '-t', String(src.seconds), '-i', src.url, '-af', clean, ...PCM, raw]);
  else ff(['-i', src.path, '-af', clean, ...PCM, raw]);

  // 2. A performed recording has pauses between its moves: take them out.
  let packed = raw;
  if (material.gaps) {
    const threshold = (percentile(envelopeOf(raw), 90) - 24).toFixed(1);
    packed = join(work, `${id}-packed.wav`);
    ff(['-i', raw, '-af', `silenceremove=start_periods=1:start_threshold=${threshold}dB:stop_periods=-1:stop_duration=0.12:stop_threshold=${threshold}dB:detection=rms:window=0.04`, ...PCM, packed]);
  }

  // 3. The steadiest stretch.
  const best = steadiest(envelopeOf(packed), material.length || LENGTH);
  if (!best) return { id, left: 'the recording is too short' };

  // 4. Cut it and make it loop: its end is faded into its start.
  const D = Math.min(best.seconds, duration(packed) - best.start) - 0.02;
  const C = Math.min(1, D / 5);
  const E = D - C;
  const loop = join(work, `${id}-loop.wav`);
  ff(['-ss', String(best.start), '-t', String(D + 0.02), '-i', packed, '-filter_complex',
    `[0:a]atrim=start=0:end=${D},asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3];`
    + `[a1]atrim=start=${C}:end=${E},asetpts=PTS-STARTPTS[body];`
    + `[a2]atrim=start=${E}:end=${D},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${C}:curve=qsin[tail];`
    + `[a3]atrim=start=0:end=${C},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${C}:curve=qsin[head];`
    + '[tail][head]amix=inputs=2:normalize=0[blend];[body][blend]concat=n=2:v=0:a=1[out]',
    '-map', '[out]', ...PCM, loop]);

  // 4b. A sound that stands for waves (`swell`) rises and falls with them, `waves` times in each
  //     turn of the loop and by `depth` dB, so that the loop still joins without a seam. Slowly:
  //     nothing in it comes in faster than the rest of the recording does.
  let shaped = loop;
  if (material.swell) {
    const { waves, depth } = material.swell;
    shaped = join(work, `${id}-swell.wav`);
    ff(['-i', loop, '-af', `volume='pow(10,-${depth}*pow(cos(PI*${waves}*t/${duration(loop).toFixed(4)}),2)/20)':eval=frame`, ...PCM, shaped]);
  }

  // 5. Nothing arrives at once: bursts are made to come in (soften).
  const pcm = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', shaped, '-ar', '48000', '-ac', '2', '-f', 'f32le', '-'], { maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'pipe'] });
  const both = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 4));
  const frames = both.length >> 1;
  const [left, right] = soften([Float32Array.from({ length: frames }, (_, i) => both[2 * i]), Float32Array.from({ length: frames }, (_, i) => both[2 * i + 1])], 48000);
  const mixed = new Float32Array(frames * 2);
  for (let i = 0; i < frames; i++) { mixed[2 * i] = left[i]; mixed[2 * i + 1] = right[i]; }
  const soft = join(work, `${id}-soft.wav`);
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', ...PCM, soft],
    { input: Buffer.from(mixed.buffer), maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });

  // 6. One loudness for all, and what still stands above it evened out: gently, and if that is
  //    not enough, firmly. 7. Measured again; left out if it still jumps or arrives too fast.
  const file = join(out, `${id}.flac`);
  const gain = TARGET - loudnessOf(soft);
  let result = null;
  // (a recording that is to be as even as the others can be, `firm`, is evened firmly at once)
  for (const [ratio, threshold] of material.firm ? [[8, TARGET + 1]] : [[4, TARGET + 4], [8, TARGET + 1]]) {
    const tame = `volume=${gain.toFixed(2)}dB,acompressor=threshold=${threshold}dB:ratio=${ratio}:attack=4:release=120:knee=6`;
    const tamed = join(work, `${id}-tamed.wav`);
    ff(['-i', soft, '-af', tame, ...PCM, tamed]);
    const makeup = TARGET - loudnessOf(tamed);
    ff(['-i', tamed, '-af', `volume=${makeup.toFixed(2)}dB,alimiter=limit=0.63:level=false`, '-ar', '48000', '-ac', '2', '-c:a', 'flac', '-sample_fmt', 's32', '-bits_per_raw_sample', '24', file]);
    const m = steadiness(envelopeOf(file));
    result = { ...m, ratio, seconds: Math.round(duration(file) * 10) / 10, lufs: loudnessOf(file) };
    if (m.jump <= STEADY.jump) break;
  }
  if (result.jump > STEADY.jump || result.attack > STEADY.attack) {
    rmSync(file, { force: true });
    return { id, left: result.jump > STEADY.jump
      ? `its loudest moment still stands ${result.jump.toFixed(1)} dB above its level`
      : `it still comes in too fast (${result.attack.toFixed(1)} dB from one 50 ms window to the next)` };
  }
  const round = (x) => Math.round(x * 10) / 10;
  const s = material.source;
  return {
    id, label: material.label, kind: material.kind, mode: material.mode, ...(material.for ? { for: material.for } : {}), file: `${id}.flac`,
    seconds: result.seconds, lufs: result.lufs, jump: round(result.jump), attack: round(result.attack), dip: round(result.dip),
    evened: `${result.ratio}:1`, packed: Boolean(material.gaps), stretch: [round(best.start), round(best.start + best.seconds)],
    made: new Date().toISOString(), // (the page fetches it under this, so a browser never keeps an older one)
    own: src.kind === 'file' && basename(src.path, extname(src.path)).toLowerCase() === id,
    from: { by: s.by, title: s.title, licence: s.licence, page: s.page },
  };
}

export async function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error(err.message);
    return 2;
  }
  if (spawnSync('ffmpeg', ['-version']).error) {
    console.error('ffmpeg is missing. Run "npm run setup", which installs it or says how.');
    return 1;
  }
  const out = join(root, 'assets/touch');
  const work = join(root, '.touch-work');
  await mkdir(out, { recursive: true });
  await mkdir(work, { recursive: true });
  const manifestPath = join(out, 'manifest.json');
  const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).materials || [] : [];
  const files = options.report ? [] : filesUnder([join(root, '.touch-source'), ...options.from]);

  const made = [];
  const left = [];
  const missing = [];
  for (const [id, material] of Object.entries(SOUNDS)) {
    const known = old.find((m) => m.id === id);
    const wanted = !options.only || options.only.includes(id);
    if (options.report || !wanted || (known && existsSync(join(out, known.file)) && !options.again)) {
      if (known && existsSync(join(out, known.file))) made.push(known);
      continue;
    }
    const src = sourceOf(id, material, files);
    if (src.kind === 'missing') {
      missing.push(`${id}: “${material.source.file}” (${material.source.library})`);
      continue;
    }
    try {
      process.stdout.write(`${id}: ${src.kind === 'url' ? 'fetching its stretch and ' : ''}making… `);
      const entry = make(id, material, src, { work, out });
      if (entry.left) {
        left.push(`${id}: ${entry.left}`);
        console.log('left out');
      } else {
        made.push(entry);
        console.log('made');
      }
    } catch (err) {
      left.push(`${id}: ${String(err.message || err).split('\n')[0]}`);
      console.log('failed');
    }
  }
  rmSync(work, { recursive: true, force: true });

  if (!options.report) {
    await writeFile(manifestPath, `${JSON.stringify({
      generated: new Date().toISOString().slice(0, 10),
      note: 'Close-up recordings for "Touch things" (js/feel.js), made by tools/prepare-touch.mjs. Not committed.',
      materials: made,
    }, null, 1)}\n`);
  }

  console.log('\nrecording          kind     seconds  jump  attack  evened  from');
  for (const m of made) {
    console.log(`${m.id.padEnd(18)} ${m.kind.padEnd(8)} ${String(m.seconds).padStart(7)} ${String(m.jump).padStart(5)} ${String(m.attack).padStart(7)}  ${String(m.evened).padEnd(6)}  ${m.own ? 'a recording brought under the material\'s name' : `${m.from.by}: ${m.from.title}`}`);
  }
  console.log(`(jump: how far the loudest 50 ms stands above the typical level, in dB; at most ${STEADY.jump} is allowed.\n attack: the largest rise from one 50 ms window to the next; at most ${STEADY.attack}.)`);
  if (left.length) console.log(`\nLeft out, not steady enough or not usable:\n  ${left.join('\n  ')}`);
  if (missing.length) {
    console.log(`\nNot found:\n  ${missing.join('\n  ')}\nThese are in the Sonniss GDC Game Audio Bundles (free, from https://sonniss.com/gameaudiogdc).\nUnpack the bundle and run this again with --from=<its folder>, or put any recording of your own\nin .touch-source/ under the material's name (for example .touch-source/${missing[0].split(':')[0]}.wav).`);
  }
  if (!options.report) console.log(`\nassets/touch written: ${made.length} of ${Object.keys(SOUNDS).length} recordings.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
