// How the view moves on a screen. (In a headset none of this runs: the head turns the view.)
//
//   The guide       shows the place as a calm film would: a view held still on one thing (with
//                   only a very slow push-in), then a short, gentle move to the next. A neighbour
//                   is reached by a pan of a few seconds; anything further away by a dip to dark,
//                   during which the view turns unseen. The views follow the written arrangement
//                   (score.js), so each voice is in the picture as it enters, and the page shows
//                   when the next move comes (app.js). Turning the view takes over at once; when
//                   the hands rest, the guide finds its place again. Playing a thing does not
//                   take over: the view holds still under the hand, and the guide goes on as soon
//                   as it lets go. It is on from the start for the most stressed level.
//
//                   (Until 10 December the pans were slow, 2° a second at most, and began long
//                   before each voice: the view was moving most of the time. The owner found it
//                   tiring not to know when it would move, and found it slow; now it rests, then
//                   moves briefly.)
//
//   Hand controls   all smoothed, so the picture glides and never jumps:
//     drag              look around, with a short glide after letting go
//     edge glide        rest the pointer near the left or right edge to turn that way, slowly;
//                       the middle of the screen is still, so the pointer can go anywhere. Not
//                       with the guide on: there the pointer is free to play and to move across
//                       things without turning the view.
//     two-finger swipe  (trackpad) or the wheel
//     arrow keys, WASD  turn and tilt. A 360° video is filmed from one spot, so there is nowhere
//                       to walk to: the keys only turn the view.
//
//   Touching        a press on something touchable that stays put for a moment is a touch, not a
//                   drag (see touch.js): the view holds still and the page is told ('hold', then
//                   'stroke' as the pointer moves, 'release'; 'tap' for a short press).
//
//   Walking         in a place filmed from several spots (js/walks.js) the page walks from one to
//                   the next; here the guide then plans the new spot from the moment of arriving
//                   (plan, arrive). The arrow keys still only turn the view: a light on the path
//                   is what walks.
//
// Yaw and pitch are in radians, as three.js uses them: yaw grows to the left, pitch upwards.

import { smoothstep } from './geometry.js';
import { HoldGesture } from './touch.js';

const DEG = Math.PI / 180;

export const GUIDE = {
  near: 32, // degrees: a thing this close to the view is reached by a pan; further, by a dip
  frameYaw: 34, // degrees to either side of the view's centre, and above or below it, within which a
  framePitch: 33, // thing is "in the picture" (a wide screen; the page narrows it for a phone held upright)
  pan: 8, // degrees per second, on average, during a pan (its peak is half as much again)
  panMin: 2.5, // seconds a pan lasts at least,
  panMax: 4.5, // and at most
  open: 3, // degrees per second of the first pan, as the place appears: slower, an establishing shot
  ahead: 0.6, // seconds before a voice enters that the pan towards it arrives
  dipOut: 1, // seconds to fade to dark,
  dipDark: 0.6, // to turn unseen,
  dipIn: 1.1, // and to fade back
  dipLead: 3, // seconds before a voice enters that the dip towards it begins
  dark: 0.96, // how dark the dip gets
  pitchMax: 34, // degrees above or below the horizon the guide looks at most
  establish: 18, // degrees to the side of the first thing that a session opens on
  rest: 3, // seconds a view is held at least before the next move may begin
  zoom: 0.045, // how far the picture is pushed in while a view is held
  zoomTime: 28, // seconds the push-in takes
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

// The guide. It is given the things, the arrangement's cues and the session's timeline, and works
// out its moves once: where the view rests and how it gets from one rest to the next. step()
// returns how far to turn this frame (radians), how dark the picture should be (fade, 0–1) and
// the push-in (zoom, 1 = none). `active` is false while the hands have the view.
//
// A guide may begin part-way through a session (on arriving at another node of a walk): `start`
// is that moment, and `establish: 0` opens on the first view itself, since a picture that has
// only just appeared should rest, not pan.
export class Guide {
  constructor(things, { cues = [], tl = { arrive: 30, settleAt: Infinity, total: Infinity } } = {}, options = {}) {
    this.o = { start: 0, ...GUIDE, ...options };
    this.things = things;
    this.cues = cues;
    this.tl = tl;
    this.moves = [];
    this.catching = null; // a move back to the planned view after the hands had it
    this.engaged = false;
    this.fade = 0;
    this.zoom = 1;
    this.#plan();
  }

  // Where a guided session begins (and ends): a little to the side of the first thing.
  opening() {
    return { ...this.home };
  }

  // The view that shows a thing: at it, but never far above or below the horizon, so that the
  // place stays in the picture (a thing high in the sky is then near the top of the view).
  #viewOf(id) {
    const th = this.things.find((x) => x.id === id);
    const { yaw, pitch } = yawPitchOf(th.dir);
    const max = this.o.pitchMax * DEG;
    return { yaw, pitch: clamp(pitch, -max, max) };
  }

  // The thing the view should be on, and from when. A voice singing for the first time always
  // gets the view. A voice that returns gets it only if the thing in view has fallen silent, and
  // when the thing in view stops while another sings on, the view goes to the one still singing.
  #subjects() {
    const o = this.o;
    const cues = this.cues;
    const singingAt = (t) => cues.filter((c) => c.from <= t && t < c.to);
    const times = [...new Set(cues.flatMap((c) => [c.from, c.to]))].sort((a, b) => a - b);
    const heard = new Set();
    const out = [];
    let subject = null;
    for (const at of times) {
      const entering = cues.filter((c) => c.from === at);
      const fresh = entering.find((c) => !heard.has(c.id));
      for (const c of entering) heard.add(c.id);
      const stillOn = subject != null && singingAt(at + 0.01).some((c) => c.id === subject);
      let next = null;
      if (fresh) next = { at, id: fresh.id };
      else if (entering.length && !stillOn) next = { at, id: entering[0].id };
      else if (!entering.length && !stillOn) {
        // The thing in view has just stopped: turn to whoever was singing with it and sings on
        // (the latest to have begun), starting as it stops.
        const others = singingAt(at + 2).filter((c) => c.from < at).sort((x, y) => y.from - x.from);
        if (others.length) next = { at: at + o.dipLead, id: others[0].id };
      }
      if (next && next.id !== subject) {
        out.push(next);
        subject = next.id;
      }
    }
    return out;
  }

  #plan() {
    const o = this.o;
    const subjects = this.#subjects();
    // Is a thing in the picture when the view is `view`?
    const max = o.pitchMax * DEG;
    const where = (id) => yawPitchOf(this.things.find((x) => x.id === id).dir);
    const shows = (view, id) => {
      const th = where(id);
      return Math.abs(wrap(th.yaw - view.yaw)) <= o.frameYaw * DEG && Math.abs(th.pitch - view.pitch) <= o.framePitch * DEG;
    };
    // Two things sung one after the other that fit in one picture are shown in one view between
    // them, so the picture does not shuttle back and forth.
    const views = subjects.map((s) => this.#viewOf(s.id));
    for (let i = 0; i + 1 < subjects.length; i++) {
      const [a, b] = [where(subjects[i].id), where(subjects[i + 1].id)];
      if (subjects[i].id === subjects[i + 1].id) continue;
      const between = { yaw: wrap(a.yaw + wrap(b.yaw - a.yaw) / 2), pitch: clamp((a.pitch + b.pitch) / 2, -max, max) };
      if (!shows(between, subjects[i].id) || !shows(between, subjects[i + 1].id)) continue;
      // Every visit to either of the two uses the shared view.
      subjects.forEach((s, k) => { if (s.id === subjects[i].id || s.id === subjects[i + 1].id) views[k] = between; });
    }
    // The session opens (and closes) a little to the side of the first view, on whichever side is
    // nearer the front of the video, and not quite as high or low, so that the first and last
    // moves are slow pans.
    const first = views[0] || { yaw: 0, pitch: 0 };
    const side = Math.abs(wrap(first.yaw - o.establish * DEG)) <= Math.abs(wrap(first.yaw + o.establish * DEG)) ? -1 : 1;
    this.home = o.establish ? { yaw: wrap(first.yaw + side * o.establish * DEG), pitch: 0.6 * first.pitch } : { ...first };
    let pose = this.home;
    let free = o.start > 0 ? o.start + o.rest : 0; // the earliest the next move may begin
    const add = (to, at, id) => {
      const d = separation(pose, to) / DEG;
      if (d < 0.5) return;
      let move = null;
      if (d <= o.near) {
        // A pan that arrives just before the voice enters, if there is time for one. The one
        // that opens a session is slower: the place has only just appeared.
        const opening = !this.moves.length && o.establish > 0;
        const speed = opening ? o.open : o.pan;
        const wanted = clamp(d / speed, o.panMin, opening ? 3 * o.panMax : o.panMax);
        const t1 = at - o.ahead;
        const t0 = Math.max(free, t1 - wanted);
        if (t1 - t0 >= Math.max(o.panMin, d / (1.2 * speed))) move = { kind: 'pan', t0, t1, from: pose, to, id };
      }
      if (!move) {
        const t0 = Math.max(free, at - o.dipLead);
        move = { kind: 'dip', t0, t1: t0 + o.dipOut + o.dipDark + o.dipIn, from: pose, to, id };
      }
      move.held = Math.max(0, move.t0 - (this.moves.length ? this.moves[this.moves.length - 1].t1 : o.start));
      this.moves.push(move);
      pose = to;
      free = move.t1 + o.rest;
    };
    // A voice that enters within the picture needs no move: its light shows where it is.
    subjects.forEach((s, i) => { if (i === 0 || !shows(pose, s.id)) add(views[i], s.at, s.id); });
    // The piece comes home: back to the opening view as the settle part begins.
    if (Number.isFinite(this.tl.settleAt)) add(this.home, Math.max(free, this.tl.settleAt) + o.dipLead, null);
  }

  // When the view will move, for the page to show: [{ at, id }], `id` the thing it moves to (null
  // for the move home at the end).
  stops() {
    return this.moves.map((m) => ({ at: m.t0, id: m.id ?? null }));
  }

  // The push-in after `held` seconds on a view.
  #pushIn(held) {
    return 1 + this.o.zoom * smoothstep(0, this.o.zoomTime, held);
  }

  // One move at time t: the view, the darkness and the push-in.
  #during(move, t, zoomBefore) {
    const o = this.o;
    const lerp = (k) => ({
      yaw: move.from.yaw + wrap(move.to.yaw - move.from.yaw) * k,
      pitch: move.from.pitch + (move.to.pitch - move.from.pitch) * k,
    });
    if (move.kind === 'pan') {
      const k = smoothstep(move.t0, move.t1, t);
      return { ...lerp(k), fade: 0, zoom: 1 + (zoomBefore - 1) * (1 - smoothstep(0, 0.5, k)) };
    }
    const x = t - move.t0;
    if (x < o.dipOut) return { ...move.from, fade: o.dark * smoothstep(0, o.dipOut, x), zoom: zoomBefore };
    if (x < o.dipOut + o.dipDark) return { ...lerp(smoothstep(0, o.dipDark, x - o.dipOut)), fade: o.dark, zoom: 1 };
    return { ...move.to, fade: o.dark * (1 - smoothstep(0, o.dipIn, x - o.dipOut - o.dipDark)), zoom: 1 };
  }

  // The planned view at time t.
  poseAt(t) {
    let pose = { ...this.home, fade: 0, zoom: this.#pushIn(t - this.o.start) };
    let end = 0;
    for (const move of this.moves) {
      if (t < move.t0) break;
      const zoomBefore = this.#pushIn(move.held);
      if (t < move.t1) return this.#during(move, t, zoomBefore);
      end = move.t1;
      // A dip ends pushed out; a pan has eased the push-in away.
      pose = { ...move.to, fade: 0, zoom: this.#pushIn(t - end) };
    }
    return pose;
  }

  // After the hands had the view: a move from wherever they left it to the planned view.
  #catchUp(view, t) {
    const o = this.o;
    const dip = o.dipOut + o.dipDark + o.dipIn;
    const far = separation(view, this.poseAt(t + dip)) / DEG > o.near;
    const length = far ? dip : clamp(separation(view, this.poseAt(t + o.panMin)) / DEG / o.pan, o.panMin, o.panMax);
    this.catching = { kind: far ? 'dip' : 'pan', t0: t, t1: t + length, from: { yaw: view.yaw, pitch: view.pitch } };
  }

  step(dt, t, view, { active = true } = {}) {
    if (!active) {
      // The hands have the view: add nothing, and let any darkness and push-in go quickly.
      this.engaged = false;
      this.catching = null;
      this.fade *= Math.exp(-dt / 0.1);
      this.zoom = 1 + (this.zoom - 1) * Math.exp(-dt / 0.4);
      return { yaw: 0, pitch: 0, fade: this.fade, zoom: this.zoom };
    }
    if (!this.engaged) {
      this.engaged = true;
      if (separation(view, this.poseAt(t)) > 1.5 * DEG) this.#catchUp(view, t);
    }
    let want = this.poseAt(t);
    if (this.catching) {
      const c = this.catching;
      if (t >= c.t1) {
        this.catching = null;
      } else {
        // Towards where the plan will be when the catching-up ends, so the two meet.
        const target = this.poseAt(c.t1);
        want = this.#during({ ...c, to: { yaw: target.yaw, pitch: target.pitch } }, t, this.zoom);
        if (c.kind === 'pan') want.fade = Math.max(want.fade, target.fade * smoothstep(c.t0, c.t1, t));
      }
    }
    this.fade = want.fade;
    this.zoom = want.zoom;
    return { yaw: wrap(want.yaw - view.yaw), pitch: want.pitch - view.pitch, fade: want.fade, zoom: want.zoom };
  }
}

// The angle between two views (radians).
function separation(a, b) {
  const dy = wrap(b.yaw - a.yaw) * Math.cos((a.pitch + b.pitch) / 2);
  return Math.hypot(dy, b.pitch - a.pitch);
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

  // `cues` and `tl`: the written arrangement and the session's timeline, which the guide shows.
  begin(things, { guided, cues, tl }) {
    // What counts as "in the picture" depends on the screen's shape: a phone held upright shows
    // much less to either side than a laptop.
    const half = Math.atan(Math.tan(40 * DEG) * (window.innerWidth / Math.max(1, window.innerHeight))) / DEG;
    this.frameYaw = clamp(0.62 * half, 12, GUIDE.frameYaw);
    this.guide = new Guide(things, { cues, tl }, { frameYaw: this.frameYaw });
    this.guideFade = 0;
    this.guideZoom = 1;
    this.on = true;
    this.lastHands = -Infinity;
    this.setGuided(guided);
    this.cameraEl.setAttribute('look-controls', 'mouseEnabled', false);
    // A guided session opens a little to the side of the first thing (the picture fades in from
    // black, so the starting direction is never seen to jump).
    const look = this.look;
    if (guided && look?.yawObject && !this.#inVR()) {
      const open = this.guide.opening();
      look.yawObject.rotation.y = open.yaw;
      look.pitchObject.rotation.x = open.pitch;
    }
  }

  // The guide's plan for the things now in the scene, from `start` (seconds of the session) on:
  // on arriving at another node of a walk, or when the guide is switched on at one.
  plan(things, { cues, tl, start = 0 }) {
    this.guide = new Guide(things, { cues, tl }, { frameYaw: this.frameYaw ?? GUIDE.frameYaw, start, establish: 0 });
  }

  // Arriving at another node of a walk: the guide plans this node, and the view faces `yaw` (if
  // the guide is leading, its own opening view). The picture is dark at this moment, so the view
  // is never seen to jump; whatever the hands were doing to it stops.
  arrive(things, { cues, tl, start, yaw }) {
    this.plan(things, { cues, tl, start });
    this.pending = { yaw: 0, pitch: 0 };
    this.inertia = { yaw: 0, pitch: 0 };
    this.dragV = { yaw: 0, pitch: 0 };
    this.keyV = { yaw: 0, pitch: 0 };
    this.edgeV = 0;
    const look = this.look;
    if (!look?.yawObject || this.#inVR()) return;
    const open = this.guiding() ? this.guide.opening() : { yaw, pitch: 0 };
    look.yawObject.rotation.y = open.yaw;
    look.pitchObject.rotation.x = open.pitch;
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
      if (e.pointerType !== 'touch' && e.button !== 0) {
        this.#hands();
        return;
      }
      this.lastPress = { x: e.clientX, y: e.clientY, type: e.pointerType, id: e.pointerId };
      const decided = this.gesture.down(e.clientX, e.clientY, now(), !this.#inVR() && Boolean(this.touchable(e.clientX, e.clientY)));
      // A press on something to play leaves the view to the guide; one that turns the view (or
      // may yet) takes it.
      if (decided === 'drag') this.#hands();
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
      if (e.pointerType === 'touch') {
        // A finger turns the view (look-controls), unless it is playing something.
        if (this.gesture.state !== 'waiting' && this.gesture.state !== 'holding') this.#hands();
        return;
      }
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
      // The view holds perfectly still under the listener's hand. The guide is not stopped: its
      // plan goes on, and when the hand lets go it moves on to where it has got to, gently.
      if (this.guide) this.guide.engaged = false;
      this.pending = { yaw: 0, pitch: 0 };
      this.inertia = { yaw: 0, pitch: 0 };
      this.keyV = { yaw: 0, pitch: 0 };
      this.edgeV = 0;
      this.guideFade = 0;
      this.guideZoom = 1;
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
    const gliding = p && p.overCanvas && !this.guided && !this.dragging && !this.touching && this.gesture.state !== 'waiting' && !this.blocked() && p.y < window.innerHeight - HANDS.footer;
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

    // The guide, when the hands rest. It also says how dark the picture should be (during a dip)
    // and how far it is pushed in; the page applies those.
    if (this.guide && this.guided) {
      const g = this.guide.step(dt, t, yawPitchOf(forward), { active: this.guiding(), phase });
      dyaw += g.yaw;
      dpitch += g.pitch;
      this.guideFade = g.fade;
      this.guideZoom = g.zoom;
    } else {
      this.guideFade = 0;
      this.guideZoom = 1;
    }

    look.yawObject.rotation.y += dyaw;
    look.pitchObject.rotation.x = clamp(look.pitchObject.rotation.x + dpitch, -HANDS.pitchMax * DEG, HANDS.pitchMax * DEG);
  }
}
