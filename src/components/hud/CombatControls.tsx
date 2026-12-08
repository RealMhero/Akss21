import React, { useState } from 'react';
import { Sparkles, Swords } from 'lucide-react';
import type { WeaponMode } from '../../game/character';
import type { SkillKitId, SkillSlot } from '../../game/skills';
import { BowIcon } from './OrnateModalFrame';

const SKILL_SLOT_LEFT_PCT: Record<SkillSlot, string> = {
  1: '7.51%',
  2: '30.92%',
  3: '54.19%',
  4: '77.60%',
};

const SKILL_SLOTS: readonly SkillSlot[] = [1, 2, 3, 4];

interface CombatControlsProps {
  weaponMode: WeaponMode;
  isTransformed: boolean;
  isDivine: boolean;
  isSliding: boolean;
  isAirborne: boolean;
  isPlunging: boolean;
  armorEquipped: boolean;
  comboStep: number;
  hasLockedTarget?: boolean;
  autoAttackActive?: boolean;
  skillKit: SkillKitId;
  skillCooldowns: [number, number, number, number];
  skillMaxCooldowns: [number, number, number, number];
  onToggleTransform: () => void;
  onWeaponModeChange: (mode: WeaponMode) => void;
  onSkillTrigger: (slot: SkillSlot) => void;
  onSlide: () => void;
  onJump: () => void;
  onPunch: () => void;
}

export const CombatControls: React.FC<CombatControlsProps> = React.memo(({
  weaponMode,
  isTransformed,
  isDivine,
  isSliding,
  isAirborne,
  isPlunging,
  armorEquipped,
  comboStep,
  hasLockedTarget = false,
  autoAttackActive = false,
  skillKit,
  skillCooldowns,
  skillMaxCooldowns,
  onToggleTransform,
  onWeaponModeChange,
  onSkillTrigger,
  onSlide,
  onJump,
  onPunch,
}) => {
  const [attackPressed, setAttackPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [slidePressed, setSlidePressed] = useState(false);
  const [transformPressed, setTransformPressed] = useState(false);
  const [pressedSkill, setPressedSkill] = useState<SkillSlot | null>(null);

  const isBow = weaponMode === 'bow';

  return (
    <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1 landscape:gap-1.5">
      {/* Row 1: Parchment Scroll Tabs (แปลงร่าง R | ดาบโล่/ดาบคู่ | ธนู/ธนูเทพ) */}
      <div className="flex items-center gap-1 landscape:gap-1.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setTransformPressed(true);
            onToggleTransform();
          }}
          onPointerUp={() => setTransformPressed(false)}
          onPointerLeave={() => setTransformPressed(false)}
          onPointerCancel={() => setTransformPressed(false)}
          aria-pressed={isTransformed}
          aria-label="แปลงร่าง"
          className={`tactile-hud-btn relative flex h-7 items-center justify-center whitespace-nowrap px-3 text-[10.5px] font-extrabold text-stone-950 drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)] landscape:h-8 landscape:px-3.5 landscape:sm:h-9 landscape:sm:text-xs ${
            isDivine
              ? 'brightness-110 drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]'
              : 'hover:brightness-105'
          }`}
          style={{ transform: transformPressed ? 'scale(0.92)' : 'scale(1)' }}
        >
          <img
            src="/ui/scroll-tab.webp"
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
          />
          <span className="relative z-10 flex items-center gap-1">
            <Sparkles className={`h-3 w-3 ${isDivine ? 'text-sky-700' : 'text-amber-800'}`} aria-hidden="true" />
            <span>{isTransformed ? 'คืนร่าง' : 'แปลงร่าง'}</span>
            <span className="font-display rounded bg-stone-900/15 px-1 text-[9px] font-bold">R</span>
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onWeaponModeChange('sword');
          }}
          aria-pressed={!isBow}
          aria-label="ดาบ"
          className={`tactile-hud-btn relative flex h-7 items-center justify-center whitespace-nowrap px-2.5 text-[10.5px] font-extrabold drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)] landscape:h-8 landscape:px-3 landscape:sm:h-9 landscape:sm:text-xs ${
            !isBow
              ? 'text-stone-950 brightness-110 drop-shadow-[0_0_8px_rgba(251,191,36,0.7)]'
              : 'text-stone-800/80 opacity-80 brightness-90 hover:opacity-100'
          }`}
        >
          <img
            src="/ui/scroll-tab.webp"
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
          />
          <span className="relative z-10 flex items-center gap-1">
            <Swords className="h-3 w-3 text-amber-900" aria-hidden="true" />
            <span>{isDivine ? 'ดาบคู่' : 'ดาบโล่'}</span>
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onWeaponModeChange('bow');
          }}
          aria-pressed={isBow}
          aria-label="ธนู"
          className={`tactile-hud-btn relative flex h-7 items-center justify-center whitespace-nowrap px-2.5 text-[10.5px] font-extrabold drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)] landscape:h-8 landscape:px-3 landscape:sm:h-9 landscape:sm:text-xs ${
            isBow
              ? 'text-stone-950 brightness-110 drop-shadow-[0_0_8px_rgba(45,212,191,0.75)]'
              : 'text-stone-800/80 opacity-80 brightness-90 hover:opacity-100'
          }`}
        >
          <img
            src="/ui/scroll-tab.webp"
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
          />
          <span className="relative z-10 flex items-center gap-1">
            <BowIcon className="h-3 w-3 text-teal-900" />
            <span>{isDivine ? 'ธนูเทพ' : 'ธนู'}</span>
          </span>
        </button>
      </div>

      {/* Row 2: 4-Slot Ornate Gothic Skill Rack */}
      <div
        className={`relative aspect-[692/204] select-none portrait:w-[208px] portrait:min-[400px]:w-[228px] landscape:w-[clamp(195px,26.5vw,316px)] ${
          isDivine
            ? 'drop-shadow-[0_0_12px_rgba(56,189,248,0.5)]'
            : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]'
        }`}
      >
        <img
          src="/ui/skills-rack.webp"
          alt=""
          draggable={false}
          className="pointer-events-none block h-full w-full select-none object-contain"
        />

        {SKILL_SLOTS.map((slot) => {
          const cd = skillCooldowns[slot - 1] ?? 0;
          const maxCd = Math.max(0.1, skillMaxCooldowns[slot - 1] ?? 1);
          const onCd = cd > 0.05;
          const cdRatio = Math.min(1, Math.max(0, cd / maxCd));
          const isPressed = pressedSkill === slot;

          return (
            <button
              key={slot}
              type="button"
              disabled={!hasLockedTarget}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!hasLockedTarget) return;
                setPressedSkill(slot);
                onSkillTrigger(slot);
              }}
              onPointerUp={() => setPressedSkill(null)}
              onPointerLeave={() => setPressedSkill(null)}
              onPointerCancel={() => setPressedSkill(null)}
              aria-label={`Skill ${slot}${hasLockedTarget ? '' : ' (คลิกเป้าหมายก่อน)'}`}
              className={`tactile-hud-btn absolute top-[22%] h-[59%] w-[15%] rounded-[2px] focus-visible:outline-2 focus-visible:outline-amber-300 ${
                !hasLockedTarget ? 'cursor-not-allowed opacity-50' : ''
              }`}
              style={{
                left: SKILL_SLOT_LEFT_PCT[slot],
                transform: isPressed && hasLockedTarget ? 'scale(0.88)' : 'scale(1)',
              }}
            >
              <span aria-hidden="true" className="absolute -inset-1.5" />

              <span className="pointer-events-none relative block h-full w-full overflow-hidden rounded-[2px]">
                <img
                  src={`/ui/skills/${skillKit}_${slot}.webp`}
                  alt=""
                  draggable={false}
                  className={`block h-full w-full select-none object-cover transition-[filter] duration-150 ${
                    !hasLockedTarget
                      ? 'brightness-45 grayscale'
                      : onCd
                        ? 'brightness-40 saturate-50'
                        : 'brightness-105'
                  }`}
                />
                {onCd && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 origin-bottom bg-black/65"
                      style={{ transform: `scaleY(${cdRatio})` }}
                    />
                    <span className="font-display absolute inset-0 z-10 flex items-center justify-center text-[clamp(10px,1.35vw,14px)] font-extrabold tabular-nums text-sky-100 drop-shadow-[0_1px_3px_rgba(0,0,0,1)]">
                      {cd.toFixed(1)}
                    </span>
                  </>
                )}
              </span>

              <span
                aria-hidden="true"
                className={`font-display pointer-events-none absolute -bottom-1 -right-1 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full border text-[8px] font-bold leading-none landscape:sm:h-4 landscape:sm:w-4 landscape:sm:text-[9px] ${
                  isDivine
                    ? 'border-sky-200 bg-sky-950 text-sky-200'
                    : 'border-amber-300 bg-stone-950 text-amber-200'
                }`}
              >
                {slot}
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 3: Slide Boot | Jump Winged Boot | Crossed-Swords Shield Attack */}
      <div className="flex items-end gap-1.5 landscape:gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setSlidePressed(true);
            onSlide();
          }}
          onPointerUp={() => setSlidePressed(false)}
          onPointerLeave={() => setSlidePressed(false)}
          onPointerCancel={() => setSlidePressed(false)}
          aria-label="สไลด์"
          className={`tactile-hud-btn relative aspect-[167/169] w-12 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] landscape:w-[clamp(44px,5.6vw,64px)] ${
            isSliding ? 'brightness-125 drop-shadow-[0_0_12px_rgba(52,211,153,0.7)]' : ''
          }`}
          style={{ transform: slidePressed ? 'scale(0.89)' : 'scale(1)' }}
        >
          <img
            src="/ui/btn-slide.webp"
            alt=""
            draggable={false}
            className="pointer-events-none block h-full w-full select-none object-contain"
          />
          <span
            aria-hidden="true"
            className="font-display pointer-events-none absolute -bottom-0.5 right-0 rounded-full border border-amber-300/80 bg-stone-950/95 px-1 text-[8px] font-extrabold text-amber-200"
          >
            C
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setJumpPressed(true);
            onJump();
          }}
          onPointerUp={() => setJumpPressed(false)}
          onPointerLeave={() => setJumpPressed(false)}
          onPointerCancel={() => setJumpPressed(false)}
          aria-label="กระโดด"
          className={`tactile-hud-btn relative aspect-square w-12 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] landscape:w-[clamp(44px,5.6vw,64px)] ${
            isAirborne || isPlunging
              ? 'brightness-125 drop-shadow-[0_0_12px_rgba(103,232,249,0.75)]'
              : ''
          }`}
          style={{ transform: jumpPressed ? 'scale(0.89)' : 'scale(1)' }}
        >
          <img
            src="/ui/btn-jump.webp"
            alt=""
            draggable={false}
            className="pointer-events-none block h-full w-full select-none object-contain"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-amber-300/75 bg-stone-950/95 px-1 text-[7.5px] font-bold text-amber-100"
          >
            กระโดด
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setAttackPressed(true);
            onPunch();
          }}
          onPointerUp={() => setAttackPressed(false)}
          onPointerLeave={() => setAttackPressed(false)}
          onPointerCancel={() => setAttackPressed(false)}
          aria-label={isBow ? 'ยิง' : armorEquipped || isDivine ? 'ฟัน' : 'ต่อย'}
          className={`tactile-hud-btn relative aspect-[257/245] w-[68px] shrink-0 drop-shadow-[0_8px_16px_rgba(0,0,0,0.88)] landscape:w-[clamp(62px,8.2vw,96px)] ${
            autoAttackActive
              ? 'brightness-110 drop-shadow-[0_0_16px_rgba(251,191,36,0.9)]'
              : isDivine
                ? 'drop-shadow-[0_0_16px_rgba(56,189,248,0.8)]'
                : isPlunging
                  ? 'drop-shadow-[0_0_14px_rgba(103,232,249,0.8)]'
                  : ''
          }`}
          style={{ transform: attackPressed ? 'scale(0.90)' : 'scale(1)' }}
        >
          <img
            src="/ui/btn-attack.webp"
            alt=""
            draggable={false}
            className="pointer-events-none block h-full w-full select-none object-contain"
          />

          {autoAttackActive && (
            <span
              aria-hidden="true"
              className="font-display pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-amber-300/90 bg-stone-950/95 px-1.5 py-[1px] text-[7.5px] font-extrabold tracking-wider text-amber-200 shadow"
            >
              AUTO
            </span>
          )}

          {isBow && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 flex h-[48%] w-[48%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-teal-300/75 bg-radial from-teal-950 via-stone-950 to-stone-950 shadow-inner"
            >
              <BowIcon className="h-[62%] w-[62%] text-teal-200 drop-shadow-[0_0_6px_rgba(45,212,191,0.75)]" />
            </span>
          )}

          {!isBow && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[8%] left-1/2 flex -translate-x-1/2 items-center gap-1"
            >
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 w-1.5 rotate-45 transition-colors duration-150 ${
                    comboStep === step
                      ? isDivine
                        ? 'bg-sky-300 shadow-[0_0_6px_rgba(125,211,252,0.95)]'
                        : 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.95)]'
                      : 'bg-amber-200/25'
                  }`}
                />
              ))}
            </span>
          )}
        </button>
      </div>
    </div>
  );
});
