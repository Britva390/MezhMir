import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AccessBanInfo,
  createEmptyUnlockState,
  getCurrentSessionProfile,
  loginPlayer,
  logoutPlayer,
  logPasswordEvent,
  PersistedUnlockState,
  PlayerProfile,
  registerPlayer,
  saveMyUnlocks,
  UnlockEventType,
  UnlockScope,
  verifyAndUnlockPassword,
  VerifyUnlockResult,
} from '../services/playerAuthService';

interface PlayerAuthContextValue {
  profile: PlayerProfile | null;
  accessBan: AccessBanInfo;
  loading: boolean;
  login: (username: string, password: string) => Promise<{ error?: string }>;
  register: (username: string, password: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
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
}

const PlayerAuthContext = createContext<PlayerAuthContextValue | null>(null);

export function PlayerAuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [accessBan, setAccessBan] = useState<AccessBanInfo>({ banned: false });
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await getCurrentSessionProfile();
      setProfile(res.profile);
      setAccessBan(res.accessBan);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await loginPlayer(username, password);
    if (res.accessBan?.banned) {
      setAccessBan(res.accessBan);
      if (res.profile) setProfile(res.profile);
      return { error: res.accessBan.reason ?? res.error ?? 'Доступ заблокирован.' };
    }
    if (res.profile) {
      setAccessBan({ banned: false });
      setProfile(res.profile);
      return {};
    }
    return { error: res.error ?? 'Ошибка входа' };
  }, []);

  const register = useCallback(async (username: string, password: string) => {
    const res = await registerPlayer(username, password);
    if (res.accessBan?.banned) {
      setAccessBan(res.accessBan);
      return { error: res.accessBan.reason ?? res.error ?? 'Регистрация заблокирована.' };
    }
    if (res.profile) {
      setAccessBan({ banned: false });
      setProfile(res.profile);
      return {};
    }
    return { error: res.error ?? 'Ошибка регистрации' };
  }, []);

  const logout = useCallback(async () => {
    await logoutPlayer();
    setProfile(null);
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

  return (
    <PlayerAuthContext.Provider
      value={{
        profile,
        accessBan,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        updateUnlockState,
        verifyUnlock,
        recordAttempt,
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
