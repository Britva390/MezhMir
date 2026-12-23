import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  StickyNote,
  Terminal,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { tapeSynth } from '../../utils/tapeSynth';
import {
  CascadeCompleteResult,
  HackCascadeRunner,
} from './games/HackCascadeRunner';
import { MilitaryCipherGame } from './games/MilitaryCipherGame';
import { HACK_GAMES_CATALOG, HackGameId } from './games/types';
import {
  reportMilitaryHackCompleted,
  verifyStaffHackGateCode,
} from '../../services/tacticalPdaService';

interface SectionLockGateProps {
  title: string;
  subtitle: string;
  badge: string;
  sectionKey:
    | 'audio'
    | 'photos'
    | 'staff'
    | 'patients'
    | 'special'
    | 'island'
    | 'stashes'
    | 'registry'
    | 'quantum';
  targetKey?: string;
  expectedPasswords: string[];
  hintCode: string;
  onUnlock: () => void;
}

type TrapStage = 'none' | 'breach_accept' | 'breach_alarm' | 'hacking' | 'unlocked';

function pickQuantumTrapGames(): HackGameId[] {
  const pool = [...HACK_GAMES_CATALOG.map((g) => g.id)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function SectionLockGate({
  title,
  subtitle,
  badge,
  sectionKey,
  targetKey,
  expectedPasswords,
  hintCode,
  onUnlock,
}: SectionLockGateProps) {
  const {
    profile,
    verifyUnlock,
    siteSettings,
    flagCmdHackerFail,
    unlockSectionByHack,
  } = usePlayerAuth();

  const [input, setInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);

  // Ивент-ловушка для сектора «Квантовые опыты» (QIT-06)
  const [trapStage, setTrapStage] = useState<TrapStage>('none');
  const [trapGames, setTrapGames] = useState<HackGameId[]>([]);
  const [alarmCountdown, setAlarmCountdown] = useState(10);

  // Военный крипто-взлом только для раздела «Фотоархив» (photos)
  const supportsMilitaryHack = sectionKey === 'photos';
  const [staffHackPhase, setStaffHackPhase] = useState<'none' | 'gate' | 'game'>('none');
  const [hackGateInput, setHackGateInput] = useState('');
  const [hackGateError, setHackGateError] = useState('');
  const [hackGateChecking, setHackGateChecking] = useState(false);
  const [recoveredCipherCode, setRecoveredCipherCode] = useState('');

  const isQuantumTrap =
    sectionKey === 'quantum' && Boolean(siteSettings?.quantumTrapEnabled ?? true);
  const isQuantumTrapBurned =
    isQuantumTrap &&
    Boolean(profile?.unlockedState?.quantumTrapUsed) &&
    !Boolean(profile?.unlockedState?.quantum);

  // Анимация перехвата: 0.95с «пароль принят» -> 10с тревога S.T.A.G. -> автозапуск взлома
  useEffect(() => {
    if (trapStage !== 'breach_accept') return;
    tapeSynth.playAlertBeep();
    const timer = window.setTimeout(() => {
      tapeSynth.playCriticalAlarm();
      setAlarmCountdown(10);
      setTrapStage('breach_alarm');
    }, 950);
    return () => window.clearTimeout(timer);
  }, [trapStage]);

  useEffect(() => {
    if (trapStage !== 'breach_alarm') return;
    if (alarmCountdown <= 0) {
      tapeSynth.playTabSwitch();
      setTrapGames(pickQuantumTrapGames());
      setTrapStage('hacking');
      return;
    }
    const tick = window.setTimeout(() => {
      setAlarmCountdown((c) => c - 1);
    }, 1000);
    return () => window.clearTimeout(tick);
  }, [trapStage, alarmCountdown]);

  const startTrapHackNow = () => {
    tapeSynth.playTabSwitch();
    setTrapGames(pickQuantumTrapGames());
    setTrapStage('hacking');
  };

  const handleTrapCascadeComplete = async (res: CascadeCompleteResult) => {
    tapeSynth.playAlertBeep();
    setTrapStage('unlocked');
    await Promise.all([
      unlockSectionByHack('quantum', {
        perfect: res.perfect,
        isGhost: false,
      }),
      new Promise((resolve) => window.setTimeout(resolve, 900)),
    ]);
    onUnlock();
  };

  const handleHackGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hackGateChecking) return;
    setHackGateChecking(true);
    setHackGateError('');
    const res = await verifyStaffHackGateCode(hackGateInput);
    setHackGateChecking(false);
    if (!res.ok) {
      tapeSynth.playAlertBeep();
      setHackGateError(res.error ?? 'Неверный стартовый код военного взлома.');
      return;
    }
    tapeSynth.playTabSwitch();
    setHackGateInput('');
    setStaffHackPhase('game');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setChecking(true);
    try {
      if (supportsMilitaryHack) {
        const gateCheck = await verifyStaffHackGateCode(input);
        if (gateCheck.ok) {
          tapeSynth.playTabSwitch();
          setError('');
          setInput('');
          setStaffHackPhase('game');
          return;
        }
      }

      const res = await verifyUnlock({
        scope: 'section',
        targetId: sectionKey,
        enteredPassword: input,
        logTargetKey: targetKey ?? badge,
        fallbackAllowedPasswords: expectedPasswords,
        trapOnly: isQuantumTrap,
      });
      if (res.ok) {
        setError('');
        if (isQuantumTrap) {
          setTrapStage('breach_accept');
          return;
        }
        onUnlock();
        return;
      }

      setError(
        res.trapBurned
          ? `[ERR 410] ${res.error ?? 'Попытка взлома QIT-06 уже израсходована и аннулирована.'}`
          : res.networkError
            ? `[СЕТЬ / СЕРВЕР] ${res.error ?? 'Нет связи с сервером проверки паролей.'}`
            : res.rateLimited
              ? `[ЗАЩИТА] ${res.error}`
              : '[ERR 403] ОТКАЗАНО В ДОСТУПЕ: НЕВЕРНЫЙ КЛЮЧ РАЗДЕЛА.'
      );
      setShaking(true);
      setTimeout(() => setShaking(false), 380);
    } finally {
      setChecking(false);
    }
  };

  if (trapStage === 'breach_accept' || trapStage === 'breach_alarm') {
    const isAlarm = trapStage === 'breach_alarm';
    return (
      <div
        className={`mx-auto my-4 max-w-xl rounded-md border p-6 shadow-2xl transition-all duration-300 ${
          isAlarm
            ? 'animate-shake border-red-500/70 bg-[#140709] shadow-red-950/60'
            : 'border-emerald-500/50 bg-[#07120e]'
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <span
              className={`font-mono-tech text-[10px] tracking-[0.2em] uppercase ${
                isAlarm ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {isAlarm
                ? 'ALARM 503 // АКТИВНАЯ КОНТРМЕРА S.T.A.G.'
                : `${badge} // КЛЮЧ ПОДТВЕРЖДЁН`}
            </span>
            <h3 className="font-display mt-1 text-xl font-bold tracking-wide text-white uppercase sm:text-2xl">
              {isAlarm
                ? 'ЭКСТРЕННАЯ БЛОКИРОВКА ДАННЫХ!'
                : 'ОТКРЫТИЕ АРХИВНОГО ТЕРМИНАЛА 04...'}
            </h3>
          </div>
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded border ${
              isAlarm
                ? 'animate-pulse border-red-500 bg-red-500/20 text-red-400'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
            }`}
          >
            {isAlarm ? (
              <AlertTriangle className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </div>
        </div>

        <div className="mt-4 space-y-3 font-mono-tech text-xs">
          <div className="rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300">
            [OK] Ключ сектора <span className="font-bold">QIT-06</span> принят.
            Запрошена расшифровка архивного дампа...
          </div>

          {isAlarm && (
            <>
              <div className="rounded border border-red-500/50 bg-red-950/60 px-3.5 py-3 text-red-200">
                <p className="font-bold text-red-300 uppercase">
                  [ВНИМАНИЕ] СРАБОТАЛА СИСТЕМА БЕЗОПАСНОСТИ S.T.A.G.!
                </p>
                <p className="mt-1.5 leading-relaxed text-red-200/90">
                  Обнаружен неавторизованный запрос к файлам проекта «Квантовые опыты».
                  Только что открытые данные принудительно{' '}
                  <span className="font-bold text-white">
                    перешифрованы и заблокированы
                  </span>{' '}
                  протоколом сдерживания!
                </p>
                <p className="mt-2 text-[11px] text-amber-300">
                  &gt; Требуется ручной перехват контрзащиты: 3 крипто-протокола CMD.
                </p>
                <p className="mt-1.5 rounded border border-amber-500/40 bg-black/50 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                  ВНИМАНИЕ: У вас только ОДНА попытка! При ошибке на любом этапе,
                  отмене или закрытии страницы ключ доступа для вашего профиля будет
                  аннулирован навсегда.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] text-red-300/90">
                  Автозапуск CMD-перехвата через{' '}
                  <span className="font-bold text-white">
                    {Math.max(0, alarmCountdown)} сек.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={startTrapHackNow}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded bg-red-600 px-4 py-2.5 text-xs font-bold tracking-wider text-white uppercase shadow-lg shadow-red-900/40 transition-colors hover:bg-red-500"
                >
                  <Terminal className="h-4 w-4" />
                  <span>Запустить взлом сейчас</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (trapStage === 'hacking') {
    return (
      <div className="mx-auto my-2 max-w-4xl">
        <HackCascadeRunner
          title="ПЕРЕХВАТ КОНТРЗАЩИТЫ S.T.A.G. // QIT-06"
          subtitle="Система перешифровала архив после ввода пароля. Пройдите 3 протокола без права на ошибку."
          gameIds={trapGames}
          singleAttempt
          onStageFail={(reason) => {
            void flagCmdHackerFail(`[QIT-06 TRAP] ${reason}`);
          }}
          onComplete={handleTrapCascadeComplete}
          onAbort={() => {
            setTrapStage('none');
          }}
        />
      </div>
    );
  }

  if (trapStage === 'unlocked') {
    return (
      <div className="mx-auto my-4 max-w-lg rounded-md border border-emerald-500/50 bg-[#07140e] p-6 text-center shadow-xl">
        <ShieldCheck className="mx-auto h-10 w-10 text-emerald-400" />
        <p className="font-mono-tech mt-3 text-xs font-bold tracking-widest text-emerald-300 uppercase">
          КОНТРЗАЩИТА ПОДАВЛЕНА // ШИФР СНЯТ
        </p>
        <p className="mt-1 text-xs text-slate-300">
          Доступ к Архивному терминалу 04 «Квантовые опыты» открыт...
        </p>
      </div>
    );
  }

  if (isQuantumTrapBurned) {
    return (
      <div className="mx-auto my-4 max-w-lg rounded-md border border-red-500/60 bg-[#120709] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-red-900/60 pb-4">
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.2em] text-red-400 uppercase">
              ERR 410 // КЛЮЧ {badge} АННУЛИРОВАН
            </span>
            <h3 className="font-display mt-1 text-xl font-bold tracking-wide text-white uppercase sm:text-2xl">
              ПОПЫТКА ВЗЛОМА УТРАЧЕНА
            </h3>
            <p className="mt-1 text-xs text-red-200/80">{title}</p>
          </div>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-red-500/60 bg-red-500/15 text-red-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4 space-y-2.5 rounded border border-red-500/40 bg-black/50 p-4 font-mono-tech text-xs text-red-200">
          <p className="font-bold text-red-300 uppercase">
            ДОСТУП К СЕКТОРУ ЗАБЛОКИРОВАН НАВСЕГДА ДЛЯ ВАШЕГО ПРОФИЛЯ
          </p>
          <p className="leading-relaxed text-slate-300">
            Вы уже активировали ключ доступа с сервера, но не смогли подавить
            контрзащиту S.T.A.G. В соответствии с протоколом сдерживания повторный
            ввод этого ключа для вашей учётной записи невозможен.
          </p>
        </div>
      </div>
    );
  }

  if (staffHackPhase === 'gate' && supportsMilitaryHack) {
    return (
      <div className="mx-auto my-4 max-w-lg rounded-md border border-amber-500/50 bg-[#0b0e13] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              ДЕШИФРАТОР S.T.A.G. // ЗАПУСК ПРОТОКОЛА
            </span>
            <h3 className="font-display mt-1 text-xl font-bold text-white uppercase">
              {sectionKey === 'photos'
                ? 'Военный взлом «Фотоархива»'
                : 'Военный взлом «Персонала»'}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Введите стартовый код запуска военного дешифратора, чтобы начать 6-ступенчатый каскад взлома.
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 text-amber-300">
            <Terminal className="h-5 w-5" />
          </div>
        </div>

        <form onSubmit={handleHackGateSubmit} className="mt-5 space-y-3.5">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-400" />
            <input
              type="password"
              value={hackGateInput}
              onChange={(e) => {
                setHackGateInput(e.target.value);
                if (hackGateError) setHackGateError('');
              }}
              placeholder="Введите код запуска взлома..."
              autoComplete="off"
              autoFocus
              className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-3 pr-4 pl-10 text-xs tracking-wider text-amber-200 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {hackGateError && (
            <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{hackGateError}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={hackGateChecking}
              className="font-mono-tech flex flex-1 cursor-pointer items-center justify-center gap-2 rounded bg-amber-500 px-4 py-2.5 text-xs font-bold tracking-wider text-slate-950 uppercase hover:bg-amber-400 disabled:opacity-60"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>{hackGateChecking ? 'ПРОВЕРКА...' : 'Запустить взлом'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffHackPhase('none');
                setHackGateError('');
              }}
              className="font-mono-tech cursor-pointer rounded border border-slate-700 bg-black/60 px-4 py-2.5 text-xs text-slate-300 uppercase hover:text-white"
            >
              Назад
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (staffHackPhase === 'game' && supportsMilitaryHack) {
    return (
      <MilitaryCipherGame
        onCancel={() => setStaffHackPhase('none')}
        onWinReport={(stats) => {
          if (!profile) return;
          void reportMilitaryHackCompleted({
            sectionId: sectionKey,
            userId: profile.id,
            username: profile.username,
            durationSec: stats.elapsedSec,
            errors: stats.errors,
          });
        }}
        onCodeRecovered={(code) => {
          setStaffHackPhase('none');
          setError('');
          if (sectionKey === 'photos') {
            void (async () => {
              tapeSynth.playAlertBeep();
              await unlockSectionByHack('photos', { perfect: true });
              onUnlock();
            })();
            return;
          }
          setRecoveredCipherCode(code);
          setInput(code);
        }}
      />
    );
  }

  return (
    <div
      className={`mx-auto my-4 max-w-lg rounded-md border border-slate-800 bg-[#0a0f14] p-6 shadow-xl ${
        shaking ? 'animate-shake' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
            {badge} // ТРЕБУЕТСЯ ОТДЕЛЬНЫЙ КЛЮЧ
          </span>
          <h3 className="font-display mt-1 text-xl font-bold tracking-wide text-white uppercase sm:text-2xl">
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-red-500/40 bg-red-500/10 text-red-400">
          <Lock className="h-5 w-5" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-400" />
          <input
            type={showPass ? 'text' : 'password'}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError('');
            }}
            placeholder="Введите пароль доступа к разделу..."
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

        {error && (
          <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={checking}
          className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-4 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>{checking ? 'ПРОВЕРКА...' : 'Разблокировать раздел'}</span>
        </button>

        {supportsMilitaryHack && (
          <div className="space-y-2 border-t border-slate-800 pt-3.5">
            {recoveredCipherCode && (
              <div className="rounded border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 font-mono-tech text-[11px] text-emerald-200">
                Военный шифр вскрыт! Восстановленный ключ{' '}
                <strong className="text-emerald-300">{recoveredCipherCode}</strong> подставлен в поле выше — нажмите «Разблокировать раздел».
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setHackGateError('');
                setStaffHackPhase('gate');
              }}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-amber-500/55 bg-amber-500/15 px-4 py-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition-colors hover:bg-amber-500/25"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Военный взлом</span>
            </button>
          </div>
        )}
      </form>

      {TERMINAL_CONFIG.showDemoStickyNote && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-amber-400/25 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-100/85">
          <span className="flex items-center gap-2">
            <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Тестовый ключ:{' '}
              <code className="font-mono-tech rounded bg-black/40 px-1.5 py-0.5 font-bold text-amber-200">
                {hintCode}
              </code>
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setInput(hintCode);
              setError('');
            }}
            className="cursor-pointer rounded border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 font-mono-tech text-[10px] font-semibold text-amber-200 uppercase hover:bg-amber-400/25"
          >
            Подставить
          </button>
        </div>
      )}
    </div>
  );
}
