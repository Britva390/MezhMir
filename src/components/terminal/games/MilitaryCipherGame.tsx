import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Binary,
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  Radio,
  RotateCcw,
  ShieldAlert,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';

interface MilitaryCipherGameProps {
  onCodeRecovered: (code: string) => void;
  onCancel: () => void;
}

const RUS_33 = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const TOTAL_TIME_SEC = 300; // 5 минут на все 4 уровня военного шифра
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
 * ЭТАП 1: ВОЕННЫЙ КВАДРАТ ПОЛИБИЯ 5x5 + СДВИГ РОТОРА
 * ========================================================================= */
const POLYBIUS_GRID = [
  ['А', 'Б', 'В', 'Г', 'Д'],
  ['Е', 'Ж', 'З', 'И', 'К'],
  ['Л', 'М', 'Н', 'О', 'П'],
  ['Р', 'С', 'Т', 'У', 'Ф'],
  ['Х', 'Ц', 'Ч', 'Ш', 'Я'],
];

const STAGE1_CANDIDATES = [
  { word: 'ГРАНИТ', salt: 4 },
  { word: 'БАСТИОН', salt: 8 },
  { word: 'КОРДОН', salt: 5 },
  { word: 'СИГНАЛ', salt: 2 },
  { word: 'ШТУРМ', salt: 0 },
  { word: 'ПЕЛЕНГ', salt: 1 },
];

function buildPolybiusPuzzle(seedOffset: number) {
  const pick = STAGE1_CANDIDATES[seedOffset % STAGE1_CANDIDATES.length];
  const rowShift = 1 + (seedOffset % 2); // +1 или +2 по строке в шифре
  const colShift = 1 + ((seedOffset + 1) % 2); // +1 или +2 по столбцу в шифре
  const tokens: string[] = [];

  for (const ch of pick.word) {
    let rIdx = 0;
    let cIdx = 0;
    for (let r = 0; r < 5; r++) {
      const c = POLYBIUS_GRID[r].indexOf(ch);
      if (c !== -1) {
        rIdx = r;
        cIdx = c;
        break;
      }
    }
    const encR = ((rIdx + rowShift) % 5) + 1;
    const encC = ((cIdx + colShift) % 5) + 1;
    tokens.push(`${encR}${encC}`);
  }

  return {
    targetHash: fnv1aHash(pick.word),
    expectedLen: pick.word.length,
    tokens,
    rowShift,
    colShift,
    // При правильном ответе playerDigit = (sum(charCodeAt) % 10 + digitAdjust) % 10 === 4
    digitAdjust:
      (14 - (pick.word.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

/* =========================================================================
 * ЭТАП 2: МНОГОАЛФАВИТНЫЙ ВОЕННЫЙ ШИФР ВИЖЕНЕРА (RUS-33)
 * ========================================================================= */
const STAGE2_CANDIDATES = [
  { plain: 'КАРАНТИН', key: 'ШТАБ' },
  { plain: 'ИЗОЛЯТОР', key: 'ВОЛК' },
  { plain: 'ПЕРИМЕТР', key: 'СТАГ' },
  { plain: 'ДИВЕРСИЯ', key: 'ГРОМ' },
  { plain: 'ЭВАКУАЦИЯ', key: 'МАЯК' },
];

function vigenereEncrypt(plain: string, key: string): string {
  const n = RUS_33.length;
  return plain
    .split('')
    .map((ch, idx) => {
      const pIdx = RUS_33.indexOf(ch);
      const kIdx = RUS_33.indexOf(key[idx % key.length]);
      if (pIdx === -1 || kIdx === -1) return ch;
      return RUS_33[(pIdx + kIdx) % n];
    })
    .join('');
}

function buildVigenerePuzzle(seedOffset: number) {
  const pick = STAGE2_CANDIDATES[(seedOffset + 2) % STAGE2_CANDIDATES.length];
  const cipher = vigenereEncrypt(pick.plain, pick.key);
  return {
    targetHash: fnv1aHash(pick.plain),
    cipher,
    key: pick.key,
    digitAdjust:
      (16 - (pick.plain.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

/* =========================================================================
 * ЭТАП 3: БИТОВАЯ XOR-МАТРИЦА РОТОРОВ + HEX КОНТРОЛЬ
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
      (15 - (expectedHex.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

/* =========================================================================
 * ЭТАП 4: БОЕВОЙ РАДИОПЕРЕХВАТ МОРЗЕ (БУКВЫ + ЦИФРЫ)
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

const STAGE4_CANDIDATES = ['К7Р4', 'Б9Т2', 'Г5М8', 'В3С7', 'Д4К9'];

function buildMorsePuzzle(seedOffset: number) {
  const code = STAGE4_CANDIDATES[(seedOffset + 1) % STAGE4_CANDIDATES.length];
  const symbols = code.split('').map((ch) => MORSE_TABLE[ch] ?? '...');
  return {
    targetHash: fnv1aHash(code),
    symbols,
    digitAdjust:
      (13 - (code.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 10)) % 10,
  };
}

export function MilitaryCipherGame({
  onCodeRecovered,
  onCancel,
}: MilitaryCipherGameProps) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 100));
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(1);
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

  // Stage inputs
  const [s1Input, setS1Input] = useState('');
  const [s2Input, setS2Input] = useState('');
  const [s2InspectChar, setS2InspectChar] = useState<string | null>(null);
  const [s3Bits, setS3Bits] = useState<number[][]>([
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  const [s3HexInput, setS3HexInput] = useState('');
  const [s4Input, setS4Input] = useState('');
  const [morseLit, setMorseLit] = useState(false);
  const [morseSlotIdx, setMorseSlotIdx] = useState(0);
  const [morseSlow, setMorseSlow] = useState(false);
  const [morseAudioOn, setMorseAudioOn] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const p1 = useMemo(() => buildPolybiusPuzzle(seed), [seed]);
  const p2 = useMemo(() => buildVigenerePuzzle(seed), [seed]);
  const p3 = useMemo(() => buildXorPuzzle(seed), [seed]);
  const p4 = useMemo(() => buildMorsePuzzle(seed), [seed]);

  const resetFullOperation = useCallback(() => {
    setSeed((s) => s + 1);
    setStage(1);
    setDigits([null, null, null, null]);
    setErrors(0);
    setTimeLeft(TOTAL_TIME_SEC);
    setFeedback('');
    setStatus('playing');
    setS1Input('');
    setS2Input('');
    setS3Bits([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    setS3HexInput('');
    setS4Input('');
  }, []);

  // Countdown timer
  useEffect(() => {
    if (status !== 'playing') return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          tapeSynth.playCriticalAlarm();
          setStatus('failed');
          setFeedback('ВРЕМЯ ОПЕРАЦИИ ИСТЕКЛО: ключи роторов перегенерированы.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [status]);

  // Morse beacon loop for Stage 4
  useEffect(() => {
    if (status !== 'playing' || stage !== 4) {
      setMorseLit(false);
      return;
    }

    const timeline: Array<{ on: boolean; slot: number }> = [];
    p4.symbols.forEach((sym, slotIdx) => {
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
      // pause between characters
      timeline.push({ on: false, slot: slotIdx });
      timeline.push({ on: false, slot: slotIdx });
      timeline.push({ on: false, slot: slotIdx });
    });
    // pause before loop restart
    for (let k = 0; k < 5; k++) timeline.push({ on: false, slot: 0 });

    let step = 0;
    const unitMs = morseSlow ? 330 : 210;
    const id = window.setInterval(() => {
      const cur = timeline[step % timeline.length];
      setMorseLit(cur.on);
      setMorseSlotIdx(cur.slot);

      if (morseAudioOn && cur.on) {
        try {
          if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioContext();
          }
          const ctx = audioCtxRef.current;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = 720;
          gain.gain.value = 0.04;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + (unitMs * 0.75) / 1000);
        } catch {
          // ignore WebAudio restrictions
        }
      }
      step += 1;
    }, unitMs);

    return () => window.clearInterval(id);
  }, [status, stage, p4.symbols, morseSlow, morseAudioOn]);

  const registerMistake = (reason: string) => {
    tapeSynth.playAlertBeep();
    const nextErr = errors + 1;
    setErrors(nextErr);
    if (nextErr >= MAX_ERRORS) {
      tapeSynth.playCriticalAlarm();
      setStatus('failed');
      setFeedback(
        `${reason} Превышен лимит ошибок (3/3). Система безопасности сбросила перехват.`
      );
    } else {
      setFeedback(`${reason} Осталось попыток: ${MAX_ERRORS - nextErr}.`);
    }
  };

  /* ---------- Stage Submit Handlers ---------- */
  const submitStage1 = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = s1Input.trim().toUpperCase().replace(/Й/g, 'И').replace(/Ё/g, 'Е');
    if (fnv1aHash(clean) !== p1.targetHash) {
      registerMistake('ЭТАП I [Полибий]: неверный позывной.');
      return;
    }
    const d1 = String(
      (clean.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p1.digitAdjust) % 10
    );
    tapeSynth.playTabSwitch();
    setDigits([d1, null, null, null]);
    setFeedback('');
    setStage(2);
  };

  const submitStage2 = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = s2Input.trim().toUpperCase();
    if (fnv1aHash(clean) !== p2.targetHash) {
      registerMistake('ЭТАП II [Виженер]: ошибка дешифровки открытого текста.');
      return;
    }
    const d2 = String(
      (clean.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p2.digitAdjust) % 10
    );
    tapeSynth.playTabSwitch();
    setDigits((prev) => [prev[0], d2, null, null]);
    setFeedback('');
    setStage(3);
  };

  const submitStage3 = (e: React.FormEvent) => {
    e.preventDefault();
    const matrixHex = s3Bits
      .map((row) => (row[0] * 8 + row[1] * 4 + row[2] * 2 + row[3]).toString(16).toUpperCase())
      .join('');
    const typedHex = s3HexInput.trim().toUpperCase();

    if (fnv1aHash(matrixHex) !== p3.targetHash) {
      registerMistake('ЭТАП III [XOR-Матрица]: битовые регистры не совпадают с R XOR M.');
      return;
    }
    if (fnv1aHash(typedHex) !== p3.targetHash) {
      registerMistake('ЭТАП III [XOR-Матрица]: неверная HEX-сумма регистров.');
      return;
    }
    const d3 = String(
      (typedHex.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p3.digitAdjust) % 10
    );
    tapeSynth.playTabSwitch();
    setDigits((prev) => [prev[0], prev[1], d3, null]);
    setFeedback('');
    setStage(4);
  };

  const submitStage4 = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = s4Input.trim().toUpperCase();
    if (fnv1aHash(clean) !== p4.targetHash) {
      registerMistake('ЭТАП IV [Морзе]: неверно принят радиокод маяка.');
      return;
    }
    const d4 = String(
      (clean.split('').reduce((s, c) => s + c.charCodeAt(0), 0) + p4.digitAdjust) % 10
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
    <div className="mx-auto my-3 max-w-3xl rounded-md border border-amber-500/50 bg-[#070b10] p-4 shadow-2xl sm:p-6">
      {/* Top Military Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="font-mono-tech flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-amber-400 uppercase">
            <Cpu className="h-3.5 w-3.5" />
            <span>ВОЕННЫЙ КРИПТО-ПРОТОКОЛ S.T.A.G. // ВСКРЫТИЕ «ПЕРСОНАЛ»</span>
          </div>
          <h3 className="font-display mt-1 text-lg font-bold text-white uppercase sm:text-xl">
            Четырёхступенчатый армейский шифр
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-bold ${
              timeLeft <= 45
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
            Закрыть
          </button>
        </div>
      </div>

      {/* 4 Key Digits Progress Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-slate-800 bg-black/50 p-3">
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((n) => {
            const unlocked = digits[n - 1] !== null;
            const current = stage === n && status === 'playing';
            return (
              <div
                key={n}
                className={`flex h-10 w-10 items-center justify-center rounded border font-mono-tech text-sm font-bold ${
                  unlocked
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : current
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                      : 'border-slate-800 bg-[#0b1016] text-slate-600'
                }`}
              >
                {unlocked ? digits[n - 1] : '?'}
              </div>
            );
          })}
        </div>
        <div className="font-mono-tech text-[11px] text-slate-400">
          Этап <strong className="text-amber-300">{stage} из 4</strong> · Каждый этап открывает 1 цифру ключа
        </div>
      </div>

      {feedback && status === 'playing' && (
        <div className="mt-3 flex items-center gap-2 rounded border border-red-500/50 bg-red-950/35 px-3 py-2 font-mono-tech text-xs text-red-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
          <span>{feedback}</span>
        </div>
      )}

      {/* FAILED STATE */}
      {status === 'failed' && (
        <div className="mt-5 space-y-4 rounded border border-red-500/50 bg-red-950/25 p-5 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-400" />
          <div className="font-display text-lg font-bold text-white uppercase">
            Взлом прерван контрзащитой
          </div>
          <p className="font-mono-tech text-xs text-red-200">{feedback}</p>
          <button
            type="button"
            onClick={resetFullOperation}
            className="inline-flex cursor-pointer items-center gap-2 rounded bg-amber-500 px-4 py-2 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Перехватить новую шифрограмму</span>
          </button>
        </div>
      )}

      {/* WON STATE */}
      {status === 'won' && recoveredCode && (
        <div className="mt-5 space-y-4 rounded border border-emerald-500/60 bg-emerald-950/25 p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
          <div className="font-mono-tech text-xs font-bold tracking-widest text-emerald-400 uppercase">
            ВСЕ 4 ВОЕННЫХ КОНТУРА ПРОЙДЕНЫ
          </div>
          <h4 className="font-display text-2xl font-bold text-white uppercase">
            Ключ доступа к разделу «Персонал» восстановлен
          </h4>
          <div className="mx-auto inline-flex items-center gap-3 rounded border-2 border-emerald-400 bg-black/80 px-6 py-3 font-mono-tech text-3xl font-bold tracking-[0.35em] text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
            <KeyRound className="h-6 w-6 text-emerald-400" />
            <span>{recoveredCode}</span>
          </div>
          <p className="font-mono-tech text-xs text-slate-300">
            Запишите этот код в КПК или нажмите кнопку ниже, чтобы сразу подставить его в терминал.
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

      {/* ================= STAGE 1: POLYBIUS + ROTOR ================= */}
      {status === 'playing' && stage === 1 && (
        <form onSubmit={submitStage1} className="mt-5 space-y-4">
          <div className="rounded border border-slate-800 bg-black/45 p-4">
            <div className="font-mono-tech text-xs font-bold text-amber-300 uppercase">
              ЭТАП I // ВОЕННЫЙ КВАДРАТ ПОЛИБИЯ 5×5 СО СДВИГОМ РОТОРА
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Перехвачена последовательность координат <strong>(Строка, Столбец)</strong>. При шифровании ротор сдвинул каждую координату вперёд:
              <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-tech font-bold text-amber-200">
                СТРОКА +{p1.rowShift} · СТОЛБЕЦ +{p1.colShift} (по циклу 1..5)
              </span>
              . Чтобы расшифровать, верните каждую координату назад (отнимите сдвиг) и найдите буквы в таблице!
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {p1.tokens.map((tok, i) => (
                <span
                  key={i}
                  className="rounded border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1 font-mono-tech text-sm font-bold text-cyan-200"
                >
                  {tok}
                </span>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="mx-auto border-collapse font-mono-tech text-xs">
                <thead>
                  <tr>
                    <th className="border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-400">
                      Р \ С
                    </th>
                    {[1, 2, 3, 4, 5].map((c) => (
                      <th
                        key={c}
                        className="border border-slate-700 bg-slate-900 px-3 py-1 text-amber-300"
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {POLYBIUS_GRID.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="border border-slate-700 bg-slate-900 px-2.5 py-1 text-center font-bold text-amber-300">
                        {rIdx + 1}
                      </td>
                      {row.map((ch, cIdx) => (
                        <td
                          key={cIdx}
                          className="border border-slate-800 bg-black/70 px-3 py-1.5 text-center font-bold text-emerald-200"
                        >
                          {ch}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={s1Input}
              onChange={(e) => setS1Input(e.target.value)}
              placeholder="Введите расшифрованный позывной..."
              required
              className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2.5 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded bg-amber-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
            >
              Расшифровать этап I
            </button>
          </div>
        </form>
      )}

      {/* ================= STAGE 2: VIGENERE CIPHER ================= */}
      {status === 'playing' && stage === 2 && (
        <form onSubmit={submitStage2} className="mt-5 space-y-4">
          <div className="rounded border border-slate-800 bg-black/45 p-4">
            <div className="font-mono-tech text-xs font-bold text-amber-300 uppercase">
              ЭТАП II // МНОГОАЛФАВИТНЫЙ ВОЕННЫЙ ШИФР ВИЖЕНЕРА (А..Я = 0..32)
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Перехвачен зашифрованный приказ. Для каждой позиции: возьмите индекс буквы <strong>ШИФРТЕКСТА</strong>, отнимите индекс соответствующей буквы <strong>КЛЮЧА</strong> (ключ повторяется по кругу) по модулю <strong>33</strong>:
              <code className="ml-1 rounded bg-black/70 px-1.5 py-0.5 text-cyan-300">
                (ШИФР − КЛЮЧ + 33) mod 33
              </code>
              .
            </p>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded border border-red-500/35 bg-red-950/20 p-3">
                <div className="font-mono-tech text-[10px] text-red-300 uppercase">
                  Шифртекст:
                </div>
                <div className="mt-1 font-mono-tech text-lg font-bold tracking-[0.2em] text-white">
                  {p2.cipher}
                </div>
              </div>
              <div className="rounded border border-amber-500/35 bg-amber-950/20 p-3">
                <div className="font-mono-tech text-[10px] text-amber-300 uppercase">
                  Ключевое слово:
                </div>
                <div className="mt-1 font-mono-tech text-lg font-bold tracking-[0.2em] text-amber-200">
                  {p2.key}
                </div>
              </div>
            </div>

            {/* Interactive Reference Alphabet Table */}
            <div className="mt-3">
              <div className="mb-1.5 font-mono-tech text-[10px] text-slate-400 uppercase">
                Справочная таблица алфавита (клик по букве подсветит её номер 0..32):
              </div>
              <div className="flex flex-wrap gap-1">
                {RUS_33.split('').map((ch, idx) => {
                  const active = s2InspectChar === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setS2InspectChar(active ? null : ch)}
                      className={`cursor-pointer rounded border px-1.5 py-1 font-mono-tech text-[10px] ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                          : 'border-slate-800 bg-black/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-bold">{ch}</span>
                      <span className="ml-0.5 text-slate-500">:{idx}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={s2Input}
              onChange={(e) => setS2Input(e.target.value)}
              placeholder="Введите расшифрованный приказ..."
              required
              className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2.5 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded bg-amber-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
            >
              Расшифровать этап II
            </button>
          </div>
        </form>
      )}

      {/* ================= STAGE 3: BITWISE XOR MATRIX ================= */}
      {status === 'playing' && stage === 3 && (
        <form onSubmit={submitStage3} className="mt-5 space-y-4">
          <div className="rounded border border-slate-800 bg-black/45 p-4">
            <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
              <Binary className="h-4 w-4" />
              <span>ЭТАП III // БИТОВАЯ XOR-МАТРИЦА ШИФРОМАШИНЫ</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Выставьте тумблеры 4 выходных регистров по правилу{' '}
              <code className="rounded bg-black/70 px-1 text-cyan-300">
                РЕЗУЛЬТАТ = СИГНАЛ XOR МАСКА
              </code>{' '}
              (1 если биты разные, 0 если одинаковые), затем впишите итоговый{' '}
              <strong>4-значный HEX-код</strong> (0–9, A–F) всех четырёх строк.
            </p>

            <div className="mt-3 space-y-2">
              {p3.signals.map((sigRow, rIdx) => (
                <div
                  key={rIdx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-[#080d14] px-3 py-2 font-mono-tech text-xs"
                >
                  <span className="text-slate-400">
                    R{rIdx + 1}:{' '}
                    <strong className="text-cyan-300">{sigRow.join('')}</strong> XOR{' '}
                    <strong className="text-amber-300">{p3.masks[rIdx].join('')}</strong> =
                  </span>
                  <div className="flex items-center gap-1.5">
                    {s3Bits[rIdx].map((bit, cIdx) => (
                      <button
                        key={cIdx}
                        type="button"
                        onClick={() =>
                          setS3Bits((prev) =>
                            prev.map((row, ri) =>
                              ri === rIdx
                                ? row.map((b, ci) => (ci === cIdx ? (b === 1 ? 0 : 1) : b))
                                : row
                            )
                          )
                        }
                        className={`h-8 w-8 cursor-pointer rounded border font-bold transition-colors ${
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
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={s3HexInput}
              onChange={(e) => setS3HexInput(e.target.value)}
              placeholder="4-значный HEX итог (напр. 6A3F)..."
              maxLength={4}
              required
              className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2.5 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded bg-amber-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
            >
              Подтвердить матрицу
            </button>
          </div>
        </form>
      )}

      {/* ================= STAGE 4: MORSE INTERCEPT ================= */}
      {status === 'playing' && stage === 4 && (
        <form onSubmit={submitStage4} className="mt-5 space-y-4">
          <div className="rounded border border-slate-800 bg-black/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
                <Radio className="h-4 w-4" />
                <span>ЭТАП IV // БОЕВОЙ РАДИОПЕРЕХВАТ МОРЗЕ</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMorseSlow((v) => !v)}
                  className="cursor-pointer rounded border border-slate-700 bg-black/60 px-2 py-1 font-mono-tech text-[10px] text-slate-300 hover:text-white"
                >
                  Скорость: {morseSlow ? '0.6x (Медленно)' : '1.0x'}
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
                  {morseAudioOn ? (
                    <Volume2 className="h-3 w-3" />
                  ) : (
                    <VolumeX className="h-3 w-3" />
                  )}
                  <span>Звук</span>
                </button>
              </div>
            </div>

            <p className="mt-1 text-xs text-slate-300">
              Маяк транслирует 4-символьный позывной поочерёдно (следите за номером активного слота и длительностью вспышек: короткая — точка <code>.</code>, длинная — тире <code>-</code>).
            </p>

            {/* Beacon Visual + Active Slot */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-5 rounded border border-slate-800 bg-[#05080b] p-4">
              <div
                className={`h-12 w-12 rounded-full border-2 transition-all duration-75 ${
                  morseLit
                    ? 'border-amber-200 bg-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.95)]'
                    : 'border-slate-700 bg-slate-900'
                }`}
              />
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`rounded border px-3 py-1.5 font-mono-tech text-xs font-bold ${
                      morseSlotIdx === idx
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-black/60 text-slate-500'
                    }`}
                  >
                    СИМВОЛ {idx + 1}
                  </div>
                ))}
              </div>
            </div>

            {/* Morse Reference Grid */}
            <div className="mt-3">
              <div className="mb-1.5 font-mono-tech text-[10px] text-slate-400 uppercase">
                Таблица радиокодов Морзе:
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
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={s4Input}
              onChange={(e) => setS4Input(e.target.value)}
              placeholder="Введите 4 символа (напр. К7Р4)..."
              maxLength={4}
              required
              className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/80 px-3.5 py-2.5 text-sm text-emerald-200 uppercase focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded bg-amber-500 px-5 py-2.5 font-mono-tech text-xs font-bold text-slate-950 uppercase hover:bg-amber-400"
            >
              Завершить взлом
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
