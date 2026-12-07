// Touching a thing: telling a press that plays from a press that drags the view, and choosing
// the note under the pointer.
//
// Pressing and dragging turns the view, as before. A press on something touchable that stays put
// for a moment becomes a touch instead: the view holds still and moving the pointer plays (or, in
// the ASMR experiment, strokes). A quick press and release is a tap.

export const HOLD = {
  delay: 0.3, // seconds a press must stay put to become a touch
  slop: 6, // pixels it may wander meanwhile
  steps: 3, // steps of the scale from a thing's centre to its edge
  reach: 4, // steps from the middle of its range at most
};

const LOW = -2; // the lowest and highest degrees the instruments are written for (as in theory.js)
const HIGH = 9;

export class HoldGesture {
  constructor({ delay = HOLD.delay, slop = HOLD.slop } = {}) {
    this.delay = delay;
    this.slop = slop;
    this.state = 'idle'; // idle → waiting → holding, or → dragging
    this.origin = null; // where the press began
    this.downAt = 0;
  }

  // A press at (x, y) at time t (seconds). `touchable`: is there something to touch under it?
  // Returns 'drag' (turn the view from here) or 'wait' (not decided yet).
  down(x, y, t, touchable) {
    this.origin = { x, y };
    this.downAt = t;
    this.state = touchable ? 'waiting' : 'dragging';
    return touchable ? 'wait' : 'drag';
  }

  // Returns 'drag' when an undecided press turns out to be a drag (the caller starts dragging
  // from `origin`, so no movement is lost), 'stroke' for movement during a touch, or null.
  move(x, y) {
    if (this.state === 'holding') return 'stroke';
    if (this.state !== 'waiting') return null;
    if (Math.hypot(x - this.origin.x, y - this.origin.y) <= this.slop) return null;
    this.state = 'dragging';
    return 'drag';
  }

  // Call every frame. Returns 'hold' at the moment an undecided press becomes a touch.
  tick(t) {
    if (this.state !== 'waiting' || t - this.downAt < this.delay) return null;
    this.state = 'holding';
    return 'hold';
  }

  // The release: 'tap' (a short press on a thing), 'release' (the end of a touch), 'drop' (the
  // end of a drag) or null.
  up() {
    const was = this.state;
    this.state = 'idle';
    return { waiting: 'tap', holding: 'release', dragging: 'drop' }[was] || null;
  }
}

// The scale degree under a pointer `dy` degrees above (positive) or below the centre of a thing:
// the middle of its motif's range at the centre, one step for every third of its radius.
export function degreeAt(def, dy) {
  const notes = def.motif.filter((d) => d != null);
  const middle = Math.round((Math.min(...notes) + Math.max(...notes)) / 2);
  const offset = Math.max(-HOLD.reach, Math.min(HOLD.reach, Math.round(dy / (def.r / HOLD.steps))));
  return Math.max(LOW, Math.min(HIGH, middle + offset));
}
