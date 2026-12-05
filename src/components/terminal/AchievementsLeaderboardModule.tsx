import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Award,
  RefreshCw,
  Crown,
  Lock,
  CheckCircle2,
  KeyRound,
  Swords,
  ShieldCheck,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementTier,
  computePlayerScore,
} from '../../config/achievementsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  fetchMutantLeaderboard,
  getMyLocalMutantBest,
  isAdminRole,
  isSuperAdminProfile,
  MutantLeaderboardEntry,
} from '../../services/playerAuthService';
import { MutantSurvivalGame } from './MutantSurvivalGame';

const TIER_STYLES: Record<AchievementTier, { label: string; cls: string }> = {
  common: {
    label: 'ОБЫЧНОЕ',
    cls: 'border-slate-600 bg-slate-800/70 text-slate-300',
  },
  rare: {
    label: 'РЕДКОЕ',
    cls: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-300',
  },
  epic: {
    label: 'ЭПИЧЕСКОЕ',
    cls: 'border-purple-500/45 bg-purple-500/15 text-purple-300',
  },
  legendary: {
    label: 'ЛЕГЕНДАРНОЕ',
    cls: 'border-amber-500/60 bg-amber-500/20 text-amber-300',
  },
  funny: {
    label: 'ПРИКОЛ',
    cls: 'border-pink-500/45 bg-pink-500/15 text-pink-300',
  },
};

export function AchievementsLeaderboardModule({
  initialView = 'game',
}: {
  initialView?: 'game' | 'leaderboard' | 'achievements';
}) {
  const { profile, failCount } = usePlayerAuth();
  const [view, setView] = useState<'game' | 'leaderboard' | 'achievements'>(initialView);
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked' | 'funny'>('all');
  const [rows, setRows] = useState<MutantLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [scoreVersion, setScoreVersion] = useState(0);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchMutantLeaderboard();
      if (res.error) setErrorMsg(res.error);
      setRows(res.entries);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const mySummary = useMemo(() => {
    if (!profile) {
      return {
        unlockedCount: 0,
        totalPasswordsOpened: 0,
        points: 0,
        unlockedIds: new Set<string>(),
      };
    }
    return computePlayerScore({
      userId: profile.id,
      unlockedState: profile.unlockedState,
      hackerFlag: profile.hackerFlag,
      failCount,
    });
  }, [profile, failCount, scoreVersion]);

  const rankedLeaderboard = useMemo(() => {
    return [...rows]
      .filter((r) => !isAdminRole(r.role))
      .sort((a, b) => {
        if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
        if (b.bestWave !== a.bestWave) return b.bestWave - a.bestWave;
        return b.bestKills - a.bestKills;
      });
  }, [rows]);

  const myGameEntry = useMemo(() => {
    if (!profile) return null;
    const fromBoard = rows.find((r) => r.userId === profile.id);
    if (fromBoard) return fromBoard;
    return getMyLocalMutantBest(profile.id);
  }, [profile, rows, scoreVersion]);

  const myRank = useMemo(() => {
    if (!profile) return null;
    const idx = rankedLeaderboard.findIndex((r) => r.userId === profile.id);
    return idx === -1 ? null : idx + 1;
  }, [rankedLeaderboard, profile]);

  const visibleAchievements = useMemo(() => {
    return ACHIEVEMENTS.filter((a) => {
      const unlocked = mySummary.unlockedIds.has(a.id);
      if (achFilter === 'unlocked') return unlocked;
      if (achFilter === 'locked') return !unlocked;
      if (achFilter === 'funny') return a.tier === 'funny' || Boolean(a.secret);
      return true;
    });
  }, [achFilter, mySummary.unlockedIds]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/35 bg-[#0a0f14] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
            <Swords className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-emerald-400 uppercase">
              БОЕВОЙ ПОЛИГОН // S.T.A.G. ARENA
            </div>
            <h2 className="font-display text-2xl font-bold text-white uppercase">
              Волны мутантов и рейтинг бойцов
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setView('game')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              view === 'game'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>2D Игра</span>
          </button>

          <button
            onClick={() => {
              setView('leaderboard');
              void loadLeaderboard();
            }}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              view === 'leaderboard'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Рейтинг бойцов ({rankedLeaderboard.length})</span>
          </button>

          <button
            onClick={() => setView('achievements')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              view === 'achievements'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>
              Мои достижения ({mySummary.unlockedCount}/{ACHIEVEMENTS.length})
            </span>
          </button>
        </div>
      </div>

      {/* Personal Game Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Мой рекорд (Счёт)
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-300">
            {myGameEntry?.bestScore ?? 0}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Макс. волна
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-400">
            {myGameEntry?.bestWave ?? 0}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Макс. убийств
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-cyan-300">
            {myGameEntry?.bestKills ?? 0}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Место в рейтинге
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {myRank
              ? `#${myRank}`
              : isSuperAdminProfile(profile)
                ? 'СУПЕРАДМИН'
                : isAdminRole(profile?.role)
                  ? 'АДМИН'
                  : '—'}
          </div>
        </div>
      </div>

      {/* 2D MUTANT SURVIVAL GAME */}
      {view === 'game' && (
        <MutantSurvivalGame
          onScoreSubmitted={() => {
            setScoreVersion((v) => v + 1);
            void loadLeaderboard();
          }}
        />
      )}

      {/* GAME-ONLY LEADERBOARD VIEW */}
      {view === 'leaderboard' && (
        <div className="space-y-3 rounded-md border border-slate-800 bg-[#0a0f14] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-amber-300 uppercase">
              <Trophy className="h-4 w-4" />
              <span>Общий рейтинг по игре «Волны мутантов»</span>
            </div>
            <button
              onClick={() => void loadLeaderboard()}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/50 px-3 py-1 font-mono-tech text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Обновить</span>
            </button>
          </div>

          <div className="flex items-center gap-2 rounded border border-emerald-500/25 bg-emerald-950/15 px-3 py-2 font-mono-tech text-[11px] text-emerald-200/90">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Приватность: в таблице лидеров отображаются только боевые рекорды в 2D-игре. Ваш
              прогресс расшифровки сайта и личные достижения скрыты от других игроков.
            </span>
          </div>

          {errorMsg && (
            <div className="rounded border border-amber-500/40 bg-amber-950/20 px-3 py-2 font-mono-tech text-xs text-amber-200">
              Для общей онлайн-таблицы лидеров выполните `supabase/migration_v7_mutant_arena.sql`
              в Supabase SQL Editor ({errorMsg}). Пока показаны локальные рекорды.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Место</th>
                  <th className="py-2 pr-3">Боец</th>
                  <th className="py-2 pr-3">Рекорд (Очки)</th>
                  <th className="py-2 pr-3">Макс. волна</th>
                  <th className="py-2 pr-3">Убито</th>
                  <th className="py-2 pr-3">Уровень</th>
                  <th className="py-2">Игр</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rankedLeaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Пока никто не установил рекорд в 2D-игре. Станьте первым!
                    </td>
                  </tr>
                ) : (
                  rankedLeaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = profile?.id === entry.userId;
                    const medal =
                      rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                    return (
                      <tr
                        key={entry.userId}
                        className={isMe ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}
                      >
                        <td className="py-2.5 pr-3 text-sm font-bold text-white">{medal}</td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white">{entry.username}</span>
                            {isMe && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                ВЫ
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-amber-300">
                          {entry.bestScore}
                        </td>
                        <td className="py-2.5 pr-3 text-emerald-300">
                          Волна {entry.bestWave}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-200">{entry.bestKills}</td>
                        <td className="py-2.5 pr-3 text-cyan-300">Ур. {entry.bestLevel}</td>
                        <td className="py-2.5 text-slate-400">{entry.gamesPlayed}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRIVATE PERSONAL ACHIEVEMENTS VIEW */}
      {view === 'achievements' && (
        <div className="space-y-4">
          <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5 font-mono-tech text-[11px] text-slate-400">
            Личный архив достижений ({mySummary.unlockedCount}/{ACHIEVEMENTS.length}). Эти данные
            видите <strong className="text-slate-200">только вы</strong>.
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `Все (${ACHIEVEMENTS.length})` },
                { id: 'unlocked', label: `Открытые (${mySummary.unlockedCount})` },
                {
                  id: 'locked',
                  label: `Закрытые (${ACHIEVEMENTS.length - mySummary.unlockedCount})`,
                },
                { id: 'funny', label: 'Приколы и секреты' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setAchFilter(f.id)}
                className={`cursor-pointer rounded border px-3 py-1.5 font-mono-tech text-[11px] uppercase ${
                  achFilter === f.id
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAchievements.map((ach) => {
              const unlocked = mySummary.unlockedIds.has(ach.id);
              const tier = TIER_STYLES[ach.tier];
              const isHiddenSecret = ach.secret && !unlocked;

              return (
                <div
                  key={ach.id}
                  className={`flex flex-col justify-between rounded-md border p-4 transition-all ${
                    unlocked
                      ? 'border-emerald-500/45 bg-emerald-950/15 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
                      : 'border-slate-800 bg-[#0a0f14] opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded border text-xl ${
                            unlocked
                              ? 'border-emerald-500/40 bg-emerald-500/10'
                              : 'border-slate-800 bg-black/60 grayscale'
                          }`}
                        >
                          {isHiddenSecret ? '❓' : ach.icon}
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-white">
                            {isHiddenSecret ? 'Секретное достижение' : ach.title}
                          </h3>
                          <span
                            className={`mt-0.5 inline-block rounded border px-1.5 py-0.5 font-mono-tech text-[9px] font-bold uppercase ${tier.cls}`}
                          >
                            {tier.label} · +{ach.points} XP
                          </span>
                        </div>
                      </div>

                      {unlocked ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Lock className="h-4 w-4 shrink-0 text-slate-600" />
                      )}
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-slate-300">
                      {isHiddenSecret
                        ? 'Условие скрыто. Попробуйте покопаться в секретах терминала...'
                        : ach.description}
                    </p>
                  </div>

                  {ach.codeHint && (
                    <div className="mt-3 flex items-center gap-1.5 border-t border-slate-800/80 pt-2 font-mono-tech text-[10px] text-slate-400">
                      <KeyRound className="h-3 w-3 text-amber-400" />
                      <span>Источник: {ach.codeHint}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
