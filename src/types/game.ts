export type EnvironmentId =
  | 'neon_city'
  | 'haunted_forest'
  | 'desert_base'
  | 'frozen_mountains'
  | 'secret_lab'
  | 'destroyed_world';

export type GameMode =
  | 'story'
  | 'endless'
  | 'boss_challenge'
  | 'time_attack'
  | 'practice';

export type WeaponId =
  | 'pulse_rifle'
  | 'cyber_katana'
  | 'scatter_blaster'
  | 'rail_piercer'
  | 'plasma_nova';

export type SkinId = 'vanguard_cyan' | 'phantom_violet' | 'solar_ronin' | 'crimson_specter';

export type SkillId = 'vitality_core' | 'kinetic_thrusters' | 'precision_optics' | 'energy_reactor';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TimeOfDayMode = 'dynamic' | 'night' | 'dusk' | 'dawn';

export interface EnvironmentDef {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  chapterNumber: number;
  description: string;
  bossName: string;
  bossTitle: string;
  unlockCostCoins: number;
  unlockRequirementText: string;
  primaryColor: string;
  secondaryColor: string;
  fogColor: number;
  skyTopColor: number;
  skyBottomColor: number;
  groundBaseColor: string;
  groundAccentColor: string;
  weatherType: 'rain' | 'spores' | 'sand' | 'snow' | 'steam' | 'ash';
  difficultyMultiplier: number;
  storyLog: string;
  mysteryEnding: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: 'Ranged' | 'Melee' | 'Heavy';
  description: string;
  damage: number;
  fireRate: number; // shots/swings per second
  range: number;
  projectileSpeed: number;
  pelletCount: number;
  spreadRad: number;
  critChance: number;
  isMelee: boolean;
  isExplosive: boolean;
  isPiercing: boolean;
  unlockCostCoins: number;
  unlockCostDiamonds: number;
  defaultColor: string;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  description: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  cssAccent: string;
  unlockCostCoins: number;
  unlockCostDiamonds: number;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  maxLevel: number;
  bonusPerLevelLabel: string;
}

export interface MissionDef {
  id: string;
  cadence: 'daily' | 'weekly';
  title: string;
  description: string;
  metric: 'kills' | 'bosses' | 'coins' | 'boxes' | 'waves' | 'crits';
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  metric: 'totalKills' | 'totalBosses' | 'totalBoxes' | 'totalRelics' | 'level' | 'unlockedEnvs' | 'unlockedWeapons' | 'bestEndlessWave';
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  timeOfDay: TimeOfDayMode;
  weatherEffects: boolean;
  cameraShake: boolean;
  mobileControls: 'auto' | 'on' | 'off';
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  mode: GameMode;
  environment: EnvironmentId;
  wave: number;
  isPlayer: boolean;
  timestamp: number;
}

export interface SaveData {
  playerName: string;
  xp: number;
  level: number;
  skillPoints: number;
  coins: number;
  diamonds: number;
  unlockedEnvironments: EnvironmentId[];
  completedChapters: EnvironmentId[];
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  weaponColorAccent: Record<WeaponId, string>;
  equippedWeapon: WeaponId;
  unlockedSkins: SkinId[];
  equippedSkin: SkinId;
  skills: Record<SkillId, number>;
  stats: {
    totalKills: number;
    totalBosses: number;
    totalCoins: number;
    totalBoxes: number;
    totalCrits: number;
    totalRelics: number;
    bestScore: number;
    bestEndlessWave: number;
    bestTimeAttackKills: number;
  };
  missionProgress: Record<string, number>;
  claimedMissions: string[];
  claimedAchievements: string[];
  discoveredRelics: string[];
  leaderboard: LeaderboardEntry[];
  settings: GameSettings;
}

export interface EnemySnapshot {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  screenX: number;
  screenY: number;
  visibleOnScreen: boolean;
}

export interface DamagePopup {
  id: number;
  x: number;
  y: number;
  amount: number;
  isCrit: boolean;
  isHeal?: boolean;
  isLabel?: string;
  age: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  shield: number;
  wave: number;
  kills: number;
  score: number;
  combo: number;
  comboTimer: number;
  coinsEarned: number;
  diamondsEarned: number;
  xpEarned: number;
  timeRemaining: number; // used in time_attack
  elapsedTime: number;
  timeOfDayLabel: string;
  objectiveText: string;
  activeWeapon: WeaponId;
  overdriveActive: boolean;
  overdriveRemaining: number;
  empCooldown: number;
  empMaxCooldown: number;
  overdriveCooldown: number;
  overdriveMaxCooldown: number;
  aegisCooldown: number;
  aegisMaxCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  playerPos: { x: number; z: number; yaw: number };
  minimapEnemies: Array<{ x: number; z: number; isBoss: boolean }>;
  minimapBoxes: Array<{ x: number; z: number }>;
  minimapRelics: Array<{ x: number; z: number }>;
  screenEnemies: EnemySnapshot[];
  popups: DamagePopup[];
  toastMessage: string | null;
  fpsEstimate: number;
}

export interface RunSummary {
  victory: boolean;
  mode: GameMode;
  environment: EnvironmentId;
  score: number;
  wave: number;
  kills: number;
  bossesDefeated: number;
  coinsEarned: number;
  diamondsEarned: number;
  xpEarned: number;
  boxesOpened: number;
  relicsFound: number;
  critsLanded: number;
  durationSec: number;
  newlyUnlockedChapter?: EnvironmentId;
}
