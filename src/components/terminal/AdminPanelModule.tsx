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
  Ban,
  Cpu,
  Globe,
  Trash2,
  FileWarning,
  Download,
  Megaphone,
  Wrench,
  UserCog,
  Save,
  Sparkles,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../config/supabaseConfig';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { ISLAND_FACTIONS, ISLAND_STASHES } from '../../config/islandFactionsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  adminBanDevice,
  adminBanIp,
  adminClearEvents,
  adminSetAccountBan,
  adminSetPlayerRole,
  adminUnbanDevice,
  adminUnbanIp,
  adminUpdatePlayerUnlocks,
  adminUpdatePlayerWarnings,
  adminUpdateSiteSettings,
  adminUpsertVaultPassword,
  adminWipeAllUnlocks,
  AnnouncementLevel,
  BannedDeviceEntry,
  BannedIpEntry,
  checkServerSecurityStatus,
  createEmptyUnlockState,
  createFullUnlockState,
  DEFAULT_SITE_SETTINGS,
  fetchAllEventsAdmin,
  fetchAllPlayersAdmin,
  fetchBansAdmin,
  fetchSiteSettings,
  fetchVaultPasswordsAdmin,
  PersistedUnlockState,
  PlayerProfile,
  PlayerWarning,
  ServerSecurityStatus,
  SiteSettings,
  UnlockEventRecord,
  VaultPasswordRow,
  WarningSeverity,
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
  moderation: 'Модерация',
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
  const {
    profile: currentAdmin,
    recordAttempt,
    refreshSiteSettings,
    refreshProfile,
  } = usePlayerAuth();
  const [subTab, setSubTab] = useState<
    'players' | 'events' | 'bans' | 'passwords' | 'site' | 'security'
  >('players');
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [events, setEvents] = useState<UnlockEventRecord[]>([]);
  const [bannedIps, setBannedIps] = useState<BannedIpEntry[]>([]);
  const [bannedDevices, setBannedDevices] = useState<BannedDeviceEntry[]>([]);
  const [vaultRows, setVaultRows] = useState<VaultPasswordRow[]>([]);
  const [vaultError, setVaultError] = useState('');
  const [vaultEdits, setVaultEdits] = useState<Record<string, string>>({});
  const [vaultSearch, setVaultSearch] = useState('');
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [securityStatus, setSecurityStatus] = useState<ServerSecurityStatus>({
    serverVault: false,
    passwordCount: 0,
  });

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | 'ok' | 'fail' | 'auth'>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  // Warning form
  const [warnSeverity, setWarnSeverity] = useState<WarningSeverity>('reprimand');
  const [warnReason, setWarnReason] = useState('');

  // Ban form
  const [banReasonInput, setBanReasonInput] = useState('');
  const [manualIpInput, setManualIpInput] = useState('');
  const [manualIpReason, setManualIpReason] = useState('');

  const cloudConnected = isSupabaseConfigured();

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [pRes, eRes, bRes, secRes, vRes, sRes] = await Promise.all([
        fetchAllPlayersAdmin(),
        fetchAllEventsAdmin(300),
        fetchBansAdmin(),
        checkServerSecurityStatus(),
        fetchVaultPasswordsAdmin(),
        fetchSiteSettings(),
      ]);
      if (pRes.error || eRes.error) {
        setErrorMsg(pRes.error || eRes.error || 'Ошибка загрузки данных');
      }
      setPlayers(pRes.players);
      setEvents(eRes.events);
      setBannedIps(bRes.ips);
      setBannedDevices(bRes.devices);
      setSecurityStatus(secRes);
      setVaultRows(vRes.rows);
      setVaultError(vRes.error ?? '');
      const draftMap: Record<string, string> = {};
      for (const r of vRes.rows) {
        draftMap[`${r.scope}:${r.targetId}`] = r.passwords.join(', ');
      }
      setVaultEdits(draftMap);
      setSiteDraft(sRes);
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
    return players.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        (p.lastIp ?? '').toLowerCase().includes(q) ||
        (p.lastDeviceId ?? '').toLowerCase().includes(q)
    );
  }, [players, search]);

  const activePlayer =
    players.find((p) => p.id === selectedPlayerId) ?? filteredPlayers[0] ?? null;

  const activePlayerEvents = useMemo(() => {
    if (!activePlayer) return [];
    return events.filter((e) => e.userId === activePlayer.id);
  }, [events, activePlayer]);

  const linkedAlts = useMemo(() => {
    if (!activePlayer) return [];
    return players.filter((p) => {
      if (p.id === activePlayer.id) return false;
      const sameIp =
        Boolean(activePlayer.lastIp) && p.lastIp === activePlayer.lastIp;
      const sameDevice =
        Boolean(activePlayer.lastDeviceId) &&
        p.lastDeviceId === activePlayer.lastDeviceId;
      return sameIp || sameDevice;
    });
  }, [players, activePlayer]);

  const downloadCsv = (filename: string, headers: string[], rows: string[][]) => {
    const escapeCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [headers, ...rows]
      .map((line) => line.map((c) => escapeCell(c)).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFullTripleBan = async (target: PlayerProfile) => {
    setSavingId(target.id);
    setErrorMsg('');
    const reason =
      banReasonInput.trim() || `Полная блокировка (Аккаунт + IP + Устройство): ${target.username}`;
    await adminSetAccountBan(target.id, true, reason);
    if (target.lastIp) {
      await adminBanIp(target.lastIp, reason, currentAdmin?.username ?? 'Админ');
    }
    if (target.lastDeviceId) {
      await adminBanDevice(target.lastDeviceId, reason, currentAdmin?.username ?? 'Админ');
    }
    setSavingId(null);
    recordAttempt({
      eventType: 'moderation',
      targetKey: `ТРОЙНОЙ БАН -> ${target.username}`,
      enteredPassword: reason,
      success: true,
    });
    setStatusMsg(`Выдана полная блокировка для ${target.username} (Акк + IP + Устройство).`);
    void loadData();
  };

  const handleToggleRole = async (target: PlayerProfile) => {
    const nextRole = target.role === 'admin' ? 'player' : 'admin';
    if (
      !window.confirm(
        nextRole === 'admin'
          ? `Выдать права АДМИНИСТРАТОРА игроку ${target.username}?`
          : `Снять права администратора с ${target.username}?`
      )
    ) {
      return;
    }
    setSavingId(target.id);
    const res = await adminSetPlayerRole(target.id, nextRole);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка смены роли (проверьте migration_admin_tools.sql): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `РОЛЬ ${nextRole.toUpperCase()} -> ${target.username}`,
      enteredPassword: '—',
      success: true,
    });
    setPlayers((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, role: nextRole } : p))
    );
    setStatusMsg(
      `Роль игрока ${target.username} изменена на ${nextRole === 'admin' ? 'АДМИНИСТРАТОР' : 'ИГРОК'}.`
    );
  };

  const handleSaveVaultRow = async (row: VaultPasswordRow) => {
    const key = `${row.scope}:${row.targetId}`;
    const raw = vaultEdits[key] ?? '';
    const list = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSavingId(key);
    const res = await adminUpsertVaultPassword(row.scope, row.targetId, list);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setVaultRows((prev) =>
      prev.map((r) =>
        r.scope === row.scope && r.targetId === row.targetId
          ? { ...r, passwords: list }
          : r
      )
    );
    setStatusMsg(`Пароль для ${row.scope}:${row.targetId} обновлён (${list.join(', ')}).`);
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingId('site-settings');
    setErrorMsg('');
    const res = await adminUpdateSiteSettings(
      siteDraft,
      currentAdmin?.username ?? 'Админ'
    );
    setSavingId(null);
    if (res.error) {
      setErrorMsg(
        `Не удалось сохранить настройки (выполните supabase/migration_admin_tools.sql): ${res.error}`
      );
      return;
    }
    await refreshSiteSettings();
    setStatusMsg('Настройки сайта (техработы и объявление) сохранены и применены.');
  };

  const handleGlobalWipe = async (mode: 'stashes' | 'all') => {
    const msg =
      mode === 'stashes'
        ? 'Закрыть ВСЕ открытые схроны у ВСЕХ обычных игроков? Действие необратимо.'
        : 'СБРОСИТЬ ВЕСЬ ПРОГРЕСС (все разделы, группировки и схроны) у ВСЕХ обычных игроков?';
    if (!window.confirm(msg)) return;
    setSavingId(`wipe-${mode}`);
    const res = await adminWipeAllUnlocks(mode);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка вайпа (проверьте migration_admin_tools.sql): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `ВАЙП (${mode.toUpperCase()})`,
      enteredPassword: `Затронуто: ${res.affected ?? 0}`,
      success: true,
    });
    setStatusMsg(
      mode === 'stashes'
        ? `Схроны сброшены у ${res.affected ?? 0} игроков.`
        : `Полный вайп выполнен для ${res.affected ?? 0} игроков.`
    );
    void loadData();
    void refreshProfile();
  };

  const handleClearEvents = async (daysOlder: number) => {
    const msg =
      daysOlder <= 0
        ? 'Очистить ВЕСЬ журнал паролей полностью?'
        : `Удалить записи журнала старше ${daysOlder} дней?`;
    if (!window.confirm(msg)) return;
    setSavingId('clear-events');
    const res = await adminClearEvents(daysOlder);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка очистки журнала: ${res.error}`);
      return;
    }
    setStatusMsg(`Удалено записей журнала: ${res.deleted ?? 0}.`);
    void loadData();
  };

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (
        eventFilter === 'ok' &&
        (!ev.success ||
          ev.eventType === 'login' ||
          ev.eventType === 'register' ||
          ev.eventType === 'moderation')
      ) {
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

  const handleIssueWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlayer || !warnReason.trim()) return;
    setSavingId(activePlayer.id);
    setErrorMsg('');
    const newWarn: PlayerWarning = {
      id: `warn-${Date.now()}`,
      severity: warnSeverity,
      reason: warnReason.trim(),
      issuedBy: currentAdmin?.username ?? 'Админ',
      createdAt: new Date().toISOString(),
    };
    const nextWarnings = [newWarn, ...activePlayer.warnings];
    const res = await adminUpdatePlayerWarnings(activePlayer.id, nextWarnings);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Не удалось выдать выговор (проверьте миграцию SQL): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `ВЫГОВОР -> ${activePlayer.username}`,
      enteredPassword: newWarn.reason,
      success: true,
    });
    setPlayers((prev) =>
      prev.map((p) => (p.id === activePlayer.id ? { ...p, warnings: nextWarnings } : p))
    );
    setWarnReason('');
    setStatusMsg(`Выговор выдан игроку ${activePlayer.username}.`);
  };

  const handleRemoveWarning = async (target: PlayerProfile, warnId: string) => {
    setSavingId(target.id);
    const nextWarnings = target.warnings.filter((w) => w.id !== warnId);
    const res = await adminUpdatePlayerWarnings(target.id, nextWarnings);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setPlayers((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, warnings: nextWarnings } : p))
    );
    setStatusMsg(`Выговор снят у игрока ${target.username}.`);
  };

  const handleToggleAccountBan = async (target: PlayerProfile) => {
    setSavingId(target.id);
    setErrorMsg('');
    const nextBan = !target.isBanned;
    const reason = nextBan
      ? banReasonInput.trim() || 'Нарушение правил терминала S.T.A.G.'
      : null;
    const res = await adminSetAccountBan(target.id, nextBan, reason);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка бана аккаунта (проверьте migration_moderation.sql): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `${nextBan ? 'БАН АКК' : 'РАЗБАН АКК'} -> ${target.username}`,
      enteredPassword: reason ?? '—',
      success: true,
    });
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === target.id ? { ...p, isBanned: nextBan, banReason: reason } : p
      )
    );
    setStatusMsg(
      nextBan
        ? `Аккаунт ${target.username} заблокирован.`
        : `Аккаунт ${target.username} разблокирован.`
    );
  };

  const handleBanPlayerIp = async (target: PlayerProfile) => {
    if (!target.lastIp) {
      setErrorMsg('У этого игрока ещё не зафиксирован IP-адрес.');
      return;
    }
    setSavingId(target.id);
    setErrorMsg('');
    const reason =
      banReasonInput.trim() || `Бан IP игрока ${target.username}`;
    const res = await adminBanIp(
      target.lastIp,
      reason,
      currentAdmin?.username ?? 'Админ'
    );
    setSavingId(null);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `БАН IP -> ${target.lastIp} (${target.username})`,
      enteredPassword: reason,
      success: true,
    });
    setStatusMsg(`IP ${target.lastIp} заблокирован.`);
    void loadData();
  };

  const handleBanPlayerDevice = async (target: PlayerProfile) => {
    if (!target.lastDeviceId) {
      setErrorMsg('У этого игрока ещё не зафиксирован отпечаток устройства.');
      return;
    }
    setSavingId(target.id);
    setErrorMsg('');
    const reason =
      banReasonInput.trim() || `Бан устройства игрока ${target.username}`;
    const res = await adminBanDevice(
      target.lastDeviceId,
      reason,
      currentAdmin?.username ?? 'Админ'
    );
    setSavingId(null);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `БАН УСТР -> ${target.lastDeviceId} (${target.username})`,
      enteredPassword: reason,
      success: true,
    });
    setStatusMsg(`Устройство ${target.lastDeviceId} заблокировано.`);
    void loadData();
  };

  const handleManualBanIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualIpInput.trim()) return;
    const res = await adminBanIp(
      manualIpInput.trim(),
      manualIpReason.trim() || 'Ручная блокировка IP администратором.',
      currentAdmin?.username ?? 'Админ'
    );
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setManualIpInput('');
    setManualIpReason('');
    setStatusMsg('IP-адрес добавлен в чёрный список.');
    void loadData();
  };

  const isIpBanned = (ip: string | null) =>
    Boolean(ip && bannedIps.some((b) => b.ip === ip));
  const isDeviceBanned = (dev: string | null) =>
    Boolean(dev && bannedDevices.some((b) => b.deviceId === dev));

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
              Панель администратора: игроки, пароли, выговоры и баны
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

      {errorMsg && (
        <div className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono-tech text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center justify-between rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 font-mono-tech text-xs text-emerald-200">
          <span>{statusMsg}</span>
          <button
            onClick={() => setStatusMsg('')}
            className="cursor-pointer text-[10px] text-emerald-400 underline"
          >
            скрыть
          </button>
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
            Выговоров активно
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-300">
            {players.reduce((acc, p) => acc + p.warnings.length, 0)}
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5">
          <div className="font-mono-tech text-[10px] text-slate-400 uppercase">
            Баны (Акк / IP / Устр)
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-red-400">
            {players.filter((p) => p.isBanned).length} / {bannedIps.length} /{' '}
            {bannedDevices.length}
          </div>
        </div>
      </div>

      {/* Sub-tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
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
          <button
            onClick={() => setSubTab('bans')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'bans'
                ? 'border-red-500/60 bg-red-500/15 text-red-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Ban className="h-3.5 w-3.5" />
            <span>Баны ({bannedIps.length + bannedDevices.length})</span>
          </button>
          <button
            onClick={() => setSubTab('passwords')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'passwords'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Пароли ({vaultRows.length})</span>
          </button>
          <button
            onClick={() => setSubTab('site')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'site'
                ? 'border-purple-500/60 bg-purple-500/15 text-purple-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            <span>Управление сайтом</span>
          </button>
          <button
            onClick={() => setSubTab('security')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'security'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Безопасность</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по нику, IP, устройству, паролю..."
            className="font-mono-tech w-full rounded border border-slate-800 bg-[#0a0f14] py-2 pr-3 pl-9 text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {subTab === 'players' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Players List */}
          <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1 lg:col-span-5 lg:max-h-[760px]">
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{p.username}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.warnings.length > 0 && (
                          <span className="rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] text-amber-300">
                            ВЫГ: {p.warnings.length}
                          </span>
                        )}
                        {p.isBanned && (
                          <span className="rounded border border-red-500/60 bg-red-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-red-300">
                            БАН
                          </span>
                        )}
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
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono-tech text-[10px] text-slate-400">
                      <span>Разделов: {sum.sections}/9</span>
                      <span>Группировок: {sum.factions}/4</span>
                      <span>Бойцов: {sum.members}/12</span>
                      <span>Схронов: {sum.stashes}/20</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-2 font-mono-tech text-[10px] text-slate-500">
                      <span>IP: {p.lastIp ?? '—'}</span>
                      <span>{formatDateTime(p.lastLoginAt)}</span>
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
                Выберите игрока слева.
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="font-mono-tech text-[10px] text-emerald-400 uppercase">
                      ПРОФИЛЬ //{' '}
                      {activePlayer.role === 'admin' ? 'АДМИНИСТРАТОР' : 'ПОЛЬЗОВАТЕЛЬ'}
                    </div>
                    <h3 className="font-display mt-1 text-2xl font-bold text-white">
                      {activePlayer.username}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono-tech text-[11px] text-slate-400">
                      <span>Рег: {formatDateTime(activePlayer.createdAt)}</span>
                      <span>Вход: {formatDateTime(activePlayer.lastLoginAt)}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 font-mono-tech text-[11px]">
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Globe className="h-3 w-3 text-emerald-400" />
                        <span>IP: {activePlayer.lastIp ?? 'не определён'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Cpu className="h-3 w-3 text-emerald-400" />
                        <span>Устр: {activePlayer.lastDeviceId ?? 'не определён'}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        applyPlayerState(
                          activePlayer,
                          createFullUnlockState(
                            ISLAND_FACTIONS.map((f) => f.id),
                            ISLAND_FACTIONS.flatMap((f) => f.members.map((m) => m.id)),
                            ISLAND_STASHES.map((s) => s.id)
                          )
                        )
                      }
                      disabled={savingId === activePlayer.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Открыть всё</span>
                    </button>

                    {activePlayer.id !== currentAdmin?.id && (
                      <button
                        onClick={() => void handleToggleRole(activePlayer)}
                        disabled={savingId === activePlayer.id}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        <span>
                          {activePlayer.role === 'admin' ? 'Снять Админа' : 'Сделать Админом'}
                        </span>
                      </button>
                    )}

                    <button
                      onClick={() => applyPlayerState(activePlayer, createEmptyUnlockState())}
                      disabled={savingId === activePlayer.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Сбросить пароли</span>
                    </button>
                  </div>
                </div>

                {/* LINKED ALTS / MULTIS */}
                {linkedAlts.length > 0 && (
                  <div className="rounded border border-cyan-500/35 bg-cyan-950/15 p-3.5">
                    <div className="font-mono-tech mb-2 text-[11px] font-bold text-cyan-300 uppercase">
                      Обнаружены совпадения по IP или устройству (возможные твинки: {linkedAlts.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {linkedAlts.map((alt) => {
                        const sameIp =
                          Boolean(activePlayer.lastIp) && alt.lastIp === activePlayer.lastIp;
                        const sameDev =
                          Boolean(activePlayer.lastDeviceId) &&
                          alt.lastDeviceId === activePlayer.lastDeviceId;
                        return (
                          <button
                            key={alt.id}
                            type="button"
                            onClick={() => setSelectedPlayerId(alt.id)}
                            className="cursor-pointer rounded border border-cyan-500/40 bg-black/50 px-2.5 py-1 font-mono-tech text-[11px] text-cyan-200 hover:border-cyan-400"
                          >
                            <strong>{alt.username}</strong>{' '}
                            <span className="text-[10px] text-slate-400">
                              ({[sameIp ? 'IP' : '', sameDev ? 'Устр' : ''].filter(Boolean).join(' + ')})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* WARNINGS / REPRIMANDS SECTION */}
                <div className="rounded border border-amber-500/35 bg-amber-950/15 p-4">
                  <div className="font-mono-tech mb-2.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase">
                    <FileWarning className="h-3.5 w-3.5" />
                    <span>Выговоры и дисциплинарные замечания ({activePlayer.warnings.length})</span>
                  </div>

                  <form onSubmit={handleIssueWarning} className="space-y-2.5">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        value={warnSeverity}
                        onChange={(e) => setWarnSeverity(e.target.value as WarningSeverity)}
                        className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="notice">Замечание</option>
                        <option value="reprimand">Выговор</option>
                        <option value="severe">Строгий выговор</option>
                      </select>
                      <input
                        type="text"
                        value={warnReason}
                        onChange={(e) => setWarnReason(e.target.value)}
                        placeholder="Причина выговора (увидит игрок при входе)..."
                        className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!warnReason.trim() || savingId === activePlayer.id}
                        className="font-mono-tech cursor-pointer rounded bg-amber-600 px-4 py-2 text-xs font-bold text-slate-950 uppercase hover:bg-amber-500 disabled:opacity-50"
                      >
                        Выдать выговор
                      </button>
                    </div>
                  </form>

                  {activePlayer.warnings.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {activePlayer.warnings.map((w) => (
                        <div
                          key={w.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-500/25 bg-black/50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span
                              className={`mr-2 rounded border px-1.5 py-0.5 font-mono-tech text-[10px] uppercase ${
                                w.severity === 'severe'
                                  ? 'border-red-500/50 bg-red-500/20 text-red-300'
                                  : w.severity === 'reprimand'
                                    ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                                    : 'border-slate-600 bg-slate-800 text-slate-200'
                              }`}
                            >
                              {w.severity === 'severe'
                                ? 'Строгий выговор'
                                : w.severity === 'reprimand'
                                  ? 'Выговор'
                                  : 'Замечание'}
                            </span>
                            <span className="text-slate-200">{w.reason}</span>
                            <span className="ml-2 font-mono-tech text-[10px] text-slate-500">
                              ({formatDateTime(w.createdAt)})
                            </span>
                          </div>
                          <button
                            onClick={() => void handleRemoveWarning(activePlayer, w.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-700 px-2 py-0.5 font-mono-tech text-[10px] text-slate-300 hover:border-red-500/50 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Снять</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* BANS SECTION */}
                {activePlayer.role !== 'admin' && (
                  <div className="rounded border border-red-500/35 bg-red-950/15 p-4">
                    <div className="font-mono-tech mb-2.5 flex items-center gap-1.5 text-[11px] font-bold text-red-300 uppercase">
                      <Ban className="h-3.5 w-3.5" />
                      <span>Блокировки (Аккаунт / IP / Устройство)</span>
                    </div>

                    <input
                      type="text"
                      value={banReasonInput}
                      onChange={(e) => setBanReasonInput(e.target.value)}
                      placeholder="Причина бана (покажется игроку на экране блокировки)..."
                      className="font-mono-tech mb-3 w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-red-400 focus:outline-none"
                    />

                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={savingId === activePlayer.id}
                        onClick={() => void handleToggleAccountBan(activePlayer)}
                        className={`cursor-pointer rounded border px-3 py-2 font-mono-tech text-[11px] font-bold uppercase ${
                          activePlayer.isBanned
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                            : 'border-red-500/50 bg-red-600/25 text-red-200 hover:bg-red-600/40'
                        }`}
                      >
                        {activePlayer.isBanned ? 'Разбанить аккаунт' : 'Бан аккаунта'}
                      </button>

                      <button
                        type="button"
                        disabled={!activePlayer.lastIp || savingId === activePlayer.id}
                        onClick={() => void handleBanPlayerIp(activePlayer)}
                        className="cursor-pointer rounded border border-red-500/50 bg-red-600/25 px-3 py-2 font-mono-tech text-[11px] font-bold text-red-200 uppercase hover:bg-red-600/40 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isIpBanned(activePlayer.lastIp) ? 'IP уже в бане' : 'Бан по IP'}
                      </button>

                      <button
                        type="button"
                        disabled={!activePlayer.lastDeviceId || savingId === activePlayer.id}
                        onClick={() => void handleBanPlayerDevice(activePlayer)}
                        className="cursor-pointer rounded border border-red-500/50 bg-red-600/25 px-3 py-2 font-mono-tech text-[11px] font-bold text-red-200 uppercase hover:bg-red-600/40 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isDeviceBanned(activePlayer.lastDeviceId)
                          ? 'Устр. уже в бане'
                          : 'Бан устройства'}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={savingId === activePlayer.id}
                      onClick={() => void handleFullTripleBan(activePlayer)}
                      className="mt-2 w-full cursor-pointer rounded border border-red-500/60 bg-red-600/35 px-3 py-2 font-mono-tech text-[11px] font-bold text-white uppercase hover:bg-red-600/55 disabled:opacity-50"
                    >
                      Забанить всё сразу (Аккаунт + IP + Отпечаток ПК)
                    </button>
                    <p className="mt-2 font-mono-tech text-[10px] text-slate-400">
                      Бан устройства блокирует браузер по цифровому отпечатку (даже при попытке
                      регать твинк-аккаунт в этом браузере). Бан по IP блокирует вход с этого
                      IP-адреса.
                    </p>
                  </div>
                )}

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
                    Открытые схроны (
                    {Object.values(activePlayer.unlockedState.unlockedStashes).filter(Boolean).length}{' '}
                    / 20)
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

                {/* Recent Password History */}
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
      )}

      {subTab === 'events' && (
        <div className="space-y-3 rounded-md border border-slate-800 bg-[#0a0f14] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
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

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `stag-events-${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Время', 'Игрок', 'Действие', 'Цель', 'Пароль/Инфо', 'Статус'],
                    filteredEvents.map((ev) => [
                      formatDateTime(ev.createdAt),
                      ev.username,
                      EVENT_LABELS[ev.eventType],
                      ev.targetKey,
                      ev.enteredPassword,
                      ev.success ? 'OK' : 'ОТКАЗ',
                    ])
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-mono-tech text-[11px] text-emerald-300 hover:bg-emerald-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Экспорт CSV</span>
              </button>
              <button
                type="button"
                disabled={savingId === 'clear-events'}
                onClick={() => void handleClearEvents(7)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1 font-mono-tech text-[11px] text-amber-300 hover:bg-amber-500/20"
              >
                <Trash2 className="h-3 w-3" />
                <span>Старше 7 дн.</span>
              </button>
              <button
                type="button"
                disabled={savingId === 'clear-events'}
                onClick={() => void handleClearEvents(0)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-3 py-1 font-mono-tech text-[11px] text-red-300 hover:bg-red-500/20"
              >
                <Trash2 className="h-3 w-3" />
                <span>Очистить всё</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-tech text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Время</th>
                  <th className="py-2 pr-3">Игрок</th>
                  <th className="py-2 pr-3">Действие</th>
                  <th className="py-2 pr-3">Цель</th>
                  <th className="py-2 pr-3">Введённый пароль / инфо</th>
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

      {subTab === 'bans' && (
        <div className="space-y-5">
          {/* Manual IP Ban Form */}
          <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
            <div className="font-mono-tech mb-2.5 text-xs font-bold text-red-300 uppercase">
              Заблокировать IP-адрес вручную
            </div>
            <form onSubmit={handleManualBanIp} className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={manualIpInput}
                onChange={(e) => setManualIpInput(e.target.value)}
                placeholder="IP-адрес (например 192.168.1.1)..."
                className="font-mono-tech rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-red-400 focus:outline-none sm:w-56"
              />
              <input
                type="text"
                value={manualIpReason}
                onChange={(e) => setManualIpReason(e.target.value)}
                placeholder="Причина блокировки..."
                className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-red-400 focus:outline-none"
              />
              <button
                type="submit"
                className="font-mono-tech cursor-pointer rounded bg-red-600 px-4 py-2 text-xs font-bold text-white uppercase hover:bg-red-500"
              >
                Забанить IP
              </button>
            </form>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Banned IPs */}
            <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
              <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-bold text-red-300 uppercase">
                <Globe className="h-4 w-4" />
                <span>Забаненные IP ({bannedIps.length})</span>
              </div>
              {bannedIps.length === 0 ? (
                <div className="py-6 text-center font-mono-tech text-xs text-slate-500">
                  Список пуст.
                </div>
              ) : (
                <div className="space-y-2">
                  {bannedIps.map((b) => (
                    <div
                      key={b.ip}
                      className="flex items-center justify-between gap-2 rounded border border-red-500/30 bg-black/45 p-3 font-mono-tech text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{b.ip}</div>
                        <div className="text-[11px] text-red-200/80">{b.reason}</div>
                        <div className="text-[10px] text-slate-500">
                          {b.bannedBy} · {formatDateTime(b.createdAt)}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          void adminUnbanIp(b.ip).then(() => {
                            setStatusMsg(`IP ${b.ip} разбанен.`);
                            void loadData();
                          })
                        }
                        className="cursor-pointer rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                      >
                        Разбанить
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Banned Devices */}
            <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
              <div className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-bold text-red-300 uppercase">
                <Cpu className="h-4 w-4" />
                <span>Забаненные устройства ({bannedDevices.length})</span>
              </div>
              {bannedDevices.length === 0 ? (
                <div className="py-6 text-center font-mono-tech text-xs text-slate-500">
                  Список пуст.
                </div>
              ) : (
                <div className="space-y-2">
                  {bannedDevices.map((b) => (
                    <div
                      key={b.deviceId}
                      className="flex items-center justify-between gap-2 rounded border border-red-500/30 bg-black/45 p-3 font-mono-tech text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{b.deviceId}</div>
                        <div className="text-[11px] text-red-200/80">{b.reason}</div>
                        <div className="text-[10px] text-slate-500">
                          {b.bannedBy} · {formatDateTime(b.createdAt)}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          void adminUnbanDevice(b.deviceId).then(() => {
                            setStatusMsg(`Устройство ${b.deviceId} разбанено.`);
                            void loadData();
                          })
                        }
                        className="cursor-pointer rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                      >
                        Разбанить
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-[#0a0f14] p-3.5 text-xs text-slate-400">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Примечание: веб-браузеры по стандартам безопасности не отдают серийный номер
                железа (HWID материнской платы/CPU), поэтому для веб-сайта используется
                цифровой отпечаток устройства/браузера (<code className="text-slate-200">DEV-...</code>)
                и публичный IP-адрес.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SECURITY TAB */}
      {subTab === 'security' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div
              className={`rounded border p-4 ${
                securityStatus.serverVault
                  ? 'border-emerald-500/40 bg-emerald-950/15'
                  : 'border-amber-500/40 bg-amber-950/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tech text-xs font-bold text-white uppercase">
                  Серверный сейф паролей и защита БД
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                    securityStatus.serverVault
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {securityStatus.serverVault ? 'АКТИВНО' : 'НУЖНА МИГРАЦИЯ SQL'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {securityStatus.serverVault
                  ? `Функция verify_and_unlock() активна на Supabase (ключей в закрытой таблице vault_passwords: ${securityStatus.passwordCount}). Прямое изменение unlocked_state из DevTools заблокировано триггером.`
                  : 'Чтобы включить серверную проверку паролей и запретить подмену открытых вкладок через консоль браузера (F12), выполните файл supabase/migration_security.sql в Supabase SQL Editor.'}
              </p>
            </div>

            <div className="rounded border border-emerald-500/40 bg-emerald-950/15 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tech text-xs font-bold text-white uppercase">
                  Защита от запуска чужих скриптов (XSS / CSP)
                </div>
                <span className="rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300 uppercase">
                  АКТИВНО
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                В продакшен-сборке включён строгий заголовок Content-Security-Policy (
                <code className="text-emerald-300">script-src &apos;self&apos;</code>),
                запрещены eval/innerHTML/inline-скрипты и сторонние домены (кроме Supabase и
                ipify). Пользовательский ввод не исполняется как HTML или код.
              </p>
            </div>

            <div className="rounded border border-emerald-500/40 bg-emerald-950/15 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tech text-xs font-bold text-white uppercase">
                  Защита от перебора паролей (Anti-Bruteforce)
                </div>
                <span className="rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300 uppercase">
                  АКТИВНО
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                После 5 неверных попыток подряд включается блокировка ввода на 15 сек,
                после 8 попыток — на 60 сек. На стороне Supabase при включённом сейфе
                дополнительно действует серверный лимит 8 ошибок в минуту.
              </p>
            </div>

            <div
              className={`rounded border p-4 ${
                TERMINAL_CONFIG.showDemoStickyNote
                  ? 'border-amber-500/40 bg-amber-950/15'
                  : 'border-emerald-500/40 bg-emerald-950/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono-tech text-xs font-bold text-white uppercase">
                  Стикеры-подсказки паролей на экране
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                    TERMINAL_CONFIG.showDemoStickyNote
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {TERMINAL_CONFIG.showDemoStickyNote ? 'ВКЛЮЧЕНЫ (ТЕСТ)' : 'СКРЫТЫ'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {TERMINAL_CONFIG.showDemoStickyNote
                  ? 'Сейчас включён тестовый режим подсказок (showDemoStickyNote: true). Перед финальной игрой их можно отключить, чтобы игроки находили ключи только по РП.'
                  : 'Подсказки на экране скрыты. Игроки должны вводить настоящие ключи.'}
              </p>
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-[#0a0f14] p-4 text-xs leading-relaxed text-slate-300">
            <div className="font-mono-tech mb-1.5 text-[11px] font-bold text-cyan-300 uppercase">
              Важно про попытки «взлома через браузер» и публичный GitHub
            </div>
            <ul className="list-disc space-y-1 pl-4 text-slate-400">
              <li>
                Запустить свою программу <strong>на вашем сервере или для других игроков</strong>{' '}
                через консоль браузера (F12) игрок <strong>не может</strong> — сайт статический,
                а база данных защищена Row Level Security (RLS) и триггерами на стороне Supabase.
              </li>
              <li>
                Если игрок редактирует код в своей вкладке через DevTools (F12), изменения
                видны <strong>только ему локально</strong> до обновления страницы.
              </li>
              <li>
                Если репозиторий <code className="text-slate-200">Britva390/MezhMir</code>{' '}
                на GitHub сейчас публичный, технически подкованный игрок может заглянуть в
                исходный код фронтенда. После выполнения{' '}
                <code className="text-emerald-300">supabase/migration_security.sql</code> вы
                можете очистить резервные пароли на клиенте, чтобы ключи вообще не лежали в
                коде сайта (только в закрытой таблице Supabase).
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* PASSWORDS EDITOR TAB */}
      {subTab === 'passwords' && (
        <div className="space-y-4 rounded-md border border-slate-800 bg-[#0a0f14] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="font-mono-tech text-xs font-bold text-amber-300 uppercase">
                Редактор паролей (таблица vault_passwords)
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Несколько паролей для одного ключа можно указать через запятую. Изменения
                работают мгновенно без пересборки сайта.
              </p>
            </div>
            <input
              type="text"
              value={vaultSearch}
              onChange={(e) => setVaultSearch(e.target.value)}
              placeholder="Фильтр (section, faction, stash-01...)"
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none sm:w-64"
            />
          </div>

          {vaultError || vaultRows.length === 0 ? (
            <div className="rounded border border-amber-500/40 bg-amber-950/20 p-4 font-mono-tech text-xs text-amber-200">
              {vaultError
                ? `Ошибка чтения vault_passwords: ${vaultError}`
                : 'Таблица паролей пуста или ещё не выполнена миграция supabase/migration_security.sql в Supabase SQL Editor.'}
            </div>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-2">
              {vaultRows
                .filter((r) => {
                  const q = vaultSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    r.scope.toLowerCase().includes(q) ||
                    r.targetId.toLowerCase().includes(q) ||
                    r.passwords.join(', ').toLowerCase().includes(q)
                  );
                })
                .map((row) => {
                  const key = `${row.scope}:${row.targetId}`;
                  return (
                    <div
                      key={key}
                      className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-black/50 p-2.5"
                    >
                      <div className="min-w-[130px] font-mono-tech text-[11px]">
                        <span className="text-slate-500 uppercase">{row.scope}:</span>{' '}
                        <span className="font-bold text-emerald-300">{row.targetId}</span>
                      </div>
                      <input
                        type="text"
                        value={vaultEdits[key] ?? ''}
                        onChange={(e) =>
                          setVaultEdits((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="font-mono-tech min-w-0 flex-1 rounded border border-slate-700 bg-[#05080b] px-2.5 py-1.5 text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingId === key}
                        onClick={() => void handleSaveVaultRow(row)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono-tech text-[10px] font-bold text-emerald-300 uppercase hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        <Save className="h-3 w-3" />
                        <span>Сохр.</span>
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* SITE CONTROLS TAB */}
      {subTab === 'site' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveSiteSettings}
            className="space-y-4 rounded-md border border-slate-800 bg-[#0a0f14] p-5"
          >
            <div className="border-b border-slate-800 pb-3">
              <div className="font-mono-tech text-xs font-bold text-purple-300 uppercase">
                Глобальное объявление (Тревога) и режим техработ
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Для работы в Supabase требуется один раз выполнить файл{' '}
                <code className="text-emerald-300">supabase/migration_admin_tools.sql</code>.
              </p>
            </div>

            {/* Maintenance Mode */}
            <div className="rounded border border-amber-500/35 bg-amber-950/15 p-4">
              <label className="flex cursor-pointer items-center gap-2.5 font-mono-tech text-xs font-bold text-amber-300 uppercase">
                <input
                  type="checkbox"
                  checked={siteDraft.maintenanceMode}
                  onChange={(e) =>
                    setSiteDraft((prev) => ({
                      ...prev,
                      maintenanceMode: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-amber-500"
                />
                <Wrench className="h-4 w-4" />
                <span>Включить режим техработ (закрыть сайт для обычных игроков)</span>
              </label>
              <input
                type="text"
                value={siteDraft.maintenanceMessage}
                onChange={(e) =>
                  setSiteDraft((prev) => ({
                    ...prev,
                    maintenanceMessage: e.target.value,
                  }))
                }
                placeholder="Текст на экране техработ..."
                className="font-mono-tech mt-3 w-full rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Global Announcement */}
            <div className="rounded border border-cyan-500/35 bg-cyan-950/15 p-4">
              <label className="flex cursor-pointer items-center gap-2.5 font-mono-tech text-xs font-bold text-cyan-300 uppercase">
                <input
                  type="checkbox"
                  checked={siteDraft.announcementEnabled}
                  onChange={(e) =>
                    setSiteDraft((prev) => ({
                      ...prev,
                      announcementEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-cyan-500"
                />
                <Megaphone className="h-4 w-4" />
                <span>Показать баннер объявления всем игрокам в терминале</span>
              </label>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <select
                  value={siteDraft.announcementLevel}
                  onChange={(e) =>
                    setSiteDraft((prev) => ({
                      ...prev,
                      announcementLevel: e.target.value as AnnouncementLevel,
                    }))
                  }
                  className="font-mono-tech rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  <option value="info">Инфо (синий)</option>
                  <option value="warning">Предупреждение (жёлтый)</option>
                  <option value="alert">ТРЕВОГА (красный)</option>
                </select>
                <input
                  type="text"
                  value={siteDraft.announcementText}
                  onChange={(e) =>
                    setSiteDraft((prev) => ({
                      ...prev,
                      announcementText: e.target.value,
                    }))
                  }
                  placeholder="Например: ВНИМАНИЕ! В секторе 04 зафиксирована утечка вируса..."
                  className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/60 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingId === 'site-settings'}
              className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-5 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>Сохранить настройки сайта</span>
            </button>
          </form>

          {/* Mass Wipe & Export */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-red-500/35 bg-red-950/15 p-4">
              <div className="font-mono-tech mb-2 text-xs font-bold text-red-300 uppercase">
                Массовый вайп прогресса игроков
              </div>
              <p className="mb-3 text-xs text-slate-400">
                Закрывает доступные разделы или схроны у всех обычных аккаунтов (админов не
                трогает). Удобно перед новым РП-сезоном или ивентом.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingId === 'wipe-stashes'}
                  onClick={() => void handleGlobalWipe('stashes')}
                  className="cursor-pointer rounded border border-amber-500/50 bg-amber-600/20 px-3 py-2 font-mono-tech text-[11px] font-bold text-amber-200 uppercase hover:bg-amber-600/35"
                >
                  Сбросить всем схроны
                </button>
                <button
                  type="button"
                  disabled={savingId === 'wipe-all'}
                  onClick={() => void handleGlobalWipe('all')}
                  className="cursor-pointer rounded border border-red-500/50 bg-red-600/25 px-3 py-2 font-mono-tech text-[11px] font-bold text-red-200 uppercase hover:bg-red-600/40"
                >
                  Полный вайп прогресса
                </button>
              </div>
            </div>

            <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
              <div className="font-mono-tech mb-2 text-xs font-bold text-emerald-300 uppercase">
                Резервная выгрузка базы (CSV)
              </div>
              <p className="mb-3 text-xs text-slate-400">
                Скачать полный список игроков с их IP, отпечатками устройств, ролями,
                выговорами и прогрессом.
              </p>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `stag-players-${new Date().toISOString().slice(0, 10)}.csv`,
                    [
                      'Ник',
                      'Роль',
                      'Бан',
                      'Выговоры',
                      'IP',
                      'Устройство',
                      'Последний вход',
                      'Разделы',
                      'Схроны',
                    ],
                    players.map((p) => {
                      const s = countUnlockedSummary(p.unlockedState);
                      return [
                        p.username,
                        p.role,
                        p.isBanned ? 'ДА' : 'НЕТ',
                        String(p.warnings.length),
                        p.lastIp ?? '',
                        p.lastDeviceId ?? '',
                        formatDateTime(p.lastLoginAt),
                        `${s.sections}/9`,
                        `${s.stashes}/20`,
                      ];
                    })
                  )
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-emerald-500/45 bg-emerald-500/15 px-4 py-2 font-mono-tech text-xs font-bold text-emerald-300 uppercase hover:bg-emerald-500/25"
              >
                <Download className="h-4 w-4" />
                <span>Скачать таблицу игроков (.csv)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
