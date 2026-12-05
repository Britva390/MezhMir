import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import {
  getMyLocalMutantBest,
  MutantLeaderboardEntry,
  submitMutantGameScore,
} from '../../services/playerAuthService';
import { tapeSynth } from '../../utils/tapeSynth';

interface MutantSurvivalGameProps {
  onScoreSubmitted?: (best: MutantLeaderboardEntry) => void;
}

type StatUpgradeId =
  | 'power'
  | 'firerate'
  | 'speed'
  | 'health'
  | 'multishot'
  | 'pierce'
  | 'crit'
  | 'magnet'
  | 'regen'
  | 'armor';

type RedPowerId =
  | 'fire'
  | 'frost'
  | 'thor'
  | 'ball_lightning'
  | 'vampirism'
  | 'drones'
  | 'blades'
  | 'acid_flask'
  | 'ricochet'
  | 'shockwave';

interface StatUpgradeDef {
  id: StatUpgradeId;
  icon: string;
  name: string;
  desc: string;
  maxLvl?: number;
}

interface RedPowerDef {
  id: RedPowerId;
  icon: string;
  name: string;
  color: string;
  descByLevel: (lvl: number) => string;
}

const STAT_UPGRADES: StatUpgradeDef[] = [
  { id: 'power', icon: '💥', name: 'Сила выстрела', desc: '+24% к урону пуль и способностей' },
  { id: 'firerate', icon: '⚡', name: 'Скорострельность', desc: '+20% скорости атаки' },
  { id: 'speed', icon: '👟', name: 'Скорость бойца', desc: '+13% скорости перемещения' },
  { id: 'health', icon: '❤️', name: 'Живучесть S.T.A.G.', desc: '+35 макс. HP и лечение +40 HP' },
  { id: 'multishot', icon: '🔱', name: 'Мультивыстрел', desc: '+1 доп. пуля в залпе веером', maxLvl: 4 },
  { id: 'pierce', icon: '🔩', name: 'Пробитие калибра', desc: '+1 мутант насквозь', maxLvl: 5 },
  { id: 'crit', icon: '🎯', name: 'Критический урон', desc: '+12% шанс крита (×2.2 урон)', maxLvl: 6 },
  { id: 'magnet', icon: '🧲', name: 'Магнит сфер', desc: '+45% радиус притягивания опыта', maxLvl: 5 },
  { id: 'regen', icon: '🧬', name: 'Нано-регенерация', desc: '+1.8 HP каждую секунду', maxLvl: 6 },
  { id: 'armor', icon: '🛡️', name: 'Экзоброня', desc: '−12% получаемого урона', maxLvl: 5 },
];

const RED_POWERS: RedPowerDef[] = [
  {
    id: 'fire',
    icon: '🔥',
    name: 'Огненный выстрел',
    color: '#f97316',
    descByLevel: (l) =>
      l === 0
        ? 'Пули поджигают мутантов и наносят ожоговый урон.'
        : `Усиливает горение (+35% урона) и поджигает область вокруг цели (Ур. ${l + 1}/5).`,
  },
  {
    id: 'frost',
    icon: '❄️',
    name: 'Крио-заморозка',
    color: '#38bdf8',
    descByLevel: (l) =>
      l === 0
        ? 'Замедляет врагов пулями и пускает ледяной импульс вокруг.'
        : `Замораживает толпу на более долгий срок и усиливает ледяную волну (Ур. ${l + 1}/5).`,
  },
  {
    id: 'thor',
    icon: '🔨',
    name: 'Молот Тора',
    color: '#facc15',
    descByLevel: (l) =>
      l === 0
        ? 'Мощная молния бьёт с неба по плотным скоплениям мутантов!'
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
        ? 'Лечит HP с каждого убийства мутанта.'
        : `Усиливает отхил и добавляет кровавую ауру вытягивания жизни (Ур. ${l + 1}/5).`,
  },
  {
    id: 'drones',
    icon: '🛸',
    name: 'Дроны S.T.A.G.',
    color: '#22d3ee',
    descByLevel: (l) =>
      l === 0
        ? 'Автономный боевой дрон летает рядом и сам расстреливает мутантов.'
        : `+1 дрон / ускорение лазерного огня по врагам (Ур. ${l + 1}/5).`,
  },
  {
    id: 'blades',
    icon: '🪚',
    name: 'Орбитальные клинки',
    color: '#e2e8f0',
    descByLevel: (l) =>
      l === 0
        ? 'Вращающиеся плазменные пилы рубят врагов вблизи.'
        : `+1 клинок на орбите и быстрее вращение (Ур. ${l + 1}/5).`,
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
];

const WORLD_W = 1600;
const WORLD_H = 1100;
const VIEW_W = 900;
const VIEW_H = 540;
const WAVE_DURATION_SEC = 24;

type MutantKind = 'walker' | 'runner' | 'brute' | 'acid' | 'elite' | 'boss';

interface Enemy {
  id: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  kind: MutantKind;
  burnTimer: number;
  burnDps: number;
  slowTimer: number;
  hitFlash: number;
  shootCd: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  pierce: number;
  ricochetLeft: number;
  hitIds: Set<number>;
  color: string;
  life: number;
  isEnemy?: boolean;
  isFire?: boolean;
  isFrost?: boolean;
  isDisc?: boolean;
}

interface Orb {
  x: number;
  y: number;
  type: 'xp' | 'red';
  value: number;
  r: number;
}

interface AcidPool {
  x: number;
  y: number;
  r: number;
  life: number;
  dps: number;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  width: number;
}

interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

interface EngineState {
  player: {
    x: number;
    y: number;
    r: number;
    hp: number;
    maxHp: number;
    xp: number;
    xpNext: number;
    level: number;
    speed: number;
    damageMult: number;
    fireRateMult: number;
    multishot: number;
    pierce: number;
    critChance: number;
    magnetRadius: number;
    regen: number;
    armor: number;
    invulnTimer: number;
    aimAngle: number;
  };
  statLvls: Record<StatUpgradeId, number>;
  redPowers: Record<RedPowerId, number>;
  wave: number;
  waveTimer: number;
  score: number;
  kills: number;
  elapsedSec: number;
  spawnTimer: number;
  fireCd: number;
  thorCd: number;
  frostNovaCd: number;
  ballCd: number;
  droneCd: number;
  acidCd: number;
  discCd: number;
  shockCd: number;
  vampAuraCd: number;
  nextEnemyId: number;
  bossSpawnedForWave: number;
  elitesSpawnedForWave: number;
  enemies: Enemy[];
  projectiles: Projectile[];
  orbs: Orb[];
  pools: AcidPool[];
  bolts: LightningBolt[];
  rings: ShockRing[];
  texts: FloatText[];
  particles: Particle[];
}

function createInitialEngine(): EngineState {
  return {
    player: {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      r: 14,
      hp: 100,
      maxHp: 100,
      xp: 0,
      xpNext: 45,
      level: 1,
      speed: 215,
      damageMult: 1,
      fireRateMult: 1,
      multishot: 1,
      pierce: 0,
      critChance: 0.06,
      magnetRadius: 100,
      regen: 0,
      armor: 0,
      invulnTimer: 0,
      aimAngle: 0,
    },
    statLvls: {
      power: 0,
      firerate: 0,
      speed: 0,
      health: 0,
      multishot: 0,
      pierce: 0,
      crit: 0,
      magnet: 0,
      regen: 0,
      armor: 0,
    },
    redPowers: {
      fire: 0,
      frost: 0,
      thor: 0,
      ball_lightning: 0,
      vampirism: 0,
      drones: 0,
      blades: 0,
      acid_flask: 0,
      ricochet: 0,
      shockwave: 0,
    },
    wave: 1,
    waveTimer: WAVE_DURATION_SEC,
    score: 0,
    kills: 0,
    elapsedSec: 0,
    spawnTimer: 0.6,
    fireCd: 0,
    thorCd: 1.5,
    frostNovaCd: 3.5,
    ballCd: 1.4,
    droneCd: 0.5,
    acidCd: 2.2,
    discCd: 1.8,
    shockCd: 4.5,
    vampAuraCd: 0.6,
    nextEnemyId: 1,
    bossSpawnedForWave: 0,
    elitesSpawnedForWave: 0,
    enemies: [],
    projectiles: [],
    orbs: [],
    pools: [],
    bolts: [],
    rings: [],
    texts: [],
    particles: [],
  };
}

interface HudSnapshot {
  hp: number;
  maxHp: number;
  xp: number;
  xpNext: number;
  level: number;
  wave: number;
  waveTimer: number;
  score: number;
  kills: number;
  redPowers: Record<RedPowerId, number>;
  statLvls: Record<StatUpgradeId, number>;
  bossHp: { hp: number; maxHp: number } | null;
}

export function MutantSurvivalGame({ onScoreSubmitted }: MutantSurvivalGameProps) {
  const { profile } = usePlayerAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineState>(createInitialEngine());

  const [gamePhase, setGamePhase] = useState<'ready' | 'playing' | 'paused' | 'levelup' | 'red_orb' | 'gameover'>('ready');
  const [autoAim, setAutoAim] = useState(true);
  const autoAimRef = useRef(true);
  autoAimRef.current = autoAim;

  const [statChoices, setStatChoices] = useState<StatUpgradeDef[]>([]);
  const [redChoices, setRedChoices] = useState<RedPowerDef[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const s = engineRef.current;
    return {
      hp: s.player.hp,
      maxHp: s.player.maxHp,
      xp: s.player.xp,
      xpNext: s.player.xpNext,
      level: s.player.level,
      wave: s.wave,
      waveTimer: s.waveTimer,
      score: s.score,
      kills: s.kills,
      redPowers: { ...s.redPowers },
      statLvls: { ...s.statLvls },
      bossHp: null,
    };
  });
  const [myBest, setMyBest] = useState<MutantLeaderboardEntry | null>(() =>
    profile ? getMyLocalMutantBest(profile.id) : null
  );
  const [savingScore, setSavingScore] = useState(false);

  // Input refs
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef<{ x: number; y: number }>({ x: VIEW_W / 2, y: VIEW_H / 2 });
  const touchStickRef = useRef<{
    active: boolean;
    id: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
  }>({ active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 });

  const gamePhaseRef = useRef(gamePhase);
  gamePhaseRef.current = gamePhase;

  const syncHud = useCallback(() => {
    const s = engineRef.current;
    const boss = s.enemies.find((e) => e.kind === 'boss');
    setHud({
      hp: Math.ceil(s.player.hp),
      maxHp: Math.ceil(s.player.maxHp),
      xp: Math.floor(s.player.xp),
      xpNext: s.player.xpNext,
      level: s.player.level,
      wave: s.wave,
      waveTimer: Math.ceil(s.waveTimer),
      score: Math.floor(s.score),
      kills: s.kills,
      redPowers: { ...s.redPowers },
      statLvls: { ...s.statLvls },
      bossHp: boss ? { hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp } : null,
    });
  }, []);

  const openStatModal = useCallback(() => {
    const s = engineRef.current;
    const available = STAT_UPGRADES.filter((u) => {
      if (!u.maxLvl) return true;
      return (s.statLvls[u.id] ?? 0) < u.maxLvl;
    }).sort(() => Math.random() - 0.5);
    setStatChoices(available.slice(0, 3));
    setGamePhase('levelup');
    tapeSynth.playTabSwitch();
  }, []);

  const openRedModal = useCallback(() => {
    const s = engineRef.current;
    const available = RED_POWERS.filter((p) => (s.redPowers[p.id] ?? 0) < 5).sort(
      () => Math.random() - 0.5
    );
    if (available.length === 0) {
      // Все 10 супер-способностей уже 5 ур. -> бонус хил + очки
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + 45);
      s.score += 500;
      s.texts.push({
        x: s.player.x,
        y: s.player.y - 24,
        vy: -25,
        text: '+500 ОЧКОВ (МАКС. БИЛД)',
        color: '#f87171',
        life: 1.2,
      });
      return;
    }
    setRedChoices(available.slice(0, 3));
    setGamePhase('red_orb');
    tapeSynth.playAlertBeep();
  }, []);

  const handleFinishGame = useCallback(async () => {
    const s = engineRef.current;
    setGamePhase('gameover');
    tapeSynth.playCriticalAlarm();
    if (!profile) return;
    setSavingScore(true);
    try {
      const res = await submitMutantGameScore({
        userId: profile.id,
        username: profile.username,
        role: profile.role,
        score: Math.floor(s.score),
        wave: s.wave,
        kills: s.kills,
        level: s.player.level,
      });
      setMyBest(res.entry);
      onScoreSubmitted?.(res.entry);
    } finally {
      setSavingScore(false);
    }
  }, [profile, onScoreSubmitted]);

  const startNewRun = () => {
    engineRef.current = createInitialEngine();
    setStatChoices([]);
    setRedChoices([]);
    syncHud();
    tapeSynth.playTabSwitch();
    setGamePhase('playing');
  };

  const applyStatChoice = (id: StatUpgradeId) => {
    const s = engineRef.current;
    s.statLvls[id] = (s.statLvls[id] ?? 0) + 1;
    switch (id) {
      case 'power':
        s.player.damageMult += 0.24;
        break;
      case 'firerate':
        s.player.fireRateMult += 0.2;
        break;
      case 'speed':
        s.player.speed *= 1.13;
        break;
      case 'health':
        s.player.maxHp += 35;
        s.player.hp = Math.min(s.player.maxHp, s.player.hp + 40);
        break;
      case 'multishot':
        s.player.multishot += 1;
        break;
      case 'pierce':
        s.player.pierce += 1;
        break;
      case 'crit':
        s.player.critChance = Math.min(0.85, s.player.critChance + 0.12);
        break;
      case 'magnet':
        s.player.magnetRadius = Math.round(s.player.magnetRadius * 1.45);
        break;
      case 'regen':
        s.player.regen += 1.8;
        break;
      case 'armor':
        s.player.armor = Math.min(0.6, s.player.armor + 0.12);
        break;
    }
    tapeSynth.playClick(860);
    // Проверяем вдруг ещё хватает опыта на следующий уровень
    if (s.player.xp >= s.player.xpNext) {
      s.player.xp -= s.player.xpNext;
      s.player.level += 1;
      s.player.xpNext = Math.round(s.player.xpNext * 1.42 + 25);
      openStatModal();
      return;
    }
    syncHud();
    setGamePhase('playing');
  };

  const applyRedChoice = (id: RedPowerId) => {
    const s = engineRef.current;
    s.redPowers[id] = Math.min(5, (s.redPowers[id] ?? 0) + 1);
    tapeSynth.playClick(960);
    syncHud();
    setGamePhase('playing');
  };

  // Keyboard bindings
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          code
        )
      ) {
        if (gamePhaseRef.current === 'playing') {
          e.preventDefault();
        }
        keysRef.current.add(code);
      }
      if (code === 'Escape' && (gamePhaseRef.current === 'playing' || gamePhaseRef.current === 'paused')) {
        setGamePhase((p) => (p === 'playing' ? 'paused' : 'playing'));
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 110
    ) => {
      const s = engineRef.current;
      for (let i = 0; i < count; i += 1) {
        if (s.particles.length > 260) break;
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.7) * speed;
        s.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 2.5,
          color,
          life: 0.25 + Math.random() * 0.3,
        });
      }
    };

    const damageEnemy = (e: Enemy, rawDmg: number, isCrit = false, labelColor?: string) => {
      const s = engineRef.current;
      e.hp -= rawDmg;
      e.hitFlash = 0.08;

      if (s.texts.length < 40) {
        s.texts.push({
          x: e.x + (Math.random() - 0.5) * 12,
          y: e.y - e.r - 4,
          vy: -32,
          text: `${Math.round(rawDmg)}${isCrit ? '!' : ''}`,
          color: labelColor ?? (isCrit ? '#facc15' : '#e2e8f0'),
          life: 0.45,
        });
      }

      if (e.hp <= 0) {
        s.kills += 1;
        const pts =
          e.kind === 'boss'
            ? 850
            : e.kind === 'elite'
              ? 180
              : e.kind === 'brute'
                ? 75
                : e.kind === 'acid'
                  ? 55
                  : 30;
        s.score += pts * (1 + Math.floor(s.wave / 4) * 0.25);

        // Вампиризм: отхил за убийство
        const vampLvl = s.redPowers.vampirism;
        if (vampLvl > 0) {
          const heal = 1.5 + vampLvl * 1.4;
          s.player.hp = Math.min(s.player.maxHp, s.player.hp + heal);
        }

        // Выпадение жёлтых сфер опыта
        // Выпадение жёлтых сфер опыта (замедленный, ценный прогресс)
        const xpVal =
          e.kind === 'boss'
            ? 45
            : e.kind === 'elite'
              ? 18
              : e.kind === 'brute'
                ? 9 + Math.floor(s.wave * 0.5)
                : e.kind === 'acid'
                  ? 5 + Math.floor(s.wave * 0.4)
                  : 3 + Math.floor(s.wave * 0.3);
        s.orbs.push({ x: e.x, y: e.y, type: 'xp', value: xpVal, r: e.kind === 'brute' ? 6.5 : 5 });

        // Выпадение красных шариков — редкое и ценное (с элитных зомби и боссов)
        if (e.kind === 'boss') {
          s.orbs.push({ x: e.x - 16, y: e.y, type: 'red', value: 1, r: 9 });
          s.orbs.push({ x: e.x + 16, y: e.y, type: 'red', value: 1, r: 9 });
        } else if (e.kind === 'elite' || Math.random() < 0.006) {
          s.orbs.push({ x: e.x + 8, y: e.y + 4, type: 'red', value: 1, r: 8.5 });
        }

        spawnParticles(
          e.x,
          e.y,
          e.kind === 'elite' || e.kind === 'boss' ? '#ef4444' : '#4ade80',
          e.kind === 'boss' ? 28 : 8,
          e.kind === 'boss' ? 190 : 110
        );
      }
    };

    const spawnMutant = (kind: MutantKind) => {
      const s = engineRef.current;
      // Спавн по периметру видимого окна вокруг игрока (внутри границ арены)
      const angle = Math.random() * Math.PI * 2;
      const dist = 390 + Math.random() * 140;
      const sx = Math.max(30, Math.min(WORLD_W - 30, s.player.x + Math.cos(angle) * dist));
      const sy = Math.max(30, Math.min(WORLD_H - 30, s.player.y + Math.sin(angle) * dist));

      const waveScale = 1 + (s.wave - 1) * 0.25;
      const speedScale = 1 + Math.min(1.1, (s.wave - 1) * 0.048);

      let r = 13;
      let hp = 24 * waveScale;
      let speed = 72 * speedScale;
      let damage = 5 + s.wave * 1.05;

      if (kind === 'runner') {
        r = 11.5;
        hp = 17 * waveScale;
        speed = 114 * speedScale;
        damage = 6 + s.wave * 1.15;
      } else if (kind === 'brute') {
        r = 21;
        hp = 85 * waveScale;
        speed = 50 * speedScale;
        damage = 11 + s.wave * 1.6;
      } else if (kind === 'acid') {
        r = 14;
        hp = 32 * waveScale;
        speed = 66 * speedScale;
        damage = 8 + s.wave * 1.3;
      } else if (kind === 'elite') {
        r = 19;
        hp = 130 * waveScale;
        speed = 86 * speedScale;
        damage = 12 + s.wave * 1.7;
      } else if (kind === 'boss') {
        r = 34;
        hp = 620 * waveScale;
        speed = 62 * speedScale;
        damage = 22 + s.wave * 2.4;
      }

      s.enemies.push({
        id: s.nextEnemyId++,
        x: sx,
        y: sy,
        r,
        hp,
        maxHp: hp,
        speed,
        damage,
        kind,
        burnTimer: 0,
        burnDps: 0,
        slowTimer: 0,
        hitFlash: 0,
        shootCd: 2.4,
      });
    };

    const stepSimulation = (dt: number) => {
      const s = engineRef.current;
      const p = s.player;
      s.elapsedSec += dt;

      // Стартовая волна сразу чтобы не бегать по пустой карте
      if (s.elapsedSec < 0.1 && s.enemies.length === 0) {
        for (let k = 0; k < 12; k += 1) {
          spawnMutant(k % 4 === 0 ? 'runner' : 'walker');
        }
      }

      // Wave progression
      s.waveTimer -= dt;
      if (s.waveTimer <= 0) {
        s.wave += 1;
        s.waveTimer = WAVE_DURATION_SEC;
        s.elitesSpawnedForWave = 0;
        s.texts.push({
          x: p.x,
          y: p.y - 34,
          vy: -18,
          text: `ВОЛНА ${s.wave}!`,
          color: '#34d399',
          life: 1.4,
        });
        tapeSynth.playTabSwitch();
      }

      // Boss every 5 waves + Rare Red Elites (1 на волнах 2-4, до 3 на высоких)
      if (s.wave % 5 === 0 && s.bossSpawnedForWave < s.wave) {
        s.bossSpawnedForWave = s.wave;
        spawnMutant('boss');
      }
      const targetElites = s.wave >= 2 ? Math.min(3, 1 + Math.floor((s.wave - 2) / 3)) : 0;
      if (s.elitesSpawnedForWave < targetElites && Math.random() < dt * 0.1) {
        s.elitesSpawnedForWave += 1;
        spawnMutant('elite');
      }

      // Плотная орда мутантов (в ~2.5 раза больше и быстрее спавн!)
      s.spawnTimer -= dt;
      const maxEnemiesOnMap = Math.min(340, 48 + s.wave * 24);
      if (s.spawnTimer <= 0 && s.enemies.length < maxEnemiesOnMap) {
        const batch = Math.min(10, 3 + Math.floor(s.wave * 0.9));
        for (let i = 0; i < batch; i += 1) {
          const roll = Math.random();
          let kind: MutantKind = 'walker';
          if (s.wave >= 4 && roll < 0.16) kind = 'acid';
          else if (s.wave >= 3 && roll < 0.34) kind = 'brute';
          else if (s.wave >= 2 && roll < 0.58) kind = 'runner';
          spawnMutant(kind);
        }
        s.spawnTimer = Math.max(0.12, 0.52 - s.wave * 0.042);
      }

      // Player Movement (Keyboard + Touch Stick)
      let vx = 0;
      let vy = 0;
      const keys = keysRef.current;
      if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;

      if (touchStickRef.current.active) {
        vx += touchStickRef.current.dx;
        vy += touchStickRef.current.dy;
      }

      const vLen = Math.hypot(vx, vy);
      if (vLen > 0.01) {
        vx /= Math.max(1, vLen);
        vy /= Math.max(1, vLen);
        p.x = Math.max(p.r + 12, Math.min(WORLD_W - p.r - 12, p.x + vx * p.speed * dt));
        p.y = Math.max(p.r + 12, Math.min(WORLD_H - p.r - 12, p.y + vy * p.speed * dt));
      }

      if (p.regen > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
      }
      if (p.invulnTimer > 0) p.invulnTimer -= dt;

      // Determine Aim Angle
      let nearestEnemy: Enemy | null = null;
      let nearestDist = Infinity;
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = e;
        }
      }

      const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
      const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));

      if (autoAimRef.current && nearestEnemy) {
        p.aimAngle = Math.atan2(nearestEnemy.y - p.y, nearestEnemy.x - p.x);
      } else {
        const worldMouseX = camX + mouseRef.current.x;
        const worldMouseY = camY + mouseRef.current.y;
        p.aimAngle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
      }

      // Main Weapon Auto-Fire
      s.fireCd -= dt;
      if (s.fireCd <= 0 && s.enemies.length > 0) {
        s.fireCd = 0.42 / p.fireRateMult;
        const count = p.multishot;
        const spread = 0.16;
        const fireLvl = s.redPowers.fire;
        const frostLvl = s.redPowers.frost;

        for (let i = 0; i < count; i += 1) {
          const offsetAngle = (i - (count - 1) / 2) * spread;
          const ang = p.aimAngle + offsetAngle;
          const isCrit = Math.random() < p.critChance;
          const dmg = 22 * p.damageMult * (isCrit ? 2.2 : 1);
          s.projectiles.push({
            x: p.x + Math.cos(ang) * 14,
            y: p.y + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
            r: fireLvl > 0 ? 5.5 : 4.5,
            damage: dmg,
            pierce: p.pierce,
            ricochetLeft: 0,
            hitIds: new Set<number>(),
            color: fireLvl > 0 ? '#fb923c' : frostLvl > 0 ? '#38bdf8' : isCrit ? '#facc15' : '#34d399',
            life: 1.4,
            isFire: fireLvl > 0,
            isFrost: frostLvl > 0,
          });
        }
        tapeSynth.playClick(680);
      }

      // === RED POWER 3: МОЛОТ ТОРА ===
      const thorLvl = s.redPowers.thor;
      if (thorLvl > 0) {
        s.thorCd -= dt;
        if (s.thorCd <= 0 && s.enemies.length > 0) {
          s.thorCd = Math.max(1.2, 3.4 - thorLvl * 0.42);
          const target = s.enemies[Math.floor(Math.random() * Math.min(8, s.enemies.length))];
          const strikeR = 72 + thorLvl * 18;
          const dmg = (55 + thorLvl * 32) * p.damageMult;
          s.bolts.push({
            points: [
              { x: target.x + (Math.random() - 0.5) * 40, y: target.y - 240 },
              { x: target.x + (Math.random() - 0.5) * 26, y: target.y - 120 },
              { x: target.x, y: target.y },
            ],
            color: '#facc15',
            life: 0.35,
            width: 4.5,
          });
          s.rings.push({
            x: target.x,
            y: target.y,
            r: 10,
            maxR: strikeR,
            color: '#facc15',
            life: 0.38,
            maxLife: 0.38,
          });
          for (const e of s.enemies) {
            if (Math.hypot(e.x - target.x, e.y - target.y) <= strikeR + e.r) {
              damageEnemy(e, dmg, true, '#facc15');
            }
          }
          spawnParticles(target.x, target.y, '#facc15', 14, 160);
        }
      }

      // === RED POWER 2: КРИО-ЗАМОРОЗКА (Ледяная нова) ===
      const frostLvl = s.redPowers.frost;
      if (frostLvl > 0) {
        s.frostNovaCd -= dt;
        if (s.frostNovaCd <= 0) {
          s.frostNovaCd = Math.max(2.2, 4.8 - frostLvl * 0.45);
          const novaR = 125 + frostLvl * 26;
          s.rings.push({
            x: p.x,
            y: p.y,
            r: 16,
            maxR: novaR,
            color: '#38bdf8',
            life: 0.45,
            maxLife: 0.45,
          });
          for (const e of s.enemies) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= novaR) {
              e.slowTimer = Math.max(e.slowTimer, 2.2 + frostLvl * 0.6);
              damageEnemy(e, (14 + frostLvl * 8) * p.damageMult, false, '#38bdf8');
            }
          }
        }
      }

      // === RED POWER 4: ШАРОВАЯ МОЛНИЯ ===
      const ballLvl = s.redPowers.ball_lightning;
      if (ballLvl > 0) {
        s.ballCd -= dt;
        if (s.ballCd <= 0 && s.enemies.length > 0) {
          s.ballCd = Math.max(0.65, 1.55 - ballLvl * 0.16);
          const orbsCount = Math.min(3, 1 + Math.floor(ballLvl / 2));
          for (let b = 0; b < orbsCount; b += 1) {
            const ang = s.elapsedSec * 2.2 + (b * Math.PI * 2) / orbsCount;
            const bx = p.x + Math.cos(ang) * 78;
            const by = p.y + Math.sin(ang) * 78;
            const nearby = s.enemies
              .filter((e) => Math.hypot(e.x - bx, e.y - by) <= 190)
              .slice(0, 2 + ballLvl);
            for (const target of nearby) {
              s.bolts.push({
                points: [
                  { x: bx, y: by },
                  {
                    x: (bx + target.x) / 2 + (Math.random() - 0.5) * 18,
                    y: (by + target.y) / 2 + (Math.random() - 0.5) * 18,
                  },
                  { x: target.x, y: target.y },
                ],
                color: '#c084fc',
                life: 0.22,
                width: 2.5,
              });
              damageEnemy(target, (18 + ballLvl * 9) * p.damageMult, false, '#c084fc');
            }
          }
        }
      }

      // === RED POWER 6: БОЕВЫЕ ДРОНЫ S.T.A.G. ===
      const dronesLvl = s.redPowers.drones;
      if (dronesLvl > 0) {
        s.droneCd -= dt;
        if (s.droneCd <= 0 && s.enemies.length > 0) {
          s.droneCd = Math.max(0.28, 0.72 - dronesLvl * 0.08);
          const count = Math.min(4, dronesLvl);
          for (let d = 0; d < count; d += 1) {
            const ang = s.elapsedSec * 1.9 + (d * Math.PI * 2) / count;
            const dx = p.x + Math.cos(ang) * 48;
            const dy = p.y + Math.sin(ang) * 48;
            let best: Enemy | null = null;
            let bestDist = 340;
            for (const e of s.enemies) {
              const dist = Math.hypot(e.x - dx, e.y - dy);
              if (dist < bestDist) {
                bestDist = dist;
                best = e;
              }
            }
            if (best) {
              const shootAng = Math.atan2(best.y - dy, best.x - dx);
              s.projectiles.push({
                x: dx,
                y: dy,
                vx: Math.cos(shootAng) * 560,
                vy: Math.sin(shootAng) * 560,
                r: 3.5,
                damage: (14 + dronesLvl * 5) * p.damageMult,
                pierce: 0,
                ricochetLeft: 0,
                hitIds: new Set<number>(),
                color: '#22d3ee',
                life: 0.8,
              });
            }
          }
        }
      }

      // === RED POWER 7: ОРБИТАЛЬНЫЕ КЛИНКИ ===
      const bladesLvl = s.redPowers.blades;
      if (bladesLvl > 0) {
        const bladeCount = 1 + bladesLvl;
        const orbitR = 64;
        for (let i = 0; i < bladeCount; i += 1) {
          const ang = s.elapsedSec * (3.2 + bladesLvl * 0.4) + (i * Math.PI * 2) / bladeCount;
          const bx = p.x + Math.cos(ang) * orbitR;
          const by = p.y + Math.sin(ang) * orbitR;
          for (const e of s.enemies) {
            if (Math.hypot(e.x - bx, e.y - by) <= 16 + e.r) {
              damageEnemy(e, (32 + bladesLvl * 14) * p.damageMult * dt * 3, false, '#e2e8f0');
            }
          }
        }
      }

      // === RED POWER 8: КИСЛОТНАЯ ГРАНАТА ===
      const acidLvl = s.redPowers.acid_flask;
      if (acidLvl > 0) {
        s.acidCd -= dt;
        if (s.acidCd <= 0 && s.enemies.length > 0) {
          s.acidCd = Math.max(1.5, 3.6 - acidLvl * 0.35);
          const throws = acidLvl >= 4 ? 2 : 1;
          for (let t = 0; t < throws; t += 1) {
            const target = s.enemies[Math.floor(Math.random() * s.enemies.length)];
            s.pools.push({
              x: target.x,
              y: target.y,
              r: 46 + acidLvl * 10,
              life: 4.2,
              dps: (20 + acidLvl * 10) * p.damageMult,
            });
          }
        }
      }

      // === RED POWER 9: ПЛАЗМЕННЫЙ РИКОШЕТ ===
      const ricoLvl = s.redPowers.ricochet;
      if (ricoLvl > 0) {
        s.discCd -= dt;
        if (s.discCd <= 0 && nearestEnemy) {
          s.discCd = Math.max(0.75, 1.9 - ricoLvl * 0.2);
          const ang = Math.atan2(nearestEnemy.y - p.y, nearestEnemy.x - p.x);
          s.projectiles.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(ang) * 440,
            vy: Math.sin(ang) * 440,
            r: 7,
            damage: (26 + ricoLvl * 9) * p.damageMult,
            pierce: 0,
            ricochetLeft: 2 + ricoLvl,
            hitIds: new Set<number>(),
            color: '#34d399',
            life: 2.5,
            isDisc: true,
          });
        }
      }

      // === RED POWER 10: ШОК-ИМПУЛЬС (НОВА) ===
      const shockLvl = s.redPowers.shockwave;
      if (shockLvl > 0) {
        s.shockCd -= dt;
        if (s.shockCd <= 0) {
          s.shockCd = Math.max(2.2, 5.0 - shockLvl * 0.5);
          const maxR = 135 + shockLvl * 26;
          s.rings.push({
            x: p.x,
            y: p.y,
            r: 14,
            maxR,
            color: '#fb7185',
            life: 0.42,
            maxLife: 0.42,
          });
          for (const e of s.enemies) {
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d <= maxR && d > 0) {
              const push = 48 + shockLvl * 14;
              e.x += ((e.x - p.x) / d) * push;
              e.y += ((e.y - p.y) / d) * push;
              damageEnemy(e, (22 + shockLvl * 11) * p.damageMult, false, '#fb7185');
            }
          }
        }
      }

      // === RED POWER 5 (Ур 2+): ВАМПИРСКАЯ АУРА ===
      const vampLvl = s.redPowers.vampirism;
      if (vampLvl >= 2) {
        s.vampAuraCd -= dt;
        if (s.vampAuraCd <= 0) {
          s.vampAuraCd = 0.5;
          const auraR = 78 + vampLvl * 12;
          for (const e of s.enemies) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= auraR) {
              damageEnemy(e, (8 + vampLvl * 4) * p.damageMult, false, '#ef4444');
              p.hp = Math.min(p.maxHp, p.hp + 0.6);
            }
          }
        }
      }

      // Update Acid Pools
      for (let i = s.pools.length - 1; i >= 0; i -= 1) {
        const pool = s.pools[i];
        pool.life -= dt;
        if (pool.life <= 0) {
          s.pools.splice(i, 1);
          continue;
        }
        for (const e of s.enemies) {
          if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.r + e.r) {
            e.hp -= pool.dps * dt;
            if (e.hp <= 0) damageEnemy(e, 1);
          }
        }
      }

      // Update Projectiles
      for (let i = s.projectiles.length - 1; i >= 0; i -= 1) {
        const proj = s.projectiles[i];
        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;
        proj.life -= dt;

        if (
          proj.life <= 0 ||
          proj.x < 0 ||
          proj.x > WORLD_W ||
          proj.y < 0 ||
          proj.y > WORLD_H
        ) {
          s.projectiles.splice(i, 1);
          continue;
        }

        if (proj.isEnemy) {
          if (Math.hypot(proj.x - p.x, proj.y - p.y) <= proj.r + p.r) {
            if (p.invulnTimer <= 0) {
              p.hp -= proj.damage * (1 - p.armor);
              p.invulnTimer = 0.35;
              spawnParticles(p.x, p.y, '#84cc16', 6, 90);
            }
            s.projectiles.splice(i, 1);
          }
          continue;
        }

        let removed = false;
        for (const e of s.enemies) {
          if (e.hp <= 0 || proj.hitIds.has(e.id)) continue;
          if (Math.hypot(proj.x - e.x, proj.y - e.y) <= proj.r + e.r) {
            proj.hitIds.add(e.id);
            damageEnemy(e, proj.damage, proj.color === '#facc15');

            if (proj.isFire) {
              const fLvl = s.redPowers.fire;
              e.burnTimer = 2.8;
              e.burnDps = (10 + fLvl * 8) * p.damageMult;
              if (fLvl >= 2) {
                s.rings.push({
                  x: e.x,
                  y: e.y,
                  r: 8,
                  maxR: 38 + fLvl * 6,
                  color: '#f97316',
                  life: 0.25,
                  maxLife: 0.25,
                });
                for (const other of s.enemies) {
                  if (other.id !== e.id && Math.hypot(other.x - e.x, other.y - e.y) <= 44) {
                    other.burnTimer = Math.max(other.burnTimer, 2.0);
                    other.burnDps = e.burnDps;
                  }
                }
              }
            }

            if (proj.isFrost) {
              e.slowTimer = Math.max(e.slowTimer, 1.8 + s.redPowers.frost * 0.4);
            }

            if (proj.ricochetLeft > 0) {
              proj.ricochetLeft -= 1;
              const nextTarget = s.enemies.find(
                (cand) =>
                  cand.hp > 0 &&
                  !proj.hitIds.has(cand.id) &&
                  Math.hypot(cand.x - proj.x, cand.y - proj.y) <= 260
              );
              if (nextTarget) {
                const ang = Math.atan2(nextTarget.y - proj.y, nextTarget.x - proj.x);
                const spd = Math.hypot(proj.vx, proj.vy);
                proj.vx = Math.cos(ang) * spd;
                proj.vy = Math.sin(ang) * spd;
              } else {
                s.projectiles.splice(i, 1);
                removed = true;
              }
            } else if (proj.pierce > 0) {
              proj.pierce -= 1;
            } else {
              s.projectiles.splice(i, 1);
              removed = true;
            }
            if (removed) break;
          }
        }
      }

      // Update Enemies
      for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
        const e = s.enemies[i];
        if (e.hp <= 0) {
          s.enemies.splice(i, 1);
          continue;
        }
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.slowTimer > 0) e.slowTimer -= dt;
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e.hp -= e.burnDps * dt;
          if (e.hp <= 0) {
            damageEnemy(e, 1);
            s.enemies.splice(i, 1);
            continue;
          }
        }

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const slowFactor = e.slowTimer > 0 ? 0.45 : 1;
        e.x += (dx / dist) * e.speed * slowFactor * dt;
        e.y += (dy / dist) * e.speed * slowFactor * dt;

        // Acid spitter ranged attack
        if (e.kind === 'acid' && dist < 340) {
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            e.shootCd = 2.6;
            s.projectiles.push({
              x: e.x,
              y: e.y,
              vx: (dx / dist) * 210,
              vy: (dy / dist) * 210,
              r: 5,
              damage: e.damage * 0.85,
              pierce: 0,
              ricochetLeft: 0,
              hitIds: new Set(),
              color: '#84cc16',
              life: 2.0,
              isEnemy: true,
            });
          }
        }

        // Player collision
        if (dist <= e.r + p.r - 2 && p.invulnTimer <= 0) {
          p.hp -= e.damage * (1 - p.armor);
          p.invulnTimer = 0.42;
          spawnParticles(p.x, p.y, '#ef4444', 8, 120);
          tapeSynth.playClick(200);
        }
      }

      // Update Orbs (Magnet + Pickup)
      for (let i = s.orbs.length - 1; i >= 0; i -= 1) {
        const orb = s.orbs[i];
        const dx = p.x - orb.x;
        const dy = p.y - orb.y;
        const d = Math.hypot(dx, dy);

        const pullR = orb.type === 'red' ? p.magnetRadius * 1.25 : p.magnetRadius;
        if (d < pullR && d > 1) {
          const pullSpeed = 320 + (1 - d / pullR) * 180;
          orb.x += (dx / d) * pullSpeed * dt;
          orb.y += (dy / d) * pullSpeed * dt;
        }

        if (d <= p.r + orb.r + 4) {
          s.orbs.splice(i, 1);
          if (orb.type === 'red') {
            openRedModal();
            return;
          }
          p.xp += orb.value;
          s.score += orb.value * 2;
          tapeSynth.playClick(1040);
          if (p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.level += 1;
            p.xpNext = Math.round(p.xpNext * 1.42 + 25);
            openStatModal();
            return;
          }
        }
      }

      // Visual FX timers
      for (let i = s.bolts.length - 1; i >= 0; i -= 1) {
        s.bolts[i].life -= dt;
        if (s.bolts[i].life <= 0) s.bolts.splice(i, 1);
      }
      for (let i = s.rings.length - 1; i >= 0; i -= 1) {
        const ring = s.rings[i];
        ring.life -= dt;
        ring.r = ring.maxR * (1 - ring.life / ring.maxLife);
        if (ring.life <= 0) s.rings.splice(i, 1);
      }
      for (let i = s.texts.length - 1; i >= 0; i -= 1) {
        const txt = s.texts[i];
        txt.y += txt.vy * dt;
        txt.life -= dt;
        if (txt.life <= 0) s.texts.splice(i, 1);
      }
      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }

      if (p.hp <= 0) {
        p.hp = 0;
        syncHud();
        void handleFinishGame();
      }
    };

    const drawScene = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = engineRef.current;
      const p = s.player;
      const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
      const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));

      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#05080b';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.save();
      ctx.translate(-camX, -camY);

      // Tactical Grid
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      const startX = Math.floor(camX / 60) * 60;
      const startY = Math.floor(camY / 60) * 60;
      for (let gx = startX; gx <= camX + VIEW_W; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx, camY);
        ctx.lineTo(gx, camY + VIEW_H);
        ctx.stroke();
      }
      for (let gy = startY; gy <= camY + VIEW_H; gy += 60) {
        ctx.beginPath();
        ctx.moveTo(camX, gy);
        ctx.lineTo(camX + VIEW_W, gy);
        ctx.stroke();
      }

      // Arena Border
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

      // Acid Pools
      for (const pool of s.pools) {
        ctx.fillStyle = 'rgba(132, 204, 22, 0.25)';
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Vamp Aura
      if (s.redPowers.vampirism >= 2) {
        const auraR = 78 + s.redPowers.vampirism * 12;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shock Rings
      for (const ring of s.rings) {
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Orbs (Yellow XP crystals & Red Mutagen capsules)
      for (const orb of s.orbs) {
        if (orb.type === 'red') {
          const pulse = 1 + Math.sin(s.elapsedSec * 7) * 0.14;
          ctx.save();
          ctx.translate(orb.x, orb.y);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = '#ef4444';
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#fee2e2';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          // Внутреннее ядро мутагена
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, 0, orb.r * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(orb.x, orb.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#facc15';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 6;
          const sz = orb.r * 1.15;
          ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
          ctx.shadowBlur = 0;
          ctx.restore();
        }
      }

      // Enemies (2D Zombies & Mutants facing player with animated claws & bodies)
      for (const e of s.enemies) {
        const angToPlayer = Math.atan2(p.y - e.y, p.x - e.x);
        const walkWobble = Math.sin(s.elapsedSec * (e.kind === 'runner' ? 14 : 8) + e.id) * 0.14;
        const armReach = Math.sin(s.elapsedSec * (e.kind === 'runner' ? 12 : 6) + e.id) * 2.2;
        const sc = e.r / 13;

        if (e.kind === 'elite' || e.kind === 'boss') {
          ctx.strokeStyle = e.kind === 'boss' ? '#facc15' : '#ef4444';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        let skin = '#4ade80';
        let clothes = '#166534';
        let eyeColor = '#fef08a';

        if (e.kind === 'runner') {
          skin = '#fb923c';
          clothes = '#9a3412';
          eyeColor = '#ef4444';
        } else if (e.kind === 'brute') {
          skin = '#a855f7';
          clothes = '#4c1d95';
          eyeColor = '#f472b6';
        } else if (e.kind === 'acid') {
          skin = '#a3e635';
          clothes = '#3f6212';
          eyeColor = '#ecfccb';
        } else if (e.kind === 'elite') {
          skin = '#ef4444';
          clothes = '#7f1d1d';
          eyeColor = '#ffffff';
        } else if (e.kind === 'boss') {
          skin = '#dc2626';
          clothes = '#450a0a';
          eyeColor = '#facc15';
        }

        if (e.hitFlash > 0) {
          skin = '#ffffff';
          clothes = '#e2e8f0';
        } else if (e.slowTimer > 0) {
          skin = '#38bdf8';
          clothes = '#0369a1';
        }

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(angToPlayer + walkWobble);

        // Вытянутые вперёд руки-когти зомби
        ctx.fillStyle = skin;
        ctx.fillRect(3 * sc, -10.5 * sc + armReach * 0.4, (13 + armReach) * sc, 4 * sc);
        ctx.fillRect(3 * sc, 6.5 * sc - armReach * 0.4, (13 - armReach) * sc, 4 * sc);
        // Когти на руках
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#1e293b';
        ctx.fillRect((15 + armReach) * sc, -10 * sc + armReach * 0.4, 3 * sc, 3 * sc);
        ctx.fillRect((15 - armReach) * sc, 7 * sc - armReach * 0.4, 3 * sc, 3 * sc);

        // Плечи / туловище зомби
        ctx.fillStyle = clothes;
        ctx.beginPath();
        ctx.ellipse(-1 * sc, 0, 7.5 * sc, 11.5 * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        // Спец-детали (пузыри у кислотника, шипы у брута/босса, рога у элитки)
        if (e.kind === 'acid') {
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(-4 * sc, -5 * sc, 3.8 * sc, 0, Math.PI * 2);
          ctx.arc(-5 * sc, 4 * sc, 3.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.kind === 'brute' || e.kind === 'boss') {
          ctx.fillStyle = e.kind === 'boss' ? '#facc15' : '#d8b4fe';
          ctx.beginPath();
          ctx.arc(-2 * sc, -9 * sc, 3 * sc, 0, Math.PI * 2);
          ctx.arc(-2 * sc, 9 * sc, 3 * sc, 0, Math.PI * 2);
          ctx.fill();
        }

        // Голова зомби
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(2.5 * sc, 0, 6.8 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Светящиеся глаза (смотрят на игрока)
        ctx.fillStyle = eyeColor;
        ctx.beginPath();
        ctx.arc(6.5 * sc, -2.4 * sc, 1.5 * sc, 0, Math.PI * 2);
        ctx.arc(6.5 * sc, 2.4 * sc, 1.5 * sc, 0, Math.PI * 2);
        ctx.fill();

        if (e.kind === 'boss') {
          ctx.beginPath();
          ctx.arc(4.8 * sc, -4.3 * sc, 1.2 * sc, 0, Math.PI * 2);
          ctx.arc(4.8 * sc, 4.3 * sc, 1.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        if (e.burnTimer > 0) {
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // HP bar for brute/elite/boss
        if (e.hp < e.maxHp && (e.kind === 'brute' || e.kind === 'elite' || e.kind === 'boss')) {
          const bw = e.r * 2;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 4);
          ctx.fillStyle = e.kind === 'elite' || e.kind === 'boss' ? '#ef4444' : '#34d399';
          ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * (e.hp / e.maxHp), 4);
        }
      }

      // Projectiles
      for (const proj of s.projectiles) {
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drones (Quadcopters S.T.A.G.), Ball Lightnings & Saw Blades
      const dronesLvl = s.redPowers.drones;
      if (dronesLvl > 0) {
        const count = Math.min(4, dronesLvl);
        for (let d = 0; d < count; d += 1) {
          const ang = s.elapsedSec * 1.9 + (d * Math.PI * 2) / count;
          const dx = p.x + Math.cos(ang) * 52;
          const dy = p.y + Math.sin(ang) * 52;
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(s.elapsedSec * 6);
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, -7);
          ctx.lineTo(7, 7);
          ctx.moveTo(7, -7);
          ctx.lineTo(-7, 7);
          ctx.stroke();
          ctx.fillStyle = '#0891b2';
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const ballLvl = s.redPowers.ball_lightning;
      if (ballLvl > 0) {
        const count = Math.min(3, 1 + Math.floor(ballLvl / 2));
        for (let b = 0; b < count; b += 1) {
          const ang = s.elapsedSec * 2.2 + (b * Math.PI * 2) / count;
          const bx = p.x + Math.cos(ang) * 78;
          const by = p.y + Math.sin(ang) * 78;
          ctx.fillStyle = '#c084fc';
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      const bladesLvl = s.redPowers.blades;
      if (bladesLvl > 0) {
        const count = 1 + bladesLvl;
        for (let i = 0; i < count; i += 1) {
          const ang = s.elapsedSec * (3.2 + bladesLvl * 0.4) + (i * Math.PI * 2) / count;
          const bx = p.x + Math.cos(ang) * 64;
          const by = p.y + Math.sin(ang) * 64;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(s.elapsedSec * 14);
          ctx.strokeStyle = '#f8fafc';
          ctx.fillStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let t = 0; t < 8; t += 1) {
            const ta = (t * Math.PI * 2) / 8;
            const rOuter = t % 2 === 0 ? 10 : 6;
            if (t === 0) ctx.moveTo(Math.cos(ta) * rOuter, Math.sin(ta) * rOuter);
            else ctx.lineTo(Math.cos(ta) * rOuter, Math.sin(ta) * rOuter);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Player (2D Human S.T.A.G. Operative with legs, vest, helmet, NVG visor & rifle)
      const isMoving =
        keysRef.current.has('KeyW') ||
        keysRef.current.has('KeyA') ||
        keysRef.current.has('KeyS') ||
        keysRef.current.has('KeyD') ||
        keysRef.current.has('ArrowUp') ||
        keysRef.current.has('ArrowDown') ||
        keysRef.current.has('ArrowLeft') ||
        keysRef.current.has('ArrowRight') ||
        touchStickRef.current.active;
      const legStride = isMoving ? Math.sin(s.elapsedSec * 14) * 5 : 0;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.aimAngle);

      // Шагающие ноги (ботинки)
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5 + legStride, -8.5, 8, 4.5);
      ctx.fillRect(-5 - legStride, 4, 8, 4.5);

      // Тактический рюкзак за спиной
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(-13, -7, 6, 14);

      // Бронежилет и плечи
      ctx.fillStyle = p.invulnTimer > 0 ? '#ef4444' : '#059669';
      ctx.beginPath();
      ctx.ellipse(-1, 0, 8.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Руки, держащие винтовку
      ctx.fillStyle = '#34d399';
      ctx.fillRect(2, -9.5, 10, 4);
      ctx.fillRect(4, 5.5, 11, 4);

      // Штурмовая винтовка S.T.A.G.
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -1.5, 18, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(16, -0.8, 9, 2.4);

      // Голова в шлеме
      ctx.fillStyle = p.invulnTimer > 0 ? '#fca5a5' : '#10b981';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Тактический зелёный визор ПНВ
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(4.5, -4.2, 3.2, 8.4);

      ctx.restore();

      // Lightning Bolts
      for (const bolt of s.bolts) {
        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = bolt.width;
        ctx.globalAlpha = Math.min(1, bolt.life * 4);
        ctx.beginPath();
        bolt.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Particles
      for (const pt of s.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.min(1, pt.life * 2.2);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Floating damage texts
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      for (const txt of s.texts) {
        ctx.fillStyle = txt.color;
        ctx.globalAlpha = Math.min(1, txt.life * 2);
        ctx.fillText(txt.text, txt.x, txt.y);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (gamePhaseRef.current === 'playing') {
        stepSimulation(dt);
        hudTimer += dt;
        if (hudTimer >= 0.12) {
          hudTimer = 0;
          syncHud();
        }
      }

      drawScene();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [handleFinishGame, openRedModal, openStatModal, syncHud]);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (gamePhase !== 'playing' || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    touchStickRef.current = {
      active: true,
      id: t.identifier,
      startX: t.clientX,
      startY: t.clientY,
      dx: 0,
      dy: 0,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!touchStickRef.current.active) return;
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (t.identifier === touchStickRef.current.id) {
        const dx = t.clientX - touchStickRef.current.startX;
        const dy = t.clientY - touchStickRef.current.startY;
        const dist = Math.hypot(dx, dy);
        const maxR = 45;
        if (dist > 4) {
          const clamp = Math.min(1, dist / maxR);
          touchStickRef.current.dx = (dx / dist) * clamp;
          touchStickRef.current.dy = (dy / dist) * clamp;
        } else {
          touchStickRef.current.dx = 0;
          touchStickRef.current.dy = 0;
        }
      }
    }
  };

  const handleTouchEnd = () => {
    touchStickRef.current.active = false;
    touchStickRef.current.id = null;
    touchStickRef.current.dx = 0;
    touchStickRef.current.dy = 0;
  };

  const activeRedList = RED_POWERS.filter((p) => (hud.redPowers[p.id] ?? 0) > 0);
  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNext)) * 100));
  const hpPct = Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100));

  return (
    <div className="space-y-4">
      {/* Top Arena Controls & Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/35 bg-[#0a0f14] p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded border border-emerald-500/30 bg-black/60 px-3 py-1.5 font-mono-tech text-xs">
            <span className="text-slate-400">ВОЛНА:</span>{' '}
            <strong className="text-emerald-300">{hud.wave}</strong>{' '}
            <span className="text-[10px] text-slate-500">({hud.waveTimer}с)</span>
          </div>
          <div className="rounded border border-slate-800 bg-black/60 px-3 py-1.5 font-mono-tech text-xs">
            <span className="text-slate-400">УБИТО:</span>{' '}
            <strong className="text-white">{hud.kills}</strong>
          </div>
          <div className="rounded border border-amber-500/30 bg-black/60 px-3 py-1.5 font-mono-tech text-xs">
            <span className="text-slate-400">СЧЁТ:</span>{' '}
            <strong className="text-amber-300">{hud.score}</strong>
          </div>
          <div className="rounded border border-cyan-500/30 bg-black/60 px-3 py-1.5 font-mono-tech text-xs">
            <span className="text-slate-400">УРОВЕНЬ:</span>{' '}
            <strong className="text-cyan-300">{hud.level}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoAim((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
              autoAim
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-black/60 text-slate-300'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{autoAim ? 'Авто-прицел: ВКЛ' : 'Прицел: Мышь'}</span>
          </button>

          {(gamePhase === 'playing' || gamePhase === 'paused') && (
            <button
              type="button"
              onClick={() => setGamePhase((p) => (p === 'playing' ? 'paused' : 'playing'))}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono-tech text-[11px] text-slate-200 hover:border-amber-400"
            >
              {gamePhase === 'playing' ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Пауза</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Продолжить</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* HP & XP Bars */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1 text-red-300">
              <Heart className="h-3.5 w-3.5 text-red-400" /> Здоровье бойца
            </span>
            <span className="font-bold text-white">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-black">
            <div
              className="h-full bg-red-500 transition-all duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Zap className="h-3.5 w-3.5 text-amber-400" /> Опыт (Уровень {hud.level})
            </span>
            <span className="font-bold text-amber-200">
              {hud.xp} / {hud.xpNext}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-black">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Boss Bar */}
      {hud.bossHp && (
        <div className="rounded border border-red-500/60 bg-red-950/35 px-4 py-2">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-xs font-bold text-red-300 uppercase">
            <span>⚠️ БОСС КАРАНТИННОГО СЕКТОРА (ВОЛНА {hud.wave})</span>
            <span>
              {hud.bossHp.hp} / {hud.bossHp.maxHp}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-black">
            <div
              className="h-full bg-red-500"
              style={{ width: `${Math.round((hud.bossHp.hp / hud.bossHp.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div className="relative overflow-hidden rounded-md border border-slate-700 bg-black shadow-2xl">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onMouseMove={handleCanvasMouseMove}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="block aspect-[900/540] w-full touch-none select-none"
        />

        {/* Ready Overlay */}
        {gamePhase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-5 text-center backdrop-blur-xs">
            <Skull className="h-12 w-12 text-emerald-400" />
            <h3 className="font-display mt-3 text-2xl font-bold tracking-wider text-white uppercase sm:text-3xl">
              Зачистка карантина: Волны мутантов
            </h3>
            <p className="mt-2 max-w-lg font-mono-tech text-xs leading-relaxed text-slate-300">
              Двигайтесь на <strong className="text-emerald-300">WASD / Стрелках</strong> (на
              телефоне — проведите пальцем по экрану). Собирайте{' '}
              <strong className="text-amber-300">жёлтые очки</strong> для повышения уровня и{' '}
              <strong className="text-red-400">красные шарики</strong> с элитных зомби для выбора
              супер-способностей (Огненный выстрел, Заморозка, Молот Тора, Шаровая молния,
              Вампиризм, Дроны S.T.A.G. и др.).
            </p>
            {myBest && (
              <div className="mt-3 rounded border border-amber-500/40 bg-amber-500/10 px-3.5 py-1.5 font-mono-tech text-xs text-amber-200">
                Ваш рекорд: <strong>{myBest.bestScore}</strong> очков · Волна{' '}
                <strong>{myBest.bestWave}</strong> · Убито <strong>{myBest.bestKills}</strong>
              </div>
            )}
            <button
              type="button"
              onClick={startNewRun}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-7 py-3 font-mono-tech text-sm font-bold tracking-wider text-white uppercase shadow-lg hover:bg-emerald-500"
            >
              <Play className="h-4 w-4" />
              <span>Начать бой</span>
            </button>
          </div>
        )}

        {/* Pause Overlay */}
        {gamePhase === 'paused' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-5 text-center backdrop-blur-xs">
            <h3 className="font-display text-2xl font-bold text-white uppercase">Пауза</h3>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setGamePhase('playing')}
                className="cursor-pointer rounded bg-emerald-600 px-5 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="cursor-pointer rounded border border-slate-600 bg-slate-900 px-5 py-2.5 font-mono-tech text-xs text-slate-300 hover:bg-slate-800"
              >
                Начать заново
              </button>
            </div>
          </div>
        )}

        {/* Yellow XP Level Up Choice Modal */}
        {gamePhase === 'levelup' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
            <div className="font-mono-tech text-xs font-bold tracking-widest text-amber-300 uppercase">
              ★ УРОВЕНЬ {hud.level} ДОСТИГНУТ — ВЫБЕРИТЕ УЛУЧШЕНИЕ ХАРАКТЕРИСТИК ★
            </div>
            <div className="mt-4 grid w-full max-w-2xl gap-3 sm:grid-cols-3">
              {statChoices.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyStatChoice(opt.id)}
                  className="flex cursor-pointer flex-col items-start rounded-md border border-amber-500/50 bg-[#0b1218] p-4 text-left transition-all hover:scale-[1.02] hover:border-amber-300 hover:bg-amber-500/10"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-2xl">{opt.icon}</span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] text-amber-300">
                      Ур. {(hud.statLvls[opt.id] ?? 0) + 1}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-white">{opt.name}</div>
                  <div className="mt-1 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Red Mutagen Orb Special Ability Choice Modal */}
        {gamePhase === 'red_orb' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-xs">
            <div className="flex items-center gap-2 font-mono-tech text-xs font-bold tracking-widest text-red-400 uppercase">
              <Sparkles className="h-4 w-4" />
              <span>КРАСНАЯ КАПСУЛА МУТАГЕНА — ВЫБЕРИТЕ БОЕВОЙ МОДУЛЬ!</span>
            </div>
            <div className="mt-4 grid w-full max-w-2xl gap-3 sm:grid-cols-3">
              {redChoices.map((pow) => {
                const curLvl = hud.redPowers[pow.id] ?? 0;
                return (
                  <button
                    key={pow.id}
                    type="button"
                    onClick={() => applyRedChoice(pow.id)}
                    className="flex cursor-pointer flex-col items-start rounded-md border border-red-500/60 bg-[#140a0e] p-4 text-left transition-all hover:scale-[1.02] hover:border-red-300 hover:bg-red-500/15"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-2xl">{pow.icon}</span>
                      <span className="rounded bg-red-500/25 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-red-200">
                        {curLvl === 0 ? 'НОВЫЙ' : `УР. ${curLvl} → ${curLvl + 1}`}
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-bold text-white">{pow.name}</div>
                    <div className="mt-1 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                      {pow.descByLevel(curLvl)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gamePhase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-5 text-center backdrop-blur-xs">
            <Trophy className="h-11 w-11 text-amber-400" />
            <h3 className="font-display mt-2 text-2xl font-bold text-red-400 uppercase">
              Боец пал на волне {hud.wave}
            </h3>
            <div className="mt-3 flex flex-wrap justify-center gap-3 font-mono-tech text-xs">
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1.5 text-amber-300">
                Счёт: <strong>{hud.score}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1.5 text-emerald-300">
                Волна: <strong>{hud.wave}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1.5 text-white">
                Мутантов убито: <strong>{hud.kills}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1.5 text-cyan-300">
                Уровень: <strong>{hud.level}</strong>
              </span>
            </div>
            <p className="mt-2 font-mono-tech text-[11px] text-slate-400">
              {savingScore
                ? 'Сохранение рекорда в таблицу лидеров...'
                : 'Рекорд зафиксирован в общем рейтинге бойцов.'}
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-6 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Играть снова</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Build Strip */}
      <div className="grid gap-3 rounded-md border border-slate-800 bg-[#0a0f14] p-3.5 md:grid-cols-2">
        <div>
          <div className="font-mono-tech mb-2 flex items-center gap-1.5 text-[10px] font-bold text-red-300 uppercase">
            <Flame className="h-3.5 w-3.5" />
            <span>Боевые модули из красных сфер ({activeRedList.length}/10)</span>
          </div>
          {activeRedList.length === 0 ? (
            <div className="font-mono-tech text-[11px] text-slate-500">
              Убивайте элитных красных зомби и подбирайте красные шарики!
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {activeRedList.map((pow) => (
                <span
                  key={pow.id}
                  className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-950/25 px-2 py-1 font-mono-tech text-[11px] text-red-100"
                >
                  <span>{pow.icon}</span>
                  <span>{pow.name}</span>
                  <strong className="text-red-300">Ур.{hud.redPowers[pow.id]}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="font-mono-tech mb-2 flex items-center gap-1.5 text-[10px] font-bold text-amber-300 uppercase">
            <Shield className="h-3.5 w-3.5" />
            <span>Прокачка характеристик (Ур. {hud.level})</span>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono-tech text-[10px] text-slate-300">
            {STAT_UPGRADES.filter((u) => (hud.statLvls[u.id] ?? 0) > 0).map((u) => (
              <span
                key={u.id}
                className="rounded border border-amber-500/35 bg-amber-950/20 px-2 py-0.5 text-amber-200"
              >
                {u.icon} {u.name} +{hud.statLvls[u.id]}
              </span>
            ))}
            {STAT_UPGRADES.every((u) => (hud.statLvls[u.id] ?? 0) === 0) && (
              <span className="text-slate-500">
                Собирайте жёлтые сферы опыта, чтобы качать статы.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
