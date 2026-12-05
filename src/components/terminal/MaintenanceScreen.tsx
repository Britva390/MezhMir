import { Wrench, LogOut, Biohazard } from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalConfig';

interface MaintenanceScreenProps {
  message: string;
  username?: string;
  onLogout: () => void;
}

export function MaintenanceScreen({
  message,
  username,
  onLogout,
}: MaintenanceScreenProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050709] p-4 sm:p-8">
      <div className="lab-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="crt-scanlines pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute top-1/3 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-amber-500/10 blur-[140px]" />

      <div className="relative z-10 w-full max-w-lg rounded-lg border border-amber-500/45 bg-[#0a0f14]/95 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3.5 border-b border-slate-800 pb-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 text-amber-300">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              {TERMINAL_CONFIG.instituteName}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
              Технические работы
            </h1>
          </div>
        </div>

        <div className="mt-5 rounded border border-amber-500/30 bg-amber-950/20 p-4 text-sm leading-relaxed text-amber-100">
          {message}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <div className="flex items-center gap-2 font-mono-tech text-[11px] text-slate-400">
            <Biohazard className="h-3.5 w-3.5 text-amber-400" />
            <span>Аккаунт: {username ?? 'игрок'}</span>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono-tech text-xs text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Выйти / Сменить аккаунт</span>
          </button>
        </div>
      </div>
    </div>
  );
}
