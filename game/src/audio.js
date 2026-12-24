// All sound is synthesised with WebAudio: no audio files, nothing to download.
// A slow pentatonic pad drifts under the world; short chimes mark quest events.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.15, freq = 900) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  pickup() { this.tone(880, 0.22, 'sine', 0.22); this.tone(1318, 0.34, 'sine', 0.18, 0.07); }
  landmark() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.2, i * 0.1)); }
  swing() { this.noise(0.16, 0.2, 1500); }
  hurt() { this.tone(190, 0.22, 'sawtooth', 0.16, 0, 110); }
  wolfDown() { this.tone(620, 0.3, 'triangle', 0.16, 0, 240); this.noise(0.2, 0.1, 600); }
  mount() { this.tone(392, 0.18, 'triangle', 0.18); this.tone(587, 0.26, 'triangle', 0.18, 0.09); }
  talk() { this.tone(740, 0.09, 'sine', 0.1); }
  denied() { this.tone(220, 0.2, 'square', 0.07); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.22, i * 0.14));
    this.tone(262, 1.6, 'sine', 0.16, 0.1);
  }

  // Gentle wandering melody, one note every couple of seconds while playing.
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 2.1;
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 4, 6, 5, 4, 2];
    const note = scale[pattern[this.step % pattern.length]];
    this.step++;
    this.tone(note, 1.9, 'sine', 0.055);
    this.tone(note / 2, 2.4, 'triangle', 0.045);
  }
}
