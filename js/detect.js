// Finds moments in a stream of levels (for example the loudness of one band of the video's own
// sound): a breaking wave, a bird call. It compares a fast-moving average with a slow one, so it
// does not care how loud the recording is overall.

export class OnsetDetector {
  constructor({ fast = 0.15, slow = 2.5, ratio = 1.6, refractory = 5, floor = 1e-6 } = {}) {
    Object.assign(this, { fast, slow, ratio, refractory, floor });
    this.fastLevel = null;
    this.slowLevel = null;
    this.lastTime = null;
    this.lastEvent = -Infinity;
  }

  // Adds a level measured at time t (seconds). Returns the event's strength (0–1) or 0.
  push(level, t) {
    if (this.fastLevel == null) {
      this.fastLevel = level;
      this.slowLevel = level;
      this.lastTime = t;
      return 0;
    }
    const dt = Math.max(0, t - this.lastTime);
    this.lastTime = t;
    this.fastLevel += (level - this.fastLevel) * (1 - Math.exp(-dt / this.fast));
    this.slowLevel += (level - this.slowLevel) * (1 - Math.exp(-dt / this.slow));
    if (this.slowLevel < this.floor) return 0;
    const r = this.fastLevel / this.slowLevel;
    if (r > this.ratio && t - this.lastEvent >= this.refractory) {
      this.lastEvent = t;
      return Math.min(1, 0.35 + (r - this.ratio) / this.ratio);
    }
    return 0;
  }
}
