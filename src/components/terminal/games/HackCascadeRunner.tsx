import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { BioMinesweeperGame } from './BioMinesweeperGame';
import { BreachMatrixGame } from './BreachMatrixGame';
import { CircuitLinkGame } from './CircuitLinkGame';
import { CodeBreakerGame } from './CodeBreakerGame';
import { OscilloscopeGame } from './OscilloscopeGame';
import { RadioCipherGame } from './RadioCipherGame';
import { HACK_GAMES_CATALOG, HackGameId } from './types';

export interface CascadeCompleteResult {
  perfect: boolean;
  failsInRun: number;
  stagesCount: number;
  elapsedSec: number;
  gameIds: HackGameId[];
}

interface HackCascadeRunnerProps {
  title: string;
  subtitle: string;
  gameIds: HackGameId[];
  singleAttempt?: boolean;
  onStageFail: (reason: string) => void;
  onComplete: (result: CascadeCompleteResult) => void;
  onAbort: () => void;
}

export function HackCascadeRunner({
  title,
  subtitle,
  gameIds,
  singleAttempt = false,
  onStageFail,
  onComplete,
  onAbort,
}: HackCascadeRunnerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [attemptKey, setAttemptKey] = useState(0);
  const [failsInRun, setFailsInRun] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'transition' | 'stage_failed'>('playing');
  const [failReason, setFailReason] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const currentId = gameIds[stepIdx];
  const currentMeta = HACK_GAMES_CATALOG.find((g) => g.id === currentId)!;

  const handleGameWin = () => {
    if (stepIdx + 1 >= gameIds.length) {
      tapeSynth.playTabSwitch();
      onComplete({
        perfect: failsInRun === 0,
        failsInRun,
        stagesCount: gameIds.length,
        elapsedSec,
        gameIds,
      });
      return;
    }
    setPhase('transition');
    tapeSynth.playTabSwitch();
    window.setTimeout(() => {
      setStepIdx((i) => i + 1);
      setAttemptKey((k) => k + 1);
      setPhase('playing');
    }, 1050);
  };

  const handleGameFail = (reason: string) => {
    setFailsInRun((n) => n + 1);
    setFailReason(reason);
    setPhase('stage_failed');
    onStageFail(reason);
  };

  const handleRetryStage = () => {
    tapeSynth.playClick(680);
    setFailReason('');
    setAttemptKey((k) => k + 1);
    setPhase('playing');
  };

  const renderGame = () => {
    const key = `${currentId}-${stepIdx}-${attemptKey}`;
    switch (currentId) {
      case 'breach_matrix':
        return <BreachMatrixGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
      case 'circuit_link':
        return <CircuitLinkGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
      case 'bio_minesweeper':
        return <BioMinesweeperGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
      case 'code_breaker':
        return <CodeBreakerGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
      case 'oscilloscope':
        return <OscilloscopeGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
      case 'radio_cipher':
        return <RadioCipherGame key={key} onWin={handleGameWin} onFail={handleGameFail} />;
    }
  };

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-4 rounded-md border border-emerald-500/40 bg-[#080d12] p-4 shadow-2xl sm:p-5">
      {/* Top Cascade Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[10px] tracking-widest text-emerald-400 uppercase">
            <Terminal className="h-3.5 w-3.5" />
            <span>{title}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-400">{subtitle}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {singleAttempt ? (
            <div className="inline-flex items-center gap-1.5 rounded border border-red-500/50 bg-red-500/15 px-2.5 py-1 font-mono-tech text-[10px] font-bold text-red-300 uppercase">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>1 попытка // Без права на ошибку</span>
            </div>
          ) : (
            <div
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono-tech text-[10px] ${
                failsInRun === 0
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {failsInRun === 0
                  ? 'Без сбоев (бонус: −S.T.A.G.)'
                  : `Сбоев в сессии: ${failsInRun}`}
              </span>
            </div>
          )}

          <span className="rounded border border-slate-700 bg-black/60 px-2.5 py-1 font-mono-tech text-[11px] text-slate-300">
            {mm}:{ss}
          </span>

          <button
            type="button"
            onClick={onAbort}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-semibold text-red-300 hover:bg-red-500/20"
          >
            <X className="h-3.5 w-3.5" />
            <span>{singleAttempt ? 'Сдаться' : 'Прервать'}</span>
          </button>
        </div>
      </div>

      {/* Step Pipeline */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {gameIds.map((id, idx) => {
          const meta = HACK_GAMES_CATALOG.find((g) => g.id === id)!;
          const done = idx < stepIdx || (idx === stepIdx && phase === 'transition');
          const active = idx === stepIdx && phase !== 'transition';
          return (
            <div
              key={`${id}-${idx}`}
              className={`rounded border px-2 py-1.5 font-mono-tech transition-all ${
                done
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : active
                    ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-black/45 text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between text-[9px] font-bold">
                <span>
                  #{idx + 1} {meta.code}
                </span>
                {done && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
              </div>
              <div className="mt-0.5 truncate text-[10px]">{meta.title}</div>
            </div>
          );
        })}
      </div>

      {/* Body */}
      {phase === 'transition' ? (
        <div className="flex flex-col items-center justify-center rounded border border-emerald-500/40 bg-black/70 py-14 text-center">
          <Cpu className="h-9 w-9 animate-spin text-emerald-400" />
          <div className="font-mono-tech mt-3 text-sm font-bold tracking-wider text-emerald-300 uppercase">
            Узел «{currentMeta.title}» взломан
          </div>
          <div className="font-mono-tech mt-1 text-xs text-slate-400">
            Загрузка следующего протокола ({stepIdx + 2}/{gameIds.length})...
          </div>
        </div>
      ) : phase === 'stage_failed' ? (
        <div className="space-y-4 rounded border border-red-500/50 bg-red-950/25 p-5 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
          <div className="font-mono-tech text-base font-bold text-red-300 uppercase">
            {singleAttempt
              ? `ВЗЛОМ ПРОВАЛЕН // КОНТРЗАЩИТА S.T.A.G. УНИЧТОЖИЛА КЛЮЧ`
              : `Сбой протокола ${currentMeta.code} // Зафиксирована тревога S.T.A.G.`}
          </div>
          <p className="font-mono-tech text-xs text-red-100/90">{failReason}</p>
          <p className="font-mono-tech text-[11px] text-amber-200">
            {singleAttempt
              ? 'Вы не смогли пройти этап. Пеленгация S.T.A.G. повышена (+25%), а ваша единственная попытка доступа к сектору аннулирована навсегда.'
              : 'Пеленгация S.T.A.G. повышена (+25%). Вы можете повторить текущий этап (бонус чистой маскировки утрачен) или прервать взлом.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            {!singleAttempt && (
              <button
                type="button"
                onClick={handleRetryStage}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-amber-600 px-4 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-amber-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Повторить этап «{currentMeta.title}»</span>
              </button>
            )}
            <button
              type="button"
              onClick={onAbort}
              className={`cursor-pointer rounded px-4 py-2 font-mono-tech text-xs font-bold uppercase ${
                singleAttempt
                  ? 'bg-red-700 text-white hover:bg-red-600'
                  : 'border border-slate-700 bg-black/60 text-slate-300 hover:bg-slate-900'
              }`}
            >
              {singleAttempt ? 'Закрыть протокол' : 'Прервать операцию'}
            </button>
          </div>
        </div>
      ) : (
        renderGame()
      )}
    </div>
  );
}
