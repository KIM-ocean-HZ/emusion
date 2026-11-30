// The four scenes, each written as a score for its place, each with its own instruments and style.
//
// A scene's score says:
//   key           MIDI note of the melodies' tonic (melodies use its major pentatonic)
//   progressions  chords for the bed, one per 10-second breath, as semitones from the tonic.
//                 A scene with a `ladder` has several, from darkest to brightest, chosen by the video.
//   home          the chord the music comes home to while the session settles
//   pad           'synth' (padLevel sets its level) or 'strings' (a sampled string section)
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
//   listen        bands of the video's own sound that come from a visible thing: always placed at
//                 its direction (base level), and brought forward when you look at it (gain at
//                 full attention). The rest of the recording surrounds the listener unplaced.
//   events        moments found in the video's own sound and what answers them:
//                   band 'low' (200–1200 Hz: waves, water) or 'high' (2.5–7 kHz: birds)
//                   kind 'wave' (a glissando), 'bird' (a short answer) or 'ripple'
//                   thing: where the answer comes from; instrument (and texture) play it;
//                   the rest tune the detector
//   ladder        (Dawn) how the warmth of one part of the picture chooses the progression
//
// Instruments: VSCO 2 Community Edition and the Versilian Community Sample Library (both CC0).
// Positions were read off a frame of each clip on 30 November 2026.

const _ = null;

export const SCENES = [
  {
    id: 'beach',
    title: 'Tropical beach',
    place: 'Seychelles',
    style: 'Island lullaby: plucked strings, kalimba, marimba and ocarina over a lilting shaker',
    video: 'beach',
    loop: true,
    key: 62, // D
    progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 0, 2, 7]]],
    home: [0, 7, 12, 16],
    pad: 'synth',
    padLevel: 0.02,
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
    listen: [
      { thing: 'sea', band: [80, 1500], base: 0.4, gain: 1.6 },
      { thing: 'palms-left', band: [2500, 9000], base: 0.35, gain: 1 },
      { thing: 'palms-right', band: [2500, 9000], base: 0.35, gain: 1 },
    ],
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
    pad: 'strings',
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
    listen: [
      { thing: 'water', band: [150, 1600], base: 0.6, gain: 2 },
      { thing: 'branches', band: [2000, 8000], base: 0.3, gain: 1.2 },
    ],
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
    loop: true,
    key: 65, // F
    progressions: [[[0, 7, 11, 16], [-3, 4, 7, 12], [5, 9, 11, 16], [-5, 0, 2, 7]]],
    home: [0, 7, 11, 16],
    pad: 'synth',
    padLevel: 0.02,
    drone: 0.035,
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
    listen: [
      { thing: 'valley', band: [200, 2000], base: 0.4, gain: 0.9 },
      { thing: 'canopy', band: [2500, 8000], base: 0.5, gain: 1.6 },
      { thing: 'path', band: [800, 4000], base: 0.3, gain: 0.8 },
    ],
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
    pad: 'synth',
    padLevel: 0.014,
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
    listen: [
      { thing: 'stream', band: [250, 2000], base: 0.6, gain: 1.6 },
      { thing: 'branches', band: [2500, 8000], base: 0.3, gain: 1.3 },
      { thing: 'pines', band: [100, 700], base: 0.3, gain: 0.8 },
    ],
    events: [
      { band: 'high', kind: 'bird', thing: 'branches', instrument: 'psaltery-pluck', fast: 0.08, slow: 2, ratio: 1.8, refractory: 6 },
    ],
    credit: { by: 'Nature Sounds Therapy', title: 'Winter Forest Stream • 360° VR Birdsong & Water', url: 'https://www.youtube.com/watch?v=SvWqY-m9lY4' },
  },
];
