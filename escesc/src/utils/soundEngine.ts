class SoundEngine {
  private ctx: AudioContext | null = null;
  public mute: boolean = false;
  private melodyInterval: number | null = null;
  private melodyIdx: number = 0;
  private isPlayingAmbient: () => { active: boolean; tod: number } = () => ({ active: false, tod: 0 });

  public init() {
    if (!this.ctx) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      } catch {
        // Ignore if AudioContext not supported
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startAmbientLoop(checkState: () => { active: boolean; tod: number }) {
    this.isPlayingAmbient = checkState;
    if (this.melodyInterval !== null) return;
    const sc5 = [262, 294, 330, 392, 440, 523];
    this.melodyInterval = window.setInterval(() => {
      if (!this.ctx || this.mute) return;
      const st = this.isPlayingAmbient();
      if (!st.active) return;
      const k = st.tod === 2 ? 0.5 : 1;
      this.melodyIdx = (this.melodyIdx + (Math.random() < 0.5 ? 1 : 2)) % 6;
      this.note(sc5[this.melodyIdx] * k, 0.5, 'triangle', 0.02);
      if (this.melodyIdx % 3 === 0) {
        this.note((sc5[0] * k) / 2, 0.7, 'sine', 0.023);
      }
    }, 420);
  }

  public note(freq: number, dur: number, type: OscillatorType = 'sine', vol: number = 0.05, delay: number = 0) {
    if (this.mute || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch {
      // ignore audio glitches
    }
  }

  public seq(freqs: number[], type: OscillatorType = 'sine', vol: number = 0.05, gap: number = 0.18, dur: number = 0.2) {
    freqs.forEach((f, i) => this.note(f, dur, type, vol, i * gap));
  }

  public found() {
    this.seq([660, 880, 1320], 'triangle', 0.075, 0.09);
  }

  public bark(volFactor: number = 1) {
    this.note(220, 0.12, 'sawtooth', 0.06 * volFactor);
    this.note(180, 0.14, 'sawtooth', 0.06 * volFactor, 0.16);
  }

  public dogHappy() {
    this.seq([320, 440, 587], 'triangle', 0.06, 0.08, 0.14);
  }

  public tick() {
    this.note(900, 0.05, 'square', 0.03);
  }

  public jingle(volFactor: number = 1) {
    this.seq([523, 659, 784, 659, 523, 784, 1046], 'sine', 0.048 * volFactor, 0.2);
  }

  public horn(volFactor: number = 1) {
    this.note(330, 0.35, 'square', 0.04 * volFactor);
    this.note(262, 0.45, 'square', 0.04 * volFactor, 0.4);
  }

  public whistle() {
    if (this.mute || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1100, t);
      osc.frequency.linearRampToValueAtTime(1650, t + 0.14);
      osc.frequency.setValueAtTime(1200, t + 0.22);
      osc.frequency.linearRampToValueAtTime(1500, t + 0.42);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.46);
    } catch {
      // ignore
    }
  }

  public salveTodos() {
    this.seq([523.25, 659.25, 783.99, 1046.5, 1318.5], 'triangle', 0.085, 0.09, 0.25);
  }

  public selfSave() {
    this.seq([523, 784, 1046], 'triangle', 0.075, 0.1);
  }

  public jailed() {
    this.note(200, 0.25, 'square', 0.055);
    this.note(150, 0.3, 'square', 0.055, 0.14);
  }

  public kickBall() {
    this.note(130, 0.14, 'sine', 0.09);
    this.note(85, 0.18, 'triangle', 0.07, 0.03);
  }

  public sonarPulse() {
    this.seq([440, 554, 659], 'sine', 0.045, 0.11, 0.22);
  }

  public stopAmbientLoop() {
    if (this.melodyInterval !== null) {
      window.clearInterval(this.melodyInterval);
      this.melodyInterval = null;
    }
  }

  /** Aba em segundo plano: silencia de verdade (economiza bateria no celular). */
  public suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  public resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Vibração curta (Android). Ignorada onde não existe — ex.: iPhone. */
  public buzz(ms: number) {
    if (this.mute) return;
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
    } catch {
      // sem suporte
    }
  }
}

export const sound = new SoundEngine();
