import { getSupabaseClient, isSupabaseConfigured } from '../config/supabaseConfig';

export interface PersistedUnlockState {
  terminal: boolean;
  audio: boolean;
  photos: boolean;
  staff: boolean;
  patients: boolean;
  special: boolean;
  docs: boolean;
  island: boolean;
  stashes: boolean;
  factions: Record<string, boolean>;
  factionMembers: Record<string, boolean>;
  unlockedStashes: Record<string, boolean>;
}

export type PlayerRole = 'player' | 'admin';

export interface PlayerProfile {
  id: string;
  username: string;
  role: PlayerRole;
  createdAt: string;
  lastLoginAt: string;
  unlockedState: PersistedUnlockState;
}

export type UnlockEventType =
  | 'register'
  | 'login'
  | 'unlock_section'
  | 'unlock_faction'
  | 'unlock_member'
  | 'unlock_stash'
  | 'failed_password';

export interface UnlockEventRecord {
  id: string;
  userId: string;
  username: string;
  eventType: UnlockEventType;
  targetKey: string;
  enteredPassword: string;
  success: boolean;
  createdAt: string;
}

export function createEmptyUnlockState(): PersistedUnlockState {
  return {
    terminal: false,
    audio: false,
    photos: false,
    staff: false,
    patients: false,
    special: false,
    docs: false,
    island: false,
    stashes: false,
    factions: {},
    factionMembers: {},
    unlockedStashes: {},
  };
}

export function normalizeUnlockState(raw: unknown): PersistedUnlockState {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<PersistedUnlockState>;
  return {
    terminal: Boolean(obj.terminal),
    audio: Boolean(obj.audio),
    photos: Boolean(obj.photos),
    staff: Boolean(obj.staff),
    patients: Boolean(obj.patients),
    special: Boolean(obj.special),
    docs: Boolean(obj.docs),
    island: Boolean(obj.island),
    stashes: Boolean(obj.stashes),
    factions: obj.factions && typeof obj.factions === 'object' ? { ...obj.factions } : {},
    factionMembers:
      obj.factionMembers && typeof obj.factionMembers === 'object'
        ? { ...obj.factionMembers }
        : {},
    unlockedStashes:
      obj.unlockedStashes && typeof obj.unlockedStashes === 'object'
        ? { ...obj.unlockedStashes }
        : {},
  };
}

/**
 * Детерминированное преобразование любого логина (включая кириллицу и пробелы)
 * в валидный технический email для Supabase Auth, чтобы игрок вводил только логин и пароль.
 */
function usernameToSyntheticEmail(username: string): string {
  const normalized = username.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);

  // Двойной 32-битный FNV-1a + Murmur-style микс для стабильного 16-символьного hex без зависимости от HTTPS crypto.subtle
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    h1 ^= b;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= b + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const lenPart = bytes.length.toString(16).padStart(4, '0');
  return `p_${part1}${part2}${lenPart}@mezhmer.rp`;
}

// =====================================================================
// LOCAL FALLBACK STORAGE (используется до подключения Supabase)
// =====================================================================
const LOCAL_PLAYERS_KEY = 'mezhmer_local_players_v1';
const LOCAL_EVENTS_KEY = 'mezhmer_local_events_v1';
const LOCAL_SESSION_KEY = 'mezhmer_local_session_v1';

interface LocalStoredPlayer extends PlayerProfile {
  passwordHash: string;
}

function simpleHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function loadLocalPlayers(): LocalStoredPlayer[] {
  try {
    const raw = localStorage.getItem(LOCAL_PLAYERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoredPlayer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p) => ({
          ...p,
          unlockedState: normalizeUnlockState(p.unlockedState),
        }));
      }
    }
  } catch {
    // ignore
  }
  // В локальном демо-режиме (до подключения Supabase) создаём встроенного админа admin / admin123
  const now = new Date().toISOString();
  const initial: LocalStoredPlayer[] = [
    {
      id: 'local-admin',
      username: 'admin',
      role: 'admin',
      passwordHash: simpleHash('admin123'),
      createdAt: now,
      lastLoginAt: now,
      unlockedState: {
        ...createEmptyUnlockState(),
        terminal: true,
      },
    },
  ];
  saveLocalPlayers(initial);
  return initial;
}

function saveLocalPlayers(list: LocalStoredPlayer[]): void {
  try {
    localStorage.setItem(LOCAL_PLAYERS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function loadLocalEvents(): UnlockEventRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UnlockEventRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalEvents(events: UnlockEventRecord[]): void {
  try {
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(events.slice(0, 500)));
  } catch {
    // ignore
  }
}

function toPublicProfile(p: LocalStoredPlayer): PlayerProfile {
  return {
    id: p.id,
    username: p.username,
    role: p.role,
    createdAt: p.createdAt,
    lastLoginAt: p.lastLoginAt,
    unlockedState: normalizeUnlockState(p.unlockedState),
  };
}

// =====================================================================
// PUBLIC AUTH & PERSISTENCE API
// =====================================================================

export async function getCurrentSessionProfile(): Promise<PlayerProfile | null> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return null;

    const { data: prof, error } = await sb
      .from('profiles')
      .select('id, username, role, unlocked_state, created_at, last_login_at')
      .eq('id', user.id)
      .single();

    if (error || !prof) return null;

    return {
      id: prof.id,
      username: prof.username,
      role: prof.role === 'admin' ? 'admin' : 'player',
      createdAt: prof.created_at,
      lastLoginAt: prof.last_login_at,
      unlockedState: normalizeUnlockState(prof.unlocked_state),
    };
  }

  // Local fallback
  try {
    const uid = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!uid) return null;
    const found = loadLocalPlayers().find((p) => p.id === uid);
    return found ? toPublicProfile(found) : null;
  } catch {
    return null;
  }
}

export async function registerPlayer(
  rawUsername: string,
  rawPassword: string
): Promise<{ profile?: PlayerProfile; error?: string }> {
  const username = rawUsername.trim();
  const password = rawPassword.trim();

  if (username.length < 2) {
    return { error: 'Логин/позывной должен содержать минимум 2 символа.' };
  }
  if (username.length > 32) {
    return { error: 'Логин/позывной не должен быть длиннее 32 символов.' };
  }
  if (password.length < 6) {
    return { error: 'Пароль должен содержать минимум 6 символов.' };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    // Проверим доступность логина (необязательно, но даёт понятную ошибку на русском)
    const { data: available } = await sb.rpc('check_username_available', {
      p_username: username,
    });
    if (available === false) {
      return { error: `Позывной «${username}» уже занят. Выберите другой или войдите.` };
    }

    const email = usernameToSyntheticEmail(username);
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        return { error: `Позывной «${username}» уже зарегистрирован. Переключитесь на вкладку «Вход».` };
      }
      return { error: `Ошибка регистрации: ${error.message}` };
    }

    if (!data.session || !data.user) {
      return {
        error:
          'Аккаунт создан, но в Supabase включено подтверждение Email. Отключите "Confirm email" в Authentication -> Providers -> Email.',
      };
    }

    // Небольшая пауза/чтение профиля (создаётся триггером handle_new_user)
    let profileRow: {
      id: string;
      username: string;
      role: string;
      unlocked_state: unknown;
      created_at: string;
      last_login_at: string;
    } | null = null;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data: prof } = await sb
        .from('profiles')
        .select('id, username, role, unlocked_state, created_at, last_login_at')
        .eq('id', data.user.id)
        .single();
      if (prof) {
        profileRow = prof;
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    const profile: PlayerProfile = profileRow
      ? {
          id: profileRow.id,
          username: profileRow.username,
          role: profileRow.role === 'admin' ? 'admin' : 'player',
          createdAt: profileRow.created_at,
          lastLoginAt: profileRow.last_login_at,
          unlockedState: normalizeUnlockState(profileRow.unlocked_state),
        }
      : {
          id: data.user.id,
          username,
          role: 'player',
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
          unlockedState: createEmptyUnlockState(),
        };

    await logPasswordEvent({
      userId: profile.id,
      username: profile.username,
      eventType: 'register',
      targetKey: 'ACCOUNT',
      enteredPassword: '—',
      success: true,
    });

    return { profile };
  }

  // Local fallback registration
  const players = loadLocalPlayers();
  if (players.some((p) => p.username.toLowerCase() === username.toLowerCase())) {
    return { error: `Позывной «${username}» уже занят. Переключитесь на вкладку «Вход».` };
  }

  const now = new Date().toISOString();
  const created: LocalStoredPlayer = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    username,
    role: 'player',
    passwordHash: simpleHash(password),
    createdAt: now,
    lastLoginAt: now,
    unlockedState: createEmptyUnlockState(),
  };
  saveLocalPlayers([created, ...players]);
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, created.id);
  } catch {
    // ignore
  }

  await logPasswordEvent({
    userId: created.id,
    username: created.username,
    eventType: 'register',
    targetKey: 'ACCOUNT',
    enteredPassword: '—',
    success: true,
  });

  return { profile: toPublicProfile(created) };
}

export async function loginPlayer(
  rawUsername: string,
  rawPassword: string
): Promise<{ profile?: PlayerProfile; error?: string }> {
  const username = rawUsername.trim();
  const password = rawPassword.trim();

  if (!username || !password) {
    return { error: 'Введите логин/позывной и пароль.' };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const email = usernameToSyntheticEmail(username);
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return { error: 'Неверный логин/позывной или пароль.' };
    }

    const nowIso = new Date().toISOString();
    await sb.from('profiles').update({ last_login_at: nowIso }).eq('id', data.user.id);

    const { data: prof } = await sb
      .from('profiles')
      .select('id, username, role, unlocked_state, created_at, last_login_at')
      .eq('id', data.user.id)
      .single();

    if (!prof) {
      return { error: 'Профиль игрока не найден в базе данных.' };
    }

    const profile: PlayerProfile = {
      id: prof.id,
      username: prof.username,
      role: prof.role === 'admin' ? 'admin' : 'player',
      createdAt: prof.created_at,
      lastLoginAt: prof.last_login_at,
      unlockedState: normalizeUnlockState(prof.unlocked_state),
    };

    await logPasswordEvent({
      userId: profile.id,
      username: profile.username,
      eventType: 'login',
      targetKey: 'ACCOUNT',
      enteredPassword: '—',
      success: true,
    });

    return { profile };
  }

  // Local fallback login
  const players = loadLocalPlayers();
  const idx = players.findIndex(
    (p) => p.username.toLowerCase() === username.toLowerCase()
  );
  if (idx === -1 || players[idx].passwordHash !== simpleHash(password)) {
    return { error: 'Неверный логин/позывной или пароль.' };
  }

  const now = new Date().toISOString();
  players[idx] = { ...players[idx], lastLoginAt: now };
  saveLocalPlayers(players);
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, players[idx].id);
  } catch {
    // ignore
  }

  const profile = toPublicProfile(players[idx]);
  await logPasswordEvent({
    userId: profile.id,
    username: profile.username,
    eventType: 'login',
    targetKey: 'ACCOUNT',
    enteredPassword: '—',
    success: true,
  });

  return { profile };
}

export async function logoutPlayer(): Promise<void> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    await sb.auth.signOut();
    return;
  }
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function saveMyUnlocks(
  userId: string,
  unlockedState: PersistedUnlockState
): Promise<void> {
  const normalized = normalizeUnlockState(unlockedState);
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    await sb.from('profiles').update({ unlocked_state: normalized }).eq('id', userId);
    return;
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === userId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], unlockedState: normalized };
    saveLocalPlayers(players);
  }
}

export async function logPasswordEvent(input: {
  userId: string;
  username: string;
  eventType: UnlockEventType;
  targetKey: string;
  enteredPassword: string;
  success: boolean;
}): Promise<void> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    await sb.from('unlock_events').insert({
      user_id: input.userId,
      username: input.username,
      event_type: input.eventType,
      target_key: input.targetKey,
      entered_password: input.enteredPassword,
      success: input.success,
    });
    return;
  }

  const events = loadLocalEvents();
  const entry: UnlockEventRecord = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    username: input.username,
    eventType: input.eventType,
    targetKey: input.targetKey,
    enteredPassword: input.enteredPassword,
    success: input.success,
    createdAt: new Date().toISOString(),
  };
  saveLocalEvents([entry, ...events]);
}

// =====================================================================
// ADMIN API
// =====================================================================

export async function fetchAllPlayersAdmin(): Promise<{
  players: PlayerProfile[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb
      .from('profiles')
      .select('id, username, role, unlocked_state, created_at, last_login_at')
      .order('last_login_at', { ascending: false });

    if (error) {
      return { players: [], error: error.message };
    }

    return {
      players: (data ?? []).map((row) => ({
        id: row.id,
        username: row.username,
        role: row.role === 'admin' ? 'admin' : 'player',
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
        unlockedState: normalizeUnlockState(row.unlocked_state),
      })),
    };
  }

  const local = loadLocalPlayers()
    .map(toPublicProfile)
    .sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
  return { players: local };
}

export async function fetchAllEventsAdmin(limit = 300): Promise<{
  events: UnlockEventRecord[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb
      .from('unlock_events')
      .select('id, user_id, username, event_type, target_key, entered_password, success, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return { events: [], error: error.message };
    }

    return {
      events: (data ?? []).map((row) => ({
        id: String(row.id),
        userId: row.user_id,
        username: row.username,
        eventType: row.event_type as UnlockEventType,
        targetKey: row.target_key,
        enteredPassword: row.entered_password ?? '',
        success: Boolean(row.success),
        createdAt: row.created_at,
      })),
    };
  }

  return { events: loadLocalEvents().slice(0, limit) };
}

export async function adminUpdatePlayerUnlocks(
  targetUserId: string,
  unlockedState: PersistedUnlockState
): Promise<{ error?: string }> {
  const normalized = normalizeUnlockState(unlockedState);
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb
      .from('profiles')
      .update({ unlocked_state: normalized })
      .eq('id', targetUserId);
    return error ? { error: error.message } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], unlockedState: normalized };
    saveLocalPlayers(players);
  }
  return {};
}
