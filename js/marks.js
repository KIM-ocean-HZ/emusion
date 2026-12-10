// What a thing answers to, and how the page says so before anything is tried.
//
// Until now nothing in the picture said what could be pressed: a sleeping thing showed nothing,
// and the pointer became the same hand over a thing that plays notes and over one that can be
// touched. So each thing now carries a small mark at its middle, and the pointer and a few words
// beside it say the same:
//
//   touch-hold     press and hold: its own close-up sound, heard at once (water)
//   touch-stroke   press and hold, then stroke: its own close-up sound, heard as the hand moves
//   play           press and hold: its notes
//   sing           nothing to press: it sings when looked at (as every woken thing does)
//
// The three that are pressed share a drawing (a point under a ring: press here) and differ in
// what is added to it; the pointer over a thing is the drawing of its mark. Away from things the
// pointer is the system's own: a hand to drag the view with, a finger on a light of the path.
//
// A press must stay put for a moment to become a touch (js/touch.js). That moment is shown: a
// ring closes round the pointer while it lasts, and when a surface is held the words ask for the
// stroke, because a still hand on a surface makes no sound.
//
// The first part of this file decides (no page in it, so it can be tested); Marks draws.

export const KINDS = ['touch-hold', 'touch-stroke', 'play', 'sing'];

// What a press on a thing does in this session, or null if it shows no mark.
//   material   what it is made of, if touching is on and its recording is there (js/feel.js)
//   mode       'hold' or 'stroke': how that recording is heard
//   play       a press plays notes at this level
//   follows    the music follows what the listener attends to
//   press      there is something to press with (not in a headset)
export function kindOf({ material = null, mode = 'stroke', play = false, follows = true, press = true } = {}) {
  if (press && material) return mode === 'hold' ? 'touch-hold' : 'touch-stroke';
  if (press && play && follows) return 'play';
  return follows ? 'sing' : null;
}

export const MARK = {
  asleep: 0.72, // a thing that can be pressed before it has woken
  awake: 0.9,
  sing: 0.7, // one that only sings: quieter, the ring round it already says so
};

// How clearly a thing's mark shows (0–1). What can be pressed is marked from the start, since a
// press reaches it asleep; what only sings is marked once it has woken, since looking at a
// sleeping thing does not make it sing. While the first minute is being taught, only what has
// woken is marked: one thing at a time.
export function markLevel(th, kind, { hovered = false, held = false, teaching = false } = {}) {
  if (!kind) return 0;
  const asleep = th.state === 'asleep';
  if (asleep && (kind === 'sing' || teaching)) return 0;
  if (hovered || held) return 1;
  if (kind === 'sing') return MARK.sing;
  return asleep ? MARK.asleep : MARK.awake;
}

// ---------- the pointer ----------

// Which pointer to show.
//   over      what is under it: a kind, 'light' (a light on the path) or null
//   gesture   what the hand is doing: 'idle', 'waiting' (pressed, not yet decided), 'holding' or
//             'dragging' (js/touch.js)
//   held      the kind of the thing being held
export function cursorFor({ over = null, gesture = 'idle', held = null } = {}) {
  if (gesture === 'dragging') return 'looking';
  if (gesture === 'holding' && held) return `${held}-held`;
  if (over === 'light') return 'walk';
  if (over === 'touch-hold' || over === 'touch-stroke' || over === 'play') return over;
  return 'look';
}

const PARTS = {
  // In a box of 24, drawn in the current colour.
  'touch-hold': '<g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="9.6" opacity=".55"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></g>',
  // (an arrow to each side of the point, with no ring round it: at this size a ring between two
  // arrowheads reads as an eye, which is the mark of a thing that only sings)
  'touch-stroke': '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M7.6 12 H2.2 M5.2 8.9 L2 12 L5.2 15.1"/><path d="M16.4 12 H21.8 M18.8 8.9 L22 12 L18.8 15.1"/></g>',
  play: '<g fill="currentColor"><ellipse cx="9.2" cy="17" rx="3.4" ry="2.6" transform="rotate(-18 9.2 17)"/><path d="M11.7 16.6 V4.6 c3.6 .9 5.6 3 5.4 6.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g>',
  sing: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.6 12 C6 6.8 18 6.8 21.4 12 C18 17.2 6 17.2 2.6 12 Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/></g>',
};

// The drawing of a kind, to put inside an <svg viewBox="0 0 24 24">.
export function glyph(kind) {
  if (!PARTS[kind]) throw new Error(`No drawing for ${kind}`);
  return PARTS[kind];
}

// A pointer, in a box of 32 with its point in the middle: a point under a ring (smaller and
// fuller while pressed), and what says which kind. Drawn twice, dark under light, so that it
// shows on snow and on shade alike.
function pointerSvg(kind, pressed) {
  const dot = pressed ? 3.8 : 2.6;
  const ring = pressed ? 5.8 : 7.2;
  const extra = {
    'touch-hold': `<circle cx="16" cy="16" r="${pressed ? 10 : 12.2}" opacity=".6"/>`,
    'touch-stroke': '<path d="M8.4 16 H2.6 M6.2 12.4 L2.6 16 L6.2 19.6"/><path d="M23.6 16 H29.4 M25.8 12.4 L29.4 16 L25.8 19.6"/>',
    play: '<path d="M27 9.4 V2.6 c2 .4 3 1.6 2.8 3.6"/><ellipse cx="24.9" cy="9.7" rx="2.3" ry="1.8" fill="FILL"/>',
  }[kind];
  const layer = (colour, width) => `<g fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">`
    + `<circle cx="16" cy="16" r="${ring}"/>${extra.replace('FILL', colour)}<circle cx="16" cy="16" r="${dot}" fill="${colour}"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${layer('rgba(0,0,0,.6)', 4)}${layer('#fff', 1.8)}</svg>`;
}

const drawn = (kind, pressed = false) => `url("data:image/svg+xml,${encodeURIComponent(pointerSvg(kind, pressed))}") 16 16, pointer`;

// What to give the picture's `cursor` for each pointer.
export const CURSORS = {
  look: 'grab',
  looking: 'grabbing',
  walk: 'pointer',
  'touch-hold': drawn('touch-hold'),
  'touch-stroke': drawn('touch-stroke'),
  play: drawn('play'),
  'touch-hold-held': drawn('touch-hold', true),
  'touch-stroke-held': drawn('touch-stroke', true),
  'play-held': drawn('play', true),
};

// ---------- the words ----------

const HOVER = {
  'touch-hold': 'Press and hold to hear it close',
  'touch-stroke': 'Press and hold, then stroke it',
  play: 'Press and hold to play it',
  sing: 'Rest here and it sings',
};

// The words beside the pointer (or above a finger), { text } or null.
//   awake     the thing under the pointer has woken
//   moved     the hand has moved since the hold began
//   learned   the kinds the listener has already done (a Set): each is explained until then
//   input     'mouse' or 'touch' (a finger does not hover)
// One thing is said every time: a surface that is held asks for the stroke, because a still hand
// on it is silent and nothing else would say that the touch has begun.
export function wordsFor({ over = null, awake = true, gesture = 'idle', held = null, moved = false, learned = new Set(), input = 'mouse' } = {}) {
  if (gesture === 'dragging') return null;
  if (gesture === 'holding') {
    if (moved) return null;
    if (held === 'touch-stroke') return { text: 'Now stroke it, to and fro' };
    if (learned.has(held)) return null;
    if (held === 'touch-hold') return { text: 'Move your hand: quicker is louder' };
    if (held === 'play') return { text: 'Higher up is a higher note' };
    return null;
  }
  if (input === 'touch' || !HOVER[over] || learned.has(over)) return null;
  if (over === 'sing' && !awake) return null;
  return { text: HOVER[over] };
}

const KEY = {
  'touch-hold': 'hold to hear it close',
  'touch-stroke': 'hold, then stroke',
  play: 'hold to play',
  sing: 'look and it sings',
};

// The key to the marks a place has: [{ kind, text }], what can be pressed first.
export function legendFor(kinds) {
  return KINDS.filter((k) => kinds.includes(k)).map((kind) => ({ kind, text: KEY[kind] }));
}

// ---------- in the page ----------

export const svgOf = (kind, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${glyph(kind)}</svg>`;

// The marks, laid over the picture: one small round sign at the middle of each thing. They are
// part of the page, not of the scene, so they stay the same size and upright wherever the thing
// is, and there are none in a headset (where nothing can be pressed).
export class Marks {
  // `root` is an element that covers the picture; `things` the session's things.
  constructor(root, things) {
    this.root = root;
    this.items = new Map();
    for (const th of things) {
      const el = root.ownerDocument.createElement('i');
      el.className = 'mark';
      root.appendChild(el);
      this.items.set(th.id, { el, kind: null, level: 0, on: false });
    }
  }

  // Call every frame.
  //   kindOf(th)     the thing's kind now (it changes when its recording has loaded)
  //   project(dir)   where a direction is in the window, { x, y }, or null if behind the viewer
  //   hovered, held  the ids of the thing under the pointer and of the one being held
  //   teaching       the first-minute guide is running
  //   hidden         show none (the picture is dark, or a headset is on)
  update(things, { kindOf, project, hovered = null, held = null, teaching = false, hidden = false }) {
    for (const th of things) {
      const item = this.items.get(th.id);
      if (!item) continue;
      const kind = kindOf(th);
      if (kind !== item.kind) {
        item.kind = kind;
        item.el.className = kind ? `mark ${kind}` : 'mark';
        item.el.innerHTML = kind ? svgOf(kind) : '';
        item.on = false;
      }
      const at = hidden || !kind ? null : project(th.dir);
      const level = at ? markLevel(th, kind, { hovered: hovered === th.id, held: held === th.id, teaching }) : 0;
      if (at) item.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      if (level !== item.level) {
        item.level = level;
        item.el.style.opacity = String(level);
      }
      const on = level === 1;
      if (on !== item.on) {
        item.on = on;
        item.el.classList.toggle('on', on);
      }
    }
  }

  dispose() {
    for (const { el } of this.items.values()) el.remove();
    this.items.clear();
  }
}
