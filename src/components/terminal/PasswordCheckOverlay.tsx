import { AlertTriangle, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { StagBrandLogo } from './StagBrandLogo';

export type PasswordOverlayPhase = 'checking' | 'success' | 'suspicion' | 'failed';

export interface PasswordOverlayState {
  phase: PasswordOverlayPhase;
  progress: number;
  targetLabel: string;
  newTracePercent?: number;
}

interface PasswordCheckOverlayProps {
  state: PasswordOverlayState | null;
}

export function PasswordCheckOverlay({ state }: PasswordCheckOverlayProps) {
  if (!state) return null;

  const isSuspicion = state.phase === 'suspicion';
  const isSuccess = state.phase === 'success';
  const isFailed = state.phase === 'failed';

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-center justify-center px-4 transition-colors duration-200 ${
        isSuspicion
          ? 'stag-red-alert-flash backdrop-blur-xs'
          : 'bg-black/80 backdrop-blur-sm'
      }`}
    >
      {/* Дополнительная мигающая красная рамка по периметру всего экрана при тревоге */}
      {isSuspicion && (
        <div className="pointer-events-none fixed inset-0 animate-pulse border-8 border-red-500/80" />
      )}

      <div
        className={`relative w-full max-w-md rounded-xl border p-6 shadow-2xl transition-all sm:p-7 ${
          isSuspicion
            ? 'animate-shake border-red-400 bg-[#180507]/95 shadow-[0_0_80px_rgba(239,68,68,0.85)]'
            : isFailed
              ? 'animate-shake border-red-500/70 bg-[#130709]/95 shadow-[0_0_45px_rgba(239,68,68,0.4)]'
              : isSuccess
                ? 'border-emerald-400 bg-[#07120d]/95 shadow-[0_0_55px_rgba(16,185,129,0.4)]'
                : 'border-emerald-500/40 bg-[#0a0f14]/95 shadow-[0_0_45px_rgba(16,185,129,0.2)]'
        }`}
      >
        {/* Logo + Scanner Rings Stage */}
        <div className="relative flex h-28 w-full items-center justify-center overflow-hidden">
          <div
            className={`stag-ring-cw pointer-events-none absolute h-24 w-24 rounded-full border border-dashed ${
              isSuspicion || isFailed
                ? 'border-red-400/70'
                : 'border-emerald-500/40'
            }`}
          />
          <div
            className={`stag-ring-ccw pointer-events-none absolute h-20 w-20 rounded-full border border-t-transparent border-b-transparent ${
              isSuspicion || isFailed ? 'border-amber-400/60' : 'border-red-500/45'
            }`}
          />

          <div className="relative flex items-center justify-center px-3 py-1.5">
            <StagBrandLogo className="h-10 w-auto sm:h-11" />
            {state.phase === 'checking' && (
              <div className="stag-scan-beam pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.9)]" />
            )}
          </div>
        </div>

        {/* Status Banner */}
        <div className="mt-2 text-center">
          {state.phase === 'checking' && (
            <div className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
              <span>ПРОВЕРКА КЛЮЧА ДОСТУПА...</span>
            </div>
          )}

          {isSuccess && (
            <div className="inline-flex items-center gap-1.5 rounded border border-emerald-400 bg-emerald-500/20 px-3 py-1 font-mono-tech text-[11px] font-bold tracking-wider text-emerald-200 uppercase">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>100% // ДОСТУП РАЗРЕШЁН</span>
            </div>
          )}

          {isFailed && (
            <div className="inline-flex items-center gap-1.5 rounded border border-red-400 bg-red-500/20 px-3 py-1 font-mono-tech text-[11px] font-bold tracking-wider text-red-200 uppercase">
              <XCircle className="h-4 w-4 text-red-300" />
              <span>ОТКАЗ // НЕВЕРНЫЙ ПАРОЛЬ</span>
            </div>
          )}

          {isSuspicion && (
            <div className="space-y-2">
              <div className="inline-flex animate-pulse items-center gap-1.5 rounded border border-red-300 bg-red-600 px-3 py-1 font-mono-tech text-[11px] font-bold tracking-wider text-white uppercase">
                <ShieldAlert className="h-4 w-4 text-amber-200" />
                <span>ПОДОЗРИТЕЛЬНАЯ АКТИВНОСТЬ!</span>
              </div>
              <div className="rounded border border-red-500/60 bg-red-950/70 px-3 py-2.5 font-mono-tech text-xs leading-relaxed text-red-100">
                <div className="flex items-center justify-center gap-1.5 font-bold text-amber-300 uppercase">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>ПЕРЕХВАТ СИГНАЛА S.T.A.G.</span>
                </div>
                <p className="mt-1 text-[11px] text-red-200">
                  Узел авторизации зафиксировал подозрительную попытку доступа к{' '}
                  <strong className="text-white">{state.targetLabel}</strong>.
                </p>
                <div className="mt-1.5 inline-block rounded bg-red-600/80 px-2 py-0.5 text-[11px] font-bold text-white">
                  РОЗЫСК S.T.A.G. ПОВЫШЕН НА +25%
                  {typeof state.newTracePercent === 'number'
                    ? ` (ТЕКУЩИЙ: ${state.newTracePercent}%)`
                    : ''}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px]">
            <span className="truncate text-slate-400">{state.targetLabel}</span>
            <span
              className={`font-bold ${
                isSuspicion || isFailed ? 'text-red-300' : 'text-emerald-300'
              }`}
            >
              {state.progress}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-slate-800 bg-black/75">
            <div
              style={{ width: `${state.progress}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                isSuspicion || isFailed
                  ? 'bg-gradient-to-r from-red-700 via-red-500 to-amber-400'
                  : 'bg-gradient-to-r from-red-600 via-amber-400 to-emerald-400'
              }`}
            />
          </div>
        </div>

        <div className="mt-3 text-center font-mono-tech text-[10px] text-slate-400">
          {isSuspicion
            ? 'Восстановление стабильного канала связи... (розыск зафиксирован в базе)'
            : state.phase === 'checking'
              ? 'Синхронизация с сервером безопасности S.T.A.G. INDUSTRIES...'
              : isSuccess
                ? 'Открытие расшифрованных материалов...'
                : 'Проверка целостности ввода...'}
        </div>
      </div>
    </div>
  );
}
