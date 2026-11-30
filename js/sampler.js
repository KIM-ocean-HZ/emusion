// Recorded instruments from two public-domain (CC0) sample libraries, VSCO 2 Community Edition
// and the Versilian Community Sample Library. tools/prepare-samples.mjs makes the files and
// assets/samples/manifest.json, which lists every instrument's notes.
//
// Samples are decoded before the session starts (an OfflineAudioContext can decode before the
// listener has tapped anything). A note uses the nearest recorded pitch, re-pitched. Sustained
// notes longer than their recording are continued by overlapping copies.

const MASTER = 0.55; // samples are normalised to -3 dBFS peaks; this sits them with the place's sound

function decoder() {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return new Offline(1, 1, 44100);
}

function decode(ctx, data) {
  return new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));
}

export class SampleBank {
  constructor(base = 'assets/samples/') {
    this.base = base;
    this.manifest = null;
    this.buffers = new Map(); // file → AudioBuffer
    this.pending = new Map(); // file → Promise
  }

  async #manifest() {
    if (!this.manifest) {
      const res = await fetch(`${this.base}manifest.json`);
      if (!res.ok) throw new Error(`No sample manifest (${res.status}). Run tools/prepare-samples.mjs.`);
      this.manifest = await res.json();
    }
    return this.manifest;
  }

  info(id) {
    return this.manifest?.instruments?.[id] || null;
  }

  has(id) {
    const inst = this.info(id);
    return Boolean(inst && inst.samples.length && inst.samples.every((s) => this.buffers.has(s.file)));
  }

  // Loads the given instruments. onProgress(done, total) is called as files arrive.
  async load(ids, onProgress) {
    const m = await this.#manifest();
    const files = [...new Set(ids.flatMap((id) => (m.instruments[id]?.samples || []).map((s) => s.file)))];
    let done = 0;
    const ctx = decoder();
    await Promise.all(files.map(async (file) => {
      if (!this.buffers.has(file)) {
        if (!this.pending.has(file)) {
          this.pending.set(file, fetch(this.base + file)
            .then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); })
            .then((data) => decode(ctx, data))
            .then((buf) => { this.buffers.set(file, buf); })
            .catch((err) => { this.pending.delete(file); console.warn('Sample not loaded:', err); }));
        }
        await this.pending.get(file);
      }
      onProgress?.(++done, files.length);
    }));
  }

  // Plays one pitched note. Returns false if the instrument is not loaded (the caller then
  // falls back to a synthesised sound).
  play(id, ctx, out, t, midi, velocity, seconds) {
    const inst = this.info(id);
    if (!inst || inst.unpitched || !this.has(id)) return false;
    let best = inst.samples[0];
    for (const s of inst.samples) if (Math.abs(s.midi - midi) < Math.abs(best.midi - midi)) best = s;
    const buffer = this.buffers.get(best.file);
    const rate = 2 ** ((midi - best.midi) / 12);
    const v = Math.max(0, Math.min(1.4, velocity));
    const peak = MASTER * v ** 1.2 * (inst.gain || 1);
    // Softer notes are a little darker, as real instruments are.
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1800 + 14000 * Math.min(1, v);
    tone.connect(out);
    const length = buffer.duration / rate;
    if (inst.sustain && seconds) this.#sustain(ctx, tone, t, buffer, rate, peak, seconds, length);
    else this.#strike(ctx, tone, t, buffer, rate, peak, length);
    return true;
  }

  // Plays an unpitched sound (variant by index), optionally re-pitched by `rate`.
  hit(id, ctx, out, t, index, velocity, rate = 1) {
    const inst = this.info(id);
    if (!inst || !this.has(id)) return false;
    const s = inst.samples[((index % inst.samples.length) + inst.samples.length) % inst.samples.length];
    const buffer = this.buffers.get(s.file);
    const g = ctx.createGain();
    g.gain.value = MASTER * Math.max(0, Math.min(1.4, velocity)) * (inst.gain || 1);
    g.connect(out);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(g);
    src.start(t);
    return true;
  }

  #strike(ctx, out, t, buffer, rate, peak, length) {
    const g = ctx.createGain();
    g.gain.value = peak;
    g.connect(out);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(g);
    src.start(t);
    src.stop(t + length);
  }

  // A held note: soft attack, hold, release. If it must last longer than the recording, copies
  // started a little into the sample (past its attack) overlap with 1.2 s crossfades.
  #sustain(ctx, out, t, buffer, rate, peak, seconds, length) {
    const attack = 0.08;
    const release = 0.9;
    const xfade = 1.2;
    const offset = Math.min(0.5, length / 4); // where later copies start, in output seconds
    const end = t + seconds; // when the release begins
    let start = t;
    let first = true;
    while (start < end) {
      const avail = first ? length : length - offset;
      const segEnd = Math.min(end, start + avail - (first ? 0.05 : 0.05));
      const last = segEnd >= end - 1e-3 || avail <= xfade * 2;
      const g = ctx.createGain();
      g.connect(out);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(peak, start + (first ? attack : xfade));
      const fadeAt = last ? end : segEnd - xfade;
      g.gain.setValueAtTime(peak, Math.max(start + (first ? attack : xfade), fadeAt));
      if (last) g.gain.setTargetAtTime(0, fadeAt, release / 4);
      else g.gain.linearRampToValueAtTime(0, segEnd);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      src.connect(g);
      src.start(start, first ? 0 : offset * rate);
      src.stop(last ? Math.min(start + avail, end + release * 1.6) : segEnd + 0.02);
      if (last) break;
      start = segEnd - xfade;
      first = false;
    }
  }
}
