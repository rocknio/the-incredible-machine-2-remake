import { SimEvent } from '../engine/types';
import { AmbientBgmEngine } from './bgm';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private _bgmMuted = false;
  private readonly bgm = new AmbientBgmEngine();

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(value: boolean) {
    this._muted = value;
    this.bgm.setMuted(value);
  }

  public get bgmMuted(): boolean {
    return this._bgmMuted;
  }

  public set bgmMuted(value: boolean) {
    this._bgmMuted = value;
    this.bgm.setEnabled(!value);
  }

  private createOrGetCtx(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.bgm.attachContext(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureCtx(): AudioContext | null {
    if (this._muted) return null;
    return this.createOrGetCtx();
  }

  public unlock(): void {
    const ctx = this.createOrGetCtx();
    if (ctx) {
      this.bgm.attachContext(ctx);
      this.bgm.setMuted(this._muted);
      this.bgm.setEnabled(!this._bgmMuted);
    }
  }

  public setSimRunning(running: boolean): void {
    this.bgm.setSimRunning(running);
  }

  public setPageHidden(hidden: boolean): void {
    this.bgm.setPageHidden(hidden);
    if (this.ctx) {
      if (hidden && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!hidden && !this._muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  public isBgmActive(): boolean {
    return this.bgm.isActive() && this.ctx !== null && this.ctx.state === 'running';
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, highpass = 200, lowpass = 3000): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.playTone(540, 380, 0.055, 'triangle', 0.08);
  }

  public playPlace(): void {
    this.playTone(260, 420, 0.075, 'triangle', 0.11);
  }

  public playRemove(): void {
    this.playTone(340, 170, 0.08, 'sawtooth', 0.07);
  }

  public playStart(): void {
    this.playTone(330, 440, 0.09, 'square', 0.08, 0);
    this.playTone(440, 660, 0.12, 'square', 0.08, 0.07);
  }

  public playStop(): void {
    this.playTone(420, 220, 0.11, 'triangle', 0.09);
  }

  public playEvent(ev: SimEvent): void {
    if (this.muted) return;
    const power = ev.intensity ?? 0.8;
    switch (ev.type) {
      case 'bounce':
        this.playTone(230 + power * 130, 110, 0.08, 'sine', 0.12 * power);
        break;
      case 'heavy_hit':
        this.playTone(115, 48, 0.14, 'triangle', 0.2 * power);
        this.playNoise(0.08, 0.08 * power, 60, 400);
        break;
      case 'spring':
        this.playTone(180, 620, 0.18, 'sawtooth', 0.11);
        this.playTone(290, 740, 0.16, 'triangle', 0.09, 0.03);
        break;
      case 'snip':
        this.playNoise(0.06, 0.15, 1600, 6500);
        this.playTone(980, 420, 0.05, 'square', 0.07);
        break;
      case 'punch':
        this.playTone(160, 540, 0.12, 'sawtooth', 0.13);
        this.playNoise(0.11, 0.16, 120, 1200);
        break;
      case 'explosion':
        this.playNoise(0.55, 0.28, 40, 780);
        this.playTone(120, 32, 0.45, 'sawtooth', 0.22);
        break;
      case 'pop':
        this.playNoise(0.07, 0.22, 600, 4000);
        this.playTone(520, 140, 0.06, 'sine', 0.14);
        break;
      case 'switch':
        this.playTone(620, 880, 0.06, 'square', 0.1);
        this.playTone(880, 1120, 0.07, 'square', 0.08, 0.04);
        break;
      case 'ignite':
        this.playNoise(0.18, 0.11, 1800, 5500);
        break;
      case 'rocket':
        this.playNoise(0.45, 0.16, 400, 2600);
        this.playTone(240, 680, 0.35, 'sawtooth', 0.09);
        break;
      case 'bellows':
        this.playNoise(0.24, 0.18, 500, 2800);
        break;
      case 'goal':
        this.playTone(523, 523, 0.09, 'triangle', 0.13, 0);
        this.playTone(659, 659, 0.09, 'triangle', 0.13, 0.08);
        this.playTone(784, 784, 0.16, 'triangle', 0.14, 0.16);
        break;
      case 'meow':
        this.playTone(620, 920, 0.12, 'triangle', 0.09, 0);
        this.playTone(920, 540, 0.18, 'triangle', 0.08, 0.11);
        break;
      case 'squeak':
        this.playTone(1450, 1950, 0.06, 'sine', 0.08, 0);
        this.playTone(1650, 1250, 0.07, 'sine', 0.07, 0.07);
        break;
      case 'victory': {
        // Classic 1994 Sierra fanfare chord arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
          this.playTone(n, n, 0.22, 'square', 0.08, idx * 0.1);
          this.playTone(n * 0.5, n * 0.5, 0.24, 'triangle', 0.09, idx * 0.1);
        });
        break;
      }
    }
  }
}

export const soundEngine = new SoundEngine();
