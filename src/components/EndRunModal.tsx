import React from 'react';
import { Coins, Gem, Home, Play, RotateCcw, Settings, ShieldAlert, Trophy } from 'lucide-react';
import { getEnvironmentById } from '../data/gameData';
import { RunSummary } from '../types/game';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onExitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenSettings,
  onExitToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.84)' }}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-cyan-500/30 p-6 space-y-4"
        style={{ backgroundColor: '#090E1A' }}
      >
        <h2 className="font-display text-2xl font-bold text-white text-center">Mission Paused</h2>
        <div className="space-y-2.5">
          <button
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded-lg font-bold text-sm bg-cyan-400 hover:bg-cyan-300 text-slate-950 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" /> Resume Mission
          </button>
          <button
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Restart Sector
          </button>
          <button
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4" /> Settings
          </button>
          <button
            onClick={onExitToTitle}
            className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/40 text-rose-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Return to Base
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndRunModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onNextChapter?: () => void;
  onReturnToBase: () => void;
}

export const EndRunModal: React.FC<EndRunModalProps> = ({
  summary,
  onRetry,
  onNextChapter,
  onReturnToBase,
}) => {
  const envDef = getEnvironmentById(summary.environment);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.88)' }}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-cyan-500/35 p-6 space-y-5"
        style={{ backgroundColor: '#090E1A' }}
      >
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-2 bg-slate-900 border border-slate-700">
            {summary.victory ? (
              <Trophy className="w-6 h-6 text-amber-400" />
            ) : (
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            )}
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {summary.victory ? 'Sector Secured' : 'Survivor Down'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {envDef.name} · {summary.mode.replace('_', ' ').toUpperCase()}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400">Score</div>
            <div className="font-mono-num font-bold text-white text-sm">
              {summary.score.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400">Eliminations</div>
            <div className="font-mono-num font-bold text-cyan-300 text-sm">{summary.kills}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400">Wave</div>
            <div className="font-mono-num font-bold text-purple-300 text-sm">{summary.wave}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400">Mystery Boxes</div>
            <div className="font-mono-num font-bold text-amber-300 text-sm">
              {summary.boxesOpened}
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-around font-mono-num text-sm">
          <span className="flex items-center gap-1.5 text-amber-400 font-bold">
            <Coins className="w-4 h-4" /> +{summary.coinsEarned}
          </span>
          <span className="flex items-center gap-1.5 text-sky-400 font-bold">
            <Gem className="w-4 h-4" /> +{summary.diamondsEarned}
          </span>
          <span className="text-emerald-400 font-bold">+{summary.xpEarned} XP</span>
        </div>

        {summary.victory && summary.mode === 'story' && (
          <div className="p-3.5 rounded-lg bg-purple-950/35 border border-purple-500/35 text-xs text-purple-200 leading-relaxed">
            <div className="font-bold text-purple-300 mb-1">Mystery Log Decoded:</div>
            {envDef.mysteryEnding}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {summary.newlyUnlockedChapter && onNextChapter && (
            <button
              onClick={onNextChapter}
              className="flex-1 py-2.5 px-4 rounded-lg font-bold text-sm bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
            >
              Next Sector
            </button>
          )}
          <button
            onClick={onRetry}
            className="flex-1 py-2.5 px-4 rounded-lg font-bold text-sm bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer"
          >
            Deploy Again
          </button>
          <button
            onClick={onReturnToBase}
            className="py-2.5 px-4 rounded-lg font-semibold text-sm bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            Base
          </button>
        </div>
      </div>
    </div>
  );
};
