import { FormEvent, useState } from 'react';
import { Lock, KeyRound, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { tapeSynth } from '../../utils/tapeSynth';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

interface DocsLockGateProps {
  onUnlock: () => void;
}

export function DocsLockGate({ onUnlock }: DocsLockGateProps) {
  const { verifyUnlock } = usePlayerAuth();
  const [adminPassword, setAdminPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminShake, setAdminShake] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    try {
      const res = await verifyUnlock({
        scope: 'section',
        targetId: 'docs',
        enteredPassword: adminPassword,
        logTargetKey: 'DOCS',
        fallbackAllowedPasswords: TERMINAL_CONFIG.passwords.docsAdmin,
      });
      if (res.ok) {
        tapeSynth.playClick(760);
        setAdminError('');
        onUnlock();
      } else {
        tapeSynth.playClick(220);
        setAdminError(
          res.networkError
            ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки.'}`
            : res.rateLimited
              ? `[ЗАЩИТА] ${res.error}`
              : 'ДОСТУП ЗАПРЕЩЁН // НЕВЕРНЫЙ ПАРОЛЬ ДОСТУПА'
        );
        setAdminShake(true);
        setTimeout(() => setAdminShake(false), 450);
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mx-auto my-4 max-w-lg">
      <div
        className={`rounded-md border border-slate-800 bg-[#0a0f14] p-6 shadow-xl ${
          adminShake ? 'animate-shake' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.2em] text-red-400 uppercase">
              ДОСТУП ОГРАНИЧЕН // УРОВЕНЬ «ОМЕГА»
            </span>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-wide text-white uppercase">
              Секретные документы закрыты
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Расшифровка тома возможна только по личному ключу доступа администратора базы.
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-red-500/40 bg-red-500/10 text-red-400">
            <Lock className="h-5 w-5" />
          </div>
        </div>

        <form onSubmit={handleAdminSubmit} className="mt-5 space-y-3.5">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-400" />
            <input
              type={showPass ? 'text' : 'password'}
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                if (adminError) setAdminError('');
              }}
              placeholder="Введите пароль доступа к документам..."
              autoComplete="off"
              className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-3 pr-10 pl-10 text-xs tracking-wider text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {adminError && (
            <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{adminError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={checking}
            className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-emerald-500 disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{checking ? 'ПРОВЕРКА...' : 'Открыть документы'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
