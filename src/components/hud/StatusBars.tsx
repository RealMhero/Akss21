import React, { useEffect, useState } from 'react';
import { Maximize2, RotateCcw } from 'lucide-react';
import type { HudSnapshot } from '../../game/GameEngine';
import { MONSTER_TIER_STATS } from '../../game/progression';
import { KnightCrestIcon, OrnateModalFrame } from './OrnateModalFrame';

export const DamagePopupsLayer: React.FC<{ popups: HudSnapshot['damagePopups'] }> = React.memo(
  ({ popups }) => (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {popups.map((p) => (
        <span
          key={p.id}
          className={`dmg-popup font-display absolute font-extrabold tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
            p.isPlayerHurt
              ? 'text-sm text-rose-400 sm:text-base'
              : p.isCrit
                ? 'text-base text-amber-300 sm:text-xl'
                : 'text-xs text-amber-50 sm:text-sm'
          }`}
          style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
        >
          {p.isCrit && !p.isPlayerHurt ? `CRIT -${p.amount}!` : `-${p.amount}`}
        </span>
      ))}
    </div>
  ),
);

interface PlayerStatusFrameProps {
  playerLevel: number;
  playerHp: number;
  playerMaxHp: number;
  playerExp: number;
  playerExpToNext: number;
  playerAtk: number;
  playerDef: number;
  monstersSlain: number;
  manaHits: number;
  isDivine: boolean;
}

export const PlayerStatusFrame: React.FC<PlayerStatusFrameProps> = React.memo(({
  playerLevel,
  playerHp,
  playerMaxHp,
  playerExp,
  playerExpToNext,
  playerAtk,
  playerDef,
  monstersSlain,
  manaHits,
  isDivine,
}) => {
  const hpPct = Math.max(0, Math.min(100, (playerHp / Math.max(1, playerMaxHp)) * 100));
  const expPct = Math.max(0, Math.min(100, (playerExp / Math.max(1, playerExpToNext)) * 100));
  const isCriticalHp = hpPct <= 28;
  const [trailHpPct, setTrailHpPct] = useState(hpPct);

  useEffect(() => {
    const t = window.setTimeout(() => setTrailHpPct(hpPct), 240);
    return () => window.clearTimeout(t);
  }, [hpPct]);

  return (
    <div
      className={`pointer-events-auto relative order-1 shrink-0 select-none ${
        isDivine ? 'drop-shadow-[0_0_12px_rgba(56,189,248,0.45)]' : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)]'
      } portrait:w-[min(45vw,166px)] landscape:w-[clamp(138px,17vw,216px)]`}
    >
      <div className="relative aspect-[726/387] w-full">
        <img
          src="/ui/player-frame.webp"
          alt=""
          draggable={false}
          className="pointer-events-none block h-full w-full select-none object-contain"
        />

        {/* Level Crest Badge */}
        <div className="pointer-events-none absolute left-[4.1%] top-[65.5%] flex h-[19%] w-[12.2%] items-center justify-center">
          <span className="font-display text-[clamp(6.5px,0.82vw,9.5px)] font-extrabold leading-none text-amber-50 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            Lv.{playerLevel}
          </span>
        </div>

        {/* Royal Banner Title */}
        <div className="pointer-events-none absolute left-[53.2%] top-[12%] flex h-[20%] w-[28.5%] items-center justify-center">
          <span
            className={`font-display text-[clamp(7px,0.88vw,10.5px)] font-extrabold tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
              isDivine ? 'text-sky-200' : 'text-amber-100'
            }`}
          >
            {isDivine ? 'SERAPH' : 'KNIGHT'}
          </span>
        </div>

        {/* HP Bar Track */}
        <div className="pointer-events-none absolute left-[49.6%] top-[46.1%] h-[6.3%] w-[41.3%] overflow-hidden rounded-[2px]">
          <div
            className="absolute inset-y-0 left-0 w-full origin-left bg-amber-300/80 transition-transform duration-500 ease-out"
            style={{ transform: `scaleX(${trailHpPct / 100})` }}
          />
          <div
            className="relative h-full w-full origin-left transition-transform duration-150 ease-out"
            style={{
              transform: `scaleX(${hpPct / 100})`,
              background: isCriticalHp
                ? 'linear-gradient(180deg, #fb7185 0%, #dc2626 55%, #7f1d1d 100%)'
                : isDivine
                  ? 'linear-gradient(180deg, #7dd3fc 0%, #0284c7 55%, #0c4a6e 100%)'
                  : 'linear-gradient(180deg, #ef4444 0%, #b91c1c 58%, #6b1111 100%)',
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[clamp(6px,0.72vw,8.5px)] font-extrabold leading-none text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
            {playerHp}/{playerMaxHp}
          </span>
        </div>

        {/* EXP Bar Track */}
        <div className="pointer-events-none absolute left-[49.6%] top-[59.0%] h-[6.3%] w-[41.3%] overflow-hidden rounded-[2px]">
          <div
            className="relative h-full w-full origin-left transition-transform duration-200 ease-out"
            style={{
              transform: `scaleX(${expPct / 100})`,
              background: 'linear-gradient(180deg, #60a5fa 0%, #2563eb 55%, #1e3a8a 100%)',
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[clamp(5.5px,0.68vw,8px)] font-bold leading-none text-sky-50 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
            {playerExp}/{playerExpToNext}
          </span>
        </div>

        {/* 4 Mini Stat Slots */}
        <div
          title="พลังโจมตี (ATK)"
          className="pointer-events-none absolute left-[46.4%] top-[72.8%] flex h-[11.4%] w-[6.9%] items-center justify-center"
        >
          <span className="text-[clamp(6px,0.7vw,8.5px)] font-extrabold leading-none text-amber-100 tabular-nums">
            {playerAtk}
          </span>
        </div>
        <div
          title="พลังป้องกัน (DEF)"
          className="pointer-events-none absolute left-[59.9%] top-[72.8%] flex h-[11.4%] w-[6.8%] items-center justify-center"
        >
          <span className="text-[clamp(6px,0.7vw,8.5px)] font-extrabold leading-none text-sky-100 tabular-nums">
            {playerDef}
          </span>
        </div>
        <div
          title="สังหารมอนสเตอร์"
          className="pointer-events-none absolute left-[73.1%] top-[72.8%] flex h-[11.4%] w-[6.9%] items-center justify-center"
        >
          <span className="text-[clamp(6px,0.7vw,8.5px)] font-extrabold leading-none text-rose-200 tabular-nums">
            {monstersSlain}
          </span>
        </div>
        <div
          title="คริสตัลมานา"
          className="pointer-events-none absolute left-[86.6%] top-[72.8%] flex h-[11.4%] w-[6.9%] items-center justify-center"
        >
          <span className="text-[clamp(6px,0.7vw,8.5px)] font-extrabold leading-none text-cyan-200 tabular-nums">
            {manaHits}
          </span>
        </div>
      </div>
    </div>
  );
});

interface BossStatusFrameProps {
  lockedTarget: HudSnapshot['lockedTarget'];
  levelUpFlash: boolean;
  playerLevel: number;
  playerAtk: number;
  playerDef: number;
  playerMaxHp: number;
}

export const BossStatusFrame: React.FC<BossStatusFrameProps> = React.memo(({
  lockedTarget,
  levelUpFlash,
  playerLevel,
  playerAtk,
  playerDef,
  playerMaxHp,
}) => {
  const showTarget = lockedTarget.active && lockedTarget.hp > 0;
  const targetHpPct = showTarget
    ? Math.max(0, Math.min(100, (lockedTarget.hp / Math.max(1, lockedTarget.maxHp)) * 100))
    : 0;

  if (!showTarget && !levelUpFlash) {
    return (
      <div className="hidden landscape:order-2 landscape:block landscape:flex-1" />
    );
  }

  const tierStats = MONSTER_TIER_STATS[lockedTarget.kind];
  const barGradient = lockedTarget.isBoss
    ? 'linear-gradient(180deg, #fbbf24 0%, #dc2626 48%, #7f1d1d 100%)'
    : lockedTarget.level >= 36
      ? 'linear-gradient(180deg, #c084fc 0%, #7e22ce 52%, #3b0764 100%)'
      : lockedTarget.level >= 18
        ? 'linear-gradient(180deg, #fb7185 0%, #be123c 52%, #4c0519 100%)'
        : 'linear-gradient(180deg, #f87171 0%, #dc2626 48%, #7f1d1d 100%)';

  const labelPrefix = lockedTarget.isBoss ? `BOSS ${lockedTarget.name}` : lockedTarget.name;

  return (
    <div className="flex flex-col items-center gap-1 portrait:order-3 portrait:basis-full landscape:order-2 landscape:flex-1 landscape:items-end landscape:pr-3">
      {showTarget && (
        <div
          className={`pointer-events-auto relative flex items-center gap-1.5 select-none ${
            lockedTarget.isBoss
              ? 'drop-shadow-[0_0_14px_rgba(245,158,11,0.5)]'
              : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.78)]'
          }`}
        >
          {tierStats?.portraitUrl && (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-amber-300/85 bg-stone-950 shadow-md landscape:h-12 landscape:w-12">
              <img
                src={tierStats.portraitUrl}
                alt={lockedTarget.name}
                referrerPolicy="no-referrer"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="relative portrait:w-[min(56vw,216px)] landscape:w-[clamp(176px,22vw,296px)]">
            <div className="relative aspect-[670/197] w-full">
              <img
                src="/ui/boss-frame.webp"
                alt=""
                draggable={false}
                className="pointer-events-none block h-full w-full select-none object-contain"
              />

              {/* Target HP Fill */}
              <div className="pointer-events-none absolute left-[25.5%] top-[24.8%] h-[35%] w-[64.5%] overflow-hidden rounded-r-md">
                <div
                  className="h-full w-full origin-left transition-transform duration-150 ease-out"
                  style={{
                    transform: `scaleX(${targetHpPct / 100})`,
                    background: barGradient,
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[clamp(8px,1vw,11px)] font-extrabold leading-none text-amber-50 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                  {`${lockedTarget.hp}/${lockedTarget.maxHp}`}
                </span>
              </div>

              {/* Target Parchment Scroll Label */}
              <div className="pointer-events-none absolute left-[25.5%] top-[64%] flex h-[23%] w-[44.5%] items-center justify-center px-1">
                <span className="font-display truncate text-[clamp(7.5px,0.95vw,11px)] font-extrabold tracking-tight text-stone-900 tabular-nums">
                  {`${labelPrefix} Lv.${lockedTarget.level} · ${lockedTarget.distanceM.toFixed(1)}m`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {levelUpFlash && (
        <OrnateModalFrame
          title={`LEVEL UP · Lv.${playerLevel}`}
          className="pointer-events-none w-[min(78vw,300px)]"
          bodyClassName="py-1 text-center"
        >
          <span className="font-display text-[11px] font-bold tracking-wide text-amber-200 tabular-nums">
            ATK {playerAtk} · DEF {playerDef} · HP {playerMaxHp}
          </span>
        </OrnateModalFrame>
      )}
    </div>
  );
});

export const EntryFullscreenModal: React.FC<{
  isDivine: boolean;
  onEnterLandscapeFullscreen: () => void;
  onDismiss: () => void;
}> = React.memo(({ isDivine, onEnterLandscapeFullscreen, onDismiss }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="entry-heading"
    className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
    onPointerDown={(e) => e.stopPropagation()}
  >
    <OrnateModalFrame
      title="AETHERKNIGHT"
      headingId="entry-heading"
      onClose={onDismiss}
      className="w-[min(92vw,440px)]"
      bodyClassName="text-center"
    >
      <div className="mx-auto mb-1.5 flex h-10 w-10 items-center justify-center">
        <KnightCrestIcon className="h-10 w-8 drop-shadow" divine={isDivine} />
      </div>
      <p className="text-xs font-semibold text-amber-100/90 sm:text-sm">
        แตะเพื่อเข้าสู่โหมดเต็มจอแนวนอนและเริ่มการผจญภัย
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onEnterLandscapeFullscreen}
          className="knight-btn inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-amber-200/85 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 px-5 py-2 text-xs font-extrabold text-stone-950 shadow-lg sm:text-sm"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
          <span>เข้าเล่นเต็มจอแนวนอน</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="knight-btn inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-lg border border-amber-500/40 bg-black/45 px-4 py-2 text-xs font-semibold text-amber-200 hover:border-amber-300"
        >
          เล่นต่อเลย
        </button>
      </div>
    </OrnateModalFrame>
  </div>
));

export const RespawnModal: React.FC<{
  canRespawn: boolean;
  isDivine: boolean;
  onRespawn: () => void;
}> = React.memo(({ canRespawn, isDivine, onRespawn }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="respawn-heading"
    className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-3"
    onPointerDown={(e) => e.stopPropagation()}
  >
    <div
      className={`transition-all duration-300 ${
        canRespawn ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      }`}
    >
      <OrnateModalFrame
        title="FALLEN · สิ้นพลัง"
        headingId="respawn-heading"
        className="w-[min(92vw,420px)]"
        bodyClassName="text-center"
      >
        <div className="mx-auto mb-1.5 flex h-10 w-10 items-center justify-center">
          <KnightCrestIcon className="h-10 w-8 drop-shadow" divine={isDivine} />
        </div>
        <p className="text-xs font-semibold text-amber-100/90 sm:text-sm">
          อัศวินล้มลงในสมรภูมิ — พร้อมฟื้นคืนพลังอีกครั้ง
        </p>
        <button
          type="button"
          onClick={onRespawn}
          className="knight-btn mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-amber-200/80 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 px-6 py-2 text-sm font-extrabold text-stone-950 shadow-lg"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>เกิดใหม่</span>
        </button>
      </OrnateModalFrame>
    </div>
  </div>
));
