// A minimal stand-in for the Web Audio API, for running the music engine in Node: it keeps the
// last value given to every parameter and records every oscillator started (the synthesised
// instruments are made of oscillators, so these are the notes).
export class Param {
  constructor(v = 0) { this.value = v; this.history = []; } // (every value it was asked for, kept)
  setValueAtTime(v) { this.value = v; this.history.push(v); return this; }
  linearRampToValueAtTime(v) { this.value = v; this.history.push(v); return this; }
  setTargetAtTime(v, at, timeConstant) { this.value = v; this.history.push(v); this.timeConstant = timeConstant; return this; } // (how quickly it moves there, kept)
  cancelScheduledValues() { return this; }
}
class Node {
  constructor(ctx) { this.ctx = ctx; }
  // (where a node leads is kept, so a test can see what a sound passes through)
  connect(n) { (this.to ||= []).push(n); return n; }
  disconnect() {}
}
export class FakeContext {
  constructor() {
    this.currentTime = 0;
    this.sampleRate = 8000;
    this.state = 'running';
    this.destination = new Node(this);
    this.listener = { forwardX: new Param(), forwardY: new Param(), forwardZ: new Param(), upX: new Param(), upY: new Param(), upZ: new Param() };
    this.started = [];
  }
  resume() { return Promise.resolve(); }
  // (every gain made is kept, so a test can see that none of them was turned down)
  createGain() { const n = new Node(this); n.gain = new Param(1); (this.gains ||= []).push(n); return n; }
  createBiquadFilter() { const n = new Node(this); n.frequency = new Param(); n.Q = new Param(); n.gain = new Param(); return n; }
  createDynamicsCompressor() { const n = new Node(this); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(); return n; }
  createConvolver() { return new Node(this); }
  createChannelSplitter() { return new Node(this); }
  createChannelMerger() { return new Node(this); }
  createDelay() { const n = new Node(this); n.delayTime = new Param(); return n; }
  createPanner() { const n = new Node(this); n.positionX = new Param(); n.positionY = new Param(); n.positionZ = new Param(); return n; }
  createBuffer(ch, len) { return { sampleRate: this.sampleRate, getChannelData: () => new Float32Array(len) }; }
  createMediaElementSource() { return new Node(this); }
  createStereoPanner() { const n = new Node(this); n.pan = new Param(0); return n; }
  createBufferSource() {
    const n = new Node(this);
    n.playbackRate = new Param(1);
    n.start = (t, offset) => { n.startedAt = t; n.offset = offset; (this.sources ||= []).push(n); };
    n.stop = (t) => { n.stoppedAt = t ?? this.currentTime; };
    return n;
  }
  createOscillator() {
    const n = new Node(this);
    n.frequency = new Param();
    n.start = (t) => { this.started.push({ t, hz: () => n.frequency.value }); };
    n.stop = () => {};
    return n;
  }
}
