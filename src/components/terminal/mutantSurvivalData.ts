export type WeaponId = 'pm' | 'bizon' | 'ak74' | 'm4a1' | 'saiga' | 'vss' | 'pkm';
export type OperativeClass = 'assault' | 'engineer' | 'chemist';

export interface OperativeClassDef {
  id: OperativeClass;
  name: string;
  icon: string;
  perk: string;
  ultName: string;
  ultDesc: string;
  ultCd: number;
  color: string;
}

export const OPERATIVE_CLASSES: Record<OperativeClass, OperativeClassDef> = {
  assault: {
    id: 'assault',
    name: 'Штурмовик S.T.A.G.',
    icon: '🪖',
    perk: '135 HP · +12% брони · +10% скорости',
    ultName: 'Рывок «ХУЙ ПОПАДЁШЬ!»',
    ultDesc: 'Неуязвимый бросок вперёд со сбиванием мутантов',
    ultCd: 12,
    color: '#10b981',
  },
  engineer: {
    id: 'engineer',
    name: 'Инженер «Элеоноры»',
    icon: '🔧',
    perk: 'Старт с 1 Дроном · +45 радиуса магнита',
    ultName: 'Авто-турель S.T.A.G.',
    ultDesc: 'Ставит турель на 12 сек., которая косит толпу',
    ultCd: 22,
    color: '#38bdf8',
  },
  chemist: {
    id: 'chemist',
    name: 'Безумный лаборант',
    icon: '🧪',
    perk: '+15% урона · чаще мемы и красные сферы',
    ultName: 'Грави-кислотная бомба',
    ultDesc: 'Стягивает мутантов в кучу и сжигает кислотой',
    ultCd: 20,
    color: '#c084fc',
  },
};

export interface WeaponDef {
  id: WeaponId;
  name: string;
  badge: string;
  baseDmg: number;
  cooldown: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  pierceBonus: number;
  critBonus: number;
  knockback: number;
  laserColor?: string;
  color: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pm: {
    id: 'pm',
    name: 'Пистолет ПМ',
    badge: '9×18 мм',
    baseDmg: 19,
    cooldown: 0.45,
    pellets: 1,
    spread: 0.04,
    bulletSpeed: 500,
    pierceBonus: 0,
    critBonus: 0,
    knockback: 4,
    color: '#94a3b8',
  },
  bizon: {
    id: 'bizon',
    name: 'ПП-19 «Бизон»',
    badge: 'ПП // 64 патр.',
    baseDmg: 14,
    cooldown: 0.17,
    pellets: 1,
    spread: 0.13,
    bulletSpeed: 540,
    pierceBonus: 0,
    critBonus: 0.05,
    knockback: 4,
    color: '#38bdf8',
  },
  ak74: {
    id: 'ak74',
    name: 'Автомат АК-74М',
    badge: '5.45×39 мм',
    baseDmg: 26,
    cooldown: 0.24,
    pellets: 1,
    spread: 0.07,
    bulletSpeed: 610,
    pierceBonus: 1,
    critBonus: 0.06,
    knockback: 10,
    color: '#f59e0b',
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Тактический',
    badge: '5.56 // ЛЦУ',
    baseDmg: 23,
    cooldown: 0.19,
    pellets: 1,
    spread: 0.03,
    bulletSpeed: 650,
    pierceBonus: 1,
    critBonus: 0.14,
    knockback: 8,
    laserColor: 'rgba(52, 211, 153, 0.35)',
    color: '#10b981',
  },
  saiga: {
    id: 'saiga',
    name: 'Дробовик Сайга-12',
    badge: '12К // КАРТЕЧЬ',
    baseDmg: 18,
    cooldown: 0.56,
    pellets: 5,
    spread: 0.36,
    bulletSpeed: 520,
    pierceBonus: 0,
    critBonus: 0.05,
    knockback: 26,
    color: '#fb923c',
  },
  vss: {
    id: 'vss',
    name: 'ВСС «Винторез»',
    badge: '9×39 БРОНЕБОЙ',
    baseDmg: 48,
    cooldown: 0.32,
    pellets: 1,
    spread: 0.015,
    bulletSpeed: 760,
    pierceBonus: 3,
    critBonus: 0.22,
    knockback: 14,
    laserColor: 'rgba(239, 68, 68, 0.38)',
    color: '#c084fc',
  },
  pkm: {
    id: 'pkm',
    name: 'Пулемёт ПКМ',
    badge: '7.62×54R',
    baseDmg: 25,
    cooldown: 0.13,
    pellets: 1,
    spread: 0.11,
    bulletSpeed: 640,
    pierceBonus: 1,
    critBonus: 0.08,
    knockback: 12,
    color: '#facc15',
  },
};

export const LOOTABLE_WEAPONS: WeaponId[] = ['bizon', 'ak74', 'm4a1', 'saiga', 'vss', 'pkm'];
export const MAX_RED_SLOTS = 6;

export type StatUpgradeId =
  | 'power'
  | 'firerate'
  | 'speed'
  | 'health'
  | 'multishot'
  | 'pierce'
  | 'crit'
  | 'magnet'
  | 'regen'
  | 'armor'
  | 'evasion'
  | 'xp_boost'
  | 'ult_haste'
  | 'knockback_amp'
  | 'bullet_speed'
  | 'execute'
  | 'thorns'
  | 'lifesteal'
  | 'explosive_rounds'
  | 'luck_drops';

export type RedPowerId =
  | 'fire'
  | 'frost'
  | 'thor'
  | 'ball_lightning'
  | 'vampirism'
  | 'drones'
  | 'blades'
  | 'acid_flask'
  | 'ricochet'
  | 'shockwave'
  | 'poison_needles'
  | 'gravity_well'
  | 'meteor'
  | 'turret_pod'
  | 'shadow_clone'
  | 'blood_spikes';

export type FusionId =
  | 'cold_flame'
  | 'thunder_storm'
  | 'death_vortex'
  | 'plague_reactor'
  | 'blood_baron'
  | 'swarm_hive'
  | 'cosmic_collapse'
  | 'carpet_bombing';

export interface FusionDef {
  id: FusionId;
  requires: [RedPowerId, RedPowerId];
  icon: string;
  name: string;
  color: string;
  desc: string;
}

export const MUTATION_FUSIONS: FusionDef[] = [
  {
    id: 'cold_flame',
    requires: ['fire', 'frost'],
    icon: '❄️🔥',
    name: 'Холодное пламя',
    color: '#38bdf8',
    desc: 'Наносит двойной урон (Огонь + Лёд): пули поджигают И замораживают врагов, а вокруг бьёт ледяно-огненная вспышка!',
  },
  {
    id: 'thunder_storm',
    requires: ['thor', 'ball_lightning'],
    icon: '⛈️',
    name: 'Грозовой шторм',
    color: '#facc15',
    desc: 'Непрерывный шквал молний с неба + усиленные плазменные шары, бьющие цепными разрядами по всей орде!',
  },
  {
    id: 'death_vortex',
    requires: ['blades', 'ricochet'],
    icon: '🌪️',
    name: 'Вихрь смерти',
    color: '#34d399',
    desc: 'Ускоренные пилы на орбите + постоянные залпы кровавых рикошетящих дисков сквозь толпу!',
  },
  {
    id: 'plague_reactor',
    requires: ['acid_flask', 'poison_needles'],
    icon: '☣️',
    name: 'Чумной реактор',
    color: '#a3e635',
    desc: 'Гигантские кислотные лужи + веера ядовитых игл на 360°, отравляющие всё живое!',
  },
  {
    id: 'blood_baron',
    requires: ['vampirism', 'blood_spikes'],
    icon: '🧛',
    name: 'Кровавый барон',
    color: '#ef4444',
    desc: 'Мощнейший вампиризм + широкая кровавая аура + залпы костяных шипов во все стороны!',
  },
  {
    id: 'swarm_hive',
    requires: ['drones', 'shadow_clone'],
    icon: '🤖',
    name: 'Рой «Элеонора»',
    color: '#22d3ee',
    desc: 'Эскадрилья боевых дронов (усиленный хил!) + 2 стреляющих голографических клона S.T.A.G.!',
  },
  {
    id: 'cosmic_collapse',
    requires: ['gravity_well', 'meteor'],
    icon: '🌌',
    name: 'Коллапс Вселенной',
    color: '#c084fc',
    desc: 'Чёрная дыра стягивает мутантов в центр, а сверху в них сразу обрушивается метеоритный дождь!',
  },
  {
    id: 'carpet_bombing',
    requires: ['shockwave', 'turret_pod'],
    icon: '🚀',
    name: 'Ковровый артобстрел',
    color: '#fb923c',
    desc: 'Мощная шок-волна раскидывает врагов и запускает залп из 6 разрывных самонаводящихся ракет!',
  },
];

export interface StatUpgradeDef {
  id: StatUpgradeId;
  icon: string;
  name: string;
  desc: string;
  maxLvl?: number;
}

export interface RedPowerDef {
  id: RedPowerId;
  icon: string;
  name: string;
  color: string;
  descByLevel: (lvl: number) => string;
}

export type RedChoiceItem =
  | { kind: 'power'; def: RedPowerDef }
  | { kind: 'fusion'; def: FusionDef; isUpgrade: boolean };

export const STAT_UPGRADES: StatUpgradeDef[] = [
  { id: 'power', icon: '💥', name: 'Сила выстрела', desc: '+20% к урону пуль и навыков' },
  { id: 'firerate', icon: '⚡', name: 'Скорострельность', desc: '+16% скорости стрельбы' },
  { id: 'speed', icon: '👟', name: 'Скорость бойца', desc: '+12% скорости бега' },
  { id: 'health', icon: '❤️', name: 'Живучесть S.T.A.G.', desc: '+30 макс. HP и лечение +35 HP' },
  { id: 'multishot', icon: '🔱', name: 'Мультивыстрел', desc: '+1 доп. пуля в залпе веером', maxLvl: 3 },
  { id: 'pierce', icon: '🔩', name: 'Пробитие калибра', desc: '+1 мутант насквозь', maxLvl: 4 },
  { id: 'crit', icon: '🎯', name: 'Критический урон', desc: '+10% шанс крита (×2.2 урон)', maxLvl: 5 },
  { id: 'magnet', icon: '🧲', name: 'Магнит сфер', desc: '+40% радиус притягивания опыта', maxLvl: 4 },
  { id: 'regen', icon: '🧬', name: 'Нано-регенерация', desc: '+0.65 HP/сек восстановление', maxLvl: 5 },
  { id: 'armor', icon: '🛡️', name: 'Экзоброня', desc: '−10% получаемого урона', maxLvl: 5 },
  {
    id: 'evasion',
    icon: '💨',
    name: 'Ловкач (Уклонение)',
    desc: '+8% шанс полностью уклониться от удара или плевка (макс. 40%)',
    maxLvl: 5,
  },
  {
    id: 'xp_boost',
    icon: '📚',
    name: 'Боевой опыт S.T.A.G.',
    desc: '+18% опыта со всех сфер — быстрее уровни и прокачка!',
    maxLvl: 5,
  },
  {
    id: 'ult_haste',
    icon: '🔋',
    name: 'Конденсатор ульты',
    desc: '−14% времени перезарядки ультимейта [ПРОБЕЛ / E]',
    maxLvl: 5,
  },
  {
    id: 'knockback_amp',
    icon: '🥊',
    name: 'Ударная волна калибра',
    desc: '+45% отбрасывание всех пуль — держит толпу на расстоянии',
    maxLvl: 4,
  },
  {
    id: 'bullet_speed',
    icon: '🚀',
    name: 'Гиперзвуковой порох',
    desc: '+22% скорость полёта пуль и +15% дальность выстрела',
    maxLvl: 4,
  },
  {
    id: 'execute',
    icon: '💀',
    name: 'Палач «Абзац»',
    desc: '+24% урона по раненым мутантам (у которых < 50% HP)',
    maxLvl: 4,
  },
  {
    id: 'thorns',
    icon: '🌵',
    name: 'Шипованный разгруз',
    desc: 'Отражает 22 урона и отталкивает мутанта при касании вас',
    maxLvl: 5,
  },
  {
    id: 'lifesteal',
    icon: '💉',
    name: 'Адреналин-шприц',
    desc: 'Каждые 4–8 убийств лечит +5 HP и даёт рывок скорости!',
    maxLvl: 4,
  },
  {
    id: 'explosive_rounds',
    icon: '🧨',
    name: 'Разрывные патроны',
    desc: '+14% шанс взрыва пули (60% AoE-урона вокруг цели)',
    maxLvl: 4,
  },
  {
    id: 'luck_drops',
    icon: '🍀',
    name: 'Мародёрство сектора',
    desc: '+35% шанс выпадения аптечек и мем-приколюх из врагов',
    maxLvl: 4,
  },
];

export const RED_POWERS: RedPowerDef[] = [
  {
    id: 'fire',
    icon: '🔥',
    name: 'Огненный выстрел',
    color: '#f97316',
    descByLevel: (l) =>
      l === 0
        ? 'Пули поджигают мутантов и наносят ожоговый урон.'
        : `Усиливает горение (+30% урона) и поджигает область вокруг цели (Ур. ${l + 1}/5).`,
  },
  {
    id: 'frost',
    icon: '❄️',
    name: 'Крио-заморозка',
    color: '#38bdf8',
    descByLevel: (l) =>
      l === 0
        ? 'Замедляет врагов пулями и пускает ледяной импульс вокруг.'
        : `Увеличивает длительность замедления и радиус ледяной волны (Ур. ${l + 1}/5).`,
  },
  {
    id: 'thor',
    icon: '🔨',
    name: 'Молот Тора',
    color: '#facc15',
    descByLevel: (l) =>
      l === 0
        ? 'Мощная молния бьёт с неба по скоплениям мутантов!'
        : `Чаще удары, больше радиус поражения и мощнее разряд (Ур. ${l + 1}/5).`,
  },
  {
    id: 'ball_lightning',
    icon: '⚡',
    name: 'Шаровая молния',
    color: '#a855f7',
    descByLevel: (l) =>
      l === 0
        ? 'Вокруг вас летает электро-сфера, бьющая цепными молниями.'
        : `Добавляет сферы / цели цепной молнии и урон разряда (Ур. ${l + 1}/5).`,
  },
  {
    id: 'vampirism',
    icon: '🩸',
    name: 'Вампиризм',
    color: '#ef4444',
    descByLevel: (l) =>
      l === 0
        ? 'С шансом 22% восстанавливает HP при убийстве мутанта.'
        : `Повышает шанс и силу отхила + кровавая аура урона (Ур. ${l + 1}/5).`,
  },
  {
    id: 'drones',
    icon: '🛸',
    name: 'Дроны S.T.A.G.',
    color: '#22d3ee',
    descByLevel: (l) => {
      const nextCount = Math.min(4, l + 1);
      const nextHeal = (nextCount * 0.8 * (l + 1 >= 5 ? 1.25 : 1)).toFixed(1);
      return l === 0
        ? 'Дрон S.T.A.G. атакует врагов лазером и по чуть-чуть лечит бойца (+0.8 HP/с, стакается с кол-вом дронов).'
        : `+1 дрон (всего ${nextCount} шт.), быстрее огонь и стак лечения: +${nextHeal} HP/с (Ур. ${l + 1}/5).`;
    },
  },
  {
    id: 'blades',
    icon: '🪚',
    name: 'Орбитальные клинки',
    color: '#e2e8f0',
    descByLevel: (l) =>
      l === 0
        ? 'Вращающиеся циркулярные пилы рубят врагов вблизи.'
        : `+1 пила на орбите и быстрее вращение (Ур. ${l + 1}/5).`,
  },
  {
    id: 'acid_flask',
    icon: '☣️',
    name: 'Кислотная граната',
    color: '#84cc16',
    descByLevel: (l) =>
      l === 0
        ? 'Сбрасывает колбы с токсином, создавая разъедающие лужи под толпой.'
        : `Больше гранат, шире и токсичнее лужи (Ур. ${l + 1}/5).`,
  },
  {
    id: 'ricochet',
    icon: '💿',
    name: 'Плазменный рикошет',
    color: '#34d399',
    descByLevel: (l) =>
      l === 0
        ? 'Запускает энергетические диски, отскакивающие от мутанта к мутанту.'
        : `Больше отскоков и выше скорость/урон дисков (Ур. ${l + 1}/5).`,
  },
  {
    id: 'shockwave',
    icon: '💥',
    name: 'Шок-импульс (Нова)',
    color: '#fb7185',
    descByLevel: (l) =>
      l === 0
        ? 'Периодическая ударная волна отбрасывает мутантов от игрока.'
        : `Сильнее отброс, шире радиус и меньше перезарядка (Ур. ${l + 1}/5).`,
  },
  {
    id: 'poison_needles',
    icon: '🪡',
    name: 'Отравленные иглы',
    color: '#a3e635',
    descByLevel: (l) =>
      l === 0
        ? 'Выстреливает кольцо ядовитых игл, пробивающих и отравляющих толпу.'
        : `Больше игл в кольце и сильнее урон яда (Ур. ${l + 1}/5).`,
  },
  {
    id: 'gravity_well',
    icon: '🕳️',
    name: 'Грави-воронка',
    color: '#8b5cf6',
    descByLevel: (l) =>
      l === 0
        ? 'Создаёт чёрную дыру, которая стягивает мутантов в точку и давит гравитацией.'
        : `Шире радиус притяжения и выше давление (Ур. ${l + 1}/5).`,
  },
  {
    id: 'meteor',
    icon: '☄️',
    name: 'Метеорный дождь',
    color: '#f97316',
    descByLevel: (l) =>
      l === 0
        ? 'С неба падают раскалённые метеоры на скопления мутантов!'
        : `Больше метеоров за залп и шире кратер взрыва (Ур. ${l + 1}/5).`,
  },
  {
    id: 'turret_pod',
    icon: '🚀',
    name: 'Карманный миномёт',
    color: '#fb923c',
    descByLevel: (l) =>
      l === 0
        ? 'Выпускает самонаводящиеся разрывные мини-ракеты по врагам.'
        : `Больше ракет в залпе и сильнее разрывная волна (Ур. ${l + 1}/5).`,
  },
  {
    id: 'shadow_clone',
    icon: '👥',
    name: 'Голограмма-клон',
    color: '#60a5fa',
    descByLevel: (l) =>
      l === 0
        ? 'Создаёт боевого двойника S.T.A.G., который стреляет по мутантам вместе с вами.'
        : `Клон стреляет быстрее и больнее (Ур. ${l + 1}/5).`,
  },
  {
    id: 'blood_spikes',
    icon: '🦴',
    name: 'Костяные шипы',
    color: '#f87171',
    descByLevel: (l) =>
      l === 0
        ? 'Периодически выпускает острые костяные шипы во все стороны.'
        : `Больше шипов, выше пробитие и урон (Ур. ${l + 1}/5).`,
  },
];

export interface WeaponEvolutionRecipe {
  id: string;
  weaponId: WeaponId;
  name: string;
  color: string;
  reqLabel: string;
  requiredRed: RedPowerId[];
  desc: string;
}

export const WEAPON_EVOLUTION_RECIPES: WeaponEvolutionRecipe[] = [
  {
    id: 'gorinych',
    weaponId: 'pkm',
    name: '🔥 ЗМЕЙ ГОРЫНЫЧ',
    color: '#fb923c',
    reqLabel: 'ПКМ + 🔥 Огненный выстрел (или Холодное пламя)',
    requiredRed: ['fire'],
    desc: '+45% урона и каждая пуля пулемёта поджигает мутантов.',
  },
  {
    id: 'shrapnel',
    weaponId: 'saiga',
    name: '🌪️ ШРАПНЕЛЬ-МЯСОРУБКА',
    color: '#34d399',
    reqLabel: 'Сайга-12 + 💿 Плазменный рикошет (или Вихрь смерти)',
    requiredRed: ['ricochet'],
    desc: '+2 дробины в залпе, +2 пробития и 3 рикошета картечи от врагов.',
  },
  {
    id: 'railgun',
    weaponId: 'vss',
    name: '⚡ РЕЛЬСОТРОН S.T.A.G.',
    color: '#38bdf8',
    reqLabel: 'ВСС «Винторез» + 🔨 Молот Тора (или Грозовой шторм)',
    requiredRed: ['thor'],
    desc: '+45% урона, сверхскоростные пули с пробитием +6 мутантов насквозь.',
  },
  {
    id: 'bloodsucker',
    weaponId: 'ak74',
    name: '🩸 АК-74М «КРОВОСОС»',
    color: '#ef4444',
    reqLabel: 'АК-74М + 🩸 Вампиризм / 🦴 Костяные шипы (или Кровавый барон)',
    requiredRed: ['vampirism', 'blood_spikes'],
    desc: '+45% урона, +2 пробития и 12% шанс восстановить +1 HP при каждом попадании.',
  },
  {
    id: 'thunderstrike',
    weaponId: 'm4a1',
    name: '⚡ M4A1 «ГРОМОБОЙ»',
    color: '#facc15',
    reqLabel: 'M4A1 + ⚡ Шаровая молния / 🔨 Молот Тора (или Грозовой шторм)',
    requiredRed: ['ball_lightning', 'thor'],
    desc: '+45% урона и пули при попадании бьют цепной молнией ещё по 2 врагам.',
  },
  {
    id: 'plague_smg',
    weaponId: 'bizon',
    name: '☣️ ПП-19 «ЧУМНОЙ БИЗОН»',
    color: '#a3e635',
    reqLabel: 'Бизон + ☣️ Кислотная граната / 🪡 Отравленные иглы (или Чумной реактор)',
    requiredRed: ['acid_flask', 'poison_needles'],
    desc: '+45% урона и ядовитые пули, накладывающие токсическое отравление.',
  },
  {
    id: 'golden_pm',
    weaponId: 'pm',
    name: '👑 ЗОЛОТОЙ ПМ «БАБАЙ»',
    color: '#fde047',
    reqLabel: 'ПМ + 👥 Голограмма-клон / 🛸 Дроны (или 🎯 Крит Ур. 3+)',
    requiredRed: ['shadow_clone', 'drones'],
    desc: '+85% урона, +2 рикошета золотыми пулями и мощный крит.',
  },
];

export function getWeaponSynergy(
  weaponId: WeaponId,
  redPowers: Record<RedPowerId, number>,
  fusions?: Record<FusionId, number>,
  statLvls?: Partial<Record<StatUpgradeId, number>>
): { id: string; name: string; color: string } | null {
  if (weaponId === 'pkm' && (redPowers.fire > 0 || (fusions?.cold_flame ?? 0) > 0)) {
    return { id: 'gorinych', name: '🔥 ЗМЕЙ ГОРЫНЫЧ', color: '#fb923c' };
  }
  if (weaponId === 'saiga' && (redPowers.ricochet > 0 || (fusions?.death_vortex ?? 0) > 0)) {
    return { id: 'shrapnel', name: '🌪️ ШРАПНЕЛЬ-МЯСОРУБКА', color: '#34d399' };
  }
  if (weaponId === 'vss' && (redPowers.thor > 0 || (fusions?.thunder_storm ?? 0) > 0)) {
    return { id: 'railgun', name: '⚡ РЕЛЬСОТРОН S.T.A.G.', color: '#38bdf8' };
  }
  if (
    weaponId === 'ak74' &&
    (redPowers.vampirism > 0 || redPowers.blood_spikes > 0 || (fusions?.blood_baron ?? 0) > 0)
  ) {
    return { id: 'bloodsucker', name: '🩸 АК-74М «КРОВОСОС»', color: '#ef4444' };
  }
  if (
    weaponId === 'm4a1' &&
    (redPowers.ball_lightning > 0 || redPowers.thor > 0 || (fusions?.thunder_storm ?? 0) > 0)
  ) {
    return { id: 'thunderstrike', name: '⚡ M4A1 «ГРОМОБОЙ»', color: '#facc15' };
  }
  if (
    weaponId === 'bizon' &&
    (redPowers.acid_flask > 0 || redPowers.poison_needles > 0 || (fusions?.plague_reactor ?? 0) > 0)
  ) {
    return { id: 'plague_smg', name: '☣️ ПП-19 «ЧУМНОЙ БИЗОН»', color: '#a3e635' };
  }
  if (
    weaponId === 'pm' &&
    (redPowers.shadow_clone > 0 ||
      redPowers.drones > 0 ||
      (fusions?.swarm_hive ?? 0) > 0 ||
      (statLvls?.crit ?? 0) >= 3)
  ) {
    return { id: 'golden_pm', name: '👑 ЗОЛОТОЙ ПМ «БАБАЙ»', color: '#fde047' };
  }
  return null;
}

export function getNextXpThreshold(newLevel: number, prevXpNext: number): number {
  if (newLevel <= 10) return Math.round(prevXpNext * 1.32 + 22);
  if (newLevel <= 18) return Math.round(prevXpNext * 1.2 + 20);
  return Math.round(prevXpNext * 1.14 + 18);
}

export const WORLD_W = 1600;
export const WORLD_H = 1100;
export const VIEW_W = 900;
export const VIEW_H = 540;
export const WAVE_DURATION_SEC = 23;
