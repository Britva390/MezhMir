import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, RotateCcw, ShieldAlert, Timer } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

const HEX_POOL = ['1C', '55', 'BD', 'E9', '7A'];
const GRID_SIZE = 5;
const BUFFER_LIMIT = 7;
const TIME_LIMIT_SEC = 75;

interface MatrixPuzzle {
  grid: string[][];
  seq1: string[];
  seq2: string[];
}

function buildSolvableMatrix(): MatrixPuzzle {
  // Гарантированный путь длиной 6 с чередованием строка -> столбец -> строка...
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const visited = new Set<string>();
    const path: { r: number; c: number }[] = [];
    let r = 0;
    let c = Math.floor(Math.random() * GRID_SIZE);
    path.push({ r, c });
    visited.add(`${r},${c}`);

    let ok = true;
    for (let step = 1; step < 6; step += 1) {
      const pickRowMove = step % 2 === 0;
      const candidates: { r: number; c: number }[] = [];
      for (let i = 0; i < GRID_SIZE; i += 1) {
        const nr = pickRowMove ? r : i;
        const nc = pickRowMove ? i : c;
        if (!visited.has(`${nr},${nc}`)) {
          candidates.push({ r: nr, c: nc });
        }
      }
      if (candidates.length === 0) {
        ok = false;
        break;
      }
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      r = next.r;
      c = next.c;
      path.push({ r, c });
      visited.add(`${r},${c}`);
    }

    if (!ok) continue;

    const grid: string[][] = Array.from({ length: GRID_SIZE }, () =>
      Array.from(
        { length: GRID_SIZE },
        () => HEX_POOL[Math.floor(Math.random() * HEX_POOL.length)]
      )
    );

    const pathValues = path.map(
      () => HEX_POOL[Math.floor(Math.random() * HEX_POOL.length)]
    );
    path.forEach((pt, idx) => {
      grid[pt.r][pt.c] = pathValues[idx];
    });

    return {
      grid,
      seq1: pathValues.slice(0, 3),
      seq2: pathValues.slice(3, 6),
    };
  }

  // Резервная 100% решаемая матрица
  return {
    grid: [
      ['1C', '55', 'BD', 'E9', '7A'],
      ['7A', 'BD', '1C', '55', 'E9'],
      ['55', 'E9', '7A', '1C', 'BD'],
      ['BD', '1C', 'E9', '7A', '55'],
      ['E9', '7A', '55', 'BD', '1C'],
    ],
    seq1: ['1C', 'BD', 'E9'],
    seq2: ['7A', '55', '1C'],
  };
}

function containsSubsequence(buffer: string[], target: string[]): boolean {
  if (buffer.length < target.length) return false;
  for (let i = 0; i <= buffer.length - target.length; i += 1) {
    let match = true;
    for (let j = 0; j < target.length; j += 1) {
      if (buffer[i + j] !== target[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

export function BreachMatrixGame({ onWin, onFail }: HackGameProps) {
  const [puzzle] = useState<MatrixPuzzle>(() => buildSolvableMatrix());
  const [pickedCoords, setPickedCoords] = useState<{ r: number; c: number }[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [resetsLeft, setResetsLeft] = useState(1);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);

  const buffer = useMemo(
    () => pickedCoords.map((pt) => puzzle.grid[pt.r][pt.c]),
    [pickedCoords, puzzle]
  );

  const seq1Done = containsSubsequence(buffer, puzzle.seq1);
  const seq2Done = containsSubsequence(buffer, puzzle.seq2);

  // Определяем активную строку или столбец
  const isRowMode = pickedCoords.length % 2 === 0;
  const activeIndex =
    pickedCoords.length === 0
      ? 0
      : isRowMode
        ? pickedCoords[pickedCoords.length - 1].r
        : pickedCoords[pickedCoords.length - 1].c;

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('МАТРИЦА: истекло время взлома буфера.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  const handleCellClick = (r: number, c: number) => {
    if (finished) return;
    if (pickedCoords.some((p) => p.r === r && p.c === c)) return;
    if (isRowMode && r !== activeIndex) return;
    if (!isRowMode && c !== activeIndex) return;

    tapeSynth.playClick(920);
    const nextCoords = [...pickedCoords, { r, c }];
    setPickedCoords(nextCoords);

    const nextBuffer = nextCoords.map((pt) => puzzle.grid[pt.r][pt.c]);
    const ok1 = containsSubsequence(nextBuffer, puzzle.seq1);
    const ok2 = containsSubsequence(nextBuffer, puzzle.seq2);

    if (ok1 && ok2) {
      setFinished('win');
      tapeSynth.playTabSwitch();
      window.setTimeout(onWin, 550);
      return;
    }

    if (nextCoords.length >= BUFFER_LIMIT) {
      setFinished('fail');
      tapeSynth.playAlertBeep();
      onFail('МАТРИЦА: буфер переполнен — последовательности не собраны.');
    }
  };

  const handleResetBuffer = () => {
    if (finished || resetsLeft <= 0 || pickedCoords.length === 0) return;
    tapeSynth.playClick(540);
    setResetsLeft((n) => n - 1);
    setPickedCoords([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Cpu className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-01 // Матрица буфера S.T.A.G.</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetBuffer}
            disabled={resetsLeft <= 0 || pickedCoords.length === 0 || Boolean(finished)}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] text-slate-200 hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Сброс ({resetsLeft})</span>
          </button>
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              timeLeft <= 15 ? 'animate-pulse text-red-400' : 'text-amber-300'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}с
          </span>
        </div>
      </div>

      <p className="font-mono-tech text-[11px] text-slate-400">
        Соберите <strong className="text-emerald-300">обе целевые последовательности</strong> в
        буфер. Первый выбор — в <span className="text-emerald-300">1-й строке</span>, далее
        чередуются <span className="text-cyan-300">столбец → строка → столбец</span>.
      </p>

      <div className="grid gap-4 md:grid-cols-12">
        {/* Matrix Grid */}
        <div className="rounded border border-slate-800 bg-[#05080b] p-3 md:col-span-7">
          <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] text-slate-400">
            <span>
              Активный вектор:{' '}
              <strong className={isRowMode ? 'text-emerald-300' : 'text-cyan-300'}>
                {isRowMode ? `СТРОКА #${activeIndex + 1}` : `СТОЛБЕЦ #${activeIndex + 1}`}
              </strong>
            </span>
            <span>
              Буфер: {pickedCoords.length} / {BUFFER_LIMIT}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {puzzle.grid.map((row, r) =>
              row.map((val, c) => {
                const isPicked = pickedCoords.some((p) => p.r === r && p.c === c);
                const isSelectable =
                  !finished &&
                  !isPicked &&
                  ((isRowMode && r === activeIndex) || (!isRowMode && c === activeIndex));
                const inAxis =
                  !finished &&
                  ((isRowMode && r === activeIndex) || (!isRowMode && c === activeIndex));

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!isSelectable}
                    onClick={() => handleCellClick(r, c)}
                    className={`font-mono-tech flex aspect-square cursor-pointer items-center justify-center rounded border text-sm font-bold transition-all sm:text-base ${
                      isPicked
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                        : isSelectable
                          ? isRowMode
                            ? 'border-emerald-500/70 bg-emerald-500/10 text-white hover:scale-105 hover:bg-emerald-500/25'
                            : 'border-cyan-500/70 bg-cyan-500/10 text-white hover:scale-105 hover:bg-cyan-500/25'
                          : inAxis
                            ? 'border-slate-700 bg-slate-900/80 text-slate-500'
                            : 'border-slate-800/80 bg-black/50 text-slate-600'
                    }`}
                  >
                    {val}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Buffer & Targets */}
        <div className="space-y-3 md:col-span-5">
          <div className="rounded border border-slate-800 bg-[#05080b] p-3">
            <div className="font-mono-tech mb-2 text-[10px] text-slate-400 uppercase">
              Буфер перехвата ({pickedCoords.length}/{BUFFER_LIMIT})
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: BUFFER_LIMIT }).map((_, idx) => {
                const val = buffer[idx];
                return (
                  <div
                    key={idx}
                    className={`font-mono-tech flex h-9 items-center justify-center rounded border text-xs font-bold ${
                      val
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-black/60 text-slate-700'
                    }`}
                  >
                    {val ?? '--'}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 rounded border border-slate-800 bg-[#05080b] p-3">
            <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
              Целевые сигнатуры
            </div>

            <div
              className={`rounded border p-2.5 transition-colors ${
                seq1Done
                  ? 'border-emerald-500/60 bg-emerald-500/15'
                  : 'border-slate-800 bg-black/45'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="text-slate-300">ПОСЛЕДОВАТЕЛЬНОСТЬ #1</span>
                {seq1Done && (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> ГОТОВО
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                {puzzle.seq1.map((b, i) => (
                  <span
                    key={i}
                    className="font-mono-tech rounded border border-slate-700 bg-black/70 px-2 py-1 text-xs font-bold text-emerald-300"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <div
              className={`rounded border p-2.5 transition-colors ${
                seq2Done
                  ? 'border-emerald-500/60 bg-emerald-500/15'
                  : 'border-slate-800 bg-black/45'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                <span className="text-slate-300">ПОСЛЕДОВАТЕЛЬНОСТЬ #2</span>
                {seq2Done && (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> ГОТОВО
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                {puzzle.seq2.map((b, i) => (
                  <span
                    key={i}
                    className="font-mono-tech rounded border border-slate-700 bg-black/70 px-2 py-1 text-xs font-bold text-cyan-300"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {finished === 'fail' && (
            <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-950/30 p-2.5 font-mono-tech text-[11px] text-red-200">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
              <span>Буфер повреждён. Протокол провален.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
