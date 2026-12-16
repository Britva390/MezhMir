export interface IslandPointOfInterest {
  id: string;
  code: string;
  name: string;
  type: 'camp' | 'bunker' | 'landmark';
  xPct: number;
  yPct: number;
  gridCoord: string;
  shortDesc: string;
  details: string[];
  photo?: string;
}

export interface FactionMember {
  id: string;
  callsign: string;
  photo: string | null;
  dossierPassword: string;
  fullName: string;
  role: string;
  status: string;
  stats: {
    label: string;
    value: string;
  }[];
  equipment: string;
  bio: string;
  notes: string;
}

export interface IslandFaction {
  id: string;
  code: string;
  name: string;
  tag: string;
  factionPassword: string;
  territory: string;
  status: string;
  summary: string;
  members: FactionMember[];
}

export interface SurvivorStash {
  id: string;
  code: string;
  title: string;
  sectorHint: string;
  password: string;
  xPct: number;
  yPct: number;
  gridCoord: string;
  exactCoords: string;
  photo: string | null;
  ownerNote: string;
  contentsPlaceholder: string;
}

export interface IslandFactionMeta {
  id: string;
  code: string;
  name: string;
  members: { id: string; callsign: string }[];
}

export interface IslandStashMeta {
  id: string;
  code: string;
}

export const ISLAND_SECTION_PASSWORDS = {
  islandTab: [] as string[],
  stashesTab: [] as string[],
};

export const ISLAND_MAP_IMAGE = 'images/deer-isle-map.png';

// Технические коды и ID (без секретных описаний, координат и историй)
export const ISLAND_FACTION_META: IslandFactionMeta[] = [
  {
    id: 'faction-01',
    code: 'ГРП-01',
    name: 'Группировка I // [ОЖИДАЕТ НАЗВАНИЯ]',
    members: [
      { id: 'f1-m1', callsign: 'Боец 1-01 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f1-m2', callsign: 'Боец 1-02 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f1-m3', callsign: 'Боец 1-03 [ОЖИДАЕТ ПОЗЫВНОГО]' },
    ],
  },
  {
    id: 'faction-02',
    code: 'ГРП-02',
    name: 'Группировка II // [ОЖИДАЕТ НАЗВАНИЯ]',
    members: [
      { id: 'f2-m1', callsign: 'Боец 2-01 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f2-m2', callsign: 'Боец 2-02 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f2-m3', callsign: 'Боец 2-03 [ОЖИДАЕТ ПОЗЫВНОГО]' },
    ],
  },
  {
    id: 'faction-03',
    code: 'ГРП-03',
    name: 'Группировка III // [ОЖИДАЕТ НАЗВАНИЯ]',
    members: [
      { id: 'f3-m1', callsign: 'Боец 3-01 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f3-m2', callsign: 'Боец 3-02 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f3-m3', callsign: 'Боец 3-03 [ОЖИДАЕТ ПОЗЫВНОГО]' },
    ],
  },
  {
    id: 'faction-04',
    code: 'ГРП-04',
    name: 'Группировка IV // [ОЖИДАЕТ НАЗВАНИЯ]',
    members: [
      { id: 'f4-m1', callsign: 'Боец 4-01 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f4-m2', callsign: 'Боец 4-02 [ОЖИДАЕТ ПОЗЫВНОГО]' },
      { id: 'f4-m3', callsign: 'Боец 4-03 [ОЖИДАЕТ ПОЗЫВНОГО]' },
    ],
  },
];

export const ISLAND_STASH_META: IslandStashMeta[] = Array.from(
  { length: 20 },
  (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return { id: `stash-${num}`, code: `СХРОН-${num}` };
  }
);

// Полные описания точек, группировок и схронов загружаются только с сервера Supabase
export const ISLAND_POINTS: IslandPointOfInterest[] = [];
export const ISLAND_FACTIONS: IslandFaction[] = [];
export const ISLAND_STASHES: SurvivorStash[] = [];
