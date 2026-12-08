export type QualityLevel = 'low' | 'medium' | 'high';
export type TargetFps = 'max' | 30 | 45 | 60 | 90 | 120 | 144;

export const FPS_OPTIONS: readonly TargetFps[] = ['max', 60, 90, 120, 144, 30] as const;

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );
  const touchTablet =
    navigator.maxTouchPoints > 1 && Math.min(window.screen.width, window.screen.height) <= 1024;
  return uaMobile || touchTablet;
}

export interface GameSettings {
  quality: QualityLevel;
  targetFps: TargetFps;
  hdrEnabled: boolean;
  freezeScenery: boolean;
}

export function getDefaultGameSettings(): GameSettings {
  const mobile = isMobileDevice();
  return {
    quality: mobile ? 'medium' : 'high',
    targetFps: 'max',
    hdrEnabled: !mobile,
    freezeScenery: false,
  };
}

export const DEFAULT_GAME_SETTINGS: GameSettings = getDefaultGameSettings();

const STORAGE_KEY = 'aetherknight_settings_v2';

export function loadGameSettings(): GameSettings {
  const defaults = getDefaultGameSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const quality: QualityLevel =
      parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
        ? parsed.quality
        : defaults.quality;
    const targetFps: TargetFps = FPS_OPTIONS.includes(parsed.targetFps as TargetFps) || parsed.targetFps === 45
      ? (parsed.targetFps as TargetFps)
      : defaults.targetFps;
    return {
      quality,
      targetFps,
      hdrEnabled: typeof parsed.hdrEnabled === 'boolean' ? parsed.hdrEnabled : defaults.hdrEnabled,
      freezeScenery:
        typeof parsed.freezeScenery === 'boolean' ? parsed.freezeScenery : defaults.freezeScenery,
    };
  } catch {
    return defaults;
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}
