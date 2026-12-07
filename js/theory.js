// Musical material shared by every scene: the clock, the scale, chords and motif variations.
//
// One clock for everything: 48 beats per minute, so a two-bar phrase lasts 10 seconds, one slow
// breath (about six a minute). A phrase has 16 steps of an eighth note (0.625 s).

export const BPM = 48;
export const BEAT = 60 / BPM; // 1.25 s
export const STEP = BEAT / 2; // an eighth note, 0.625 s
export const PHRASE_STEPS = 16;
export const PHRASE = STEP * PHRASE_STEPS; // 10 s
export const INHALE = 4; // the bed swells for 4 s of each phrase and falls for the other 6

// Melodies use the major pentatonic of the scene's key: no semitones, so no clashes.
export const PENTA = [0, 2, 4, 7, 9];

export const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// MIDI note for a pentatonic degree (0 = the root; 5 = the root an octave up; -1 = a sixth below).
// A scene may use another five-note scale (for example the Japanese yo scale, 0 2 5 7 9).
export function pentaMidi(root, degree, scale = PENTA) {
  const octave = Math.floor(degree / 5);
  const index = ((degree % 5) + 5) % 5;
  return root + 12 * octave + scale[index];
}

// The chord for phrase number n of a progression (chords repeat).
export function chordAt(progression, n) {
  return progression[((n % progression.length) + progression.length) % progression.length];
}

// Nearest MIDI note whose pitch class is in the chord (chord tones given as semitones from root).
export function snapToChord(midi, root, chord) {
  const classes = chord.map((s) => (((root + s) % 12) + 12) % 12);
  let best = midi;
  let bestDistance = Infinity;
  for (let candidate = midi - 6; candidate <= midi + 6; candidate++) {
    if (!classes.includes(((candidate % 12) + 12) % 12)) continue;
    const distance = Math.abs(candidate - midi);
    if (distance < bestDistance || (distance === bestDistance && candidate < best)) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

// Makes a melody note sit well on the current chord: strong steps land on a chord tone; any
// other note a semitone away from a chord tone moves onto it. Everything else is left alone.
export function fitToChord(midi, root, chord, strong) {
  if (strong) return snapToChord(midi, root, chord);
  const pcs = chord.map((s) => (((root + s) % 12) + 12) % 12);
  const pc = ((midi % 12) + 12) % 12;
  const rubs = pcs.some((c) => {
    const d = Math.abs(c - pc);
    return d === 1 || d === 11;
  });
  return rubs ? snapToChord(midi, root, chord) : midi;
}

// A small seeded random generator, so a session can be replayed.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOW = -2;
const HIGH = 9;
const clamp = (d) => Math.max(LOW, Math.min(HIGH, d));

// Variation k of a motif (16 steps of pentatonic degrees or null for rests).
//   0  the motif itself
//   1  sequence: the second bar moves up a step or two
//   2  ornament: some rests between distant notes get a passing note
//   3  answer: the second bar mirrors the first note
//   4+ one of the above, chosen by `rand`
export function vary(motif, k, rand = Math.random) {
  if (k <= 0) return motif.slice();
  const kind = k <= 3 ? k : 1 + Math.floor(rand() * 3);
  let out = motif.slice();
  if (kind === 1) {
    const shift = rand() < 0.5 ? 1 : 2;
    out = out.map((d, i) => (d == null || i < 8 ? d : d + shift));
  } else if (kind === 2) {
    for (let i = 1; i < out.length - 1; i++) {
      if (out[i] != null || out[i - 1] == null || rand() >= 0.6) continue;
      const next = out.slice(i + 1).find((x) => x != null);
      if (next != null && Math.abs(next - out[i - 1]) >= 2) out[i] = out[i - 1] + Math.sign(next - out[i - 1]);
    }
  } else {
    const pivot = out.find((x) => x != null) ?? 0;
    out = out.map((d, i) => (d == null || i < 8 ? d : 2 * pivot - d));
  }
  return out.map((d) => (d == null ? null : clamp(d)));
}

// A motif's rhythm carrying other pitches, in turn: how a thing takes up the notes the listener
// has just played on it. With nothing given it is the motif itself.
export function withPitches(motif, pitches) {
  if (!pitches.length) return motif.slice();
  let k = 0;
  return motif.map((d) => (d == null ? null : clamp(pitches[k++ % pitches.length])));
}

// A quieter memory of a motif: only some notes on the beat survive.
export function sparse(motif, rand = Math.random) {
  return motif.map((d, i) => (d != null && i % 2 === 0 && rand() < 0.6 ? d : null));
}

// A lower line under a motif for a thing that has been sung to for a while: on-beat notes only,
// two pentatonic steps down (a third or a fourth below).
export function harmonyLine(motif) {
  return motif.map((d, i) => (d != null && i % 2 === 0 ? d - 2 : null));
}

// Lines the music up with the world clock, so that everyone listening hears the same chord at the
// same moment wherever they are: shared phrase k starts at k × PHRASE seconds after 1 January 1970
// (UTC). It needs the fixed tempo of BPM.
//   wall      seconds since the epoch, read at the same moment as `audioNow`
//   audioNow  the audio clock at that moment
//   earliest  the earliest audio time the music may start
// Returns the shared number of the phrase under way at `audioNow` (phraseBase), the audio time it
// began (origin), and the first sixteenth step after its start that is not before `earliest`.
export function clockGrid(wall, audioNow, earliest, sixteenth = STEP / 2) {
  const phraseBase = Math.floor(wall / PHRASE);
  const origin = audioNow - (wall - phraseBase * PHRASE);
  const firstStep = Math.max(0, Math.ceil((earliest - origin) / sixteenth - 1e-9));
  return { phraseBase, origin, firstStep, firstTime: origin + firstStep * sixteenth };
}

// The first grid time at or after `now` for a grid starting at `origin` with spacing `step`.
export function nextGridTime(now, origin, step) {
  if (now <= origin) return origin;
  const n = Math.ceil((now - origin) / step - 1e-9);
  return origin + n * step;
}
