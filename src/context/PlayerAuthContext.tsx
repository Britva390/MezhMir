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
  createEmptyUnlockState,
  DEFAULT_SITE_SETTINGS,
  fetchMyFailCount,
  fetchSiteSettings,
  getCurrentSessionProfile,
  loginPlayer,
  logoutPlayer,
  logPasswordEvent,
  PersistedUnlockState,
  PlayerProfile,
  registerPlayer,
  reportCmdHackFail,
  saveMyPlayerNotes,
  saveMyUnlocks,
  SiteSettings,
  syncStagTraceDecay,
  UnlockEventType,
  UnlockScope,
  verifyAndUnlockPassword,
  VerifyUnlockResult,
} from '../services/playerAuthService';
import { getStagTraceInfo } from '../utils/stagTrace';
import { tapeSynth } from '../utils/tapeSynth';

export interface SuspicionToast {
  id: number;
  message: string;
  percent: number;
}

interface PlayerAuthContextValue {
  profile: PlayerProfile | null;
  accessBan: AccessBanInfo;
  siteSettings: SiteSettings;
  failCount: number;
  adminPreviewAsPlayer: boolean;
  setAdminPreviewAsPlayer: (val: boolean) => void;
  effectiveIsAdmin: boolean;
  loading: boolean;
  suspicionToast: SuspicionToast | null;
  dismissSuspicionToast: () => void;
  login: (username: string, password: string) => Promise<{ error?: string }>;
  register: (username: string, password: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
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
  }) => Promise<VerifyUnlockResult>;
  recordAttempt: (input: {
    eventType: UnlockEventType;
    targetKey: string;
    enteredPassword: string;
    success: boolean;
  }) => void;
  flagCmdHackerFail: (reason: string) => Promise<void>;
  trackFileOpen: (fileKey: string, label?: string) => void;
  savePlayerNotes: (notes: string) => Promise<{ error?: string }>;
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
  const [loading, setLoading] = useState(true);
  const [suspicionToast, setSuspicionToast] = useState<SuspicionToast | null>(null);

  const recentFileOpensRef = useRef<{ key: string; ts: number }[]>([]);
  const lastOpenedFileKeyRef = useRef<string | null>(null);
  const lastBurstFlagAtRef = useRef<number>(0);
  const lastDecaySyncAtRef = useRef<number>(0);

  const effectiveIsAdmin = profile?.role === 'admin' && !adminPreviewAsPlayer;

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

  const refreshProfile = useCallback(async () => {
    try {
      const [res, s] = await Promise.all([
        getCurrentSessionProfile(),
        fetchSiteSettings(),
      ]);
      setProfile(res.profile);
      setAccessBan(res.accessBan);
      setSiteSettings(s);
      if (res.profile) {
        const fc = await fetchMyFailCount(res.profile.id);
        setFailCount(fc);
      } else {
        setFailCount(0);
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
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshProfile();
      }
    }, 25_000);
    const onFocus = () => {
      void refreshProfile();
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

  const logout = useCallback(async () => {
    await logoutPlayer();
    setProfile(null);
    setFailCount(0);
    setAdminPreviewAsPlayer(false);
    setSuspicionToast(null);
    recentFileOpensRef.current = [];
    lastOpenedFileKeyRef.current = null;
    const res = await getCurrentSessionProfile();
    setAccessBan(res.accessBan);
  }, []);

  const updateUnlockState = useCallback(
    (updater: (prev: PersistedUnlockState) => PersistedUnlockState) => {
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
    []
  );

  const flagCmdHackerFail = useCallback(
    async (reason: string) => {
      if (!profile) return;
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
    }): Promise<VerifyUnlockResult> => {
      if (!profile) {
        return { ok: false, error: 'Требуется авторизация.' };
      }
      const res = await verifyAndUnlockPassword({
        profile,
        scope: input.scope,
        targetId: input.targetId,
        enteredPassword: input.enteredPassword,
        logTargetKey: input.logTargetKey,
        fallbackAllowedPasswords: input.fallbackAllowedPasswords,
        fallbackStashMap: input.fallbackStashMap,
      });

      if (res.ok && res.unlockedState) {
        setProfile((prev) =>
          prev ? { ...prev, unlockedState: res.unlockedState! } : prev
        );
      } else if (!res.ok) {
        setFailCount((c) => c + 1);
        if (!effectiveIsAdmin) {
          void flagCmdHackerFail(`ПАРОЛЬ: неверный ключ (${input.logTargetKey})`);
        }
      }
      return res;
    },
    [profile, effectiveIsAdmin, flagCmdHackerFail]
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
      if (!profile) return { error: 'Требуется авторизация.' };
      setProfile((prev) => (prev ? { ...prev, playerNotes: notes } : prev));
      return saveMyPlayerNotes(profile.id, notes);
    },
    [profile]
  );

  return (
    <PlayerAuthContext.Provider
      value={{
        profile,
        accessBan,
        siteSettings,
        failCount,
        adminPreviewAsPlayer,
        setAdminPreviewAsPlayer,
        effectiveIsAdmin,
        loading,
        suspicionToast,
        dismissSuspicionToast,
        login,
        register,
        logout,
        refreshProfile,
        refreshSiteSettings,
        updateUnlockState,
        verifyUnlock,
        recordAttempt,
        flagCmdHackerFail,
        trackFileOpen,
        savePlayerNotes,
      }}
    >
      {children}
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
