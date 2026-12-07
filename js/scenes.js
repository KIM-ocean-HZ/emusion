// The four scenes, each written as a score for its place, each with its own instruments and style.
//
// A scene's score says:
//   key           MIDI note of the melodies' tonic (melodies use its major pentatonic)
//   progressions  chords for the bed, one per 10-second breath, as semitones from the tonic.
//                 A scene with a `ladder` has several, from darkest to brightest, chosen by the video.
//   home          the chord the music comes home to while the session settles
//   pad           levels of the ambient synth pad and (optionally) a sampled string section
//   swing         0 straight; up to about 0.3 delays every second sixteenth for a lilt
//   ambience      level of the video's own sound (the recordings differ a lot in loudness)
//   things        what is where in the 360° frame, in the order they wake:
//                   u, v        position on the equirectangular frame (0–1 from left, 0–1 from top)
//                   r           its size in degrees: full attention within r of the centre of view
//                   instrument  a recorded instrument from assets/samples/manifest.json
//                   octave      added to the key, in octaves; gain scales its level
//                   motif       two bars of eighth notes: pentatonic degrees (0 = tonic), null = rest
//   groove        accompaniment patterns, 16 sixteenths per bar: chord-tone index (0 = lowest
//                 chord tone at `octave`) or, for an unpitched instrument, which sample. `at`
//                 places it at a thing, so it stays put as you turn.
//   sounds        the place's own sounds: the few recordings (js/sounds.js) that belong here,
//                 with their default levels (0 = offered, but off until chosen). `at` places one
//                 at a thing, so it stays there as you turn and comes forward when you attend
//                 to it. The main recording also has a `band` (Hz): only that band, the part that
//                 belongs to the visible source, is split off with a crossover and placed, and
//                 the rest surrounds (`gain` is how far attention brings it forward).
//   loops         Eno-style background loops: one held note each (pentatonic degree), each on its
//                 own period in seconds, played on the given instruments in turn
//   fragments     short figures on one instrument at long, uneven intervals
//   events        moments found in the video's own sound and what answers them:
//                   band 'low' (200–1200 Hz: waves, water) or 'high' (2.5–7 kHz: birds)
//                   kind 'wave' (a glissando), 'bird' (a short answer) or 'ripple'
//                   thing: where the answer comes from; instrument (and texture) play it;
//                   the rest tune the detector
//   ladder        (Dawn) how the warmth of one part of the picture chooses the progression
//
// Instruments: VSCO 2 Community Edition and the Versilian Community Sample Library (both CC0).
// Positions were read off a frame of each clip (the first four on 30 November, the rest on
// 2 December 2026). Videos: YouTube, credited in `credit`, used for the presentation.

const _ = null;

export const SCENES = [
  {
    id: 'beach',
    title: 'Tropical beach',
    place: 'Seychelles',
    style: 'Island lullaby: plucked strings, kalimba, marimba and ocarina over a lilting shaker',
    video: 'beach',
    uhd: true, // an 8K source, so there is a 5.7K file
    loop: true,
    key: 62, // D
    progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 0, 2, 7]]],
    home: [0, 7, 12, 16],
    pad: { synth: 0.028 },
    swing: 0.28,
    ambience: 3,
    things: [
      { id: 'sea', label: 'The sea', u: 0.52, v: 0.53, r: 12, instrument: 'folk-harp', octave: 0,
        motif: [2, _, 4, _, 5, _, _, _, 4, _, 2, _, 1, _, _, _] },
      { id: 'sun', label: 'The sun', u: 0.51, v: 0.19, r: 11, instrument: 'vibes', octave: 0, gain: 0.9,
        motif: [7, _, _, _, _, _, 5, _, _, _, 6, _, _, _, _, _] },
      { id: 'palms-left', label: 'Palms on the left', u: 0.12, v: 0.22, r: 18, instrument: 'kalimba', octave: 0,
        motif: [0, _, 2, 4, _, 2, _, _, 0, _, 2, 4, _, 5, _, _] },
      { id: 'palms-right', label: 'Palms on the right', u: 0.86, v: 0.22, r: 18, instrument: 'ocarina', octave: 0, gain: 0.7,
        motif: [4, _, _, _, 5, _, 4, _, 2, _, _, _, _, _, _, _] },
      { id: 'rocks', label: 'Rocks on the shore', u: 0.42, v: 0.55, r: 10, instrument: 'marimba', octave: -1,
        motif: [0, _, _, 2, _, _, 4, _, _, _, 2, _, _, _, _, _] },
    ],
    groove: [
      { instrument: 'strumstick', octave: -1, level: 0.36, at: 'palms-right',
        pattern: [0, _, 2, _, 1, _, 3, _, 0, _, 2, _, 1, _, 2, _] },
      { instrument: 'shaker', unpitched: true, level: 0.22, at: 'palms-left',
        pattern: [_, _, 0, _, _, _, 1, _, _, _, 0, _, _, _, 1, _] },
    ],
    sounds: [
      { id: 'waves', level: 0.9, at: 'sea', band: [80, 1200], gain: 0.8 },
      { id: 'sea-wind', level: 0.25 },
      { id: 'palm-fronds', level: 0.35, at: 'palms-right' },
      { id: 'terns', level: 0.2 },
      { id: 'island-birds', level: 0.22, at: 'palms-left' },
      { id: 'beach-voices', level: 0 },
    ],
    loops: { instruments: ['vibes', 'fmbell'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'fmbell', octave: 1, phrases: [[4, 2], [5, 4, 2], [7, 5, 4, 2], [2, 4, 5]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'low', kind: 'wave', thing: 'sea', instrument: 'folk-harp', texture: 'ocean-drum',
        fast: 0.4, slow: 4, ratio: 1.25, refractory: 7 },
    ],
    credit: { by: 'Naturescapes VR', title: '8K 360° VR Seychelles Beach', url: 'https://www.youtube.com/watch?v=zPBPOJfdSoU' },
  },
  {
    id: 'dawn',
    title: 'Lake at sunrise',
    place: 'Lake Tahoe',
    style: 'Orchestral hymn: a string section, horn, harp, pizzicato cello, glockenspiel and flute',
    video: 'dawn',
    uhd: true, // an 8K source, so there is a 5.7K file
    loop: false,
    key: 63, // E flat
    // From blue hour to full colour: minor-coloured, then major, then a lydian glow.
    progressions: [
      [[-3, 4, 7, 11], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 0, 2, 7]],
      [[-3, 4, 7, 11], [5, 9, 12, 16], [0, 7, 11, 14], [-5, 0, 2, 7]],
      [[0, 7, 11, 14], [5, 9, 12, 16], [-3, 4, 7, 11], [5, 9, 11, 16]],
      [[0, 7, 14, 16], [5, 9, 11, 16], [0, 7, 11, 14], [7, 11, 14, 19]],
    ],
    home: [0, 7, 11, 14],
    ladder: { u: 0.52, v: 0.43, r: 12, thresholds: [0.07, 0.14, 0.2] },
    pad: { synth: 0.016, strings: 0.14 },
    drone: 0.02,
    swing: 0,
    ambience: 5,
    things: [
      { id: 'glow', label: 'The sunrise', u: 0.52, v: 0.43, r: 13, instrument: 'horn', octave: -1, gain: 0.8,
        motif: [4, _, _, _, _, _, _, _, 5, _, _, _, _, _, _, _] },
      { id: 'water', label: 'The still water', u: 0.5, v: 0.56, r: 10, instrument: 'harp', octave: 0,
        motif: [0, 2, 4, _, 2, 4, 5, _, 4, _, 2, _, 0, _, _, _] },
      { id: 'pier', label: 'The pier', u: 0.675, v: 0.49, r: 9, instrument: 'cello-pizz', octave: -1,
        motif: [2, _, 2, _, 2, _, 3, _, 4, _, 4, _, 3, _, _, _] },
      { id: 'snow', label: 'Snow on the rocks', u: 0.094, v: 0.6, r: 14, instrument: 'glock', octave: 1, gain: 0.55,
        motif: [5, _, _, 7, _, _, 6, _, _, _, 4, _, _, _, _, _] },
      { id: 'branches', label: 'Bare branches', u: 0.875, v: 0.36, r: 12, instrument: 'flute', octave: 0, gain: 0.7,
        motif: [3, _, _, 4, _, _, _, _, 2, _, 1, _, _, _, _, _] },
    ],
    groove: [
      { instrument: 'harp', octave: -1, level: 0.24, at: 'water',
        pattern: [0, _, 1, _, 2, _, 3, _, _, _, _, _, _, _, _, _] },
    ],
    sounds: [
      { id: 'lake', level: 0.9, at: 'water', band: [100, 1500], gain: 0.8 },
      { id: 'ice-lapping', level: 0, at: 'snow' },
      { id: 'wind-pines', level: 0.25 },
      { id: 'chickadees', level: 0.2, at: 'branches' },
      { id: 'ravens', level: 0 },
    ],
    loops: { instruments: ['vibes-bowed', 'horn', 'flute'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'harp', octave: 0, phrases: [[5, 4, 2], [7, 5], [4, 5, 7, 9], [2, 0]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'low', kind: 'ripple', thing: 'water', instrument: 'harp', fast: 0.3, slow: 3, ratio: 1.5, refractory: 9 },
    ],
    credit: { by: 'VR Virtual Vacation', title: '8K 360° Lake Tahoe Sunrise', url: 'https://www.youtube.com/watch?v=O4y8F_T9LE8' },
  },
  {
    id: 'jungle',
    title: 'Rainforest',
    place: 'Mānoa Falls trail, Hawaiʻi',
    style: 'Wood and air: recorder, bowed vibraphone, hand chimes, balafon and mbira over a slit drum',
    video: 'jungle',
    uhd: true, // an 8K source, so there is a 5.7K file
    loop: true,
    key: 65, // F
    progressions: [[[0, 7, 11, 16], [-3, 4, 7, 12], [5, 9, 11, 16], [-5, 0, 2, 7]]],
    home: [0, 7, 11, 16],
    pad: { synth: 0.026 },
    drone: 0.03,
    swing: 0.12,
    ambience: 1.6,
    things: [
      { id: 'valley', label: 'The valley', u: 0.43, v: 0.45, r: 14, instrument: 'vibes-bowed', octave: 0, gain: 0.8,
        motif: [2, _, _, _, _, _, _, _, 1, _, _, _, 0, _, _, _] },
      { id: 'canopy', label: 'The canopy', u: 0.35, v: 0.15, r: 16, instrument: 'recorder', octave: 0, gain: 0.7,
        motif: [2, _, 4, _, _, _, 3, 2, _, _, 1, _, _, _, _, _] },
      { id: 'sun-tree', label: 'Sun in the big tree', u: 0.87, v: 0.28, r: 13, instrument: 'hand-chimes', octave: 0, gain: 0.8,
        motif: [7, _, _, _, 9, _, _, _, _, _, 8, _, _, _, _, _] },
      { id: 'trunk', label: 'The old trunk', u: 0.09, v: 0.42, r: 11, instrument: 'balafon', octave: -1,
        motif: [0, _, 0, 2, _, _, 1, _, 0, _, _, 2, _, 1, _, _] },
      { id: 'path', label: 'The path', u: 0.69, v: 0.66, r: 14, instrument: 'mbira', octave: -1,
        motif: [0, _, 2, _, 4, _, 2, _, 1, _, 2, _, _, _, _, _] },
    ],
    groove: [
      { instrument: 'slit-drum', unpitched: true, level: 0.38, at: 'trunk',
        pattern: [0, _, _, 1, _, _, 0, _, _, 1, _, _, 0, _, _, _] },
      { instrument: 'shaker', unpitched: true, level: 0.14, at: 'path',
        pattern: [_, _, 0, _, _, _, 0, 1, _, _, 0, _, _, _, 0, _] },
    ],
    sounds: [
      { id: 'rainforest', level: 0.9, at: 'canopy', band: [2500, 9000], gain: 0.8 },
      { id: 'stream-trickle', level: 0.3, at: 'path' },
      { id: 'rain', level: 0.2 },
      { id: 'leaves-breeze', level: 0.3, at: 'sun-tree' },
      { id: 'forest-insects', level: 0.2 },
      { id: 'tree-frogs', level: 0, at: 'trunk' },
    ],
    loops: { instruments: ['vibes-bowed', 'recorder', 'hand-chimes'], notes: [2, 7, 4, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'kalimba', octave: 0, phrases: [[4, 2, 4], [5, 4, 2, 0], [7, 5], [2, 4, 5, 4]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'high', kind: 'bird', thing: 'canopy', instrument: 'recorder-stac', fast: 0.08, slow: 2, ratio: 1.8, refractory: 5 },
    ],
    credit: { by: 'Tranquil Earth VR', title: 'Mānoa Falls Jungle Serenity (8K 360° VR)', url: 'https://www.youtube.com/watch?v=gkQ9CO_RsbE' },
  },
  {
    id: 'winter',
    title: 'Winter stream',
    place: 'A snowy forest',
    style: 'Quiet piano: piano, glockenspiel, bowed psaltery, cello and clarinet',
    video: 'winter',
    loop: true,
    key: 60, // C (the bed leans towards A minor)
    progressions: [[[-3, 4, 7, 11], [5, 9, 12, 16], [0, 7, 14, 16], [-5, 0, 2, 7]]],
    home: [0, 7, 14, 16],
    pad: { synth: 0.02 },
    drone: 0.02,
    swing: 0,
    ambience: 0.6,
    things: [
      { id: 'stream', label: 'The stream', u: 0.44, v: 0.66, r: 12, instrument: 'piano', octave: 0,
        motif: [0, 2, 4, _, 5, 4, 2, _, 0, _, 2, _, _, _, _, _] },
      { id: 'glint', label: 'Sun glinting low', u: 0.33, v: 0.61, r: 8, instrument: 'glock', octave: 1, gain: 0.5,
        motif: [7, _, _, _, _, _, _, _, 8, _, _, _, _, _, _, _] },
      { id: 'branches', label: 'Snowy branches', u: 0.55, v: 0.18, r: 18, instrument: 'psaltery-bowed', octave: 0, gain: 0.7,
        motif: [4, _, 5, _, _, _, 4, _, 2, _, _, _, _, _, _, _] },
      { id: 'trunk', label: 'The old trunk', u: 0.28, v: 0.38, r: 9, instrument: 'cello', octave: -1, gain: 0.8,
        motif: [0, _, _, _, _, _, _, _, 4, _, _, _, 2, _, _, _] },
      { id: 'pines', label: 'The pines', u: 0.86, v: 0.3, r: 15, instrument: 'clarinet', octave: 0, gain: 0.7,
        motif: [4, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _] },
    ],
    groove: [
      { instrument: 'piano', octave: -1, level: 0.3,
        pattern: [0, _, 1, _, 2, _, 3, _, 4, _, 3, _, 2, _, 1, _] },
    ],
    sounds: [
      { id: 'stream', level: 0.8, at: 'stream', band: [200, 2000], gain: 0.8 },
      { id: 'ice-lapping', level: 0.2, at: 'glint' },
      { id: 'wind-pines', level: 0.25, at: 'pines' },
      { id: 'chickadees', level: 0.15, at: 'branches' },
      { id: 'ravens', level: 0 },
    ],
    loops: { instruments: ['psaltery-bowed', 'glock', 'clarinet'], notes: [4, 9, 2, 7, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'piano', octave: 1, phrases: [[4, 2, 0], [5, 4], [7, 5, 4, 2], [2, 4]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'high', kind: 'bird', thing: 'branches', instrument: 'psaltery-pluck', fast: 0.08, slow: 2, ratio: 1.8, refractory: 6 },
    ],
    credit: { by: 'Nature Sounds Therapy', title: 'Winter Forest Stream • 360° VR Birdsong & Water', url: 'https://www.youtube.com/watch?v=SvWqY-m9lY4' },
  },
  {
    id: 'falls',
    title: 'Jungle waterfall',
    place: 'The Philippines',
    style: 'Sparkle and flow: harp, hand chimes, violas, flute and mbira',
    video: 'falls',
    uhd: true,
    loop: true,
    key: 67, // G
    progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 0, 2, 7]]],
    home: [0, 7, 12, 16],
    pad: { synth: 0.026 },
    drone: 0.025,
    swing: 0,
    ambience: 1.5,
    things: [
      { id: 'waterfall', label: 'The waterfall', u: 0.49, v: 0.44, r: 10, instrument: 'harp', octave: 0,
        motif: [5, 4, 2, _, 4, 2, 0, _, 2, _, 4, _, _, _, _, _] },
      { id: 'pool', label: 'The pool', u: 0.6, v: 0.64, r: 14, instrument: 'hand-chimes', octave: -1, gain: 0.8,
        motif: [7, _, _, _, _, _, 9, _, _, _, 8, _, _, _, _, _] },
      { id: 'cliff', label: 'The mossy cliff', u: 0.36, v: 0.35, r: 16, instrument: 'violas', octave: -1, gain: 0.7,
        motif: [0, _, _, _, _, _, _, _, 2, _, _, _, 1, _, _, _] },
      { id: 'canopy', label: 'The sunlit trees', u: 0.74, v: 0.25, r: 18, instrument: 'flute', octave: 0, gain: 0.7,
        motif: [4, _, 5, _, _, _, 4, 2, _, _, 1, _, _, _, _, _] },
      { id: 'boulder', label: 'The boulder', u: 0.72, v: 0.74, r: 12, instrument: 'mbira', octave: -1,
        motif: [0, _, 2, _, 4, _, 2, _, 1, _, 2, _, 4, _, _, _] },
    ],
    groove: [],
    sounds: [
      { id: 'waterfall', level: 0.8, at: 'waterfall', band: [150, 2000], gain: 0.8 },
      { id: 'stream-trickle', level: 0.25, at: 'pool' },
      { id: 'leaves-breeze', level: 0.2 },
      { id: 'rainforest', level: 0.4, at: 'canopy' },
      { id: 'cicadas', level: 0.12 },
    ],
    loops: { instruments: ['vibes-bowed', 'flute'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'kalimba', octave: 0, phrases: [[4, 5, 7], [5, 4, 2], [2, 4], [7, 5, 4, 2]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'high', kind: 'bird', thing: 'canopy', instrument: 'recorder-stac', fast: 0.08, slow: 2, ratio: 1.8, refractory: 6 },
    ],
    credit: { by: 'Naturescapes VR', title: '8K 360° VR Philippines Jungle Waterfall', url: 'https://www.youtube.com/watch?v=IyV7mUSlNas' },
  },
  {
    id: 'alpine',
    title: 'Mountain lake in snow',
    place: 'An alpine valley',
    style: 'Still and wistful, in D minor: grand piano, tubular bells, solo violin, cello and glockenspiel',
    video: 'alpine',
    uhd: true,
    loop: true,
    key: 62, // D, minor
    scale: [0, 3, 5, 7, 10], // minor pentatonic
    progressions: [[[0, 3, 7, 14], [-4, 0, 3, 9], [3, 7, 10, 14], [-2, 5, 7, 12]]],
    home: [0, 7, 12, 15],
    pad: { synth: 0.018, strings: 0.13 },
    drone: 0.025,
    swing: 0,
    ambience: 3,
    things: [
      { id: 'lake', label: 'The lake', u: 0.5, v: 0.6, r: 14, instrument: 'grand-piano', octave: 0,
        motif: [0, _, 2, _, 4, _, _, 3, _, 2, _, _, 1, _, _, _] },
      { id: 'peak', label: 'The snowy peak', u: 0.66, v: 0.37, r: 14, instrument: 'tubular-bells', octave: -1, gain: 0.6,
        motif: [0, _, _, _, _, _, _, _, 3, _, _, _, _, _, _, _] },
      { id: 'mist', label: 'Mist in the valley', u: 0.4, v: 0.45, r: 10, instrument: 'solo-violin', octave: 0, gain: 0.7,
        motif: [5, _, _, _, 6, _, 5, _, 3, _, _, _, _, _, _, _] },
      { id: 'pines', label: 'The pines', u: 0.1, v: 0.31, r: 16, instrument: 'cello', octave: -1, gain: 0.8,
        motif: [0, _, _, _, _, _, _, _, -1, _, _, _, 0, _, _, _] },
      { id: 'snow', label: 'Snow on the stones', u: 0.1, v: 0.65, r: 14, instrument: 'glock', octave: 1, gain: 0.5,
        motif: [5, _, _, 7, _, _, 6, _, _, _, 4, _, _, _, _, _] },
    ],
    groove: [],
    sounds: [
      { id: 'lake', level: 0.7, at: 'lake', band: [100, 1500], gain: 0.8 },
      { id: 'ice-lapping', level: 0.25, at: 'snow' },
      { id: 'wind-pines', level: 0.4, at: 'pines' },
      { id: 'ravens', level: 0.12, at: 'peak' },
    ],
    loops: { instruments: ['vibes-bowed', 'solo-violin'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'grand-piano', octave: 1, phrases: [[4, 3, 0], [5, 4], [7, 5, 4, 3], [3, 5]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'low', kind: 'ripple', thing: 'lake', instrument: 'grand-piano', fast: 0.3, slow: 3, ratio: 1.5, refractory: 9 },
    ],
    credit: { by: 'Naturescapes VR', title: '8K 360° VR Snowy Mountain Lake Solitude', url: 'https://www.youtube.com/watch?v=l1_N190Zrw8' },
  },
  {
    id: 'autumn',
    title: 'Autumn forest',
    place: 'Massachusetts',
    style: 'Pastoral: oboe, marimba, strumstick, pizzicato cello and clarinet, with a fingerpicked figure',
    video: 'autumn',
    uhd: true,
    loop: true,
    key: 64, // E
    progressions: [[[0, 7, 11, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 2, 7, 11]]],
    home: [0, 7, 12, 16],
    pad: { synth: 0.024 },
    drone: 0.022,
    swing: 0.15,
    ambience: 1.5,
    things: [
      { id: 'leaves', label: 'Fallen leaves', u: 0.52, v: 0.74, r: 16, instrument: 'marimba', octave: -1,
        motif: [0, _, 2, _, 4, _, 2, _, 0, _, _, 2, _, _, _, _] },
      { id: 'canopy', label: 'The golden canopy', u: 0.62, v: 0.15, r: 18, instrument: 'oboe', octave: 0, gain: 0.65,
        motif: [4, _, _, 5, _, _, 4, _, 2, _, _, _, 1, _, _, _] },
      { id: 'arch', label: 'The arching trunk', u: 0.34, v: 0.29, r: 12, instrument: 'strumstick', octave: -1,
        motif: [0, 2, 4, _, 2, 4, 5, _, 4, _, 2, _, _, _, _, _] },
      { id: 'trunk', label: 'The old trunk', u: 0.14, v: 0.38, r: 8, instrument: 'cello-pizz', octave: -1,
        motif: [0, _, 0, _, 2, _, _, _, 1, _, 1, _, 0, _, _, _] },
      { id: 'clearing', label: 'The sunlit clearing', u: 0.82, v: 0.55, r: 14, instrument: 'clarinet', octave: 0, gain: 0.7,
        motif: [2, _, _, _, 4, _, _, _, 5, _, 4, _, 2, _, _, _] },
    ],
    groove: [
      { instrument: 'strumstick', octave: -1, level: 0.28, at: 'arch',
        pattern: [0, _, 2, _, 1, _, 2, _, 0, _, 2, _, 3, _, 2, _] },
    ],
    sounds: [
      { id: 'breeze', level: 0.7, at: 'canopy', band: [2500, 9000], gain: 0.8 },
      { id: 'falling-leaves', level: 0.35, at: 'leaves' },
      { id: 'woodpecker', level: 0.12, at: 'trunk' },
      { id: 'autumn-crickets', level: 0.2 },
      { id: 'chickadees', level: 0, at: 'clearing' },
    ],
    loops: { instruments: ['clarinet', 'oboe'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'folk-harp', octave: 0, phrases: [[4, 2, 0], [5, 4, 2, 4], [7, 5], [2, 4, 5]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'high', kind: 'bird', thing: 'canopy', instrument: 'recorder-stac', fast: 0.08, slow: 2, ratio: 1.8, refractory: 6 },
    ],
    credit: { by: '360 VR Explore', title: '8K 360° VR Autumn Forest', url: 'https://www.youtube.com/watch?v=ygqgcIucAUE' },
  },
  {
    id: 'desert',
    title: 'Desert at dusk',
    place: 'Joshua Tree, California',
    style: 'Western dusk: harmonica, muted trumpet, bowed vibraphone, plucked psaltery and kalimba',
    video: 'desert',
    loop: true,
    key: 62, // D, with a flattened seventh
    progressions: [[[0, 7, 14, 16], [-2, 5, 9, 14], [5, 9, 12, 17], [0, 7, 10, 16]]],
    home: [0, 7, 14, 16],
    pad: { synth: 0.022 },
    drone: 0.03,
    swing: 0.2,
    ambience: 3,
    things: [
      { id: 'yucca', label: 'The yucca', u: 0.44, v: 0.4, r: 10, instrument: 'harmonica', octave: 0, gain: 0.6,
        motif: [2, _, _, 4, _, _, 5, _, 4, _, 2, _, _, _, _, _] },
      { id: 'joshua', label: 'The Joshua tree', u: 0.58, v: 0.41, r: 9, instrument: 'muted-trumpet', octave: -1, gain: 0.6,
        motif: [4, _, _, _, _, _, 5, _, 4, _, _, _, 2, _, _, _] },
      { id: 'glow', label: 'Afterglow on the horizon', u: 0.03, v: 0.48, r: 14, instrument: 'vibes-bowed', octave: 0, gain: 0.8,
        motif: [4, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _] },
      { id: 'rocks', label: 'The boulders', u: 0.84, v: 0.45, r: 12, instrument: 'psaltery-pluck', octave: 0,
        motif: [0, _, 2, _, 4, _, _, _, 2, _, 0, _, _, _, _, _] },
      { id: 'flowers', label: 'Desert flowers', u: 0.62, v: 0.78, r: 14, instrument: 'kalimba', octave: 0,
        motif: [5, _, 4, _, 2, _, 4, _, 5, _, _, _, 7, _, _, _] },
    ],
    groove: [],
    sounds: [
      { id: 'night', level: 0.35, at: 'rocks', band: [3000, 9000], gain: 0.8 },
      { id: 'desert-wind', level: 0.4 },
      { id: 'desert-dusk', level: 0.25, at: 'flowers' },
      { id: 'night-owl', level: 0.12, at: 'joshua' },
      { id: 'coyotes', level: 0 },
    ],
    loops: { instruments: ['vibes-bowed', 'harmonica'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'psaltery-pluck', octave: 1, phrases: [[4, 2], [5, 4, 2], [2, 4, 5], [7, 5, 4]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [],
    credit: { by: 'Tranquil Earth VR', title: 'Twilight Among the Joshua Trees (8K 360°)', url: 'https://www.youtube.com/watch?v=DGIhoA9suP8' },
  },
  {
    id: 'coast',
    title: 'Rocky coast',
    place: 'Baja California',
    style: 'Sunlit swell: folk harp, horn, violas, glockenspiel and kalimba',
    video: 'coast',
    uhd: true,
    loop: true,
    key: 57, // A
    progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 2, 7, 11]]],
    home: [0, 7, 12, 16],
    pad: { synth: 0.026 },
    drone: 0.025,
    swing: 0.1,
    ambience: 2,
    things: [
      { id: 'surf', label: 'The surf', u: 0.44, v: 0.56, r: 14, instrument: 'folk-harp', octave: 1,
        motif: [2, _, 4, _, 5, _, _, _, 4, _, 2, _, 1, _, _, _] },
      { id: 'sun', label: 'The sun', u: 0.42, v: 0.17, r: 10, instrument: 'glock', octave: 1, gain: 0.5,
        motif: [7, _, _, _, _, _, 5, _, _, _, 6, _, _, _, _, _] },
      { id: 'rock-left', label: 'The cliff on the left', u: 0.1, v: 0.42, r: 16, instrument: 'horn', octave: 0, gain: 0.75,
        motif: [0, _, _, _, 2, _, _, _, 4, _, _, _, 2, _, _, _] },
      { id: 'rock-right', label: 'The rocks on the right', u: 0.82, v: 0.45, r: 14, instrument: 'violas', octave: 0, gain: 0.7,
        motif: [4, _, _, _, _, _, _, _, 5, _, _, _, 4, _, _, _] },
      { id: 'foam', label: 'Foam along the shore', u: 0.61, v: 0.545, r: 10, instrument: 'kalimba', octave: 1,
        motif: [0, _, 2, 4, _, 2, _, _, 0, _, 2, 4, _, 5, _, _] },
    ],
    groove: [],
    sounds: [
      { id: 'waves-rocks', level: 1, at: 'surf', band: [80, 1200], gain: 0.8 },
      { id: 'waves', level: 0.25, at: 'foam' },
      { id: 'sea-wind', level: 0.3 },
      { id: 'gulls', level: 0.18, at: 'rock-right' },
      { id: 'sea-lions', level: 0, at: 'rock-left' },
    ],
    loops: { instruments: ['vibes', 'horn'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'fmbell', octave: 1, phrases: [[4, 2], [5, 4, 2], [7, 5, 4, 2], [2, 4, 5]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'low', kind: 'wave', thing: 'surf', instrument: 'folk-harp', texture: 'ocean-drum', fast: 0.4, slow: 4, ratio: 1.25, refractory: 7 },
    ],
    credit: { by: 'Tranquil Earth VR', title: 'Find Your Refuge | Baja Ocean & Coastal Rocks | 8K 360° VR', url: 'https://www.youtube.com/watch?v=R0ZithbJtuI' },
  },
  {
    id: 'garden',
    title: 'Japanese garden',
    place: 'A garden with a koi pond',
    style: 'Zen, in the Japanese yo scale with no thirds: đàn tranh, tubular bells, flute, bowed psaltery and balafon',
    video: 'garden',
    loop: true,
    key: 62, // D
    scale: [0, 2, 5, 7, 9], // yo scale
    progressions: [[[0, 7, 14, 17], [5, 12, 14, 19], [-3, 2, 7, 12], [-5, 0, 2, 7]]],
    home: [0, 7, 14, 17],
    pad: { synth: 0.02 },
    drone: 0.03,
    swing: 0,
    ambience: 2,
    things: [
      { id: 'gate', label: 'The wooden gate', u: 0.44, v: 0.41, r: 9, instrument: 'tubular-bells', octave: -1, gain: 0.6,
        motif: [0, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _] },
      { id: 'pond', label: 'The koi pond', u: 0.8, v: 0.66, r: 16, instrument: 'dan-tranh', octave: 0,
        motif: [4, _, 3, _, 2, _, _, _, 3, 2, 0, _, _, _, _, _] },
      { id: 'bamboo', label: 'The bamboo fence', u: 0.19, v: 0.4, r: 14, instrument: 'flute', octave: 0, gain: 0.7,
        motif: [2, _, _, _, _, 3, 4, _, _, _, 3, _, _, _, _, _] },
      { id: 'maples', label: 'Maple leaves above', u: 0.6, v: 0.12, r: 20, instrument: 'psaltery-bowed', octave: 0, gain: 0.7,
        motif: [4, _, _, _, _, _, _, _, 5, _, _, _, _, _, _, _] },
      { id: 'stones', label: 'The stepping stones', u: 0.41, v: 0.56, r: 8, instrument: 'balafon', octave: -1,
        motif: [0, _, _, 2, _, _, 4, _, _, _, 2, _, _, _, _, _] },
    ],
    groove: [],
    sounds: [
      { id: 'stream', level: 0.45, at: 'pond', band: [200, 2000], gain: 0.8 },
      { id: 'stream-trickle', level: 0.2, at: 'stones' },
      { id: 'leaves-breeze', level: 0.3 },
      { id: 'bamboo', level: 0.2, at: 'bamboo' },
      { id: 'japan-birds', level: 0.25, at: 'maples' },
      { id: 'cicadas', level: 0 },
    ],
    loops: { instruments: ['psaltery-bowed', 'vibes-bowed'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
    fragments: { instrument: 'dan-tranh', octave: 0, phrases: [[4, 3, 2], [2, 0], [3, 4, 5], [5, 4, 2, 0]], periods: [33.1, 41.7, 37.3, 47.9] },
    events: [
      { band: 'high', kind: 'bird', thing: 'bamboo', instrument: 'flute', fast: 0.08, slow: 2, ratio: 1.8, refractory: 6 },
    ],
    credit: { by: 'White Noise Sleep Sounds by TMSOFT', title: 'Soothing Japanese Garden in 360 VR', url: 'https://www.youtube.com/watch?v=5uzrt2R1_HY' },
  },
];
