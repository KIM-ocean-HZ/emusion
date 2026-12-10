// Up close: spatial ASMR, an add-on layer of the room (off unless switched on).
//
// It began as the owner's experiment (branch asmr-experiment, where a press that stays put on
// a thing touches it and the hand strokes it). On 10 December the owner chose to add it to the
// room, and to have it come to the listener instead: pressing and holding was work, and he wanted
// to feel served. So here nothing is pressed. A thing the listener rests their eyes on (on a
// computer, their pointer) comes close after a moment: its own close-up sound, near the ears,
// crossing slowly from one to the other as a hand would, swelling in and dying away. A sway of
// the view (or of the pointer) across it is answered: louder and brighter as it quickens, moving
// between the ears with it; and dry leaves answer each pass with a rustle of their own. With the
// guide on, the guide brings each thing close once. The music is never turned down for any of it
// (the owner's rule of 8 December): the close sound is made loud enough to stand above it.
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
// This file says what comes close and how it sounds (no audio in it, so it can be tested);
// js/engine.js plays it and js/app.js reads where the listener looks.

const SONNISS = 'Sonniss GDC Game Audio Bundle licence: free to use in projects, no credit needed; the files themselves may not be passed on';

// kind      'natural': a recording of the thing itself; 'classic': a classic ASMR sound standing
//           in for it (`standsFor` says for what, and why)
// mode      'stroke': silent while the hand rests; 'hold': heard softly even then (water runs
//           over a still hand)
// answer    'rustle': each pass is answered by a rustle of its own, set off by the pass, instead
//           of one steady sound that the pass makes louder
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
    label: 'Dry leaves', kind: 'natural', mode: 'stroke', gaps: true, answer: 'rustle',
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

// ---------- two sets of recordings ----------

// The listener chooses between two sets. The first is the one above: the things themselves where
// a steady recording of the thing was found, and a classic ASMR sound for the three where none
// was. The second, asked for by the owner on 8 December, gives every material a classic ASMR
// sound, so that the two can be compared: no recording of a thing itself is left in it.
export const SETS = {
  natural: {
    label: 'The things themselves',
    hint: 'Water, leaves, grass, wood and snow as they were recorded; bark, stones and sand have classic ASMR sounds standing in.',
  },
  classic: {
    label: 'Classic ASMR sounds',
    hint: 'Every thing has a classic ASMR sound standing in for it: tea cups being filled, a cardboard box, pages, beans.',
  },
};
export const DEFAULT_SET = 'natural';

const GNAUK = { by: 'freetousesounds.com (Marcel Gnauk)', licence: 'CC BY-SA 3.0' };
const BOX = { ...GNAUK, title: 'ASMR, Foley Cardboard box', page: 'https://archive.org/details/Karton5Bis10WAVE' };

// The classic set: what stands in for each material whose own recording is of the thing itself.
// Either a recording made for it (kept as `<material>-classic`), or `as`: the classic sound of
// another material. The three materials that are classic already keep theirs.
//
// All come from four recordings by one recordist, made close to binaural microphones, with no
// voice in them: nothing else that could be fetched from its maker under an open licence was
// found (8 December). Each stretch was chosen by measurement alone: the steadiest of its
// recording that is not a pause, and among those by how its sound is shared between low and high
// and how often it knocks. What each is said to be below is read from those measurements and
// from the recording's title, not heard. `highpass` (Hz) takes out a rumble under a recording.
export const CLASSIC = {
  water: {
    what: 'water being poured into tea cups: a soft, steady stretch of it',
    standsFor: 'water: it is water, poured into a cup and not running over stones',
    source: {
      url: 'https://archive.org/download/TeaCupSecond10Minutes/Tea%20Cup%20WAVE%20First%2010%20Minutes.WAV', start: 658, end: 680,
      page: 'https://archive.org/details/TeaCupSecond10Minutes', title: 'Japanese and Chinese Tea Cup ASMR', ...GNAUK,
    },
  },
  leaves: {
    what: 'a cardboard box handled softly: the dullest steady stretch of the recording',
    standsFor: 'green leaves: soft and dull, as a leaf brushed by a hand is',
    source: { url: 'https://archive.org/download/Karton5Bis10WAVE/Karton%200%20bis%205%20WAVE.WAV', start: 108, end: 130, ...BOX },
  },
  'dry-leaves': {
    what: 'the pages of books, magazines and a newspaper being handled',
    standsFor: 'dry leaves: paper is as dry and as light',
    highpass: 80,
    gaps: true,
    source: {
      url: 'https://archive.org/download/BuchSoundWAVE/Buch%20Sound%20WAVE.WAV', start: 76, end: 98,
      page: 'https://archive.org/details/BuchSoundWAVE', title: 'The Sound Of Books, Magazines and Newspaper', ...GNAUK,
    },
  },
  grass: {
    what: 'the cardboard box rubbed and scratched: a brighter stretch than bark\'s',
    standsFor: 'grass and moss: many small rough fibres under the hand',
    source: { url: 'https://archive.org/download/Karton5Bis10WAVE/Karton%205%20bis%2010%20WAVE.WAV', start: 222, end: 244, ...BOX },
  },
  wood: {
    what: 'the cardboard box knocked and tapped: the stretch where it knocks most often, about twice a second',
    standsFor: 'worked wood: hollow and hard under the fingers, as a board is',
    source: { url: 'https://archive.org/download/Karton5Bis10WAVE/Karton%205%20bis%2010%20WAVE.WAV', start: 472, end: 494, ...BOX },
  },
  snow: { as: 'sand' }, // the beans running softly through the fingers: the finest grain there is
};

// Every recording there is, by the name it is kept under: each material's own, then the classic
// ones made for a material (`for` says which).
export const SOUNDS = {
  ...MATERIALS,
  ...Object.fromEntries(Object.entries(CLASSIC).filter(([, c]) => c.source).map(([id, c]) => [`${id}-classic`, {
    label: `${MATERIALS[id].label} (classic ASMR)`, kind: 'classic', mode: MATERIALS[id].mode, for: id, ...c,
  }])),
};

// The recording a material plays in a set, or null if there is none.
export function soundOf(material, set = DEFAULT_SET) {
  if (!MATERIALS[material]) return null;
  if (set !== 'classic') return material;
  const c = CLASSIC[material];
  if (!c) return MATERIALS[material].kind === 'classic' ? material : null;
  return c.as ? soundOf(c.as, 'classic') : `${material}-classic`;
}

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

// Every recording a place needs in a set.
export function soundsOf(scene, set = DEFAULT_SET) {
  return [...new Set(materialsOf(scene).map((m) => soundOf(m, set)).filter(Boolean))];
}

// ---------- how a stroke sounds ----------

export const TOUCH = {
  quick: 15, // degrees a second of hand movement at which a stroke is about two thirds as loud as it gets
  still: 0.32, // how loud something held is while the hand rests (mode 'hold')
  dull: 3000, // Hz: the brightness of the slowest stroke,
  bright: 18000, // and of the quickest
  pan: 0.55, // how far to one side the sound goes at most (1 would be one ear only)
  edge: 3, // degrees beyond a thing's radius that still count as on it (as for a press, app.js)
  off: 5, // degrees past that over which its sound fades as the hand slides off it
  smooth: 0.12, // seconds over which the hand's speed is averaged
  // The touch against everything else. Nothing is turned down for it (the owner's decision of
  // 8 December: the music may not be weakened), so it is raised instead. Measured on four places
  // (beach, winter stream, jungle waterfall, garden), the music and the place together run at
  // -27 to -31 dB and an ordinary stroke at 0.9 came out at about -39 dB: 10 dB under them. At
  // 5.6 (16 dB more) an ordinary stroke stands a few dB above them (see the README for what was
  // measured afterwards).
  level: 5.6,
  ceiling: -12, // dB: what a recording still has above this is pressed flat at once (engine.js)
  guide: 7, // seconds a thing stays close: brought by the guide, or come by itself
  rest: 4, // seconds at least between two things coming close
  into: 0.3, // how far into a thing's first section the guide brings it close (a share of the section)
  turn: 3.2, // seconds the slow hand takes to cross a thing and come back
  settle: 2.5, // seconds the eyes rest on a thing before it comes close by itself
  again: 30, // seconds before the same thing comes close again
  pass: 2.5, // degrees a sway must go one way before dry leaves answer it,
  further: 12, // and every this many degrees more while it goes on that way
  gap: 0.25, // seconds at least between two rustles
  rustle: { rise: 0.09, hold: 0.12, fall: 0.14 }, // a rustle: swells in (s), stays, dies away (time constant)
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

// How much of a touch is heard (0–1) with the hand `offset` degrees from the middle of a thing of
// the given radius: all of it on the thing and just beyond its edge, then less over a few degrees
// more, to nothing. A hand that slides off lets the sound go softly, and one that comes back
// brings it back: the touch stays on the thing's surface, and dragging it away is not a way of
// making it louder.
export function onSurface(offset, radius) {
  const x = (offset - (radius + TOUCH.edge)) / TOUCH.off;
  if (!(x > 0)) return 1;
  if (x >= 1) return 0;
  return 1 - x * x * (3 - 2 * x);
}

// ---------- coming close by itself ----------

// Whether a thing the eyes rest on comes close now: they have rested on it for a moment, it has
// not come close for a while, and nothing else has just been close (seconds each).
export function comesClose({ restedFor, sinceThis = Infinity, sinceAny = Infinity }) {
  return restedFor >= TOUCH.settle && sinceThis >= TOUCH.again && sinceAny >= TOUCH.rest;
}

// A sway of the eyes across a thing, followed frame by frame: `dyaw` is how far they moved to the
// side since the last frame (degrees, signed). A pass is a movement one way; turning back begins
// the next. Returns { state, rustle }: rustle is true when the pass has gone far enough to be
// answered (TOUCH.pass), and again every TOUCH.further degrees while it goes on that way. Small
// trembles back and forth never add up to a pass.
export const STILL = { dir: 0, travel: 0, next: TOUCH.pass };
export function swayStep(state, dyaw) {
  if (!(Math.abs(dyaw) > 1e-6)) return { state, rustle: false };
  const dir = Math.sign(dyaw);
  let { travel, next } = dir === state.dir ? state : { travel: 0, next: TOUCH.pass };
  travel += Math.abs(dyaw);
  const rustle = travel >= next;
  if (rustle) next += TOUCH.further;
  return { state: { dir, travel, next }, rustle };
}

// The slow hand crosses the thing once every half turn: whether a crossing began between `from`
// and `to` seconds into a touch (dry leaves answer each crossing with a rustle).
export function crossed(from, to) {
  return to > from && Math.floor(to / (TOUCH.turn / 2)) > Math.floor(from / (TOUCH.turn / 2));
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
  const turn = (2 * Math.PI * x) / TOUCH.turn;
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
