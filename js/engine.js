// The music, generated live with the Web Audio API.
//
//   the place   the video's own sound: most of it surrounds you; the parts that come from something
//               visible (the surf, the stream, birds) are placed at that thing and stay there as
//               you turn; looking at one brings it closer
//   bed         a pad (synthesised, or a string section) that changes chord once per 10-second
//               breath and swells with it, plus a low drone; its brightness follows the picture
//   groove      each scene's own accompaniment pattern (a plucked figure, a shaker, piano arpeggios)
//   things      one voice per thing in the scene, placed in 3D at the thing's direction. The thing
//               you look at is louder, brighter and drier; the others recede.
//   events      answers to moments in the video (a wave, a bird call), placed on the beat
//
// Everything is scheduled a little ahead on the audio clock, one sixteenth note at a time.

import {
  STEP, PHRASE, PHRASE_STEPS, INHALE, pentaMidi, chordAt, fitToChord, vary, sparse, harmonyLine, seeded,
} from './theory.js';
import { phaseAt } from './score.js';
import { play as synthPlay, padNote, SUSTAINED, FALLBACK } from './synth.js';
import { SampleBank } from './sampler.js';

const LOOKAHEAD = 0.3; // seconds scheduled in advance
const START_DELAY = 0.15;
const BED_FROM_PHRASE = 1; // the first breath is the place alone
const DISTANCE = 3; // metres from the listener to every voice
const SIXTEENTH = STEP / 2;
const STEPS = PHRASE_STEPS * 2; // sixteenths per phrase
const SURROUND = 0.6; // level of the place's sound that surrounds the listener, unplaced

// Every instrument a scene needs, so they can be loaded before it starts.
export function instrumentsOf(scene) {
  const ids = new Set(scene.things.map((t) => t.instrument));
  for (const g of scene.groove || []) ids.add(g.instrument);
  for (const ev of scene.events || []) {
    if (ev.instrument) ids.add(ev.instrument);
    if (ev.texture) ids.add(ev.texture);
  }
  if (scene.pad === 'strings') ['cello', 'violas', 'violins'].forEach((id) => ids.add(id));
  return [...ids];
}

export class MusicEngine {
  constructor() {
    this.ctx = null;
    this.timer = 0;
    this.counts = {};
    this.bank = new SampleBank();
  }

  // Loads a scene's instruments; can run before audio is unlocked.
  prepare(scene, onProgress) {
    return this.bank.load(instrumentsOf(scene), onProgress).catch((err) => console.warn(err));
  }

  // Call synchronously inside the tap or click that starts the session (browsers only allow
  // audio after a user gesture). Returns a promise that resolves once audio is running.
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
      this.#buildBus();
    }
    return this.ctx.state === 'running' ? Promise.resolve() : this.ctx.resume();
  }

  get running() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  // Routes the video's own sound through the graph. Also call inside the gesture. Returns the
  // source node for analysis, or null if the browser refuses (the video then plays its sound itself).
  attachVideo(video) {
    if (video.audioSource) return video.audioSource;
    try {
      video.audioSource = this.ctx.createMediaElementSource(video);
      video.audioSource.connect(this.placeIn);
      return video.audioSource;
    } catch (err) {
      console.warn('The video sound cannot be analysed here:', err);
      return null;
    }
  }

  #buildBus() {
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 14;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.02;
    comp.release.value = 0.4;
    this.master.connect(comp).connect(c.destination);

    this.reverb = c.createConvolver();
    this.reverb.buffer = this.#impulse(4.6);
    const wet = c.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.master);

    this.placeIn = c.createGain(); // the video's sound arrives here
    this.ambience = c.createGain(); // ...and leaves, placed in the scene, through here
    this.ambience.gain.value = 0;
    this.ambience.connect(this.master);
  }

  // A dark, diffuse reverb tail made from decaying, gently low-passed noise.
  #impulse(seconds) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += 0.35 * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.exp((-6.9 * i) / len) * (i < c.sampleRate * 0.01 ? i / (c.sampleRate * 0.01) : 1);
      }
    }
    return buf;
  }

  // HRTF for point sources (the voices); equal-power for the place's two broad channels, whose
  // left–right movement as you turn must be clear across the whole spectrum.
  #panner(dir, model = 'HRTF') {
    const p = this.ctx.createPanner();
    p.panningModel = model;
    p.distanceModel = 'linear';
    p.refDistance = 1;
    p.maxDistance = 1000;
    p.rolloffFactor = 0;
    const [x, y, z] = [dir.x * DISTANCE, dir.y * DISTANCE, dir.z * DISTANCE];
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else {
      p.setPosition(x, y, z);
    }
    return p;
  }

  // The place's sound. The recordings carry little left–right information of their own (two are
  // mono), so most of it surrounds the listener, unplaced and unmoved by turning. Only the parts
  // that come from something visible (the surf, the stream, birds in the canopy) are placed at that
  // thing, where they stay as you turn. Looking at one brings it closer.
  #buildPlace(scene, things) {
    const c = this.ctx;
    for (const n of this.placeNodes || []) n.disconnect();
    this.placeIn.disconnect();
    const bus = c.createGain();
    bus.connect(this.ambience);
    this.surround = c.createGain();
    this.surround.gain.value = SURROUND;
    this.placeIn.connect(this.surround).connect(bus);
    const split = c.createChannelSplitter(2);
    this.placeIn.connect(split);
    const mono = c.createGain();
    mono.gain.value = 0.5;
    split.connect(mono, 0);
    split.connect(mono, 1);
    const nodes = [bus, this.surround, split, mono];
    this.place = {};
    for (const z of scene.listen || []) {
      const th = things.find((x) => x.id === z.thing);
      if (!th) continue;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = z.band[0];
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = z.band[1];
      const base = z.base ?? 0.5;
      const g = c.createGain();
      g.gain.value = base;
      // Low bands are placed by level (equal-power), because a head's shadow barely changes low
      // frequencies and HRTF alone would leave their side unclear; higher bands use HRTF.
      const p = this.#panner(th.dir, z.band[1] <= 2000 ? 'equalpower' : 'HRTF');
      mono.connect(hp).connect(lp).connect(g).connect(p).connect(bus);
      this.place[z.thing] = { gain: g, panner: p, base, max: z.gain, level: 0 };
      nodes.push(hp, lp, g, p);
    }
    this.placeNodes = nodes;
  }

  // Starts a session. `things` are the state objects from score.js (the engine reads their state);
  // `tl` is the session timeline. Levels multiply the scene's own mix.
  start(scene, things, tl, { seed = Date.now(), musicLevel = 1, ambienceLevel = 1 } = {}) {
    this.stop();
    const c = this.ctx;
    const now = c.currentTime;
    Object.assign(this, { scene, things, tl, musicLevel });
    this.rand = seeded(seed);
    this.ladder = 0;
    this.counts = {};
    this.queue = [];
    this.t0 = now + START_DELAY;
    this.step = 0;
    this.nextStepTime = this.t0;
    this.chord = scene.progressions[0][0];
    this.swing = scene.swing || 0;

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0, now);
    this.master.gain.linearRampToValueAtTime(0.9, now + 4);
    this.ambience.gain.cancelScheduledValues(now);
    this.ambience.gain.setValueAtTime(scene.ambience * ambienceLevel, now);
    this.#buildPlace(scene, things);

    // Bed: pad notes → filter (brightness) → swell (breath) → out
    this.bedFilter = c.createBiquadFilter();
    this.bedFilter.type = 'lowpass';
    this.bedFilter.Q.value = 0.5;
    this.bedFilter.frequency.value = 700;
    this.bedSwell = c.createGain();
    this.bedSwell.gain.value = 0.6;
    this.bedOut = c.createGain();
    this.bedOut.gain.value = musicLevel;
    this.bedFilter.connect(this.bedSwell).connect(this.bedOut).connect(this.master);
    const bedSend = c.createGain();
    bedSend.gain.value = 0.3;
    this.bedOut.connect(bedSend).connect(this.reverb);

    // Drone: the tonic two octaves down and a fifth above it, entering slowly.
    const droneGain = c.createGain();
    droneGain.gain.setValueAtTime(0, now);
    droneGain.gain.linearRampToValueAtTime(scene.drone ?? 0.03, now + 14);
    droneGain.connect(this.bedOut);
    this.drone = [0, 7].map((s, i) => {
      const o = c.createOscillator();
      o.frequency.value = 440 * 2 ** ((scene.key - 24 + s - 69) / 12);
      const g = c.createGain();
      g.gain.value = i ? 0.4 : 1;
      o.connect(g).connect(droneGain);
      o.start(now);
      return o;
    });

    // Voices: input → focus filter → focus gain → 3D panner → out, with a focus-dependent reverb send.
    this.voicesOut = c.createGain();
    this.voicesOut.gain.value = musicLevel;
    this.voicesOut.connect(this.master);
    this.voices = {};
    for (const th of things) {
      const input = c.createGain();
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      const gain = c.createGain();
      gain.gain.value = 0.45;
      const send = c.createGain();
      send.gain.value = 0.35;
      const panner = this.#panner(th.dir);
      input.connect(filter).connect(gain).connect(panner).connect(this.voicesOut);
      gain.connect(send).connect(this.reverb);
      this.voices[th.id] = { input, filter, gain, send, panner, focus: 0 };
      th.voice = null;
      th.echo = null;
      th.glint = -1;
      th.motion = 0;
    }

    // Groove: each pattern plays from its own place (or from all around if it has none).
    this.grooves = (scene.groove || []).map((g) => {
      const input = c.createGain();
      input.gain.value = 0;
      const th = g.at && things.find((x) => x.id === g.at);
      if (th) input.connect(this.#panner(th.dir)).connect(this.voicesOut);
      else input.connect(this.voicesOut);
      const send = c.createGain();
      send.gain.value = 0.25;
      input.connect(send).connect(this.reverb);
      return { def: g, input };
    });

    this.timer = setInterval(() => this.pump(), 40);
    this.pump();
  }

  // Seconds since the session started, on the audio clock.
  sessionTime() {
    return this.ctx && this.t0 != null ? this.ctx.currentTime - this.t0 : -1;
  }

  // The listener stays at the centre and turns with the head.
  setListener(forward, up) {
    if (!this.running) return;
    const L = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (L.forwardX) {
      L.forwardX.setTargetAtTime(forward.x, now, 0.02);
      L.forwardY.setTargetAtTime(forward.y, now, 0.02);
      L.forwardZ.setTargetAtTime(forward.z, now, 0.02);
      L.upX.setTargetAtTime(up.x, now, 0.02);
      L.upY.setTargetAtTime(up.y, now, 0.02);
      L.upZ.setTargetAtTime(up.z, now, 0.02);
    } else {
      L.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  // How much each thing is attended to (0–1), a few times a second: the attended voice comes
  // close (louder, brighter, drier), the rest recede, and the place's sound from that direction
  // is brought forward.
  attend(attention) {
    if (!this.voices || !this.running) return;
    const now = this.ctx.currentTime;
    for (const [id, v] of Object.entries(this.voices)) {
      const f = Math.max(0, Math.min(1, attention[id] || 0));
      if (Math.abs(f - v.focus) < 0.02) continue;
      v.focus = f;
      v.filter.frequency.setTargetAtTime(1600 * 2 ** (f * 3.4), now, 0.12);
      v.gain.gain.setTargetAtTime(0.4 + 0.6 * f, now, 0.12);
      v.send.gain.setTargetAtTime(0.4 - 0.28 * f, now, 0.2);
    }
    let most = 0;
    for (const [id, z] of Object.entries(this.place || {})) {
      const f = Math.max(0, Math.min(1, attention[id] || 0));
      most = Math.max(most, f);
      if (Math.abs(f - z.level) < 0.02) continue;
      z.level = f;
      z.gain.gain.setTargetAtTime(z.base + z.max * f * f, now, 0.25);
    }
    if (this.surround) this.surround.gain.setTargetAtTime(SURROUND * (1 - 0.25 * most), now, 0.3);
  }

  // 0 (dark) to 1 (bright): opens the bed's filter.
  setBrightness(b) {
    if (!this.bedFilter) return;
    const hz = 380 * 2 ** (Math.max(0, Math.min(1, b)) * 2.6);
    this.bedFilter.frequency.setTargetAtTime(hz, this.ctx.currentTime, 1.5);
  }

  // Which progression the next breath uses (scenes with a ladder).
  setLadder(level) {
    this.ladder = Math.max(0, Math.min(this.scene.progressions.length - 1, level));
  }

  // A moment found in the video: played on the next step.
  event(kind, strength, thingId) {
    this.counts[kind] = (this.counts[kind] || 0) + 1;
    this.queue.push({ kind, strength, thingId });
  }

  // Called when a thing changes state (see score.js).
  onAction(th, action) {
    if (action === 'wake') th.glintNow = true;
    if (action === 'notice') th.noticeNow = true;
    if (action === 'sing') th.voice = { line: vary(th.def.motif, 0), harm: null, cursor: 0, active: true };
    // On 'rest' the current phrase plays to its end (see #thingStep).
  }

  fadeOut(seconds = 6) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + seconds);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
    if (this.drone) for (const o of this.drone) try { o.stop(); } catch { /* already stopped */ }
    this.drone = null;
    for (const node of [this.bedOut, this.voicesOut]) node?.disconnect();
  }

  // ---------- scheduling ----------

  // Schedules everything due in the next LOOKAHEAD seconds. Called by the timer (and by tests).
  pump() {
    if (!this.running || !this.scene) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD;
    while (this.nextStepTime < horizon) {
      const swung = this.step % 2 ? this.swing * SIXTEENTH : 0;
      this.#step(this.step, this.nextStepTime + swung);
      this.step++;
      this.nextStepTime += SIXTEENTH;
    }
  }

  #play(kind, out, t, midi, velocity, seconds) {
    if (this.bank.play(kind, this.ctx, out, t, midi, velocity, seconds)) return;
    synthPlay(FALLBACK[kind] || kind, this.ctx, out, t, midi, velocity, seconds);
  }

  #sustained(kind) {
    return this.bank.info(kind)?.sustain || SUSTAINED.has(FALLBACK[kind] || kind);
  }

  #step(n, t) {
    const s = n % STEPS;
    const phase = phaseAt(t - this.t0, this.tl);
    if (phase === 'end') return;
    if (s === 0) this.#phrase(Math.floor(n / STEPS), t, phase);
    this.#groove(s % 16, t, phase);
    for (const th of this.things) {
      if (th.noticeNow) this.#notice(th, t);
      if (s % 2 === 0) this.#thingStep(th, s / 2, t, phase);
    }
    while (this.queue.length) this.#playEvent(this.queue.shift(), t, phase);
  }

  #phrase(index, t, phase) {
    const scene = this.scene;
    this.chord = phase === 'settle' ? scene.home : chordAt(scene.progressions[this.ladder], index);
    const sessionT = t - this.t0;
    if (index >= BED_FROM_PHRASE) {
      // Quieter as the session settles; the last breath is left to the place.
      const left = this.tl.total - sessionT;
      const fade = phase === 'settle' ? Math.max(0, Math.min(1, (left - 6) / 30)) : 1;
      if (fade > 0) this.#bed(t, fade);
    }
    // The breath: swell for INHALE seconds, then fall. The bed steps back while things sing.
    const singing = this.things.filter((th) => th.state === 'singing').length;
    const room = 1 - 0.3 * Math.min(1, singing);
    this.bedSwell.gain.setTargetAtTime(1 * room, t, 1.2);
    this.bedSwell.gain.setTargetAtTime(0.55 * room, t + INHALE, 1.8);

    for (const th of this.things) {
      th.echo = null;
      th.glint = -1;
      if (th.state === 'remembered' && !th.voice?.active && this.rand() < 0.3 + 0.7 * th.memory) {
        th.echo = sparse(vary(th.def.motif, th.phrases + 1, this.rand), this.rand);
        th.echoLevel = 0.34 * th.memory;
      }
      if (th.state === 'stirring' && phase === 'awaken' && this.rand() < 0.45 + 0.5 * (th.motion || 0)) {
        th.glint = 2 + Math.floor(this.rand() * 12);
      }
    }
  }

  #bed(t, fade) {
    const scene = this.scene;
    const notes = this.chord.map((s) => scene.key - 12 + s).sort((a, b) => a - b);
    if (scene.pad === 'strings' && this.bank.has('violas')) {
      const level = 0.16 * fade;
      notes.forEach((midi, i) => {
        const kind = i === 0 ? 'cello' : 'violas';
        this.#play(kind, this.bedFilter, t, i === 0 ? midi - 12 : midi, level, PHRASE + 1.2);
      });
      if (this.ladder >= 2) this.#play('violins', this.bedFilter, t, notes[notes.length - 1] + 12, level * 0.8, PHRASE + 1.2);
    } else {
      const level = (scene.padLevel ?? 0.026) * fade;
      for (const midi of notes) padNote(this.ctx, this.bedFilter, t, midi, level, PHRASE + 1.5);
    }
  }

  // The scene's accompaniment: plays while things are awake, fading as the session settles.
  #groove(s16, t, phase) {
    if (!this.grooves.length) return;
    const st = t - this.t0;
    let level = 0;
    if (phase === 'awaken') level = Math.min(1, (st - this.tl.arrive) / 10);
    else if (phase === 'settle') level = Math.max(0, 1 - (st - this.tl.settleAt) / 14);
    if (level <= 0) return;
    const sorted = [...this.chord].sort((a, b) => a - b);
    for (const g of this.grooves) {
      const val = g.def.pattern[s16];
      if (val == null) continue;
      const accent = s16 % 4 === 0 ? 1 : 0.72;
      const vel = g.def.level * level * accent * (0.9 + 0.2 * this.rand());
      g.input.gain.value = 1;
      if (g.def.unpitched) {
        this.bank.hit(g.def.instrument, this.ctx, g.input, t, val, vel);
      } else {
        const oct = Math.floor(val / sorted.length);
        const midi = this.scene.key + 12 * ((g.def.octave || 0) + oct) + sorted[val % sorted.length];
        this.#play(g.def.instrument, g.input, t, midi, vel, this.#sustained(g.def.instrument) ? STEP * 1.8 : undefined);
      }
    }
  }

  // A thing has just been looked at: it answers at once with the opening of its motif.
  #notice(th, t) {
    th.noticeNow = false;
    if (th.voice?.active) return;
    const notes = th.def.motif.filter((d) => d != null).slice(0, 2);
    notes.forEach((d, i) => this.#note(th, d + (i ? 0 : 0), t + i * SIXTEENTH, 1, 0.5, null, 0));
  }

  #thingStep(th, s, t, phase) {
    if (th.glintNow) {
      th.glintNow = false;
      if (!th.voice?.active) this.#note(th, firstNote(th.def.motif), t, s, 0.3, null, 0);
    }
    const v = th.voice;
    if (v?.active) {
      const singing = th.state === 'singing';
      const level = (singing ? 0.7 : 0.55) * (0.72 + 0.1 * Math.min(th.phrases, 3));
      const d = v.line[v.cursor];
      if (d != null) {
        this.#note(th, d, t, s, level, v.line, v.cursor);
        if (v.harm?.[v.cursor] != null) this.#note(th, v.harm[v.cursor], t, s, level * 0.5, v.harm, v.cursor);
      }
      v.cursor++;
      if (v.cursor >= PHRASE_STEPS) {
        v.cursor = 0;
        if (singing && phase === 'awaken') {
          th.phrases++;
          v.line = vary(th.def.motif, th.phrases, this.rand);
          v.harm = th.phrases >= 2 ? harmonyLine(v.line) : null;
        } else {
          v.active = false;
        }
      }
      return;
    }
    if (th.echo?.[s] != null) this.#note(th, th.echo[s], t, s, th.echoLevel, th.echo, s);
    if (th.glint === s) this.#note(th, firstNote(th.def.motif), t, s, 0.22, null, 0);
  }

  // One note of a thing's line, fitted to the chord and given a length up to the next note.
  #note(th, degree, t, s, velocity, line, index) {
    const def = th.def;
    const base = this.scene.key + 12 * (def.octave || 0);
    const midi = fitToChord(pentaMidi(base, degree), this.scene.key, this.chord, s % 4 === 0);
    let steps = 1;
    if (line) {
      const cap = this.#sustained(def.instrument) ? 8 : 4;
      while (steps < cap && index + steps < line.length && line[index + steps] == null) steps++;
    }
    const seconds = this.#sustained(def.instrument) ? steps * STEP * 0.95 : undefined;
    this.#play(def.instrument, this.voices[th.id].input, t, midi, velocity * (def.gain || 1), seconds);
  }

  #playEvent(ev, t, phase) {
    const th = this.things.find((x) => x.id === ev.thingId);
    if (!th || phase === 'end') return;
    const spec = (this.scene.events || []).find((e) => e.kind === ev.kind) || {};
    const scale = phase === 'arrive' ? 0.7 : phase === 'settle' ? 0.5 : 1;
    const out = this.voices[th.id].input;
    const key = this.scene.key + 12 * (th.def.octave || 0);
    const fit = (d) => fitToChord(pentaMidi(key, d), this.scene.key, this.chord, false);

    // The bed leans into every event a little.
    this.bedSwell.gain.setTargetAtTime(1.15, t, 0.5);
    this.bedSwell.gain.setTargetAtTime(0.7, t + 1.8, 2);
    if (spec.texture) this.bank.hit(spec.texture, this.ctx, out, t, Math.floor(this.rand() * 3), 0.35 * ev.strength * scale);
    if (th.voice?.active) return; // a singing thing is not interrupted

    if (ev.kind === 'wave') {
      const start = Math.floor(this.rand() * 3);
      for (let i = 0; i < 6; i++) {
        const vel = (0.22 + 0.3 * ev.strength) * scale * (1 - i * 0.09);
        this.#play(spec.instrument || 'harp', out, t + i * 0.12, fit(start + i), vel);
      }
    } else if (ev.kind === 'bird') {
      const notes = th.def.motif.filter((d) => d != null);
      const from = Math.floor(this.rand() * Math.max(1, notes.length - 2));
      notes.slice(from, from + 3).forEach((d, i) => {
        this.#play(spec.instrument || 'flute', out, t + i * SIXTEENTH, fit(d + 5), (0.3 + 0.25 * ev.strength) * scale, 0.3);
      });
    } else if (ev.kind === 'ripple') {
      const start = 4 + Math.floor(this.rand() * 2);
      for (let i = 0; i < 3; i++) this.#play(spec.instrument || 'harp', out, t + i * 0.16, fit(start - i), (0.2 + 0.2 * ev.strength) * scale);
    }
  }
}

function firstNote(motif) {
  return motif.find((d) => d != null) ?? 0;
}
