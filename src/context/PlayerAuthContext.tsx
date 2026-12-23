import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AccessBanInfo,
  consumeSteamAuthCallbackFromUrl,
  createEmptyUnlockState,
  DEFAULT_SITE_SETTINGS,
  EMPTY_PROTECTED_LORE_BUNDLE,
  fetchLoreBundleForPlayerAdmin,
  fetchMyFailCount,
  fetchSiteSettings,
  fetchUnlockedLoreBundle,
  getCurrentSessionProfile,
  getLocalPlayerNotesFallback,
  isAdminRole,
  isSuperAdminProfile,
  loginPlayer,
  logoutPlayer,
  logPasswordEvent,
  PersistedUnlockState,
  PlayerProfile,
  ProtectedLoreBundle,
  recordHackCascadeStats,
  reduceStagTraceViaHack,
  registerPlayer,
  reportCmdHackFail,
  saveMyPlayerNotes,
  saveMyUnlocks,
  setMyRpCallsign,
  SiteSettings,
  startSteamLogin,
  syncStagTraceDecay,
  UnlockEventType,
  UnlockScope,
  unlockSectionViaHack,
  verifyAndUnlockPassword,
  VerifyUnlockResult,
} from '../services/playerAuthService';
import { ISLAND_FACTION_META, ISLAND_STASH_META } from '../config/islandFactionsData';
import { getStagTraceInfo } from '../utils/stagTrace';
import { tapeSynth } from '../utils/tapeSynth';
import {
  PasswordCheckOverlay,
  PasswordOverlayState,
} from '../components/terminal/PasswordCheckOverlay';

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const TARGET_LABEL_MAP: Record<string, string> = {
  terminal: 'Терминал АРМ-04 «Горизонт»',
  staff: 'Досье: Сотрудники S.T.A.G.',
  patients: 'Досье: Подопытные',
  special: 'Досье: Особый надзор',
  audio: 'Аудиозаписи лаборатории',
  photos: 'Фотоархив',
  docs: 'Секретные документы',
  registry: 'Сводный реестр дампа',
  quantum: 'Квантовые опыты (Архив 04)',
  island: 'Карта и группировки острова',
  stashes: 'Архив схронов',
  area42: 'Сектор 42 (Invictus)',
};

function formatTargetLabel(scope: UnlockScope, targetId: string, logTargetKey: string): string {
  if (TARGET_LABEL_MAP[targetId]) return TARGET_LABEL_MAP[targetId];
  if (scope === 'stash') return `Схрон (${logTargetKey})`;
  if (scope === 'faction') return `Группировка (${logTargetKey})`;
  if (scope === 'member') return `Участник группировки (${logTargetKey})`;
  if (scope === 'docs_cmd') return 'Документы (CMD)';
  if (scope === 'stash_global') return 'Раздел схронов';
  return logTargetKey || targetId;
}

const AUTO_KEYS_HEADER = '=== ПОДОШЕДШИЕ ПАРОЛИ (АВТОЗАПИСЬ КПК) ===';

function appendKeyToPlayerNotesText(
  existingNotes: string,
  targetName: string,
  enteredKey: string
): string | null {
  const cleanKey = enteredKey.trim();
  if (!cleanKey) return null;
  const dedupeSig = `${targetName} → ${cleanKey}`;
  if (existingNotes.includes(dedupeSig)) return null;

  const stamp = new Date().toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const newLine = `[${stamp}] ${dedupeSig}`;

  const trimmed = existingNotes.trimEnd();
  let updated: string;
  if (!trimmed) {
    updated = `${AUTO_KEYS_HEADER}\n${newLine}`;
  } else if (trimmed.includes(AUTO_KEYS_HEADER)) {
    updated = `${trimmed}\n${newLine}`;
  } else {
    updated = `${trimmed}\n\n${AUTO_KEYS_HEADER}\n${newLine}`;
  }

  return updated.slice(0, 6000);
}

export interface SuspicionToast {
  id: number;
  message: string;
  percent: number;
}

interface PlayerAuthContextValue {
  profile: PlayerProfile | null;
  realProfile: PlayerProfile | null;
  impersonatedPlayer: PlayerProfile | null;
  startImpersonatingPlayer: (player: PlayerProfile) => void;
  stopImpersonatingPlayer: () => void;
  accessBan: AccessBanInfo;
  siteSettings: SiteSettings;
  failCount: number;
  adminPreviewAsPlayer: boolean;
  setAdminPreviewAsPlayer: (val: boolean) => void;
  effectiveIsAdmin: boolean;
  effectiveIsSuperAdmin: boolean;
  loading: boolean;
  steamAuthError: string | null;
  clearSteamAuthError: () => void;
  suspicionToast: SuspicionToast | null;
  dismissSuspicionToast: () => void;
  login: (username: string, password: string) => Promise<{ error?: string }>;
  register: (username: string, password: string) => Promise<{ error?: string }>;
  loginWithSteam: () => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: (opts?: { light?: boolean }) => Promise<void>;
  refreshSiteSettings: () => Promise<void>;
  updateUnlockState: (
    updater: (prev: PersistedUnlockState) => PersistedUnlockState
  ) => void;
  verifyUnlock: (input: {
    scope: UnlockScope;
    targetId: string;
    enteredPassword: string;
    logTargetKey: string;
    fallbackAllowedPasswords?: string[];
    fallbackStashMap?: { id: string; code: string; password: string }[];
    trapOnly?: boolean;
  }) => Promise<VerifyUnlockResult>;
  recordAttempt: (input: {
    eventType: UnlockEventType;
    targetKey: string;
    enteredPassword: string;
    success: boolean;
  }) => void;
  flagCmdHackerFail: (reason: string) => Promise<void>;
  unlockSectionByHack: (
    sectionId: 'terminal' | 'docs' | 'staff' | 'patients' | 'special' | 'audio' | 'photos' | 'island' | 'stashes' | 'registry' | 'quantum',
    opts?: { perfect?: boolean; isGhost?: boolean }
  ) => Promise<{ reducedSteps: number; newTracePercent: number }>;
  rewardStagTraceMasking: (
    steps: number,
    reason: string,
    opts?: { isGhost?: boolean }
  ) => Promise<{ newTracePercent: number }>;
  trackFileOpen: (fileKey: string, label?: string) => void;
  savePlayerNotes: (notes: string) => Promise<{ error?: string }>;
  setMyCallsign: (callsign: string) => Promise<{ error?: string }>;
  loreBundle: ProtectedLoreBundle;
  loreLoading: boolean;
  loreError: string | null;
  refreshLoreBundle: (force?: boolean) => Promise<void>;
}

const FILE_BURST_WINDOW_MS = 12_000;
const FILE_BURST_THRESHOLD = 5;
const FILE_BURST_COOLDOWN_MS = 10_000;

const PlayerAuthContext = createContext<PlayerAuthContextValue | null>(null);

export function PlayerAuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [accessBan, setAccessBan] = useState<AccessBanInfo>({ banned: false });
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [failCount, setFailCount] = useState(0);
  const [adminPreviewAsPlayer, setAdminPreviewAsPlayer] = useState(false);
  const [impersonatedPlayer, setImpersonatedPlayer] = useState<PlayerProfile | null>(null);
  const [steamAuthError, setSteamAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [suspicionToast, setSuspicionToast] = useState<SuspicionToast | null>(null);
  const [passwordOverlay, setPasswordOverlay] = useState<PasswordOverlayState | null>(null);
  const [loreBundle, setLoreBundle] = useState<ProtectedLoreBundle>(
    EMPTY_PROTECTED_LORE_BUNDLE
  );
  const [loreLoading, setLoreLoading] = useState(false);
  const [loreError, setLoreError] = useState<string | null>(null);

  const recentFileOpensRef = useRef<{ key: string; ts: number }[]>([]);
  const lastOpenedFileKeyRef = useRef<string | null>(null);
  const lastBurstFlagAtRef = useRef<number>(0);
  const lastDecaySyncAtRef = useRef<number>(0);

  const activeViewProfile =
    impersonatedPlayer && isAdminRole(profile?.role) ? impersonatedPlayer : profile;
  const isImpersonating = Boolean(impersonatedPlayer && isAdminRole(profile?.role));

  const effectiveIsSuperAdmin =
    isSuperAdminProfile(profile) && !adminPreviewAsPlayer && !isImpersonating;
  const effectiveIsAdmin =
    isAdminRole(profile?.role) && !adminPreviewAsPlayer && !isImpersonating;

  const startImpersonatingPlayer = useCallback(
    (target: PlayerProfile) => {
      if (!isAdminRole(profile?.role)) return;
      setImpersonatedPlayer(target);
      setAdminPreviewAsPlayer(false);
    },
    [profile?.role]
  );

  const stopImpersonatingPlayer = useCallback(() => {
    setImpersonatedPlayer(null);
  }, []);

  const dismissSuspicionToast = useCallback(() => {
    setSuspicionToast(null);
  }, []);

  useEffect(() => {
    if (!suspicionToast) return;
    const t = window.setTimeout(() => {
      setSuspicionToast((prev) => (prev?.id === suspicionToast.id ? null : prev));
    }, 6500);
    return () => window.clearTimeout(t);
  }, [suspicionToast]);

  const refreshSiteSettings = useCallback(async () => {
    const s = await fetchSiteSettings();
    setSiteSettings(s);
  }, []);

  const clearSteamAuthError = useCallback(() => setSteamAuthError(null), []);

  const refreshProfile = useCallback(async (opts?: { light?: boolean }) => {
    try {
      if (!opts?.light) {
        const steamCb = await consumeSteamAuthCallbackFromUrl();
        if (steamCb.error) {
          setSteamAuthError(steamCb.error);
        }
      }

      const [res, s] = await Promise.all([
        getCurrentSessionProfile({ light: opts?.light }),
        fetchSiteSettings(),
      ]);
      setProfile(res.profile);
      if (!opts?.light) {
        setAccessBan(res.accessBan);
      }
      setSiteSettings(s);
      if (!opts?.light) {
        if (res.profile) {
          const fc = await fetchMyFailCount(res.profile.id);
          setFailCount(fc);
        } else {
          setFailCount(0);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (!profile?.id) return;
    let lastAutoRefreshAt = Date.now();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastAutoRefreshAt = Date.now();
        void refreshProfile({ light: true });
      }
    }, 180_000);
    const onFocus = () => {
      const now = Date.now();
      if (now - lastAutoRefreshAt < 120_000) return;
      lastAutoRefreshAt = now;
      void refreshProfile({ light: true });
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [profile?.id, refreshProfile]);

  // Автоматическая синхронизация остывания пеленгации с сервером, когда таймер шага истекает
  useEffect(() => {
    if (!profile?.id || !profile.hackerFlag || !profile.lastHackerAt) return;
    const checkDecay = async () => {
      const trace = getStagTraceInfo(
        profile.hackerFlag,
        profile.hackerAttempts,
        profile.lastHackerAt
      );
      if (trace.decayedSteps <= 0) return;
      const now = Date.now();
      if (now - lastDecaySyncAtRef.current < 8_000) return;
      lastDecaySyncAtRef.current = now;
      const res = await syncStagTraceDecay(profile.id);
      if (res.changed) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                hackerFlag: Boolean(res.hackerFlag),
                hackerAttempts: res.hackerAttempts ?? 0,
                lastHackerAt: res.lastHackerAt ?? null,
                tags: res.hackerFlag
                  ? prev.tags
                  : prev.tags.filter((t) => t !== 'ВЗЛОМЩИК'),
              }
            : prev
        );
      }
    };
    void checkDecay();
    const id = window.setInterval(() => void checkDecay(), 10_000);
    return () => window.clearInterval(id);
  }, [profile?.id, profile?.hackerFlag, profile?.hackerAttempts, profile?.lastHackerAt]);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await loginPlayer(username, password);
      if (res.accessBan?.banned) {
        setAccessBan(res.accessBan);
        if (res.profile) setProfile(res.profile);
        return { error: res.accessBan.reason ?? res.error ?? 'Доступ заблокирован.' };
      }
      if (res.profile) {
        setAccessBan({ banned: false });
        setProfile(res.profile);
        setAdminPreviewAsPlayer(false);
        setImpersonatedPlayer(null);
        recentFileOpensRef.current = [];
        lastOpenedFileKeyRef.current = null;
        void refreshSiteSettings();
        void fetchMyFailCount(res.profile.id).then(setFailCount);
        return {};
      }
      return { error: res.error ?? 'Ошибка входа' };
    },
    [refreshSiteSettings]
  );

  const register = useCallback(async (username: string, password: string) => {
    const res = await registerPlayer(username, password);
    if (res.accessBan?.banned) {
      setAccessBan(res.accessBan);
      return { error: res.accessBan.reason ?? res.error ?? 'Регистрация заблокирована.' };
    }
    if (res.profile) {
      setAccessBan({ banned: false });
      setProfile(res.profile);
      setFailCount(0);
      recentFileOpensRef.current = [];
      lastOpenedFileKeyRef.current = null;
      return {};
    }
    return { error: res.error ?? 'Ошибка регистрации' };
  }, []);

  const loginWithSteam = useCallback(async () => {
    setSteamAuthError(null);
    const res = await startSteamLogin();
    if (res.error) {
      setSteamAuthError(res.error);
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    await logoutPlayer();
    setProfile(null);
    setFailCount(0);
    setAdminPreviewAsPlayer(false);
    setImpersonatedPlayer(null);
    setSuspicionToast(null);
    recentFileOpensRef.current = [];
    lastOpenedFileKeyRef.current = null;
    const res = await getCurrentSessionProfile();
    setAccessBan(res.accessBan);
  }, []);

  const updateUnlockState = useCallback(
    (updater: (prev: PersistedUnlockState) => PersistedUnlockState) => {
      if (isImpersonating) {
        setImpersonatedPlayer((prev) =>
          prev
            ? {
                ...prev,
                unlockedState: updater(prev.unlockedState ?? createEmptyUnlockState()),
              }
            : prev
        );
        return;
      }
      setProfile((prev) => {
        if (!prev) return prev;
        const nextUnlocks = updater(prev.unlockedState ?? createEmptyUnlockState());
        void saveMyUnlocks(prev.id, nextUnlocks);
        return {
          ...prev,
          unlockedState: nextUnlocks,
        };
      });
    },
    [isImpersonating]
  );

  const flagCmdHackerFail = useCallback(
    async (reason: string, suppressToastAndBeep = false) => {
      if (!profile) return;
      if (isSuperAdminProfile(profile)) return;
      const nowIso = new Date().toISOString();
      const curTrace = getStagTraceInfo(
        profile.hackerFlag,
        profile.hackerAttempts,
        profile.lastHackerAt
      );
      const nextStep = Math.min(4, curTrace.attempts + 1);
      const nextPct = nextStep * 25;

      setFailCount((c) => c + 1);
      setProfile((prev) => {
        if (!prev) return prev;
        const nextTags = prev.tags.includes('ВЗЛОМЩИК')
          ? prev.tags
          : [...prev.tags, 'ВЗЛОМЩИК'];
        return {
          ...prev,
          hackerFlag: true,
          hackerAttempts: nextStep,
          lastHackerAt: nowIso,
          tags: nextTags,
        };
      });

      if (!suppressToastAndBeep) {
        const alertLabel = reason.startsWith('ПАРОЛЬ')
          ? `НЕВЕРНЫЙ ПАРОЛЬ: тревога S.T.A.G.! Пеленгация повышена до ${nextPct}%`
          : reason.startsWith('ФАЙЛЫ')
            ? `ПОДОЗРИТЕЛЬНОЕ СКАЧИВАНИЕ ФАЙЛОВ: слишком быстрый перебор архива! Пеленгация ${nextPct}%`
            : `ПРОВАЛ ВЗЛОМА CMD: сработал протокол S.T.A.G.! Пеленгация ${nextPct}%`;

        setSuspicionToast({
          id: Date.now(),
          message: alertLabel,
          percent: nextPct,
        });

        if (nextPct >= 100) {
          tapeSynth.playCriticalAlarm();
        } else {
          tapeSynth.playAlertBeep();
        }
      }

      const serverRes = await reportCmdHackFail(profile.id, profile.username, reason);
      if (serverRes.ok && typeof serverRes.hackerAttempts === 'number') {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                hackerFlag: true,
                hackerAttempts: serverRes.hackerAttempts!,
                lastHackerAt: serverRes.lastHackerAt ?? prev.lastHackerAt,
              }
            : prev
        );
      }
    },
    [profile]
  );

  const verifyUnlock = useCallback(
    async (input: {
      scope: UnlockScope;
      targetId: string;
      enteredPassword: string;
      logTargetKey: string;
      fallbackAllowedPasswords?: string[];
      fallbackStashMap?: { id: string; code: string; password: string }[];
      trapOnly?: boolean;
    }): Promise<VerifyUnlockResult> => {
      if (!profile) {
        return { ok: false, error: 'Требуется авторизация.' };
      }

      const targetLabel = formatTargetLabel(
        input.scope,
        input.targetId,
        input.logTargetKey
      );

      tapeSynth.playTabSwitch();
      setPasswordOverlay({
        phase: 'checking',
        progress: 24,
        targetLabel,
      });

      const progressTimer = window.setInterval(() => {
        setPasswordOverlay((prev) => {
          if (!prev || prev.phase !== 'checking') return prev;
          return {
            ...prev,
            progress: Math.min(72, prev.progress + 12),
          };
        });
      }, 210);

      const [res] = await Promise.all([
        verifyAndUnlockPassword({
          profile,
          scope: input.scope,
          targetId: input.targetId,
          enteredPassword: input.enteredPassword,
          logTargetKey: input.logTargetKey,
          fallbackAllowedPasswords: input.fallbackAllowedPasswords,
          fallbackStashMap: input.fallbackStashMap,
          trapOnly: input.trapOnly,
        }),
        sleep(1050),
      ]);

      window.clearInterval(progressTimer);

      if (!res.ok) {
        if (res.networkError) {
          setPasswordOverlay(null);
          return res;
        }
        setPasswordOverlay({
          phase: 'failed',
          progress: 58,
          targetLabel,
        });
        tapeSynth.playAlertBeep();
        await sleep(800);
        setPasswordOverlay(null);
        setFailCount((c) => c + 1);
        if (!effectiveIsAdmin && !res.rateLimited) {
          void flagCmdHackerFail(`ПАРОЛЬ: неверный ключ (${input.logTargetKey})`);
        }
        return res;
      }

      if (input.trapOnly) {
        if (res.unlockedState) {
          setProfile((prev) =>
            prev ? { ...prev, unlockedState: res.unlockedState! } : prev
          );
        }
        setPasswordOverlay(null);
        return res;
      }

      // Автоматическая запись подошедшего пароля в КПК-блокнот игрока
      if (input.scope !== 'docs_cmd' && input.enteredPassword.trim()) {
        const effectiveId = res.unlockedId ?? input.targetId;
        let resolvedPlace = targetLabel;
        if (input.scope === 'section' && TARGET_LABEL_MAP[effectiveId]) {
          resolvedPlace = TARGET_LABEL_MAP[effectiveId];
        } else if (input.scope === 'stash' || input.scope === 'stash_global') {
          const stObj = loreBundle.stashes.find((s) => s.id === effectiveId);
          const stMeta = ISLAND_STASH_META.find((s) => s.id === effectiveId);
          resolvedPlace = stObj
            ? `${stObj.code} (${stObj.title})`
            : stMeta
              ? stMeta.code
              : `Схрон (${effectiveId})`;
        } else if (input.scope === 'faction') {
          const facObj = loreBundle.islandFactions.find((f) => f.id === effectiveId);
          const facMeta = ISLAND_FACTION_META.find((f) => f.id === effectiveId);
          resolvedPlace = facObj
            ? `Группировка ${facObj.code} — ${facObj.name}`
            : facMeta
              ? `Группировка ${facMeta.code} — ${facMeta.name}`
              : `Группировка (${effectiveId})`;
        } else if (input.scope === 'member') {
          const memObj = loreBundle.islandFactions
            .flatMap((f) => f.members)
            .find((m) => m.id === effectiveId);
          const memMeta = ISLAND_FACTION_META.flatMap((f) => f.members).find(
            (m) => m.id === effectiveId
          );
          resolvedPlace = memObj
            ? `Боец группировки: ${memObj.callsign}`
            : memMeta
              ? `Боец группировки: ${memMeta.callsign}`
              : `Участник (${effectiveId})`;
        }

        const currentNotesText =
          profile.playerNotes || getLocalPlayerNotesFallback(profile.id) || '';
        const nextNotesText = appendKeyToPlayerNotesText(
          currentNotesText,
          resolvedPlace,
          input.enteredPassword
        );
        if (nextNotesText) {
          setProfile((prev) => (prev ? { ...prev, playerNotes: nextNotesText } : prev));
          void saveMyPlayerNotes(profile.id, nextNotesText);
        }
      }

      // Пароль верный! Бросок 50% шанса на тревогу / подозрительную активность (для игроков и режима предпросмотра)
      const suspicionTriggered = !effectiveIsAdmin && Math.random() < 0.5;

      if (suspicionTriggered) {
        const curTrace = getStagTraceInfo(
          profile.hackerFlag,
          profile.hackerAttempts,
          profile.lastHackerAt
        );
        const nextPct = Math.min(4, curTrace.attempts + 1) * 25;

        setPasswordOverlay({
          phase: 'suspicion',
          progress: 73,
          targetLabel,
          newTracePercent: nextPct,
        });
        tapeSynth.playSirenBurst();

        // Повышаем розыск на +25% в фоне (без наложения дублирующего звука)
        void flagCmdHackerFail(
          `ПАРОЛЬ: Подозрительная активность при разблокировке (${input.logTargetKey})`,
          true
        );

        await sleep(3300);
        setPasswordOverlay(null);

        if (res.unlockedState) {
          setProfile((prev) =>
            prev ? { ...prev, unlockedState: res.unlockedState! } : prev
          );
        }

        setSuspicionToast({
          id: Date.now(),
          message: `ТРЕВОГА ПРИ РАЗБЛОКИРОВКЕ (${targetLabel}): S.T.A.G. зафиксировал активность — розыск ${nextPct}%!`,
          percent: nextPct,
        });

        return res;
      }

      // Успешная тихая разблокировка (100%)
      setPasswordOverlay({
        phase: 'success',
        progress: 100,
        targetLabel,
      });
      tapeSynth.playAlertBeep();
      await sleep(750);
      setPasswordOverlay(null);

      if (res.unlockedState) {
        setProfile((prev) =>
          prev ? { ...prev, unlockedState: res.unlockedState! } : prev
        );
      }

      return res;
    },
    [profile, effectiveIsAdmin, flagCmdHackerFail, loreBundle.stashes, loreBundle.islandFactions]
  );

  const recordAttempt = useCallback(
    (input: {
      eventType: UnlockEventType;
      targetKey: string;
      enteredPassword: string;
      success: boolean;
    }) => {
      if (!profile) return;
      if (!input.success) {
        setFailCount((c) => c + 1);
      }
      void logPasswordEvent({
        userId: profile.id,
        username: profile.username,
        eventType: input.eventType,
        targetKey: input.targetKey,
        enteredPassword: input.enteredPassword,
        success: input.success,
      });
    },
    [profile]
  );

  const trackFileOpen = useCallback(
    (fileKey: string, label?: string) => {
      if (!profile || effectiveIsAdmin) return;
      if (!fileKey || fileKey === lastOpenedFileKeyRef.current) return;
      lastOpenedFileKeyRef.current = fileKey;

      const now = Date.now();
      const recent = recentFileOpensRef.current.filter(
        (entry) => now - entry.ts <= FILE_BURST_WINDOW_MS && entry.key !== fileKey
      );
      recent.push({ key: fileKey, ts: now });
      recentFileOpensRef.current = recent;

      if (
        recent.length >= FILE_BURST_THRESHOLD &&
        now - lastBurstFlagAtRef.current >= FILE_BURST_COOLDOWN_MS
      ) {
        lastBurstFlagAtRef.current = now;
        recentFileOpensRef.current = [];
        void flagCmdHackerFail(
          `ФАЙЛЫ: быстрая выгрузка (${recent.length} за ${Math.round(FILE_BURST_WINDOW_MS / 1000)}с — ${label ?? fileKey})`
        );
      }
    },
    [profile, effectiveIsAdmin, flagCmdHackerFail]
  );

  const savePlayerNotes = useCallback(
    async (notes: string) => {
      if (isImpersonating) {
        return {
          error:
            'Вы просматриваете терминал глазами игрока: чужие заметки доступны только для чтения.',
        };
      }
      if (!profile) return { error: 'Требуется авторизация.' };
      setProfile((prev) => (prev ? { ...prev, playerNotes: notes } : prev));
      return saveMyPlayerNotes(profile.id, notes);
    },
    [profile, isImpersonating]
  );

  const rewardStagTraceMasking = useCallback(
    async (steps: number, reason: string, opts?: { isGhost?: boolean }) => {
      if (!profile) return { newTracePercent: 0 };
      recordHackCascadeStats({
        cascades: 1,
        ghost: opts?.isGhost ? 1 : 0,
        cleanMasking: 1,
      });

      const curTrace = getStagTraceInfo(
        Boolean(profile.hackerFlag),
        profile.hackerAttempts ?? 0,
        profile.lastHackerAt
      );
      if (curTrace.attempts <= 0) {
        return { newTracePercent: 0 };
      }

      const res = await reduceStagTraceViaHack(profile.id, profile.username, steps, reason);
      const nextPct = res.hackerFlag ? Math.min(4, Math.max(1, res.hackerAttempts)) * 25 : 0;

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              hackerFlag: res.hackerFlag,
              hackerAttempts: res.hackerAttempts,
              lastHackerAt: res.hackerFlag ? new Date().toISOString() : null,
              tags: res.tags ?? (res.hackerFlag ? prev.tags : prev.tags.filter((t) => t !== 'ВЗЛОМЩИК')),
            }
          : prev
      );

      setSuspicionToast({
        id: Date.now(),
        message:
          nextPct === 0
            ? 'Цифровые следы зачищены! Пеленгация S.T.A.G. полностью снята (0%).'
            : `Следы замаскированы: пеленгация S.T.A.G. снижена до ${nextPct}%.`,
        percent: nextPct,
      });

      return { newTracePercent: nextPct };
    },
    [profile]
  );

  const unlockSectionByHack = useCallback(
    async (
      sectionId: 'terminal' | 'docs' | 'staff' | 'patients' | 'special' | 'audio' | 'photos' | 'island' | 'stashes' | 'registry' | 'quantum',
      opts?: { perfect?: boolean; isGhost?: boolean }
    ) => {
      if (!profile) return { reducedSteps: 0, newTracePercent: 0 };
      const res = await unlockSectionViaHack(profile.id, sectionId, profile.unlockedState);
      setProfile((prev) =>
        prev ? { ...prev, unlockedState: res.unlockedState } : prev
      );

      recordHackCascadeStats({
        cascades: 1,
        ghost: opts?.isGhost ? 1 : 0,
        cleanMasking: opts?.perfect || opts?.isGhost ? 1 : 0,
      });

      let reducedSteps = 0;
      let newTracePercent = getStagTraceInfo(
        Boolean(profile.hackerFlag),
        profile.hackerAttempts ?? 0,
        profile.lastHackerAt
      ).percent;

      if (opts?.isGhost || opts?.perfect) {
        const stepsToDrop = opts?.isGhost ? 2 : 1;
        if ((profile.hackerAttempts ?? 0) > 0) {
          const drop = await reduceStagTraceViaHack(
            profile.id,
            profile.username,
            stepsToDrop,
            opts?.isGhost
              ? `Операция «Призрак» (${sectionId})`
              : `Безупречный взлом (${sectionId})`
          );
          reducedSteps = drop.reducedBy;
          newTracePercent = drop.hackerFlag ? Math.min(4, Math.max(1, drop.hackerAttempts)) * 25 : 0;
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  hackerFlag: drop.hackerFlag,
                  hackerAttempts: drop.hackerAttempts,
                  lastHackerAt: drop.hackerFlag ? new Date().toISOString() : null,
                  tags:
                    drop.tags ??
                    (drop.hackerFlag ? prev.tags : prev.tags.filter((t) => t !== 'ВЗЛОМЩИК')),
                }
              : prev
          );
        }
      }

      return { reducedSteps, newTracePercent };
    },
    [profile]
  );

  const setMyCallsign = useCallback(
    async (callsign: string) => {
      if (!profile) return { error: 'Не выполнен вход.' };
      const res = await setMyRpCallsign(profile.id, callsign);
      if (res.error) return { error: res.error };
      const nextName = res.username ?? callsign.trim();
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              username: nextName,
              callsignSet: true,
            }
          : prev
      );
      return {};
    },
    [profile]
  );

  const unlockedKey = activeViewProfile?.unlockedState
    ? JSON.stringify(activeViewProfile.unlockedState)
    : '';

  const refreshLoreBundle = useCallback(async (force = false) => {
    if (!profile) {
      setLoreBundle(EMPTY_PROTECTED_LORE_BUNDLE);
      setLoreError(null);
      return;
    }

    const cacheKey = `stag_lore_cache_v1:${profile.id}:${profile.role}:${isImpersonating ? impersonatedPlayer?.id ?? '' : 'self'}:${unlockedKey}`;
    if (!force) {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { ts: number; bundle: ProtectedLoreBundle };
          if (parsed && Date.now() - parsed.ts < 10 * 60_000 && parsed.bundle) {
            setLoreBundle(parsed.bundle);
            setLoreError(null);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    setLoreLoading(true);
    try {
      if (isImpersonating && impersonatedPlayer) {
        const res = await fetchLoreBundleForPlayerAdmin(impersonatedPlayer);
        if (res.error) {
          setLoreError(res.error);
        } else {
          setLoreError(null);
          setLoreBundle(res.bundle);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), bundle: res.bundle }));
          } catch {
            // ignore quota errors
          }
        }
      } else {
        const res = await fetchUnlockedLoreBundle();
        if (res.error) {
          setLoreError(res.error);
        } else {
          setLoreError(null);
          setLoreBundle(res.bundle);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), bundle: res.bundle }));
          } catch {
            // ignore quota errors
          }
        }
      }
    } finally {
      setLoreLoading(false);
    }
  }, [profile?.id, profile?.role, isImpersonating, impersonatedPlayer, unlockedKey]);

  const hiddenTabsKey = JSON.stringify(siteSettings.hiddenTabs ?? []);

  useEffect(() => {
    if (!profile) {
      setLoreBundle(EMPTY_PROTECTED_LORE_BUNDLE);
      return;
    }
    void refreshLoreBundle();
  }, [
    profile?.id,
    profile?.role,
    impersonatedPlayer?.id,
    unlockedKey,
    hiddenTabsKey,
    refreshLoreBundle,
  ]);

  return (
    <PlayerAuthContext.Provider
      value={{
        profile: activeViewProfile,
        realProfile: profile,
        impersonatedPlayer: isImpersonating ? impersonatedPlayer : null,
        startImpersonatingPlayer,
        stopImpersonatingPlayer,
        accessBan,
        siteSettings,
        failCount,
        adminPreviewAsPlayer,
        setAdminPreviewAsPlayer,
        effectiveIsAdmin,
        effectiveIsSuperAdmin,
        loading,
        steamAuthError,
        clearSteamAuthError,
        suspicionToast,
        dismissSuspicionToast,
        login,
        register,
        loginWithSteam,
        logout,
        refreshProfile,
        refreshSiteSettings,
        updateUnlockState,
        verifyUnlock,
        recordAttempt,
        flagCmdHackerFail,
        unlockSectionByHack,
        rewardStagTraceMasking,
        trackFileOpen,
        savePlayerNotes,
        setMyCallsign,
        loreBundle,
        loreLoading,
        loreError,
        refreshLoreBundle,
      }}
    >
      {children}
      <PasswordCheckOverlay state={passwordOverlay} />
    </PlayerAuthContext.Provider>
  );
}

export function usePlayerAuth(): PlayerAuthContextValue {
  const ctx = useContext(PlayerAuthContext);
  if (!ctx) {
    throw new Error('usePlayerAuth must be used inside PlayerAuthProvider');
  }
  return ctx;
}
