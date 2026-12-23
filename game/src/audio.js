export class GameAudio {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }
  setEngine(ratio) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + ratio * 230, t, 0.05);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.025 + ratio * 0.03, t, 0.1);
  }
  beep(freq, dur = 0.12, type = 'square', vol = 0.07, delay = 0) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
    gain.gain.value = 0;
    gain.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
    gain.gain.setValueAtTime(0, this.ctx.currentTime + delay + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + delay + dur + 0.1);
  }
  pickup() {
    this.beep(880, 0.2, 'sine', 0.1);
    this.beep(1320, 0.2, 'sine', 0.1, 0.05);
  }
  boost() {
    this.beep(800, 0.15, 'sine', 0.15);
    this.beep(1100, 0.15, 'sine', 0.15, 0.08);
  }
  hit() {
    this.beep(140, 0.3, 'sawtooth', 0.2);
  }
  count(final) {
    this.beep(final ? 880 : 440, 0.8);
  }
  fanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((note, i) => {
      this.beep(note, 0.15, 'sine', 0.1, i * 0.1);
    });
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) {
      this.engineGain.gain.value = this.muted ? 0 : 0.025;
    }
    return this.muted;
  }
}