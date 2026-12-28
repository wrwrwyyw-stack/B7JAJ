import { VehicleMode } from './types';

export interface AudioUpdateContext {
  active: boolean;
  vehicle: VehicleMode;
  speed: number;
  rainFactor: number;
  dustFactor: number;
  gear?: number;
  rpm?: number;
  drifting?: boolean;
  braking?: boolean;
  boosting?: boolean;
  crowdProximity?: number; // 0..1 when near Downtown Boulevard / Roman Theater
}

export class AmmanAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;
  private cityFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;
  private lastGear = 1;
  private nextAmbientHonkAt = 12;
  private lastStepAt = -10;

  private transient(duration: number, volume: number, cutoff: number, low: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.22));
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf; filter.type = 'lowpass'; filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(low, now + duration);
    gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter); filter.connect(gain); gain.connect(this.masterGain);
    src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); }; src.start(now);
  }

  playStep(running: boolean) {
    if (!this.ctx || this.ctx.currentTime - this.lastStepAt < (running ? 0.21 : 0.32)) return;
    this.lastStepAt = this.ctx.currentTime; this.transient(0.11, 0.18, 850, 160);
  }

  unlock() {
    if (this.unlocked || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.3;
      this.masterGain.connect(this.ctx.destination);

      // Dual-layered engine harmonic oscillator + warm sub-bass rumble
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 56;
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 28;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 1.6;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineSubGain = this.ctx.createGain();
      this.engineSubGain.gain.value = 0;

      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineSubOsc.connect(this.engineSubGain);
      this.engineSubGain.connect(this.masterGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Shared white noise buffer for wind, road hum, rain, tire screech & distant city murmur
      const bufSize = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Wind / rain / sandstorm / jet roar channel
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 900;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;
      noise.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      noise.start();

      // Dedicated tire screech channel (high-Q resonant bandpass)
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = buf;
      screechSrc.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1480;
      this.screechFilter.Q.value = 6.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);
      screechSrc.start();

      // Distant Amman city ambience bed (traffic murmur + crowd hum when near Boulevard / Roman Theater)
      const citySrc = this.ctx.createBufferSource();
      citySrc.buffer = buf;
      citySrc.loop = true;
      this.cityFilter = this.ctx.createBiquadFilter();
      this.cityFilter.type = 'lowpass';
      this.cityFilter.frequency.value = 340;
      this.cityGain = this.ctx.createGain();
      this.cityGain.gain.value = 0;
      citySrc.connect(this.cityFilter);
      this.cityFilter.connect(this.cityGain);
      this.cityGain.connect(this.masterGain);
      citySrc.start();

      this.nextAmbientHonkAt = this.ctx.currentTime + 10 + Math.random() * 14;
      this.unlocked = true;
    } catch {
      // Ignore audio errors in restricted headless environments
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMasterGain();
  }

  private applyMasterGain() {
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : 0.3;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
  }

  update(
    active: boolean,
    vehicle: VehicleMode,
    speed: number,
    rainFactor: number,
    dustFactor: number,
    extra?: Omit<AudioUpdateContext, 'active' | 'vehicle' | 'speed' | 'rainFactor' | 'dustFactor'>
  ) {
    if (
      !this.unlocked ||
      !this.ctx ||
      !this.engineGain ||
      !this.engineSubGain ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineFilter ||
      !this.noiseGain ||
      !this.noiseFilter ||
      !this.screechGain ||
      !this.cityGain ||
      !this.cityFilter
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.engineSubGain.gain.setTargetAtTime(0, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      this.cityGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const crowd = Math.max(0, Math.min(1, extra?.crowdProximity ?? 0));
    // Distant Amman city ambience bed (subtle warm rumble + crowd murmur in downtown plazas)
    this.cityFilter.frequency.setTargetAtTime(280 + crowd * 480 + rainFactor * 160, now, 0.25);
    this.cityGain.gain.setTargetAtTime(0.032 + crowd * 0.048, now, 0.25);

    // Subtle occasional distant city traffic horn when actively exploring Amman
    if (now > this.nextAmbientHonkAt) {
      this.nextAmbientHonkAt = now + 18 + Math.random() * 24;
      if (vehicle === 'car' || vehicle === 'drone') {
        this.playDistantHorn();
      }
    }

    if (vehicle === 'car') {
      const gear = extra?.gear ?? 1;
      const rpm = extra?.rpm ?? Math.min(1, 0.14 + speed / 48);
      const boosting = extra?.boosting ?? false;
      const drifting = extra?.drifting ?? false;
      const braking = extra?.braking ?? false;

      if (gear > this.lastGear && speed > 6) {
        this.playGearShiftBlip();
      }
      this.lastGear = gear;

      const baseFreq = 46 + rpm * (boosting ? 148 : 118) + (gear - 1) * 4;
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(175 + rpm * (boosting ? 760 : 480), now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.048 + rpm * (boosting ? 0.13 : 0.10), now, 0.07);
      this.engineSubGain.gain.setTargetAtTime(0.06 + rpm * 0.06, now, 0.08);

      // Tire rolling road hum + rain wet hiss + sandstorm wind
      const speedRatio = Math.min(1, speed / 48);
      const envNoise = rainFactor * 0.18 + dustFactor * 0.14 + speedRatio * 0.055;
      this.noiseFilter.frequency.setTargetAtTime(rainFactor > 0.2 ? 2350 : 380 + speedRatio * 540, now, 0.12);
      this.noiseGain.gain.setTargetAtTime(envNoise, now, 0.12);

      // Tire screech when drifting or hard braking at speed
      const screechAmt = drifting && speed > 6 ? Math.min(1, speed / 26) : braking && speed > 18 ? 0.35 : 0;
      this.screechGain.gain.setTargetAtTime(screechAmt * 0.065, now, 0.05);
    } else if (vehicle === 'plane') {
      const ratio = Math.min(1, speed / 88);
      this.engineOsc.frequency.setTargetAtTime(92 + ratio * 195, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(48 + ratio * 80, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(340 + ratio * 940, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.045 + ratio * 0.1, now, 0.1);
      this.engineSubGain.gain.setTargetAtTime(0.03 + ratio * 0.05, now, 0.1);
      this.noiseFilter.frequency.setTargetAtTime(600 + ratio * 1650, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(0.05 + ratio * 0.22 + rainFactor * 0.12, now, 0.1);
      this.screechGain.gain.setTargetAtTime(0, now, 0.08);
    } else if (vehicle === 'helicopter') {
      const ratio = Math.min(1, speed / 48);
      this.engineOsc.frequency.setTargetAtTime(34 + ratio * 22, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(17 + ratio * 10, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(140 + ratio * 160, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.09 + ratio * 0.07, now, 0.1);
      this.engineSubGain.gain.setTargetAtTime(0.08, now, 0.1);
      this.noiseFilter.frequency.setTargetAtTime(280 + ratio * 340, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(0.09 + ratio * 0.09 + rainFactor * 0.1, now, 0.1);
      this.screechGain.gain.setTargetAtTime(0, now, 0.08);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.1);
      this.engineSubGain.gain.setTargetAtTime(0, now, 0.1);
      this.screechGain.gain.setTargetAtTime(0, now, 0.08);
      this.noiseFilter.frequency.setTargetAtTime(rainFactor > 0.2 ? 2100 : 520, now, 0.12);
      this.noiseGain.gain.setTargetAtTime(0.025 + rainFactor * 0.16 + dustFactor * 0.14, now, 0.12);
    }
  }

  /** Play realistic Jordanian twin-tone sedan car horn. */
  playHorn() {
    if (!this.unlocked || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [415, 518]; // warm harmonic minor-third horn
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'bandpass';
      filter.frequency.value = f * 1.4;
      filter.Q.value = 1.6;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.02);
      g.gain.setValueAtTime(0.16, now + 0.24);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  private playDistantHorn() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380 + Math.random() * 60, now);
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  private playGearShiftBlip() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.09);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playDiscoveryChime() {
    if (!this.unlocked || !this.ctx || !this.masterGain || this.muted) return;
    // Warm Hijaz-inspired Arabic triad
    const notes = [440, 554.37, 659.25, 880];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + i * 0.085);
      g.gain.exponentialRampToValueAtTime(0.22, now + i * 0.085 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.6);
    });
  }

  private lastImpactMs = 0;

  playImpact(intensity: number) {
    if (!this.unlocked || !this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactMs < 130) return;
    this.lastImpactMs = nowMs;

    const clamped = Math.max(0.15, Math.min(1, intensity));
    this.transient(0.30, 0.12 + clamped * 0.35, 1900, 120);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + clamped * 45, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    og.gain.setValueAtTime(0.32 * clamped, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playCameraShutter() {
    if (!this.unlocked || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.09;
    const bufSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.exp(-i / (bufSize * 0.22));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.085);
    og.gain.setValueAtTime(0.14, now + 0.045);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now + 0.045);
    osc.stop(now + 0.095);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
