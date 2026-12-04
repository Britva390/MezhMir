import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Award,
  RefreshCw,
  Crown,
  Lock,
  CheckCircle2,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementTier,
  computePlayerScore,
} from '../../config/achievementsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  fetchLeaderboard,
  LeaderboardEntry,
} from '../../services/playerAuthService';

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
  initialView = 'achievements',
}: {
  initialView?: 'achievements' | 'leaderboard';
}) {
  const { profile, failCount, effectiveIsAdmin } = usePlayerAuth();
  const [view, setView] = useState<'achievements' | 'leaderboard'>(initialView);
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked' | 'funny'>(
    'all'
  );
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchLeaderboard();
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
      unlockedState: profile.unlockedState,
      hackerFlag: profile.hackerFlag,
      failCount,
    });
  }, [profile, failCount]);

  const rankedLeaderboard = useMemo(() => {
    return rows
      .filter((r) => r.role !== 'admin')
      .map((r) => {
        const score = computePlayerScore({
          unlockedState: r.unlockedState,
          hackerFlag: r.hackerFlag,
          failCount: r.failCount,
        });
        return {
          ...r,
          ...score,
        };
      })
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.totalPasswordsOpened !== a.totalPasswordsOpened) {
          return b.totalPasswordsOpened - a.totalPasswordsOpened;
        }
        return b.unlockedCount - a.unlockedCount;
      });
  }, [rows]);

  const myRank = useMemo(() => {
    if (!profile) return null;
    const idx = rankedLeaderboard.findIndex((r) => r.id === profile.id);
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-[#0a0f14] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 text-amber-300">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              ПРОГРЕСС ОПЕРАТИВНИКА // S.T.A.G.
            </div>
            <h2 className="font-display text-2xl font-bold text-white uppercase">
              Достижения и таблица лидеров
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setView('achievements')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              view === 'achievements'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>
              Достижения ({mySummary.unlockedCount}/{ACHIEVEMENTS.length})
            </span>
          </button>
          <button
            onClick={() => {
              setView('leaderboard');
              void loadLeaderboard();
            }}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              view === 'leaderboard'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-black/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Таблица лидеров</span>
          </button>
        </div>
      </div>

      {/* Personal Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Открыто паролей
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-400">
            {mySummary.totalPasswordsOpened}{' '}
            <span className="text-sm font-normal text-slate-500">/ 45</span>
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Достижений
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-300">
            {mySummary.unlockedCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {ACHIEVEMENTS.length}
            </span>
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Очки рейтинга
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-cyan-300">
            {mySummary.points}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Место в рейтинге
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {myRank ? `#${myRank}` : profile?.role === 'admin' ? 'АДМИН' : '—'}
          </div>
        </div>
      </div>

      {/* ACHIEVEMENTS VIEW */}
      {view === 'achievements' && (
        <div className="space-y-4">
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

      {/* LEADERBOARD VIEW */}
      {view === 'leaderboard' && (
        <div className="space-y-3 rounded-md border border-slate-800 bg-[#0a0f14] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-emerald-300 uppercase">
              <Sparkles className="h-4 w-4" />
              <span>Топ оперативников по расшифрованным паролям и достижениям</span>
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

          {errorMsg && (
            <div className="rounded border border-amber-500/40 bg-amber-950/20 px-3 py-2 font-mono-tech text-xs text-amber-200">
              Для общей таблицы лидеров выполните `supabase/migration_v3_ultimate.sql` в
              Supabase SQL Editor ({errorMsg}).
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Место</th>
                  <th className="py-2 pr-3">Позывной</th>
                  <th className="py-2 pr-3">Паролей</th>
                  <th className="py-2 pr-3">Достижений</th>
                  <th className="py-2">Очки XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rankedLeaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Пока нет данных для таблицы лидеров.
                    </td>
                  </tr>
                ) : (
                  rankedLeaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = profile?.id === entry.id;
                    const medal =
                      rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                    const visibleTags = entry.tags.filter(
                      (t) => effectiveIsAdmin || isMe || t !== 'ВЗЛОМЩИК'
                    );
                    return (
                      <tr
                        key={entry.id}
                        className={
                          isMe ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'
                        }
                      >
                        <td className="py-2.5 pr-3 text-sm font-bold text-white">
                          {medal}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-white">
                              {entry.username}
                            </span>
                            {isMe && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                ВЫ
                              </span>
                            )}
                            {visibleTags.map((t) => (
                              <span
                                key={t}
                                className={`rounded border px-1.5 py-0.5 text-[9px] ${
                                  t === 'ВЗЛОМЩИК'
                                    ? 'border-red-500/60 bg-red-500/20 text-red-300'
                                    : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                                }`}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-emerald-300">
                          {entry.totalPasswordsOpened} / 45
                        </td>
                        <td className="py-2.5 pr-3 text-amber-300">
                          {entry.unlockedCount} / {ACHIEVEMENTS.length}
                        </td>
                        <td className="py-2.5 font-bold text-cyan-300">
                          {entry.points} XP
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
