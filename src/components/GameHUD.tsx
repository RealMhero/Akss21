import React, { useCallback, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { AtmosphereMode, CameraPreset, HudSnapshot } from '../game/GameEngine';
import type { WeaponMode } from '../game/character';
import type { PortalDef } from '../game/mapData';
import type { GameSettings } from '../game/settings';
import type { SkillSlot } from '../game/skills';
import { CombatControls } from './hud/CombatControls';
import { SettingsModal } from './hud/SettingsModal';
import {
  BossStatusFrame,
  DamagePopupsLayer,
  EntryFullscreenModal,
  PlayerStatusFrame,
  RespawnModal,
} from './hud/StatusBars';
import { VirtualJoystick } from './hud/VirtualJoystick';

export interface GameHUDProps {
  hud: HudSnapshot;
  cameraPreset: CameraPreset;
  atmosphere: AtmosphereMode;
  armorEquipped: boolean;
  muted: boolean;
  isFullscreen: boolean;
  entryPromptOpen: boolean;
  portalTransitioning: boolean;
  settings: GameSettings;
  onSettingsChange: (next: GameSettings) => void;
  onEnterLandscapeFullscreen: () => void;
  onDismissEntryPrompt: () => void;
  onUsePortal: (portal: PortalDef) => void;
  onJoystickMove: (x: number, y: number) => void;
  onPunch: () => void;
  onJump: () => void;
  onSlide: () => void;
  onToggleTransform: () => void;
  onSkillTrigger: (slot: SkillSlot) => void;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onZoomStep: (delta: number) => void;
  onSetZoom: (mult: number) => void;
  onToggleFullscreen: () => void;
  onAtmosphereChange: (mode: AtmosphereMode) => void;
  onToggleArmor: () => void;
  onWeaponModeChange: (mode: WeaponMode) => void;
  onToggleMute: () => void;
  onResetPosition: () => void;
  onRespawn: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = React.memo(({
  hud,
  atmosphere,
  armorEquipped,
  muted,
  isFullscreen,
  entryPromptOpen,
  portalTransitioning,
  settings,
  onSettingsChange,
  onEnterLandscapeFullscreen,
  onDismissEntryPrompt,
  onUsePortal,
  onJoystickMove,
  onPunch,
  onJump,
  onSlide,
  onToggleTransform,
  onSkillTrigger,
  onZoomStep,
  onSetZoom,
  onToggleFullscreen,
  onAtmosphereChange,
  onToggleArmor,
  onWeaponModeChange,
  onToggleMute,
  onResetPosition,
  onRespawn,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const isDivine = hud.isTransformed || hud.isTransforming;

  return (
    <div
      className="hud-safe-pad pointer-events-none fixed inset-0 z-10 flex flex-col justify-between"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Floating Combat Damage Numbers */}
      <DamagePopupsLayer popups={hud.damagePopups} />

      {/* Subtle Crimson Damage Vignette */}
      {(hud.hurtFlash > 0.02 || hud.isDead) && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-300"
          style={{
            opacity: hud.isDead ? 0.62 : hud.hurtFlash * 0.45,
            boxShadow: 'inset 0 0 110px 32px rgba(153, 27, 27, 0.92)',
          }}
        />
      )}

      {/* Map Transition Overlay when warping via Portal */}
      {portalTransitioning && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-stone-950/85 text-amber-100 backdrop-blur-sm">
          <Loader2 className="h-9 w-9 animate-spin text-sky-300" aria-hidden="true" />
          <p className="font-display text-sm font-bold tracking-wider sm:text-base">
            กำลังโหลดแผนที่จาก Firebase...
          </p>
        </div>
      )}

      {/* Immediate Landscape Fullscreen Entry Prompt */}
      {entryPromptOpen && !isFullscreen && !hud.isDead && (
        <EntryFullscreenModal
          isDivine={isDivine}
          onEnterLandscapeFullscreen={onEnterLandscapeFullscreen}
          onDismiss={onDismissEntryPrompt}
        />
      )}

      {/* Fallen Knight Respawn Overlay */}
      {hud.isDead && (
        <RespawnModal
          canRespawn={hud.canRespawn}
          isDivine={isDivine}
          onRespawn={onRespawn}
        />
      )}

      {/* Settings Backdrop & Centered Ornate Modal */}
      {settingsOpen && (
        <SettingsModal
          zoomMultiplier={hud.zoomMultiplier}
          atmosphere={atmosphere}
          armorEquipped={armorEquipped}
          muted={muted}
          isFullscreen={isFullscreen}
          settings={settings}
          onClose={closeSettings}
          onSettingsChange={onSettingsChange}
          onZoomStep={onZoomStep}
          onSetZoom={onSetZoom}
          onAtmosphereChange={onAtmosphereChange}
          onToggleArmor={onToggleArmor}
          onToggleMute={onToggleMute}
          onResetPosition={onResetPosition}
          onToggleFullscreen={onToggleFullscreen}
        />
      )}

      {/* TOP BAR */}
      <div className="relative z-30 flex w-full flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <div className="flex flex-col items-start gap-0.5">
          <PlayerStatusFrame
            playerLevel={hud.playerLevel}
            playerHp={hud.playerHp}
            playerMaxHp={hud.playerMaxHp}
            playerExp={hud.playerExp}
            playerExpToNext={hud.playerExpToNext}
            playerAtk={hud.playerAtk}
            playerDef={hud.playerDef}
            monstersSlain={hud.monstersSlain}
            manaHits={hud.manaHits}
            isDivine={isDivine}
          />
          <span className="px-2 text-[11px] font-bold tracking-wide text-amber-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {hud.currentMapName}
          </span>
        </div>

        <BossStatusFrame
          lockedTarget={hud.lockedTarget}
          levelUpFlash={hud.levelUpFlash}
          playerLevel={hud.playerLevel}
          playerAtk={hud.playerAtk}
          playerDef={hud.playerDef}
          playerMaxHp={hud.playerMaxHp}
        />

        {/* Top-Right: Ornate Brass Gear Settings Button */}
        <div
          className="pointer-events-auto relative order-2 shrink-0 landscape:order-3"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setSettingsOpen((prev) => !prev);
            }}
            aria-label="ตั้งค่าเกม"
            aria-expanded={settingsOpen}
            className="tactile-hud-btn relative flex h-11 w-11 items-center justify-center rounded-full p-1 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] landscape:h-10 landscape:w-10 landscape:sm:h-12 landscape:sm:w-12"
          >
            <img
              src="/ui/gear-btn.webp"
              alt=""
              draggable={false}
              className={`h-full w-full select-none object-contain transition-transform duration-300 ${
                settingsOpen ? 'rotate-90 brightness-125' : 'hover:brightness-110'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Nearby Warp Portal Tap Button */}
      {hud.nearbyPortal && !portalTransitioning && (
        <div
          className="pointer-events-auto relative z-30 mx-auto my-auto flex justify-center"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onUsePortal(hud.nearbyPortal!)}
            className="knight-btn inline-flex items-center gap-2 rounded-xl border border-sky-300/80 bg-stone-950/90 px-4 py-2 text-xs font-extrabold text-sky-100 shadow-[0_8px_24px_rgba(14,165,233,0.4)] hover:brightness-110 sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-sky-300" aria-hidden="true" />
            <span>เข้าประตูวาป: {hud.nearbyPortal.label}</span>
          </button>
        </div>
      )}

      {/* BOTTOM HUD */}
      <div className="relative z-20 flex w-full items-end justify-between gap-2">
        <VirtualJoystick isDivine={isDivine} onJoystickMove={onJoystickMove} />

        <CombatControls
          weaponMode={hud.weaponMode}
          isTransformed={hud.isTransformed}
          isDivine={isDivine}
          isSliding={hud.isSliding}
          isAirborne={hud.isAirborne}
          isPlunging={hud.isPlunging}
          armorEquipped={armorEquipped}
          comboStep={hud.comboStep}
          hasLockedTarget={hud.hasLockedTarget}
          autoAttackActive={hud.autoAttackActive}
          skillKit={hud.skillKit}
          skillCooldowns={hud.skillCooldowns}
          skillMaxCooldowns={hud.skillMaxCooldowns}
          onToggleTransform={onToggleTransform}
          onWeaponModeChange={onWeaponModeChange}
          onSkillTrigger={onSkillTrigger}
          onSlide={onSlide}
          onJump={onJump}
          onPunch={onPunch}
        />
      </div>
    </div>
  );
});

export default GameHUD;
