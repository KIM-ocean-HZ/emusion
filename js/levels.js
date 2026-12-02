// Stress levels: how much the experience asks of the listener, chosen at the start ("How do you
// feel right now?"). Three dimensions change together; the video does not (yet).
//
//   music        tempo (and how far it slows across the session), how often chords change and
//                how rich they are, how dense the melodies are, whether a pulse plays, and how
//                loud the music is against the nature sound
//   effects      how the music answers moments in the video, and how often things call
//   interaction  how many things wake and how soon, how long a gaze takes to make one sing,
//                how many may sing at once, whether glances are answered, the visible glow, and
//                whether the view starts out guided (drifting slowly from thing to thing)
//
// Following the iso principle used in music therapy, the most stressed setting starts closest to
// stillness and asks nothing; the calmest setting offers the most to explore. This is a design
// rationale, not a claim about effects.

export const LEVELS = {
  high: {
    id: 'high',
    label: 'Very stressed',
    hint: 'Almost nothing to do: slow, simple music under the place\'s sounds.',
    music: {
      bpm: [46, 40], // start and end tempo; two bars are one breath
      chordEvery: 2, // phrases per chord
      simpleChords: true, // open fifths and suspensions instead of sevenths and ninths
      ladder: false, // Dawn's harmony does not brighten with the sky
      melody: 0.45, // share of each motif's notes that are played
      groove: 0,
      loops: 3, // Eno-style background loops
      fragments: false,
      level: 0.7, // music against nature sound
      nature: 1.15,
    },
    effects: { answers: 'soft', glints: 0.4 },
    interaction: { things: 2, arrive: 45, gap: 24, dwell: 1.5, maxSinging: 1, notice: false, glow: false, guide: true },
  },
  medium: {
    id: 'medium',
    label: 'A bit tense',
    hint: 'A gentle balance of music, nature and things that answer your gaze.',
    music: { bpm: [48, 44], chordEvery: 1, simpleChords: false, ladder: true, melody: 0.8, groove: 0.6, loops: 4, fragments: true, level: 0.9, nature: 1 },
    effects: { answers: 'gentle', glints: 0.8 },
    interaction: { things: 4, arrive: 30, gap: 16, dwell: 0.9, maxSinging: 2, notice: true, glow: true, guide: false },
  },
  low: {
    id: 'low',
    label: 'Fairly calm, curious',
    hint: 'More to explore: everything wakes, answers quickly and joins in.',
    music: { bpm: [52, 48], chordEvery: 1, simpleChords: false, ladder: true, melody: 1, groove: 1, loops: 5, fragments: true, level: 1, nature: 0.9 },
    effects: { answers: 'full', glints: 1 },
    interaction: { things: 5, arrive: 20, gap: 11, dwell: 0.6, maxSinging: 3, notice: true, glow: true, guide: false },
  },
};

export const DEFAULT_LEVEL = 'medium';

// The chord as the level wants it: simple levels keep root, fifth and octave plus one colour tone
// that is a second or a fourth (a suspension), never a third rubbing against a seventh.
export function simplifyChord(chord) {
  const sorted = [...chord].sort((a, b) => a - b);
  const root = sorted[0];
  const keep = [root, root + 7, root + 12];
  const colour = sorted.find((s) => [2, 5, 14, 17].includes(((s - root) % 24 + 24) % 24));
  if (colour != null) keep.push(colour);
  return keep;
}

// Tempo at session time t (seconds) for a session of `total` seconds: eases from start to end.
export function tempoAt(level, t, total) {
  const [a, b] = level.music.bpm;
  const x = Math.max(0, Math.min(1, t / Math.max(1, total)));
  const eased = x * x * (3 - 2 * x);
  return a + (b - a) * eased;
}
