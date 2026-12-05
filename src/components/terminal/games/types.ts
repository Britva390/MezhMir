export type HackGameId =
  | 'breach_matrix'
  | 'circuit_link'
  | 'bio_minesweeper'
  | 'code_breaker'
  | 'oscilloscope'
  | 'radio_cipher';

export interface HackGameProps {
  onWin: () => void;
  onFail: (reason: string) => void;
}

export interface HackGameMeta {
  id: HackGameId;
  code: string;
  title: string;
  shortDesc: string;
  estTime: string;
}

export const HACK_GAMES_CATALOG: HackGameMeta[] = [
  {
    id: 'breach_matrix',
    code: 'MOD-01',
    title: 'Матрица буфера S.T.A.G.',
    shortDesc: 'Соберите целевые hex-последовательности на сетке 5×5, чередуя строку и столбец.',
    estTime: '~60 сек',
  },
  {
    id: 'circuit_link',
    code: 'MOD-02',
    title: 'Энергоконтур платы КПК',
    shortDesc: 'Поверните узлы микросхемы, чтобы подать питание от генератора к криптоядру.',
    estTime: '~70 сек',
  },
  {
    id: 'bio_minesweeper',
    code: 'MOD-03',
    title: 'Био-сканер карантина',
    shortDesc: 'Просканируйте сектор 6×6 (с 2 биофильтрами) и вскройте безопасные ячейки, минуя капсулы BIO-Z.',
    estTime: '~70 сек',
  },
  {
    id: 'code_breaker',
    code: 'MOD-04',
    title: 'Крипто-дешифратор ключа',
    shortDesc: 'Подберите 4-значный шифр за 8 попыток по цветовой подсветке позиций (зелёный/жёлтый).',
    estTime: '~60 сек',
  },
  {
    id: 'oscilloscope',
    code: 'MOD-05',
    title: 'Подавление радиопеленга',
    shortDesc: 'Синхронизируйте частоту, амплитуду и фазу волны КПК с несущей S.T.A.G.',
    estTime: '~60 сек',
  },
  {
    id: 'radio_cipher',
    code: 'MOD-06',
    title: 'Перехват радиошифра',
    shortDesc: 'Считайте ключ сдвига по азбуке Морзе и расшифруйте позывной диском Цезаря.',
    estTime: '~75 сек',
  },
];
