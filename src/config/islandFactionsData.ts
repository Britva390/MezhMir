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
  dossierPassword?: string;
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
  factionPassword?: string;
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
  password?: string;
  xPct: number;
  yPct: number;
  gridCoord: string;
  exactCoords: string;
  photo: string | null;
  ownerNote: string;
  contentsPlaceholder: string;
}

export const ISLAND_MAP_IMAGE = 'images/deer-isle-map.png';
