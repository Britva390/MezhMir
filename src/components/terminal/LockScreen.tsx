import { useEffect, useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  Terminal,
  StickyNote,
  Biohazard,
  LogOut,
  User,
  Palette,
  ShieldCheck,
  Zap,
  ArrowLeft,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalConfig';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getStagTraceInfo } from '../../utils/stagTrace';
import { applyPdaTheme, getSavedPdaTheme, PdaThemeId } from '../../utils/pdaTheme';
import { tapeSynth } from '../../utils/tapeSynth';
import { ThemePickerModal } from './ThemePickerModal';
import { StagBrandLogo } from './StagBrandLogo';
import { CascadeCompleteResult, HackCascadeRunner } from './games/HackCascadeRunner';
import { HACK_GAMES_CATALOG, HackGameId } from './games/types';

interface LockScreenProps {
  onUnlock: () => void;
}

function pickTerminalHackGames(count: 3 | 6): HackGameId[] {
  return HACK_GAMES_CATALOG.map((g) => g.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

export function LockScreen({ onUnlock }: LockScreenProps) {
  const { profile, logout, verifyUnlock, flagCmdHackerFail, unlockSectionByHack } = usePlayerAuth();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [pdaTheme, setPdaTheme] = useState<PdaThemeId>(() => getSavedPdaTheme());
  const [hackStage, setHackStage] = useState<'none' | 'select' | 'running'>('none');
  const [hackGames, setHackGames] = useState<HackGameId[]>([]);
  const [isGhostMode, setIsGhostMode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now();
      setNowMs(n);
      setClock(
        new Date(n).toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const trace = getStagTraceInfo(
    Boolean(profile?.hackerFlag),
    profile?.hackerAttempts ?? 0,
    profile?.lastHackerAt,
    nowMs
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    try {
      const res = await verifyUnlock({
        scope: 'section',
        targetId: 'terminal',
        enteredPassword: password,
        logTargetKey: 'TERMINAL',
        fallbackAllowedPasswords: TERMINAL_CONFIG.passwords.terminal,
      });

      if (res.ok) {
        setErrorMsg('');
        onUnlock();
        return;
      }

      if (!res.networkError) {
        setAttempts((a) => a + 1);
      }
      setErrorMsg(
        res.networkError
          ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером авторизации (Supabase).'}`
          : res.rateLimited
            ? `[ЗАЩИТА] ${res.error}`
            : `[ERR 403] НЕВЕРНЫЙ КЛЮЧ ДОСТУПА. ПОПЫТКА #${attempts + 1} ЗАФИКСИРОВАНА В ЖУРНАЛЕ.`
      );
      setShaking(true);
      setTimeout(() => setShaking(false), 380);
    } finally {
      setChecking(false);
    }
  };

  const startTerminalCascade = (count: 3 | 6) => {
    tapeSynth.playTabSwitch();
    setIsGhostMode(count === 6);
    setHackGames(pickTerminalHackGames(count));
    setHackStage('running');
  };

  const handleCascadeComplete = async (res: CascadeCompleteResult) => {
    await unlockSectionByHack('terminal', {
      perfect: res.perfect,
      isGhost: isGhostMode,
    });
    setHackStage('none');
    onUnlock();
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
          <button
            type="button"
            onClick={() => setThemeOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2 py-0.5 text-[10px] text-cyan-300 hover:border-cyan-500/60"
          >
            <Palette className="h-3 w-3" />
            <span>Стиль</span>
          </button>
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
      <div className={`relative z-10 mx-auto my-8 w-full ${hackStage === 'running' ? 'max-w-4xl' : 'max-w-xl'}`}>
        {hackStage === 'running' ? (
          <HackCascadeRunner
            title={
              isGhostMode
                ? 'CMD // ОПЕРАЦИЯ «ПРИЗРАК» — ВЗЛОМ АРМ-04 (6 ПРОТОКОЛОВ)'
                : 'CMD // КАСКАДНЫЙ ВЗЛОМ ШЛЮЗА АРМ-04 (3 ПРОТОКОЛА)'
            }
            subtitle="Обход криптографической защиты главного терминала S.T.A.G. Чистое прохождение снижает розыск."
            gameIds={hackGames}
            onStageFail={(reason) => {
              void flagCmdHackerFail(`[TERMINAL] ${reason}`);
            }}
            onComplete={(res) => {
              void handleCascadeComplete(res);
            }}
            onAbort={() => {
              tapeSynth.playClick(420);
              setHackStage('select');
            }}
          />
        ) : hackStage === 'select' ? (
          <div className="lab-panel rounded-lg p-6 sm:p-8">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800/80 pb-3.5">
              <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-amber-300 uppercase">
                <Terminal className="h-4 w-4" />
                <span>CMD // АВАРИЙНЫЙ ВЗЛОМ ГЛАВНОГО ШЛЮЗА</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  tapeSynth.playClick(420);
                  setHackStage('none');
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2.5 py-1 font-mono-tech text-[10px] text-slate-300 uppercase hover:border-slate-500 hover:text-white"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>К вводу пароля</span>
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-black/45 px-3.5 py-2.5 font-mono-tech text-[11px]">
              <span className="flex items-center gap-1.5 font-bold text-emerald-300 uppercase">
                <Zap className="h-3.5 w-3.5" />
                <span>Выберите протокол взлома</span>
              </span>
              <span className="text-slate-400">
                Текущий пеленг S.T.A.G.:{' '}
                <strong className={trace.percent >= 50 ? 'text-red-400' : 'text-emerald-300'}>
                  {trace.percent}%
                </strong>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => startTerminalCascade(3)}
                className="cursor-pointer rounded border border-emerald-500/50 bg-emerald-500/10 p-4 text-left transition-all hover:bg-emerald-500/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-xs font-bold text-emerald-300 uppercase">
                    [1] Стандарт (3 игры)
                  </span>
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] text-emerald-200">
                    ~3–5 МИН
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  3 случайных крипто-протокола подряд. Открывает доступ в терминал. Без сбоев
                  снижает розыск S.T.A.G. на <strong className="text-emerald-300">−25%</strong>.
                </p>
              </button>

              <button
                type="button"
                onClick={() => startTerminalCascade(6)}
                className="cursor-pointer rounded border border-cyan-500/50 bg-cyan-500/10 p-4 text-left transition-all hover:bg-cyan-500/20"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-xs font-bold text-cyan-300 uppercase">
                    [2] «Призрак» (6 игр)
                  </span>
                  <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] text-cyan-200">
                    ~8–12 МИН
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Все 6 испытаний: Матрица, Плата, Био-сапёр, Дешифратор, Осциллограф и Радиошифр.
                  Открывает терминал, снижает розыск до{' '}
                  <strong className="text-cyan-200">−50%</strong> и даёт достижение!
                </p>
              </button>
            </div>

            <div className="mt-4 rounded border border-amber-500/30 bg-amber-950/20 px-3 py-2 font-mono-tech text-[10px] text-amber-200">
              ВНИМАНИЕ (RP-ставки): Провал любой отдельной мини-игры немедленно добавляет{' '}
              <strong>+25%</strong> к шкале пеленгации S.T.A.G.
            </div>
          </div>
        ) : (
        <div className={`lab-panel rounded-lg p-6 sm:p-8 ${shaking ? 'animate-shake' : ''}`}>
          {/* S.T.A.G. Corporate Logo Strip */}
          <div className="mb-4 flex items-center justify-between border-b border-slate-800/80 pb-3.5">
            <StagBrandLogo className="h-7 w-auto sm:h-8" />
            <div className="inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-red-400 uppercase">
              <Lock className="h-3 w-3" />
              <span>ЗАБЛОКИРОВАНО</span>
            </div>
          </div>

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

            {trace.percent > 0 && (
              <div
                className={`rounded border px-3.5 py-2.5 font-mono-tech text-[11px] ${
                  trace.isDispatched
                    ? 'border-red-500 bg-red-950/75 text-red-100'
                    : 'border-red-500/55 bg-red-950/35 text-red-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold uppercase">
                    ПЕЛЕНГ S.T.A.G.: {trace.percent}%
                    {trace.isDispatched ? ' — ОТРЯД ВЫЕХАЛ!' : ''}
                  </span>
                  <span className="text-[10px] text-amber-300">
                    ⏳ −25% через {trace.countdownText}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-4 gap-1">
                  {[25, 50, 75, 100].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-sm ${
                        trace.percent >= step
                          ? step === 100
                            ? 'bg-red-500'
                            : 'bg-amber-500'
                          : 'bg-black/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={checking}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-5 py-3.5 text-xs font-bold tracking-[0.18em] text-white uppercase shadow-[0_0_24px_rgba(16,185,129,0.28)] transition-all hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{checking ? 'ПРОВЕРКА...' : 'Расшифровать и войти в систему'}</span>
            </button>
          </form>

          {/* CMD Emergency Hack Option (Main Entrance Only) */}
          <div className="mt-5 border-t border-slate-800 pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px]">
              <span className="font-bold text-amber-400 uppercase">
                Нет ключа доступа? Взлом через CMD
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                −25% / −50% S.T.A.G. при чистом обходе
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                tapeSynth.playTabSwitch();
                setHackStage('select');
              }}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-amber-500/45 bg-amber-500/10 px-4 py-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition-colors hover:bg-amber-500/20"
            >
              <Terminal className="h-4 w-4" />
              <span>Запустить взлом через CMD (3 или 6 протоколов)</span>
            </button>

            <p className="mt-1.5 text-center font-mono-tech text-[10px] text-slate-500">
              Сбой на любом из протоколов повышает пеленгацию S.T.A.G. (+25%).
            </p>
          </div>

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
                      {TERMINAL_CONFIG.passwords.terminal[0] ?? '—'}
                    </code>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPassword(TERMINAL_CONFIG.passwords.terminal[0] ?? '');
                  setErrorMsg('');
                }}
                className="font-mono-tech shrink-0 cursor-pointer rounded border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 uppercase transition-colors hover:bg-amber-400/25"
              >
                Подставить
              </button>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Bottom warning */}
      <div className="relative z-10 mx-auto w-full max-w-4xl border-t border-slate-800/80 pt-3 text-center font-mono-tech text-[10px] tracking-wider text-slate-500 uppercase">
        ВНИМАНИЕ: НЕСАНКЦИОНИРОВАННЫЙ ДОСТУП РАССМАТРИВАЕТСЯ ОТДЕЛОМ БЕЗОПАСНОСТИ И СПЕЦГРУППОЙ S.T.A.G. INDUSTRIES
      </div>

      <ThemePickerModal
        open={themeOpen}
        currentTheme={pdaTheme}
        onSelectTheme={(next) => {
          applyPdaTheme(next);
          setPdaTheme(next);
        }}
        onClose={() => setThemeOpen(false)}
      />
    </div>
  );
}
