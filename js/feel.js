// Up close: spatial ASMR, an add-on layer of the room (off unless switched on).
//
// It began as the owner's experiment (branch asmr-experiment, where a press that stays put on
// a thing touches it and the hand strokes it). On 10 December the owner chose to add it to the
// room, and to have it come to the listener instead: pressing and holding was work, and he wanted
// to feel served. Later that day, having tried it, he asked for the two hands of the room to be
// kept apart: a press plays notes, and only a press; Up close answers the hand that moves. So:
//
//   moving across a thing   (the pointer on a computer; the view, turned by the listener, on a
//                           phone or in a headset) brings it close at once: its own close-up
//                           sound, beside the ears, under the hand, louder and brighter as the hand
//                           quickens; dry leaves answer each pass with a rustle of their own
//   staying on it           keeps it close, for as long as the listener stays: a slow hand takes
//                           over and carries it from one ear to the other, settling as it goes
//   leaving it              lets it go, softly; coming back brings it back, with no waiting
//   pressing                plays notes; nothing comes close while a press lasts, and what was
//                           close goes, until the hand moves on again
//
// There is no time limit and no waiting (the owner found that a thing he had just found went
// again). With the guide on, the guide also brings each thing close once, while it shows it; the
// listener's own hand can bring anything close meanwhile without stopping the guide. The music is
// never turned down for any of it (the owner's rule of 8 December): the close sound is made loud
// enough to stand above it.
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
// same      plays another material's recording of the thing itself (no recording of its own)
// source    where it comes from: `file` (and `library`) to be found in a folder the listener
//           brings, or `url` with the stretch (`start`–`end`, seconds) to fetch
export const MATERIALS = {
  water: {
    label: 'Water', kind: 'natural', mode: 'hold',
    what: 'a small calm stream, recorded close',
    source: { file: 'Water_Stream_Small_Calm_Close.WAV', library: 'Soundreorganized – Everything So Far – Collection', by: 'Soundreorganized', title: 'Water Stream Small Calm Close', licence: SONNISS },
  },
  // The sea has a material of its own so that its classic sound can be its own (below); among the
  // things themselves no steady recording of the sea, close, was found, so it is the stream's.
  sea: {
    label: 'The sea', kind: 'natural', mode: 'hold', same: 'water',
    what: 'the small calm stream, recorded close, as for any water',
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
    hint: 'Every thing has a classic ASMR sound standing in for it, with no water in any of them: beans for all water (rolled like an ocean drum for the sea, running on like a rain stick for streams, falls and pools), a cardboard box, pages, beans.',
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
// from the recording's title, not heard. `highpass` (Hz) takes out a rumble under a recording,
// `lowpass` (Hz) dulls its highs, `swell` makes it rise and fall `waves` times in each turn of its
// loop, by `depth` dB, and `firm` evens it out as firmly as the tool can (as the sea came out).
const BEANS = { ...GNAUK, title: 'ASMR Kidney Beans', page: 'https://archive.org/details/ASMRKidneyBeansWAVE' };
const BEANS_URL = 'https://archive.org/download/ASMRKidneyBeansWAVE/ASMR%20Kidney%20Beans%20WAVE.wav';

export const CLASSIC = {
  // The owner, 10 December: the tea cups on the sea had a loud water sound in them, and were
  // noisy. Measured, that recording has most of its sound under 400 Hz (the cups and the pouring)
  // and moments 6 dB above its level. The sea was given the classic ASMR sea instead: an ocean
  // drum is grains rolled across a drum head, and this is grains too. He found it good, and
  // asked for the water sound to go from every other place as well: all water is now the same
  // grains, running on as a rain stick does, with no water sound left in the set.
  sea: {
    what: 'dry beans: a stretch where they run on without a knock, dulled, and made to swell and ebb twice in each turn of the loop',
    standsFor: 'the sea: the classic ASMR sea is an ocean drum, small grains rolled across a drum head, in waves',
    highpass: 120,
    lowpass: 5500,
    swell: { waves: 2, depth: 7 },
    source: { url: BEANS_URL, start: 446, end: 468, ...BEANS },
  },
  water: {
    what: 'the sea\'s dry beans, running on without a knock, dulled a little more, and breathing once, slowly, in each turn of the loop',
    standsFor: 'running and still water: the classic ASMR sound of water is a rain stick, small grains running through a tube, and these are the sea\'s grains without its waves',
    highpass: 120,
    lowpass: 4500,
    swell: { waves: 1, depth: 3 },
    firm: true,
    source: { url: BEANS_URL, start: 446, end: 468, ...BEANS },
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

// Every recording there is, by the name it is kept under: each material's own (but for one that
// plays another's: `same`), then the classic ones made for a material (`for` says which).
export const SOUNDS = {
  ...Object.fromEntries(Object.entries(MATERIALS).filter(([, m]) => !m.same)),
  ...Object.fromEntries(Object.entries(CLASSIC).filter(([, c]) => c.source).map(([id, c]) => [`${id}-classic`, {
    label: `${MATERIALS[id].label} (classic ASMR)`, kind: 'classic', mode: MATERIALS[id].mode, for: id, ...c,
  }])),
};

// The recording a material plays in a set, or null if there is none.
export function soundOf(material, set = DEFAULT_SET) {
  if (!MATERIALS[material]) return null;
  if (set !== 'classic') return MATERIALS[material].same ?? material;
  const c = CLASSIC[material];
  if (!c) return MATERIALS[material].kind === 'classic' ? material : null;
  return c.as ? soundOf(c.as, 'classic') : `${material}-classic`;
}

// What each thing is made of, by place (and by spot of the walk). A thing left out cannot be
// touched (the sun, the mist, a far valley): a press on it plays its notes, as without touching.
export const FEEL = {
  beach: { sea: 'sea', 'palms-left': 'dry-leaves', 'palms-right': 'dry-leaves', rocks: 'stones' },
  dawn: { water: 'water', pier: 'wood', snow: 'snow', branches: 'bark' },
  jungle: { canopy: 'leaves', 'sun-tree': 'leaves', trunk: 'bark', path: 'sand' },
  winter: { stream: 'water', branches: 'snow', trunk: 'bark', pines: 'grass' },
  falls: { waterfall: 'water', pool: 'water', cliff: 'grass', canopy: 'leaves', boulder: 'stones' },
  alpine: { lake: 'water', pines: 'grass', snow: 'snow' },
  autumn: { leaves: 'dry-leaves', canopy: 'dry-leaves', arch: 'bark', trunk: 'bark', clearing: 'grass' },
  desert: { yucca: 'dry-leaves', joshua: 'bark', rocks: 'stones', flowers: 'grass' },
  coast: { surf: 'sea', 'rock-left': 'stones', 'rock-right': 'stones', foam: 'sea' },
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
  // Between the ears. The owner asked on 10 December for the two sides to be further apart: a
  // close sound now goes almost all the way to one ear (0.55 before), and the far ear hears it as
  // a head would make it: a little later and duller (engine.js).
  pan: 0.9, // how far to one side the sound goes at most (1 would be one ear only)
  spread: 20, // degrees from the middle of the view at which a sound is two thirds of the way to its side
  itd: 0.00045, // seconds the far ear hears it later, at most,
  shadow: 2500, // and Hz to which the far ear's highs are dulled, at most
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
  // The listener's hand (app.js).
  wake: 2.5, // degrees a second: a hand moving at least this quickly is moving across things
  leave: 0.6, // seconds after the hand has left a thing that its sound has gone
  learn: 1.5, // seconds something stays close before the listener is taken to have found Up close
  // The slow hand that takes over while the listener stays on a thing.
  takes: 0.6, // seconds the hand rests before the slow hand begins to take over,
  over: 1, // and the seconds it takes to
  hand: 14, // degrees a second: how quickly it moves at its quickest
  reach: 24, // degrees to either side of the thing (or of the pointer) that it carries the sound
  turn: 3.2, // seconds it takes to cross and come back, at first; as the listener stays it
  settle: { after: 20, slower: 0.4, softer: 0.25 }, // becomes this much slower and softer over this many seconds
  // The guide.
  guide: 14, // seconds at most that the guide keeps a thing close
  rest: 4, // seconds at least between two things the guide brings close
  into: 0.3, // how far into a thing's first section the guide brings it close (a share of the section)
  // Dry leaves.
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

// Where between the ears (-1 left … 1 right) a sound is heard that lies `angle` degrees to the
// right of the middle of the view: beside one ear well before the edge of the picture, never
// quite in it alone.
export function strokePan(angle) {
  return TOUCH.pan * Math.tanh(angle / TOUCH.spread);
}

// How a head hears a sound that is at `pan`: the ear away from it hears it `delay` seconds later
// and through a low-pass at `dull` Hz (20 kHz, all of it, for a sound straight ahead).
export function earsFor(pan) {
  const a = Math.min(1, Math.abs(pan));
  return { far: pan > 0 ? 'left' : 'right', delay: TOUCH.itd * a, dull: 20000 * (TOUCH.shadow / 20000) ** (a * a) };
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

// ---------- the listener's hand ----------

const ease = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// Whether the hand brings the thing under it close now: there is one that can come close (`can`),
// the hand is moving across things at `speed` degrees a second (TOUCH.wake: resting is not
// enough to begin), and the hand is not `quiet` (a press is being made, or has been made and the
// hand has not moved on since: a press plays notes, and only notes).
export function handBrings({ can, speed, quiet }) {
  return Boolean(can) && !quiet && speed >= TOUCH.wake;
}

// The slow hand, while the listener stays on a thing that is close: `x` seconds since the hand
// came to rest on it, `phase` how far the slow hand has turned (radians; the page adds up `rate`
// frame by frame, so that it can slow without a jump). It takes over softly once the hand has
// rested a moment, carries the sound from one side to the other and back, and slows and softens
// a little as the listener stays, as a hand settling into it would. It never stops by itself.
//   share    how much of the sound's movement is the slow hand's (0–1)
//   rate     how quickly it turns now (radians a second)
//   speed    how quickly it moves now (degrees a second, for the sound's level and brightness)
//   offset   where it is, -1 … 1 of TOUCH.reach
export function slowHand(x, phase) {
  const share = ease(TOUCH.takes, TOUCH.takes + TOUCH.over, x);
  const k = ease(0, TOUCH.settle.after, x);
  const rate = (2 * Math.PI) / (TOUCH.turn * (1 + TOUCH.settle.slower * k));
  const speed = share * TOUCH.hand * (1 - TOUCH.settle.softer * k) * (0.55 + 0.45 * Math.abs(Math.cos(phase)));
  return { share, rate, speed, offset: Math.sin(phase) };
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

// A slow hand crosses the thing once every half turn: whether a crossing began as its phase went
// from `from` to `to` (radians; dry leaves answer each crossing with a rustle).
export function crossed(from, to) {
  return to > from && Math.floor(to / Math.PI) > Math.floor(from / Math.PI);
}

// ---------- the guide touches for the listener ----------

// When the guide brings what close: each thing once, a little into the first section it sings in
// (not on its first note), if it can come close and there is time for it, and for as long as the
// section leaves (TOUCH.guide at most). The same recording is not played twice running: after the
// falls, the pool beside them (water again) is left to the listener. `feelOf(id)` gives a thing's
// material or null. Returns [{ id, material, from, to }] in seconds of the session.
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
    const to = Math.min(from + TOUCH.guide, cue.to - 1.5);
    if (to - from < 6) continue;
    out.push({ id: cue.id, material, from, to });
    free = to + TOUCH.rest;
  }
  return out;
}

// The guide's hand, `x` seconds into a touch that lasts `length` seconds: how quick (degrees a
// second), where (`offset`, -1 … 1 of TOUCH.reach) and how far it has turned (`phase`, radians).
// It comes in softly and goes out softly, crossing the thing to and fro in between.
export function guideStroke(x, length = TOUCH.guide) {
  const swell = ease(0, 1.5, x) * (1 - ease(length - 2.5, length, x));
  const phase = (2 * Math.PI * x) / TOUCH.turn;
  return { speed: TOUCH.hand * swell * (0.55 + 0.45 * Math.abs(Math.cos(phase))), offset: Math.sin(phase), phase };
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

  // The materials this copy of the project has: [{ id, file, … }] ([] if none were prepared). The
  // list is always asked for afresh, and a recording made again is fetched under a new address
  // (its `made`), so that a browser never plays one it kept from before it was replaced.
  async available() {
    if (!this.list) {
      try {
        const res = await fetch(`${this.base}manifest.json`, { cache: 'no-cache' });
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
        this.pending.set(id, fetch(this.base + entry.file + (entry.made ? `?v=${encodeURIComponent(entry.made)}` : ''))
          .then((r) => { if (!r.ok) throw new Error(`${entry.file}: ${r.status}`); return r.arrayBuffer(); })
          .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
          .then((buf) => { this.buffers.set(id, buf); })
          .catch((err) => { this.pending.delete(id); console.warn('Touch sound not loaded:', err); }));
      }
      return this.pending.get(id);
    }));
  }
}
