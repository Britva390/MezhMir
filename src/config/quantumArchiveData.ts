export interface QuantumArchiveQuote {
  text: string;
  source?: string;
}

export interface QuantumArchiveCallout {
  title?: string;
  tone: 'amber' | 'cyan' | 'red';
  paragraphs?: string[];
  bullets?: string[];
  source?: string;
}

export interface QuantumArchiveSubsection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  callout?: QuantumArchiveCallout;
  quote?: QuantumArchiveQuote;
  image?: {
    src: string;
    caption: string;
  };
}

export interface QuantumArchiveSection {
  id: string;
  navGroup: string;
  navLabel: string;
  pageTitle: string;
  leadBanner?: QuantumArchiveCallout;
  heroImage?: {
    src: string;
    caption: string;
  };
  introParagraphs?: string[];
  subsections?: QuantumArchiveSubsection[];
}

export interface ArchivedRadioIntercept {
  id: string;
  frequency: string;
  sender: string;
  title: string;
  timestampLabel: string;
  level: 'info' | 'warning' | 'alert';
  transcript: string;
}

export interface InfectedClass {
  code: string;
  tier: string;
  title: string;
  dangerLevel: string;
  badgeCls: string;
  agentOrVaccine: string;
  symptoms: string[];
  containmentProtocol: string;
  linkedSubjects?: { id: string; label: string }[];
}

export interface QuantumExperiment {
  id: string;
  code: string;
  codename: string;
  lead: string;
  sector: string;
  status: string;
  statusCls: string;
  techStack: string[];
  objective: string;
  procedure: string;
  findings: string;
  anomalyNote: string;
  image?: {
    src: string;
    caption: string;
  };
  linkedSubjects?: { id: string; label: string }[];
}

export interface ProtectedQuantumPayload {
  archiveSections: QuantumArchiveSection[];
  experiments: QuantumExperiment[];
}

// Секретные данные загружаются с сервера Supabase (public.protected_sections)
// только после прохождения авторизации и проверки доступа игрока.
export const QUANTUM_ARCHIVE_SECTIONS: QuantumArchiveSection[] = [];
export const QUANTUM_RADIO_INTERCEPTS: ArchivedRadioIntercept[] = [];
