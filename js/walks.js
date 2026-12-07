// Places to walk through: one place filmed from several spots, joined as street-level maps join
// their photographs. Each spot (a node) is a 360° video with its own things, sounds and score;
// a soft light on the path leads to the next. Walking on advances the piece: each node is a
// movement of it, so the trail is the score's time axis.
//
// A walk says:
//   shared   what all its nodes have in common, written as in js/scenes.js (key, pad, loops…)
//   nodes    the spots, in the order of the trail. Each is a scene like those in js/scenes.js
//            (video, things, sounds, progressions…) with, in addition:
//              nadir   how much of the bottom of the frame to veil (0–1 of its height): what
//                      stands under the camera, here the person who filmed, is not shown
//              face    where to look on starting here (u, 0–1 across the frame)
//              links   the ways on: { to, label, u, v, face }: the light's position on this
//                      node's frame, and where to look on arriving at the other one
//              arrangement   the sections the guide performs here (score.js arrange, `plan`):
//                      the ids of the things that sing in each. Few, and mostly things that fit
//                      in one picture: on a walk the walking is the movement, so the view rests.
//
// nodeScene(walk, id) gives a node as a complete scene, for everything that takes a scene.
//
// With "Guide me" the guide walks the trail: the awaken part is shared along it (stayAt), each
// node's sections are written into its share (stayCues), and when a stay ends the guide walks on.
// The listener can walk at any time; the guide then shares what is left along what remains.
//
// The first walk is Silver Falls State Park, Oregon: three fixed-camera stretches of one 85-minute
// video by 360 VR Explore, chosen (from 23 in it) because nobody walks past the camera in them.
// It is a public trail all the same: on the first stretch a few visitors stand beside the falls,
// small and far off, for its whole length. The person filming stands under the camera in all
// three, hence the veil. Positions were read off a frame of each stretch on 7 December 2026.
// Credited in `credit`, used for the presentation.

import { uvToDirection, angleBetween, smoothstep } from './geometry.js';
import { arrange, itinerary } from './score.js';

const _ = null;

export const WALKING = {
  out: 1.3, // seconds for the picture to fade to dark, pushing in: a step forward
  dark: 0.6, // seconds of dark at least (longer while the next video is not ready)
  in: 1.6, // seconds for the next place to appear
  push: 0.08, // how far the picture is pushed in by the time it is dark
  reach: 6, // degrees around a light that count as pointing at it
  gaze: 2.5, // seconds of looking at a light that walk on, in a headset
  lights: 6, // seconds after arriving before the lights on the path show
  least: 12, // seconds: a stay shorter than this has no arrangement
};

export const WALKS = [
  {
    id: 'silverfalls',
    title: 'Waterfall trail',
    place: 'Silver Falls, Oregon',
    walk: true,
    style: 'One piece in three movements: harp, vibraphone and horn on the trail; piano, bowed vibraphone and cello at the mouth of the cavern; chimes, violas and flute under the rock',
    credit: { by: '360 VR Explore', title: 'Silver Falls State Park in 8K VR 360° - Stand Beside Oregon’s Waterfalls in Stunning Autumn', url: 'https://www.youtube.com/watch?v=FyBTepOAAWM' },
    shared: {
      uhd: true,
      loop: true,
      key: 60, // C
      home: [0, 7, 12, 16],
      pad: { synth: 0.024 },
      drone: 0.025,
      swing: 0,
      ambience: 1.5,
      videoSound: 0.45, // the falls themselves, as recorded there: louder at each node nearer to them
      groove: [],
      events: [],
      loops: { instruments: ['vibes-bowed', 'horn'], notes: [4, 7, 2, 9, 5], octave: 0, periods: [19.7, 23.5, 25.9, 29.9, 31.3] },
      fragments: { instrument: 'harp', octave: 1, phrases: [[4, 2, 0], [5, 4], [7, 5, 4, 2], [2, 4]], periods: [33.1, 41.7, 37.3, 47.9] },
    },
    nodes: [
      {
        id: 'trail',
        title: 'On the trail',
        video: 'silver-a',
        nadir: 0.17,
        face: 0.62,
        progressions: [[[0, 7, 14, 16], [5, 9, 12, 16], [-3, 4, 7, 12], [-5, 2, 7, 11]]],
        things: [
          { id: 'falls', label: 'The falls across the canyon', u: 0.755, v: 0.5, r: 10, instrument: 'harp', octave: 0,
            motif: [4, _, 2, _, 0, _, _, _, 2, _, 4, _, 5, _, _, _] },
          { id: 'pool', label: 'The pool', u: 0.595, v: 0.67, r: 12, instrument: 'vibes', octave: 0, gain: 0.9,
            motif: [7, _, _, _, _, _, 5, _, _, _, 4, _, _, _, _, _] },
          { id: 'cliff', label: 'The grassy cliff', u: 0.16, v: 0.37, r: 16, instrument: 'horn', octave: -1, gain: 0.8,
            motif: [0, _, _, _, _, _, _, _, 2, _, _, _, _, _, _, _] },
        ],
        sounds: [
          { id: 'waterfall-far', level: 0.6, at: 'falls', band: [150, 2500], gain: 0.8 },
          { id: 'stream', level: 0.25, at: 'pool' },
          { id: 'wind-pines', level: 0.25 },
          { id: 'falling-leaves', level: 0.2, at: 'cliff' },
        ],
        links: [{ to: 'mouth', label: 'Walk on, towards the falls', u: 0.835, v: 0.57, face: 0.6 }],
        arrangement: [['falls'], ['falls', 'pool'], ['pool']],
      },
      {
        id: 'mouth',
        title: 'The mouth of the cavern',
        video: 'silver-b',
        nadir: 0.2,
        face: 0.6,
        progressions: [[[0, 7, 11, 16], [5, 9, 12, 16], [-3, 4, 7, 11], [-5, 0, 2, 7]]],
        things: [
          { id: 'falls', label: 'The falls', u: 0.67, v: 0.49, r: 12, instrument: 'grand-piano', octave: 0,
            motif: [4, 2, 0, _, 2, 4, 5, _, 4, _, 2, _, 0, _, _, _] },
          { id: 'pool', label: 'The pool below', u: 0.53, v: 0.69, r: 12, instrument: 'vibes-bowed', octave: 0, gain: 0.8,
            motif: [2, _, _, _, _, _, _, _, 4, _, _, _, 2, _, _, _] },
          { id: 'valley', label: 'The valley', u: 0.47, v: 0.46, r: 13, instrument: 'cello', octave: -1, gain: 0.8,
            motif: [0, _, _, _, 2, _, _, _, 1, _, _, _, 0, _, _, _] },
        ],
        sounds: [
          { id: 'waterfall', level: 0.85, at: 'falls', band: [150, 2500], gain: 0.8 },
          { id: 'stream-trickle', level: 0.2, at: 'pool' },
          { id: 'wind-pines', level: 0.15 },
          { id: 'chickadees', level: 0.1, at: 'valley' },
        ],
        links: [
          { to: 'cavern', label: 'Walk on, under the rock', u: 0.735, v: 0.57, face: 0.56 },
          { to: 'trail', label: 'Walk back to the trail', u: 0.29, v: 0.6, face: 0.53 },
        ],
        arrangement: [['falls'], ['falls', 'pool'], ['valley']],
      },
      {
        id: 'cavern',
        title: 'Under the rock, beside the falls',
        video: 'silver-c',
        nadir: 0.22,
        face: 0.6,
        progressions: [[[-3, 4, 7, 11], [5, 9, 12, 16], [-3, 4, 7, 12], [0, 7, 14, 16]]],
        things: [
          { id: 'curtain', label: 'The curtain of water', u: 0.56, v: 0.5, r: 12, instrument: 'hand-chimes', octave: 0, gain: 0.8,
            motif: [7, _, 5, _, 4, _, _, _, 5, _, 7, _, 9, _, _, _] },
          { id: 'wall', label: 'The mossy wall', u: 0.23, v: 0.45, r: 16, instrument: 'violas', octave: -1, gain: 0.7,
            motif: [0, _, _, _, _, _, _, _, -1, _, _, _, 0, _, _, _] },
          { id: 'maple', label: 'The maple', u: 0.79, v: 0.32, r: 14, instrument: 'flute', octave: 0, gain: 0.7,
            motif: [4, _, _, 5, _, _, 4, 2, _, _, 1, _, _, _, _, _] },
        ],
        sounds: [
          { id: 'waterfall-deep', level: 0.9, at: 'curtain', band: [100, 2500], gain: 0.8 },
          { id: 'waterfall', level: 0.35 },
          { id: 'stream-trickle', level: 0.3, at: 'wall' },
          { id: 'falling-leaves', level: 0.12, at: 'maple' },
        ],
        links: [{ to: 'mouth', label: 'Walk back to the mouth', u: 0.9, v: 0.56, face: 0.47 }],
        arrangement: [['curtain'], ['curtain', 'wall'], ['curtain']],
      },
    ],
  },
];

// A node as a complete scene: what the walk's nodes share, then the node's own. Its id is
// "<walk>/<node>".
export function nodeScene(walk, nodeId) {
  const node = walk.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error(`${walk.id} has no node ${nodeId}`);
  return { ...walk.shared, ...node, id: `${walk.id}/${node.id}`, node: node.id, walk: walk.id, place: walk.place, style: walk.style, credit: walk.credit };
}

// The start screen lists a walk like any place: by its first node.
export function walkAsPlace(walk) {
  return { ...nodeScene(walk, walk.nodes[0].id), id: walk.id, title: walk.title, nodes: walk.nodes.map((n) => n.id) };
}

// Every video file name the walks use (for the tool that makes them).
export const WALK_VIDEOS = WALKS.flatMap((w) => w.nodes.map((n) => ({ video: n.video, uhd: Boolean(n.uhd ?? w.shared.uhd), loop: Boolean(n.loop ?? w.shared.loop) })));

// ---------- walking ----------

// The light on the path that a direction points at (the nearest within `reach` degrees), or null.
export function linkAt(links, dir, reach = WALKING.reach) {
  let best = null;
  for (const link of links || []) {
    const a = angleBetween(dir, uvToDirection(link.u, link.v));
    if (a <= reach && (!best || a < best.a)) best = { link, a };
  }
  return best?.link || null;
}

// The picture during a walk, `x` seconds after it began. `arrived` is how long ago the next node's
// picture was ready, or null while it is not: until then the picture pushes in and fades to dark,
// and waits there. Returns { stage: 'out' | 'dark' | 'in' | 'done', fade (0–1), zoom (1 = none) }.
export function walkPicture(x, arrived = null) {
  const W = WALKING;
  if (arrived == null) {
    const k = smoothstep(0, W.out, x);
    return { stage: x < W.out ? 'out' : 'dark', fade: k, zoom: 1 + W.push * k };
  }
  // The step is completed on the other side: the new picture eases back from half the push.
  const k = smoothstep(0, W.in, arrived);
  return { stage: arrived < W.in ? 'in' : 'done', fade: 1 - k, zoom: 1 + 0.5 * W.push * (1 - k) };
}

// ---------- the guide walks the trail ----------

// The guide's stay at a node it reaches at time `t` (seconds of the session): { from, to, next }.
// The time left of the awaken part is shared equally along the rest of the trail, from this node
// to its end (score.js itinerary); `next` is the node it then walks on to, or null if it stays.
export function stayAt(walk, nodeId, t, tl) {
  const ids = walk.nodes.map((n) => n.id);
  const from = Math.max(t, tl.arrive);
  const parts = itinerary(ids.slice(Math.max(0, ids.indexOf(nodeId))), { arrive: from, settleAt: tl.settleAt });
  return { from, to: parts[0].to, next: parts[1]?.node ?? null };
}

// The written arrangement for a stay: the node's own sections, in the time of the stay.
// `things` are the things awake at this level, in the node's order.
export function stayCues(walk, nodeId, things, stay, { maxSinging } = {}) {
  if (!(stay.to - stay.from >= WALKING.least)) return [];
  const node = walk.nodes.find((n) => n.id === nodeId);
  return arrange(things, { arrive: stay.from, settleAt: stay.to }, { maxSinging, plan: node.arrangement });
}
