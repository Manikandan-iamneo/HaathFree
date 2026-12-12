// AudioWorklet: microphone → 16-bit PCM chunks for Gemini Live, plus the
// chunk's loudness so the page can time when the rider starts and stops talking.
//
// Wind filter: wind and engine rumble on a phone microphone sit mostly below
// 200 Hz, under the voice, so a high-pass filter (2nd order, 200 Hz) removes
// much of it before Gemini hears it. On by default; scripts/gemini-bench.mjs
// measures the difference.
//
// For the road-noise test the page can mix in brown noise (it sounds like
// wind); the loudness is measured before the noise, on the voice alone.
function highPass(cutoff, rate) {
  const w = (2 * Math.PI * cutoff) / rate;
  const a = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const a0 = 1 + a;
  return { b0: (1 + c) / 2 / a0, b1: -(1 + c) / a0, b2: (1 + c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - a) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}

class PcmCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.size = options.processorOptions?.chunk || 800;
    this.buf = new Int16Array(this.size);
    this.n = 0;
    this.sum = 0;
    this.noise = 0;
    this.brown = 0;
    this.filter = true;
    this.hp = highPass(200, sampleRate);
    this.port.onmessage = (e) => {
      if (typeof e.data?.noise === 'number') this.noise = e.data.noise;
      if (typeof e.data?.windFilter === 'boolean') this.filter = e.data.windFilter;
    };
  }

  process(inputs) {
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    const f = this.hp;
    for (let i = 0; i < ch.length; i++) {
      let s = ch[i];
      this.sum += s * s;
      if (this.noise) {
        this.brown = (this.brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        s += this.brown * 3.5 * this.noise;
      }
      if (this.filter) {
        const y = f.b0 * s + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
        f.x2 = f.x1; f.x1 = s; f.y2 = f.y1; f.y1 = y;
        s = y;
      }
      s = s < -1 ? -1 : s > 1 ? 1 : s;
      this.buf[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.n === this.size) {
        const rms = Math.sqrt(this.sum / this.size);
        this.port.postMessage({ pcm: this.buf.buffer, rms }, [this.buf.buffer]);
        this.buf = new Int16Array(this.size);
        this.n = 0;
        this.sum = 0;
      }
    }
    return true;
  }
}

registerProcessor('pcm-capture', PcmCapture);
