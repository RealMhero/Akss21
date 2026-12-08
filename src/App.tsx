import { type ComponentType, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { GameHUDProps } from './components/GameHUD';
import { HomeScreen } from './components/HomeScreen';
import { auth, signInWithGoogle, signOutAccount } from './firebase/client';
import {
  loadPlayerSave,
  loadWorldMapForPortal,
  type MapLoadSource,
  publishAllWorldMapsToFirebase,
  savePlayerProgress,
} from './firebase/mapService';
import type {
  AtmosphereMode,
  CameraPreset,
  FantasyGameEngine,
  HudSnapshot,
} from './game/GameEngine';
import type { WeaponMode } from './game/character';
import {
  ADMIN_EMAIL,
  type PlayerSaveData,
  type PortalDef,
  VILLAGE_MAP_ID,
  type WorldMapData,
} from './game/mapData';
import { preloadAllGameResources } from './game/preloader';
import {
  type GameSettings,
  loadGameSettings,
  saveGameSettings,
} from './game/settings';
import type { SkillSlot } from './game/skills';

const INITIAL_HUD: HudSnapshot = {
  locomotion: 'idle',
  speedMps: 0,
  manaHits: 0,
  monstersSlain: 0,
  playerHp: 100,
  playerMaxHp: 100,
  playerLevel: 1,
  playerExp: 0,
  playerExpToNext: 100,
  playerAtk: 25,
  playerDef: 11,
  levelUpFlash: false,
  zoomMultiplier: 1.0,
  boss: {
    alive: false,
    name: 'เขตปลอดภัย',
    level: 0,
    hp: 0,
    maxHp: 1,
    nextSpawnSec: 0,
    distanceM: 0,
  },
  lockedTarget: {
    active: false,
    name: '',
    level: 0,
    hp: 0,
    maxHp: 1,
    distanceM: 0,
    isBoss: false,
    kind: 'lv3_leopard',
  },
  hasLockedTarget: false,
  autoAttackActive: false,
  damagePopups: [],
  hurtFlash: 0,
  comboStep: 0,
  weaponMode: 'sword',
  isAirborne: false,
  isSliding: false,
  isPlunging: false,
  isTransformed: false,
  isTransforming: false,
  isDead: false,
  canRespawn: false,
  coords: { x: 0, z: 14 },
  skillKit: 'normal_sword',
  skillCooldowns: [0, 0, 0, 0],
  skillMaxCooldowns: [3.5, 5.0, 6.5, 9.0],
  activeSkillActive: false,
  currentMapId: VILLAGE_MAP_ID,
  currentMapName: 'หมู่บ้านสเตมิน่า',
  nearbyPortal: null,
};

export default function App() {
  const rootRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FantasyGameEngine | null>(null);
  const autoSeededRef = useRef(false);
  const latestSaveRef = useRef<PlayerSaveData | null>(null);
  const lastSavedKeyRef = useRef('');
  const lastSaveTimeRef = useRef(0);

  const [screen, setScreen] = useState<'home' | 'playing'>('home');
  const [LoadedGameHUD, setLoadedGameHUD] = useState<ComponentType<GameHUDProps> | null>(null);
  const [mapData, setMapData] = useState<WorldMapData | null>(null);
  const [mapSource, setMapSource] = useState<MapLoadSource | null>(null);
  const [preloadPct, setPreloadPct] = useState(4);
  const [preloadLabel, setPreloadLabel] = useState('กำลังเริ่มต้นระบบเตรียมแผนที่...');
  const [preloadReady, setPreloadReady] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [playerSave, setPlayerSave] = useState<PlayerSaveData | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('standard');
  const [atmosphere, setAtmosphere] = useState<AtmosphereMode>('day');
  const [armorEquipped, setArmorEquipped] = useState(true);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [entryPromptOpen, setEntryPromptOpen] = useState(false);
  const [portalTransitioning, setPortalTransitioning] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  const isAdminUser = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  // Auth listener: load player progress and allow admin map seeding once authenticated
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        try {
          const save = await loadPlayerSave(nextUser.uid);
          latestSaveRef.current = save;
          setPlayerSave(save);
          if (save && engineRef.current) {
            engineRef.current.applyPlayerSave(save);
          }
        } catch {
          // Handled cleanly if network unavailable
        }
      } else {
        latestSaveRef.current = null;
        setPlayerSave(null);
      }
    });
    return () => unsub();
  }, []);

  // Automatically publish all 4 maps to Firebase once when verified admin signs in and doc wasn't on server
  useEffect(() => {
    if (!isAdminUser || !mapData || mapSource === 'firebase' || autoSeededRef.current) {
      return;
    }
    autoSeededRef.current = true;
    setSyncBusy(true);
    publishAllWorldMapsToFirebase()
      .then(() => {
        setMapSource('firebase');
        setSyncFeedback('ซิงค์แผนที่ทั้ง 4 แมพขึ้น Firebase สำเร็จแล้ว');
      })
      .catch(() => {
        // Admin can retry manually via the sync button
      })
      .finally(() => {
        setSyncBusy(false);
      });
  }, [isAdminUser, mapData, mapSource]);

  const handlePortalWarp = useCallback(async (portal: PortalDef) => {
    const engine = engineRef.current;
    if (!engine) return;
    setPortalTransitioning(true);
    try {
      const res = await loadWorldMapForPortal(portal.targetMapId);
      setMapData(res.mapData);
      setMapSource(res.source);
      const yieldFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await engine.transitionToMap(
        res.mapData,
        { x: portal.spawnX, z: portal.spawnZ, yaw: portal.spawnYaw },
        yieldFrame,
      );
    } catch {
      engine.setPortalTransitionBusy(false);
    } finally {
      setPortalTransitioning(false);
    }
  }, []);

  // Unified preload pipeline: Firebase map + split chunks + media decode + frame-yielded 3D warmup
  useEffect(() => {
    let cancelled = false;
    const mount = canvasMountRef.current;
    if (!mount) return;

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    const runPreload = async () => {
      const result = await preloadAllGameResources({
        mountEl: mount,
        settings: loadGameSettings(),
        getLatestSave: () => latestSaveRef.current,
        onHudUpdate: (snap) => {
          if (!cancelled) {
            setHud(snap);
          }
        },
        onMapLoaded: (loadedMap, source) => {
          if (!cancelled) {
            setMapData(loadedMap);
            setMapSource(source);
          }
        },
        onProgress: (pct, label) => {
          if (!cancelled) {
            setPreloadPct(pct);
            setPreloadLabel(label);
          }
        },
        isCancelled: () => cancelled,
      });

      if (!result || cancelled) {
        result?.engine.dispose();
        return;
      }

      result.engine.setOnPortalEnter((portal) => {
        void handlePortalWarp(portal);
      });
      engineRef.current = result.engine;
      setLoadedGameHUD(() => result.GameHUDComponent);
      setPreloadReady(true);
    };

    void runPreload();

    return () => {
      cancelled = true;
      document.removeEventListener('fullscreenchange', onFsChange);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [handlePortalWarp]);

  // Quota-safe player progression save (every >=20s on meaningful progression changes)
  useEffect(() => {
    if (screen !== 'playing' || !user?.emailVerified || !engineRef.current) return;
    const key = `${hud.playerLevel}:${hud.monstersSlain}:${hud.manaHits}`;
    if (key === lastSavedKeyRef.current) return;
    const now = Date.now();
    if (now - lastSaveTimeRef.current < 20000) return;

    lastSavedKeyRef.current = key;
    lastSaveTimeRef.current = now;
    const snap = engineRef.current.getPlayerSaveSnapshot(user.uid);
    void savePlayerProgress(snap).catch(() => {});
  }, [screen, user, hud.playerLevel, hud.monstersSlain, hud.manaHits]);

  const enterLandscapeFullscreen = useCallback(async () => {
    setEntryPromptOpen(false);
    const target = rootRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial inside sandboxed iframe
    }
    try {
      const orient = window.screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      await orient?.lock?.('landscape');
    } catch {
      // Orientation lock unsupported on iOS Safari / desktop browsers
    }
  }, []);

  const handleStartGame = useCallback(() => {
    if (!preloadReady || !engineRef.current || !LoadedGameHUD) return;
    setScreen('playing');
    setEntryPromptOpen(false);
    engineRef.current.startGameplay();
    void enterLandscapeFullscreen();
  }, [preloadReady, LoadedGameHUD, enterLandscapeFullscreen]);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setSyncFeedback(null);
    try {
      await signInWithGoogle();
    } catch {
      setSyncFeedback('ยกเลิกการเข้าสู่ระบบหรือป๊อปอัปถูกบล็อก');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    setSyncFeedback(null);
    try {
      await signOutAccount();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handlePublishMap = useCallback(async () => {
    setSyncBusy(true);
    setSyncFeedback(null);
    try {
      await publishAllWorldMapsToFirebase();
      setMapSource('firebase');
      setSyncFeedback('อัปเดตข้อมูลแผนที่ทั้ง 4 แมพขึ้น Firebase เรียบร้อยแล้ว');
    } catch (err) {
      setSyncFeedback(
        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดแผนที่ได้ในขณะนี้',
      );
    } finally {
      setSyncBusy(false);
    }
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleJoystickMove = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystickInput(x, y);
  }, []);

  const handlePunch = useCallback(() => {
    engineRef.current?.triggerAttack();
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleSlide = useCallback(() => {
    engineRef.current?.triggerSlide();
  }, []);

  const handleToggleTransform = useCallback(() => {
    engineRef.current?.triggerTransform();
  }, []);

  const handleSkillTrigger = useCallback((slot: SkillSlot) => {
    engineRef.current?.triggerSkill(slot);
  }, []);

  const handleCameraPresetChange = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    engineRef.current?.adjustZoomMultiplier(delta);
  }, []);

  const handleSetZoom = useCallback((mult: number) => {
    engineRef.current?.setZoomMultiplier(mult);
  }, []);

  const dismissEntryPrompt = useCallback(() => {
    setEntryPromptOpen(false);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const target = rootRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen?.();
        const orient = window.screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        await orient?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside sandboxed iframe
    }
  }, []);

  const handleAtmosphereChange = useCallback((mode: AtmosphereMode) => {
    setAtmosphere(mode);
    engineRef.current?.setAtmosphere(mode);
  }, []);

  const handleToggleArmor = useCallback(() => {
    setArmorEquipped((prev) => {
      const next = !prev;
      engineRef.current?.setArmorEquipped(next);
      return next;
    });
  }, []);

  const handleWeaponModeChange = useCallback((mode: WeaponMode) => {
    engineRef.current?.setWeaponMode(mode);
    setHud((prev) => ({
      ...prev,
      weaponMode: mode,
      skillKit: `${prev.isTransformed ? 'seraph_' : 'normal_'}${mode}` as HudSnapshot['skillKit'],
    }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (engineRef.current) {
        engineRef.current.sound.muted = next;
      }
      return next;
    });
  }, []);

  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnPlayer();
  }, []);

  const handleResetPosition = useCallback(() => {
    setCameraPreset('standard');
    engineRef.current?.resetCharacterPosition();
  }, []);

  return (
    <main ref={rootRef} className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-[#090b10]">
      <div
        ref={canvasMountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="3D Arena"
      />
      {screen === 'home' && (
        <HomeScreen
          mapData={mapData}
          mapSource={mapSource}
          preloadPct={preloadPct}
          preloadLabel={preloadLabel}
          isReady={preloadReady}
          user={user}
          isAdminUser={isAdminUser}
          authBusy={authBusy}
          syncBusy={syncBusy}
          syncFeedback={syncFeedback}
          playerSave={playerSave}
          onStartGame={handleStartGame}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onPublishMap={handlePublishMap}
        />
      )}
      {screen === 'playing' && LoadedGameHUD && (
        <LoadedGameHUD
          hud={hud}
          cameraPreset={cameraPreset}
          atmosphere={atmosphere}
          armorEquipped={armorEquipped}
          muted={muted}
          isFullscreen={isFullscreen}
          entryPromptOpen={entryPromptOpen}
          portalTransitioning={portalTransitioning}
          settings={settings}
          onSettingsChange={handleSettingsChange}
          onEnterLandscapeFullscreen={enterLandscapeFullscreen}
          onDismissEntryPrompt={dismissEntryPrompt}
          onUsePortal={handlePortalWarp}
          onJoystickMove={handleJoystickMove}
          onPunch={handlePunch}
          onJump={handleJump}
          onSlide={handleSlide}
          onToggleTransform={handleToggleTransform}
          onSkillTrigger={handleSkillTrigger}
          onRespawn={handleRespawn}
          onCameraPresetChange={handleCameraPresetChange}
          onZoomStep={handleZoomStep}
          onSetZoom={handleSetZoom}
          onToggleFullscreen={handleToggleFullscreen}
          onAtmosphereChange={handleAtmosphereChange}
          onToggleArmor={handleToggleArmor}
          onWeaponModeChange={handleWeaponModeChange}
          onToggleMute={handleToggleMute}
          onResetPosition={handleResetPosition}
        />
      )}
    </main>
  );
}
