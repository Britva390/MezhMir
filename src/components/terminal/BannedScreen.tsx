import { Ban, ShieldAlert, LogOut } from 'lucide-react';
import { AccessBanInfo } from '../../services/playerAuthService';
import { TERMINAL_CONFIG } from '../../config/terminalConfig';

interface BannedScreenProps {
  ban: AccessBanInfo;
  username?: string;
  onLogout?: () => void;
}

export function BannedScreen({ ban, username, onLogout }: BannedScreenProps) {
  const banLabel =
    ban.type === 'ip'
      ? 'БЛОКИРОВКА ПО IP-АДРЕСУ'
      : ban.type === 'device'
        ? 'БЛОКИРОВКА УСТРОЙСТВА (ОТПЕЧАТОК БРАУЗЕРА)'
        : 'БЛОКИРОВКА УЧЁТНОЙ ЗАПИСИ';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#070305] p-6">
      <div className="lab-grid pointer-events-none absolute inset-0 opacity-60" />
      <div className="crt-scanlines pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-red-950/20" />

      <div className="relative z-10 w-full max-w-lg rounded-lg border-2 border-red-500/60 bg-[#0b0507]/95 p-6 text-center shadow-[0_0_60px_rgba(239,68,68,0.22)] sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-red-500/50 bg-red-500/15 text-red-400">
          <Ban className="h-8 w-8" />
        </div>

        <div className="mt-4 font-mono-tech text-[11px] tracking-[0.22em] text-red-400 uppercase">
          {TERMINAL_CONFIG.instituteName}
        </div>
        <h1 className="font-display mt-2 text-3xl font-bold text-white uppercase">
          ДОСТУП ЗАБЛОКИРОВАН
        </h1>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-3 py-1 font-mono-tech text-xs font-semibold text-red-300">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{banLabel}</span>
        </div>

        {username && (
          <div className="mt-4 font-mono-tech text-xs text-slate-400">
            Аккаунт: <strong className="text-slate-200">{username}</strong>
          </div>
        )}

        <div className="mt-4 rounded border border-red-500/30 bg-black/60 p-4 text-left font-mono-tech text-xs text-red-100">
          <div className="text-[10px] text-red-400 uppercase">Причина блокировки:</div>
          <div className="mt-1 leading-relaxed text-white">
            {ban.reason || 'Нарушение регламента службы безопасности S.T.A.G. INDUSTRIES.'}
          </div>
        </div>

        {onLogout && ban.type === 'account' && (
          <button
            onClick={onLogout}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded border border-slate-700 bg-black/50 px-5 py-2.5 font-mono-tech text-xs font-semibold text-slate-300 uppercase hover:border-red-500/50 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Выйти из аккаунта</span>
          </button>
        )}
      </div>
    </div>
  );
}
