// audio.js — synthesized engine, countdown, pickup and boost sounds.
// No audio files: every sound is a small WebAudio recipe. M mutes.

export class KartAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.engine = null; this.engineGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engine = this.ctx.createOscillator();
    this.engine.type = "sawtooth";
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engine.start();
  }
  setEngine(speedRatio, racing) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.028 + speedRatio * 0.03, t, 0.09);
  }
  tone(freq, dur, type = "sine", gain = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, "square", 0.1); }
  pickup() { this.tone(660, 0.12, "sine", 0.12); setTimeout(() => this.tone(990, 0.16, "sine", 0.12), 70); }
  boost() { this.tone(220, 0.55, "sawtooth", 0.1, 660); }
  bump() { this.tone(120, 0.18, "square", 0.14, -60); }
  spin() { this.tone(700, 0.5, "triangle", 0.12, -520); }
  lap(final) { this.tone(final ? 784 : 587, 0.2, "square", 0.09); setTimeout(() => this.tone(final ? 1046 : 880, 0.3, "square", 0.09), 130); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.42, "square", 0.1), i * 150)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
