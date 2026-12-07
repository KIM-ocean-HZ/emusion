// Touching things: the owner's experiment in spatial ASMR (on its own branch, off by default).
//
// With "Touch things" switched on, a press that stays put on a thing does not play its notes: it
// touches it. Moving the hand then strokes its surface, and the thing's own close-up sound is
// heard, as loud and as bright as the hand is quick, placed where the hand is on it, close and
// dry. The music steps right back meanwhile (background music weakens the effect for many
// listeners: Barratt, Spence and Davis 2017). With the guide on, the guide touches each thing once
// for the listener.
//
// A thing is given a material by what it is (FEEL). Some materials are recordings of the thing
// itself; others are classic ASMR sounds that stand in for it by what they sound like: a hand
// rubbing a cardboard box for bark, beans stirred and poured for stones and sand.
//
// The recordings are steady by rule: for each, tools/prepare-touch.mjs keeps the stretch whose
// level changes least and evens out what is left, because nothing here may suddenly be loud (a
// stone dropped in water was the owner's example of what to leave out). They are not in Git: the
// classic ones are downloaded from their maker's own upload (Creative Commons), the natural ones
// come from the Sonniss GDC bundles, which each person downloads from Sonniss.
//
// This file says what is touched and how a stroke sounds (no audio in it, so it can be tested);
// js/engine.js plays it and js/app.js reads the hand.

const SONNISS = 'Sonniss GDC Game Audio Bundle licence: free to use in projects, no credit needed; the files themselves may not be passed on';

// kind      'natural': a recording of the thing itself; 'classic': a classic ASMR sound standing
//           in for it (`standsFor` says for what, and why)
// mode      'stroke': silent while the hand rests; 'hold': heard softly even then (water runs
//           over a still hand)
// gaps      the recording is a performance with pauses: they are taken out, leaving the texture
// source    where it comes from: `file` (and `library`) to be found in a folder the listener
//           brings, or `url` with the stretch (`start`–`end`, seconds) to fetch
export const MATERIALS = {
  water: {
    label: 'Water', kind: 'natural', mode: 'hold',
    what: 'a small calm stream, recorded close',
    source: { file: 'Water_Stream_Small_Calm_Close.WAV', library: 'Soundreorganized – Everything So Far – Collection', by: 'Soundreorganized', title: 'Water Stream Small Calm Close', licence: SONNISS },
  },
  leaves: {
    label: 'Green leaves', kind: 'natural', mode: 'stroke', gaps: true,
    what: 'green leaves and twigs brushed by hand in a studio',
    source: { file: 'RUSTLE Studio performed green leaves twigs brush moves.LR.wav', library: 'Articulated Sounds – Rustle Tones', by: 'Articulated Sounds', title: 'Studio performed green leaves twigs brush moves', licence: SONNISS },
  },
  'dry-leaves': {
    label: 'Dry leaves', kind: 'natural', mode: 'stroke', gaps: true,
    what: 'a bundle of large dry bamboo leaves, shaken',
    source: { file: 'SON_The_Rustle_018 - Bundle Of Large Dry Bamboo Leaves Shaken.wav', library: 'Sonocaine – The Rustle', by: 'Sonocaine', title: 'Bundle Of Large Dry Bamboo Leaves Shaken', licence: SONNISS },
  },
  grass: {
    label: 'Grass and moss', kind: 'natural', mode: 'stroke',
    what: 'grass rustling under a hand',
    source: { file: 'SON_The_Rustle_004 - Grass Rustling Heavy.wav', library: 'Sonocaine – The Rustle', by: 'Sonocaine', title: 'Grass Rustling Heavy', licence: SONNISS },
  },
  wood: {
    label: 'Worked wood', kind: 'natural', mode: 'stroke', gaps: true,
    what: 'wood rubbed with sandpaper',
    source: { file: 'CT_48_Carpenter_Tool_Sandpaper_Sanding_Strong Pressure_XY_(192_24).wav', library: 'West Wolf – Carpenter\'s Tools', by: 'West Wolf', title: 'Sandpaper Sanding, Strong Pressure', licence: SONNISS },
  },
  snow: {
    label: 'Snow', kind: 'natural', mode: 'stroke', gaps: true, length: 6,
    what: 'snow pressed slowly underfoot',
    source: { file: 'Snow Footstep Light Slow.wav', library: 'Alexander Fokshtein – Snow Steps', by: 'Alexander Fokshtein', title: 'Snow Footstep Light Slow', licence: SONNISS },
  },
  bark: {
    label: 'Bark', kind: 'classic', mode: 'stroke',
    what: 'a hand rubbing and scratching a cardboard box, recorded with binaural microphones',
    standsFor: 'bark, trunks and branches: dry, papery and rough, as cardboard is',
    source: {
      url: 'https://archive.org/download/Karton5Bis10WAVE/Karton%205%20bis%2010%20WAVE.WAV', start: 529, end: 551,
      page: 'https://archive.org/details/Karton5Bis10WAVE', by: 'freetousesounds.com (Marcel Gnauk)', title: 'ASMR, Foley Cardboard box', licence: 'CC BY-SA 3.0',
    },
  },
  stones: {
    label: 'Stones', kind: 'classic', mode: 'stroke',
    what: 'dry kidney beans stirred and poured, close to the microphones',
    standsFor: 'stones, pebbles and rocks: many small hard things knocking together',
    source: {
      url: 'https://archive.org/download/ASMRKidneyBeansWAVE/ASMR%20Kidney%20Beans%20WAVE.wav', start: 579, end: 601,
      page: 'https://archive.org/details/ASMRKidneyBeansWAVE', by: 'freetousesounds.com (Marcel Gnauk)', title: 'ASMR Kidney Beans', licence: 'CC BY-SA 3.0',
    },
  },
  sand: {
    label: 'Sand and earth', kind: 'classic', mode: 'stroke',
    what: 'dry kidney beans running through the fingers, more softly',
    standsFor: 'sand and the earth of a path: a finer, lighter grain',
    source: {
      url: 'https://archive.org/download/ASMRKidneyBeansWAVE/ASMR%20Kidney%20Beans%20WAVE.wav', start: 847, end: 869,
      page: 'https://archive.org/details/ASMRKidneyBeansWAVE', by: 'freetousesounds.com (Marcel Gnauk)', title: 'ASMR Kidney Beans', licence: 'CC BY-SA 3.0',
    },
  },
};

// What each thing is made of, by place (and by spot of the walk). A thing left out cannot be
// touched (the sun, the mist, a far valley): a press on it plays its notes, as without touching.
export const FEEL = {
  beach: { sea: 'water', 'palms-left': 'dry-leaves', 'palms-right': 'dry-leaves', rocks: 'stones' },
  dawn: { water: 'water', pier: 'wood', snow: 'snow', branches: 'bark' },
  jungle: { canopy: 'leaves', 'sun-tree': 'leaves', trunk: 'bark', path: 'sand' },
  winter: { stream: 'water', branches: 'snow', trunk: 'bark', pines: 'grass' },
  falls: { waterfall: 'water', pool: 'water', cliff: 'grass', canopy: 'leaves', boulder: 'stones' },
  alpine: { lake: 'water', pines: 'grass', snow: 'snow' },
  autumn: { leaves: 'dry-leaves', canopy: 'dry-leaves', arch: 'bark', trunk: 'bark', clearing: 'grass' },
  desert: { yucca: 'dry-leaves', joshua: 'bark', rocks: 'stones', flowers: 'grass' },
  coast: { surf: 'water', 'rock-left': 'stones', 'rock-right': 'stones', foam: 'water' },
  garden: { gate: 'wood', pond: 'water', bamboo: 'wood', maples: 'leaves', stones: 'stones' },
  'silverfalls/trail': { falls: 'water', pool: 'water', cliff: 'grass' },
  'silverfalls/mouth': { falls: 'water', pool: 'water' },
  'silverfalls/cavern': { curtain: 'water', wall: 'grass', maple: 'leaves' },
};

// The material of a thing in a scene, or null if it cannot be touched.
export function materialOf(scene, thingId) {
  return FEEL[scene.id]?.[thingId] ?? null;
}

// Every material a place needs (for a place that can be walked through, those of all its spots).
export function materialsOf(scene) {
  const ids = scene.walk && scene.nodes ? scene.nodes.map((n) => `${scene.walk}/${n}`) : [scene.id];
  return [...new Set(ids.flatMap((id) => Object.values(FEEL[id] || {})))];
}

// ---------- how a stroke sounds ----------

export const TOUCH = {
  quick: 15, // degrees a second of hand movement at which a stroke is about two thirds as loud as it gets
  still: 0.32, // how loud something held is while the hand rests (mode 'hold')
  dull: 3000, // Hz: the brightness of the slowest stroke,
  bright: 18000, // and of the quickest
  pan: 0.55, // how far to one side the sound goes at most (1 would be one ear only)
  smooth: 0.12, // seconds over which the hand's speed is averaged
  level: 0.9, // the touch against everything else
  music: 0.28, // what is left of the music while touching,
  place: 0.7, // and of the place's sound
  guide: 7, // seconds the guide touches a thing for
  rest: 4, // seconds at least between two of the guide's touches
  into: 0.3, // how far into a thing's first section the guide touches it (a share of the section)
};

// How loud a stroke is (0–1) for a hand moving at `speed` degrees a second. Never more than 1
// however quick the hand: nothing jumps.
export function strokeGain(speed, mode = 'stroke') {
  const g = 1 - Math.exp(-Math.max(0, speed) / TOUCH.quick);
  return mode === 'hold' ? TOUCH.still + (1 - TOUCH.still) * g : g;
}

// How bright (the cut-off of a gentle low-pass, Hz): rubbing something faster sounds brighter.
export function strokeTone(speed) {
  return TOUCH.dull + (TOUCH.bright - TOUCH.dull) * (1 - Math.exp(-Math.max(0, speed) / 20));
}

// Where between the ears (-1 left … 1 right): the hand's place on the thing, `offset` degrees to
// the right of its middle, for a thing of the given radius. It follows the hand from side to side
// and never goes hard over.
export function strokePan(offset, radius) {
  return TOUCH.pan * Math.tanh(offset / Math.max(4, radius));
}

// ---------- the guide touches for the listener ----------

// When the guide touches what: each thing once, a little into the first section it sings in (not
// on its first note), if it can be touched and the section is long enough. The same recording is
// not played twice running: after the falls, the pool beside them (water again) is left to the
// listener. `feelOf(id)` gives a thing's material or null. Returns [{ id, material, from, to }] in
// seconds of the session.
export function guideTouches(cues, things, feelOf) {
  const out = [];
  const seen = new Set();
  let free = -Infinity;
  for (const cue of [...cues].sort((a, b) => a.from - b.from)) {
    if (seen.has(cue.id) || !things.some((th) => th.id === cue.id)) continue;
    seen.add(cue.id);
    const material = feelOf(cue.id);
    if (!material || material === out[out.length - 1]?.material) continue;
    const from = Math.max(cue.from + Math.max(4, TOUCH.into * (cue.to - cue.from)), free);
    const to = from + TOUCH.guide;
    if (to > cue.to - 1) continue;
    out.push({ id: cue.id, material, from, to });
    free = to + TOUCH.rest;
  }
  return out;
}

// The guide's hand, `x` seconds into a touch: how quick (degrees a second) and where on the thing
// (`offset`, -1 … 1 of its radius). It comes in from nothing and goes out to nothing, like a slow
// breath, crossing the thing to and fro.
export function guideStroke(x) {
  const k = Math.max(0, Math.min(1, x / TOUCH.guide));
  const swell = Math.sin(Math.PI * k) ** 2;
  const turn = (2 * Math.PI * x) / 3.2;
  return { speed: 18 * swell * (0.55 + 0.45 * Math.abs(Math.cos(turn))), offset: 0.6 * Math.sin(turn) };
}

// ---------- the recordings, in the page ----------

// Loads the prepared recordings (assets/touch, made by tools/prepare-touch.mjs) and keeps them
// decoded. A material whose file is missing is simply not offered.
export class FeelBank {
  constructor(base = 'assets/touch/') {
    this.base = base;
    this.list = null; // the manifest's materials, once read
    this.buffers = new Map(); // id → AudioBuffer
    this.pending = new Map();
  }

  // The materials this copy of the project has: [{ id, file, … }] ([] if none were prepared).
  async available() {
    if (!this.list) {
      try {
        const res = await fetch(`${this.base}manifest.json`);
        this.list = res.ok ? (await res.json()).materials || [] : [];
      } catch {
        this.list = [];
      }
    }
    return this.list;
  }

  has(id) {
    return this.buffers.has(id);
  }

  async load(ids) {
    const list = await this.available();
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Offline(2, 1, 48000);
    await Promise.all(ids.map((id) => {
      const entry = list.find((m) => m.id === id);
      if (!entry || this.buffers.has(id)) return null;
      if (!this.pending.has(id)) {
        this.pending.set(id, fetch(this.base + entry.file)
          .then((r) => { if (!r.ok) throw new Error(`${entry.file}: ${r.status}`); return r.arrayBuffer(); })
          .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
          .then((buf) => { this.buffers.set(id, buf); })
          .catch((err) => { this.pending.delete(id); console.warn('Touch sound not loaded:', err); }));
      }
      return this.pending.get(id);
    }));
  }
}
