type AmbienceMode = 'home' | 'stadium' | 'runner' | null;

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceNodes: AudioNode[] = [];
  private ambienceTimer: number | null = null;
  private secondaryTimer: number | null = null;
  private desiredMode: AmbienceMode = null;
  private runningMode: AmbienceMode = null;
  private autoUnlockInstalled = false;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.installAutoUnlock();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.desiredMode && this.runningMode !== this.desiredMode) {
          this.startModeInternal(this.desiredMode);
        }
      }).catch(() => {});
    }
    return this.ctx;
  }

  private installAutoUnlock() {
    if (this.autoUnlockInstalled || typeof window === 'undefined') return;
    this.autoUnlockInstalled = true;

    const handleGesture = () => {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (this.desiredMode && this.runningMode !== this.desiredMode) {
            this.startModeInternal(this.desiredMode);
          }
        }).catch(() => {});
      } else if (this.desiredMode && this.runningMode !== this.desiredMode) {
        this.startModeInternal(this.desiredMode);
      }
    };

    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'running' && this.desiredMode && this.runningMode !== this.desiredMode) {
      this.startModeInternal(this.desiredMode);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    const ctx = this.ensureContext();
    if (this.masterGain && ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, ctx.currentTime, 0.05);
    }
    if (!muted && this.desiredMode && this.runningMode !== this.desiredMode) {
      this.startModeInternal(this.desiredMode);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.8;
    }
    return buffer;
  }

  public startHomeAmbience() {
    this.desiredMode = 'home';
    this.startModeInternal('home');
  }

  public startStadiumAmbience() {
    this.desiredMode = 'stadium';
    this.startModeInternal('stadium');
  }

  public startRunnerAmbience() {
    this.desiredMode = 'runner';
    this.startModeInternal('runner');
  }

  private startModeInternal(mode: Exclude<AmbienceMode, null>) {
    this.clearNodesOnly();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      // Wait for user gesture to resume and re-trigger cleanly
      this.runningMode = null;
      return;
    }

    this.runningMode = mode;
    const now = ctx.currentTime;

    if (mode === 'home') {
      // Cold graveyard wind with slow eerie LFO sweep
      const windSource = ctx.createBufferSource();
      windSource.buffer = this.createNoiseBuffer(ctx, 5);
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(190, now);
      windFilter.Q.setValueAtTime(2.6, now);

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.setValueAtTime(0.16, now);
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.setValueAtTime(95, now);
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.24, now);

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.masterGain);
      windSource.start(now);
      windLfo.start(now);

      // Haunting sub-bass + dissonant minor-second choir pad
      const sub1 = ctx.createOscillator();
      sub1.type = 'sawtooth';
      sub1.frequency.setValueAtTime(41.2, now); // E1

      const sub2 = ctx.createOscillator();
      sub2.type = 'triangle';
      sub2.frequency.setValueAtTime(43.65, now); // F1 (creepy beating dissonance)

      const ghostPad = ctx.createOscillator();
      ghostPad.type = 'sine';
      ghostPad.frequency.setValueAtTime(164.81, now); // E3

      const ghostPadTritone = ctx.createOscillator();
      ghostPadTritone.type = 'sine';
      ghostPadTritone.frequency.setValueAtTime(233.08, now); // Bb3 tritone

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(280, now);

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(0.065, now);

      sub1.connect(padFilter);
      sub2.connect(padFilter);
      ghostPad.connect(padFilter);
      ghostPadTritone.connect(padFilter);
      padFilter.connect(padGain);
      padGain.connect(this.masterGain);

      sub1.start(now);
      sub2.start(now);
      ghostPad.start(now);
      ghostPadTritone.start(now);

      this.ambienceNodes.push(
        windSource,
        windFilter,
        windLfo,
        windLfoGain,
        windGain,
        sub1,
        sub2,
        ghostPad,
        ghostPadTritone,
        padFilter,
        padGain
      );

      this.ambienceTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        const roll = Math.random();
        if (roll < 0.34) {
          this.triggerWindHowl();
        } else if (roll < 0.62) {
          this.triggerHowl(false);
        } else if (roll < 0.84) {
          this.triggerSpectralMoan();
        } else {
          this.triggerMetallicCreak();
        }
      }, 3000);

      this.secondaryTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        if (Math.random() < 0.65) {
          this.playHeartbeat();
        }
      }, 4000);
      return;
    }

    if (mode === 'stadium') {
      // Roaring burning pitch wind & fire rumble
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.createNoiseBuffer(ctx, 4);
      noiseSource.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(245, now);
      filter.Q.setValueAtTime(1.6, now);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.26, now);

      noiseSource.connect(filter);
      filter.connect(windGain);
      windGain.connect(this.masterGain);
      noiseSource.start(now);

      // Eerie dissonant subterranean stadium drone (tritone pair)
      const drone1 = ctx.createOscillator();
      drone1.type = 'sawtooth';
      drone1.frequency.setValueAtTime(49, now);

      const drone2 = ctx.createOscillator();
      drone2.type = 'triangle';
      drone2.frequency.setValueAtTime(69.3, now);

      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(175, now);

      const droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.085, now);

      drone1.connect(droneFilter);
      drone2.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.masterGain);
      drone1.start(now);
      drone2.start(now);

      this.ambienceNodes.push(
        noiseSource,
        filter,
        windGain,
        drone1,
        drone2,
        droneFilter,
        droneGain
      );

      this.ambienceTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        if (Math.random() < 0.78) {
          this.triggerCrackle();
        }
        if (Math.random() < 0.36) {
          this.triggerBatChirp();
        }
      }, 390);

      this.secondaryTimer = window.setInterval(() => {
        if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        const r = Math.random();
        if (r < 0.45) {
          this.triggerHowl(true);
        } else if (r < 0.8) {
          this.triggerWindHowl();
        } else {
          this.triggerSpectralMoan();
        }
      }, 3400);
      return;
    }

    // 'runner': tense horror chase drone + rushing wind + frantic heartbeat
    const chaseNoise = ctx.createBufferSource();
    chaseNoise.buffer = this.createNoiseBuffer(ctx, 4);
    chaseNoise.loop = true;

    const chaseFilter = ctx.createBiquadFilter();
    chaseFilter.type = 'bandpass';
    chaseFilter.frequency.setValueAtTime(360, now);
    chaseFilter.Q.setValueAtTime(1.2, now);

    const chaseGain = ctx.createGain();
    chaseGain.gain.setValueAtTime(0.24, now);

    chaseNoise.connect(chaseFilter);
    chaseFilter.connect(chaseGain);
    chaseGain.connect(this.masterGain);
    chaseNoise.start(now);

    const pulseOsc = ctx.createOscillator();
    pulseOsc.type = 'sawtooth';
    pulseOsc.frequency.setValueAtTime(55, now);

    const pulseFilter = ctx.createBiquadFilter();
    pulseFilter.type = 'lowpass';
    pulseFilter.frequency.setValueAtTime(195, now);

    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.setValueAtTime(2.8, now);
    const pulseLfoGain = ctx.createGain();
    pulseLfoGain.gain.setValueAtTime(0.045, now);

    const pulseGain = ctx.createGain();
    pulseGain.gain.setValueAtTime(0.085, now);
    pulseLfo.connect(pulseLfoGain);
    pulseLfoGain.connect(pulseGain.gain);

    pulseOsc.connect(pulseFilter);
    pulseFilter.connect(pulseGain);
    pulseGain.connect(this.masterGain);

    pulseOsc.start(now);
    pulseLfo.start(now);

    this.ambienceNodes.push(
      chaseNoise,
      chaseFilter,
      chaseGain,
      pulseOsc,
      pulseFilter,
      pulseLfo,
      pulseLfoGain,
      pulseGain
    );

    this.ambienceTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      this.playHeartbeat();
    }, 980);

    this.secondaryTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      if (Math.random() < 0.58) {
        this.triggerHowl(true);
      } else {
        this.triggerWindHowl();
      }
    }, 2800);
  }

  public triggerHowl(intense = false) {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = intense ? 2.6 : 3.1;
    const startF = intense ? 175 + Math.random() * 55 : 210 + Math.random() * 60;
    const peakF = startF * (1.85 + Math.random() * 0.25);
    const endF = startF * 0.72;

    // Harmonic eerie howl tone + subtle vibrato
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(startF, now);
    osc1.frequency.exponentialRampToValueAtTime(peakF, now + dur * 0.34);
    osc1.frequency.exponentialRampToValueAtTime(endF, now + dur);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(startF * 1.007, now);
    osc2.frequency.exponentialRampToValueAtTime(peakF * 1.007, now + dur * 0.34);
    osc2.frequency.exponentialRampToValueAtTime(endF, now + dur);

    const vib = this.ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(5.4, now);
    const vibGain = this.ctx.createGain();
    vibGain.gain.setValueAtTime(8, now);
    vib.connect(vibGain);
    vibGain.connect(osc1.frequency);
    vibGain.connect(osc2.frequency);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.setValueAtTime(4.8, now);
    formant.frequency.setValueAtTime(340, now);
    formant.frequency.exponentialRampToValueAtTime(1150, now + dur * 0.36);
    formant.frequency.exponentialRampToValueAtTime(280, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(intense ? 0.14 : 0.11, now + dur * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    vib.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
    vib.stop(now + dur + 0.05);
  }

  public triggerWindHowl() {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dur = 3.2;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(this.ctx, dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(8.5, now);
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(820 + Math.random() * 240, now + dur * 0.42);
    filter.frequency.exponentialRampToValueAtTime(185, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + dur * 0.38);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur + 0.05);
  }

  private triggerSpectralMoan() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 175 + Math.random() * 140;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 2.1);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(base * 1.4, now);
    filter.Q.setValueAtTime(5, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.25);
  }

  private triggerMetallicCreak() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const f = 260 + Math.random() * 240;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.linearRampToValueAtTime(f * 1.18, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.9);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.Q.setValueAtTime(9, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  private triggerCrackle() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1500 + Math.random() * 2400, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.035);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  private triggerBatChirp() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startFreq = 3200 + Math.random() * 1100;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(1550, now + 0.1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playThunderCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 1.8);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 1.5);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 1.75);
  }

  public playHeartbeat() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    [0, 0.24].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 72 : 62, now + offset);
      osc.frequency.exponentialRampToValueAtTime(32, now + offset + 0.16);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.52 : 0.38, now + offset + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.19);

      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  private clearNodesOnly() {
    if (this.ambienceTimer !== null) {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (this.secondaryTimer !== null) {
      window.clearInterval(this.secondaryTimer);
      this.secondaryTimer = null;
    }
    for (const node of this.ambienceNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.ambienceNodes = [];
    this.runningMode = null;
  }

  public stopAmbience() {
    this.desiredMode = null;
    this.clearNodesOnly();
  }

  public playKickSound() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.17);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.68, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.28);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.44);
  }

  public playGoalImpact(isHomeGoal: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const freqs = isHomeGoal ? [82.41, 116.54, 164.81] : [65.41, 98, 138.59];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.85);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.92);
    });
  }

  public playHauntedTransition(mode: 'to-home' | 'to-404' | 'to-game' = 'to-home') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    this.playHeartbeat();

    const baseFreqs =
      mode === 'to-404'
        ? [73.42, 103.83, 220]
        : mode === 'to-game'
          ? [87.31, 123.47, 261.63]
          : [98, 138.59, 293.66];

    baseFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 1 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, now + 1.75);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 1.7);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(i === 1 ? 0.14 : 0.24, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.85);
    });

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 1.8);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 7;
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1950, now + 0.95);
    filter.frequency.exponentialRampToValueAtTime(160, now + 1.75);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.32, now + 0.55);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 1.85);
  }

  public playRunnerJump() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playRunnerSlide() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.28);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(750, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.27);
  }

  public playSoulCollect() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRunnerDeath() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    [77.78, 110, 233.08, 466.16].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i >= 2 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, now + 1.0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.08);
    });
  }
}

export const horrorAudio = new HorrorAudioEngine();
