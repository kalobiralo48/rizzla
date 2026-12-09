/**
 * Pure Web Audio API procedural paper-rustle, Zippo ignition, and ember crackle sound engine.
 */

import { getRollProgress } from "./scroll-engine";

interface AudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
    b6 = white * 0.115926;

    const crinkleSpike =
      Math.random() > 0.992 ? (Math.random() * 2 - 1) * 0.5 : 0;
    data[i] = Math.max(-1, Math.min(1, pink + crinkleSpike));
  }

  return buffer;
}

function createCrinkleBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let env = 0;

  for (let i = 0; i < length; i++) {
    if (Math.random() > 0.9965) {
      env = 0.5 + Math.random() * 0.5;
    } else {
      env *= 0.965;
    }
    data[i] = (Math.random() * 2 - 1) * env;
  }

  return buffer;
}

function createEmberBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let pop = 0;

  for (let i = 0; i < length; i++) {
    if (Math.random() > 0.9982) {
      pop = 0.75 + Math.random() * 0.25;
    } else {
      pop *= 0.92;
    }
    data[i] = (Math.random() * 2 - 1) * (0.28 + pop * 0.72);
  }

  return buffer;
}

class ProceduralPaperAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rustleGain: GainNode | null = null;
  private rustleBandpass: BiquadFilterNode | null = null;
  private rustleSource: AudioBufferSourceNode | null = null;
  private crinkleGain: GainNode | null = null;
  private crinkleBandpass: BiquadFilterNode | null = null;
  private crinkleSource: AudioBufferSourceNode | null = null;
  private emberGain: GainNode | null = null;
  private emberBandpass: BiquadFilterNode | null = null;
  private emberSource: AudioBufferSourceNode | null = null;

  private sealTriggered = false;
  private tipPinchTriggered = false;
  private lidOpenTriggered = false;
  private flintSparkTriggered = false;
  private flameWhooshTriggered = false;
  private lidCloseTriggered = false;
  private unlocked = false;
  private muted = false;

  public unlock(): boolean {
    if (typeof window === "undefined") {
      return false;
    }

    try {
      if (!this.ctx) {
        const AudioCtx =
          typeof window.AudioContext === "function"
            ? window.AudioContext
            : (window as AudioWindow).webkitAudioContext;
        if (!AudioCtx) {
          return false;
        }

        this.ctx = new AudioCtx();
        this.setupAudioGraph(this.ctx);
      }

      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }

      this.unlocked = true;
      this.syncMasterGain();
      return true;
    } catch {
      return false;
    }
  }

  private setupAudioGraph(ctx: AudioContext): void {
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.72;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    this.setupRustleLayer(ctx, masterGain);
    this.setupCrinkleLayer(ctx, masterGain);
    this.setupEmberLayer(ctx, masterGain);
  }

  private setupRustleLayer(ctx: AudioContext, masterGain: GainNode): void {
    const source = ctx.createBufferSource();
    source.buffer = createPinkNoiseBuffer(ctx, 2.5);
    source.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 980;
    highpass.Q.value = 0.7;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 2500;
    bandpass.Q.value = 1.35;

    const rustleGain = ctx.createGain();
    rustleGain.gain.value = 0;

    source.connect(highpass);
    highpass.connect(bandpass);
    bandpass.connect(rustleGain);
    rustleGain.connect(masterGain);
    source.start();

    this.rustleSource = source;
    this.rustleBandpass = bandpass;
    this.rustleGain = rustleGain;
  }

  private setupCrinkleLayer(ctx: AudioContext, masterGain: GainNode): void {
    const crinkleSource = ctx.createBufferSource();
    crinkleSource.buffer = createCrinkleBuffer(ctx, 2.1);
    crinkleSource.loop = true;

    const crinkleBandpass = ctx.createBiquadFilter();
    crinkleBandpass.type = "bandpass";
    crinkleBandpass.frequency.value = 4300;
    crinkleBandpass.Q.value = 2.1;

    const crinkleGain = ctx.createGain();
    crinkleGain.gain.value = 0;

    crinkleSource.connect(crinkleBandpass);
    crinkleBandpass.connect(crinkleGain);
    crinkleGain.connect(masterGain);
    crinkleSource.start();

    this.crinkleSource = crinkleSource;
    this.crinkleBandpass = crinkleBandpass;
    this.crinkleGain = crinkleGain;
  }

  private setupEmberLayer(ctx: AudioContext, masterGain: GainNode): void {
    const emberSource = ctx.createBufferSource();
    emberSource.buffer = createEmberBuffer(ctx, 1.8);
    emberSource.loop = true;

    const emberBandpass = ctx.createBiquadFilter();
    emberBandpass.type = "bandpass";
    emberBandpass.frequency.value = 1400;
    emberBandpass.Q.value = 0.9;

    const emberGain = ctx.createGain();
    emberGain.gain.value = 0;

    emberSource.connect(emberBandpass);
    emberBandpass.connect(emberGain);
    emberGain.connect(masterGain);
    emberSource.start();

    this.emberSource = emberSource;
    this.emberBandpass = emberBandpass;
    this.emberGain = emberGain;
  }

  private playFilteredBurst(options: {
    duration: number;
    startFreq: number;
    endFreq: number;
    q: number;
    peakGain: number;
    attackTime?: number;
    envelopeSample: (t: number) => number;
  }): void {
    if (!this.ctx || !this.masterGain || this.muted) {
      return;
    }
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * options.duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const channel = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      channel[i] =
        (Math.random() * 2 - 1) * options.envelopeSample(i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(options.startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(
      options.endFreq,
      now + options.duration,
    );
    filter.Q.value = options.q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(
      options.peakGain,
      now + (options.attackTime ?? 0.045),
    );
    gain.gain.exponentialRampToValueAtTime(0.001, now + options.duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + options.duration);
  }

  public playUnlockCue(): void {
    this.playFilteredBurst({
      duration: 0.22,
      startFreq: 1600,
      endFreq: 3400,
      q: 1.8,
      peakGain: 0.24,
      envelopeSample: (t) => Math.sin(t * Math.PI) * 0.35,
    });
  }

  public playSealCue(): void {
    if (!this.unlocked) {
      return;
    }
    this.playFilteredBurst({
      duration: 0.28,
      startFreq: 3600,
      endFreq: 1950,
      q: 2.4,
      peakGain: 0.16,
      envelopeSample: (t) =>
        Math.pow(Math.sin(t * Math.PI), 1.4) * (1 - t * 0.35) * 0.28,
    });
  }

  public playTipPinchCue(): void {
    if (!this.unlocked) {
      return;
    }
    this.playFilteredBurst({
      duration: 0.14,
      startFreq: 3200,
      endFreq: 5100,
      q: 2.2,
      peakGain: 0.22,
      attackTime: 0.015,
      envelopeSample: (t) =>
        Math.exp(-t * 9.5) * Math.sin(Math.min(1, t * 8) * Math.PI * 0.5) * 0.48,
    });
  }

  public playZippoClink(closing = false): void {
    if (!this.ctx || !this.masterGain || this.muted || !this.unlocked) {
      return;
    }
    const now = this.ctx.currentTime;
    const freqs = closing ? [2180, 3420] : [2640, 4190];
    const decay = closing ? 0.16 : 0.32;

    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) {
        return;
      }
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + decay);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.09, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.01);
    });

    this.playFilteredBurst({
      duration: 0.05,
      startFreq: 3400,
      endFreq: 4800,
      q: 0.9,
      peakGain: 0.18,
      attackTime: 0.005,
      envelopeSample: (t) => Math.exp(-t * 18),
    });
  }

  public playFlintSparkCue(): void {
    if (!this.unlocked) {
      return;
    }
    this.playFilteredBurst({
      duration: 0.13,
      startFreq: 4800,
      endFreq: 6400,
      q: 1.6,
      peakGain: 0.24,
      attackTime: 0.015,
      envelopeSample: (t) =>
        (0.5 + 0.5 * Math.sin(t * 95)) * Math.sin(t * Math.PI),
    });
  }

  public playFlameWhooshCue(): void {
    if (!this.unlocked) {
      return;
    }
    this.playFilteredBurst({
      duration: 0.26,
      startFreq: 520,
      endFreq: 220,
      q: 1.1,
      peakGain: 0.28,
      attackTime: 0.03,
      envelopeSample: (t) =>
        Math.pow(Math.sin(t * Math.PI), 0.7) * Math.exp(-t * 3.8),
    });
  }

  public setScrollVelocity(
    absVelocity: number,
    globalProgress = 0,
    puffIntensity = 0,
  ): void {
    if (
      !this.ctx ||
      !this.rustleGain ||
      !this.rustleBandpass ||
      !this.unlocked
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const clampedVel = Math.min(1, Math.max(0, absVelocity * 2.45));
    const gp = Math.min(1, Math.max(0, globalProgress));
    const rp = getRollProgress(gp);

    const paperEnvelope = gp <= 0.56 ? 1 : Math.max(0, 1 - (gp - 0.56) / 0.16);
    const tuckTension =
      rp > 0.38 && rp < 0.96 ? Math.sin(((rp - 0.38) / 0.58) * Math.PI) : 0;

    const targetGain = this.muted
      ? 0
      : clampedVel * paperEnvelope * (0.16 + tuckTension * 0.05);
    const targetFreq = 1850 + clampedVel * 2100 + tuckTension * 550;

    this.rustleGain.gain.setTargetAtTime(targetGain, now, 0.045);
    this.rustleBandpass.frequency.setTargetAtTime(targetFreq, now, 0.06);

    this.updateCrinkleAndEmber({
      now,
      clampedVel,
      paperEnvelope,
      tuckTension,
      gp,
      puffIntensity,
    });
    this.updateEdgeTriggers(clampedVel, gp, rp);
  }

  private updateCrinkleAndEmber(params: {
    now: number;
    clampedVel: number;
    paperEnvelope: number;
    tuckTension: number;
    gp: number;
    puffIntensity: number;
  }): void {
    const {
      now,
      clampedVel,
      paperEnvelope,
      tuckTension,
      gp,
      puffIntensity,
    } = params;
    if (this.crinkleGain && this.crinkleBandpass) {
      const crinkleTarget = this.muted
        ? 0
        : clampedVel * paperEnvelope * (0.04 + tuckTension * 0.14);
      const crinkleFreq = 3900 + clampedVel * 1800 + tuckTension * 700;
      this.crinkleGain.gain.setTargetAtTime(crinkleTarget, now, 0.04);
      this.crinkleBandpass.frequency.setTargetAtTime(crinkleFreq, now, 0.06);
    }

    if (this.emberGain && this.emberBandpass) {
      const litFactor = gp > 0.84 ? Math.min(1, (gp - 0.84) / 0.08) : 0;
      const puffGain = this.muted
        ? 0
        : litFactor * Math.min(1, Math.max(0, puffIntensity)) * 0.22;
      this.emberGain.gain.setTargetAtTime(puffGain, now, 0.06);
      this.emberBandpass.frequency.setTargetAtTime(
        1150 + puffIntensity * 1400,
        now,
        0.08,
      );
    }
  }

  private checkTrigger(
    fired: boolean,
    shouldFire: boolean,
    shouldReset: boolean,
    onFire: () => void,
  ): boolean {
    if (shouldFire && !fired) {
      onFire();
      return true;
    }
    if (shouldReset) {
      return false;
    }
    return fired;
  }

  private updateEdgeTriggers(clampedVel: number, gp: number, rp: number): void {
    const active = clampedVel > 0.015;
    this.sealTriggered = this.checkTrigger(
      this.sealTriggered,
      active && rp >= 0.95,
      rp < 0.84,
      () => {
        this.playSealCue();
      },
    );
    this.tipPinchTriggered = this.checkTrigger(
      this.tipPinchTriggered,
      active && gp >= 0.642,
      gp < 0.61,
      () => {
        this.playTipPinchCue();
      },
    );
    this.lidOpenTriggered = this.checkTrigger(
      this.lidOpenTriggered,
      active && gp >= 0.742,
      gp < 0.71,
      () => {
        this.playZippoClink(false);
      },
    );
    this.flintSparkTriggered = this.checkTrigger(
      this.flintSparkTriggered,
      active && gp >= 0.778,
      gp < 0.75,
      () => {
        this.playFlintSparkCue();
      },
    );
    this.flameWhooshTriggered = this.checkTrigger(
      this.flameWhooshTriggered,
      active && gp >= 0.794,
      gp < 0.77,
      () => {
        this.playFlameWhooshCue();
      },
    );
    this.lidCloseTriggered = this.checkTrigger(
      this.lidCloseTriggered,
      active && gp >= 0.865,
      gp < 0.84,
      () => {
        this.playZippoClink(true);
      },
    );
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public toggleMuted(): boolean {
    if (!this.unlocked) {
      this.unlock();
    }
    this.muted = !this.muted;
    this.syncMasterGain();
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.04);
  }

  public dispose(): void {
    try {
      this.rustleSource?.stop();
      this.crinkleSource?.stop();
      this.emberSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.rustleSource = null;
    this.rustleGain = null;
    this.rustleBandpass = null;
    this.crinkleSource = null;
    this.crinkleGain = null;
    this.crinkleBandpass = null;
    this.emberSource = null;
    this.emberGain = null;
    this.emberBandpass = null;
    this.masterGain = null;
    this.ctx = null;
    this.unlocked = false;
    this.sealTriggered = false;
    this.tipPinchTriggered = false;
    this.lidOpenTriggered = false;
    this.flintSparkTriggered = false;
    this.flameWhooshTriggered = false;
    this.lidCloseTriggered = false;
  }
}

export const audioEngine = new ProceduralPaperAudioEngine();
