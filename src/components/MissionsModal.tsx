import React, { useState } from 'react';
import { Award, BookOpen, Check, Coins, Gem, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS, ENVIRONMENTS, MISSIONS } from '../data/gameData';
import { AchievementDef, SaveData } from '../types/game';

interface MissionsModalProps {
  save: SaveData;
  onClose: () => void;
  onClaimMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  save,
  onClose,
  onClaimMission,
  onClaimAchievement,
}) => {
  const [tab, setTab] = useState<'missions' | 'story' | 'achievements' | 'leaderboard'>('missions');

  const getAchievementValue = (a: AchievementDef): number => {
    if (a.metric === 'totalKills') return save.stats.totalKills;
    if (a.metric === 'totalBosses') return save.stats.totalBosses;
    if (a.metric === 'totalBoxes') return save.stats.totalBoxes;
    if (a.metric === 'totalRelics') return save.stats.totalRelics;
    if (a.metric === 'level') return save.level;
    if (a.metric === 'unlockedEnvs') return save.unlockedEnvironments.length;
    if (a.metric === 'unlockedWeapons') return save.unlockedWeapons.length;
    return save.stats.bestEndlessWave;
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.85)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] rounded-xl border border-purple-500/30 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#090E1A' }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Missions, Story Archive & Rankings
            </h2>
            <p className="text-xs text-slate-400">
              Fair optional missions with no daily streak penalties.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Missions"
            className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-slate-800/80 bg-slate-900/50">
          <button
            onClick={() => setTab('missions')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'missions' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Award className="w-4 h-4" /> Daily & Weekly
          </button>
          <button
            onClick={() => setTab('story')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'story' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" /> Story Chapters
          </button>
          <button
            onClick={() => setTab('achievements')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'achievements'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Check className="w-4 h-4" /> Achievements
          </button>
          <button
            onClick={() => setTab('leaderboard')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'leaderboard'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-4 h-4" /> Leaderboard
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll flex-1">
          {tab === 'missions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MISSIONS.map((m) => {
                const prog = Math.min(m.target, save.missionProgress[m.id] ?? 0);
                const complete = prog >= m.target;
                const claimed = save.claimedMissions.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-purple-300">
                          {m.cadence === 'daily' ? 'Daily Ops' : 'Weekly Ops'}
                        </span>
                        <span className="font-mono-num text-slate-400">
                          {prog}/{m.target}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-white">{m.title}</h3>
                      <p className="text-xs text-slate-300 mt-1">{m.description}</p>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400"
                          style={{ width: `${(prog / m.target) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="text-amber-300">
                        +{m.rewardCoins}C · +{m.rewardDiamonds}G · +{m.rewardXp}XP
                      </span>
                      <button
                        onClick={() => onClaimMission(m.id)}
                        disabled={!complete || claimed}
                        className="px-3 py-1.5 rounded-md font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 cursor-pointer"
                      >
                        {claimed ? 'Claimed' : complete ? 'Claim' : 'In Progress'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'story' && (
            <div className="space-y-3">
              {ENVIRONMENTS.map((env) => {
                const cleared = save.completedChapters.includes(env.id);
                const unlocked = save.unlockedEnvironments.includes(env.id);
                return (
                  <div
                    key={env.id}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-900/50"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-display font-bold text-white">
                        Chapter {env.chapterNumber}: {env.name}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          cleared
                            ? 'text-emerald-400'
                            : unlocked
                              ? 'text-cyan-300'
                              : 'text-slate-500'
                        }`}
                      >
                        {cleared ? 'Completed' : unlocked ? 'Active Sector' : 'Locked'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mb-2">{env.storyLog}</p>
                    {cleared ? (
                      <div className="p-3 rounded-lg bg-purple-950/30 border border-purple-500/30 text-xs text-purple-200">
                        <span className="font-bold">Mystery Decoded: </span>
                        {env.mysteryEnding}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">
                        Defeat {env.bossName} in Story Mode to reveal the sector mystery ending.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ACHIEVEMENTS.map((a) => {
                const val = Math.min(a.target, getAchievementValue(a));
                const done = val >= a.target;
                const claimed = save.claimedAchievements.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 flex items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="font-display font-bold text-white text-sm">{a.title}</h3>
                      <p className="text-xs text-slate-400">{a.description}</p>
                      <div className="text-xs font-mono-num text-slate-300 mt-1">
                        {val}/{a.target} ·{' '}
                        <span className="text-amber-300">
                          {a.rewardCoins}C / {a.rewardDiamonds}G
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => onClaimAchievement(a.id)}
                      disabled={!done || claimed}
                      className="px-3 py-1.5 rounded-md text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white cursor-pointer shrink-0"
                    >
                      {claimed ? 'Claimed' : done ? 'Claim' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <div className="text-xs text-slate-400">Personal Best</div>
                  <div className="text-lg font-mono-num font-bold text-cyan-300">
                    {save.stats.bestScore.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <div className="text-xs text-slate-400">Best Endless Wave</div>
                  <div className="text-lg font-mono-num font-bold text-purple-300">
                    Wave {save.stats.bestEndlessWave}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <div className="text-xs text-slate-400">Relics Found</div>
                  <div className="text-lg font-mono-num font-bold text-amber-300">
                    {save.stats.totalRelics}/12
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400">
                    <tr>
                      <th className="py-2.5 px-4">Rank</th>
                      <th className="py-2.5 px-4">Survivor</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4">Wave</th>
                      <th className="py-2.5 px-4 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {save.leaderboard.map((entry, idx) => (
                      <tr
                        key={entry.id}
                        className={entry.isPlayer ? 'bg-cyan-950/30 text-cyan-200' : 'text-slate-300'}
                      >
                        <td className="py-2.5 px-4 font-mono-num font-bold">#{idx + 1}</td>
                        <td className="py-2.5 px-4 font-semibold">
                          {entry.name} {entry.isPlayer ? '(You)' : ''}
                        </td>
                        <td className="py-2.5 px-4 capitalize">{entry.mode.replace('_', ' ')}</td>
                        <td className="py-2.5 px-4 font-mono-num">{entry.wave}</td>
                        <td className="py-2.5 px-4 font-mono-num text-right font-bold">
                          {entry.score.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-400" /> Lifetime Coins:{' '}
                  {save.stats.totalCoins.toLocaleString()}
                </span>
                <span className="flex items-center gap-1.5">
                  <Gem className="w-3.5 h-3.5 text-sky-400" /> Total Kills:{' '}
                  {save.stats.totalKills.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
