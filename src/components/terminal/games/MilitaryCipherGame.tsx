import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Binary,
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  Radio,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Timer,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';

interface MilitaryCipherGameProps {
  onCodeRecovered: (code: string) => void;
  onCancel: () => void;
}

const TOTAL_TIME_SEC = 360; // 6 минут на все 6 боевых этапов
const MAX_ERRORS = 3;

function fnv1aHash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/* =========================================================================
 * ЭТАП 1: ХАКЕР ТЕРМИНАЛ v5.1 (10-СЕКУНДНЫЙ ЭКСПЛОЙТ MIL.GOV)
 * ========================================================================= */
const HACKER_EXPLOIT_SNIPPETS: Record<string, string[]> = {
  Пентагон: [
    '>_ ХАКЕР ТЕРМИНАЛ v5.1.0 - ДОСТУП: ROOT',
    '>_ ИНИЦИАЛИЗАЦИЯ СИСТЕМЫ...',
    'WARNING: INTRUSION DETECTED!',
    '>_ ACTIVATING ANTI-TRACE PROTOCOL...',
    '>_ BYPASSING MIL.GOV FIREWALL LAYER 7...',
    '// Nuclear launch codes:',
    '// ALPHA: 7H3-QU1CK-BR0WN-FOX',
    '// BRAVO: JUMPS-0V3R-7H3-L4ZY-D0G',
    '// CHARLIE: S7AG-4ND-8UNNY-5H0E',
    '>_ CONNECTING TO MIL.GOV... [PORT 443]',
    '>_ USING EXPLOIT CVE-2023-32467...',
    '>_ INJECTING PAYLOAD INTO STAFF_VAULT_04...',
    '>_ DUMPING KERNEL MEMORY BLOCKS 0x004F..0x99FA...',
    '>_ OVERRIDING BIOMETRIC SIGNATURE CHECK... OK',
    '>_ ROOT SHELL ESTABLISHED // DECRYPTING SEGMENT #1...',
  ],
  Хакер: [
    'ssh -i /etc/stag/root_key -p 9022 op@10.42.0.14',
    '[*] Probing encrypted personnel database...',
    '[+] Found vulnerable daemon: stag-authd 4.12.9',
    '[*] Spraying heap buffers [0x7fff91a0 .. 0x7fff9f00]',
    '[+] ASLR bypassed! Executing shellcode...',
    'chmod +x /tmp/.anti_trace && /tmp/.anti_trace --silent',
    '[*] Extracting RSA-4096 shadow blocks...',
    '[+] Segment #1 keystream synchronized!',
  ],
  Матрица: [
    '01001101 01001001 01001100 00101110 01000111 01001111 01010110',
    'SYS.TRACE_BLOCK(0x884A) -> REDIRECT [127.0.0.1:0]',
    '0xFA19 0x004C 0x77E1 0xB309 :: PARITY_OK',
    'DECRYPT_STREAM :: STAFF_SECTOR_ALPHA :: 48% -> 89% -> 100%',
    'OVERRIDE_AUTH_TOKEN(ROOT) -> GRANTED',
  ],
};

/* =========================================================================
 * ЭТАП 3: РАДИОПЕРЕХВАТ (ЧАСТОТА + МОРЗЕ)
 * ========================================================================= */
const MORSE_TABLE: Record<string, string> = {
  А: '.-',
  Б: '-...',
  В: '.--',
  Г: '--.',
  Д: '-..',
  К: '-.-',
  М: '--',
  Р: '.-.',
  С: '...',
  Т: '-',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
};
const MORSE_CANDIDATES = ['К7Р4', 'Б9Т2', 'Г5М8', 'В3С7', 'Д4К9'];

function buildRadioMorsePuzzle(seedOffset: number) {
  const code = MORSE_CANDIDATES[(seedOffset + 1) % MORSE_CANDIDATES.length];
  const targetFreq = Math.round((102.4 + ((seedOffset * 7) % 52) * 0.1) * 10) / 10; // 102.4..107.5
  return {
    targetFreq,
    targetHash: fnv1aHash(code),
    symbols: code.split('').map((ch) => MORSE_TABLE[ch] ?? '...'),
    digitAdjust:
      (16 - (code.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

/* =========================================================================
 * ЭТАП 4: SIMON-ПРОТОКОЛ (ПАМЯТЬ РЕГИСТРОВ)
 * ========================================================================= */
const SIMON_PADS = [
  { id: 0, label: 'HEX-0A', freq: 330, cls: 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200', litCls: 'border-emerald-200 bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.9)]' },
  { id: 1, label: 'HEX-1F', freq: 392, cls: 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200', litCls: 'border-cyan-200 bg-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.9)]' },
  { id: 2, label: 'HEX-3C', freq: 440, cls: 'border-amber-500/60 bg-amber-950/50 text-amber-200', litCls: 'border-amber-200 bg-amber-400 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.9)]' },
  { id: 3, label: 'HEX-7E', freq: 494, cls: 'border-red-500/60 bg-red-950/50 text-red-200', litCls: 'border-red-200 bg-red-400 text-slate-950 shadow-[0_0_24px_rgba(248,113,113,0.9)]' },
  { id: 4, label: 'HEX-9B', freq: 554, cls: 'border-fuchsia-500/60 bg-fuchsia-950/50 text-fuchsia-200', litCls: 'border-fuchsia-200 bg-fuchsia-400 text-slate-950 shadow-[0_0_24px_rgba(232,121,249,0.9)]' },
  { id: 5, label: 'HEX-FF', freq: 622, cls: 'border-sky-500/60 bg-sky-950/50 text-sky-200', litCls: 'border-sky-200 bg-sky-400 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.9)]' },
];

/* =========================================================================
 * ЭТАП 6: БИТОВАЯ XOR-МАТРИЦА
 * ========================================================================= */
function buildXorPuzzle(seedOffset: number) {
  const base = [
    [1, 0, 1, 1],
    [0, 1, 1, 0],
    [1, 1, 0, 1],
    [1, 0, 0, 1],
  ];
  const maskBase = [
    [1, 1, 0, 1],
    [1, 0, 1, 1],
    [0, 1, 1, 0],
    [1, 1, 1, 0],
  ];
  const rot = seedOffset % 4;
  const signals = base.map((_, i) => base[(i + rot) % 4]);
  const masks = maskBase.map((_, i) => maskBase[(i + rot + 1) % 4]);
  const expectedBits = signals.map((row, r) =>
    row.map((bit, c) => bit ^ masks[r][c])
  );
  const expectedHex = expectedBits
    .map((row) => (row[0] * 8 + row[1] * 4 + row[2] * 2 + row[3]).toString(16).toUpperCase())
    .join('');
  return {
    signals,
    masks,
    targetHash: fnv1aHash(expectedHex),
    digitAdjust:
      (13 - (expectedHex.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

export function MilitaryCipherGame({
  onCodeRecovered,
  onCancel,
}: MilitaryCipherGameProps) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 100));
  const [stage, setStage] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [digits, setDigits] = useState<[string | null, string | null, string | null, string | null]>([
    null,
    null,
    null,
    null,
  ]);
  const [errors, setErrors] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME_SEC);
  const [feedback, setFeedback] = useState('');
  const [status, setStatus] = useState<'playing' | 'failed' | 'won'>('playing');

  /* ---------- Stage 1: Hacker Terminal v5.1 ---------- */
  const [hackerMode, setHackerMode] = useState<'Пентагон' | 'Хакер' | 'Матрица'>('Пентагон');
  const [hackerProgress, setHackerProgress] = useState(0);
  const [hackerTimeLeft, setHackerTimeLeft] = useState(14);
  const [hackerLogLines, setHackerLogLines] = useState<string[]>([
    '>_ ХАКЕР ТЕРМИНАЛ v5.1.0 - ДОСТУП: ROOT',
    '>_ Нажимайте ЛЮБЫЕ клавиши на клавиатуре (или кнопку «ВЛИТЬ КОД»), чтобы залить эксплойт за 14 сек!',
  ]);
  const hackerTermRef = useRef<HTMLDivElement | null>(null);
  const hackerStepRef = useRef(0);

  /* ---------- Stage 2: Satellite Firewall Trace-Break ---------- */
  const [fwDownload, setFwDownload] = useState(0);
  const [fwTraceDist, setFwTraceDist] = useState(0); // 0..100 (100 = breach!)
  const [fwGates, setFwGates] = useState<Array<{ id: number; name: string; hot: boolean }>>([
    { id: 0, name: 'ШЛЮЗ А-01', hot: false },
    { id: 1, name: 'УЗЕЛ Б-04', hot: true },
    { id: 2, name: 'СПУТНИК С-07', hot: false },
    { id: 3, name: 'ПРОКСИ Д-12', hot: false },
    { id: 4, name: 'КАНАЛ Е-19', hot: false },
    { id: 5, name: 'МОСТ Ф-22', hot: false },
  ]);

  /* ---------- Stage 3: Radio Tuner + Morse ---------- */
  const p3Radio = useMemo(() => buildRadioMorsePuzzle(seed), [seed]);
  const [freqSlider, setFreqSlider] = useState(101.5);
  const [s3Input, setS3Input] = useState('');
  const [morseLit, setMorseLit] = useState(false);
  const [morseSlotIdx, setMorseSlotIdx] = useState(0);
  const [morseSlow, setMorseSlow] = useState(false);
  const [morseAudioOn, setMorseAudioOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const freqLocked = Math.abs(freqSlider - p3Radio.targetFreq) <= 0.25;
  const signalStrength = Math.max(
    5,
    Math.round(100 - Math.min(100, Math.abs(freqSlider - p3Radio.targetFreq) * 32))
  );

  /* ---------- Stage 4: Simon Protocol ---------- */
  const [simonRound, setSimonRound] = useState<1 | 2 | 3>(1);
  const [simonSeq, setSimonSeq] = useState<number[]>([]);
  const [simonPlayerIdx, setSimonPlayerIdx] = useState(0);
  const [simonPlayingBack, setSimonPlayingBack] = useState(false);
  const [simonLitId, setSimonLitId] = useState<number | null>(null);

  /* ---------- Stage 5: Concentric Safe Rings ---------- */
  const [ringIdx, setRingIdx] = useState(0); // 0..3
  const [ringAngles, setRingAngles] = useState<[number, number, number, number]>([0, 90, 180, 270]);
  const [ringTargets] = useState<[number, number, number, number]>([45, 210, 130, 305]);
  const [ringLocked, setRingLocked] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);

  /* ---------- Stage 6: XOR Matrix ---------- */
  const p6Xor = useMemo(() => buildXorPuzzle(seed), [seed]);
  const [s6Bits, setS6Bits] = useState<number[][]>([
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  const [s6HexInput, setS6HexInput] = useState('');

  const resetFullOperation = useCallback(() => {
    setSeed((s) => s + 1);
    setStage(1);
    setDigits([null, null, null, null]);
    setErrors(0);
    setTimeLeft(TOTAL_TIME_SEC);
    setFeedback('');
    setStatus('playing');
    setHackerProgress(0);
    setHackerTimeLeft(14);
    setHackerLogLines([
      '>_ ХАКЕР ТЕРМИНАЛ v5.1.0 - ДОСТУП: ROOT',
      '>_ Нажимайте ЛЮБЫЕ клавиши на клавиатуре (или кнопку «ВЛИТЬ КОД»), чтобы залить эксплойт за 14 сек!',
    ]);
    hackerStepRef.current = 0;
    setFwDownload(0);
    setFwTraceDist(0);
    setFreqSlider(101.5);
    setS3Input('');
    setSimonRound(1);
    setRingIdx(0);
    setRingLocked([false, false, false, false]);
    setS6Bits([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    setS6HexInput('');
  }, []);

  const registerMistake = useCallback(
    (reason: string) => {
      tapeSynth.playAlertBeep();
      setErrors((prev) => {
        const nextErr = prev + 1;
        if (nextErr >= MAX_ERRORS) {
          tapeSynth.playCriticalAlarm();
          setStatus('failed');
          setFeedback(
            `${reason} Превышен лимит ошибок (3/3). Система безопасности сбросила взлом.`
          );
        } else {
          setFeedback(`${reason} Осталось попыток: ${MAX_ERRORS - nextErr}.`);
        }
        return nextErr;
      });
    },
    []
  );

  // Main Countdown
  useEffect(() => {
    if (status !== 'playing') return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          tapeSynth.playCriticalAlarm();
          setStatus('failed');
          setFeedback('ВРЕМЯ ОПЕРАЦИИ ИСТЕКЛО: ключи шифромашины сброшены.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [status]);

  /* =========================================================================
   * STAGE 1 LOGIC: HACKER TERMINAL
   * ========================================================================= */
  const triggerHackerBurst = useCallback(() => {
    if (status !== 'playing' || stage !== 1) return;
    const pool = HACKER_EXPLOIT_SNIPPETS[hackerMode];
    const line = pool[hackerStepRef.current % pool.length];
    hackerStepRef.current += 1;
    setHackerLogLines((prev) => [...prev.slice(-22), line]);
    setHackerProgress((prev) => {
      const next = Math.min(100, prev + 3.6);
      if (next >= 100 && prev < 100) {
        tapeSynth.playTabSwitch();
        const d1 = String((52 - 48) % 10); // computed digit from exploit completion
        setDigits([d1, null, null, null]);
        setFeedback('');
        setStage(2);
      }
      return next;
    });
  }, [status, stage, hackerMode]);

  useEffect(() => {
    if (status !== 'playing' || stage !== 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      e.preventDefault();
      triggerHackerBurst();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, stage, triggerHackerBurst]);

  useEffect(() => {
    if (hackerTermRef.current) {
      hackerTermRef.current.scrollTop = hackerTermRef.current.scrollHeight;
    }
  }, [hackerLogLines]);

  useEffect(() => {
    if (status !== 'playing' || stage !== 1) return;
    const id = window.setInterval(() => {
      setHackerTimeLeft((prev) => {
        if (prev <= 1) {
          setHackerProgress(0);
          registerMistake('ЭТАП I [Хакер-терминал]: анти-трейс засёк медленную инъекцию!');
          return 14;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, stage, registerMistake]);

  /* =========================================================================
   * STAGE 2 LOGIC: SATELLITE FIREWALL TRACE-BREAK
   * ========================================================================= */
  useEffect(() => {
    if (status !== 'playing' || stage !== 2) return;
    const tick = window.setInterval(() => {
      setFwGates((prev) => {
        const hotCount = prev.filter((g) => g.hot).length;
        setFwTraceDist((td) => {
          const nextTd = Math.max(0, td + (hotCount > 0 ? hotCount * 4.5 : -6));
          if (nextTd >= 100) {
            setFwDownload(0);
            registerMistake('ЭТАП II [Фаервол]: красная волна трассировки дошла до вашего КПК!');
            return 0;
          }
          return nextTd;
        });
        setFwDownload((dl) => {
          const nextDl = Math.min(100, dl + (hotCount <= 1 ? 6.5 : 1.5));
          if (nextDl >= 100 && dl < 100) {
            tapeSynth.playTabSwitch();
            setFeedback('');
            setStage(3);
          }
          return nextDl;
        });

        // Occasionally ignite a new random gate
        if (Math.random() < 0.62) {
          const idx = Math.floor(Math.random() * prev.length);
          return prev.map((g, i) => (i === idx ? { ...g, hot: true } : g));
        }
        return prev;
      });
    }, 550);
    return () => window.clearInterval(tick);
  }, [status, stage, registerMistake]);

  /* =========================================================================
   * STAGE 3 LOGIC: RADIO MORSE LOOP
   * ========================================================================= */
  useEffect(() => {
    if (status !== 'playing' || stage !== 3 || !freqLocked) {
      setMorseLit(false);
      return;
    }

    const timeline: Array<{ on: boolean; slot: number }> = [];
    p3Radio.symbols.forEach((sym, slotIdx) => {
      for (const dotDash of sym) {
        if (dotDash === '.') {
          timeline.push({ on: true, slot: slotIdx });
          timeline.push({ on: false, slot: slotIdx });
        } else {
          timeline.push({ on: true, slot: slotIdx });
          timeline.push({ on: true, slot: slotIdx });
          timeline.push({ on: true, slot: slotIdx });
          timeline.push({ on: false, slot: slotIdx });
        }
      }
      timeline.push({ on: false, slot: slotIdx });
      timeline.push({ on: false, slot: slotIdx });
      timeline.push({ on: false, slot: slotIdx });
    });
    for (let k = 0; k < 5; k++) timeline.push({ on: false, slot: 0 });

    let step = 0;
    const unitMs = morseSlow ? 320 : 200;
    const id = window.setInterval(() => {
      const cur = timeline[step % timeline.length];
      setMorseLit(cur.on);
      setMorseSlotIdx(cur.slot);
      if (morseAudioOn && cur.on) {
        try {
          if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
          const ctx = audioCtxRef.current;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = 720;
          gain.gain.value = 0.04;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + (unitMs * 0.72) / 1000);
        } catch {
          // ignore
        }
      }
      step += 1;
    }, unitMs);

    return () => window.clearInterval(id);
  }, [status, stage, freqLocked, p3Radio.symbols, morseSlow, morseAudioOn]);

  const submitStage3 = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = s3Input.trim().toUpperCase();
    if (fnv1aHash(clean) !== p3Radio.targetHash) {
      registerMistake('ЭТАП III [Радиоперехват]: неверно расшифрован позывной Морзе.');
      return;
    }
    const d2 = String(
      (clean.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p3Radio.digitAdjust) % 10
    );
    tapeSynth.playTabSwitch();
    setDigits((prev) => [prev[0], d2, null, null]);
    setFeedback('');
    setStage(4);
  };

  /* =========================================================================
   * STAGE 4 LOGIC: SIMON PROTOCOL (3 ROUNDS: 4 -> 5 -> 6)
   * ========================================================================= */
  const playSimonSequence = useCallback((seq: number[]) => {
    setSimonPlayingBack(true);
    setSimonPlayerIdx(0);
    seq.forEach((padId, i) => {
      window.setTimeout(() => {
        setSimonLitId(padId);
        try {
          if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
          const ctx = audioCtxRef.current;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = SIMON_PADS[padId].freq;
          gain.gain.value = 0.045;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.24);
        } catch {
          // ignore
        }
        window.setTimeout(() => setSimonLitId(null), 260);
      }, 450 + i * 430);
    });
    window.setTimeout(() => {
      setSimonPlayingBack(false);
    }, 520 + seq.length * 430);
  }, []);

  useEffect(() => {
    if (status !== 'playing' || stage !== 4) return;
    const len = 3 + simonRound; // 4, 5, 6
    const nextSeq = Array.from({ length: len }, () => Math.floor(Math.random() * 6));
    setSimonSeq(nextSeq);
    playSimonSequence(nextSeq);
  }, [status, stage, simonRound, playSimonSequence]);

  const handleSimonPress = (padId: number) => {
    if (simonPlayingBack || status !== 'playing' || stage !== 4) return;
    setSimonLitId(padId);
    window.setTimeout(() => setSimonLitId(null), 160);

    if (simonSeq[simonPlayerIdx] !== padId) {
      registerMistake('ЭТАП IV [Simon-протокол]: нарушена последовательность импульсов!');
      playSimonSequence(simonSeq);
      return;
    }

    const nextIdx = simonPlayerIdx + 1;
    if (nextIdx >= simonSeq.length) {
      if (simonRound < 3) {
        tapeSynth.playTabSwitch();
        setSimonRound((r) => (r + 1) as 1 | 2 | 3);
      } else {
        tapeSynth.playTabSwitch();
        const d3 = String((simonSeq.length * 3 - 13) % 10); // 5 when length is 6
        setDigits((prev) => [prev[0], prev[1], d3, null]);
        setFeedback('');
        setStage(5);
      }
    } else {
      setSimonPlayerIdx(nextIdx);
    }
  };

  /* =========================================================================
   * STAGE 5 LOGIC: CONCENTRIC SAFE RINGS
   * ========================================================================= */
  useEffect(() => {
    if (status !== 'playing' || stage !== 5) return;
    const id = window.setInterval(() => {
      setRingAngles((prev) =>
        prev.map((ang, idx) => {
          if (ringLocked[idx]) return ang;
          const speed = (idx % 2 === 0 ? 1 : -1) * (4.2 + idx * 2.1);
          return (ang + speed + 360) % 360;
        }) as [number, number, number, number]
      );
    }, 30);
    return () => window.clearInterval(id);
  }, [status, stage, ringLocked]);

  const lockActiveRing = useCallback(() => {
    if (status !== 'playing' || stage !== 5) return;
    const curAng = ringAngles[ringIdx];
    const tgt = ringTargets[ringIdx];
    const diff = Math.min(Math.abs(curAng - tgt), 360 - Math.abs(curAng - tgt));
    if (diff <= 26) {
      tapeSynth.playTabSwitch();
      const nextLocked = [...ringLocked] as [boolean, boolean, boolean, boolean];
      nextLocked[ringIdx] = true;
      setRingLocked(nextLocked);
      if (ringIdx >= 3) {
        setFeedback('');
        setStage(6);
      } else {
        setRingIdx((r) => r + 1);
      }
    } else {
      registerMistake('ЭТАП V [Бронезамок]: промах мимо зелёного сектора кольца!');
    }
  }, [status, stage, ringAngles, ringIdx, ringTargets, ringLocked, registerMistake]);

  /* =========================================================================
   * STAGE 6 LOGIC: BITWISE XOR MATRIX
   * ========================================================================= */
  const submitStage6 = (e: React.FormEvent) => {
    e.preventDefault();
    const matrixHex = s6Bits
      .map((row) => (row[0] * 8 + row[1] * 4 + row[2] * 2 + row[3]).toString(16).toUpperCase())
      .join('');
    const typedHex = s6HexInput.trim().toUpperCase();

    if (fnv1aHash(matrixHex) !== p6Xor.targetHash) {
      registerMistake('ЭТАП VI [XOR-Матрица]: битовые тумблеры не совпадают с R XOR M.');
      return;
    }
    if (fnv1aHash(typedHex) !== p6Xor.targetHash) {
      registerMistake('ЭТАП VI [XOR-Матрица]: неверный HEX-код.');
      return;
    }
    const d4 = String(
      (typedHex.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p6Xor.digitAdjust) % 10
    );
    const finalArr: [string, string, string, string] = [
      digits[0] ?? '0',
      digits[1] ?? '0',
      digits[2] ?? '0',
      d4,
    ];
    setDigits(finalArr);
    setFeedback('');
    setStatus('won');
    tapeSynth.playAlertBeep();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const recoveredCode = digits.every(Boolean) ? digits.join('') : '';

  return (
    <div className="mx-auto my-3 max-w-4xl rounded-md border border-emerald-500/45 bg-[#05090d] p-4 shadow-2xl sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-emerald-400 uppercase">
            <Cpu className="h-3.5 w-3.5" />
            <span>ВОЕННЫЙ ВЗЛОМ S.T.A.G. // 6-ЭТАПНЫЙ КАСКАД «ПЕРСОНАЛ»</span>
          </div>
          <h3 className="font-display mt-1 text-lg font-bold text-white uppercase sm:text-xl">
            Протокол принудительной дешифровки
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-bold ${
              timeLeft <= 60
                ? 'animate-pulse border-red-500 bg-red-950/60 text-red-300'
                : 'border-slate-700 bg-black/60 text-emerald-300'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{formatTimer(timeLeft)}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-bold ${
              errors > 0
                ? 'border-red-500/60 bg-red-500/15 text-red-300'
                : 'border-slate-700 bg-black/60 text-slate-300'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Ошибок: {errors}/{MAX_ERRORS}</span>
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded border border-slate-700 bg-black/60 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
          >
            Отмена
          </button>
        </div>
      </div>

      {/* 6-Stage Stepper + 4 Key Digits */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-black/60 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((st) => (
            <span
              key={st}
              className={`rounded border px-2 py-1 font-mono-tech text-[10px] font-bold uppercase ${
                st < stage || status === 'won'
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                  : st === stage && status === 'playing'
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-[#080c12] text-slate-600'
              }`}
            >
              ЭТ-{st}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono-tech text-[10px] text-slate-500 uppercase">КЛЮЧ:</span>
          {digits.map((d, idx) => (
            <div
              key={idx}
              className={`flex h-8 w-8 items-center justify-center rounded border font-mono-tech text-xs font-bold ${
                d !== null
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-800 bg-[#0b1016] text-slate-600'
              }`}
            >
              {d ?? '?'}
            </div>
          ))}
        </div>
      </div>

      {feedback && status === 'playing' && (
        <div className="mt-3 flex items-center gap-2 rounded border border-red-500/50 bg-red-950/35 px-3 py-2 font-mono-tech text-xs text-red-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
          <span>{feedback}</span>
        </div>
      )}

      {/* FAILED */}
      {status === 'failed' && (
        <div className="mt-5 space-y-4 rounded border border-red-500/50 bg-red-950/25 p-5 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
          <div className="font-display text-lg font-bold text-white uppercase">
            Взлом отражён контрзащитой
          </div>
          <p className="font-mono-tech text-xs text-red-200">{feedback}</p>
          <button
            type="button"
            onClick={resetFullOperation}
            className="inline-flex cursor-pointer items-center gap-2 rounded bg-amber-500 px-4 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Повторить попытку взлома</span>
          </button>
        </div>
      )}

      {/* WON */}
      {status === 'won' && recoveredCode && (
        <div className="mt-5 space-y-4 rounded border border-emerald-500/60 bg-emerald-950/25 p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
          <div className="font-mono-tech text-xs font-bold tracking-widest text-emerald-400 uppercase">
            ВСЕ 6 СТУПЕНЕЙ ВОЕННОГО ВЗЛОМА ПРОЙДЕНЫ
          </div>
          <h4 className="font-display text-2xl font-bold text-white uppercase">
            Ключ доступа к разделу «Персонал» извлечён
          </h4>
          <div className="mx-auto inline-flex items-center gap-3 rounded border-2 border-emerald-400 bg-black/80 px-6 py-3 font-mono-tech text-3xl font-bold tracking-[0.35em] text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.35)]">
            <KeyRound className="h-6 w-6 text-emerald-400" />
            <span>{recoveredCode}</span>
          </div>
          <p className="font-mono-tech text-xs text-slate-300">
            Нажмите кнопку ниже, чтобы подставить ключ в терминал и разблокировать досье персонала.
          </p>
          <button
            type="button"
            onClick={() => onCodeRecovered(recoveredCode)}
            className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400"
          >
            <Lock className="h-4 w-4" />
            <span>Подставить ключ {recoveredCode} и открыть «Персонал»</span>
          </button>
        </div>
      )}

      {/* ================= STAGE 1: HACKER TERMINAL v5.1 ================= */}
      {status === 'playing' && stage === 1 && (
        <div className="mt-4 overflow-hidden rounded border border-emerald-500/60 bg-black shadow-[0_0_25px_rgba(16,185,129,0.18)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/40 bg-[#031409] px-3 py-2 font-mono-tech text-[11px] text-emerald-400">
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5" />
              <span>ХАКЕР ТЕРМИНАЛ v5.1.0 - ДОСТУП: ROOT // ЭТАП I</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(['Пентагон', 'Хакер', 'Матрица'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHackerMode(m)}
                  className={`cursor-pointer border px-2 py-0.5 text-[10px] ${
                    hackerMode === m
                      ? 'border-emerald-300 bg-emerald-500 text-black font-bold'
                      : 'border-emerald-700 text-emerald-400 hover:bg-emerald-950'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={hackerTermRef}
            onClick={triggerHackerBurst}
            className="h-60 cursor-pointer overflow-y-auto bg-black p-3.5 font-mono-tech text-xs leading-relaxed text-emerald-400"
          >
            {hackerLogLines.map((line, i) => (
              <div key={i} className="whitespace-pre-wrap">
                {line}
              </div>
            ))}
            <span className="inline-block h-3.5 w-2 animate-pulse bg-emerald-400" />
          </div>

          <div className="space-y-2.5 border-t border-emerald-500/40 bg-[#031107] p-3">
            <div className="flex items-center justify-between font-mono-tech text-xs text-emerald-300">
              <span>ИНЪЕКЦИЯ ЭКСПЛОЙТА: {Math.round(hackerProgress)}%</span>
              <span className={hackerTimeLeft <= 4 ? 'animate-pulse text-red-400 font-bold' : 'text-amber-300'}>
                АНТИ-ТРЕЙС ЧЕРЕЗ: {hackerTimeLeft} сек
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded bg-emerald-950">
              <div
                style={{ width: `${hackerProgress}%` }}
                className="h-full bg-emerald-400 transition-all duration-75"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] text-emerald-500">
                Быстро нажимайте любые клавиши на клавиатуре или жмите кнопку справа!
              </span>
              <button
                type="button"
                onClick={triggerHackerBurst}
                className="cursor-pointer rounded border border-emerald-400 bg-emerald-500/20 px-4 py-1.5 font-mono-tech text-xs font-bold text-emerald-200 uppercase hover:bg-emerald-500/35 active:scale-95"
              >
                ВЛИТЬ КОД (+БУФЕР)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= STAGE 2: SATELLITE FIREWALL ================= */}
      {status === 'playing' && stage === 2 && (
        <div className="mt-4 space-y-4 rounded border border-slate-800 bg-black/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
              <Wifi className="h-4 w-4" />
              <span>ЭТАП II // ФАЕРВОЛ СПУТНИКА: РАЗРЫВ ТРАССИРОВКИ</span>
            </div>
            <span className="font-mono-tech text-xs text-cyan-300">
              Пакет скачан: <strong>{Math.round(fwDownload)}%</strong>
            </span>
          </div>

          <p className="text-xs text-slate-300">
            Перехватывайте и отключайте <strong>КРАСНЫЕ шлюзы</strong> (кликайте по ним), пока трассировка S.T.A.G. не добралась до вашего КПК (100%). Пока шлюзы зелёные — загрузка идёт быстро!
          </p>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono-tech text-[10px] text-red-300">
              <span>УГРОЗА ТРАССИРОВКИ S.T.A.G.</span>
              <span>{Math.round(fwTraceDist)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded bg-slate-900">
              <div
                style={{ width: `${fwTraceDist}%` }}
                className="h-full bg-red-500 transition-all duration-150"
              />
            </div>
            <div className="flex justify-between font-mono-tech text-[10px] text-emerald-300">
              <span>ПЕРЕХВАТ ЗАШИФРОВАННОГО ПАКЕТА</span>
              <span>{Math.round(fwDownload)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded bg-slate-900">
              <div
                style={{ width: `${fwDownload}%` }}
                className="h-full bg-emerald-400 transition-all duration-150"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {fwGates.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() =>
                  setFwGates((prev) =>
                    prev.map((item) => (item.id === g.id ? { ...item, hot: false } : item))
                  )
                }
                className={`cursor-pointer rounded border p-3 text-left font-mono-tech text-xs transition-all ${
                  g.hot
                    ? 'animate-pulse border-red-400 bg-red-600/30 text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]'
                    : 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                }`}
              >
                <div className="font-bold">{g.name}</div>
                <div className="mt-1 text-[10px] uppercase">
                  {g.hot ? 'ТРАССИРОВКА! КЛИК ДЛЯ РАЗРЫВА' : 'ПРОКСИ ЧИСТ'}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ================= STAGE 3: RADIO TUNER + MORSE ================= */}
      {status === 'playing' && stage === 3 && (
        <form onSubmit={submitStage3} className="mt-4 space-y-4 rounded border border-slate-800 bg-black/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
              <Radio className="h-4 w-4" />
              <span>ЭТАП III // РАДИОПЕРЕХВАТ: СИНХРОНИЗАЦИЯ ЧАСТОТЫ И МОРЗЕ</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMorseSlow((v) => !v)}
                className="cursor-pointer rounded border border-slate-700 bg-black/60 px-2 py-1 font-mono-tech text-[10px] text-slate-300"
              >
                Скорость: {morseSlow ? '0.6x' : '1.0x'}
              </button>
              <button
                type="button"
                onClick={() => setMorseAudioOn((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono-tech text-[10px] ${
                  morseAudioOn
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-black/60 text-slate-400'
                }`}
              >
                {morseAudioOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                <span>Звук</span>
              </button>
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-[#070d14] p-3">
            <div className="flex items-center justify-between font-mono-tech text-xs">
              <span className="text-slate-300">
                Тюнер частоты: <strong className="text-cyan-300">{freqSlider.toFixed(1)} МГц</strong>
              </span>
              <span className={freqLocked ? 'font-bold text-emerald-400' : 'text-amber-300'}>
                {freqLocked
                  ? 'НЕСУЩАЯ ЗАХВАЧЕНА (100%)'
                  : `Уровень сигнала: ${signalStrength}%`}
              </span>
            </div>
            <input
              type="range"
              min={101.0}
              max={108.0}
              step={0.1}
              value={freqSlider}
              onChange={(e) => setFreqSlider(Number(e.target.value))}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>

          {freqLocked ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-4 rounded border border-emerald-500/35 bg-[#05080b] p-4">
                <div
                  className={`h-11 w-11 rounded-full border-2 ${
                    morseLit
                      ? 'border-amber-200 bg-amber-400 shadow-[0_0_26px_rgba(251,191,36,0.95)]'
                      : 'border-slate-700 bg-slate-900'
                  }`}
                />
                <div className="flex gap-1.5">
                  {[0, 1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      className={`rounded border px-2.5 py-1 font-mono-tech text-xs font-bold ${
                        morseSlotIdx === idx
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-800 bg-black/60 text-slate-500'
                      }`}
                    >
                      С-{idx + 1}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {Object.entries(MORSE_TABLE).map(([ch, m]) => (
                  <div
                    key={ch}
                    className="flex items-center justify-between rounded border border-slate-800 bg-black/60 px-2 py-1 font-mono-tech text-[11px]"
                  >
                    <span className="font-bold text-emerald-300">{ch}</span>
                    <span className="text-amber-200">{m}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={s3Input}
                  onChange={(e) => setS3Input(e.target.value)}
                  placeholder="Введите 4 символа Морзе (напр. К7Р4)..."
                  maxLength={4}
                  required
                  className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded bg-amber-500 px-5 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
                >
                  Подтвердить позывной
                </button>
              </div>
            </>
          ) : (
            <div className="rounded border border-slate-800 bg-black/60 p-4 text-center font-mono-tech text-xs text-slate-400">
              Двигайте ползунок частоты (101.0 – 108.0 МГц), пока сигнал не достигнет максимума и не проявится маяк Морзе.
            </div>
          )}
        </form>
      )}

      {/* ================= STAGE 4: SIMON PROTOCOL ================= */}
      {status === 'playing' && stage === 4 && (
        <div className="mt-4 space-y-4 rounded border border-slate-800 bg-black/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
              <Activity className="h-4 w-4" />
              <span>ЭТАП IV // ПАМЯТЬ РЕГИСТРОВ: SIMON-ПРОТОКОЛ</span>
            </div>
            <span className="font-mono-tech text-xs text-cyan-300">
              Серия: <strong>{simonRound} / 3</strong> ({3 + simonRound} импульсов)
            </span>
          </div>

          <p className="text-xs text-slate-300">
            {simonPlayingBack
              ? 'ВНИМАНИЕ: запоминайте порядок загорающихся крипто-регистров...'
              : `Повторите последовательность! Нажато: ${simonPlayerIdx} из ${simonSeq.length}`}
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SIMON_PADS.map((pad) => {
              const isLit = simonLitId === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  disabled={simonPlayingBack}
                  onClick={() => handleSimonPress(pad.id)}
                  className={`cursor-pointer rounded border py-5 font-mono-tech text-sm font-bold transition-all disabled:cursor-wait ${
                    isLit ? pad.litCls : pad.cls
                  }`}
                >
                  {pad.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= STAGE 5: CONCENTRIC SAFE RINGS ================= */}
      {status === 'playing' && stage === 5 && (
        <div className="mt-4 space-y-4 rounded border border-slate-800 bg-black/55 p-4 text-center">
          <div className="font-mono-tech text-xs font-bold text-amber-300 uppercase">
            ЭТАП V // КОНЦЕНТРИЧЕСКИЙ ЗАМОК БРОНЕСЕЙФА (КОЛЬЦО {ringIdx + 1} ИЗ 4)
          </div>
          <p className="text-xs text-slate-300">
            Поймайте вращающийся маркер активного кольца точно в <strong>зелёном секторе допуска</strong>!
          </p>

          <div className="mx-auto flex justify-center">
            <svg viewBox="0 0 220 220" className="h-56 w-56">
              {[0, 1, 2, 3].map((idx) => {
                const r = 92 - idx * 20;
                const ang = ringAngles[idx];
                const tgt = ringTargets[idx];
                const radCur = ((ang - 90) * Math.PI) / 180;
                const radTgt = ((tgt - 90) * Math.PI) / 180;
                const cx = 110;
                const cy = 110;
                const mx = cx + Math.cos(radCur) * r;
                const my = cy + Math.sin(radCur) * r;
                const tx = cx + Math.cos(radTgt) * r;
                const ty = cy + Math.sin(radTgt) * r;
                const locked = ringLocked[idx];
                const active = ringIdx === idx;
                return (
                  <g key={idx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill="none"
                      stroke={locked ? '#10b981' : active ? '#f59e0b' : '#1e293b'}
                      strokeWidth={active ? 4 : 2.5}
                    />
                    <circle cx={tx} cy={ty} r={8} fill="#10b981" fillOpacity={0.35} stroke="#34d399" strokeWidth={2} />
                    <circle
                      cx={mx}
                      cy={my}
                      r={5.5}
                      fill={locked ? '#34d399' : active ? '#fbbf24' : '#64748b'}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <button
            type="button"
            onClick={lockActiveRing}
            className="cursor-pointer rounded bg-amber-500 px-6 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
          >
            ЗАФИКСИРОВАТЬ КОЛЬЦО #{ringIdx + 1}
          </button>
        </div>
      )}

      {/* ================= STAGE 6: BITWISE XOR MATRIX ================= */}
      {status === 'playing' && stage === 6 && (
        <form onSubmit={submitStage6} className="mt-4 space-y-4 rounded border border-slate-800 bg-black/55 p-4">
          <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
            <Binary className="h-4 w-4" />
            <span>ЭТАП VI // ФИНАЛ: БИТОВАЯ XOR-МАТРИЦА ШИФРОМАШИНЫ</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Выставьте тумблеры 4 регистров по правилу{' '}
            <code className="rounded bg-black/70 px-1 text-cyan-300">
              РЕЗУЛЬТАТ = СИГНАЛ XOR МАСКА
            </code>{' '}
            (1 если биты разные, 0 если одинаковые) и впишите итоговый{' '}
            <strong>4-значный HEX-ключ</strong> (0–9, A–F).
          </p>

          <div className="space-y-2">
            {p6Xor.signals.map((sigRow, rIdx) => (
              <div
                key={rIdx}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-[#080d14] px-3 py-2 font-mono-tech text-xs"
              >
                <span className="text-slate-400">
                  R{rIdx + 1}: <strong className="text-cyan-300">{sigRow.join('')}</strong> XOR{' '}
                  <strong className="text-amber-300">{p6Xor.masks[rIdx].join('')}</strong> =
                </span>
                <div className="flex items-center gap-1.5">
                  {s6Bits[rIdx].map((bit, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() =>
                        setS6Bits((prev) =>
                          prev.map((row, ri) =>
                            ri === rIdx
                              ? row.map((b, ci) => (ci === cIdx ? (b === 1 ? 0 : 1) : b))
                              : row
                          )
                        )
                      }
                      className={`h-8 w-8 cursor-pointer rounded border font-bold ${
                        bit === 1
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                          : 'border-slate-700 bg-black/75 text-slate-400'
                      }`}
                    >
                      {bit}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={s6HexInput}
              onChange={(e) => setS6HexInput(e.target.value)}
              placeholder="4-значный HEX итог (напр. 6A3F)..."
              maxLength={4}
              required
              className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2.5 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded bg-emerald-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400"
            >
              Извлечь ключ раздела
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
