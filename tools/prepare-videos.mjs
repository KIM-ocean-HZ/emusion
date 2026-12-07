#!/usr/bin/env node
// Downloads the 360° clips (the ten places and the nodes of the walk) and makes the files the page plays. `npm run setup` runs it, with
// the nature sounds; run it on its own to choose sizes or places.
//
//   node tools/prepare-videos.mjs [--small] [--uhd] [--only=beach,dawn] [--keep-sources]
//
//   (default)        4K and 2K of every place: about 10 GB in all
//   --small          2K only: about 2.5 GB, enough for a laptop, a phone or the shared link
//   --uhd            also 5.7K HEVC where the source is 8K: about 6 GB more, and a far larger download
//   --only=a,b       only these places (the ids below, as in js/scenes.js)
//   --keep-sources   keep the downloads in .source/ (otherwise each goes once its place is made)
//   --software       use the software encoder even where the Mac's hardware encoder is available
//
// Needs yt-dlp and ffmpeg (npm run setup installs them with Homebrew on a Mac). Runs on macOS (the
// hardware encoder: a few minutes a place), Windows and Linux (the software encoder: slower).
// The clips are YouTube videos, used for the presentation with their sources credited (decided
// 2 December 2026). The outputs are ignored by Git (each file is far too large
// for Git), so every copy of the project makes its own. A place whose files
// already exist and decode is skipped; delete its files to make them again.
//
// For each place this writes:
//   assets/video/<scene>-uhd.mp4  5760×2880 HEVC (--uhd, 8K sources only), for computers that decode HEVC
//   assets/video/<scene>-hd.mp4   3840×1920 H.264, for laptops and headsets
//   assets/video/<scene>-sd.mp4   2048×1024 H.264, for phones and the shared link
//   assets/posters/<scene>.jpg    1024×512 still for the start screen
// The page plays the largest size this copy has. Looping places get a 2-second crossfade from their
// end into their start, so the loop has no seam.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCENES } from '../js/scenes.js';
import { WALK_VIDEOS } from '../js/walks.js';

const root = fileURLToPath(new URL('..', import.meta.url));

// The YouTube clip of each place and the section used (seconds). Credits are in js/scenes.js.
export const SOURCES = [
  { scene: 'beach', id: 'zPBPOJfdSoU', start: 10, end: 220, loop: true },
  { scene: 'dawn', id: 'O4y8F_T9LE8', start: 3, end: 268, loop: false },
  { scene: 'jungle', id: 'gkQ9CO_RsbE', start: 2, end: 140, loop: true },
  { scene: 'winter', id: 'SvWqY-m9lY4', start: 600, end: 840, loop: true },
  { scene: 'falls', id: 'IyV7mUSlNas', start: 20, end: 260, loop: true },
  { scene: 'alpine', id: 'l1_N190Zrw8', start: 20, end: 260, loop: true },
  { scene: 'autumn', id: 'ygqgcIucAUE', start: 900, end: 1140, loop: true },
  { scene: 'desert', id: 'DGIhoA9suP8', start: 300, end: 540, loop: true },
  { scene: 'coast', id: 'R0ZithbJtuI', start: 30, end: 270, loop: true },
  { scene: 'garden', id: '5uzrt2R1_HY', start: 60, end: 300, loop: true },
  // The walk (js/walks.js): three stretches of one video in which nobody walks past the camera
  // (the second begins once two walkers on the far path have gone).
  // Only its 8K format is a panorama (the smaller ones are flat 16:9 pictures of the same film),
  // so that is always the one fetched; and its 50 frames a second are halved.
  { scene: 'silver-a', id: 'FyBTepOAAWM', start: 1614, end: 1702, loop: true, pano: true, fps: 25 },
  { scene: 'silver-b', id: 'FyBTepOAAWM', start: 610, end: 692, loop: true, pano: true, fps: 25 },
  { scene: 'silver-c', id: 'FyBTepOAAWM', start: 828, end: 928, loop: true, pano: true, fps: 25 },
];

// Which of this copy's videos have an 8K source, and so a 5.7K file when --uhd is asked for.
const hasUhd = (video) => Boolean(SCENES.find((s) => s.video === video)?.uhd || WALK_VIDEOS.find((v) => v.video === video)?.uhd);

const CROSSFADE = 2; // seconds, for looping places
const SIZE = { uhd: '5760:2880', hd: '3840:1920', sd: '2048:1024' };
// An 8K source only when a 5.7K file is wanted; otherwise 4K (the 360° 4K stream is 3840×1920).
const FORMAT = {
  big: '571+251/401+251/313+251/bv*+ba',
  normal: '401+251/313+251/bv*[height<=2160]+ba/bv*+ba',
  pano: '571+251',
};

// The formats to ask YouTube for, in order of preference.
export function formatFor(source, tiers) {
  if (source.pano) return FORMAT.pano;
  return tiers.includes('uhd') ? FORMAT.big : FORMAT.normal;
}

export function parseArgs(argv) {
  const only = argv.find((a) => a.startsWith('--only='));
  const flags = new Set(argv.filter((a) => !a.startsWith('--only=')));
  for (const f of flags) {
    if (!['--small', '--uhd', '--keep-sources', '--software'].includes(f)) throw new Error(`Unknown option: ${f}`);
  }
  if (flags.has('--small') && flags.has('--uhd')) throw new Error('Choose --small or --uhd, not both.');
  const places = only ? only.slice(7).split(',').filter(Boolean) : SOURCES.map((s) => s.scene);
  const unknown = places.filter((p) => !SOURCES.some((s) => s.scene === p));
  if (unknown.length) throw new Error(`Unknown place: ${unknown.join(', ')} (choose from ${SOURCES.map((s) => s.scene).join(', ')})`);
  return {
    tiers: flags.has('--small') ? ['sd'] : flags.has('--uhd') ? ['uhd', 'hd', 'sd'] : ['hd', 'sd'],
    places,
    keepSources: flags.has('--keep-sources'),
    software: flags.has('--software'),
  };
}

// The ffmpeg graph: trim to the stretch where both picture and sound exist (from `offset`, applied
// with -ss), cross-fade a loop's end into its start, and split into one picture and one sound per size.
export function filterGraph({ tiers, loop, fps, duration }) {
  const C = CROSSFADE;
  const D = duration;
  const E = D - C; // where the crossfade into the start begins
  const vsplit = `split=${tiers.length}${tiers.map((t) => `[${t}0]`).join('')}`;
  const scales = tiers.map((t) => `[${t}0]scale=${SIZE[t]}:flags=lanczos[${t}]`).join(';');
  const asplit = `asplit=${tiers.length}${tiers.map((t) => `[a${t}]`).join('')}`;
  if (!loop) {
    return [
      `[0:v]fps=${fps},setpts=PTS-STARTPTS,trim=start=0:end=${D},format=yuv420p,${vsplit}`,
      scales,
      `[0:a]aresample=48000,asetpts=PTS-STARTPTS,atrim=start=0:end=${D},${asplit}`,
    ].join(';');
  }
  // Output = [C, E) followed by [E, D) fading into [0, C): its last frame meets its first.
  return [
    `[0:v]fps=${fps},setpts=PTS-STARTPTS,split=3[v1][v2][v3]`,
    `[v1]trim=start=${C}:end=${E},setpts=PTS-STARTPTS[body]`,
    `[v2]trim=start=${E}:end=${D},setpts=PTS-STARTPTS[tail]`,
    `[v3]trim=start=0:end=${C},setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=${C}:alpha=1[head]`,
    '[tail][head]overlay=format=auto[blend]',
    `[body][blend]concat=n=2:v=1:a=0,format=yuv420p,${vsplit}`,
    scales,
    '[0:a]aresample=48000,asetpts=PTS-STARTPTS,asplit=3[a1][a2][a3]',
    `[a1]atrim=start=${C}:end=${E},asetpts=PTS-STARTPTS[abody]`,
    `[a2]atrim=start=${E}:end=${D},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${C}:curve=qsin[atail]`,
    `[a3]atrim=start=0:end=${C},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${C}:curve=qsin[ahead]`,
    '[atail][ahead]amix=inputs=2:normalize=0[ablend]',
    `[abody][ablend]concat=n=2:v=0:a=1,${asplit}`,
  ].join(';');
}

// Picture and sound settings per size: the Mac's hardware encoder, or x264/x265 elsewhere.
export function encoderArgs(tier, hardware) {
  const audio = ['-c:a', 'aac', '-b:a', tier === 'sd' ? '192k' : '256k', '-ac', '2'];
  const rate = { uhd: ['45M', '60M', '120M'], hd: ['35M', '45M', '90M'], sd: ['10M', '14M', '28M'] }[tier];
  const [bitrate, max, buffer] = rate;
  let video;
  if (tier === 'uhd') {
    video = hardware
      ? ['-c:v', 'hevc_videotoolbox', '-tag:v', 'hvc1', '-profile:v', 'main']
      : ['-c:v', 'libx265', '-tag:v', 'hvc1', '-preset', 'fast', '-pix_fmt', 'yuv420p'];
  } else {
    video = hardware
      ? ['-c:v', 'h264_videotoolbox', '-profile:v', 'high']
      : ['-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-pix_fmt', 'yuv420p'];
  }
  return [...video, '-b:v', bitrate, '-maxrate', max, ...(hardware ? [] : ['-bufsize', buffer]), '-g', '60', ...audio, '-movflags', '+faststart'];
}

const decodes = (file) => existsSync(file)
  && !spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-t', '2', '-i', file, '-f', 'null', '-']).stderr.toString().trim();

// The first and last packet times of one stream (a downloaded section's picture starts at an
// earlier keyframe than its sound, and its sound can stop early; the container's start is not reliable).
function span(src, stream) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', stream, '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', src], { maxBuffer: 1 << 28 }).toString();
  let first = Infinity;
  let last = -Infinity;
  for (const line of out.split('\n')) {
    const t = line.trim().replace(/,$/, '');
    if (!/^[0-9.]+$/.test(t)) continue;
    const x = Number(t);
    if (x < first) first = x;
    if (x > last) last = x;
  }
  return [first, last];
}

function probe(src, entry) {
  return execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', `stream=${entry}`, '-of', 'default=nw=1:nk=1', src]).toString().trim();
}

const minutes = (ms) => `${(ms / 60000).toFixed(1)} min`;

function makePlace(source, { tiers, keepSources, hardware, sourceDir, assetsDir }) {
  const { scene, id, start, end, loop } = source;
  const video = (tier) => join(assetsDir, 'video', `${scene}-${tier}.mp4`);
  const poster = join(assetsDir, 'posters', `${scene}.jpg`);
  // Only places with an 8K source have a 5.7K file (scene.uhd in js/scenes.js).
  const needed = tiers.filter((t) => t !== 'uhd' || hasUhd(scene));
  if (needed.every((t) => decodes(video(t))) && existsSync(poster)) {
    console.log(`  ${scene}: already made, skipped`);
    return;
  }
  const src = join(sourceDir, `${scene}.mkv`);
  const began = Date.now();
  // A section is fetched by ffmpeg, and YouTube may close the connection part-way: without
  // reconnecting, the sound simply stops early (seen on 3 December: 77, 80 and 106 s of 138).
  // So ffmpeg reconnects, and a download whose sound or picture is still short is fetched again.
  const usable = () => {
    const [vs, ve] = span(src, 'v:0');
    const [as, ae] = span(src, 'a:0');
    return { offset: Math.max(vs, as), length: Math.min(ve, ae) - Math.max(vs, as) };
  };
  for (let attempt = 1; ; attempt++) {
    if (!existsSync(src)) {
      console.log(`  ${scene}: downloading ${end - start} s from YouTube${attempt > 1 ? ` (try ${attempt})` : ''}…`);
      const got = spawnSync('yt-dlp', ['-q', '--no-warnings', '--no-progress', '-f', formatFor(source, tiers),
        '--download-sections', `*${start}-${end}`,
        '--downloader-args', 'ffmpeg_i:-reconnect 1 -reconnect_streamed 1 -reconnect_on_network_error 1 -reconnect_delay_max 10',
        '--merge-output-format', 'mkv',
        '-o', join(sourceDir, `${scene}.%(ext)s`), '--', id], { stdio: ['ignore', 'inherit', 'inherit'] });
      if (got.status !== 0 || !existsSync(src)) {
        throw new Error(`yt-dlp could not download ${scene}. YouTube changes often: update yt-dlp (brew upgrade yt-dlp, or yt-dlp -U) and run this again.`);
      }
    }
    const { length } = usable();
    if (length >= 0.95 * (end - start) - 3) break;
    if (attempt === 3) {
      console.warn(`  ${scene}: picture and sound overlap for only ${length.toFixed(0)} of ${end - start} s; using that.`);
      break;
    }
    rmSync(src, { force: true });
  }

  const { offset, length } = usable();
  const duration = Math.floor(length) - 0.5;
  // Keep the source's frame rate (24 fps footage would judder if forced to 30).
  const [num, den = 1] = probe(src, 'r_frame_rate').split('/').map(Number);
  const fps = source.fps || Math.round(num / den);
  // Only an 8K source is worth a 5.7K file.
  const made = Number(probe(src, 'width')) >= 7000 ? tiers : tiers.filter((t) => t !== 'uhd');
  console.log(`  ${scene}: encoding ${made.join(', ')} (${duration} s at ${fps} fps, ${hardware ? 'hardware' : 'software'} encoder)…`);

  // Write to .part files and rename once all are made and decode, so the page never meets half a file.
  const part = (tier) => `${video(tier)}.part`;
  const outputs = made.flatMap((t) => ['-map', `[${t}]`, '-map', `[a${t}]`, ...encoderArgs(t, hardware), '-f', 'mp4', part(t)]);
  const encoded = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(offset), '-i', src,
    '-filter_complex', filterGraph({ tiers: made, loop, fps, duration }), ...outputs], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (encoded.status !== 0) throw new Error(`ffmpeg could not encode ${scene}.`);
  for (const t of made) {
    if (!decodes(part(t))) throw new Error(`The ${t} file of ${scene} does not decode. Run this again.`);
    renameSync(part(t), video(t));
  }

  const still = made.includes('sd') ? video('sd') : video(made[made.length - 1]);
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-ss', '3', '-i', still, '-frames:v', '1', '-vf', 'scale=1024:512', '-q:v', '4', poster]);
  if (!keepSources) rmSync(src, { force: true });
  console.log(`  ${scene}: done in ${minutes(Date.now() - began)}`);
}

export function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error(err.message);
    return 2;
  }
  for (const [tool, flag] of [['ffmpeg', '-version'], ['ffprobe', '-version'], ['yt-dlp', '--version']]) {
    if (spawnSync(tool, [flag]).error) {
      console.error(`${tool} is missing. Run "npm run setup", which installs it or says how.`);
      return 1;
    }
  }
  const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders']).stdout.toString();
  const hardware = !options.software && process.platform === 'darwin' && encoders.includes('h264_videotoolbox');
  // SOURCE_DIR and ASSETS_DIR (for trying it out without touching assets/) are relative to the project's folder.
  const sourceDir = resolve(root, process.env.SOURCE_DIR || '.source');
  const assetsDir = process.env.ASSETS_DIR ? resolve(root, process.env.ASSETS_DIR) : join(root, 'assets');
  for (const dir of [sourceDir, join(assetsDir, 'video'), join(assetsDir, 'posters')]) mkdirSync(dir, { recursive: true });

  console.log(`Videos: ${options.tiers.join(' + ')} for ${options.places.length} place(s). Do not play videos while this runs.`);
  const failed = [];
  for (const scene of options.places) {
    try {
      makePlace(SOURCES.find((s) => s.scene === scene), { ...options, hardware, sourceDir, assetsDir });
    } catch (err) {
      console.error(`  ${scene}: ${err.message}`);
      failed.push(scene);
    }
  }
  if (failed.length) {
    console.error(`Not made: ${failed.join(', ')}. Run the same command again to retry them; finished places are skipped.`);
    return 1;
  }
  console.log('All videos are ready.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
