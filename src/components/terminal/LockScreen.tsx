import { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, KeyRound, ShieldAlert, Terminal, StickyNote, Biohazard, LogOut, User } from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';

interface LockScreenProps {
  onUnlock: () => void;
}

export function LockScreen({ onUnlock }: LockScreenProps) {
  const { profile, logout, recordAttempt } = usePlayerAuth();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const t = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawEntered = password.trim();
    const cleaned = rawEntered.toUpperCase();
    const valid = TERMINAL_CONFIG.passwords.terminal.some((p) => p.toUpperCase() === cleaned);

    if (valid) {
      recordAttempt({
        eventType: 'unlock_section',
        targetKey: 'TERMINAL',
        enteredPassword: rawEntered,
        success: true,
      });
      setErrorMsg('');
      onUnlock();
      return;
    }

    recordAttempt({
      eventType: 'failed_password',
      targetKey: 'TERMINAL',
      enteredPassword: rawEntered || '(пусто)',
      success: false,
    });
    setAttempts((a) => a + 1);
    setErrorMsg(
      `[ERR 403] НЕВЕРНЫЙ КЛЮЧ ДОСТУПА. ПОПЫТКА #${attempts + 1} ЗАФИКСИРОВАНА В ЖУРНАЛЕ.`
    );
    setShaking(true);
    setTimeout(() => setShaking(false), 380);
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#050709] p-4 sm:p-8">
      {/* Background grid + eerie subtle glow */}
      <div className="lab-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="crt-scanlines pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[140px]" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-red-600/10 blur-[140px]" />

      {/* Top hardware bezel strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3 font-mono-tech text-[11px] text-slate-400">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
          <span className="text-slate-200">{TERMINAL_CONFIG.instituteName}</span>
        </div>
        <div className="flex items-center gap-4">
          {profile && (
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <User className="h-3.5 w-3.5" />
              <span>{profile.username}</span>
            </span>
          )}
          <span className="hidden sm:inline">{TERMINAL_CONFIG.sector}</span>
          <span className="text-emerald-400">{clock}</span>
          {profile && (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2 py-0.5 text-[10px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
            >
              <LogOut className="h-3 w-3" />
              <span>Выйти</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Locked Terminal Card */}
      <div className="relative z-10 mx-auto my-8 w-full max-w-xl">
        <div className={`lab-panel rounded-lg p-6 sm:p-8 ${shaking ? 'animate-shake' : ''}`}>
          {/* Terminal Boot Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Biohazard className="h-6 w-6" />
              </div>
              <div>
                <div className="font-mono-tech text-[11px] tracking-[0.2em] text-emerald-400 uppercase">
                  MEZHMIR // VIRUS RP
                </div>
                <h1 className="font-display text-2xl font-bold tracking-wide text-white uppercase sm:text-3xl">
                  {TERMINAL_CONFIG.workstationName}
                </h1>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-red-400 uppercase">
              <Lock className="h-3 w-3" />
              <span>ЗАБЛОКИРОВАНО</span>
            </div>
          </div>

          {/* System Boot Log */}
          <div className="mt-5 rounded border border-slate-800 bg-black/50 p-3.5 font-mono-tech text-[11px] leading-relaxed text-slate-400">
            <div className="flex items-center gap-2 text-emerald-400">
              <Terminal className="h-3.5 w-3.5" />
              <span>STAG-OS v2.4 [ОЛЕНИЙ ОСТРОВ — УЗЕЛ S.T.A.G. INDUSTRIES]</span>
            </div>
            <div className="mt-1.5 text-slate-400">
              &gt; База данных: <span className="text-slate-200">ЗАШИФРОВАНА (AES-256)</span>
            </div>
            <div>
              &gt; Архивы: <span className="text-slate-200">ЛИЧНЫЕ ДЕЛА, АУДИОПЕРЕХВАТЫ, ФОТО, ОТЧЁТЫ</span>
            </div>
            <div>
              &gt; Владелец АРМ: <span className="text-amber-300">{TERMINAL_CONFIG.operatorName}</span>
            </div>
          </div>

          {/* Password Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="terminal-password"
                className="font-mono-tech mb-2 flex items-center justify-between text-xs text-slate-300 uppercase"
              >
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Код доступа сотрудника S.T.A.G.</span>
                </span>
                <span className="text-[10px] text-slate-500">ДОПУСК III УРОВНЯ</span>
              </label>

              <div className="relative">
                <input
                  id="terminal-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Введите пароль терминала..."
                  autoFocus
                  autoComplete="off"
                  className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-3.5 pr-11 pl-4 text-sm tracking-wider text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
                  aria-label="Показать или скрыть пароль"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 font-mono-tech text-xs text-red-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-5 py-3.5 text-xs font-bold tracking-[0.18em] text-white uppercase shadow-[0_0_24px_rgba(16,185,129,0.28)] transition-all hover:bg-emerald-500 active:scale-[0.99]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Расшифровать и войти в систему</span>
            </button>
          </form>

          {/* Sticky note demo hint */}
          {TERMINAL_CONFIG.showDemoStickyNote && (
            <div className="mt-6 flex flex-col justify-between gap-3 rounded border border-amber-400/30 bg-amber-400/10 p-3.5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5 text-xs text-amber-100/90">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <div className="font-mono-tech text-[11px] font-semibold text-amber-300 uppercase">
                    Бумажный стикер на мониторе (черновик)
                  </div>
                  <div className="mt-0.5 text-amber-100/80">
                    Тестовый ключ доступа:{' '}
                    <code className="font-mono-tech rounded bg-black/40 px-1.5 py-0.5 font-bold text-amber-200">
                      {TERMINAL_CONFIG.passwords.terminal[0]}
                    </code>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPassword(TERMINAL_CONFIG.passwords.terminal[0]);
                  setErrorMsg('');
                }}
                className="font-mono-tech shrink-0 cursor-pointer rounded border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 uppercase transition-colors hover:bg-amber-400/25"
              >
                Подставить
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom warning */}
      <div className="relative z-10 mx-auto w-full max-w-4xl border-t border-slate-800/80 pt-3 text-center font-mono-tech text-[10px] tracking-wider text-slate-500 uppercase">
        ВНИМАНИЕ: НЕСАНКЦИОНИРОВАННЫЙ ДОСТУП РАССМАТРИВАЕТСЯ ОТДЕЛОМ БЕЗОПАСНОСТИ И СПЕЦГРУППОЙ S.T.A.G. INDUSTRIES
      </div>
    </div>
  );
}
