// The instruments, made live with the Web Audio API. Every one has a soft attack and a long,
// natural decay: nothing should startle.
//
// play(kind, ctx, out, t, midi, velocity, seconds) schedules one note at audio time t into `out`.

import { midiToHz } from './theory.js';

let noiseBuffer = null;
function noise(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const len = ctx.sampleRate * 2;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function osc(ctx, type, hz, t, stop) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(hz, t);
  o.start(t);
  o.stop(stop);
  return o;
}

function gainNode(ctx, value = 0) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

// Percussive envelope: quick rise to `peak`, exponential fall over `decay` seconds.
function strike(param, t, peak, decay, attack = 0.005) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(0, t + attack, decay / 4);
  return t + attack + decay * 1.6;
}

// Sustained envelope: slow rise, hold, slow fall.
function swell(param, t, peak, seconds, attack, release) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setValueAtTime(peak, t + Math.max(attack, seconds));
  param.setTargetAtTime(0, t + Math.max(attack, seconds), release / 4);
  return t + Math.max(attack, seconds) + release * 1.4;
}

function vibrato(ctx, target, hz, t, stop, depth = 0.004, rate = 5, delay = 0.25) {
  const lfo = osc(ctx, 'sine', rate, t, stop);
  const amount = ctx.createGain();
  amount.gain.setValueAtTime(0, t);
  amount.gain.linearRampToValueAtTime(hz * depth, t + delay + 0.4);
  lfo.connect(amount).connect(target);
}

const INSTRUMENTS = {
  // Glass bell: a slightly inharmonic FM tone that rings.
  glass(ctx, out, t, hz, vel) {
    const amp = gainNode(ctx);
    const end = strike(amp.gain, t, 0.32 * vel, 3.6, 0.004);
    const carrier = osc(ctx, 'sine', hz, t, end);
    const mod = osc(ctx, 'sine', hz * 3.5, t, end);
    const index = ctx.createGain();
    index.gain.setValueAtTime(hz * 1.6, t);
    index.gain.setTargetAtTime(hz * 0.05, t, 0.5);
    mod.connect(index).connect(carrier.frequency);
    const shimmer = osc(ctx, 'sine', hz * 2.76, t, end);
    const sg = gainNode(ctx);
    strike(sg.gain, t, 0.06 * vel, 1.2);
    carrier.connect(amp);
    shimmer.connect(sg).connect(amp);
    amp.connect(out);
  },

  // Kalimba: a round tine with a brief metallic overtone.
  kalimba(ctx, out, t, hz, vel) {
    const amp = gainNode(ctx);
    const end = strike(amp.gain, t, 0.36 * vel, 1.8, 0.003);
    osc(ctx, 'sine', hz, t, end).connect(amp);
    const tine = gainNode(ctx);
    strike(tine.gain, t, 0.12 * vel, 0.18, 0.002);
    osc(ctx, 'sine', hz * 5.4, t, t + 0.5).connect(tine).connect(amp);
    amp.connect(out);
  },

  // Marimba: wooden, short.
  marimba(ctx, out, t, hz, vel) {
    const amp = gainNode(ctx);
    const end = strike(amp.gain, t, 0.4 * vel, 1.1, 0.003);
    osc(ctx, 'sine', hz, t, end).connect(amp);
    const bar = gainNode(ctx);
    strike(bar.gain, t, 0.1 * vel, 0.25, 0.002);
    osc(ctx, 'sine', hz * 4, t, t + 0.6).connect(bar).connect(amp);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    amp.connect(lp).connect(out);
  },

  // Harp: a plucked string whose brightness fades as it rings.
  harp(ctx, out, t, hz, vel) {
    const amp = gainNode(ctx);
    const end = strike(amp.gain, t, 0.34 * vel, 2.8, 0.004);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(Math.min(9000, hz * 9), t);
    lp.frequency.setTargetAtTime(hz * 2, t, 0.35);
    osc(ctx, 'triangle', hz, t, end).connect(lp);
    const oct = gainNode(ctx, 0.25);
    osc(ctx, 'sine', hz * 2, t, end).connect(oct).connect(lp);
    lp.connect(amp).connect(out);
  },

  // Music box: high, delicate, quick.
  musicbox(ctx, out, t, hz, vel) {
    const amp = gainNode(ctx);
    const end = strike(amp.gain, t, 0.24 * vel, 1.4, 0.002);
    osc(ctx, 'sine', hz, t, end).connect(amp);
    const p = gainNode(ctx);
    strike(p.gain, t, 0.07 * vel, 0.3, 0.002);
    osc(ctx, 'sine', hz * 3.01, t, t + 0.8).connect(p).connect(amp);
    amp.connect(out);
  },

  // Flute: breathy, with a gentle vibrato that arrives after the note starts.
  flute(ctx, out, t, hz, vel, seconds = 0.8) {
    const amp = gainNode(ctx);
    const end = swell(amp.gain, t, 0.22 * vel, seconds, 0.09, 0.35);
    const tone = osc(ctx, 'sine', hz, t, end);
    vibrato(ctx, tone.frequency, hz, t, end, 0.005, 5.2, 0.3);
    tone.connect(amp);
    const body = gainNode(ctx, 0.18);
    osc(ctx, 'triangle', hz, t, end).connect(body).connect(amp);
    const air = ctx.createBufferSource();
    air.buffer = noise(ctx);
    air.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = hz * 2;
    bp.Q.value = 2.5;
    const breath = gainNode(ctx);
    swell(breath.gain, t, 0.05 * vel, seconds * 0.6, 0.06, 0.2);
    air.connect(bp).connect(breath).connect(amp);
    air.start(t, Math.random());
    air.stop(end);
    amp.connect(out);
  },

  // Soft choir: two slightly detuned voices through "ah" formants.
  choir(ctx, out, t, hz, vel, seconds = 3) {
    const amp = gainNode(ctx);
    const end = swell(amp.gain, t, 0.16 * vel, seconds, 1.1, 2.2);
    const mix = gainNode(ctx, 0.5);
    for (const cents of [-7, 6]) {
      const v = osc(ctx, 'sawtooth', hz * 2 ** (cents / 1200), t, end);
      vibrato(ctx, v.frequency, hz, t, end, 0.003, 4.6, 0.8);
      v.connect(mix);
    }
    for (const [f, q, g] of [[760, 7, 1], [1150, 8, 0.5], [2800, 10, 0.18]]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const fg = gainNode(ctx, g);
      mix.connect(bp).connect(fg).connect(amp);
    }
    amp.connect(out);
  },

  // Low strings: warm, slow to speak.
  strings(ctx, out, t, hz, vel, seconds = 2.5) {
    const amp = gainNode(ctx);
    const end = swell(amp.gain, t, 0.16 * vel, seconds, 0.7, 1.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(1400, hz * 5);
    lp.Q.value = 0.6;
    for (const cents of [-5, 5]) {
      const v = osc(ctx, 'sawtooth', hz * 2 ** (cents / 1200), t, end);
      vibrato(ctx, v.frequency, hz, t, end, 0.003, 5, 0.6);
      v.connect(lp);
    }
    lp.connect(amp).connect(out);
  },
};

// A DX7-style FM bell (the sound of much Japanese environmental music): a sine carrier with a
// quickly fading high "tine" and a slow, glassy 3.5:1 partial.
INSTRUMENTS.fmbell = function fmbell(ctx, out, t, hz, vel) {
  const amp = gainNode(ctx);
  const end = strike(amp.gain, t, 0.3 * vel, 4.5, 0.004);
  const carrier = osc(ctx, 'sine', hz, t, end);
  const tine = osc(ctx, 'sine', hz * 14, t, t + 0.4);
  const tineDepth = ctx.createGain();
  tineDepth.gain.setValueAtTime(hz * 0.9, t);
  tineDepth.gain.setTargetAtTime(0, t, 0.05);
  tine.connect(tineDepth).connect(carrier.frequency);
  const glass = osc(ctx, 'sine', hz * 3.5, t, end);
  const glassDepth = ctx.createGain();
  glassDepth.gain.setValueAtTime(hz * 0.35, t);
  glassDepth.gain.setTargetAtTime(hz * 0.05, t, 1.2);
  glass.connect(glassDepth).connect(carrier.frequency);
  carrier.connect(amp).connect(out);
};

export const KINDS = Object.keys(INSTRUMENTS);

// Instruments that hold a note for a given length; the others ring out by themselves.
export const SUSTAINED = new Set(['flute', 'choir', 'strings']);

// The synthesised stand-in for each recorded instrument, used until (or if) its samples load.
export const FALLBACK = {
  harp: 'harp', 'folk-harp': 'harp', strumstick: 'harp', 'psaltery-pluck': 'harp', piano: 'harp',
  kalimba: 'kalimba', mbira: 'kalimba',
  marimba: 'marimba', balafon: 'marimba', 'cello-pizz': 'marimba',
  vibes: 'glass', glock: 'musicbox', 'hand-chimes': 'glass',
  flute: 'flute', ocarina: 'flute', recorder: 'flute', 'recorder-stac': 'flute',
  cello: 'strings', violas: 'strings', violins: 'strings', horn: 'strings', clarinet: 'strings',
  'vibes-bowed': 'choir', 'psaltery-bowed': 'choir',
  fmbell: 'fmbell',
  'grand-piano': 'harp', 'dan-tranh': 'harp', 'tubular-bells': 'glass', harmonica: 'flute',
  oboe: 'flute', 'solo-violin': 'strings', 'muted-trumpet': 'strings',
};

export function play(kind, ctx, out, t, midi, velocity, seconds) {
  const fn = INSTRUMENTS[kind] || INSTRUMENTS.glass;
  fn(ctx, out, Math.max(t, ctx.currentTime), midiToHz(midi), Math.max(0, Math.min(1.5, velocity)), seconds);
}

// One note of the ambient pad: two slightly detuned saws, softened by a low-pass filter that opens
// a little as the note swells, over a sine an octave down. Slow to arrive, slow to leave.
export function ambientPad(ctx, out, t, midi, level, seconds) {
  const hz = midiToHz(midi);
  const amp = gainNode(ctx);
  const end = swell(amp.gain, t, level, seconds, 4, 7);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.setValueAtTime(Math.min(2400, hz * 2), t);
  lp.frequency.linearRampToValueAtTime(Math.min(4000, hz * 4), t + 4);
  lp.frequency.setTargetAtTime(Math.min(2400, hz * 2), t + seconds, 2);
  for (const cents of [-9, 8]) osc(ctx, 'sawtooth', hz * 2 ** (cents / 1200), t, end).connect(lp);
  const sub = gainNode(ctx, 0.5);
  osc(ctx, 'sine', hz / 2, t, end).connect(sub).connect(amp);
  const saws = gainNode(ctx, 0.22);
  lp.connect(saws).connect(amp);
  amp.connect(out);
}

// One note of the bed's pad: two detuned triangles and a soft sine an octave down.
export function padNote(ctx, out, t, midi, level, seconds) {
  const hz = midiToHz(midi);
  const amp = gainNode(ctx);
  const end = swell(amp.gain, t, level, seconds, 3, 4.5);
  for (const cents of [-8, 7]) osc(ctx, 'triangle', hz * 2 ** (cents / 1200), t, end).connect(amp);
  const sub = gainNode(ctx, 0.35);
  osc(ctx, 'sine', hz / 2, t, end).connect(sub).connect(amp);
  amp.connect(out);
}
