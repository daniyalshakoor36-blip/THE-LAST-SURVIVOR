import {
  createInitialSaveData,
  ENVIRONMENTS,
  MISSIONS,
  xpForLevel,
} from '../data/gameData';
import { EnvironmentId, RunSummary, SaveData } from '../types/game';

const STORAGE_KEY = 'shadow_city_last_survivor_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createInitialSaveData();
    return {
      ...base,
      ...parsed,
      weaponLevels: { ...base.weaponLevels, ...(parsed.weaponLevels ?? {}) },
      weaponColorAccent: { ...base.weaponColorAccent, ...(parsed.weaponColorAccent ?? {}) },
      skills: { ...base.skills, ...(parsed.skills ?? {}) },
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      missionProgress: { ...(parsed.missionProgress ?? {}) },
      claimedMissions: parsed.claimedMissions ?? [],
      claimedAchievements: parsed.claimedAchievements ?? [],
      discoveredRelics: parsed.discoveredRelics ?? [],
      unlockedEnvironments:
        parsed.unlockedEnvironments && parsed.unlockedEnvironments.length > 0
          ? parsed.unlockedEnvironments
          : ['neon_city'],
      completedChapters: parsed.completedChapters ?? [],
      unlockedWeapons:
        parsed.unlockedWeapons && parsed.unlockedWeapons.length > 0
          ? parsed.unlockedWeapons
          : ['pulse_rifle'],
      unlockedSkins:
        parsed.unlockedSkins && parsed.unlockedSkins.length > 0
          ? parsed.unlockedSkins
          : ['vanguard_cyan'],
      leaderboard:
        parsed.leaderboard && parsed.leaderboard.length > 0
          ? parsed.leaderboard
          : base.leaderboard,
    };
  } catch {
    return createInitialSaveData();
  }
}

export function saveGameData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function applyXpAndLevelUp(save: SaveData, gainedXp: number): SaveData {
  let xp = save.xp + Math.max(0, Math.round(gainedXp));
  let level = save.level;
  let skillPoints = save.skillPoints;

  while (xp >= xpForLevel(level)) {
    xp -= xpForLevel(level);
    level += 1;
    skillPoints += 1;
  }

  return { ...save, xp, level, skillPoints };
}

export function applyRunResultsToSave(
  prev: SaveData,
  summary: RunSummary,
  discoveredRelicsThisRun: string[]
): { nextSave: SaveData; newlyUnlockedChapter?: EnvironmentId } {
  let next: SaveData = {
    ...prev,
    coins: prev.coins + summary.coinsEarned,
    diamonds: prev.diamonds + summary.diamondsEarned,
    stats: {
      ...prev.stats,
      totalKills: prev.stats.totalKills + summary.kills,
      totalBosses: prev.stats.totalBosses + summary.bossesDefeated,
      totalCoins: prev.stats.totalCoins + summary.coinsEarned,
      totalBoxes: prev.stats.totalBoxes + summary.boxesOpened,
      totalCrits: prev.stats.totalCrits + summary.critsLanded,
      bestScore: Math.max(prev.stats.bestScore, summary.score),
      bestEndlessWave:
        summary.mode === 'endless'
          ? Math.max(prev.stats.bestEndlessWave, summary.wave)
          : prev.stats.bestEndlessWave,
      bestTimeAttackKills:
        summary.mode === 'time_attack'
          ? Math.max(prev.stats.bestTimeAttackKills, summary.kills)
          : prev.stats.bestTimeAttackKills,
    },
    missionProgress: { ...prev.missionProgress },
  };

  // Merge newly found relics
  const relicSet = new Set(prev.discoveredRelics);
  for (const r of discoveredRelicsThisRun) {
    relicSet.add(r);
  }
  next.discoveredRelics = Array.from(relicSet);
  next.stats.totalRelics = next.discoveredRelics.length;

  // Update mission counters
  const addMission = (metric: string, delta: number) => {
    for (const m of MISSIONS) {
      if (m.metric === metric) {
        next.missionProgress[m.id] = (next.missionProgress[m.id] ?? 0) + delta;
      }
    }
  };
  addMission('kills', summary.kills);
  addMission('bosses', summary.bossesDefeated);
  addMission('coins', summary.coinsEarned);
  addMission('boxes', summary.boxesOpened);
  addMission('waves', Math.max(0, summary.wave - (summary.victory ? 0 : 1)));
  addMission('crits', summary.critsLanded);

  // Unlock next story chapter on story victory
  let newlyUnlockedChapter: EnvironmentId | undefined;
  if (summary.victory && summary.mode === 'story') {
    if (!next.completedChapters.includes(summary.environment)) {
      next.completedChapters = [...next.completedChapters, summary.environment];
    }
    const idx = ENVIRONMENTS.findIndex((e) => e.id === summary.environment);
    if (idx >= 0 && idx + 1 < ENVIRONMENTS.length) {
      const nextEnvId = ENVIRONMENTS[idx + 1].id;
      if (!next.unlockedEnvironments.includes(nextEnvId)) {
        next.unlockedEnvironments = [...next.unlockedEnvironments, nextEnvId];
        newlyUnlockedChapter = nextEnvId;
      }
    }
  }

  // Apply XP & level ups
  next = applyXpAndLevelUp(next, summary.xpEarned);

  // Add to leaderboard if score > 0 and not practice
  if (summary.score > 0 && summary.mode !== 'practice') {
    const newEntry = {
      id: `run_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: next.playerName,
      score: summary.score,
      mode: summary.mode,
      environment: summary.environment,
      wave: summary.wave,
      isPlayer: true,
      timestamp: Date.now(),
    };
    next.leaderboard = [...next.leaderboard, newEntry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
  }

  saveGameData(next);
  return { nextSave: next, newlyUnlockedChapter };
}
