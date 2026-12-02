#!/usr/bin/env node
// Downloads the instrument samples the scenes use and makes the files the page plays.
//
//   node tools/prepare-samples.mjs          (run from this folder; needs ffmpeg and internet)
//
// Sources, both public domain (CC0 1.0), by Sam Gossner and contributors:
//   VSCO 2 Community Edition  https://github.com/sgossner/VSCO-2-CE
//   Versilian Community Sample Library (VCSL)  https://github.com/sgossner/VCSL
//
// For each instrument it picks one articulation and dynamic layer, keeps notes about a minor third
// apart, trims each to a few seconds, and writes mono AAC files to assets/samples/<id>/ plus
// assets/samples/manifest.json, which js/sampler.js reads.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'assets/samples');
const CACHE = join(root, '.sample-source');

const LIBS = {
  vsco: { repo: 'sgossner/VSCO-2-CE', name: 'VSCO 2 Community Edition' },
  vcsl: { repo: 'sgossner/VCSL', name: 'Versilian Community Sample Library' },
};

const N = '([A-G]#?-?\\d)';
// id, library, folder, file pattern (one capture: the note, or a variant name for unpitched),
// lowest and highest note kept, seconds kept, whether it is a sustained instrument.
const INSTRUMENTS = [
  { id: 'harp', lib: 'vsco', dir: 'Strings/Harp', re: `KSHarp_${N}_mf\\.wav$`, range: ['C2', 'C7'], seconds: 6 },
  { id: 'cello', lib: 'vsco', dir: 'Strings/Cello Section/susvib', re: `susvib_${N}_v1_1\\.wav$`, range: ['C2', 'C5'], seconds: 7, sustain: true },
  { id: 'violas', lib: 'vsco', dir: 'Strings/Viola Section/susvib', re: `ViolaEns_susvib_${N}_v1_1\\.wav$`, range: ['C3', 'C6'], seconds: 7, sustain: true },
  { id: 'violins', lib: 'vsco', dir: 'Strings/Violin Section/susVib', re: `VlnEns_susVib_${N}_v1\\.wav$`, range: ['G3', 'C7'], seconds: 7, sustain: true },
  { id: 'cello-pizz', lib: 'vsco', dir: 'Strings/Cello Section/pizzT', re: `pizzT_${N}_v1_RR1\\.wav$`, range: ['C2', 'C5'], seconds: 2.5 },
  { id: 'horn', lib: 'vsco', dir: 'Brass/F Horn/sus', re: `MOHorn_sus_${N}_v1_1\\.wav$`, range: ['C2', 'C5'], seconds: 6, sustain: true },
  { id: 'flute', lib: 'vsco', dir: 'Woodwinds/Flute/susvib', re: `LDFlute_susvib_${N}_v1_1\\.wav$`, range: ['C4', 'C7'], seconds: 5, sustain: true },
  { id: 'clarinet', lib: 'vsco', dir: 'Woodwinds/Clarinet/susLong', re: `DCClar_susLong_${N}_v1_rr1_sum\\.wav$`, range: ['C3', 'C6'], seconds: 6, sustain: true },
  { id: 'glock', lib: 'vsco', dir: 'Percussion/Glock', re: `glock_medium_${N}\\.wav$`, range: ['C4', 'C8'], seconds: 4 },
  { id: 'folk-harp', lib: 'vcsl', dir: 'Chordophones/Composite Chordophones/Folk Harp', re: `EWHarp_Normal_${N}_v2_RR1\\.wav$`, range: ['C2', 'C7'], seconds: 5 },
  { id: 'strumstick', lib: 'vcsl', dir: 'Chordophones/Composite Chordophones/Strumstick/Finger', re: `Strumstick_Finger_Str\\d_Main_${N}_vl2_rr1\\.wav$`, range: ['C2', 'C6'], seconds: 3.5 },
  { id: 'kalimba', lib: 'vcsl', dir: 'Idiophones/Plucked Idiophones/Kalimba, Tanzania', re: `MBira3_pluck_Main_${N}_k\\d+_50_100_rr\\d\\.wav$`, range: ['C2', 'C7'], seconds: 3.5 },
  { id: 'mbira', lib: 'vcsl', dir: 'Idiophones/Plucked Idiophones/Kalimba, Kenya', re: `Mbira6_Normal_MainSpirit_${N}_k\\d+_vl3_rr\\d\\.wav$`, range: ['C2', 'C7'], seconds: 3.5 },
  { id: 'marimba', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Marimba', re: `Marimba_hit_Outrigger_${N}_soft_01\\.wav$`, range: ['C2', 'C7'], seconds: 3 },
  { id: 'vibes', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets', re: `Vibes_soft_${N}_v1_rr1_Main\\.wav$`, range: ['C3', 'C7'], seconds: 5 },
  { id: 'vibes-bowed', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Vibraphone/Bowed', re: `Vibes_bowed_${N}_rr1_Main\\.wav$`, range: ['C2', 'C7'], seconds: 7, sustain: true },
  { id: 'balafon', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Balafon/Soft Mallet', re: `EthnicXylo_softM_${N}_vl2_rr1_Mid\\.wav$`, range: ['C2', 'C7'], seconds: 2.5 },
  { id: 'ocarina', lib: 'vcsl', dir: 'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib', re: `StdOcarina_SusVib_${N}\\.wav$`, range: ['C3', 'C7'], seconds: 5, sustain: true },
  { id: 'recorder', lib: 'vcsl', dir: 'Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/SusVib', re: `AltRecorder_SusVib_${N}_rr1_Main\\.wav$`, range: ['C3', 'C7'], seconds: 5, sustain: true },
  { id: 'recorder-stac', lib: 'vcsl', dir: 'Aerophones/Edge-blown Aerophones/Baroque Soprano Recorder/Staccato', re: `SopRecorder_Stac_${N}_rr1_Main\\.wav$`, range: ['C4', 'C7'], seconds: 1.2 },
  { id: 'psaltery-bowed', lib: 'vcsl', dir: 'Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow', re: `BowedPsaltery_${N}_Main_LongBow_rr\\d\\.wav$`, range: ['C3', 'C7'], seconds: 6, sustain: true },
  { id: 'psaltery-pluck', lib: 'vcsl', dir: 'Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck', re: `BowedPsaltery_${N}_Main_Pluck_rr\\d\\.wav$`, range: ['C3', 'C7'], seconds: 3 },
  { id: 'piano', lib: 'vcsl', dir: 'Chordophones/Zithers/Upright Piano, Yamaha/Sustains', re: `Upright1_Sus_${N}_vl2_rr1\\.wav$`, range: ['C2', 'C7'], seconds: 6, max: 16 },
  { id: 'hand-chimes', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Hand Chimes', re: `sus_${N}_r01_main\\.wav$`, range: ['C3', 'C7'], seconds: 6 },
  { id: 'grand-piano', lib: 'vcsl', dir: 'Chordophones/Zithers/Grand Piano, Steinway B/Sus', re: `JHPiano_Sus_Close_${N}_vl2_rr1\\.wav$`, range: ['C2', 'C7'], seconds: 7, max: 16 },
  { id: 'dan-tranh', lib: 'vcsl', dir: 'Chordophones/Zithers/Dan Tranh/Normal', re: `^${N}_f_1\\.wav$`, range: ['C2', 'C7'], seconds: 4 },
  { id: 'tubular-bells', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Tubular Bells 1', re: `chimes_${N}_(?:ff|f|p|pp|fff)_rr1\\.wav$`, range: ["C3", "C7"], seconds: 7 },
  { id: 'harmonica', lib: 'vcsl', dir: 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Soft', re: `Hohner-Special20_Soft_${N}\\.wav$`, range: ['C3', 'C7'], seconds: 4, sustain: true },
  { id: 'oboe', lib: 'vsco', dir: 'Woodwinds/Oboe/Sus', re: `Oboe_Sus_${N}_v1_Main\\.wav$`, range: ['C4', 'C7'], seconds: 5, sustain: true },
  { id: 'solo-violin', lib: 'vsco', dir: 'Strings/Solo Violin/Arco Vib', re: `LLVln_ArcoVib_${N}_p\\.wav$`, range: ['G3', 'C7'], seconds: 6, sustain: true },
  { id: 'muted-trumpet', lib: 'vsco', dir: 'Brass/Trumpet/straightM-sus', re: `Sum_SHTrumpet_straightM-sus_${N}_v1_rr1\\.wav$`, range: ['C3', 'C6'], seconds: 5, sustain: true },
  // Unpitched: the capture names the variant.
  { id: 'ocean-drum', lib: 'vcsl', dir: 'Membranophones/Other Membranophones/Ocean Drum', re: 'OceanDrum_Sus_(\\d)_Mid\\.wav$', seconds: 8, unpitched: true },
  { id: 'shaker', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Shaker, Small', re: 'Mid_(ShakerDouble_(?:Down|Up))_rr1\\.wav$', seconds: 1, unpitched: true },
  { id: 'slit-drum', lib: 'vcsl', dir: 'Idiophones/Struck Idiophones/Slit Drum', re: 'LogDrum(Hi|Lo)_MedM_v2_rr1_Sum\\.wav$', seconds: 2, unpitched: true },
];

const PCS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function noteToMidi(name) {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  return m ? (Number(m[2]) + 1) * 12 + PCS[m[1]] : null;
}

async function tree(lib) {
  const file = join(CACHE, `${lib}-tree.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const res = await fetch(`https://api.github.com/repos/${LIBS[lib].repo}/git/trees/master?recursive=1`, {
    headers: { 'User-Agent': 'video-room-sample-prep' },
  });
  if (!res.ok) throw new Error(`GitHub tree for ${lib}: ${res.status}`);
  const data = await res.json();
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

// Notes at least `gap` semitones apart, lowest first, within the range, at most `max`.
function pickNotes(found, [lo, hi], gap = 3, max = 12) {
  const low = noteToMidi(lo);
  const high = noteToMidi(hi);
  const sorted = [...found].filter((f) => f.midi >= low && f.midi <= high).sort((a, b) => a.midi - b.midi);
  const picked = [];
  for (const f of sorted) {
    if (!picked.length || f.midi - picked[picked.length - 1].midi >= gap) picked.push(f);
  }
  while (picked.length > max) picked.splice(1 + Math.floor((picked.length - 2) / 2), 1); // thin the middle
  return picked;
}

async function download(lib, path) {
  const local = join(CACHE, lib, path);
  if (existsSync(local)) return local;
  const url = `https://raw.githubusercontent.com/${LIBS[lib].repo}/master/${path.split('/').map(encodeURIComponent).join('/')}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'video-room-sample-prep' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  await mkdir(dirname(local), { recursive: true });
  await writeFile(local, Buffer.from(await res.arrayBuffer()));
  return local;
}

function peakOf(input, filter) {
  const log = spawnSync('ffmpeg', [
    '-nostdin', '-hide_banner', '-i', input, '-af', `${filter ? `${filter},` : ''}volumedetect`, '-ac', '1', '-f', 'null', '-',
  ]).stderr.toString();
  return Number((/max_volume: (-?[\d.]+) dB/.exec(log) || [])[1]);
}

// Trims the silence before the note, keeps `seconds` with a short fade, and scales the whole
// sample so its peak sits at -3 dBFS (a fixed gain, so decays keep their natural shape).
// Returns null for a recording that is (nearly) silent: a few files in the libraries are.
function encode(input, output, seconds) {
  const raw = peakOf(input);
  if (!Number.isFinite(raw) || raw < -60) return null;
  const fade = Math.min(0.6, seconds / 4);
  const shape = `silenceremove=start_periods=1:start_threshold=${(raw - 40).toFixed(1)}dB,atrim=0:${seconds},afade=t=out:st=${seconds - fade}:d=${fade}`;
  const peak = peakOf(input, shape);
  if (!Number.isFinite(peak)) return null;
  const gain = -3 - peak;
  execFileSync('ffmpeg', [
    '-nostdin', '-loglevel', 'error', '-y', '-i', input,
    '-af', `${shape},volume=${gain.toFixed(2)}dB`,
    '-ac', '1', '-ar', '44100', '-c:a', 'aac', '-b:a', '112k', output,
  ]);
  const d = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', output]).toString().trim();
  return Math.round(Number(d) * 100) / 100;
}

const manifest = { generated: new Date().toISOString().slice(0, 10), sources: LIBS, instruments: {} };
let files = 0;
for (const inst of INSTRUMENTS) {
  const lib = LIBS[inst.lib];
  const { tree: entries } = await tree(inst.lib);
  const re = new RegExp(inst.re);
  const found = [];
  const seen = new Set();
  for (const e of entries) {
    if (e.type !== 'blob' || !e.path.startsWith(`${inst.dir}/`)) continue;
    const m = re.exec(e.path.slice(inst.dir.length + 1));
    if (!m || seen.has(m[1])) continue;
    seen.add(m[1]);
    found.push({ path: e.path, key: m[1], midi: inst.unpitched ? null : noteToMidi(m[1]) });
  }
  const chosen = inst.unpitched ? found : pickNotes(found.filter((f) => f.midi != null), inst.range, 3, inst.max || 12);
  if (!chosen.length) throw new Error(`No samples matched for ${inst.id} in ${inst.dir}`);
  await mkdir(join(OUT, inst.id), { recursive: true });
  const entry = {
    source: lib.name,
    licence: 'CC0 1.0',
    folder: inst.dir,
    sustain: Boolean(inst.sustain),
    unpitched: Boolean(inst.unpitched),
    samples: [],
  };
  for (const f of chosen) {
    const src = await download(inst.lib, f.path);
    const name = `${f.key.replace('#', 's')}.m4a`;
    const duration = encode(src, join(OUT, inst.id, name), inst.seconds);
    if (!duration) {
      console.log(`  skipped ${f.path} (silent recording)`);
      continue;
    }
    entry.samples.push({ ...(f.midi != null ? { midi: f.midi } : { variant: f.key }), file: `${inst.id}/${name}`, duration });
    files++;
  }
  manifest.instruments[inst.id] = entry;
  console.log(`${inst.id.padEnd(15)} ${entry.samples.length} samples  (${lib.name})`);
}
await writeFile(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`\n${files} files in assets/samples, manifest written.`);
