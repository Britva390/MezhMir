import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getDeviceFingerprintId } from '../../utils/deviceMeta';
import { getSavedPdaTheme, PDA_THEMES } from '../../utils/pdaTheme';
import { getStagTraceInfo } from '../../utils/stagTrace';
import { isSupabaseConfigured } from '../../config/supabaseConfig';
import { tapeSynth } from '../../utils/tapeSynth';

interface PdaDiagnosticsModalProps {
  open: boolean;
  onClose: () => void;
}

const DIAG_CHECKS = [
  { id: 'cpu', label: 'Криптомодуль АРМ-04 «Горизонт» (AES-256)' },
  { id: 'cloud', label: 'Синхронизация облачного узла Supabase' },
  { id: 'vault', label: 'Целостность хранилища паролей и ключей' },
  { id: 'audio', label: 'Аудиосинтезатор и радиоприёмник КПК' },
  { id: 'radar', label: 'Экран пеленгации и сигнатур S.T.A.G.' },
];

export function PdaDiagnosticsModal({ open, onClose }: PdaDiagnosticsModalProps) {
  const { profile } = usePlayerAuth();
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);

  const runScan = () => {
    setStep(0);
    setRunning(true);
    tapeSynth.playTabSwitch();
  };

  useEffect(() => {
    if (!open) return;
    runScan();
  }, [open]);

  useEffect(() => {
    if (!open || !running) return;
    const t = window.setInterval(() => {
      setStep((prev) => {
        const next = prev + 1;
        tapeSynth.playClick(620 + next * 55);
        if (next >= DIAG_CHECKS.length) {
          setRunning(false);
          tapeSynth.playAlertBeep();
          window.clearInterval(t);
        }
        return next;
      });
    }, 320);
    return () => window.clearInterval(t);
  }, [open, running]);

  if (!open) return null;

  const trace = getStagTraceInfo(
    Boolean(profile?.hackerFlag),
    profile?.hackerAttempts ?? 0,
    profile?.lastHackerAt
  );
  const themeId = getSavedPdaTheme();
  const themeName = PDA_THEMES.find((t) => t.id === themeId)?.name ?? themeId;
  const deviceFp = getDeviceFingerprintId();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-lg border border-emerald-500/40 bg-[#0a0f14] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-black/45 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white uppercase sm:text-lg">
                Системная диагностика КПК АРМ-04
              </h2>
              <p className="font-mono-tech text-[10px] text-slate-400">
                Технический паспорт и проверка чистоты канала
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-400 hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* Animated Check List */}
          <div className="space-y-2 rounded border border-slate-800 bg-black/50 p-3.5 font-mono-tech text-xs">
            {DIAG_CHECKS.map((chk, idx) => {
              const done = idx < step;
              const current = idx === step && running;
              return (
                <div key={chk.id} className="flex items-center justify-between gap-2">
                  <span className={done ? 'text-slate-200' : 'text-slate-500'}>
                    {chk.label}
                  </span>
                  <span className="shrink-0">
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>OK</span>
                      </span>
                    ) : current ? (
                      <span className="animate-pulse text-[10px] text-amber-300">СКАН...</span>
                    ) : (
                      <span className="text-[10px] text-slate-600">ОЖИДАНИЕ</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Tech Specs Summary */}
          <div className="grid grid-cols-2 gap-2.5 font-mono-tech text-[11px]">
            <div className="rounded border border-slate-800 bg-black/40 p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">Оператор</div>
              <div className="mt-0.5 font-bold text-white">{profile?.username ?? '—'}</div>
            </div>
            <div className="rounded border border-slate-800 bg-black/40 p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">ID устройства</div>
              <div className="mt-0.5 truncate font-bold text-cyan-300">{deviceFp}</div>
            </div>
            <div className="rounded border border-slate-800 bg-black/40 p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">Стиль КПК / Облако</div>
              <div className="mt-0.5 truncate text-emerald-300">
                {themeName} · {isSupabaseConfigured() ? 'CLOUD' : 'LOCAL'}
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-black/40 p-2.5">
              <div className="text-[9px] text-slate-500 uppercase">Пеленг S.T.A.G.</div>
              <div
                className={`mt-0.5 flex items-center gap-1 font-bold ${
                  trace.percent > 0 ? 'text-red-300' : 'text-emerald-300'
                }`}
              >
                {trace.percent > 0 && <ShieldAlert className="h-3.5 w-3.5" />}
                <span>
                  {trace.percent}% {trace.percent > 0 ? `(${trace.countdownText})` : '(чисто)'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={runScan}
              disabled={running}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 font-mono-tech text-xs font-semibold text-emerald-300 uppercase hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
              <span>Повторить скан</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
