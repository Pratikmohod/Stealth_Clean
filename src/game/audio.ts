// Lightweight procedural Web Audio SFX engine (zero external audio files)
export class SoundFX {
  private ctx: AudioContext | null = null;
  private lastScrubTime = 0;
  public muted = false;

  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(value: boolean) {
    this.muted = value;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = "sine",
    volume = 0.12,
    delay = 0
  ) {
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

  private noise(duration: number, filterFreq = 1200, volume = 0.06) {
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
    filter.Q.value = 1.5;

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
    if (now - this.lastScrubTime < 0.2) return;
    this.lastScrubTime = now;
    this.noise(0.11, 1500 + Math.random() * 450, 0.055);
  }

  trashPickup() {
    this.tone(440, 720, 0.09, "triangle", 0.11);
    this.tone(720, 980, 0.08, "sine", 0.07, 0.04);
  }

  cleanComplete() {
    this.tone(523.25, 659.25, 0.11, "sine", 0.1);
    this.tone(783.99, 1046.5, 0.2, "triangle", 0.09, 0.06);
  }

  gemPickup() {
    this.tone(880, 1320, 0.12, "sine", 0.12);
    this.tone(1320, 1760, 0.22, "sine", 0.09, 0.06);
  }

  suspicious() {
    this.tone(310, 460, 0.13, "sawtooth", 0.07);
    this.tone(420, 290, 0.12, "triangle", 0.06, 0.11);
  }

  alert() {
    this.tone(520, 980, 0.14, "square", 0.08);
    this.tone(980, 620, 0.14, "square", 0.08, 0.12);
    this.tone(620, 1080, 0.2, "sawtooth", 0.09, 0.24);
  }

  slip() {
    this.tone(300, 1140, 0.22, "sine", 0.12);
    this.tone(140, 58, 0.18, "triangle", 0.15, 0.18);
  }

  spray() {
    this.noise(0.24, 2400, 0.09);
    this.tone(640, 320, 0.12, "sine", 0.05);
  }

  switchOff() {
    this.tone(520, 180, 0.15, "square", 0.08);
    this.tone(240, 120, 0.14, "sine", 0.08, 0.08);
  }

  exitUnlock() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, n, 0.22, "triangle", 0.09, idx * 0.07));
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => this.tone(n, n, 0.28, "triangle", 0.11, idx * 0.085));
  }

  caught() {
    this.tone(340, 220, 0.2, "sawtooth", 0.09);
    this.tone(210, 95, 0.35, "sawtooth", 0.1, 0.18);
  }
}
