// audio.js — procedural WebAudio: engine hum tied to the throttle lever,
// ring chime, landing thud, stall warble. Silent until the first input,
// as browsers require; M mutes everything.

export class CourierAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.context = ctx;

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    const subOsc = ctx.createOscillator();
    subOsc.type = "square";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    subOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
    subOsc.start();
    this.subOsc = subOsc;

    // Wind: filtered noise whose level follows airspeed.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(ctx.destination);
    noise.start();
  }

  updateEngine(throttle, speedKnots, airborne) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const rpm = 52 + throttle * 88 + speedKnots * 0.12;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
    this.windGain.gain.setTargetAtTime(airborne ? Math.min(0.05, speedKnots / 3200) : 0, t, 0.2);
  }

  tone(frequency, seconds, gainValue, type = "sine", slideTo = null) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  ringChime() {
    this.tone(880, 0.35, 0.08);
    setTimeout(() => this.tone(1318, 0.45, 0.07), 90);
  }

  landingThud() {
    this.tone(72, 0.28, 0.16, "sine", 40);
  }

  crashNoise() {
    this.tone(160, 0.7, 0.14, "sawtooth", 38);
  }

  stallWarble() {
    this.tone(620, 0.16, 0.05, "square", 520);
  }

  deliveryFanfare() {
    [523, 659, 784, 1046].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.4, 0.07, "triangle"), i * 120);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    if (this.windGain) this.windGain.gain.value = 0;
    return this.muted;
  }
}
