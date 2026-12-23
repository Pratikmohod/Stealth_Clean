// Lightweight procedural Web Audio SFX engine (zero external audio files)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastScrubTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(value) {
    this.muted = Boolean(value);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = "sine", volume = 0.12, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, filterFreq = 1200, volume = 0.06) {
    if (this.muted || !this.ctx) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
  }

  scrubTick() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrubTime < 0.22) return;
    this.lastScrubTime = now;
    this._noise(0.11, 1450 + Math.random() * 450, 0.055);
  }

  trashPickup() {
    this._tone(420, 680, 0.09, "triangle", 0.1);
    this._tone(680, 920, 0.08, "sine", 0.07, 0.05);
  }

  cleanComplete() {
    this._tone(523.25, 659.25, 0.11, "sine", 0.1);
    this._tone(783.99, 1046.5, 0.18, "triangle", 0.09, 0.07);
  }

  gemPickup() {
    this._tone(880, 1320, 0.12, "sine", 0.12);
    this._tone(1320, 1760, 0.2, "sine", 0.09, 0.06);
  }

  suspicious() {
    this._tone(310, 440, 0.14, "sawtooth", 0.07);
    this._tone(390, 290, 0.12, "triangle", 0.06, 0.11);
  }

  alert() {
    this._tone(520, 960, 0.14, "square", 0.08);
    this._tone(960, 620, 0.14, "square", 0.08, 0.12);
    this._tone(620, 1040, 0.2, "sawtooth", 0.09, 0.24);
  }

  slip() {
    this._tone(300, 1100, 0.22, "sine", 0.12);
    this._tone(140, 58, 0.18, "triangle", 0.16, 0.18);
  }

  spray() {
    this._noise(0.24, 2400, 0.09);
    this._tone(640, 320, 0.12, "sine", 0.05);
  }

  switchOff() {
    this._tone(520, 180, 0.16, "square", 0.08);
    this._tone(240, 120, 0.14, "sine", 0.08, 0.08);
  }

  exitUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this._tone(n, n, 0.22, "triangle", 0.09, idx * 0.07));
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => this._tone(n, n, 0.28, "triangle", 0.11, idx * 0.085));
  }

  caught() {
    this._tone(340, 220, 0.2, "sawtooth", 0.09);
    this._tone(210, 95, 0.35, "sawtooth", 0.1, 0.18);
  }
}

window.SoundFX = SoundFX;
