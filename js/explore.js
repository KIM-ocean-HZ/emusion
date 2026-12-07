// How the view moves on a screen. (In a headset none of this runs: the head turns the view.)
//
//   The guide       drifts slowly round the place on its own, always the same way, and lingers
//                   on each thing that has woken until it has sung for a while. Any hand on the
//                   controls takes over at once; when the hands rest, the guide comes back gently.
//                   It is on from the start for the most stressed level.
//
//   Hand controls   all smoothed, so the picture glides and never jumps:
//     drag              look around, with a short glide after letting go
//     edge glide        rest the pointer near the left or right edge to turn that way, slowly;
//                       the middle of the screen is still, so the pointer can go anywhere
//     two-finger swipe  (trackpad) or the wheel
//     arrow keys, WASD  turn and tilt. A 360° video is filmed from one spot, so there is nowhere
//                       to walk to: the keys only turn the view.
//
//   Touching        a press on something touchable that stays put for a moment is a touch, not a
//                   drag (see touch.js): the view holds still and the page is told ('hold', then
//                   'stroke' as the pointer moves, 'release'; 'tap' for a short press).
//
// Yaw and pitch are in radians, as three.js uses them: yaw grows to the left, pitch upwards.

import { smoothstep } from './geometry.js';
import { HoldGesture } from './touch.js';

const DEG = Math.PI / 180;

export const GUIDE = {
  cruise: 3.2, // degrees per second between things
  approach: 35, // degrees before a thing where the guide starts looking up or down towards it
  brake: 0.35, // degrees per second per second: how gently it slows down on arriving
  arrive: 1.5, // degrees: close enough to stay
  sway: 2, // degrees of slow sway while lingering, so the picture never freezes
  swayPeriod: 23, // seconds
  linger: 14, // seconds of singing before moving on
  maxLinger: 30, // seconds at one thing at most (if it cannot sing yet)
  again: 90, // seconds before the same thing is visited again
  pitchMax: 60, // degrees above or below the horizon the guide looks at most
  smooth: 1.4, // seconds: how gently the guide speeds up and slows down
  resume: 9, // seconds of resting hands before the guide comes back
};

export const HANDS = {
  drag: 0.0018, // radians per pixel dragged
  dragSmooth: 0.07, // seconds
  inertia: 0.35, // seconds for the glide after a drag to fade
  maxInertia: 0.5, // radians per second (so a flick adds at most about 10°)
  edge: 0.62, // edge glide starts this far from the centre (fraction of half the width)
  edgeSpeed: 22, // degrees per second at the very edge
  edgeSmooth: 0.35, // seconds
  footer: 90, // pixels at the bottom (where the buttons are) that never glide
  wheel: 0.0016, // radians per pixel scrolled
  keySpeed: 34, // degrees per second turning
  keyTilt: 22, // degrees per second tilting
  keySmooth: 0.25, // seconds
  pitchMax: 80, // degrees
};

// Direction (unit vector) → yaw and pitch.
export function yawPitchOf(dir) {
  return { yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(Math.max(-1, Math.min(1, dir.y))) };
}

// An angle brought into (-π, π].
export function wrap(a) {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
}

// Edge glide, in degrees per second, for a pointer at nx (-1 at the left edge, 1 at the right):
// nothing in the middle, then rising with the square of the way into the edge band. Positive
// means turning right.
export function edgeSpeed(nx, edge = HANDS.edge, max = HANDS.edgeSpeed) {
  const a = Math.abs(nx);
  if (!(a > edge)) return 0;
  const k = Math.min(1, (a - edge) / (1 - edge));
  return Math.sign(nx) * max * k * k;
}

const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
const BEHIND = 15; // degrees: a thing this little behind the view is not a whole turn away
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// The guide. step() returns how far to turn this frame. `things` are the session's things (with
// dir, state, wakeAt and id); `active` is false while the hands have the view.
export class Guide {
  constructor(things, options = {}) {
    this.o = { ...GUIDE, ...options };
    this.things = things;
    this.sign = 0; // +1 turns left, -1 right; chosen by opening() or on the first step
    this.stop = null; // the thing being lingered on
    this.since = 0;
    this.singing = 0;
    this.left = new Map(); // thing id → session time the guide last left it
    this.v = { yaw: 0, pitch: 0 };
    this.mode = 'travel';
  }

  // Where a guided session should begin: far enough before the first thing to wake that the
  // slow drift reaches it just as it wakes, so the opening is a tour of the place. Of the two
  // ways round, the one starting nearer the front of the video. Returns the yaw.
  opening() {
    const first = this.#byWaking()[0];
    if (!first) { this.sign = -1; return 0; }
    const fy = yawPitchOf(first.dir).yaw;
    const d = Math.min(300, 0.75 * this.o.cruise * Math.max(0, first.wakeAt ?? 0)) * DEG;
    const fromRight = wrap(fy - d); // turning left (+1) from here reaches it
    const fromLeft = wrap(fy + d); // turning right (-1)
    if (Math.abs(fromRight) <= Math.abs(fromLeft)) { this.sign = 1; return fromRight; }
    this.sign = -1;
    return fromLeft;
  }

  #byWaking() {
    return [...this.things].sort((a, b) => (a.wakeAt ?? 0) - (b.wakeAt ?? 0));
  }

  // Turn (radians) from the view to a thing going `sign` way round. A thing only a little behind
  // (above or below the view, say) counts as here, rather than a whole turn away.
  #ahead(view, th, sign = this.sign) {
    let d = wrap(yawPitchOf(th.dir).yaw - view.yaw) * sign;
    if (d < -BEHIND * DEG) d += 2 * Math.PI;
    return d;
  }

  #candidates(t, phase) {
    if (phase !== 'awaken') return [];
    return this.things.filter((th) => (th.state === 'stirring' || th.state === 'singing')
      && t - (this.left.get(th.id) ?? -Infinity) >= this.o.again);
  }

  // Where to go next: the nearest woken thing ahead that has not just been visited; failing that,
  // the next thing to wake, timed to arrive as it wakes.
  #next(view, t, phase) {
    if (phase === 'settle' || phase === 'end') return null;
    let best = null;
    for (const th of this.#candidates(t, phase)) {
      const d = this.#ahead(view, th);
      if (!best || d < best.d) best = { th, d };
    }
    if (best) return best;
    const sleeper = this.#byWaking().find((th) => th.state === 'asleep' && (th.wakeAt ?? 0) > t);
    return sleeper ? { th: sleeper, d: this.#ahead(view, sleeper), at: sleeper.wakeAt } : null;
  }

  // On leaving a thing (when the view is almost still), turn back if the next woken thing is much
  // nearer that way.
  #chooseWay(view, t, phase) {
    const near = (sign) => Math.min(Infinity, ...this.#candidates(t, phase).map((th) => this.#ahead(view, th, sign)));
    if (near(-this.sign) < 0.5 * near(this.sign)) this.sign = -this.sign;
  }

  step(dt, t, view, { active = true, phase = 'awaken' } = {}) {
    const o = this.o;
    if (!this.sign) {
      const first = this.#byWaking()[0];
      this.sign = first && wrap(yawPitchOf(first.dir).yaw - view.yaw) > 0 ? 1 : -1;
    }
    const maxPitch = o.pitchMax * DEG;
    let want = { yaw: 0, pitch: 0 };
    if (!active) {
      this.mode = 'travel';
      this.stop = null;
    } else if (this.mode === 'linger') {
      const th = this.stop;
      if (th.state !== 'asleep') this.since += dt;
      if (th.state === 'singing') this.singing += dt;
      const done = this.singing >= o.linger || this.since >= o.maxLinger || th.state === 'remembered' || phase === 'settle' || phase === 'end';
      if (done) {
        this.left.set(th.id, t);
        this.stop = null;
        this.mode = 'travel';
        this.#chooseWay(view, t, phase);
      } else {
        const target = yawPitchOf(th.dir);
        const sway = o.sway * DEG * Math.sin((2 * Math.PI * this.since) / o.swayPeriod);
        want.yaw = clamp(0.5 * wrap(target.yaw + sway - view.yaw), -o.cruise * DEG, o.cruise * DEG);
        want.pitch = clamp(0.4 * (clamp(target.pitch, -maxPitch, maxPitch) - view.pitch), -5 * DEG, 5 * DEG);
      }
    }
    if (active && this.mode === 'travel') {
      const next = this.#next(view, t, phase);
      let speed = o.cruise * DEG * (phase === 'awaken' ? 1 : 0.7);
      let pitchTarget = 0;
      if (next) {
        // Slow down on the way in; for a thing still asleep, pace the drift to arrive as it wakes.
        if (next.at != null) speed = clamp(next.d / Math.max(1, next.at - t), 0.5 * DEG, speed);
        // Slowing down evenly, as a camera operator would, to arrive without a bump.
        speed = Math.max(0.25 * DEG, Math.min(speed, Math.sqrt(2 * o.brake * DEG * Math.max(0, next.d))));
        const p = clamp(yawPitchOf(next.th.dir).pitch, -maxPitch, maxPitch);
        pitchTarget = p * (1 - smoothstep(0, 1.5 * o.approach * DEG, Math.max(0, next.d)));
        if (next.d <= o.arrive * DEG) {
          this.mode = 'linger';
          this.stop = next.th;
          this.since = 0;
          this.singing = 0;
        }
      }
      want = { yaw: this.sign * speed, pitch: clamp(0.4 * (pitchTarget - view.pitch), -5 * DEG, 5 * DEG) };
    }
    // Gentle to start and to stop; quick to get out of the way when the hands take over.
    const k = ease(dt, active ? o.smooth : 0.2);
    this.v.yaw += (want.yaw - this.v.yaw) * k;
    this.v.pitch += (want.pitch - this.v.pitch) * k;
    return { yaw: this.v.yaw * dt, pitch: this.v.pitch * dt };
  }
}

// The hand controls and the guide, applied to A-Frame's look-controls (whose own mouse dragging is
// switched off; its touch dragging and phone motion stay).
export class Explorer {
  constructor({ sceneEl, cameraEl }) {
    this.sceneEl = sceneEl;
    this.cameraEl = cameraEl;
    this.on = false;
    this.guided = false;
    this.guide = null;
    this.lastHands = -Infinity;
    this.pending = { yaw: 0, pitch: 0 };
    this.dragV = { yaw: 0, pitch: 0 };
    this.inertia = { yaw: 0, pitch: 0 };
    this.edgeV = 0;
    this.keyV = { yaw: 0, pitch: 0 };
    this.keys = new Set();
    this.pointer = null; // { nx, y, overCanvas } of the last mouse position
    this.dragging = null;
    this.blocked = () => false; // e.g. while the sounds panel is open
    this.onChange = () => {};
    this.gesture = new HoldGesture();
    this.touchable = () => false; // (x, y) in the window → is there something to touch there?
    this.onTouch = () => {}; // ('hold' | 'stroke' | 'release' | 'tap', { x, y })
    this.mouse = null; // { x, y, movedAt } of the mouse pointer, once one has moved
    this.#wire();
  }

  get look() {
    return this.cameraEl.components['look-controls'];
  }

  begin(things, { guided }) {
    this.guide = new Guide(things);
    this.on = true;
    this.lastHands = -Infinity;
    this.setGuided(guided);
    this.cameraEl.setAttribute('look-controls', 'mouseEnabled', false);
    // A guided session opens on a slow tour that reaches the first thing as it wakes (the picture
    // fades in from black, so the starting direction is never seen to jump).
    const look = this.look;
    if (guided && look?.yawObject && !this.#inVR()) {
      look.yawObject.rotation.y = this.guide.opening();
      look.pitchObject.rotation.x = 0;
    }
  }

  end() {
    this.on = false;
    this.keys.clear();
    this.dragging = null;
    if (this.gesture.state === 'holding') this.#touchEnded('release');
    this.gesture.up();
  }

  // What the mouse pointer is doing, for deciding whether it shows the listener's attention:
  // where it is, whether it is over the scene, how long since it moved, and whether it is busy
  // steering the view (a drag or the glide at the screen's edge).
  pointerState() {
    const m = this.mouse;
    if (!m) return { has: false, over: false, sinceMove: Infinity, steering: false, holding: false, x: 0, y: 0 };
    return {
      has: true,
      over: Boolean(this.pointer?.overCanvas) && !this.blocked(),
      sinceMove: (performance.now() - m.movedAt) / 1000,
      steering: Boolean(this.dragging) || Math.abs(this.edgeV) > 0.5 * DEG,
      holding: this.gesture.state === 'holding',
      x: m.x,
      y: m.y,
    };
  }

  // A touch begins or ends: the view stays still while it lasts (on a phone, where A-Frame's own
  // touch dragging turns the view, that is switched off meanwhile).
  #touchBegan(e) {
    this.touching = true;
    if (e?.pointerType === 'touch') this.cameraEl.setAttribute('look-controls', 'touchEnabled', false);
    this.inertia = { yaw: 0, pitch: 0 };
  }

  #touchEnded(kind, at) {
    this.touching = false;
    this.cameraEl.setAttribute('look-controls', 'touchEnabled', true);
    this.onTouch(kind, at || this.lastPress || { x: 0, y: 0 });
  }

  setGuided(on) {
    this.guided = !!on;
    this.lastHands = -Infinity; // a guide switched on starts straight away
    this.onChange(this.guided);
  }

  // True while the guide is moving the view.
  guiding() {
    return this.on && this.guided && performance.now() - this.lastHands > GUIDE.resume * 1000 && !this.#inVR();
  }

  #inVR() {
    return this.sceneEl.is('vr-mode') || this.sceneEl.is('ar-mode');
  }

  #hands() {
    this.lastHands = performance.now();
  }

  #wire() {
    const canvasOf = () => this.sceneEl.canvas;
    const isCanvas = (e) => e.target === canvasOf();
    const now = () => performance.now() / 1000;
    const startDrag = (x, y, id) => {
      this.dragging = { x, y, id };
      this.inertia = { yaw: 0, pitch: 0 };
      this.dragV = { yaw: 0, pitch: 0 };
    };
    window.addEventListener('pointerdown', (e) => {
      if (!this.on || !isCanvas(e)) return;
      this.#hands();
      if (e.pointerType !== 'touch' && e.button !== 0) return;
      this.lastPress = { x: e.clientX, y: e.clientY, type: e.pointerType, id: e.pointerId };
      const decided = this.gesture.down(e.clientX, e.clientY, now(), !this.#inVR() && Boolean(this.touchable(e.clientX, e.clientY)));
      if (e.pointerType === 'touch') return; // look-controls turns the view on a phone
      canvasOf().setPointerCapture?.(e.pointerId);
      if (decided === 'drag') startDrag(e.clientX, e.clientY, e.pointerId);
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.on) return;
      if (e.pointerType !== 'touch') this.mouse = { x: e.clientX, y: e.clientY, movedAt: performance.now() };
      if (this.lastPress && e.pointerId === this.lastPress.id) {
        const moved = this.gesture.move(e.clientX, e.clientY);
        if (moved === 'stroke') {
          this.lastPress.x = e.clientX;
          this.lastPress.y = e.clientY;
          this.onTouch('stroke', { x: e.clientX, y: e.clientY });
          this.#hands();
          return;
        }
        // An undecided press turned out to be a drag: it starts where the press began.
        if (moved === 'drag' && e.pointerType !== 'touch') startDrag(this.gesture.origin.x, this.gesture.origin.y, e.pointerId);
      }
      if (e.pointerType === 'touch') { this.#hands(); return; }
      if (this.dragging && e.pointerId === this.dragging.id) {
        // Drag right to look right, down to look down (as A-Frame's own drag did).
        this.pending.yaw -= (e.clientX - this.dragging.x) * HANDS.drag;
        this.pending.pitch -= (e.clientY - this.dragging.y) * HANDS.drag;
        this.dragging.x = e.clientX;
        this.dragging.y = e.clientY;
        this.#hands();
      }
      this.pointer = { nx: (e.clientX / window.innerWidth) * 2 - 1, y: e.clientY, overCanvas: isCanvas(e) };
    });
    const release = (e) => {
      if (this.lastPress && e.pointerId === this.lastPress.id) {
        const ended = this.gesture.up();
        const at = { x: e.clientX, y: e.clientY };
        this.lastPress = null;
        if (ended === 'release') this.#touchEnded('release', at);
        else if (ended === 'tap' && this.on) this.onTouch('tap', at);
      }
      if (!this.dragging || e.pointerId !== this.dragging.id) return;
      this.dragging = null;
      // Keep the hand's motion for a moment, so letting go glides to a stop.
      const cap = HANDS.maxInertia;
      this.inertia = { yaw: clamp(this.dragV.yaw, -cap, cap), pitch: clamp(this.dragV.pitch, -cap, cap) };
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    document.addEventListener('pointerleave', () => { this.pointer = null; });
    document.documentElement.addEventListener('mouseleave', () => { this.pointer = null; });
    window.addEventListener('blur', () => { this.pointer = null; this.keys.clear(); });
    window.addEventListener('wheel', (e) => {
      if (!this.on || !isCanvas(e) || this.#inVR()) return;
      e.preventDefault(); // no page scrolling or pinch zoom while looking around
      if (e.ctrlKey) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      // With natural scrolling the picture follows the fingers.
      this.pending.yaw -= e.deltaX * unit * HANDS.wheel;
      this.pending.pitch -= e.deltaY * unit * HANDS.wheel;
      this.#hands();
    }, { passive: false });
    const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    window.addEventListener('keydown', (e) => {
      if (!this.on || !KEYS[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.('input, select, textarea')) return; // the sliders use the arrow keys
      this.keys.add(KEYS[e.key]);
      this.#hands();
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { if (KEYS[e.key]) this.keys.delete(KEYS[e.key]); });
    // A phone moved by hand also takes over from the guide.
    let lastOrientation = null;
    window.addEventListener('deviceorientation', (e) => {
      if (!this.on || e.alpha == null) return;
      if (lastOrientation) {
        const moved = Math.abs(wrap((e.alpha - lastOrientation.alpha) * DEG)) + Math.abs((e.beta - lastOrientation.beta) * DEG);
        if (moved > 4 * DEG) { this.#hands(); lastOrientation = e; }
      } else {
        lastOrientation = e;
      }
    });
  }

  // Called every frame with the direction the camera faces and the session's time and phase.
  frame(dt, t, forward, phase) {
    const look = this.look;
    if (!this.on || !look?.yawObject || this.#inVR()) return;
    let dyaw = 0;
    let dpitch = 0;

    // A press that has stayed put long enough becomes a touch.
    if (this.gesture.tick(performance.now() / 1000) === 'hold') {
      this.#touchBegan({ pointerType: this.lastPress?.type });
      this.onTouch('hold', { x: this.lastPress?.x ?? 0, y: this.lastPress?.y ?? 0 });
    }
    if (this.touching) {
      // The view holds perfectly still under the listener's hand.
      this.#hands();
      this.pending = { yaw: 0, pitch: 0 };
      this.inertia = { yaw: 0, pitch: 0 };
      this.keyV = { yaw: 0, pitch: 0 };
      this.edgeV = 0;
      if (this.guide) this.guide.v = { yaw: 0, pitch: 0 };
      return;
    }

    // Drag, wheel and swipe: smoothed towards where the hand has moved.
    const k = ease(dt, HANDS.dragSmooth);
    const sy = this.pending.yaw * k;
    const sp = this.pending.pitch * k;
    this.pending.yaw -= sy;
    this.pending.pitch -= sp;
    dyaw += sy;
    dpitch += sp;
    if (this.dragging && dt > 0) {
      const m = ease(dt, 0.08);
      this.dragV.yaw += (sy / dt - this.dragV.yaw) * m;
      this.dragV.pitch += (sp / dt - this.dragV.pitch) * m;
    }

    // The glide after letting go.
    const fade = Math.exp(-dt / HANDS.inertia);
    dyaw += this.inertia.yaw * dt;
    dpitch += this.inertia.pitch * dt;
    this.inertia.yaw *= fade;
    this.inertia.pitch *= fade;

    // Edge glide (turning only).
    const p = this.pointer;
    const gliding = p && p.overCanvas && !this.dragging && !this.touching && this.gesture.state !== 'waiting' && !this.blocked() && p.y < window.innerHeight - HANDS.footer;
    const edge = gliding ? -edgeSpeed(p.nx) * DEG : 0; // turning right is negative yaw
    this.edgeV += (edge - this.edgeV) * ease(dt, HANDS.edgeSmooth);
    if (edge) this.#hands();
    dyaw += this.edgeV * dt;

    // Keys.
    const want = {
      yaw: ((this.keys.has('left') ? 1 : 0) - (this.keys.has('right') ? 1 : 0)) * HANDS.keySpeed * DEG,
      pitch: ((this.keys.has('up') ? 1 : 0) - (this.keys.has('down') ? 1 : 0)) * HANDS.keyTilt * DEG,
    };
    const kk = ease(dt, HANDS.keySmooth);
    this.keyV.yaw += (want.yaw - this.keyV.yaw) * kk;
    this.keyV.pitch += (want.pitch - this.keyV.pitch) * kk;
    if (this.keys.size) this.#hands();
    dyaw += this.keyV.yaw * dt;
    dpitch += this.keyV.pitch * dt;

    // The guide, when the hands rest.
    if (this.guide && this.guided) {
      const g = this.guide.step(dt, t, yawPitchOf(forward), { active: this.guiding(), phase });
      dyaw += g.yaw;
      dpitch += g.pitch;
    }

    look.yawObject.rotation.y += dyaw;
    look.pitchObject.rotation.x = clamp(look.pitchObject.rotation.x + dpitch, -HANDS.pitchMax * DEG, HANDS.pitchMax * DEG);
  }
}
