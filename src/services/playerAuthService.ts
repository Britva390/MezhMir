import { getSupabaseClient, isSupabaseConfigured, SUPABASE_CONFIG } from '../config/supabaseConfig';
import { fetchPublicIp, getDeviceFingerprintId } from '../utils/deviceMeta';
import {
  checkClientRateLimit,
  recordClientPasswordResult,
  sanitizeInputText,
} from '../utils/securityGuard';
import { getStagTraceInfo, STAG_DECAY_INTERVAL_SEC } from '../utils/stagTrace';
import type {
  AudioLog,
  PersonDossier,
  PhotoRecord,
  TerminalDocument,
} from '../config/terminalData';
import type { ProtectedRegistryPayload } from '../config/archiveRegistryData';
import type {
  ArchivedRadioIntercept,
  InfectedClass,
  ProtectedQuantumPayload,
} from '../config/quantumArchiveData';
import type {
  FactionMember,
  IslandFaction,
  IslandPointOfInterest,
  SurvivorStash,
} from '../config/islandFactionsData';

export interface PersistedUnlockState {
  terminal: boolean;
  audio: boolean;
  photos: boolean;
  staff: boolean;
  patients: boolean;
  special: boolean;
  docs: boolean;
  docsVia?: 'password' | 'cmd';
  registry: boolean;
  quantum: boolean;
  quantumTrapUsed?: boolean;
  island: boolean;
  stashes: boolean;
  area42: boolean;
  factions: Record<string, boolean>;
  factionMembers: Record<string, boolean>;
  unlockedStashes: Record<string, boolean>;
}

export const SUPERADMIN_STEAM_ID = '76561198095080472';

export type PlayerRole = 'player' | 'admin' | 'superadmin';

export function isAdminRole(role?: string | null): boolean {
  return role === 'admin' || role === 'superadmin';
}

export function isSuperAdminProfile(
  profile?: { role?: string | null; steamId?: string | null } | null
): boolean {
  if (!profile) return false;
  return profile.role === 'superadmin' || profile.steamId === SUPERADMIN_STEAM_ID;
}

function normalizeRole(rawRole: unknown, steamId?: string | null): PlayerRole {
  if (steamId === SUPERADMIN_STEAM_ID || rawRole === 'superadmin') return 'superadmin';
  if (rawRole === 'admin') return 'admin';
  return 'player';
}

export type WarningSeverity = 'notice' | 'reprimand' | 'severe';

export interface PlayerWarning {
  id: string;
  severity: WarningSeverity;
  reason: string;
  issuedBy: string;
  createdAt: string;
}

export interface PlayerProfile {
  id: string;
  username: string;
  role: PlayerRole;
  createdAt: string;
  lastLoginAt: string;
  unlockedState: PersistedUnlockState;
  isBanned: boolean;
  banReason: string | null;
  bannedAt: string | null;
  banUntil: string | null;
  lastIp: string | null;
  lastDeviceId: string | null;
  warnings: PlayerWarning[];
  adminNote: string | null;
  personalMessage: string | null;
  tags: string[];
  hackerFlag: boolean;
  hackerAttempts: number;
  lastHackerAt: string | null;
  playerNotes: string;
  steamId: string | null;
  steamName: string | null;
  steamAvatar: string | null;
  callsignSet: boolean;
  stagAgent?: boolean;
  stagRank?: string;
}

export interface RadioFeedItem {
  id: string;
  frequency: string;
  sender: string;
  title: string;
  body: string;
  level: 'info' | 'warning' | 'alert';
  createdBy: string | null;
  createdAt: string;
}

export type MapMarkerType = 'supply' | 'danger' | 'quarantine' | 'radio';

export interface DynamicMapMarker {
  id: string;
  x: number;
  y: number;
  title: string;
  note: string | null;
  markerType: MapMarkerType;
  createdBy: string | null;
  createdAt: string;
}

export interface OneTimeKeyEntry {
  code: string;
  scope: 'section' | 'faction' | 'member' | 'stash';
  targetId: string;
  maxUses: number;
  usesCount: number;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  role: PlayerRole;
  unlockedState: PersistedUnlockState;
  hackerFlag: boolean;
  tags: string[];
  failCount: number;
}

export interface MutantLeaderboardEntry {
  userId: string;
  username: string;
  role: PlayerRole;
  bestScore: number;
  bestWave: number;
  bestKills: number;
  bestLevel: number;
  gamesPlayed: number;
  updatedAt: string;
}

export interface AccessBanInfo {
  banned: boolean;
  type?: 'ip' | 'device' | 'account';
  reason?: string;
}

export interface BannedIpEntry {
  ip: string;
  reason: string;
  bannedBy: string;
  createdAt: string;
}

export interface BannedDeviceEntry {
  deviceId: string;
  reason: string;
  bannedBy: string;
  createdAt: string;
}

export type UnlockEventType =
  | 'register'
  | 'login'
  | 'callsign'
  | 'unlock_section'
  | 'unlock_faction'
  | 'unlock_member'
  | 'unlock_stash'
  | 'failed_password'
  | 'moderation';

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

export type AnnouncementLevel = 'info' | 'warning' | 'alert';

export interface SiteSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementEnabled: boolean;
  announcementLevel: AnnouncementLevel;
  announcementText: string;
  hiddenTabs: string[];
  quantumTrapEnabled: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    'Терминал АРМ-04 «Горизонт» временно закрыт на техническое обслуживание.',
  announcementEnabled: false,
  announcementLevel: 'warning',
  announcementText: '',
  hiddenTabs: [],
  quantumTrapEnabled: true,
  updatedBy: null,
  updatedAt: null,
};

export interface VaultPasswordRow {
  scope: string;
  targetId: string;
  passwords: string[];
}

export function createFullUnlockState(
  factionIds: string[],
  memberIds: string[],
  stashIds: string[]
): PersistedUnlockState {
  const factions: Record<string, boolean> = {};
  const factionMembers: Record<string, boolean> = {};
  const unlockedStashes: Record<string, boolean> = {};
  for (const id of factionIds) factions[id] = true;
  for (const id of memberIds) factionMembers[id] = true;
  for (const id of stashIds) unlockedStashes[id] = true;
  return {
    terminal: true,
    audio: true,
    photos: true,
    staff: true,
    patients: true,
    special: true,
    docs: true,
    registry: true,
    quantum: true,
    island: true,
    stashes: true,
    area42: true,
    factions,
    factionMembers,
    unlockedStashes,
  };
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
    registry: false,
    quantum: false,
    island: false,
    stashes: false,
    area42: false,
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
    docsVia: obj.docsVia === 'cmd' || obj.docsVia === 'password' ? obj.docsVia : undefined,
    registry: Boolean(obj.registry),
    quantum: Boolean(obj.quantum),
    ...(obj.quantumTrapUsed ? { quantumTrapUsed: true } : {}),
    island: Boolean(obj.island),
    stashes: Boolean(obj.stashes),
    area42: Boolean(obj.area42),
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

function normalizeWarnings(raw: unknown): PlayerWarning[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w) => w && typeof w === 'object')
    .map((w) => {
      const obj = w as Partial<PlayerWarning>;
      return {
        id: String(obj.id ?? Math.random().toString(36).slice(2)),
        severity:
          obj.severity === 'severe' || obj.severity === 'notice'
            ? obj.severity
            : 'reprimand',
        reason: String(obj.reason ?? ''),
        issuedBy: String(obj.issuedBy ?? 'Администратор'),
        createdAt: String(obj.createdAt ?? new Date().toISOString()),
      };
    });
}

function mapDbRowToProfile(row: Record<string, unknown>): PlayerProfile {
  const steamId = row.steam_id ? String(row.steam_id) : null;
  const role = normalizeRole(row.role, steamId);
  const superAdmin = role === 'superadmin';
  return {
    id: String(row.id),
    username: String(row.username ?? 'Игрок'),
    role,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    lastLoginAt: String(row.last_login_at ?? new Date().toISOString()),
    unlockedState: normalizeUnlockState(row.unlocked_state),
    isBanned: superAdmin ? false : Boolean(row.is_banned),
    banReason: superAdmin ? null : row.ban_reason ? String(row.ban_reason) : null,
    bannedAt: superAdmin ? null : row.banned_at ? String(row.banned_at) : null,
    banUntil: superAdmin ? null : row.ban_until ? String(row.ban_until) : null,
    lastIp: row.last_ip ? String(row.last_ip) : null,
    lastDeviceId: row.last_device_id ? String(row.last_device_id) : null,
    warnings: superAdmin ? [] : normalizeWarnings(row.warnings),
    adminNote: row.admin_note ? String(row.admin_note) : null,
    personalMessage: row.personal_message ? String(row.personal_message) : null,
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    hackerFlag: superAdmin ? false : Boolean(row.hacker_flag),
    hackerAttempts: superAdmin ? 0 : Number(row.hacker_attempts ?? 0),
    lastHackerAt: superAdmin ? null : row.last_hacker_at ? String(row.last_hacker_at) : null,
    playerNotes: row.player_notes ? String(row.player_notes) : '',
    steamId,
    steamName: row.steam_name ? String(row.steam_name) : null,
    steamAvatar: row.steam_avatar ? String(row.steam_avatar) : null,
    callsignSet: row.callsign_set === undefined ? true : Boolean(row.callsign_set),
    stagAgent: Boolean(row.stag_agent),
    stagRank: row.stag_rank ? String(row.stag_rank) : '',
  };
}

export function isAccountBanActive(profile: {
  isBanned: boolean;
  banUntil?: string | null;
}): boolean {
  if (!profile.isBanned) return false;
  if (!profile.banUntil) return true;
  const ts = new Date(profile.banUntil).getTime();
  return Number.isNaN(ts) || ts > Date.now();
}

function usernameToSyntheticEmail(username: string): string {
  const normalized = username.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);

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
// LOCAL FALLBACK STORAGE (до подключения Supabase)
// =====================================================================
const LOCAL_PLAYERS_KEY = 'mezhmer_local_players_v1';
const LOCAL_EVENTS_KEY = 'mezhmer_local_events_v1';
const LOCAL_SESSION_KEY = 'mezhmer_local_session_v1';
const LOCAL_BANNED_IPS_KEY = 'mezhmer_local_banned_ips_v1';
const LOCAL_BANNED_DEVICES_KEY = 'mezhmer_local_banned_devices_v1';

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
          isBanned: Boolean(p.isBanned),
          banReason: p.banReason ?? null,
          bannedAt: p.bannedAt ?? null,
          banUntil: p.banUntil ?? null,
          lastIp: p.lastIp ?? null,
          lastDeviceId: p.lastDeviceId ?? null,
          warnings: normalizeWarnings(p.warnings),
          adminNote: p.adminNote ?? null,
          personalMessage: p.personalMessage ?? null,
          tags: Array.isArray(p.tags) ? p.tags : [],
          hackerFlag: Boolean(p.hackerFlag),
          hackerAttempts: Number(p.hackerAttempts ?? 0),
          lastHackerAt: p.lastHackerAt ?? null,
          playerNotes: typeof p.playerNotes === 'string' ? p.playerNotes : '',
          steamId: p.steamId ?? null,
          steamName: p.steamName ?? null,
          steamAvatar: p.steamAvatar ?? null,
          callsignSet: p.callsignSet ?? true,
        }));
      }
    }
  } catch {
    // ignore
  }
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
      isBanned: false,
      banReason: null,
      bannedAt: null,
      banUntil: null,
      lastIp: null,
      lastDeviceId: getDeviceFingerprintId(),
      warnings: [],
      adminNote: null,
      personalMessage: null,
      tags: [],
      hackerFlag: false,
      hackerAttempts: 0,
      lastHackerAt: null,
      playerNotes: '',
      steamId: null,
      steamName: null,
      steamAvatar: null,
      callsignSet: true,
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

function loadLocalBannedIps(): BannedIpEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_BANNED_IPS_KEY);
    return raw ? (JSON.parse(raw) as BannedIpEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalBannedIps(list: BannedIpEntry[]) {
  try {
    localStorage.setItem(LOCAL_BANNED_IPS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function loadLocalBannedDevices(): BannedDeviceEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_BANNED_DEVICES_KEY);
    return raw ? (JSON.parse(raw) as BannedDeviceEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalBannedDevices(list: BannedDeviceEntry[]) {
  try {
    localStorage.setItem(LOCAL_BANNED_DEVICES_KEY, JSON.stringify(list));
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
    isBanned: Boolean(p.isBanned),
    banReason: p.banReason ?? null,
    bannedAt: p.bannedAt ?? null,
    banUntil: p.banUntil ?? null,
    lastIp: p.lastIp ?? null,
    lastDeviceId: p.lastDeviceId ?? null,
    warnings: normalizeWarnings(p.warnings),
    adminNote: p.adminNote ?? null,
    personalMessage: p.personalMessage ?? null,
    tags: Array.isArray(p.tags) ? [...p.tags] : [],
    hackerFlag: Boolean(p.hackerFlag),
    hackerAttempts: Number(p.hackerAttempts ?? 0),
    lastHackerAt: p.lastHackerAt ?? null,
    playerNotes: typeof p.playerNotes === 'string' ? p.playerNotes : '',
    steamId: p.steamId ?? null,
    steamName: p.steamName ?? null,
    steamAvatar: p.steamAvatar ?? null,
    callsignSet: p.callsignSet ?? true,
    stagAgent: Boolean(p.stagAgent),
    stagRank: typeof p.stagRank === 'string' ? p.stagRank : '',
  };
}

// =====================================================================
// CLIENT ENVIRONMENT + BAN CHECKS
// =====================================================================

const V19_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, ban_until, last_ip, last_device_id, warnings, admin_note, personal_message, tags, hacker_flag, hacker_attempts, last_hacker_at, player_notes, steam_id, steam_name, steam_avatar, callsign_set, stag_agent, stag_rank, created_at, last_login_at';
const V10_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, ban_until, last_ip, last_device_id, warnings, admin_note, personal_message, tags, hacker_flag, hacker_attempts, last_hacker_at, player_notes, steam_id, steam_name, steam_avatar, callsign_set, created_at, last_login_at';
const V9_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, ban_until, last_ip, last_device_id, warnings, admin_note, personal_message, tags, hacker_flag, hacker_attempts, last_hacker_at, player_notes, steam_id, steam_avatar, created_at, last_login_at';
const V5_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, ban_until, last_ip, last_device_id, warnings, admin_note, personal_message, tags, hacker_flag, hacker_attempts, last_hacker_at, player_notes, created_at, last_login_at';
const V3_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, ban_until, last_ip, last_device_id, warnings, admin_note, personal_message, tags, hacker_flag, hacker_attempts, last_hacker_at, created_at, last_login_at';
const FULL_PROFILE_SELECT =
  'id, username, role, unlocked_state, is_banned, ban_reason, banned_at, last_ip, last_device_id, warnings, created_at, last_login_at';
const BASIC_PROFILE_SELECT =
  'id, username, role, unlocked_state, created_at, last_login_at';

async function fetchProfileRowSafe(userId: string): Promise<PlayerProfile | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const v19Res = await sb
    .from('profiles')
    .select(V19_PROFILE_SELECT)
    .eq('id', userId)
    .single();
  if (!v19Res.error && v19Res.data) {
    return mapDbRowToProfile(v19Res.data as unknown as Record<string, unknown>);
  }

  const v10Res = await sb
    .from('profiles')
    .select(V10_PROFILE_SELECT)
    .eq('id', userId)
    .single();
  if (!v10Res.error && v10Res.data) {
    return mapDbRowToProfile(v10Res.data as unknown as Record<string, unknown>);
  }

  const v9Res = await sb
    .from('profiles')
    .select(V9_PROFILE_SELECT)
    .eq('id', userId)
    .single();
  if (!v9Res.error && v9Res.data) {
    return mapDbRowToProfile(v9Res.data as unknown as Record<string, unknown>);
  }

  const v5Res = await sb
    .from('profiles')
    .select(V5_PROFILE_SELECT)
    .eq('id', userId)
    .single();
  if (!v5Res.error && v5Res.data) {
    return mapDbRowToProfile(v5Res.data as unknown as Record<string, unknown>);
  }

  const v3Res = await sb
    .from('profiles')
    .select(V3_PROFILE_SELECT)
    .eq('id', userId)
    .single();
  if (!v3Res.error && v3Res.data) {
    return mapDbRowToProfile(v3Res.data as unknown as Record<string, unknown>);
  }

  const fullRes = await sb
    .from('profiles')
    .select(FULL_PROFILE_SELECT)
    .eq('id', userId)
    .single();

  if (!fullRes.error && fullRes.data) {
    return mapDbRowToProfile(fullRes.data as unknown as Record<string, unknown>);
  }

  // Fallback если миграция moderation ещё не выполнена в Supabase
  const basicRes = await sb
    .from('profiles')
    .select(BASIC_PROFILE_SELECT)
    .eq('id', userId)
    .single();

  if (basicRes.error || !basicRes.data) return null;
  return mapDbRowToProfile(basicRes.data as unknown as Record<string, unknown>);
}

let lastTouchMetaAt = 0;
let lastTouchUserId = '';

async function touchClientMeta(userId: string, ip: string | null, deviceId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) return;

  const now = Date.now();
  if (lastTouchUserId === userId && now - lastTouchMetaAt < 5 * 60_000) {
    return;
  }
  lastTouchUserId = userId;
  lastTouchMetaAt = now;

  const payload: Record<string, unknown> = {
    last_login_at: new Date().toISOString(),
    last_device_id: deviceId,
  };
  if (ip) payload.last_ip = ip;

  // Игнорируем ошибку, если колонки last_ip/last_device_id ещё не добавлены миграцией
  await sb.from('profiles').update(payload).eq('id', userId);
}

export async function checkCurrentClientBan(): Promise<AccessBanInfo> {
  const deviceId = getDeviceFingerprintId();
  const ip = await fetchPublicIp();

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('check_access_ban', {
        p_ip: ip,
        p_device_id: deviceId,
      });
      if (!error && data && typeof data === 'object') {
        const res = data as { banned?: boolean; type?: 'ip' | 'device'; reason?: string };
        if (res.banned) {
          return {
            banned: true,
            type: res.type ?? 'device',
            reason: res.reason,
          };
        }
      }
    } catch {
      // RPC ещё не создана
    }
    return { banned: false };
  }

  // Local fallback
  if (ip) {
    const ipHit = loadLocalBannedIps().find((b) => b.ip === ip);
    if (ipHit) {
      return { banned: true, type: 'ip', reason: ipHit.reason };
    }
  }
  const devHit = loadLocalBannedDevices().find((b) => b.deviceId === deviceId);
  if (devHit) {
    return { banned: true, type: 'device', reason: devHit.reason };
  }
  return { banned: false };
}

// =====================================================================
// PUBLIC AUTH & PERSISTENCE API
// =====================================================================

export async function getCurrentSessionProfile(options?: {
  light?: boolean;
}): Promise<{
  profile: PlayerProfile | null;
  accessBan: AccessBanInfo;
}> {
  const deviceId = getDeviceFingerprintId();
  const sb = getSupabaseClient();

  if (sb && isSupabaseConfigured()) {
    const [sessionRes, accessBan] = await Promise.all([
      sb.auth.getSession(),
      options?.light ? Promise.resolve({ banned: false } as AccessBanInfo) : checkCurrentClientBan(),
    ]);
    const sessionData = sessionRes.data;

    const user = sessionData.session?.user;
    if (!user) return { profile: null, accessBan };

    const prof = await fetchProfileRowSafe(user.id);
    if (!prof) return { profile: null, accessBan };

    // Обновляем IP и устройство в фоне (уже троттлится раз в 5 мин)
    if (!options?.light) {
      void fetchPublicIp().then((ip) => touchClientMeta(prof.id, ip, deviceId));
    }

    if (!isAdminRole(prof.role) && isAccountBanActive(prof)) {
      const untilTxt = prof.banUntil
        ? ` (до ${new Date(prof.banUntil).toLocaleString('ru-RU')})`
        : '';
      return {
        profile: prof,
        accessBan: {
          banned: true,
          type: 'account',
          reason: `${prof.banReason ?? 'Ваш аккаунт заблокирован администратором.'}${untilTxt}`,
        },
      };
    }

    if (isAdminRole(prof.role)) {
      return { profile: prof, accessBan: { banned: false } };
    }

    return { profile: prof, accessBan };
  }

  // Local fallback
  const accessBan = await checkCurrentClientBan();
  try {
    const uid = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!uid) return { profile: null, accessBan };
    const found = loadLocalPlayers().find((p) => p.id === uid);
    if (!found) return { profile: null, accessBan };
    const prof = toPublicProfile(found);
    if (!isAdminRole(prof.role) && isAccountBanActive(prof)) {
      return {
        profile: prof,
        accessBan: {
          banned: true,
          type: 'account',
          reason: prof.banReason ?? 'Ваш аккаунт заблокирован администратором.',
        },
      };
    }
    return { profile: prof, accessBan: isAdminRole(prof.role) ? { banned: false } : accessBan };
  } catch {
    return { profile: null, accessBan };
  }
}

export async function registerPlayer(
  rawUsername: string,
  rawPassword: string
): Promise<{ profile?: PlayerProfile; accessBan?: AccessBanInfo; error?: string }> {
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

  const deviceId = getDeviceFingerprintId();
  const ip = await fetchPublicIp();
  const accessBan = await checkCurrentClientBan();
  if (accessBan.banned) {
    return {
      accessBan,
      error: accessBan.reason ?? 'Регистрация с этого устройства или IP заблокирована.',
    };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    return {
      error: 'Обычная регистрация отключена. Новые игроки регистрируются только через Steam.',
    };
  }

  // Local fallback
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
    isBanned: false,
    banReason: null,
    bannedAt: null,
    banUntil: null,
    lastIp: ip,
    lastDeviceId: deviceId,
    warnings: [],
    adminNote: null,
    personalMessage: null,
    tags: [],
    hackerFlag: false,
    hackerAttempts: 0,
    lastHackerAt: null,
      playerNotes: '',
      steamId: null,
      steamName: null,
      steamAvatar: null,
      callsignSet: true,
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
    enteredPassword: `IP: ${ip ?? 'локально'} | ${deviceId}`,
    success: true,
  });

  return { profile: toPublicProfile(created) };
}

export async function loginPlayer(
  rawUsername: string,
  rawPassword: string
): Promise<{ profile?: PlayerProfile; accessBan?: AccessBanInfo; error?: string }> {
  const username = rawUsername.trim();
  const password = rawPassword.trim();

  if (!username || !password) {
    return { error: 'Введите логин/позывной и пароль.' };
  }

  const deviceId = getDeviceFingerprintId();
  const ip = await fetchPublicIp();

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

    const prof = await fetchProfileRowSafe(data.user.id);
    if (!prof) {
      return { error: 'Профиль игрока не найден в базе данных.' };
    }

    // Админ и Суперадмин всегда могут войти, даже если тестируют бан
    if (!isAdminRole(prof.role)) {
      if (isAccountBanActive(prof)) {
        const untilTxt = prof.banUntil
          ? ` (до ${new Date(prof.banUntil).toLocaleString('ru-RU')})`
          : '';
        return {
          profile: prof,
          accessBan: {
            banned: true,
            type: 'account',
            reason: `${prof.banReason ?? 'Ваш аккаунт заблокирован администратором.'}${untilTxt}`,
          },
        };
      }
      const envBan = await checkCurrentClientBan();
      if (envBan.banned) {
        await sb.auth.signOut();
        return { accessBan: envBan, error: envBan.reason };
      }
    }

    await touchClientMeta(prof.id, ip, deviceId);
    await logPasswordEvent({
      userId: prof.id,
      username: prof.username,
      eventType: 'login',
      targetKey: 'ACCOUNT',
      enteredPassword: `IP: ${ip ?? 'скрыт'} | ${deviceId}`,
      success: true,
    });

    return { profile: { ...prof, lastIp: ip ?? prof.lastIp, lastDeviceId: deviceId } };
  }

  // Local fallback
  const players = loadLocalPlayers();
  const idx = players.findIndex(
    (p) => p.username.toLowerCase() === username.toLowerCase()
  );
  if (idx === -1 || players[idx].passwordHash !== simpleHash(password)) {
    return { error: 'Неверный логин/позывной или пароль.' };
  }

  const found = players[idx];
  if (!isAdminRole(found.role)) {
    if (isAccountBanActive(found)) {
      return {
        profile: toPublicProfile(found),
        accessBan: {
          banned: true,
          type: 'account',
          reason: found.banReason ?? 'Ваш аккаунт заблокирован администратором.',
        },
      };
    }
    const envBan = await checkCurrentClientBan();
    if (envBan.banned) {
      return { accessBan: envBan, error: envBan.reason };
    }
  }

  const now = new Date().toISOString();
  players[idx] = {
    ...found,
    lastLoginAt: now,
    lastIp: ip ?? found.lastIp,
    lastDeviceId: deviceId,
  };
  saveLocalPlayers(players);
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, found.id);
  } catch {
    // ignore
  }

  const profile = toPublicProfile(players[idx]);
  await logPasswordEvent({
    userId: profile.id,
    username: profile.username,
    eventType: 'login',
    targetKey: 'ACCOUNT',
    enteredPassword: `IP: ${ip ?? 'локально'} | ${deviceId}`,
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
// ADMIN API (ДОСТУПЫ + ВЫГОВОРЫ + БАНЫ АККАУНТА / IP / УСТРОЙСТВА)
// =====================================================================

export async function fetchAllPlayersAdmin(): Promise<{
  players: PlayerProfile[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const v19 = await sb
        .from('profiles')
        .select(V19_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (!v19.error && v19.data) {
        return {
          players: v19.data.map((r) =>
            mapDbRowToProfile(r as unknown as Record<string, unknown>)
          ),
        };
      }

      const v10 = await sb
        .from('profiles')
        .select(V10_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (!v10.error && v10.data) {
        return {
          players: v10.data.map((r) =>
            mapDbRowToProfile(r as unknown as Record<string, unknown>)
          ),
        };
      }

      const v9 = await sb
        .from('profiles')
        .select(V9_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (!v9.error && v9.data) {
        return {
          players: v9.data.map((r) =>
            mapDbRowToProfile(r as unknown as Record<string, unknown>)
          ),
        };
      }

      const v3 = await sb
        .from('profiles')
        .select(V3_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (!v3.error && v3.data) {
        return {
          players: v3.data.map((r) =>
            mapDbRowToProfile(r as unknown as Record<string, unknown>)
          ),
        };
      }

      const full = await sb
        .from('profiles')
        .select(FULL_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (!full.error && full.data) {
        return {
          players: full.data.map((r) =>
            mapDbRowToProfile(r as unknown as Record<string, unknown>)
          ),
        };
      }

      // Fallback если миграция moderation ещё не применена
      const basic = await sb
        .from('profiles')
        .select(BASIC_PROFILE_SELECT)
        .order('last_login_at', { ascending: false });

      if (basic.error) return { players: [], error: basic.error.message };
      return {
        players: (basic.data ?? []).map((r) =>
          mapDbRowToProfile(r as unknown as Record<string, unknown>)
        ),
      };
    } catch (err) {
      return {
        players: [],
        error: err instanceof Error ? err.message : 'Сетевой сбой загрузки игроков',
      };
    }
  }

  const local = loadLocalPlayers()
    .map(toPublicProfile)
    .sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
  return { players: local };
}

export async function fetchAllEventsAdmin(limit = 200): Promise<{
  events: UnlockEventRecord[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb
        .from('unlock_events')
        .select('id, user_id, username, event_type, target_key, entered_password, success, created_at')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) return { events: [], error: error.message };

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
    } catch (err) {
      return {
        events: [],
        error: err instanceof Error ? err.message : 'Сетевой сбой загрузки журнала',
      };
    }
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

export async function adminUpdatePlayerWarnings(
  targetUserId: string,
  warnings: PlayerWarning[]
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb
      .from('profiles')
      .update({ warnings })
      .eq('id', targetUserId);
    return error ? { error: error.message } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], warnings };
    saveLocalPlayers(players);
  }
  return {};
}

export async function adminSetAccountBan(
  targetUserId: string,
  banned: boolean,
  reason: string | null
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb
      .from('profiles')
      .update({
        is_banned: banned,
        ban_reason: banned ? reason || 'Заблокирован администратором.' : null,
        banned_at: banned ? new Date().toISOString() : null,
      })
      .eq('id', targetUserId);
    return error ? { error: error.message } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = {
      ...players[idx],
      isBanned: banned,
      banReason: banned ? reason || 'Заблокирован администратором.' : null,
      bannedAt: banned ? new Date().toISOString() : null,
    };
    saveLocalPlayers(players);
  }
  return {};
}

export async function fetchBansAdmin(): Promise<{
  ips: BannedIpEntry[];
  devices: BannedDeviceEntry[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const [ipRes, devRes] = await Promise.all([
        sb.from('banned_ips').select('ip, reason, banned_by, created_at').order('created_at', { ascending: false }),
        sb.from('banned_devices').select('device_id, reason, banned_by, created_at').order('created_at', { ascending: false }),
      ]);
      if (ipRes.error || devRes.error) {
        return {
          ips: [],
          devices: [],
          error: ipRes.error?.message || devRes.error?.message,
        };
      }
      return {
        ips: (ipRes.data ?? []).map((r) => ({
          ip: r.ip,
          reason: r.reason ?? '',
          bannedBy: r.banned_by ?? 'Админ',
          createdAt: r.created_at,
        })),
        devices: (devRes.data ?? []).map((r) => ({
          deviceId: r.device_id,
          reason: r.reason ?? '',
          bannedBy: r.banned_by ?? 'Админ',
          createdAt: r.created_at,
        })),
      };
    } catch (err) {
      return {
        ips: [],
        devices: [],
        error: err instanceof Error ? err.message : 'Сетевой сбой загрузки банов',
      };
    }
  }

  return { ips: loadLocalBannedIps(), devices: loadLocalBannedDevices() };
}

export async function adminBanIp(
  ip: string,
  reason: string,
  bannedBy: string
): Promise<{ error?: string }> {
  const cleanIp = ip.trim();
  if (!cleanIp) return { error: 'IP-адрес не указан.' };

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('banned_ips').upsert({
      ip: cleanIp,
      reason: reason.trim() || 'Бан по IP-адресу.',
      banned_by: bannedBy,
    });
    return error ? { error: error.message } : {};
  }

  const list = loadLocalBannedIps().filter((b) => b.ip !== cleanIp);
  list.unshift({
    ip: cleanIp,
    reason: reason.trim() || 'Бан по IP-адресу.',
    bannedBy,
    createdAt: new Date().toISOString(),
  });
  saveLocalBannedIps(list);
  return {};
}

export async function adminUnbanIp(ip: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('banned_ips').delete().eq('ip', ip);
    return error ? { error: error.message } : {};
  }
  saveLocalBannedIps(loadLocalBannedIps().filter((b) => b.ip !== ip));
  return {};
}

export async function adminBanDevice(
  deviceId: string,
  reason: string,
  bannedBy: string
): Promise<{ error?: string }> {
  const cleanId = deviceId.trim();
  if (!cleanId) return { error: 'ID устройства не определён.' };

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('banned_devices').upsert({
      device_id: cleanId,
      reason: reason.trim() || 'Бан устройства/браузера.',
      banned_by: bannedBy,
    });
    return error ? { error: error.message } : {};
  }

  const list = loadLocalBannedDevices().filter((b) => b.deviceId !== cleanId);
  list.unshift({
    deviceId: cleanId,
    reason: reason.trim() || 'Бан устройства/браузера.',
    bannedBy,
    createdAt: new Date().toISOString(),
  });
  saveLocalBannedDevices(list);
  return {};
}

export type UnlockScope =
  | 'section'
  | 'faction'
  | 'member'
  | 'stash'
  | 'stash_global'
  | 'docs_cmd';

export interface VerifyUnlockResult {
  ok: boolean;
  unlockedId?: string;
  unlockedState?: PersistedUnlockState;
  rateLimited?: boolean;
  trapBurned?: boolean;
  serverVerified?: boolean;
  networkError?: boolean;
  error?: string;
}

export interface SupabaseDiagnosticsResult {
  configured: boolean;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  detail: string;
}

export async function checkSupabaseConnectionDiagnostics(): Promise<SupabaseDiagnosticsResult> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      ok: false,
      statusCode: null,
      latencyMs: 0,
      detail: 'Supabase не настроен (локальный режим).',
    };
  }
  const started = Date.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `${SUPABASE_CONFIG.url}/rest/v1/site_settings?select=id&limit=1`,
      {
        headers: {
          apikey: SUPABASE_CONFIG.anonKey,
          Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        },
        signal: controller.signal,
      }
    );
    const latencyMs = Date.now() - started;
    if (res.status === 429) {
      return {
        configured: true,
        ok: false,
        statusCode: 429,
        latencyMs,
        detail: 'HTTP 429 (превышен лимит запросов / возможный флуд или DDoS).',
      };
    }
    if (res.status >= 500) {
      return {
        configured: true,
        ok: false,
        statusCode: res.status,
        latencyMs,
        detail: `HTTP ${res.status} (временный сбой сервера Supabase или пауза проекта).`,
      };
    }
    if (!res.ok) {
      return {
        configured: true,
        ok: false,
        statusCode: res.status,
        latencyMs,
        detail: `HTTP ${res.status} (${res.statusText || 'ошибка доступа к БД'}).`,
      };
    }
    return {
      configured: true,
      ok: true,
      statusCode: res.status,
      latencyMs,
      detail: `Подключение стабильно (${latencyMs} мс).`,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      configured: true,
      ok: false,
      statusCode: null,
      latencyMs,
      detail: isAbort
        ? 'Таймаут >5.5с: Supabase не отвечает (блокировка провайдера / перегрузка).'
        : `Нет связи с Supabase (${err instanceof Error ? err.message : 'Failed to fetch'}).`,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export interface ServerSecurityStatus {
  serverVault: boolean;
  passwordCount: number;
}

export async function checkServerSecurityStatus(): Promise<ServerSecurityStatus> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { serverVault: false, passwordCount: 0 };
  }
  try {
    const { data, error } = await sb.rpc('check_security_status');
    if (!error && data && typeof data === 'object') {
      const obj = data as { server_vault?: boolean; password_count?: number };
      return {
        serverVault: Boolean(obj.server_vault),
        passwordCount: Number(obj.password_count ?? 0),
      };
    }
  } catch {
    // migration_security.sql ещё не применена
  }
  return { serverVault: false, passwordCount: 0 };
}

export async function verifyAndUnlockPassword(input: {
  profile: PlayerProfile;
  scope: UnlockScope;
  targetId: string;
  enteredPassword: string;
  logTargetKey: string;
  fallbackAllowedPasswords?: string[];
  fallbackStashMap?: { id: string; code: string; password: string }[];
  trapOnly?: boolean;
}): Promise<VerifyUnlockResult> {
  const cleanPass = sanitizeInputText(input.enteredPassword, 120);
  const bucketKey = `${input.scope}:${input.targetId}`;

  if (input.scope !== 'docs_cmd') {
    const throttle = checkClientRateLimit(bucketKey);
    if (!throttle.allowed) {
      return {
        ok: false,
        rateLimited: true,
        error: `Слишком много неверных попыток. Подождите ${throttle.waitSec} сек.`,
      };
    }
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const rpcName = input.trapOnly
        ? 'verify_section_password_only'
        : 'verify_and_unlock';
      const { data, error } = await sb.rpc(rpcName, {
        p_scope: input.scope,
        p_target_id: input.targetId,
        p_password: cleanPass,
      });

      const fnMissing =
        error &&
        (error.code === 'PGRST202' ||
          error.code === '42883' ||
          error.message.toLowerCase().includes('could not find the function'));

      if (!fnMissing) {
        if (error) {
          const msg = (error.message || '').toLowerCase();
          const isRateLimit = msg.includes('429') || msg.includes('too many') || msg.includes('rate');
          const isNetOrServer =
            isRateLimit ||
            msg.includes('fetch') ||
            msg.includes('network') ||
            msg.includes('timeout') ||
            msg.includes('502') ||
            msg.includes('503') ||
            msg.includes('504') ||
            msg.includes('500') ||
            msg.includes('jwt');
          return {
            ok: false,
            networkError: isNetOrServer || true,
            rateLimited: isRateLimit,
            error: isRateLimit
              ? 'Сервер временно ограничил запросы (HTTP 429). Подождите 10–15 сек.'
              : `Ошибка связи с сервером проверки паролей: ${error.message}`,
          };
        }
        const res = (data ?? {}) as {
          ok?: boolean;
          unlocked_id?: string;
          unlocked_state?: unknown;
          rate_limited?: boolean;
          trap_burned?: boolean;
          error?: string;
        };
        const ok = Boolean(res.ok);
        if (input.scope !== 'docs_cmd') {
          recordClientPasswordResult(bucketKey, ok);
        }
        return {
          ok,
          unlockedId: res.unlocked_id,
          unlockedState: res.unlocked_state
            ? normalizeUnlockState(res.unlocked_state)
            : undefined,
          rateLimited: Boolean(res.rate_limited),
          trapBurned: Boolean(res.trap_burned),
          serverVerified: true,
          error: res.error,
        };
      } else if (input.trapOnly) {
        // Fallback до запуска migration_v15: проверяем пароль на сервере через verify_and_unlock,
        // но не применяем unlockedState локально до завершения мини-игр
        const { data: fbData, error: fbErr } = await sb.rpc('verify_and_unlock', {
          p_scope: input.scope,
          p_target_id: input.targetId,
          p_password: cleanPass,
        });
        if (!fbErr) {
          const res = (fbData ?? {}) as {
            ok?: boolean;
            unlocked_id?: string;
            rate_limited?: boolean;
            error?: string;
          };
          const ok = Boolean(res.ok);
          recordClientPasswordResult(bucketKey, ok);
          return {
            ok,
            unlockedId: res.unlocked_id,
            rateLimited: Boolean(res.rate_limited),
            serverVerified: true,
            error: res.error,
          };
        }
        return {
          ok: false,
          networkError: true,
          error: `Ошибка связи с сервером проверки паролей: ${fbErr.message}`,
        };
      }
    } catch (err) {
      // Если облачный Supabase настроен, сетевой сбой НЕ должен маскироваться под неверный пароль
      if (isSupabaseConfigured()) {
        const msg = err instanceof Error ? err.message : 'Сбой сети';
        return {
          ok: false,
          networkError: true,
          error: `Нет связи с сервером авторизации (Supabase): ${msg}. Проверьте интернет / VPN.`,
        };
      }
    }
  }

  // Fallback проверка (локальный режим или до запуска migration_security.sql)
  const upper = cleanPass.toUpperCase();
  let matchedId: string | undefined;
  let ok = false;

  if (input.scope === 'docs_cmd') {
    ok = true;
    matchedId = 'docs';
  } else if (input.scope === 'stash_global') {
    const found = input.fallbackStashMap?.find(
      (s) => s.password.trim().toUpperCase() === upper
    );
    if (found) {
      ok = true;
      matchedId = found.id;
    }
  } else {
    ok = Boolean(
      input.fallbackAllowedPasswords?.some((p) => p.trim().toUpperCase() === upper)
    );
    if (ok) matchedId = input.targetId;
  }

  if (input.scope !== 'docs_cmd') {
    recordClientPasswordResult(bucketKey, ok);
  }

  const eventType: UnlockEventType = !ok
    ? 'failed_password'
    : input.scope === 'faction'
      ? 'unlock_faction'
      : input.scope === 'member'
        ? 'unlock_member'
        : input.scope === 'stash' || input.scope === 'stash_global'
          ? 'unlock_stash'
          : 'unlock_section';

  await logPasswordEvent({
    userId: input.profile.id,
    username: input.profile.username,
    eventType,
    targetKey: matchedId && input.scope === 'stash_global' ? matchedId : input.logTargetKey,
    enteredPassword: cleanPass || '(пусто)',
    success: ok,
  });

  if (!ok) {
    return { ok: false, error: 'Неверный пароль.' };
  }

  if (input.trapOnly) {
    const next = normalizeUnlockState(input.profile.unlockedState);
    if (next.quantumTrapUsed && !next.quantum) {
      return {
        ok: false,
        trapBurned: true,
        error:
          'Вы уже использовали единственную попытку взлома QIT-06 и не смогли подавить защиту. Ключ аннулирован.',
      };
    }
    next.quantumTrapUsed = true;
    await saveMyUnlocks(input.profile.id, next);
    return {
      ok: true,
      unlockedId: matchedId,
      unlockedState: next,
      serverVerified: false,
    };
  }

  const next = normalizeUnlockState(input.profile.unlockedState);
  if (input.scope === 'section' || input.scope === 'docs_cmd') {
    const k = (matchedId ?? input.targetId) as keyof Omit<
      PersistedUnlockState,
      'factions' | 'factionMembers' | 'unlockedStashes' | 'docsVia'
    >;
    if (k in next) {
      next[k] = true;
      if (k === 'docs') {
        next.docsVia = input.scope === 'docs_cmd' ? 'cmd' : 'password';
      }
    }
  } else if (input.scope === 'faction' && matchedId) {
    next.factions[matchedId] = true;
  } else if (input.scope === 'member' && matchedId) {
    next.factionMembers[matchedId] = true;
  } else if ((input.scope === 'stash' || input.scope === 'stash_global') && matchedId) {
    next.unlockedStashes[matchedId] = true;
  }

  await saveMyUnlocks(input.profile.id, next);
  return {
    ok: true,
    unlockedId: matchedId,
    unlockedState: next,
    serverVerified: false,
  };
}

export async function adminUnbanDevice(deviceId: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('banned_devices').delete().eq('device_id', deviceId);
    return error ? { error: error.message } : {};
  }
  saveLocalBannedDevices(loadLocalBannedDevices().filter((b) => b.deviceId !== deviceId));
  return {};
}

const LOCAL_SITE_SETTINGS_KEY = 'stag_local_site_settings_v1';

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      let res = await sb
        .from('site_settings')
        .select(
          'maintenance_mode, maintenance_message, announcement_enabled, announcement_level, announcement_text, hidden_tabs, quantum_trap_enabled, updated_by, updated_at'
        )
        .eq('id', 1)
        .maybeSingle();

      if (res.error) {
        // Fallback до запуска migration_v15_quantum_trap.sql
        const fbV3 = await sb
          .from('site_settings')
          .select(
            'maintenance_mode, maintenance_message, announcement_enabled, announcement_level, announcement_text, hidden_tabs, updated_by, updated_at'
          )
          .eq('id', 1)
          .maybeSingle();
        if (!fbV3.error && fbV3.data) {
          const d = fbV3.data;
          return {
            maintenanceMode: Boolean(d.maintenance_mode),
            maintenanceMessage:
              d.maintenance_message || DEFAULT_SITE_SETTINGS.maintenanceMessage,
            announcementEnabled: Boolean(d.announcement_enabled),
            announcementLevel:
              d.announcement_level === 'info' || d.announcement_level === 'alert'
                ? d.announcement_level
                : 'warning',
            announcementText: d.announcement_text ?? '',
            hiddenTabs: Array.isArray(d.hidden_tabs) ? d.hidden_tabs.map(String) : [],
            quantumTrapEnabled: true,
            updatedBy: d.updated_by ?? null,
            updatedAt: d.updated_at ?? null,
          };
        }

        // Fallback до запуска migration_v3_ultimate.sql
        const fallback = await sb
          .from('site_settings')
          .select(
            'maintenance_mode, maintenance_message, announcement_enabled, announcement_level, announcement_text, updated_by, updated_at'
          )
          .eq('id', 1)
          .maybeSingle();
        if (!fallback.error && fallback.data) {
          const d = fallback.data;
          return {
            maintenanceMode: Boolean(d.maintenance_mode),
            maintenanceMessage:
              d.maintenance_message || DEFAULT_SITE_SETTINGS.maintenanceMessage,
            announcementEnabled: Boolean(d.announcement_enabled),
            announcementLevel:
              d.announcement_level === 'info' || d.announcement_level === 'alert'
                ? d.announcement_level
                : 'warning',
            announcementText: d.announcement_text ?? '',
            hiddenTabs: [],
            quantumTrapEnabled: true,
            updatedBy: d.updated_by ?? null,
            updatedAt: d.updated_at ?? null,
          };
        }
      }

      const data = res.data;
      if (!res.error && data) {
        return {
          maintenanceMode: Boolean(data.maintenance_mode),
          maintenanceMessage:
            data.maintenance_message || DEFAULT_SITE_SETTINGS.maintenanceMessage,
          announcementEnabled: Boolean(data.announcement_enabled),
          announcementLevel:
            data.announcement_level === 'info' || data.announcement_level === 'alert'
              ? data.announcement_level
              : 'warning',
          announcementText: data.announcement_text ?? '',
          hiddenTabs: Array.isArray(data.hidden_tabs) ? data.hidden_tabs.map(String) : [],
          quantumTrapEnabled:
            data.quantum_trap_enabled === undefined
              ? true
              : Boolean(data.quantum_trap_enabled),
          updatedBy: data.updated_by ?? null,
          updatedAt: data.updated_at ?? null,
        };
      }
    } catch {
      // migration_admin_tools.sql ещё не применена
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_SITE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_SITE_SETTINGS, ...(JSON.parse(raw) as Partial<SiteSettings>) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SITE_SETTINGS;
}

export async function adminUpdateSiteSettings(
  next: SiteSettings,
  updatedBy: string
): Promise<{ error?: string }> {
  const payload = {
    id: 1,
    maintenance_mode: next.maintenanceMode,
    maintenance_message:
      next.maintenanceMessage.trim() || DEFAULT_SITE_SETTINGS.maintenanceMessage,
    announcement_enabled: next.announcementEnabled,
    announcement_level: next.announcementLevel,
    announcement_text: next.announcementText.trim(),
    hidden_tabs: next.hiddenTabs ?? [],
    quantum_trap_enabled: next.quantumTrapEnabled ?? true,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  };

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('site_settings').upsert(payload);
    if (error && error.message.toLowerCase().includes('quantum_trap_enabled')) {
      const { quantum_trap_enabled: _dropQ, ...withoutQ } = payload;
      const retryQ = await sb.from('site_settings').upsert(withoutQ);
      if (retryQ.error && retryQ.error.message.toLowerCase().includes('hidden_tabs')) {
        const { hidden_tabs: _dropH, ...legacyPayload } = withoutQ;
        const retryLegacy = await sb.from('site_settings').upsert(legacyPayload);
        return retryLegacy.error ? { error: retryLegacy.error.message } : {};
      }
      return retryQ.error ? { error: retryQ.error.message } : {};
    }
    if (error && error.message.toLowerCase().includes('hidden_tabs')) {
      const { hidden_tabs: _drop, ...legacyPayload } = payload;
      const retry = await sb.from('site_settings').upsert(legacyPayload);
      return retry.error ? { error: retry.error.message } : {};
    }
    return error ? { error: error.message } : {};
  }

  try {
    localStorage.setItem(
      LOCAL_SITE_SETTINGS_KEY,
      JSON.stringify({
        ...next,
        maintenanceMessage: payload.maintenance_message,
        announcementText: payload.announcement_text,
        updatedBy,
        updatedAt: payload.updated_at,
      })
    );
  } catch {
    // ignore
  }
  return {};
}

export async function fetchVaultPasswordsAdmin(): Promise<{
  rows: VaultPasswordRow[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb
        .from('vault_passwords')
        .select('scope, target_id, passwords')
        .order('scope', { ascending: true })
        .order('target_id', { ascending: true });
      if (error) {
        return { rows: [], error: error.message };
      }
      return {
        rows: (data ?? []).map((r) => ({
          scope: r.scope,
          targetId: r.target_id,
          passwords: Array.isArray(r.passwords) ? r.passwords.map(String) : [],
        })),
      };
    } catch (err) {
      return {
        rows: [],
        error: err instanceof Error ? err.message : 'Сетевой сбой загрузки паролей',
      };
    }
  }
  return { rows: [] };
}

export async function adminUpsertVaultPassword(
  scope: string,
  targetId: string,
  passwords: string[]
): Promise<{ error?: string }> {
  const cleaned = passwords.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return { error: 'Укажите хотя бы один непустой пароль.' };
  }

  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { error: 'Редактирование таблицы паролей доступно при подключённом Supabase.' };
  }

  const { error } = await sb.from('vault_passwords').upsert({
    scope,
    target_id: targetId,
    passwords: cleaned,
  });
  return error ? { error: error.message } : {};
}

export async function adminSetPlayerRole(
  targetUserId: string,
  role: PlayerRole
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_set_player_role', {
      p_user_id: targetUserId,
      p_role: role,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { error?: string };
    return res.error ? { error: res.error } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], role };
    saveLocalPlayers(players);
  }
  return {};
}

export async function adminWipeAllUnlocks(
  mode: 'stashes' | 'all'
): Promise<{ affected?: number; error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_wipe_all_unlocks', {
      p_mode: mode,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { ok?: boolean; affected?: number; error?: string };
    if (res.error) return { error: res.error };
    return { affected: res.affected ?? 0 };
  }

  const players = loadLocalPlayers();
  let affected = 0;
  const updated = players.map((p) => {
    if (isAdminRole(p.role)) return p;
    affected += 1;
    if (mode === 'stashes') {
      return {
        ...p,
        unlockedState: { ...p.unlockedState, unlockedStashes: {} },
      };
    }
    return {
      ...p,
      unlockedState: createEmptyUnlockState(),
    };
  });
  saveLocalPlayers(updated);
  return { affected };
}

export async function adminClearEvents(
  daysOlder = 0
): Promise<{ deleted?: number; error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_clear_events', {
      p_days_older: daysOlder,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { ok?: boolean; deleted?: number; error?: string };
    if (res.error) return { error: res.error };
    return { deleted: res.deleted ?? 0 };
  }

  const events = loadLocalEvents();
  if (daysOlder <= 0) {
    saveLocalEvents([]);
    return { deleted: events.length };
  }
  const cutoff = Date.now() - daysOlder * 86_400_000;
  const kept = events.filter((e) => new Date(e.createdAt).getTime() >= cutoff);
  saveLocalEvents(kept);
  return { deleted: events.length - kept.length };
}

// =====================================================================
// V3: CMD HACKER FLAG, ONE-TIME KEYS, ACCOUNT MANAGEMENT, LEADERBOARD
// =====================================================================

const LOCAL_OTK_KEY = 'stag_local_otk_v1';

export async function reportCmdHackFail(
  userId: string,
  username: string,
  reason: string
): Promise<{
  ok: boolean;
  hackerAttempts?: number;
  lastHackerAt?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('report_cmd_hack_fail', {
        p_reason: reason,
      });
      if (!error && data && (data as { ok?: boolean }).ok) {
        const res = data as {
          hacker_attempts?: number;
          last_hacker_at?: string;
        };
        return {
          ok: true,
          hackerAttempts:
            typeof res.hacker_attempts === 'number'
              ? res.hacker_attempts
              : undefined,
          lastHackerAt: res.last_hacker_at,
        };
      }
    } catch {
      // fallback ниже
    }
  }

  const nowIso = new Date().toISOString();
  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === userId);
  let nextAttempts = 1;
  if (idx !== -1) {
    const cur = players[idx];
    const currentTrace = getStagTraceInfo(
      Boolean(cur.hackerFlag),
      cur.hackerAttempts ?? 0,
      cur.lastHackerAt
    );
    nextAttempts = Math.min(4, currentTrace.attempts + 1);
    const prevTags = Array.isArray(cur.tags) ? cur.tags : [];
    const nextTags = prevTags.includes('ВЗЛОМЩИК') ? prevTags : [...prevTags, 'ВЗЛОМЩИК'];
    players[idx] = {
      ...cur,
      hackerFlag: true,
      hackerAttempts: nextAttempts,
      lastHackerAt: nowIso,
      tags: nextTags,
    };
    saveLocalPlayers(players);
  }
  const targetKey = reason.startsWith('ПАРОЛЬ')
    ? 'WRONG_PASSWORD'
    : reason.startsWith('ФАЙЛЫ')
      ? 'RAPID_FILES'
      : 'CMD_HACK_FAIL';
  await logPasswordEvent({
    userId,
    username,
    eventType: 'failed_password',
    targetKey,
    enteredPassword: reason,
    success: false,
  });
  return { ok: true, hackerAttempts: nextAttempts, lastHackerAt: nowIso };
}

export async function syncStagTraceDecay(userId: string): Promise<{
  changed: boolean;
  hackerFlag?: boolean;
  hackerAttempts?: number;
  lastHackerAt?: string | null;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('sync_stag_trace_decay');
      if (!error && data) {
        const res = data as {
          changed?: boolean;
          hacker_flag?: boolean;
          hacker_attempts?: number;
          last_hacker_at?: string | null;
        };
        return {
          changed: Boolean(res.changed),
          hackerFlag: res.hacker_flag,
          hackerAttempts: res.hacker_attempts,
          lastHackerAt: res.last_hacker_at ?? null,
        };
      }
    } catch {
      // migration_stag_trace_v4.sql может быть ещё не применена
    }
    return { changed: false };
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === userId);
  if (idx === -1) return { changed: false };
  const cur = players[idx];
  if (!cur.hackerFlag || !cur.lastHackerAt) return { changed: false };

  const trace = getStagTraceInfo(
    Boolean(cur.hackerFlag),
    cur.hackerAttempts ?? 0,
    cur.lastHackerAt
  );
  if (trace.decayedSteps <= 0) return { changed: false };

  if (trace.attempts <= 0) {
    players[idx] = {
      ...cur,
      hackerFlag: false,
      hackerAttempts: 0,
      lastHackerAt: null,
      tags: (cur.tags ?? []).filter((t) => t !== 'ВЗЛОМЩИК'),
    };
    saveLocalPlayers(players);
    return {
      changed: true,
      hackerFlag: false,
      hackerAttempts: 0,
      lastHackerAt: null,
    };
  }

  const shiftedMs =
    new Date(cur.lastHackerAt).getTime() +
    trace.decayedSteps * STAG_DECAY_INTERVAL_SEC * 1000;
  const newLast = new Date(shiftedMs).toISOString();
  players[idx] = {
    ...cur,
    hackerFlag: true,
    hackerAttempts: trace.attempts,
    lastHackerAt: newLast,
  };
  saveLocalPlayers(players);
  return {
    changed: true,
    hackerFlag: true,
    hackerAttempts: trace.attempts,
    lastHackerAt: newLast,
  };
}

export async function fetchMyFailCount(userId: string): Promise<number> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { count } = await sb
      .from('unlock_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('success', false);
    return Number(count ?? 0);
  }
  return loadLocalEvents().filter((e) => e.userId === userId && !e.success).length;
}

export async function fetchLeaderboard(): Promise<{
  entries: LeaderboardEntry[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('get_leaderboard');
    if (error) {
      return { entries: [], error: error.message };
    }
    const rows = Array.isArray(data) ? data : [];
    return {
      entries: rows.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        username: String(r.username ?? 'Игрок'),
        role: normalizeRole(r.role, null),
        unlockedState: normalizeUnlockState(r.unlocked_state),
        hackerFlag: Boolean(r.hacker_flag),
        tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
        failCount: Number(r.fail_count ?? 0),
      })),
    };
  }

  const events = loadLocalEvents();
  const entries: LeaderboardEntry[] = loadLocalPlayers()
    .filter((p) => !isAccountBanActive(p))
    .map((p) => ({
      id: p.id,
      username: p.username,
      role: p.role,
      unlockedState: normalizeUnlockState(p.unlockedState),
      hackerFlag: Boolean(p.hackerFlag),
      tags: Array.isArray(p.tags) ? p.tags : [],
      failCount: events.filter((e) => e.userId === p.id && !e.success).length,
    }));
  return { entries };
}

export async function fetchOneTimeKeysAdmin(): Promise<{
  keys: OneTimeKeyEntry[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb
        .from('one_time_keys')
        .select(
          'code, scope, target_id, max_uses, uses_count, note, created_by, created_at, expires_at'
        )
        .order('created_at', { ascending: false });
      if (error) return { keys: [], error: error.message };
      return {
        keys: (data ?? []).map((r) => ({
          code: r.code,
          scope: r.scope as OneTimeKeyEntry['scope'],
          targetId: r.target_id,
          maxUses: Number(r.max_uses ?? 1),
          usesCount: Number(r.uses_count ?? 0),
          note: r.note ?? null,
          createdBy: r.created_by ?? null,
          createdAt: r.created_at,
          expiresAt: r.expires_at ?? null,
        })),
      };
    } catch (err) {
      return {
        keys: [],
        error: err instanceof Error ? err.message : 'Сетевой сбой загрузки одноразовых ключей',
      };
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_OTK_KEY);
    return { keys: raw ? (JSON.parse(raw) as OneTimeKeyEntry[]) : [] };
  } catch {
    return { keys: [] };
  }
}

export async function adminCreateOneTimeKey(input: {
  code: string;
  scope: 'section' | 'faction' | 'member' | 'stash';
  targetId: string;
  maxUses: number;
  note?: string;
  createdBy: string;
}): Promise<{ error?: string }> {
  const cleanCode = input.code.trim().toUpperCase();
  if (cleanCode.length < 3) return { error: 'Код должен быть минимум 3 символа.' };

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('one_time_keys').insert({
      code: cleanCode,
      scope: input.scope,
      target_id: input.targetId,
      max_uses: Math.max(1, input.maxUses),
      note: input.note?.trim() || null,
      created_by: input.createdBy,
    });
    return error ? { error: error.message } : {};
  }

  const prev = (await fetchOneTimeKeysAdmin()).keys;
  const next: OneTimeKeyEntry = {
    code: cleanCode,
    scope: input.scope,
    targetId: input.targetId,
    maxUses: Math.max(1, input.maxUses),
    usesCount: 0,
    note: input.note?.trim() || null,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
    expiresAt: null,
  };
  try {
    localStorage.setItem(LOCAL_OTK_KEY, JSON.stringify([next, ...prev]));
  } catch {
    // ignore
  }
  return {};
}

export async function adminDeleteOneTimeKey(code: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('one_time_keys').delete().eq('code', code);
    return error ? { error: error.message } : {};
  }
  const prev = (await fetchOneTimeKeysAdmin()).keys.filter((k) => k.code !== code);
  try {
    localStorage.setItem(LOCAL_OTK_KEY, JSON.stringify(prev));
  } catch {
    // ignore
  }
  return {};
}

export async function adminRenamePlayer(
  targetUserId: string,
  newUsername: string
): Promise<{ error?: string }> {
  const clean = newUsername.trim();
  if (clean.length < 2 || clean.length > 32) {
    return { error: 'Логин должен быть от 2 до 32 символов.' };
  }
  const newEmail = usernameToSyntheticEmail(clean);

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_rename_player', {
      p_user_id: targetUserId,
      p_new_username: clean,
      p_new_email: newEmail,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { error?: string };
    return res.error ? { error: res.error } : {};
  }

  const players = loadLocalPlayers();
  if (
    players.some(
      (p) => p.id !== targetUserId && p.username.toLowerCase() === clean.toLowerCase()
    )
  ) {
    return { error: 'Такой логин уже занят.' };
  }
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], username: clean };
    saveLocalPlayers(players);
  }
  return {};
}

export async function adminResetPlayerPassword(
  targetUserId: string,
  newPassword: string
): Promise<{ error?: string }> {
  const clean = newPassword.trim();
  if (clean.length < 4) {
    return { error: 'Пароль должен содержать минимум 4 символа.' };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_reset_player_password', {
      p_user_id: targetUserId,
      p_new_password: clean,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { error?: string };
    return res.error ? { error: res.error } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], passwordHash: simpleHash(clean) };
    saveLocalPlayers(players);
  }
  return {};
}

export async function adminDeletePlayer(targetUserId: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_delete_player', {
      p_user_id: targetUserId,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { error?: string };
    return res.error ? { error: res.error } : {};
  }

  const players = loadLocalPlayers().filter((p) => p.id !== targetUserId);
  saveLocalPlayers(players);
  return {};
}

export async function adminUpdatePlayerMeta(
  targetUserId: string,
  adminNote: string,
  personalMessage: string,
  tags: string[],
  hackerFlag: boolean
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_update_player_meta', {
      p_user_id: targetUserId,
      p_admin_note: adminNote,
      p_personal_message: personalMessage,
      p_tags: tags,
      p_hacker_flag: hackerFlag,
    });
    if (error) return { error: error.message };
    const res = (data ?? {}) as { error?: string };
    return res.error ? { error: res.error } : {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = {
      ...players[idx],
      adminNote: adminNote.trim() || null,
      personalMessage: personalMessage.trim() || null,
      tags,
      hackerFlag,
    };
    saveLocalPlayers(players);
  }
  return {};
}

export async function adminSetTimedBan(
  targetUserId: string,
  banned: boolean,
  reason: string | null,
  hours = 0
): Promise<{ banUntil?: string | null; error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb.rpc('admin_set_timed_ban', {
      p_user_id: targetUserId,
      p_banned: banned,
      p_reason: reason ?? '',
      p_hours: hours,
    });
    if (!error && data && !(data as { error?: string }).error) {
      return { banUntil: (data as { ban_until?: string | null }).ban_until ?? null };
    }
    // Fallback если v3 RPC ещё не установлена
    if (hours === 0) {
      const legacy = await adminSetAccountBan(targetUserId, banned, reason);
      return legacy.error ? { error: legacy.error } : { banUntil: null };
    }
    return { error: error?.message || (data as { error?: string })?.error };
  }

  const until =
    banned && hours > 0 ? new Date(Date.now() + hours * 3_600_000).toISOString() : null;
  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = {
      ...players[idx],
      isBanned: banned,
      banReason: banned ? reason || 'Заблокирован администратором.' : null,
      bannedAt: banned ? new Date().toISOString() : null,
      banUntil: banned ? until : null,
    };
    saveLocalPlayers(players);
  }
  return { banUntil: until };
}

export async function adminSetPlayerStagTrace(
  targetUserId: string,
  nextStep: number,
  currentTags: string[]
): Promise<{
  hackerFlag: boolean;
  hackerAttempts: number;
  lastHackerAt: string | null;
  tags: string[];
  error?: string;
}> {
  const clampedStep = Math.max(0, Math.min(4, Math.round(nextStep)));
  const nextHackerFlag = clampedStep > 0;
  const cleanTags = Array.isArray(currentTags) ? currentTags : [];
  const nextTags = nextHackerFlag
    ? cleanTags.includes('ВЗЛОМЩИК')
      ? cleanTags
      : [...cleanTags, 'ВЗЛОМЩИК']
    : cleanTags.filter((t) => t !== 'ВЗЛОМЩИК');
  const nextLastHackerAt = nextHackerFlag ? new Date().toISOString() : null;

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb
      .from('profiles')
      .update({
        hacker_flag: nextHackerFlag,
        hacker_attempts: clampedStep,
        last_hacker_at: nextLastHackerAt,
        tags: nextTags,
      })
      .eq('id', targetUserId);

    if (error) {
      return {
        hackerFlag: nextHackerFlag,
        hackerAttempts: clampedStep,
        lastHackerAt: nextLastHackerAt,
        tags: nextTags,
        error: error.message,
      };
    }
    return {
      hackerFlag: nextHackerFlag,
      hackerAttempts: clampedStep,
      lastHackerAt: nextLastHackerAt,
      tags: nextTags,
    };
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === targetUserId);
  if (idx !== -1) {
    players[idx] = {
      ...players[idx],
      hackerFlag: nextHackerFlag,
      hackerAttempts: clampedStep,
      lastHackerAt: nextLastHackerAt,
      tags: nextTags,
    };
    saveLocalPlayers(players);
  }
  return {
    hackerFlag: nextHackerFlag,
    hackerAttempts: clampedStep,
    lastHackerAt: nextLastHackerAt,
    tags: nextTags,
  };
}

// =====================================================================
// V5: БЛОКНОТ ИГРОКА, РАДИОЭФИР И ДИНАМИЧЕСКИЕ МАРКЕРЫ КАРТЫ
// =====================================================================

const LOCAL_NOTES_PREFIX = 'stag_player_notes_v1_';
const LOCAL_RADIO_KEY = 'stag_radio_feed_v1';
const LOCAL_MARKERS_KEY = 'stag_map_markers_v1';

export function getLocalPlayerNotesFallback(userId: string): string {
  try {
    return localStorage.getItem(`${LOCAL_NOTES_PREFIX}${userId}`) ?? '';
  } catch {
    return '';
  }
}

export async function saveMyPlayerNotes(
  userId: string,
  notes: string
): Promise<{ error?: string }> {
  const clean = notes.slice(0, 6000);
  try {
    localStorage.setItem(`${LOCAL_NOTES_PREFIX}${userId}`, clean);
  } catch {
    // ignore
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb
      .from('profiles')
      .update({ player_notes: clean })
      .eq('id', userId);
    if (error) {
      // Если колонка player_notes ещё не создана в БД, локальная копия всё равно сохранена
      return { error: error.message };
    }
    return {};
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === userId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], playerNotes: clean };
    saveLocalPlayers(players);
  }
  return {};
}

export async function fetchRadioFeed(): Promise<{
  items: RadioFeedItem[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb
      .from('radio_feed')
      .select('id, frequency, sender, title, body, level, created_by, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error && data) {
      return {
        items: data.map((r) => ({
          id: String(r.id),
          frequency: String(r.frequency ?? '142.850 МГц'),
          sender: String(r.sender ?? 'S.T.A.G.'),
          title: String(r.title ?? ''),
          body: String(r.body ?? ''),
          level:
            r.level === 'alert' || r.level === 'warning' ? r.level : 'info',
          createdBy: r.created_by ? String(r.created_by) : null,
          createdAt: String(r.created_at),
        })),
      };
    }
    if (error) {
      return { items: [], error: error.message };
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_RADIO_KEY);
    return { items: raw ? (JSON.parse(raw) as RadioFeedItem[]) : [] };
  } catch {
    return { items: [] };
  }
}

export async function adminCreateRadioPost(input: {
  frequency: string;
  sender: string;
  title: string;
  body: string;
  level: 'info' | 'warning' | 'alert';
  createdBy: string;
}): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('radio_feed').insert({
      frequency: input.frequency.trim() || '142.850 МГц',
      sender: input.sender.trim() || 'S.T.A.G. Штаб',
      title: input.title.trim(),
      body: input.body.trim(),
      level: input.level,
      created_by: input.createdBy,
    });
    return error ? { error: error.message } : {};
  }

  const prev = (await fetchRadioFeed()).items;
  const next: RadioFeedItem = {
    id: `rad-${Date.now()}`,
    frequency: input.frequency.trim() || '142.850 МГц',
    sender: input.sender.trim() || 'S.T.A.G. Штаб',
    title: input.title.trim(),
    body: input.body.trim(),
    level: input.level,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(LOCAL_RADIO_KEY, JSON.stringify([next, ...prev]));
  } catch {
    // ignore
  }
  return {};
}

export async function adminDeleteRadioPost(id: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('radio_feed').delete().eq('id', Number(id));
    return error ? { error: error.message } : {};
  }

  const prev = (await fetchRadioFeed()).items.filter((x) => x.id !== id);
  try {
    localStorage.setItem(LOCAL_RADIO_KEY, JSON.stringify(prev));
  } catch {
    // ignore
  }
  return {};
}

export async function fetchMapMarkers(): Promise<{
  markers: DynamicMapMarker[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { data, error } = await sb
      .from('map_markers')
      .select('id, x, y, title, note, marker_type, created_by, created_at')
      .order('created_at', { ascending: false })
      .limit(60);
    if (!error && data) {
      return {
        markers: data.map((r) => ({
          id: String(r.id),
          x: Number(r.x),
          y: Number(r.y),
          title: String(r.title),
          note: r.note ? String(r.note) : null,
          markerType:
            r.marker_type === 'danger' ||
            r.marker_type === 'quarantine' ||
            r.marker_type === 'radio'
              ? r.marker_type
              : 'supply',
          createdBy: r.created_by ? String(r.created_by) : null,
          createdAt: String(r.created_at),
        })),
      };
    }
    if (error) {
      return { markers: [], error: error.message };
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_MARKERS_KEY);
    return { markers: raw ? (JSON.parse(raw) as DynamicMapMarker[]) : [] };
  } catch {
    return { markers: [] };
  }
}

export async function adminCreateMapMarker(input: {
  x: number;
  y: number;
  title: string;
  note?: string;
  markerType: MapMarkerType;
  createdBy: string;
}): Promise<{ error?: string }> {
  const x = Math.max(1, Math.min(99, Math.round(input.x * 100) / 100));
  const y = Math.max(1, Math.min(99, Math.round(input.y * 100) / 100));
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('map_markers').insert({
      x,
      y,
      title: input.title.trim(),
      note: input.note?.trim() || null,
      marker_type: input.markerType,
      created_by: input.createdBy,
    });
    return error ? { error: error.message } : {};
  }

  const prev = (await fetchMapMarkers()).markers;
  const next: DynamicMapMarker = {
    id: `m-${Date.now()}`,
    x,
    y,
    title: input.title.trim(),
    note: input.note?.trim() || null,
    markerType: input.markerType,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(LOCAL_MARKERS_KEY, JSON.stringify([next, ...prev]));
  } catch {
    // ignore
  }
  return {};
}

export async function adminDeleteMapMarker(id: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    const { error } = await sb.from('map_markers').delete().eq('id', Number(id));
    return error ? { error: error.message } : {};
  }

  const prev = (await fetchMapMarkers()).markers.filter((m) => m.id !== id);
  try {
    localStorage.setItem(LOCAL_MARKERS_KEY, JSON.stringify(prev));
  } catch {
    // ignore
  }
  return {};
}

// =====================================================================
// V6: ВЗЛОМ СЕКЦИЙ ЧЕРЕЗ КАСКАД ИГР И КОНТР-ПЕЛЕНГАЦИЯ S.T.A.G.
// =====================================================================

export interface HackCascadeStats {
  cascadesCompleted: number;
  ghostCompleted: number;
  cleanMaskings: number;
}

const LOCAL_HACK_STATS_KEY = 'stag_hack_stats_v1';

export function getHackCascadeStats(): HackCascadeStats {
  try {
    const raw = localStorage.getItem(LOCAL_HACK_STATS_KEY);
    if (!raw) return { cascadesCompleted: 0, ghostCompleted: 0, cleanMaskings: 0 };
    const parsed = JSON.parse(raw) as Partial<HackCascadeStats>;
    return {
      cascadesCompleted: Number(parsed.cascadesCompleted ?? 0),
      ghostCompleted: Number(parsed.ghostCompleted ?? 0),
      cleanMaskings: Number(parsed.cleanMaskings ?? 0),
    };
  } catch {
    return { cascadesCompleted: 0, ghostCompleted: 0, cleanMaskings: 0 };
  }
}

export function recordHackCascadeStats(delta: {
  cascades?: number;
  ghost?: number;
  cleanMasking?: number;
}): HackCascadeStats {
  const cur = getHackCascadeStats();
  const next: HackCascadeStats = {
    cascadesCompleted: cur.cascadesCompleted + (delta.cascades ?? 0),
    ghostCompleted: cur.ghostCompleted + (delta.ghost ?? 0),
    cleanMaskings: cur.cleanMaskings + (delta.cleanMasking ?? 0),
  };
  try {
    localStorage.setItem(LOCAL_HACK_STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function unlockSectionViaHack(
  userId: string,
  sectionId: 'terminal' | 'docs' | 'staff' | 'patients' | 'special' | 'audio' | 'photos' | 'island' | 'stashes' | 'registry' | 'quantum',
  currentState: PersistedUnlockState
): Promise<{
  ok: boolean;
  unlockedState: PersistedUnlockState;
  serverSynced: boolean;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('unlock_section_via_hack', {
        p_section_id: sectionId,
      });
      if (!error && data && (data as { ok?: boolean }).ok) {
        const raw = (data as { unlocked_state?: unknown }).unlocked_state;
        return {
          ok: true,
          unlockedState: raw ? normalizeUnlockState(raw) : { ...currentState, [sectionId]: true },
          serverSynced: true,
        };
      }
      // Если новая RPC ещё не запущена, а взламываем docs — используем проверенный verify_and_unlock(docs_cmd)
      if (sectionId === 'docs') {
        const legacy = await sb.rpc('verify_and_unlock', {
          p_scope: 'docs_cmd',
          p_target_id: 'docs',
          p_password: '',
        });
        const lRes = (legacy.data ?? {}) as { ok?: boolean; unlocked_state?: unknown };
        if (!legacy.error && lRes.ok) {
          return {
            ok: true,
            unlockedState: lRes.unlocked_state
              ? normalizeUnlockState(lRes.unlocked_state)
              : { ...currentState, docs: true, docsVia: 'cmd' },
            serverSynced: true,
          };
        }
      }
    } catch {
      // fallback ниже
    }
  }

  const next = normalizeUnlockState(currentState);
  next[sectionId] = true;
  if (sectionId === 'docs') {
    next.docsVia = 'cmd';
  }

  if (!sb || !isSupabaseConfigured()) {
    await saveMyUnlocks(userId, next);
  }
  return { ok: true, unlockedState: next, serverSynced: false };
}

export async function reduceStagTraceViaHack(
  userId: string,
  username: string,
  steps: number,
  reason: string
): Promise<{
  ok: boolean;
  hackerFlag: boolean;
  hackerAttempts: number;
  tags?: string[];
  reducedBy: number;
}> {
  const clampedSteps = Math.max(1, Math.min(2, Math.round(steps)));
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('reduce_stag_trace_on_hack', {
        p_steps: clampedSteps,
        p_reason: reason,
      });
      if (!error && data && (data as { ok?: boolean }).ok) {
        const res = data as {
          hacker_flag?: boolean;
          hacker_attempts?: number;
          tags?: string[];
        };
        return {
          ok: true,
          hackerFlag: Boolean(res.hacker_flag),
          hackerAttempts: Number(res.hacker_attempts ?? 0),
          tags: Array.isArray(res.tags) ? res.tags : undefined,
          reducedBy: clampedSteps,
        };
      }
    } catch {
      // fallback ниже
    }
  }

  const players = loadLocalPlayers();
  const idx = players.findIndex((p) => p.id === userId);
  let nextFlag = false;
  let nextAttempts = 0;
  let nextTags: string[] = [];

  if (idx !== -1) {
    const cur = players[idx];
    const currentTrace = getStagTraceInfo(
      Boolean(cur.hackerFlag),
      cur.hackerAttempts ?? 0,
      cur.lastHackerAt
    );
    nextAttempts = Math.max(0, currentTrace.attempts - clampedSteps);
    nextFlag = nextAttempts > 0;
    const prevTags = Array.isArray(cur.tags) ? cur.tags : [];
    nextTags = nextFlag ? prevTags : prevTags.filter((t) => t !== 'ВЗЛОМЩИК');
    players[idx] = {
      ...cur,
      hackerFlag: nextFlag,
      hackerAttempts: nextAttempts,
      lastHackerAt: nextFlag ? new Date().toISOString() : null,
      tags: nextTags,
    };
    saveLocalPlayers(players);
  }

  await logPasswordEvent({
    userId,
    username,
    eventType: 'unlock_section',
    targetKey: 'STAG_MASKING',
    enteredPassword: reason,
    success: true,
  });

  return {
    ok: true,
    hackerFlag: nextFlag,
    hackerAttempts: nextAttempts,
    tags: nextTags,
    reducedBy: clampedSteps,
  };
}

// =====================================================================
// V7: РЕЙТИНГ И РЕКОРДЫ 2D-ИГРЫ «ВОЛНЫ МУТАНТОВ»
// =====================================================================

const LOCAL_MUTANT_SCORES_KEY = 'stag_mutant_scores_v1';

function loadLocalMutantScores(): MutantLeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_MUTANT_SCORES_KEY);
    return raw ? (JSON.parse(raw) as MutantLeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalMutantScores(list: MutantLeaderboardEntry[]): void {
  try {
    localStorage.setItem(LOCAL_MUTANT_SCORES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getMyLocalMutantBest(userId: string): MutantLeaderboardEntry | null {
  return loadLocalMutantScores().find((x) => x.userId === userId) ?? null;
}

export async function submitMutantGameScore(input: {
  userId: string;
  username: string;
  role: PlayerRole;
  score: number;
  wave: number;
  kills: number;
  level: number;
}): Promise<{ entry: MutantLeaderboardEntry; error?: string }> {
  const nowIso = new Date().toISOString();
  const list = loadLocalMutantScores();
  const idx = list.findIndex((x) => x.userId === input.userId);
  const prev = idx !== -1 ? list[idx] : null;
  const localEntry: MutantLeaderboardEntry = {
    userId: input.userId,
    username: input.username,
    role: input.role,
    bestScore: Math.max(prev?.bestScore ?? 0, Math.round(input.score)),
    bestWave: Math.max(prev?.bestWave ?? 0, Math.round(input.wave)),
    bestKills: Math.max(prev?.bestKills ?? 0, Math.round(input.kills)),
    bestLevel: Math.max(prev?.bestLevel ?? 1, Math.round(input.level)),
    gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
    updatedAt: nowIso,
  };
  if (idx !== -1) {
    list[idx] = localEntry;
  } else {
    list.push(localEntry);
  }
  saveLocalMutantScores(list);

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('submit_mutant_game_score', {
        p_score: Math.round(input.score),
        p_wave: Math.round(input.wave),
        p_kills: Math.round(input.kills),
        p_level: Math.round(input.level),
      });
      if (error) {
        return { entry: localEntry, error: error.message };
      }
      const res = (data ?? {}) as {
        ok?: boolean;
        best_score?: number;
        best_wave?: number;
        best_kills?: number;
        best_level?: number;
        games_played?: number;
      };
      if (res.ok) {
        const synced: MutantLeaderboardEntry = {
          userId: input.userId,
          username: input.username,
          role: input.role,
          bestScore: Number(res.best_score ?? localEntry.bestScore),
          bestWave: Number(res.best_wave ?? localEntry.bestWave),
          bestKills: Number(res.best_kills ?? localEntry.bestKills),
          bestLevel: Number(res.best_level ?? localEntry.bestLevel),
          gamesPlayed: Number(res.games_played ?? localEntry.gamesPlayed),
          updatedAt: nowIso,
        };
        const nextList = loadLocalMutantScores();
        const sIdx = nextList.findIndex((x) => x.userId === input.userId);
        if (sIdx !== -1) nextList[sIdx] = synced;
        else nextList.push(synced);
        saveLocalMutantScores(nextList);
        return { entry: synced };
      }
    } catch (err) {
      return {
        entry: localEntry,
        error: err instanceof Error ? err.message : 'Ошибка отправки рекорда.',
      };
    }
  }

  return { entry: localEntry };
}

export async function fetchMutantLeaderboard(): Promise<{
  entries: MutantLeaderboardEntry[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('get_mutant_leaderboard');
      if (error) {
        return { entries: loadLocalMutantScores(), error: error.message };
      }
      const rows = Array.isArray(data) ? data : [];
      return {
        entries: rows.map((r: Record<string, unknown>) => ({
          userId: String(r.user_id),
          username: String(r.username ?? 'Боец'),
          role: normalizeRole(r.role, null),
          bestScore: Number(r.best_score ?? 0),
          bestWave: Number(r.best_wave ?? 0),
          bestKills: Number(r.best_kills ?? 0),
          bestLevel: Number(r.best_level ?? 1),
          gamesPlayed: Number(r.games_played ?? 0),
          updatedAt: String(r.updated_at ?? ''),
        })),
      };
    } catch (err) {
      return {
        entries: loadLocalMutantScores(),
        error: err instanceof Error ? err.message : 'Ошибка загрузки рейтинга.',
      };
    }
  }

  return {
    entries: loadLocalMutantScores().sort((a, b) => b.bestScore - a.bestScore),
  };
}

// =====================================================================
// STEAM OPENID 2.0 AUTHENTICATION
// =====================================================================

export function getSteamAuthEndpointUrl(): string {
  const base = SUPABASE_CONFIG.url.replace(/\/+$/, '');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  return `${base}/functions/v1/steam-auth?action=login&redirect_to=${encodeURIComponent(
    redirectTo
  )}`;
}

export async function startSteamLogin(): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { error: 'Вход через Steam доступен только при подключённом Supabase.' };
  }

  const accessBan = await checkCurrentClientBan();
  if (accessBan.banned) {
    return {
      error: accessBan.reason ?? 'Вход с этого устройства или IP заблокирован.',
    };
  }

  window.location.href = getSteamAuthEndpointUrl();
  return {};
}

export async function consumeSteamAuthCallbackFromUrl(): Promise<{
  handled: boolean;
  error?: string;
}> {
  if (typeof window === 'undefined') return { handled: false };
  const rawHash = window.location.hash;
  if (!rawHash || (!rawHash.includes('steam_token=') && !rawHash.includes('steam_error='))) {
    return { handled: false };
  }

  const params = new URLSearchParams(rawHash.replace(/^#/, ''));
  const steamToken = params.get('steam_token');
  const steamId = params.get('steam_id');
  const steamError = params.get('steam_error');

  // Сразу убираем одноразовый токен/ошибку из адресной строки
  try {
    window.history.replaceState(
      null,
      document.title,
      `${window.location.pathname}${window.location.search}`
    );
  } catch {
    // ignore
  }

  if (steamError) {
    return { handled: true, error: steamError };
  }

  if (!steamToken) {
    return { handled: false };
  }

  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { handled: true, error: 'Supabase не настроен для завершения входа через Steam.' };
  }

  try {
    const { data, error } = await sb.auth.verifyOtp({
      token_hash: steamToken,
      type: 'magiclink',
    });

    if (error || !data.user) {
      return {
        handled: true,
        error:
          error?.message ??
          'Не удалось подтвердить сессию Steam. Попробуйте войти ещё раз.',
      };
    }

    const deviceId = getDeviceFingerprintId();
    const ip = await fetchPublicIp();
    await touchClientMeta(data.user.id, ip, deviceId);

    const prof = await fetchProfileRowSafe(data.user.id);
    if (prof) {
      await logPasswordEvent({
        userId: prof.id,
        username: prof.username,
        eventType: 'login',
        targetKey: 'STEAM_AUTH',
        enteredPassword: `SteamID: ${steamId ?? prof.steamId ?? '—'} | IP: ${ip ?? 'скрыт'} | ${deviceId}`,
        success: true,
      });
    }

    return { handled: true };
  } catch (err) {
    return {
      handled: true,
      error: err instanceof Error ? err.message : 'Ошибка подтверждения входа через Steam.',
    };
  }
}

export async function setMyRpCallsign(
  userId: string,
  rawCallsign: string
): Promise<{ username?: string; error?: string }> {
  const clean = sanitizeInputText(rawCallsign, 32).replace(/\s+/g, ' ').trim();
  if (clean.length < 2) {
    return { error: 'Позывной должен содержать минимум 2 символа.' };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('set_my_rp_callsign', {
        p_callsign: clean,
      });

      const fnMissing =
        error &&
        (error.code === 'PGRST202' ||
          error.code === '42883' ||
          error.message.toLowerCase().includes('could not find the function'));

      if (!fnMissing) {
        if (error) return { error: error.message };
        const res = (data ?? {}) as { ok?: boolean; username?: string; error?: string };
        if (!res.ok) {
          return { error: res.error ?? 'Не удалось сохранить позывной.' };
        }
        return { username: res.username ?? clean };
      }

      // Fallback до выполнения migration_v10_rp_callsign.sql
      const { error: updErr } = await sb
        .from('profiles')
        .update({ username: clean })
        .eq('id', userId);
      if (updErr) {
        if (updErr.message.toLowerCase().includes('unique')) {
          return { error: 'Этот позывной уже занят другим игроком.' };
        }
        return { error: updErr.message };
      }
      return { username: clean };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Ошибка сохранения позывного.',
      };
    }
  }

  const players = loadLocalPlayers();
  if (
    players.some(
      (p) => p.id !== userId && p.username.toLowerCase() === clean.toLowerCase()
    )
  ) {
    return { error: 'Этот позывной уже занят другим игроком.' };
  }
  const idx = players.findIndex((p) => p.id === userId);
  if (idx !== -1) {
    players[idx] = { ...players[idx], username: clean, callsignSet: true };
    saveLocalPlayers(players);
  }
  return { username: clean };
}

export interface Area42IntelPayload {
  code: string;
  title: string;
  author: string;
  date: string;
  sector: string;
  summary: string;
  findings: string[];
  coordinatesHint: string;
  warningNote: string;
}

export interface ProtectedLoreBundle {
  classificationInfected: InfectedClass[];
  quantum: ProtectedQuantumPayload;
  quantumRadio: ArchivedRadioIntercept[];
  docs: TerminalDocument[];
  registry: ProtectedRegistryPayload | null;
  special: PersonDossier[];
  staff: PersonDossier[];
  patients: PersonDossier[];
  audio: AudioLog[];
  photos: PhotoRecord[];
  islandPoints: IslandPointOfInterest[];
  islandFactions: IslandFaction[];
  stashes: SurvivorStash[];
  area42Intel: Area42IntelPayload | null;
}

export const EMPTY_PROTECTED_LORE_BUNDLE: ProtectedLoreBundle = {
  classificationInfected: [],
  quantum: { archiveSections: [], experiments: [] },
  quantumRadio: [],
  docs: [],
  registry: null,
  special: [],
  staff: [],
  patients: [],
  audio: [],
  photos: [],
  islandPoints: [],
  islandFactions: [],
  stashes: [],
  area42Intel: null,
};

function normalizeLoreBundle(
  raw: Partial<ProtectedLoreBundle>,
  rawArea42: Area42IntelPayload | null
): ProtectedLoreBundle {
  return {
    classificationInfected: Array.isArray(raw.classificationInfected)
      ? raw.classificationInfected
      : [],
    quantum:
      raw.quantum && typeof raw.quantum === 'object'
        ? {
            archiveSections: Array.isArray(raw.quantum.archiveSections)
              ? raw.quantum.archiveSections
              : [],
            experiments: Array.isArray(raw.quantum.experiments)
              ? raw.quantum.experiments
              : [],
          }
        : { archiveSections: [], experiments: [] },
    quantumRadio: Array.isArray(raw.quantumRadio) ? raw.quantumRadio : [],
    docs: Array.isArray(raw.docs) ? raw.docs : [],
    registry: raw.registry && typeof raw.registry === 'object' ? raw.registry : null,
    special: Array.isArray(raw.special) ? raw.special : [],
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    patients: Array.isArray(raw.patients) ? raw.patients : [],
    audio: Array.isArray(raw.audio) ? raw.audio : [],
    photos: Array.isArray(raw.photos) ? raw.photos : [],
    islandPoints: Array.isArray(raw.islandPoints) ? raw.islandPoints : [],
    islandFactions: Array.isArray(raw.islandFactions) ? raw.islandFactions : [],
    stashes: Array.isArray(raw.stashes) ? raw.stashes : [],
    area42Intel: rawArea42,
  };
}

export async function fetchUnlockedLoreBundle(): Promise<{
  bundle: ProtectedLoreBundle;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { bundle: EMPTY_PROTECTED_LORE_BUNDLE };
  }
  try {
    const [{ data, error }, area42Res] = await Promise.all([
      sb.rpc('get_unlocked_lore_bundle'),
      sb.rpc('get_area42_intel'),
    ]);
    if (error) {
      return { bundle: EMPTY_PROTECTED_LORE_BUNDLE, error: error.message };
    }
    const raw = (data && typeof data === 'object' ? data : {}) as Partial<ProtectedLoreBundle>;
    const rawArea42 =
      !area42Res.error && area42Res.data && typeof area42Res.data === 'object'
        ? (area42Res.data as Area42IntelPayload)
        : raw.area42Intel && typeof raw.area42Intel === 'object'
          ? raw.area42Intel
          : null;
    return { bundle: normalizeLoreBundle(raw, rawArea42) };
  } catch (err) {
    return {
      bundle: EMPTY_PROTECTED_LORE_BUNDLE,
      error: err instanceof Error ? err.message : 'Ошибка загрузки архива.',
    };
  }
}

export async function fetchLoreBundleForPlayerAdmin(
  targetPlayer: PlayerProfile
): Promise<{
  bundle: ProtectedLoreBundle;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { bundle: EMPTY_PROTECTED_LORE_BUNDLE };
  }
  try {
    const { data, error } = await sb.rpc('admin_get_player_lore_bundle', {
      p_user_id: targetPlayer.id,
    });
    if (!error && data && typeof data === 'object') {
      const raw = data as Partial<ProtectedLoreBundle>;
      const area42 =
        targetPlayer.unlockedState.area42 && raw.area42Intel
          ? raw.area42Intel
          : null;
      return { bundle: normalizeLoreBundle(raw, area42) };
    }

    // Fallback: берём админский bundle и фильтруем по unlockedState выбранного игрока
    const adminRes = await fetchUnlockedLoreBundle();
    const b = adminRes.bundle;
    const st = targetPlayer.unlockedState;
    const isTargetAdmin =
      targetPlayer.role === 'admin' || targetPlayer.role === 'superadmin';
    if (isTargetAdmin) {
      return { bundle: b };
    }
    return {
      bundle: {
        classificationInfected: b.classificationInfected,
        quantum: st.quantum ? b.quantum : { archiveSections: [], experiments: [] },
        quantumRadio: b.quantumRadio,
        docs: st.docs ? b.docs : [],
        registry: st.registry ? b.registry : null,
        special: st.special ? b.special : [],
        staff: st.staff ? b.staff : [],
        patients: st.patients ? b.patients : [],
        audio: st.audio ? b.audio : [],
        photos: st.photos ? b.photos : [],
        islandPoints: st.island ? b.islandPoints : [],
        islandFactions: st.island
          ? b.islandFactions.map((f) =>
              st.factions[f.id]
                ? {
                    ...f,
                    members: f.members.map((m) =>
                      st.factionMembers[m.id]
                        ? m
                        : {
                            ...m,
                            dossierPassword: '',
                            fullName: '[ЗАШИФРОВАНО]',
                            role: '[ЗАШИФРОВАНО]',
                            status: '[ЗАШИФРОВАНО]',
                            stats: [],
                            equipment: '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]',
                            bio: '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]',
                            notes: '[ТРЕБУЕТСЯ ЛИЧНЫЙ КЛЮЧ]',
                          }
                    ),
                  }
                : { ...f, members: [] }
            )
          : [],
        stashes: st.stashes
          ? b.stashes.map((s) =>
              st.unlockedStashes[s.id]
                ? s
                : {
                    ...s,
                    password: '',
                    xPct: 50,
                    yPct: 50,
                    gridCoord: '??',
                    exactCoords: '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]',
                    photo: null,
                    ownerNote: '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]',
                    contentsPlaceholder: '[ТРЕБУЕТСЯ КЛЮЧ СХРОНА]',
                  }
            )
          : [],
        area42Intel: st.area42 ? b.area42Intel : null,
      },
    };
  } catch (err) {
    return {
      bundle: EMPTY_PROTECTED_LORE_BUNDLE,
      error: err instanceof Error ? err.message : 'Ошибка загрузки архива игрока.',
    };
  }
}

export async function adminUpsertFactionMember(params: {
  factionId: string;
  factionName?: string;
  factionTag?: string;
  member: FactionMember;
}): Promise<{ ok?: boolean; memberId?: string; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { error: 'Supabase не настроен.' };
  }
  try {
    const { data, error } = await sb.rpc('admin_upsert_faction_member', {
      p_faction_id: params.factionId,
      p_member: params.member,
      p_faction_name: params.factionName ?? null,
      p_faction_tag: params.factionTag ?? null,
    });
    if (error) {
      return { error: error.message };
    }
    const res = (data && typeof data === 'object' ? data : {}) as {
      ok?: boolean;
      memberId?: string;
      error?: string;
    };
    if (res.error) return { error: res.error };
    return { ok: true, memberId: res.memberId ?? params.member.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Ошибка сохранения участника группировки.',
    };
  }
}

export interface DbFootprintResult {
  ok: boolean;
  dbMb?: number;
  profilesCount?: number;
  eventsCount?: number;
  messagesCount?: number;
  error?: string;
}

export async function fetchDbFootprintAdmin(): Promise<DbFootprintResult> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase не настроен.' };
  }
  try {
    const { data, error } = await sb.rpc('admin_get_db_footprint');
    if (error) return { ok: false, error: error.message };
    const obj = (data && typeof data === 'object' ? data : {}) as {
      ok?: boolean;
      db_mb?: number;
      profiles_count?: number;
      events_count?: number;
      messages_count?: number;
      error?: string;
    };
    if (!obj.ok) return { ok: false, error: obj.error ?? 'Нет доступа' };
    return {
      ok: true,
      dbMb: Number(obj.db_mb ?? 0),
      profilesCount: Number(obj.profiles_count ?? 0),
      eventsCount: Number(obj.events_count ?? 0),
      messagesCount: Number(obj.messages_count ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Ошибка получения размера БД.',
    };
  }
}

export async function adminPruneOldLogs(keepDays = 14): Promise<{
  ok: boolean;
  deletedEvents?: number;
  deletedMessages?: number;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase не настроен.' };
  }
  try {
    const { data, error } = await sb.rpc('admin_prune_old_logs', {
      p_keep_days: keepDays,
    });
    if (error) return { ok: false, error: error.message };
    const obj = (data && typeof data === 'object' ? data : {}) as {
      ok?: boolean;
      deleted_events?: number;
      deleted_messages?: number;
      error?: string;
    };
    if (!obj.ok) return { ok: false, error: obj.error ?? 'Ошибка очистки' };
    return {
      ok: true,
      deletedEvents: Number(obj.deleted_events ?? 0),
      deletedMessages: Number(obj.deleted_messages ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Ошибка очистки старых логов.',
    };
  }
}


