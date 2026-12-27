/**
 * Procedural Web Audio API soundscape for Aero Vista.
 * Synthesizes warm 2000s Frutiger Aero glass-pad chords, sparkling chimes,
 * coastal surf/breeze, surface-specific footsteps, piano steps, vista capture, and pearls.
 */
export class AeroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private started = false;
  private chordTimer = 0;
  private chimeTimer = 0;
  private arpTimer = 0;
  private arpStep = 0;
  private chordIdx = 0;

  private readonly chords: number[][] = [
    [174.61, 220.0, 261.63, 329.63, 392.0, 493.88], // Fmaj9(#11)
    [196.0, 246.94, 293.66, 369.99, 440.0, 523.25], // Gmaj9sus
    [164.81, 196.0, 246.94, 293.66, 392.0, 493.88], // Em9
    [146.83, 220.0, 261.63, 329.63, 440.0, 587.33], // Dm11
  ];

  private readonly chimeScale = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5, 1318.51];

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.56;
      this.sfxGain.connect(this.masterGain);

      this.startSurfBed();
      this.playPadChord(this.chords[0]);
      this.playSubPulse(this.chords[0][0] * 0.5);
      this.started = true;

      this.chordTimer = window.setInterval(() => {
        if (!this.muted && this.ctx && this.ctx.state === 'running') {
          this.chordIdx = (this.chordIdx + 1) % this.chords.length;
          this.playPadChord(this.chords[this.chordIdx]);
          this.playSubPulse(this.chords[this.chordIdx][0] * 0.5);
        }
      }, 6400);

      // Liquid futuristic chill arpeggiator (ethereal bell-synth plucks gliding cleanly over the chords!)
      this.arpTimer = window.setInterval(() => {
        if (!this.muted && this.ctx && this.ctx.state === 'running') {
          const chord = this.chords[this.chordIdx];
          const pattern = [0, 2, 4, 3, 5, 2, 4, 1];
          const freq = chord[pattern[this.arpStep % pattern.length] % chord.length] * 2;
          this.playArpNote(freq, this.arpStep % 4 === 0 ? 0.055 : 0.036);
          this.arpStep++;
        }
      }, 420);

      this.chimeTimer = window.setInterval(() => {
        if (!this.muted && this.ctx && this.ctx.state === 'running' && Math.random() > 0.35) {
          this.playAmbientChime();
        }
      }, 3400);
    } catch {
      // Ignore restricted audio environments
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private startSurfBed(): void {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = this.ctx.sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.55;

    const surfGain = this.ctx.createGain();
    surfGain.gain.value = 0.16;

    noise.connect(filter);
    filter.connect(surfGain);
    surfGain.connect(this.musicGain);
    noise.start();
  }

  private playPadChord(freqs: number[]): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(860, now);
    lp.frequency.linearRampToValueAtTime(1400, now + 2.8);
    lp.frequency.linearRampToValueAtTime(720, now + 6.5);
    lp.connect(this.musicGain);

    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.003, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 6.8);

      osc.connect(g);
      osc2.connect(g);
      g.connect(lp);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 7.0);
      osc2.stop(now + 7.0);
    }
  }

  private playAmbientChime(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const note = this.chimeScale[Math.floor(Math.random() * this.chimeScale.length)];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 2.3);
  }

  private playArpNote(freq: number, volume = 0.045): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.004, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(620, now + 0.8);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.05);
    osc.connect(g);
    osc2.connect(g);
    g.connect(lp);
    lp.connect(this.musicGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.1);
    osc2.stop(now + 1.1);
  }

  private playSubPulse(freq: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(46, freq), now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 6.2);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 6.4);
  }

  public playPianoNote(index: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = this.chimeScale[index % this.chimeScale.length];
    const osc = this.ctx.createOscillator();
    const over = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    over.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    over.frequency.setValueAtTime(freq * 2, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.3);
    const og = this.ctx.createGain();
    og.gain.value = 0.25;
    osc.connect(g);
    over.connect(og);
    og.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    over.start(now);
    osc.stop(now + 1.35);
    over.stop(now + 1.35);
  }

  public playPearlCollect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [783.99, 987.77, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.75);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.8);
    });
  }

  public playVistaCapture(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp soft camera shutter click + dreamy chime chord
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1400, now);
    click.frequency.exponentialRampToValueAtTime(240, now + 0.06);
    cg.gain.setValueAtTime(0.18, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    click.connect(cg);
    cg.connect(this.sfxGain);
    click.start(now);
    click.stop(now + 0.08);

    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + 0.08 + i * 0.06;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.2);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.25);
    });
  }

  public playGeyserLift(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  public playBubblePop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const base = 520 + Math.random() * 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.65, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.09);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playFootstep(surface: 'tile' | 'grass' | 'glass' | 'water' | 'sand'): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (surface === 'glass') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360 + Math.random() * 80, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.07);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (surface === 'water') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(680 + Math.random() * 180, now + 0.08);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else if (surface === 'sand' || surface === 'grass') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(105 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.06);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.048, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185 + Math.random() * 36, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.055);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    }

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playTalkChime(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [659.25, 880.0, 1046.5].forEach((n, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playZoneChime(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.95);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public dispose(): void {
    window.clearInterval(this.chordTimer);
    window.clearInterval(this.chimeTimer);
    window.clearInterval(this.arpTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
