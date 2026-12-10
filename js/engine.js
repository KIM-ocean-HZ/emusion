// The music and the nature sound, generated and mixed live with the Web Audio API.
//
// The music follows what ambient records that sit well with nature sound do (Brian Eno's Music for
// Airports and Thursday Afternoon, Hiroshi Yoshimura's Green, Marconi Union's Weightless):
//
//   bed         a warm pad, widened by a slow chorus, changing chord once per breath or more slowly,
//               voiced open (bass, fifths, added ninths); its brightness follows the picture
//   loops       Eno's tape-loop idea: a few single held notes, each repeating on its own period
//               (19.7 s, 23.5 s, 25.9 s…), so their combinations never repeat. Each comes from its
//               own place around you.
//   fragments   Yoshimura-like: a short figure on an FM bell or piano every half-minute or so, at
//               uneven intervals, never the same twice
//   things      one voice per thing in the scene, placed at the thing; the one you look at comes close.
//               A thing answers the listener directly too: at once when pointed at (onAction
//               'notice' and 'stir'), and note by note when it is played (playNow). While it
//               sings for the listener, the loops and fragments, which run by themselves, step back.
//   groove      a soft pulse for the calmer levels only
//   events      answers to moments in the video (a wave, a bird call)
//   space       a long, dark reverb and a tape echo whose repeats darken and waver
//   tempo       eases down across the session (as Weightless slows from about 60 to 50 bpm)
//
//   nature      the place's own sounds (js/sounds.js). One with a place is heard from its thing
//               (the wind in the palms from the palms) and comes forward when it is attended to;
//               the others surround the listener. Of the place's main recording only the band
//               that matches the visible source (the surf, the stream) is placed, split off with
//               a complementary crossover so that nothing is doubled
//
// Everything is scheduled a little ahead on the audio clock, one sixteenth note at a time.

import { BPM, PHRASE_STEPS, pentaMidi, chordAt, fitToChord, vary, sparse, harmonyLine, seeded, clockGrid, withPitches } from './theory.js';
import { phaseAt } from './score.js';
import { play as synthPlay, ambientPad, SUSTAINED, FALLBACK } from './synth.js';
import { SampleBank } from './sampler.js';
import { LEVELS, DEFAULT_LEVEL, simplifyChord, tempoAt } from './levels.js';
import { TOUCH, strokeGain, strokeTone, earsFor } from './feel.js';
import { uvToDirection } from './geometry.js';

const LOOKAHEAD = 0.3; // seconds scheduled in advance
const START_DELAY = 0.15;
const DISTANCE = 3; // metres from the listener to every placed sound
const STEPS = PHRASE_STEPS * 2; // sixteenths per phrase (two bars)
const INHALE = 0.4; // share of each phrase over which the bed swells

// Every instrument a scene needs, so they can be loaded before it starts.
export function instrumentsOf(scene) {
  const ids = new Set(scene.things.map((t) => t.instrument));
  for (const g of scene.groove || []) ids.add(g.instrument);
  for (const ev of scene.events || []) {
    if (ev.instrument) ids.add(ev.instrument);
    if (ev.texture) ids.add(ev.texture);
  }
  for (const id of scene.loops?.instruments || []) ids.add(id);
  if (scene.fragments) ids.add(scene.fragments.instrument);
  if (scene.pad?.strings) ['cello', 'violas'].forEach((id) => ids.add(id));
  ids.delete('fmbell'); // synthesised
  return [...ids];
}

// Keeps a share of a line's notes (always its first), for sparser melodies.
function thin(line, share, rand) {
  if (share >= 1) return line;
  let first = true;
  return line.map((d) => {
    if (d == null) return null;
    if (first) { first = false; return d; }
    return rand() < share ? d : null;
  });
}

export class MusicEngine {
  constructor() {
    this.ctx = null;
    this.timer = 0;
    this.counts = {};
    this.bank = new SampleBank();
    this.natureSources = {};
    this.natureGains = {};
  }

  prepare(scene, onProgress) {
    return this.bank.load(instrumentsOf(scene), onProgress).catch((err) => console.warn(err));
  }

  // Call synchronously inside the tap or click that starts the session.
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

  // The video's own sound: always analysed, heard only as loud as the listener chooses.
  attachVideo(video) {
    if (video.audioSource) return video.audioSource;
    try {
      video.audioSource = this.ctx.createMediaElementSource(video);
      video.audioSource.connect(this.videoGain);
      return video.audioSource;
    } catch (err) {
      console.warn('The video sound cannot be analysed here:', err);
      return null;
    }
  }

  // A nature recording playing in an <audio> element (streamed, so long files cost little memory).
  attachNature(id, audio) {
    if (!this.natureSources[id]) this.natureSources[id] = this.ctx.createMediaElementSource(audio);
    return this.natureSources[id];
  }

  #buildBus() {
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 2;
    comp.attack.value = 0.05;
    comp.release.value = 0.6;
    this.master.connect(comp).connect(c.destination);

    // Music: everything musical, softened at the top like tape.
    this.music = c.createGain();
    const warmth = c.createBiquadFilter();
    warmth.type = 'highshelf';
    warmth.frequency.value = 7000;
    warmth.gain.value = -4;
    this.music.connect(warmth).connect(this.master);

    // Space: a long dark reverb and a wavering tape echo, both returning into the music.
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.#impulse(7);
    const wet = c.createGain();
    wet.gain.value = 0.6;
    this.reverb.connect(wet).connect(this.music);

    this.echo = c.createDelay(6);
    this.echo.delayTime.value = 1.875;
    const fb = c.createGain();
    fb.gain.value = 0.42;
    const darken = c.createBiquadFilter();
    darken.type = 'lowpass';
    darken.frequency.value = 2200;
    const thinLow = c.createBiquadFilter();
    thinLow.type = 'highpass';
    thinLow.frequency.value = 180;
    this.echo.connect(darken).connect(thinLow).connect(fb).connect(this.echo);
    const echoOut = c.createGain();
    echoOut.gain.value = 0.45;
    thinLow.connect(echoOut).connect(this.music);
    const echoToReverb = c.createGain();
    echoToReverb.gain.value = 0.3;
    echoOut.connect(echoToReverb).connect(this.reverb);
    const wow = c.createOscillator();
    wow.frequency.value = 0.27;
    const wowDepth = c.createGain();
    wowDepth.gain.value = 0.003;
    wow.connect(wowDepth).connect(this.echo.delayTime);
    wow.start();

    // Nature: the recordings, and the video's own sound.
    this.nature = c.createGain();
    this.nature.gain.value = 1;
    this.nature.connect(this.master);

    // Touch: a thing's own close-up recording, dry and near (js/feel.js). Nothing else is turned
    // down for it (the owner's decision), so it is made loud enough to stand above the music, and
    // held under a ceiling: whatever a recording still has above it is pressed flat at once. It
    // goes straight out, past the compressor that the music and the place share: through that, a
    // loud stroke would press them down after all.
    this.touchBus = c.createGain();
    this.touchBus.gain.value = TOUCH.level;
    this.touchLevel = 1; // the session's own setting (?touch=)
    this.touchShare = 1; // and the listener's share of it (the Sounds panel)
    this.touchLimit = c.createDynamicsCompressor();
    this.touchLimit.threshold.value = TOUCH.ceiling;
    this.touchLimit.knee.value = 0;
    this.touchLimit.ratio.value = 12;
    this.touchLimit.attack.value = 0.003;
    this.touchLimit.release.value = 0.25;
    // A compressor node also makes everything louder, by 0.6 of what it would take off a
    // full-scale sound: with no knee, 0.6 × 11 dB here. That is taken off again, so that under
    // the ceiling the touch is exactly as loud as it is set.
    this.touchTrim = c.createGain();
    this.touchTrim.gain.value = 10 ** ((0.6 * TOUCH.ceiling * (1 - 1 / this.touchLimit.ratio.value)) / 20);
    this.touchBus.connect(this.touchLimit).connect(this.touchTrim).connect(c.destination);
    this.touch = null;
    this.videoGain = c.createGain();
    this.videoGain.gain.value = 0;
    this.videoGain.connect(this.nature);
  }

  // A long, dark reverb: noise whose high frequencies die away faster than its lows, with a short
  // pre-delay, independently in each channel.
  #impulse(seconds) {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * seconds);
    const pre = Math.floor(c.sampleRate * 0.03);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const x = (i - pre) / (len - pre);
        const k = 0.6 * (1 - x) ** 2 + 0.04; // the filter closes as the tail goes on
        lp += k * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.exp(-6.2 * x) * Math.min(1, (i - pre) / (c.sampleRate * 0.02));
      }
    }
    return buf;
  }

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

  // A Linkwitz–Riley (24 dB/octave) filter: two Butterworth sections. Low and high halves at the
  // same frequency sum back to a flat response, so splitting a sound this way doubles nothing.
  #lr4(type, frequency) {
    const a = this.ctx.createBiquadFilter();
    const b = this.ctx.createBiquadFilter();
    for (const f of [a, b]) {
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = Math.SQRT1_2;
    }
    a.connect(b);
    return { input: a, output: b };
  }

  // Routes the nature recordings attached so far. `mix` maps recording ids (and 'video') to levels.
  #buildNature(scene, things, mix) {
    for (const n of this.natureNodes || []) n.disconnect();
    this.natureNodes = [];
    this.place = {};
    this.natureGains = {};
    for (const [id, src] of Object.entries(this.natureSources)) this.#routeNature(id, src, mix[id] ?? 0);
    this.videoGain.gain.value = mix.video ?? 0;
  }

  // One recording. Without a place in the scene's score it goes straight into the surrounding
  // nature bus. With a place (`at`) it is heard from its thing: whole, or, for the main recording
  // (`band`), only the band that belongs to the visible source, the rest surrounding.
  #routeNature(id, src, level) {
    const c = this.ctx;
    const nodes = this.natureNodes;
    src.disconnect();
    const g = c.createGain();
    g.gain.value = level;
    src.connect(g);
    this.natureGains[id] = g;
    nodes.push(g);
    const def = (this.scene?.sounds || []).find((x) => x.id === id);
    // The thing's direction comes from the score, so a sound keeps its place even at a level
    // where its thing does not wake.
    const at = def?.at && this.scene.things.find((x) => x.id === def.at);
    if (!at) {
      g.connect(this.nature);
      return;
    }
    const dir = uvToDirection(at.u, at.v);
    const mono = c.createGain();
    mono.channelCount = 1;
    mono.channelCountMode = 'explicit';
    mono.channelInterpretation = 'speakers';
    const placed = c.createGain();
    nodes.push(mono, placed);
    let p;
    let base;
    if (def.band) {
      const [lo, hi] = def.band;
      const below = this.#lr4('lowpass', lo);
      const above = this.#lr4('highpass', hi);
      g.connect(below.input);
      g.connect(above.input);
      below.output.connect(this.nature);
      above.output.connect(this.nature);
      const bandLo = this.#lr4('highpass', lo);
      const bandHi = this.#lr4('lowpass', hi);
      p = this.#panner(dir, hi <= 2000 ? 'equalpower' : 'HRTF');
      g.connect(bandLo.input);
      bandLo.output.connect(bandHi.input);
      bandHi.output.connect(mono);
      base = 1;
      nodes.push(below.input, below.output, above.input, above.output, bandLo.input, bandLo.output, bandHi.input, bandHi.output);
    } else {
      // A whole recording at its thing, with a little of it left all around so that it does
      // not sound like a loudspeaker standing in the scene.
      p = this.#panner(dir);
      const around = c.createGain();
      around.gain.value = 0.3;
      g.connect(around).connect(this.nature);
      g.connect(mono);
      base = 0.8;
      nodes.push(around);
    }
    placed.gain.value = base;
    mono.connect(placed).connect(p).connect(this.nature);
    nodes.push(p);
    (this.place[def.at] ||= []).push({ id, gain: placed, panner: p, base, max: def.gain ?? 0.5, level: 0 });
  }

  // A recording switched on during a session.
  addNature(id, audio, level) {
    const src = this.attachNature(id, audio);
    if (this.natureGains[id]) this.setNature(id, level);
    else if (this.scene) this.#routeNature(id, src, level);
  }

  setNature(id, level) {
    const now = this.ctx?.currentTime ?? 0;
    if (id === 'video') this.videoGain?.gain.setTargetAtTime(level, now, 0.3);
    else this.natureGains[id]?.gain.setTargetAtTime(level, now, 0.3);
  }

  // Starts a session. `things` are the state objects from score.js; `tl` the session timeline.
  // `clock`: seconds since the epoch, read now. When given (the live scene), the tempo stays at BPM
  // and the beat and the chords follow the world clock (see clockGrid in theory.js), so every
  // listener hears the same chord at the same moment. Session time still starts at 0.
  start(scene, things, tl, { seed = Date.now(), level = LEVELS[DEFAULT_LEVEL], mix = {}, musicLevel = 1, ambienceLevel = 1, touchLevel = 1, clock = null } = {}) {
    this.stop();
    const c = this.ctx;
    const now = c.currentTime;
    Object.assign(this, { scene, things, tl, level });
    this.lastListener = null;
    this.rand = seeded(seed);
    this.ladder = 0;
    this.counts = {};
    this.queue = [];
    this.t0 = now + START_DELAY;
    this.step = 0;
    this.nextStepTime = this.t0;
    this.phraseBase = 0;
    this.phraseNumber = null;
    this.fixedBpm = null;
    if (clock != null) {
      const grid = clockGrid(clock, now, this.t0, 15 / BPM);
      this.fixedBpm = BPM;
      this.phraseBase = grid.phraseBase;
      this.step = grid.firstStep;
      this.nextStepTime = grid.firstTime;
    }
    this.swing = scene.swing || 0;
    this.notes = []; // notes of things, for the picture to show as they sound (takeNotes)
    this.busy = 0;
    this.autoHold = 1;
    // The layers that run by themselves (loops, fragments) share a bus that steps back while a
    // thing sings for the listener, so that what the listener caused can be heard.
    this.auto = c.createGain();
    this.auto.gain.value = 1;
    this.auto.connect(this.music);
    this.scale = scene.scale || undefined; // the major pentatonic unless the scene says otherwise
    this.chordEvery = scene.chordEvery ?? level.music.chordEvery;
    this.chord = this.#shape(chordAt(scene.progressions[0], Math.floor(this.phraseBase / this.chordEvery)));

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0, now);
    this.master.gain.linearRampToValueAtTime(0.9, now + 5);
    this.music.gain.value = level.music.level * musicLevel;
    this.natureLevel = level.music.nature * ambienceLevel;
    this.touchLevel = touchLevel;
    this.touchShare = 1;
    this.touchBus.gain.value = TOUCH.level * touchLevel;
    this.nature.gain.value = this.natureLevel;
    this.#buildNature(scene, things, mix);

    // Bed: pad notes → filter (brightness) → swell (breath) → dry + chorus → music
    this.bedFilter = c.createBiquadFilter();
    this.bedFilter.type = 'lowpass';
    this.bedFilter.Q.value = 0.4;
    this.bedFilter.frequency.value = 900;
    this.bedSwell = c.createGain();
    this.bedSwell.gain.value = 0.7;
    this.bedOut = c.createGain();
    this.bedFilter.connect(this.bedSwell).connect(this.bedOut).connect(this.music);
    const merge = c.createChannelMerger(2);
    [[0.019, 0.17], [0.024, 0.23]].forEach(([time, rate], ch) => {
      const d = c.createDelay(0.1);
      d.delayTime.value = time;
      const lfo = c.createOscillator();
      lfo.frequency.value = rate;
      const depth = c.createGain();
      depth.gain.value = 0.004;
      lfo.connect(depth).connect(d.delayTime);
      lfo.start(now);
      this.bedSwell.connect(d).connect(merge, 0, ch);
    });
    const chorus = c.createGain();
    chorus.gain.value = 0.6;
    merge.connect(chorus).connect(this.bedOut);
    const bedSend = c.createGain();
    bedSend.gain.value = 0.35;
    this.bedOut.connect(bedSend).connect(this.reverb);

    // Drone: the tonic two octaves down and its fifth, entering slowly.
    const droneGain = c.createGain();
    droneGain.gain.setValueAtTime(0, now);
    droneGain.gain.linearRampToValueAtTime(scene.drone ?? 0.025, now + 16);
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

    this.voices = this.#makeVoices(things);
    this.retired = [];

    // Loops: single held notes on incommensurate periods, each from its own place around you.
    const L = scene.loops;
    const count = L ? Math.min(level.music.loops, L.notes.length) : 0;
    this.loops = [];
    for (let i = 0; i < count; i++) {
      const azimuth = (i * 137.5 + 30) * (Math.PI / 180); // golden-angle spread
      const elevation = (8 + 14 * this.rand()) * (Math.PI / 180);
      const dir = { x: Math.sin(azimuth) * Math.cos(elevation), y: Math.sin(elevation), z: -Math.cos(azimuth) * Math.cos(elevation) };
      const input = c.createGain();
      input.gain.value = 1;
      input.connect(this.#panner(dir)).connect(this.auto);
      const send = c.createGain();
      send.gain.value = 0.7;
      input.connect(send).connect(this.reverb);
      const echoSend = c.createGain();
      echoSend.gain.value = 0.3;
      input.connect(echoSend).connect(this.echo);
      this.loops.push({
        input,
        instrument: L.instruments[i % L.instruments.length],
        degree: L.notes[i],
        octave: L.octave ?? 0,
        period: L.periods[i % L.periods.length],
        next: this.t0 + tl.arrive * 0.35 + this.rand() * L.periods[i % L.periods.length],
      });
    }

    // Fragments: an occasional short figure, centred a little in front.
    this.fragments = null;
    if (scene.fragments && level.music.fragments) {
      const input = c.createGain();
      input.connect(this.#panner({ x: 0.3, y: 0.15, z: -0.94 })).connect(this.auto);
      const send = c.createGain();
      send.gain.value = 0.6;
      input.connect(send).connect(this.reverb);
      const echoSend = c.createGain();
      echoSend.gain.value = 0.4;
      input.connect(echoSend).connect(this.echo);
      this.fragments = { input, def: scene.fragments, k: 0, next: this.t0 + tl.arrive + 6 + 10 * this.rand() };
    }

    this.grooves = this.#makeGrooves(scene, things);

    this.timer = setInterval(() => this.pump(), 40);
    this.pump();
  }

  // Voices of things: input → focus filter → focus gain → 3D panner, with reverb and echo sends.
  #makeVoices(things) {
    const c = this.ctx;
    const voices = {};
    for (const th of things) {
      const input = c.createGain();
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      const gain = c.createGain();
      gain.gain.value = 0.45;
      const send = c.createGain();
      send.gain.value = 0.35;
      const echoSend = c.createGain();
      echoSend.gain.value = 0.18;
      const panner = this.#panner(th.dir);
      input.connect(filter).connect(gain).connect(panner).connect(this.music);
      gain.connect(send).connect(this.reverb);
      gain.connect(echoSend).connect(this.echo);
      voices[th.id] = { input, filter, gain, send, panner, focus: 0 };
      th.voice = null;
      th.echo = null;
      th.glint = -1;
      th.motion = 0;
    }
    return voices;
  }

  // Groove, for the calmer levels: each pattern from its own place.
  #makeGrooves(scene, things) {
    const c = this.ctx;
    if (!(this.level.music.groove > 0)) return [];
    return (scene.groove || []).map((g) => {
      const input = c.createGain();
      input.gain.value = 0;
      const th = g.at && things.find((x) => x.id === g.at);
      if (th) input.connect(this.#panner(th.dir)).connect(this.music);
      else input.connect(this.music);
      const send = c.createGain();
      send.gain.value = 0.3;
      input.connect(send).connect(this.reverb);
      return { def: g, input };
    });
  }

  // ---------- walking between the nodes of one place (js/walks.js) ----------

  // A walk begins: the place's recordings step right back (they are exchanged in the dark), and
  // the video's own sound goes silent with its picture. The music plays on.
  leaving(seconds = 1) {
    if (!this.nature) return;
    const now = this.ctx.currentTime;
    this.nature.gain.setTargetAtTime(0.08 * this.natureLevel, now, seconds / 3);
    this.videoGain.gain.setTargetAtTime(0, now, seconds / 4);
  }

  // The walk could not be made (the next video did not load): the place's sound comes back.
  stayed(mix = {}) {
    if (!this.nature) return;
    const now = this.ctx.currentTime;
    this.nature.gain.setTargetAtTime(this.natureLevel, now, 0.5);
    this.videoGain.gain.setTargetAtTime(mix.video ?? 0, now, 0.5);
  }

  // Arriving at another node. The clock, the tempo, the bed, the loops and the fragments go on;
  // the things, their voices, the harmony (from the next phrase) and the place's sounds become
  // the new node's. `things` are the new node's state objects, `mix` its sounds' levels.
  moveTo(scene, things, mix = {}) {
    const now = this.ctx.currentTime;
    // The things left behind let go: their voices fade, and are taken away a little later.
    const old = Object.values(this.voices || {});
    for (const v of old) v.gain.gain.setTargetAtTime(0, now, 0.6);
    this.retired.push({ at: now + 8, nodes: [...old.map((v) => v.panner), ...this.grooves.map((g) => g.input)] });
    Object.assign(this, { scene, things });
    this.swing = scene.swing || 0;
    this.scale = scene.scale || undefined;
    this.chordEvery = scene.chordEvery ?? this.level.music.chordEvery;
    this.ladder = 0;
    this.voices = this.#makeVoices(things);
    this.grooves = this.#makeGrooves(scene, things);
    this.#buildNature(scene, things, mix);
    // The new place's sounds rise as its picture appears.
    this.videoGain.gain.cancelScheduledValues(now);
    this.videoGain.gain.setValueAtTime(0, now);
    this.videoGain.gain.setTargetAtTime(mix.video ?? 0, now, 0.5);
    this.nature.gain.setTargetAtTime(this.natureLevel, now, 0.7);
  }

  sessionTime() {
    return this.ctx && this.t0 != null ? this.ctx.currentTime - this.t0 : -1;
  }

  bpmAt(t) {
    if (this.fixedBpm) return this.fixedBpm;
    return tempoAt(this.level, t - this.t0, this.tl.total);
  }

  // The listener turns with the view. Plain values, not automation: automating the listener makes
  // the browser work out every panner's direction for every sample, which with a dozen HRTF
  // panners at a 120 Hz frame rate costs the audio thread a great deal; the HRTF panner already
  // crossfades smoothly between directions. Changes under about a quarter of a degree are skipped.
  setListener(forward, up) {
    if (!this.running) return;
    const L = this.ctx.listener;
    const last = this.lastListener;
    if (last && Math.abs(last[0] - forward.x) + Math.abs(last[1] - forward.y) + Math.abs(last[2] - forward.z)
      + Math.abs(last[3] - up.x) + Math.abs(last[4] - up.y) + Math.abs(last[5] - up.z) < 0.004) return;
    this.lastListener = [forward.x, forward.y, forward.z, up.x, up.y, up.z];
    if (L.forwardX) {
      L.forwardX.value = forward.x;
      L.forwardY.value = forward.y;
      L.forwardZ.value = forward.z;
      L.upX.value = up.x;
      L.upY.value = up.y;
      L.upZ.value = up.z;
    } else {
      L.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  // How much each thing is attended to (0–1): the attended voice comes close (louder, brighter,
  // drier); the place's sound from that direction comes forward.
  attend(attention, { touching = false } = {}) {
    if (!this.voices || !this.running) return;
    const now = this.ctx.currentTime;
    const busy = touching ? 1 : Math.max(0, ...this.things.filter((th) => th.state === 'singing')
      .map((th) => Math.min(1, attention[th.id] || 0)));
    if (Math.abs(busy - this.busy) >= 0.05 || (busy === 0) !== (this.busy === 0)) {
      this.busy = busy;
      this.auto.gain.setTargetAtTime((1 - 0.5 * busy) * this.autoHold, now, 0.8);
    }
    for (const [id, v] of Object.entries(this.voices)) {
      const f = Math.max(0, Math.min(1, attention[id] || 0));
      if (Math.abs(f - v.focus) < 0.02) continue;
      v.focus = f;
      v.filter.frequency.setTargetAtTime(1600 * 2 ** (f * 3.4), now, 0.12);
      v.gain.gain.setTargetAtTime(0.4 + 0.6 * f, now, 0.12);
      v.send.gain.setTargetAtTime(0.4 - 0.28 * f, now, 0.2);
    }
    for (const [id, sounds] of Object.entries(this.place || {})) {
      const f = Math.max(0, Math.min(1, attention[id] || 0));
      for (const z of sounds) {
        if (Math.abs(f - z.level) < 0.02) continue;
        z.level = f;
        z.gain.gain.setTargetAtTime(z.base + z.max * f * f, now, 0.25);
      }
    }
  }

  // Holds the self-running layers at a share of their level (the first minute keeps them low,
  // so that the listener hears what they themselves caused), or releases them with 1.
  holdAuto(share) {
    this.autoHold = share;
    if (this.auto) this.auto.gain.setTargetAtTime((1 - 0.5 * this.busy) * share, this.ctx.currentTime, 1.5);
  }

  setBrightness(b) {
    if (!this.bedFilter) return;
    const hz = 450 * 2 ** (Math.max(0, Math.min(1, b)) * 2.4);
    this.bedFilter.frequency.setTargetAtTime(hz, this.ctx.currentTime, 2);
  }

  setLadder(level) {
    this.ladder = this.level.music.ladder ? Math.max(0, Math.min(this.scene.progressions.length - 1, level)) : 0;
  }

  // A moment in the video (or, in the live scene, the weather). `instrument` overrides the scene's
  // instrument for this kind of event.
  event(kind, strength, thingId, instrument) {
    this.counts[kind] = (this.counts[kind] || 0) + 1;
    this.queue.push({ kind, strength, thingId, instrument });
  }

  onAction(th, action) {
    const fx = this.level.effects;
    if (action === 'wake') th.glintNow = true;
    // Pointing is answered at once, before any beat: one soft note from the thing. A woken thing
    // then adds the opening of its motif on the next beat (not at the most stressed level).
    if (action === 'stir') this.#answer(th, 0.5 * (fx.touch ?? 0.3));
    if (action === 'notice') {
      this.#answer(th, fx.touch ?? 0.3);
      th.noticeNow = fx.figure !== false;
    }
    if (action === 'sing') {
      // A thing the listener has just played takes up those notes, in its own rhythm.
      const given = th.offered?.length >= 2 ? th.offered : null;
      th.offered = null;
      const line = given ? thin(withPitches(th.def.motif, given), this.level.music.melody, this.rand) : this.#line(th, 0);
      th.voice = { line, harm: null, cursor: 0, active: true };
    }
  }

  // One note from a thing, now: its answer to being pointed at.
  #answer(th, velocity) {
    const t = this.ctx.currentTime + 0.02;
    this.#note(th, firstNote(th.def.motif), t, 0, velocity, null, 0, 30 / this.bpmAt(t));
  }

  // The listener plays a thing: the given degree of its scale sounds now. Returns the MIDI note.
  playNow(th, degree, velocity = 0.6) {
    const t = this.ctx.currentTime + 0.01;
    return this.#note(th, degree, t, 1, velocity, null, 0, 30 / this.bpmAt(t), 1.6);
  }

  // The notes of things that have sounded by `now` (audio time) and were not yet taken:
  // [{ at, id, midi, velocity }], oldest first.
  takeNotes(now) {
    const due = this.notes.filter((n) => n.at <= now);
    if (due.length) this.notes = this.notes.filter((n) => n.at > now);
    return due;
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
    this.touchEnd();
    if (this.drone) for (const o of this.drone) try { o.stop(); } catch { /* already stopped */ }
    this.drone = null;
    for (const node of [this.bedOut, this.auto, ...(this.loops || []).map((l) => l.input), this.fragments?.input]) node?.disconnect();
    for (const v of Object.values(this.voices || {})) v.panner.disconnect();
    for (const g of this.grooves || []) g.input.disconnect();
    for (const r of this.retired || []) for (const node of r.nodes) node.disconnect();
    this.retired = [];
  }

  // ---------- Up close (js/feel.js) ----------

  // A thing comes close. `buffer` is its own close-up recording, made to loop: it plays from
  // somewhere in it, silent until the hand moves (heard softly at once for something held, like
  // water). For a material that answers each pass with a rustle of its own (`rustle`: dry leaves)
  // there is no steady sound: only the rustles that touchRustle sets off. The music and the
  // place's sound stay as they are. Returns false if there is nothing to play.
  touchStart(buffer, { mode = 'stroke', pan = 0, rustle = false } = {}) {
    if (!this.ctx || !this.touchBus || !buffer) return false;
    if (this.touch) this.#release(this.touch, 0.08);
    const c = this.ctx;
    const now = c.currentTime;
    const where = this.#near(pan);
    if (rustle) {
      this.touch = { src: null, tone: null, gain: null, pan: where.pan, ears: where, mode, rustle: true, buffer, lastRustle: -Infinity };
      return true;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    tone.frequency.value = strokeTone(0);
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(strokeGain(0, mode), now, 0.15);
    src.connect(tone).connect(gain).connect(where.pan);
    src.start(now, Math.random() * (buffer.duration || 0));
    this.touch = { src, tone, gain, pan: where.pan, ears: where, mode };
    return true;
  }

  // Where a close sound is, beside the ears. The recording keeps its own width, and is moved to
  // one side as a whole (a stereo panner); then each ear hears it as a head would make it: the
  // ear away from it a little later and duller (feel.js earsFor), so that a sound at one side is
  // heard at that side, and not only as louder there.
  #near(pan) {
    const c = this.ctx;
    const side = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (side.pan) side.pan.value = pan;
    const split = c.createChannelSplitter(2);
    const merge = c.createChannelMerger(2);
    const ears = [0, 1].map((ch) => {
      const delay = c.createDelay(0.01);
      const dull = c.createBiquadFilter();
      dull.type = 'lowpass';
      dull.Q.value = 0.5;
      split.connect(delay, ch).connect(dull).connect(merge, 0, ch);
      return { delay, dull };
    });
    side.connect(split);
    merge.connect(this.touchBus);
    const near = { pan: side, ears, split, merge };
    this.#hear(near, pan, true);
    return near;
  }

  // Moves where it is heard (at once when `now` is set, otherwise smoothly).
  #hear(near, pan, now = false) {
    const at = this.ctx.currentTime;
    const { far, delay, dull } = earsFor(pan);
    near.ears.forEach((ear, ch) => {
      const away = (far === 'left') === (ch === 0);
      const d = away ? delay : 0;
      const f = away ? dull : 20000;
      if (now) {
        ear.delay.delayTime.value = d;
        ear.dull.frequency.value = f;
      } else {
        ear.delay.delayTime.setTargetAtTime(d, at, 0.1);
        ear.dull.frequency.setTargetAtTime(f, at, 0.1);
      }
    });
    if (now) {
      if (near.pan.pan) near.pan.pan.value = pan;
    } else {
      near.pan.pan?.setTargetAtTime(pan, at, 0.1);
    }
  }

  // The hand moves: `speed` in degrees a second, `pan` where it is (-1 … 1), and `on` how much of
  // it is still on the thing (feel.js onSurface): off it, the sound goes, more slowly than a
  // stroke changes it, and comes back as slowly. A louder sound swells in over a tenth of a
  // second at least, so that a quick flick of the hand is never a sudden sound.
  touchMove({ speed = 0, pan = 0, on = 1 } = {}) {
    const t = this.touch;
    if (!t) return;
    const now = this.ctx.currentTime;
    this.#hear(t.ears, pan);
    if (!t.gain) return; // (a rustle takes its level when it is set off)
    const want = on * strokeGain(speed, t.mode);
    t.gain.gain.setTargetAtTime(want, now, on < 1 ? 0.12 : want > t.gain.gain.value ? 0.1 : 0.06);
    t.tone.frequency.setTargetAtTime(strokeTone(speed), now, 0.08);
  }

  // A rustle of its own, for a thing that answers each pass (dry leaves): a short stretch of its
  // recording, from anywhere in it, that swells in, stays a moment and dies away, as loud and as
  // bright as the pass is quick (`speed`), never louder than a stroke can be, and less as the eyes
  // leave the thing (`on`). Two are never closer than TOUCH.gap, so nothing piles up into a
  // sudden loud sound. Returns whether one was set off.
  touchRustle({ speed = 0, on = 1 } = {}) {
    const t = this.touch;
    if (!t?.rustle) return false;
    const c = this.ctx;
    const now = c.currentTime;
    const peak = on * strokeGain(speed, 'stroke');
    if (peak < 0.03 || now - t.lastRustle < TOUCH.gap) return false;
    t.lastRustle = now;
    const { rise, hold, fall } = TOUCH.rustle;
    const src = c.createBufferSource();
    src.buffer = t.buffer;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    tone.frequency.value = strokeTone(speed);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + rise);
    gain.gain.setTargetAtTime(0, now + rise + hold, fall);
    src.connect(tone).connect(gain).connect(t.pan);
    src.start(now, Math.random() * Math.max(0, (t.buffer.duration || 0) - 2));
    src.stop(now + rise + hold + 8 * fall);
    return true;
  }

  // The listener's share of the touch's level (the Sounds panel): 1 as it is set, 0 silent, more
  // for louder. It moves there smoothly, so that nothing jumps, and the ceiling still holds.
  setTouchShare(share) {
    if (!this.ctx || !this.touchBus) return;
    this.touchShare = Math.max(0, share);
    this.touchBus.gain.setTargetAtTime(TOUCH.level * this.touchLevel * this.touchShare, this.ctx.currentTime, 0.08);
  }

  // The hand lets go: the sound fades.
  touchEnd() {
    if (!this.touch) return;
    this.#release(this.touch, 0.12);
    this.touch = null;
  }

  #release(touch, fade) {
    const now = this.ctx.currentTime;
    const done = () => {
      touch.pan.disconnect();
      touch.ears.merge.disconnect();
    };
    if (!touch.src) {
      // Rustles already set off die away by themselves (in about 1.3 s); then the way out goes.
      setTimeout(done, 1500);
      return;
    }
    touch.gain.gain.setTargetAtTime(0, now, fade);
    try { touch.src.stop(now + 8 * fade); } catch { /* already stopped */ }
    touch.src.onended = done;
  }

  // ---------- scheduling ----------

  pump() {
    if (!this.running || !this.scene) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD;
    while (this.nextStepTime < horizon) {
      const sixteenth = 15 / this.bpmAt(this.nextStepTime);
      const swung = this.step % 2 ? this.swing * sixteenth : 0;
      this.#step(this.step, this.nextStepTime + swung, sixteenth);
      this.step++;
      this.nextStepTime += sixteenth;
    }
    this.#loopsAndFragments(horizon);
  }

  #play(kind, out, t, midi, velocity, seconds) {
    if (this.bank.play(kind, this.ctx, out, t, midi, velocity, seconds)) return;
    synthPlay(FALLBACK[kind] || kind, this.ctx, out, t, midi, velocity, seconds);
  }

  #sustained(kind) {
    return this.bank.info(kind)?.sustain || SUSTAINED.has(FALLBACK[kind] || kind);
  }

  #shape(chord) {
    return this.level.music.simpleChords ? simplifyChord(chord) : chord;
  }

  #line(th, k) {
    return thin(vary(th.def.motif, k, this.rand), this.level.music.melody, this.rand);
  }

  #step(n, t, sixteenth) {
    const s = n % STEPS;
    const phase = phaseAt(t - this.t0, this.tl);
    if (phase === 'end') return;
    if (s === 0) this.#phrase(Math.floor(n / STEPS), t, phase, sixteenth * STEPS);
    this.#groove(s % 16, t, phase, sixteenth);
    for (const th of this.things) {
      if (th.noticeNow) this.#notice(th, t, sixteenth);
      if (s % 2 === 0) this.#thingStep(th, s / 2, t, phase, sixteenth * 2);
    }
    while (this.queue.length) this.#playEvent(this.queue.shift(), t, phase, sixteenth);
  }

  #phrase(index, t, phase, phraseSeconds) {
    const scene = this.scene;
    const every = this.chordEvery;
    // On the world clock, phrases are numbered from the epoch, so every listener changes chord together.
    const n = this.phraseBase + index;
    this.phraseNumber = n;
    // Voices of a node that was walked away from are taken away once they have faded.
    for (const r of this.retired.filter((x) => x.at <= t)) for (const node of r.nodes) node.disconnect();
    this.retired = this.retired.filter((x) => x.at > t);
    if (phase === 'settle') this.chord = this.#shape(scene.home);
    else if (n % every === 0) this.chord = this.#shape(chordAt(scene.progressions[this.ladder], Math.floor(n / every)));
    const left = this.tl.total - (t - this.t0);
    if (index >= 1 && n % every === 0) {
      const fade = phase === 'settle' ? Math.max(0, Math.min(1, (left - 6) / 30)) : 1;
      if (fade > 0) this.#bed(t, fade, phraseSeconds * every);
    }
    // The echo repeats on a dotted quarter of the current tempo.
    this.echo.delayTime.setTargetAtTime((phraseSeconds / 8) * 1.5, t, 2);
    // The breath: swell, then fall. The bed steps back while things sing.
    const singing = this.things.filter((th) => th.state === 'singing').length;
    const room = 1 - 0.3 * Math.min(1, singing);
    this.bedSwell.gain.setTargetAtTime(1 * room, t, phraseSeconds * 0.12);
    this.bedSwell.gain.setTargetAtTime(0.6 * room, t + phraseSeconds * INHALE, phraseSeconds * 0.18);

    for (const th of this.things) {
      th.echo = null;
      th.glint = -1;
      if (th.state === 'remembered' && !th.voice?.active && this.rand() < 0.3 + 0.7 * th.memory) {
        th.echo = sparse(vary(th.def.motif, th.phrases + 1, this.rand), this.rand);
        th.echoLevel = 0.34 * th.memory;
      }
      if (th.state === 'stirring' && phase === 'awaken' && this.rand() < (0.45 + 0.5 * (th.motion || 0)) * this.level.effects.glints) {
        th.glint = 2 + Math.floor(this.rand() * 12);
      }
    }
  }

  // The pad, voiced open: the root low, the other chord tones above it, held across the chord.
  #bed(t, fade, seconds) {
    const scene = this.scene;
    const sorted = [...this.chord].sort((a, b) => a - b);
    const notes = [scene.key - 24 + sorted[0], ...sorted.map((s) => scene.key - 12 + s)];
    const synthLevel = (scene.pad?.synth ?? 0.03) * fade;
    for (const midi of notes) ambientPad(this.ctx, this.bedFilter, t, midi, synthLevel, seconds + 1);
    if (scene.pad?.strings && this.bank.has('violas')) {
      const level = scene.pad.strings * fade;
      sorted.forEach((s, i) => {
        const midi = scene.key - 12 + s;
        this.#play(i === 0 ? 'cello' : 'violas', this.bedFilter, t + i * 0.4, i === 0 ? midi - 12 : midi, level, seconds + 0.8);
      });
    }
  }

  // Loops and fragments run on their own clocks, not on the beat.
  #loopsAndFragments(horizon) {
    const st = (time) => time - this.t0;
    for (const l of this.loops) {
      while (l.next < horizon) {
        const phase = phaseAt(st(l.next), this.tl);
        if (phase === 'end') { l.next = Infinity; break; }
        const quiet = phase === 'settle' ? 0.6 : 1;
        const midi = fitToChord(pentaMidi(this.scene.key + 12 * l.octave, l.degree, this.scale), this.scene.key, this.chord, false);
        const seconds = Math.min(9, l.period * 0.4);
        this.#play(l.instrument, l.input, l.next, midi, (0.26 + 0.1 * this.rand()) * quiet, seconds);
        l.next += l.period;
      }
    }
    const f = this.fragments;
    if (!f) return;
    while (f.next < horizon) {
      const phase = phaseAt(st(f.next), this.tl);
      if (phase !== 'awaken') { f.next = phase === 'end' ? Infinity : f.next + 8; if (phase === 'end') break; continue; }
      const phrase = f.def.phrases[f.k % f.def.phrases.length];
      const base = this.scene.key + 12 * (f.def.octave ?? 0);
      let t = f.next;
      phrase.forEach((d, i) => {
        const midi = fitToChord(pentaMidi(base, d, this.scale), this.scene.key, this.chord, i === phrase.length - 1);
        this.#play(f.def.instrument, f.input, t, midi, 0.32 + 0.12 * this.rand(), 3);
        t += 0.55 + 0.45 * this.rand(); // rubato: never the same spacing twice
      });
      f.k++;
      f.next += f.def.periods[f.k % f.def.periods.length];
    }
  }

  #groove(s16, t, phase, sixteenth) {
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
      const vel = g.def.level * this.level.music.groove * level * accent * (0.9 + 0.2 * this.rand());
      g.input.gain.value = 1;
      if (g.def.unpitched) {
        this.bank.hit(g.def.instrument, this.ctx, g.input, t, val, vel);
      } else {
        const oct = Math.floor(val / sorted.length);
        const midi = this.scene.key + 12 * ((g.def.octave || 0) + oct) + sorted[val % sorted.length];
        this.#play(g.def.instrument, g.input, t, midi, vel, this.#sustained(g.def.instrument) ? sixteenth * 3.6 : undefined);
      }
    }
  }

  #notice(th, t, sixteenth) {
    th.noticeNow = false;
    if (th.voice?.active) return;
    const notes = th.def.motif.filter((d) => d != null).slice(0, 2);
    notes.forEach((d, i) => this.#note(th, d, t + i * sixteenth, 1, 0.5, null, 0, sixteenth * 2));
  }

  #thingStep(th, s, t, phase, eighth) {
    if (th.glintNow) {
      th.glintNow = false;
      if (!th.voice?.active) this.#note(th, firstNote(th.def.motif), t, s, 0.3, null, 0, eighth);
    }
    const v = th.voice;
    if (v?.active) {
      const singing = th.state === 'singing';
      const level = (singing ? 0.7 : 0.55) * (0.72 + 0.1 * Math.min(th.phrases, 3));
      const d = v.line[v.cursor];
      if (d != null) {
        this.#note(th, d, t, s, level, v.line, v.cursor, eighth);
        if (v.harm?.[v.cursor] != null) this.#note(th, v.harm[v.cursor], t, s, level * 0.5, v.harm, v.cursor, eighth);
      }
      v.cursor++;
      if (v.cursor >= PHRASE_STEPS) {
        v.cursor = 0;
        if (singing && phase === 'awaken') {
          th.phrases++;
          v.line = this.#line(th, th.phrases);
          v.harm = th.phrases >= 2 && this.level.music.melody >= 0.8 ? harmonyLine(v.line) : null;
        } else {
          v.active = false;
        }
      }
      return;
    }
    if (th.echo?.[s] != null) this.#note(th, th.echo[s], t, s, th.echoLevel, th.echo, s, eighth);
    if (th.glint === s) this.#note(th, firstNote(th.def.motif), t, s, 0.22, null, 0, eighth);
  }

  // One note of a thing. `hold` (seconds) overrides the length a sustained instrument holds it.
  #note(th, degree, t, s, velocity, line, index, eighth, hold) {
    const def = th.def;
    const base = this.scene.key + 12 * (def.octave || 0);
    const midi = fitToChord(pentaMidi(base, degree, this.scale), this.scene.key, this.chord, s % 4 === 0);
    let steps = 1;
    if (line) {
      const cap = this.#sustained(def.instrument) ? 8 : 4;
      while (steps < cap && index + steps < line.length && line[index + steps] == null) steps++;
    }
    const seconds = this.#sustained(def.instrument) ? (hold ?? steps * eighth * 0.95) : undefined;
    this.#play(def.instrument, this.voices[th.id].input, t, midi, velocity * (def.gain || 1), seconds);
    this.#report(th.id, t, midi, velocity);
    return midi;
  }

  #report(id, at, midi, velocity) {
    this.notes.push({ at, id, midi, velocity });
    if (this.notes.length > 400) this.notes.splice(0, this.notes.length - 400);
  }

  #playEvent(ev, t, phase, sixteenth) {
    const th = this.things.find((x) => x.id === ev.thingId);
    if (!th || phase === 'end') return;
    const found = (this.scene.events || []).find((e) => e.kind === ev.kind) || {};
    const spec = ev.instrument ? { ...found, instrument: ev.instrument } : found;
    const answers = this.level.effects.answers;
    const scale = (phase === 'arrive' ? 0.7 : phase === 'settle' ? 0.5 : 1) * (answers === 'gentle' ? 0.7 : 1);
    const out = this.voices[th.id].input;
    const key = this.scene.key + 12 * (th.def.octave || 0);
    const fit = (d) => fitToChord(pentaMidi(key, d, this.scale), this.scene.key, this.chord, false);

    // The bed leans into every event a little.
    this.bedSwell.gain.setTargetAtTime(1.12, t, 0.6);
    this.bedSwell.gain.setTargetAtTime(0.7, t + 2, 2.2);
    if (spec.texture) this.bank.hit(spec.texture, this.ctx, out, t, Math.floor(this.rand() * 3), 0.3 * ev.strength * scale);
    if (answers === 'soft' || th.voice?.active) return;

    if (ev.kind === 'wave') {
      const start = Math.floor(this.rand() * 3);
      for (let i = 0; i < 6; i++) {
        const level = (0.2 + 0.28 * ev.strength) * scale * (1 - i * 0.09);
        this.#play(spec.instrument || 'harp', out, t + i * 0.13, fit(start + i), level);
        this.#report(th.id, t + i * 0.13, fit(start + i), level);
      }
    } else if (ev.kind === 'bird') {
      const notes = th.def.motif.filter((d) => d != null);
      const from = Math.floor(this.rand() * Math.max(1, notes.length - 2));
      notes.slice(from, from + 3).forEach((d, i) => {
        const level = (0.28 + 0.22 * ev.strength) * scale;
        this.#play(spec.instrument || 'flute', out, t + i * sixteenth, fit(d + 5), level, 0.3);
        this.#report(th.id, t + i * sixteenth, fit(d + 5), level);
      });
    } else if (ev.kind === 'ripple') {
      const start = 4 + Math.floor(this.rand() * 2);
      for (let i = 0; i < 3; i++) {
        const level = (0.18 + 0.2 * ev.strength) * scale;
        this.#play(spec.instrument || 'harp', out, t + i * 0.17, fit(start - i), level);
        this.#report(th.id, t + i * 0.17, fit(start - i), level);
      }
    }
  }
}

function firstNote(motif) {
  return motif.find((d) => d != null) ?? 0;
}

export { uvToDirection };
