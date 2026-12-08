import React, { useState } from 'react';
import {
  CloudCheck,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  Swords,
  UploadCloud,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { MapLoadSource } from '../firebase/mapService';
import type { PlayerSaveData, WorldMapData } from '../game/mapData';

interface HomeScreenProps {
  mapData: WorldMapData | null;
  mapSource: MapLoadSource | null;
  preloadPct: number;
  preloadLabel: string;
  isReady: boolean;
  user: User | null;
  isAdminUser: boolean;
  authBusy: boolean;
  syncBusy: boolean;
  syncFeedback: string | null;
  playerSave: PlayerSaveData | null;
  onStartGame: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onPublishMap: () => void;
}

const HERO_BG_URL = '/src/assets/images/aetherknight_hero_bg_1796748597484.jpg';
const LOGO_URL = '/src/assets/images/aetherknight_logo_1796748595418.jpg';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  mapData,
  mapSource,
  preloadPct,
  preloadLabel,
  isReady,
  user,
  isAdminUser,
  authBusy,
  syncBusy,
  syncFeedback,
  playerSave,
  onStartGame,
  onSignIn,
  onSignOut,
  onPublishMap,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const clampedPct = Math.max(0, Math.min(100, Math.round(preloadPct)));
  const sourceLabel =
    mapSource === 'firebase'
      ? 'ซิงค์แผนที่จาก Firebase Cloud'
      : mapSource === 'cache'
        ? 'แคชแผนที่พร้อมใช้งาน'
        : 'แผนที่มาตรฐานในเครื่อง';

  return (
    <section
      aria-label="หน้าแรกเกม Aetherknight"
      className="fixed inset-0 z-40 flex h-[100dvh] w-screen flex-col justify-between overflow-hidden bg-[#090b10] text-amber-50 hud-safe-pad"
    >
      {/* Full-Bleed Fantasy Hero Artwork Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,_#1e3a5f_0%,_#090b10_68%)]">
        {!heroImgFailed && (
          <img
            src={HERO_BG_URL}
            alt="Aetherknight Fantasy Realm Backdrop"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="h-full w-full object-cover object-center opacity-60 scale-[1.02]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#090b10]/55 to-[#07090e]/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.12)_0%,transparent_58%)]" />
      </div>

      {/* Top Navigation & Account / Map Sync Controls */}
      <header className="relative z-10 flex w-full items-center justify-between gap-3 px-2 pt-1 sm:px-6 sm:pt-3">
        <div className="flex items-center gap-2 text-xs text-amber-200/85 sm:text-sm">
          <CloudCheck className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
          <span className="truncate font-medium">
            {mapData ? `${mapData.name} · ${sourceLabel}` : sourceLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdminUser && (
            <button
              type="button"
              onClick={onPublishMap}
              disabled={syncBusy || !mapData}
              className="knight-btn inline-flex items-center gap-1.5 rounded-xl border border-sky-300/60 bg-sky-950/85 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:border-sky-200 disabled:opacity-50 whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
            >
              {syncBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              )}
              <span>ซิงค์ 4 แมพขึ้น Firebase</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1.5 text-xs text-amber-100/90 sm:flex">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span className="max-w-[160px] truncate font-medium">
                  {user.displayName || user.email}
                </span>
                {playerSave && (
                  <span className="text-amber-300/90 tabular-nums">· Lv.{playerSave.level}</span>
                )}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="knight-btn inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 bg-stone-950/85 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:border-amber-200 whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="knight-btn inline-flex items-center gap-1.5 rounded-xl border border-amber-300/55 bg-stone-950/85 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:border-amber-200 disabled:opacity-50 whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
            >
              {authBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              )}
              <span>เข้าสู่ระบบ Google</span>
            </button>
          )}
        </div>
      </header>

      {/* Center Stage: Crest Logo, Game Title & Primary CTA */}
      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center justify-center px-4 text-center">
        {/* Game Crest Logo */}
        <div className="relative mb-2.5 sm:mb-4">
          <div className="absolute -inset-2 rounded-3xl bg-gradient-to-b from-amber-400/25 via-sky-400/15 to-transparent blur-md pointer-events-none" />
          <div className="relative h-24 w-24 overflow-hidden rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-stone-900 to-stone-950 shadow-[0_14px_38px_rgba(0,0,0,0.85)] sm:h-32 sm:w-32 md:h-36 md:w-36">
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
                <Swords className="h-12 w-12 text-amber-300" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>

        {/* Title Lockup */}
        <p className="font-display text-[clamp(10px,1.5vw,13px)] font-bold uppercase tracking-[0.3em] text-sky-300/95">
          REALM OF KNIGHTS &amp; GODS
        </p>
        <h1 className="font-display mt-1 bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-[clamp(28px,5.2vw,56px)] font-black tracking-wider text-transparent drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]">
          AETHERKNIGHT
        </h1>
        <p className="mt-1 max-w-lg text-xs text-amber-100/80 sm:text-sm">
          ผจญภัยในทุ่งวิญญาณศักดิ์สิทธิ์และปราสาทลอยฟ้า 3D โหลดแผนที่ล่วงหน้าเพื่อความลื่นไหลสูงสุด
        </p>

        {/* Preload Progress Bar */}
        <div className="mt-4 w-full max-w-md sm:mt-5">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-amber-100/90">
            <span className="truncate font-medium">{preloadLabel}</span>
            <span className="font-display shrink-0 font-bold text-amber-300 tabular-nums">
              {clampedPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={clampedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="ความคืบหน้าการโหลดข้อมูลแผนที่และโลก 3 มิติ"
            className="h-2.5 w-full overflow-hidden rounded-full border border-amber-400/40 bg-stone-950/90 p-0.5"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-300 to-amber-500 transition-[width] duration-200 ease-out"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>

        {/* Start Game Primary CTA Button */}
        <div className="mt-4 flex flex-col items-center gap-2 sm:mt-6">
          <button
            type="button"
            onClick={onStartGame}
            disabled={!isReady}
            className="knight-btn inline-flex min-w-[210px] items-center justify-center gap-3 rounded-2xl border-2 border-amber-200/85 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 px-8 py-3 text-base font-extrabold tracking-wide text-stone-950 shadow-[0_10px_28px_rgba(245,158,11,0.42)] hover:brightness-105 disabled:cursor-wait disabled:opacity-65 whitespace-nowrap sm:min-w-[240px] sm:px-10 sm:py-3.5 sm:text-lg"
          >
            {!isReady ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-stone-900" aria-hidden="true" />
                <span>กำลังโหลดแผนที่...</span>
              </>
            ) : (
              <>
                <Swords className="h-5 w-5 text-stone-950" aria-hidden="true" />
                <span>เริ่มเกม</span>
              </>
            )}
          </button>

          {syncFeedback && (
            <p className="text-xs font-medium text-sky-200" role="status">
              {syncFeedback}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Clean Map Info Summary (Unboxed Plain Text) */}
      <footer className="relative z-10 flex w-full items-center justify-center gap-4 pb-1 text-[11px] text-amber-200/65 sm:gap-6 sm:pb-2 sm:text-xs">
        <span>แผนที่: {mapData?.name ?? 'หมู่บ้านสเตมิน่า'}</span>
        <span>4 ดินแดน</span>
        <span>12 มอนสเตอร์</span>
        <span>Lv.สูงสุด 50</span>
      </footer>
    </section>
  );
};
