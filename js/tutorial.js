// The first minute: learning by doing.
//
// The arrive part of a session used to be half a minute in which nothing answered. On a
// listener's first visit it now teaches the two things worth knowing, each by doing it once:
//
//   look      "Press and drag to look around"                done by turning 30°
//   point     the first thing wakes with a breathing light;
//             "Rest the pointer on the light"                done when it sings
//   heard     "It heard you."                                a few seconds to take in
//   release   "Move away and it drifts back. There is
//             nothing you have to do."                       done when it has been let go
//   play      "You can also press and hold it, to play it."  done by a first note
//
// Every step also ends by itself after a while, so nobody is ever held up, and the whole thing
// can be skipped. A guided session only says that the view moves by itself.
//
// This file decides the step and the words; the page shows them and wakes the first thing.

export const TUTORIAL = {
  arrive: 6, // seconds of arrive in a session that teaches (the first thing wakes when 'look' is done)
  turn: 30, // degrees of turning that show the listener has found how to look around
  look: 14, // seconds after which each step gives up waiting…
  point: 22,
  heard: 4, // …or simply lasts
  release: 9,
  let: 2, // seconds after the thing was let go, or a first note played, before moving on
  play: 9,
  drift: 10,
};

const WORDS = {
  look: {
    mouse: ['Press and drag to look around', 'The place is all around you.'],
    touch: ['Move the phone around you, or swipe', 'The place is all around you.'],
    vr: ['Look around', 'The place is all around you.'],
  },
  point: {
    mouse: ['Rest the pointer on the light', 'Something there is listening.'],
    touch: ['Turn until the light is in the middle', 'Something there is listening.'],
    vr: ['Look at the light', 'Something there is listening.'],
  },
  heard: {
    mouse: ['It heard you.', 'It sings while you stay with it.'],
  },
  release: {
    mouse: ['Move away and it drifts back', 'There is nothing you have to do.'],
    touch: ['Turn away and it drifts back', 'There is nothing you have to do.'],
    vr: ['Look away and it drifts back', 'There is nothing you have to do.'],
  },
  play: {
    mouse: ['You can also press and hold it, to play it', 'Higher up is a higher note.'],
    touch: ['You can also press and hold it, to play it', 'Higher up is a higher note.'],
  },
  // With "Touch things" switched on (js/feel.js), a press touches instead of playing notes.
  feel: {
    mouse: ['You can also press and hold it, and stroke it', 'Its own sound, close to your ear.'],
    touch: ['You can also press and hold it, and stroke it', 'Its own sound, close to your ear.'],
  },
  drift: {
    mouse: ['The view moves slowly by itself', 'Drag to look around yourself, or simply rest.'],
    touch: ['The view moves slowly by itself', 'Swipe to look around yourself, or simply rest.'],
  },
};

export class Tutorial {
  // input: 'mouse', 'touch' or 'vr'. guided: the session starts with the guide moving the view.
  // play: whether a press plays a thing at this level. feel: a press touches it instead.
  constructor({ input = 'mouse', guided = false, play = true, feel = false } = {}) {
    this.input = input;
    this.feel = feel;
    this.play = (play || feel) && input !== 'vr';
    this.step = guided ? 'drift' : 'look';
    this.since = 0; // when the current step began
    this.mark = null; // when the step's own condition was first met
    this.awake = false; // has the first thing woken?
    this.seen = [this.step];
  }

  #go(step, t) {
    this.step = step;
    this.since = t;
    this.mark = null;
    if (step !== 'done') this.seen.push(step);
    return step;
  }

  // Call every frame. `turned`: degrees the view has turned so far; `first`: the first thing;
  // `played`: notes the listener has played. Returns the step.
  update({ t, turned, first, played }) {
    const T = TUTORIAL;
    const waited = t - this.since;
    this.awake = first.state !== 'asleep';
    switch (this.step) {
      case 'look':
        if (turned >= T.turn || waited >= T.look) this.#go('point', t);
        break;
      case 'point':
        if (first.state === 'singing') this.#go('heard', t);
        else if (waited >= T.point) this.#go('done', t);
        break;
      case 'heard':
        if (waited >= T.heard) this.#go('release', t);
        break;
      case 'release':
        if (first.state !== 'singing' && this.mark == null) this.mark = t;
        if ((this.mark != null && t - this.mark >= T.let) || waited >= T.release) this.#go(this.play ? 'play' : 'done', t);
        break;
      case 'play':
        if (played > 0 && this.mark == null) this.mark = t;
        if ((this.mark != null && t - this.mark >= T.let) || waited >= T.play) this.#go('done', t);
        break;
      case 'drift':
        if (waited >= T.drift) this.#go('done', t);
        break;
      default:
    }
    return this.step;
  }

  skip() {
    this.step = 'done';
  }

  get done() {
    return this.step === 'done';
  }

  // True while the first thing's light should stand out.
  get beacon() {
    return this.step === 'point';
  }

  // The words to show now, { text, sub }, or null for none.
  caption() {
    if (this.step === 'done') return null;
    if (this.step === 'point' && !this.awake) return null; // the light is not there yet
    const words = WORDS[this.step === 'play' && this.feel ? 'feel' : this.step];
    const [text, sub] = words[this.input] || words.mouse;
    return { text, sub };
  }
}
