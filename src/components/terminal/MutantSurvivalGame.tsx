import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Crosshair,
  Flame,
  Heart,
  Maximize2,
  Minimize2,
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
import {
  FusionId,
  getNextXpThreshold,
  getWeaponSynergy,
  LOOTABLE_WEAPONS,
  MAX_RED_SLOTS,
  MUTATION_FUSIONS,
  OPERATIVE_CLASSES,
  OperativeClass,
  OperativeClassDef,
  RED_POWERS,
  RedChoiceItem,
  RedPowerId,
  STAT_UPGRADES,
  StatUpgradeDef,
  StatUpgradeId,
  VIEW_H,
  VIEW_W,
  WAVE_DURATION_SEC,
  WEAPON_EVOLUTION_RECIPES,
  WEAPONS,
  WeaponId,
  WORLD_H,
  WORLD_W,
} from './mutantSurvivalData';

interface MutantSurvivalGameProps {
  onScoreSubmitted?: (best: MutantLeaderboardEntry) => void;
}

type MutantKind =
  | 'walker'
  | 'runner'
  | 'brute'
  | 'acid'
  | 'spine'
  | 'frost'
  | 'smoke'
  | 'elite'
  | 'boss';

type BossVariant = 'hypertroph' | 'symbiont' | 'baibak' | 'chronometer' | 'phantom';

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
  tag?: string;
  bossVariant?: BossVariant;
  burnTimer: number;
  burnDps: number;
  slowTimer: number;
  hitFlash: number;
  shootCd: number;
  dashCd: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  phaseMark?: number;
  barkText?: string;
  barkTimer?: number;
  slipTimer?: number;
  slipVx?: number;
  slipVy?: number;
  smokeTimer?: number;
  isSesInspector?: boolean;
  sesLife?: number;
  isApex?: boolean;
  apexArmor?: number;
}

interface MapProp {
  id: number;
  x: number;
  y: number;
  kind: 'fuel' | 'cryo' | 'tesla';
  r: number;
}

interface Turret {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  shootCd: number;
  aimAngle: number;
}

interface Corpse {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vrot: number;
  color: string;
  skin: string;
  r: number;
  life: number;
  maxLife: number;
  landed: boolean;
}

interface Explosion {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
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
  knockback: number;
  hitIds: Set<number>;
  color: string;
  life: number;
  isEnemy?: boolean;
  isFire?: boolean;
  isFrost?: boolean;
  isColdFlame?: boolean;
  isPoison?: boolean;
  isHomingRocket?: boolean;
  isDisc?: boolean;
  isBaibakShot?: boolean;
  isTankShell?: boolean;
  isBloodsucker?: boolean;
  isThunderStrike?: boolean;
}

interface GravityWell {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
  dps: number;
}

interface MeteorStrike {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  r: number;
  dmg: number;
}

interface Orb {
  x: number;
  y: number;
  type:
    | 'xp'
    | 'red'
    | 'medkit'
    | 'nuke'
    | 'disco'
    | 'megaphone'
    | 'energy'
    | 'banana'
    | 'magnet'
    | 'pizza'
    | 'kis';
  value: number;
  r: number;
}

interface WeaponDrop {
  id: number;
  x: number;
  y: number;
  weaponId: WeaponId;
  life: number;
}

interface AcidPool {
  x: number;
  y: number;
  r: number;
  life: number;
  dps: number;
  isEnemy?: boolean;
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

interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  life: number;
  color?: string;
  w?: number;
  h?: number;
}

interface BloodSplatter {
  x: number;
  y: number;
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
    dodgeChance: number;
    xpMult: number;
    ultCooldownMult: number;
    knockbackMult: number;
    bulletSpeedMult: number;
    executeBonus: number;
    thornsDmg: number;
    adrenalineKillCount: number;
    explosiveChance: number;
    luckBonus: number;
    invulnTimer: number;
    frostTimer: number;
    aimAngle: number;
    weaponId: WeaponId;
    muzzleFlash: number;
    recoil: number;
    dashTimer: number;
    dashVx: number;
    dashVy: number;
  };
  opClass: OperativeClass;
  ultCd: number;
  ultMaxCd: number;
  shiftDashCd: number;
  shiftDashMaxCd: number;
  rerollsLeft: number;
  berserkTimer: number;
  berserkCd: number;
  maxCombo: number;
  killedBy: string | null;
  evacuated: boolean;
  extraStats: {
    fridgeKills: number;
    gooseKills: number;
    tankKills: number;
    propKills: number;
    nukeKills: number;
    turretKills: number;
  };
  turret: Turret | null;
  props: MapProp[];
  propSpawnCd: number;
  sesSpawned: boolean;
  blackFridaySpawned: boolean;
  ghostSpawned15: boolean;
  blackoutWave16: boolean;
  evacSpawned: boolean;
  evolvedAnnounced: string[];
  baibakAlly: {
    active: boolean;
    x: number;
    y: number;
    aimAngle: number;
    life: number;
    maxLife: number;
    attackCd: number;
    pulseCd: number;
    shootCd: number;
    dashCd: number;
    dashTimer: number;
    dashVx: number;
    dashVy: number;
    spawnedWaves: number[];
  };
  baibakWarningWaves: number[];
  nukeSpawnedWaves: number[];
  tankSpawnedWaves: number[];
  pillWaveTriggered: boolean;
  pillScene: {
    active: boolean;
    stage: 'freeze' | 'flee' | 'approach';
    timer: number;
    miniMutant: { x: number; y: number; aimAngle: number } | null;
  } | null;
  emptySearch: {
    active: boolean;
    timer: number;
    shoutIndex: number;
    shoutCd: number;
    returning: boolean;
    returnSpawnCd: number;
    fleeingMini: { x: number; y: number; aimAngle: number; life: number } | null;
  } | null;
  barkCd: number;
  comboCount: number;
  comboTimer: number;
  discoTimer: number;
  energyTimer: number;
  megaMagnetTimer: number;
  playerHurtBarkCd: number;
  courierSpawned: boolean;
  courier: {
    active: boolean;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    exitX: number;
    exitY: number;
    dropped: boolean;
    aimAngle: number;
  } | null;
  fridgeUsed: boolean;
  fallingFridge: {
    active: boolean;
    timer: number;
    targetX: number;
    targetY: number;
    impacted: boolean;
  } | null;
  smokeBreakCd: number;
  gooseCd: number;
  goose: {
    active: boolean;
    x: number;
    y: number;
    aimAngle: number;
    life: number;
    attackCd: number;
  } | null;
  corpses: Corpse[];
  explosions: Explosion[];
  tank: {
    state: 'none' | 'parked' | 'driving';
    x: number;
    y: number;
    bodyAngle: number;
    turretAngle: number;
    hp: number;
    maxHp: number;
    cannonCd: number;
    mgCd: number;
    recoil: number;
    muzzleFlash: number;
    trackTimer: number;
    ramCd: number;
  };
  tankScene: {
    active: boolean;
    timer: number;
    maxTimer: number;
    phraseSaid: boolean;
    detonated: boolean;
    flashAlpha: number;
    tankX: number;
    tankY: number;
    flameCd: number;
    sweepAngle: number;
  } | null;
  nukeScene: {
    active: boolean;
    timer: number;
    maxTimer: number;
    phaseAnnounced: boolean;
    detonated: boolean;
    flashAlpha: number;
  } | null;
  banner: {
    title: string;
    subtitle: string;
    tone: 'baibak' | 'boss' | 'warning';
    life: number;
  } | null;
  statLvls: Record<StatUpgradeId, number>;
  redPowers: Record<RedPowerId, number>;
  fusions: Record<FusionId, number>;
  wave: number;
  waveTimer: number;
  score: number;
  kills: number;
  elapsedSec: number;
  spawnTimer: number;
  weaponSpawnTimer: number;
  fireCd: number;
  thorCd: number;
  frostNovaCd: number;
  ballCd: number;
  droneCd: number;
  droneHealTick: number;
  droneHealAcc: number;
  droneHealFx: number;
  acidCd: number;
  discCd: number;
  shockCd: number;
  vampAuraCd: number;
  needleCd: number;
  gravCd: number;
  meteorCd: number;
  rocketCd: number;
  cloneCd: number;
  spikeCd: number;
  gravWells: GravityWell[];
  meteors: MeteorStrike[];
  shakeTimer: number;
  shakeMag: number;
  nextEnemyId: number;
  nextDropId: number;
  bossSpawnedForWave: number;
  elitesSpawnedForWave: number;
  escalationBannerShown: boolean;
  enemies: Enemy[];
  projectiles: Projectile[];
  orbs: Orb[];
  weaponDrops: WeaponDrop[];
  pools: AcidPool[];
  bolts: LightningBolt[];
  rings: ShockRing[];
  texts: FloatText[];
  particles: Particle[];
  casings: ShellCasing[];
  splatters: BloodSplatter[];
}

function createInitialEngine(opClass: OperativeClass = 'assault'): EngineState {
  const clsDef = OPERATIVE_CLASSES[opClass];
  return {
    player: {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      r: 14,
      hp: opClass === 'assault' ? 135 : 100,
      maxHp: opClass === 'assault' ? 135 : 100,
      xp: 0,
      xpNext: 48,
      level: 1,
      speed: opClass === 'assault' ? 236 : 215,
      damageMult: opClass === 'chemist' ? 1.15 : 1,
      fireRateMult: 1,
      multishot: 1,
      pierce: 0,
      critChance: 0.06,
      magnetRadius: opClass === 'engineer' ? 140 : 95,
      regen: 0,
      armor: opClass === 'assault' ? 0.12 : 0,
      dodgeChance: 0,
      xpMult: 1,
      ultCooldownMult: 1,
      knockbackMult: 1,
      bulletSpeedMult: 1,
      executeBonus: 0,
      thornsDmg: 0,
      adrenalineKillCount: 0,
      explosiveChance: 0,
      luckBonus: 0,
      invulnTimer: 0,
      frostTimer: 0,
      aimAngle: 0,
      weaponId: 'pm',
      muzzleFlash: 0,
      recoil: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
    },
    opClass,
    ultCd: 0,
    ultMaxCd: clsDef.ultCd,
    shiftDashCd: 0,
    shiftDashMaxCd: 3.2,
    rerollsLeft: 3,
    berserkTimer: 0,
    berserkCd: 0,
    maxCombo: 0,
    killedBy: null,
    evacuated: false,
    extraStats: {
      fridgeKills: 0,
      gooseKills: 0,
      tankKills: 0,
      propKills: 0,
      nukeKills: 0,
      turretKills: 0,
    },
    turret: null,
    props: [],
    propSpawnCd: 3.5,
    sesSpawned: false,
    blackFridaySpawned: false,
    ghostSpawned15: false,
    blackoutWave16: false,
    evacSpawned: false,
    evolvedAnnounced: [],
    baibakAlly: {
      active: false,
      x: WORLD_W / 2 + 120,
      y: WORLD_H / 2,
      aimAngle: 0,
      life: 0,
      maxLife: 13.5,
      attackCd: 0,
      pulseCd: 0,
      shootCd: 0,
      dashCd: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      spawnedWaves: [],
    },
    baibakWarningWaves: [],
    nukeSpawnedWaves: [],
    tankSpawnedWaves: [],
    pillWaveTriggered: false,
    pillScene: null,
    emptySearch: null,
    barkCd: 1.8,
    comboCount: 0,
    comboTimer: 0,
    discoTimer: 0,
    energyTimer: 0,
    megaMagnetTimer: 0,
    playerHurtBarkCd: 0,
    courierSpawned: false,
    courier: null,
    fridgeUsed: false,
    fallingFridge: null,
    smokeBreakCd: 28,
    gooseCd: 22,
    goose: null,
    corpses: [],
    explosions: [],
    tank: {
      state: 'none',
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      bodyAngle: 0,
      turretAngle: 0,
      hp: 900,
      maxHp: 900,
      cannonCd: 0,
      mgCd: 0,
      recoil: 0,
      muzzleFlash: 0,
      trackTimer: 0,
      ramCd: 0,
    },
    tankScene: null,
    nukeScene: null,
    banner: null,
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
      evasion: 0,
      xp_boost: 0,
      ult_haste: 0,
      knockback_amp: 0,
      bullet_speed: 0,
      execute: 0,
      thorns: 0,
      lifesteal: 0,
      explosive_rounds: 0,
      luck_drops: 0,
    },
    redPowers: {
      fire: 0,
      frost: 0,
      thor: 0,
      ball_lightning: 0,
      vampirism: 0,
      drones: opClass === 'engineer' ? 1 : 0,
      blades: 0,
      acid_flask: 0,
      ricochet: 0,
      shockwave: 0,
      poison_needles: 0,
      gravity_well: 0,
      meteor: 0,
      turret_pod: 0,
      shadow_clone: 0,
      blood_spikes: 0,
    },
    fusions: {
      cold_flame: 0,
      thunder_storm: 0,
      death_vortex: 0,
      plague_reactor: 0,
      blood_baron: 0,
      swarm_hive: 0,
      cosmic_collapse: 0,
      carpet_bombing: 0,
    },
    wave: 1,
    waveTimer: WAVE_DURATION_SEC,
    score: 0,
    kills: 0,
    elapsedSec: 0,
    spawnTimer: 0.45,
    weaponSpawnTimer: 9,
    fireCd: 0,
    thorCd: 1.6,
    frostNovaCd: 3.8,
    ballCd: 1.5,
    droneCd: 0.55,
    droneHealTick: 0,
    droneHealAcc: 0,
    droneHealFx: 0,
    acidCd: 2.5,
    discCd: 2.0,
    shockCd: 5.5,
    vampAuraCd: 0.7,
    needleCd: 2.0,
    gravCd: 4.5,
    meteorCd: 3.4,
    rocketCd: 2.4,
    cloneCd: 0.4,
    spikeCd: 2.2,
    gravWells: [],
    meteors: [],
    shakeTimer: 0,
    shakeMag: 0,
    nextEnemyId: 1,
    nextDropId: 1,
    bossSpawnedForWave: 0,
    elitesSpawnedForWave: 0,
    escalationBannerShown: false,
    enemies: [],
    projectiles: [],
    orbs: [],
    weaponDrops: [],
    pools: [],
    bolts: [],
    rings: [],
    texts: [],
    particles: [],
    casings: [],
    splatters: [],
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
  weaponId: WeaponId;
  opClass: OperativeClass;
  ultCd: number;
  ultMaxCd: number;
  shiftDashCd: number;
  rerollsLeft: number;
  berserkActive: boolean;
  blackoutActive: boolean;
  evolvedWeaponName: string | null;
  maxCombo: number;
  killedBy: string | null;
  evacuated: boolean;
  extraStats: EngineState['extraStats'];
  redPowers: Record<RedPowerId, number>;
  fusions: Record<FusionId, number>;
  statLvls: Record<StatUpgradeId, number>;
  bossHp: { name: string; hp: number; maxHp: number; isBaibak?: boolean } | null;
  baibakAlly: { active: boolean; timeLeft: number } | null;
  tankHud: { state: 'parked' | 'driving'; hp: number; maxHp: number } | null;
  banner: { title: string; subtitle: string; tone: 'baibak' | 'boss' | 'warning' } | null;
}

export function MutantSurvivalGame({ onScoreSubmitted }: MutantSurvivalGameProps) {
  const { profile } = usePlayerAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedClass, setSelectedClass] = useState<OperativeClass>('assault');
  const engineRef = useRef<EngineState>(createInitialEngine('assault'));

  const [gamePhase, setGamePhase] = useState<
    | 'ready'
    | 'playing'
    | 'paused'
    | 'levelup'
    | 'red_orb'
    | 'pill_choice'
    | 'evac_choice'
    | 'gameover'
  >('ready');
  const [autoAim, setAutoAim] = useState(true);
  const autoAimRef = useRef(true);
  autoAimRef.current = autoAim;

  const [lowFxMode, setLowFxMode] = useState(false);
  const lowFxRef = useRef(false);
  lowFxRef.current = lowFxMode;

  const [showRecipes, setShowRecipes] = useState(false);
  const [pausedByRecipes, setPausedByRecipes] = useState(false);

  const [statChoices, setStatChoices] = useState<StatUpgradeDef[]>([]);
  const [redChoices, setRedChoices] = useState<RedChoiceItem[]>([]);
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
      weaponId: s.player.weaponId,
      opClass: s.opClass,
      ultCd: Math.ceil(s.ultCd),
      ultMaxCd: s.ultMaxCd,
      shiftDashCd: Math.ceil(s.shiftDashCd),
      rerollsLeft: s.rerollsLeft,
      berserkActive: s.berserkTimer > 0,
      blackoutActive: s.blackoutWave16,
      evolvedWeaponName:
        getWeaponSynergy(s.player.weaponId, s.redPowers, s.fusions, s.statLvls)?.name ?? null,
      maxCombo: s.maxCombo,
      killedBy: s.killedBy,
      evacuated: s.evacuated,
      extraStats: { ...s.extraStats },
      redPowers: { ...s.redPowers },
      fusions: { ...s.fusions },
      statLvls: { ...s.statLvls },
      bossHp: null,
      baibakAlly: null,
      tankHud: null,
      banner: null,
    };
  });
  const [myBest, setMyBest] = useState<MutantLeaderboardEntry | null>(() =>
    profile ? getMyLocalMutantBest(profile.id) : null
  );
  const [savingScore, setSavingScore] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const arenaRootRef = useRef<HTMLDivElement | null>(null);

  const toggleFullscreen = useCallback(async () => {
    const el = arenaRootRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
        return;
      }
      if (!isFullscreen && typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
        setIsFullscreen(true);
        return;
      }
    } catch {
      // Fallback to CSS-fullscreen overlay if browser blocks Fullscreen API
    }
    setIsFullscreen((prev) => !prev);
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement === arenaRootRef.current) {
        setIsFullscreen(true);
      } else if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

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
      weaponId: s.player.weaponId,
      opClass: s.opClass,
      ultCd: Math.ceil(s.ultCd),
      ultMaxCd: s.ultMaxCd,
      shiftDashCd: Math.ceil(s.shiftDashCd),
      rerollsLeft: s.rerollsLeft,
      berserkActive: s.berserkTimer > 0,
      blackoutActive: s.blackoutWave16,
      evolvedWeaponName:
        getWeaponSynergy(s.player.weaponId, s.redPowers, s.fusions, s.statLvls)?.name ?? null,
      maxCombo: s.maxCombo,
      killedBy: s.killedBy,
      evacuated: s.evacuated,
      extraStats: { ...s.extraStats },
      redPowers: { ...s.redPowers },
      fusions: { ...s.fusions },
      statLvls: { ...s.statLvls },
      bossHp: boss
        ? {
            name: boss.tag ?? `БОСС ВОЛНЫ ${s.wave}`,
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            isBaibak: boss.bossVariant === 'baibak',
          }
        : null,
      baibakAlly: s.baibakAlly.active
        ? { active: true, timeLeft: Math.max(0, Math.ceil(s.baibakAlly.life)) }
        : null,
      tankHud:
        s.tank.state !== 'none'
          ? {
              state: s.tank.state,
              hp: Math.max(0, Math.ceil(s.tank.hp)),
              maxHp: s.tank.maxHp,
            }
          : null,
      banner: s.banner
        ? {
            title: s.banner.title,
            subtitle: s.banner.subtitle,
            tone: s.banner.tone,
          }
        : null,
    });
  }, []);

  const openStatModal = useCallback(() => {
    const s = engineRef.current;
    const available = STAT_UPGRADES.filter((u) => {
      if (!u.maxLvl) return true;
      return (s.statLvls[u.id] ?? 0) < u.maxLvl;
    }).sort(() => Math.random() - 0.5);
    setStatChoices(available.slice(0, 4));
    setGamePhase('levelup');
    tapeSynth.playTabSwitch();
  }, []);

  const openRedModal = useCallback(() => {
    const s = engineRef.current;
    const activeBaseCount = (Object.keys(s.redPowers) as RedPowerId[]).filter(
      (k) => s.redPowers[k] > 0
    ).length;
    const activeFusionCount = (Object.keys(s.fusions) as FusionId[]).filter(
      (k) => s.fusions[k] > 0
    ).length;
    const hasMaxSlots = activeBaseCount + activeFusionCount >= MAX_RED_SLOTS;

    // 1. Новые Сверхмутации (синтез двух уже взятых базовых мутаций)
    const readyNewFusions: RedChoiceItem[] = MUTATION_FUSIONS.filter(
      (f) =>
        s.fusions[f.id] === 0 &&
        s.redPowers[f.requires[0]] > 0 &&
        s.redPowers[f.requires[1]] > 0
    ).map((f) => ({ kind: 'fusion', def: f, isUpgrade: false }));

    // 2. Прокачка уже собранных Сверхмутаций до Ур. 5
    const upgradableFusions: RedChoiceItem[] = MUTATION_FUSIONS.filter(
      (f) => s.fusions[f.id] > 0 && s.fusions[f.id] < 5
    ).map((f) => ({ kind: 'fusion', def: f, isUpgrade: true }));

    // 3. Обычные базовые красные мутации (нельзя брать базовую, если её Сверхмутация уже собрана)
    const blockedByFusion = new Set<RedPowerId>();
    for (const f of MUTATION_FUSIONS) {
      if (s.fusions[f.id] > 0) {
        blockedByFusion.add(f.requires[0]);
        blockedByFusion.add(f.requires[1]);
      }
    }

    const normalPowers: RedChoiceItem[] = RED_POWERS.filter((p) => {
      if (blockedByFusion.has(p.id)) return false;
      const cur = s.redPowers[p.id] ?? 0;
      if (cur >= 5) return false;
      if (hasMaxSlots && cur === 0) return false;
      return true;
    })
      .sort(() => Math.random() - 0.5)
      .map((def) => ({ kind: 'power', def }));

    // Формируем 3 карточки выбора: если доступен синтез — гарантируем его 1-м или 2-м слотом,
    // а остальные слоты заполняем обычными прокачками, чтобы игрок ВЫБИРАЛ: качать как есть или объединить!
    const picked: RedChoiceItem[] = [];
    if (readyNewFusions.length > 0) {
      picked.push(readyNewFusions[Math.floor(Math.random() * readyNewFusions.length)]);
    }
    const restPool = [...upgradableFusions, ...normalPowers].sort(() => Math.random() - 0.5);
    for (const item of restPool) {
      if (picked.length >= 3) break;
      picked.push(item);
    }

    if (picked.length === 0) {
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + 35);
      s.score += 450;
      s.texts.push({
        x: s.player.x,
        y: s.player.y - 24,
        vy: -25,
        text: '+450 ОЧКОВ (МАКС. БИЛД)',
        color: '#f87171',
        life: 1.2,
      });
      return;
    }
    setRedChoices(picked);
    setGamePhase('red_orb');
    tapeSynth.playAlertBeep();
  }, []);

  const openPillModal = useCallback(() => {
    setGamePhase('pill_choice');
    tapeSynth.playTabSwitch();
  }, []);

  const openEvacModal = useCallback(() => {
    setGamePhase('evac_choice');
    tapeSynth.playTabSwitch();
  }, []);

  const applyEvacChoice = async (evacuate: boolean) => {
    const s = engineRef.current;
    const p = s.player;
    if (evacuate) {
      s.evacuated = true;
      s.score = Math.round(s.score * 1.5);
      s.killedBy = 'ЭВАКУИРОВАН НА ВЕРТОЛЁТЕ S.T.A.G. (x1.5 ОЧКОВ!)';
      syncHud();
      await handleFinishGame();
      return;
    }
    // Остаться в бесконечном хардкор-режиме!
    p.hp = p.maxHp;
    s.berserkTimer = Math.max(s.berserkTimer, 7.0);
    s.orbs.push({
      x: Math.max(60, Math.min(WORLD_W - 60, p.x + 36)),
      y: p.y,
      type: 'red',
      value: 1,
      r: 9.5,
    });
    s.banner = {
      title: '🚁 ВЕРТОЛЁТ УЛЕТЕЛ // «ЛЕТИТЕ НАХУЙ, Я ЕЩЁ НЕ ДОСТРЕЛЯЛ!»',
      subtitle: 'Включён БЕРСЕРК + фулл HP + красная сфера! Начался бесконечный хардкор на рекорд!',
      tone: 'boss',
      life: 5.0,
    };
    s.texts.push({
      x: p.x,
      y: p.y - 36,
      vy: -16,
      text: 'Я ЕЩЁ НЕ ДОСТРЕЛЯЛ!! 🔥',
      color: '#facc15',
      life: 2.2,
    });
    tapeSynth.playCriticalAlarm();
    syncHud();
    setGamePhase('playing');
  };

  const applyPillChoice = (choice: 'blue' | 'red') => {
    const s = engineRef.current;
    const p = s.player;
    const mini = s.pillScene?.miniMutant;
    s.pillScene = null;

    if (choice === 'red') {
      // Красная таблетка: сразу кидает на 10-ю волну + полное лечение + 1 красная сфера!
      s.wave = 10;
      s.waveTimer = WAVE_DURATION_SEC;
      s.bossSpawnedForWave = 9;
      s.elitesSpawnedForWave = 0;
      s.enemies = [];
      s.projectiles = [];
      s.pools = [];
      p.hp = p.maxHp;
      s.orbs.push({
        x: Math.max(60, Math.min(WORLD_W - 60, p.x + 42)),
        y: p.y,
        type: 'red',
        value: 1,
        r: 9,
      });
      s.rings.push({
        x: p.x,
        y: p.y,
        r: 18,
        maxR: 360,
        color: '#ef4444',
        life: 0.55,
        maxLife: 0.55,
      });
      s.banner = {
        title: '🔴 КРАСНАЯ ТАБЛЕТКА // ТЕЛЕПОРТ НА 10-Ю ВОЛНУ!',
        subtitle: 'Матрица перезагружена — добро пожаловать в пекло 10-й волны!',
        tone: 'boss',
        life: 4.5,
      };
      s.texts.push({
        x: p.x,
        y: p.y - 38,
        vy: -20,
        text: '🔴 НА 10-Ю ВОЛНУ!',
        color: '#ef4444',
        life: 2.0,
      });
      tapeSynth.playCriticalAlarm();
    } else {
      // Синяя таблетка: мутантик убегает, игрок бегает по пустой карте и орёт «эу вы где?»
      const fleeAng = mini ? Math.atan2(mini.y - p.y, mini.x - p.x) : 0;
      s.emptySearch = {
        active: true,
        timer: 0,
        shoutIndex: 0,
        shoutCd: 0.45,
        returning: false,
        returnSpawnCd: 0,
        fleeingMini: mini
          ? { x: mini.x, y: mini.y, aimAngle: fleeAng, life: 2.0 }
          : null,
      };
      if (mini) {
        s.texts.push({
          x: mini.x,
          y: mini.y - 24,
          vy: -18,
          text: 'НУ БЫВАЙ! 💊',
          color: '#60a5fa',
          life: 1.5,
        });
      }
      s.banner = {
        title: '🔵 СИНЯЯ ТАБЛЕТКА // КУДА ВСЕ ДЕЛИСЬ?!',
        subtitle: 'S.T.A.G.: «Эу, вы где? Есть кто тут? Ауууу!»',
        tone: 'warning',
        life: 4.5,
      };
      tapeSynth.playClick(540);
    }

    syncHud();
    setGamePhase('playing');
  };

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
    engineRef.current = createInitialEngine(selectedClass);
    setStatChoices([]);
    setRedChoices([]);
    syncHud();
    tapeSynth.playTabSwitch();
    setGamePhase('playing');
  };

  const triggerUltimate = useCallback(() => {
    if (gamePhaseRef.current !== 'playing') return;
    const s = engineRef.current;
    const p = s.player;
    if (s.ultCd > 0 || s.nukeScene?.active || s.tankScene?.active || s.pillScene?.active) return;

    s.ultCd = Math.max(3, s.ultMaxCd * p.ultCooldownMult);
    if (s.opClass === 'assault') {
      p.invulnTimer = Math.max(p.invulnTimer, 0.55);
      p.dashTimer = 0.24;
      p.dashVx = Math.cos(p.aimAngle) * 760;
      p.dashVy = Math.sin(p.aimAngle) * 760;
      s.rings.push({
        x: p.x,
        y: p.y,
        r: 14,
        maxR: 120,
        color: '#10b981',
        life: 0.35,
        maxLife: 0.35,
      });
      s.texts.push({
        x: p.x,
        y: p.y - 32,
        vy: -18,
        text: 'ХУЙ ПОПАДЁШЬ!! 💨',
        color: '#6ee7b7',
        life: 1.5,
      });
      tapeSynth.playTabSwitch();
    } else if (s.opClass === 'engineer') {
      s.turret = {
        x: p.x,
        y: p.y,
        life: 12.0,
        maxLife: 12.0,
        shootCd: 0.1,
        aimAngle: p.aimAngle,
      };
      s.rings.push({
        x: p.x,
        y: p.y,
        r: 10,
        maxR: 90,
        color: '#38bdf8',
        life: 0.35,
        maxLife: 0.35,
      });
      s.texts.push({
        x: p.x,
        y: p.y - 32,
        vy: -18,
        text: '🔧 ТУРЕЛЬ УСТАНОВЛЕНА!',
        color: '#7dd3fc',
        life: 1.6,
      });
      tapeSynth.playClick(980);
    } else {
      // Грави-кислотная бомба лаборанта
      const tx = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(p.aimAngle) * 140));
      const ty = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(p.aimAngle) * 140));
      const pullR = 290;
      s.rings.push({
        x: tx,
        y: ty,
        r: pullR,
        maxR: 16,
        color: '#c084fc',
        life: 0.45,
        maxLife: 0.45,
      });
      s.pools.push({
        x: tx,
        y: ty,
        r: 110,
        life: 5.5,
        dps: (24 + s.wave * 5) * p.damageMult,
      });
      for (const e of s.enemies) {
        const d = Math.hypot(e.x - tx, e.y - ty);
        if (d <= pullR && e.kind !== 'boss') {
          e.x = tx + (Math.random() - 0.5) * 44;
          e.y = ty + (Math.random() - 0.5) * 44;
        }
        if (d <= 150) {
          e.hp -= (190 + s.wave * 32) * p.damageMult;
        }
      }
      s.texts.push({
        x: tx,
        y: ty - 28,
        vy: -18,
        text: '🧪 ГРАВИ-КИСЛОТА!',
        color: '#e879f9',
        life: 1.7,
      });
      tapeSynth.playAlertBeep();
    }
    syncHud();
  }, [syncHud]);

  const applyStatChoice = (id: StatUpgradeId) => {
    const s = engineRef.current;
    s.statLvls[id] = (s.statLvls[id] ?? 0) + 1;
    switch (id) {
      case 'power':
        s.player.damageMult += 0.2;
        break;
      case 'firerate':
        s.player.fireRateMult += 0.16;
        break;
      case 'speed':
        s.player.speed *= 1.12;
        break;
      case 'health':
        s.player.maxHp += 30;
        s.player.hp = Math.min(s.player.maxHp, s.player.hp + 35);
        break;
      case 'multishot':
        s.player.multishot += 1;
        break;
      case 'pierce':
        s.player.pierce += 1;
        break;
      case 'crit':
        s.player.critChance = Math.min(0.75, s.player.critChance + 0.1);
        break;
      case 'magnet':
        s.player.magnetRadius = Math.round(s.player.magnetRadius * 1.4);
        break;
      case 'regen':
        s.player.regen += 0.65;
        break;
      case 'armor':
        s.player.armor = Math.min(0.55, s.player.armor + 0.1);
        break;
      case 'evasion':
        s.player.dodgeChance = Math.min(0.4, s.player.dodgeChance + 0.08);
        break;
      case 'xp_boost':
        s.player.xpMult += 0.18;
        break;
      case 'ult_haste':
        s.player.ultCooldownMult = Math.max(0.35, s.player.ultCooldownMult * 0.86);
        if (s.ultCd > 0) s.ultCd *= 0.86;
        break;
      case 'knockback_amp':
        s.player.knockbackMult += 0.45;
        break;
      case 'bullet_speed':
        s.player.bulletSpeedMult += 0.22;
        break;
      case 'execute':
        s.player.executeBonus += 0.24;
        break;
      case 'thorns':
        s.player.thornsDmg += 22;
        break;
      case 'lifesteal':
        // Обрабатывается каждые 4..8 убийств в damageEnemy
        break;
      case 'explosive_rounds':
        s.player.explosiveChance = Math.min(0.6, s.player.explosiveChance + 0.14);
        break;
      case 'luck_drops':
        s.player.luckBonus += 0.35;
        break;
    }
    tapeSynth.playClick(860);
    if (s.player.xp >= s.player.xpNext) {
      s.player.xp -= s.player.xpNext;
      s.player.level += 1;
      s.player.xpNext = getNextXpThreshold(s.player.level, s.player.xpNext);
      openStatModal();
      return;
    }
    syncHud();
    setGamePhase('playing');
  };

  const rerollStatChoices = () => {
    const s = engineRef.current;
    if (s.rerollsLeft <= 0) return;
    s.rerollsLeft -= 1;
    const currentIds = new Set(statChoices.map((c) => c.id));
    const pool = STAT_UPGRADES.filter((u) => {
      if (u.maxLvl && (s.statLvls[u.id] ?? 0) >= u.maxLvl) return false;
      return true;
    });
    const fresh = pool.filter((u) => !currentIds.has(u.id)).sort(() => Math.random() - 0.5);
    const fallback = pool.filter((u) => currentIds.has(u.id)).sort(() => Math.random() - 0.5);
    setStatChoices([...fresh, ...fallback].slice(0, 4));
    syncHud();
    tapeSynth.playTabSwitch();
  };

  const rerollRedChoices = () => {
    const s = engineRef.current;
    if (s.rerollsLeft <= 0) return;
    s.rerollsLeft -= 1;
    openRedModal();
    syncHud();
  };

  const triggerShiftDash = useCallback(() => {
    if (gamePhaseRef.current !== 'playing') return;
    const s = engineRef.current;
    const p = s.player;
    if (s.shiftDashCd > 0 || s.nukeScene?.active || s.tankScene?.active || s.pillScene?.active) return;

    const keys = keysRef.current;
    let mx = 0;
    let my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

    let dashAng = p.aimAngle;
    if (mx !== 0 || my !== 0) {
      dashAng = Math.atan2(my, mx);
    }

    s.shiftDashCd = s.shiftDashMaxCd;
    p.dashTimer = 0.2;
    p.dashVx = Math.cos(dashAng) * 690;
    p.dashVy = Math.sin(dashAng) * 690;
    p.invulnTimer = Math.max(p.invulnTimer, 0.26);
    s.rings.push({
      x: p.x,
      y: p.y,
      r: 10,
      maxR: 72,
      color: '#38bdf8',
      life: 0.28,
      maxLife: 0.28,
    });
    s.texts.push({
      x: p.x,
      y: p.y - 28,
      vy: -20,
      text: 'РЫВОК! 💨',
      color: '#38bdf8',
      life: 0.75,
    });
    tapeSynth.playClick(740);
    syncHud();
  }, [syncHud]);

  const toggleRecipesModal = useCallback(() => {
    setShowRecipes((prev) => {
      if (!prev) {
        if (gamePhaseRef.current === 'playing') {
          setPausedByRecipes(true);
          setGamePhase('paused');
        } else {
          setPausedByRecipes(false);
        }
        return true;
      }
      if (pausedByRecipes) {
        setPausedByRecipes(false);
        setGamePhase('playing');
      }
      return false;
    });
  }, [pausedByRecipes]);

  const applyRedChoice = (choice: RedChoiceItem) => {
    const s = engineRef.current;
    if (choice.kind === 'power') {
      const id = choice.def.id;
      s.redPowers[id] = Math.min(5, (s.redPowers[id] ?? 0) + 1);
      tapeSynth.playClick(960);
    } else {
      const f = choice.def;
      if (choice.isUpgrade) {
        s.fusions[f.id] = Math.min(5, (s.fusions[f.id] ?? 1) + 1);
      } else {
        const lvlA = s.redPowers[f.requires[0]] ?? 1;
        const lvlB = s.redPowers[f.requires[1]] ?? 1;
        s.redPowers[f.requires[0]] = 0;
        s.redPowers[f.requires[1]] = 0;
        s.fusions[f.id] = Math.min(5, Math.max(1, Math.round((lvlA + lvlB) * 0.65)));
        s.banner = {
          title: `🧬 СИНТЕЗ СВЕРХМУТАЦИИ: ${f.icon} ${f.name.toUpperCase()}!`,
          subtitle: `${f.desc} (+1 свободный слот под новые мутации!)`,
          tone: 'baibak',
          life: 4.5,
        };
        s.texts.push({
          x: s.player.x,
          y: s.player.y - 38,
          vy: -16,
          text: `🧬 ${f.icon} ${f.name}!`,
          color: f.color,
          life: 2.0,
        });
      }
      tapeSynth.playTabSwitch();
    }
    syncHud();
    setGamePhase('playing');
  };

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
      if (
        (code === 'Space' || code === 'KeyE') &&
        gamePhaseRef.current === 'playing'
      ) {
        e.preventDefault();
        triggerUltimate();
      }
      if (
        (code === 'ShiftLeft' || code === 'ShiftRight') &&
        gamePhaseRef.current === 'playing'
      ) {
        e.preventDefault();
        triggerShiftDash();
      }
      if (code === 'KeyF' && (gamePhaseRef.current === 'playing' || gamePhaseRef.current === 'paused')) {
        e.preventDefault();
        setAutoAim((v) => !v);
        tapeSynth.playClick(620);
      }
      if (code === 'Escape') {
        if (showRecipes) {
          setShowRecipes(false);
          if (pausedByRecipes) {
            setPausedByRecipes(false);
            setGamePhase('playing');
          }
          return;
        }
        if (gamePhaseRef.current === 'playing' || gamePhaseRef.current === 'paused') {
          setGamePhase((p) => (p === 'playing' ? 'paused' : 'playing'));
        }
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
  }, [pausedByRecipes, showRecipes, triggerShiftDash, triggerUltimate]);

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
      const autoLight = lowFxRef.current || s.wave >= 24 || s.enemies.length >= 130;
      const limit = lowFxRef.current ? 55 : autoLight ? 95 : 140;
      const actualCount = autoLight ? Math.min(2, count) : count;
      for (let i = 0; i < actualCount; i += 1) {
        if (s.particles.length > limit) break;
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

    const spawnGoreBurst = (x: number, y: number, intensity = 5) => {
      const s = engineRef.current;
      const goreColors = ['#ef4444', '#dc2626', '#991b1b', '#7f1d1d', '#334155'];
      // Красные брызги крови
      spawnParticles(x, y, '#ef4444', intensity, 220);
      spawnParticles(x, y, '#991b1b', Math.max(2, Math.floor(intensity * 0.7)), 170);
      if (s.splatters.length < 75) {
        s.splatters.push({
          x,
          y,
          r: 12 + Math.random() * 14,
          color: 'rgba(185, 28, 28, 0.42)',
          life: 6.5,
        });
      }
      // Отлетающие ошмётки и лоскуты шмоток мутантов
      for (let i = 0; i < Math.min(4, intensity); i += 1) {
        if (s.casings.length > 65) break;
        const ang = Math.random() * Math.PI * 2;
        const spd = 95 + Math.random() * 155;
        s.casings.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 22,
          life: 1.35 + Math.random() * 0.8,
          color: goreColors[i % goreColors.length],
          w: 4 + Math.random() * 4,
          h: 2.5 + Math.random() * 3.5,
        });
      }
    };

    const damageEnemy = (
      e: Enemy,
      rawDmg: number,
      isCrit = false,
      labelColor?: string,
      knockOrigin?: { x: number; y: number; force?: number }
    ) => {
      if (e.hp <= 0) return;
      const s = engineRef.current;
      const effDmg = e.apexArmor ? rawDmg * (1 - e.apexArmor) : rawDmg;
      e.hp -= effDmg;
      e.hitFlash = 0.08;

      if (!lowFxRef.current && s.wave < 24 && s.enemies.length < 150 && s.texts.length < 28) {
        s.texts.push({
          x: e.x + (Math.random() - 0.5) * 12,
          y: e.y - e.r - 4,
          vy: -32,
          text: `${Math.round(effDmg)}${isCrit ? '!' : ''}`,
          color: labelColor ?? (isCrit ? '#facc15' : '#e2e8f0'),
          life: 0.45,
        });
      }

      if (e.hp <= 0) {
        s.kills += 1;
        s.comboCount += 1;
        s.comboTimer = 2.4;
        if (s.comboCount > s.maxCombo) s.maxCombo = s.comboCount;
        // 🔥 Режим «БЕРСЕРК» на x30 Мясорубки!
        if (s.comboCount >= 30 && s.berserkTimer <= 0 && s.berserkCd <= 0) {
          s.berserkTimer = 5.5;
          s.berserkCd = 22;
          s.banner = {
            title: '🔥 РЕЖИМ БЕРСЕРКА, БЛЯТЬ!! (x2 УРОН И СКОРОСТРЕЛЬНОСТЬ!)',
            subtitle: 'МЯСОРУБКА x30! Оружейная система на пределе — выжигай сектор!',
            tone: 'boss',
            life: 5.0,
          };
          s.texts.push({
            x: s.player.x,
            y: s.player.y - 36,
            vy: -16,
            text: '🔥 БЕРСЕРК, БЛЯТЬ!!',
            color: '#facc15',
            life: 2.0,
          });
          tapeSynth.playCriticalAlarm();
        }
        const pts =
          (e.kind === 'boss'
            ? e.bossVariant === 'baibak'
              ? 1800
              : 950
            : e.kind === 'elite'
              ? 260
              : e.kind === 'smoke'
                ? 110
                : e.kind === 'brute'
                  ? 95
                : e.kind === 'spine' || e.kind === 'frost'
                  ? 80
                  : e.kind === 'acid'
                    ? 65
                    : 30) * (e.isApex ? 2.4 : 1);
        s.score += pts * (1 + Math.floor(s.wave / 4) * 0.25);

        // Вампиризм (усиливается Сверхмутацией «Кровавый барон»)
        const vampLvl = Math.max(s.redPowers.vampirism, s.fusions.blood_baron * 2);
        if (vampLvl > 0 && Math.random() < Math.min(0.65, 0.16 + vampLvl * 0.06)) {
          const heal = 1 + vampLvl * 0.45;
          s.player.hp = Math.min(s.player.maxHp, s.player.hp + heal);
        }

        // Адреналин-шприц (обычная прокачка): каждые 4..8 убийств лечит +5 HP и даёт рывок скорости!
        const adrLvl = s.statLvls.lifesteal ?? 0;
        if (adrLvl > 0) {
          s.player.adrenalineKillCount += 1;
          const reqKills = Math.max(4, 9 - adrLvl);
          if (s.player.adrenalineKillCount >= reqKills) {
            s.player.adrenalineKillCount = 0;
            s.player.hp = Math.min(s.player.maxHp, s.player.hp + 5);
            s.energyTimer = Math.max(s.energyTimer, 1.15);
            if (s.texts.length < 44) {
              s.texts.push({
                x: s.player.x,
                y: s.player.y - 26,
                vy: -22,
                text: '💉 +5 HP & РЫВОК!',
                color: '#4ade80',
                life: 0.9,
              });
            }
          }
        }

        // Чумной реактор: враги при смерти оставляют кислотное облако чумы
        if (s.fusions.plague_reactor > 0 && s.pools.length < 22 && Math.random() < 0.28) {
          s.pools.push({
            x: e.x,
            y: e.y,
            r: 36 + s.fusions.plague_reactor * 6,
            life: 2.2,
            dps: (18 + s.fusions.plague_reactor * 7) * s.player.damageMult,
          });
        }

        // О-12 «Носитель» оставляет короткое ядовитое облако спор
        if (e.kind === 'acid' && s.pools.length < 18) {
          s.pools.push({
            x: e.x,
            y: e.y,
            r: 32,
            life: 2.5,
            dps: 6,
            isEnemy: true,
          });
        }

        // Лужа крови/слизи на полу
        if (s.splatters.length < 110) {
          s.splatters.push({
            x: e.x,
            y: e.y,
            r: e.r * (0.75 + Math.random() * 0.45),
            color:
              e.kind === 'elite' || e.kind === 'boss'
                ? 'rgba(185, 28, 28, 0.34)'
                : e.kind === 'smoke'
                  ? 'rgba(56, 189, 248, 0.25)'
                  : e.kind === 'frost'
                  ? 'rgba(56, 189, 248, 0.28)'
                  : e.kind === 'acid'
                    ? 'rgba(132, 204, 22, 0.28)'
                    : 'rgba(22, 101, 52, 0.26)',
            life: 6.0,
          });
        }

        const xpVal =
          e.kind === 'boss'
            ? 56
            : e.kind === 'elite'
              ? 18
              : e.kind === 'smoke'
                ? 10 + Math.floor(s.wave * 0.45)
                : e.kind === 'brute'
                ? 9 + Math.floor(s.wave * 0.45)
                : e.kind === 'spine' || e.kind === 'frost'
                  ? 7 + Math.floor(s.wave * 0.4)
                  : e.kind === 'acid'
                    ? 5 + Math.floor(s.wave * 0.35)
                    : 3 + Math.floor(s.wave * 0.25);
        const xpCount = s.orbs.reduce((acc, o) => (o.type === 'xp' ? acc + 1 : acc), 0);
        if (xpCount >= 120) {
          // Схлопываем в существующую жёлтую сферу, чтобы на карте не копились тысячи объектов
          const existingXp = s.orbs.find(
            (o) => o.type === 'xp' && Math.hypot(o.x - e.x, o.y - e.y) <= 280
          ) ?? s.orbs.find((o) => o.type === 'xp');
          if (existingXp) {
            existingXp.value += xpVal;
            existingXp.r = Math.min(9.5, existingXp.r + 0.15);
          } else {
            s.orbs.push({ x: e.x, y: e.y, type: 'xp', value: xpVal, r: e.kind === 'brute' ? 6.5 : 5 });
          }
        } else {
          s.orbs.push({ x: e.x, y: e.y, type: 'xp', value: xpVal, r: e.kind === 'brute' ? 6.5 : 5 });
        }

        // Красные шары: 0% с обычных мутантов (кроме лаборанта 1%), ТОЛЬКО с Элитных (100%), СЭС-инспектора (2 шт) и Боссов (2-3 шт.)
        if (e.isSesInspector) {
          s.orbs.push({ x: e.x - 14, y: e.y, type: 'red', value: 1, r: 9 });
          s.orbs.push({ x: e.x + 14, y: e.y, type: 'red', value: 1, r: 9 });
          s.orbs.push({ x: e.x, y: e.y + 12, type: 'medkit', value: 30, r: 9.5 });
          s.banner = {
            title: '💼 САНКНИЖКА ПРОДЛЕНА! // ИНСПЕКТОР СЭС ЛИКВИДИРОВАН',
            subtitle: 'Выпал чемодан с двумя красными мутагенами и аптечкой!',
            tone: 'baibak',
            life: 4.0,
          };
        } else if (e.kind === 'boss') {
          s.orbs.push({ x: e.x - 16, y: e.y, type: 'red', value: 1, r: 9 });
          s.orbs.push({ x: e.x + 16, y: e.y, type: 'red', value: 1, r: 9 });
          if (e.bossVariant === 'baibak') {
            s.orbs.push({ x: e.x, y: e.y + 18, type: 'red', value: 1, r: 9.5 });
            s.banner = {
              title: 'ПРОЕКТ «ГРЕХ» ПОДАВЛЕН!',
              subtitle: 'BIO-SIN01 «БАЙБАК» УСТРАНЁН — ЗАЧИСТКА ПРОДОЛЖАЕТСЯ.',
              tone: 'warning',
              life: 4.5,
            };
          }
          s.shakeTimer = 0.35;
          s.shakeMag = 6;
        } else if (e.kind === 'elite') {
          s.orbs.push({ x: e.x + 8, y: e.y + 4, type: 'red', value: 1, r: 8.5 });
        } else if (e.isApex && Math.random() < 0.22) {
          s.orbs.push({ x: e.x + 8, y: e.y + 4, type: 'red', value: 1, r: 8.5 });
        } else if (s.opClass === 'chemist' && Math.random() < 0.015) {
          s.orbs.push({ x: e.x + 6, y: e.y + 6, type: 'red', value: 1, r: 8.5 });
        }

        // Отлетающая тушка поверженного мутанта: взлетает дугой вверх, вращается, падает на пол и плавно исчезает
        if (s.corpses.length < 85) {
          const ox = knockOrigin?.x ?? s.player.x;
          const oy = knockOrigin?.y ?? s.player.y;
          const force = knockOrigin?.force ?? (isCrit || rawDmg >= 60 ? 1.35 : 1.0);
          const flyAng = Math.atan2(e.y - oy, e.x - ox) + (Math.random() - 0.5) * 0.65;
          const flySpd = (130 + Math.random() * 135) * force;
          const cLife = e.kind === 'boss' || e.kind === 'elite' ? 2.0 : 1.45;
          const bodyColor =
            e.kind === 'brute'
              ? '#1e3a8a'
              : e.kind === 'smoke'
                ? '#0f172a'
                : e.kind === 'spine'
                  ? '#581c87'
                  : e.kind === 'frost'
                    ? '#0c4a6e'
                    : e.kind === 'acid'
                      ? '#3f6212'
                      : e.kind === 'runner'
                        ? '#9a3412'
                        : e.kind === 'elite' || e.kind === 'boss'
                          ? '#7f1d1d'
                          : '#166534';
          const skinColor =
            e.kind === 'brute'
              ? '#64748b'
              : e.kind === 'smoke'
                ? '#38bdf8'
                : e.kind === 'spine'
                ? '#c084fc'
                : e.kind === 'frost'
                  ? '#bae6fd'
                  : e.kind === 'acid'
                    ? '#a3e635'
                    : e.kind === 'runner'
                      ? '#fb923c'
                      : e.kind === 'elite' || e.kind === 'boss'
                        ? '#dc2626'
                        : '#4ade80';
          s.corpses.push({
            x: e.x,
            y: e.y,
            z: 2,
            vx: Math.cos(flyAng) * flySpd,
            vy: Math.sin(flyAng) * flySpd,
            vz: (115 + Math.random() * 95) * Math.min(1.5, force),
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 18,
            color: bodyColor,
            skin: skinColor,
            r: Math.min(18, e.r * 0.9),
            life: cLife,
            maxLife: cLife,
            landed: false,
          });
        }

        // Мемные предметы и приколюхи на карту (Диско-шар, Мегафон, Энергетик, Банан, Магнит)
        const funItemsCount = s.orbs.filter((o) =>
          ['disco', 'megaphone', 'energy', 'banana', 'magnet'].includes(o.type)
        ).length;
        const funChance =
          (e.kind === 'elite' || e.kind === 'boss' ? 0.14 : 0.022) *
          (s.opClass === 'chemist' ? 2.0 : 1) *
          (1 + s.player.luckBonus);
        if (funItemsCount < 4 && Math.random() < funChance) {
          const funPool: Orb['type'][] = ['disco', 'megaphone', 'energy', 'banana', 'magnet'];
          const pickedFun = funPool[Math.floor(Math.random() * funPool.length)];
          if (!s.orbs.some((o) => o.type === pickedFun)) {
            s.orbs.push({
              x: e.x + (Math.random() - 0.5) * 18,
              y: e.y + (Math.random() - 0.5) * 18,
              type: pickedFun,
              value: 1,
              r: 10.5,
            });
          }
        }

        // Выпадение Квантовой сферы (КИС) с Дымовых сущностей, элиты и на 5+ волнах
        const kisOnMap = s.orbs.filter((o) => o.type === 'kis').length;
        const kisChance =
          e.kind === 'smoke'
            ? 0.32
            : e.kind === 'boss' || e.kind === 'elite'
              ? 0.24
              : s.wave >= 5
                ? 0.015
                : 0;
        if (kisOnMap < 2 && Math.random() < kisChance) {
          s.orbs.push({
            x: e.x + (Math.random() - 0.5) * 16,
            y: e.y + (Math.random() - 0.5) * 16,
            type: 'kis',
            value: 1,
            r: 10.5,
          });
        }

        // Выпадение хилок (аптечек S.T.A.G.) с врагов
        const medkitsOnMap = s.orbs.filter((o) => o.type === 'medkit').length;
        const medkitChance =
          (e.kind === 'boss'
            ? 1
            : e.kind === 'elite' || e.kind === 'brute'
              ? 0.2
              : 0.055) *
          (1 + s.player.luckBonus);
        if (medkitsOnMap < 6 && Math.random() < medkitChance) {
          s.orbs.push({
            x: e.x - 10,
            y: e.y + 8,
            type: 'medkit',
            value: 24,
            r: 9.5,
          });
        }

        // Ядерная кнопка: 100% падает на 3 и 6 волнах, плюс редкий шанс на остальных
        const nukesOnMap = s.orbs.some((o) => o.type === 'nuke');
        const guaranteedWaveNuke =
          (s.wave === 3 || s.wave === 6) &&
          !s.nukeSpawnedWaves.includes(s.wave) &&
          !nukesOnMap;
        const randomNukeChance =
          !nukesOnMap &&
          !s.nukeScene &&
          (e.kind === 'elite' ? 0.018 : e.kind === 'brute' ? 0.01 : 0.003);

        if (guaranteedWaveNuke || Math.random() < Number(randomNukeChance)) {
          if (s.wave === 3 || s.wave === 6) {
            s.nukeSpawnedWaves.push(s.wave);
          }
          s.orbs.push({
            x: e.x + 12,
            y: e.y - 8,
            type: 'nuke',
            value: 1,
            r: 12,
          });
          s.texts.push({
            x: e.x,
            y: e.y - 24,
            vy: -18,
            text: '☢️ ЯДЕРНАЯ КНОПКА!',
            color: '#facc15',
            life: 2.0,
          });
          tapeSynth.playTabSwitch();
        }

        spawnParticles(
          e.x,
          e.y,
          e.kind === 'elite' || e.kind === 'boss'
            ? '#ef4444'
            : e.kind === 'frost'
              ? '#7dd3fc'
              : e.kind === 'spine'
                ? '#c084fc'
                : '#4ade80',
          e.kind === 'boss' ? 34 : 8,
          e.kind === 'boss' ? 210 : 115
        );
      }
    };

    const spawnMutant = (kind: MutantKind, forceApex = false) => {
      const s = engineRef.current;
      const angle = Math.random() * Math.PI * 2;
      const dist = 395 + Math.random() * 140;
      const sx = Math.max(30, Math.min(WORLD_W - 30, s.player.x + Math.cos(angle) * dist));
      const sy = Math.max(30, Math.min(WORLD_H - 30, s.player.y + Math.sin(angle) * dist));

      // Нелинейная эскалация силы после 8-й волны и 12-го уровня игрока: меньше толпы — в разы сильнее враги!
      const waveOver = Math.max(0, s.wave - 8);
      const lvlOver = Math.max(0, s.player.level - 11);
      const waveScale =
        (1 + (s.wave - 1) * 0.44) *
        Math.pow(1.16, waveOver) *
        (1 + lvlOver * 0.14);
      const speedScale = 1 + Math.min(1.85, (s.wave - 1) * 0.085 + lvlOver * 0.024);
      const dmgBonus = waveOver * 2.2 + lvlOver * 1.35;

      let r = 13;
      let hp = 26 * waveScale;
      let speed = 78 * speedScale;
      let damage = 8 + s.wave * 1.65 + dmgBonus;
      let tag: string | undefined;
      let bossVariant: BossVariant | undefined;

      if (kind === 'runner') {
        r = 11.5;
        hp = 19 * waveScale;
        speed = 128 * speedScale;
        damage = 9 + s.wave * 1.8 + dmgBonus;
      } else if (kind === 'brute') {
        r = 21;
        hp = 115 * waveScale;
        speed = 58 * speedScale;
        damage = 16 + s.wave * 2.4 + dmgBonus * 1.2;
        tag = 'М-03 POLICE';
      } else if (kind === 'acid') {
        r = 14;
        hp = 38 * waveScale;
        speed = 76 * speedScale;
        damage = 12 + s.wave * 2.0 + dmgBonus;
      } else if (kind === 'spine') {
        r = 15;
        hp = 52 * waveScale;
        speed = 84 * speedScale;
        damage = 13 + s.wave * 2.1 + dmgBonus;
        tag = 'М-02';
      } else if (kind === 'frost') {
        r = 14.5;
        hp = 58 * waveScale;
        speed = 88 * speedScale;
        damage = 12 + s.wave * 1.9 + dmgBonus;
        tag = 'О-19';
      } else if (kind === 'smoke') {
        r = 16;
        hp = 72 * waveScale;
        speed = 102 * speedScale;
        damage = 14 + s.wave * 2.0 + dmgBonus;
        tag = 'ДЫМОВАЯ';
      } else if (kind === 'elite') {
        r = 19;
        hp = 185 * waveScale;
        speed = 94 * speedScale;
        damage = 18 + s.wave * 2.5 + dmgBonus * 1.25;
        tag = 'О-13 «ГОЛЕМ»';
      } else if (kind === 'boss') {
        if (s.wave === 9) {
          bossVariant = 'baibak';
          tag = 'BIO-SIN01 «БАЙБАК» // ЛЕНЬ';
          r = 38;
          hp = 1250 * waveScale;
          speed = 88 * speedScale;
          damage = 34 + s.wave * 3.0 + dmgBonus;
        } else if (s.wave === 3) {
          bossVariant = 'hypertroph';
          tag = 'П-0945 «ГИПЕРТРОФ» (И-06)';
          r = 33;
          hp = 680 * waveScale;
          speed = 76 * speedScale;
          damage = 26 + s.wave * 2.8 + dmgBonus;
        } else if (s.wave === 6) {
          bossVariant = 'symbiont';
          tag = 'О-15 «СИМБИОНТ» (С-88)';
          r = 34;
          hp = 820 * waveScale;
          speed = 72 * speedScale;
          damage = 28 + s.wave * 3.0 + dmgBonus;
        } else {
          bossVariant = s.wave % 9 === 0 ? 'baibak' : 'chronometer';
          tag =
            bossVariant === 'baibak'
              ? 'BIO-SIN01 «БАЙБАК» II'
              : 'О-17 «ХРОНОМЕТР» (С-101)';
          r = 36;
          hp = 1080 * waveScale;
          speed = 84 * speedScale;
          damage = 32 + s.wave * 3.2 + dmgBonus * 1.3;
        }
      }

      // На 10+ волне или с 12-го уровня игрока часть мутантов выходит как бронированные АПЕКС-охотники (меньше толпа, но жёстче в разы)
      const highThreat = s.wave >= 10 || s.player.level >= 12;
      const apexChance =
        kind === 'boss' || kind === 'walker'
          ? 0
          : kind === 'elite'
            ? (s.wave >= 12 || s.player.level >= 14 ? 0.55 : 0.25)
            : 0.26 + Math.min(0.28, waveOver * 0.03 + lvlOver * 0.02);
      const isApex =
        kind !== 'boss' && (forceApex || (highThreat && Math.random() < apexChance));
      let apexArmor: number | undefined;
      if (isApex) {
        r = Math.min(27, r * 1.24);
        hp *= 3.35;
        speed *= 1.15;
        damage *= 1.42;
        apexArmor = 0.22;
        tag = tag ? `☣️ АПЕКС ${tag}` : '☣️ АПЕКС-ХИЩНИК';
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
        tag,
        bossVariant,
        isApex,
        apexArmor,
        burnTimer: 0,
        burnDps: 0,
        slowTimer: 0,
        hitFlash: 0,
        shootCd: 1.3 + Math.random() * 0.7,
        dashCd: isApex || kind === 'elite' ? 2.4 + Math.random() * 1.4 : 3.2,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        phaseMark: 0,
      });
    };

    const spawnWeaponBox = () => {
      const s = engineRef.current;
      if (s.weaponDrops.length >= 2) return;
      const candidates = LOOTABLE_WEAPONS.filter((w) => w !== s.player.weaponId);
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const angle = Math.random() * Math.PI * 2;
      const dist = 260 + Math.random() * 220;
      const wx = Math.max(55, Math.min(WORLD_W - 55, s.player.x + Math.cos(angle) * dist));
      const wy = Math.max(55, Math.min(WORLD_H - 55, s.player.y + Math.sin(angle) * dist));
      s.weaponDrops.push({
        id: s.nextDropId++,
        x: wx,
        y: wy,
        weaponId: picked,
        life: 32,
      });
      s.texts.push({
        x: s.player.x,
        y: s.player.y - 44,
        vy: -16,
        text: `СБРОШЕН ЯЩИК: ${WEAPONS[picked].name}`,
        color: '#facc15',
        life: 1.8,
      });
    };

    const triggerTankBreakout = () => {
      const s = engineRef.current;
      const p = s.player;
      const tx = s.tank.x;
      const ty = s.tank.y;
      s.tank.state = 'none';
      s.tank.hp = 0;
      p.x = Math.max(36, Math.min(WORLD_W - 36, tx - 44));
      p.y = Math.max(36, Math.min(WORLD_H - 36, ty + 18));
      p.invulnTimer = 2.2;
      p.frostTimer = 0;
      s.tankScene = {
        active: true,
        timer: 0,
        maxTimer: 3.7,
        phraseSaid: false,
        detonated: false,
        flashAlpha: 0,
        tankX: tx,
        tankY: ty,
        flameCd: 0,
        sweepAngle: p.aimAngle,
      };
      s.banner = {
        title: '🔥 ТАНК ПРОБИТ! // ВСЁ ОСТАНАВЛИВАЕТСЯ...',
        subtitle: 'Броня не выдержала — оперативник S.T.A.G. вылезает из люка!',
        tone: 'warning',
        life: 3.8,
      };
      s.shakeTimer = 0.25;
      s.shakeMag = 5;
      tapeSynth.playAlertBeep();
    };

    const stepSimulation = (dt: number) => {
      const s = engineRef.current;
      const p = s.player;
      s.elapsedSec += dt;

      if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
      if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 18);
      if (p.frostTimer > 0) p.frostTimer = Math.max(0, p.frostTimer - dt);
      if (s.shakeTimer > 0) s.shakeTimer -= dt;
      if (s.playerHurtBarkCd > 0) s.playerHurtBarkCd -= dt;
      if (s.ultCd > 0) s.ultCd = Math.max(0, s.ultCd - dt);
      if (s.shiftDashCd > 0) s.shiftDashCd = Math.max(0, s.shiftDashCd - dt);
      if (s.berserkTimer > 0) s.berserkTimer = Math.max(0, s.berserkTimer - dt);
      if (s.berserkCd > 0) s.berserkCd = Math.max(0, s.berserkCd - dt);
      if (s.discoTimer > 0) s.discoTimer = Math.max(0, s.discoTimer - dt);
      if (s.energyTimer > 0) s.energyTimer = Math.max(0, s.energyTimer - dt);
      if (s.megaMagnetTimer > 0) s.megaMagnetTimer = Math.max(0, s.megaMagnetTimer - dt);
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) s.comboCount = 0;
      }
      if (s.banner) {
        s.banner.life -= dt;
        if (s.banner.life <= 0) s.banner = null;
      }

      // Кинематографическая сцена ЯДЕРНОЙ КНОПКИ (все замирают -> мутанты переглядываются -> стаговец смеётся и жмёт -> все исчезают)
      if (s.nukeScene && s.nukeScene.active) {
        const ns = s.nukeScene;
        ns.timer += dt;
        if (ns.flashAlpha > 0) {
          ns.flashAlpha = Math.max(0, ns.flashAlpha - dt * 1.4);
        }

        if (ns.timer >= 0.7 && !ns.phaseAnnounced) {
          ns.phaseAnnounced = true;
          s.banner = {
            title: '👀 ВСЕ ЗАМЕРЛИ... МУТАНТЫ В ПАНИКЕ ПЕРЕГЛЯДЫВАЮТСЯ!',
            subtitle: 'S.T.A.G.: «АХАХАХА! Поздно просить пощады! Ловите кнопку!»',
            tone: 'warning',
            life: 2.6,
          };
          s.texts.push({
            x: p.x,
            y: p.y - 36,
            vy: -10,
            text: 'АХАХАХА! 😂',
            color: '#facc15',
            life: 1.55,
          });
          tapeSynth.playClick(640);
        }

        if (ns.timer >= 2.35 && !ns.detonated) {
          ns.detonated = true;
          ns.flashAlpha = 1.0;
          s.shakeTimer = 0.55;
          s.shakeMag = 9;
          tapeSynth.playCriticalAlarm();

          s.rings.push({
            x: p.x,
            y: p.y,
            r: 20,
            maxR: 960,
            color: '#fef08a',
            life: 0.75,
            maxLife: 0.75,
          });
          s.texts.push({
            x: p.x,
            y: p.y - 42,
            vy: -20,
            text: '💥 *КЛИК!* ПОКА!',
            color: '#ef4444',
            life: 1.4,
          });

          // Очищаем вражеские снаряды и споры
          s.projectiles = s.projectiles.filter((pr) => !pr.isEnemy);
          s.pools = s.pools.filter((pl) => !pl.isEnemy);

          // На 3 и 6 волнах (и для всех обычных/элитных мобов) ВСЕ мутанты исчезают!
          // Для БайБака на 9-й волне, если выпала случайная кнопка — снимаем 45% HP, а свиту испаряем полностью.
          const survivors: Enemy[] = [];
          for (const e of s.enemies) {
            if (e.kind === 'boss' && e.bossVariant === 'baibak') {
              const dmg = e.maxHp * 0.45;
              e.hp -= dmg;
              e.hitFlash = 0.3;
              if (e.hp <= 0) {
                s.kills += 1;
                s.extraStats.nukeKills += 1;
                s.score += 1800;
                s.orbs.push({ x: e.x - 14, y: e.y, type: 'red', value: 1, r: 9 });
                s.orbs.push({ x: e.x + 14, y: e.y, type: 'red', value: 1, r: 9 });
                s.orbs.push({ x: e.x, y: e.y + 14, type: 'red', value: 1, r: 9.5 });
              } else {
                survivors.push(e);
                s.texts.push({
                  x: e.x,
                  y: e.y - e.r - 12,
                  vy: -16,
                  text: `-${Math.round(dmg)} ☢️`,
                  color: '#facc15',
                  life: 1.2,
                });
              }
              continue;
            }

            s.kills += 1;
            s.extraStats.nukeKills += 1;
            const pts =
              e.kind === 'boss'
                ? 950
                : e.kind === 'elite'
                  ? 220
                  : e.kind === 'brute'
                    ? 85
                    : 45;
            s.score += pts * (1 + Math.floor(s.wave / 4) * 0.25);
            if (e.kind === 'boss') {
              s.orbs.push({ x: e.x - 16, y: e.y, type: 'red', value: 1, r: 9 });
              s.orbs.push({ x: e.x + 16, y: e.y, type: 'red', value: 1, r: 9 });
              s.orbs.push({ x: e.x, y: e.y + 12, type: 'medkit', value: 24, r: 9.5 });
            } else if (e.kind === 'elite') {
              s.orbs.push({ x: e.x, y: e.y, type: 'red', value: 1, r: 8.5 });
            }
            spawnParticles(e.x, e.y, '#fef08a', e.kind === 'boss' ? 24 : 5, 160);
          }
          s.enemies = survivors;
          s.banner = {
            title: '☢️ ЯДЕРНЫЙ УДАР S.T.A.G. // ВСЕ МУТАНТЫ ИСЧЕЗЛИ!',
            subtitle:
              survivors.length > 0
                ? 'Вся орда испарилась! BIO-SIN01 «БАЙБАК» чудом уцелел (-45% HP).'
                : 'Сектор полностью зачищен! Ни одного мутанта не осталось.',
            tone: 'baibak',
            life: 4.0,
          };
        }

        // Обновляем только частицы/кольца/тексты для плавной анимации взрыва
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

        if (ns.timer >= ns.maxTimer) {
          s.nukeScene = null;
        }
        return;
      }

      // Кинематографическая сцена ПОЛОМКИ ТАНКА: все останавливаются -> выход из танка -> «АЛ БИ БЕК!» -> огнемёт -> взрыв танка сносит всех мутантов!
      if (s.tankScene && s.tankScene.active) {
        const ts = s.tankScene;
        ts.timer += dt;
        ts.sweepAngle += dt * 7.5;
        if (ts.flashAlpha > 0) {
          ts.flashAlpha = Math.max(0, ts.flashAlpha - dt * 1.35);
        }

        if (ts.timer >= 0.85 && !ts.phraseSaid) {
          ts.phraseSaid = true;
          s.banner = {
            title: '🔥 S.T.A.G.: «АЛ БИ БЕК!» // ОГНЕМЁТНАЯ ЗАЧИСТКА!',
            subtitle: 'Оперативник выпрыгнул из горящего танка и поливает орду огнём!',
            tone: 'warning',
            life: 2.8,
          };
          s.texts.push({
            x: p.x,
            y: p.y - 36,
            vy: -10,
            text: 'АЛ БИ БЕК! 🔥',
            color: '#facc15',
            life: 1.7,
          });
          tapeSynth.playTabSwitch();
        }

        // Фаза 2 (0.85 - 2.55с): Огнемёт во все стороны сжигает мутантов вокруг!
        if (ts.timer >= 0.85 && ts.timer < 2.55) {
          ts.flameCd -= dt;
          p.aimAngle = ts.sweepAngle;
          if (ts.flameCd <= 0) {
            ts.flameCd = 0.065;
            for (let k = 0; k < 3; k += 1) {
              const fang = ts.sweepAngle + (Math.random() - 0.5) * 0.65;
              const fspd = 190 + Math.random() * 140;
              s.particles.push({
                x: p.x + Math.cos(fang) * 16,
                y: p.y + Math.sin(fang) * 16,
                vx: Math.cos(fang) * fspd,
                vy: Math.sin(fang) * fspd,
                r: 4 + Math.random() * 4.5,
                color: k === 0 ? '#fef08a' : k === 1 ? '#f97316' : '#ef4444',
                life: 0.35 + Math.random() * 0.25,
              });
            }
            for (const e of s.enemies) {
              if (e.hp <= 0) continue;
              const distToE = Math.hypot(e.x - p.x, e.y - p.y);
              if (distToE <= 360) {
                e.burnTimer = 3.0;
                e.burnDps = Math.max(e.burnDps, 45);
                e.hitFlash = 0.08;
                if (distToE <= 220) {
                  e.hp -= 28;
                }
              }
            }
          }
        }

        // Фаза 3 (2.55с): Детонация танка убирает ВСЕХ мутантов на арене!
        if (ts.timer >= 2.55 && !ts.detonated) {
          ts.detonated = true;
          ts.flashAlpha = 0.95;
          s.shakeTimer = 0.65;
          s.shakeMag = 10;
          tapeSynth.playCriticalAlarm();

          s.rings.push({
            x: ts.tankX,
            y: ts.tankY,
            r: 24,
            maxR: 980,
            color: '#f97316',
            life: 0.85,
            maxLife: 0.85,
          });
          s.rings.push({
            x: ts.tankX,
            y: ts.tankY,
            r: 12,
            maxR: 620,
            color: '#fef08a',
            life: 0.6,
            maxLife: 0.6,
          });
          s.texts.push({
            x: ts.tankX,
            y: ts.tankY - 34,
            vy: -22,
            text: '💥 БА-БАААХ!!',
            color: '#f97316',
            life: 1.5,
          });

          s.projectiles = s.projectiles.filter((pr) => !pr.isEnemy);
          s.pools = s.pools.filter((pl) => !pl.isEnemy);

          for (const e of s.enemies) {
            s.kills += 1;
            const pts =
              e.kind === 'boss'
                ? e.bossVariant === 'baibak'
                  ? 1800
                  : 950
                : e.kind === 'elite'
                  ? 220
                  : e.kind === 'brute'
                    ? 85
                    : 45;
            s.score += pts * (1 + Math.floor(s.wave / 4) * 0.25);
            if (e.kind === 'boss') {
              s.orbs.push({ x: e.x - 16, y: e.y, type: 'red', value: 1, r: 9 });
              s.orbs.push({ x: e.x + 16, y: e.y, type: 'red', value: 1, r: 9 });
              s.orbs.push({ x: e.x, y: e.y + 12, type: 'medkit', value: 24, r: 9.5 });
            } else if (e.kind === 'elite') {
              s.orbs.push({ x: e.x, y: e.y, type: 'red', value: 1, r: 8.5 });
            }
            spawnParticles(e.x, e.y, '#f97316', e.kind === 'boss' ? 28 : 5, 190);
          }
          s.enemies = [];
          s.banner = {
            title: '💥 ТАНК ВЗОРВАЛСЯ // ОРДА ПОЛНОСТЬЮ УНИЧТОЖЕНА!',
            subtitle: 'Вы вернулись в пеший бой — продолжаем зачистку сектора!',
            tone: 'baibak',
            life: 4.0,
          };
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

        if (ts.timer >= ts.maxTimer) {
          s.tankScene = null;
        }
        return;
      }

      // Событие 5-й волны: мутанты резко тормозят -> «НУ НАХЕР» -> уходят -> маленький мутантик «Синяя или Красная?»
      if (s.pillScene && s.pillScene.active) {
        const ps = s.pillScene;
        ps.timer += dt;

        if (ps.stage === 'freeze' && ps.timer >= 1.55) {
          ps.stage = 'flee';
          s.projectiles = s.projectiles.filter((pr) => !pr.isEnemy);
          s.pools = s.pools.filter((pl) => !pl.isEnemy);
          s.banner = {
            title: '🏃 ВСЕ МУТАНТЫ: «НУ НАХЕР!» — И ДРУЖНО УШЛИ!',
            subtitle: 'Толпа разбегается прочь с арены...',
            tone: 'warning',
            life: 2.2,
          };
          tapeSynth.playClick(380);
        }

        if (ps.stage === 'flee') {
          for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
            const e = s.enemies[i];
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            e.x += Math.cos(ang) * 380 * dt;
            e.y += Math.sin(ang) * 380 * dt;
            if (Math.hypot(e.x - p.x, e.y - p.y) > 560) {
              s.enemies.splice(i, 1);
            }
          }
          if (ps.timer >= 3.15) {
            s.enemies = [];
            ps.stage = 'approach';
            const enterAng = Math.random() * Math.PI * 2;
            const mx = Math.max(50, Math.min(WORLD_W - 50, p.x + Math.cos(enterAng) * 230));
            const my = Math.max(50, Math.min(WORLD_H - 50, p.y + Math.sin(enterAng) * 230));
            ps.miniMutant = {
              x: mx,
              y: my,
              aimAngle: Math.atan2(p.y - my, p.x - mx),
            };
            s.banner = {
              title: '💊 ИЗ ТЕНИ ПОДБЕГАЕТ ОДИН МАЛЕНЬКИЙ МУТАНТИК...',
              subtitle: '«Постой, стаговец... есть вопрос.»',
              tone: 'baibak',
              life: 2.5,
            };
          }
        }

        if (ps.stage === 'approach' && ps.miniMutant) {
          const m = ps.miniMutant;
          const dx = p.x - m.x;
          const dy = p.y - m.y;
          const dist = Math.hypot(dx, dy);
          m.aimAngle = Math.atan2(dy, dx);
          if (dist > 46) {
            m.x += (dx / dist) * 185 * dt;
            m.y += (dy / dist) * 185 * dt;
          } else {
            openPillModal();
            return;
          }
        }

        for (let i = s.texts.length - 1; i >= 0; i -= 1) {
          const txt = s.texts[i];
          txt.y += txt.vy * dt;
          txt.life -= dt;
          if (txt.life <= 0) s.texts.splice(i, 1);
        }
        return;
      }

      if (s.elapsedSec < 0.1 && s.enemies.length === 0) {
        for (let k = 0; k < 14; k += 1) {
          spawnMutant(k % 4 === 0 ? 'runner' : 'walker');
        }
      }

      // Weapon Crate Drops on the map
      s.weaponSpawnTimer -= dt;
      if (s.weaponSpawnTimer <= 0) {
        s.weaponSpawnTimer = 19;
        spawnWeaponBox();
      }

      // Wave progression (paused while looking around on empty map after Blue Pill)
      if (!s.emptySearch || s.emptySearch.returning) {
        s.waveTimer -= dt;
      }
      if (s.waveTimer <= 0) {
        if (s.blackoutWave16) {
          s.blackoutWave16 = false;
          s.orbs.push({
            x: Math.max(45, Math.min(WORLD_W - 45, p.x + 28)),
            y: Math.max(45, Math.min(WORLD_H - 45, p.y - 24)),
            type: 'red',
            value: 1,
            r: 9.5,
          });
          s.banner = {
            title: '💡 СВЕТ В БЛОКЕ «АЛЬФА» ВОССТАНОВЛЕН!',
            subtitle: 'Награда за выживание в темноте: красный мутаген сброшен рядом!',
            tone: 'baibak',
            life: 4.0,
          };
        }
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

      // 👻 Волна 15 — Мини-босс П-0945 «ПРИЗРАК» (телепортирующийся мутант из лора!)
      if (
        s.wave === 15 &&
        !s.ghostSpawned15 &&
        WAVE_DURATION_SEC - s.waveTimer >= 3.5 &&
        !s.emptySearch?.active
      ) {
        s.ghostSpawned15 = true;
        const ang = Math.random() * Math.PI * 2;
        const gx = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(ang) * 280));
        const gy = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(ang) * 280));
        const gHp = 1150 + s.wave * 95;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: gx,
          y: gy,
          r: 28,
          hp: gHp,
          maxHp: gHp,
          speed: 126,
          damage: 34,
          kind: 'boss',
          tag: '👻 П-0945 «ПРИЗРАК» (КАМЕРА И-06)',
          bossVariant: 'phantom',
          burnTimer: 0,
          burnDps: 0,
          slowTimer: 0,
          hitFlash: 0,
          shootCd: 2.4,
          dashCd: 3.4,
          dashTimer: 0,
          dashVx: 0,
          dashVy: 0,
          barkText: 'Я ЗДЕСЬ... И Я УЖЕ СЗАДИ!',
          barkTimer: 4.0,
        });
        s.banner = {
          title: '👻 ВНИМАНИЕ: СБЕЖАЛ П-0945 «ПРИЗРАК»!',
          subtitle: 'Телепортируется сквозь стены! С него падают 2 красные сферы!',
          tone: 'boss',
          life: 4.5,
        };
        tapeSynth.playCriticalAlarm();
      }

      // 🌑 Волна 16 — БЛЭКАУТ В БЛОКЕ «АЛЬФА» (фонарик + светящиеся глаза + ×1.5 XP!)
      if (s.wave === 16 && !s.blackoutWave16 && !s.emptySearch?.active) {
        s.blackoutWave16 = true;
        s.banner = {
          title: '🌑 БЛЭКАУТ В БЛОКЕ «АЛЬФА»! (×1.5 ОПЫТА!)',
          subtitle: 'Освещение отказало! Работает только наствольный фонарь — переживите 23 сек. за красный мутаген!',
          tone: 'warning',
          life: 5.0,
        };
        tapeSynth.playAlertBeep();
      }

      // Boss every 3 waves (3: Гипертроф, 6: Симбионт, 9: БАЙБАК-ПРЕДАТЕЛЬ!) + Red Elites (О-13 Голем)
      if (s.wave % 3 === 0 && s.bossSpawnedForWave < s.wave) {
        s.bossSpawnedForWave = s.wave;
        spawnMutant('boss');
        if (s.wave === 9) {
          if (s.baibakAlly.active) {
            s.baibakAlly.active = false;
            spawnParticles(s.baibakAlly.x, s.baibakAlly.y, '#dc2626', 24, 180);
          }
          s.banner = {
            title: '☠ ПРОТОКОЛ «ГРЕХ» // ПРЕДАТЕЛЬСТВО БАЙБАКА!',
            subtitle: '«Спасибо за зачистку комплекса, стаговец. Теперь твоя очередь лечь в камеру.»',
            tone: 'boss',
            life: 6.0,
          };
          s.shakeTimer = 0.45;
          s.shakeMag = 7;
          tapeSynth.playCriticalAlarm();
        } else {
          const bossLabel =
            s.wave === 3
              ? 'П-0945 «ГИПЕРТРОФ» (КАМЕРА И-06)'
              : s.wave === 6
                ? 'О-15 «СИМБИОНТ» (СУБЪЕКТ 88)'
                : 'ПРОРЫВ СВЕРХЪЕСТЕСТВЕННОГО ОБЪЕКТА';
          s.banner = {
            title: `⚠ ПРОРЫВ КАМЕРЫ // ${bossLabel}`,
            subtitle: 'Угроза 3-го уровня допуска! Держите дистанцию и маневрируйте.',
            tone: 'boss',
            life: 4.5,
          };
          tapeSynth.playAlertBeep();
        }
      }

      // Предупреждение: «БайБак следит за вами...» перед появлением на волнах 2, 4, 6, 8
      if (
        s.wave < 9 &&
        s.wave % 2 === 0 &&
        !s.baibakAlly.active &&
        !s.baibakAlly.spawnedWaves.includes(s.wave) &&
        !s.baibakWarningWaves.includes(s.wave)
      ) {
        s.baibakWarningWaves.push(s.wave);
        s.banner = {
          title: '👁️ БАЙБАК СЛЕДИТ ЗА ВАМИ...',
          subtitle: 'В тенях Блока «Альфа» мелькнул силуэт BIO-SIN01. Скоро он вмешается в бой.',
          tone: 'warning',
          life: 4.5,
        };
        s.texts.push({
          x: p.x,
          y: p.y - 46,
          vy: -14,
          text: '👁️ БайБак следит за вами...',
          color: '#facc15',
          life: 2.2,
        });
        tapeSynth.playClick(340);
      }

      // Предвестие предательства за 4 секунды до 9-й волны
      if (
        s.wave === 8 &&
        s.waveTimer <= 4.0 &&
        !s.baibakWarningWaves.includes(9)
      ) {
        s.baibakWarningWaves.push(9);
        s.banner = {
          title: '👁️ БАЙБАК СЛЕДИТ ЗА ВАМИ... НО ОН БОЛЬШЕ НЕ СОЮЗНИК',
          subtitle: 'Взгляд BIO-SIN01 налился кровью. Готовьтесь к 9-й волне!',
          tone: 'warning',
          life: 4.2,
        };
        tapeSynth.playAlertBeep();
      }

      // Союзник «БайБак» приходит на помощь на волнах 2, 4, 6, 8 (до предательства на 9-й)
      if (
        s.wave < 9 &&
        s.wave % 2 === 0 &&
        !s.baibakAlly.active &&
        !s.baibakAlly.spawnedWaves.includes(s.wave) &&
        (WAVE_DURATION_SEC - s.waveTimer >= 4.2 || s.enemies.length >= 16)
      ) {
        s.baibakAlly.spawnedWaves.push(s.wave);
        const enterAng = Math.random() * Math.PI * 2;
        const bx = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(enterAng) * 165));
        const by = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(enterAng) * 165));
        s.baibakAlly.active = true;
        s.baibakAlly.x = bx;
        s.baibakAlly.y = by;
        s.baibakAlly.life = s.baibakAlly.maxLife;
        s.baibakAlly.attackCd = 0.1;
        s.baibakAlly.pulseCd = 1.2;
        s.baibakAlly.shootCd = 0.12;
        s.baibakAlly.dashCd = 0.3;
        s.baibakAlly.dashTimer = 0;
        s.baibakAlly.dashVx = 0;
        s.baibakAlly.dashVy = 0;
        s.rings.push({
          x: bx,
          y: by,
          r: 12,
          maxR: 130,
          color: '#dc2626',
          life: 0.45,
          maxLife: 0.45,
        });
        spawnParticles(bx, by, '#f59e0b', 22, 170);
        tapeSynth.playTabSwitch();

        const allyLine =
          s.wave === 2
            ? '«Я помогу расчистить этот сектор... пока. Держись подальше от моей добычи, стаговец.»'
            : s.wave === 4
              ? '«Хех... эти твари слишком слабы. Прикрою тебя, оперативник.»'
              : s.wave === 6
                ? '«Не сдохни раньше девятой, боец. Я снова выйду помочь... пока.»'
                : '«Последний раз прикрываю тебя. Скоро поговорим без свидетелей...»';
        s.banner = {
          title: '⚡ БАЙБАК ПРИШЁЛ НА ПОМОЩЬ! // BIO-SIN01',
          subtitle: allyLine,
          tone: 'baibak',
          life: 4.8,
        };
      }

      // Протокол эскалации при 12+ уровне или 10+ волне: толпа сжимается, но выходят Апексы и усиленная элита
      const highThreat = s.wave >= 10 || p.level >= 12;
      if (highThreat && !s.escalationBannerShown) {
        s.escalationBannerShown = true;
        s.banner = {
          title: '☣️ ПРОТОКОЛ ЭСКАЛАЦИИ // ОРДА СЖАТА — МУТАНТЫ В РАЗЫ СИЛЬНЕЕ!',
          subtitle:
            'Слабых стай больше нет: на охоту выходят бронированные Апекс-мутанты и усиленная элита О-13!',
          tone: 'boss',
          life: 5.5,
        };
        tapeSynth.playCriticalAlarm();
      }

      const targetElites =
        s.wave >= 2
          ? highThreat
            ? 4 + Math.floor(s.wave / 5)
            : s.wave >= 6
              ? 2
              : 1
          : 0;
      if (s.elitesSpawnedForWave < targetElites && Math.random() < dt * (highThreat ? 0.22 : 0.085)) {
        s.elitesSpawnedForWave += 1;
        spawnMutant('elite', highThreat && Math.random() < 0.45);
      }

      // Гарантированный резервный сброс Ядерной кнопки на 3 и 6 волне (если ещё не выпала с мобов)
      if (
        (s.wave === 3 || s.wave === 6) &&
        !s.nukeSpawnedWaves.includes(s.wave) &&
        WAVE_DURATION_SEC - s.waveTimer >= 6.5 &&
        !s.orbs.some((o) => o.type === 'nuke')
      ) {
        s.nukeSpawnedWaves.push(s.wave);
        const ang = Math.random() * Math.PI * 2;
        const nx = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(ang) * 190));
        const ny = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(ang) * 190));
        s.orbs.push({ x: nx, y: ny, type: 'nuke', value: 1, r: 12 });
        s.texts.push({
          x: p.x,
          y: p.y - 48,
          vy: -16,
          text: '☢️ СБРОШЕНА ЯДЕРНАЯ КНОПКА!',
          color: '#facc15',
          life: 2.1,
        });
        tapeSynth.playTabSwitch();
      }

      // Событие 5-й волны: запускается через ~4с на 5-й волне, когда есть мутанты на арене
      if (
        s.wave === 5 &&
        !s.pillWaveTriggered &&
        !s.nukeScene &&
        !s.tankScene &&
        WAVE_DURATION_SEC - s.waveTimer >= 4.0 &&
        s.enemies.length >= 6
      ) {
        s.pillWaveTriggered = true;
        s.pillScene = {
          active: true,
          stage: 'freeze',
          timer: 0,
          miniMutant: null,
        };
        s.banner = {
          title: '👀 ВСЕ МУТАНТЫ РЕЗКО ОСТАНОВИЛИСЬ: «НУ НАХЕР...»',
          subtitle: 'Орда переглядывается и собирается сваливать...',
          tone: 'warning',
          life: 2.0,
        };
        tapeSynth.playClick(420);
        return;
      }

      // Состояние после Синей таблетки: пустая карта -> крики «Эу, вы где?» -> постепенный возврат с «Да хватит на нас ОРАТЬ!»
      if (s.emptySearch && s.emptySearch.active) {
        const es = s.emptySearch;
        es.timer += dt;

        if (es.fleeingMini) {
          es.fleeingMini.life -= dt;
          es.fleeingMini.x += Math.cos(es.fleeingMini.aimAngle) * 340 * dt;
          es.fleeingMini.y += Math.sin(es.fleeingMini.aimAngle) * 340 * dt;
          if (es.fleeingMini.life <= 0) {
            es.fleeingMini = null;
          }
        }

        if (!es.returning) {
          es.shoutCd -= dt;
          if (es.shoutCd <= 0) {
            es.shoutCd = 1.45;
            const shouts = [
              'ЭУ, ВЫ ГДЕ?!',
              'ЕСТЬ КТО ТУТ?!',
              'АУУУУ!!',
              'ЭЙ, ВЫ КУДА ДЕЛИСЬ?! АУУУ!',
            ];
            const phrase = shouts[es.shoutIndex % shouts.length];
            es.shoutIndex += 1;
            s.texts.push({
              x: p.x,
              y: p.y - 34,
              vy: -16,
              text: phrase,
              color: '#60a5fa',
              life: 1.5,
            });
            tapeSynth.playClick(760);
          }
          if (es.timer >= 6.0) {
            es.returning = true;
            es.returnSpawnCd = 0.05;
            s.banner = {
              title: '😡 МУТАНТЫ ВОЗВРАЩАЮТСЯ: «ДА ХВАТИТ НА НАС ОРАТЬ!!»',
              subtitle: 'Из темноты по чуть-чуть начинают выбегать разозлённые мутанты!',
              tone: 'warning',
              life: 4.5,
            };
            tapeSynth.playAlertBeep();
          }
        } else {
          es.returnSpawnCd -= dt;
          if (es.returnSpawnCd <= 0) {
            es.returnSpawnCd = 0.95;
            const waveChunk = es.timer < 7.8 ? 3 : 5;
            const replies = [
              'ДА ХВАТИТ НА НАС ОРАТЬ!!',
              'МЫ ТУТ, ХВАТИТ ОРАТЬ!',
              'ЗАЕБАЛ ОРАТЬ, ИДЁМ МЫ!',
              'ОГЛОХНУТЬ МОЖНО, БЛЯ!',
            ];
            for (let k = 0; k < waveChunk; k += 1) {
              spawnMutant(k % 3 === 0 ? 'runner' : 'walker');
              const lastE = s.enemies[s.enemies.length - 1];
              if (lastE) {
                lastE.barkText = replies[(lastE.id + k) % replies.length];
                lastE.barkTimer = 2.8;
              }
            }
          }
          if (es.timer >= 10.2) {
            s.emptySearch = null;
          }
        }
      }

      // Compact Quality-Over-Quantity Spawning (paused during emptySearch after Blue Pill)
      if (!s.emptySearch?.active) {
        s.spawnTimer -= dt;
        const maxEnemiesOnMap = highThreat
          ? Math.min(72, 46 + Math.floor(s.wave * 1.2))
          : Math.min(95, 38 + s.wave * 7);
        if (s.spawnTimer <= 0 && s.enemies.length < maxEnemiesOnMap) {
          const batch = highThreat
            ? Math.min(4, 2 + Math.floor(s.wave / 8))
            : Math.min(7, 3 + Math.floor(s.wave * 0.6));
          for (let i = 0; i < batch; i += 1) {
            const roll = Math.random();
            let kind: MutantKind = 'walker';
            if (highThreat) {
              // После 10 волны / 12 уровня почти нет слабых walker — спавнятся тяжёлые, стрелки и элита
              if (roll < 0.15) kind = 'elite';
              else if (roll < 0.26) kind = 'smoke';
              else if (roll < 0.45) kind = 'brute';
              else if (roll < 0.61) kind = 'spine';
              else if (roll < 0.77) kind = 'acid';
              else if (roll < 0.90) kind = 'frost';
              else if (roll < 0.96) kind = 'runner';
              else kind = 'walker';
            } else {
              if (s.wave >= 6 && roll < 0.1) kind = 'smoke';
              else if (s.wave >= 5 && roll < 0.21) kind = 'frost';
              else if (s.wave >= 4 && roll < 0.31) kind = 'spine';
              else if (s.wave >= 3 && roll < 0.46) kind = 'acid';
              else if (s.wave >= 3 && roll < 0.6) kind = 'brute';
              else if (s.wave >= 2 && roll < 0.78) kind = 'runner';
            }
            spawnMutant(kind);
          }
          s.spawnTimer = highThreat
            ? Math.max(0.32, 0.56 - s.wave * 0.014)
            : Math.max(0.2, 0.52 - s.wave * 0.035);
        }
      }

      // 📞 Звонок в штаб при низком HP (<= 24%, 1 раз за забег) -> с неба падает холодильник «Саратов» на толпу!
      if (
        !s.fridgeUsed &&
        p.hp > 0 &&
        p.hp <= p.maxHp * 0.24 &&
        s.tank.state !== 'driving' &&
        !s.emptySearch?.active &&
        s.enemies.length > 0
      ) {
        s.fridgeUsed = true;
        let target = s.enemies[0];
        let bestCluster = -1;
        for (const cand of s.enemies) {
          if (Math.hypot(cand.x - p.x, cand.y - p.y) > 360) continue;
          let cnt = 0;
          for (const other of s.enemies) {
            if (Math.hypot(other.x - cand.x, other.y - cand.y) <= 130) cnt += 1;
          }
          if (cnt > bestCluster) {
            bestCluster = cnt;
            target = cand;
          }
        }
        s.fallingFridge = {
          active: true,
          timer: 0,
          targetX: target.x,
          targetY: target.y,
          impacted: false,
        };
        s.banner = {
          title: '📞 ШТАБ, ТУТ ПИЗДЕЦ! — «ДЕРЖИСЬ, СБРАСЫВАЕМ ГРУЗ!»',
          subtitle: 'С неба на орду летит армейский холодильник «Саратов»...',
          tone: 'warning',
          life: 3.2,
        };
        s.texts.push({
          x: p.x,
          y: p.y - 36,
          vy: -16,
          text: '📞 ШТАБ, ТУТ ПИЗДЕЦ!',
          color: '#facc15',
          life: 1.6,
        });
        tapeSynth.playAlertBeep();
      }

      if (s.fallingFridge && s.fallingFridge.active) {
        const ff = s.fallingFridge;
        ff.timer += dt;
        if (ff.timer >= 0.9 && !ff.impacted) {
          ff.impacted = true;
          const fridgeR = 165;
          s.shakeTimer = 0.45;
          s.shakeMag = 8;
          s.rings.push({
            x: ff.targetX,
            y: ff.targetY,
            r: 18,
            maxR: fridgeR,
            color: '#e2e8f0',
            life: 0.45,
            maxLife: 0.45,
          });
          spawnParticles(ff.targetX, ff.targetY, '#bae6fd', 22, 210);
          s.texts.push({
            x: ff.targetX,
            y: ff.targetY - 28,
            vy: -18,
            text: '🧊 *ХРЯСЬ!* ХОЛОДИЛЬНИК!',
            color: '#e0f2fe',
            life: 1.8,
          });
          for (const e of s.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - ff.targetX, e.y - ff.targetY) <= fridgeR + e.r) {
              damageEnemy(e, e.kind === 'boss' ? 320 : 850, true, '#38bdf8');
              if (e.hp <= 0) s.extraStats.fridgeKills += 1;
              spawnGoreBurst(e.x, e.y, 4);
            }
          }
          tapeSynth.playCriticalAlarm();
        }
        if (ff.timer >= 2.2) {
          s.fallingFridge = null;
        }
      }

      // 🛵 Доставка еды в Блок «Альфа» на 7-й волне
      if (
        s.wave === 7 &&
        !s.courierSpawned &&
        WAVE_DURATION_SEC - s.waveTimer >= 4.2 &&
        !s.emptySearch?.active
      ) {
        s.courierSpawned = true;
        const fromLeft = Math.random() < 0.5;
        const cx = Math.max(40, p.x - (fromLeft ? 430 : -430));
        const cy = Math.max(60, Math.min(WORLD_H - 60, p.y + (Math.random() - 0.5) * 140));
        const exitX = Math.max(30, Math.min(WORLD_W - 30, p.x + (fromLeft ? 480 : -480)));
        s.courier = {
          active: true,
          x: cx,
          y: cy,
          targetX: p.x,
          targetY: p.y,
          exitX,
          exitY: cy,
          dropped: false,
          aimAngle: Math.atan2(p.y - cy, p.x - cx),
        };
        s.banner = {
          title: '🛵 ДОСТАВКА ЕДЫ В БЛОК «АЛЬФА»!',
          subtitle: 'Курьер: «ДОСТАВКА! ПОСТОРОНИСЬ, БЛЯ!»',
          tone: 'baibak',
          life: 4.0,
        };
        tapeSynth.playTabSwitch();
      }

      if (s.courier && s.courier.active) {
        const cr = s.courier;
        if (!cr.dropped) {
          cr.targetX = p.x;
          cr.targetY = p.y;
        }
        const tx = cr.dropped ? cr.exitX : cr.targetX;
        const ty = cr.dropped ? cr.exitY : cr.targetY;
        const dx = tx - cr.x;
        const dy = ty - cr.y;
        const d = Math.hypot(dx, dy) || 1;
        cr.aimAngle = Math.atan2(dy, dx);
        cr.x += (dx / d) * 370 * dt;
        cr.y += (dy / d) * 370 * dt;

        // Сбивает мутантов на пути!
        for (const e of s.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - cr.x, e.y - cr.y) <= e.r + 22) {
            damageEnemy(e, 140, true, '#facc15');
            const ka = Math.atan2(e.y - cr.y, e.x - cr.x);
            e.x += Math.cos(ka) * 42;
            e.y += Math.sin(ka) * 42;
          }
        }

        if (!cr.dropped && d <= 44) {
          cr.dropped = true;
          s.orbs.push({ x: p.x + 22, y: p.y + 12, type: 'pizza', value: 1, r: 11 });
          s.texts.push({
            x: cr.x,
            y: cr.y - 28,
            vy: -18,
            text: 'ПЯТЬ ЗВЁЗД ПОСТАВЬ, БРАТ! 🍕',
            color: '#facc15',
            life: 2.2,
          });
          tapeSynth.playClick(980);
        } else if (cr.dropped && d <= 26) {
          s.courier = null;
        }
      }

      // 🚬 Перекур у мутантов (случайно на волнах >= 4)
      if (s.wave >= 4 && !s.emptySearch?.active && s.discoTimer <= 0) {
        s.smokeBreakCd -= dt;
        if (s.smokeBreakCd <= 0 && s.enemies.length >= 14) {
          s.smokeBreakCd = 32;
          let count = 0;
          const smokeLines = ['Заебался бегать...', 'Огоньку не будет?', 'Перекур, пацаны!'];
          for (const e of s.enemies) {
            if (e.kind === 'boss') continue;
            if (Math.random() < 0.58) {
              e.smokeTimer = 3.2;
              if (count < 4) {
                e.barkText = smokeLines[count % smokeLines.length];
                e.barkTimer = 2.6;
              }
              count += 1;
            } else if (count === 0) {
              e.barkText = 'КАКОЙ ПЕРЕРЫВ, РАБОТАЕМ!';
              e.barkTimer = 2.4;
            }
          }
          s.banner = {
            title: '🚬 ПЕРЕРЫВ НА ПЕРЕКУР?!',
            subtitle: 'Мутанты: «Пацаны, 3 секунды перекур!» — но самые отбитые всё равно бегут.',
            tone: 'warning',
            life: 3.4,
          };
        }
      }

      // 🦢 Боевой гусь S.T.A.G. с ножом в клюве
      if (s.wave >= 3 && !s.goose && !s.baibakAlly.active && !s.emptySearch?.active) {
        s.gooseCd -= dt;
        if (s.gooseCd <= 0 && s.enemies.length >= 10) {
          s.gooseCd = 28;
          s.goose = {
            active: true,
            x: Math.max(40, Math.min(WORLD_W - 40, p.x + (Math.random() < 0.5 ? -140 : 140))),
            y: Math.max(40, Math.min(WORLD_H - 40, p.y)),
            aimAngle: 0,
            life: 12.0,
            attackCd: 0.1,
          };
          s.banner = {
            title: '🦢 БОЕВОЙ ГУСЬ S.T.A.G. ВЫШЕЛ НА ОХОТУ!',
            subtitle: 'Гусь с ножом в клюве: «ШШШШ, СУКИ!!»',
            tone: 'baibak',
            life: 3.8,
          };
          s.texts.push({
            x: s.goose.x,
            y: s.goose.y - 24,
            vy: -16,
            text: 'ШШШШ, СУКИ! 🔪',
            color: '#f8fafc',
            life: 1.8,
          });
          tapeSynth.playTabSwitch();
        }
      }

      if (s.goose && s.goose.active) {
        const g = s.goose;
        g.life -= dt;
        g.attackCd -= dt;
        let gTarget: Enemy | null = null;
        let gBest = Infinity;
        for (const e of s.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - g.x, e.y - g.y);
          if (d < gBest) {
            gBest = d;
            gTarget = e;
          }
        }
        if (gTarget) {
          const dx = gTarget.x - g.x;
          const dy = gTarget.y - g.y;
          const dist = Math.hypot(dx, dy) || 1;
          g.aimAngle = Math.atan2(dy, dx);
          g.x = Math.max(24, Math.min(WORLD_W - 24, g.x + (dx / dist) * 340 * dt));
          g.y = Math.max(24, Math.min(WORLD_H - 24, g.y + (dy / dist) * 340 * dt));
          if (g.attackCd <= 0 && dist <= 38 + gTarget.r) {
            g.attackCd = 0.24;
            damageEnemy(gTarget, 115 + s.wave * 24, true, '#f8fafc');
            if (gTarget.hp <= 0) s.extraStats.gooseKills += 1;
            spawnGoreBurst(gTarget.x, gTarget.y, 3);
            if (!gTarget.barkTimer && Math.random() < 0.45) {
              gTarget.barkText = Math.random() < 0.5 ? 'УБЕРИТЕ ЭТУ ТВАРЬ!!' : 'ОН С НОЖОМ, БЛЯ!!';
              gTarget.barkTimer = 1.6;
            }
          }
        }
        if (g.life <= 0) {
          s.texts.push({
            x: g.x,
            y: g.y - 22,
            vy: -16,
            text: 'ГА-ГА! (УШЁЛ)',
            color: '#e2e8f0',
            life: 1.3,
          });
          s.goose = null;
        }
      }

      // 🛢️ Интерактивные бочки/баллоны на карте (топливные, крио, электро)
      if (!s.emptySearch?.active) {
        s.propSpawnCd -= dt;
        if (s.propSpawnCd <= 0 && s.props.length < 6) {
          s.propSpawnCd = 11.5;
          const kinds: MapProp['kind'][] = ['fuel', 'cryo', 'tesla'];
          const ang = Math.random() * Math.PI * 2;
          const d = 170 + Math.random() * 210;
          const px = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(ang) * d));
          const py = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(ang) * d));
          s.props.push({
            id: s.nextDropId++,
            x: px,
            y: py,
            kind: kinds[Math.floor(Math.random() * kinds.length)],
            r: 15,
          });
        }
      }

      // 🔧 Авто-турель Инженера S.T.A.G.
      if (s.turret) {
        const tur = s.turret;
        tur.life -= dt;
        tur.shootCd -= dt;
        if (tur.life <= 0) {
          s.turret = null;
        } else if (tur.shootCd <= 0 && s.enemies.length > 0) {
          let tBest: Enemy | null = null;
          let tDist = 420;
          for (const e of s.enemies) {
            const d = Math.hypot(e.x - tur.x, e.y - tur.y);
            if (d < tDist) {
              tDist = d;
              tBest = e;
            }
          }
          if (tBest) {
            tur.shootCd = 0.14;
            tur.aimAngle = Math.atan2(tBest.y - tur.y, tBest.x - tur.x);
            const tDmg = (26 + s.wave * 4.5) * p.damageMult;
            damageEnemy(tBest, tDmg, false, '#38bdf8');
            if (tBest.hp <= 0) s.extraStats.turretKills += 1;
            s.bolts.push({
              points: [
                { x: tur.x + Math.cos(tur.aimAngle) * 16, y: tur.y + Math.sin(tur.aimAngle) * 16 },
                { x: tBest.x, y: tBest.y },
              ],
              color: '#38bdf8',
              life: 0.08,
              width: 2.2,
            });
            spawnParticles(tBest.x, tBest.y, '#7dd3fc', 2, 70);
          }
        }
      }

      // 📋 Волна 12 — Инспекция СЭС!
      if (
        s.wave === 12 &&
        !s.sesSpawned &&
        WAVE_DURATION_SEC - s.waveTimer >= 4.0 &&
        !s.emptySearch?.active
      ) {
        s.sesSpawned = true;
        const ang = Math.random() * Math.PI * 2;
        const ix = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(ang) * 260));
        const iy = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(ang) * 260));
        const sesHp = 440 + s.wave * 38;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: ix,
          y: iy,
          r: 17,
          hp: sesHp,
          maxHp: sesHp,
          speed: 108,
          damage: 14,
          kind: 'elite',
          tag: '📋 ИНСПЕКТОР СЭС',
          burnTimer: 0,
          burnDps: 0,
          slowTimer: 0,
          hitFlash: 0,
          shootCd: 99,
          dashCd: 99,
          dashTimer: 0,
          dashVx: 0,
          dashVy: 0,
          barkText: 'ГДЕ САНКНИЖКА, БЛЯ?!',
          barkTimer: 4.0,
          isSesInspector: true,
          sesLife: 12.0,
        });
        s.banner = {
          title: '📋 ВНИМАНИЕ: ПРОВЕРКА СЭС В БЛОКЕ «АЛЬФА»!',
          subtitle: 'Успейте прихлопнуть инспектора за 12 секунд — с него чемодан с 2 красными сферами!',
          tone: 'warning',
          life: 4.5,
        };
        tapeSynth.playAlertBeep();
      }

      // 🛒 Волна 14 — Чёрная пятница на складе S.T.A.G.!
      if (
        s.wave === 14 &&
        !s.blackFridaySpawned &&
        WAVE_DURATION_SEC - s.waveTimer >= 3.5 &&
        !s.emptySearch?.active
      ) {
        s.blackFridaySpawned = true;
        const saleWeapons: WeaponId[] = ['saiga', 'pkm', 'vss', 'm4a1', 'ak74'];
        for (let k = 0; k < 3; k += 1) {
          const ang = (k * Math.PI * 2) / 3;
          s.weaponDrops.push({
            id: s.nextDropId++,
            x: Math.max(50, Math.min(WORLD_W - 50, p.x + Math.cos(ang) * 95)),
            y: Math.max(50, Math.min(WORLD_H - 50, p.y + Math.sin(ang) * 95)),
            weaponId: saleWeapons[Math.floor(Math.random() * saleWeapons.length)],
            life: 24,
          });
        }
        s.orbs.push({ x: p.x - 40, y: p.y + 30, type: 'medkit', value: 30, r: 9.5 });
        s.orbs.push({ x: p.x + 40, y: p.y - 30, type: 'disco', value: 1, r: 10.5 });
        s.orbs.push({ x: p.x - 45, y: p.y - 25, type: 'energy', value: 1, r: 10.5 });
        const saleLines = ['МОЁ!!', 'ПО СКИДКЕ!!', 'Я ПЕРВЫЙ ЗАНИМАЛ!!'];
        for (let r = 0; r < 14; r += 1) {
          spawnMutant('runner');
          const last = s.enemies[s.enemies.length - 1];
          if (last) {
            last.barkText = saleLines[r % saleLines.length];
            last.barkTimer = 3.0;
          }
        }
        s.banner = {
          title: '🛒 ЧЁРНАЯ ПЯТНИЦА НА СКЛАДЕ S.T.A.G.!!',
          subtitle: 'Вокруг сброшен лут по скидке — со всех сторон бегут покупатели!',
          tone: 'baibak',
          life: 4.5,
        };
        tapeSynth.playTabSwitch();
      }

      // 🚁 Волна 20 — Вертолёт эвакуации S.T.A.G. (выбор игрока!)
      if (
        s.wave === 20 &&
        !s.evacSpawned &&
        WAVE_DURATION_SEC - s.waveTimer >= 5.0 &&
        !s.emptySearch?.active
      ) {
        s.evacSpawned = true;
        openEvacModal();
        return;
      }

      // Проверка активации эволюции оружия (уведомление 1 раз)
      const activeSyn = getWeaponSynergy(p.weaponId, s.redPowers, s.fusions, s.statLvls);
      if (activeSyn && !s.evolvedAnnounced.includes(activeSyn.id)) {
        s.evolvedAnnounced.push(activeSyn.id);
        s.banner = {
          title: `⚡ ЭВОЛЮЦИЯ ОРУЖИЯ: ${activeSyn.name}!`,
          subtitle: 'Синергия ствола и боевого модуля активирована — максимальная мощь!',
          tone: 'baibak',
          life: 4.2,
        };
        s.texts.push({
          x: p.x,
          y: p.y - 36,
          vy: -16,
          text: `⚡ ${activeSyn.name}!`,
          color: activeSyn.color,
          life: 2.0,
        });
        tapeSynth.playTabSwitch();
      }

      // Сброс прочного Танка S.T.A.G. на 10-й и 18-й волне
      if (
        (s.wave === 10 || s.wave === 18) &&
        !s.tankSpawnedWaves.includes(s.wave) &&
        s.tank.state === 'none' &&
        !s.tankScene
      ) {
        s.tankSpawnedWaves.push(s.wave);
        const ang = Math.random() * Math.PI * 2;
        const tx = Math.max(85, Math.min(WORLD_W - 85, p.x + Math.cos(ang) * 165));
        const ty = Math.max(85, Math.min(WORLD_H - 85, p.y + Math.sin(ang) * 165));
        s.tank = {
          state: 'parked',
          x: tx,
          y: ty,
          bodyAngle: 0,
          turretAngle: 0,
          hp: 900,
          maxHp: 900,
          cannonCd: 0,
          mgCd: 0,
          recoil: 0,
          muzzleFlash: 0,
          trackTimer: 0,
          ramCd: 0,
        };
        s.rings.push({
          x: tx,
          y: ty,
          r: 18,
          maxR: 150,
          color: '#10b981',
          life: 0.5,
          maxLife: 0.5,
        });
        s.banner = {
          title: `🛡️ ПОДКРЕПЛЕНИЕ S.T.A.G. // СБРОШЕН ТАНК (ВОЛНА ${s.wave})`,
          subtitle: 'Подойдите к танку, чтобы сесть внутрь — давите орду и разносите из пушки!',
          tone: 'baibak',
          life: 5.0,
        };
        s.texts.push({
          x: p.x,
          y: p.y - 46,
          vy: -16,
          text: '🛡️ СБРОШЕН ТАНК!',
          color: '#34d399',
          life: 2.2,
        });
        tapeSynth.playTabSwitch();
      }

      // Живые реплики и подколы мутантов («МОООЗГИИИИИ!», матерные выкрики)
      for (const e of s.enemies) {
        if (e.barkTimer && e.barkTimer > 0) {
          e.barkTimer -= dt;
          if (e.barkTimer <= 0) e.barkText = undefined;
        }
      }
      s.barkCd -= dt;
      if (s.barkCd <= 0 && s.enemies.length > 0) {
        s.barkCd = 1.35 + Math.random() * 1.1;
        const activeBarks = s.enemies.filter((e) => (e.barkTimer ?? 0) > 0).length;
        if (activeBarks < 3) {
          const nearby = s.enemies.filter(
            (e) =>
              e.hp > 0 &&
              !(e.barkTimer && e.barkTimer > 0) &&
              Math.hypot(e.x - p.x, e.y - p.y) <= 430
          );
          if (nearby.length > 0) {
            const speaker = nearby[Math.floor(Math.random() * nearby.length)];
            const pool =
              speaker.kind === 'brute'
                ? ['ЛЕЖАТЬ, РАБОТАЕТ ОМОН!', 'ШТРАФ ВЫПИСАТЬ, БЛЯ?!', 'ПРЕДЪЯВИ ПРОПУСК!']
                : speaker.kind === 'acid'
                  ? ['ПЛЮНУ В РОЖУ, СУКА!', 'ЛОВИ КИСЛОТУ!', 'ЩА РАСТВОРЮ НАХУЙ!']
                  : speaker.kind === 'spine'
                    ? ['ИГОЛКУ В ЗАД, БЛЯ?!', 'КОЛЮЧИЙ ПРИВЕТ!', 'ХРЕН УВЕРНЁШЬСЯ!']
                    : speaker.kind === 'frost'
                      ? ['ХОЛОДНО, СУКА?!', 'ЗАМЁРЗНИ НАХУЙ!', 'ЛЬДУ НЕ ХОЧЕШЬ?!']
                      : speaker.kind === 'elite'
                        ? ['Я ТЕБЯ РАЗДАВЛЮ, БЛЯ!', 'ПЗДЦ ТЕБЕ, СТАГОВЕЦ!', 'МЯЯЯЯСО!!']
                        : speaker.kind === 'boss'
                          ? ['СДОХНИ УЖЕ, УБЛЮДОК!', 'ЭТО МОЙ СЕКТОР!', 'Я ТЕБЯ СОЖРУ!']
                          : [
                              'МОООЗГИИИИИ!',
                              'ИДИ СЮДА, СУКА!',
                              'ЩА СОЖРЁМ, БЛЯ!',
                              'ЕБАТЬ ТЫ ВКУСНЫЙ!',
                              'БЕГИ-БЕГИ, СТАГОВЕЦ!',
                              'ДАЙ КУСНУТЬ, БЛЯТЬ!',
                              'МЯЯЯЯСО!!',
                              'ГДЕ МОИ МОЗГИ?!',
                            ];
            speaker.barkText = pool[Math.floor(Math.random() * pool.length)];
            speaker.barkTimer = 2.0;
          }
        }
      }

      // Player / Tank Movement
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
      if (s.tank.state === 'driving') {
        const t = s.tank;
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 16);
        if (t.muzzleFlash > 0) t.muzzleFlash = Math.max(0, t.muzzleFlash - dt);
        if (t.ramCd > 0) t.ramCd -= dt;
        if (vLen > 0.01) {
          vx /= Math.max(1, vLen);
          vy /= Math.max(1, vLen);
          const tankSpeed = 195;
          t.x = Math.max(36, Math.min(WORLD_W - 36, t.x + vx * tankSpeed * dt));
          t.y = Math.max(36, Math.min(WORLD_H - 36, t.y + vy * tankSpeed * dt));
          t.bodyAngle = Math.atan2(vy, vx);
          t.trackTimer -= dt;
          if (t.trackTimer <= 0) {
            t.trackTimer = 0.08;
            const perp = t.bodyAngle + Math.PI / 2;
            if (s.splatters.length < 150) {
              s.splatters.push({
                x: t.x + Math.cos(perp) * 14,
                y: t.y + Math.sin(perp) * 14,
                r: 4.5,
                color: 'rgba(30, 41, 59, 0.5)',
                life: 4.0,
              });
              s.splatters.push({
                x: t.x - Math.cos(perp) * 14,
                y: t.y - Math.sin(perp) * 14,
                r: 4.5,
                color: 'rgba(30, 41, 59, 0.5)',
                life: 4.0,
              });
            }
          }
        }
        p.x = t.x;
        p.y = t.y;
      } else if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.x = Math.max(p.r + 12, Math.min(WORLD_W - p.r - 12, p.x + p.dashVx * dt));
        p.y = Math.max(p.r + 12, Math.min(WORLD_H - p.r - 12, p.y + p.dashVy * dt));
        for (const e of s.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= e.r + p.r + 18) {
            damageEnemy(e, 145 + s.wave * 24, true, '#10b981');
            const ka = Math.atan2(e.y - p.y, e.x - p.x);
            e.x += Math.cos(ka) * 24;
            e.y += Math.sin(ka) * 24;
          }
        }
      } else if (vLen > 0.01) {
        vx /= Math.max(1, vLen);
        vy /= Math.max(1, vLen);
        const energyBoost = s.energyTimer > 0 ? 1.7 : 1;
        const effSpeed = p.speed * (p.frostTimer > 0 ? 0.72 : 1) * energyBoost;
        p.x = Math.max(p.r + 12, Math.min(WORLD_W - p.r - 12, p.x + vx * effSpeed * dt));
        p.y = Math.max(p.r + 12, Math.min(WORLD_H - p.r - 12, p.y + vy * effSpeed * dt));
      }

      // Посадка в припаркованный танк
      if (s.tank.state === 'parked' && Math.hypot(s.tank.x - p.x, s.tank.y - p.y) <= 46) {
        s.tank.state = 'driving';
        p.x = s.tank.x;
        p.y = s.tank.y;
        p.frostTimer = 0;
        s.shakeTimer = 0.16;
        s.shakeMag = 3;
        s.texts.push({
          x: p.x,
          y: p.y - 40,
          vy: -20,
          text: '🛡️ В ТАНКЕ! РАЗВАЛИВАЕМ!',
          color: '#34d399',
          life: 1.8,
        });
        tapeSynth.playTabSwitch();
        syncHud();
      }

      if (p.regen > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
      }
      if (p.invulnTimer > 0) p.invulnTimer -= dt;

      // Weapon Crate Pickup
      for (let i = s.weaponDrops.length - 1; i >= 0; i -= 1) {
        const drop = s.weaponDrops[i];
        drop.life -= dt;
        if (drop.life <= 0) {
          s.weaponDrops.splice(i, 1);
          continue;
        }
        if (Math.hypot(drop.x - p.x, drop.y - p.y) <= p.r + 18) {
          p.weaponId = drop.weaponId;
          s.weaponDrops.splice(i, 1);
          tapeSynth.playTabSwitch();
          const gunQuotes: Record<WeaponId, string> = {
            pm: 'Классика, бля!',
            bizon: 'Пошла жара из Бизона!',
            ak74: 'Вот это серьёзный аргумент!',
            m4a1: 'Тактика подъехала!',
            saiga: 'Здрасьте, дробь приехала!',
            vss: 'Тихо, бля, работаю!',
            pkm: 'Ща будет пулемётное мясо!',
          };
          s.texts.push({
            x: p.x,
            y: p.y - 28,
            vy: -24,
            text: `${WEAPONS[drop.weaponId].name}: ${gunQuotes[drop.weaponId]}`,
            color: WEAPONS[drop.weaponId].color,
            life: 1.8,
          });
          syncHud();
        }
      }

      // Aim Angle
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

      // Main Weapon / Tank Weapons Auto-Fire
      if (s.tank.state === 'driving') {
        const t = s.tank;
        t.turretAngle = p.aimAngle;
        t.cannonCd -= dt;
        t.mgCd -= dt;

        if (t.cannonCd <= 0 && s.enemies.length > 0) {
          t.cannonCd = 0.72;
          t.recoil = 10;
          t.muzzleFlash = 0.16;
          s.shakeTimer = Math.max(s.shakeTimer, 0.14);
          s.shakeMag = Math.max(s.shakeMag, 4);
          const muzX = t.x + Math.cos(t.turretAngle) * 38;
          const muzY = t.y + Math.sin(t.turretAngle) * 38;
          s.projectiles.push({
            x: muzX,
            y: muzY,
            vx: Math.cos(t.turretAngle) * 600,
            vy: Math.sin(t.turretAngle) * 600,
            r: 9.5,
            damage: 340 + s.wave * 45,
            pierce: 0,
            ricochetLeft: 0,
            knockback: 22,
            hitIds: new Set<number>(),
            color: '#f97316',
            life: 1.4,
            isTankShell: true,
          });
          s.rings.push({
            x: muzX,
            y: muzY,
            r: 4,
            maxR: 34,
            color: '#fef08a',
            life: 0.18,
            maxLife: 0.18,
          });
          spawnParticles(muzX, muzY, '#fef08a', 12, 220);
          spawnParticles(muzX, muzY, '#94a3b8', 7, 130);
          tapeSynth.playClick(140);
        }

        if (t.mgCd <= 0 && s.enemies.length > 0) {
          t.mgCd = 0.13;
          const spread = (Math.random() - 0.5) * 0.08;
          const ang = t.turretAngle + spread;
          s.projectiles.push({
            x: t.x + Math.cos(ang) * 26,
            y: t.y + Math.sin(ang) * 26,
            vx: Math.cos(ang) * 690,
            vy: Math.sin(ang) * 690,
            r: 3.5,
            damage: (32 + s.wave * 4) * p.damageMult,
            pierce: 1,
            ricochetLeft: 0,
            knockback: 8,
            hitIds: new Set<number>(),
            color: '#facc15',
            life: 0.9,
          });
        }
      } else {
        const weap = WEAPONS[p.weaponId];
        const syn = getWeaponSynergy(p.weaponId, s.redPowers, s.fusions, s.statLvls);
        s.fireCd -= dt;
        if (s.fireCd <= 0 && s.enemies.length > 0) {
          const energyRoF = s.energyTimer > 0 ? 1.8 : 1;
          const berserkRoF = s.berserkTimer > 0 ? 2.0 : 1;
          s.fireCd = weap.cooldown / (p.fireRateMult * energyRoF * berserkRoF);
          p.muzzleFlash = 0.055;
          p.recoil = 3.5;

          // Shell casing ejection animation
          if (s.casings.length < 70) {
            const ejectAng = p.aimAngle + Math.PI / 2 + (Math.random() - 0.5) * 0.4;
            const ejectSpd = 60 + Math.random() * 50;
            s.casings.push({
              x: p.x + Math.cos(p.aimAngle) * 8,
              y: p.y + Math.sin(p.aimAngle) * 8,
              vx: Math.cos(ejectAng) * ejectSpd,
              vy: Math.sin(ejectAng) * ejectSpd,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 18,
              life: 0.45,
            });
          }

          const totalShots = weap.pellets + (p.multishot - 1) + (syn?.id === 'shrapnel' ? 2 : 0);
          const totalSpread = weap.pellets > 1 ? weap.spread : 0.14 * Math.max(0, totalShots - 1);
          const fireLvl = s.redPowers.fire;
          const frostLvl = s.redPowers.frost;
          const coldFlameLvl = s.fusions.cold_flame;
          const berserkDmg = s.berserkTimer > 0 ? 1.8 : 1;

          for (let i = 0; i < totalShots; i += 1) {
            const baseOffset =
              totalShots === 1
                ? 0
                : -totalSpread / 2 + (i / Math.max(1, totalShots - 1)) * totalSpread;
            const jitter = (Math.random() - 0.5) * weap.spread * 0.5;
            const ang = p.aimAngle + baseOffset + jitter;
            const isCrit = Math.random() < p.critChance + weap.critBonus + (syn?.id === 'golden_pm' ? 0.35 : 0);
            const synDmg = syn?.id === 'golden_pm' ? 1.85 : syn ? 1.45 : 1;
            const coldFlameMult = coldFlameLvl > 0 ? 1.45 + coldFlameLvl * 0.14 : 1;
            const dmg =
              weap.baseDmg * p.damageMult * berserkDmg * synDmg * coldFlameMult * (isCrit ? 2.2 : 1);
            const speedMult = (syn?.id === 'railgun' ? 1.65 : 1) * p.bulletSpeedMult;

            s.projectiles.push({
              x: p.x + Math.cos(ang) * 18,
              y: p.y + Math.sin(ang) * 18,
              vx: Math.cos(ang) * weap.bulletSpeed * speedMult,
              vy: Math.sin(ang) * weap.bulletSpeed * speedMult,
              r:
                syn?.id === 'railgun'
                  ? 6
                  : syn?.id === 'golden_pm'
                    ? 5.4
                    : coldFlameLvl > 0
                      ? 5.2
                      : weap.id === 'vss'
                        ? 5
                        : weap.id === 'saiga'
                          ? 3.5
                          : 4.2,
              damage: dmg,
              pierce:
                p.pierce +
                weap.pierceBonus +
                (syn?.id === 'railgun'
                  ? 6
                  : syn?.id === 'shrapnel' || syn?.id === 'bloodsucker'
                    ? 2
                    : 0),
              ricochetLeft:
                syn?.id === 'shrapnel' ? 3 : syn?.id === 'golden_pm' ? 2 : 0,
              knockback: weap.knockback * p.knockbackMult,
              hitIds: new Set<number>(),
              color:
                coldFlameLvl > 0
                  ? i % 2 === 0
                    ? '#38bdf8'
                    : '#fb923c'
                  : syn?.color ??
                    (fireLvl > 0
                      ? '#fb923c'
                      : frostLvl > 0
                        ? '#38bdf8'
                        : isCrit || s.berserkTimer > 0
                          ? '#facc15'
                          : weap.color),
              life:
                (weap.id === 'saiga' && syn?.id !== 'shrapnel' ? 0.58 : 1.35) *
                (1 + (p.bulletSpeedMult - 1) * 0.65),
              isFire: fireLvl > 0 || coldFlameLvl > 0 || syn?.id === 'gorinych',
              isFrost: frostLvl > 0 || coldFlameLvl > 0,
              isColdFlame: coldFlameLvl > 0,
              isPoison: syn?.id === 'plague_smg',
              isBloodsucker: syn?.id === 'bloodsucker',
              isThunderStrike: syn?.id === 'thunderstrike',
            });
          }
          tapeSynth.playClick(weap.id === 'saiga' ? 340 : weap.id === 'pkm' ? 520 : 680);
        }
      }

      // === RED POWER 3 + ГРОЗОВОЙ ШТОРМ: МОЛОТ ТОРА ===
      const stormLvl = s.fusions.thunder_storm;
      const thorLvl = Math.max(s.redPowers.thor, stormLvl > 0 ? stormLvl + 2 : 0);
      if (thorLvl > 0) {
        s.thorCd -= dt;
        if (s.thorCd <= 0 && s.enemies.length > 0) {
          s.thorCd = stormLvl > 0 ? Math.max(0.7, 1.5 - stormLvl * 0.16) : Math.max(1.8, 3.8 - thorLvl * 0.36);
          const strikes = stormLvl > 0 ? 2 : 1;
          for (let st = 0; st < strikes; st += 1) {
            const target = s.enemies[Math.floor(Math.random() * Math.min(18, s.enemies.length))];
            const strikeR = 66 + thorLvl * 15;
            const dmg = (48 + thorLvl * 26) * (stormLvl > 0 ? 1.35 : 1) * p.damageMult;
            s.shakeTimer = 0.14;
            s.shakeMag = 3.5;
            s.bolts.push({
              points: [
                { x: target.x + (Math.random() - 0.5) * 40, y: target.y - 240 },
                { x: target.x + (Math.random() - 0.5) * 26, y: target.y - 120 },
                { x: target.x, y: target.y },
              ],
              color: stormLvl > 0 ? '#fde047' : '#facc15',
              life: 0.35,
              width: stormLvl > 0 ? 5.5 : 4.5,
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
      }

      // === RED POWER 2 + ХОЛОДНОЕ ПЛАМЯ: КРИО-ЗАМОРОЗКА / ЛЕДЯНО-ОГНЕННАЯ ВСПЫШКА ===
      const coldFlameLvl = s.fusions.cold_flame;
      const frostLvl = Math.max(s.redPowers.frost, coldFlameLvl > 0 ? coldFlameLvl + 2 : 0);
      if (frostLvl > 0) {
        s.frostNovaCd -= dt;
        if (s.frostNovaCd <= 0) {
          s.frostNovaCd = coldFlameLvl > 0 ? Math.max(1.8, 3.0 - coldFlameLvl * 0.22) : Math.max(3.0, 5.4 - frostLvl * 0.4);
          const novaR = 110 + frostLvl * 22;
          s.rings.push({
            x: p.x,
            y: p.y,
            r: 16,
            maxR: novaR,
            color: '#38bdf8',
            life: 0.45,
            maxLife: 0.45,
          });
          if (coldFlameLvl > 0) {
            s.rings.push({
              x: p.x,
              y: p.y,
              r: 10,
              maxR: novaR * 0.85,
              color: '#fb923c',
              life: 0.38,
              maxLife: 0.38,
            });
          }
          for (const e of s.enemies) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= novaR) {
              e.slowTimer = Math.max(e.slowTimer, 1.8 + frostLvl * 0.4);
              if (coldFlameLvl > 0) {
                e.burnTimer = Math.max(e.burnTimer, 3.2);
                e.burnDps = (22 + coldFlameLvl * 11) * p.damageMult;
                // Двойной урон Холодного пламени (Огонь + Лёд)!
                damageEnemy(e, (24 + coldFlameLvl * 14) * p.damageMult, true, '#38bdf8');
                damageEnemy(e, (24 + coldFlameLvl * 14) * p.damageMult, true, '#fb923c');
              } else {
                damageEnemy(e, (10 + frostLvl * 6) * p.damageMult, false, '#38bdf8');
              }
            }
          }
        }
      }

      // === RED POWER 4 + ГРОЗОВОЙ ШТОРМ: ШАРОВАЯ МОЛНИЯ ===
      const ballLvl = Math.max(s.redPowers.ball_lightning, stormLvl > 0 ? stormLvl + 2 : 0);
      if (ballLvl > 0) {
        s.ballCd -= dt;
        if (s.ballCd <= 0 && s.enemies.length > 0) {
          s.ballCd = stormLvl > 0 ? Math.max(0.55, 1.0 - stormLvl * 0.09) : Math.max(0.85, 1.75 - ballLvl * 0.16);
          const orbsCount = stormLvl > 0 ? Math.min(4, 2 + Math.floor(stormLvl / 2)) : Math.min(3, 1 + Math.floor(ballLvl / 2));
          for (let b = 0; b < orbsCount; b += 1) {
            const ang = s.elapsedSec * 2.2 + (b * Math.PI * 2) / orbsCount;
            const bx = p.x + Math.cos(ang) * 78;
            const by = p.y + Math.sin(ang) * 78;
            const nearby = s.enemies
              .filter((e) => Math.hypot(e.x - bx, e.y - by) <= 175)
              .slice(0, 1 + ballLvl);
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
              damageEnemy(target, (15 + ballLvl * 7) * p.damageMult, false, '#c084fc');
            }
          }
        }
      }

      // === RED POWER 6 + РОЙ «ЭЛЕОНОРА»: БОЕВЫЕ ДРОНЫ S.T.A.G. (АТАКА + СТАКАЮЩИЙСЯ ХИЛ) ===
      const swarmLvl = s.fusions.swarm_hive;
      const dronesLvl = Math.max(s.redPowers.drones, swarmLvl > 0 ? swarmLvl + 2 : 0);
      if (s.droneHealFx > 0) s.droneHealFx = Math.max(0, s.droneHealFx - dt);
      if (dronesLvl > 0) {
        const count = Math.min(4, dronesLvl);
        // Медленное лечение от каждого активного дрона (стакается: 0.8 / 1.6 / 2.4 / 3.2 / 4.0 HP/с)
        const healRate = count * 0.8 * (dronesLvl >= 5 ? 1.25 : 1) * (swarmLvl > 0 ? 1.35 : 1);
        if (p.hp < p.maxHp) {
          const gained = Math.min(p.maxHp - p.hp, healRate * dt);
          p.hp += gained;
          s.droneHealAcc += gained;
        }
        s.droneHealTick += dt;
        if (s.droneHealTick >= 2.4) {
          s.droneHealTick = 0;
          if (s.droneHealAcc >= 0.6) {
            s.texts.push({
              x: p.x,
              y: p.y - 30,
              vy: -16,
              text: `+${Math.max(1, Math.round(s.droneHealAcc))} HP 🛸`,
              color: '#34d399',
              life: 0.9,
            });
            s.droneHealAcc = 0;
            s.droneHealFx = 0.35;
          }
        }

        s.droneCd -= dt;
        if (s.droneCd <= 0 && s.enemies.length > 0) {
          s.droneCd = Math.max(0.35, 0.78 - dronesLvl * 0.08);
          for (let d = 0; d < count; d += 1) {
            const ang = s.elapsedSec * 1.9 + (d * Math.PI * 2) / count;
            const dx = p.x + Math.cos(ang) * 52;
            const dy = p.y + Math.sin(ang) * 52;
            let best: Enemy | null = null;
            let bestDist = 310;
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
                vx: Math.cos(shootAng) * 550,
                vy: Math.sin(shootAng) * 550,
                r: 3.3,
                damage: (12 + dronesLvl * 4) * p.damageMult,
                pierce: 0,
                ricochetLeft: 0,
                knockback: 2,
                hitIds: new Set<number>(),
                color: '#22d3ee',
                life: 0.75,
              });
            }
          }
        }
      }

      // === RED POWER 7 + ВИХРЬ СМЕРТИ: ОРБИТАЛЬНЫЕ КЛИНКИ ===
      const vortexLvl = s.fusions.death_vortex;
      const bladesLvl = Math.max(s.redPowers.blades, vortexLvl > 0 ? vortexLvl + 2 : 0);
      if (bladesLvl > 0) {
        const bladeCount = 1 + bladesLvl + (vortexLvl > 0 ? 2 : 0);
        const orbitR = vortexLvl > 0 ? 74 : 62;
        for (let i = 0; i < bladeCount; i += 1) {
          const ang =
            s.elapsedSec * ((3.1 + bladesLvl * 0.35) * (vortexLvl > 0 ? 1.55 : 1)) +
            (i * Math.PI * 2) / bladeCount;
          const bx = p.x + Math.cos(ang) * orbitR;
          const by = p.y + Math.sin(ang) * orbitR;
          for (const e of s.enemies) {
            if (Math.hypot(e.x - bx, e.y - by) <= 16 + e.r) {
              damageEnemy(
                e,
                (16 + bladesLvl * 7) * (vortexLvl > 0 ? 1.45 : 1) * p.damageMult * dt * 2.2,
                false,
                vortexLvl > 0 ? '#34d399' : '#e2e8f0'
              );
            }
          }
        }
      }

      // === RED POWER 8 + ЧУМНОЙ РЕАКТОР: КИСЛОТНАЯ ГРАНАТА ===
      const plagueLvl = s.fusions.plague_reactor;
      const acidLvl = Math.max(s.redPowers.acid_flask, plagueLvl > 0 ? plagueLvl + 2 : 0);
      if (acidLvl > 0) {
        s.acidCd -= dt;
        if (s.acidCd <= 0 && s.enemies.length > 0) {
          s.acidCd = plagueLvl > 0 ? Math.max(1.2, 2.4 - plagueLvl * 0.25) : Math.max(1.8, 3.8 - acidLvl * 0.35);
          const throws = acidLvl >= 4 || plagueLvl > 0 ? 2 : 1;
          for (let t = 0; t < throws; t += 1) {
            const target = s.enemies[Math.floor(Math.random() * s.enemies.length)];
            s.pools.push({
              x: target.x,
              y: target.y,
              r: (44 + acidLvl * 9) * (plagueLvl > 0 ? 1.25 : 1),
              life: 4.2,
              dps: (17 + acidLvl * 8) * (plagueLvl > 0 ? 1.45 : 1) * p.damageMult,
            });
          }
        }
      }

      // === RED POWER 9 + ВИХРЬ СМЕРТИ: ПЛАЗМЕННЫЙ РИКОШЕТ ===
      const ricoLvl = Math.max(s.redPowers.ricochet, vortexLvl > 0 ? vortexLvl + 2 : 0);
      if (ricoLvl > 0) {
        s.discCd -= dt;
        if (s.discCd <= 0 && nearestEnemy) {
          s.discCd = vortexLvl > 0 ? Math.max(0.55, 1.1 - vortexLvl * 0.1) : Math.max(0.95, 2.1 - ricoLvl * 0.2);
          const discs = vortexLvl > 0 ? 2 : 1;
          for (let di = 0; di < discs; di += 1) {
            const ang = Math.atan2(nearestEnemy.y - p.y, nearestEnemy.x - p.x) + (di === 1 ? 0.35 : 0);
            s.projectiles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(ang) * (vortexLvl > 0 ? 520 : 440),
              vy: Math.sin(ang) * (vortexLvl > 0 ? 520 : 440),
              r: vortexLvl > 0 ? 8.5 : 7,
              damage: (22 + ricoLvl * 7) * (vortexLvl > 0 ? 1.45 : 1) * p.damageMult,
              pierce: 0,
              ricochetLeft: 2 + ricoLvl + (vortexLvl > 0 ? 3 : 0),
              knockback: 4,
              hitIds: new Set<number>(),
              color: vortexLvl > 0 ? '#f43f5e' : '#34d399',
              life: 2.3,
              isDisc: true,
            });
          }
        }
      }

      // === RED POWER 10 + КОВРОВЫЙ АРТОБСТРЕЛ: ШОК-ИМПУЛЬС ===
      const carpetLvl = s.fusions.carpet_bombing;
      const shockLvl = Math.max(s.redPowers.shockwave, carpetLvl > 0 ? carpetLvl + 2 : 0);
      if (shockLvl > 0) {
        s.shockCd -= dt;
        if (s.shockCd <= 0) {
          s.shockCd = carpetLvl > 0 ? Math.max(2.2, 4.0 - carpetLvl * 0.3) : Math.max(3.6, 6.2 - shockLvl * 0.45);
          const maxR = (115 + shockLvl * 20) * (carpetLvl > 0 ? 1.25 : 1);
          s.rings.push({
            x: p.x,
            y: p.y,
            r: 14,
            maxR,
            color: carpetLvl > 0 ? '#fb923c' : '#fb7185',
            life: 0.42,
            maxLife: 0.42,
          });
          for (const e of s.enemies) {
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d <= maxR && d > 0) {
              const push = 24 + shockLvl * 7;
              e.x += ((e.x - p.x) / d) * push;
              e.y += ((e.y - p.y) / d) * push;
              damageEnemy(e, (16 + shockLvl * 8) * p.damageMult, false, '#fb7185');
            }
          }
        }
      }

      // === RED POWER 5 + КРОВАВЫЙ БАРОН: ВАМПИРСКАЯ АУРА ===
      const baronLvl = s.fusions.blood_baron;
      const vampLvl = Math.max(s.redPowers.vampirism, baronLvl > 0 ? baronLvl + 2 : 0);
      if (vampLvl >= 2 || baronLvl > 0) {
        s.vampAuraCd -= dt;
        if (s.vampAuraCd <= 0) {
          s.vampAuraCd = baronLvl > 0 ? 0.42 : 0.65;
          const auraR = (70 + vampLvl * 10) * (baronLvl > 0 ? 1.35 : 1);
          for (const e of s.enemies) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= auraR) {
              damageEnemy(
                e,
                (7 + vampLvl * 3.5) * (baronLvl > 0 ? 1.6 : 1) * p.damageMult,
                false,
                '#ef4444'
              );
            }
          }
        }
      }

      // === RED POWER 11 + ЧУМНОЙ РЕАКТОР: ОТРАВЛЕННЫЕ ИГЛЫ ===
      const needlesLvl = Math.max(s.redPowers.poison_needles, plagueLvl > 0 ? plagueLvl + 2 : 0);
      if (needlesLvl > 0) {
        s.needleCd -= dt;
        if (s.needleCd <= 0 && s.enemies.length > 0) {
          s.needleCd = plagueLvl > 0 ? Math.max(0.9, 1.6 - plagueLvl * 0.14) : Math.max(1.3, 2.5 - needlesLvl * 0.22);
          const count = 6 + needlesLvl * 2 + (plagueLvl > 0 ? 4 : 0);
          for (let ni = 0; ni < count; ni += 1) {
            const ang = (ni * Math.PI * 2) / count + s.elapsedSec * 0.5;
            s.projectiles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(ang) * 480,
              vy: Math.sin(ang) * 480,
              r: 3.4,
              damage: (16 + needlesLvl * 6) * (plagueLvl > 0 ? 1.4 : 1) * p.damageMult,
              pierce: 2,
              ricochetLeft: 0,
              knockback: 2,
              hitIds: new Set<number>(),
              color: '#a3e635',
              life: 0.85,
              isPoison: true,
            });
          }
        }
      }

      // === RED POWER 12 + КОЛЛАПС ВСЕЛЕННОЙ: ГРАВИ-ВОРОНКА ===
      const collapseLvl = s.fusions.cosmic_collapse;
      const gravLvl = Math.max(s.redPowers.gravity_well, collapseLvl > 0 ? collapseLvl + 2 : 0);
      if (gravLvl > 0) {
        s.gravCd -= dt;
        if (s.gravCd <= 0 && s.enemies.length > 0) {
          s.gravCd = collapseLvl > 0 ? Math.max(2.6, 4.2 - collapseLvl * 0.28) : Math.max(3.6, 6.0 - gravLvl * 0.4);
          const target = s.enemies[Math.floor(Math.random() * Math.min(14, s.enemies.length))];
          const wellR = (130 + gravLvl * 18) * (collapseLvl > 0 ? 1.25 : 1);
          s.gravWells.push({
            x: target.x,
            y: target.y,
            r: wellR,
            life: 2.8,
            maxLife: 2.8,
            dps: (24 + gravLvl * 10) * (collapseLvl > 0 ? 1.5 : 1) * p.damageMult,
          });
          if (collapseLvl > 0) {
            for (let m = 0; m < 2; m += 1) {
              s.meteors.push({
                x: target.x + (Math.random() - 0.5) * 45,
                y: target.y + (Math.random() - 0.5) * 45,
                timer: 0.45 + m * 0.25,
                maxTimer: 0.45 + m * 0.25,
                r: 120,
                dmg: (180 + collapseLvl * 60) * p.damageMult,
              });
            }
          }
        }
      }
      for (let i = s.gravWells.length - 1; i >= 0; i -= 1) {
        const gw = s.gravWells[i];
        gw.life -= dt;
        if (gw.life <= 0) {
          s.gravWells.splice(i, 1);
          continue;
        }
        for (const e of s.enemies) {
          if (e.hp <= 0) continue;
          const dx = gw.x - e.x;
          const dy = gw.y - e.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist <= gw.r) {
            if (e.kind !== 'boss') {
              e.x += (dx / dist) * 165 * dt;
              e.y += (dy / dist) * 165 * dt;
            }
            e.hp -= gw.dps * dt;
            if (e.hp <= 0) damageEnemy(e, 1, false, '#c084fc', { x: gw.x, y: gw.y, force: 0.8 });
          }
        }
      }

      // === RED POWER 13 + КОЛЛАПС ВСЕЛЕННОЙ: МЕТЕОРНЫЙ ДОЖДЬ ===
      const meteorLvl = Math.max(s.redPowers.meteor, collapseLvl > 0 ? collapseLvl + 2 : 0);
      if (meteorLvl > 0) {
        s.meteorCd -= dt;
        if (s.meteorCd <= 0 && s.enemies.length > 0) {
          s.meteorCd = collapseLvl > 0 ? Math.max(1.5, 2.8 - collapseLvl * 0.25) : Math.max(2.1, 3.8 - meteorLvl * 0.3);
          const count = Math.min(4, 1 + Math.floor(meteorLvl / 2) + (collapseLvl > 0 ? 1 : 0));
          for (let m = 0; m < count; m += 1) {
            const target = s.enemies[Math.floor(Math.random() * s.enemies.length)];
            s.meteors.push({
              x: target.x + (Math.random() - 0.5) * 40,
              y: target.y + (Math.random() - 0.5) * 40,
              timer: 0.55,
              maxTimer: 0.55,
              r: 82 + meteorLvl * 12,
              dmg: (110 + meteorLvl * 42) * p.damageMult,
            });
          }
        }
      }
      for (let i = s.meteors.length - 1; i >= 0; i -= 1) {
        const mt = s.meteors[i];
        mt.timer -= dt;
        if (mt.timer <= 0) {
          s.meteors.splice(i, 1);
          s.explosions.push({ x: mt.x, y: mt.y, r: mt.r, life: 0.36, maxLife: 0.36 });
          s.rings.push({ x: mt.x, y: mt.y, r: 12, maxR: mt.r, color: '#f97316', life: 0.32, maxLife: 0.32 });
          spawnParticles(mt.x, mt.y, '#f97316', 14, 210);
          s.shakeTimer = Math.max(s.shakeTimer, 0.14);
          s.shakeMag = Math.max(s.shakeMag, 4);
          for (const e of s.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - mt.x, e.y - mt.y) <= mt.r + e.r) {
              damageEnemy(e, mt.dmg, true, '#f97316', { x: mt.x, y: mt.y, force: 1.5 });
              e.burnTimer = Math.max(e.burnTimer, 2.0);
              e.burnDps = 18 * p.damageMult;
            }
          }
        }
      }

      // === RED POWER 14 + КОВРОВЫЙ АРТОБСТРЕЛ: КАРМАННЫЙ МИНОМЁТ ===
      const rocketLvl = Math.max(s.redPowers.turret_pod, carpetLvl > 0 ? carpetLvl + 2 : 0);
      if (rocketLvl > 0) {
        s.rocketCd -= dt;
        if (s.rocketCd <= 0 && s.enemies.length > 0) {
          s.rocketCd = carpetLvl > 0 ? Math.max(1.1, 2.2 - carpetLvl * 0.2) : Math.max(1.6, 3.0 - rocketLvl * 0.25);
          const count = carpetLvl > 0 ? 5 + Math.min(3, carpetLvl) : 1 + Math.floor(rocketLvl / 2);
          for (let ri = 0; ri < count; ri += 1) {
            const target = s.enemies[Math.floor(Math.random() * Math.min(20, s.enemies.length))];
            const ang = Math.atan2(target.y - p.y, target.x - p.x) + (Math.random() - 0.5) * 0.6;
            s.projectiles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(ang) * 360,
              vy: Math.sin(ang) * 360,
              r: 5.5,
              damage: (75 + rocketLvl * 28) * (carpetLvl > 0 ? 1.35 : 1) * p.damageMult,
              pierce: 0,
              ricochetLeft: 0,
              knockback: 14,
              hitIds: new Set<number>(),
              color: '#fb923c',
              life: 1.8,
              isHomingRocket: true,
            });
          }
        }
      }

      // === RED POWER 15 + РОЙ «ЭЛЕОНОРА»: ГОЛОГРАММА-КЛОН ===
      const cloneLvl = Math.max(s.redPowers.shadow_clone, swarmLvl > 0 ? swarmLvl + 2 : 0);
      if (cloneLvl > 0) {
        s.cloneCd -= dt;
        if (s.cloneCd <= 0 && nearestEnemy) {
          s.cloneCd = Math.max(0.18, 0.48 - cloneLvl * 0.05);
          const cloneCount = swarmLvl > 0 ? 2 : 1;
          for (let ci = 0; ci < cloneCount; ci += 1) {
            const sideAng = s.elapsedSec * 1.4 + (ci === 0 ? 0 : Math.PI);
            const cx = p.x + Math.cos(sideAng) * 38;
            const cy = p.y + Math.sin(sideAng) * 38;
            const shootAng = Math.atan2(nearestEnemy.y - cy, nearestEnemy.x - cx);
            s.projectiles.push({
              x: cx,
              y: cy,
              vx: Math.cos(shootAng) * 580,
              vy: Math.sin(shootAng) * 580,
              r: 4,
              damage: (18 + cloneLvl * 7) * p.damageMult,
              pierce: 1,
              ricochetLeft: 0,
              knockback: 5,
              hitIds: new Set<number>(),
              color: '#60a5fa',
              life: 0.95,
            });
          }
        }
      }

      // === RED POWER 16 + КРОВАВЫЙ БАРОН: КОСТЯНЫЕ ШИПЫ ===
      const spikeLvl = Math.max(s.redPowers.blood_spikes, baronLvl > 0 ? baronLvl + 2 : 0);
      if (spikeLvl > 0) {
        s.spikeCd -= dt;
        if (spikeLvl > 0 && s.spikeCd <= 0 && s.enemies.length > 0) {
          s.spikeCd = baronLvl > 0 ? Math.max(0.95, 1.7 - baronLvl * 0.14) : Math.max(1.3, 2.5 - spikeLvl * 0.22);
          const count = 8 + spikeLvl * 2 + (baronLvl > 0 ? 4 : 0);
          for (let si = 0; si < count; si += 1) {
            const ang = (si * Math.PI * 2) / count + s.elapsedSec;
            s.projectiles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(ang) * 440,
              vy: Math.sin(ang) * 440,
              r: 4.5,
              damage: (22 + spikeLvl * 8) * (baronLvl > 0 ? 1.45 : 1) * p.damageMult,
              pierce: 2,
              ricochetLeft: 0,
              knockback: 8,
              hitIds: new Set<number>(),
              color: '#f87171',
              life: 0.85,
            });
          }
        }
      }

      // Acid Pools (player acid hits enemies; enemy spore clouds damage player slightly)
      for (let i = s.pools.length - 1; i >= 0; i -= 1) {
        const pool = s.pools[i];
        pool.life -= dt;
        if (pool.life <= 0) {
          s.pools.splice(i, 1);
          continue;
        }
        if (pool.isEnemy) {
          if (
            s.tank.state !== 'driving' &&
            Math.hypot(p.x - pool.x, p.y - pool.y) <= pool.r + p.r - 2
          ) {
            p.hp -= pool.dps * (1 - p.armor) * dt;
          }
        } else {
          for (const e of s.enemies) {
            if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.r + e.r) {
              e.hp -= pool.dps * dt;
              if (e.hp <= 0) damageEnemy(e, 1);
            }
          }
        }
      }

      // Союзный «БайБак» (до 9-й волны): влетает в самые густые толпы, мощно стреляет и разрывает мутантов в кровавые брызги и ошмётки!
      if (s.baibakAlly.active) {
        const ally = s.baibakAlly;
        ally.life -= dt;
        ally.attackCd -= dt;
        ally.pulseCd -= dt;
        ally.shootCd -= dt;
        ally.dashCd -= dt;

        // Ищем самую густую толпу мутантов, чтобы ворваться прямо в центр
        let target: Enemy | null = null;
        let bestScore = -Infinity;
        for (let idx = 0; idx < s.enemies.length; idx += 1) {
          const cand = s.enemies[idx];
          if (cand.hp <= 0) continue;
          let clusterCount = 0;
          for (let j = 0; j < s.enemies.length; j += 2) {
            const other = s.enemies[j];
            if (other.hp > 0 && Math.hypot(other.x - cand.x, other.y - cand.y) <= 135) {
              clusterCount += 1;
            }
          }
          const distToAlly = Math.hypot(cand.x - ally.x, cand.y - ally.y);
          const priority =
            clusterCount * 55 + (cand.kind === 'boss' ? -120 : 120) - distToAlly * 0.25;
          if (priority > bestScore) {
            bestScore = priority;
            target = cand;
          }
        }

        if (target) {
          const adx = target.x - ally.x;
          const ady = target.y - ally.y;
          const adist = Math.hypot(adx, ady) || 1;
          ally.aimAngle = Math.atan2(ady, adx);

          // Стремительный рывок в гущу толпы!
          if (ally.dashCd <= 0 && adist > 75) {
            ally.dashCd = 1.35;
            ally.dashTimer = 0.34;
            ally.dashVx = (adx / adist) * 620;
            ally.dashVy = (ady / adist) * 620;
            s.rings.push({
              x: ally.x,
              y: ally.y,
              r: 14,
              maxR: 95,
              color: '#ef4444',
              life: 0.28,
              maxLife: 0.28,
            });
          }

          if (ally.dashTimer > 0) {
            ally.dashTimer -= dt;
            ally.x = Math.max(36, Math.min(WORLD_W - 36, ally.x + ally.dashVx * dt));
            ally.y = Math.max(36, Math.min(WORLD_H - 36, ally.y + ally.dashVy * dt));
            // Во время рывка сносит и рвёт всех мутантов на пути с брызгами!
            for (const e of s.enemies) {
              if (e.hp <= 0) continue;
              if (Math.hypot(e.x - ally.x, e.y - ally.y) <= 54 + e.r) {
                const ramDmg = e.kind === 'boss' ? 55 : 220 + s.wave * 45;
                damageEnemy(e, ramDmg, true, '#ef4444');
                spawnGoreBurst(e.x, e.y, 4);
              }
            }
          } else if (adist > 26) {
            const allySpeed = 380;
            ally.x = Math.max(36, Math.min(WORLD_W - 36, ally.x + (adx / adist) * allySpeed * dt));
            ally.y = Math.max(36, Math.min(WORLD_H - 36, ally.y + (ady / adist) * allySpeed * dt));
          }
        }

        // Мощная стрельба БайБака: веер из 5 пробивающих багрово-золотых выстрелов
        if (ally.shootCd <= 0 && target) {
          ally.shootCd = 0.34;
          const baseAng = ally.aimAngle;
          const shotDmg = 240 + s.wave * 55;
          for (const off of [-0.26, -0.13, 0, 0.13, 0.26]) {
            const ang = baseAng + off;
            s.projectiles.push({
              x: ally.x + Math.cos(ang) * 18,
              y: ally.y + Math.sin(ang) * 18,
              vx: Math.cos(ang) * 700,
              vy: Math.sin(ang) * 700,
              r: 6.2,
              damage: shotDmg,
              pierce: 8,
              ricochetLeft: 0,
              knockback: 18,
              hitIds: new Set<number>(),
              color: off === 0 ? '#facc15' : '#ef4444',
              life: 1.05,
              isBaibakShot: true,
            });
          }
          spawnParticles(
            ally.x + Math.cos(baseAng) * 20,
            ally.y + Math.sin(baseAng) * 20,
            '#facc15',
            5,
            130
          );
        }

        // Разрывные удары когтями вокруг БайБака с брызгами и шмотками
        if (ally.attackCd <= 0 && s.enemies.length > 0) {
          ally.attackCd = 0.32;
          const slashR = 110;
          let hitAny = false;
          for (const e of s.enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - ally.x, e.y - ally.y);
            if (d <= slashR + e.r) {
              hitAny = true;
              const dmg = e.kind === 'boss' ? 65 : 185 + s.wave * 42;
              damageEnemy(e, dmg, true, '#f87171');
              spawnGoreBurst(e.x, e.y, 4);
            }
          }
          if (hitAny) {
            s.rings.push({
              x: ally.x,
              y: ally.y,
              r: 16,
              maxR: slashR,
              color: '#ef4444',
              life: 0.25,
              maxLife: 0.25,
            });
            s.shakeTimer = Math.max(s.shakeTimer, 0.08);
            s.shakeMag = Math.max(s.shakeMag, 2.5);
          }
        }

        // Сокрушительный взрыв «ГРЕХ» раз в 1.65с — сносит целые толпы в брызги!
        if (ally.pulseCd <= 0 && s.enemies.length > 0) {
          ally.pulseCd = 1.65;
          const pulseR = 250;
          s.rings.push({
            x: ally.x,
            y: ally.y,
            r: 22,
            maxR: pulseR,
            color: '#facc15',
            life: 0.44,
            maxLife: 0.44,
          });
          s.shakeTimer = Math.max(s.shakeTimer, 0.14);
          s.shakeMag = Math.max(s.shakeMag, 4.5);
          let goreCount = 0;
          for (const e of s.enemies) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - ally.x, e.y - ally.y) <= pulseR + e.r) {
              const pulseDmg = e.kind === 'boss' ? 115 : 360 + s.wave * 75;
              damageEnemy(e, pulseDmg, true, '#facc15');
              if (goreCount < 14) {
                goreCount += 1;
                spawnGoreBurst(e.x, e.y, 5);
              }
            }
          }
        }

        if (ally.life <= 0) {
          ally.active = false;
          spawnParticles(ally.x, ally.y, '#dc2626', 18, 150);
          // 🎁 Подарок от БайБака перед уходом: кидает аптечку рядом с игроком
          s.orbs.push({
            x: Math.max(40, Math.min(WORLD_W - 40, p.x + 28)),
            y: Math.max(40, Math.min(WORLD_H - 40, p.y + 14)),
            type: 'medkit',
            value: 30,
            r: 9.5,
          });
          s.texts.push({
            x: ally.x,
            y: ally.y - 26,
            vy: -18,
            text: 'НЕ СДОХНИ ДО 9-Й, САМ ПРИКОНЧУ! ✚',
            color: '#facc15',
            life: 2.2,
          });
        }
      }

      // Projectiles
      for (let i = s.projectiles.length - 1; i >= 0; i -= 1) {
        const proj = s.projectiles[i];
        if (proj.isHomingRocket && s.enemies.length > 0) {
          let bestT: Enemy | null = null;
          let bestD = 360;
          for (const cand of s.enemies) {
            if (cand.hp <= 0) continue;
            const d = Math.hypot(cand.x - proj.x, cand.y - proj.y);
            if (d < bestD) {
              bestD = d;
              bestT = cand;
            }
          }
          if (bestT) {
            const wantAng = Math.atan2(bestT.y - proj.y, bestT.x - proj.x);
            const curAng = Math.atan2(proj.vy, proj.vx);
            let diff = wantAng - curAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const nextAng = curAng + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
            const spd = Math.hypot(proj.vx, proj.vy) || 360;
            proj.vx = Math.cos(nextAng) * spd;
            proj.vy = Math.sin(nextAng) * spd;
          }
        }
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
          const hitRadius = s.tank.state === 'driving' ? 30 : p.r;
          if (Math.hypot(proj.x - p.x, proj.y - p.y) <= proj.r + hitRadius) {
            if (s.tank.state === 'driving') {
              s.tank.hp -= proj.damage * 0.65;
              s.shakeTimer = 0.08;
              s.shakeMag = 2;
              spawnParticles(proj.x, proj.y, '#facc15', 5, 95);
              if (s.tank.hp <= 0) {
                s.projectiles.splice(i, 1);
                triggerTankBreakout();
                return;
              }
            } else if (p.invulnTimer <= 0) {
              if (p.dodgeChance > 0 && Math.random() < p.dodgeChance) {
                p.invulnTimer = 0.25;
                s.texts.push({
                  x: p.x,
                  y: p.y - 26,
                  vy: -22,
                  text: 'УКЛОНЕНИЕ! 💨',
                  color: '#67e8f9',
                  life: 0.7,
                });
                spawnParticles(p.x, p.y, '#67e8f9', 5, 100);
              } else {
                p.hp -= proj.damage * (1 - p.armor);
                if (p.hp <= 0) {
                  s.killedBy = `Снаряд мутанта (Волна ${s.wave})`;
                }
                p.invulnTimer = 0.3;
                s.shakeTimer = 0.12;
                s.shakeMag = 3;
                spawnParticles(p.x, p.y, '#84cc16', 7, 95);
              }
            }
            s.projectiles.splice(i, 1);
          }
          continue;
        }

        let removed = false;

        // Попадание по интерактивным бочкам/баллонам (fuel / cryo / tesla)
        for (let pi = s.props.length - 1; pi >= 0; pi -= 1) {
          const prop = s.props[pi];
          if (Math.hypot(proj.x - prop.x, proj.y - prop.y) <= proj.r + prop.r) {
            s.props.splice(pi, 1);
            s.projectiles.splice(i, 1);
            removed = true;
            s.shakeTimer = Math.max(s.shakeTimer, 0.25);
            s.shakeMag = Math.max(s.shakeMag, 5);
            if (prop.kind === 'fuel') {
              const r = 150;
              s.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: r, color: '#ef4444', life: 0.4, maxLife: 0.4 });
              spawnParticles(prop.x, prop.y, '#fb923c', 22, 220);
              s.texts.push({ x: prop.x, y: prop.y - 24, vy: -18, text: '🛢️ БУМ!!', color: '#fb923c', life: 1.3 });
              for (const t of s.enemies) {
                if (t.hp > 0 && Math.hypot(t.x - prop.x, t.y - prop.y) <= r + t.r) {
                  damageEnemy(t, 280 + s.wave * 42, true, '#fb923c');
                  t.burnTimer = 3.0;
                  t.burnDps = 26;
                  if (t.hp <= 0) s.extraStats.propKills += 1;
                }
              }
            } else if (prop.kind === 'cryo') {
              const r = 155;
              s.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: r, color: '#38bdf8', life: 0.45, maxLife: 0.45 });
              spawnParticles(prop.x, prop.y, '#bae6fd', 22, 190);
              s.texts.push({ x: prop.x, y: prop.y - 24, vy: -18, text: '🧊 ЗАМОРОЗКА!!', color: '#7dd3fc', life: 1.3 });
              for (const t of s.enemies) {
                if (t.hp > 0 && Math.hypot(t.x - prop.x, t.y - prop.y) <= r + t.r) {
                  damageEnemy(t, 160 + s.wave * 26, true, '#38bdf8');
                  t.slowTimer = Math.max(t.slowTimer, 4.0);
                  if (t.hp <= 0) s.extraStats.propKills += 1;
                }
              }
            } else {
              // tesla электрощиток — цепная молния по 6 целям!
              const near = s.enemies
                .filter((t) => t.hp > 0 && Math.hypot(t.x - prop.x, t.y - prop.y) <= 280)
                .slice(0, 6);
              s.texts.push({ x: prop.x, y: prop.y - 24, vy: -18, text: '⚡ ЗАМЫКАНИЕ!', color: '#facc15', life: 1.3 });
              for (const t of near) {
                s.bolts.push({
                  points: [{ x: prop.x, y: prop.y }, { x: t.x, y: t.y }],
                  color: '#facc15',
                  life: 0.25,
                  width: 3.2,
                });
                damageEnemy(t, 240 + s.wave * 35, true, '#facc15');
                if (t.hp <= 0) s.extraStats.propKills += 1;
              }
            }
            tapeSynth.playAlertBeep();
            break;
          }
        }
        if (removed) continue;

        for (const e of s.enemies) {
          if (e.hp <= 0 || proj.hitIds.has(e.id)) continue;
          if (Math.hypot(proj.x - e.x, proj.y - e.y) <= proj.r + e.r) {
            proj.hitIds.add(e.id);

            // Фугасный снаряд танка взрывается по площади, подбрасывает трупы и откидывает выживших зомби!
            if (proj.isTankShell) {
              const blastR = 145;
              s.explosions.push({
                x: proj.x,
                y: proj.y,
                r: blastR,
                life: 0.44,
                maxLife: 0.44,
              });
              s.rings.push({
                x: proj.x,
                y: proj.y,
                r: 18,
                maxR: blastR,
                color: '#f97316',
                life: 0.42,
                maxLife: 0.42,
              });
              s.rings.push({
                x: proj.x,
                y: proj.y,
                r: 10,
                maxR: blastR * 0.72,
                color: '#fef08a',
                life: 0.28,
                maxLife: 0.28,
              });
              s.shakeTimer = Math.max(s.shakeTimer, 0.24);
              s.shakeMag = Math.max(s.shakeMag, 6.5);
              spawnGoreBurst(proj.x, proj.y, 9);
              spawnParticles(proj.x, proj.y, '#fef08a', 18, 280);
              spawnParticles(proj.x, proj.y, '#f97316', 16, 230);
              spawnParticles(proj.x, proj.y, '#475569', 10, 140);
              for (const target of s.enemies) {
                if (target.hp <= 0) continue;
                const dBlast = Math.hypot(target.x - proj.x, target.y - proj.y);
                if (dBlast <= blastR + target.r) {
                  damageEnemy(target, proj.damage, true, '#f97316', {
                    x: proj.x,
                    y: proj.y,
                    force: 1.9,
                  });
                  if (target.hp <= 0) {
                    s.extraStats.tankKills += 1;
                  } else if (target.kind !== 'boss') {
                    // Выжившие мутанты со свистом отлетают от взрывной волны!
                    const blastAng = Math.atan2(target.y - proj.y, target.x - proj.x);
                    target.slipTimer = 0.42;
                    target.slipVx = Math.cos(blastAng) * 340;
                    target.slipVy = Math.sin(blastAng) * 340;
                  }
                }
              }
              tapeSynth.playCriticalAlarm();
              s.projectiles.splice(i, 1);
              removed = true;
              break;
            }

            const hitDmg =
              p.executeBonus > 0 && e.hp < e.maxHp * 0.5
                ? proj.damage * (1 + p.executeBonus)
                : proj.damage;
            damageEnemy(e, hitDmg, proj.color === '#facc15' || hitDmg > proj.damage);

            if (p.explosiveChance > 0 && !proj.isHomingRocket && Math.random() < p.explosiveChance) {
              const expR = 48;
              if (s.rings.length < 26) {
                s.rings.push({
                  x: e.x,
                  y: e.y,
                  r: 8,
                  maxR: expR,
                  color: '#f97316',
                  life: 0.22,
                  maxLife: 0.22,
                });
              }
              spawnParticles(e.x, e.y, '#fb923c', 4, 130);
              for (const near of s.enemies) {
                if (near.id !== e.id && near.hp > 0 && Math.hypot(near.x - e.x, near.y - e.y) <= expR + near.r) {
                  damageEnemy(near, hitDmg * 0.6, false, '#fb923c');
                }
              }
            }

            if (proj.knockback > 0 && e.kind !== 'boss') {
              const spd = Math.hypot(proj.vx, proj.vy) || 1;
              const kbScale = e.isApex ? 0.15 : e.kind === 'brute' || e.kind === 'elite' ? 0.4 : 1;
              e.x += (proj.vx / spd) * proj.knockback * kbScale;
              e.y += (proj.vy / spd) * proj.knockback * kbScale;
            }

            if (proj.isHomingRocket) {
              const blastR = 88;
              s.explosions.push({ x: proj.x, y: proj.y, r: blastR, life: 0.28, maxLife: 0.28 });
              s.rings.push({ x: proj.x, y: proj.y, r: 10, maxR: blastR, color: '#fb923c', life: 0.25, maxLife: 0.25 });
              spawnParticles(proj.x, proj.y, '#fb923c', 10, 180);
              for (const t of s.enemies) {
                if (t.hp > 0 && Math.hypot(t.x - proj.x, t.y - proj.y) <= blastR + t.r) {
                  damageEnemy(t, proj.damage, true, '#fb923c', { x: proj.x, y: proj.y, force: 1.4 });
                }
              }
              s.projectiles.splice(i, 1);
              removed = true;
              break;
            }

            if (proj.isColdFlame) {
              // Холодное пламя наносит оба стихийных тика урона (Огонь + Лёд)!
              const cf = s.fusions.cold_flame;
              const bonusElem = (10 + cf * 7) * p.damageMult;
              damageEnemy(e, bonusElem, false, '#38bdf8');
              damageEnemy(e, bonusElem, false, '#fb923c');
            }

            if (proj.isBloodsucker && Math.random() < 0.12) {
              p.hp = Math.min(p.maxHp, p.hp + 1);
            }

            if (proj.isThunderStrike) {
              let jumps = 0;
              let prev = e;
              for (const cand of s.enemies) {
                if (
                  cand.id !== e.id &&
                  cand.hp > 0 &&
                  !proj.hitIds.has(cand.id) &&
                  Math.hypot(cand.x - prev.x, cand.y - prev.y) <= 135
                ) {
                  damageEnemy(cand, proj.damage * 0.55, false, '#facc15');
                  s.bolts.push({
                    points: [
                      { x: prev.x, y: prev.y },
                      { x: cand.x, y: cand.y },
                    ],
                    color: '#facc15',
                    life: 0.14,
                    width: 2.4,
                  });
                  prev = cand;
                  jumps += 1;
                  if (jumps >= 2) break;
                }
              }
            }

            if (proj.isPoison) {
              e.burnTimer = Math.max(e.burnTimer, 2.5);
              e.burnDps = Math.max(e.burnDps, (14 + s.redPowers.poison_needles * 6) * p.damageMult);
            }

            if (proj.isFire) {
              const fLvl = Math.max(s.redPowers.fire, s.fusions.cold_flame * 2);
              e.burnTimer = 2.6;
              e.burnDps = (8 + fLvl * 6.5) * p.damageMult;
              if (fLvl >= 2) {
                if (s.rings.length < 24) {
                  s.rings.push({
                    x: e.x,
                    y: e.y,
                    r: 8,
                    maxR: 34 + fLvl * 5,
                    color: '#f97316',
                    life: 0.25,
                    maxLife: 0.25,
                  });
                }
                for (const other of s.enemies) {
                  if (other.id !== e.id && Math.hypot(other.x - e.x, other.y - e.y) <= 40) {
                    other.burnTimer = Math.max(other.burnTimer, 1.8);
                    other.burnDps = e.burnDps;
                  }
                }
              }
            }

            if (proj.isFrost) {
              const frLvl = Math.max(s.redPowers.frost, s.fusions.cold_flame * 2);
              e.slowTimer = Math.max(e.slowTimer, 1.4 + frLvl * 0.35);
            }

            if (proj.isBaibakShot) {
              spawnGoreBurst(e.x, e.y, 4);
            }

            if (proj.ricochetLeft > 0) {
              proj.ricochetLeft -= 1;
              const nextTarget = s.enemies.find(
                (cand) =>
                  cand.hp > 0 &&
                  !proj.hitIds.has(cand.id) &&
                  Math.hypot(cand.x - proj.x, cand.y - proj.y) <= 240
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

      // Enemies AI & Contact
      for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
        const e = s.enemies[i];
        if (e.hp <= 0) {
          s.enemies.splice(i, 1);
          continue;
        }
        if (e.isSesInspector && e.sesLife !== undefined) {
          e.sesLife -= dt;
          if (e.sesLife <= 0) {
            s.texts.push({
              x: e.x,
              y: e.y - 24,
              vy: -18,
              text: 'ШТРАФ ПО САНПИНУ, СУКИ! 📋',
              color: '#f87171',
              life: 2.0,
            });
            s.enemies.splice(i, 1);
            continue;
          }
        }
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (!e.barkTimer && Math.random() < dt * 0.35) {
            e.barkText = 'Бля, как холодно...';
            e.barkTimer = 1.5;
          }
        }
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e.hp -= e.burnDps * dt;
          if (!e.barkTimer && Math.random() < dt * 0.55) {
            e.barkText = Math.random() < 0.5 ? 'ГОРЮ БЛЯТЬ!!' : 'ЖОПА ГОРИТ, ПОТУШИТЕ!';
            e.barkTimer = 1.5;
          }
          if (e.hp <= 0) {
            damageEnemy(e, 1);
            s.enemies.splice(i, 1);
            continue;
          }
        }

        // Банановая кожура: если мутант наступил — со свистом поскальзывается!
        for (let bi = s.orbs.length - 1; bi >= 0; bi -= 1) {
          const bOrb = s.orbs[bi];
          if (bOrb.type !== 'banana') continue;
          if (Math.hypot(e.x - bOrb.x, e.y - bOrb.y) <= e.r + 12) {
            s.orbs.splice(bi, 1);
            const slipAng = Math.atan2(e.y - p.y, e.x - p.x) + (Math.random() - 0.5) * 0.8;
            e.slipTimer = 0.85;
            e.slipVx = Math.cos(slipAng) * 320;
            e.slipVy = Math.sin(slipAng) * 320;
            e.barkText = 'БЛЯЯЯЯЯ!! 🍌';
            e.barkTimer = 1.6;
            damageEnemy(e, e.kind === 'boss' ? 85 : 140, true, '#facc15');
            tapeSynth.playClick(980);
            break;
          }
        }

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const slowFactor = e.slowTimer > 0 ? 0.5 : 1;

        if (e.slipTimer && e.slipTimer > 0) {
          e.slipTimer -= dt;
          e.x = Math.max(e.r + 12, Math.min(WORLD_W - e.r - 12, e.x + (e.slipVx ?? 0) * dt));
          e.y = Math.max(e.r + 12, Math.min(WORLD_H - e.r - 12, e.y + (e.slipVy ?? 0) * dt));
          continue;
        }

        if (s.discoTimer > 0 && e.bossVariant !== 'baibak') {
          // Мутанты танцуют под светомузыку и не атакуют!
          continue;
        }

        if (e.smokeTimer && e.smokeTimer > 0) {
          e.smokeTimer -= dt;
          continue;
        }

        if (e.dashTimer > 0) {
          e.dashTimer -= dt;
          e.x = Math.max(e.r + 12, Math.min(WORLD_W - e.r - 12, e.x + e.dashVx * dt));
          e.y = Math.max(e.r + 12, Math.min(WORLD_H - e.r - 12, e.y + e.dashVy * dt));
        } else {
          e.x += (dx / dist) * e.speed * slowFactor * dt;
          e.y += (dy / dist) * e.speed * slowFactor * dt;
        }

        // О-12 «Носитель» (кислотный плевок — на 11+ волне / 13+ уровне Апексы бьют веером)
        if (e.kind === 'acid' && dist < 380) {
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            const hardAcid = s.wave >= 11 || p.level >= 13;
            e.shootCd = hardAcid ? Math.max(1.55, 2.35 - s.wave * 0.04) : Math.max(2.0, 2.8 - s.wave * 0.05);
            const baseAng = Math.atan2(dy, dx);
            const shots = e.isApex && hardAcid ? 3 : 1;
            const projSpd = hardAcid ? 245 : 215;
            for (let si = 0; si < shots; si += 1) {
              const ang = baseAng + (si - (shots - 1) / 2) * 0.22;
              s.projectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * projSpd,
                vy: Math.sin(ang) * projSpd,
                r: e.isApex ? 5.6 : 4.8,
                damage: e.damage * 0.68,
                pierce: 0,
                ricochetLeft: 0,
                knockback: 0,
                hitIds: new Set(),
                color: '#84cc16',
                life: 2.0,
                isEnemy: true,
              });
            }
          }
        }

        // М-02 «Спинорост» (на 11+ волне / 13+ уровне — веер из 2–3 костяных шипов!)
        if (e.kind === 'spine' && dist < 370) {
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            const hardSpine = s.wave >= 11 || p.level >= 13;
            e.shootCd = hardSpine ? (e.isApex ? 2.4 : 2.95) : 4.4;
            const baseAng = Math.atan2(dy, dx);
            const shots = hardSpine ? (e.isApex ? 3 : 2) : 1;
            const projSpd = hardSpine ? 240 : 205;
            for (let si = 0; si < shots; si += 1) {
              const ang = baseAng + (si - (shots - 1) / 2) * 0.24;
              s.projectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * projSpd,
                vy: Math.sin(ang) * projSpd,
                r: e.isApex ? 5 : 4.2,
                damage: e.damage * 0.56,
                pierce: 0,
                ricochetLeft: 0,
                knockback: 0,
                hitIds: new Set(),
                color: '#d8b4fe',
                life: 1.85,
                isEnemy: true,
              });
            }
          }
        }

        // Квантовый блинк Дымовой сущности (Фаза 5: полуразумный распад Объекта III)
        if (e.kind === 'smoke' && e.slowTimer <= 0) {
          e.dashCd -= dt;
          if (e.dashCd <= 0 && dist > 115 && dist < 420) {
            e.dashCd = 4.2 + Math.random() * 1.4;
            const step = Math.min(115, dist - 85);
            if (step > 25) {
              if (s.rings.length < 36) {
                s.rings.push({
                  x: e.x,
                  y: e.y,
                  r: 6,
                  maxR: 34,
                  color: '#38bdf8',
                  life: 0.28,
                  maxLife: 0.28,
                });
              }
              spawnParticles(e.x, e.y, '#0f172a', 7, 90);
              e.x = Math.max(30, Math.min(WORLD_W - 30, e.x + (dx / dist) * step));
              e.y = Math.max(30, Math.min(WORLD_H - 30, e.y + (dy / dist) * step));
              spawnParticles(e.x, e.y, '#38bdf8', 7, 95);
            }
          }
        }

        // Хищный рывок для Апексов и усиленной элиты О-13 (не даёт игроку стоять столбом)
        if (
          e.kind !== 'boss' &&
          (e.isApex || (e.kind === 'elite' && (s.wave >= 10 || p.level >= 12)))
        ) {
          e.dashCd -= dt;
          if (e.dashCd <= 0 && dist < 370 && dist > e.r + 36) {
            e.dashCd = e.isApex ? 3.8 : 4.6;
            e.dashTimer = 0.26;
            const dashSpd = e.isApex ? 320 : 285;
            e.dashVx = (dx / dist) * dashSpd;
            e.dashVy = (dy / dist) * dashSpd;
            if (s.rings.length < 36) {
              s.rings.push({
                x: e.x,
                y: e.y,
                r: e.r,
                maxR: e.r + 24,
                color: '#f59e0b',
                life: 0.24,
                maxLife: 0.24,
              });
            }
          }
        }

        // Именные боссы (рывки + залпы + телепорты Призрака + фазы «ГРЕХ» у БайБака)
        if (e.kind === 'boss') {
          if (e.bossVariant === 'phantom') {
            e.dashCd -= dt;
            if (e.dashCd <= 0 && dist > 110) {
              e.dashCd = 3.4;
              const blinkAng = Math.random() * Math.PI * 2;
              const nx = Math.max(45, Math.min(WORLD_W - 45, p.x + Math.cos(blinkAng) * 145));
              const ny = Math.max(45, Math.min(WORLD_H - 45, p.y + Math.sin(blinkAng) * 145));
              s.rings.push({
                x: e.x,
                y: e.y,
                r: 8,
                maxR: 48,
                color: '#c084fc',
                life: 0.35,
                maxLife: 0.35,
              });
              e.x = nx;
              e.y = ny;
              s.rings.push({
                x: e.x,
                y: e.y,
                r: 8,
                maxR: 54,
                color: '#a855f7',
                life: 0.35,
                maxLife: 0.35,
              });
              spawnParticles(e.x, e.y, '#c084fc', 12, 160);
            }
          }

          if (e.bossVariant === 'hypertroph' || e.bossVariant === 'baibak') {
            e.dashCd -= dt;
            if (e.dashCd <= 0 && dist < 480) {
              e.dashCd = e.bossVariant === 'baibak' ? 3.2 : 4.0;
              e.dashTimer = 0.36;
              const dashSpd = e.bossVariant === 'baibak' ? 390 : 320;
              e.dashVx = (dx / dist) * dashSpd;
              e.dashVy = (dy / dist) * dashSpd;
              s.rings.push({
                x: e.x,
                y: e.y,
                r: e.r,
                maxR: e.r + 36,
                color: e.bossVariant === 'baibak' ? '#facc15' : '#ef4444',
                life: 0.3,
                maxLife: 0.3,
              });
            }
          }

          if (
            e.bossVariant === 'symbiont' ||
            e.bossVariant === 'baibak' ||
            e.bossVariant === 'chronometer'
          ) {
            e.shootCd -= dt;
            if (e.shootCd <= 0 && dist < 520) {
              e.shootCd = e.bossVariant === 'baibak' ? 2.2 : 2.8;
              const baseAng = Math.atan2(dy, dx);
              const count = e.bossVariant === 'baibak' ? 5 : 3;
              for (let bi = 0; bi < count; bi += 1) {
                const off = (bi - (count - 1) / 2) * 0.24;
                const ang = baseAng + off;
                s.projectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 265,
                  vy: Math.sin(ang) * 265,
                  r: 6,
                  damage: e.damage * 0.62,
                  pierce: 0,
                  ricochetLeft: 0,
                  knockback: 0,
                  hitIds: new Set(),
                  color: e.bossVariant === 'baibak' ? '#ef4444' : '#a855f7',
                  life: 2.2,
                  isEnemy: true,
                });
              }
            }
          }

          // БайБак на каждых потерянных 25% HP выпускает радиальный залп «ЛЕНЬ / ГРЕХ»
          if (e.bossVariant === 'baibak') {
            const hpRatio = e.hp / e.maxHp;
            const mark = e.phaseMark ?? 0;
            if (
              (hpRatio < 0.75 && mark < 1) ||
              (hpRatio < 0.5 && mark < 2) ||
              (hpRatio < 0.25 && mark < 3)
            ) {
              e.phaseMark = mark + 1;
              s.rings.push({
                x: e.x,
                y: e.y,
                r: 20,
                maxR: 220,
                color: '#facc15',
                life: 0.55,
                maxLife: 0.55,
              });
              for (let k = 0; k < 10; k += 1) {
                const ang = (k * Math.PI * 2) / 10;
                s.projectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 230,
                  vy: Math.sin(ang) * 230,
                  r: 6.5,
                  damage: e.damage * 0.55,
                  pierce: 0,
                  ricochetLeft: 0,
                  knockback: 0,
                  hitIds: new Set(),
                  color: '#facc15',
                  life: 2.4,
                  isEnemy: true,
                });
              }
            }
          }
        }

        if (s.tank.state === 'driving') {
          if (dist <= e.r + 30) {
            // Танк давит мутантов гусеницами!
            if (s.tank.ramCd <= 0 || e.kind !== 'boss') {
              const ramDmg = e.kind === 'boss' ? 140 : 280 + s.wave * 35;
              damageEnemy(e, ramDmg, true, '#f97316');
              if (e.hp <= 0) s.extraStats.tankKills += 1;
              spawnGoreBurst(e.x, e.y, 4);
              const kbAng = Math.atan2(e.y - p.y, e.x - p.x);
              e.x += Math.cos(kbAng) * 26;
              e.y += Math.sin(kbAng) * 26;
            }
            if (s.tank.ramCd <= 0) {
              s.tank.ramCd = 0.28;
              s.tank.hp -= e.damage * (e.kind === 'boss' ? 1.15 : 0.45);
              s.shakeTimer = Math.max(s.shakeTimer, 0.08);
              s.shakeMag = Math.max(s.shakeMag, 2.5);
              if (s.tank.hp <= 0) {
                triggerTankBreakout();
                return;
              }
            }
          }
        } else if (dist <= e.r + p.r - 2 && p.invulnTimer <= 0) {
          // Шипованный разгруз: наносит отражённый урон и отталкивает мутанта при касании
          if (p.thornsDmg > 0) {
            damageEnemy(e, p.thornsDmg * p.damageMult, false, '#f59e0b', {
              x: p.x,
              y: p.y,
              force: 1.4,
            });
            if (e.kind !== 'boss' && dist > 0) {
              e.x += ((e.x - p.x) / dist) * 28;
              e.y += ((e.y - p.y) / dist) * 28;
            }
          }
          if (p.dodgeChance > 0 && Math.random() < p.dodgeChance) {
            p.invulnTimer = 0.25;
            s.texts.push({
              x: p.x,
              y: p.y - 26,
              vy: -22,
              text: 'УКЛОНЕНИЕ! 💨',
              color: '#67e8f9',
              life: 0.7,
            });
            spawnParticles(p.x, p.y, '#67e8f9', 5, 100);
          } else {
            p.hp -= e.damage * (1 - p.armor);
            if (p.hp <= 0) {
              s.killedBy = e.tag ? `${e.tag} (Волна ${s.wave})` : `Мутант волны ${s.wave}`;
            }
            p.invulnTimer = 0.34;
            if (e.kind === 'frost' || e.kind === 'smoke') {
              p.frostTimer = Math.max(p.frostTimer, e.kind === 'smoke' ? 0.9 : 1.35);
            }
            if (s.playerHurtBarkCd <= 0) {
              s.playerHurtBarkCd = 3.5;
              s.texts.push({
                x: p.x,
                y: p.y - 26,
                vy: -18,
                text: Math.random() < 0.5 ? 'Сука, больно же!' : 'Ай, бля!',
                color: '#fca5a5',
                life: 1.0,
              });
            }
            s.shakeTimer = 0.14;
            s.shakeMag = 4;
            spawnParticles(p.x, p.y, e.kind === 'frost' ? '#7dd3fc' : '#ef4444', 9, 130);
            tapeSynth.playClick(200);
          }
        }
      }

      // Orbs, Medkits, Nuke & Memes Pickups
      for (let i = s.orbs.length - 1; i >= 0; i -= 1) {
        const orb = s.orbs[i];
        if (orb.type === 'banana') continue; // Банановую кожуру подбирают враги, не игрок!

        const dx = p.x - orb.x;
        const dy = p.y - orb.y;
        const d = Math.hypot(dx, dy);

        const megaPull =
          s.megaMagnetTimer > 0 && (orb.type === 'xp' || orb.type === 'medkit');
        const pullR = megaPull
          ? 2400
          : orb.type === 'nuke' || orb.type === 'pizza'
            ? 55
            : orb.type === 'medkit'
              ? p.magnetRadius * 0.75
              : orb.type === 'red'
                ? p.magnetRadius * 1.2
                : p.magnetRadius;
        if (d < pullR && d > 1) {
          const pullSpeed = megaPull ? 760 : 320 + (1 - d / pullR) * 180;
          orb.x += (dx / d) * pullSpeed * dt;
          orb.y += (dy / d) * pullSpeed * dt;
        }

        if (d <= p.r + orb.r + 4) {
          s.orbs.splice(i, 1);
          if (orb.type === 'red') {
            openRedModal();
            return;
          }
          if (orb.type === 'medkit') {
            const healAmt = Math.max(24, Math.round(p.maxHp * 0.24));
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            s.texts.push({
              x: p.x,
              y: p.y - 28,
              vy: -20,
              text: `+${healAmt} HP ✚`,
              color: '#4ade80',
              life: 1.1,
            });
            spawnParticles(p.x, p.y, '#4ade80', 14, 120);
            tapeSynth.playClick(920);
            continue;
          }
          if (orb.type === 'pizza') {
            p.hp = p.maxHp;
            s.energyTimer = Math.max(s.energyTimer, 6.0);
            s.texts.push({
              x: p.x,
              y: p.y - 32,
              vy: -18,
              text: '🍕 ПИЦЦА! ФУЛЛ HP + БУСТ!',
              color: '#facc15',
              life: 1.8,
            });
            spawnParticles(p.x, p.y, '#facc15', 18, 150);
            tapeSynth.playTabSwitch();
            continue;
          }
          if (orb.type === 'disco') {
            s.discoTimer = 4.5;
            const discoLines = ['ЕБАТЬ КАЧАЕТ!', 'ЗАЖИГАЙ, БЛЯ!', 'А ЧЁ, НОРМ ТРЕК!'];
            let dc = 0;
            for (const e of s.enemies) {
              if (dc < 8 && Math.hypot(e.x - p.x, e.y - p.y) < 420) {
                e.barkText = discoLines[dc % discoLines.length];
                e.barkTimer = 3.2;
                dc += 1;
              }
            }
            s.banner = {
              title: '🪩 ДИСКО-ШАР ВКЛЮЧЁН // ТАНЦУЮТ ВСЕ!',
              subtitle: 'Мутанты ловят ритм на 4.5 секунды — расстреливайте танцпол!',
              tone: 'baibak',
              life: 4.5,
            };
            tapeSynth.playTabSwitch();
            continue;
          }
          if (orb.type === 'megaphone') {
            s.rings.push({
              x: p.x,
              y: p.y,
              r: 20,
              maxR: 620,
              color: '#38bdf8',
              life: 0.5,
              maxLife: 0.5,
            });
            s.shakeTimer = 0.25;
            s.shakeMag = 5;
            s.texts.push({
              x: p.x,
              y: p.y - 34,
              vy: -16,
              text: '📢 А НУ СЪЕБАЛИСЬ ОТСЮДА!!',
              color: '#38bdf8',
              life: 2.0,
            });
            const megaReplies = ['Да не ори ты!', 'Сам пошёл!', 'Оглох бля!'];
            let mc = 0;
            for (const e of s.enemies) {
              const ed = Math.hypot(e.x - p.x, e.y - p.y) || 1;
              if (ed <= 560) {
                const push = e.kind === 'boss' ? 90 : 280;
                e.x = Math.max(e.r + 12, Math.min(WORLD_W - e.r - 12, e.x + ((e.x - p.x) / ed) * push));
                e.y = Math.max(e.r + 12, Math.min(WORLD_H - e.r - 12, e.y + ((e.y - p.y) / ed) * push));
                if (mc < 6) {
                  e.barkText = megaReplies[mc % megaReplies.length];
                  e.barkTimer = 1.8;
                  mc += 1;
                }
              }
            }
            tapeSynth.playCriticalAlarm();
            continue;
          }
          if (orb.type === 'energy') {
            s.energyTimer = 8.0;
            s.texts.push({
              x: p.x,
              y: p.y - 30,
              vy: -18,
              text: '🍺 Я СКОРОСТЬ!! (x1.7)',
              color: '#fb923c',
              life: 1.7,
            });
            spawnParticles(p.x, p.y, '#fb923c', 16, 150);
            tapeSynth.playTabSwitch();
            continue;
          }
          if (orb.type === 'magnet') {
            s.megaMagnetTimer = 1.8;
            s.rings.push({
              x: p.x,
              y: p.y,
              r: 360,
              maxR: 12,
              color: '#ef4444',
              life: 0.45,
              maxLife: 0.45,
            });
            s.texts.push({
              x: p.x,
              y: p.y - 30,
              vy: -18,
              text: '🧲 ГИГА-МАГНИТ!',
              color: '#f87171',
              life: 1.5,
            });
            tapeSynth.playClick(1180);
            continue;
          }
          if (orb.type === 'kis') {
            // Квантовая изолирующая сфера (КИС): импульс поля гиперстазиса HSF
            const hsfRadius = 340;
            s.rings.push({
              x: p.x,
              y: p.y,
              r: 18,
              maxR: hsfRadius,
              color: '#38bdf8',
              life: 0.55,
              maxLife: 0.55,
            });
            for (const en of s.enemies) {
              const ed = Math.hypot(en.x - p.x, en.y - p.y);
              if (ed <= hsfRadius) {
                en.slowTimer = Math.max(en.slowTimer, 3.6);
                en.hitFlash = 0.14;
                const cut = Math.round(en.hp * 0.35);
                if (en.hp > 2 && cut > 0) {
                  en.hp = Math.max(1, en.hp - cut);
                }
                if (ed > 1 && en.kind !== 'boss') {
                  en.x = Math.max(24, Math.min(WORLD_W - 24, en.x + ((en.x - p.x) / ed) * 32));
                  en.y = Math.max(24, Math.min(WORLD_H - 24, en.y + ((en.y - p.y) / ed) * 32));
                }
              }
            }
            s.megaMagnetTimer = Math.max(s.megaMagnetTimer, 0.75);
            s.score += 35;
            s.texts.push({
              x: p.x,
              y: p.y - 32,
              vy: -18,
              text: '🔮 СФЕРА КИС // ГИПЕРСТАЗИС HSF!',
              color: '#67e8f9',
              life: 1.8,
            });
            spawnParticles(p.x, p.y, '#38bdf8', 22, 165);
            tapeSynth.playTabSwitch();
            continue;
          }
          if (orb.type === 'nuke') {
            s.nukeScene = {
              active: true,
              timer: 0,
              maxTimer: 3.35,
              phaseAnnounced: false,
              detonated: false,
              flashAlpha: 0,
            };
            s.banner = {
              title: '☢️ ЯДЕРНАЯ КНОПКА ПОДОБРАНА // ВРЕМЯ ЗАМЕРЛО',
              subtitle: 'Все остановились... оперативник S.T.A.G. достаёт детонатор!',
              tone: 'warning',
              life: 3.4,
            };
            tapeSynth.playAlertBeep();
            return;
          }
          const blackoutMult = s.blackoutWave16 ? 1.5 : 1;
          const gainedXp = Math.max(1, Math.round(orb.value * p.xpMult * blackoutMult));
          p.xp += gainedXp;
          s.score += orb.value * 2;
          tapeSynth.playClick(1040);
          if (p.xp >= p.xpNext) {
            p.xp -= p.xpNext;
            p.level += 1;
            p.xpNext = getNextXpThreshold(p.level, p.xpNext);
            openStatModal();
            return;
          }
        }
      }

      // FX timers
      for (let i = s.bolts.length - 1; i >= 0; i -= 1) {
        s.bolts[i].life -= dt;
        if (s.bolts[i].life <= 0) s.bolts.splice(i, 1);
      }
      for (let i = s.rings.length - 1; i >= 0; i -= 1) {
        const ring = s.rings[i];
        ring.life -= dt;
        ring.r = Math.max(0.5, ring.maxR * Math.max(0, 1 - ring.life / Math.max(0.01, ring.maxLife)));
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
      for (let i = s.casings.length - 1; i >= 0; i -= 1) {
        const c = s.casings[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= 0.92;
        c.vy *= 0.92;
        c.rot += c.vrot * dt;
        c.life -= dt;
        if (c.life <= 0) s.casings.splice(i, 1);
      }
      for (let i = s.splatters.length - 1; i >= 0; i -= 1) {
        s.splatters[i].life -= dt;
        if (s.splatters[i].life <= 0) s.splatters.splice(i, 1);
      }
      for (let i = s.explosions.length - 1; i >= 0; i -= 1) {
        s.explosions[i].life -= dt;
        if (s.explosions[i].life <= 0) s.explosions.splice(i, 1);
      }
      for (let i = s.corpses.length - 1; i >= 0; i -= 1) {
        const cp = s.corpses[i];
        cp.x = Math.max(16, Math.min(WORLD_W - 16, cp.x + cp.vx * dt));
        cp.y = Math.max(16, Math.min(WORLD_H - 16, cp.y + cp.vy * dt));
        if (!cp.landed) {
          cp.z += cp.vz * dt;
          cp.vz -= 740 * dt;
          cp.rot += cp.vrot * dt;
          if (cp.z <= 0) {
            cp.z = 0;
            cp.landed = true;
            cp.vx *= 0.35;
            cp.vy *= 0.35;
            cp.vrot *= 0.25;
            if (s.splatters.length < 150) {
              s.splatters.push({
                x: cp.x,
                y: cp.y,
                r: cp.r * 0.9,
                color: 'rgba(153, 27, 27, 0.35)',
                life: 4.5,
              });
            }
          }
        } else {
          cp.vx *= 0.85;
          cp.vy *= 0.85;
          cp.rot += cp.vrot * dt;
          cp.vrot *= 0.86;
        }
        cp.life -= dt;
        if (cp.life <= 0) s.corpses.splice(i, 1);
      }

      // Жёсткие лимиты памяти/производительности на 25–40+ волнах
      if (s.projectiles.length > 340) s.projectiles.splice(0, s.projectiles.length - 340);
      if (s.rings.length > 42) s.rings.splice(0, s.rings.length - 42);
      if (s.bolts.length > 36) s.bolts.splice(0, s.bolts.length - 36);
      if (s.explosions.length > 24) s.explosions.splice(0, s.explosions.length - 24);
      if (s.meteors.length > 14) s.meteors.splice(0, s.meteors.length - 14);
      if (s.gravWells.length > 4) s.gravWells.splice(0, s.gravWells.length - 4);
      if (s.pools.length > 26) s.pools.splice(0, s.pools.length - 26);
      if (s.particles.length > 140) s.particles.splice(0, s.particles.length - 140);
      if (s.texts.length > 32) s.texts.splice(0, s.texts.length - 32);
      if (s.casings.length > 65) s.casings.splice(0, s.casings.length - 65);
      if (s.corpses.length > 55) s.corpses.splice(0, s.corpses.length - 55);
      if (s.splatters.length > 75) s.splatters.splice(0, s.splatters.length - 75);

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
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        p.x = WORLD_W / 2;
        p.y = WORLD_H / 2;
      }
      const shakeX = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;
      const shakeY = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;
      const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2)) + shakeX;
      const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2)) + shakeY;

      const isVisible = (x: number, y: number, pad = 70) =>
        x >= camX - pad && x <= camX + VIEW_W + pad && y >= camY - pad && y <= camY + VIEW_H + pad;

      // Железобетонный сброс матрицы трансформации и альфы перед каждым кадром!
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#05080b';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      let saveDepth = 0;
      const pushSave = () => {
        ctx.save();
        saveDepth += 1;
      };
      const popRestore = () => {
        if (saveDepth > 0) {
          ctx.restore();
          saveDepth -= 1;
        }
      };

      try {
        pushSave();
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

      // Blood/Bio Splatters on Floor
      for (const sp of s.splatters) {
        if (!isVisible(sp.x, sp.y, sp.r + 10) || !(sp.r > 0.4)) continue;
        ctx.globalAlpha = Math.min(1, sp.life / 2);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Gravity Wells (чёрные дыры — без дорогих radialGradient каждый кадр!)
      for (const gw of s.gravWells) {
        if (!isVisible(gw.x, gw.y, gw.r + 20) || !(gw.r > 1)) continue;
        const alpha = Math.max(0, Math.min(1, gw.life / 0.5));
        pushSave();
        ctx.translate(gw.x, gw.y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(139, 92, 246, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, gw.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(88, 28, 135, 0.48)';
        ctx.beginPath();
        ctx.arc(0, 0, gw.r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(6, gw.r * 0.16), 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(s.elapsedSec * 3.5);
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, gw.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        popRestore();
      }

      // Meteor impact warnings & falling meteors
      for (const mt of s.meteors) {
        if (!isVisible(mt.x, mt.y, mt.r + 120) || !(mt.r > 1)) continue;
        const prog = 1 - Math.max(0, mt.timer / Math.max(0.01, mt.maxTimer));
        pushSave();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Сужающееся кольцо таймера
        ctx.strokeStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(mt.x, mt.y, Math.max(4, mt.r * (1 - prog)), 0, Math.PI * 2);
        ctx.stroke();
        // Падающий огненный метеор сверху (без тяжёлого shadowBlur)
        const fallY = mt.y - (1 - prog) * 240;
        const fallX = mt.x - (1 - prog) * 65;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
        ctx.beginPath();
        ctx.arc(fallX, fallY, 15 + prog * 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(fallX, fallY, 10 + prog * 5, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
      }

      // Acid Pools & Enemy Spore Clouds
      for (const pool of s.pools) {
        if (!isVisible(pool.x, pool.y, pool.r + 10) || !(pool.r > 0.5)) continue;
        ctx.fillStyle = pool.isEnemy
          ? 'rgba(101, 163, 13, 0.22)'
          : 'rgba(132, 204, 22, 0.25)';
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pool.isEnemy
          ? 'rgba(217, 249, 157, 0.45)'
          : 'rgba(163, 230, 53, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Weapon Crate Drops on the map
      for (const drop of s.weaponDrops) {
        const wMeta = WEAPONS[drop.weaponId];
        const bob = Math.sin(s.elapsedSec * 5 + drop.id) * 2.5;
        pushSave();
        ctx.translate(drop.x, drop.y + bob);
        // Pulse ring
        ctx.strokeStyle = wMeta.color;
        ctx.globalAlpha = 0.45 + Math.sin(s.elapsedSec * 6) * 0.25;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Crate box
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-13, -10, 26, 20);
        ctx.strokeStyle = wMeta.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-13, -10, 26, 20);
        // Weapon icon stripe
        ctx.fillStyle = wMeta.color;
        ctx.fillRect(-8, -2.5, 16, 5);
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(wMeta.name, 0, -16);
        popRestore();
      }

      // Интерактивные бочки, крио-баллоны и электрощитки на карте
      for (const prop of s.props) {
        pushSave();
        ctx.translate(prop.x, prop.y);
        if (prop.kind === 'fuel') {
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-10, -13, 20, 26);
          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-10, -13, 20, 26);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-10, -3, 20, 6);
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fca5a5';
          ctx.fillText('🛢️ ТОПЛИВО', 0, -17);
        } else if (prop.kind === 'cryo') {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(-9, -13, 18, 26);
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-9, -13, 18, 26);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(-9, -2, 18, 4);
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText('🧊 КРИО', 0, -17);
        } else {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(-11, -11, 22, 22);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.strokeRect(-11, -11, 22, 22);
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
          ctx.font = 'bold 8.5px monospace';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#fde047';
          ctx.fillText('⚡ ЩИТОК', 0, -15);
        }
        popRestore();
      }

      // Авто-турель Инженера S.T.A.G.
      if (s.turret) {
        const tur = s.turret;
        pushSave();
        ctx.translate(tur.x, tur.y);
        // Тренога
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-11, -10);
        ctx.lineTo(11, 10);
        ctx.moveTo(11, -10);
        ctx.lineTo(-11, 10);
        ctx.stroke();
        ctx.rotate(tur.aimAngle);
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(6, -2.5, 16, 5);
        popRestore();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(tur.x - 16, tur.y - 20, 32, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(tur.x - 16, tur.y - 20, 32 * Math.max(0, tur.life / tur.maxLife), 4);
      }

      // Vamp Aura
      if (s.redPowers.vampirism >= 2) {
        const auraR = 70 + s.redPowers.vampirism * 10;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shock Rings
      for (const ring of s.rings) {
        if (!isVisible(ring.x, ring.y, ring.r + 16) || !(ring.r > 0.4)) continue;
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, ring.life / Math.max(0.01, ring.maxLife)));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Orbs (Yellow XP, Red Mutagens, Medkits & Nuke Button)
      for (const orb of s.orbs) {
        if (!isVisible(orb.x, orb.y, 40)) continue;
        if (orb.type === 'nuke') {
          const pulse = 1 + Math.sin(s.elapsedSec * 9) * 0.12;
          pushSave();
          ctx.translate(orb.x, orb.y);
          // Сигнальное кольцо вокруг ядерной кнопки
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
          ctx.stroke();

          // Жёлто-чёрный корпус пульта
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-12, -10, 24, 20);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.strokeRect(-12, -10, 24, 20);
          // Большая красная кнопка в центре
          ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fee2e2';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#facc15';
          ctx.fillText('☢️ ЯДЕРКА', 0, -16);
          popRestore();
        } else if (orb.type === 'medkit') {
          const bob = Math.sin(s.elapsedSec * 5 + orb.x) * 1.6;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-9, -7, 18, 14);
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-9, -7, 18, 14);
          // Красный крест
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-2, -4.5, 4, 9);
          ctx.fillRect(-4.5, -2, 9, 4);
          popRestore();
        } else if (orb.type === 'disco') {
          const bob = Math.sin(s.elapsedSec * 7 + orb.x) * 2;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.fillStyle = 'rgba(240, 171, 252, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e879f9';
          ctx.beginPath();
          ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f0abfc';
          ctx.fillText('🪩 ДИСКО', 0, -14);
          popRestore();
        } else if (orb.type === 'megaphone') {
          const bob = Math.sin(s.elapsedSec * 6 + orb.x) * 2;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(-7, -3);
          ctx.lineTo(8, -8);
          ctx.lineTo(8, 8);
          ctx.lineTo(-7, 3);
          ctx.closePath();
          ctx.fill();
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText('📢 РУПОР', 0, -14);
          popRestore();
        } else if (orb.type === 'energy') {
          const bob = Math.sin(s.elapsedSec * 6 + orb.x) * 2;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(-5, -8, 10, 16);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-5, -8, 10, 16);
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.fillText('🍺 ЯГА', 0, -14);
          popRestore();
        } else if (orb.type === 'banana') {
          pushSave();
          ctx.translate(orb.x, orb.y);
          ctx.beginPath();
          ctx.arc(0, 2, 8, Math.PI * 0.15, Math.PI * 0.85);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#facc15';
          ctx.stroke();
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          ctx.fillText('🍌', 0, -9);
          popRestore();
        } else if (orb.type === 'magnet') {
          const bob = Math.sin(s.elapsedSec * 6 + orb.x) * 2;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 7, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-9, 0, 4, 5);
          ctx.fillRect(5, 0, 4, 5);
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fca5a5';
          ctx.fillText('🧲 МАГНИТ', 0, -13);
          popRestore();
        } else if (orb.type === 'pizza') {
          const bob = Math.sin(s.elapsedSec * 6) * 2;
          pushSave();
          ctx.translate(orb.x, orb.y + bob);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(9, 8);
          ctx.lineTo(-9, 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(-1, 1, 2, 0, Math.PI * 2);
          ctx.arc(3, 4, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 9.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fde047';
          ctx.fillText('🍕 ПИЦЦА', 0, -15);
          popRestore();
        } else if (orb.type === 'red') {
          const pulse = 1 + Math.sin(s.elapsedSec * 7) * 0.14;
          const rr = orb.r * pulse;
          ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          ctx.beginPath();
          ctx.arc(orb.x, orb.y, rr + 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(orb.x, orb.y, rr, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fee2e2';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(orb.x, orb.y, rr * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else if (orb.type === 'kis') {
          const pulse = 1 + Math.sin(s.elapsedSec * 8) * 0.14;
          pushSave();
          ctx.translate(orb.x, orb.y);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14 * pulse, 6.5 * pulse, s.elapsedSec * 3.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath();
          ctx.arc(-2, -2, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText('🔮 КИС', 0, -14);
          popRestore();
        } else {
          // Быстрый ромбик опыта без save/restore и shadowBlur!
          const hs = orb.r * 0.8;
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(orb.x, orb.y - hs);
          ctx.lineTo(orb.x + hs, orb.y);
          ctx.lineTo(orb.x, orb.y + hs);
          ctx.lineTo(orb.x - hs, orb.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Shell Casings & Mutant Gore/Cloth Scraps
      for (const c of s.casings) {
        if (!isVisible(c.x, c.y, 20)) continue;
        pushSave();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.min(1, c.life * 2);
        ctx.fillStyle = c.color ?? '#fbbf24';
        const cw = c.w ?? 4;
        const ch = c.h ?? 2;
        ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
        popRestore();
      }

      // 2D Zombie & Lore Experiment Sprites
      let nukeBubbleCount = 0;
      for (const e of s.enemies) {
        if (!isVisible(e.x, e.y, e.r + 45)) continue;
        const angToPlayer = Math.atan2(p.y - e.y, p.x - e.x);
        const nukeActive = Boolean(s.nukeScene?.active || s.tankScene?.active || s.pillScene?.stage === 'freeze');
        const lookSwing =
          s.nukeScene?.active
            ? Math.sin(s.nukeScene.timer * 10 + e.id * 1.9) * 0.85
            : 0;
        const walkWobble = nukeActive
          ? lookSwing
          : Math.sin(s.elapsedSec * (e.kind === 'runner' ? 14 : 8) + e.id) * 0.14;
        const armReach = nukeActive
          ? 0
          : Math.sin(s.elapsedSec * (e.kind === 'runner' ? 12 : 6) + e.id) * 2.2;
        const sc = e.r / 13;

        if (e.kind === 'elite' || e.kind === 'boss' || e.isApex) {
          ctx.strokeStyle =
            e.bossVariant === 'baibak'
              ? '#dc2626'
              : e.isApex
                ? '#f59e0b'
                : e.kind === 'boss'
                  ? '#facc15'
                  : '#ef4444';
          ctx.lineWidth = e.bossVariant === 'baibak' ? 3 : e.isApex ? 2.4 : 2.2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2);
          ctx.stroke();
        } else if (e.kind === 'frost') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 5, 0, Math.PI * 2);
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
          // М-03 POLICE — тяжёлый бронемутант полиции
          skin = '#64748b';
          clothes = '#1e3a8a';
          eyeColor = '#f472b6';
        } else if (e.kind === 'acid') {
          // О-12 «Носитель»
          skin = '#a3e635';
          clothes = '#3f6212';
          eyeColor = '#ecfccb';
        } else if (e.kind === 'spine') {
          // М-02 «Спинорост»
          skin = '#c084fc';
          clothes = '#581c87';
          eyeColor = '#fef08a';
        } else if (e.kind === 'frost') {
          // О-19 «Обмороженный»
          skin = '#bae6fd';
          clothes = '#0c4a6e';
          eyeColor = '#e0f2fe';
        } else if (e.kind === 'elite') {
          // О-13 «Голем»
          skin = '#94a3b8';
          clothes = '#475569';
          eyeColor = '#ef4444';
        } else if (e.kind === 'boss') {
          if (e.bossVariant === 'baibak') {
            skin = '#18181b';
            clothes = '#7f1d1d';
            eyeColor = '#facc15';
          } else if (e.bossVariant === 'phantom') {
            skin = '#d8b4fe';
            clothes = '#581c87';
            eyeColor = '#38bdf8';
          } else {
            skin = '#dc2626';
            clothes = '#450a0a';
            eyeColor = '#facc15';
          }
        }

        if (e.isSesInspector) {
          skin = '#fde68a';
          clothes = '#f8fafc';
          eyeColor = '#0f172a';
        }
        if (e.hitFlash > 0) {
          skin = '#ffffff';
          clothes = '#e2e8f0';
        } else if (e.slowTimer > 0) {
          skin = '#38bdf8';
          clothes = '#0369a1';
        }

        if (e.kind === 'smoke') {
          // Квантовая Дымовая сущность (Фаза 5: полуразумное облако распада с ледяно-голубым ядром)
          pushSave();
          ctx.translate(e.x, e.y);
          const spin = s.elapsedSec * 3.4 + e.id;
          ctx.fillStyle = e.hitFlash > 0 ? 'rgba(224, 242, 254, 0.9)' : 'rgba(15, 23, 42, 0.88)';
          for (let k = 0; k < 5; k += 1) {
            const ang = spin + (k * Math.PI * 2) / 5;
            const ox = Math.cos(ang) * (e.r * 0.42);
            const oy = Math.sin(ang) * (e.r * 0.42);
            ctx.beginPath();
            ctx.arc(ox, oy, e.r * 0.56, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : 'rgba(2, 6, 23, 0.95)';
          ctx.beginPath();
          ctx.arc(0, 0, e.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          const corePulse = 1 + Math.sin(s.elapsedSec * 9 + e.id) * 0.2;
          ctx.fillStyle = e.slowTimer > 0 ? '#bae6fd' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, 5.2 * corePulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f0f9ff';
          ctx.beginPath();
          ctx.arc(0, 0, 2.2 * corePulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 3, 0, Math.PI * 2);
          ctx.stroke();
          popRestore();
        } else {
        pushSave();
        ctx.translate(e.x, e.y);
        if (e.bossVariant === 'phantom') {
          ctx.globalAlpha = 0.65 + Math.sin(s.elapsedSec * 12) * 0.2;
        }
        if (e.slipTimer && e.slipTimer > 0) {
          ctx.rotate(s.elapsedSec * 18 + e.id);
        } else if (s.discoTimer > 0 && e.bossVariant !== 'baibak') {
          ctx.rotate(angToPlayer + Math.sin(s.elapsedSec * 14 + e.id) * 0.55);
          ctx.translate(0, Math.abs(Math.sin(s.elapsedSec * 14 + e.id)) * -4);
        } else {
          ctx.rotate(angToPlayer + walkWobble);
        }

        ctx.fillStyle = skin;
        ctx.fillRect(3 * sc, -10.5 * sc + armReach * 0.4, (13 + armReach) * sc, 4 * sc);
        ctx.fillRect(3 * sc, 6.5 * sc - armReach * 0.4, (13 - armReach) * sc, 4 * sc);
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#1e293b';
        ctx.fillRect((15 + armReach) * sc, -10 * sc + armReach * 0.4, 3 * sc, 3 * sc);
        ctx.fillRect((15 - armReach) * sc, 7 * sc - armReach * 0.4, 3 * sc, 3 * sc);

        ctx.fillStyle = clothes;
        ctx.beginPath();
        ctx.ellipse(-1 * sc, 0, 7.5 * sc, 11.5 * sc, 0, 0, Math.PI * 2);
        ctx.fill();

        if (e.kind === 'acid') {
          ctx.fillStyle = '#bef264';
          ctx.beginPath();
          ctx.arc(-4 * sc, -5 * sc, 3.8 * sc, 0, Math.PI * 2);
          ctx.arc(-5 * sc, 4 * sc, 3.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.kind === 'spine') {
          // Спинные шипы М-02
          ctx.fillStyle = '#e9d5ff';
          ctx.fillRect(-8 * sc, -5 * sc, 5 * sc, 2 * sc);
          ctx.fillRect(-9 * sc, -1 * sc, 6 * sc, 2 * sc);
          ctx.fillRect(-8 * sc, 3 * sc, 5 * sc, 2 * sc);
        } else if (e.kind === 'brute') {
          // Наплечники POLICE М-03
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-3 * sc, -10 * sc, 4 * sc, 3 * sc);
          ctx.fillRect(-3 * sc, 7 * sc, 4 * sc, 3 * sc);
        } else if (e.isSesInspector) {
          // Папка СЭС в руках у инспектора
          ctx.fillStyle = '#92400e';
          ctx.fillRect(10 * sc, -12 * sc, 7 * sc, 9 * sc);
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(11 * sc, -11 * sc, 5 * sc, 7 * sc);
        } else if (e.kind === 'elite' || e.kind === 'boss') {
          ctx.fillStyle =
            e.bossVariant === 'baibak'
              ? '#facc15'
              : e.kind === 'boss'
                ? '#fca5a5'
                : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(-2 * sc, -9 * sc, 3 * sc, 0, Math.PI * 2);
          ctx.arc(-2 * sc, 9 * sc, 3 * sc, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(2.5 * sc, 0, 6.8 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Шлем для М-03 POLICE или корона-роговая маска для БайБака
        if (e.kind === 'brute') {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(1.5 * sc, 0, 7.2 * sc, Math.PI * 0.45, Math.PI * 1.55);
          ctx.fill();
        } else if (e.bossVariant === 'baibak') {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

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

        popRestore();
        }

        if (e.burnTimer > 0) {
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (e.smokeTimer && e.smokeTimer > 0) {
          pushSave();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(e.x + 5, e.y - 4, 7, 2.2);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(e.x + 11, e.y - 4, 2.5, 2.2);
          ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
          const smokeLift = ((s.elapsedSec * 16 + e.id) % 12);
          ctx.beginPath();
          ctx.arc(e.x + 13, e.y - 6 - smokeLift, 2.5, 0, Math.PI * 2);
          ctx.fill();
          popRestore();
        }

        if (
          e.tag &&
          (e.kind === 'elite' ||
            e.kind === 'boss' ||
            e.kind === 'brute' ||
            e.kind === 'smoke' ||
            e.isApex)
        ) {
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle =
            e.bossVariant === 'baibak'
              ? '#facc15'
              : e.kind === 'boss'
                ? '#fca5a5'
                : e.isApex
                  ? '#fbbf24'
                  : e.kind === 'smoke'
                    ? '#7dd3fc'
                    : e.kind === 'elite'
                      ? '#f87171'
                      : '#93c5fd';
          ctx.fillText(e.tag, e.x, e.y - e.r - 14);
        }

        if (
          e.hp < e.maxHp &&
          (e.kind === 'brute' ||
            e.kind === 'elite' ||
            e.kind === 'boss' ||
            e.kind === 'smoke' ||
            e.isApex)
        ) {
          const bw = e.r * 2;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw, 4);
          ctx.fillStyle = e.kind === 'elite' || e.kind === 'boss' ? '#ef4444' : '#34d399';
          ctx.fillRect(e.x - bw / 2, e.y - e.r - 10, bw * (e.hp / e.maxHp), 4);
        }

        // Жёсткие панические выкрики мутантов во время переглядывания
        if (
          s.nukeScene?.active &&
          s.nukeScene.timer >= 0.45 &&
          s.nukeScene.timer < 2.35 &&
          nukeBubbleCount < 28 &&
          Math.hypot(e.x - p.x, e.y - p.y) < 480
        ) {
          nukeBubbleCount += 1;
          const phrases = [
            'ПИЗДААААА',
            'БЛЯЯЯ',
            'ЕБАААААТЬ',
            'ЗАБЕРИТЕ ЕБУЧУЮ КНОПКУ',
            'СУКА НЕТ!!',
            'НАМ ПИЗДЕЦ!!',
            'БЛЯТЬ, НЕ ЖМИ!',
            'АХУЕТЬ...',
            'ПЗДЦ НАХУЙ!!',
            'ЧТО ЭТО БЛЯ?!',
            'ОЙ БЛЯЯЯТЬ',
            'ПИЗДА НАМ ВСЕМ!',
          ];
          const label = phrases[(e.id * 7 + (e.kind === 'boss' ? 3 : 0)) % phrases.length];
          const isAlert = e.id % 2 === 0;
          pushSave();
          ctx.font = 'bold 10px monospace';
          const tw = ctx.measureText(label).width;
          const bx = e.x - tw / 2 - 5;
          const by = e.y - e.r - 27;
          ctx.fillStyle = 'rgba(10, 10, 14, 0.82)';
          ctx.fillRect(bx, by, tw + 10, 14);
          ctx.strokeStyle = isAlert ? '#ef4444' : '#facc15';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, tw + 10, 14);
          ctx.textAlign = 'center';
          ctx.fillStyle = isAlert ? '#fca5a5' : '#fef08a';
          ctx.fillText(label, e.x, e.y - e.r - 17);
          popRestore();
        } else if (
          s.pillScene?.active &&
          (s.pillScene.stage === 'freeze' || s.pillScene.stage === 'flee') &&
          nukeBubbleCount < 22 &&
          Math.hypot(e.x - p.x, e.y - p.y) < 460
        ) {
          nukeBubbleCount += 1;
          const label = 'НУ НАХЕР';
          pushSave();
          ctx.font = 'bold 10px monospace';
          const tw = ctx.measureText(label).width;
          const bx = e.x - tw / 2 - 4;
          const by = e.y - e.r - 25;
          ctx.fillStyle = 'rgba(10, 12, 18, 0.84)';
          ctx.fillRect(bx, by, tw + 8, 13);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, tw + 8, 13);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(label, e.x, e.y - e.r - 15.5);
          popRestore();
        } else if (
          !s.nukeScene?.active &&
          !s.tankScene?.active &&
          !s.pillScene?.active &&
          e.barkTimer &&
          e.barkTimer > 0 &&
          e.barkText
        ) {
          pushSave();
          ctx.font = 'bold 9.5px monospace';
          const tw = ctx.measureText(e.barkText).width;
          const bx = e.x - tw / 2 - 4;
          const by = e.y - e.r - 25;
          ctx.fillStyle = 'rgba(8, 12, 18, 0.8)';
          ctx.fillRect(bx, by, tw + 8, 13);
          ctx.strokeStyle =
            e.kind === 'boss' || e.kind === 'elite' ? '#ef4444' : 'rgba(248, 113, 113, 0.65)';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, tw + 8, 13);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fecaca';
          ctx.fillText(e.barkText, e.x, e.y - e.r - 15.5);
          popRestore();
        }
      }

      // Маленький мутантик в тёмных очках («Синяя таблетка или Красная?»)
      const mini = s.pillScene?.miniMutant ?? s.emptySearch?.fleeingMini;
      if (mini) {
        pushSave();
        ctx.translate(mini.x, mini.y);
        ctx.rotate(mini.aimAngle);
        // Крошечный зелёный мутантик
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(2, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        // Тёмные очки «Матрицы»
        ctx.fillStyle = '#020617';
        ctx.fillRect(4.5, -4, 2.5, 3.2);
        ctx.fillRect(4.5, 0.8, 2.5, 3.2);
        popRestore();

        if (s.pillScene?.miniMutant) {
          pushSave();
          const msg = 'Синяя или Красная? 💊';
          ctx.font = 'bold 10px monospace';
          const tw = ctx.measureText(msg).width;
          ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
          ctx.fillRect(mini.x - tw / 2 - 5, mini.y - 29, tw + 10, 14);
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 1;
          ctx.strokeRect(mini.x - tw / 2 - 5, mini.y - 29, tw + 10, 14);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e0f2fe';
          ctx.fillText(msg, mini.x, mini.y - 19);
          popRestore();
        }
      }

      // Союзный «БайБак» (2D-спрайт Проекта «ГРЕХ» до 9-й волны)
      if (s.baibakAlly.active) {
        const ally = s.baibakAlly;
        const pulseR = 26 + Math.sin(s.elapsedSec * 9) * 3;

        // Багрово-золотая аура союзника
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ally.x, ally.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();

        pushSave();
        ctx.translate(ally.x, ally.y);
        ctx.rotate(ally.aimAngle);

        // Мощные руки с когтями + тяжёлый багрово-золотой ствол «ГРЕХ»
        const claw = Math.sin(s.elapsedSec * 16) * 3;
        ctx.fillStyle = '#18181b';
        ctx.fillRect(4, -14, 18 + claw, 6);
        ctx.fillRect(4, 8, 18 - claw, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(21 + claw, -13, 6, 4);
        ctx.fillRect(21 - claw, 9, 6, 4);
        // Ствол в руках БайБака
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(5, -2.5, 22, 5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(19, -1.5, 9, 3);

        // Тёмно-багровый корпус
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 12, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Голова с ало-золотым взглядом
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(4, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(9, -3.2, 2, 0, Math.PI * 2);
        ctx.arc(9, 3.2, 2, 0, Math.PI * 2);
        ctx.fill();
        popRestore();

        // Подпись и таймер присутствия
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15';
        ctx.fillText('БАЙБАК [СОЮЗНИК?]', ally.x, ally.y - 32);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ally.x - 22, ally.y - 26, 44, 4);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(
          ally.x - 22,
          ally.y - 26,
          44 * Math.max(0, ally.life / ally.maxLife),
          4
        );
      }

      // Projectiles (без тормозящего shadowBlur + с отсечением за экраном)
      for (const proj of s.projectiles) {
        if (!isVisible(proj.x, proj.y, 40) || !(proj.r > 0.3)) continue;
        if (proj.isTankShell) {
          const ang = Math.atan2(proj.vy, proj.vx);
          pushSave();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
          ctx.beginPath();
          ctx.moveTo(-30, -3.5);
          ctx.lineTo(8, -5);
          ctx.lineTo(14, 0);
          ctx.lineTo(8, 5);
          ctx.lineTo(-30, 3.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          popRestore();
        } else if (proj.isHomingRocket) {
          const ang = Math.atan2(proj.vy, proj.vx);
          pushSave();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(-7, -2.5, 13, 5);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(-8, 0, 3, 0, Math.PI * 2);
          ctx.fill();
          popRestore();
        } else if (proj.isColdFlame) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, proj.r + 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, Math.max(2, proj.r * 0.58), 0, Math.PI * 2);
          ctx.fill();
        } else if (proj.isPoison) {
          const ang = Math.atan2(proj.vy, proj.vx);
          pushSave();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#a3e635';
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(-5, -2.2);
          ctx.lineTo(-5, 2.2);
          ctx.closePath();
          ctx.fill();
          popRestore();
        } else {
          ctx.fillStyle = proj.color;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, proj.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Огненные взрывы (быстрые концентрические круги без создания CanvasGradient на каждый кадр!)
      for (const exp of s.explosions) {
        if (!isVisible(exp.x, exp.y, exp.r + 20) || !(exp.r > 1)) continue;
        const prog = 1 - Math.max(0, exp.life / Math.max(0.01, exp.maxLife));
        const curR = Math.max(2, exp.r * (0.28 + prog * 0.72));
        const alpha = Math.max(0, Math.min(1, exp.life / Math.max(0.01, exp.maxLife)));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(220, 38, 38, 0.38)';
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, curR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(249, 115, 22, 0.65)';
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, curR * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
        ctx.beginPath();
        ctx.arc(exp.x, exp.y, curR * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Drones, Ball Lightnings, Saw Blades, Shadow Clones (with Fusion visuals)
      const swarmDrawLvl = s.fusions.swarm_hive;
      const dronesLvl = Math.max(s.redPowers.drones, swarmDrawLvl > 0 ? swarmDrawLvl + 2 : 0);
      if (dronesLvl > 0) {
        const count = Math.min(4, dronesLvl);
        for (let d = 0; d < count; d += 1) {
          const ang = s.elapsedSec * 1.9 + (d * Math.PI * 2) / count;
          const dx = p.x + Math.cos(ang) * 52;
          const dy = p.y + Math.sin(ang) * 52;
          if (s.droneHealFx > 0) {
            pushSave();
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(dx, dy);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            popRestore();
          }
          pushSave();
          ctx.translate(dx, dy);
          ctx.rotate(s.elapsedSec * 6);
          ctx.strokeStyle = swarmDrawLvl > 0 ? '#a7f3d0' : '#67e8f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, -7);
          ctx.lineTo(7, 7);
          ctx.moveTo(7, -7);
          ctx.lineTo(-7, 7);
          ctx.stroke();
          ctx.fillStyle = s.droneHealFx > 0 ? '#34d399' : '#0891b2';
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          popRestore();
        }
      }

      const cloneDrawLvl = Math.max(s.redPowers.shadow_clone, swarmDrawLvl > 0 ? swarmDrawLvl + 2 : 0);
      if (cloneDrawLvl > 0) {
        const cloneCount = swarmDrawLvl > 0 ? 2 : 1;
        for (let ci = 0; ci < cloneCount; ci += 1) {
          const sideAng = s.elapsedSec * 1.4 + (ci === 0 ? 0 : Math.PI);
          const cx = p.x + Math.cos(sideAng) * 38;
          const cy = p.y + Math.sin(sideAng) * 38;
          pushSave();
          ctx.translate(cx, cy);
          ctx.globalAlpha = 0.62 + Math.sin(s.elapsedSec * 12) * 0.14;
          ctx.fillStyle = 'rgba(96, 165, 250, 0.3)';
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          popRestore();
        }
      }

      const stormDrawLvl = s.fusions.thunder_storm;
      const ballLvl = Math.max(s.redPowers.ball_lightning, stormDrawLvl > 0 ? stormDrawLvl + 2 : 0);
      if (ballLvl > 0) {
        const count = stormDrawLvl > 0 ? Math.min(4, 2 + Math.floor(stormDrawLvl / 2)) : Math.min(3, 1 + Math.floor(ballLvl / 2));
        for (let b = 0; b < count; b += 1) {
          const ang = s.elapsedSec * 2.2 + (b * Math.PI * 2) / count;
          const bx = p.x + Math.cos(ang) * 78;
          const by = p.y + Math.sin(ang) * 78;
          ctx.fillStyle = stormDrawLvl > 0 ? 'rgba(250, 204, 21, 0.3)' : 'rgba(168, 85, 247, 0.3)';
          ctx.beginPath();
          ctx.arc(bx, by, stormDrawLvl > 0 ? 14 : 11.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stormDrawLvl > 0 ? '#fde047' : '#c084fc';
          ctx.beginPath();
          ctx.arc(bx, by, stormDrawLvl > 0 ? 9 : 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const vortexDrawLvl = s.fusions.death_vortex;
      const bladesLvl = Math.max(s.redPowers.blades, vortexDrawLvl > 0 ? vortexDrawLvl + 2 : 0);
      if (bladesLvl > 0) {
        const count = 1 + bladesLvl + (vortexDrawLvl > 0 ? 2 : 0);
        const orbitR = vortexDrawLvl > 0 ? 74 : 62;
        for (let i = 0; i < count; i += 1) {
          const ang =
            s.elapsedSec * ((3.1 + bladesLvl * 0.35) * (vortexDrawLvl > 0 ? 1.55 : 1)) +
            (i * Math.PI * 2) / count;
          const bx = p.x + Math.cos(ang) * orbitR;
          const by = p.y + Math.sin(ang) * orbitR;
          pushSave();
          ctx.translate(bx, by);
          ctx.rotate(s.elapsedSec * 14);
          ctx.strokeStyle = vortexDrawLvl > 0 ? '#34d399' : '#f8fafc';
          ctx.fillStyle = vortexDrawLvl > 0 ? '#f43f5e' : '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let t = 0; t < 8; t += 1) {
            const ta = (t * Math.PI * 2) / 8;
            const rOuter = t % 2 === 0 ? 11 : 6;
            if (t === 0) ctx.moveTo(Math.cos(ta) * rOuter, Math.sin(ta) * rOuter);
            else ctx.lineTo(Math.cos(ta) * rOuter, Math.sin(ta) * rOuter);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          popRestore();
        }
      }

      // 2D Танк S.T.A.G. (припаркованный, управляемый или дымящийся перед детонацией)
      const showWreck = Boolean(s.tankScene && !s.tankScene.detonated);
      if (s.tank.state !== 'none' || showWreck) {
        const tx = showWreck && s.tankScene ? s.tankScene.tankX : s.tank.x;
        const ty = showWreck && s.tankScene ? s.tankScene.tankY : s.tank.y;
        const bAng = s.tank.bodyAngle;
        const tAng = s.tank.turretAngle;
        const tRecoil = s.tank.recoil;

        if (s.tank.state === 'parked') {
          const pulse = 1 + Math.sin(s.elapsedSec * 7) * 0.1;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(tx, ty, 38 * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }

        pushSave();
        ctx.translate(tx, ty);
        ctx.rotate(bAng);

        // Гусеницы
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-26, -21, 52, 9);
        ctx.fillRect(-26, 12, 52, 9);
        ctx.fillStyle = '#334155';
        for (let g = -22; g <= 20; g += 7) {
          ctx.fillRect(g, -20, 3, 7);
          ctx.fillRect(g, 13, 3, 7);
        }

        // Бронекорпус
        ctx.fillStyle = showWreck ? '#7c2d12' : '#065f46';
        ctx.fillRect(-22, -14, 44, 28);
        ctx.strokeStyle = showWreck ? '#f97316' : '#34d399';
        ctx.lineWidth = 2;
        ctx.strokeRect(-22, -14, 44, 28);
        popRestore();

        // Вращающаяся башня + 120-мм пушка с откатом
        pushSave();
        ctx.translate(tx, ty);
        ctx.rotate(tAng);
        // Ствол
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(10 - tRecoil, -3.5, 28, 7);
        ctx.fillStyle = showWreck ? '#f97316' : '#10b981';
        ctx.fillRect(34 - tRecoil, -4.5, 6, 9);
        // Явный конус дульного пламени и вспышки при выстреле 120-мм пушки!
        if (s.tank.muzzleFlash > 0 && !showWreck) {
          const mfAlpha = Math.min(1, s.tank.muzzleFlash / 0.12);
          pushSave();
          ctx.globalAlpha = mfAlpha;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(40 - tRecoil, 0);
          ctx.lineTo(74 - tRecoil, -15);
          ctx.lineTo(66 - tRecoil, 0);
          ctx.lineTo(74 - tRecoil, 15);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(44 - tRecoil, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          popRestore();
        }
        // Спаренный пулемёт
        ctx.fillStyle = '#475569';
        ctx.fillRect(10, 5, 16, 2.5);
        // Башня
        ctx.fillStyle = showWreck ? '#9a3412' : '#047857';
        ctx.beginPath();
        ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        popRestore();

        if (s.tank.state === 'parked') {
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#6ee7b7';
          ctx.fillText('🛡️ ТАНК S.T.A.G. (ПОДОЙДИТЕ)', tx, ty - 34);
        } else if (s.tank.state === 'driving') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(tx - 26, ty - 32, 52, 5);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(tx - 26, ty - 32, 52 * Math.max(0, s.tank.hp / s.tank.maxHp), 5);
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#a7f3d0';
          ctx.fillText('🛡️ S.T.A.G. TANK', tx, ty - 37);
        }
      }

      // 2D Human S.T.A.G. Operative with Equipped Weapon / Flamethrower Sprite (hidden while inside tank)
      if (s.tank.state !== 'driving') {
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
      const weap = WEAPONS[p.weaponId];

      pushSave();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.aimAngle);

      // Optional Laser Sight
      if (weap.laserColor) {
        ctx.strokeStyle = weap.laserColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(22, 0.5);
        ctx.lineTo(240, 0.5);
        ctx.stroke();
      }

      // Boots
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5 + legStride, -8.5, 8, 4.5);
      ctx.fillRect(-5 - legStride, 4, 8, 4.5);

      // Backpack
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(-13, -7, 6, 14);

      // Armored Torso
      ctx.fillStyle = p.invulnTimer > 0 ? '#ef4444' : '#059669';
      ctx.beginPath();
      ctx.ellipse(-1, 0, 8.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Hands & Recoil offset
      const rx = -p.recoil;
      ctx.fillStyle = '#34d399';
      if (weap.id === 'pm') {
        ctx.fillRect(3 + rx, -5.5, 8, 3.8);
        ctx.fillRect(3 + rx, 1.8, 8, 3.8);
        ctx.fillStyle = '#334155';
        ctx.fillRect(10 + rx, -1.6, 8, 3.2);
      } else if (weap.id === 'pkm') {
        ctx.fillRect(2 + rx, -9.5, 10, 4);
        ctx.fillRect(4 + rx, 5.5, 11, 4);
        ctx.fillStyle = '#166534'; // ammo box
        ctx.fillRect(6 + rx, 2, 6, 5);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(2 + rx, -2, 22, 4.4);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(22 + rx, -1, 7, 2);
      } else if (weap.id === 'saiga') {
        ctx.fillRect(2 + rx, -9, 10, 4);
        ctx.fillRect(4 + rx, 5, 11, 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(2 + rx, -2.5, 19, 5);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(18 + rx, -1.8, 6, 3.6);
      } else {
        // AK74 / M4 / Bizon / VSS
        ctx.fillRect(2 + rx, -9.5, 10, 4);
        ctx.fillRect(4 + rx, 5.5, 11, 4);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3 + rx, -1.7, 18, 3.6);
        ctx.fillStyle = weap.color;
        ctx.fillRect(17 + rx, -1, weap.id === 'vss' ? 11 : 8, 2.2);
      }

      // Muzzle Flash
      if (p.muzzleFlash > 0) {
        const flashX = weap.id === 'pm' ? 19 : weap.id === 'pkm' ? 29 : 27;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(flashX + rx, 0, weap.id === 'saiga' ? 9 : 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Helmet & NVG Visor
      ctx.fillStyle = p.invulnTimer > 0 ? '#fca5a5' : '#10b981';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(4.5, -4.2, 3.2, 8.4);

      popRestore();

      if (p.frostTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = p.frostTimer > 0 ? '#7dd3fc' : '#6ee7b7';
      ctx.fillText('S.T.A.G.', p.x, p.y - 20);

      // Сцена «АЛ БИ БЕК!» с огнемётом при выходе из сломанного танка
      if (s.tankScene?.active && s.tankScene.timer >= 0.85 && s.tankScene.timer < 2.55) {
        pushSave();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.aimAngle);
        // Корпус огнемёта и конус огня
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(8, -3, 18, 6);
        const fGrad = ctx.createRadialGradient(26, 0, 4, 95, 0, 88);
        fGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
        fGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.72)');
        fGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(135, -36);
        ctx.lineTo(135, 36);
        ctx.closePath();
        ctx.fill();
        popRestore();
      }
      } // end if (s.tank.state !== 'driving')

      // Отлетающие, падающие на пол и постепенно исчезающие тушки поверженных мутантов
      for (const cp of s.corpses) {
        if (!isVisible(cp.x, cp.y, 40) || !(cp.r > 0.5)) continue;
        const fade = cp.life < 0.45 ? Math.max(0, cp.life / 0.45) : 1;
        const heightScale = 1 + Math.min(0.45, Math.max(0, cp.z) * 0.008);
        pushSave();
        // Тень на земле (показывает высоту полёта!)
        ctx.globalAlpha = 0.35 * fade;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y + 4, cp.r * 0.9, cp.r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Само тело мутанта со смещением вверх по z
        ctx.globalAlpha = fade;
        ctx.translate(cp.x, cp.y - cp.z);
        ctx.rotate(cp.rot);
        ctx.scale(heightScale, heightScale);
        // Руки в стороны
        ctx.fillStyle = cp.skin;
        ctx.fillRect(-cp.r * 0.3, -cp.r * 0.95, cp.r * 0.65, cp.r * 0.3);
        ctx.fillRect(-cp.r * 0.3, cp.r * 0.65, cp.r * 0.65, cp.r * 0.3);
        // Торс
        ctx.fillStyle = cp.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, cp.r * 0.72, cp.r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Голова
        ctx.fillStyle = cp.skin;
        ctx.beginPath();
        ctx.arc(cp.r * 0.48, 0, cp.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
      }

      // Боевой гусь S.T.A.G. с ножом в клюве
      if (s.goose && s.goose.active) {
        const g = s.goose;
        const wing = Math.sin(s.elapsedSec * 22) * 3;
        pushSave();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.aimAngle);
        // Белое тело и крылья
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 7.5 + wing * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Голова, клюв и НОЖ
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(10, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(14, -2.5, 5, 5);
        // Лезвие ножа в клюве
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(18, -1.5, 11, 2.5);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(16, -2.5, 3, 4.5);
        popRestore();
        ctx.font = 'bold 9.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText('🦢 ГУСЬ С НОЖОМ', g.x, g.y - 17);
      }

      // Курьер доставки еды (7-я волна)
      if (s.courier && s.courier.active) {
        const cr = s.courier;
        pushSave();
        ctx.translate(cr.x, cr.y);
        ctx.rotate(cr.aimAngle);
        // Жёлтый терморюкзак
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-14, -9, 10, 18);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-14, -9, 10, 18);
        // Скутер/тело курьера
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(2, 0, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(6, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15';
        ctx.fillText('🛵 ДОСТАВКА', cr.x, cr.y - 20);
      }

      // Падающий с неба холодильник «Саратов»
      if (s.fallingFridge && s.fallingFridge.active) {
        const ff = s.fallingFridge;
        const dropProgress = Math.min(1, ff.timer / 0.9);
        // Тень на земле
        pushSave();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.12 + dropProgress * 0.25).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ff.targetX, ff.targetY, 165 * Math.min(1, 0.35 + dropProgress * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Сам холодильник летит сверху вниз
        const fy = ff.impacted ? ff.targetY : ff.targetY - (1 - dropProgress) * 460;
        ctx.translate(ff.targetX, fy);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-20, -28, 40, 56);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-20, -28, 40, 56);
        ctx.beginPath();
        ctx.moveTo(-20, -4);
        ctx.lineTo(20, -4);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 7.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('САРАТОВ', 0, -13);
        popRestore();
      }

      // Пульт с красной ядерной кнопкой и анимацией нажатия стаговцем
      if (s.nukeScene?.active && s.nukeScene.timer < 2.65) {
        const nt = s.nukeScene.timer;
        const pressed = nt >= 2.25;
        pushSave();
        ctx.translate(p.x + 22, p.y - 4);
        // Корпус пульта
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-10, -8, 20, 16);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -8, 20, 16);
        // Красная кнопка (вдавливается при нажатии)
        ctx.fillStyle = pressed ? '#991b1b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(0, pressed ? 1 : -1, pressed ? 4.5 : 6, 0, Math.PI * 2);
        ctx.fill();
        // Рука стаговца заносится и жмёт на кнопку
        const handY = pressed ? -2 : -15 + Math.sin(nt * 12) * 2;
        ctx.fillStyle = '#34d399';
        ctx.fillRect(-3, handY - 4, 6, 8);
        popRestore();
      }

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
        if (!isVisible(pt.x, pt.y, 15) || !(pt.r > 0.2)) continue;
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.min(1, pt.life * 2.2);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating Texts
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      for (const txt of s.texts) {
        if (!isVisible(txt.x, txt.y, 60)) continue;
        ctx.fillStyle = txt.color;
        ctx.globalAlpha = Math.min(1, txt.life * 2);
        ctx.fillText(txt.text, txt.x, txt.y);
      }
      ctx.globalAlpha = 1;

      popRestore();

      // 🌑 БЛЭКАУТ НА 16-Й ВОЛНЕ: темнота + наствольный фонарик + светящиеся глаза мутантов!
      if (s.blackoutWave16) {
        pushSave();
        // Затемняем карту, оставляя конус фонаря по aimAngle и небольшой круг вокруг игрока
        const px = p.x - camX;
        const py = p.y - camY;
        const flashR = 350;
        const coneHalf = 0.44;
        ctx.beginPath();
        ctx.rect(0, 0, VIEW_W, VIEW_H);
        // Вырезаем круг видимости вокруг оперативника
        ctx.moveTo(px + 92, py);
        ctx.arc(px, py, 92, 0, Math.PI * 2, true);
        // Вырезаем сектор наствольного фонаря
        ctx.moveTo(px, py);
        ctx.arc(px, py, flashR, p.aimAngle + coneHalf, p.aimAngle - coneHalf, true);
        ctx.closePath();
        ctx.fillStyle = 'rgba(2, 6, 14, 0.88)';
        ctx.fill('evenodd');

        // Мягкий луч фонаря
        const beamGrad = ctx.createRadialGradient(px, py, 16, px, py, flashR);
        beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.2)');
        beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, flashR, p.aimAngle - coneHalf, p.aimAngle + coneHalf);
        ctx.closePath();
        ctx.fill();

        // Светящиеся глаза мутантов в темноте
        for (const e of s.enemies) {
          const ex = e.x - camX;
          const ey = e.y - camY;
          if (ex < -20 || ex > VIEW_W + 20 || ey < -20 || ey > VIEW_H + 20) continue;
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          ctx.fillStyle =
            e.kind === 'boss' || e.kind === 'elite'
              ? '#ef4444'
              : e.kind === 'acid'
                ? '#a3e635'
                : '#facc15';
          const eo = e.r * 0.42;
          ctx.beginPath();
          ctx.arc(ex + Math.cos(ang - 0.35) * eo, ey + Math.sin(ang - 0.35) * eo, 2.2, 0, Math.PI * 2);
          ctx.arc(ex + Math.cos(ang + 0.35) * eo, ey + Math.sin(ang + 0.35) * eo, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        popRestore();
      }

      // Screen-Space Vignette when БайБак следит за вами
      if (s.banner?.tone === 'warning') {
        const pulseAlpha = 0.14 + Math.sin(s.elapsedSec * 5) * 0.06;
        const grad = ctx.createRadialGradient(
          VIEW_W / 2,
          VIEW_H / 2,
          VIEW_H * 0.3,
          VIEW_W / 2,
          VIEW_H / 2,
          VIEW_W * 0.6
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(220, 38, 38, ${pulseAlpha.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        // Зловещие глаза в верхней тени экрана
        pushSave();
        ctx.globalAlpha = 0.45 + Math.sin(s.elapsedSec * 6) * 0.25;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(VIEW_W / 2 - 14, 24, 5.5, 2.5, 0.12, 0, Math.PI * 2);
        ctx.ellipse(VIEW_W / 2 + 14, 24, 5.5, 2.5, -0.12, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
      }

      // Светомузыка + диско-шар при активном Disco
      if (s.discoTimer > 0) {
        const hue = Math.floor((s.elapsedSec * 240) % 360);
        ctx.fillStyle = `hsla(${hue}, 90%, 55%, 0.14)`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        // Диско-шар сверху по центру
        pushSave();
        ctx.translate(VIEW_W / 2, 34);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(0, -14);
        ctx.stroke();
        ctx.fillStyle = `hsla(${hue}, 90%, 65%, 0.35)`;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `hsl(${hue}, 90%, 72%)`;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
      }

      // Комбо-счётчик «МЯСОРУБКА xN!» справа вверху на канвасе
      if (s.comboCount >= 3 && s.comboTimer > 0) {
        const pulse = 1 + Math.sin(s.elapsedSec * 18) * 0.06;
        pushSave();
        ctx.translate(VIEW_W - 115, 36);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-82, -16, 164, 28);
        ctx.strokeStyle = s.comboCount >= 15 ? '#facc15' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(-82, -16, 164, 28);
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = s.comboCount >= 15 ? '#fde047' : '#fca5a5';
        ctx.fillText(`🔥 МЯСОРУБКА x${s.comboCount}!`, 0, -1);
        popRestore();
      }

      // Screen-Space Pointer Arrows for Offscreen Weapon Drops & Red Orbs
      for (const drop of s.weaponDrops) {
        const sx = drop.x - camX;
        const sy = drop.y - camY;
        if (sx >= 10 && sx <= VIEW_W - 10 && sy >= 10 && sy <= VIEW_H - 10) continue;
        const ang = Math.atan2(drop.y - p.y, drop.x - p.x);
        const ax = Math.max(26, Math.min(VIEW_W - 26, VIEW_W / 2 + Math.cos(ang) * 410));
        const ay = Math.max(26, Math.min(VIEW_H - 26, VIEW_H / 2 + Math.sin(ang) * 235));
        pushSave();
        ctx.translate(ax, ay);
        ctx.fillStyle = WEAPONS[drop.weaponId].color;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 0.5);
        popRestore();
      }

      // Экранный указатель на Ядерную кнопку за пределами экрана
      for (const orb of s.orbs) {
        if (orb.type !== 'nuke') continue;
        const sx = orb.x - camX;
        const sy = orb.y - camY;
        if (sx >= 12 && sx <= VIEW_W - 12 && sy >= 12 && sy <= VIEW_H - 12) continue;
        const ang = Math.atan2(orb.y - p.y, orb.x - p.x);
        const ax = Math.max(28, Math.min(VIEW_W - 28, VIEW_W / 2 + Math.cos(ang) * 405));
        const ay = Math.max(28, Math.min(VIEW_H - 28, VIEW_H / 2 + Math.sin(ang) * 230));
        pushSave();
        ctx.translate(ax, ay);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☢', 0, 0.5);
        popRestore();
      }

      // Экранный указатель на припаркованный Танк S.T.A.G.
      if (s.tank.state === 'parked') {
        const sx = s.tank.x - camX;
        const sy = s.tank.y - camY;
        if (sx < 16 || sx > VIEW_W - 16 || sy < 16 || sy > VIEW_H - 16) {
          const ang = Math.atan2(s.tank.y - p.y, s.tank.x - p.x);
          const ax = Math.max(28, Math.min(VIEW_W - 28, VIEW_W / 2 + Math.cos(ang) * 405));
          const ay = Math.max(28, Math.min(VIEW_H - 28, VIEW_H / 2 + Math.sin(ang) * 230));
          pushSave();
          ctx.translate(ax, ay);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ecfdf5';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#022c22';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🛡️', 0, 0.5);
          popRestore();
        }
      }

      // Огненная рамка по краям экрана в режиме БЕРСЕРК!
      if (s.berserkTimer > 0) {
        const pulse = 0.22 + Math.sin(s.elapsedSec * 16) * 0.09;
        const grad = ctx.createRadialGradient(
          VIEW_W / 2,
          VIEW_H / 2,
          VIEW_H * 0.35,
          VIEW_W / 2,
          VIEW_H / 2,
          VIEW_W * 0.62
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(249, 115, 22, ${pulse.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);

        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`🔥 БЕРСЕРК x2 (${s.berserkTimer.toFixed(1)}с)`, VIEW_W / 2, VIEW_H - 18);
      }

      // 📡 Мини-радар в правом нижнем углу экрана
      {
        const rw = 120;
        const rh = 82;
        const rx = VIEW_W - rw - 12;
        const ry = VIEW_H - rh - 12;
        pushSave();
        ctx.fillStyle = 'rgba(5, 8, 12, 0.78)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(rx, ry, rw, rh);

        const toRx = (wx: number) => rx + (wx / WORLD_W) * rw;
        const toRy = (wy: number) => ry + (wy / WORLD_H) * rh;

        // Бочки (оранжевые точки)
        ctx.fillStyle = '#fb923c';
        for (const pr of s.props) {
          ctx.fillRect(toRx(pr.x) - 1, toRy(pr.y) - 1, 2.5, 2.5);
        }
        // Ящики оружия (бирюзово-фиолетовые)
        ctx.fillStyle = '#38bdf8';
        for (const dr of s.weaponDrops) {
          ctx.fillRect(toRx(dr.x) - 2, toRy(dr.y) - 2, 4, 4);
        }
        // Пицца / Ядерка / Красные сферы
        for (const o of s.orbs) {
          if (o.type === 'nuke' || o.type === 'pizza') {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(toRx(o.x) - 2.5, toRy(o.y) - 2.5, 5, 5);
          } else if (o.type === 'kis') {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(toRx(o.x) - 2, toRy(o.y) - 2, 4, 4);
          } else if (o.type === 'red') {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(toRx(o.x) - 1.5, toRy(o.y) - 1.5, 3, 3);
          }
        }
        // Танк
        if (s.tank.state !== 'none') {
          ctx.fillStyle = '#34d399';
          ctx.fillRect(toRx(s.tank.x) - 2.5, toRy(s.tank.y) - 2.5, 5, 5);
        }
        // Боссы и элита СЭС
        for (const e of s.enemies) {
          if (e.kind === 'boss' || e.isSesInspector) {
            ctx.fillStyle = e.isSesInspector ? '#ffffff' : '#ef4444';
            ctx.beginPath();
            ctx.arc(toRx(e.x), toRy(e.y), 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Игрок
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(toRx(p.x), toRy(p.y), 3.2, 0, Math.PI * 2);
        ctx.fill();
        popRestore();
      }

      // Ослепительная вспышка при нажатии Ядерной кнопки или взрыве Танка
      const flashAlpha = Math.max(
        s.nukeScene?.flashAlpha ?? 0,
        s.tankScene?.flashAlpha ?? 0
      );
      if (flashAlpha > 0) {
        ctx.fillStyle = `rgba(254, 249, 195, ${Math.min(0.92, flashAlpha).toFixed(3)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      } finally {
        while (saveDepth > 0) {
          ctx.restore();
          saveDepth -= 1;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }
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
  }, [handleFinishGame, openEvacModal, openPillModal, openRedModal, openStatModal, syncHud]);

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
  const activeFusionList = MUTATION_FUSIONS.filter((f) => (hud.fusions[f.id] ?? 0) > 0);
  const totalMutationSlots = activeRedList.length + activeFusionList.length;
  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpNext)) * 100));
  const hpPct = Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100));
  const equippedWeapon = WEAPONS[hud.weaponId];
  const swarmHudLvl = hud.fusions.swarm_hive ?? 0;
  const droneLvl = Math.max(hud.redPowers.drones ?? 0, swarmHudLvl > 0 ? swarmHudLvl + 2 : 0);
  const droneHealPerSec =
    droneLvl > 0
      ? (
          Math.min(4, droneLvl) *
          0.8 *
          (droneLvl >= 5 ? 1.25 : 1) *
          (swarmHudLvl > 0 ? 1.35 : 1)
        ).toFixed(1)
      : null;

  return (
    <div
      ref={arenaRootRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col gap-2.5 overflow-y-auto bg-[#05080b] p-3 sm:p-4'
          : 'space-y-4'
      }
    >
      {/* Top Arena Controls & Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/35 bg-[#0a0f14] p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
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
            <span className="text-slate-400">СТВОЛ:</span>{' '}
            <strong style={{ color: equippedWeapon.color }}>
              {hud.evolvedWeaponName ?? equippedWeapon.name}
            </strong>
          </div>
          {(gamePhase === 'playing' || gamePhase === 'paused') && (
            <>
              <button
                type="button"
                onClick={triggerUltimate}
                disabled={hud.ultCd > 0}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-mono-tech text-xs font-bold uppercase ${
                  hud.ultCd === 0
                    ? 'animate-pulse border-yellow-400/75 bg-yellow-500/20 text-yellow-200 hover:bg-yellow-500/30'
                    : 'cursor-not-allowed border-slate-700 bg-black/50 text-slate-400'
                }`}
                title="Нажмите Пробел или E в бою"
              >
                <span>{OPERATIVE_CLASSES[hud.opClass].icon}</span>
                <span>
                  {hud.ultCd === 0
                    ? 'УЛЬТА ГОТОВА [ПРОБЕЛ]'
                    : `УЛЬТА: ${hud.ultCd}с`}
                </span>
              </button>
              <button
                type="button"
                onClick={triggerShiftDash}
                disabled={hud.shiftDashCd > 0}
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1.5 font-mono-tech text-[11px] font-bold uppercase ${
                  hud.shiftDashCd === 0
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                    : 'cursor-not-allowed border-slate-800 bg-black/50 text-slate-500'
                }`}
                title="Тактический рывок [SHIFT]"
              >
                <span>💨</span>
                <span>{hud.shiftDashCd === 0 ? 'РЫВОК [SHIFT]' : `РЫВОК: ${hud.shiftDashCd}с`}</span>
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoAim((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
              autoAim
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
            }`}
            title="Переключить режим стрельбы [F]"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{autoAim ? 'Авто-прицел [F]' : 'По курсору [F]'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLowFxMode((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
              lowFxMode
                ? 'border-purple-400/65 bg-purple-500/20 text-purple-200'
                : 'border-slate-700 bg-black/60 text-slate-300 hover:border-slate-500'
            }`}
            title="Упростить частицы и скрыть цифры урона (повышает FPS в лейте)"
          >
            <span>⚡</span>
            <span>{lowFxMode ? 'FX: Лайт' : 'FX: Все'}</span>
          </button>

          <button
            type="button"
            onClick={toggleRecipesModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-500/45 bg-amber-950/30 px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-amber-200 uppercase hover:border-amber-300"
            title="Открыть справочник Сверхмутаций и эволюций оружия"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Рецепты</span>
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

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase ${
              isFullscreen
                ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-black/60 text-slate-300 hover:border-cyan-400'
            }`}
            title={isFullscreen ? 'Выйти из полноэкранного режима (Esc)' : 'Растянуть игру на весь экран'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Свернуть</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>На весь экран</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* HP & XP Bars */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded border border-slate-800 bg-[#0a0f14] px-3.5 py-2.5">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-red-300">
              <Heart className="h-3.5 w-3.5 text-red-400" /> Здоровье бойца
              {droneHealPerSec && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  🛸 +{droneHealPerSec} HP/с
                </span>
              )}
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

      {/* Boss Bar + Baibak Ally Indicator + Lore Event Banner */}
      {hud.banner && (
        <div
          className={`rounded border px-4 py-2.5 font-mono-tech ${
            hud.banner.tone === 'boss'
              ? 'animate-pulse border-red-500/80 bg-red-950/55 text-red-200'
              : hud.banner.tone === 'warning'
                ? 'animate-pulse border-amber-400/75 bg-amber-950/50 text-amber-200'
                : hud.banner.tone === 'baibak'
                  ? 'border-yellow-400/70 bg-gradient-to-r from-red-950/60 via-amber-950/50 to-black/70 text-yellow-200'
                  : 'border-emerald-500/60 bg-emerald-950/40 text-emerald-200'
          }`}
        >
          <div className="text-xs font-bold tracking-wider uppercase">{hud.banner.title}</div>
          <div className="mt-0.5 text-[11px] opacity-90">{hud.banner.subtitle}</div>
        </div>
      )}

      {hud.tankHud && (
        <div className="rounded border border-emerald-500/60 bg-emerald-950/35 px-4 py-2">
          <div className="mb-1 flex items-center justify-between font-mono-tech text-xs font-bold text-emerald-300 uppercase">
            <span>
              {hud.tankHud.state === 'parked'
                ? '🛡️ ТАНК S.T.A.G. СБРОШЕН НА КАРТУ — ПОДОЙДИТЕ, ЧТОБЫ СЕСТЬ!'
                : '🛡️ БРОНЯ ТАНКА S.T.A.G. (ДАВИТЕ ОРДУ И СТРЕЛЯЙТЕ ИЗ ПУШКИ!)'}
            </span>
            <span>
              {hud.tankHud.hp} / {hud.tankHud.maxHp}
            </span>
          </div>
          {hud.tankHud.state === 'driving' && (
            <div className="h-2.5 overflow-hidden rounded bg-black">
              <div
                className="h-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${Math.round((hud.tankHud.hp / hud.tankHud.maxHp) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {hud.baibakAlly?.active && (
        <div className="flex items-center justify-between rounded border border-yellow-500/50 bg-amber-950/25 px-4 py-2 font-mono-tech text-xs text-yellow-200">
          <span>
            ⚡ В БОЮ: <strong>BIO-SIN01 «БАЙБАК»</strong> (зачищает заражённых в секторе)
          </span>
          <span className="font-bold text-amber-300">{hud.baibakAlly.timeLeft}с</span>
        </div>
      )}

      {hud.bossHp && (
        <div
          className={`rounded border px-4 py-2 ${
            hud.bossHp.isBaibak
              ? 'border-yellow-500/70 bg-gradient-to-r from-red-950/65 to-amber-950/40'
              : 'border-red-500/60 bg-red-950/35'
          }`}
        >
          <div className="mb-1 flex items-center justify-between font-mono-tech text-xs font-bold text-red-300 uppercase">
            <span>
              ⚠️ {hud.bossHp.name} (ВОЛНА {hud.wave})
            </span>
            <span>
              {hud.bossHp.hp} / {hud.bossHp.maxHp}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded bg-black">
            <div
              className={`h-full ${hud.bossHp.isBaibak ? 'bg-gradient-to-r from-red-600 to-yellow-400' : 'bg-red-500'}`}
              style={{ width: `${Math.round((hud.bossHp.hp / hud.bossHp.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div
        className={`relative overflow-hidden rounded-md border border-slate-700 bg-black shadow-2xl ${
          isFullscreen ? 'flex min-h-0 flex-1 items-center justify-center' : ''
        }`}
      >
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onMouseMove={handleCanvasMouseMove}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={
            isFullscreen
              ? { width: 'min(100%, calc((100vh - 210px) * 900 / 540))' }
              : undefined
          }
          className="block aspect-[900/540] w-full touch-none select-none"
        />

        {/* Ready Overlay */}
        {gamePhase === 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-black/84 p-4 text-center backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <Skull className="h-8 w-8 text-emerald-400" />
              <h3 className="font-display text-xl font-bold tracking-wider text-white uppercase sm:text-2xl">
                S.T.A.G. // Зачистка Блока «Альфа»
              </h3>
            </div>
            <p className="mt-1.5 max-w-2xl font-mono-tech text-[11px] leading-relaxed text-slate-300">
              Сражайтесь с экспериментами комплекса, находите стволы и синергии, жмите{' '}
              <strong className="text-yellow-300">[ПРОБЕЛ]</strong> для классовой ульты и берегитесь 9-й волны.
            </p>

            {/* 3 Operative Classes */}
            <div className="mt-3 grid w-full max-w-2xl gap-2.5 sm:grid-cols-3">
              {(Object.values(OPERATIVE_CLASSES) as OperativeClassDef[]).map((cls) => {
                const active = selectedClass === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClass(cls.id)}
                    className={`flex cursor-pointer flex-col items-start rounded border p-3 text-left transition-all ${
                      active
                        ? 'border-emerald-400 bg-emerald-950/45 shadow-lg shadow-emerald-950/50'
                        : 'border-slate-700 bg-[#0b1117]/90 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xl">{cls.icon}</span>
                      {active && (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-emerald-300 uppercase">
                          ВЫБРАН
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 font-mono-tech text-xs font-bold text-white">
                      {cls.name}
                    </div>
                    <div className="mt-0.5 font-mono-tech text-[10px] text-emerald-300">
                      {cls.perk}
                    </div>
                    <div className="mt-1.5 border-t border-slate-800 pt-1 font-mono-tech text-[10px] text-amber-200">
                      <strong>[ПРОБЕЛ]</strong> {cls.ultName}: {cls.ultDesc}
                    </div>
                  </button>
                );
              })}
            </div>

            {myBest && (
              <div className="mt-2.5 rounded border border-amber-500/40 bg-amber-500/10 px-3.5 py-1 font-mono-tech text-[11px] text-amber-200">
                Рекорд: <strong>{myBest.bestScore}</strong> очков · Волна{' '}
                <strong>{myBest.bestWave}</strong> · Убито <strong>{myBest.bestKills}</strong>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={startNewRun}
                className="inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-7 py-2.5 font-mono-tech text-sm font-bold tracking-wider text-white uppercase shadow-lg hover:bg-emerald-500"
              >
                <Play className="h-4 w-4" />
                <span>Начать бой ({OPERATIVE_CLASSES[selectedClass].name})</span>
              </button>
              <button
                type="button"
                onClick={toggleRecipesModal}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-amber-500/60 bg-amber-950/35 px-4 py-2.5 font-mono-tech text-xs font-bold text-amber-200 uppercase hover:border-amber-300"
              >
                <BookOpen className="h-4 w-4" />
                <span>Рецепты синтеза</span>
              </button>
            </div>
            <div className="mt-2 font-mono-tech text-[10px] text-slate-400">
              WASD — движение · [SHIFT] — рывок · [ПРОБЕЛ / E] — ульта · [F] — автоприцел / по курсору
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {gamePhase === 'paused' && !showRecipes && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-5 text-center backdrop-blur-xs">
            <h3 className="font-display text-2xl font-bold text-white uppercase">Пауза</h3>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setGamePhase('playing')}
                className="cursor-pointer rounded bg-emerald-600 px-5 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={toggleRecipesModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-amber-500/60 bg-amber-950/40 px-4 py-2.5 font-mono-tech text-xs font-bold text-amber-200 uppercase hover:border-amber-300"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Рецепты</span>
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
            <div className="mt-4 grid w-full max-w-4xl gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {statChoices.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyStatChoice(opt.id)}
                  className="flex cursor-pointer flex-col items-start rounded-md border border-amber-500/50 bg-[#0b1218] p-3.5 text-left transition-all hover:scale-[1.02] hover:border-amber-300 hover:bg-amber-500/10"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-2xl">{opt.icon}</span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] text-amber-300">
                      Ур. {(hud.statLvls[opt.id] ?? 0) + 1}
                      {opt.maxLvl ? `/${opt.maxLvl}` : ''}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-white">{opt.name}</div>
                  <div className="mt-1 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={rerollStatChoices}
              disabled={hud.rerollsLeft <= 0}
              className={`mt-4 inline-flex items-center gap-1.5 rounded border px-4 py-1.5 font-mono-tech text-xs font-bold uppercase ${
                hud.rerollsLeft > 0
                  ? 'cursor-pointer border-amber-400/70 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'cursor-not-allowed border-slate-800 bg-black/50 text-slate-500'
              }`}
            >
              <span>🎲</span>
              <span>Перебросить варианты ({hud.rerollsLeft})</span>
            </button>
          </div>
        )}

        {/* Red Mutagen Orb Special Ability Choice Modal */}
        {gamePhase === 'red_orb' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-xs">
            <div className="flex items-center gap-2 font-mono-tech text-xs font-bold tracking-widest text-red-400 uppercase">
              <Sparkles className="h-4 w-4" />
              <span>КРАСНАЯ КАПСУЛА МУТАГЕНА — ВЫБЕРИТЕ МОДУЛЬ ИЛИ СИНТЕЗ!</span>
            </div>
            <div className="mt-4 grid w-full max-w-3xl gap-3 sm:grid-cols-3">
              {redChoices.map((choice) => {
                if (choice.kind === 'fusion') {
                  const f = choice.def;
                  const curLvl = hud.fusions[f.id] ?? 0;
                  const compA = RED_POWERS.find((r) => r.id === f.requires[0]);
                  const compB = RED_POWERS.find((r) => r.id === f.requires[1]);
                  return (
                    <button
                      key={`fusion-${f.id}`}
                      type="button"
                      onClick={() => applyRedChoice(choice)}
                      className="flex cursor-pointer flex-col items-start rounded-md border-2 border-amber-400/80 bg-gradient-to-br from-[#2a1205] via-[#1c0a1e] to-[#0d1424] p-4 text-left shadow-[0_0_24px_rgba(251,191,36,0.22)] transition-all hover:scale-[1.03] hover:border-amber-200"
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-2xl">{f.icon}</span>
                        <span className="rounded bg-amber-500/30 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-amber-200">
                          {curLvl === 0 ? '🧬 СИНТЕЗ' : `🧬 УР. ${curLvl} → ${curLvl + 1}`}
                        </span>
                      </div>
                      <div className="mt-2 text-sm font-bold text-amber-200">{f.name}</div>
                      {curLvl === 0 && compA && compB && (
                        <div className="mt-1 rounded bg-black/50 px-1.5 py-0.5 font-mono-tech text-[10px] text-purple-200">
                          {compA.icon} {compA.name} + {compB.icon} {compB.name} → 1 слот
                        </div>
                      )}
                      <div className="mt-1.5 font-mono-tech text-[11px] leading-relaxed text-slate-200">
                        {f.desc}
                      </div>
                    </button>
                  );
                }

                const pow = choice.def;
                const curLvl = hud.redPowers[pow.id] ?? 0;
                const partnerFusion = MUTATION_FUSIONS.find((f) => {
                  if (hud.fusions[f.id] > 0) return false;
                  if (f.requires[0] === pow.id) return (hud.redPowers[f.requires[1]] ?? 0) > 0;
                  if (f.requires[1] === pow.id) return (hud.redPowers[f.requires[0]] ?? 0) > 0;
                  return false;
                });
                const weaponEvoHint = WEAPON_EVOLUTION_RECIPES.find(
                  (rec) =>
                    rec.weaponId === hud.weaponId &&
                    rec.requiredRed.includes(pow.id) &&
                    !hud.evolvedWeaponName
                );

                return (
                  <button
                    key={pow.id}
                    type="button"
                    onClick={() => applyRedChoice(choice)}
                    className="flex cursor-pointer flex-col items-start rounded-md border border-red-500/60 bg-[#140a0e] p-4 text-left transition-all hover:scale-[1.02] hover:border-red-300 hover:bg-red-500/15"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-2xl">{pow.icon}</span>
                      <span className="rounded bg-red-500/25 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-red-200">
                        {curLvl === 0 ? 'НОВЫЙ' : `УР. ${curLvl} → ${curLvl + 1}`}
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-bold text-white">{pow.name}</div>
                    {partnerFusion && (
                      <div className="mt-1 rounded border border-amber-400/50 bg-amber-950/40 px-1.5 py-0.5 font-mono-tech text-[10px] text-amber-200">
                        ✨ Пара для: {partnerFusion.icon} {partnerFusion.name}
                      </div>
                    )}
                    {weaponEvoHint && (
                      <div className="mt-1 rounded border border-cyan-400/50 bg-cyan-950/40 px-1.5 py-0.5 font-mono-tech text-[10px] text-cyan-200">
                        🔫 Эволюция: {weaponEvoHint.name}
                      </div>
                    )}
                    <div className="mt-1.5 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                      {pow.descByLevel(curLvl)}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={rerollRedChoices}
              disabled={hud.rerollsLeft <= 0}
              className={`mt-4 inline-flex items-center gap-1.5 rounded border px-4 py-1.5 font-mono-tech text-xs font-bold uppercase ${
                hud.rerollsLeft > 0
                  ? 'cursor-pointer border-red-400/70 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                  : 'cursor-not-allowed border-slate-800 bg-black/50 text-slate-500'
              }`}
            >
              <span>🎲</span>
              <span>Перебросить капсулу ({hud.rerollsLeft})</span>
            </button>
          </div>
        )}

        {/* Recipe Compendium Modal (Super-Mutations & Weapon Evolutions) */}
        {showRecipes && (
          <div className="absolute inset-0 z-20 flex flex-col overflow-y-auto bg-black/92 p-4 backdrop-blur-sm">
            <div className="mx-auto w-full max-w-4xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2 font-mono-tech text-xs font-bold tracking-wider text-amber-300 uppercase">
                  <BookOpen className="h-4 w-4" />
                  <span>Справочник: Сверхмутации (8) и Эволюции оружия (7)</span>
                </div>
                <button
                  type="button"
                  onClick={toggleRecipesModal}
                  className="cursor-pointer rounded border border-slate-600 bg-slate-900 px-3 py-1 font-mono-tech text-[11px] font-bold text-slate-200 hover:border-amber-400"
                >
                  Закрыть [ESC]
                </button>
              </div>

              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-bold text-purple-300 uppercase">
                    🧬 Синтез Сверхмутаций (2 в 1 слот)
                  </div>
                  <div className="space-y-1.5">
                    {MUTATION_FUSIONS.map((f) => {
                      const cA = RED_POWERS.find((r) => r.id === f.requires[0]);
                      const cB = RED_POWERS.find((r) => r.id === f.requires[1]);
                      const hasA = (hud.redPowers[f.requires[0]] ?? 0) > 0;
                      const hasB = (hud.redPowers[f.requires[1]] ?? 0) > 0;
                      const active = (hud.fusions[f.id] ?? 0) > 0;
                      return (
                        <div
                          key={f.id}
                          className={`rounded border px-2.5 py-2 font-mono-tech text-[10px] ${
                            active
                              ? 'border-amber-400/80 bg-amber-950/35 text-amber-100'
                              : hasA && hasB
                                ? 'border-purple-400/75 bg-purple-950/30 text-purple-100'
                                : 'border-slate-800 bg-[#0b1016] text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>
                              {f.icon} {f.name}
                            </span>
                            {active ? (
                              <span className="text-amber-300">СОБРАНА (Ур.{hud.fusions[f.id]})</span>
                            ) : hasA && hasB ? (
                              <span className="text-emerald-300">ГОТОВА К СИНТЕЗУ!</span>
                            ) : (
                              <span className="text-slate-400">
                                <span className={hasA ? 'text-emerald-300' : ''}>
                                  {cA?.icon} {cA?.name}
                                </span>{' '}
                                +{' '}
                                <span className={hasB ? 'text-emerald-300' : ''}>
                                  {cB?.icon} {cB?.name}
                                </span>
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-slate-400">{f.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="font-mono-tech mb-2 text-[11px] font-bold text-cyan-300 uppercase">
                    ⚡ Эволюции всех 7 видов оружия
                  </div>
                  <div className="space-y-1.5">
                    {WEAPON_EVOLUTION_RECIPES.map((rec) => {
                      const isCurrent = hud.weaponId === rec.weaponId;
                      return (
                        <div
                          key={rec.id}
                          className={`rounded border px-2.5 py-2 font-mono-tech text-[10px] ${
                            isCurrent
                              ? 'border-cyan-400/70 bg-cyan-950/30 text-cyan-100'
                              : 'border-slate-800 bg-[#0b1016] text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span style={{ color: rec.color }}>{rec.name}</span>
                            {isCurrent && <span className="text-cyan-300">В РУКАХ</span>}
                          </div>
                          <div className="mt-0.5 text-amber-200/90">{rec.reqLabel}</div>
                          <div className="mt-0.5 text-slate-400">{rec.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pill Choice Easter Egg Modal (Wave 5) */}
        {gamePhase === 'pill_choice' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-xs">
            <div className="font-mono-tech text-xs font-bold tracking-widest text-emerald-300 uppercase">
              💊 МАЛЕНЬКИЙ МУТАНТИК В ТЁМНЫХ ОЧКАХ СПРАШИВАЕТ:
            </div>
            <h3 className="font-display mt-2 text-2xl font-bold text-white uppercase sm:text-3xl">
              Синяя таблетка или Красная?
            </h3>
            <div className="mt-5 grid w-full max-w-xl gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => applyPillChoice('blue')}
                className="flex cursor-pointer flex-col items-center rounded-md border-2 border-blue-500/70 bg-blue-950/45 p-5 text-center transition-all hover:scale-[1.03] hover:border-blue-300 hover:bg-blue-900/55"
              >
                <span className="text-4xl">🔵</span>
                <div className="mt-2 font-mono-tech text-base font-bold text-blue-300 uppercase">
                  Синяя таблетка
                </div>
                <div className="mt-1 font-mono-tech text-xs text-slate-300">
                  Мутантик убежит, а вы останетесь бегать на пустой карте... пока не докричитесь!
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPillChoice('red')}
                className="flex cursor-pointer flex-col items-center rounded-md border-2 border-red-500/75 bg-red-950/45 p-5 text-center transition-all hover:scale-[1.03] hover:border-red-300 hover:bg-red-900/55"
              >
                <span className="text-4xl">🔴</span>
                <div className="mt-2 font-mono-tech text-base font-bold text-red-300 uppercase">
                  Красная таблетка
                </div>
                <div className="mt-1 font-mono-tech text-xs text-slate-300">
                  Мгновенный рывок сразу на <strong className="text-amber-300">10-ю волну</strong>{' '}
                  (+полное HP и красная сфера)!
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Helicopter Evacuation Modal (Wave 20) */}
        {gamePhase === 'evac_choice' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-xs">
            <div className="font-mono-tech text-xs font-bold tracking-widest text-emerald-300 uppercase">
              🚁 20-Я ВОЛНА // НАД БЛОКОМ «АЛЬФА» ЗАВИС ВЕРТОЛЁТ ЭВАКУАЦИИ S.T.A.G.!
            </div>
            <h3 className="font-display mt-2 text-2xl font-bold text-white uppercase sm:text-3xl">
              Эвакуироваться или остаться в аду?
            </h3>
            <div className="mt-5 grid w-full max-w-xl gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void applyEvacChoice(true)}
                className="flex cursor-pointer flex-col items-center rounded-md border-2 border-emerald-500/75 bg-emerald-950/45 p-5 text-center transition-all hover:scale-[1.03] hover:border-emerald-300 hover:bg-emerald-900/55"
              >
                <span className="text-4xl">🚁</span>
                <div className="mt-2 font-mono-tech text-base font-bold text-emerald-300 uppercase">
                  Улететь на вертолёте
                </div>
                <div className="mt-1 font-mono-tech text-xs text-slate-300">
                  Триумфальное завершение миссии с бонусом{' '}
                  <strong className="text-amber-300">×1.5 к итоговым очкам</strong>!
                </div>
              </button>

              <button
                type="button"
                onClick={() => void applyEvacChoice(false)}
                className="flex cursor-pointer flex-col items-center rounded-md border-2 border-red-500/75 bg-red-950/45 p-5 text-center transition-all hover:scale-[1.03] hover:border-red-300 hover:bg-red-900/55"
              >
                <span className="text-4xl">🔥</span>
                <div className="mt-2 font-mono-tech text-base font-bold text-red-300 uppercase">
                  Остаться и дострелять!
                </div>
                <div className="mt-1 font-mono-tech text-xs text-slate-300">
                  «ЛЕТИТЕ НАХУЙ, Я ЕЩЁ НЕ ДОСТРЕЛЯЛ!» (фулл HP + Берсерк + бесконечный рекорд!)
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Game Over / Evacuation Report Overlay */}
        {gamePhase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-black/90 p-4 text-center backdrop-blur-xs">
            <Trophy className={`h-10 w-10 ${hud.evacuated ? 'text-emerald-400' : 'text-amber-400'}`} />
            <h3
              className={`font-display mt-2 text-xl font-bold uppercase sm:text-2xl ${
                hud.evacuated ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {hud.evacuated
                ? `Успешная эвакуация на 20-й волне!`
                : `Боец пал на волне ${hud.wave}`}
            </h3>
            {hud.killedBy && (
              <div className="mt-1 font-mono-tech text-xs text-slate-300">
                {hud.evacuated ? 'Статус:' : 'Причина гибели:'}{' '}
                <strong className={hud.evacuated ? 'text-emerald-300' : 'text-red-300'}>
                  {hud.killedBy}
                </strong>
              </div>
            )}

            <div className="mt-3 flex flex-wrap justify-center gap-2.5 font-mono-tech text-xs">
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1 text-amber-300">
                Счёт: <strong>{hud.score}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1 text-emerald-300">
                Волна: <strong>{hud.wave}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1 text-white">
                Убито: <strong>{hud.kills}</strong>
              </span>
              <span className="rounded border border-slate-700 bg-black/60 px-3 py-1 text-orange-300">
                Макс. Мясорубка: <strong>x{hud.maxCombo}</strong>
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap justify-center gap-2 font-mono-tech text-[10px] text-slate-300">
              {hud.extraStats.tankKills > 0 && (
                <span className="rounded border border-emerald-700/60 bg-emerald-950/30 px-2 py-0.5">
                  🛡️ Танк: {hud.extraStats.tankKills}
                </span>
              )}
              {hud.extraStats.gooseKills > 0 && (
                <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5">
                  🦢 Гусь: {hud.extraStats.gooseKills}
                </span>
              )}
              {hud.extraStats.fridgeKills > 0 && (
                <span className="rounded border border-sky-700/60 bg-sky-950/30 px-2 py-0.5">
                  🧊 Холодильник: {hud.extraStats.fridgeKills}
                </span>
              )}
              {hud.extraStats.propKills > 0 && (
                <span className="rounded border border-orange-700/60 bg-orange-950/30 px-2 py-0.5">
                  🛢️ Бочки: {hud.extraStats.propKills}
                </span>
              )}
              {hud.extraStats.turretKills > 0 && (
                <span className="rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-0.5">
                  🔧 Турель: {hud.extraStats.turretKills}
                </span>
              )}
              {hud.extraStats.nukeKills > 0 && (
                <span className="rounded border border-yellow-700/60 bg-yellow-950/30 px-2 py-0.5">
                  ☢️ Ядерка: {hud.extraStats.nukeKills}
                </span>
              )}
            </div>

            <p className="mt-2 font-mono-tech text-[11px] text-slate-400">
              {savingScore
                ? 'Сохранение рекорда в таблицу лидеров...'
                : 'Рекорд зафиксирован в общем рейтинге бойцов.'}
            </p>
            <button
              type="button"
              onClick={startNewRun}
              className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded bg-emerald-600 px-6 py-2.5 font-mono-tech text-xs font-bold text-white uppercase hover:bg-emerald-500"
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
            <span>
              Боевые модули и Сверхмутации ({totalMutationSlots}/{MAX_RED_SLOTS})
            </span>
          </div>
          {totalMutationSlots === 0 ? (
            <div className="font-mono-tech text-[11px] text-slate-500">
              Убивайте элитных красных зомби и подбирайте красные шарики! Две подходящие мутации
              можно синтезировать в Сверхмутацию.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {activeFusionList.map((f) => (
                <span
                  key={f.id}
                  title={f.desc}
                  className="inline-flex items-center gap-1 rounded border border-amber-400/70 bg-gradient-to-r from-amber-950/60 to-purple-950/60 px-2 py-1 font-mono-tech text-[11px] text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.2)]"
                >
                  <span>{f.icon}</span>
                  <span>{f.name}</span>
                  <strong className="text-amber-300">Ур.{hud.fusions[f.id]}</strong>
                </span>
              ))}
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
                Собирайте жёлтые кристаллы опыта, чтобы качать статы.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
