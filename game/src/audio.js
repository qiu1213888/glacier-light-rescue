// Every sound is synthesized with WebAudio: a twin-engine drone that
// follows the throttle, slipstream wind, beacon chimes and soft thumps.
// Nothing is loaded, so the game stays silent until the player opts in
// with a first key press or click (browser autoplay rules).
export class RescueAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.wind = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    const engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420; filter.Q.value = 2.2;
    const oscA = ctx.createOscillator(); oscA.type = "sawtooth"; oscA.frequency.value = 62;
    const oscB = ctx.createOscillator(); oscB.type = "square"; oscB.frequency.value = 31;
    oscA.connect(filter); oscB.connect(filter);
    filter.connect(engineGain); engineGain.connect(this.master);
    oscA.start(); oscB.start();
    this.engine = { oscA, oscB, filter, gain: engineGain };

    // Wind: looped filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.6;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 760; windFilter.Q.value = 0.55;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    source.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.master);
    source.start();
    this.wind = { gain: windGain, filter: windFilter };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.85;
  }

  update(throttle, speedKnots, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 0.16 + throttle * 0.84 : 0;
    this.engine.oscA.frequency.setTargetAtTime(46 + rpm * 96, t, 0.09);
    this.engine.oscB.frequency.setTargetAtTime(23 + rpm * 48, t, 0.09);
    this.engine.filter.frequency.setTargetAtTime(300 + rpm * 900, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.075 : 0, t, 0.12);
    const windLevel = flying ? Math.min(0.16, Math.max(0, (speedKnots - 35) / 900)) : 0;
    this.wind.gain.gain.setTargetAtTime(windLevel, t, 0.18);
    this.wind.filter.frequency.setTargetAtTime(520 + speedKnots * 4.4, t, 0.2);
  }

  tone(freq, dur, type = "sine", level = 0.12, delay = 0, glideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(start); osc.stop(start + dur + 0.05);
  }

  chime(centre) {
    this.tone(centre ? 1318 : 1046, 0.5, "sine", 0.13);
    this.tone(centre ? 1975 : 1568, 0.65, "sine", 0.09, 0.09);
    if (centre) this.tone(2637, 0.8, "triangle", 0.07, 0.18);
  }

  thump(hard) {
    this.tone(hard ? 58 : 84, hard ? 0.7 : 0.35, "sine", hard ? 0.3 : 0.16, 0, 34);
  }

  alarm() { this.tone(880, 0.16, "square", 0.045); }

  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, "triangle", 0.12, i * 0.14));
  }
}
