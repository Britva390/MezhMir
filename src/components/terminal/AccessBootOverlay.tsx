import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { StagBrandLogo } from './StagBrandLogo';
import { tapeSynth } from '../../utils/tapeSynth';

interface AccessBootOverlayProps {
  username?: string;
  onComplete: () => void;
}

const BOOT_STEPS = [
  'ИНИЦИАЛИЗАЦИЯ ПРОТОКОЛА STAG-OS v2.4...',
  'ПРОВЕРКА КЛЮЧА АВТОРИЗАЦИИ... ПОДТВЕРЖДЕНО',
  'РАСШИФРОВКА БАЗЫ ДАННЫХ ОЛЕНЬЕГО ОСТРОВА...',
  'ДОСТУП РАЗРЕШЁН // ЗАПУСК АРМ-04 «ГОРИЗОНТ»',
];

export function AccessBootOverlay({ username, onComplete }: AccessBootOverlayProps) {
  const [progress, setProgress] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    tapeSynth.playTabSwitch();

    const start = performance.now();
    const totalMs = 2150;
    let rafId = 0;
    let completed = false;
    let chimePlayed = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setProgress(pct);

      if (pct >= 82) {
        setStepIdx(3);
        if (!chimePlayed) {
          chimePlayed = true;
          tapeSynth.playAlertBeep();
        }
      } else if (pct >= 52) {
        setStepIdx(2);
      } else if (pct >= 24) {
        setStepIdx(1);
      } else {
        setStepIdx(0);
      }

      if (elapsed >= totalMs && !completed) {
        completed = true;
        setFadingOut(true);
        window.setTimeout(onComplete, 280);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06080a] px-4 transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="lab-grid pointer-events-none fixed inset-0 opacity-45" />
      <div className="crt-scanlines pointer-events-none fixed inset-0 opacity-60" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-xl border border-emerald-500/35 bg-[#0a0f14]/95 p-6 shadow-[0_0_60px_rgba(16,185,129,0.16)] sm:p-8">
        {/* Corner HUD brackets */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 border-t-2 border-l-2 border-emerald-400/70" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 border-t-2 border-r-2 border-emerald-400/70" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-emerald-400/70" />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-3.5 w-3.5 border-r-2 border-b-2 border-emerald-400/70" />

        {/* Animated Radar Rings + S.T.A.G. Logo Scanner Stage */}
        <div className="relative flex h-36 w-full items-center justify-center overflow-hidden">
          {/* Outer Rotating Ring */}
          <div className="stag-ring-cw pointer-events-none absolute h-32 w-32 rounded-full border border-dashed border-emerald-500/35" />
          {/* Inner Counter-Rotating Ring */}
          <div className="stag-ring-ccw pointer-events-none absolute h-24 w-24 rounded-full border border-red-500/40 border-t-transparent border-b-transparent" />

          {/* Radial Glow */}
          <div className="pointer-events-none absolute h-20 w-44 rounded-full bg-red-600/15 blur-xl" />

          {/* Logo + Scan Beam */}
          <div className="stag-logo-reveal relative flex items-center justify-center px-4 py-2">
            <StagBrandLogo className="h-12 w-auto sm:h-14" />
            <div className="stag-scan-beam pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.9)]" />
          </div>
        </div>

        {/* Status Badge */}
        <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
          <ShieldCheck className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
          <span>
            {progress >= 82 ? 'ДОСТУП ПОДТВЕРЖДЁН' : 'АВТОРИЗАЦИЯ ОПЕРАТОРА'}
            {username ? ` · ${username}` : ''}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 w-full">
          <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[11px]">
            <span className="text-slate-400">АРМ-04 «ГОРИЗОНТ»</span>
            <span className="font-bold text-emerald-300">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-slate-800 bg-black/70">
            <div
              style={{ width: `${progress}%` }}
              className="h-full rounded-full bg-gradient-to-r from-red-600 via-amber-400 to-emerald-400 transition-[width] duration-75"
            />
          </div>
        </div>

        {/* Stepped Terminal Boot Log */}
        <div className="mt-4 w-full space-y-1 rounded border border-slate-800 bg-black/55 p-3 font-mono-tech text-[10px]">
          {BOOT_STEPS.map((line, i) => {
            const visible = i <= stepIdx;
            const current = i === stepIdx;
            return (
              <div
                key={line}
                className={`flex items-center gap-1.5 transition-opacity duration-200 ${
                  visible ? 'opacity-100' : 'opacity-20'
                } ${
                  i === 3 && visible
                    ? 'font-bold text-emerald-300'
                    : current
                      ? 'text-amber-200'
                      : 'text-slate-400'
                }`}
              >
                <span className="text-emerald-500">&gt;</span>
                <span>{line}</span>
              </div>
            );
          })}
        </div>

        {/* Skip button */}
        <button
          type="button"
          onClick={() => {
            setFadingOut(true);
            window.setTimeout(onComplete, 160);
          }}
          className="mt-4 cursor-pointer font-mono-tech text-[10px] tracking-wider text-slate-500 uppercase transition-colors hover:text-slate-300"
        >
          Пропустить заставку →
        </button>
      </div>
    </div>
  );
}
