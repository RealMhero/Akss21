import React, { useState } from 'react';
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
  hpPotions?: number;
  divineElixirs?: number;
  playerHp?: number;
  playerMaxHp?: number;
  skillKit: SkillKitId;
  skillCooldowns: [number, number, number, number];
  skillMaxCooldowns: [number, number, number, number];
  onToggleTransform: () => void;
  onWeaponModeChange: (mode: WeaponMode) => void;
  onSkillTrigger: (slot: SkillSlot) => void;
  onUseQuickPotion?: () => void;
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
  hpPotions = 0,
  divineElixirs = 0,
  playerHp = 100,
  playerMaxHp = 100,
  skillKit,
  skillCooldowns,
  skillMaxCooldowns,
  onToggleTransform,
  onWeaponModeChange,
  onSkillTrigger,
  onUseQuickPotion,
  onSlide,
  onJump,
  onPunch,
}) => {
  const [attackPressed, setAttackPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [slidePressed, setSlidePressed] = useState(false);
  const [transformPressed, setTransformPressed] = useState(false);
  const [potionPressed, setPotionPressed] = useState(false);
  const [pressedSkill, setPressedSkill] = useState<SkillSlot | null>(null);

  const isBow = weaponMode === 'bow';
  const totalPotions = hpPotions + divineElixirs;
  const canDrinkPotion = totalPotions > 0 && playerHp < playerMaxHp;

  return (
    <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-1 landscape:gap-1">
      {/* Row 0: Winged Angel Transform Emblem (แปลงร่างเทวปีก) aligned far right as in 3415.png */}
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
        aria-label={isTransformed ? 'คืนร่างปกติ (R)' : 'แปลงร่างเทวปีก (R)'}
        title={isTransformed ? 'คืนร่างปกติ (R)' : 'แปลงร่างเทวปีก (R)'}
        className={`tactile-hud-btn relative aspect-[106/101] w-14 shrink-0 landscape:w-[clamp(52px,6.4vw,84px)] ${
          isDivine
            ? 'brightness-115 drop-shadow-[0_0_16px_rgba(56,189,248,0.85)]'
            : 'hover:brightness-110 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]'
        }`}
        style={{ transform: transformPressed ? 'scale(0.91)' : 'scale(1)' }}
      >
        <img
          src="/ui/btn-transform.webp"
          alt=""
          draggable={false}
          className="pointer-events-none block h-full w-full select-none object-contain"
        />
      </button>

      {/* Row 1: Ornate Circular Weapon Medallions (ธนู | ดาบโล่ -> ดาบคู่ overlays ดาบโล่ when transformed) */}
      <div className="flex items-center gap-2 pr-0.5 landscape:gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onWeaponModeChange('bow');
          }}
          aria-pressed={isBow}
          aria-label={isDivine ? 'สลับใช้ธนูเทพ' : 'สลับใช้ธนู'}
          title={isDivine ? 'ธนูเทพ' : 'ธนู'}
          className={`tactile-hud-btn relative aspect-[72/87] w-10 shrink-0 landscape:w-[clamp(38px,4.5vw,56px)] ${
            isBow
              ? 'scale-105 brightness-115 drop-shadow-[0_0_12px_rgba(251,191,36,0.85)]'
              : 'opacity-85 brightness-90 hover:opacity-100 drop-shadow-[0_5px_10px_rgba(0,0,0,0.85)]'
          }`}
        >
          <img
            src="/ui/weapon-bow.webp"
            alt=""
            draggable={false}
            className="pointer-events-none block h-full w-full select-none object-contain"
          />
        </button>

        {/* Sword Slot: shows ดาบโล่ normally, and ดาบคู่ directly displays over ดาบโล่ when transformed */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onWeaponModeChange('sword');
          }}
          aria-pressed={!isBow}
          aria-label={isDivine ? 'สลับใช้ดาบคู่' : 'สลับใช้ดาบโล่'}
          title={isDivine ? 'ดาบคู่' : 'ดาบโล่'}
          className={`tactile-hud-btn relative aspect-[72/85] w-10 shrink-0 landscape:w-[clamp(38px,4.5vw,56px)] ${
            !isBow
              ? isDivine
                ? 'scale-105 brightness-115 drop-shadow-[0_0_14px_rgba(56,189,248,0.9)]'
                : 'scale-105 brightness-115 drop-shadow-[0_0_12px_rgba(251,191,36,0.85)]'
              : 'opacity-85 brightness-90 hover:opacity-100 drop-shadow-[0_5px_10px_rgba(0,0,0,0.85)]'
          }`}
        >
          <img
            src="/ui/weapon-shield.webp"
            alt=""
            draggable={false}
            className={`pointer-events-none block h-full w-full select-none object-contain transition-opacity duration-200 ${
              isDivine ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <img
            src="/ui/weapon-dual.webp"
            alt=""
            draggable={false}
            className={`pointer-events-none absolute inset-0 block h-full w-full select-none object-contain transition-all duration-200 ${
              isDivine ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
            }`}
          />
        </button>
      </div>

      {/* Row 2: Circular Red Potion Medallion + 4-Slot Ornate Skill Rack (matching 3415.png) */}
      <div className="flex items-center gap-1.5">
        {onUseQuickPotion && (
          <button
            type="button"
            disabled={!canDrinkPotion}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!canDrinkPotion) return;
              setPotionPressed(true);
              onUseQuickPotion();
            }}
            onPointerUp={() => setPotionPressed(false)}
            onPointerLeave={() => setPotionPressed(false)}
            onPointerCancel={() => setPotionPressed(false)}
            aria-label={`ใช้ยาฟื้นพลัง (คงเหลือ ${totalPotions})`}
            title={`ยาฟื้นพลัง (${totalPotions})`}
            className={`tactile-hud-btn relative aspect-square w-11 shrink-0 rounded-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] landscape:w-[clamp(42px,5.2vw,62px)] ${
              canDrinkPotion
                ? 'hover:brightness-110'
                : 'cursor-not-allowed opacity-55 grayscale-[35%]'
            }`}
            style={{ transform: potionPressed ? 'scale(0.89)' : 'scale(1)' }}
          >
            <img
              src="/ui/btn-potion.webp"
              alt=""
              draggable={false}
              className="pointer-events-none block h-full w-full select-none object-contain"
            />
            <span className="font-display pointer-events-none absolute -bottom-0.5 right-0 rounded-full border border-amber-300/85 bg-stone-950/95 px-1 text-[8.5px] font-extrabold leading-tight tabular-nums text-amber-100">
              {totalPotions}
            </span>
          </button>
        )}

        <div
          className={`relative aspect-[692/204] select-none portrait:w-[196px] portrait:min-[400px]:w-[216px] landscape:w-[clamp(185px,24.5vw,296px)] ${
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
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Slide Boot | Jump Winged Boot | Crossed-Swords Shield Attack (clean matching 3415.png) */}
      <div className="flex items-end gap-1.5 landscape:gap-2.5">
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
          aria-label="สไลด์ (C)"
          title="สไลด์ (C)"
          className={`tactile-hud-btn relative aspect-[167/169] w-11 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] landscape:w-[clamp(42px,5.2vw,62px)] ${
            isSliding ? 'brightness-125 drop-shadow-[0_0_12px_rgba(52,211,153,0.75)]' : ''
          }`}
          style={{ transform: slidePressed ? 'scale(0.89)' : 'scale(1)' }}
        >
          <img
            src="/ui/btn-slide.webp"
            alt=""
            draggable={false}
            className="pointer-events-none block h-full w-full select-none object-contain"
          />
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
          aria-label="กระโดด (Space)"
          title="กระโดด (Space)"
          className={`tactile-hud-btn relative aspect-square w-11 shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] landscape:w-[clamp(42px,5.2vw,62px)] ${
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
          className={`tactile-hud-btn relative aspect-[257/245] w-[62px] shrink-0 drop-shadow-[0_8px_16px_rgba(0,0,0,0.88)] landscape:w-[clamp(58px,7.5vw,90px)] ${
            isSliding
              ? 'brightness-125 drop-shadow-[0_0_16px_rgba(52,211,153,0.9)]'
              : autoAttackActive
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

          {isSliding ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-emerald-300/90 bg-stone-950/95 px-1.5 py-[1px] text-[7.5px] font-extrabold text-emerald-200 shadow"
            >
              {isBow ? 'หันยิง!' : 'หมุนฟัน!'}
            </span>
          ) : autoAttackActive ? (
            <span
              aria-hidden="true"
              className="font-display pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-amber-300/90 bg-stone-950/95 px-1.5 py-[1px] text-[7.5px] font-extrabold tracking-wider text-amber-200 shadow"
            >
              AUTO
            </span>
          ) : null}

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
