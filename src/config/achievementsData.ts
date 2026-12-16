import { ISLAND_FACTION_META, ISLAND_STASH_META } from './islandFactionsData';
import {
  getHackCascadeStats,
  getMyLocalMutantBest,
  PersistedUnlockState,
} from '../services/playerAuthService';

export type AchievementTier = 'common' | 'rare' | 'epic' | 'legendary' | 'funny';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  codeHint?: string;
  tier: AchievementTier;
  points: number;
  icon: string;
  secret?: boolean;
  isUnlocked: (ctx: AchievementContext) => boolean;
}

export interface AchievementContext {
  userId?: string;
  unlockedState: PersistedUnlockState;
  hackerFlag: boolean;
  failCount: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // === ОСНОВНЫЕ ПАРОЛИ РАЗДЕЛОВ ===
  {
    id: 'ach-terminal',
    title: 'Первый допуск',
    description: 'Ввёл ключ входа и загрузил терминал АРМ-04 «Горизонт».',
    codeHint: 'Вход в терминал',
    tier: 'common',
    points: 10,
    icon: '🖥️',
    isUnlocked: (c) => Boolean(c.unlockedState.terminal),
  },
  {
    id: 'ach-staff',
    title: 'Отдел кадров',
    description: 'Вскрыл закрытый список сотрудников и охраны комплекса.',
    codeHint: 'Досье: Персонал',
    tier: 'common',
    points: 15,
    icon: '🪪',
    isUnlocked: (c) => Boolean(c.unlockedState.staff),
  },
  {
    id: 'ach-patients',
    title: 'История болезни',
    description: 'Получил доступ к медицинским картам подопытных.',
    codeHint: 'Досье: Пациенты',
    tier: 'common',
    points: 15,
    icon: '🧬',
    isUnlocked: (c) => Boolean(c.unlockedState.patients),
  },
  {
    id: 'ach-special',
    title: 'Гриф ОМЕГА',
    description: 'Пробрался в архив особых субъектов и протокола П-1013.',
    codeHint: 'Досье: Особые (1332)',
    tier: 'rare',
    points: 25,
    icon: '☣️',
    isUnlocked: (c) => Boolean(c.unlockedState.special),
  },
  {
    id: 'ach-audio',
    title: 'На прослушке',
    description: 'Расшифровал магнитофонные записи и био-логи мутантов.',
    codeHint: 'Аудиозаписи',
    tier: 'common',
    points: 15,
    icon: '🎧',
    isUnlocked: (c) => Boolean(c.unlockedState.audio),
  },
  {
    id: 'ach-photos',
    title: 'Плёнка не горит',
    description: 'Открыл засекреченный фотоархив Оленьего острова.',
    codeHint: 'Фотоархив',
    tier: 'common',
    points: 15,
    icon: '📷',
    isUnlocked: (c) => Boolean(c.unlockedState.photos),
  },
  {
    id: 'ach-docs-pwd',
    title: 'Правая рука директора',
    description: 'Открыл «Документы» настоящим паролем администратора.',
    codeHint: 'Документы (пароль)',
    tier: 'epic',
    points: 35,
    icon: '📁',
    isUnlocked: (c) =>
      Boolean(c.unlockedState.docs) && c.unlockedState.docsVia !== 'cmd',
  },
  {
    id: 'ach-docs-cmd',
    title: 'Повелитель шариков',
    description: 'Взломал «Документы» через CMD-консоль и победил протокол РОБОКОП!',
    codeHint: 'Документы (CMD #4412)',
    tier: 'epic',
    points: 45,
    icon: '🎈',
    isUnlocked: (c) =>
      Boolean(c.unlockedState.docs) && c.unlockedState.docsVia === 'cmd',
  },
  {
    id: 'ach-island',
    title: 'Картограф Оленьего',
    description: 'Расшифровал тактическую карту острова и базу группировок.',
    codeHint: 'Карта и группировки',
    tier: 'rare',
    points: 20,
    icon: '🗺️',
    isUnlocked: (c) => Boolean(c.unlockedState.island),
  },
  {
    id: 'ach-stashes-tab',
    title: 'Чёрный копатель',
    description: 'Получил доступ к реестру 20 схронов выживших.',
    codeHint: 'Схроны (раздел)',
    tier: 'rare',
    points: 20,
    icon: '🎒',
    isUnlocked: (c) => Boolean(c.unlockedState.stashes),
  },

  // === ГРУППИРОВКИ ===
  {
    id: 'ach-grp-01',
    title: 'Код «Рассвета»',
    description: 'Открыл досье 1-й группировки на Оленьем острове.',
    codeHint: 'Группировка 1',
    tier: 'rare',
    points: 20,
    icon: '🌅',
    isUnlocked: (c) => Boolean(c.unlockedState.factions['faction-01']),
  },
  {
    id: 'ach-grp-02',
    title: 'Секрет «Монолита-Омега»',
    description: 'Открыл досье 2-й группировки.',
    codeHint: 'Группировка 2',
    tier: 'rare',
    points: 20,
    icon: '🛡️',
    isUnlocked: (c) => Boolean(c.unlockedState.factions['faction-02']),
  },
  {
    id: 'ach-grp-03',
    title: 'Тропой «Следопытов»',
    description: 'Открыл досье 3-й группировки.',
    codeHint: 'Группировка 3',
    tier: 'rare',
    points: 20,
    icon: '🧭',
    isUnlocked: (c) => Boolean(c.unlockedState.factions['faction-03']),
  },
  {
    id: 'ach-grp-04',
    title: 'Тень «Чёрного корня»',
    description: 'Открыл досье 4-й группировки.',
    codeHint: 'Группировка 4',
    tier: 'rare',
    points: 20,
    icon: '🌲',
    isUnlocked: (c) => Boolean(c.unlockedState.factions['faction-04']),
  },

  // === БОЙЦЫ И СХРОНЫ ===
  {
    id: 'ach-member-1',
    title: 'Личное дело №1',
    description: 'Расшифровал пароль первого бойца группировки.',
    tier: 'common',
    points: 15,
    icon: '🕵️',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.factionMembers).filter(Boolean).length >= 1,
  },
  {
    id: 'ach-member-6',
    title: 'Агент разведки',
    description: 'Открыл личные дела половины (6 из 12) бойцов острова.',
    tier: 'rare',
    points: 30,
    icon: '📡',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.factionMembers).filter(Boolean).length >= 6,
  },
  {
    id: 'ach-member-12',
    title: 'Знаю всех в лицо',
    description: 'Открыл личные дела всех 12 бойцов всех группировок.',
    tier: 'legendary',
    points: 60,
    icon: '👁️',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.factionMembers).filter(Boolean).length >=
      ISLAND_FACTION_META.reduce((acc, f) => acc + f.members.length, 0),
  },
  {
    id: 'ach-stash-1',
    title: 'Первый хабар',
    description: 'Подобрал ключ от своего первого схрона выживших.',
    tier: 'common',
    points: 15,
    icon: '📦',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.unlockedStashes).filter(Boolean).length >= 1,
  },
  {
    id: 'ach-stash-5',
    title: 'Искатель тайников',
    description: 'Расшифровал 5 разных схронов на карте.',
    tier: 'rare',
    points: 30,
    icon: '🔑',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.unlockedStashes).filter(Boolean).length >= 5,
  },
  {
    id: 'ach-stash-10',
    title: 'Охотник за лутом',
    description: 'Собрал ключи от 10 схронов (половина острова!).',
    tier: 'epic',
    points: 50,
    icon: '💎',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.unlockedStashes).filter(Boolean).length >= 10,
  },
  {
    id: 'ach-stash-20',
    title: 'Король мародёров',
    description: 'Открыл абсолютно все 20 схронов Оленьего острова!',
    tier: 'legendary',
    points: 100,
    icon: '👑',
    isUnlocked: (c) =>
      Object.values(c.unlockedState.unlockedStashes).filter(Boolean).length >=
      ISLAND_STASH_META.length,
  },

  // === ПРИКОЛЬНЫЕ И СЕКРЕТНЫЕ ДОСТИЖЕНИЯ ===
  {
    id: 'ach-fail-1',
    title: 'Пальцы не туда',
    description: 'Промахнулся клавишей и ввёл неверный пароль хотя бы 1 раз.',
    tier: 'funny',
    points: 5,
    icon: '🤦',
    isUnlocked: (c) => c.failCount >= 1,
  },
  {
    id: 'ach-fail-10',
    title: 'Упорный дятел',
    description: 'Ошибся с паролем 10+ раз. Может, всё-таки поискать код в РП?',
    tier: 'funny',
    points: 10,
    icon: '🪨',
    isUnlocked: (c) => c.failCount >= 10,
  },
  {
    id: 'ach-busted-cmd',
    title: 'Спалился на CMD',
    description: 'Провалил взлом через консоль и получил скрытую лычку «ВЗЛОМЩИК»!',
    tier: 'funny',
    points: 15,
    icon: '🚨',
    secret: true,
    isUnlocked: (c) => c.hackerFlag,
  },
  {
    id: 'ach-all-sections',
    title: 'Полный допуск АРМ-04',
    description: 'Открыл все 9 основных разделов терминала S.T.A.G.',
    tier: 'epic',
    points: 60,
    icon: '🔓',
    isUnlocked: (c) =>
      c.unlockedState.terminal &&
      c.unlockedState.staff &&
      c.unlockedState.patients &&
      c.unlockedState.special &&
      c.unlockedState.audio &&
      c.unlockedState.photos &&
      c.unlockedState.docs &&
      c.unlockedState.island &&
      c.unlockedState.stashes,
  },
  {
    id: 'ach-cmd-cascade',
    title: 'Цифровой диверсант',
    description: 'Вскрыл закрытый сектор или документы через многоэтапный каскад мини-игр CMD.',
    codeHint: 'Каскадный взлом CMD',
    tier: 'rare',
    points: 35,
    icon: '🧩',
    isUnlocked: (c) =>
      c.unlockedState.docsVia === 'cmd' || getHackCascadeStats().cascadesCompleted >= 1,
  },
  {
    id: 'ach-cmd-masking',
    title: 'Холодный след',
    description: 'Прошёл каскад взлома без единого сбоя, снизив пеленгацию S.T.A.G.',
    codeHint: 'Безупречный взлом (0 сбоев)',
    tier: 'epic',
    points: 60,
    icon: '🕶️',
    isUnlocked: () => getHackCascadeStats().cleanMaskings >= 1,
  },
  {
    id: 'ach-cmd-ghost',
    title: 'Призрак в сети S.T.A.G.',
    description: 'Прошёл полную операцию «Призрак» — все 6 крипто-протоколов подряд!',
    codeHint: 'Операция «Призрак» (6/6)',
    tier: 'legendary',
    points: 100,
    icon: '👾',
    isUnlocked: () => getHackCascadeStats().ghostCompleted >= 1,
  },
  {
    id: 'ach-mutant-wave5',
    title: 'Чистильщик сектора',
    description: 'Выжил до 5-й волны и победил босса в 2D-игре «Волны мутантов».',
    codeHint: '2D Арена мутантов (Волна 5)',
    tier: 'rare',
    points: 40,
    icon: '🧟',
    isUnlocked: (c) => (c.userId ? (getMyLocalMutantBest(c.userId)?.bestWave ?? 0) >= 5 : false),
  },
  {
    id: 'ach-mutant-wave10',
    title: 'Легенда карантина',
    description: 'Дошёл до 10-й волны в 2D-игре «Волны мутантов».',
    codeHint: '2D Арена мутантов (Волна 10)',
    tier: 'epic',
    points: 80,
    icon: '⚡',
    isUnlocked: (c) => (c.userId ? (getMyLocalMutantBest(c.userId)?.bestWave ?? 0) >= 10 : false),
  },
  {
    id: 'ach-mutant-kills500',
    title: 'Мясорубка BIO-Z',
    description: 'Уничтожил 500+ мутантов за один забег в 2D-игре.',
    codeHint: '2D Арена мутантов (500 убийств)',
    tier: 'epic',
    points: 75,
    icon: '🔥',
    isUnlocked: (c) => (c.userId ? (getMyLocalMutantBest(c.userId)?.bestKills ?? 0) >= 500 : false),
  },
  {
    id: 'ach-legend',
    title: 'Легенда МежМира',
    description: 'Абсолютный 100% прогресс: все разделы, все 4 группировки, 12 бойцов и 20 схронов!',
    tier: 'legendary',
    points: 150,
    icon: '🏆',
    isUnlocked: (c) =>
      c.unlockedState.terminal &&
      c.unlockedState.staff &&
      c.unlockedState.patients &&
      c.unlockedState.special &&
      c.unlockedState.audio &&
      c.unlockedState.photos &&
      c.unlockedState.docs &&
      c.unlockedState.island &&
      c.unlockedState.stashes &&
      Object.values(c.unlockedState.factions).filter(Boolean).length >= 4 &&
      Object.values(c.unlockedState.factionMembers).filter(Boolean).length >= 12 &&
      Object.values(c.unlockedState.unlockedStashes).filter(Boolean).length >= 20,
  },
];

export function computePlayerScore(ctx: AchievementContext): {
  unlockedCount: number;
  totalPasswordsOpened: number;
  points: number;
  unlockedIds: Set<string>;
} {
  const st = ctx.unlockedState;
  const sectionsOpened = [
    st.terminal,
    st.staff,
    st.patients,
    st.special,
    st.audio,
    st.photos,
    st.docs,
    st.registry,
    st.quantum,
    st.island,
    st.stashes,
  ].filter(Boolean).length;

  const factionsOpened = Object.values(st.factions).filter(Boolean).length;
  const membersOpened = Object.values(st.factionMembers).filter(Boolean).length;
  const stashesOpened = Object.values(st.unlockedStashes).filter(Boolean).length;

  const totalPasswordsOpened =
    sectionsOpened + factionsOpened + membersOpened + stashesOpened;

  const unlockedIds = new Set<string>();
  let points = totalPasswordsOpened * 10;

  for (const a of ACHIEVEMENTS) {
    if (a.isUnlocked(ctx)) {
      unlockedIds.add(a.id);
      points += a.points;
    }
  }

  return {
    unlockedCount: unlockedIds.size,
    totalPasswordsOpened,
    points,
    unlockedIds,
  };
}
