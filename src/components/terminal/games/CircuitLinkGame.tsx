import { useEffect, useMemo, useState } from 'react';
import { Timer, Zap } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

// Биты направлений: 1=Up, 2=Right, 4=Down, 8=Left
const TOP = 1;
const RIGHT = 2;
const BOTTOM = 4;
const LEFT = 8;

const GRID_N = 5;
const TIME_LIMIT_SEC = 90;

interface PipeCell {
  r: number;
  c: number;
  baseMask: number;
  rot: number; // 0..3 (по 90 град по часовой)
  blocked: boolean;
  fixed: boolean;
}

function rotateMask(mask: number, times: number): number {
  let m = mask;
  for (let i = 0; i < (times % 4); i += 1) {
    let next = 0;
    if (m & TOP) next |= RIGHT;
    if (m & RIGHT) next |= BOTTOM;
    if (m & BOTTOM) next |= LEFT;
    if (m & LEFT) next |= TOP;
    m = next;
  }
  return m;
}

function dirBetween(r1: number, c1: number, r2: number, c2: number): number {
  if (r2 === r1 - 1) return TOP;
  if (c2 === c1 + 1) return RIGHT;
  if (r2 === r1 + 1) return BOTTOM;
  return LEFT;
}

function oppositeDir(dir: number): number {
  if (dir === TOP) return BOTTOM;
  if (dir === RIGHT) return LEFT;
  if (dir === BOTTOM) return TOP;
  return RIGHT;
}

function buildCircuitBoard(): PipeCell[][] {
  // Построим путь от (0,0) до (4,4) длиной >= 9 через DFS с перезапуском
  let bestPath: { r: number; c: number }[] = [];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const visited = new Set<string>(['0,0']);
    const stack: { r: number; c: number }[] = [{ r: 0, c: 0 }];

    const dfs = (r: number, c: number): boolean => {
      if (r === GRID_N - 1 && c === GRID_N - 1) {
        return stack.length >= 9;
      }
      const dirs = [
        { dr: -1, dc: 0 },
        { dr: 1, dc: 0 },
        { dr: 0, dc: 1 },
        { dr: 0, dc: -1 },
      ].sort(() => Math.random() - 0.5);

      for (const { dr, dc } of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= GRID_N || nc < 0 || nc >= GRID_N) continue;
        const key = `${nr},${nc}`;
        if (visited.has(key)) continue;
        visited.add(key);
        stack.push({ r: nr, c: nc });
        if (dfs(nr, nc)) return true;
        stack.pop();
        visited.delete(key);
      }
      return false;
    };

    if (dfs(0, 0)) {
      bestPath = [...stack];
      break;
    }
  }

  if (bestPath.length === 0) {
    bestPath = [
      { r: 0, c: 0 },
      { r: 0, c: 1 },
      { r: 1, c: 1 },
      { r: 1, c: 2 },
      { r: 2, c: 2 },
      { r: 2, c: 3 },
      { r: 3, c: 3 },
      { r: 4, c: 3 },
      { r: 4, c: 4 },
    ];
  }

  const pathSet = new Set(bestPath.map((p) => `${p.r},${p.c}`));
  const pathMasks = new Map<string, number>();

  for (let i = 0; i < bestPath.length; i += 1) {
    const cur = bestPath[i];
    let mask = 0;
    if (i > 0) {
      const prev = bestPath[i - 1];
      mask |= dirBetween(cur.r, cur.c, prev.r, prev.c);
    }
    if (i < bestPath.length - 1) {
      const next = bestPath[i + 1];
      mask |= dirBetween(cur.r, cur.c, next.r, next.c);
    }
    // Некоторым промежуточным узлам добавим 3-й ложный отвод (тройник) для сложности
    if (i > 0 && i < bestPath.length - 1 && Math.random() < 0.35) {
      const extra = [TOP, RIGHT, BOTTOM, LEFT].find((d) => (mask & d) === 0);
      if (extra) mask |= extra;
    }
    pathMasks.set(`${cur.r},${cur.c}`, mask);
  }

  const shapes = [TOP | BOTTOM, TOP | RIGHT, TOP | RIGHT | BOTTOM];

  const board: PipeCell[][] = [];
  let blockedCount = 0;

  for (let r = 0; r < GRID_N; r += 1) {
    const row: PipeCell[] = [];
    for (let c = 0; c < GRID_N; c += 1) {
      const key = `${r},${c}`;
      const isStart = r === 0 && c === 0;
      const isEnd = r === GRID_N - 1 && c === GRID_N - 1;
      const onPath = pathSet.has(key);

      if (onPath) {
        const baseMask = pathMasks.get(key)!;
        const rot = isStart || isEnd ? 0 : Math.floor(Math.random() * 4);
        row.push({
          r,
          c,
          baseMask,
          rot,
          blocked: false,
          fixed: isStart || isEnd,
        });
      } else {
        const makeBlocked = blockedCount < 2 && Math.random() < 0.25;
        if (makeBlocked) blockedCount += 1;
        row.push({
          r,
          c,
          baseMask: shapes[Math.floor(Math.random() * shapes.length)],
          rot: Math.floor(Math.random() * 4),
          blocked: makeBlocked,
          fixed: false,
        });
      }
    }
    board.push(row);
  }

  // Гарантируем, что при старте контур ещё не собран (повернём пару узлов пути)
  for (let i = 1; i < bestPath.length - 1; i += 1) {
    const p = bestPath[i];
    if (board[p.r][p.c].rot === 0) {
      board[p.r][p.c].rot = (1 + (i % 3)) % 4;
    }
  }

  return board;
}

function computePowered(board: PipeCell[][]): {
  powered: Set<string>;
  reachedEnd: boolean;
} {
  const powered = new Set<string>(['0,0']);
  const queue: { r: number; c: number }[] = [{ r: 0, c: 0 }];

  while (queue.length > 0) {
    const { r, c } = queue.shift()!;
    const cell = board[r][c];
    if (cell.blocked) continue;
    const mask = rotateMask(cell.baseMask, cell.rot);

    const neighbors = [
      { dir: TOP, nr: r - 1, nc: c },
      { dir: RIGHT, nr: r, nc: c + 1 },
      { dir: BOTTOM, nr: r + 1, nc: c },
      { dir: LEFT, nr: r, nc: c - 1 },
    ];

    for (const { dir, nr, nc } of neighbors) {
      if ((mask & dir) === 0) continue;
      if (nr < 0 || nr >= GRID_N || nc < 0 || nc >= GRID_N) continue;
      const nKey = `${nr},${nc}`;
      if (powered.has(nKey)) continue;
      const nCell = board[nr][nc];
      if (nCell.blocked) continue;
      const nMask = rotateMask(nCell.baseMask, nCell.rot);
      if ((nMask & oppositeDir(dir)) !== 0) {
        powered.add(nKey);
        queue.push({ r: nr, c: nc });
      }
    }
  }

  return {
    powered,
    reachedEnd: powered.has(`${GRID_N - 1},${GRID_N - 1}`),
  };
}

function PipeSvg({ mask, lit, blocked }: { mask: number; lit: boolean; blocked: boolean }) {
  if (blocked) {
    return (
      <svg viewBox="0 0 60 60" className="h-full w-full">
        <rect x="10" y="10" width="40" height="40" rx="4" fill="#1b1012" stroke="#7f1d1d" strokeWidth="2" />
        <path d="M18 18 L42 42 M42 18 L18 42" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  const stroke = lit ? '#34d399' : '#475569';
  const glow = lit ? '#10b981' : 'transparent';

  return (
    <svg viewBox="0 0 60 60" className="h-full w-full">
      {lit && <circle cx="30" cy="30" r="9" fill={glow} opacity="0.22" />}
      {(mask & TOP) !== 0 && (
        <line x1="30" y1="30" x2="30" y2="0" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
      )}
      {(mask & RIGHT) !== 0 && (
        <line x1="30" y1="30" x2="60" y2="30" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
      )}
      {(mask & BOTTOM) !== 0 && (
        <line x1="30" y1="30" x2="30" y2="60" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
      )}
      {(mask & LEFT) !== 0 && (
        <line x1="30" y1="30" x2="0" y2="30" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
      )}
      <circle cx="30" cy="30" r="6" fill={lit ? '#6ee7b7' : '#64748b'} />
    </svg>
  );
}

export function CircuitLinkGame({ onWin, onFail }: HackGameProps) {
  const [board, setBoard] = useState<PipeCell[][]>(() => buildCircuitBoard());
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);

  const { powered, reachedEnd } = useMemo(() => computePowered(board), [board]);

  useEffect(() => {
    if (reachedEnd && !finished) {
      setFinished('win');
      tapeSynth.playTabSwitch();
      window.setTimeout(onWin, 600);
    }
  }, [reachedEnd, finished, onWin]);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('ЭНЕРГОКОНТУР: не удалось подать напряжение на криптоядро.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  const handleRotate = (r: number, c: number) => {
    if (finished) return;
    const target = board[r][c];
    if (target.blocked || target.fixed) return;
    tapeSynth.playClick(820);
    setBoard((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((cell, ci) =>
              ci === c ? { ...cell, rot: (cell.rot + 1) % 4 } : cell
            )
          : row
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <Zap className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-02 // Энергоконтур платы КПК</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-400">
            Узлов под током: <strong className="text-emerald-300">{powered.size}</strong>
          </span>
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
        Кликайте по элементам платы, чтобы поворачивать контакты на 90°. Проведите ток от{' '}
        <strong className="text-emerald-300">[IN]</strong> в левом верхнем углу до{' '}
        <strong className="text-cyan-300">[ЯДРА]</strong> в правом нижнем, обходя сгоревшие чипы.
      </p>

      <div className="mx-auto max-w-sm rounded border border-slate-800 bg-[#05080b] p-3">
        <div className="grid grid-cols-5 gap-1.5">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isLit = powered.has(key);
              const isStart = r === 0 && c === 0;
              const isEnd = r === GRID_N - 1 && c === GRID_N - 1;
              const activeMask = rotateMask(cell.baseMask, cell.rot);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={cell.blocked || cell.fixed || Boolean(finished)}
                  onClick={() => handleRotate(r, c)}
                  className={`relative aspect-square overflow-hidden rounded border transition-colors ${
                    cell.blocked
                      ? 'cursor-not-allowed border-red-900/60 bg-red-950/20'
                      : isStart
                        ? 'cursor-default border-emerald-400 bg-emerald-500/15'
                        : isEnd
                          ? isLit
                            ? 'cursor-default border-emerald-400 bg-emerald-500/25 shadow-[0_0_16px_rgba(16,185,129,0.4)]'
                            : 'cursor-default border-cyan-500/60 bg-cyan-950/25'
                          : isLit
                            ? 'cursor-pointer border-emerald-500/60 bg-emerald-500/10 hover:bg-emerald-500/20'
                            : 'cursor-pointer border-slate-800 bg-[#0b1117] hover:border-slate-600'
                  }`}
                >
                  <PipeSvg mask={activeMask} lit={isLit} blocked={cell.blocked} />
                  {isStart && (
                    <span className="font-mono-tech absolute top-0.5 left-1 rounded bg-emerald-500/90 px-1 text-[8px] font-bold text-slate-950">
                      IN
                    </span>
                  )}
                  {isEnd && (
                    <span className="font-mono-tech absolute right-1 bottom-0.5 rounded bg-cyan-400/90 px-1 text-[8px] font-bold text-slate-950">
                      ЯДРО
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
