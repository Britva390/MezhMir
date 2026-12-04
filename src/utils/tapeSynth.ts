/**
 * Web Audio синтезатор магнитофонного / радио-фона и звуковых сигналов тревоги терминала.
 */
const SOUND_MUTE_KEY = 'stag_sound_muted_v1';

class TapeSynthEngine {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private pulseInterval: number | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(SOUND_MUTE_KEY) === '1';
      } catch {
        this.muted = false;
      }
    }
  }

  public isSoundMuted(): boolean {
    return this.muted;
  }

  public setSoundMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(SOUND_MUTE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playClick(pitch = 620) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.055);
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
  }

  public playAlertBeep() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1175].forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.075, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.11);
    });
  }

  public playCriticalAlarm() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.22, 0.44].forEach((offset) => {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640, start);
      osc.frequency.linearRampToValueAtTime(420, start + 0.17);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.085, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, start + 0.18);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  public startTapeAmbience(volume = 0.5) {
    this.stopTapeAmbience();
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playClick(540);

    // Мягкий белый/розовый шум магнитной ленты через полосовой фильтр
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.01, volume * 0.09);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.noiseNode = noise;
    this.gainNode = gain;

    // Редкие тихие радио-метки каждые ~3.8 сек
    this.pulseInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const osc = this.ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 980 + Math.random() * 240;
      g.gain.setValueAtTime(0.001, this.ctx.currentTime);
      g.gain.linearRampToValueAtTime(volume * 0.018, this.ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + 0.14);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.15);
    }, 3800);
  }

  public setVolume(volume: number) {
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(Math.max(0.005, volume * 0.09), this.ctx.currentTime, 0.05);
    }
  }

  public stopTapeAmbience() {
    if (this.pulseInterval !== null) {
      clearInterval(this.pulseInterval);
      this.pulseInterval = null;
    }
    if (this.noiseNode) {
      try {
        this.noiseNode.stop();
        this.noiseNode.disconnect();
      } catch {
        // ignore
      }
      this.noiseNode = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // ignore
      }
      this.gainNode = null;
    }
  }
}

export const tapeSynth = new TapeSynthEngine();
