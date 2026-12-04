import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  History,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Database,
  Lock,
  Unlock,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../config/supabaseConfig';
import { ISLAND_FACTIONS, ISLAND_STASHES } from '../../config/islandFactionsData';
import {
  adminUpdatePlayerUnlocks,
  createEmptyUnlockState,
  fetchAllEventsAdmin,
  fetchAllPlayersAdmin,
  PersistedUnlockState,
  PlayerProfile,
  UnlockEventRecord,
} from '../../services/playerAuthService';

const SECTION_LABELS: {
  key: keyof Omit<
    PersistedUnlockState,
    'factions' | 'factionMembers' | 'unlockedStashes'
  >;
  label: string;
}[] = [
  { key: 'terminal', label: 'Вход в терминал' },
  { key: 'staff', label: 'Досье: Персонал' },
  { key: 'patients', label: 'Досье: Пациенты' },
  { key: 'special', label: 'Досье: Особые (1332)' },
  { key: 'audio', label: 'Аудиозаписи' },
  { key: 'photos', label: 'Фотоархив' },
  { key: 'docs', label: 'Документы' },
  { key: 'island', label: 'Карта и группировки' },
  { key: 'stashes', label: 'Схроны (вкладка)' },
];

const EVENT_LABELS: Record<UnlockEventRecord['eventType'], string> = {
  register: 'Регистрация',
  login: 'Вход в аккаунт',
  unlock_section: 'Открыл раздел',
  unlock_faction: 'Открыл группировку',
  unlock_member: 'Открыл бойца',
  unlock_stash: 'Открыл схрон',
  failed_password: 'Неверный пароль',
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminPanelModule() {
  const [subTab, setSubTab] = useState<'players' | 'events'>('players');
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [events, setEvents] = useState<UnlockEventRecord[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | 'ok' | 'fail' | 'auth'>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const cloudConnected = isSupabaseConfigured();

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [pRes, eRes] = await Promise.all([
        fetchAllPlayersAdmin(),
        fetchAllEventsAdmin(300),
      ]);
      if (pRes.error || eRes.error) {
        setErrorMsg(pRes.error || eRes.error || 'Ошибка загрузки данных');
      }
      setPlayers(pRes.players);
      setEvents(eRes.events);
      if (pRes.players.length > 0) {
        setSelectedPlayerId((prev) =>
          pRes.players.some((p) => p.id === prev) ? prev : pRes.players[0].id
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.username.toLowerCase().includes(q));
  }, [players, search]);

  const activePlayer =
    players.find((p) => p.id === selectedPlayerId) ?? filteredPlayers[0] ?? null;

  const activePlayerEvents = useMemo(() => {
    if (!activePlayer) return [];
    return events.filter((e) => e.userId === activePlayer.id);
  }, [events, activePlayer]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (eventFilter === 'ok' && (!ev.success || ev.eventType === 'login' || ev.eventType === 'register')) {
        return false;
      }
      if (eventFilter === 'fail' && ev.success) return false;
      if (eventFilter === 'auth' && ev.eventType !== 'login' && ev.eventType !== 'register') {
        return false;
      }
      if (!q) return true;
      return (
        ev.username.toLowerCase().includes(q) ||
        ev.targetKey.toLowerCase().includes(q) ||
        ev.enteredPassword.toLowerCase().includes(q)
      );
    });
  }, [events, eventFilter, search]);

  const countUnlockedSummary = (st: PersistedUnlockState) => {
    const sections = SECTION_LABELS.filter((s) => st[s.key]).length;
    const factions = Object.values(st.factions).filter(Boolean).length;
    const members = Object.values(st.factionMembers).filter(Boolean).length;
    const stashes = Object.values(st.unlockedStashes).filter(Boolean).length;
    return { sections, factions, members, stashes };
  };

  const applyPlayerState = async (target: PlayerProfile, nextState: PersistedUnlockState) => {
    setSavingId(target.id);
    const res = await adminUpdatePlayerUnlocks(target.id, nextState);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setPlayers((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, unlockedState: nextState } : p))
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/40 bg-[#0d1116] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] text-amber-400 uppercase">
              АДМИНИСТРАТИВНЫЙ КОНТРОЛЬ // S.T.A.G. INDUSTRIES
            </div>
            <h2 className="font-display text-xl font-bold text-white uppercase sm:text-2xl">
              Панель администратора: игроки и введённые пароли
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono-tech text-[11px] ${
              cloudConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            <span>{cloudConnected ? 'Supabase Cloud' : 'Локальная БД (тест)'}</span>
          </span>

          <button
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-black/50 px-3 py-1.5 font-mono-tech text-xs text-slate-200 hover:border-emerald-500/60 hover:text-emerald-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>
      </div>

      {!cloudConnected && (
        <div className="rounded-md border border-amber-500/40 bg-amber-950/25 p-4 text-xs leading-relaxed text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="space-y-1.5">
              <div className="font-mono-tech font-bold text-amber-300 uppercase">
                Сейчас включён локальный режим (для теста на одном браузере)
              </div>
              <p className="text-amber-100/85">
                Чтобы видеть игроков со всех устройств и сохранять их пароли в облаке: 1) создайте
                бесплатный проект на <strong>supabase.com</strong>, 2) выполните скрипт{' '}
                <code className="rounded bg-black/50 px-1.5 py-0.5 text-amber-200">
                  supabase/schema.sql
                </code>{' '}
                в SQL Editor и выключите «Confirm email», 3) пришлите сюда{' '}
                <strong>Project URL</strong> и <strong>Publishable/Anon Key</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono-tech text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Всего аккаунтов
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">{players.length}</div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Событий в журнале
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-400">
            {events.length}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Успешных паролей
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-300">
            {
              events.filter(
                (e) => e.success && e.eventType !== 'login' && e.eventType !== 'register'
              ).length
            }
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Ошибок пароля
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-red-400">
            {events.filter((e) => !e.success).length}
          </div>
        </div>
      </div>

      {/* Sub-tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setSubTab('players')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'players'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Игроки ({players.length})</span>
          </button>
          <button
            onClick={() => setSubTab('events')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'events'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Журнал паролей ({events.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по нику, разделу, паролю..."
            className="font-mono-tech w-full rounded border border-slate-800 bg-[#0a0f14] py-2 pr-3 pl-9 text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {subTab === 'players' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Players List */}
          <div className="max-h-[650px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
            {filteredPlayers.length === 0 ? (
              <div className="rounded border border-slate-800 bg-[#0a0f14] p-6 text-center font-mono-tech text-xs text-slate-500">
                Игроки не найдены.
              </div>
            ) : (
              filteredPlayers.map((p) => {
                const selected = activePlayer?.id === p.id;
                const sum = countUnlockedSummary(p.unlockedState);
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerId(p.id)}
                    className={`w-full cursor-pointer rounded border p-3.5 text-left transition-all ${
                      selected
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-slate-800 bg-[#0a0f14] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{p.username}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono-tech text-[10px] uppercase ${
                          p.role === 'admin'
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-slate-700 bg-black/50 text-slate-300'
                        }`}
                      >
                        {p.role === 'admin' ? 'АДМИН' : 'ИГРОК'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono-tech text-[10px] text-slate-400">
                      <span>Разделов: {sum.sections}/9</span>
                      <span>Группировок: {sum.factions}/4</span>
                      <span>Бойцов: {sum.members}/12</span>
                      <span>Схронов: {sum.stashes}/20</span>
                    </div>
                    <div className="mt-1.5 font-mono-tech text-[10px] text-slate-500">
                      Последний вход: {formatDateTime(p.lastLoginAt)}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Player Inspector */}
          <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-5 lg:col-span-7">
            {!activePlayer ? (
              <div className="py-12 text-center font-mono-tech text-xs text-slate-500">
                Выберите игрока слева для просмотра открытых паролей и истории.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="font-mono-tech text-[10px] text-emerald-400 uppercase">
                      ПРОФИЛЬ ИГРОКА // {activePlayer.role === 'admin' ? 'АДМИНИСТРАТОР' : 'ПОЛЬЗОВАТЕЛЬ'}
                    </div>
                    <h3 className="font-display mt-1 text-2xl font-bold text-white">
                      {activePlayer.username}
                    </h3>
                    <div className="mt-1 font-mono-tech text-[11px] text-slate-400">
                      Регистрация: {formatDateTime(activePlayer.createdAt)} · Вход:{' '}
                      {formatDateTime(activePlayer.lastLoginAt)}
                    </div>
                  </div>

                  <button
                    onClick={() => applyPlayerState(activePlayer, createEmptyUnlockState())}
                    disabled={savingId === activePlayer.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Сбросить все доступы</span>
                  </button>
                </div>

                {/* Sections Toggles */}
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-semibold text-emerald-400 uppercase">
                    Сохранённые доступы к разделам (клик — выдать/забрать)
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {SECTION_LABELS.map((sec) => {
                      const open = Boolean(activePlayer.unlockedState[sec.key]);
                      return (
                        <button
                          key={sec.key}
                          disabled={savingId === activePlayer.id}
                          onClick={() =>
                            applyPlayerState(activePlayer, {
                              ...activePlayer.unlockedState,
                              [sec.key]: !open,
                            })
                          }
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-2.5 py-2 text-left font-mono-tech text-[11px] transition-colors ${
                            open
                              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-800 bg-black/40 text-slate-500 hover:border-slate-700'
                          }`}
                        >
                          <span className="truncate">{sec.label}</span>
                          {open ? (
                            <Unlock className="h-3 w-3 shrink-0 text-emerald-400" />
                          ) : (
                            <Lock className="h-3 w-3 shrink-0 text-slate-600" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Factions & Members */}
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-semibold text-amber-300 uppercase">
                    Группировки и бойцы
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ISLAND_FACTIONS.map((fac) => {
                      const facOpen = Boolean(activePlayer.unlockedState.factions[fac.id]);
                      const unlockedMemCount = fac.members.filter(
                        (m) => activePlayer.unlockedState.factionMembers[m.id]
                      ).length;
                      return (
                        <div
                          key={fac.id}
                          className="rounded border border-slate-800 bg-black/40 p-2.5 font-mono-tech text-[11px]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-200">{fac.code}</span>
                            <button
                              onClick={() =>
                                applyPlayerState(activePlayer, {
                                  ...activePlayer.unlockedState,
                                  factions: {
                                    ...activePlayer.unlockedState.factions,
                                    [fac.id]: !facOpen,
                                  },
                                })
                              }
                              className={`cursor-pointer rounded px-2 py-0.5 text-[10px] ${
                                facOpen
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {facOpen ? 'ОТКРЫТА' : 'ЗАКРЫТА'}
                            </button>
                          </div>
                          <div className="mt-1 text-[10px] text-slate-400">
                            Бойцов открыто: {unlockedMemCount} / {fac.members.length}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Unlocked Stashes */}
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-semibold text-amber-300 uppercase">
                    Открытые схроны ({Object.values(activePlayer.unlockedState.unlockedStashes).filter(Boolean).length} / 20)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ISLAND_STASHES.map((st) => {
                      const open = Boolean(activePlayer.unlockedState.unlockedStashes[st.id]);
                      return (
                        <button
                          key={st.id}
                          onClick={() =>
                            applyPlayerState(activePlayer, {
                              ...activePlayer.unlockedState,
                              unlockedStashes: {
                                ...activePlayer.unlockedState.unlockedStashes,
                                [st.id]: !open,
                              },
                            })
                          }
                          className={`cursor-pointer rounded border px-2 py-1 font-mono-tech text-[10px] ${
                            open
                              ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                              : 'border-slate-800 bg-black/40 text-slate-600 hover:border-slate-700'
                          }`}
                        >
                          {st.code.replace('СХРОН-', 'S-')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Password History for this Player */}
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-semibold text-slate-300 uppercase">
                    История действий этого игрока ({activePlayerEvents.length})
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto rounded border border-slate-800 bg-black/45 p-3 font-mono-tech text-[11px]">
                    {activePlayerEvents.length === 0 ? (
                      <div className="text-slate-500">Записей пока нет.</div>
                    ) : (
                      activePlayerEvents.slice(0, 50).map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-1.5 last:border-b-0"
                        >
                          <div className="flex items-center gap-2">
                            {ev.success ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-red-400" />
                            )}
                            <span className={ev.success ? 'text-slate-200' : 'text-red-300'}>
                              {EVENT_LABELS[ev.eventType]} · <strong>{ev.targetKey}</strong>
                            </span>
                            {ev.enteredPassword && ev.enteredPassword !== '—' && (
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300">
                                {ev.enteredPassword}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {formatDateTime(ev.createdAt)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Events Audit Log */
        <div className="space-y-3 rounded-md border border-slate-800 bg-[#0a0f14] p-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: 'Все события' },
                { id: 'ok', label: 'Открытые пароли' },
                { id: 'fail', label: 'Неверные пароли' },
                { id: 'auth', label: 'Регистрации и входы' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setEventFilter(f.id)}
                className={`cursor-pointer rounded border px-3 py-1 font-mono-tech text-[11px] ${
                  eventFilter === f.id
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-black/40 text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Время</th>
                  <th className="py-2 pr-3">Игрок</th>
                  <th className="py-2 pr-3">Действие</th>
                  <th className="py-2 pr-3">Цель</th>
                  <th className="py-2 pr-3">Введённый пароль</th>
                  <th className="py-2">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Событий пока нет.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-400">
                        {formatDateTime(ev.createdAt)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-white">{ev.username}</td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {EVENT_LABELS[ev.eventType]}
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-300">{ev.targetKey}</td>
                      <td className="py-2.5 pr-3">
                        {ev.enteredPassword && ev.enteredPassword !== '—' ? (
                          <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-black/60 px-2 py-0.5 text-amber-300">
                            <KeyRound className="h-3 w-3" />
                            <span>{ev.enteredPassword}</span>
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2.5">
                        {ev.success ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>OK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-400">
                            <XCircle className="h-3.5 w-3.5" />
                            <span>ОТКАЗ</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
