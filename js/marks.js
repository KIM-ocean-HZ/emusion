// What a thing answers to, and how the page says so before anything is tried.
//
// Nothing in the picture said what could be pressed, so a thing carries a small mark at its middle,
// and the pointer and a few words beside it say the same. But the marks are not laid over the
// scenery all the time (the owner found, on 10 December, that signs left on things spoil being in
// the place): a thing shows its mark only while it is pointed at or looked at, and only until the
// listener has done once what the mark says; a thing being played keeps its own. The kinds:
//
//   close   Up close is on and the thing has a close-up sound (js/feel.js): moving across it brings
//           it close to the ears. It can be played as well, by a press, as any thing can
//   play    press and hold: its notes
//   sing    nothing to press: it sings when looked at (as every woken thing does)
//
// The two hands of the room look different, because they do different things (the owner, 10
// December: with one pointer for both he could not tell where Up close was, and tried it on
// things that only play). A thing that comes close is drawn as a point with sound going out to
// both sides, to the two ears; one that plays, as a point under a ring, with a note. Away from
// things the pointer is the system's own: a hand to drag the view with, a finger on a light of
// the path.
//
// A press must stay put for a moment to become a press that plays (js/touch.js). That moment is
// shown: a ring closes round the pointer while it lasts.
//
// The first part of this file decides (no page in it, so it can be tested); Marks draws.

export const KINDS = ['close', 'play', 'sing'];

// What a thing answers to in this session, or null if it shows no mark.
//   close      Up close is on and the thing's close-up recording is there (js/feel.js)
//   play       a press plays notes at this level
//   follows    the music follows what the listener attends to
//   press      there is something to press with (not in a headset)
export function kindOf({ close = false, play = false, follows = true, press = true } = {}) {
  if (close) return 'close';
  if (press && play && follows) return 'play';
  return follows ? 'sing' : null;
}

// What a thing's mark (and the words beside the pointer) teaches, given what the listener has
// done (`learned`): a thing that comes close teaches that first, and then, where a press plays
// (`play`), the press. A thing being played (`held`) shows the press.
export function teaches(kind, { learned = new Set(), play = false, held = false } = {}) {
  if (kind !== 'close') return kind;
  if (held) return 'play';
  return learned.has('close') && play ? 'play' : 'close';
}

// How clearly a thing's mark shows (0 or 1). Only while it is pointed or looked at, and only
// until what it says has been done once (`learned`: the kinds done since the page was opened). A
// thing being played always shows its own. What only sings is not marked asleep, since looking
// at a sleeping thing does not make it sing; while the first minute is being taught, the teaching
// speaks and nothing is marked.
export function markLevel(th, kind, { hovered = false, held = false, teaching = false, learned = new Set() } = {}) {
  if (!kind) return 0;
  if (held) return 1;
  if (!hovered || teaching || learned.has(kind)) return 0;
  return kind === 'sing' && th.state === 'asleep' ? 0 : 1;
}

// ---------- the pointer ----------

// Which pointer to show.
//   over      what is under it: a kind, 'light' (a light on the path) or null
//   gesture   what the hand is doing: 'idle', 'waiting' (pressed, not yet decided), 'holding' or
//             'dragging' (js/touch.js)
//   held      what the thing being held does: 'play'
export function cursorFor({ over = null, gesture = 'idle', held = null } = {}) {
  if (gesture === 'dragging') return 'looking';
  if (gesture === 'holding' && held) return `${held}-held`;
  if (over === 'light') return 'walk';
  if (over === 'close' || over === 'play') return over;
  return 'look';
}

const PARTS = {
  // In a box of 24, drawn in the current colour.
  // (a point with sound going out from it to either side: to the two ears)
  close: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/><path d="M7.4 8.6 A5.2 5.2 0 0 0 7.4 15.4"/><path d="M16.6 8.6 A5.2 5.2 0 0 1 16.6 15.4"/><path d="M4.2 6 A9 9 0 0 0 4.2 18" opacity=".6"/><path d="M19.8 6 A9 9 0 0 1 19.8 18" opacity=".6"/></g>',
  play: '<g fill="currentColor"><ellipse cx="9.2" cy="17" rx="3.4" ry="2.6" transform="rotate(-18 9.2 17)"/><path d="M11.7 16.6 V4.6 c3.6 .9 5.6 3 5.4 6.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g>',
  sing: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.6 12 C6 6.8 18 6.8 21.4 12 C18 17.2 6 17.2 2.6 12 Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/></g>',
};

// The drawing of a kind, to put inside an <svg viewBox="0 0 24 24">.
export function glyph(kind) {
  if (!PARTS[kind]) throw new Error(`No drawing for ${kind}`);
  return PARTS[kind];
}

// A pointer, in a box of 32 with its point in the middle. To play: a point under a ring (smaller
// and fuller while pressed) with a note beside it. To come close: a point with sound going out to
// either side, and no ring, since nothing is pressed for it. Drawn twice, dark under light, so
// that it shows on snow and on shade alike.
function pointerSvg(kind, pressed) {
  const dot = pressed ? 3.8 : 2.6;
  const ring = pressed ? 5.8 : 7.2;
  const parts = {
    close: '<path d="M10.4 11.6 A6.2 6.2 0 0 0 10.4 20.4"/><path d="M21.6 11.6 A6.2 6.2 0 0 1 21.6 20.4"/><path d="M6.6 8.4 A10.6 10.6 0 0 0 6.6 23.6"/><path d="M25.4 8.4 A10.6 10.6 0 0 1 25.4 23.6"/>',
    play: `<circle cx="16" cy="16" r="${ring}"/><path d="M27 9.4 V2.6 c2 .4 3 1.6 2.8 3.6"/><ellipse cx="24.9" cy="9.7" rx="2.3" ry="1.8" fill="FILL"/>`,
  }[kind];
  const layer = (colour, width) => `<g fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">`
    + `${parts.replace('FILL', colour)}<circle cx="16" cy="16" r="${dot}" fill="${colour}"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${layer('rgba(0,0,0,.6)', 4)}${layer('#fff', 1.8)}</svg>`;
}

const drawn = (kind, pressed = false) => `url("data:image/svg+xml,${encodeURIComponent(pointerSvg(kind, pressed))}") 16 16, pointer`;

// What to give the picture's `cursor` for each pointer.
export const CURSORS = {
  look: 'grab',
  looking: 'grabbing',
  walk: 'pointer',
  close: drawn('close'),
  play: drawn('play'),
  'play-held': drawn('play', true),
};

// ---------- the words ----------

const HOVER = {
  close: 'Move across it: it comes close to your ears',
  play: 'Press and hold to play it',
  sing: 'Rest here and it sings',
};

// The words beside the pointer (or above a finger), { text } or null.
//   awake     the thing under the pointer has woken
//   moved     the hand has moved since the press began to play
//   learned   the kinds the listener has already done (a Set): each is explained until then
//   play      a press plays notes in this session (a thing that comes close teaches that next)
//   input     'mouse' or 'touch' (a finger does not hover)
export function wordsFor({ over = null, awake = true, gesture = 'idle', held = null, moved = false, learned = new Set(), play = true, input = 'mouse' } = {}) {
  if (gesture === 'dragging') return null;
  if (gesture === 'holding') {
    if (moved || learned.has(held)) return null;
    return held === 'play' ? { text: 'Higher up is a higher note' } : null;
  }
  if (input === 'touch') return null;
  const kind = teaches(over, { learned, play });
  if (!HOVER[kind] || learned.has(kind)) return null;
  if (kind === 'sing' && !awake) return null;
  return { text: HOVER[kind] };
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
  //   hovered, held  the ids of the thing under the pointer (or the view) and of the one held
  //   teaching       the first-minute guide is running
  //   learned        the kinds the listener has done: their marks are no longer shown
  //   play           a press plays notes (a thing that comes close teaches that once it has)
  //   hidden         show none (the picture is dark, or a headset is on)
  update(things, { kindOf, project, hovered = null, held = null, teaching = false, learned = new Set(), play = false, hidden = false }) {
    for (const th of things) {
      const item = this.items.get(th.id);
      if (!item) continue;
      const kind = teaches(kindOf(th), { learned, play, held: held === th.id });
      if (kind !== item.kind) {
        item.kind = kind;
        item.el.className = kind ? `mark ${kind}` : 'mark';
        item.el.innerHTML = kind ? svgOf(kind) : '';
        item.on = false;
      }
      const at = hidden || !kind ? null : project(th.dir);
      const level = at ? markLevel(th, kind, { hovered: hovered === th.id, held: held === th.id, teaching, learned }) : 0;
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
