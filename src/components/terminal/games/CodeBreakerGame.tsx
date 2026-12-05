import { useCallback, useEffect, useMemo, useState } from 'react';
import { Delete, KeyRound, Send, Timer } from 'lucide-react';
import { tapeSynth } from '../../../utils/tapeSynth';
import { HackGameProps } from './types';

const ALPHABET = ['A', 'C', 'E', '3', '7', '9'];
const CODE_LEN = 4;
const MAX_TRIES = 8;
const TIME_LIMIT_SEC = 140;

type CellStatus = 'exact' | 'misplaced' | 'absent';

interface AttemptRow {
  guess: string[];
  statuses: CellStatus[];
  exact: number;
  misplaced: number;
}

function generateSecret(): string[] {
  const pool = [...ALPHABET].sort(() => Math.random() - 0.5);
  return pool.slice(0, CODE_LEN);
}

function evaluateGuess(guess: string[], secret: string[]) {
  let exact = 0;
  let misplaced = 0;
  const statuses: CellStatus[] = guess.map((ch, i) => {
    if (ch === secret[i]) {
      exact += 1;
      return 'exact';
    }
    if (secret.includes(ch)) {
      misplaced += 1;
      return 'misplaced';
    }
    return 'absent';
  });
  return { statuses, exact, misplaced };
}

export function CodeBreakerGame({ onWin, onFail }: HackGameProps) {
  const [secret] = useState<string[]>(() => generateSecret());
  const [history, setHistory] = useState<AttemptRow[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SEC);
  const [finished, setFinished] = useState<'win' | 'fail' | null>(null);

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setFinished('fail');
          tapeSynth.playAlertBeep();
          onFail('ДЕШИФРАТОР: истекло время подбора крипто-ключа.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished, onFail]);

  // Автоматический статус каждого символа на клавиатуре по прошлым попыткам
  const charKnowledge = useMemo(() => {
    const map: Record<string, CellStatus | 'unknown'> = {};
    for (const ch of ALPHABET) map[ch] = 'unknown';

    for (const row of history) {
      row.guess.forEach((ch, idx) => {
        const st = row.statuses[idx];
        if (st === 'exact') {
          map[ch] = 'exact';
        } else if (st === 'misplaced' && map[ch] !== 'exact') {
          map[ch] = 'misplaced';
        } else if (st === 'absent' && map[ch] === 'unknown') {
          map[ch] = 'absent';
        }
      });
    }
    return map;
  }, [history]);

  const handlePickChar = useCallback(
    (ch: string) => {
      if (finished || draft.length >= CODE_LEN || draft.includes(ch)) return;
      tapeSynth.playClick(860);
      setDraft((prev) => [...prev, ch]);
    },
    [draft, finished]
  );

  const handleBackspace = useCallback(() => {
    if (finished || draft.length === 0) return;
    tapeSynth.playClick(520);
    setDraft((prev) => prev.slice(0, -1));
  }, [draft.length, finished]);

  const handleSubmit = useCallback(() => {
    if (finished || draft.length !== CODE_LEN) return;
    const { statuses, exact, misplaced } = evaluateGuess(draft, secret);
    const nextHistory = [...history, { guess: draft, statuses, exact, misplaced }];
    setHistory(nextHistory);
    setDraft([]);

    if (exact === CODE_LEN) {
      setFinished('win');
      tapeSynth.playTabSwitch();
      window.setTimeout(onWin, 550);
      return;
    }

    if (nextHistory.length >= MAX_TRIES) {
      setFinished('fail');
      tapeSynth.playCriticalAlarm();
      onFail('ДЕШИФРАТОР: исчерпаны все 8 попыток — ключ заблокирован.');
      return;
    }

    tapeSynth.playClick(exact > 0 ? 780 : 480);
  }, [draft, finished, history, onFail, onWin, secret]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      const key = e.key.toUpperCase();
      if (ALPHABET.includes(key)) {
        e.preventDefault();
        handlePickChar(key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && draft.length === CODE_LEN) {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draft.length, finished, handleBackspace, handlePickChar, handleSubmit]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/30 bg-black/55 px-3.5 py-2.5 font-mono-tech text-xs">
        <div className="flex items-center gap-2 text-emerald-300">
          <KeyRound className="h-4 w-4" />
          <span className="font-bold uppercase">MOD-04 // Крипто-дешифратор ключа</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-300">
            Попытки: <strong className="text-emerald-300">{history.length}/{MAX_TRIES}</strong>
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

      <p className="font-mono-tech text-[11px] text-slate-400">
        Подберите 4 уникальных символа из <strong className="text-white">A, C, E, 3, 7, 9</strong>:
        <span className="ml-1.5 font-bold text-emerald-300">Зелёный</span> — на своём месте,{' '}
        <span className="font-bold text-amber-300">Жёлтый</span> — есть в ключе на другой позиции,{' '}
        <span className="font-bold text-slate-500">Серый</span> — нет в ключе.
      </p>

      <div className="grid gap-4 md:grid-cols-12">
        {/* History Log */}
        <div className="space-y-1.5 rounded border border-slate-800 bg-[#05080b] p-3 md:col-span-7">
          <div className="font-mono-tech mb-2 text-[10px] text-slate-500 uppercase">
            Протокол подбора ({history.length}/{MAX_TRIES})
          </div>
          {Array.from({ length: MAX_TRIES }).map((_, idx) => {
            const row = history[idx];
            const isCurrent = idx === history.length && !finished;
            return (
              <div
                key={idx}
                className={`flex items-center justify-between rounded border px-3 py-1.5 ${
                  isCurrent
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : row
                      ? 'border-slate-800 bg-black/55'
                      : 'border-slate-900 bg-black/25 opacity-60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech w-4 text-[10px] text-slate-500">
                    #{idx + 1}
                  </span>
                  <div className="flex gap-1.5">
                    {Array.from({ length: CODE_LEN }).map((__, ci) => {
                      const val = row ? row.guess[ci] : isCurrent ? draft[ci] : undefined;
                      const st = row ? row.statuses[ci] : null;
                      const cellCls =
                        st === 'exact'
                          ? 'border-emerald-400 bg-emerald-500/30 text-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.25)]'
                          : st === 'misplaced'
                            ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                            : st === 'absent'
                              ? 'border-slate-800 bg-slate-950/90 text-slate-500 line-through'
                              : val
                                ? 'border-slate-500 bg-slate-900 text-white'
                                : 'border-slate-800 bg-black/60 text-slate-700';

                      return (
                        <span
                          key={ci}
                          className={`font-mono-tech flex h-8 w-8 items-center justify-center rounded border text-sm font-bold ${cellCls}`}
                        >
                          {val ?? '·'}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {row ? (
                  <div className="flex items-center gap-1.5 font-mono-tech text-[10px]">
                    <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                      ✓ {row.exact}
                    </span>
                    <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                      ↔ {row.misplaced}
                    </span>
                  </div>
                ) : (
                  <span className="font-mono-tech text-[10px] text-slate-600">
                    {isCurrent ? 'ВВОД...' : 'ОЖИДАНИЕ'}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Input */}
        <div className="space-y-3 md:col-span-5">
          <div className="rounded border border-slate-800 bg-[#05080b] p-3">
            <div className="font-mono-tech mb-2 text-[10px] text-slate-400 uppercase">
              Клавиатура символов (или клавиши ПК)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ALPHABET.map((ch) => {
                const usedInDraft = draft.includes(ch);
                const known = charKnowledge[ch];
                const btnCls = usedInDraft
                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                  : known === 'exact'
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35'
                    : known === 'misplaced'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                      : known === 'absent'
                        ? 'border-slate-800 bg-black/50 text-slate-600 line-through hover:border-slate-700'
                        : 'border-slate-700 bg-[#0c141c] text-white hover:border-emerald-400';

                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={usedInDraft || draft.length >= CODE_LEN || Boolean(finished)}
                    onClick={() => handlePickChar(ch)}
                    className={`font-mono-tech flex h-12 w-full cursor-pointer items-center justify-center rounded border text-base font-bold transition-all disabled:cursor-not-allowed ${btnCls}`}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={handleBackspace}
                disabled={draft.length === 0 || Boolean(finished)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-700 bg-slate-900 py-2 font-mono-tech text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                <Delete className="h-3.5 w-3.5" />
                <span>Стереть</span>
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={draft.length !== CODE_LEN || Boolean(finished)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded bg-emerald-600 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Проверить</span>
              </button>
            </div>
          </div>

          {finished === 'fail' && (
            <div className="rounded border border-red-500/40 bg-red-950/30 p-3 font-mono-tech text-xs text-red-200">
              Истинный ключ был: <strong>{secret.join(' ')}</strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
