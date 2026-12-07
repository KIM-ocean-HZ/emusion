// How a session unfolds, and how each thing in the scene responds to attention.
//
// A session has three parts:
//   arrive   the place, then the bed; nothing wakes yet
//   awaken   things wake one at a time and can be sung to life by looking at them
//   settle   nothing new wakes or sings; voices fade into memory; the harmony comes home
//
// Each thing moves between states:
//   asleep → stirring (its waking time arrives) → singing (just under a second of attention)
//   singing → remembered (attention moves away) → stirring (its memory fades)
// A woken thing also answers the moment the gaze lands on it ('notice'), before it sings, and a
// sleeping one stirs faintly ('stir'), so that pointing at anything is never met with silence.
//
// The guide performs a written arrangement instead (arrange): who sings when is in the score, and
// the same every time.

export const DWELL = 0.9; // seconds of attention before a thing sings
const NOTICE = 0.5; // attention at which a woken thing notices the gaze
const NOTICE_AGAIN = 4; // seconds before the same thing answers a glance again
const STIR_AGAIN = 3; // seconds before a sleeping thing stirs again
const ATTEND = 0.6; // attention counted towards the dwell
const RELEASE = 0.35; // below this, a singing thing starts to let go
const LET_GO = 0.8; // seconds below RELEASE before it stops singing
const SMOOTH = 0.3; // seconds: smoothing of raw attention
export const MAX_SINGING = 2;

export function timeline(total, { arrive = 30, settle = 35, gap = 14 } = {}) {
  return { total, arrive, settleAt: Math.max(arrive, total - settle), gap };
}

export function phaseAt(t, tl) {
  if (t < tl.arrive) return 'arrive';
  if (t < tl.settleAt) return 'awaken';
  if (t < tl.total) return 'settle';
  return 'end';
}

export function createThing(def, order, tl) {
  return {
    id: def.id,
    def,
    order,
    wakeAt: tl.arrive + order * tl.gap,
    state: 'asleep',
    att: 0, // smoothed attention, 0–1
    dwell: 0,
    away: 0,
    memory: 0, // 1 when it stops singing, fading towards 0
    phrases: 0, // phrases sung in the current spell, which drive its variations
    noticedAt: -Infinity,
    stirredAt: -Infinity,
    // For the session log:
    lookedSeconds: 0,
    sungAt: [],
  };
}

// Advances one thing by dt seconds. Returns 'wake', 'stir', 'notice', 'sing', 'rest' or null.
// `dwell` (seconds of attention before singing), `notice` (whether a woken thing answers a glance)
// and `stir` (whether a sleeping one does) come from the stress level.
export function stepThing(th, { dt, t, attention, phase, canSing, dwell = DWELL, notice = true, stir = true }) {
  const before = th.att;
  th.att += (attention - th.att) * (1 - Math.exp(-dt / SMOOTH));
  if (attention > 0.5) th.lookedSeconds += dt;

  if (th.state === 'asleep') {
    if (phase === 'awaken' && t >= th.wakeAt) {
      th.state = 'stirring';
      return 'wake';
    }
    if (stir && before < NOTICE && th.att >= NOTICE && t - th.stirredAt >= STIR_AGAIN) {
      th.stirredAt = t;
      return 'stir';
    }
    return null;
  }

  if (th.state === 'singing') {
    th.away = th.att < RELEASE || phase !== 'awaken' ? th.away + dt : 0;
    if (th.away >= LET_GO || phase === 'settle' || phase === 'end') {
      th.state = 'remembered';
      th.memory = 1;
      th.away = 0;
      return 'rest';
    }
    return null;
  }

  // stirring or remembered
  if (th.state === 'remembered') {
    th.memory *= Math.exp(-dt / (phase === 'awaken' ? 40 : 12));
    if (th.memory < 0.08) {
      th.state = 'stirring';
      th.memory = 0;
    }
  }
  th.dwell = th.att >= ATTEND && phase === 'awaken' ? th.dwell + dt : Math.max(0, th.dwell - 2 * dt);
  if (th.dwell >= dwell && canSing) {
    th.state = 'singing';
    th.dwell = 0;
    th.away = 0;
    th.phrases = 0;
    th.sungAt.push(Math.round(t));
    return 'sing';
  }
  if (notice && phase === 'awaken' && before < NOTICE && th.att >= NOTICE && t - th.noticedAt >= NOTICE_AGAIN) {
    th.noticedAt = t;
    return 'notice';
  }
  return null;
}

// Attention for the comparison condition without gaze: during the awaken part each woken thing
// in turn gets 14 s of full attention, then 8 s of none, whatever the viewer looks at.
export function scriptedAttention(things, t, tl, slot = 22, hold = 14) {
  const out = {};
  for (const th of things) out[th.id] = 0;
  if (t < tl.arrive || t >= tl.settleAt || !things.length) return out;
  const k = Math.floor((t - tl.arrive) / slot);
  const within = (t - tl.arrive) - k * slot;
  const th = things.find((x) => x.order === k % things.length);
  if (th && within < hold && th.state !== 'asleep') out[th.id] = 1;
  return out;
}

// Touching a sleeping thing wakes it (from the awaken part on, like any waking).
export function wakeNow(th, t) {
  th.wakeAt = Math.min(th.wakeAt, t);
}

// ---------- the written arrangement the guide performs ----------

export const ARRANGE = {
  lead: 4, // seconds a thing is awake before it first sings
  breath: 1.5, // seconds at the end of each section for the voices to let go (at most 12% of it)
  tail: 2, // seconds before the settle part by which the last voice has finished
};

// Who sings in each section, as indexes into the things in their waking order. One voice opens,
// a second answers, they join; new voices arrive; the fullest section comes about two thirds of
// the way through; the opening voice closes alone.
function sections(n, max) {
  const [A, B, C, D, E] = [0, 1, 2, 3, 4];
  if (n <= 1) return [[A], [A]];
  if (max <= 1) return n === 2 ? [[A], [B], [A], [B], [A]] : [...Array.from({ length: n }, (_, i) => [i]), [A]];
  if (n === 2) return [[A], [B], [A], [A, B], [B], [A]];
  if (n === 3) return [[A], [B], [A, B], [C], max >= 3 ? [A, B, C] : [B, C], [A, C], [A]];
  if (n === 4) return [[A], [B], [A, B], [C], [C, D], max >= 3 ? [A, C, D] : [B, D], [A, D], [A]];
  return [[A], [B], [A, B], [C], [C, D], max >= 3 ? [B, D, E] : [D, E], [A, E], [A]];
}

// The arrangement for these things and this session: [{ id, from, to }], in seconds of the
// session, in order of entry. A thing that sings in two sections running sings through.
//
// `plan` writes the sections out instead, as the ids of the things that sing in each (a node of a
// walk does: js/walks.js). A thing this level does not wake is left out, and a section left empty
// is dropped: the others share the time. A section with more voices than the level allows keeps
// the ones just arriving (then the first named), so that where a calmer listener hears a second
// voice join the first, a stressed one hears it take over.
export function arrange(things, tl, { maxSinging = MAX_SINGING, plan: written = null } = {}) {
  const own = [];
  let before = [];
  for (const set of written || []) {
    const here = set.map((id) => things.findIndex((th) => th.id === id)).filter((i) => i >= 0);
    const kept = [...here.filter((i) => !before.includes(i)), ...here.filter((i) => before.includes(i))].slice(0, maxSinging);
    if (!kept.length) continue;
    own.push(here.length > maxSinging ? kept : here);
    before = own[own.length - 1];
  }
  const plan = own.length ? own : sections(things.length, maxSinging);
  const start = tl.arrive + ARRANGE.lead;
  const slot = (tl.settleAt - ARRANGE.tail - start) / plan.length;
  const breath = Math.min(ARRANGE.breath, 0.12 * slot);
  const cues = [];
  plan.forEach((set, k) => {
    const from = start + k * slot;
    const to = from + slot - breath;
    for (const i of set) {
      const id = things[i].id;
      const running = cues.findLast((c) => c.id === id);
      if (running && from - running.to <= breath + 1e-9) running.to = to;
      else cues.push({ id, from, to });
    }
  });
  return cues.sort((a, b) => a.from - b.from);
}

// Sets each thing to wake a little before its first cue (the first as the arrive part ends).
export function wakeForArrangement(things, cues, tl) {
  for (const th of things) {
    const first = Math.min(Infinity, ...cues.filter((c) => c.id === th.id).map((c) => c.from));
    th.wakeAt = Math.max(tl.arrive, first - ARRANGE.lead);
  }
}

// The attention the arrangement gives at time t: all of it to the things whose turn it is.
export function arrangedAttention(cues, things, t) {
  const out = {};
  for (const th of things) out[th.id] = 0;
  for (const c of cues) if (c.from <= t && t < c.to) out[c.id] = 1;
  return out;
}

// ---------- a guided walk ----------

export const WALK = {
  stay: 45, // the least seconds the guide spends at a node
};

// Where the guide is when, in a place that can be walked through: the awaken part shared equally
// between the nodes, in the order of the trail, as [{ node, from, to }] in seconds of the session.
// A short session goes less far, so that no stay is shorter than WALK.stay; the settle part is
// spent where the walk ends. Each node's own arrangement is written into its share (arrange, with
// { arrive: from, settleAt: to } for a timeline).
export function itinerary(nodes, tl, { stay = WALK.stay } = {}) {
  const span = tl.settleAt - tl.arrive;
  const n = Math.max(1, Math.min(nodes.length, Math.floor(span / stay)));
  return nodes.slice(0, n).map((node, i) => ({ node, from: tl.arrive + (i * span) / n, to: tl.arrive + ((i + 1) * span) / n }));
}
