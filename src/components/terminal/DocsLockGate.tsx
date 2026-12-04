import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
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
  Radio,
  Zap,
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
  | 'hacking_dump'
  | 'firewall_nodes'
  | 'signal_sync'
  | 'root_inject'
  | 'hack_win'
  | 'hack_fail';

interface PortNode {
  id: string;
  port: string;
  protocol: string;
  latency: string;
  signature: string;
  isClean: boolean;
}

const HEX_LINES = [
  '0x004F10: 4A 91 E2 08 [DECRYPT_HDR] -> STAG_BLOCK_A',
  '0x004F48: FF 00 A1 7C [AUTH_TOKEN]  -> BYPASS_STAGE_1',
  '0x005012: 88 C3 19 D4 [MEM_ALLOC]   -> 2048KB BUFFER OK',
  '0x00509A: 12 7F 44 01 [KEY_DERIVE]  -> SHA256_STAG_SALT',
  '0x00512C: E9 33 B0 55 [NET_PROBE]   -> SCANNING PORTS...',
  '0x0051F0: 0A 8E 22 9B [FIREWALL]    -> TRAP SENSORS ACTIVE',
];

function generatePortNodes(): PortNode[] {
  const cleanIdx = Math.floor(Math.random() * 4);
  const ports = ['PORT :4432', 'PORT :8089', 'PORT :9114', 'PORT :2701'];
  const protos = ['SSH-STAG', 'TLS-RAW', 'RPC-ALP', 'HORIZON-BUS'];
  const traps = ['TRAP // CRC_ERR', 'HONEYPOT // TRACE', 'BLOCKED // IDS'];
  let trapCursor = 0;

  return ports.map((port, idx) => {
    const isClean = idx === cleanIdx;
    return {
      id: `node-${idx}-${Date.now()}`,
      port,
      protocol: protos[idx],
      latency: isClean ? `${14 + idx * 3} ms` : `${140 + idx * 45} ms`,
      signature: isClean ? 'CRC: OK // CLEAN CHANNEL' : traps[trapCursor++ % traps.length],
      isClean,
    };
  });
}

const TARGET_CAPTURES = 3;
const SYNC_DURATION_SEC = 25;
const MAX_MISSES = 3;

export function DocsLockGate({ onUnlock }: DocsLockGateProps) {
  const { profile, verifyUnlock, flagCmdHackerFail } = usePlayerAuth();
  // Way 1: Admin Password
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminShake, setAdminShake] = useState(false);

  // Way 2: Realistic CMD Hack Flow
  const [stage, setStage] = useState<CmdStage>('closed');
  const [usbInput, setUsbInput] = useState('');
  const [cmdInput, setCmdInput] = useState('');
  const [directorInput, setDirectorInput] = useState('');
  const [cmdError, setCmdError] = useState('');
  const [cmdLogs, setCmdLogs] = useState<string[]>([]);
  const [hackProgress, setHackProgress] = useState(0);

  // Stage: Firewall Node Selection
  const [portNodes, setPortNodes] = useState<PortNode[]>(() => generatePortNodes());
  const [nodeTrapMsg, setNodeTrapMsg] = useState('');

  // Stage: Signal Frequency Capture
  const [cursorPos, setCursorPos] = useState(15);
  const [zoneRange, setZoneRange] = useState<[number, number]>([35, 65]);
  const [captures, setCaptures] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SYNC_DURATION_SEC);
  const [flashHit, setFlashHit] = useState<'ok' | 'miss' | null>(null);

  const cursorPosRef = useRef(15);
  const dirRef = useRef(1);
  const capturesRef = useRef(0);
  const missesRef = useRef(0);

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
    setNodeTrapMsg('');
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
        '[BOOT] Инициализация локального эксплойта HORIZON_CMD v3.0...',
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
      setHackProgress(6);
      setCmdLogs((prev) => [
        ...prev,
        `> ${directorInput.trim()}`,
        '[SIGN] Цифровая подпись Д-01 принята. Подготовка инъекции...',
      ]);
      setStage('hacking_dump');
    } else {
      tapeSynth.playClick(210);
      setCmdError('ОТКАЗ: ФИО директора не совпадает с архивом личного дела Д-01');
      void flagCmdHackerFail(`CMD: неверное ФИО директора (${directorInput.trim() || 'пусто'})`);
    }
  };

  // Phase 1: Hex Dump Stream -> pauses at 42% on S.T.A.G. Firewall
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
        setPortNodes(generatePortNodes());
        setNodeTrapMsg('');
        setCmdLogs((prev) => [
          ...prev,
          '[WARN] S.T.A.G. FIREWALL заблокировал прямой канал на 42%!',
          '[ACTION] Выберите чистый порт без ловушки TRACE/HONEYPOT:',
        ]);
        setStage('firewall_nodes');
      }
    }, 360);

    return () => window.clearInterval(interval);
  }, [stage]);

  const startSignalSync = () => {
    tapeSynth.playTabSwitch();
    capturesRef.current = 0;
    missesRef.current = 0;
    cursorPosRef.current = 12;
    dirRef.current = 1;
    setCaptures(0);
    setMisses(0);
    setCursorPos(12);
    setZoneRange([34, 66]);
    setTimeLeft(SYNC_DURATION_SEC);
    setFlashHit(null);
    setStage('signal_sync');
  };

  const handleSelectPortNode = (node: PortNode) => {
    if (node.isClean) {
      tapeSynth.playAlertBeep();
      setCmdLogs((prev) => [
        ...prev,
        `> route --port ${node.port}`,
        `[OK] Канал ${node.port} (${node.protocol}) чист! Начинаем перехват пакетов...`,
      ]);
      setHackProgress(58);
      startSignalSync();
    } else {
      tapeSynth.playClick(190);
      setNodeTrapMsg(
        `СРАБОТАЛА ЛОВУШКА НА ${node.port} (${node.signature})! Пеленг S.T.A.G. повышен на +25%! Выберите чистый канал (CRC: OK).`
      );
      void flagCmdHackerFail(`CMD: ловушка порта ${node.port}`);
    }
  };

  // Phase 3: Signal Frequency Sync Loop
  useEffect(() => {
    if (stage !== 'signal_sync') return;
    const startMs = performance.now();
    let lastFrame = startMs;
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      const elapsed = (now - startMs) / 1000;
      const remaining = Math.max(0, SYNC_DURATION_SEC - elapsed);
      setTimeLeft(remaining);

      if (remaining <= 0) {
        tapeSynth.playClick(190);
        void flagCmdHackerFail(
          `CMD: истекло время перехвата пакетов (${capturesRef.current}/${TARGET_CAPTURES})`
        );
        setStage('hack_fail');
        return;
      }

      const speed = 78 + capturesRef.current * 14;
      let next = cursorPosRef.current + dirRef.current * speed * dt;
      if (next >= 96) {
        next = 96;
        dirRef.current = -1;
      } else if (next <= 4) {
        next = 4;
        dirRef.current = 1;
      }
      cursorPosRef.current = next;
      setCursorPos(next);

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [stage, flagCmdHackerFail]);

  const handleCapturePulse = () => {
    if (stage !== 'signal_sync') return;
    const pos = cursorPosRef.current;
    const [zMin, zMax] = zoneRange;

    if (pos >= zMin && pos <= zMax) {
      const nextCap = capturesRef.current + 1;
      capturesRef.current = nextCap;
      setCaptures(nextCap);
      setFlashHit('ok');
      tapeSynth.playClick(820 + nextCap * 70);
      window.setTimeout(() => setFlashHit(null), 260);

      if (nextCap >= TARGET_CAPTURES) {
        setHackProgress(82);
        setCmdLogs((prev) => [
          ...prev,
          '[SYNC] Все 3 крипто-кадра перехвачены! Запускаем инъекцию ROOT-токена...',
        ]);
        setStage('root_inject');
        return;
      }

      // Сдвигаем зелёный сектор для следующего кадра
      const nextStart = 18 + Math.floor(Math.random() * 38);
      const width = 28 - nextCap * 3;
      setZoneRange([nextStart, nextStart + width]);
    } else {
      const nextMiss = missesRef.current + 1;
      missesRef.current = nextMiss;
      setMisses(nextMiss);
      setFlashHit('miss');
      tapeSynth.playClick(200);
      window.setTimeout(() => setFlashHit(null), 320);

      if (nextMiss >= MAX_MISSES) {
        void flagCmdHackerFail('CMD: превышен лимит сбоев синхронизации сигнала (3/3)');
        setStage('hack_fail');
      }
    }
  };

  // Keyboard Spacebar support during signal sync
  useEffect(() => {
    if (stage !== 'signal_sync') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleCapturePulse();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Phase 4: Final Root Injection -> Hack Win
  useEffect(() => {
    if (stage !== 'root_inject') return;
    let step = 0;
    const lines = [
      '0xFF0010: injecting token [D-01_OVERRIDE] -> 88%',
      '0xFF00A4: disabling read-lock on /MNT/DOCS -> 95%',
      '[ROOT] ROOT ACCESS GRANTED // ДОКУМЕНТЫ РАСШИФРОВАНЫ (100%)',
    ];
    const t = window.setInterval(() => {
      step += 1;
      setHackProgress(Math.min(100, 82 + step * 6));
      if (step <= lines.length) {
        setCmdLogs((prev) => [...prev, lines[step - 1]]);
        tapeSynth.playClick(760 + step * 60);
      }
      if (step >= 3) {
        window.clearInterval(t);
        tapeSynth.playAlertBeep();
        setStage('hack_win');
      }
    }, 380);
    return () => window.clearInterval(t);
  }, [stage]);

  const [zMin, zMax] = zoneRange;
  const activeSignalStatus = useMemo(() => {
    return cursorPos >= zMin && cursorPos <= zMax;
  }, [cursorPos, zMin, zMax]);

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

          {/* Way 2: Realistic CMD Terminal Hack */}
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
                Если пароль администратора утерян — запустите терминал{' '}
                <strong className="text-emerald-300">CMD</strong>, подключите аварийную флешку,
                подтвердите подпись директора, обойдите сетевой экран S.T.A.G. и перехватите 3
                пакета расшифровки.
              </p>
            </div>

            <button
              onClick={openCmdUsb}
              className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded border border-emerald-500/60 bg-emerald-950/60 py-3 font-mono-tech text-sm font-bold tracking-widest text-emerald-300 uppercase transition-all hover:bg-emerald-600 hover:text-white"
            >
              <Terminal className="h-4 w-4" />
              <span>CMD // ЗАПУСТИТЬ ВЗЛОМ</span>
            </button>
          </div>
        </div>
      ) : (
        /* Active CMD Terminal Window */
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

            {/* Terminal Log Console (all active hacking stages except USB/win/fail) */}
            {stage !== 'usb' && stage !== 'hack_win' && stage !== 'hack_fail' && (
              <div className="space-y-4">
                <div className="max-h-56 space-y-1.5 overflow-y-auto rounded border border-emerald-900/60 bg-black/85 p-4 font-mono-tech text-xs">
                  {cmdLogs.map((line, i) => {
                    const isErr =
                      line.includes('ОШИБКА') ||
                      line.includes('ERROR') ||
                      line.includes('ЛОВУШКА');
                    const isWarn = line.includes('WARN') || line.includes('WAIT') || line.includes('ACTION');
                    const isRoot = line.includes('ROOT ACCESS');
                    return (
                      <div
                        key={i}
                        className={
                          isErr
                            ? 'font-bold text-red-400'
                            : isRoot
                              ? 'font-bold text-emerald-300'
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

                {/* Progress Bar during active cyber stages */}
                {(stage === 'hacking_dump' ||
                  stage === 'firewall_nodes' ||
                  stage === 'signal_sync' ||
                  stage === 'root_inject') && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between font-mono-tech text-[11px] text-emerald-400">
                      <span className="flex items-center gap-1.5">
                        <Cpu className="h-3.5 w-3.5 animate-spin" />
                        <span>
                          {stage === 'hacking_dump'
                            ? 'СЧИТЫВАНИЕ ДАМПА ПАМЯТИ...'
                            : stage === 'firewall_nodes'
                              ? 'ОЖИДАНИЕ ВЫБОРА ПОРТА ОБХОДА...'
                              : stage === 'signal_sync'
                                ? 'ПЕРЕХВАТ КРИПТО-ПАКЕТОВ...'
                                : 'ИНЪЕКЦИЯ ROOT-ТОКЕНА...'}
                        </span>
                      </span>
                      <span>{hackProgress}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded border border-emerald-500/40 bg-black">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-600 to-cyan-400 transition-all duration-200"
                        style={{ width: `${hackProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Stage: Firewall Clean Node Selection */}
                {stage === 'firewall_nodes' && (
                  <div className="space-y-3 rounded border border-amber-500/40 bg-[#08100d] p-4">
                    <div className="flex items-center gap-2 font-mono-tech text-xs font-bold text-amber-300 uppercase">
                      <ShieldAlert className="h-4 w-4 text-amber-400" />
                      <span>ОБХОД БРАНДМАУЭРА S.T.A.G. — ВЫБЕРИТЕ ЧИСТЫЙ КАНАЛ (CRC: OK)</span>
                    </div>

                    {nodeTrapMsg && (
                      <div className="animate-shake rounded border border-red-500/60 bg-red-950/60 px-3 py-2 font-mono-tech text-xs text-red-200">
                        {nodeTrapMsg}
                      </div>
                    )}

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {portNodes.map((node) => (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => handleSelectPortNode(node)}
                          className="group cursor-pointer rounded border border-slate-700 bg-black/70 p-3 text-left font-mono-tech transition-all hover:border-emerald-400 hover:bg-emerald-950/30"
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-emerald-300">{node.port}</span>
                            <span className="text-[10px] text-slate-400">{node.latency}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-300">
                            ПРОТОКОЛ: {node.protocol}
                          </div>
                          <div
                            className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              node.isClean
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-red-500/15 text-red-300'
                            }`}
                          >
                            {node.signature}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Stage: Signal Frequency Sync */}
                {stage === 'signal_sync' && (
                  <div
                    className={`space-y-4 rounded border p-4 transition-colors ${
                      flashHit === 'ok'
                        ? 'border-emerald-400 bg-emerald-950/40'
                        : flashHit === 'miss'
                          ? 'animate-shake border-red-500 bg-red-950/40'
                          : 'border-cyan-500/40 bg-[#060d12]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
                      <div className="flex items-center gap-2 font-bold text-cyan-300 uppercase">
                        <Radio className="h-4 w-4 animate-pulse" />
                        <span>СИНХРОНИЗАЦИЯ ЧАСТОТЫ ДЕШИФРОВКИ</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-emerald-300">
                          ПАКЕТЫ: <strong>{captures}</strong> / {TARGET_CAPTURES}
                        </span>
                        <span className="text-red-300">
                          СБОИ: <strong>{misses}</strong> / {MAX_MISSES}
                        </span>
                        <span
                          className={`font-bold ${
                            timeLeft <= 6 ? 'text-red-400' : 'text-amber-300'
                          }`}
                        >
                          {timeLeft.toFixed(1)}с
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300">
                      Нажимайте кнопку <strong className="text-emerald-300">«Перехватить кадр»</strong>{' '}
                      (или клавишу <kbd className="rounded border border-slate-700 bg-black px-1.5 py-0.5 text-[10px]">ПРОБЕЛ</kbd>), когда бегущий маркер окажется в{' '}
                      <strong className="text-emerald-300">зелёном секторе</strong>.
                    </p>

                    {/* Signal Track */}
                    <div className="relative h-12 w-full overflow-hidden rounded border border-slate-700 bg-black">
                      {/* Green Capture Zone */}
                      <div
                        style={{
                          left: `${zMin}%`,
                          width: `${zMax - zMin}%`,
                        }}
                        className="absolute inset-y-0 border-x-2 border-emerald-400 bg-emerald-500/25 shadow-[inset_0_0_18px_rgba(16,185,129,0.4)]"
                      />
                      {/* Moving Pulse Cursor */}
                      <div
                        style={{ left: `${cursorPos}%` }}
                        className={`absolute inset-y-1 w-2 -translate-x-1/2 rounded-full transition-colors ${
                          activeSignalStatus
                            ? 'bg-emerald-300 shadow-[0_0_14px_#34d399]'
                            : 'bg-cyan-400 shadow-[0_0_12px_#22d3ee]'
                        }`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleCapturePulse}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-cyan-600 py-3 font-mono-tech text-xs font-bold tracking-widest text-slate-950 uppercase transition-colors hover:bg-cyan-500 active:scale-[0.99]"
                    >
                      <Zap className="h-4 w-4" />
                      <span>Перехватить кадр ({captures}/{TARGET_CAPTURES})</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Win Screen */}
            {stage === 'hack_win' && (
              <div className="rounded border border-emerald-500/50 bg-emerald-950/35 p-6 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-11 w-11 text-emerald-400" />
                <div className="font-display text-2xl font-bold text-white uppercase">
                  ROOT-ДОСТУП ПОЛУЧЕН — ШИФР СНЯТ!
                </div>
                <p className="mt-1.5 font-mono-tech text-xs text-emerald-300">
                  Обход брандмауэра и перехват {TARGET_CAPTURES} крипто-пакетов завершены успешно.
                </p>
                <button
                  onClick={async () => {
                    await verifyUnlock({
                      scope: 'docs_cmd',
                      targetId: 'docs',
                      enteredPassword: 'CMD_EXPLOIT_BYPASS',
                      logTargetKey: 'DOCS (CMD + ВЗЛОМ)',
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
            {stage === 'hack_fail' && (
              <div className="rounded border border-red-500/50 bg-red-950/35 p-6 text-center">
                <ShieldAlert className="mx-auto mb-2 h-11 w-11 text-red-400" />
                <div className="font-display text-2xl font-bold text-red-200 uppercase">
                  СБОЙ ПЕРЕХВАТА — КАНАЛ ЗАБЛОКИРОВАН
                </div>
                <p className="mt-1.5 font-mono-tech text-xs text-red-300">
                  Синхронизация сорвана (пакетов: {captures}/{TARGET_CAPTURES}, сбоев: {misses}/
                  {MAX_MISSES}).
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
                  onClick={() => {
                    setPortNodes(generatePortNodes());
                    setNodeTrapMsg('');
                    setStage('firewall_nodes');
                  }}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded bg-red-600 px-6 py-2.5 font-mono-tech text-xs font-bold tracking-widest text-white uppercase hover:bg-red-500"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Повторить обход защиты</span>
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
