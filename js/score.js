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
// A woken thing also answers the moment the gaze lands on it ('notice'), before it sings.

export const DWELL = 0.9; // seconds of attention before a thing sings
const NOTICE = 0.5; // attention at which a woken thing notices the gaze
const NOTICE_AGAIN = 4; // seconds before the same thing answers a glance again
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
    // For the session log:
    lookedSeconds: 0,
    sungAt: [],
  };
}

// Advances one thing by dt seconds. Returns 'wake', 'notice', 'sing', 'rest' or null.
// `dwell` (seconds of attention before singing) and `notice` (whether glances are answered) come
// from the stress level.
export function stepThing(th, { dt, t, attention, phase, canSing, dwell = DWELL, notice = true }) {
  const before = th.att;
  th.att += (attention - th.att) * (1 - Math.exp(-dt / SMOOTH));
  if (attention > 0.5) th.lookedSeconds += dt;

  if (th.state === 'asleep') {
    if (phase === 'awaken' && t >= th.wakeAt) {
      th.state = 'stirring';
      return 'wake';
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
