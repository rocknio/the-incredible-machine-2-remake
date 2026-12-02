// Calm, warm procedural background music engine for The Incredible Machine 2 Workshop
// Uses Web Audio API lookahead scheduling for zero-glitch looping and tiny APK size.

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

interface BarChord {
  bass: string;
  pad: [string, string, string];
  arp: Array<string | null>; // 8 eighth-note slots
  melody: Array<{ step: number; note: string; beats: number }>;
}

// 16-bar gentle workshop music-box / Rhodes / pizzicato progression (C major / A minor, ~76 BPM)
const PROGRESSION: BarChord[] = [
  // Section A — Warm morning drafting table (Cmaj7 - Am7 - Fmaj7 - G6)
  {
    bass: 'C3',
    pad: ['E3', 'G3', 'B3'],
    arp: ['C4', 'G4', 'E4', 'B4', 'C4', 'G4', 'E4', 'G4'],
    melody: [
      { step: 0, note: 'E5', beats: 1.5 },
      { step: 3, note: 'D5', beats: 1 },
      { step: 5, note: 'C5', beats: 1.5 },
    ],
  },
  {
    bass: 'A3',
    pad: ['C4', 'E4', 'G4'],
    arp: ['A3', 'E4', 'C4', 'G4', 'A3', 'E4', 'C4', 'E4'],
    melody: [
      { step: 0, note: 'B4', beats: 1 },
      { step: 2, note: 'C5', beats: 1.5 },
      { step: 5, note: 'A4', beats: 1.5 },
    ],
  },
  {
    bass: 'F3',
    pad: ['A3', 'C4', 'E4'],
    arp: ['F3', 'C4', 'A3', 'E4', 'F3', 'C4', 'A3', 'C4'],
    melody: [
      { step: 0, note: 'A4', beats: 1.5 },
      { step: 3, note: 'C5', beats: 1 },
      { step: 5, note: 'E5', beats: 1.5 },
    ],
  },
  {
    bass: 'G3',
    pad: ['B3', 'D4', 'E4'],
    arp: ['G3', 'D4', 'B3', 'E4', 'G3', 'D4', 'B3', 'D4'],
    melody: [
      { step: 0, note: 'D5', beats: 2 },
      { step: 4, note: 'B4', beats: 1 },
      { step: 6, note: 'G4', beats: 1 },
    ],
  },

  // Section A' — Soft clockwork variation (Cmaj7 - Em7 - Fmaj7 - Gsus4 -> G)
  {
    bass: 'C3',
    pad: ['E3', 'G3', 'B3'],
    arp: ['C4', 'E4', 'G4', 'B4', 'G4', 'E4', 'G4', 'B4'],
    melody: [
      { step: 0, note: 'G5', beats: 1.5 },
      { step: 3, note: 'E5', beats: 1 },
      { step: 5, note: 'D5', beats: 1.5 },
    ],
  },
  {
    bass: 'E3',
    pad: ['G3', 'B3', 'D4'],
    arp: ['E3', 'B3', 'G3', 'D4', 'E3', 'B3', 'G3', 'B3'],
    melody: [
      { step: 0, note: 'E5', beats: 1.5 },
      { step: 3, note: 'D5', beats: 1 },
      { step: 5, note: 'B4', beats: 1.5 },
    ],
  },
  {
    bass: 'F3',
    pad: ['A3', 'C4', 'E4'],
    arp: ['F3', 'A3', 'C4', 'E4', 'C4', 'A3', 'C4', 'E4'],
    melody: [
      { step: 0, note: 'C5', beats: 1.5 },
      { step: 3, note: 'A4', beats: 1 },
      { step: 5, note: 'G4', beats: 1.5 },
    ],
  },
  {
    bass: 'G3',
    pad: ['B3', 'D4', 'F4'],
    arp: ['G3', 'C4', 'D4', 'G4', 'G3', 'B3', 'D4', 'G4'],
    melody: [
      { step: 0, note: 'C5', beats: 1.5 },
      { step: 3, note: 'B4', beats: 1.5 },
      { step: 6, note: 'A4', beats: 1 },
    ],
  },

  // Section B — Thoughtful puzzle contemplation (Dm7 - G7 - Em7 - Am7)
  {
    bass: 'D3',
    pad: ['F3', 'A3', 'C4'],
    arp: ['D4', 'A4', 'F4', 'C5', 'D4', 'A4', 'F4', 'A4'],
    melody: [
      { step: 0, note: 'F5', beats: 1.5 },
      { step: 3, note: 'E5', beats: 1 },
      { step: 5, note: 'D5', beats: 1.5 },
    ],
  },
  {
    bass: 'G3',
    pad: ['B3', 'D4', 'F4'],
    arp: ['G3', 'D4', 'B3', 'F4', 'G3', 'D4', 'B3', 'D4'],
    melody: [
      { step: 0, note: 'E5', beats: 1 },
      { step: 2, note: 'D5', beats: 1.5 },
      { step: 5, note: 'B4', beats: 1.5 },
    ],
  },
  {
    bass: 'E3',
    pad: ['G3', 'B3', 'D4'],
    arp: ['E3', 'B3', 'G3', 'D4', 'E3', 'G3', 'B3', 'D4'],
    melody: [
      { step: 0, note: 'D5', beats: 1.5 },
      { step: 3, note: 'B4', beats: 1 },
      { step: 5, note: 'G4', beats: 1.5 },
    ],
  },
  {
    bass: 'A3',
    pad: ['C4', 'E4', 'G4'],
    arp: ['A3', 'E4', 'C4', 'G4', 'E4', 'C4', 'E4', 'G4'],
    melody: [
      { step: 0, note: 'C5', beats: 2 },
      { step: 4, note: 'E5', beats: 1.5 },
      { step: 7, note: 'D5', beats: 0.7 },
    ],
  },

  // Section B' — Gentle cadence home (Fmaj7 - Dm7 - G6 - Cmaj7)
  {
    bass: 'F3',
    pad: ['A3', 'C4', 'E4'],
    arp: ['F3', 'C4', 'A3', 'E4', 'F3', 'C4', 'A3', 'C4'],
    melody: [
      { step: 0, note: 'C5', beats: 1.5 },
      { step: 3, note: 'A4', beats: 1 },
      { step: 5, note: 'C5', beats: 1.5 },
    ],
  },
  {
    bass: 'D3',
    pad: ['F3', 'A3', 'C4'],
    arp: ['D4', 'F4', 'A4', 'C5', 'A4', 'F4', 'A4', 'C5'],
    melody: [
      { step: 0, note: 'D5', beats: 1.5 },
      { step: 3, note: 'C5', beats: 1 },
      { step: 5, note: 'A4', beats: 1.5 },
    ],
  },
  {
    bass: 'G3',
    pad: ['B3', 'D4', 'E4'],
    arp: ['G3', 'B3', 'D4', 'E4', 'D4', 'B3', 'D4', 'G4'],
    melody: [
      { step: 0, note: 'B4', beats: 1.5 },
      { step: 3, note: 'D5', beats: 1.5 },
      { step: 6, note: 'B4', beats: 1 },
    ],
  },
  {
    bass: 'C3',
    pad: ['E3', 'G3', 'C4'],
    arp: ['C4', 'E4', 'G4', 'C5', 'G4', 'E4', null, null],
    melody: [
      { step: 0, note: 'C5', beats: 3 },
    ],
  },
];

export class AmbientBgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private timerId: number | null = null;

  private isPlaying = false;
  private enabled = true;
  private muted = false;
  private isRunningSim = false;
  private hidden = false;

  // Scheduler state
  private barIndex = 0;
  private eighthIndex = 0;
  private nextNoteTime = 0;
  private readonly bpm = 76;

  private get eighthDur(): number {
    return 60 / this.bpm / 2;
  }

  public attachContext(ctx: AudioContext): void {
    if (this.ctx === ctx && this.masterGain) return;
    this.ctx = ctx;

    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 1850;
    this.lowpass.Q.value = 0.6;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.lowpass.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.syncPlayback();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncPlayback();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncPlayback();
  }

  public setSimRunning(running: boolean): void {
    this.isRunningSim = running;
    this.updateGainRamp();
  }

  public setPageHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.syncPlayback();
  }

  public isActive(): boolean {
    return this.enabled && !this.muted;
  }

  private get targetVolume(): number {
    if (!this.enabled || this.muted || this.hidden) return 0.0001;
    // Slightly gentler when contraption sound effects are firing so SFX stay crisp
    return this.isRunningSim ? 0.14 : 0.21;
  }

  private updateGainRamp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.targetVolume, now, 0.28);
    } catch {
      // Ignore if AudioContext closed
    }
  }

  private syncPlayback(): void {
    const shouldPlay = this.enabled && !this.muted && !this.hidden && this.ctx !== null;
    if (shouldPlay && !this.isPlaying) {
      this.startLoop();
    } else if (!shouldPlay && this.isPlaying) {
      this.stopLoop();
    } else {
      this.updateGainRamp();
    }
  }

  private startLoop(): void {
    if (!this.ctx || !this.masterGain) return;
    this.isPlaying = true;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.updateGainRamp();

    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
    }
    this.timerId = window.setInterval(() => this.scheduler(), 80);
  }

  private stopLoop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.updateGainRamp();
  }

  private scheduler(): void {
    if (!this.ctx || !this.isPlaying) return;
    if (this.ctx.state === 'suspended') return;

    const lookaheadSec = 0.24;
    // Recover gracefully if tab lagged
    if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
      this.scheduleStep(this.barIndex, this.eighthIndex, this.nextNoteTime);
      this.nextNoteTime += this.eighthDur;
      this.eighthIndex++;
      if (this.eighthIndex >= 8) {
        this.eighthIndex = 0;
        this.barIndex = (this.barIndex + 1) % PROGRESSION.length;
      }
    }
  }

  private scheduleStep(barIdx: number, step: number, time: number): void {
    const bar = PROGRESSION[barIdx];
    const barDur = this.eighthDur * 8;

    // 1. Warm sustained Rhodes-like pad chord on downbeat
    if (step === 0) {
      for (const note of bar.pad) {
        const f = NOTE_FREQ[note];
        if (f) this.playPadVoice(f, time, barDur * 0.96, 0.095);
      }
      const bassFreq = NOTE_FREQ[bar.bass];
      if (bassFreq) {
        this.playPluckVoice(bassFreq, time, this.eighthDur * 3.2, 0.22, 'triangle');
      }
    }

    // Secondary soft bass breath on beat 3 (step 4)
    if (step === 4) {
      const bassFreq = NOTE_FREQ[bar.bass];
      if (bassFreq) {
        this.playPluckVoice(bassFreq * 1.5, time, this.eighthDur * 2.2, 0.08, 'sine');
      }
    }

    // 2. Gentle harp / music-box arpeggio
    const arpNote = bar.arp[step];
    if (arpNote) {
      const f = NOTE_FREQ[arpNote];
      if (f) {
        const accent = step % 2 === 0 ? 0.11 : 0.075;
        this.playPluckVoice(f, time, this.eighthDur * 1.9, accent, 'sine');
      }
    }

    // 3. Soft celesta / felt-piano melody line
    for (const m of bar.melody) {
      if (m.step === step) {
        const f = NOTE_FREQ[m.note];
        if (f) {
          this.playCelestaVoice(f, time, this.eighthDur * 2 * m.beats, 0.16);
        }
      }
    }
  }

  private playPadVoice(freq: number, startTime: number, duration: number, peakGain: number): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const attack = Math.min(0.45, duration * 0.25);
    const release = Math.min(0.7, duration * 0.35);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.setValueAtTime(peakGain * 0.85, Math.max(startTime + attack, startTime + duration - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playPluckVoice(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  private playCelestaVoice(freq: number, startTime: number, duration: number, peakGain: number): void {
    if (!this.ctx || !this.lowpass) return;
    // Fundamental sine + faint 2nd harmonic shimmer for warm music-box / felt-piano tone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    g1.gain.setValueAtTime(0.0001, startTime);
    g1.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    g1.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    g2.gain.setValueAtTime(0.0001, startTime);
    g2.gain.linearRampToValueAtTime(peakGain * 0.14, startTime + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.35, duration * 0.45));

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.lowpass);
    g2.connect(this.lowpass);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration + 0.04);
  }
}
