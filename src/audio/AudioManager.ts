import { Settings } from '../core/Settings';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicStarted = false;
  private ambientOsc: OscillatorNode | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  /** Короткий сигнал */
  beep(freq = 440, dur = 0.08, type: OscillatorType = 'sine', volMul = 0.15): void {
    const vol = Settings.data.volume;
    if (vol <= 0) return;
    try {
      const ctx = this.ensure();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = vol * volMul;
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {}
  }

  /** Шаг — шумовой шлепок */
  step(): void {
    const vol = Settings.data.volume;
    if (vol <= 0) return;
    try {
      const ctx = this.ensure();
      const buffer = ctx.createBuffer(1, 2048, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < 2048; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / 2048);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400 + Math.random() * 200;
      const gain = ctx.createGain();
      gain.gain.value = vol * 0.25;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch {}
  }

  jump(): void { this.beep(420, 0.14, 'square', 0.12); setTimeout(() => this.beep(640, 0.1, 'square', 0.1), 50); }
  attack(): void { this.beep(260, 0.08, 'sawtooth', 0.2); setTimeout(() => this.beep(180, 0.06, 'sawtooth', 0.15), 40); }
  hit(): void { this.beep(120, 0.12, 'square', 0.25); }
  pickup(): void { this.beep(880, 0.08, 'sine', 0.15); setTimeout(() => this.beep(1320, 0.1, 'sine', 0.12), 60); }
  ui(): void { this.beep(660, 0.05, 'sine', 0.12); }
  quest(): void {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.15, 'triangle', 0.18), i * 70));
  }
  damage(): void { this.beep(150, 0.15, 'sawtooth', 0.25); }

  /** Фоновая музыка — медленный арпеджио-генератор */
  startMusic(): void {
    if (this.musicStarted) return;
    this.musicStarted = true;
    const notes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 261.63];
    let idx = 0;
    const playNote = () => {
      if (Settings.data.volume > 0.01) {
        try {
          const ctx = this.ensure();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = notes[idx % notes.length];
          gain.gain.value = Settings.data.volume * 0.04;
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
          osc.connect(gain).connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 1.3);
        } catch {}
      }
      idx++;
    };
    setInterval(playNote, 1400);
    // Атмосферный дрон
    try {
      const ctx = this.ensure();
      this.ambientOsc = ctx.createOscillator();
      const g = ctx.createGain();
      this.musicGain = g;
      this.ambientOsc.type = 'sine';
      this.ambientOsc.frequency.value = 55;
      g.gain.value = 0.02 * Settings.data.volume;
      this.ambientOsc.connect(g).connect(ctx.destination);
      this.ambientOsc.start();
    } catch {}
  }

  updateMusicVolume(): void {
    if (this.musicGain) this.musicGain.gain.value = 0.02 * Settings.data.volume;
  }
}
export const audio = new AudioManager();
