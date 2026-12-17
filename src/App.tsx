/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { EndRunModal, PauseModal } from './components/EndRunModal';
import { GameHUD } from './components/GameHUD';
import { HangarModal } from './components/HangarModal';
import { MissionsModal } from './components/MissionsModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  ACHIEVEMENTS,
  ENVIRONMENTS,
  MISSIONS,
  SKINS,
  WEAPONS,
} from './data/gameData';
import { GameEngine } from './engine/GameEngine';
import {
  EnvironmentId,
  GameMode,
  GameSettings,
  HudSnapshot,
  RunSummary,
  SaveData,
  SkillId,
  SkinId,
  WeaponId,
} from './types/game';
import { applyRunResultsToSave, applyXpAndLevelUp, loadSaveData, saveGameData } from './utils/storage';

const INITIAL_HUD: HudSnapshot = {
  hp: 120,
  maxHp: 120,
  energy: 100,
  maxEnergy: 100,
  shield: 0,
  wave: 1,
  kills: 0,
  score: 0,
  combo: 0,
  comboTimer: 0,
  coinsEarned: 0,
  diamondsEarned: 0,
  xpEarned: 0,
  timeRemaining: 120,
  elapsedTime: 0,
  timeOfDayLabel: 'NEON NIGHT',
  objectiveText: 'Sector Sweep',
  activeWeapon: 'pulse_rifle',
  overdriveActive: false,
  overdriveRemaining: 0,
  empCooldown: 0,
  empMaxCooldown: 8,
  overdriveCooldown: 0,
  overdriveMaxCooldown: 14,
  aegisCooldown: 0,
  aegisMaxCooldown: 15,
  dashCooldown: 0,
  dashMaxCooldown: 1.4,
  boss: null,
  playerPos: { x: 0, z: 0, yaw: 0 },
  minimapEnemies: [],
  minimapBoxes: [],
  minimapRelics: [],
  screenEnemies: [],
  popups: [],
  toastMessage: null,
  fpsEstimate: 60,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [paused, setPaused] = useState(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const [selectedEnv, setSelectedEnv] = useState<EnvironmentId>('neon_city');
  const [selectedMode, setSelectedMode] = useState<GameMode>('story');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const [showHangar, setShowHangar] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveGameData(next);
      soundEngine.setSettings(
        next.settings.musicVolume,
        next.settings.sfxVolume,
        next.settings.muted
      );
      engineRef.current?.updateSaveAndSettings(next);
      return next;
    });
  }, []);

  // Sync audio settings on boot
  useEffect(() => {
    soundEngine.setSettings(
      save.settings.musicVolume,
      save.settings.sfxVolume,
      save.settings.muted
    );
  }, [save.settings.musicVolume, save.settings.sfxVolume, save.settings.muted]);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, saveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRunComplete: (summary, relicsFound) => {
        const { nextSave, newlyUnlockedChapter } = applyRunResultsToSave(
          saveRef.current,
          summary,
          relicsFound
        );
        setSave(nextSave);
        setRunSummary({ ...summary, newlyUnlockedChapter });
      },
      onPauseRequested: () => {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartGame = useCallback(() => {
    const envUnlocked =
      saveRef.current.unlockedEnvironments.includes(selectedEnv) || selectedMode === 'practice';
    if (!envUnlocked) return;
    soundEngine.unlock();
    setRunSummary(null);
    setPaused(false);
    setScreen('playing');
    engineRef.current?.startRun(selectedEnv, selectedMode, saveRef.current);
  }, [selectedEnv, selectedMode]);

  // Title Screen Enter/Space keyboard shortcut to start
  useEffect(() => {
    if (screen !== 'title' || showHangar || showMissions || showSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleStartGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, showHangar, showMissions, showSettings, handleStartGame]);

  const handleSelectEnv = (env: EnvironmentId) => {
    setSelectedEnv(env);
    if (screen === 'title') {
      engineRef.current?.previewEnvironment(env, save);
    }
  };

  const handleUnlockEnv = (envId: EnvironmentId) => {
    const envDef = ENVIRONMENTS.find((e) => e.id === envId);
    if (!envDef || save.coins < envDef.unlockCostCoins) return;
    soundEngine.playPickup('box');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - envDef.unlockCostCoins,
      unlockedEnvironments: prev.unlockedEnvironments.includes(envId)
        ? prev.unlockedEnvironments
        : [...prev.unlockedEnvironments, envId],
    }));
  };

  const handleToggleMute = () => {
    updateSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    updateSave((prev) => ({ ...prev, settings: nextSettings }));
  };

  // Armory Handlers
  const handleUnlockWeapon = (id: WeaponId) => {
    const def = WEAPONS.find((w) => w.id === id);
    if (!def) return;
    if (save.coins < def.unlockCostCoins || save.diamonds < def.unlockCostDiamonds) return;
    soundEngine.playPickup('box');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - def.unlockCostCoins,
      diamonds: prev.diamonds - def.unlockCostDiamonds,
      unlockedWeapons: [...prev.unlockedWeapons, id],
      equippedWeapon: id,
    }));
  };

  const handleEquipWeapon = (id: WeaponId) => {
    updateSave((prev) => ({ ...prev, equippedWeapon: id }));
  };

  const handleUpgradeWeapon = (id: WeaponId) => {
    const lv = save.weaponLevels[id] ?? 1;
    const cost = 110 * lv;
    if (lv >= 8 || save.coins < cost) return;
    soundEngine.playPickup('diamond');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      weaponLevels: { ...prev.weaponLevels, [id]: lv + 1 },
    }));
  };

  const handleSetWeaponColor = (id: WeaponId, hex: string) => {
    updateSave((prev) => ({
      ...prev,
      weaponColorAccent: { ...prev.weaponColorAccent, [id]: hex },
    }));
  };

  const handleUnlockSkin = (id: SkinId) => {
    const def = SKINS.find((s) => s.id === id);
    if (!def) return;
    if (save.coins < def.unlockCostCoins || save.diamonds < def.unlockCostDiamonds) return;
    soundEngine.playPickup('box');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - def.unlockCostCoins,
      diamonds: prev.diamonds - def.unlockCostDiamonds,
      unlockedSkins: [...prev.unlockedSkins, id],
      equippedSkin: id,
    }));
  };

  const handleEquipSkin = (id: SkinId) => {
    updateSave((prev) => ({ ...prev, equippedSkin: id }));
  };

  const handleUpgradeSkill = (id: SkillId) => {
    const rank = save.skills[id] ?? 0;
    if (rank >= 5 || save.skillPoints < 1) return;
    soundEngine.playPickup('diamond');
    updateSave((prev) => ({
      ...prev,
      skillPoints: prev.skillPoints - 1,
      skills: { ...prev.skills, [id]: rank + 1 },
    }));
  };

  const handleClaimMission = (missionId: string) => {
    const m = MISSIONS.find((x) => x.id === missionId);
    if (!m || save.claimedMissions.includes(missionId)) return;
    if ((save.missionProgress[missionId] ?? 0) < m.target) return;
    soundEngine.playVictory();
    updateSave((prev) => {
      const base = {
        ...prev,
        coins: prev.coins + m.rewardCoins,
        diamonds: prev.diamonds + m.rewardDiamonds,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
      return applyXpAndLevelUp(base, m.rewardXp);
    });
  };

  const handleClaimAchievement = (achId: string) => {
    const a = ACHIEVEMENTS.find((x) => x.id === achId);
    if (!a || save.claimedAchievements.includes(achId)) return;
    soundEngine.playVictory();
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + a.rewardCoins,
      diamonds: prev.diamonds + a.rewardDiamonds,
      claimedAchievements: [...prev.claimedAchievements, achId],
    }));
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060913]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {screen === 'title' && (
        <TitleScreen
          save={save}
          selectedEnv={selectedEnv}
          selectedMode={selectedMode}
          onSelectEnv={handleSelectEnv}
          onSelectMode={setSelectedMode}
          onUnlockEnv={handleUnlockEnv}
          onStartGame={handleStartGame}
          onOpenHangar={() => setShowHangar(true)}
          onOpenMissions={() => setShowMissions(true)}
          onOpenSettings={() => setShowSettings(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          mode={selectedMode}
          unlockedWeapons={save.unlockedWeapons}
          settings={save.settings}
          onSwitchWeapon={(w) => engineRef.current?.switchWeapon(w)}
          onTriggerDash={() => engineRef.current?.triggerDash()}
          onTriggerJump={() => engineRef.current?.triggerJump()}
          onTriggerAbility={(k) => engineRef.current?.triggerAbility(k)}
          onTouchInput={(mx, my, ax, ay, firing) =>
            engineRef.current?.setTouchInput(mx, my, ax, ay, firing)
          }
          onPause={() => {
            setPaused(true);
            engineRef.current?.setPaused(true);
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'playing' && paused && !runSummary && (
        <PauseModal
          onResume={() => {
            setPaused(false);
            engineRef.current?.setPaused(false);
          }}
          onRestart={() => {
            setPaused(false);
            engineRef.current?.startRun(selectedEnv, selectedMode, save);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onExitToTitle={() => {
            setPaused(false);
            setScreen('title');
            engineRef.current?.returnToAttract(save, selectedEnv);
          }}
        />
      )}

      {screen === 'playing' && runSummary && (
        <EndRunModal
          summary={runSummary}
          onRetry={() => {
            setRunSummary(null);
            setPaused(false);
            engineRef.current?.startRun(selectedEnv, selectedMode, save);
          }}
          onNextChapter={
            runSummary.newlyUnlockedChapter
              ? () => {
                  const nextEnv = runSummary.newlyUnlockedChapter!;
                  setSelectedEnv(nextEnv);
                  setRunSummary(null);
                  setPaused(false);
                  engineRef.current?.startRun(nextEnv, selectedMode, save);
                }
              : undefined
          }
          onReturnToBase={() => {
            setRunSummary(null);
            setPaused(false);
            setScreen('title');
            engineRef.current?.returnToAttract(save, selectedEnv);
          }}
        />
      )}

      {showHangar && (
        <HangarModal
          save={save}
          onClose={() => setShowHangar(false)}
          onUnlockWeapon={handleUnlockWeapon}
          onEquipWeapon={handleEquipWeapon}
          onUpgradeWeapon={handleUpgradeWeapon}
          onSetWeaponColor={handleSetWeaponColor}
          onUnlockSkin={handleUnlockSkin}
          onEquipSkin={handleEquipSkin}
          onUpgradeSkill={handleUpgradeSkill}
        />
      )}

      {showMissions && (
        <MissionsModal
          save={save}
          onClose={() => setShowMissions(false)}
          onClaimMission={handleClaimMission}
          onClaimAchievement={handleClaimAchievement}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={save.settings}
          playerName={save.playerName}
          onUpdateSettings={handleUpdateSettings}
          onUpdateName={(name) => updateSave((prev) => ({ ...prev, playerName: name || 'Survivor-01' }))}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
