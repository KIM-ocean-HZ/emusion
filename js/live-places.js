// The live scene's score: six places seen through live cameras, standing around the viewer by
// longitude (see ringLayout in world.js), and the music they share.
//
// The music shares one world clock (see clockGrid in theory.js): the tempo stays at 48 bpm, so a
// two-bar phrase is one 10-second breath, numbered from 1 January 1970, and the chord changes every
// `chordEvery` breaths, whatever stress level was chosen, so everyone listening hears the same chord
// at the same moment (the calmest-to-most-stressed levels only voice it more or less simply).
//
// Each place says:
//   youtube   the live stream's video ID. Live IDs change when a channel restarts a stream:
//             run `node tools/live-check.mjs` before a session and replace any that have ended
//   lat, lon  where the camera is (for the sun and the weather); tz its IANA time zone;
//             elevation in metres, so the temperature is the camera's, not its surroundings'
//             (Open-Meteo's terrain model put the fjord camera, which is at the water, at 616 m)
//   volume    0–100: the stream's own sound at full attention (YouTube player volume), chosen
//             from measured levels on 2 December 2026 so that the places are roughly even
//   day       instrument (and octave, gain) while the sun is up; also at dawn and dusk, softer
//   night     instrument (and octave, gain) while it is dark; the motif thins to its downbeats
//   motif     two bars of eighth notes: pentatonic degrees (0 = tonic), null = rest
//   credit    who runs the camera, the stream's title and its address
//
// Cameras chosen on 2 December 2026: each was live, allowed embedding, had its own natural sound
// (or none) and no added music, and showed no identifiable people, and a frame from the live edge
// matched the local time. Left out: streams with added music (the Homosassa manatee cam, a Lake
// Kawaguchiko Fuji cam) and Brooks Falls, which in winter shows recorded highlights (marked
// HIGHLIGHT) while still called live. Any channel may do that when its camera is down: check the
// frames with `node tools/live-check.mjs --frames sheet.png` before a session.

const _ = null;

export const LIVE = {
  id: 'live',
  title: 'Live: the world right now',
  key: 62, // D
  // Dadd9, Gmaj7, Bm7, Asus4, two breaths (20 s) each; which one is playing is set by the world clock.
  progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 0, 2, 7]]],
  chordNames: ['D add 9', 'G major 7', 'B minor 7', 'A sus 4'],
  chordEvery: 2,
  home: [0, 7, 12, 16],
  pad: { synth: 0.026 },
  drone: 0.024,
  swing: 0,
  // How many places wake (nearest to where you face first) at each stress level; the rest still
  // show, and their own sound still follows your gaze, but they do not sing.
  wake: { high: 3, medium: 6, low: 6 },
  // A slow pulse from all around, for the calmer levels: two plucked notes a breath.
  groove: [
    { instrument: 'cello-pizz', octave: -1, level: 0.2, pattern: [0, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _] },
  ],
  // Eno-style background loops: held notes on their own periods, from places around you.
  loops: { instruments: ['tubular-bells', 'fmbell'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [21.1, 24.7, 27.3, 31.9, 33.7] },
  // Rain and snow at a place answer from its window (the instrument is chosen per drop).
  events: [{ kind: 'ripple', instrument: 'psaltery-pluck' }],
  rain: 'psaltery-pluck',
  snow: 'glock',
  places: [
    {
      id: 'fjord',
      title: 'Hjørundfjorden',
      country: 'Norway',
      what: 'A fjord below the Sunnmøre Alps',
      youtube: 'NKaFizWO6w0',
      lat: 62.19, lon: 6.35, tz: 'Europe/Oslo', elevation: 5,
      volume: 100,
      day: { instrument: 'harp', octave: 0 },
      night: { instrument: 'horn', octave: -1, gain: 0.6 },
      motif: [4, _, _, _, 2, _, _, _, 0, _, 1, _, _, _, _, _],
      credit: { by: 'Live Norway', title: 'Hjørundfjorden Live', url: 'https://www.youtube.com/watch?v=NKaFizWO6w0' },
    },
    {
      id: 'namib',
      title: 'Namib Desert',
      country: 'Namibia',
      what: 'A waterhole on the desert plain',
      youtube: 'ydYDqZQpim8',
      lat: -24.13, lon: 15.87, tz: 'Africa/Windhoek', elevation: 1099,
      volume: 100,
      day: { instrument: 'marimba', octave: 0 },
      night: { instrument: 'flute', octave: 0, gain: 0.6 },
      motif: [0, _, 2, _, 4, _, _, _, 2, _, _, _, 0, _, _, _],
      credit: { by: 'NamibiaCam, Gondwana Collection Namibia', title: 'Namibia: Live stream in the Namib Desert', url: 'https://www.youtube.com/watch?v=ydYDqZQpim8' },
    },
    {
      id: 'mamaon',
      title: 'Mount Mamaon',
      country: 'Philippines',
      what: 'A Philippine eagle nest, 40 m up a rainforest tree',
      youtube: 'm20bKZNdi98',
      lat: 7.4, lon: 125.2, tz: 'Asia/Manila', elevation: 620,
      volume: 100,
      day: { instrument: 'vibes', octave: 0, gain: 0.85 },
      night: { instrument: 'clarinet', octave: -1, gain: 0.7 },
      motif: [5, _, 7, _, _, _, 6, _, 5, _, _, _, _, _, _, _],
      credit: { by: 'explore.org with the Philippine Eagle Foundation and Raptor Resource Project', title: 'LIVE Philippine Eagle - Wild Nest', url: 'https://www.youtube.com/watch?v=m20bKZNdi98' },
    },
    {
      id: 'taiaroa',
      title: 'Taiaroa Head',
      country: 'New Zealand',
      what: 'A royal albatross nest on the headland',
      youtube: 'Mm_zVDDUeNA',
      lat: -45.77, lon: 170.73, tz: 'Pacific/Auckland', elevation: 60,
      volume: 8, // the stream is loud (wind on the microphone)
      day: { instrument: 'folk-harp', octave: 0 },
      night: { instrument: 'cello', octave: -1, gain: 0.8 },
      motif: [2, _, _, 4, _, _, 5, _, 4, _, _, _, 2, _, _, _],
      credit: { by: 'Cornell Lab Bird Cams and NZ Department of Conservation', title: 'Northern Royal Albatross Cam (#RoyalCam)', url: 'https://www.youtube.com/watch?v=Mm_zVDDUeNA' },
    },
    {
      id: 'decorah',
      title: 'Decorah',
      country: 'Iowa, USA',
      what: 'A bald eagle nest high in a cottonwood',
      youtube: 'GGIE1E-kaMQ',
      lat: 43.3, lon: -91.79, tz: 'America/Chicago', elevation: 270,
      volume: 100,
      day: { instrument: 'piano', octave: 0 },
      night: { instrument: 'psaltery-bowed', octave: 0, gain: 0.6 },
      motif: [0, 1, 2, _, 4, _, 2, _, 1, _, 0, _, _, _, _, _],
      credit: { by: 'explore.org with the Raptor Resource Project', title: 'Decorah Eagles - North Nest', url: 'https://www.youtube.com/watch?v=GGIE1E-kaMQ' },
    },
    {
      id: 'tova',
      title: 'Isla Tova',
      country: 'Argentina',
      what: 'A Magellanic penguin colony in Patagonia',
      youtube: 'mrJ4JF2MovU',
      lat: -45.1, lon: -66.0, tz: 'America/Argentina/Catamarca', elevation: 10,
      volume: 100,
      day: { instrument: 'kalimba', octave: 0 },
      night: { instrument: 'vibes-bowed', octave: 0, gain: 0.7 },
      motif: [4, _, 4, _, 5, _, _, _, 7, _, 5, _, _, _, _, _],
      credit: { by: 'explore.org (Explore Penguin & Puffin Cams)', title: 'LIVE Magellanic Penguin Colony - Isla Tova - Patagonia Azul Provincial Park', url: 'https://www.youtube.com/watch?v=mrJ4JF2MovU' },
    },
  ],
};

// Spare cameras, checked on 2 December 2026 (live, embeddable, natural sound, no music), to swap in
// when one of the six has ended. Swapping means copying its fields into a place above.
export const SPARE_CAMERAS = [
  { title: 'Tembe Elephant Park, South Africa', youtube: '0P_LBKqVbfs', lat: -27.05, lon: 32.42, tz: 'Africa/Johannesburg', by: 'explore.org and Africam' },
  { title: 'Mpala watering hole, Kenya', youtube: 'oORXfTviuCs', lat: 0.29, lon: 36.9, tz: 'Africa/Nairobi', by: 'explore.org' },
  { title: 'Castlepoint Lighthouse, New Zealand', youtube: 't0nYqriNf-w', lat: -40.9, lon: 176.22, tz: 'Pacific/Auckland', by: 'Castlepoint Lighthouse' },
  { title: 'Humpback whale sanctuary, Maui, Hawaii', youtube: 'QzQ-7eiMw1w', lat: 20.8, lon: -156.5, tz: 'Pacific/Honolulu', by: 'afarTV' },
  { title: 'Brooks Falls, Alaska (solar powered: recorded highlights in winter)', youtube: 'J7ZrIDvqlic', lat: 58.55, lon: -155.78, tz: 'America/Anchorage', by: 'explore.org' },
  { title: 'International Wolf Center, Minnesota, USA (no sound)', youtube: '5e4lsEe4Vew', lat: 47.9, lon: -91.86, tz: 'America/Chicago', by: 'explore.org' },
  { title: 'Mount Fuji from Fumotoppara, Japan (no sound)', youtube: 'cvrTVNfsgCM', lat: 35.4, lon: 138.55, tz: 'Asia/Tokyo', by: 'Fumotoppara' },
  { title: 'Fagradalsfjall from Þorbjörn, Iceland (no sound)', youtube: '8VjPqa2go6o', lat: 63.87, lon: -22.43, tz: 'Atlantic/Reykjavik', by: 'Fridriksson' },
];
