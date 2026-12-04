import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Terminal,
  Lock,
  KeyRound,
  Usb,
  ShieldAlert,
  Sparkles,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { tapeSynth } from '../../utils/tapeSynth';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getStagTraceInfo } from '../../utils/stagTrace';

interface DocsLockGateProps {
  onUnlock: () => void;
}

type CmdStage =
  | 'closed'
  | 'usb'
  | 'cmd_unlock'
  | 'cmd_director'
  | 'hacking'
  | 'robocop_alert'
  | 'robocop_game'
  | 'robocop_win'
  | 'robocop_fail';

interface Balloon {
  id: number;
  x: number; // % 6..90
  y: number; // % 10..84
  vx: number;
  vy: number;
  size: number; // px
  colorClass: string;
}

const BALLOON_COLORS = [
  'bg-red-500/85 border-red-300 shadow-[0_0_18px_rgba(239,68,68,0.65)]',
  'bg-emerald-500/85 border-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.65)]',
  'bg-amber-500/85 border-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.65)]',
  'bg-cyan-500/85 border-cyan-200 shadow-[0_0_18px_rgba(6,182,212,0.65)]',
  'bg-rose-500/85 border-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.65)]',
];

const TARGET_BALLOONS = 35;
const GAME_DURATION_SEC = 30;
const MAX_CONCURRENT = 8;

function makeBalloon(id: number): Balloon {
  const angle = Math.random() * Math.PI * 2;
  const speed = 0.55 + Math.random() * 0.65;
  return {
    id,
    x: 10 + Math.random() * 78,
    y: 14 + Math.random() * 68,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    size: 46 + Math.floor(Math.random() * 14),
    colorClass: BALLOON_COLORS[id % BALLOON_COLORS.length],
  };
}

export function DocsLockGate({ onUnlock }: DocsLockGateProps) {
  const { profile, verifyUnlock, flagCmdHackerFail } = usePlayerAuth();
  // Method 1: Admin Password
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminShake, setAdminShake] = useState(false);

  // Method 2: CMD Mini-Game
  const [stage, setStage] = useState<CmdStage>('closed');
  const [usbInput, setUsbInput] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const [directorInput, setDirectorInput] = useState('');
  const [cmdError, setCmdError] = useState('');
  const [cmdLogs, setCmdLogs] = useState<string[]>([]);
  const [hackProgress, setHackProgress] = useState(0);

  // Robocop Balloon Game State
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [poppedCount, setPoppedCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SEC);

  const nextBalloonIdRef = useRef(1);
  const spawnedTotalRef = useRef(0);
  const poppedRef = useRef(0);

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
        res.rateLimited
          ? `[ЗАЩИТА] ${res.error}`
          : 'ДОСТУП ЗАПРЕЩЁН // НЕВЕРНЫЙ ПАРОЛЬ АДМИНИСТРАТОРА'
      );
      setAdminShake(true);
      setTimeout(() => setAdminShake(false), 450);
    }
  };

  const openCmdUsb = () => {
    tapeSynth.playClick(520);
    setStage('usb');
    setUsbInput('');
    setCmdError('');
    setCmdLogs([]);
  };

  const handleUsbSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (usbInput.trim() === TERMINAL_CONFIG.passwords.docsUsbCode) {
      tapeSynth.playClick(640);
      setCmdError('');
      setCmdInput('');
      setCmdLogs([
        'C:\\STAG\\BLOCK_ALPHA> mount USB_KEY_' + TERMINAL_CONFIG.passwords.docsUsbCode,
        '[USB] Флеш-накопитель #4412 подключён... OK',
        '[BOOT] Инициализация локального дешифратора HORIZON_CMD v2.4...',
        '[CRYPT] Обнаружен контейнер DOCUMENTS [ГРИФ: ОМЕГА]',
        '[WAIT] Требуется ручная команда взлома: введите /unlock',
      ]);
      setStage('cmd_unlock');
    } else {
      tapeSynth.playClick(210);
      setCmdError('ОШИБКА: НЕВЕРНЫЙ НОМЕР ФЛЕШ-НАКОПИТЕЛЯ');
      void flagCmdHackerFail(`CMD: неверный код USB (${usbInput.trim() || 'пусто'})`);
    }
  };

  const handleCmdUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = cmdInput.trim().toLowerCase();
    if (val === '/unlock') {
      tapeSynth.playClick(680);
      setCmdError('');
      setDirectorInput('');
      setCmdLogs((prev) => [
        ...prev,
        '> /unlock',
        '[EXEC] Обход базового шлюза... УСПЕШНО',
        '[AUTH] ЗАПРОС ЯДРА: Введите полное ФИО директора базы для подписи токена:',
      ]);
      setStage('cmd_director');
    } else {
      tapeSynth.playClick(210);
      setCmdError('НЕИЗВЕСТНАЯ КОМАНДА. Введите /unlock');
      void flagCmdHackerFail(`CMD: неверная команда (${cmdInput.trim() || 'пусто'})`);
    }
  };

  const handleDirectorSubmit = (e: FormEvent) => {
    e.preventDefault();
    const norm = directorInput.trim().replace(/\s+/g, ' ').toLowerCase();
    const expected = TERMINAL_CONFIG.passwords.docsDirectorName
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    if (norm === expected) {
      tapeSynth.playClick(700);
      setCmdError('');
      setHackProgress(0);
      setCmdLogs((prev) => [
        ...prev,
        `> ${directorInput.trim()}`,
        '[SIGN] Цифровая подпись Д-01 принята. Запуск полного взлома...',
        '[HACK] Подбор ключей сектора 0x004F..0x99FA...',
      ]);
      setStage('hacking');
    } else {
      tapeSynth.playClick(210);
      setCmdError('ОТКАЗ: ФИО директора не совпадает с архивом личного дела Д-01');
      void flagCmdHackerFail(`CMD: неверное ФИО директора (${directorInput.trim() || 'пусто'})`);
    }
  };

  // Simulated ~5s hacking phase before ROBOCOP triggers
  useEffect(() => {
    if (stage !== 'hacking') return;
    let tick = 0;
    const interval = window.setInterval(() => {
      tick += 1;
      const pct = Math.min(89, tick * 5);
      setHackProgress(pct);

      if (tick === 5) {
        setCmdLogs((prev) => [...prev, '[HACK] Расшифровка таблицы заголовков... 25%']);
      } else if (tick === 10) {
        setCmdLogs((prev) => [...prev, '[HACK] Извлечение ключей Блока «Альфа»... 52%']);
      } else if (tick === 15) {
        setCmdLogs((prev) => [
          ...prev,
          '[WARN] Обнаружен скрытый контур защиты ядра... 78%',
        ]);
      } else if (tick >= 19) {
        window.clearInterval(interval);
        tapeSynth.playClick(170);
        setCmdLogs((prev) => [
          ...prev,
          '[ERROR 0xDEAD] ОШИБКА! СРАБОТАЛА СИСТЕМА ЗАЩИТЫ: ПРОТОКОЛ РОБОКОП!!!',
          '[ROBOCOP] Активированы летающие защитные сферы. Подавите 35 целей за 30 сек!',
        ]);
        setStage('robocop_alert');
      }
    }, 240);

    return () => window.clearInterval(interval);
  }, [stage]);

  const startRobocopGame = () => {
    tapeSynth.playClick(740);
    poppedRef.current = 0;
    spawnedTotalRef.current = MAX_CONCURRENT;
    nextBalloonIdRef.current = 1;

    const initial: Balloon[] = [];
    for (let i = 0; i < MAX_CONCURRENT; i += 1) {
      initial.push(makeBalloon(nextBalloonIdRef.current++));
    }

    setBalloons(initial);
    setPoppedCount(0);
    setTimeLeft(GAME_DURATION_SEC);
    setStage('robocop_game');
  };

  // Physics + countdown for Robocop Balloon Mini-game
  useEffect(() => {
    if (stage !== 'robocop_game') return;

    const startTime = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - startTime) / 1000;
      const remaining = Math.max(0, GAME_DURATION_SEC - elapsed);
      setTimeLeft(remaining);

      if (remaining <= 0) {
        window.clearInterval(timer);
        if (poppedRef.current >= TARGET_BALLOONS) {
          setStage('robocop_win');
        } else {
          tapeSynth.playClick(190);
          void flagCmdHackerFail(
            `CMD: провал ПРОТОКОЛ РОБОКОП (${poppedRef.current}/${TARGET_BALLOONS})`
          );
          setStage('robocop_fail');
        }
        return;
      }

      setBalloons((prev) =>
        prev.map((b) => {
          let nx = b.x + b.vx;
          let ny = b.y + b.vy;
          let nvx = b.vx;
          let nvy = b.vy;

          if (nx <= 6 || nx >= 90) {
            nvx = -nvx;
            nx = Math.max(6, Math.min(90, nx));
          }
          if (ny <= 10 || ny >= 82) {
            nvy = -nvy;
            ny = Math.max(10, Math.min(82, ny));
          }

          return { ...b, x: nx, y: ny, vx: nvx, vy: nvy };
        })
      );
    }, 35);

    return () => window.clearInterval(timer);
  }, [stage]);

  const popBalloon = (id: number) => {
    if (stage !== 'robocop_game') return;

    tapeSynth.playClick(620 + Math.floor(Math.random() * 240));
    const nextPopped = poppedRef.current + 1;
    poppedRef.current = nextPopped;
    setPoppedCount(nextPopped);

    if (nextPopped >= TARGET_BALLOONS) {
      setBalloons([]);
      tapeSynth.playClick(880);
      setStage('robocop_win');
      return;
    }

    setBalloons((prev) => {
      const remaining = prev.filter((b) => b.id !== id);
      const needed = TARGET_BALLOONS - nextPopped;
      if (remaining.length < MAX_CONCURRENT && remaining.length < needed) {
        remaining.push(makeBalloon(nextBalloonIdRef.current++));
      }
      return remaining;
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {stage === 'closed' ? (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Way 1: Admin Password */}
          <div
            className={`rounded-md border border-slate-800 bg-[#0a0f14] p-6 shadow-xl ${
              adminShake ? 'animate-shake border-red-500/70' : ''
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[10px] font-semibold text-red-300 uppercase">
                <Lock className="h-3 w-3" />
                <span>СПОСОБ 1 // ОБЫЧНЫЙ ВХОД</span>
              </span>
              <KeyRound className="h-4 w-4 text-slate-500" />
            </div>

            <h3 className="font-display text-xl font-bold tracking-wide text-white uppercase">
              Пароль администратора
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Раздел «Документы» зашифрован. Введите пароль администратора базы для прямого открытия
              архива.
            </p>

            <form onSubmit={handleAdminSubmit} className="mt-5 space-y-3">
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => {
                  setAdminPassword(e.target.value);
                  setAdminError('');
                }}
                placeholder="Пароль администратора..."
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/60 px-3.5 py-2.5 text-sm text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              {adminError && (
                <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
                  {adminError}
                </div>
              )}
              <button
                type="submit"
                className="w-full cursor-pointer rounded bg-emerald-600 py-2.5 font-mono-tech text-xs font-bold tracking-widest text-white uppercase transition-colors hover:bg-emerald-500"
              >
                Открыть паролем
              </button>
            </form>
          </div>

          {/* Way 2: CMD Hacking Mini-game */}
          <div className="flex flex-col justify-between rounded-md border border-emerald-500/30 bg-[#080d11] p-6 shadow-xl">
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-mono-tech inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 uppercase">
                  <Terminal className="h-3 w-3" />
                  <span>СПОСОБ 2 // ВЗЛОМ СИСТЕМЫ</span>
                </span>
                <Usb className="h-4 w-4 text-emerald-400" />
              </div>

              <h3 className="font-display text-xl font-bold tracking-wide text-white uppercase">
                Взлом через командную строку
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Если пароль администратора утерян — запустите терминал <strong className="text-emerald-300">CMD</strong>,
                используйте код с аварийной флешки, подтвердите имя директора и преодолейте систему
                защиты.
              </p>
            </div>

            <button
              onClick={openCmdUsb}
              className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded border border-emerald-500/60 bg-emerald-950/60 py-3 font-mono-tech text-sm font-bold tracking-widest text-emerald-300 uppercase transition-all hover:bg-emerald-600 hover:text-white"
            >
              <Terminal className="h-4 w-4" />
              <span>CMD</span>
            </button>
          </div>
        </div>
      ) : (
        /* Active CMD / Mini-game Terminal Window */
        <div className="overflow-hidden rounded-md border border-emerald-500/45 bg-[#040706] shadow-[0_0_50px_rgba(16,185,129,0.12)]">
          {/* CMD Title Bar */}
          <div className="flex items-center justify-between border-b border-emerald-500/25 bg-[#09120e] px-4 py-2.5 font-mono-tech text-xs">
            <div className="flex items-center gap-2 text-emerald-300">
              <Terminal className="h-4 w-4" />
              <span>CMD.EXE // АРМ-04 «ГОРИЗОНТ» — МОДУЛЬ ДЕШИФРОВКИ ДОКУМЕНТОВ</span>
            </div>
            <button
              onClick={() => setStage('closed')}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-[11px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Отмена</span>
            </button>
          </div>

          <div className="p-5 sm:p-6">
            {/* Step 1: USB Flash Drive Code */}
            {stage === 'usb' && (
              <div className="mx-auto max-w-md py-4">
                <div className="mb-3 flex items-center gap-2 font-mono-tech text-xs text-emerald-400 uppercase">
                  <Usb className="h-4 w-4" />
                  <span>ШАГ 1 // ПОДКЛЮЧЕНИЕ ФЛЕШ-НАКОПИТЕЛЯ</span>
                </div>
                <p className="mb-4 text-sm text-slate-300">
                  Вставьте служебную флешку в терминал и введите цифровой код с корпуса носителя:
                </p>
                <form onSubmit={handleUsbSubmit} className="space-y-3">
                  <input
                    type="text"
                    value={usbInput}
                    onChange={(e) => {
                      setUsbInput(e.target.value);
                      setCmdError('');
                    }}
                    placeholder="Код с флешки (4 цифры)..."
                    autoFocus
                    className="font-mono-tech w-full rounded border border-emerald-500/40 bg-black px-4 py-3 text-center text-lg tracking-[0.35em] text-emerald-300 placeholder:tracking-normal placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
                  />
                  {cmdError && (
                    <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-xs text-red-300">
                      {cmdError}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded bg-emerald-600 py-2.5 font-mono-tech text-xs font-bold tracking-widest text-white uppercase hover:bg-emerald-500"
                  >
                    Смонтировать флешку
                  </button>
                </form>
              </div>
            )}

            {/* Terminal Log Console (for cmd_unlock, cmd_director, hacking, robocop_alert) */}
            {stage !== 'usb' &&
              stage !== 'robocop_game' &&
              stage !== 'robocop_win' &&
              stage !== 'robocop_fail' && (
                <div className="space-y-4">
                  <div className="max-h-60 space-y-1.5 overflow-y-auto rounded border border-emerald-900/60 bg-black/80 p-4 font-mono-tech text-xs">
                    {cmdLogs.map((line, i) => {
                      const isErr =
                        line.includes('ОШИБКА') ||
                        line.includes('ERROR') ||
                        line.includes('ROBOCOP');
                      const isWarn = line.includes('WARN') || line.includes('WAIT');
                      return (
                        <div
                          key={i}
                          className={
                            isErr
                              ? 'font-bold text-red-400'
                              : isWarn
                              ? 'text-amber-300'
                              : 'text-emerald-300/90'
                          }
                        >
                          {line}
                        </div>
                      );
                    })}
                  </div>

                  {/* Step 2: Type /unlock */}
                  {stage === 'cmd_unlock' && (
                    <form onSubmit={handleCmdUnlockSubmit} className="space-y-2.5">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="flex flex-1 items-center gap-2 rounded border border-emerald-500/50 bg-black px-3 py-2.5 font-mono-tech text-sm text-emerald-300">
                          <span className="text-emerald-500">&gt;</span>
                          <input
                            type="text"
                            value={cmdInput}
                            onChange={(e) => {
                              setCmdInput(e.target.value);
                              setCmdError('');
                            }}
                            placeholder="Введите команду /unlock"
                            autoFocus
                            className="w-full bg-transparent text-emerald-200 placeholder:text-slate-600 focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="cursor-pointer rounded bg-emerald-600 px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-white uppercase hover:bg-emerald-500"
                        >
                          Выполнить
                        </button>
                      </div>
                      {cmdError && (
                        <div className="font-mono-tech text-xs text-red-400">{cmdError}</div>
                      )}
                    </form>
                  )}

                  {/* Step 3: Director Name */}
                  {stage === 'cmd_director' && (
                    <form onSubmit={handleDirectorSubmit} className="space-y-2.5">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="flex flex-1 items-center gap-2 rounded border border-emerald-500/50 bg-black px-3 py-2.5 font-mono-tech text-sm text-emerald-300">
                          <span className="text-emerald-500">Д-01&gt;</span>
                          <input
                            type="text"
                            value={directorInput}
                            onChange={(e) => {
                              setDirectorInput(e.target.value);
                              setCmdError('');
                            }}
                            placeholder="Введите полное имя директора..."
                            autoFocus
                            className="w-full bg-transparent text-emerald-200 placeholder:text-slate-600 focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="cursor-pointer rounded bg-emerald-600 px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-white uppercase hover:bg-emerald-500"
                        >
                          Подтвердить
                        </button>
                      </div>
                      {cmdError && (
                        <div className="font-mono-tech text-xs text-red-400">{cmdError}</div>
                      )}
                    </form>
                  )}

                  {/* Step 4: Hacking Progress Bar */}
                  {stage === 'hacking' && (
                    <div className="space-y-2">
                      <div className="flex justify-between font-mono-tech text-xs text-emerald-400">
                        <span>ДЕШИФРОВКА АРХИВА...</span>
                        <span>{hackProgress}%</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded border border-emerald-500/40 bg-black">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-200"
                          style={{ width: `${hackProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Step 4.5: ROBOCOP Alert Banner */}
                  {stage === 'robocop_alert' && (
                    <div className="animate-shake rounded border-2 border-red-500 bg-red-950/60 p-5 text-center">
                      <ShieldAlert className="mx-auto mb-2 h-10 w-10 text-red-400" />
                      <div className="font-display text-2xl font-bold tracking-wide text-red-200 uppercase">
                        ОШИБКА! СРАБОТАЛА СИСТЕМА ЗАЩИТЫ
                      </div>
                      <div className="mt-1 font-mono-tech text-base font-bold tracking-widest text-red-400">
                        ПРОТОКОЛ РОБОКОП!!!
                      </div>
                      <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-red-100/85">
                        Чтобы завершить взлом, нажмите и лопните <strong>35 летающих шаров</strong>{' '}
                        активной защиты за <strong>30 секунд</strong>!
                      </p>
                      <button
                        onClick={startRobocopGame}
                        className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded bg-red-600 px-6 py-3 font-mono-tech text-xs font-bold tracking-widest text-white uppercase shadow-lg shadow-red-600/30 transition-colors hover:bg-red-500"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Запустить перехват (30 сек)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

            {/* Step 5: Robocop Balloon Popping Arena */}
            {stage === 'robocop_game' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-red-500/40 bg-red-950/25 px-4 py-2.5 font-mono-tech text-xs">
                  <div className="flex items-center gap-2 text-red-300">
                    <ShieldAlert className="h-4 w-4 animate-pulse text-red-400" />
                    <span className="font-bold">ПРОТОКОЛ РОБОКОП</span>
                  </div>
                  <div className="flex items-center gap-5">
                    <span className="text-emerald-300">
                      ЛОПНУТО: <strong className="text-base text-white">{poppedCount}</strong> /{' '}
                      {TARGET_BALLOONS}
                    </span>
                    <span
                      className={
                        timeLeft <= 7 ? 'font-bold text-red-400' : 'font-bold text-amber-300'
                      }
                    >
                      ВРЕМЯ: {timeLeft.toFixed(1)}с
                    </span>
                  </div>
                </div>

                {/* Progress bar of popped balloons */}
                <div className="h-2 overflow-hidden rounded bg-slate-900">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-100"
                    style={{ width: `${Math.min(100, (poppedCount / TARGET_BALLOONS) * 100)}%` }}
                  />
                </div>

                {/* Arena */}
                <div className="relative h-[370px] w-full select-none overflow-hidden rounded border border-emerald-500/30 bg-[#030608] sm:h-[420px]">
                  <div className="lab-grid pointer-events-none absolute inset-0 opacity-40" />
                  {balloons.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        popBalloon(b.id);
                      }}
                      style={{
                        left: `${b.x}%`,
                        top: `${b.y}%`,
                        width: `${b.size}px`,
                        height: `${b.size}px`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-crosshair rounded-full border-2 transition-transform active:scale-75 ${b.colorClass}`}
                      aria-label="Защитная сфера"
                    >
                      <span className="pointer-events-none block h-2.5 w-2.5 translate-x-2 -translate-y-1.5 rounded-full bg-white/55" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Win Screen */}
            {stage === 'robocop_win' && (
              <div className="rounded border border-emerald-500/50 bg-emerald-950/35 p-6 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-11 w-11 text-emerald-400" />
                <div className="font-display text-2xl font-bold text-white uppercase">
                  ЗАЩИТА «ПРОТОКОЛ РОБОКОП» ВЗЛОМАНА!
                </div>
                <p className="mt-1.5 font-mono-tech text-xs text-emerald-300">
                  Уничтожено сфер: {TARGET_BALLOONS} / {TARGET_BALLOONS} · Расшифровка завершена.
                </p>
                <button
                  onClick={async () => {
                    await verifyUnlock({
                      scope: 'docs_cmd',
                      targetId: 'docs',
                      enteredPassword: 'CMD_ROBOCOP_BYPASS',
                      logTargetKey: 'DOCS (CMD + РОБОКОП)',
                    });
                    tapeSynth.playClick(820);
                    onUnlock();
                  }}
                  className="mt-5 cursor-pointer rounded bg-emerald-600 px-6 py-2.5 font-mono-tech text-xs font-bold tracking-widest text-white uppercase hover:bg-emerald-500"
                >
                  Открыть документы
                </button>
              </div>
            )}

            {/* Fail Screen */}
            {stage === 'robocop_fail' && (
              <div className="rounded border border-red-500/50 bg-red-950/35 p-6 text-center">
                <ShieldAlert className="mx-auto mb-2 h-11 w-11 text-red-400" />
                <div className="font-display text-2xl font-bold text-red-200 uppercase">
                  ВРЕМЯ ВЫШЛО — ЗАЩИТА ПЕРЕЗАПУЩЕНА
                </div>
                <p className="mt-1.5 font-mono-tech text-xs text-red-300">
                  Успели лопнуть: {poppedCount} из {TARGET_BALLOONS} за {GAME_DURATION_SEC} сек.
                </p>
                <div className="mx-auto mt-3 max-w-md rounded border border-red-500/60 bg-black/50 px-3 py-2.5 font-mono-tech text-[11px] text-red-200">
                  {(() => {
                    const tr = getStagTraceInfo(
                      Boolean(profile?.hackerFlag),
                      profile?.hackerAttempts ?? 1,
                      profile?.lastHackerAt
                    );
                    return (
                      <>
                        <div>
                          [S.T.A.G. ALERT] Сигнатура взлома перехвачена! Метка{' '}
                          <strong>«ВЗЛОМЩИК»</strong> активна.
                        </div>
                        <div className="mt-1 font-bold text-amber-300">
                          Пеленг вашего местоположения: {tr.percent}%{' '}
                          {tr.isDispatched
                            ? '— 100%! Отряд S.T.A.G. на сервере выдвинулся за вами!'
                            : `(на 100% отряд S.T.A.G. придёт за вами; спад −25% через ${tr.countdownText})`}
                        </div>
                      </>
                    );
                  })()}
                </div>
                <button
                  onClick={startRobocopGame}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded bg-red-600 px-6 py-2.5 font-mono-tech text-xs font-bold tracking-widest text-white uppercase hover:bg-red-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Повторить попытку (30 сек)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Optional Demo Sticky Note (hidden when showDemoStickyNote = false) */}
      {TERMINAL_CONFIG.showDemoStickyNote && (
        <div className="mx-auto max-w-xl rounded border border-amber-400/30 bg-amber-400/10 p-3 font-mono-tech text-[11px] text-amber-200/90">
          <div className="font-bold text-amber-300">
            [ТЕСТОВАЯ ПОДСКАЗКА — скрывается через showDemoStickyNote: false]
          </div>
          <div className="mt-1">
            Пароль администратора: <span className="font-bold text-white">456456Aaa</span> · Код
            флешки (CMD): <span className="font-bold text-white">4412</span> · Команда:{' '}
            <span className="font-bold text-white">/unlock</span> · Директор:{' '}
            <span className="font-bold text-white">Леонид Петрович Громов</span>
          </div>
        </div>
      )}
    </div>
  );
}
