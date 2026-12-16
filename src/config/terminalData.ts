export type PersonStatus =
  | 'ЗАСЕКРЕЧЕН / ИЗОЛЯЦИЯ'
  | 'ПОД НАБЛЮДЕНИЕМ'
  | 'ЗАРАЖЁН / ЗОМБИРОВАН'
  | 'ПРОПАЛ БЕЗ ВЕСТИ'
  | 'ПОГИБ'
  | 'СТАТУС НЕИЗВЕСТЕН';

export type DossierCategory = 'staff' | 'patients' | 'special';

export type StaffSubGroup = 'scientist' | 'guard';

export interface ExperimentLog {
  title?: string;
  vaccineCode: string;
  experimentProtocol: string;
  dosageAndMethod: string;
  clinicalOutcome: string;
}

export interface PersonDossier {
  id: string;
  code: string;
  category: DossierCategory;
  subGroup?: StaffSubGroup;
  name: string;
  callsign: string;
  age: string;
  faction: string;
  role: string;
  status: PersonStatus;
  photo: string | null;
  cellPhoto?: string;
  lastSeen: string;
  infectionRisk: string;
  habits?: string;
  labConnection?: string;
  bio: string;
  scientistNote: string;
  experimentLog?: ExperimentLog;
  tags: string[];
  linkedAudioIds: string[];
  linkedPhotoIds: string[];
}

export interface TranscriptLine {
  time: number; // в секундах
  text: string;
}

export interface AudioLog {
  id: string;
  code: string;
  title: string;
  speaker: string;
  speakerId?: string;
  date: string;
  durationSec: number;
  signalQuality: string;
  location: string;
  audioUrl: string;
  summary: string;
  transcript: TranscriptLine[];
}

export interface PhotoRecord {
  id: string;
  filename: string;
  title: string;
  date: string;
  sector: string;
  photographer: string;
  src: string;
  description: string;
  linkedPersonId?: string;
}

export interface TerminalDocument {
  id: string;
  filename: string;
  title: string;
  category: 'lore' | 'report' | 'protocol' | 'system';
  classification: string;
  author: string;
  date: string;
  isRulesDoc?: boolean;
  paragraphs: {
    heading?: string;
    meta?: string;
    body: string[];
  }[];
}

export { TERMINAL_CONFIG } from './terminalConfig';

export const DOSSIER_CATEGORY_META: Record<
  DossierCategory,
  { title: string; subtitle: string; badge: string; passwordHint: string }
> = {
  special: {
    title: 'Особые Засекреченные',
    subtitle: 'Блок «Альфа»: объекты высшей секретности (1332, 1338, 6235)',
    badge: 'ГРИФ: ОМЕГА',
    passwordHint: '',
  },
  patients: {
    title: 'Камеры и испытуемые',
    subtitle: 'Вакцины, опыты и зомбированные в разрушенных боксах',
    badge: 'ДОПУСК: БЕТА',
    passwordHint: '',
  },
  staff: {
    title: 'Персонал [ЗАШИФРОВАНО]',
    subtitle: 'Личные дела исчезнувшего и погибшего состава (10 учёных + 10 охраны)',
    badge: 'ШИФР: АЛЬФА',
    passwordHint: '',
  },
};

// Все закрытые досье, стенограммы, фото-описания и документы
// загружаются с сервера Supabase (public.protected_sections) только после разблокировки.
export const PEOPLE_DOSSIERS: PersonDossier[] = [];
export const AUDIO_LOGS: AudioLog[] = [];
export const PHOTO_ARCHIVE: PhotoRecord[] = [];
export const TERMINAL_DOCUMENTS: TerminalDocument[] = [];
