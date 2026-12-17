import { EnvironmentId, WeaponId } from '../types/game';

interface BiomeMusicConfig {
  bpm: number;
  bassNotes: number[];
  arpNotes: number[];
  waveType: OscillatorType;
  cutoff: number;
}

const BIOME_MUSIC: Record<EnvironmentId, BiomeMusicConfig> = {
  neon_city: {
    bpm: 118,
    bassNotes: [55, 55, 65.41, 73.42, 55, 55, 82.41, 65.41],
    arpNotes: [220, 261.63, 329.63, 392, 440, 329.63, 261.63, 392],
    waveType: 'sawtooth',
    cutoff: 900,
  },
  haunted_forest: {
    bpm: 92,
    bassNotes: [49, 49, 58.27, 55, 49, 49, 65.41, 58.27],
    arpNotes: [196, 233.08, 293.66, 349.23, 233.08, 293.66, 392, 293.66],
    waveType: 'triangle',
    cutoff: 620,
  },
  desert_base: {
    bpm: 112,
    bassNotes: [61.74, 61.74, 65.41, 82.41, 61.74, 61.74, 92.5, 82.41],
    arpNotes: [246.94, 261.63, 329.63, 370, 493.88, 370, 329.63, 261.63],
    waveType: 'sawtooth',
    cutoff: 800,
  },
  frozen_mountains: {
    bpm: 98,
    bassNotes: [65.41, 65.41, 77.78, 87.31, 65.41, 65.41, 98, 77.78],
    arpNotes: [261.63, 311.13, 392, 523.25, 466.16, 392, 311.13, 261.63],
    waveType: 'sine',
    cutoff: 1200,
  },
  secret_lab: {
    bpm: 124,
    bassNotes: [51.91, 51.91, 55, 69.3, 51.91, 61.74, 69.3, 55],
    arpNotes: [207.65, 220, 277.18, 329.63, 415.3, 329.63, 277.18, 220],
    waveType: 'square',
    cutoff: 720,
  },
  destroyed_world: {
    bpm: 132,
    bassNotes: [46.25, 46.25, 51.91, 61.74, 46.25, 55, 61.74, 69.3],
    arpNotes: [185, 207.65, 277.18, 370, 329.63, 277.18, 220, 185],
    waveType: 'sawtooth',
    cutoff: 1050,
  },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.45;
  private sfxVolume = 0.7;
  private muted = false;
  private currentEnv: EnvironmentId = 'neon_city';
  private isPlayingMusic = false;
  private isBossIntensity = false;
  private musicTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setSettings(musicVol: number, sfxVol: number, muted: boolean): void {
    this.musicVolume = musicVol;
    this.sfxVolume = sfxVol;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.8, now, 0.03);
  }

  public startMusic(env: EnvironmentId, bossIntensity = false): void {
    this.currentEnv = env;
    this.isBossIntensity = bossIntensity;
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.stepIndex = 0;
    this.scheduleNextBeat();
  }

  public setBossIntensity(active: boolean): void {
    this.isBossIntensity = active;
  }

  public setEnvironmentMusic(env: EnvironmentId): void {
    this.currentEnv = env;
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleNextBeat(): void {
    if (!this.isPlayingMusic) return;
    const cfg = BIOME_MUSIC[this.currentEnv];
    const bpm = this.isBossIntensity ? cfg.bpm * 1.16 : cfg.bpm;
    const stepMs = (60 / bpm / 2) * 1000;

    if (this.ctx && this.ctx.state === 'running' && !this.muted && this.musicGain) {
      this.playMusicStep(cfg);
    }

    this.musicTimer = window.setTimeout(() => {
      this.scheduleNextBeat();
    }, stepMs);
  }

  private playMusicStep(cfg: BiomeMusicConfig): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;

    const now = ctx.currentTime;
    const idx = this.stepIndex % 8;
    const bassFreq = cfg.bassNotes[idx];
    const arpFreq = cfg.arpNotes[idx];

    // Sub-bass pulse on every beat
    if (idx % 2 === 0 || this.isBossIntensity) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = cfg.waveType;
      osc.frequency.setValueAtTime(bassFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.isBossIntensity ? cfg.cutoff * 1.5 : cfg.cutoff, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    // Atmospheric arpeggio
    if (idx % 2 === 1 || this.isBossIntensity) {
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(this.isBossIntensity ? arpFreq * 1.5 : arpFreq, now);

      arpGain.gain.setValueAtTime(0.001, now);
      arpGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      arpOsc.connect(arpGain);
      arpGain.connect(this.musicGain);
      arpOsc.start(now);
      arpOsc.stop(now + 0.23);
    }

    // Subtle cyber kick / hi-hat percussion
    if (idx % 4 === 0 && this.noiseBuffer) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(115, now);
      kickOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      kickGain.gain.setValueAtTime(0.26, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      kickOsc.connect(kickGain);
      kickGain.connect(this.musicGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.15);
    } else if (this.isBossIntensity && idx % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5500, now);
      const hatGain = ctx.createGain();
      hatGain.gain.setValueAtTime(0.05, now);
      hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(hp);
      hp.connect(hatGain);
      hatGain.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.05);
    }

    this.stepIndex += 1;
  }

  public playFootstep(sprinting: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(sprinting ? 480 : 340, now);
    bp.Q.setValueAtTime(1.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.08 : 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.065);
  }

  public playWeaponFire(weapon: WeaponId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    if (weapon === 'pulse_rifle') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (weapon === 'cyber_katana') {
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1800, now);
        bp.frequency.exponentialRampToValueAtTime(520, now + 0.15);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.17);
      }
      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(1250, now);
      chime.frequency.exponentialRampToValueAtTime(640, now + 0.12);
      cg.gain.setValueAtTime(0.12, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      chime.connect(cg);
      cg.connect(this.sfxGain);
      chime.start(now);
      chime.stop(now + 0.13);
    } else if (weapon === 'scatter_blaster') {
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, now);
        lp.frequency.exponentialRampToValueAtTime(180, now + 0.22);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        src.connect(lp);
        lp.connect(gain);
        gain.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.24);
      }
    } else if (weapon === 'rail_piercer') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.25);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.27);
    }
  }

  public playHit(isCrit: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCrit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isCrit ? 980 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(isCrit ? 1560 : 140, now + 0.08);
    gain.gain.setValueAtTime(isCrit ? 0.22 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playExplosion(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 750 : 520, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + (heavy ? 0.55 : 0.35));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.58 : 0.36));
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + (heavy ? 0.6 : 0.38));
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(600, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.14);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.17);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPickup(kind: 'coin' | 'diamond' | 'powerup' | 'box'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes =
      kind === 'coin'
        ? [880, 1174.66]
        : kind === 'diamond'
          ? [1046.5, 1318.5, 1567.98]
          : kind === 'box'
            ? [523.25, 659.25, 783.99, 1046.5]
            : [440, 659.25, 880];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playAbility(kind: 'emp' | 'overdrive' | 'aegis'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'emp' ? 'sawtooth' : 'triangle';
    if (kind === 'emp') {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.35);
    } else if (kind === 'overdrive') {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.3);
    } else {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.28);
    }
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }
}

export const soundEngine = new SoundEngine();
