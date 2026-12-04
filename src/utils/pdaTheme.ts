export type PdaThemeId =
  | 'standard'
  | 'newyear'
  | 'white'
  | 'oled'
  | 'amber'
  | 'biohazard'
  | 'cyber';

export interface PdaThemeMeta {
  id: PdaThemeId;
  name: string;
  tag: string;
  description: string;
  previewBg: string;
  previewPanel: string;
  previewAccent: string;
  previewText: string;
}

const THEME_STORAGE_KEY = 'stag_pda_theme_v1';

export const PDA_THEMES: PdaThemeMeta[] = [
  {
    id: 'standard',
    name: 'Стандартный S.T.A.G.',
    tag: 'БАЗОВЫЙ',
    description: 'Оригинальный полевой терминал АРМ-04 «Горизонт» с изумрудным люминофором.',
    previewBg: '#06080a',
    previewPanel: '#0a0f14',
    previewAccent: '#10b981',
    previewText: '#e2e8f0',
  },
  {
    id: 'newyear',
    name: 'Новогодний',
    tag: 'ЗИМА // ИВЕНТ',
    description: 'Морозная ночь на Оленьем острове: падающий снег и гирлянда на корпусе КПК.',
    previewBg: '#07111f',
    previewPanel: '#0c1c30',
    previewAccent: '#38bdf8',
    previewText: '#e0f2fe',
  },
  {
    id: 'white',
    name: 'Белый бланк',
    tag: 'СВЕТЛЫЙ',
    description: 'Полностью белый лабораторный фон с тёмным контрастным шрифтом для дневной игры.',
    previewBg: '#f1f5f9',
    previewPanel: '#ffffff',
    previewAccent: '#059669',
    previewText: '#0f172a',
  },
  {
    id: 'oled',
    name: 'Чёрный стелс',
    tag: 'OLED',
    description: 'Абсолютно чёрный ночной корпус без засветки экрана и с минимумом бликов.',
    previewBg: '#000000',
    previewPanel: '#050505',
    previewAccent: '#94a3b8',
    previewText: '#e2e8f0',
  },
  {
    id: 'amber',
    name: 'Янтарный 1986',
    tag: 'РЕТРО ЭЛТ',
    description: 'Олдскульный бункерный монитор на тёплом янтарном люминофоре.',
    previewBg: '#0a0702',
    previewPanel: '#140e04',
    previewAccent: '#f59e0b',
    previewText: '#fef3c7',
  },
  {
    id: 'biohazard',
    name: 'Красный код',
    tag: 'КАРАНТИН',
    description: 'Аварийный протокол биологической тревоги в багровых тонах изолятора.',
    previewBg: '#0d0405',
    previewPanel: '#17080a',
    previewAccent: '#ef4444',
    previewText: '#fee2e2',
  },
  {
    id: 'cyber',
    name: 'Неон-Радар',
    tag: 'ТАКТИКА',
    description: 'Глубокий сапфировый визор спецгруппы с неоново-голубой сеткой сканирования.',
    previewBg: '#040814',
    previewPanel: '#081126',
    previewAccent: '#06b6d4',
    previewText: '#cffafe',
  },
];

const VALID_IDS = new Set<PdaThemeId>(PDA_THEMES.map((t) => t.id));

export function getSavedPdaTheme(): PdaThemeId {
  if (typeof window === 'undefined') return 'standard';
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) as PdaThemeId | null;
    if (raw && VALID_IDS.has(raw)) return raw;
  } catch {
    // ignore
  }
  return 'standard';
}

export function applyPdaTheme(theme: PdaThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.pdaTheme = theme;
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('stag-theme-change', { detail: theme }));
  }
}

export function initPdaTheme(): PdaThemeId {
  const theme = getSavedPdaTheme();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.pdaTheme = theme;
  }
  return theme;
}
