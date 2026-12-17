import React from 'react';
import { Volume2, X } from 'lucide-react';
import { GameSettings, GraphicsQuality, TimeOfDayMode } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  playerName: string;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateName: (name: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  playerName,
  onUpdateSettings,
  onUpdateName,
  onClose,
}) => {
  const setField = <K extends keyof GameSettings>(k: K, v: GameSettings[K]) => {
    onUpdateSettings({ ...settings, [k]: v });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.86)' }}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-cyan-500/30 overflow-hidden"
        style={{ backgroundColor: '#090E1A' }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2 className="font-display text-lg font-bold text-white">Graphics, Audio & Controls</h2>
          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Survivor Callsign</label>
            <input
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => onUpdateName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="text-xs text-slate-400 mb-1.5">Graphics Preset</div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => setField('graphicsQuality', q)}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    settings.graphicsQuality === q
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Time of Day */}
          <div>
            <div className="text-xs text-slate-400 mb-1.5">Day & Night Cycle</div>
            <div className="grid grid-cols-4 gap-2">
              {(['dynamic', 'night', 'dusk', 'dawn'] as TimeOfDayMode[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setField('timeOfDay', t)}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    settings.timeOfDay === t
                      ? 'bg-purple-600 text-white border-purple-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setField('weatherEffects', !settings.weatherEffects)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                settings.weatherEffects
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              Weather VFX: {settings.weatherEffects ? 'On' : 'Off'}
            </button>
            <button
              onClick={() => setField('cameraShake', !settings.cameraShake)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                settings.cameraShake
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              Camera Shake: {settings.cameraShake ? 'On' : 'Off'}
            </button>
          </div>

          {/* Mobile Touch Controls */}
          <div>
            <div className="text-xs text-slate-400 mb-1.5">On-Screen Touch Joysticks</div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setField('mobileControls', m)}
                  className={`py-2 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    settings.mobileControls === m
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Sliders */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Volume2 className="w-4 h-4 text-cyan-400" /> Music Volume
              </span>
              <span className="font-mono-num text-slate-400">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => setField('musicVolume', Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">SFX Volume</span>
              <span className="font-mono-num text-slate-400">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => setField('sfxVolume', Number(e.target.value))}
              className="w-full accent-purple-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
