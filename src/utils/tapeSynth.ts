/**
 * Web Audio синтезатор магнитофонного / радио-фона и звуковых сигналов КПК.
 */
const SOUND_MUTE_KEY = 'stag_sound_muted_v1';

class TapeSynthEngine {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private pulseInterval: number | null = null;
  private muted: boolean = false;
  private autoUnlockBound: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(SOUND_MUTE_KEY) === '1';
      } catch {
        this.muted = false;
      }
      this.bindAutoUnlock();
    }
  }

  private bindAutoUnlock() {
    if (this.autoUnlockBound || typeof window === 'undefined') return;
    this.autoUnlockBound = true;
    const unlock = () => {
      const ctx = this.ensureContextRaw();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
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
    if (!next) {
      this.playTabSwitch();
    }
  }

  private ensureContextRaw(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private withReadyContext(fn: (ctx: AudioContext) => void) {
    if (this.muted) return;
    const ctx = this.ensureContextRaw();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (!this.muted) fn(ctx);
      });
      return;
    }
    fn(ctx);
  }

  /** Лёгкий тактильный щелчок при нажатии на кнопки/элементы внутри разделов */
  public playClick(pitch = 720) {
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    });
  }

  /** Фирменный двухступенчатый сигнал КПК при переключении вкладок и разделов */
  public playTabSwitch() {
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;

      // Короткий первый импульс (580 Hz -> 860 Hz)
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(580, now);
      osc1.frequency.exponentialRampToValueAtTime(860, now + 0.045);
      g1.gain.setValueAtTime(0.001, now);
      g1.gain.linearRampToValueAtTime(0.14, now + 0.006);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc1.connect(g1);
      g1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.06);

      // Второй кристальный отклик КПК (1040 Hz)
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1040, now + 0.045);
      g2.gain.setValueAtTime(0.001, now + 0.045);
      g2.gain.linearRampToValueAtTime(0.11, now + 0.052);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
      osc2.connect(g2);
      g2.connect(ctx.destination);
      osc2.start(now + 0.045);
      osc2.stop(now + 0.12);
    });
  }

  /** Предупреждающий сигнал (рост розыска S.T.A.G. / новый приказ) */
  public playAlertBeep() {
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [880, 1175].forEach((freq, idx) => {
        const start = now + idx * 0.11;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.12);
      });
    });
  }

  /** Критическая тревога при 100% пеленгации S.T.A.G. */
  public playCriticalAlarm() {
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [0, 0.22, 0.44].forEach((offset) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(640, start);
        osc.frequency.linearRampToValueAtTime(420, start + 0.17);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.2, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.19);
      });
    });
  }

  /** Мощная сирена сигнализации (~3.2 сек) при подозрительной активности после ввода пароля */
  public playSirenBurst() {
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [0, 0.65, 1.3, 1.95, 2.6].forEach((offset) => {
        const start = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(460, start);
        osc.frequency.linearRampToValueAtTime(920, start + 0.28);
        osc.frequency.linearRampToValueAtTime(460, start + 0.56);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.22, start + 0.04);
        g.gain.setValueAtTime(0.2, start + 0.46);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.59);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.6);
      });
    });
  }

  public startTapeAmbience(volume = 0.5) {
    this.stopTapeAmbience();
    const ctx = this.ensureContextRaw();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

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
      const g = this.ctx.createGain();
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
