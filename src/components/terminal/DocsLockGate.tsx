import { FormEvent, useEffect, useState } from 'react';
import {
  Terminal,
  Lock,
  KeyRound,
  Usb,
  ShieldAlert,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { tapeSynth } from '../../utils/tapeSynth';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getStagTraceInfo } from '../../utils/stagTrace';
import { CascadeCompleteResult, HackCascadeRunner } from './games/HackCascadeRunner';
import { HACK_GAMES_CATALOG, HackGameId } from './games/types';

interface DocsLockGateProps {
  onUnlock: () => void;
  counterTraceOnly?: boolean;
  onCloseCounterTrace?: () => void;
}

type CmdStage =
  | 'closed'
  | 'usb'
  | 'cmd_unlock'
  | 'cmd_director'
  | 'hacking_dump'
  | 'cascade_select'
  | 'cascade_running'
  | 'root_inject'
  | 'hack_win';

const HEX_LINES = [
  '0x004F10: 4A 91 E2 08 [DECRYPT_HDR] -> STAG_BLOCK_A',
  '0x004F48: FF 00 A1 7C [AUTH_TOKEN]  -> BYPASS_STAGE_1',
  '0x005012: 88 C3 19 D4 [MEM_ALLOC]   -> 2048KB BUFFER OK',
  '0x00509A: 12 7F 44 01 [KEY_DERIVE]  -> SHA256_STAG_SALT',
  '0x00512C: E9 33 B0 55 [NET_PROBE]   -> SCANNING FIREWALL...',
  '0x0051F0: 0A 8E 22 9B [FIREWALL]    -> 6 ACTIVE SUBSYSTEMS DETECTED',
];

function pickGameIds(count: 3 | 6): HackGameId[] {
  const all = HACK_GAMES_CATALOG.map((g) => g.id).sort(() => Math.random() - 0.5);
  return all.slice(0, count);
}

export function DocsLockGate({
  onUnlock,
  counterTraceOnly = false,
  onCloseCounterTrace,
}: DocsLockGateProps) {
  const {
    profile,
    verifyUnlock,
    flagCmdHackerFail,
    unlockSectionByHack,
    rewardStagTraceMasking,
  } = usePlayerAuth();

  // Way 1: Admin Password
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminShake, setAdminShake] = useState(false);

  // Way 2: Realistic Multi-Game CMD Hack Flow
  const [stage, setStage] = useState<CmdStage>(counterTraceOnly ? 'cascade_select' : 'closed');
  const [usbInput, setUsbInput] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const [directorInput, setDirectorInput] = useState('');
  const [cmdError, setCmdError] = useState('');
  const [cmdLogs, setCmdLogs] = useState<string[]>(() =>
    counterTraceOnly
      ? [
          'C:\\STAG\\COUNTER_TRACE> init --mode anti-peleng',
          '[NET] Подключение к контуру маскировки S.T.A.G. установлено.',
          '[ACTION] Выберите протокол зачистки следов:',
        ]
      : []
  );
  const [hackProgress, setHackProgress] = useState(counterTraceOnly ? 42 : 0);
  const [selectedGameIds, setSelectedGameIds] = useState<HackGameId[]>([]);
  const [isGhostMode, setIsGhostMode] = useState(false);
  const [lastResult, setLastResult] = useState<CascadeCompleteResult | null>(null);
  const [maskingDropPct, setMaskingDropPct] = useState(0);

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
    tapeSynth.playTabSwitch();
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
        `C:\\STAG\\BLOCK_ALPHA> mount USB_KEY_${TERMINAL_CONFIG.passwords.docsUsbCode}`,
        `[USB] Флеш-накопитель #${TERMINAL_CONFIG.passwords.docsUsbCode} смонтирован... OK`,
        '[BOOT] Инициализация локального эксплойта HORIZON_CMD v4.0...',
        '[CRYPT] Обнаружен зашифрованный том DOCUMENTS [ГРИФ: ОМЕГА]',
        '[WAIT] Требуется ручная команда перехвата: введите /unlock',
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
      setCmdError('НЕИЗВЕСТНАЯ КОММАНДА. Введите /unlock');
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
      setHackProgress(6);
      setCmdLogs((prev) => [
        ...prev,
        `> ${directorInput.trim()}`,
        '[SIGN] Цифровая подпись Д-01 принята. Подготовка каскадного перехвата...',
      ]);
      setStage('hacking_dump');
    } else {
      tapeSynth.playClick(210);
      setCmdError('ОТКАЗ: ФИО директора не совпадает с архивом личного дела Д-01');
      void flagCmdHackerFail(`CMD: неверное ФИО директора (${directorInput.trim() || 'пусто'})`);
    }
  };

  // Phase 1: Hex Dump Stream -> pauses at 42% for Protocol Mode Selection
  useEffect(() => {
    if (stage !== 'hacking_dump') return;
    let tick = 0;
    const interval = window.setInterval(() => {
      tick += 1;
      setHackProgress(Math.min(42, 6 + tick * 6));
      if (tick <= HEX_LINES.length) {
        setCmdLogs((prev) => [...prev, HEX_LINES[tick - 1]]);
        tapeSynth.playClick(480 + tick * 40);
      }
      if (tick >= 6) {
        window.clearInterval(interval);
        setCmdLogs((prev) => [
          ...prev,
          '[WARN] Обнаружен многоуровневый заслон S.T.A.G. (6 крипто-барьеров)!',
          '[ACTION] Выберите протокол взлома для обхода защиты:',
        ]);
        setStage('cascade_select');
      }
    }, 320);

    return () => window.clearInterval(interval);
  }, [stage]);

  const startCascade = (count: 3 | 6) => {
    const picked = pickGameIds(count);
    const ghost = count === 6;
    tapeSynth.playTabSwitch();
    setSelectedGameIds(picked);
    setIsGhostMode(ghost);
    setCmdLogs((prev) => [
      ...prev,
      ghost
        ? '> exec --operation GHOST_PROTOCOL (6/6 протоколов)'
        : '> exec --cascade STANDARD_BREACH (3/6 протокола)',
      `[INIT] Сформирована очередь модулей: ${picked.join(' -> ')}`,
    ]);
    setStage('cascade_running');
  };

  const handleCascadeComplete = (result: CascadeCompleteResult) => {
    setLastResult(result);
    setHackProgress(80);
    setCmdLogs((prev) => [
      ...prev,
      `[OK] Каскад (${result.stagesCount} этапов) завершён за ${result.elapsedSec}с (сбоев: ${result.failsInRun}).`,
      '[EXEC] Инъекция root-токена и пересборка дескрипторов...',
    ]);
    setStage('root_inject');

    window.setTimeout(async () => {
      setHackProgress(100);
      const beforeTrace = getStagTraceInfo(
        Boolean(profile?.hackerFlag),
        profile?.hackerAttempts ?? 0,
        profile?.lastHackerAt
      ).percent;

      if (counterTraceOnly) {
        const steps = isGhostMode ? 2 : result.perfect ? 1 : 0;
        if (steps > 0) {
          const res = await rewardStagTraceMasking(
            steps,
            isGhostMode
              ? 'Операция «Призрак» (6/6 протоколов)'
              : 'Чистая контр-пеленгация (3/3)',
            { isGhost: isGhostMode }
          );
          setMaskingDropPct(Math.max(0, beforeTrace - res.newTracePercent));
        } else {
          setMaskingDropPct(0);
        }
      } else {
        const res = await unlockSectionByHack('docs', {
          perfect: result.perfect,
          isGhost: isGhostMode,
        });
        setMaskingDropPct(res.reducedSteps * 25);
      }

      tapeSynth.playTabSwitch();
      setStage('hack_win');
    }, 1150);
  };

  const currentTrace = getStagTraceInfo(
    Boolean(profile?.hackerFlag),
    profile?.hackerAttempts ?? 0,
    profile?.lastHackerAt
  );

  const isWideMode = stage === 'cascade_running';

  return (
    <div
      className={`mx-auto my-4 space-y-5 transition-all ${
        isWideMode ? 'max-w-4xl' : 'max-w-2xl'
      }`}
    >
      {/* Card 1: Official Admin Password (hidden during active CMD hack or counter-trace) */}
      {!counterTraceOnly && stage === 'closed' && (
        <div
          className={`rounded-md border border-slate-800 bg-[#0a0f14] p-5 shadow-xl sm:p-6 ${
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
                Вскрытие возможно либо по личному паролю администратора базы, либо через
                аварийный многоэтапный взлом CMD с флеш-накопителя.
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-red-500/40 bg-red-500/10 text-red-400">
              <Lock className="h-5 w-5" />
            </div>
          </div>

          <form onSubmit={handleAdminSubmit} className="mt-5 space-y-3">
            <label className="font-mono-tech block text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
              Способ 1 — Пароль администратора комплекса
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    if (adminError) setAdminError('');
                  }}
                  placeholder="Введите пароль администратора..."
                  className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-2.5 pr-4 pl-10 text-xs tracking-wider text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="font-mono-tech cursor-pointer rounded bg-emerald-600 px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:bg-emerald-500"
              >
                Открыть
              </button>
            </div>
            {adminError && (
              <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] text-red-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-400" />
                <span>{adminError}</span>
              </div>
            )}
          </form>

          <div className="mt-5 border-t border-slate-800 pt-5">
            <div className="font-mono-tech mb-2 text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
              Способ 2 — Многоэтапный взлом CMD (Серия из 3 или 6 мини-игр)
            </div>
            <button
              type="button"
              onClick={openCmdUsb}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-xs font-bold tracking-wider text-amber-300 uppercase transition-all hover:bg-amber-500/20"
            >
              <Terminal className="h-4 w-4" />
              <span>Открыть консоль взлома (CMD)</span>
            </button>
          </div>
        </div>
      )}

      {/* Card 2: CMD Terminal Window */}
      {stage !== 'closed' && stage !== 'cascade_running' && (
        <div className="overflow-hidden rounded-md border border-emerald-500/40 bg-[#04070a] shadow-2xl">
          <div className="flex items-center justify-between border-b border-emerald-500/30 bg-[#0b1319] px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300">
              <Terminal className="h-4 w-4" />
              <span>
                {counterTraceOnly
                  ? 'КОНСОЛЬ КОНТР-ПЕЛЕНГАЦИИ S.T.A.G. [ANTI-TRACE]'
                  : 'АВАРИЙНАЯ КОНСОЛЬ ВЗЛОМА // HORIZON_CMD.EXE'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (counterTraceOnly && onCloseCounterTrace) {
                  onCloseCounterTrace();
                } else {
                  setStage('closed');
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800/70 px-2 py-1 font-mono-tech text-[10px] text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Назад</span>
            </button>
          </div>

          <div className="p-5 font-mono-tech text-xs">
            {/* Step 1: USB Key */}
            {stage === 'usb' && (
              <form onSubmit={handleUsbSubmit} className="space-y-4">
                <div className="flex items-start gap-3 rounded border border-amber-500/30 bg-amber-500/10 p-3.5 text-amber-200">
                  <Usb className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <div className="font-bold uppercase">
                      Требуется аппаратный USB-токен взлома
                    </div>
                    <div className="mt-1 text-[11px] text-amber-100/80">
                      Введите 4-значный серийный номер флеш-накопителя для монтирования консоли.
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] text-slate-400 uppercase">
                    Номер флешки (USB ID):
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={usbInput}
                      onChange={(e) => {
                        setUsbInput(e.target.value);
                        if (cmdError) setCmdError('');
                      }}
                      placeholder="Например: 0000"
                      maxLength={8}
                      autoFocus
                      className="flex-1 rounded border border-slate-700 bg-black px-3.5 py-2.5 text-sm tracking-[0.25em] text-emerald-300 placeholder:tracking-normal placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="cursor-pointer rounded bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white uppercase hover:bg-emerald-500"
                    >
                      Подключить
                    </button>
                  </div>
                </div>

                {cmdError && (
                  <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-300">
                    {cmdError}
                  </div>
                )}
              </form>
            )}

            {/* Terminal Log Stream */}
            {stage !== 'usb' && (
              <div className="space-y-4">
                <div className="max-h-48 space-y-1 overflow-y-auto rounded border border-slate-800 bg-black/80 p-3 text-[11px] leading-relaxed text-emerald-300/90">
                  {cmdLogs.map((line, i) => (
                    <div
                      key={i}
                      className={
                        line.startsWith('[WARN]') || line.startsWith('ОТКАЗ')
                          ? 'text-amber-300'
                          : line.startsWith('[ERR]')
                            ? 'text-red-400'
                            : line.startsWith('[OK]')
                              ? 'font-bold text-emerald-300'
                              : ''
                      }
                    >
                      {line}
                    </div>
                  ))}
                </div>

                {/* Step 2: /unlock */}
                {stage === 'cmd_unlock' && (
                  <form onSubmit={handleCmdUnlockSubmit} className="space-y-2.5">
                    <div className="text-[11px] text-amber-300">
                      Введите команду перехвата (<code>/unlock</code>):
                    </div>
                    <div className="flex gap-2">
                      <span className="flex items-center rounded border border-slate-800 bg-black px-2.5 text-emerald-400">
                        &gt;
                      </span>
                      <input
                        type="text"
                        value={cmdInput}
                        onChange={(e) => {
                          setCmdInput(e.target.value);
                          if (cmdError) setCmdError('');
                        }}
                        placeholder="/unlock"
                        autoFocus
                        className="flex-1 rounded border border-slate-700 bg-black px-3 py-2 text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="cursor-pointer rounded bg-emerald-600 px-4 py-2 text-xs font-bold text-white uppercase hover:bg-emerald-500"
                      >
                        Ввод
                      </button>
                    </div>
                    {cmdError && <div className="text-[11px] text-red-400">{cmdError}</div>}
                  </form>
                )}

                {/* Step 3: Director Name */}
                {stage === 'cmd_director' && (
                  <form onSubmit={handleDirectorSubmit} className="space-y-2.5">
                    <div className="text-[11px] text-amber-300">
                      Идентификация владельца комплекса — введите полное ФИО директора базы:
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={directorInput}
                        onChange={(e) => {
                          setDirectorInput(e.target.value);
                          if (cmdError) setCmdError('');
                        }}
                        placeholder="Фамилия Имя Отчество"
                        autoFocus
                        className="flex-1 rounded border border-slate-700 bg-black px-3 py-2 text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="cursor-pointer rounded bg-emerald-600 px-4 py-2 text-xs font-bold text-white uppercase hover:bg-emerald-500"
                      >
                        Подписать
                      </button>
                    </div>
                    {cmdError && <div className="text-[11px] text-red-400">{cmdError}</div>}
                  </form>
                )}

                {/* Step 4: Hacking Dump & Root Inject Progress */}
                {(stage === 'hacking_dump' || stage === 'root_inject') && (
                  <div className="space-y-3 rounded border border-emerald-500/30 bg-emerald-950/10 p-4">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                      <span className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 animate-spin" />
                        <span>
                          {stage === 'hacking_dump'
                            ? 'ДАМП ПАМЯТИ S.T.A.G. // СКАНИРОВАНИЕ БАРЬЕРОВ...'
                            : 'ИНЪЕКЦИЯ ROOT-ТОКЕНА И ЗАЧИСТКА ЛОГОВ...'}
                        </span>
                      </span>
                      <span>{hackProgress}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded bg-black">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${hackProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Step 5: Cascade Mode Selector */}
                {stage === 'cascade_select' && (
                  <div className="space-y-3 rounded border border-emerald-500/35 bg-[#060c11] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase">
                        <Zap className="h-4 w-4" />
                        <span>Выберите протокол каскадного взлома</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        Текущий розыск S.T.A.G.:{' '}
                        <strong
                          className={
                            currentTrace.percent >= 50 ? 'text-red-400' : 'text-emerald-300'
                          }
                        >
                          {currentTrace.percent}%
                        </strong>
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => startCascade(3)}
                        className="group cursor-pointer rounded border border-emerald-500/50 bg-emerald-500/10 p-4 text-left transition-all hover:bg-emerald-500/20"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-300 uppercase">
                            [1] Стандартный каскад (3 игры)
                          </span>
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-200">
                            ~3–5 МИН
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                          3 случайных крипто-протокола подряд.{' '}
                          {counterTraceOnly
                            ? 'При прохождении без единого сбоя снижает розыск S.T.A.G. на −25%.'
                            : 'Открывает секретные документы. При прохождении без сбоев — бонус −25% к розыску S.T.A.G.'}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => startCascade(6)}
                        className="group cursor-pointer rounded border border-cyan-500/50 bg-cyan-500/10 p-4 text-left transition-all hover:bg-cyan-500/20"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-cyan-300 uppercase">
                            [2] Операция «Призрак» (Все 6 игр)
                          </span>
                          <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] text-cyan-200">
                            ~8–12 МИН
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                          Полная серия из всех 6 испытаний: Матрица, Плата, Био-сапёр, Дешифратор,
                          Осциллограф и Радиошифр. Снижает розыск S.T.A.G. до{' '}
                          <strong className="text-cyan-200">−50%</strong> + открывает достижение!
                        </p>
                      </button>
                    </div>

                    <div className="rounded border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[10px] text-amber-200">
                      ВНИМАНИЕ (RP-ставки): Каждый провал отдельной мини-игры немедленно фиксируется
                      как тревога и добавляет <strong>+25%</strong> к шкале пеленгации S.T.A.G.
                    </div>
                  </div>
                )}

                {/* Step 6: Win Screen */}
                {stage === 'hack_win' && (
                  <div className="space-y-4 rounded border border-emerald-500/50 bg-emerald-950/20 p-5 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                    <div className="text-base font-bold text-emerald-300 uppercase">
                      {counterTraceOnly
                        ? 'ОПЕРАЦИЯ КОНТР-ПЕЛЕНГАЦИИ ЗАВЕРШЕНА'
                        : 'ВЗЛОМ ЗАВЕРШЁН — ДОСТУП К ДОКУМЕНТАМ ПОЛУЧЕН'}
                    </div>
                    {lastResult && (
                      <div className="flex flex-wrap justify-center gap-2 text-[11px]">
                        <span className="rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-slate-300">
                          Этапов пройдено: <strong>{lastResult.stagesCount}</strong>
                        </span>
                        <span className="rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-slate-300">
                          Время: <strong>{lastResult.elapsedSec} сек</strong>
                        </span>
                        <span className="rounded border border-slate-700 bg-black/50 px-2.5 py-1 text-slate-300">
                          Сбоев: <strong>{lastResult.failsInRun}</strong>
                        </span>
                        {maskingDropPct > 0 && (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Розыск S.T.A.G. снижен на −{maskingDropPct}%</span>
                          </span>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        tapeSynth.playClick(780);
                        if (counterTraceOnly && onCloseCounterTrace) {
                          onCloseCounterTrace();
                        } else {
                          onUnlock();
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white uppercase hover:bg-emerald-500"
                    >
                      <span>
                        {counterTraceOnly ? 'Вернуться в документы' : 'Открыть секретные документы'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Active Multi-Game Cascade Runner */}
      {stage === 'cascade_running' && (
        <HackCascadeRunner
          title={
            isGhostMode
              ? 'CMD // ОПЕРАЦИЯ «ПРИЗРАК» (6 ПРОТОКОЛОВ)'
              : 'CMD // КАСКАДНЫЙ ВЗЛОМ S.T.A.G. (3 ПРОТОКОЛА)'
          }
          subtitle={
            counterTraceOnly
              ? 'Зачистка цифровых следов и подавление пеленгации S.T.A.G.'
              : 'Последовательный взлом подсистем защиты тома DOCUMENTS'
          }
          gameIds={selectedGameIds}
          onStageFail={(reason) => {
            void flagCmdHackerFail(reason);
          }}
          onComplete={handleCascadeComplete}
          onAbort={() => {
            tapeSynth.playClick(420);
            setStage('cascade_select');
          }}
        />
      )}
    </div>
  );
}

// Вспомогательная кнопка повторного сброса для случаев с внешним вызовом
export { RotateCcw };
