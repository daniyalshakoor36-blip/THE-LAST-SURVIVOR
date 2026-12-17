import React from 'react';
import {
  Award,
  Coins,
  Gem,
  Lock,
  Play,
  Settings,
  Shield,
  Sliders,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ENVIRONMENTS, xpForLevel } from '../data/gameData';
import { EnvironmentId, GameMode, SaveData } from '../types/game';

interface TitleScreenProps {
  save: SaveData;
  selectedEnv: EnvironmentId;
  selectedMode: GameMode;
  onSelectEnv: (env: EnvironmentId) => void;
  onSelectMode: (mode: GameMode) => void;
  onUnlockEnv: (env: EnvironmentId) => void;
  onStartGame: () => void;
  onOpenHangar: () => void;
  onOpenMissions: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

const MODE_LIST: Array<{ id: GameMode; label: string; summary: string }> = [
  { id: 'story', label: 'Story', summary: '3 waves + Boss & Chapter ending' },
  { id: 'endless', label: 'Endless', summary: 'Infinite escalating survival waves' },
  { id: 'boss_challenge', label: 'Boss Rush', summary: 'Direct Sector Titan showdown' },
  { id: 'time_attack', label: 'Time Attack', summary: '120s high-speed score blitz' },
  { id: 'practice', label: 'Practice', summary: 'Low-risk combat training arena' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  selectedEnv,
  selectedMode,
  onSelectEnv,
  onSelectMode,
  onUnlockEnv,
  onStartGame,
  onOpenHangar,
  onOpenMissions,
  onOpenSettings,
  onToggleMute,
}) => {
  const activeEnvDef = ENVIRONMENTS.find((e) => e.id === selectedEnv) ?? ENVIRONMENTS[0];
  const isEnvUnlocked =
    save.unlockedEnvironments.includes(selectedEnv) || selectedMode === 'practice';
  const xpNeeded = xpForLevel(save.level);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Survivor Profile & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
        <div
          className="flex items-center gap-4 px-4 py-2.5 rounded-lg border border-cyan-500/25"
          style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
        >
          <div>
            <div className="text-xs text-slate-400">
              {save.playerName} · Rank {save.level}
            </div>
            <div className="w-32 h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-cyan-400"
                style={{ width: `${Math.min(100, (save.xp / xpNeeded) * 100)}%` }}
              />
            </div>
          </div>
          <div className="h-6 w-px bg-slate-700/70" />
          <div className="flex items-center gap-3 text-sm font-mono-num">
            <span className="flex items-center gap-1.5 text-amber-400 font-semibold">
              <Coins className="w-4 h-4" />
              {save.coins}
            </span>
            <span className="flex items-center gap-1.5 text-sky-400 font-semibold">
              <Gem className="w-4 h-4" />
              {save.diamonds}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenHangar}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-100 border border-slate-700/80 hover:border-cyan-400/70 transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
          >
            <Swords className="w-4 h-4 text-cyan-400" />
            Armory & Skills
            {save.skillPoints > 0 && (
              <span className="text-xs font-mono-num text-purple-300 font-bold">
                +{save.skillPoints}
              </span>
            )}
          </button>
          <button
            onClick={onOpenMissions}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-100 border border-slate-700/80 hover:border-purple-400/70 transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
          >
            <Award className="w-4 h-4 text-purple-400" />
            Missions & Ranks
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Settings"
            className="p-2.5 rounded-lg text-slate-200 border border-slate-700/80 hover:border-cyan-400/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={save.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-2.5 rounded-lg text-slate-200 border border-slate-700/80 hover:border-cyan-400/70 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
          >
            {save.settings.muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            )}
          </button>
        </div>
      </div>

      {/* Left-Aligned Title Lockup leaving center-right clear for live 3D Survivor */}
      <div className="my-auto max-w-xl pointer-events-none">
        <div
          className="inline-block p-5 sm:p-6 rounded-xl border border-cyan-500/20"
          style={{
            background:
              'linear-gradient(135deg, rgba(6, 10, 20, 0.88) 0%, rgba(12, 18, 34, 0.72) 100%)',
          }}
        >
          <svg
            viewBox="0 0 460 112"
            className="w-full max-w-[420px] h-auto mb-3"
            aria-label="Shadow City: The Last Survivor"
          >
            <defs>
              <linearGradient id="scTitleGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="55%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
            </defs>
            <rect x="0" y="6" width="44" height="3" fill="#06B6D4" />
            <text
              x="54"
              y="12"
              fill="#94A3B8"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="3"
            >
              SECTOR SURVIVAL ACTION
            </text>
            <text
              x="0"
              y="62"
              fill="url(#scTitleGrad)"
              fontSize="48"
              fontWeight="700"
              fontFamily="Chakra Petch, sans-serif"
              letterSpacing="2"
            >
              SHADOW CITY
            </text>
            <text
              x="2"
              y="96"
              fill="#CBD5E1"
              fontSize="20"
              fontWeight="600"
              fontFamily="Chakra Petch, sans-serif"
              letterSpacing="5"
            >
              THE LAST SURVIVOR
            </text>
          </svg>

          <p className="text-sm text-slate-300 leading-relaxed max-w-md mb-4">
            {activeEnvDef.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-num mb-5">
            <span>{activeEnvDef.subtitle}</span>
            <span aria-hidden="true">·</span>
            <span className="text-purple-300">Boss: {activeEnvDef.bossName}</span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-amber-300">
              <Trophy className="w-3.5 h-3.5" />
              Best {save.stats.bestScore.toLocaleString()}
            </span>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-3">
            {isEnvUnlocked ? (
              <button
                onClick={onStartGame}
                className="flex items-center gap-2.5 px-7 py-3 rounded-lg font-display font-bold text-base tracking-wide text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-colors shadow-lg cursor-pointer"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                Deploy Now
              </button>
            ) : (
              <button
                onClick={() => onUnlockEnv(selectedEnv)}
                disabled={save.coins < activeEnvDef.unlockCostCoins}
                className="flex items-center gap-2.5 px-6 py-3 rounded-lg font-display font-bold text-sm tracking-wide text-white bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Unlock Sector ({activeEnvDef.unlockCostCoins} Coins)
              </button>
            )}
            <span className="text-xs text-slate-400">
              {isEnvUnlocked ? 'Press Enter to start' : activeEnvDef.unlockRequirementText}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Compact Sector & Mode Dock */}
      <div className="pointer-events-auto flex flex-col gap-2.5">
        <div
          className="p-3 rounded-xl border border-slate-700/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          style={{ backgroundColor: 'rgba(7, 11, 20, 0.9)' }}
        >
          {/* 6 Environments Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {ENVIRONMENTS.map((env) => {
              const unlocked = save.unlockedEnvironments.includes(env.id);
              const active = env.id === selectedEnv;
              return (
                <button
                  key={env.id}
                  onClick={() => onSelectEnv(env.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: env.primaryColor }}
                  />
                  <span>
                    {env.chapterNumber}. {env.name}
                  </span>
                  {!unlocked && <Lock className="w-3 h-3 text-slate-500" />}
                </button>
              );
            })}
          </div>

          {/* 5 Game Modes Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <Sliders className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1 hidden sm:block" />
            {MODE_LIST.map((m) => {
              const active = m.id === selectedMode;
              return (
                <button
                  key={m.id}
                  onClick={() => onSelectMode(m.id)}
                  title={m.summary}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single flat control-hint line */}
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>
            WASD Move · Mouse Aim & Shoot · Space Jump · Shift Sprint · E Dash · R/F/C Abilities · 1–5 Weapons · Esc Pause
          </span>
          <span className="hidden md:flex items-center gap-1.5 text-cyan-400/90">
            <Shield className="w-3.5 h-3.5" />
            Auto-Save Enabled
          </span>
        </div>
      </div>
    </div>
  );
};
