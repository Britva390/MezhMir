import { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
  saveMyUnlocks,
  SiteSettings,
  UnlockEventType,
  UnlockScope,
  verifyAndUnlockPassword,
  VerifyUnlockResult,
} from '../services/playerAuthService';

interface PlayerAuthContextValue {
  profile: PlayerProfile | null;
  accessBan: AccessBanInfo;
  siteSettings: SiteSettings;
  failCount: number;
  adminPreviewAsPlayer: boolean;
  setAdminPreviewAsPlayer: (val: boolean) => void;
  effectiveIsAdmin: boolean;
  loading: boolean;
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
}

const PlayerAuthContext = createContext<PlayerAuthContextValue | null>(null);

export function PlayerAuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [accessBan, setAccessBan] = useState<AccessBanInfo>({ banned: false });
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [failCount, setFailCount] = useState(0);
  const [adminPreviewAsPlayer, setAdminPreviewAsPlayer] = useState(false);
  const [loading, setLoading] = useState(true);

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
      return {};
    }
    return { error: res.error ?? 'Ошибка регистрации' };
  }, []);

  const logout = useCallback(async () => {
    await logoutPlayer();
    setProfile(null);
    setFailCount(0);
    setAdminPreviewAsPlayer(false);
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
      }
      return res;
    },
    [profile]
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

  const flagCmdHackerFail = useCallback(
    async (reason: string) => {
      if (!profile) return;
      setFailCount((c) => c + 1);
      setProfile((prev) => {
        if (!prev) return prev;
        const nextTags = prev.tags.includes('ВЗЛОМЩИК')
          ? prev.tags
          : [...prev.tags, 'ВЗЛОМЩИК'];
        return {
          ...prev,
          hackerFlag: true,
          hackerAttempts: prev.hackerAttempts + 1,
          lastHackerAt: new Date().toISOString(),
          tags: nextTags,
        };
      });
      await reportCmdHackFail(profile.id, profile.username, reason);
    },
    [profile]
  );

  const effectiveIsAdmin = profile?.role === 'admin' && !adminPreviewAsPlayer;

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
        login,
        register,
        logout,
        refreshProfile,
        refreshSiteSettings,
        updateUnlockState,
        verifyUnlock,
        recordAttempt,
        flagCmdHackerFail,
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
