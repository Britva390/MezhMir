import part1Raw from './exported/part1.json';
import part2Raw from './exported/part2.json';
import extraRaw from './exported/extra.json';
import type {
  AudioLog,
  PersonDossier,
  PhotoRecord,
  TerminalDocument,
} from '../config/terminalData';
import type {
  IslandFaction,
  IslandPointOfInterest,
  SurvivorStash,
} from '../config/islandFactionsData';
import type {
  ArchivedRadioIntercept,
  InfectedClass,
  ProtectedQuantumPayload,
} from '../config/quantumArchiveData';
import type { ProtectedRegistryPayload } from '../config/archiveRegistryData';

export type RadioLevel = 'info' | 'warning' | 'alert';

export interface StaticRadioFeedItem {
  id: string;
  frequency: string;
  sender: string;
  title: string;
  body: string;
  level: RadioLevel;
  createdBy: string;
  createdAt: string;
}

export type MapMarkerType = 'supply' | 'danger' | 'quarantine' | 'radio';

export interface StaticMapMarker {
  id: string;
  x: number;
  y: number;
  title: string;
  note: string;
  markerType: MapMarkerType;
  createdBy: string;
  createdAt: string;
}

export type MapZoneType = 'anomaly' | 'raid' | 'bio' | 'safe';

export interface StaticMapZone {
  id: string;
  x: number;
  y: number;
  radiusPct: number;
  zoneType: MapZoneType;
  title: string;
  note: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string | null;
}

interface RawRadioFeedRow {
  id: string | number;
  frequency?: string;
  sender?: string;
  title?: string;
  body?: string;
  level?: string;
  created_by?: string;
  created_at?: string;
}

interface RawMapMarkerRow {
  id: string | number;
  x: number;
  y: number;
  title?: string;
  note?: string;
  marker_type?: string;
  created_by?: string;
  created_at?: string;
}

interface RawMapZoneRow {
  id: string | number;
  x: number;
  y: number;
  radius_pct?: number;
  zone_type?: string;
  title?: string;
  note?: string;
  created_by?: string;
  created_at?: string;
  expires_at?: string | null;
}

const normalizeRadioLevel = (lvl?: string): RadioLevel => {
  if (lvl === 'alert' || lvl === 'warning' || lvl === 'info') return lvl;
  return 'info';
};

const normalizeMarkerType = (t?: string): MapMarkerType => {
  if (t === 'supply' || t === 'danger' || t === 'quarantine' || t === 'radio') return t;
  return 'supply';
};

const normalizeZoneType = (t?: string): MapZoneType => {
  if (t === 'anomaly' || t === 'raid' || t === 'bio' || t === 'safe') return t;
  return 'anomaly';
};

const rawExtra = extraRaw as {
  radio_feed?: RawRadioFeedRow[];
  map_markers?: RawMapMarkerRow[];
  map_zones?: RawMapZoneRow[];
};

export const STATIC_LORE = {
  docs: (part1Raw.docs ?? []) as TerminalDocument[],
  audio: (part1Raw.audio ?? []) as AudioLog[],
  staff: (part1Raw.staff ?? []) as PersonDossier[],
  photos: (part1Raw.photos ?? []) as PhotoRecord[],
  special: (part1Raw.special ?? []) as PersonDossier[],
  patients: (part1Raw.patients ?? []) as PersonDossier[],
  quantum: (part2Raw.quantum ?? {
    archiveSections: [],
    experiments: [],
  }) as ProtectedQuantumPayload,
  stashes: (part2Raw.stashes ?? []) as SurvivorStash[],
  registry: part2Raw.registry as ProtectedRegistryPayload,
  islandPoints: (part2Raw.island_points ?? []) as IslandPointOfInterest[],
  quantumRadio: (part2Raw.quantum_radio ?? []) as ArchivedRadioIntercept[],
  islandFactions: (part2Raw.island_factions ?? []) as IslandFaction[],
  classificationInfected: (part2Raw.classification_infected ?? []) as InfectedClass[],
  radioFeed: (rawExtra.radio_feed ?? []).map((r) => ({
    id: String(r.id),
    frequency: r.frequency ?? '142.850 МГц',
    sender: r.sender ?? 'S.T.A.G. Штаб',
    title: r.title ?? 'Радиосообщение',
    body: r.body ?? '',
    level: normalizeRadioLevel(r.level),
    createdBy: r.created_by ?? 'Штаб',
    createdAt: r.created_at ?? new Date(0).toISOString(),
  })) as StaticRadioFeedItem[],
  mapMarkers: (rawExtra.map_markers ?? []).map((m) => ({
    id: String(m.id),
    x: Number(m.x),
    y: Number(m.y),
    title: m.title ?? 'Метка',
    note: m.note ?? '',
    markerType: normalizeMarkerType(m.marker_type),
    createdBy: m.created_by ?? 'Штаб',
    createdAt: m.created_at ?? new Date(0).toISOString(),
  })) as StaticMapMarker[],
  mapZones: (rawExtra.map_zones ?? []).map((z) => ({
    id: String(z.id),
    x: Number(z.x),
    y: Number(z.y),
    radiusPct: Number(z.radius_pct ?? 8),
    zoneType: normalizeZoneType(z.zone_type),
    title: z.title ?? 'Зона',
    note: z.note ?? '',
    createdBy: z.created_by ?? 'Штаб',
    createdAt: z.created_at ?? new Date(0).toISOString(),
    expiresAt: z.expires_at ?? null,
  })) as StaticMapZone[],
};
