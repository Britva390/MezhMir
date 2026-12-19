export type RegistrySectionId =
  | 'overview'
  | 'stag'
  | 'facilities'
  | 'infected'
  | 'serums'
  | 'experiments'
  | 'protocols'
  | 'organizations'
  | 'incident';

export interface RegistryNavMeta {
  id: RegistrySectionId;
  code: string;
  label: string;
  statusTag: string;
}

export const REGISTRY_SECTIONS: RegistryNavMeta[] = [
  { id: 'overview', code: '01', label: 'Общая информация', statusTag: 'ДАМП // БАЗОВЫЙ' },
  { id: 'stag', code: '02', label: 'STAG (реконструкция)', statusTag: 'НЕ ПОДТВЕРЖДЕНО' },
  { id: 'facilities', code: '03', label: 'Комплексы и лаборатории', statusTag: 'ФРАГМЕНТ' },
  { id: 'infected', code: '04', label: 'Классификация заражённых', statusTag: 'КЛАССЫ I–IV' },
  { id: 'serums', code: '05', label: 'Сыворотки и препараты', statusTag: 'РЕЕСТР' },
  { id: 'experiments', code: '06', label: 'Реестр экспериментов', statusTag: '29 ПРОТОКОЛОВ' },
  { id: 'protocols', code: '07', label: 'Протоколы безопасности', statusTag: 'ДИРЕКТИВЫ' },
  { id: 'organizations', code: '08', label: 'Связанные организации', statusTag: 'КОНТУРЫ' },
  { id: 'incident', code: '09', label: 'Инцидент на Оленьем острове', statusTag: 'ХРОНИКА // 9 ЭТАПОВ' },
];

export type InfectionTierColor = 'green' | 'yellow' | 'orange' | 'red';

export interface DumpInfectedClass {
  roman: 'I' | 'II' | 'III' | 'IV';
  name: string;
  color: InfectionTierColor;
  symptoms: string;
  containment: string;
  clearance: string;
  notes: string;
}

export interface SerumScanDocumentMeta {
  docNumber?: string;
  formulaTitle?: string;
  molecularCode?: string;
  components?: { label: string; value: string }[];
  stampText?: string;
  handwrittenNote?: string;
}

export interface SerumEntry {
  id: string;
  name: string;
  purpose: string;
  compositionOrMethod: string;
  regimen: string;
  sideEffects: string;
  statusTag: string;
  scanDocument?: SerumScanDocumentMeta;
  detailedCard: {
    overview: string;
    usageContext: string;
    archivalNote: string;
  };
}

export type ExperimentGroupId =
  | 'sensory'
  | 'pharmacology'
  | 'isolation'
  | 'memory'
  | 'physiology'
  | 'special';

export interface DumpExperiment {
  code: string;
  title: string;
  group: ExperimentGroupId;
  groupLabel: string;
  goal: string;
  method: string;
  subjects: string;
  result: string;
  status: string;
  image?: {
    src: string;
    caption: string;
  };
  isSealedFile?: boolean;
  is1332Linked?: boolean;
  linkedSubjects?: { id: string; label: string }[];
}

export interface ExperimentCrossLink {
  id: string;
  programTitle: string;
  experimentCodes: string;
  curators: { id: string; label: string }[];
  subjects: { id: string; label: string }[];
  methodSummary: string;
  outcome: string;
}

export interface IncidentStep {
  step: string;
  title: string;
  detail: string;
  marker: string;
}

export interface ProtectedRegistryPayload {
  overview: {
    designation: string;
    location: string;
    moduleType: string;
    coverStory: string;
    clearanceLevels: { level: string; scope: string; note: string }[];
    leadership: { role: string; person: string; remark: string }[];
    divisions: { name: string; purpose: string }[];
    tasksAndDuties: string[];
  };
  reconstruction: {
    disclaimer: string;
    definition: string;
    periods: { stage: string; summary: string }[];
    structureLevels: { tier: string; details: string }[];
    researchDirections: string[];
    tracesInDump: string[];
    hypotheses: { title: string; status: string; text: string }[];
  };
  facilities: {
    code: string;
    name: string;
    role: string;
    details: string;
    units: string[];
  }[];
  diagnosticSigns: string[];
  infectedClasses: DumpInfectedClass[];
  serums: SerumEntry[];
  experimentCrosslinks: ExperimentCrossLink[];
  experiments: DumpExperiment[];
  securityProtocols: {
    code: string;
    title: string;
    initiator: string;
    trigger: string;
    actions: string;
    note: string;
  }[];
  relatedOrganizations: {
    name: string;
    role: string;
    relation: string;
    description: string;
  }[];
  incidentTimeline: IncidentStep[];
}

export const EMPTY_REGISTRY_PAYLOAD: ProtectedRegistryPayload = {
  overview: {
    designation: 'АРМ-04 «Горизонт»',
    location: '',
    moduleType: '',
    coverStory: '',
    clearanceLevels: [],
    leadership: [],
    divisions: [],
    tasksAndDuties: [],
  },
  reconstruction: {
    disclaimer: '',
    definition: '',
    periods: [],
    structureLevels: [],
    researchDirections: [],
    tracesInDump: [],
    hypotheses: [],
  },
  facilities: [],
  diagnosticSigns: [],
  infectedClasses: [],
  serums: [],
  experimentCrosslinks: [],
  experiments: [],
  securityProtocols: [],
  relatedOrganizations: [],
  incidentTimeline: [],
};

export const EXPERIMENT_GROUPS: { id: ExperimentGroupId | 'all'; label: string }[] = [
  { id: 'all', label: 'Все направления (29)' },
  { id: 'sensory', label: 'Сенсорное воздействие (3)' },
  { id: 'pharmacology', label: 'Фармакология поведения (4)' },
  { id: 'isolation', label: 'Изоляция и группа (3)' },
  { id: 'memory', label: 'Память и внушение (3)' },
  { id: 'physiology', label: 'Физиология (3)' },
  { id: 'special', label: '«Особые» (13)' },
];

// Закрытые массивы загружаются только с сервера Supabase после разблокировки section:registry
export const OVERVIEW_DATA = EMPTY_REGISTRY_PAYLOAD.overview;
export const STAG_RECONSTRUCTION = EMPTY_REGISTRY_PAYLOAD.reconstruction;
export const FACILITIES_DATA = EMPTY_REGISTRY_PAYLOAD.facilities;
export const DIAGNOSTIC_SIGNS: string[] = [];
export const DUMP_INFECTED_CLASSES: DumpInfectedClass[] = [];
export const SERUMS_DATA: SerumEntry[] = [];
export const EXPERIMENT_CROSSLINKS: ExperimentCrossLink[] = [];
export const DUMP_EXPERIMENTS: DumpExperiment[] = [];
export const SECURITY_PROTOCOLS = EMPTY_REGISTRY_PAYLOAD.securityProtocols;
export const RELATED_ORGANIZATIONS = EMPTY_REGISTRY_PAYLOAD.relatedOrganizations;
export const INCIDENT_TIMELINE: IncidentStep[] = [];
