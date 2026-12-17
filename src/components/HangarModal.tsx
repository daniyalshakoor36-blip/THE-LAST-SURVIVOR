import React, { useState } from 'react';
import { Check, Coins, Gem, Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import { SKILLS, SKINS, WEAPON_COLORS, WEAPONS } from '../data/gameData';
import { SaveData, SkillId, SkinId, WeaponId } from '../types/game';

interface HangarModalProps {
  save: SaveData;
  onClose: () => void;
  onUnlockWeapon: (id: WeaponId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId) => void;
  onSetWeaponColor: (id: WeaponId, hex: string) => void;
  onUnlockSkin: (id: SkinId) => void;
  onEquipSkin: (id: SkinId) => void;
  onUpgradeSkill: (id: SkillId) => void;
}

export const HangarModal: React.FC<HangarModalProps> = ({
  save,
  onClose,
  onUnlockWeapon,
  onEquipWeapon,
  onUpgradeWeapon,
  onSetWeaponColor,
  onUnlockSkin,
  onEquipSkin,
  onUpgradeSkill,
}) => {
  const [tab, setTab] = useState<'weapons' | 'skins' | 'skills'>('weapons');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 7, 15, 0.85)' }}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] rounded-xl border border-cyan-500/30 flex flex-col overflow-hidden"
        style={{ backgroundColor: '#090E1A' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Survivor Armory & Upgrades</h2>
            <p className="text-xs text-slate-400">
              Customize weapons, equip exo-suit skins, and invest skill points.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-sm font-mono-num">
              <span className="flex items-center gap-1 text-amber-400 font-semibold">
                <Coins className="w-4 h-4" /> {save.coins}
              </span>
              <span className="flex items-center gap-1 text-sky-400 font-semibold">
                <Gem className="w-4 h-4" /> {save.diamonds}
              </span>
              <span className="text-purple-300 font-semibold">
                {save.skillPoints} SP
              </span>
            </div>
            <button
              onClick={onClose}
              aria-label="Close Armory"
              className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-slate-800/80 bg-slate-900/50">
          <button
            onClick={() => setTab('weapons')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'weapons' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Swords className="w-4 h-4" /> Weapons
          </button>
          <button
            onClick={() => setTab('skins')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'skins' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Character Skins
          </button>
          <button
            onClick={() => setTab('skills')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'skills' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Shield className="w-4 h-4" /> Skill Tree ({save.skillPoints} SP)
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1">
          {tab === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {WEAPONS.map((w) => {
                const owned = save.unlockedWeapons.includes(w.id);
                const equipped = save.equippedWeapon === w.id;
                const lv = save.weaponLevels[w.id] ?? 1;
                const upgradeCost = 110 * lv;
                const scaledDmg = Math.round(w.damage * (1 + (lv - 1) * 0.16));
                const activeColor = save.weaponColorAccent[w.id] ?? w.defaultColor;

                return (
                  <div
                    key={w.id}
                    className={`p-4 rounded-xl border ${
                      equipped ? 'border-cyan-400 bg-cyan-950/20' : 'border-slate-800 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h3 className="font-display font-bold text-base text-white">{w.name}</h3>
                        <div className="text-xs text-slate-400">
                          {w.category} · Rank {lv}
                        </div>
                      </div>
                      {equipped && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-cyan-300">
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 mb-3">{w.description}</p>

                    <div className="grid grid-cols-3 gap-2 text-xs font-mono-num text-slate-300 mb-3 bg-slate-950/60 p-2 rounded-lg">
                      <div>DMG {scaledDmg}</div>
                      <div>RATE {w.fireRate}/s</div>
                      <div>CRIT {Math.round(w.critChance * 100)}%</div>
                    </div>

                    {owned && (
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs text-slate-400">Beam Color:</span>
                        <div className="flex items-center gap-1.5">
                          {WEAPON_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              onClick={() => onSetWeaponColor(w.id, c.hex)}
                              title={c.name}
                              className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                                activeColor === c.hex ? 'border-white scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {!owned ? (
                        <button
                          onClick={() => onUnlockWeapon(w.id)}
                          disabled={
                            save.coins < w.unlockCostCoins || save.diamonds < w.unlockCostDiamonds
                          }
                          className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-45 text-white cursor-pointer flex items-center justify-center gap-2"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Unlock ({w.unlockCostCoins} Coins
                          {w.unlockCostDiamonds > 0 ? ` + ${w.unlockCostDiamonds} Gems` : ''})
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => onEquipWeapon(w.id)}
                            disabled={equipped}
                            className="flex-1 py-2 px-3 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 cursor-pointer"
                          >
                            {equipped ? 'Equipped' : 'Equip'}
                          </button>
                          <button
                            onClick={() => onUpgradeWeapon(w.id)}
                            disabled={lv >= 8 || save.coins < upgradeCost}
                            className="py-2 px-3 rounded-lg text-xs font-bold bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500/30 disabled:opacity-40 text-amber-300 cursor-pointer font-mono-num"
                          >
                            {lv >= 8 ? 'Max Rank' : `Upgrade (${upgradeCost}C)`}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'skins' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SKINS.map((s) => {
                const owned = save.unlockedSkins.includes(s.id);
                const equipped = save.equippedSkin === s.id;
                return (
                  <div
                    key={s.id}
                    className={`p-4 rounded-xl border ${
                      equipped ? 'border-purple-400 bg-purple-950/20' : 'border-slate-800 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-md border border-white/25"
                          style={{ backgroundColor: s.cssAccent }}
                        />
                        <h3 className="font-display font-bold text-white">{s.name}</h3>
                      </div>
                      {equipped && <span className="text-xs text-purple-300 font-semibold">Active</span>}
                    </div>
                    <p className="text-xs text-slate-300 mb-4">{s.description}</p>
                    {!owned ? (
                      <button
                        onClick={() => onUnlockSkin(s.id)}
                        disabled={
                          save.coins < s.unlockCostCoins || save.diamonds < s.unlockCostDiamonds
                        }
                        className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-45 text-white cursor-pointer"
                      >
                        Unlock ({s.unlockCostCoins} Coins + {s.unlockCostDiamonds} Gems)
                      </button>
                    ) : (
                      <button
                        onClick={() => onEquipSkin(s.id)}
                        disabled={equipped}
                        className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 cursor-pointer"
                      >
                        {equipped ? 'Equipped' : 'Equip Exo-Suit'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'skills' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SKILLS.map((sk) => {
                const rank = save.skills[sk.id] ?? 0;
                const maxed = rank >= sk.maxLevel;
                return (
                  <div
                    key={sk.id}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-display font-bold text-white">{sk.name}</h3>
                        <span className="text-xs font-mono-num text-cyan-300">
                          Rank {rank}/{sk.maxLevel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mb-2">{sk.description}</p>
                      <div className="text-xs text-purple-300 mb-3">{sk.bonusPerLevelLabel}</div>
                      <div className="flex gap-1.5 mb-4">
                        {Array.from({ length: sk.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-2 flex-1 rounded-sm ${
                              i < rank ? 'bg-cyan-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => onUpgradeSkill(sk.id)}
                      disabled={maxed || save.skillPoints < 1}
                      className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 cursor-pointer"
                    >
                      {maxed ? 'Maxed Out' : 'Upgrade (1 Skill Point)'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
