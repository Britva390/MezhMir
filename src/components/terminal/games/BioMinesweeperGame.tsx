import { useEffect, useState } from 'react';
import { Biohazard, Flag, ShieldCheck, Timer } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

const ROWS = 6;
const COLS = 6;
const MINES_COUNT = 5;
const INITIAL_SHIELDS = 2;
const TIME_LIMIT_SEC = 140;

interface CellState {
  r: number;
  c: number;
  hasMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

function createEmptyGrid(): CellState[][] {
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => ({
      r,
      c,
      hasMine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function populateMines(grid: CellState[][], safeR: number, safeC: number): CellState[][] {
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  const candidates: { r: number; c: number }[] = [];

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push({ r, c });
    }
  }

  candidates.sort(() => Math.random() - 0.5);
  for (let i = 0; i < MINES_COUNT && i < candidates.length; i += 1) {
    next[candidates[i].r][candidates[i].c].hasMine = true;
  }

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (next[r][c].hasMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && next[nr][nc].hasMine) {
            count += 1;
          }
        }
      }
      next[r][c].adjacent = count;
    }
  }

  return next;
}

function floodReveal(grid: CellState[][], startR: number, startC: number): CellState[][] {
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  const queue: { r: number; c: number }[] = [{ r: startR, c: startC }];

  while (queue.length > 0) {
    const { r, c } = queue.shift()!;
    const cell = next[r][c];
    if (cell.revealed || cell.flagged || cell.hasMine) continue;
    cell.revealed = true;
    if (cell.adjacent === 0) {
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !next[nr][nc].revealed) {
            queue.push({ r: nr, c: nc });
          }
        }
      }
    }
  }

  return next;
}

const ADJ_COLOR: Record<number, string> = {
  1: 'text-sky-300',
  2: 'text-emerald-300',
  3: 'text-amber-300',
  4: 'text-orange-400',
  5: 'text-red-400',
  6: 'text-pink-400',
  7: 'text-purple-400',
  8: 'text-white',
};

export function BioMinesweeperGame({ onWin, onFail }: HackGameProps) {
  const [grid, setGrid] = useState<CellState[][]>(() => createEmptyGrid());
  const [initialized, setInitialized] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [bioFilterShield, setBioFilterShield] = useState(INITIAL_SHIELDS);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);
  const [shieldWarn, setShieldWarn] = useState<string | null>(null);

  const revealedSafeCount = grid.flat().filter((c) => c.revealed && !c.hasMine).length;
  const totalSafeCount = ROWS * COLS - MINES_COUNT;
  const flagCount = grid.flat().filter((c) => c.flagged).length;

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('БИО-СКАНЕР: истекло время дезактивации сектора.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  const checkWin = (nextGrid: CellState[][]) => {
    const nextSafe = nextGrid.flat().filter((item) => item.revealed && !item.hasMine).length;
    if (nextSafe >= totalSafeCount) {
      setFinished('win');
      tapeSynth.playTabSwitch();
      window.setTimeout(onWin, 550);
    }
  };

  const triggerMineHit = (workingGrid: CellState[][], r: number, c: number) => {
    if (bioFilterShield > 0) {
      const remaining = bioFilterShield - 1;
      tapeSynth.playAlertBeep();
      setBioFilterShield(remaining);
      setShieldWarn(
        remaining > 0
          ? `Обнаружена капсула BIO-Z! Биофильтр сдержал утечку и пометил клетку (остался ${remaining} запасной фильтр).`
          : 'Обнаружена капсула BIO-Z! Последний биофильтр израсходован — следующая ошибка вызовет тревогу!'
      );
      setGrid(
        workingGrid.map((row, ri) =>
          ri === r
            ? row.map((item, ci) =>
                ci === c ? { ...item, flagged: true } : item
              )
            : row
        )
      );
      return;
    }

    tapeSynth.playCriticalAlarm();
    setFinished('fail');
    setGrid(
      workingGrid.map((row) =>
        row.map((item) => (item.hasMine ? { ...item, revealed: true } : item))
      )
    );
    onFail('БИО-СКАНЕР: разгерметизация капсулы BIO-Z! Сработала тревога S.T.A.G.');
  };

  const toggleFlag = (r: number, c: number) => {
    if (finished || !initialized) return;
    const cell = grid[r][c];
    if (cell.revealed) return;
    tapeSynth.playClick(620);
    setGrid((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((item, ci) =>
              ci === c ? { ...item, flagged: !item.flagged } : item
            )
          : row
      )
    );
  };

  const handleCellClick = (r: number, c: number) => {
    if (finished) return;

    if (flagMode && initialized) {
      toggleFlag(r, c);
      return;
    }

    let workingGrid = grid;
    if (!initialized) {
      workingGrid = populateMines(grid, r, c);
      setInitialized(true);
      if (flagMode) setFlagMode(false);
    }

    const cell = workingGrid[r][c];

    // Chording: клик по открытой цифре открывает соседей, если флагов вокруг достаточно
    if (cell.revealed && cell.adjacent > 0) {
      const neighbors: CellState[] = [];
      let adjacentFlags = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
            const nb = workingGrid[nr][nc];
            if (nb.flagged) adjacentFlags += 1;
            else if (!nb.revealed) neighbors.push(nb);
          }
        }
      }

      if (adjacentFlags === cell.adjacent && neighbors.length > 0) {
        const hitMine = neighbors.find((n) => n.hasMine);
        if (hitMine) {
          triggerMineHit(workingGrid, hitMine.r, hitMine.c);
          return;
        }
        let nextGrid = workingGrid;
        for (const nb of neighbors) {
          nextGrid = floodReveal(nextGrid, nb.r, nb.c);
        }
        tapeSynth.playClick(920);
        setGrid(nextGrid);
        checkWin(nextGrid);
      }
      return;
    }

    if (cell.revealed || cell.flagged) return;

    if (cell.hasMine) {
      triggerMineHit(workingGrid, r, c);
      return;
    }

    tapeSynth.playClick(880);
    const nextGrid = floodReveal(workingGrid, r, c);
    setGrid(nextGrid);
    checkWin(nextGrid);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Biohazard className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-03 // Био-сканер карантина 6×6</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-300">
            Проверено: <strong className="text-emerald-300">{revealedSafeCount}/{totalSafeCount}</strong>
          </span>
          <span
            className={`inline-flex items-center gap-1 font-bold ${
              timeLeft <= 20 ? 'animate-pulse text-red-400' : 'text-amber-300'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}с
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlagMode(false)}
            className={`cursor-pointer rounded border px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase ${
              !flagMode
                ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-black/50 text-slate-400'
            }`}
          >
            Сканировать
          </button>
          <button
            type="button"
            onClick={() => setFlagMode(true)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase ${
              flagMode
                ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-black/50 text-slate-400'
            }`}
          >
            <Flag className="h-3 w-3" />
            <span>Метка BIO-Z ({flagCount}/{MINES_COUNT})</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded border border-cyan-500/30 bg-cyan-950/20 px-2.5 py-1 font-mono-tech text-[10px] text-cyan-200">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          <span>Биофильтры (защита ошибок): {bioFilterShield}/{INITIAL_SHIELDS}</span>
        </div>
      </div>

      {shieldWarn && !finished && (
        <div className="rounded border border-amber-500/45 bg-amber-950/30 px-3 py-2 font-mono-tech text-[11px] text-amber-200">
          {shieldWarn}
        </div>
      )}

      <div className="mx-auto max-w-sm rounded border border-slate-800 bg-[#05080b] p-3">
        <div className="grid grid-cols-6 gap-1.5">
          {grid.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={Boolean(finished)}
                onClick={() => handleCellClick(r, c)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleFlag(r, c);
                }}
                className={`font-mono-tech flex aspect-square cursor-pointer items-center justify-center rounded border text-sm font-bold transition-all sm:text-base ${
                  cell.revealed
                    ? cell.hasMine
                      ? 'border-red-500 bg-red-600/30 text-red-200'
                      : 'border-slate-800/70 bg-black/75'
                    : cell.flagged
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700/80 bg-[#0d151d] hover:border-emerald-500/50 hover:bg-[#12202b]'
                }`}
              >
                {cell.revealed ? (
                  cell.hasMine ? (
                    <Biohazard className="h-4 w-4 text-red-400" />
                  ) : cell.adjacent > 0 ? (
                    <span className={ADJ_COLOR[cell.adjacent] ?? 'text-white'}>
                      {cell.adjacent}
                    </span>
                  ) : null
                ) : cell.flagged ? (
                  <Flag className="h-3.5 w-3.5 text-amber-300" />
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>

      <p className="text-center font-mono-tech text-[10px] text-slate-500">
        Цифра показывает, сколько из 8 соседних клеток содержат капсулу BIO-Z. Правый клик ставит метку; повторный клик по цифре с расставленными метками открывает безопасных соседей.
      </p>
    </div>
  );
}
