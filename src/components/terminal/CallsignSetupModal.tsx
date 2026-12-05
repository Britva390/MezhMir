import { useEffect, useState } from 'react';
import { UserCheck, ShieldAlert, X, Sparkles } from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { StagBrandLogo } from './StagBrandLogo';

interface CallsignSetupModalProps {
  open: boolean;
  forced?: boolean;
  onClose?: () => void;
}

function isPlaceholderName(name: string | null | undefined): boolean {
  if (!name) return true;
  return /^(Игрок-[0-9a-f]{4,}|Steam_\d+)$/i.test(name.trim());
}

export function CallsignSetupModal({
  open,
  forced = false,
  onClose,
}: CallsignSetupModalProps) {
  const { profile, setMyCallsign } = usePlayerAuth();
  const [callsign, setCallsign] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    const initial = !isPlaceholderName(profile.username)
      ? profile.username
      : profile.steamName && !isPlaceholderName(profile.steamName)
        ? profile.steamName
        : '';
    setCallsign(initial);
    setError('');
  }, [open, profile?.id]);

  if (!open || !profile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = callsign.replace(/\s+/g, ' ').trim();
    if (clean.length < 2) {
      setError('Укажите RP-позывной длиной минимум 2 символа.');
      return;
    }
    if (clean.length > 32) {
      setError('Позывной не должен превышать 32 символа.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = await setMyCallsign(clean);
      if (res.error) {
        setError(res.error);
        return;
      }
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  const canKeepSteamName = Boolean(
    profile.steamName && !isPlaceholderName(profile.steamName)
  );

  const handleKeepSteamName = async () => {
    if (!profile.steamName) return;
    setSaving(true);
    setError('');
    try {
      const res = await setMyCallsign(profile.steamName);
      if (res.error) {
        setError(res.error);
        return;
      }
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="lab-panel w-full max-w-md rounded-lg border border-emerald-500/45 bg-[#070b0f] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <StagBrandLogo className="h-6 w-auto" />
          {!forced && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded border border-slate-700 p-1 text-slate-400 hover:text-white"
              aria-label="Закрыть"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {profile.steamAvatar ? (
            <img
              src={profile.steamAvatar}
              alt=""
              className="h-12 w-12 shrink-0 rounded border border-[#66c0f4]/50 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
              <UserCheck className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] tracking-[0.18em] text-emerald-400 uppercase">
              {forced ? 'ПЕРВИЧНАЯ РЕГИСТРАЦИЯ ОПЕРАТОРА' : 'СМЕНА ПОЗЫВНОГО В ТЕРМИНАЛЕ'}
            </div>
            <h2 className="font-display truncate text-xl font-bold text-white uppercase">
              Ваш RP-позывной
            </h2>
            {profile.steamId && (
              <div className="truncate font-mono-tech text-[10px] text-[#66c0f4]">
                Steam: {profile.steamName ?? 'Подключён'} · {profile.steamId}
              </div>
            )}
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-300">
          Укажите ваш игровой позывной или имя персонажа на сервере MezhMir (например:{' '}
          <span className="text-emerald-300">Ворон</span>,{' '}
          <span className="text-emerald-300">Мельник</span>). Так вас легко узнают и игроки в
          рейтинге, и администрация.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="rp-callsign-input"
              className="font-mono-tech mb-1.5 block text-[11px] font-semibold text-slate-300 uppercase"
            >
              RP-позывной (от 2 до 32 символов)
            </label>
            <input
              id="rp-callsign-input"
              type="text"
              value={callsign}
              onChange={(e) => {
                setCallsign(e.target.value);
                if (error) setError('');
              }}
              placeholder="Например: Ворон-07 или Алексей Мельник"
              autoFocus
              maxLength={32}
              className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] px-3.5 py-3 text-sm text-emerald-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-xs text-red-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-4 py-3 text-xs font-bold tracking-[0.14em] text-white uppercase shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all hover:bg-emerald-500 disabled:opacity-60"
          >
            <UserCheck className="h-4 w-4" />
            <span>{saving ? 'СОХРАНЕНИЕ...' : 'Сохранить RP-позывной'}</span>
          </button>

          {forced && canKeepSteamName && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleKeepSteamName()}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-700 bg-black/50 px-4 py-2 text-[11px] text-slate-300 transition-colors hover:border-[#66c0f4]/50 hover:text-white disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#66c0f4]" />
              <span>Оставить ник из Steam ({profile.steamName})</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
