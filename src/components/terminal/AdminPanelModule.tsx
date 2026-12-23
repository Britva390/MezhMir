import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Ticket,
  Radar,
  Skull,
  Mail,
  Tag,
  Clock,
  Eye,
  EyeOff,
  Crown,
  StickyNote,
  Wifi,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../config/supabaseConfig';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import {
  FactionMember,
  ISLAND_FACTION_META,
  ISLAND_STASH_META,
} from '../../config/islandFactionsData';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { getStagTraceInfo } from '../../utils/stagTrace';
import {
  adminBanDevice,
  adminBanIp,
  adminClearEvents,
  adminCreateOneTimeKey,
  adminDeleteOneTimeKey,
  adminDeletePlayer,
  adminPruneOldLogs,
  adminRenamePlayer,
  adminResetPlayerPassword,
  adminSetPlayerRole,
  adminSetPlayerStagTrace,
  adminSetTimedBan,
  adminUnbanDevice,
  adminUnbanIp,
  adminUpdatePlayerMeta,
  adminUpdatePlayerUnlocks,
  adminUpdatePlayerWarnings,
  adminUpdateSiteSettings,
  adminUpsertFactionMember,
  adminUpsertVaultPassword,
  adminWipeAllUnlocks,
  AnnouncementLevel,
  BannedDeviceEntry,
  BannedIpEntry,
  checkServerSecurityStatus,
  checkSupabaseConnectionDiagnostics,
  createEmptyUnlockState,
  createFullUnlockState,
  DbFootprintResult,
  DEFAULT_SITE_SETTINGS,
  fetchAllEventsAdmin,
  fetchAllPlayersAdmin,
  fetchBansAdmin,
  fetchDbFootprintAdmin,
  fetchOneTimeKeysAdmin,
  fetchSiteSettings,
  fetchVaultPasswordsAdmin,
  isAccountBanActive,
  isAdminRole,
  isSuperAdminProfile,
  OneTimeKeyEntry,
  PersistedUnlockState,
  PlayerProfile,
  PlayerWarning,
  ServerSecurityStatus,
  SiteSettings,
  SupabaseDiagnosticsResult,
  UnlockEventRecord,
  VaultPasswordRow,
  WarningSeverity,
} from '../../services/playerAuthService';
import {
  fetchRecentMilitaryHackAlerts,
  MilitaryHackAlertItem,
} from '../../services/tacticalPdaService';
import { REVEAL_SPOILERS_TAB_FLAG } from '../../config/visibilityRules';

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
  { key: 'registry', label: 'Сводный реестр' },
  { key: 'quantum', label: 'Квантовые опыты' },
  { key: 'island', label: 'Карта и группировки' },
  { key: 'stashes', label: 'Схроны (вкладка)' },
  { key: 'area42', label: 'Сектор 42 (Invictus)' },
];

const EVENT_LABELS: Record<UnlockEventRecord['eventType'], string> = {
  register: 'Регистрация',
  login: 'Вход в аккаунт',
  callsign: 'Смена позывного',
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
    loreBundle,
    refreshLoreBundle,
    startImpersonatingPlayer,
  } = usePlayerAuth();
  const [subTab, setSubTab] = useState<
    'players' | 'events' | 'bans' | 'passwords' | 'factions' | 'site' | 'security'
  >('players');
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [events, setEvents] = useState<UnlockEventRecord[]>([]);
  const [milHackAlerts, setMilHackAlerts] = useState<MilitaryHackAlertItem[]>([]);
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
  const [eventLimit, setEventLimit] = useState<number>(100);
  const eventLimitRef = useRef<number>(100);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dbDiag, setDbDiag] = useState<SupabaseDiagnosticsResult | null>(null);
  const [checkingDiag, setCheckingDiag] = useState(false);
  const [dbFootprint, setDbFootprint] = useState<DbFootprintResult | null>(null);
  const [pruningLogs, setPruningLogs] = useState(false);

  // Warning form
  const [warnSeverity, setWarnSeverity] = useState<WarningSeverity>('reprimand');
  const [warnReason, setWarnReason] = useState('');

  // Ban form
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banHours, setBanHours] = useState<number>(0);
  const [manualIpInput, setManualIpInput] = useState('');
  const [manualIpReason, setManualIpReason] = useState('');

  // V3: Account management + RP notes + Tags + Hacker flag
  const [renameInput, setRenameInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [personalMsgInput, setPersonalMsgInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [hackerFlagInput, setHackerFlagInput] = useState(false);

  // V3: One-time keys
  const [oneTimeKeys, setOneTimeKeys] = useState<OneTimeKeyEntry[]>([]);
  const [otkScope, setOtkScope] = useState<'section' | 'faction' | 'member' | 'stash'>(
    'stash'
  );
  const [otkTargetId, setOtkTargetId] = useState('stash-01');
  const [otkCode, setOtkCode] = useState('');
  const [otkMaxUses, setOtkMaxUses] = useState(1);
  const [otkNote, setOtkNote] = useState('');
  const [adminNowMs, setAdminNowMs] = useState(() => Date.now());

  // Faction member editor state
  const [editFactionId, setEditFactionId] = useState('faction-01');
  const [editFactionName, setEditFactionName] = useState('');
  const [editMemberId, setEditMemberId] = useState('f1-m1');
  const [editCallsign, setEditCallsign] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [editDossierPass, setEditDossierPass] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editStatEndurance, setEditStatEndurance] = useState('-- / 10');
  const [editStatShooting, setEditStatShooting] = useState('-- / 10');
  const [editStatStealth, setEditStatStealth] = useState('-- / 10');
  const [editStatSurvival, setEditStatSurvival] = useState('-- / 10');
  const [editEquipment, setEditEquipment] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    const fac = loreBundle.islandFactions.find((f) => f.id === editFactionId);
    if (!fac) return;
    setEditFactionName(fac.name);
    const mem = fac.members.find((m) => m.id === editMemberId);
    if (mem) {
      setEditCallsign(mem.callsign);
      setEditPhoto(mem.photo ?? '');
      setEditDossierPass(mem.dossierPassword ?? '');
      setEditFullName(mem.fullName);
      setEditRole(mem.role);
      setEditStatus(mem.status);
      const findStat = (needle: string) =>
        mem.stats.find((s) => s.label.toLowerCase().includes(needle))?.value ?? '-- / 10';
      setEditStatEndurance(findStat('выносл'));
      setEditStatShooting(findStat('стрельб'));
      setEditStatStealth(findStat('скрыт'));
      setEditStatSurvival(findStat('выжив'));
      setEditEquipment(mem.equipment);
      setEditBio(mem.bio);
      setEditNotes(mem.notes);
    }
  }, [editFactionId, editMemberId, loreBundle.islandFactions]);

  const handleCreateNewFactionMember = () => {
    const fac = loreBundle.islandFactions.find((f) => f.id === editFactionId);
    const facNum = editFactionId.replace('faction-0', '').replace('faction-', '') || '1';
    const nextNum = (fac?.members.length ?? 0) + 1;
    setEditMemberId(`f${facNum}-m${nextNum}`);
    setEditCallsign('');
    setEditPhoto('');
    setEditDossierPass('');
    setEditFullName('');
    setEditRole('');
    setEditStatus('АКТИВЕН');
    setEditStatEndurance('5 / 10');
    setEditStatShooting('5 / 10');
    setEditStatStealth('5 / 10');
    setEditStatSurvival('5 / 10');
    setEditEquipment('');
    setEditBio('');
    setEditNotes('');
  };

  const handleSaveFactionMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMemberId.trim() || !editCallsign.trim()) {
      setErrorMsg('Укажите ID и позывной участника.');
      return;
    }
    setSavingId('faction-member');
    setErrorMsg('');
    setStatusMsg('');
    const memberPayload: FactionMember = {
      id: editMemberId.trim(),
      callsign: editCallsign.trim(),
      photo: editPhoto.trim() || null,
      dossierPassword: editDossierPass.trim(),
      fullName: editFullName.trim(),
      role: editRole.trim(),
      status: editStatus.trim() || 'АКТИВЕН',
      stats: [
        { label: 'Выносливость', value: editStatEndurance.trim() || '-- / 10' },
        { label: 'Стрельба', value: editStatShooting.trim() || '-- / 10' },
        { label: 'Скрытность', value: editStatStealth.trim() || '-- / 10' },
        { label: 'Выживание / Медицина', value: editStatSurvival.trim() || '-- / 10' },
      ],
      equipment: editEquipment.trim(),
      bio: editBio.trim(),
      notes: editNotes.trim(),
    };
    const res = await adminUpsertFactionMember({
      factionId: editFactionId,
      factionName: editFactionName.trim() || undefined,
      member: memberPayload,
    });
    setSavingId(null);
    if (res.error) {
      setErrorMsg(
        `Ошибка сохранения бойца (проверьте выполнение supabase/migration_v17_faction_member_editor.sql): ${res.error}`
      );
      return;
    }
    setStatusMsg(`Карточка участника «${memberPayload.callsign}» (${memberPayload.id}) сохранена в базе.`);
    await refreshLoreBundle();
  };

  useEffect(() => {
    const id = window.setInterval(() => setAdminNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cloudConnected = isSupabaseConfigured();

  const runDiagnostics = useCallback(async () => {
    setCheckingDiag(true);
    try {
      const diag = await checkSupabaseConnectionDiagnostics();
      setDbDiag(diag);
    } finally {
      setCheckingDiag(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      // Волна 1: диагностика + игроки + пароли + настройки (снижаем пиковую нагрузку на 500 МБ ОЗУ БД)
      const [diagSettled, pSettled, vSettled, sSettled] = await Promise.allSettled([
        checkSupabaseConnectionDiagnostics(),
        fetchAllPlayersAdmin(),
        fetchVaultPasswordsAdmin(),
        fetchSiteSettings(),
      ]);

      // Волна 2: журнал, баны, статус защиты, одноразовые ключи, алерты, размер БД
      const [eSettled, bSettled, secSettled, otkSettled, milSettled, fpSettled] =
        await Promise.allSettled([
          fetchAllEventsAdmin(eventLimitRef.current),
          fetchBansAdmin(),
          checkServerSecurityStatus(),
          fetchOneTimeKeysAdmin(),
          fetchRecentMilitaryHackAlerts(50),
          fetchDbFootprintAdmin(),
        ]);

      const errors: string[] = [];

      if (diagSettled.status === 'fulfilled') {
        setDbDiag(diagSettled.value);
        if (diagSettled.value.configured && !diagSettled.value.ok) {
          errors.push(`Связь с Supabase: ${diagSettled.value.detail}`);
        }
      }

      if (pSettled.status === 'fulfilled') {
        const pRes = pSettled.value;
        if (pRes.error) errors.push(`Игроки: ${pRes.error}`);
        setPlayers(pRes.players);
        if (pRes.players.length > 0) {
          setSelectedPlayerId((prev) =>
            pRes.players.some((p) => p.id === prev) ? prev : pRes.players[0].id
          );
        }
      } else {
        errors.push(
          `Игроки: ${pSettled.reason instanceof Error ? pSettled.reason.message : String(pSettled.reason)}`
        );
      }

      if (eSettled.status === 'fulfilled') {
        const eRes = eSettled.value;
        if (eRes.error) errors.push(`Журнал: ${eRes.error}`);
        setEvents(eRes.events);
      } else {
        errors.push(
          `Журнал: ${eSettled.reason instanceof Error ? eSettled.reason.message : String(eSettled.reason)}`
        );
      }

      if (milSettled.status === 'fulfilled') {
        setMilHackAlerts(milSettled.value);
      }

      if (fpSettled.status === 'fulfilled') {
        setDbFootprint(fpSettled.value);
      }

      if (bSettled.status === 'fulfilled') {
        const bRes = bSettled.value;
        if (bRes.error) errors.push(`Баны: ${bRes.error}`);
        setBannedIps(bRes.ips);
        setBannedDevices(bRes.devices);
      } else {
        errors.push(
          `Баны: ${bSettled.reason instanceof Error ? bSettled.reason.message : String(bSettled.reason)}`
        );
      }

      if (secSettled.status === 'fulfilled') {
        setSecurityStatus(secSettled.value);
      }

      if (vSettled.status === 'fulfilled') {
        const vRes = vSettled.value;
        const rowsList = [...vRes.rows];
        const hasRegistryRow = rowsList.some(
          (r) => r.scope === 'section' && r.targetId === 'registry'
        );
        if (!hasRegistryRow) {
          rowsList.push({
            scope: 'section',
            targetId: 'registry',
            passwords: ['491836502'],
          });
        }
        const hasQuantumRow = rowsList.some(
          (r) => r.scope === 'section' && r.targetId === 'quantum'
        );
        if (!hasQuantumRow) {
          rowsList.push({
            scope: 'section',
            targetId: 'quantum',
            passwords: ['4153'],
          });
        }
        setVaultRows(rowsList);
        setVaultError(vRes.error ?? '');
        if (vRes.error) errors.push(`Пароли: ${vRes.error}`);
        const draftMap: Record<string, string> = {};
        for (const r of rowsList) {
          draftMap[`${r.scope}:${r.targetId}`] = r.passwords.join(', ');
        }
        setVaultEdits(draftMap);
      } else {
        const vMsg =
          vSettled.reason instanceof Error
            ? vSettled.reason.message
            : String(vSettled.reason);
        setVaultError(vMsg);
        errors.push(`Пароли: ${vMsg}`);
      }

      if (sSettled.status === 'fulfilled') {
        setSiteDraft(sSettled.value);
      }

      if (otkSettled.status === 'fulfilled') {
        setOneTimeKeys(otkSettled.value.keys);
      }

      if (errors.length > 0) {
        setErrorMsg(errors.join(' | '));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Критическая ошибка загрузки Админ-панели: ${err.message}`
          : 'Критическая ошибка загрузки Админ-панели'
      );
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
        (p.steamName ?? '').toLowerCase().includes(q) ||
        (p.steamId ?? '').toLowerCase().includes(q) ||
        (p.lastIp ?? '').toLowerCase().includes(q) ||
        (p.lastDeviceId ?? '').toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (q.includes('взлом') && p.hackerFlag) ||
        (q.includes('steam') && Boolean(p.steamId))
    );
  }, [players, search]);

  const activePlayer =
    players.find((p) => p.id === selectedPlayerId) ?? filteredPlayers[0] ?? null;

  const viewerIsSuperAdmin = isSuperAdminProfile(currentAdmin);
  const targetIsSuperAdmin = isSuperAdminProfile(activePlayer);
  const targetProtectedFromViewer =
    targetIsSuperAdmin && (!viewerIsSuperAdmin || activePlayer?.id !== currentAdmin?.id);

  useEffect(() => {
    if (!activePlayer) return;
    setRenameInput(activePlayer.username);
    setNewPassInput('');
    setAdminNoteInput(activePlayer.adminNote ?? '');
    setPersonalMsgInput(activePlayer.personalMessage ?? '');
    setTagsInput(activePlayer.tags.join(', '));
    setHackerFlagInput(activePlayer.hackerFlag);
  }, [activePlayer?.id]);

  const militaryHacksByUser = useMemo(() => {
    const map = new Map<string, MilitaryHackAlertItem[]>();
    const pushItem = (key: string, item: MilitaryHackAlertItem) => {
      if (!key) return;
      const list = map.get(key) ?? [];
      if (!list.some((x) => x.id === item.id)) {
        list.push(item);
        map.set(key, list);
      }
    };

    for (const al of milHackAlerts) {
      if (al.userId) pushItem(`id:${al.userId}`, al);
      pushItem(`name:${al.username.toLowerCase()}`, al);
    }

    for (const ev of events) {
      if (
        ev.targetKey.startsWith('MILITARY_HACK:') ||
        (ev.targetKey === 'photos' && ev.enteredPassword === 'CMD_HACK_CASCADE')
      ) {
        const item: MilitaryHackAlertItem = {
          id: ev.id,
          userId: ev.userId,
          username: ev.username,
          sectionKey: ev.targetKey.startsWith('MILITARY_HACK:')
            ? ev.targetKey.replace('MILITARY_HACK:', '')
            : 'photos',
          summary:
            ev.enteredPassword && ev.enteredPassword !== 'CMD_HACK_CASCADE'
              ? ev.enteredPassword
              : '6/6 этапов (Фотоархив вскрыт)',
          createdAt: ev.createdAt,
        };
        if (ev.userId) pushItem(`id:${ev.userId}`, item);
        pushItem(`name:${ev.username.toLowerCase()}`, item);
      }
    }

    return map;
  }, [milHackAlerts, events]);

  const getPlayerMilitaryHacks = useCallback(
    (p: PlayerProfile | null): MilitaryHackAlertItem[] => {
      if (!p) return [];
      const byId = militaryHacksByUser.get(`id:${p.id}`) ?? [];
      if (byId.length > 0) return byId;
      return militaryHacksByUser.get(`name:${p.username.toLowerCase()}`) ?? [];
    },
    [militaryHacksByUser]
  );

  const activePlayerMilitaryHacks = useMemo(
    () => getPlayerMilitaryHacks(activePlayer),
    [activePlayer, getPlayerMilitaryHacks]
  );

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
    if (isSuperAdminProfile(target)) {
      setErrorMsg('Иммунитет Суперадмина: блокировка владельца запрещена.');
      return;
    }
    setSavingId(target.id);
    setErrorMsg('');
    const reason =
      banReasonInput.trim() || `Полная блокировка (Аккаунт + IP + Устройство): ${target.username}`;
    await adminSetTimedBan(target.id, true, reason, banHours);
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
    if (!viewerIsSuperAdmin) {
      setErrorMsg('Только Суперадмин может назначать и снимать администраторов.');
      return;
    }
    if (isSuperAdminProfile(target)) {
      setErrorMsg('Иммунитет Суперадмина: нельзя изменить роль владельца.');
      return;
    }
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

  const handleRenamePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlayer) return;
    setSavingId(activePlayer.id);
    setErrorMsg('');
    const res = await adminRenamePlayer(activePlayer.id, renameInput);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка смены логина (проверьте migration_v3_ultimate.sql): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `СМЕНА ЛОГИНА -> ${activePlayer.username}`,
      enteredPassword: renameInput.trim(),
      success: true,
    });
    setStatusMsg(`Логин изменён: ${activePlayer.username} → ${renameInput.trim()}`);
    void loadData();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlayer) return;
    setSavingId(activePlayer.id);
    setErrorMsg('');
    const res = await adminResetPlayerPassword(activePlayer.id, newPassInput);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка смены пароля (проверьте migration_v3_ultimate.sql): ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `СБРОС ПАРОЛЯ -> ${activePlayer.username}`,
      enteredPassword: '••••••',
      success: true,
    });
    setNewPassInput('');
    setStatusMsg(`Новый пароль аккаунта установлен для ${activePlayer.username}.`);
  };

  const handleDeletePlayer = async (target: PlayerProfile) => {
    if (
      !window.confirm(
        `УДАЛИТЬ АККАУНТ «${target.username}» НАВСЕГДА? Все его данные и прогресс будут стёрты.`
      )
    ) {
      return;
    }
    setSavingId(target.id);
    const res = await adminDeletePlayer(target.id);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка удаления аккаунта: ${res.error}`);
      return;
    }
    setStatusMsg(`Аккаунт ${target.username} удалён.`);
    void loadData();
  };

  const handleSavePlayerMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlayer) return;
    const parsedTags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setSavingId(activePlayer.id);
    setErrorMsg('');
    const res = await adminUpdatePlayerMeta(
      activePlayer.id,
      adminNoteInput,
      personalMsgInput,
      parsedTags,
      hackerFlagInput
    );
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка сохранения заметок/тегов: ${res.error}`);
      return;
    }
    setStatusMsg(`Заметки, приказ и теги сохранены для ${activePlayer.username}.`);
    void loadData();
  };

  const handleSetStagTrace = async (target: PlayerProfile, nextStep: number) => {
    const clampedStep = Math.max(0, Math.min(4, Math.round(nextStep)));
    setSavingId(target.id);
    setErrorMsg('');
    const res = await adminSetPlayerStagTrace(target.id, clampedStep, target.tags);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка изменения шкалы пеленгации: ${res.error}`);
      return;
    }

    const nextPct = clampedStep * 25;
    recordAttempt({
      eventType: 'moderation',
      targetKey: `ПЕЛЕНГ S.T.A.G. -> ${target.username}`,
      enteredPassword: `${nextPct}%`,
      success: true,
    });

    setPlayers((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? {
              ...p,
              hackerFlag: res.hackerFlag,
              hackerAttempts: res.hackerAttempts,
              lastHackerAt: res.lastHackerAt,
              tags: res.tags,
            }
          : p
      )
    );

    if (activePlayer?.id === target.id) {
      setHackerFlagInput(res.hackerFlag);
      setTagsInput(res.tags.join(', '));
    }
    if (currentAdmin?.id === target.id) {
      void refreshProfile();
    }

    setStatusMsg(
      nextPct === 0
        ? `Поиск игрока ${target.username} сброшен до 0% (сигнал чист).`
        : nextPct >= 100
          ? `Пеленгация ${target.username} установлена на 100% — ВЫЕЗД ОТРЯДА S.T.A.G.!`
          : `Шкала пеленгации ${target.username} изменена на ${nextPct}%.`
    );
  };

  const generateRandomOtk = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'OTK-';
    for (let i = 0; i < 6; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    setOtkCode(code);
  };

  const handleCreateOtk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingId('otk-create');
    setErrorMsg('');
    const res = await adminCreateOneTimeKey({
      code: otkCode,
      scope: otkScope,
      targetId: otkTargetId,
      maxUses: otkMaxUses,
      note: otkNote,
      createdBy: currentAdmin?.username ?? 'Админ',
    });
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка создания ключа (проверьте migration_v3_ultimate.sql): ${res.error}`);
      return;
    }
    setStatusMsg(`Одноразовый ключ ${otkCode.toUpperCase()} создан.`);
    setOtkCode('');
    setOtkNote('');
    void loadData();
  };

  const radarPlayers = useMemo(() => {
    return players
      .filter((p) => !isAdminRole(p.role))
      .map((p) => {
        const fails = events.filter((e) => e.userId === p.id && !e.success).length;
        return { player: p, fails };
      })
      .filter((x) => x.fails > 0 || x.player.hackerFlag)
      .sort((a, b) => {
        if (a.player.hackerFlag !== b.player.hackerFlag) {
          return a.player.hackerFlag ? -1 : 1;
        }
        return b.fails - a.fails;
      });
  }, [players, events]);

  const serverStats = useMemo(() => {
    const nonAdmins = players.filter((p) => !isAdminRole(p.role));
    const total = Math.max(1, nonAdmins.length);
    return {
      totalPlayers: nonAdmins.length,
      hackersCount: nonAdmins.filter((p) => p.hackerFlag).length,
      sections: SECTION_LABELS.map((sec) => {
        const count = nonAdmins.filter((p) => Boolean(p.unlockedState[sec.key])).length;
        return {
          ...sec,
          count,
          pct: Math.round((count / total) * 100),
        };
      }),
    };
  }, [players]);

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
    const nextBan = !isAccountBanActive(target);
    const reason = nextBan
      ? banReasonInput.trim() || 'Нарушение правил терминала S.T.A.G.'
      : null;
    const res = await adminSetTimedBan(target.id, nextBan, reason, nextBan ? banHours : 0);
    setSavingId(null);
    if (res.error) {
      setErrorMsg(`Ошибка бана аккаунта: ${res.error}`);
      return;
    }
    recordAttempt({
      eventType: 'moderation',
      targetKey: `${nextBan ? 'БАН АКК' : 'РАЗБАН АКК'} -> ${target.username}`,
      enteredPassword: `${reason ?? '—'}${nextBan && banHours > 0 ? ` (${banHours}ч)` : ''}`,
      success: true,
    });
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? {
              ...p,
              isBanned: nextBan,
              banReason: reason,
              banUntil: res.banUntil ?? null,
            }
          : p
      )
    );
    setStatusMsg(
      nextBan
        ? `Аккаунт ${target.username} заблокирован${banHours > 0 ? ` на ${banHours} ч.` : ' навсегда'}.`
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

          {dbDiag && (
            <span
              title={dbDiag.detail}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono-tech text-[11px] ${
                dbDiag.ok
                  ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                  : 'border-red-500/50 bg-red-500/15 text-red-200'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>
                {dbDiag.ok
                  ? `Пинг БД: ${dbDiag.latencyMs} мс`
                  : dbDiag.statusCode
                    ? `БД HTTP ${dbDiag.statusCode}`
                    : 'БД недоступна'}
              </span>
            </span>
          )}

          <button
            onClick={() => void runDiagnostics()}
            disabled={checkingDiag}
            title="Проверить доступность Supabase и исключить DDoS / 429 / блокировку"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 font-mono-tech text-[11px] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>{checkingDiag ? 'Пинг...' : 'Проверить связь'}</span>
          </button>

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
            onClick={() => setSubTab('factions')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono-tech text-xs font-semibold uppercase ${
              subTab === 'factions'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-800 bg-[#0a0f14] text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserCog className="h-3.5 w-3.5" />
            <span>Группировки</span>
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
              <div className="space-y-3 rounded border border-slate-800 bg-[#0a0f14] p-6 text-center font-mono-tech text-xs text-slate-400">
                <div>
                  {loading
                    ? 'Загрузка списка игроков из Supabase...'
                    : errorMsg || (dbDiag && !dbDiag.ok)
                      ? 'Не удалось получить список игроков из-за сбоя связи / доступа к БД.'
                      : 'Игроки не найдены.'}
                </div>
                {!loading && (errorMsg || (dbDiag && !dbDiag.ok)) && (
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Повторить загрузку</span>
                  </button>
                )}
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
                      <div className="flex min-w-0 items-center gap-2">
                        {p.steamAvatar && (
                          <img
                            src={p.steamAvatar}
                            alt=""
                            className="h-5 w-5 shrink-0 rounded-sm border border-[#66c0f4]/50 object-cover"
                          />
                        )}
                        <span className="truncate text-sm font-bold text-white">
                          {p.username}
                        </span>
                        {p.steamName &&
                          p.steamName.toLowerCase() !== p.username.toLowerCase() && (
                            <span className="truncate font-mono-tech text-[10px] text-[#66c0f4]">
                              ({p.steamName})
                            </span>
                          )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {p.hackerFlag && (() => {
                          const tr = getStagTraceInfo(
                            p.hackerFlag,
                            p.hackerAttempts,
                            p.lastHackerAt,
                            adminNowMs
                          );
                          if (tr.percent <= 0) return null;
                          return (
                            <span className="inline-flex items-center gap-1 rounded border border-red-500/70 bg-red-600/25 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-red-200">
                              <Skull className="h-2.5 w-2.5" />
                              <span>
                                РОЗЫСК {tr.percent}%
                                {tr.isDispatched ? ' 🚨' : ''}
                              </span>
                            </span>
                          );
                        })()}
                        {getPlayerMilitaryHacks(p).length > 0 && (
                          <span className="rounded border border-amber-400/70 bg-amber-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-amber-200">
                            ВОЕННЫЙ ВЗЛОМ
                          </span>
                        )}
                        {p.stagAgent && !p.tags.includes('АГЕНТ S.T.A.G.') && (
                          <span className="rounded border border-cyan-400/50 bg-cyan-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-cyan-200">
                            S.T.A.G.
                          </span>
                        )}
                        {p.playerNotes?.trim() && (
                          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] text-emerald-300">
                            ЗАМЕТКИ
                          </span>
                        )}
                        {p.tags
                          .filter((t) => t !== 'ВЗЛОМЩИК')
                          .slice(0, 2)
                          .map((t) => (
                            <span
                              key={t}
                              className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] text-cyan-200"
                            >
                              {t}
                            </span>
                          ))}
                        {p.warnings.length > 0 && (
                          <span className="rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] text-amber-300">
                            ВЫГ: {p.warnings.length}
                          </span>
                        )}
                        {isAccountBanActive(p) && (
                          <span className="rounded border border-red-500/60 bg-red-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-red-300">
                            БАН
                          </span>
                        )}
                        {isSuperAdminProfile(p) ? (
                          <span className="inline-flex items-center gap-1 rounded border border-yellow-400/70 bg-gradient-to-r from-yellow-500/25 to-amber-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-yellow-200 uppercase">
                            <Crown className="h-3 w-3 text-yellow-300" />
                            <span>СУПЕРАДМИН</span>
                          </span>
                        ) : (
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono-tech text-[10px] uppercase ${
                              p.role === 'admin'
                                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                                : 'border-slate-700 bg-black/50 text-slate-300'
                            }`}
                          >
                            {p.role === 'admin' ? 'АДМИН' : 'ИГРОК'}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono-tech text-[10px] text-slate-400">
                      <span>Разделов: {sum.sections}/9</span>
                      <span>Группировок: {sum.factions}/4</span>
                      <span>Бойцов: {sum.members}/12</span>
                      <span>Схронов: {sum.stashes}/20</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-2 font-mono-tech text-[10px] text-slate-500">
                      <span>
                        {p.steamId ? `Steam: ${p.steamId}` : `IP: ${p.lastIp ?? '—'}`}
                      </span>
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
                    <div className="font-mono-tech flex flex-wrap items-center gap-2 text-[10px] uppercase">
                      <span className={targetIsSuperAdmin ? 'font-bold text-yellow-300' : 'text-emerald-400'}>
                        ПРОФИЛЬ //{' '}
                        {targetIsSuperAdmin
                          ? 'СУПЕРАДМИН (ВЛАДЕЛЕЦ)'
                          : activePlayer.role === 'admin'
                            ? 'АДМИНИСТРАТОР'
                            : 'ПОЛЬЗОВАТЕЛЬ'}
                      </span>
                      {targetIsSuperAdmin && (
                        <span className="inline-flex items-center gap-1 rounded border border-yellow-400/60 bg-yellow-500/15 px-1.5 py-0.5 text-[9px] font-bold text-yellow-200">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          <span>АБСОЛЮТНЫЙ ИММУНИТЕТ</span>
                        </span>
                      )}
                      {(activePlayer.stagAgent ||
                        activePlayer.tags.includes('АГЕНТ S.T.A.G.')) && (
                        <span className="inline-flex items-center gap-1 rounded border border-cyan-400/60 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-bold text-cyan-200">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          <span>
                            СЕКРЕТНО: АГЕНТ S.T.A.G.
                            {activePlayer.stagRank ? ` · ${activePlayer.stagRank}` : ''}
                          </span>
                        </span>
                      )}
                      {activePlayerMilitaryHacks.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/70 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          <span>ПРОЙДЕН ВОЕННЫЙ ВЗЛОМ ({activePlayerMilitaryHacks.length})</span>
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-1 flex items-center gap-2.5 text-2xl font-bold text-white">
                      {activePlayer.steamAvatar && (
                        <img
                          src={activePlayer.steamAvatar}
                          alt=""
                          className="h-8 w-8 rounded border border-[#66c0f4]/50 object-cover"
                        />
                      )}
                      <span>{activePlayer.username}</span>
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono-tech text-[11px] text-slate-400">
                      <span>Рег: {formatDateTime(activePlayer.createdAt)}</span>
                      <span>Вход: {formatDateTime(activePlayer.lastLoginAt)}</span>
                    </div>
                    {activePlayer.steamId && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                        {activePlayer.steamName && (
                          <span className="rounded border border-[#66c0f4]/40 bg-[#1b2838]/70 px-2 py-0.5 text-white">
                            Steam-ник: <strong className="text-[#66c0f4]">{activePlayer.steamName}</strong>
                          </span>
                        )}
                        <span className="rounded border border-[#66c0f4]/40 bg-[#1b2838]/70 px-2 py-0.5 text-[#66c0f4]">
                          SteamID64: {activePlayer.steamId}
                        </span>
                        <a
                          href={`https://steamcommunity.com/profiles/${activePlayer.steamId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-cyan-300 underline hover:text-cyan-200"
                        >
                          Открыть профиль Steam ↗
                        </a>
                      </div>
                    )}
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
                      type="button"
                      onClick={() => startImpersonatingPlayer(activePlayer)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-400/60 bg-cyan-500/20 px-3 py-1.5 font-mono-tech text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/35"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Смотреть от лица игрока</span>
                    </button>

                    {!targetProtectedFromViewer && (
                      <>
                        <button
                          onClick={() =>
                            applyPlayerState(
                              activePlayer,
                              createFullUnlockState(
                                ISLAND_FACTION_META.map((f) => f.id),
                                ISLAND_FACTION_META.flatMap((f) => f.members.map((m) => m.id)),
                                ISLAND_STASH_META.map((s) => s.id)
                              )
                            )
                          }
                          disabled={savingId === activePlayer.id}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono-tech text-[11px] text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Открыть всё</span>
                        </button>

                        {viewerIsSuperAdmin && !targetIsSuperAdmin && activePlayer.id !== currentAdmin?.id && (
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
                      </>
                    )}
                  </div>
                </div>

                {activePlayerMilitaryHacks.length > 0 && (
                  <div className="rounded border-2 border-amber-400/60 bg-gradient-to-r from-amber-950/35 via-[#171105] to-black/60 p-4">
                    <div className="font-mono-tech mb-2 flex items-center gap-2 text-[11px] font-bold text-amber-300 uppercase">
                      <AlertTriangle className="h-4 w-4 text-amber-300" />
                      <span>
                        Прохождение 6-ступенчатого Военного взлома ({activePlayerMilitaryHacks.length})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {activePlayerMilitaryHacks.map((mh) => {
                        const secTitle =
                          mh.sectionKey === 'photos'
                            ? 'Фотоархив'
                            : mh.sectionKey === 'staff'
                              ? 'Персонал'
                              : mh.sectionKey;
                        return (
                          <div
                            key={mh.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-500/30 bg-black/60 px-3 py-2 font-mono-tech text-xs"
                          >
                            <div>
                              <span className="font-bold text-emerald-300">«{secTitle}»</span>{' '}
                              <span className="text-amber-200">({mh.summary})</span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {formatDateTime(mh.createdAt)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* PLAYER PDA NOTES VIEWER (ADMIN) */}
                <div className="rounded border border-amber-500/35 bg-amber-950/10 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono-tech flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase">
                      <StickyNote className="h-3.5 w-3.5" />
                      <span>Личные заметки КПК игрока (автозапись ключей + записи)</span>
                    </div>
                    <span className="font-mono-tech text-[10px] text-slate-400">
                      {(activePlayer.playerNotes ?? '').length} симв.
                    </span>
                  </div>
                  {activePlayer.playerNotes?.trim() ? (
                    <pre className="font-mono-tech max-h-56 overflow-y-auto whitespace-pre-wrap rounded border border-slate-800 bg-black/75 p-3 text-xs leading-relaxed text-emerald-200">
                      {activePlayer.playerNotes}
                    </pre>
                  ) : (
                    <div className="rounded border border-slate-800/80 bg-black/45 px-3 py-2.5 font-mono-tech text-xs text-slate-500">
                      Игрок ещё не делал записей в КПК и не активировал ключи.
                    </div>
                  )}
                </div>

                {targetProtectedFromViewer && (
                  <div className="rounded border border-yellow-500/50 bg-yellow-950/20 p-4 font-mono-tech text-xs text-yellow-200">
                    <div className="flex items-center gap-2 font-bold text-yellow-300 uppercase">
                      <Crown className="h-4 w-4" />
                      <span>Профиль владельца под защитой абсолютного иммунитета</span>
                    </div>
                    <p className="mt-1 text-[11px] text-yellow-100/80">
                      Другие администраторы не могут блокировать Суперадмина, выдавать ему выговоры,
                      менять пароль, сбрасывать доступы, вешать метку взломщика или удалять его аккаунт.
                    </p>
                  </div>
                )}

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

                {/* ACCOUNT CREDENTIALS & DELETION (RENAME / RESET PASS / DELETE) */}
                {!targetProtectedFromViewer && (
                <>
                <div className="rounded border border-slate-800 bg-black/40 p-4">
                  <div className="font-mono-tech mb-3 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-300 uppercase">
                    <span className="flex items-center gap-1.5">
                      <UserCog className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Логин, пароль и удаление аккаунта</span>
                    </span>
                    {activePlayer.id !== currentAdmin?.id && !targetIsSuperAdmin && (
                      <button
                        type="button"
                        disabled={savingId === activePlayer.id}
                        onClick={() => void handleDeletePlayer(activePlayer)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-500/50 bg-red-500/10 px-2.5 py-1 text-[10px] text-red-300 hover:bg-red-500/25"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Удалить аккаунт</span>
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <form onSubmit={handleRenamePlayer} className="flex gap-2">
                      <input
                        type="text"
                        value={renameInput}
                        onChange={(e) => setRenameInput(e.target.value)}
                        placeholder="Новый логин..."
                        className="font-mono-tech min-w-0 flex-1 rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingId === activePlayer.id}
                        className="cursor-pointer rounded border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-[10px] font-bold text-emerald-300 uppercase hover:bg-emerald-500/25"
                      >
                        Сменить логин
                      </button>
                    </form>

                    <form onSubmit={handleResetPassword} className="flex gap-2">
                      <input
                        type="text"
                        value={newPassInput}
                        onChange={(e) => setNewPassInput(e.target.value)}
                        placeholder="Новый пароль (от 4 симв.)..."
                        className="font-mono-tech min-w-0 flex-1 rounded border border-slate-700 bg-black/70 px-3 py-1.5 text-xs text-amber-200 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={newPassInput.trim().length < 4 || savingId === activePlayer.id}
                        className="cursor-pointer rounded border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 font-mono-tech text-[10px] font-bold text-amber-300 uppercase hover:bg-amber-500/25 disabled:opacity-45"
                      >
                        Задать пароль
                      </button>
                    </form>
                  </div>
                </div>

                {/* S.T.A.G. LOCATION TRACE SCALE CONTROL */}
                {(() => {
                  const trace = getStagTraceInfo(
                    activePlayer.hackerFlag,
                    activePlayer.hackerAttempts,
                    activePlayer.lastHackerAt,
                    adminNowMs
                  );
                  const currentStep = Math.round(trace.percent / 25);
                  return (
                    <div
                      className={`rounded border p-4 ${
                        trace.isDispatched
                          ? 'border-red-500/70 bg-red-950/35'
                          : trace.percent > 0
                            ? 'border-amber-500/45 bg-amber-950/15'
                            : 'border-slate-800 bg-black/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono-tech flex items-center gap-1.5 text-[11px] font-bold text-red-300 uppercase">
                          <Radar className="h-3.5 w-3.5" />
                          <span>Шкала пеленгации / поиска игрока (S.T.A.G.)</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {trace.percent > 0 && (
                            <span className="rounded border border-amber-500/50 bg-black/50 px-2 py-0.5 font-mono-tech text-[10px] text-amber-200">
                              ⏳ −25% через {trace.countdownText}
                            </span>
                          )}
                          <span
                            className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                              trace.isDispatched
                                ? 'animate-pulse border-red-400 bg-red-600 text-white'
                                : trace.percent >= 75
                                  ? 'border-red-500/60 bg-red-600/25 text-red-200'
                                  : trace.percent > 0
                                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {trace.stageLabel}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                        {[25, 50, 75, 100].map((stepPct) => {
                          const active = trace.percent >= stepPct;
                          const stepIdx = stepPct / 25;
                          return (
                            <button
                              key={stepPct}
                              type="button"
                              disabled={savingId === activePlayer.id}
                              onClick={() =>
                                void handleSetStagTrace(activePlayer, stepIdx)
                              }
                              title={`Установить пеленг ${stepPct}%`}
                              className={`cursor-pointer rounded border px-1.5 py-1 text-center font-mono-tech text-[10px] font-bold transition-all disabled:opacity-50 ${
                                active
                                  ? stepPct === 100
                                    ? 'border-red-400 bg-red-600 text-white shadow-[0_0_8px_rgba(239,68,68,0.5)]'
                                    : 'border-red-500/70 bg-red-600/40 text-red-100 hover:bg-red-600/55'
                                  : 'border-slate-800 bg-black/50 text-slate-500 hover:border-slate-600 hover:text-slate-300'
                              }`}
                            >
                              {stepPct}%
                            </button>
                          );
                        })}
                      </div>

                      <p className="mt-2 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                        {trace.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={currentStep <= 0 || savingId === activePlayer.id}
                            onClick={() =>
                              void handleSetStagTrace(activePlayer, currentStep - 1)
                            }
                            className="cursor-pointer rounded border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-[11px] font-bold text-emerald-300 uppercase hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            −25% (Ослабить)
                          </button>
                          <button
                            type="button"
                            disabled={currentStep >= 4 || savingId === activePlayer.id}
                            onClick={() =>
                              void handleSetStagTrace(activePlayer, currentStep + 1)
                            }
                            className="cursor-pointer rounded border border-red-500/60 bg-red-600/25 px-3 py-1.5 font-mono-tech text-[11px] font-bold text-red-200 uppercase hover:bg-red-600/40 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            +25% (Усилить поиск)
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          {[
                            { step: 0, label: '0% Сброс' },
                            { step: 1, label: '25%' },
                            { step: 2, label: '50%' },
                            { step: 3, label: '75%' },
                            { step: 4, label: '100% Выезд' },
                          ].map((preset) => (
                            <button
                              key={preset.step}
                              type="button"
                              disabled={savingId === activePlayer.id}
                              onClick={() =>
                                void handleSetStagTrace(activePlayer, preset.step)
                              }
                              className={`cursor-pointer rounded border px-2 py-1 font-mono-tech text-[10px] font-semibold uppercase disabled:opacity-50 ${
                                currentStep === preset.step
                                  ? preset.step === 0
                                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                                    : 'border-red-400 bg-red-600/40 text-white'
                                  : 'border-slate-700 bg-black/50 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* RP ORDERS, ADMIN NOTES, TAGS & HACKER BADGE */}
                <form
                  onSubmit={handleSavePlayerMeta}
                  className="space-y-3 rounded border border-cyan-500/35 bg-cyan-950/10 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono-tech flex items-center gap-1.5 text-[11px] font-bold text-cyan-300 uppercase">
                      <Mail className="h-3.5 w-3.5" />
                      <span>Личный приказ, заметка админа, теги и лычка «ВЗЛОМЩИК»</span>
                    </div>
                    {activePlayer.hackerFlag && (() => {
                      const tr = getStagTraceInfo(
                        activePlayer.hackerFlag,
                        activePlayer.hackerAttempts,
                        activePlayer.lastHackerAt,
                        adminNowMs
                      );
                      if (tr.percent <= 0) return null;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-bold ${
                            tr.isDispatched
                              ? 'animate-pulse border-red-400 bg-red-600 text-white'
                              : 'border-red-500/60 bg-red-600/25 text-red-200'
                          }`}
                        >
                          <Skull className="h-3 w-3" />
                          <span>
                            ВЗЛОМЩИК · ПЕЛЕНГ {tr.percent}%
                            {tr.isDispatched ? ' (ОТПРАВЛЯТЬ ОТРЯД S.T.A.G.!)' : ''}
                          </span>
                        </span>
                      );
                    })()}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                        Скрытая заметка (видят только админы)
                      </label>
                      <input
                        type="text"
                        value={adminNoteInput}
                        onChange={(e) => setAdminNoteInput(e.target.value)}
                        placeholder="Например: Лидер «Рассвета», проверить..."
                        className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="font-mono-tech mb-1 flex items-center gap-1 text-[10px] text-slate-400 uppercase">
                        <Tag className="h-3 w-3" />
                        <span>Теги / звания (через запятую)</span>
                      </label>
                      <input
                        type="text"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        placeholder="Куратор, Разведка, ВЗЛОМЩИК"
                        className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-cyan-200 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                      Личный РП-приказ / сообщение (покажется только этому игроку сверху)
                    </label>
                    <input
                      type="text"
                      value={personalMsgInput}
                      onChange={(e) => setPersonalMsgInput(e.target.value)}
                      placeholder="Например: Прибыть в квадрат D-4 к 20:00 без оружия..."
                      className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-200 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 font-mono-tech text-[11px] text-red-300">
                      <input
                        type="checkbox"
                        checked={hackerFlagInput}
                        onChange={(e) => setHackerFlagInput(e.target.checked)}
                        className="h-4 w-4 accent-red-500"
                      />
                      <span>Метка «ВЗЛОМЩИК» (провален взлом CMD)</span>
                    </label>

                    <button
                      type="submit"
                      disabled={savingId === activePlayer.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-cyan-600 px-3.5 py-1.5 font-mono-tech text-[11px] font-bold text-slate-950 uppercase hover:bg-cyan-500"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Сохранить данные игрока</span>
                    </button>
                  </div>
                </form>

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
                </>
                )}

                {/* BANS SECTION */}
                {!isAdminRole(activePlayer.role) && !targetIsSuperAdmin && (
                  <div className="rounded border border-red-500/35 bg-red-950/15 p-4">
                    <div className="font-mono-tech mb-2.5 flex items-center gap-1.5 text-[11px] font-bold text-red-300 uppercase">
                      <Ban className="h-3.5 w-3.5" />
                      <span>Блокировки (Аккаунт / IP / Устройство)</span>
                    </div>

                    <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={banReasonInput}
                        onChange={(e) => setBanReasonInput(e.target.value)}
                        placeholder="Причина бана (покажется игроку на экране блокировки)..."
                        className="font-mono-tech flex-1 rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-red-400 focus:outline-none"
                      />
                      <select
                        value={banHours}
                        onChange={(e) => setBanHours(Number(e.target.value))}
                        className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-amber-200 focus:border-red-400 focus:outline-none"
                      >
                        <option value={0}>Навсегда</option>
                        <option value={1}>На 1 час</option>
                        <option value={24}>На 24 часа</option>
                        <option value={72}>На 3 дня</option>
                        <option value={168}>На 7 дней</option>
                      </select>
                    </div>

                    {isAccountBanActive(activePlayer) && activePlayer.banUntil && (
                      <div className="mb-3 flex items-center gap-1.5 font-mono-tech text-[11px] text-amber-300">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          Временный бан до: {formatDateTime(activePlayer.banUntil)}
                        </span>
                      </div>
                    )}

                    <div className="grid gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={savingId === activePlayer.id}
                        onClick={() => void handleToggleAccountBan(activePlayer)}
                        className={`cursor-pointer rounded border px-3 py-2 font-mono-tech text-[11px] font-bold uppercase ${
                          isAccountBanActive(activePlayer)
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                            : 'border-red-500/50 bg-red-600/25 text-red-200 hover:bg-red-600/40'
                        }`}
                      >
                        {isAccountBanActive(activePlayer) ? 'Разбанить аккаунт' : 'Бан аккаунта'}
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
                  {activePlayer.unlockedState.quantumTrapUsed &&
                    !activePlayer.unlockedState.quantum && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded border border-red-500/45 bg-red-950/30 px-3 py-2 font-mono-tech text-[11px] text-red-200">
                        <span>
                          QIT-06: игрок уже ввёл пароль, но провалил ловушку (повторный
                          ввод заблокирован)
                        </span>
                        <button
                          type="button"
                          disabled={savingId === activePlayer.id}
                          onClick={() => {
                            const next = { ...activePlayer.unlockedState };
                            delete next.quantumTrapUsed;
                            void applyPlayerState(activePlayer, next);
                          }}
                          className="cursor-pointer rounded border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 uppercase hover:bg-amber-500/30 disabled:opacity-50"
                        >
                          Вернуть попытку
                        </button>
                      </div>
                    )}
                </div>

                {/* Factions & Members */}
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-semibold text-amber-300 uppercase">
                    Группировки и бойцы
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {ISLAND_FACTION_META.map((fac) => {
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
                    {ISLAND_STASH_META.map((st) => {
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded border border-slate-800 bg-black/40 p-0.5 font-mono-tech text-[10px]">
                <span className="px-1.5 text-slate-500">Лимит:</span>
                {[200, 500, 1000].map((lim) => (
                  <button
                    key={lim}
                    type="button"
                    onClick={() => {
                      eventLimitRef.current = lim;
                      setEventLimit(lim);
                      void fetchAllEventsAdmin(lim).then((r) => {
                        if (!r.error) setEvents(r.events);
                      });
                    }}
                    className={`cursor-pointer rounded px-2 py-0.5 ${
                      eventLimit === lim
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lim}
                  </button>
                ))}
              </div>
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
                        {ev.targetKey.startsWith('MILITARY_HACK:') ? (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                            ВОЕННЫЙ ВЗЛОМ 6/6
                          </span>
                        ) : (
                          EVENT_LABELS[ev.eventType]
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-300">
                        {ev.targetKey.startsWith('MILITARY_HACK:')
                          ? `Фотоархив / ${ev.targetKey.replace('MILITARY_HACK:', '')}`
                          : ev.targetKey}
                      </td>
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

          {/* Бесплатный тариф Supabase: лимит 500 МБ БД и очистка логов */}
          <div className="rounded border border-cyan-500/35 bg-cyan-950/15 p-4 text-xs leading-relaxed text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[11px] font-bold text-cyan-300 uppercase">
                  Нагрузка на бесплатный тариф Supabase (500 МБ БД / 5 ГБ трафика)
                </div>
                <p className="mt-1 text-slate-400">
                  {dbFootprint?.ok
                    ? `Занято в БД: ${dbFootprint.dbMb ?? 0} МБ из 500 МБ · Аккаунтов: ${dbFootprint.profilesCount ?? 0} · Событий в журнале: ${dbFootprint.eventsCount ?? 0} · Сообщений КПК: ${dbFootprint.messagesCount ?? 0}`
                    : 'Чтобы видеть точный размер БД и чистить старые логи прямо из админки, выполните supabase/migration_v25_free_tier_optimization.sql в Supabase SQL Editor.'}
                </p>
              </div>
              <button
                type="button"
                disabled={pruningLogs}
                onClick={async () => {
                  setPruningLogs(true);
                  setErrorMsg('');
                  setStatusMsg('');
                  try {
                    const res = await adminPruneOldLogs(14);
                    if (!res.ok) {
                      setErrorMsg(
                        res.error ??
                          'Ошибка очистки (проверьте выполнение migration_v25_free_tier_optimization.sql).'
                      );
                    } else {
                      setStatusMsg(
                        `Очистка выполнена: удалено старых событий (${res.deletedEvents ?? 0}) и сообщений КПК (${res.deletedMessages ?? 0}) старше 14 дней.`
                      );
                      await loadData();
                    }
                  } finally {
                    setPruningLogs(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 font-mono-tech text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{pruningLogs ? 'Очистка...' : 'Очистить логи старше 14 дн.'}</span>
              </button>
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
        <div className="space-y-5">
          {/* ONE-TIME KEYS */}
          <div className="space-y-3 rounded-md border border-purple-500/35 bg-purple-950/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <div className="font-mono-tech flex items-center gap-2 text-xs font-bold text-purple-300 uppercase">
                  <Ticket className="h-4 w-4" />
                  <span>Одноразовые ключи доступа (защита от слива в Discord)</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Сгенерируйте ключ для конкретного схрона, группировки или раздела —
                  после N активаций он автоматически сгорает.
                </p>
              </div>
              <button
                type="button"
                onClick={generateRandomOtk}
                className="cursor-pointer rounded border border-purple-500/45 bg-purple-500/15 px-3 py-1.5 font-mono-tech text-[11px] text-purple-200 hover:bg-purple-500/25"
              >
                Сгенерировать код
              </button>
            </div>

            <form onSubmit={handleCreateOtk} className="grid gap-2.5 sm:grid-cols-12">
              <select
                value={otkScope}
                onChange={(e) => {
                  const s = e.target.value as 'section' | 'faction' | 'member' | 'stash';
                  setOtkScope(s);
                  setOtkTargetId(
                    s === 'stash'
                      ? 'stash-01'
                      : s === 'faction'
                        ? 'faction-01'
                        : s === 'member'
                          ? 'f1-m1'
                          : 'docs'
                  );
                }}
                className="font-mono-tech rounded border border-slate-700 bg-black/70 px-2.5 py-2 text-xs text-slate-200 sm:col-span-2"
              >
                <option value="stash">Схрон</option>
                <option value="section">Раздел</option>
                <option value="faction">Группировка</option>
                <option value="member">Боец</option>
              </select>

              <select
                value={otkTargetId}
                onChange={(e) => setOtkTargetId(e.target.value)}
                className="font-mono-tech rounded border border-slate-700 bg-black/70 px-2.5 py-2 text-xs text-emerald-300 sm:col-span-3"
              >
                {otkScope === 'stash' &&
                  ISLAND_STASH_META.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} ({s.id})
                    </option>
                  ))}
                {otkScope === 'section' &&
                  SECTION_LABELS.map((sec) => (
                    <option key={sec.key} value={sec.key}>
                      {sec.label} ({sec.key})
                    </option>
                  ))}
                {otkScope === 'faction' &&
                  ISLAND_FACTION_META.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} ({f.name})
                    </option>
                  ))}
                {otkScope === 'member' &&
                  ISLAND_FACTION_META.flatMap((f) => f.members).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.callsign} ({m.id})
                    </option>
                  ))}
              </select>

              <input
                type="text"
                value={otkCode}
                onChange={(e) => setOtkCode(e.target.value)}
                placeholder="Код (напр. OTK-7X92AB)"
                required
                className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-amber-200 uppercase sm:col-span-3"
              />

              <input
                type="number"
                min={1}
                max={999}
                value={otkMaxUses}
                onChange={(e) => setOtkMaxUses(Math.max(1, Number(e.target.value)))}
                title="Макс. использований"
                className="font-mono-tech rounded border border-slate-700 bg-black/70 px-2.5 py-2 text-xs text-white sm:col-span-1"
              />

              <input
                type="text"
                value={otkNote}
                onChange={(e) => setOtkNote(e.target.value)}
                placeholder="Заметка..."
                className="font-mono-tech rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-300 sm:col-span-2"
              />

              <button
                type="submit"
                disabled={savingId === 'otk-create'}
                className="cursor-pointer rounded bg-purple-600 px-3 py-2 font-mono-tech text-xs font-bold text-white uppercase hover:bg-purple-500 sm:col-span-1"
              >
                +
              </button>
            </form>

            {oneTimeKeys.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {oneTimeKeys.map((k) => {
                  const exhausted = k.usesCount >= k.maxUses;
                  return (
                    <div
                      key={k.code}
                      className={`flex items-center justify-between gap-2 rounded border p-2.5 font-mono-tech text-[11px] ${
                        exhausted
                          ? 'border-slate-800 bg-black/30 opacity-55'
                          : 'border-purple-500/40 bg-black/55'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-amber-300">{k.code}</div>
                        <div className="truncate text-[10px] text-slate-400">
                          {k.scope}:{k.targetId} · Исп: {k.usesCount}/{k.maxUses}
                        </div>
                        {k.note && (
                          <div className="truncate text-[10px] text-slate-500">{k.note}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void adminDeleteOneTimeKey(k.code).then(() => void loadData())
                        }
                        className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-400 hover:border-red-500/50 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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

            {/* Hidden Tabs */}
            <div className="rounded border border-purple-500/35 bg-purple-950/15 p-4">
              <div className="font-mono-tech mb-2 flex items-center gap-2 text-xs font-bold text-purple-300 uppercase">
                <EyeOff className="h-4 w-4" />
                <span>Временно скрыть вкладки от обычных игроков</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {(
                  [
                    { id: 'people', label: 'Досье' },
                    { id: 'audio', label: 'Аудиозаписи' },
                    { id: 'photos', label: 'Фотоархив' },
                    { id: 'docs', label: 'Документы' },
                    { id: 'classification', label: 'Классификация' },
                    { id: 'registry', label: 'Сводный реестр' },
                    { id: 'island', label: 'Карта и группировки' },
                    { id: 'stashes', label: 'Схроны' },
                    { id: 'messenger', label: 'КПК-связь' },
                    { id: 'contracts', label: 'Контракты / S.T.A.G.' },
                    { id: 'radio', label: 'Радиоэфир' },
                    { id: 'achievements', label: 'Достижения и лидеры' },
                    { id: 'help', label: 'Памятка и правила' },
                  ] as const
                ).map((t) => {
                  const hidden = siteDraft.hiddenTabs.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-2 font-mono-tech text-[11px] ${
                        hidden
                          ? 'border-red-500/50 bg-red-500/15 text-red-200'
                          : 'border-slate-800 bg-black/45 text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={hidden}
                        onChange={(e) => {
                          setSiteDraft((prev) => ({
                            ...prev,
                            hiddenTabs: e.target.checked
                              ? [...prev.hiddenTabs, t.id]
                              : prev.hiddenTabs.filter((x) => x !== t.id),
                          }));
                        }}
                        className="accent-red-500"
                      />
                      <span className="truncate">{t.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="rounded border border-amber-500/35 bg-amber-950/15 p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={!siteDraft.hiddenTabs.includes(REVEAL_SPOILERS_TAB_FLAG)}
                  onChange={(e) => {
                    const hideMode = e.target.checked;
                    setSiteDraft((prev) => ({
                      ...prev,
                      hiddenTabs: hideMode
                        ? prev.hiddenTabs.filter((x) => x !== REVEAL_SPOILERS_TAB_FLAG)
                        : [...prev.hiddenTabs, REVEAL_SPOILERS_TAB_FLAG],
                    }));
                  }}
                  className="mt-0.5 accent-amber-500"
                />
                <div>
                  <div className="font-mono-tech text-xs font-bold text-amber-200 uppercase">
                    Скрывать фотоархив персонала/мутантов, сотрудников и мутантов от игроков
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Когда включено (по умолчанию): обычные игроки видят только безопасный базовый
                    минимум (9 фото локаций/камер, 1 запись дирекции и 4 базовых пациента, без
                    высших мутаций и портретов персонала). Администратор всегда видит все файлы.
                  </div>
                </div>
              </label>
            </div>

            <div className="rounded border border-rose-500/40 bg-rose-950/15 p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={siteDraft.quantumTrapEnabled}
                  onChange={(e) =>
                    setSiteDraft((prev) => ({
                      ...prev,
                      quantumTrapEnabled: e.target.checked,
                    }))
                  }
                  className="mt-0.5 accent-rose-500"
                />
                <div>
                  <div className="font-mono-tech text-xs font-bold text-rose-200 uppercase">
                    Ивент-ловушка S.T.A.G. на «Квантовые опыты» (QIT-06)
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Когда включено (по умолчанию для ивента 19.12): после ввода верного пароля
                    раздел не открывается сразу — срабатывает тревога перешифровки S.T.A.G., и
                    игрок обязан пройти 3 мини-игры взлома (CMD-перехват), чтобы получить доступ.
                  </div>
                </div>
              </label>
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
                      'Ник / Позывной',
                      'Steam-ник',
                      'SteamID64',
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
                        p.steamName ?? '',
                        p.steamId ?? '',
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

          {/* Radar & Server Progress */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-red-500/35 bg-[#0a0f14] p-4">
              <div className="font-mono-tech mb-2.5 flex items-center gap-2 text-xs font-bold text-red-300 uppercase">
                <Radar className="h-4 w-4" />
                <span>
                  Радар взломщиков и перебора паролей (ВЗЛОМЩИКОВ: {serverStats.hackersCount})
                </span>
              </div>
              {radarPlayers.length === 0 ? (
                <div className="py-6 text-center font-mono-tech text-xs text-slate-500">
                  Подозрительной активности не зафиксировано.
                </div>
              ) : (
                <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                  {radarPlayers.slice(0, 15).map(({ player, fails }) => {
                    const tr = getStagTraceInfo(
                      player.hackerFlag,
                      player.hackerAttempts,
                      player.lastHackerAt,
                      adminNowMs
                    );
                    const step = Math.round(tr.percent / 25);
                    return (
                      <div
                        key={player.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-black/45 px-3 py-2 font-mono-tech text-xs hover:border-red-500/45"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlayerId(player.id);
                            setSubTab('players');
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-2 text-left"
                        >
                          <span className="font-bold text-white hover:underline">
                            {player.username}
                          </span>
                          {tr.percent > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                                tr.isDispatched
                                  ? 'border-red-400 bg-red-600 text-white'
                                  : 'border-red-500/60 bg-red-600/25 text-red-200'
                              }`}
                            >
                              <Skull className="h-2.5 w-2.5" />
                              <span>
                                РОЗЫСК {tr.percent}% ({tr.countdownText})
                                {tr.isDispatched ? ' ВЫЕЗД S.T.A.G.!' : ''}
                              </span>
                            </span>
                          )}
                          <span className="text-[11px] text-amber-300">Ошибок: {fails}</span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={step <= 0 || savingId === player.id}
                            onClick={() => void handleSetStagTrace(player, step - 1)}
                            title="Понизить пеленг на 25%"
                            className="cursor-pointer rounded border border-emerald-500/45 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            −25%
                          </button>
                          <button
                            type="button"
                            disabled={step >= 4 || savingId === player.id}
                            onClick={() => void handleSetStagTrace(player, step + 1)}
                            title="Повысить пеленг на 25%"
                            className="cursor-pointer rounded border border-red-500/50 bg-red-600/20 px-2 py-0.5 text-[10px] font-bold text-red-200 hover:bg-red-600/35 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            +25%
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-md border border-slate-800 bg-[#0a0f14] p-4">
              <div className="font-mono-tech mb-2.5 text-xs font-bold text-emerald-300 uppercase">
                Прогресс по серверу (игроков: {serverStats.totalPlayers})
              </div>
              <div className="space-y-2">
                {serverStats.sections.map((sec) => (
                  <div key={sec.key} className="font-mono-tech text-[11px]">
                    <div className="flex justify-between text-slate-300">
                      <span>{sec.label}</span>
                      <span className="text-emerald-400">
                        {sec.count} / {serverStats.totalPlayers} ({sec.pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-900">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${sec.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FACTIONS & MEMBERS EDITOR TAB */}
      {subTab === 'factions' && (
        <form
          onSubmit={handleSaveFactionMember}
          className="space-y-4 rounded-md border border-slate-800 bg-[#0a0f14] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="font-mono-tech text-xs font-bold text-emerald-300 uppercase">
                Редактор участников группировок (protected_sections → island_factions)
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Позволяет редактировать и добавлять бойцов прямо в закрытую базу Supabase. Один раз
                выполните <code className="text-emerald-300">supabase/migration_v17_faction_member_editor.sql</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateNewFactionMember}
              className="cursor-pointer rounded border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 font-mono-tech text-xs font-bold text-emerald-200 uppercase hover:bg-emerald-500/25"
            >
              + Новый боец в группировку
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Группировка
              </label>
              <select
                value={editFactionId}
                onChange={(e) => {
                  const nextFacId = e.target.value;
                  setEditFactionId(nextFacId);
                  const fac = loreBundle.islandFactions.find((f) => f.id === nextFacId);
                  if (fac && fac.members[0]) {
                    setEditMemberId(fac.members[0].id);
                  } else {
                    const meta = ISLAND_FACTION_META.find((f) => f.id === nextFacId);
                    if (meta?.members[0]) setEditMemberId(meta.members[0].id);
                  }
                }}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              >
                {(loreBundle.islandFactions.length > 0
                  ? loreBundle.islandFactions
                  : ISLAND_FACTION_META
                ).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Название группировки
              </label>
              <input
                type="text"
                value={editFactionName}
                onChange={(e) => setEditFactionName(e.target.value)}
                placeholder="Лагерь Выживших [LV]"
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Боец / ID слота
              </label>
              <select
                value={editMemberId}
                onChange={(e) => setEditMemberId(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-amber-200"
              >
                {(() => {
                  const fac = loreBundle.islandFactions.find((f) => f.id === editFactionId);
                  const list = fac
                    ? fac.members
                    : ISLAND_FACTION_META.find((f) => f.id === editFactionId)?.members ?? [];
                  const hasCurrent = list.some((m) => m.id === editMemberId);
                  return (
                    <>
                      {list.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} — {m.callsign}
                        </option>
                      ))}
                      {!hasCurrent && editMemberId && (
                        <option value={editMemberId}>{editMemberId} — [Новый участник]</option>
                      )}
                    </>
                  );
                })()}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Позывной *
              </label>
              <input
                type="text"
                required
                value={editCallsign}
                onChange={(e) => setEditCallsign(e.target.value)}
                placeholder="Койоль"
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Путь к фото (напр. images/faction-lv-koyol.jpg)
              </label>
              <input
                type="text"
                value={editPhoto}
                onChange={(e) => setEditPhoto(e.target.value)}
                placeholder="images/faction-lv-koyol.jpg"
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-cyan-200"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Личный пароль досье (оставьте как есть, если не меняете)
              </label>
              <input
                type="text"
                value={editDossierPass}
                onChange={(e) => setEditDossierPass(e.target.value)}
                placeholder="Личный пароль в vault_passwords..."
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-amber-200"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                ФИО / Имя
              </label>
              <input
                type="text"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Должность / Роль
              </label>
              <input
                type="text"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Статус
              </label>
              <input
                type="text"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                placeholder="АКТИВЕН"
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Выносливость
              </label>
              <input
                type="text"
                value={editStatEndurance}
                onChange={(e) => setEditStatEndurance(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Стрельба
              </label>
              <input
                type="text"
                value={editStatShooting}
                onChange={(e) => setEditStatShooting(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Скрытность
              </label>
              <input
                type="text"
                value={editStatStealth}
                onChange={(e) => setEditStatStealth(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
                Выживание / Медицина
              </label>
              <input
                type="text"
                value={editStatSurvival}
                onChange={(e) => setEditStatSurvival(e.target.value)}
                className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-300"
              />
            </div>
          </div>

          <div>
            <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
              Снаряжение и вооружение
            </label>
            <textarea
              rows={2}
              value={editEquipment}
              onChange={(e) => setEditEquipment(e.target.value)}
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-200"
            />
          </div>

          <div>
            <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
              Информация и биография (квента)
            </label>
            <textarea
              rows={8}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-slate-200"
            />
          </div>

          <div>
            <label className="font-mono-tech mb-1 block text-[10px] text-slate-400 uppercase">
              Примечание
            </label>
            <textarea
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="font-mono-tech w-full rounded border border-slate-700 bg-black/70 px-3 py-2 text-xs text-emerald-200"
            />
          </div>

          <button
            type="submit"
            disabled={savingId === 'faction-member'}
            className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-4 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savingId === 'faction-member'
                ? 'Сохранение...'
                : 'Сохранить участника группировки в базу'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
