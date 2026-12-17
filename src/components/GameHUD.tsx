import React, { useEffect, useRef } from 'react';
import {
  Coins,
  Gem,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WEAPONS } from '../data/gameData';
import { GameMode, GameSettings, HudSnapshot, WeaponId } from '../types/game';

interface GameHUDProps {
  hud: HudSnapshot;
  mode: GameMode;
  unlockedWeapons: WeaponId[];
  settings: GameSettings;
  onSwitchWeapon: (w: WeaponId) => void;
  onTriggerDash: () => void;
  onTriggerJump: () => void;
  onTriggerAbility: (kind: 'emp' | 'overdrive' | 'aegis') => void;
  onTouchInput: (mx: number, my: number, ax: number, ay: number, firing: boolean) => void;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  mode,
  unlockedWeapons,
  settings,
  onSwitchWeapon,
  onTriggerDash,
  onTriggerJump,
  onTriggerAbility,
  onTouchInput,
  onPause,
  onToggleMute,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const moveJoyRef = useRef<{ id: number | null; cx: number; cy: number; dx: number; dy: number }>({
    id: null,
    cx: 0,
    cy: 0,
    dx: 0,
    dy: 0,
  });
  const aimJoyRef = useRef<{ id: number | null; cx: number; cy: number; dx: number; dy: number; active: boolean }>({
    id: null,
    cx: 0,
    cy: 0,
    dx: 0,
    dy: 0,
    active: false,
  });

  const isTouchEnabled =
    settings.mobileControls === 'on' ||
    (settings.mobileControls === 'auto' &&
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0));

  // Render crisp tactical Mini-Map on dedicated canvas
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const half = size / 2;
    const scale = 1.15;

    ctx.clearRect(0, 0, size, size);

    // Radar background
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
    ctx.fill();
    ctx.clip();

    // Grid rings
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.45, 0, Math.PI * 2);
    ctx.arc(half, half, half * 0.8, 0, Math.PI * 2);
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    ctx.stroke();

    const toMini = (wx: number, wz: number) => ({
      x: half + (wx - hud.playerPos.x) * scale,
      y: half + (wz - hud.playerPos.z) * scale,
    });

    // Mystery Boxes (Purple squares)
    ctx.fillStyle = '#A855F7';
    for (const b of hud.minimapBoxes) {
      const p = toMini(b.x, b.z);
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }

    // Relics (Cyan diamonds)
    ctx.fillStyle = '#22D3EE';
    for (const r of hud.minimapRelics) {
      const p = toMini(r.x, r.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of hud.minimapEnemies) {
      const p = toMini(e.x, e.z);
      ctx.fillStyle = e.isBoss ? '#F59E0B' : '#EF4444';
      ctx.beginPath();
      ctx.arc(p.x, p.y, e.isBoss ? 5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player direction arrow at center
    ctx.translate(half, half);
    ctx.rotate(-hud.playerPos.yaw + Math.PI);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Outer border ring
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [hud]);

  const emitTouch = () => {
    onTouchInput(
      moveJoyRef.current.dx,
      moveJoyRef.current.dy,
      aimJoyRef.current.dx,
      aimJoyRef.current.dy,
      aimJoyRef.current.active
    );
  };

  const handleMoveTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    moveJoyRef.current = {
      id: touch.identifier,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      dx: 0,
      dy: 0,
    };
  };

  const handleMoveTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === moveJoyRef.current.id) {
        const dx = t.clientX - moveJoyRef.current.cx;
        const dy = t.clientY - moveJoyRef.current.cy;
        const dist = Math.hypot(dx, dy);
        const maxR = 44;
        const clamped = Math.min(1, dist / maxR);
        const ang = Math.atan2(dy, dx);
        moveJoyRef.current.dx = Math.cos(ang) * clamped;
        moveJoyRef.current.dy = Math.sin(ang) * clamped;
        emitTouch();
      }
    }
  };

  const handleMoveTouchEnd = () => {
    moveJoyRef.current.id = null;
    moveJoyRef.current.dx = 0;
    moveJoyRef.current.dy = 0;
    emitTouch();
  };

  const handleAimTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    aimJoyRef.current = {
      id: touch.identifier,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      dx: 0,
      dy: 1,
      active: true,
    };
    emitTouch();
  };

  const handleAimTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === aimJoyRef.current.id) {
        const dx = t.clientX - aimJoyRef.current.cx;
        const dy = t.clientY - aimJoyRef.current.cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          aimJoyRef.current.dx = dx / dist;
          aimJoyRef.current.dy = dy / dist;
          emitTouch();
        }
      }
    }
  };

  const handleAimTouchEnd = () => {
    aimJoyRef.current.id = null;
    aimJoyRef.current.active = false;
    emitTouch();
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.energy / hud.maxEnergy) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* World-Projected Enemy Health Bars */}
      {hud.screenEnemies.map((e) => (
        <div
          key={e.id}
          className="absolute -translate-x-1/2 -translate-y-full pointer-events-none"
          style={{ left: e.screenX, top: e.screenY }}
        >
          <div className="w-12 h-1.5 bg-slate-950/90 border border-slate-700/80 rounded-sm overflow-hidden">
            <div
              className="h-full bg-rose-500"
              style={{ width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      ))}

      {/* World-Projected Floating Damage & Crit Numbers */}
      {hud.popups.map((p) => (
        <div
          key={p.id}
          className={`absolute -translate-x-1/2 font-mono-num font-bold pointer-events-none ${
            p.isLabel
              ? 'text-xs text-cyan-300'
              : p.isHeal
                ? 'text-sm text-emerald-400'
                : p.isCrit
                  ? 'text-base text-amber-300'
                  : 'text-xs text-slate-100'
          }`}
          style={{
            left: p.x,
            top: p.y,
            opacity: Math.max(0, 1 - p.age / 0.75),
          }}
        >
          {p.isLabel
            ? p.isLabel
            : p.isHeal
              ? `+${p.amount}`
              : p.isCrit
                ? `${p.amount}!`
                : p.amount}
        </div>
      ))}

      {/* Top Perimeter HUD */}
      <div className="flex items-start justify-between gap-4 p-3 sm:p-4">
        {/* Top-Left: Vitals & Combo */}
        <div
          className="w-60 sm:w-68 p-3 rounded-lg border border-cyan-500/25"
          style={{ backgroundColor: 'rgba(7, 11, 20, 0.86)' }}
        >
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-200">Integrity</span>
            <span className="font-mono-num text-cyan-300">
              {hud.hp}/{hud.maxHp}
              {hud.shield > 0 && <span className="text-sky-400 ml-1">+{hud.shield}</span>}
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-800 rounded-sm overflow-hidden mb-2">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-300">Energy</span>
            <span className="font-mono-num text-purple-300">
              {hud.energy}/{hud.maxEnergy}
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all duration-100"
              style={{ width: `${enPct}%` }}
            />
          </div>

          {hud.combo > 1 && (
            <div className="mt-2 pt-1.5 border-t border-slate-800 flex items-center justify-between text-xs font-mono-num">
              <span className="text-amber-400 font-bold">{hud.combo}x COMBO</span>
              <span className="text-slate-400">{hud.kills} KILLS</span>
            </div>
          )}
        </div>

        {/* Top-Center: Objective, Timer & Boss Health Bar */}
        <div className="flex flex-col items-center gap-2 max-w-md w-full">
          <div
            className="px-4 py-1.5 rounded-lg border border-slate-700/80 text-center"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.86)' }}
          >
            <div className="text-xs font-semibold text-cyan-300 tracking-wide">
              {hud.objectiveText}
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num flex items-center justify-center gap-2 mt-0.5">
              <span>Wave {hud.wave}</span>
              <span>·</span>
              <span>{hud.timeOfDayLabel}</span>
              {mode === 'time_attack' && (
                <>
                  <span>·</span>
                  <span className="text-amber-400 font-bold">
                    {Math.ceil(hud.timeRemaining)}s
                  </span>
                </>
              )}
            </div>
          </div>

          {hud.boss && (
            <div
              className="w-full px-4 py-2 rounded-lg border border-rose-500/45"
              style={{ backgroundColor: 'rgba(15, 8, 16, 0.92)' }}
            >
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-bold text-rose-300">
                  {hud.boss.name} · Phase {hud.boss.phase}
                </span>
                <span className="font-mono-num text-rose-200">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-amber-500"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.toastMessage && (
            <div
              className="px-4 py-1.5 rounded-md border border-purple-400/50 text-xs font-semibold text-purple-200"
              style={{ backgroundColor: 'rgba(17, 12, 34, 0.92)' }}
            >
              {hud.toastMessage}
            </div>
          )}
        </div>

        {/* Top-Right: Tactical Mini-Map, Currencies & Pause */}
        <div className="flex items-start gap-3">
          <div
            className="hidden sm:flex flex-col items-end gap-1.5 p-2.5 rounded-lg border border-slate-700/80"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.86)' }}
          >
            <div className="text-sm font-mono-num font-bold text-white">
              {hud.score.toLocaleString()} PTS
            </div>
            <div className="flex items-center gap-3 text-xs font-mono-num">
              <span className="flex items-center gap-1 text-amber-400">
                <Coins className="w-3.5 h-3.5" />+{hud.coinsEarned}
              </span>
              <span className="flex items-center gap-1 text-sky-400">
                <Gem className="w-3.5 h-3.5" />+{hud.diamondsEarned}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                onClick={onToggleMute}
                aria-label="Toggle Mute"
                className="p-2 rounded-lg border border-slate-700/80 text-slate-200 hover:border-cyan-400 cursor-pointer"
                style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
              >
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-400" />
                )}
              </button>
              <button
                onClick={onPause}
                aria-label="Pause Game"
                className="p-2 rounded-lg border border-slate-700/80 text-slate-200 hover:border-cyan-400 cursor-pointer"
                style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
            <canvas
              ref={minimapRef}
              width={108}
              height={108}
              className="rounded-full shadow-lg hidden sm:block"
            />
          </div>
        </div>
      </div>

      {/* Mobile Dual-Stick Touch Controls */}
      {isTouchEnabled && (
        <div className="fixed inset-x-0 bottom-20 px-5 flex items-end justify-between pointer-events-none">
          <div
            onTouchStart={handleMoveTouchStart}
            onTouchMove={handleMoveTouchMove}
            onTouchEnd={handleMoveTouchEnd}
            className="w-28 h-28 rounded-full border-2 border-cyan-400/50 flex items-center justify-center pointer-events-auto"
            style={{ backgroundColor: 'rgba(7, 11, 20, 0.55)' }}
          >
            <span className="text-[11px] font-semibold text-cyan-300">MOVE</span>
          </div>

          <div className="flex items-end gap-3 pointer-events-auto">
            <div className="flex flex-col gap-2">
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTriggerJump();
                }}
                onClick={onTriggerJump}
                className="w-12 h-12 rounded-full border border-slate-500 text-xs font-bold text-slate-100"
                style={{ backgroundColor: 'rgba(7, 11, 20, 0.78)' }}
              >
                JUMP
              </button>
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTriggerDash();
                }}
                onClick={onTriggerDash}
                className="w-12 h-12 rounded-full border border-cyan-400 text-xs font-bold text-cyan-300"
                style={{ backgroundColor: 'rgba(7, 11, 20, 0.78)' }}
              >
                DASH
              </button>
            </div>
            <div
              onTouchStart={handleAimTouchStart}
              onTouchMove={handleAimTouchMove}
              onTouchEnd={handleAimTouchEnd}
              className="w-28 h-28 rounded-full border-2 border-rose-400/60 flex items-center justify-center"
              style={{ backgroundColor: 'rgba(20, 8, 16, 0.62)' }}
            >
              <span className="text-[11px] font-semibold text-rose-300">AIM / FIRE</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Compact Weapon & Ability Dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-auto max-w-[96vw] overflow-x-auto px-2">
        {/* Weapons */}
        <div
          className="flex items-center gap-1 p-1.5 rounded-lg border border-slate-700/80"
          style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
        >
          {WEAPONS.map((w, idx) => {
            const owned = unlockedWeapons.includes(w.id);
            const active = hud.activeWeapon === w.id;
            if (!owned) return null;
            return (
              <button
                key={w.id}
                onClick={() => onSwitchWeapon(w.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="font-mono-num mr-1 opacity-75">{idx + 1}</span>
                {w.name.split(' ').slice(-1)[0]}
              </button>
            );
          })}
        </div>

        {/* Abilities & Dash */}
        <div
          className="flex items-center gap-1.5 p-1.5 rounded-lg border border-slate-700/80"
          style={{ backgroundColor: 'rgba(7, 11, 20, 0.88)' }}
        >
          <button
            onClick={onTriggerDash}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold font-mono-num border cursor-pointer whitespace-nowrap ${
              hud.dashCooldown <= 0
                ? 'border-cyan-400/70 text-cyan-200 bg-cyan-500/15'
                : 'border-slate-800 text-slate-500 bg-slate-900'
            }`}
          >
            E Dash {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : ''}
          </button>
          <button
            onClick={() => onTriggerAbility('emp')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold font-mono-num border cursor-pointer whitespace-nowrap ${
              hud.empCooldown <= 0
                ? 'border-sky-400/70 text-sky-200 bg-sky-500/15'
                : 'border-slate-800 text-slate-500 bg-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            R EMP {hud.empCooldown > 0 ? `${Math.ceil(hud.empCooldown)}s` : ''}
          </button>
          <button
            onClick={() => onTriggerAbility('overdrive')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold font-mono-num border cursor-pointer whitespace-nowrap ${
              hud.overdriveActive
                ? 'border-purple-400 text-white bg-purple-600'
                : hud.overdriveCooldown <= 0
                  ? 'border-purple-400/70 text-purple-200 bg-purple-500/15'
                  : 'border-slate-800 text-slate-500 bg-slate-900'
            }`}
          >
            F Surge{' '}
            {hud.overdriveActive
              ? `${Math.ceil(hud.overdriveRemaining)}s`
              : hud.overdriveCooldown > 0
                ? `${Math.ceil(hud.overdriveCooldown)}s`
                : ''}
          </button>
          <button
            onClick={() => onTriggerAbility('aegis')}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold font-mono-num border cursor-pointer whitespace-nowrap ${
              hud.aegisCooldown <= 0
                ? 'border-emerald-400/70 text-emerald-200 bg-emerald-500/15'
                : 'border-slate-800 text-slate-500 bg-slate-900'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            C Aegis {hud.aegisCooldown > 0 ? `${Math.ceil(hud.aegisCooldown)}s` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
