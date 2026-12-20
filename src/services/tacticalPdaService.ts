import { getSupabaseClient, isSupabaseConfigured } from '../config/supabaseConfig';
import { fetchAllEventsAdmin, logPasswordEvent } from './playerAuthService';

/* =========================================================================
 * 1. ДИНАМИЧЕСКИЕ ЗОНЫ УГРОЗ НА КАРТЕ ОСТРОВА
 * ========================================================================= */
export type MapZoneType = 'anomaly' | 'raid' | 'bio' | 'safe';

export interface DynamicMapZone {
  id: string;
  x: number;
  y: number;
  radiusPct: number;
  zoneType: MapZoneType;
  title: string;
  note: string;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
}

const LOCAL_ZONES_KEY = 'mezhmer_local_map_zones_v1';

function readLocalZones(): DynamicMapZone[] {
  try {
    const raw = localStorage.getItem(LOCAL_ZONES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as DynamicMapZone[];
    const now = Date.now();
    return Array.isArray(arr)
      ? arr.filter((z) => !z.expiresAt || new Date(z.expiresAt).getTime() > now)
      : [];
  } catch {
    return [];
  }
}

export async function fetchMapZones(): Promise<{ zones: DynamicMapZone[]; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { zones: readLocalZones() };
  }
  try {
    const { data, error } = await sb
      .from('map_zones')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return { zones: readLocalZones(), error: error.message };
    }
    const now = Date.now();
    const mapped: DynamicMapZone[] = (data ?? [])
      .map((row: Record<string, unknown>) => ({
        id: String(row.id),
        x: Number(row.x),
        y: Number(row.y),
        radiusPct: Number(row.radius_pct ?? 8),
        zoneType: (row.zone_type as MapZoneType) ?? 'anomaly',
        title: String(row.title ?? ''),
        note: String(row.note ?? ''),
        expiresAt: row.expires_at ? String(row.expires_at) : null,
        createdBy: String(row.created_by ?? 'Штаб'),
        createdAt: String(row.created_at ?? new Date().toISOString()),
      }))
      .filter((z) => !z.expiresAt || new Date(z.expiresAt).getTime() > now);
    return { zones: mapped };
  } catch (err) {
    return {
      zones: readLocalZones(),
      error: err instanceof Error ? err.message : 'Ошибка загрузки зон.',
    };
  }
}

export async function adminCreateMapZone(input: {
  x: number;
  y: number;
  radiusPct: number;
  zoneType: MapZoneType;
  title: string;
  note: string;
  hoursValid: number;
  createdBy: string;
}): Promise<{ zone?: DynamicMapZone; error?: string }> {
  const expiresAt =
    input.hoursValid > 0
      ? new Date(Date.now() + input.hoursValid * 3600 * 1000).toISOString()
      : null;

  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    const z: DynamicMapZone = {
      id: `loc-zone-${Date.now()}`,
      x: input.x,
      y: input.y,
      radiusPct: input.radiusPct,
      zoneType: input.zoneType,
      title: input.title,
      note: input.note,
      expiresAt,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    const next = [z, ...readLocalZones()];
    localStorage.setItem(LOCAL_ZONES_KEY, JSON.stringify(next));
    return { zone: z };
  }

  try {
    const { data, error } = await sb
      .from('map_zones')
      .insert({
        x: input.x,
        y: input.y,
        radius_pct: input.radiusPct,
        zone_type: input.zoneType,
        title: input.title,
        note: input.note,
        expires_at: expiresAt,
        created_by: input.createdBy,
      })
      .select()
      .single();

    if (error || !data) {
      return { error: error?.message ?? 'Ошибка создания зоны.' };
    }
    return {
      zone: {
        id: String(data.id),
        x: Number(data.x),
        y: Number(data.y),
        radiusPct: Number(data.radius_pct),
        zoneType: data.zone_type as MapZoneType,
        title: String(data.title),
        note: String(data.note ?? ''),
        expiresAt: data.expires_at ? String(data.expires_at) : null,
        createdBy: String(data.created_by ?? input.createdBy),
        createdAt: String(data.created_at),
      },
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Ошибка создания зоны.' };
  }
}

export async function adminDeleteMapZone(id: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || id.startsWith('loc-zone-')) {
    const next = readLocalZones().filter((z) => z.id !== id);
    localStorage.setItem(LOCAL_ZONES_KEY, JSON.stringify(next));
    return {};
  }
  const { error } = await sb.from('map_zones').delete().eq('id', id);
  return error ? { error: error.message } : {};
}

/* =========================================================================
 * 2. КПК-МЕССЕНДЖЕР (ВОЛНА 104.2 + ЛИЧНЫЕ / АНОНИМНЫЕ СООБЩЕНИЯ)
 * ========================================================================= */
export interface PdaMessageItem {
  id: string;
  channel: 'global' | 'dm';
  senderId: string;
  senderName: string;
  senderBadge: string;
  recipientId: string | null;
  recipientName: string | null;
  isAnonymous: boolean;
  isSos: boolean;
  gridSector: string;
  body: string;
  createdAt: string;
}

export interface PdaRecipientOption {
  id: string;
  username: string;
  role: string;
  stagAgent: boolean;
}

const LOCAL_PDA_MSGS_KEY = 'mezhmer_local_pda_messages_v1';

function readLocalMessages(): PdaMessageItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_PDA_MSGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PdaMessageItem[]) : [];
  } catch {
    return [];
  }
}

export async function fetchPdaMessages(): Promise<{
  messages: PdaMessageItem[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { messages: readLocalMessages() };
  }
  try {
    const { data, error } = await sb
      .from('pda_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);
    if (error) {
      return { messages: readLocalMessages(), error: error.message };
    }
    const mapped: PdaMessageItem[] = (data ?? []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      channel: row.channel === 'dm' ? 'dm' : 'global',
      senderId: String(row.sender_id),
      senderName: String(row.sender_name ?? 'Выживший'),
      senderBadge: String(row.sender_badge ?? ''),
      recipientId: row.recipient_id ? String(row.recipient_id) : null,
      recipientName: row.recipient_name ? String(row.recipient_name) : null,
      isAnonymous: Boolean(row.is_anonymous),
      isSos: Boolean(row.is_sos),
      gridSector: String(row.grid_sector ?? ''),
      body: String(row.body ?? ''),
      createdAt: String(row.created_at ?? new Date().toISOString()),
    }));
    return { messages: mapped };
  } catch (err) {
    return {
      messages: readLocalMessages(),
      error: err instanceof Error ? err.message : 'Ошибка загрузки КПК-сети.',
    };
  }
}

export async function fetchPdaRecipients(): Promise<PdaRecipientOption[]> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) return [];
  try {
    const { data, error } = await sb.rpc('list_pda_recipients');
    if (error || !Array.isArray(data)) return [];
    return data.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      username: String(r.username ?? 'Выживший'),
      role: String(r.role ?? 'player'),
      stagAgent: Boolean(r.stag_agent),
    }));
  } catch {
    return [];
  }
}

export async function sendPdaMessage(input: {
  channel: 'global' | 'dm';
  senderId: string;
  senderName: string;
  senderBadge?: string;
  recipientId?: string | null;
  recipientName?: string | null;
  isAnonymous?: boolean;
  isSos?: boolean;
  gridSector?: string;
  body: string;
}): Promise<{ item?: PdaMessageItem; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    const item: PdaMessageItem = {
      id: `loc-msg-${Date.now()}`,
      channel: input.channel,
      senderId: input.senderId,
      senderName: input.isAnonymous ? 'АНОНИМНЫЙ СИГНАЛ' : input.senderName,
      senderBadge: input.senderBadge ?? '',
      recipientId: input.recipientId ?? null,
      recipientName: input.recipientName ?? null,
      isAnonymous: Boolean(input.isAnonymous),
      isSos: Boolean(input.isSos),
      gridSector: input.gridSector ?? '',
      body: input.body.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...readLocalMessages()].slice(0, 120);
    localStorage.setItem(LOCAL_PDA_MSGS_KEY, JSON.stringify(next));
    return { item };
  }

  try {
    const { data, error } = await sb
      .from('pda_messages')
      .insert({
        channel: input.channel,
        sender_id: input.senderId,
        sender_name: input.isAnonymous ? 'АНОНИМНЫЙ СИГНАЛ' : input.senderName,
        sender_badge: input.senderBadge ?? '',
        recipient_id: input.recipientId ?? null,
        recipient_name: input.recipientName ?? null,
        is_anonymous: Boolean(input.isAnonymous),
        is_sos: Boolean(input.isSos),
        grid_sector: input.gridSector ?? '',
        body: input.body.trim(),
      })
      .select()
      .single();

    if (error || !data) {
      return { error: error?.message ?? 'Ошибка отправки сообщения.' };
    }
    return {
      item: {
        id: String(data.id),
        channel: data.channel === 'dm' ? 'dm' : 'global',
        senderId: String(data.sender_id),
        senderName: String(data.sender_name),
        senderBadge: String(data.sender_badge ?? ''),
        recipientId: data.recipient_id ? String(data.recipient_id) : null,
        recipientName: data.recipient_name ? String(data.recipient_name) : null,
        isAnonymous: Boolean(data.is_anonymous),
        isSos: Boolean(data.is_sos),
        gridSector: String(data.grid_sector ?? ''),
        body: String(data.body),
        createdAt: String(data.created_at),
      },
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Ошибка отправки.' };
  }
}

export async function deletePdaMessage(id: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || id.startsWith('loc-msg-')) {
    const next = readLocalMessages().filter((m) => m.id !== id);
    localStorage.setItem(LOCAL_PDA_MSGS_KEY, JSON.stringify(next));
    return {};
  }
  const { error } = await sb.from('pda_messages').delete().eq('id', id);
  return error ? { error: error.message } : {};
}

/* =========================================================================
 * 3. БИРЖА КОНТРАКТОВ (ЛАГЕРЬ [LV] / S.T.A.G.) И ВЕРБОВКА С ПОДПИСЬЮ
 * ========================================================================= */
export type ContractStatus = 'open' | 'in_progress' | 'submitted' | 'completed';

export interface PdaContractItem {
  id: string;
  issuer: string;
  title: string;
  description: string;
  sector: string;
  reward: string;
  status: ContractStatus;
  assignedUserId: string | null;
  assignedUsername: string | null;
  reportText: string;
  adminComment: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StagOfferItem {
  id: string;
  targetUserId: string;
  targetUsername: string;
  positionTitle: string;
  clearanceLevel: string;
  termsText: string;
  specialClause: string;
  status: 'pending' | 'signed' | 'declined';
  signedCallsign: string | null;
  signatureData: string | null;
  signedAt: string | null;
  issuedBy: string;
  createdAt: string;
}

const LOCAL_CONTRACTS_KEY = 'mezhmer_local_contracts_v1';
const LOCAL_OFFERS_KEY = 'mezhmer_local_stag_offers_v1';

function readLocalContracts(): PdaContractItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CONTRACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PdaContractItem[]) : [];
  } catch {
    return [];
  }
}

function readLocalOffers(): StagOfferItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_OFFERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StagOfferItem[]) : [];
  } catch {
    return [];
  }
}

export async function fetchPdaContracts(): Promise<{
  contracts: PdaContractItem[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { contracts: readLocalContracts() };
  }
  try {
    const { data, error } = await sb
      .from('pda_contracts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return { contracts: readLocalContracts(), error: error.message };
    }
    const mapped: PdaContractItem[] = (data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      issuer: String(r.issuer ?? 'S.T.A.G.'),
      title: String(r.title ?? ''),
      description: String(r.description ?? ''),
      sector: String(r.sector ?? 'Олений остров'),
      reward: String(r.reward ?? ''),
      status: (r.status as ContractStatus) ?? 'open',
      assignedUserId: r.assigned_user_id ? String(r.assigned_user_id) : null,
      assignedUsername: r.assigned_username ? String(r.assigned_username) : null,
      reportText: String(r.report_text ?? ''),
      adminComment: String(r.admin_comment ?? ''),
      createdBy: String(r.created_by ?? 'Штаб'),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at ?? r.created_at),
    }));
    return { contracts: mapped };
  } catch (err) {
    return {
      contracts: readLocalContracts(),
      error: err instanceof Error ? err.message : 'Ошибка загрузки контрактов.',
    };
  }
}

export async function adminCreateContract(input: {
  issuer: string;
  title: string;
  description: string;
  sector: string;
  reward: string;
  createdBy: string;
}): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    const item: PdaContractItem = {
      id: `loc-cnt-${Date.now()}`,
      issuer: input.issuer,
      title: input.title,
      description: input.description,
      sector: input.sector,
      reward: input.reward,
      status: 'open',
      assignedUserId: null,
      assignedUsername: null,
      reportText: '',
      adminComment: '',
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_CONTRACTS_KEY, JSON.stringify([item, ...readLocalContracts()]));
    return {};
  }
  const { error } = await sb.from('pda_contracts').insert({
    issuer: input.issuer,
    title: input.title,
    description: input.description,
    sector: input.sector,
    reward: input.reward,
    created_by: input.createdBy,
  });
  return error ? { error: error.message } : {};
}

export async function takeContract(
  contractId: string,
  userId: string,
  username: string
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || contractId.startsWith('loc-cnt-')) {
    const next = readLocalContracts().map((c) =>
      c.id === contractId
        ? {
            ...c,
            status: 'in_progress' as const,
            assignedUserId: userId,
            assignedUsername: username,
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    localStorage.setItem(LOCAL_CONTRACTS_KEY, JSON.stringify(next));
    return {};
  }
  const { error } = await sb
    .from('pda_contracts')
    .update({
      status: 'in_progress',
      assigned_user_id: userId,
      assigned_username: username,
      updated_at: new Date().toISOString(),
    })
    .eq('id', contractId)
    .eq('status', 'open');
  return error ? { error: error.message } : {};
}

export async function submitContractReport(
  contractId: string,
  reportText: string
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || contractId.startsWith('loc-cnt-')) {
    const next = readLocalContracts().map((c) =>
      c.id === contractId
        ? {
            ...c,
            status: 'submitted' as const,
            reportText,
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    localStorage.setItem(LOCAL_CONTRACTS_KEY, JSON.stringify(next));
    return {};
  }
  const { error } = await sb
    .from('pda_contracts')
    .update({
      status: 'submitted',
      report_text: reportText.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', contractId);
  return error ? { error: error.message } : {};
}

export async function adminReviewContract(
  contractId: string,
  status: ContractStatus,
  adminComment: string,
  resetAssignee = false
): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || contractId.startsWith('loc-cnt-')) {
    const next = readLocalContracts().map((c) =>
      c.id === contractId
        ? {
            ...c,
            status,
            adminComment,
            assignedUserId: resetAssignee ? null : c.assignedUserId,
            assignedUsername: resetAssignee ? null : c.assignedUsername,
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    localStorage.setItem(LOCAL_CONTRACTS_KEY, JSON.stringify(next));
    return {};
  }
  const { error } = await sb
    .from('pda_contracts')
    .update({
      status,
      admin_comment: adminComment,
      ...(resetAssignee ? { assigned_user_id: null, assigned_username: null } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', contractId);
  return error ? { error: error.message } : {};
}

export async function adminDeleteContract(contractId: string): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || contractId.startsWith('loc-cnt-')) {
    localStorage.setItem(
      LOCAL_CONTRACTS_KEY,
      JSON.stringify(readLocalContracts().filter((c) => c.id !== contractId))
    );
    return {};
  }
  const { error } = await sb.from('pda_contracts').delete().eq('id', contractId);
  return error ? { error: error.message } : {};
}

export async function fetchStagOffers(): Promise<{
  offers: StagOfferItem[];
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    return { offers: readLocalOffers() };
  }
  try {
    const { data, error } = await sb
      .from('stag_offers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return { offers: readLocalOffers(), error: error.message };
    }
    const mapped: StagOfferItem[] = (data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      targetUserId: String(r.target_user_id),
      targetUsername: String(r.target_username ?? ''),
      positionTitle: String(r.position_title ?? ''),
      clearanceLevel: String(r.clearance_level ?? ''),
      termsText: String(r.terms_text ?? ''),
      specialClause: String(r.special_clause ?? ''),
      status: (r.status as 'pending' | 'signed' | 'declined') ?? 'pending',
      signedCallsign: r.signed_callsign ? String(r.signed_callsign) : null,
      signatureData: r.signature_data ? String(r.signature_data) : null,
      signedAt: r.signed_at ? String(r.signed_at) : null,
      issuedBy: String(r.issued_by ?? 'S.T.A.G. Кадры'),
      createdAt: String(r.created_at),
    }));
    return { offers: mapped };
  } catch (err) {
    return {
      offers: readLocalOffers(),
      error: err instanceof Error ? err.message : 'Ошибка загрузки договоров S.T.A.G.',
    };
  }
}

export async function adminSendStagOffer(input: {
  targetUserId: string;
  targetUsername: string;
  positionTitle: string;
  clearanceLevel: string;
  termsText: string;
  specialClause: string;
  issuedBy: string;
}): Promise<{ error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured()) {
    const offer: StagOfferItem = {
      id: `loc-off-${Date.now()}`,
      targetUserId: input.targetUserId,
      targetUsername: input.targetUsername,
      positionTitle: input.positionTitle,
      clearanceLevel: input.clearanceLevel,
      termsText: input.termsText,
      specialClause: input.specialClause,
      status: 'pending',
      signedCallsign: null,
      signatureData: null,
      signedAt: null,
      issuedBy: input.issuedBy,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_OFFERS_KEY, JSON.stringify([offer, ...readLocalOffers()]));
    return {};
  }
  const { error } = await sb.from('stag_offers').insert({
    target_user_id: input.targetUserId,
    target_username: input.targetUsername,
    position_title: input.positionTitle,
    clearance_level: input.clearanceLevel,
    terms_text: input.termsText,
    special_clause: input.specialClause,
    issued_by: input.issuedBy,
  });
  return error ? { error: error.message } : {};
}

export async function verifyStaffHackGateCode(
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const clean = password.trim();
  if (!clean) {
    return { ok: false, error: 'Введите стартовый код запуска дешифратора.' };
  }

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb.rpc('verify_staff_hack_gate_code', {
        p_password: clean,
      });
      const fnMissing =
        error &&
        (error.code === 'PGRST202' ||
          error.code === '42883' ||
          error.message.toLowerCase().includes('could not find the function'));
      if (!fnMissing) {
        if (error) return { ok: false, error: error.message };
        const res = (data ?? {}) as { ok?: boolean; error?: string };
        return { ok: Boolean(res.ok), error: res.error };
      }
    } catch {
      // fall through to hash fallback if migration not yet applied
    }
  }

  // Fallback FNV-1a verification without exposing literal code in bundle
  let h = 0x811c9dc5;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const ok = (h >>> 0) === 0xa5e546f1;
  return ok
    ? { ok: true }
    : { ok: false, error: 'Неверный стартовый код допуска военного взлома.' };
}

export async function respondToStagOffer(input: {
  offerId: string;
  action: 'sign' | 'decline';
  signedCallsign?: string;
  signatureData?: string;
}): Promise<{ status?: string; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb || !isSupabaseConfigured() || input.offerId.startsWith('loc-off-')) {
    const next = readLocalOffers().map((o) =>
      o.id === input.offerId
        ? {
            ...o,
            status: input.action === 'sign' ? ('signed' as const) : ('declined' as const),
            signedCallsign: input.signedCallsign ?? null,
            signatureData: input.signatureData ?? null,
            signedAt: input.action === 'sign' ? new Date().toISOString() : null,
          }
        : o
    );
    localStorage.setItem(LOCAL_OFFERS_KEY, JSON.stringify(next));
    return { status: input.action === 'sign' ? 'signed' : 'declined' };
  }
  const { data, error } = await sb.rpc('respond_stag_offer', {
    p_offer_id: Number(input.offerId),
    p_action: input.action,
    p_signed_callsign: input.signedCallsign ?? '',
    p_signature_data: input.signatureData ?? '',
  });
  if (error) return { error: error.message };
  const res = (data && typeof data === 'object' ? data : {}) as {
    ok?: boolean;
    status?: string;
    error?: string;
  };
  if (res.error) return { error: res.error };
  return { status: res.status };
}

export interface MilitaryHackAlertItem {
  id: string;
  userId?: string;
  username: string;
  sectionKey: string;
  summary: string;
  createdAt: string;
}

export async function reportMilitaryHackCompleted(input: {
  sectionId: string;
  userId: string;
  username: string;
  durationSec: number;
  errors: number;
}): Promise<void> {
  const mins = Math.floor(Math.max(0, input.durationSec) / 60);
  const secs = Math.max(0, input.durationSec) % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const summary = `6/6 · время ${timeStr} · ошибок: ${Math.max(0, input.errors)}`;

  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { error } = await sb.rpc('report_military_hack_completed', {
        p_section_id: input.sectionId,
        p_duration_sec: Math.max(0, Math.round(input.durationSec)),
        p_errors: Math.max(0, Math.round(input.errors)),
      });
      if (!error) return;
    } catch {
      // Fallback below if migration_v24 is not yet applied
    }
  }

  // Fallback: пишем в unlock_events напрямую (работает на текущей БД без v24)
  await logPasswordEvent({
    userId: input.userId,
    username: input.username,
    eventType: 'unlock_section',
    targetKey: `MILITARY_HACK:${input.sectionId}`,
    enteredPassword: summary,
    success: true,
  });
}

export async function fetchRecentMilitaryHackAlerts(
  limit = 10
): Promise<MilitaryHackAlertItem[]> {
  const sb = getSupabaseClient();
  if (sb && isSupabaseConfigured()) {
    try {
      const { data, error } = await sb
        .from('unlock_events')
        .select('id, user_id, username, target_key, entered_password, created_at')
        .ilike('target_key', 'MILITARY_HACK:%')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (!error && Array.isArray(data)) {
        return data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          userId: row.user_id ? String(row.user_id) : undefined,
          username: String(row.username ?? 'Выживший'),
          sectionKey: String(row.target_key ?? '').replace(/^MILITARY_HACK:/, '') || 'photos',
          summary: String(row.entered_password ?? '6/6'),
          createdAt: String(row.created_at ?? new Date().toISOString()),
        }));
      }
    } catch {
      // fall through
    }
  }

  const fallback = await fetchAllEventsAdmin(100);
  return fallback.events
    .filter((ev) => ev.targetKey.startsWith('MILITARY_HACK:'))
    .slice(0, limit)
    .map((ev) => ({
      id: ev.id,
      userId: ev.userId ?? undefined,
      username: ev.username,
      sectionKey: ev.targetKey.replace(/^MILITARY_HACK:/, '') || 'photos',
      summary: ev.enteredPassword || '6/6',
      createdAt: ev.createdAt,
    }));
}


