import { useEffect, useMemo, useState } from 'react';
import { Activity, Minus, Plus, Timer } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

const TIME_LIMIT_SEC = 75;
const HOLD_TARGET_MS = 2400;

interface WaveParams {
  freq: number; // 1.0 .. 4.0 step 0.2
  amp: number; // 12 .. 36 step 2
  phase: number; // 0 .. 6.0 step 0.3
}

function buildTargetWave(): WaveParams {
  const freqSteps = [1.4, 1.8, 2.2, 2.6, 3.0, 3.4, 3.8];
  const ampSteps = [16, 20, 24, 28, 32, 34];
  const phaseSteps = [0.6, 1.2, 1.8, 2.4, 3.0, 3.9, 4.5, 5.1];
  return {
    freq: freqSteps[Math.floor(Math.random() * freqSteps.length)],
    amp: ampSteps[Math.floor(Math.random() * ampSteps.length)],
    phase: phaseSteps[Math.floor(Math.random() * phaseSteps.length)],
  };
}

function buildPath(p: WaveParams, width: number, height: number, jitterPhase = 0): string {
  const cy = height / 2;
  const pts: string[] = [];
  const samples = 84;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = t * width;
    const y =
      cy -
      Math.sin(t * Math.PI * 2 * p.freq + p.phase + jitterPhase) * p.amp -
      Math.sin(t * Math.PI * 4 * p.freq + p.phase * 0.5) * (p.amp * 0.2);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function computeMatchPercent(a: WaveParams, b: WaveParams): number {
  const samples = 48;
  let totalDiff = 0;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const ya =
      Math.sin(t * Math.PI * 2 * a.freq + a.phase) * a.amp +
      Math.sin(t * Math.PI * 4 * a.freq + a.phase * 0.5) * (a.amp * 0.2);
    const yb =
      Math.sin(t * Math.PI * 2 * b.freq + b.phase) * b.amp +
      Math.sin(t * Math.PI * 4 * b.freq + b.phase * 0.5) * (b.amp * 0.2);
    totalDiff += Math.abs(ya - yb);
  }
  const avgDiff = totalDiff / (samples + 1);
  return Math.max(0, Math.min(100, Math.round(100 - avgDiff * 2.5)));
}

export function OscilloscopeGame({ onWin, onFail }: HackGameProps) {
  const [target] = useState<WaveParams>(() => buildTargetWave());
  const [player, setPlayer] = useState<WaveParams>(() => ({
    freq: 1.0,
    amp: 14,
    phase: 0.0,
  }));
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [holdMs, setHoldMs] = useState(0);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);
  const [tick, setTick] = useState(0);

  const matchPct = useMemo(() => computeMatchPercent(target, player), [target, player]);
  const lockedOn = matchPct >= 92;

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 360);
    }, 80);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('ОСЦИЛЛОГРАФ: не удалось заглушить несущую пеленга S.T.A.G.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setHoldMs((prev) => {
        if (!lockedOn) return Math.max(0, prev - 140);
        const next = prev + 100;
        if (next >= HOLD_TARGET_MS) {
          window.clearInterval(t);
          setFinished('win');
          tapeSynth.playTabSwitch();
          window.setTimeout(onWin, 450);
          return HOLD_TARGET_MS;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(t);
  }, [lockedOn, finished, onWin]);

  const targetPath = useMemo(
    () => buildPath(target, 420, 120, Math.sin(tick * 0.08) * 0.03),
    [target, tick]
  );
  const playerPath = useMemo(() => buildPath(player, 420, 120, 0), [player]);

  const holdPct = Math.min(100, Math.round((holdMs / HOLD_TARGET_MS) * 100));

  const adjust = (key: keyof WaveParams, delta: number, min: number, max: number) => {
    if (finished) return;
    tapeSynth.playClick(760);
    setPlayer((prev) => ({
      ...prev,
      [key]: Math.max(min, Math.min(max, Math.round((prev[key] + delta) * 10) / 10)),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Activity className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-05 // Подавление радиопеленга S.T.A.G.</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-300">
            Совпадение:{' '}
            <strong className={lockedOn ? 'text-emerald-300' : 'text-amber-300'}>
              {matchPct}%
            </strong>
          </span>
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              timeLeft <= 15 ? 'animate-pulse text-red-400' : 'text-amber-300'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}с
          </span>
        </div>
      </div>

      <p className="font-mono-tech text-[11px] text-slate-400">
        Подстройте частоту, амплитуду и фазу зелёной волны КПК так, чтобы она наложилась на
        красный сигнал S.T.A.G. (<strong className="text-emerald-300">≥ 92%</strong>) и удержите
        синхронизацию 2.4 сек.
      </p>

      {/* Oscilloscope Screen */}
      <div className="rounded border border-slate-800 bg-[#04070a] p-3">
        <svg viewBox="0 0 420 120" className="h-36 w-full rounded border border-slate-800/80 bg-[#020507]">
          <line x1="0" y1="60" x2="420" y2="60" stroke="#1e293b" strokeDasharray="4 4" />
          <line x1="105" y1="0" x2="105" y2="120" stroke="#0f172a" />
          <line x1="210" y1="0" x2="210" y2="120" stroke="#1e293b" strokeDasharray="4 4" />
          <line x1="315" y1="0" x2="315" y2="120" stroke="#0f172a" />

          <path d={targetPath} fill="none" stroke="#ef4444" strokeWidth="2.4" opacity="0.85" />
          <path
            d={playerPath}
            fill="none"
            stroke={lockedOn ? '#34d399' : '#10b981'}
            strokeWidth="2.6"
          />
        </svg>

        <div className="mt-2.5 flex items-center justify-between font-mono-tech text-[10px]">
          <span className={lockedOn ? 'font-bold text-emerald-300' : 'text-slate-400'}>
            {lockedOn ? 'ЗАХВАТ ПРОТИВОФАЗЫ АКТИВЕН — НЕ ТРОГАЙТЕ!' : 'КАЛИБРОВКА СИГНАЛА...'}
          </span>
          <span className="text-emerald-300">{holdPct}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-slate-900">
          <div
            className={`h-full transition-all duration-100 ${
              lockedOn ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-amber-500'
            }`}
            style={{ width: `${holdPct}%` }}
          />
        </div>
      </div>

      {/* Sliders */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            key: 'freq' as const,
            label: 'Частота (Hz)',
            val: player.freq,
            min: 1.0,
            max: 4.0,
            step: 0.2,
          },
          {
            key: 'amp' as const,
            label: 'Амплитуда (dB)',
            val: player.amp,
            min: 12,
            max: 36,
            step: 2,
          },
          {
            key: 'phase' as const,
            label: 'Сдвиг фазы (rad)',
            val: player.phase,
            min: 0,
            max: 5.7,
            step: 0.3,
          },
        ].map((ctrl) => (
          <div
            key={ctrl.key}
            className="rounded border border-slate-800 bg-[#05080b] p-3 font-mono-tech"
          >
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">{ctrl.label}</span>
              <span className="font-bold text-emerald-300">{ctrl.val}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={Boolean(finished)}
                onClick={() => adjust(ctrl.key, -ctrl.step, ctrl.min, ctrl.max)}
                className="cursor-pointer rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-emerald-500/60"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={ctrl.val}
                disabled={Boolean(finished)}
                onChange={(e) =>
                  setPlayer((prev) => ({
                    ...prev,
                    [ctrl.key]: Number(e.target.value),
                  }))
                }
                className="h-1.5 w-full cursor-pointer accent-emerald-500"
              />
              <button
                type="button"
                disabled={Boolean(finished)}
                onClick={() => adjust(ctrl.key, ctrl.step, ctrl.min, ctrl.max)}
                className="cursor-pointer rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-emerald-500/60"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
