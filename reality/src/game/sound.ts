// Procedural Web Audio API synthesizer for sci-fi UI & world feedback

class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click() {
    this.tone(720, 960, 0.06, 'triangle', 0.05);
  }

  scan() {
    this.tone(420, 1180, 0.32, 'sine', 0.09);
    this.tone(840, 1480, 0.25, 'triangle', 0.04, 0.08);
  }

  gather() {
    this.tone(240, 380, 0.12, 'sawtooth', 0.04);
    this.tone(520, 680, 0.12, 'sine', 0.05, 0.06);
  }

  craft() {
    this.tone(440, 660, 0.14, 'triangle', 0.06, 0);
    this.tone(660, 880, 0.18, 'sine', 0.06, 0.09);
  }

  reactor() {
    this.tone(110, 260, 0.4, 'sawtooth', 0.07);
    this.tone(330, 520, 0.35, 'sine', 0.06, 0.12);
  }

  alert() {
    this.tone(680, 320, 0.18, 'square', 0.06, 0);
    this.tone(680, 320, 0.18, 'square', 0.06, 0.16);
  }

  clue() {
    this.tone(523, 784, 0.18, 'sine', 0.07, 0);
    this.tone(784, 1046, 0.26, 'sine', 0.07, 0.12);
  }

  win() {
    [440, 554, 659, 880].forEach((f, i) => {
      this.tone(f, f * 1.02, 0.32, 'triangle', 0.07, i * 0.11);
    });
  }

  lose() {
    [320, 260, 200, 140].forEach((f, i) => {
      this.tone(f, f * 0.9, 0.35, 'sawtooth', 0.06, i * 0.14);
    });
  }
}

export const sfx = new SoundFX();
