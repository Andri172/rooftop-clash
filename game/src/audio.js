// Synthesized sound effects with WebAudio — no audio files. A short noise
// burst through a band-pass makes a punch; a low sine thump makes a heavy
// hit; a filtered tick is a block. The context is created lazily on the
// first user gesture, and every effect is a few oscillators that stop
// themselves, so there is nothing to clean up.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noise = null;
  }

  /** Create (or resume) the context. Safe to call on every key press. */
  unlock() {
    if (this.ctx === null) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  tone(freqA, freqB, seconds, type, gain) {
    if (this.ctx === null || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  burst(seconds, filterFreq, gain, type = 'bandpass') {
    if (this.ctx === null || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + seconds + 0.02);
  }

  swing() { this.burst(0.08, 900, 0.10); }
  swingHeavy() { this.burst(0.14, 500, 0.14); }
  hitLight() { this.burst(0.09, 1800, 0.22); this.tone(210, 70, 0.09, 'sine', 0.20); }
  hitHeavy() { this.burst(0.16, 900, 0.30); this.tone(120, 38, 0.22, 'sine', 0.34); }
  blocked() { this.tone(2400, 1800, 0.05, 'square', 0.06); this.burst(0.05, 3000, 0.08, 'highpass'); }
  jump() { this.tone(280, 640, 0.12, 'sine', 0.07); }
  bell() { this.tone(1244, 1240, 0.5, 'triangle', 0.16); this.tone(1866, 1860, 0.34, 'sine', 0.08); }
  ko() { this.tone(392, 392, 0.16, 'square', 0.12); setTimeout(() => this.tone(311, 311, 0.16, 'square', 0.12), 130); setTimeout(() => this.tone(233, 200, 0.42, 'square', 0.14), 260); }
  select() { this.tone(660, 880, 0.07, 'triangle', 0.10); }
}
