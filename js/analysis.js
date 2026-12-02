// Watching and listening to the video, so the music can follow what happens in it.
//
//   VideoSampler  shrinks the current frame to 64 × 32 pixels a few times a second and keeps
//                 brightness, warmth (red minus blue) and movement (change since the last look)
//                 for every pixel. Positions use the same u, v as scenes.js. The frame is first
//                 shrunk on the graphics card, so only a small image is ever read back: reading
//                 a 5.7K frame directly took about 10 ms each time and could make the picture
//                 stutter; this takes under 3 ms.
//   SoundBands    splits the video's own sound into a low band (waves, water) and a high band
//                 (birds) and reports how loud each is.

export class VideoSampler {
  constructor(video, w = 64, h = 32) {
    this.video = video;
    this.w = w;
    this.h = h;
    this.stage = document.createElement('canvas'); // drawn on the graphics card
    this.stage.width = w * 4;
    this.stage.height = h * 4;
    this.sg = this.stage.getContext('2d');
    this.canvas = document.createElement('canvas'); // read back
    this.canvas.width = w;
    this.canvas.height = h;
    this.g = this.canvas.getContext('2d', { willReadFrequently: true });
    this.lum = new Float32Array(w * h);
    this.warm = new Float32Array(w * h);
    this.motion = new Float32Array(w * h);
    this.ready = false;
    this.mean = 0;
  }

  // Returns false if the frame could not be read (not playing yet, or the browser refuses).
  sample() {
    const v = this.video;
    if (v.readyState < 2) return false;
    try {
      this.sg.drawImage(v, 0, 0, this.stage.width, this.stage.height);
      this.g.drawImage(this.stage, 0, 0, this.w, this.h);
      const d = this.g.getImageData(0, 0, this.w, this.h).data;
      let sum = 0;
      for (let i = 0, p = 0; i < this.lum.length; i++, p += 4) {
        const r = d[p] / 255;
        const gr = d[p + 1] / 255;
        const b = d[p + 2] / 255;
        const l = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
        this.motion[i] = this.ready ? Math.abs(l - this.lum[i]) : 0;
        this.lum[i] = l;
        this.warm[i] = r - b;
        sum += l;
      }
      this.mean = sum / this.lum.length;
      this.ready = true;
      return true;
    } catch {
      return false;
    }
  }

  // Average of one field ('lum', 'warm' or 'motion') around (u, v), within radius degrees.
  region(u, v, radiusDeg, field = 'lum') {
    if (!this.ready) return 0;
    const data = this[field];
    const cx = u * this.w;
    const cy = v * this.h;
    const rx = Math.max(1, (radiusDeg / 360) * this.w);
    const ry = Math.max(1, (radiusDeg / 180) * this.h);
    let sum = 0;
    let n = 0;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y < 0 || y >= this.h) continue;
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const xx = ((x % this.w) + this.w) % this.w; // wraps around behind the viewer
        sum += data[y * this.w + xx];
        n++;
      }
    }
    return n ? sum / n : 0;
  }
}

export class SoundBands {
  constructor(ctx, source) {
    this.low = this.#band(ctx, source, 200, 1200);
    this.high = this.#band(ctx, source, 2500, 7000);
    this.buffer = new Float32Array(this.low.fftSize);
  }

  #band(ctx, source, lo, hi) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = lo;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = hi;
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    source.connect(hp).connect(lp).connect(an);
    return an;
  }

  #rms(an) {
    an.getFloatTimeDomainData(this.buffer);
    let s = 0;
    for (let i = 0; i < this.buffer.length; i++) s += this.buffer[i] * this.buffer[i];
    return Math.sqrt(s / this.buffer.length);
  }

  levels() {
    return { low: this.#rms(this.low), high: this.#rms(this.high) };
  }
}
