import React, { useState } from 'react';
import {
  CloudCheck,
  Loader2,
  ShieldCheck,
  Swords,
  Pencil,
  Check,
} from 'lucide-react';
import type { MapLoadSource } from '../firebase/mapService';
import {
  getFallbackWorldMap,
  MAP_BIOME_LABELS,
  MAP_SCENE_IMAGES,
  type PlayerSaveData,
  type WorldMapData,
} from '../game/mapData';
import { getXpRequiredForLevel } from '../game/progression';

interface HomeScreenProps {
  mapData: WorldMapData | null;
  mapSource: MapLoadSource | null;
  preloadPct: number;
  preloadLabel: string;
  isReady: boolean;
  playerSave: PlayerSaveData;
  onUpdateKnightName: (name: string) => void;
  onStartGame: () => void;
}

const HERO_BG_URL = '/src/assets/images/aetherknight_hero_bg_1796748597484.jpg';
const LOGO_URL = '/src/assets/images/aetherknight_logo_1796748595418.jpg';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  mapData,
  mapSource,
  preloadPct,
  preloadLabel,
  isReady,
  playerSave,
  onUpdateKnightName,
  onStartGame,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(playerSave.displayName);

  const clampedPct = Math.max(0, Math.min(100, Math.round(preloadPct)));
  const activeMap = mapData ?? getFallbackWorldMap(playerSave.lastMapId ?? 'village_stamina_v1');
  const sceneBackdropUrl =
    MAP_SCENE_IMAGES[activeMap.mapId] || MAP_SCENE_IMAGES[activeMap.biome] || HERO_BG_URL;

  const sourceLabel =
    mapSource === 'firebase'
      ? 'แผนที่เชื่อมต่อพร้อมใช้งาน'
      : mapSource === 'cache'
        ? 'แคชแผนที่พร้อมใช้งาน'
        : 'แผนที่มาตรฐานในเครื่อง';

  const savedLastMapName = getFallbackWorldMap(playerSave.lastMapId).name;
  const expToNext = getXpRequiredForLevel(playerSave.level);
  const expPct = Math.min(100, Math.round((playerSave.exp / Math.max(1, expToNext)) * 100));

  const commitName = () => {
    const clean = draftName.trim().slice(0, 48);
    if (clean) {
      onUpdateKnightName(clean);
    } else {
      setDraftName(playerSave.displayName);
    }
    setEditingName(false);
  };

  return (
    <section
      aria-label="หน้าแรกเกม Aetherknight"
      className="fixed inset-0 z-40 flex h-[100dvh] w-screen flex-col justify-between overflow-y-auto overflow-x-hidden bg-[#07090e] text-amber-50"
    >
      {/* Full-Bleed Scene Backdrop of Active Map */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,_#1e3a5f_0%,_#07090e_72%)]">
        {!heroImgFailed && (
          <img
            src={sceneBackdropUrl}
            alt={`ฉากแผนที่ ${activeMap.name}`}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="h-full w-full object-cover object-center opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070b] via-[#080a10]/60 to-[#05070b]/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.1)_0%,transparent_60%)]" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 flex w-full flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:pt-4">
        <div className="flex min-w-0 items-center gap-2 text-xs text-amber-100/85 sm:text-sm">
          <CloudCheck className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
          <span className="truncate font-medium">
            {activeMap.name} · {sourceLabel}
          </span>
        </div>
      </header>

      {/* Center Stage: Game Crest Logo + Knight Stats + Direct Start Game CTA */}
      <div className="relative z-10 mx-auto my-auto flex w-full max-w-xl flex-col items-center px-4 py-2 text-center landscape:max-w-4xl landscape:flex-row landscape:items-center landscape:justify-center landscape:gap-6">
        <div className="flex shrink-0 flex-col items-center">
          {/* Game Crest Logo */}
          <div className="relative mb-2 sm:mb-3">
            <div className="pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-b from-amber-400/25 via-sky-400/15 to-transparent blur-md" />
            <div className="relative h-20 w-20 overflow-hidden rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-stone-900 to-stone-950 shadow-[0_14px_38px_rgba(0,0,0,0.85)] sm:h-24 sm:w-24">
              {!logoImgFailed ? (
                <img
                  src={LOGO_URL}
                  alt="Aetherknight Game Crest Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-amber-900/60 to-stone-950">
                  <Swords className="h-10 w-10 text-amber-300" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>

          {/* Title Lockup */}
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-sky-300/95">
            REALM OF KNIGHTS &amp; GODS
          </p>
          <h1 className="font-display mt-0.5 bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-[clamp(24px,4vw,42px)] font-black tracking-wider text-transparent drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]">
            AETHERKNIGHT
          </h1>
        </div>

        {/* Knight Profile & Saved Progress + Start Game CTA */}
        <div className="mt-3 flex w-full max-w-md flex-col items-center">
          <div className="knight-panel w-full rounded-2xl p-4 text-left sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  {editingName ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitName();
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        maxLength={48}
                        autoFocus
                        className="w-full rounded-lg border border-amber-300/60 bg-black/65 px-2 py-1 text-sm font-bold text-amber-100 focus:border-amber-200 focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="บันทึกชื่ออัศวิน"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-300/60 bg-emerald-900/70 text-emerald-200 hover:brightness-110"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-amber-100 sm:text-base">
                        {playerSave.displayName}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftName(playerSave.displayName);
                          setEditingName(true);
                        }}
                        aria-label="แก้ไขชื่ออัศวิน"
                        className="shrink-0 rounded p-1 text-amber-300/75 hover:bg-white/10 hover:text-amber-200"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <p className="truncate text-xs text-amber-200/70">
                    ดินแดน: {savedLastMapName} · บันทึกอัตโนมัติพร้อมเล่นทันที
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="font-display text-lg font-black text-amber-300 tabular-nums">
                  Lv.{playerSave.level}
                </span>
              </div>
            </div>

            {/* EXP Bar */}
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] text-amber-100/75 tabular-nums">
                <span>ค่าประสบการณ์ (EXP)</span>
                <span>
                  {playerSave.exp} / {expToNext} ({expPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-[width] duration-300"
                  style={{ width: `${expPct}%` }}
                />
              </div>
            </div>

            {/* Live Player Statistics Grid */}
            <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-amber-300/15 pt-3 text-center">
              <div>
                <div className="text-[11px] text-amber-200/65">มอนสเตอร์ที่โค่น</div>
                <div className="font-display mt-0.5 text-sm font-bold text-amber-100 tabular-nums sm:text-base">
                  {playerSave.monstersSlain}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-200/65">บอสที่โค่น</div>
                <div className="font-display mt-0.5 text-sm font-bold text-rose-300 tabular-nums sm:text-base">
                  {playerSave.bossesSlain}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-200/65">ดาเมจสูงสุด</div>
                <div className="font-display mt-0.5 text-sm font-bold text-sky-300 tabular-nums sm:text-base">
                  {playerSave.highestDamage}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartGame}
            disabled={!isReady}
            className="knight-btn mt-4 inline-flex min-w-[230px] items-center justify-center gap-3 rounded-2xl border-2 border-amber-200/85 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 px-8 py-3 text-base font-extrabold tracking-wide text-stone-950 shadow-[0_10px_28px_rgba(245,158,11,0.42)] hover:brightness-105 disabled:cursor-wait disabled:opacity-65 whitespace-nowrap sm:min-w-[260px] sm:px-10 sm:py-3.5 sm:text-lg"
          >
            {!isReady ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-stone-900" aria-hidden="true" />
                <span>กำลังโหลดแผนที่...</span>
              </>
            ) : (
              <>
                <Swords className="h-5 w-5 text-stone-950" aria-hidden="true" />
                <span>เข้าสู่เกม</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bottom Steady Map Loading Line + File-Fetching Info */}
      <footer className="relative z-10 w-full px-4 pt-2 pb-3 sm:px-8 sm:pb-4">
        <div className="mx-auto max-w-5xl">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-amber-100/85 sm:text-xs">
            <span className="truncate font-medium">
              {activeMap.name} · {MAP_BIOME_LABELS[activeMap.biome]} — {preloadLabel}
            </span>
            <span className="font-display shrink-0 font-bold text-amber-300 tabular-nums">
              {clampedPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={clampedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="ความคืบหน้าการดึงไฟล์แผนที่และทรัพยากร"
            className="h-1.5 w-full overflow-hidden rounded-full bg-white/15"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-300 to-amber-500 transition-[width] duration-300 ease-out"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>
      </footer>
    </section>
  );
};
