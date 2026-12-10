import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD, type PortalTransitionState } from './components/GameHUD';
import { HomeScreen } from './components/HomeScreen';
import {
  LOCAL_PLAYER_ID,
  loadOrCreateLocalPlayerSave,
  loadWorldMapForPortal,
  type MapLoadSource,
  preloadUiAndMediaAssets,
  preloadWorldMap,
  saveLocalPlayerProgress,
  subscribeToWorldMap,
} from './firebase/mapService';
import type { WeaponMode } from './game/character';
import { type BagItemId, DEFAULT_INVENTORY } from './game/inventory';
import {
  type AtmosphereMode,
  type CameraPreset,
  FantasyGameEngine,
  type HudSnapshot,
} from './game/GameEngine';
import {
  ACTIVE_MAP_ID,
  getFallbackWorldMap,
  type PlayerSaveData,
  type PortalDef,
  VILLAGE_MAP_ID,
  type WorldMapData,
} from './game/mapData';
import {
  type GameSettings,
  loadGameSettings,
  saveGameSettings,
} from './game/settings';
import { RotateCw, Smartphone } from 'lucide-react';
import {
  type ArmorSetTier,
  DEFAULT_EQUIPPED_GEAR,
  type GearPieceSlot,
  type GearSlotTier,
} from './game/progression';
import type { SkillSlot } from './game/skills';

const INITIAL_HUD: HudSnapshot = {
  locomotion: 'idle',
  speedMps: 0,
  manaHits: 0,
  monstersSlain: 0,
  bossesSlain: 0,
  highestDamage: 0,
  playerHp: 100,
  playerMaxHp: 100,
  playerLevel: 1,
  playerExp: 0,
  playerExpToNext: 95,
  playerAtk: 10,
  playerDef: 4,
  levelUpFlash: false,
  zoomMultiplier: 1.0,
  boss: {
    alive: false,
    name: 'ไม่มีบอสในเขตปลอดภัย',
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
  armorEquipped: true,
  equippedSet: 'starter',
  equippedGear: { ...DEFAULT_EQUIPPED_GEAR },
  recentLootPopup: null,
  isAirborne: false,
  isSliding: false,
  isPlunging: false,
  isTransformed: false,
  isTransforming: false,
  isDead: false,
  canRespawn: false,
  coords: { x: 0, z: 12 },
  skillKit: 'normal_sword',
  skillCooldowns: [0, 0, 0, 0],
  skillMaxCooldowns: [2.5, 4.5, 6.0, 10.0],
  activeSkillActive: false,
  currentMapId: ACTIVE_MAP_ID,
  currentMapName: getFallbackWorldMap(ACTIVE_MAP_ID).name,
  nearbyPortal: null,
  inventory: { ...DEFAULT_INVENTORY },
};

const IDLE_PORTAL_TRANSITION: PortalTransitionState = {
  active: false,
  targetMapId: ACTIVE_MAP_ID,
  targetMapName: getFallbackWorldMap(ACTIVE_MAP_ID).name,
  targetBiome: getFallbackWorldMap(ACTIVE_MAP_ID).biome,
  progressPct: 0,
  statusLabel: '',
};

const yieldToBrowserFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FantasyGameEngine | null>(null);
  const mapWarpBusyRef = useRef(false);
  const appliedSaveRef = useRef(false);
  const lastSavedDigestRef = useRef('');
  const lastSaveWriteMsRef = useRef(0);
  const autoFsAttemptedRef = useRef(false);
  const lastSavedCountersRef = useRef<{
    level: number;
    bossesSlain: number;
    monstersSlain: number;
    gold: number;
    bossCores: number;
    manaShards: number;
    beastTrophies: number;
    totalPieces: number;
    equippedSet: ArmorSetTier;
    weaponMode: WeaponMode;
    armorEquipped: boolean;
    mapId: string;
    posX: number;
    posZ: number;
  }>({
    level: 1,
    bossesSlain: 0,
    monstersSlain: 0,
    gold: DEFAULT_INVENTORY.gold,
    bossCores: 0,
    manaShards: 0,
    beastTrophies: 0,
    totalPieces: 8,
    equippedSet: 'starter',
    weaponMode: 'sword',
    armorEquipped: true,
    mapId: ACTIVE_MAP_ID,
    posX: 0,
    posZ: 14,
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [screen, setScreen] = useState<'home' | 'playing'>('home');
  const [mapData, setMapData] = useState<WorldMapData | null>(null);
  const [mapSource, setMapSource] = useState<MapLoadSource | null>(null);
  const [preloadPct, setPreloadPct] = useState(8);
  const [preloadLabel, setPreloadLabel] = useState('กำลังเชื่อมต่อข้อมูลแผนที่จาก Firebase...');
  const [engineReady, setEngineReady] = useState(false);

  const [playerSave, setPlayerSave] = useState<PlayerSaveData>(() => loadOrCreateLocalPlayerSave());
  const playerSaveRef = useRef<PlayerSaveData>(playerSave);
  playerSaveRef.current = playerSave;

  const [portalTransition, setPortalTransition] = useState<PortalTransitionState>(
    IDLE_PORTAL_TRANSITION,
  );

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('standard');
  const [atmosphere, setAtmosphere] = useState<AtmosphereMode>('day');
  const armorEquippedRef = useRef(true);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [entryPromptOpen, setEntryPromptOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [portraitBlocked, setPortraitBlocked] = useState(false);

  useEffect(() => {
    armorEquippedRef.current = hud.armorEquipped;
  }, [hud.armorEquipped]);

  const flushPlayerProgress = useCallback((force = false): void => {
    const engine = engineRef.current;
    if (!engine || !appliedSaveRef.current) return;

    const snap = engine.getPlayerSaveSnapshot(
      LOCAL_PLAYER_ID,
      playerSaveRef.current.displayName,
    );
    const gearDigest = JSON.stringify(snap.equippedGear ?? {});
    const piecesDigest = JSON.stringify(snap.pieceCounts ?? {});
    const digest = `${snap.displayName}|${snap.level}|${snap.exp}|${snap.monstersSlain}|${snap.bossesSlain}|${snap.manaHits}|${snap.highestDamage}|${snap.gold}|${snap.hpPotions}|${snap.divineElixirs}|${snap.manaShards}|${snap.beastTrophies}|${snap.bossCores}|${snap.starterSets}|${snap.kings1Sets}|${snap.kings2Sets}|${snap.equippedSet}|${snap.armorEquipped}|${snap.weaponMode}|${gearDigest}|${piecesDigest}|${snap.lastMapId}|${snap.lastPosX}|${snap.lastPosZ}|${snap.lastYaw}|${snap.playerHp}`;
    if (!force && digest === lastSavedDigestRef.current) return;

    const now = Date.now();
    const prev = lastSavedCountersRef.current;
    const movedDist = Math.hypot(snap.lastPosX - prev.posX, snap.lastPosZ - prev.posZ);
    let totalPieces = 0;
    if (snap.pieceCounts) {
      for (const tier of ['starter', 'kings1', 'kings2'] as const) {
        const tierMap = snap.pieceCounts[tier];
        if (!tierMap) continue;
        for (const val of Object.values(tierMap)) {
          if (typeof val === 'number' && Number.isFinite(val)) totalPieces += val;
        }
      }
    }
    const majorMilestone =
      force ||
      snap.level > prev.level ||
      snap.bossesSlain > prev.bossesSlain ||
      snap.monstersSlain > prev.monstersSlain ||
      snap.gold !== prev.gold ||
      snap.bossCores !== prev.bossCores ||
      snap.manaShards !== prev.manaShards ||
      snap.beastTrophies !== prev.beastTrophies ||
      totalPieces !== prev.totalPieces ||
      snap.equippedSet !== prev.equippedSet ||
      snap.weaponMode !== prev.weaponMode ||
      snap.armorEquipped !== prev.armorEquipped ||
      snap.lastMapId !== prev.mapId ||
      snap.playerHp <= 0;

    if (!majorMilestone && now - lastSaveWriteMsRef.current < (movedDist >= 4 ? 2500 : 5000)) {
      return;
    }

    lastSavedDigestRef.current = digest;
    lastSaveWriteMsRef.current = now;
    lastSavedCountersRef.current = {
      level: snap.level,
      bossesSlain: snap.bossesSlain,
      monstersSlain: snap.monstersSlain,
      gold: snap.gold,
      bossCores: snap.bossCores,
      manaShards: snap.manaShards,
      beastTrophies: snap.beastTrophies,
      totalPieces,
      equippedSet: snap.equippedSet,
      weaponMode: snap.weaponMode,
      armorEquipped: snap.armorEquipped,
      mapId: snap.lastMapId,
      posX: snap.lastPosX,
      posZ: snap.lastPosZ,
    };

    const saved = saveLocalPlayerProgress(snap);
    setPlayerSave(saved);
  }, []);

  // Preload World Map & UI Media + Boot 3D Engine Asynchronously
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      try {
        const preloaded = await preloadWorldMap(ACTIVE_MAP_ID, (pct, label) => {
          if (!cancelled) {
            setPreloadPct(pct);
            setPreloadLabel(label);
          }
        });
        if (cancelled) return;
        setMapData(preloaded.mapData);
        setMapSource(preloaded.source);

        await preloadUiAndMediaAssets((pct, label) => {
          if (!cancelled) {
            setPreloadPct(pct);
            setPreloadLabel(label);
          }
        });
        if (cancelled) return;

        const host = canvasHostRef.current;
        if (!host) return;

        const engine = await FantasyGameEngine.createAsync(host, setHud, {
          mapData: preloaded.mapData,
          initialPaused: true,
          yieldFrame: yieldToBrowserFrame,
          onProgress: (pct, label) => {
            if (!cancelled) {
              setPreloadPct(pct);
              setPreloadLabel(label);
            }
          },
          isCancelled: () => cancelled,
        });

        if (cancelled) {
          engine.dispose();
          return;
        }

        engine.applySettings(settings);
        engineRef.current = engine;
        setPreloadPct(100);
        setPreloadLabel(`พร้อมเข้าสู่โลก ${preloaded.mapData.name}`);
        setEngineReady(true);
      } catch (err) {
        console.error('Engine bootstrap error:', err);
      }
    };

    void boot();

    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync engine settings when user updates preferences
  useEffect(() => {
    saveGameSettings(settings);
    engineRef.current?.applySettings(settings);
  }, [settings]);

  // Real-Time Subscription to Active World Map on Firebase
  const activeMapId = mapData?.mapId ?? ACTIVE_MAP_ID;
  useEffect(() => {
    const unsubMap = subscribeToWorldMap(activeMapId, (remoteMap, source) => {
      setMapData(remoteMap);
      setMapSource(source);
    });
    return () => unsubMap();
  }, [activeMapId]);

  // Hydrate loaded local playerSave into engine (exact map, coordinates, yaw, stats & HP) once ready
  useEffect(() => {
    const engine = engineRef.current;
    if (!engineReady || !engine || appliedSaveRef.current || mapWarpBusyRef.current) return;

    const currentSave = playerSaveRef.current;
    appliedSaveRef.current = true;

    const diedBeforeClose = currentSave.playerHp <= 0;
    const targetMapId = diedBeforeClose ? VILLAGE_MAP_ID : (currentSave.lastMapId || VILLAGE_MAP_ID);
    const currentEngineMap = engine.getCurrentMapId();

    let totalPieces = 0;
    if (currentSave.pieceCounts) {
      for (const tier of ['starter', 'kings1', 'kings2'] as const) {
        const tierMap = currentSave.pieceCounts[tier];
        if (!tierMap) continue;
        for (const val of Object.values(tierMap)) {
          if (typeof val === 'number' && Number.isFinite(val)) totalPieces += val;
        }
      }
    }
    lastSavedCountersRef.current = {
      level: currentSave.level,
      bossesSlain: currentSave.bossesSlain,
      monstersSlain: currentSave.monstersSlain,
      gold: currentSave.gold,
      bossCores: currentSave.bossCores,
      manaShards: currentSave.manaShards,
      beastTrophies: currentSave.beastTrophies,
      totalPieces,
      equippedSet: currentSave.equippedSet,
      weaponMode: currentSave.weaponMode,
      armorEquipped: currentSave.armorEquipped,
      mapId: targetMapId,
      posX: currentSave.lastPosX,
      posZ: currentSave.lastPosZ,
    };

    if (screen === 'home' && targetMapId !== currentEngineMap) {
      mapWarpBusyRef.current = true;
      void (async () => {
        try {
          const loaded = await loadWorldMapForPortal(targetMapId, (pct, label) => {
            setPreloadPct(pct);
            setPreloadLabel(label);
          });
          setMapData(loaded.mapData);
          setMapSource(loaded.source);
          const spawnTarget = diedBeforeClose
            ? loaded.mapData.playerSpawn
            : { x: currentSave.lastPosX, z: currentSave.lastPosZ, yaw: currentSave.lastYaw };
          await engine.transitionToMap(loaded.mapData, spawnTarget, yieldToBrowserFrame, (pct, label) => {
            setPreloadPct(pct);
            setPreloadLabel(label);
          });
          engine.applyPlayerSave(currentSave, !diedBeforeClose);
          if (diedBeforeClose) {
            engine.completeVillageRespawn();
            flushPlayerProgress(true);
          }
        } catch (err) {
          console.error('Failed to hydrate saved map:', err);
          appliedSaveRef.current = false;
        } finally {
          mapWarpBusyRef.current = false;
        }
      })();
    } else {
      engine.applyPlayerSave(currentSave, !diedBeforeClose);
      if (diedBeforeClose) {
        engine.respawnPlayer();
        flushPlayerProgress(true);
      }
    }
  }, [engineReady, screen, flushPlayerProgress]);

  // Autosave when gameplay stats, equipment, or position change + save on tab hide/leave
  useEffect(() => {
    if (screen !== 'playing') return;
    flushPlayerProgress(false);
  }, [
    screen,
    hud.playerLevel,
    hud.playerExp,
    hud.playerHp,
    hud.monstersSlain,
    hud.bossesSlain,
    hud.manaHits,
    hud.highestDamage,
    hud.currentMapId,
    hud.coords.x,
    hud.coords.z,
    hud.inventory.gold,
    hud.inventory.hpPotions,
    hud.inventory.divineElixirs,
    hud.inventory.manaShards,
    hud.inventory.beastTrophies,
    hud.inventory.bossCores,
    hud.inventory.starterSets,
    hud.inventory.kings1Sets,
    hud.inventory.kings2Sets,
    hud.inventory.pieceCounts,
    hud.equippedSet,
    hud.equippedGear,
    hud.armorEquipped,
    hud.weaponMode,
    flushPlayerProgress,
  ]);

  useEffect(() => {
    if (screen !== 'playing') return;
    const timer = window.setInterval(() => {
      flushPlayerProgress(false);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [screen, flushPlayerProgress]);

  useEffect(() => {
    const handleBeforeLeave = () => {
      flushPlayerProgress(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPlayerProgress(true);
      }
    };
    window.addEventListener('beforeunload', handleBeforeLeave);
    window.addEventListener('pagehide', handleBeforeLeave);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeLeave);
      window.removeEventListener('pagehide', handleBeforeLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushPlayerProgress]);

  // Handle Portal Warp with Map Scene Loading Overlay & Steady Bottom Progress Bar
  const handlePortalWarp = useCallback(
    async (portal: PortalDef) => {
      const engine = engineRef.current;
      if (!engine || mapWarpBusyRef.current) return;
      mapWarpBusyRef.current = true;

      const targetMeta = getFallbackWorldMap(portal.targetMapId);
      setPortalTransition({
        active: true,
        targetMapId: portal.targetMapId,
        targetMapName: portal.label || targetMeta.name,
        targetBiome: targetMeta.biome,
        progressPct: 8,
        statusLabel: `กำลังเตรียมเปิดประตูวาปสู่ "${portal.label || targetMeta.name}"...`,
      });

      try {
        const res = await loadWorldMapForPortal(portal.targetMapId, (pct, statusLabel) => {
          setPortalTransition((prev) => ({
            ...prev,
            progressPct: pct,
            statusLabel,
          }));
        });
        setMapData(res.mapData);
        setMapSource(res.source);

        await engine.transitionToMap(
          res.mapData,
          { x: portal.spawnX, z: portal.spawnZ, yaw: portal.spawnYaw },
          yieldToBrowserFrame,
          (pct, statusLabel) => {
            setPortalTransition((prev) => ({
              ...prev,
              targetMapId: res.mapData.mapId,
              targetMapName: res.mapData.name,
              targetBiome: res.mapData.biome,
              progressPct: pct,
              statusLabel,
            }));
          },
        );
        flushPlayerProgress(true);
      } catch (err) {
        console.error('Portal transition failed:', err);
        engine.setPortalTransitionBusy(false);
      } finally {
        setTimeout(() => {
          setPortalTransition(IDLE_PORTAL_TRANSITION);
          mapWarpBusyRef.current = false;
        }, 280);
      }
    },
    [flushPlayerProgress],
  );

  // On Death Respawn -> Always Return to Starter Safe Village (หมู่บ้านสเตมิน่า)
  const handleRespawn = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || mapWarpBusyRef.current) return;

    if (engine.getCurrentMapId() === VILLAGE_MAP_ID) {
      engine.respawnPlayer();
      flushPlayerProgress(true);
      return;
    }

    mapWarpBusyRef.current = true;
    const villageMeta = getFallbackWorldMap(VILLAGE_MAP_ID);
    setPortalTransition({
      active: true,
      targetMapId: VILLAGE_MAP_ID,
      targetMapName: villageMeta.name,
      targetBiome: villageMeta.biome,
      progressPct: 12,
      statusLabel: `กำลังนำอัศวินกลับไปฟื้นคืนพลังที่ "${villageMeta.name}"...`,
    });

    try {
      const res = await loadWorldMapForPortal(VILLAGE_MAP_ID, (pct, statusLabel) => {
        setPortalTransition((prev) => ({
          ...prev,
          progressPct: pct,
          statusLabel,
        }));
      });
      setMapData(res.mapData);
      setMapSource(res.source);

      await engine.transitionToMap(
        res.mapData,
        res.mapData.playerSpawn,
        yieldToBrowserFrame,
        (pct, statusLabel) => {
          setPortalTransition((prev) => ({
            ...prev,
            targetMapId: res.mapData.mapId,
            targetMapName: res.mapData.name,
            targetBiome: res.mapData.biome,
            progressPct: pct,
            statusLabel,
          }));
        },
      );
      engine.completeVillageRespawn();
      flushPlayerProgress(true);
    } catch (err) {
      console.error('Village respawn warp failed:', err);
      engine.respawnPlayer();
    } finally {
      setTimeout(() => {
        setPortalTransition(IDLE_PORTAL_TRANSITION);
        mapWarpBusyRef.current = false;
      }, 280);
    }
  }, [flushPlayerProgress]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setOnPortalEnter((portal) => {
      void handlePortalWarp(portal);
    });
    engine.setOnRequestRespawn(() => {
      void handleRespawn();
    });
  }, [handlePortalWarp, handleRespawn, engineReady]);

  // Fullscreen status sync
  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const requestLandscapeFullscreenAuto = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframe/browser policies
    }
    try {
      const orientation = window.screen?.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      } | undefined;
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock requires fullscreen + mobile browser support
    }
  }, []);

  const enterLandscapeFullscreen = useCallback(async () => {
    await requestLandscapeFullscreenAuto();
    setEntryPromptOpen(false);
  }, [requestLandscapeFullscreenAuto]);

  // Enforce landscape orientation ONLY during active gameplay; allow portrait on Home screen
  useEffect(() => {
    const checkOrientation = () => {
      if (screen !== 'playing') {
        setPortraitBlocked(false);
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const shouldRequireRotate = h > w && (isTouch || w < 760);
      setPortraitBlocked(shouldRequireRotate);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, [screen]);

  // Unlock orientation & exit fullscreen when returning to Home screen so portrait is natural
  useEffect(() => {
    if (screen !== 'home') return;
    try {
      const orientation = window.screen?.orientation as unknown as {
        unlock?: () => void;
      } | undefined;
      orientation?.unlock?.();
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore unsupported orientation unlock / fullscreen exit
    }
  }, [screen]);

  // Fallback first-pointer auto landscape fullscreen during gameplay only
  useEffect(() => {
    if (screen !== 'playing' || isFullscreen || autoFsAttemptedRef.current) return;
    const onFirstPointer = () => {
      autoFsAttemptedRef.current = true;
      void requestLandscapeFullscreenAuto();
    };
    window.addEventListener('pointerdown', onFirstPointer, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onFirstPointer);
  }, [screen, isFullscreen, requestLandscapeFullscreenAuto]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await requestLandscapeFullscreenAuto();
      }
    } catch {
      // Ignore fullscreen denial in embedded iframes
    }
  }, [requestLandscapeFullscreenAuto]);

  const handleUpdateKnightName = useCallback((nextName: string) => {
    const saved = saveLocalPlayerProgress({
      ...playerSaveRef.current,
      displayName: nextName,
    });
    setPlayerSave(saved);
  }, []);

  const handleReturnHome = useCallback(() => {
    autoFsAttemptedRef.current = false;
    engineRef.current?.setPaused(true);
    flushPlayerProgress(true);
    setScreen('home');
  }, [flushPlayerProgress]);

  const handleStartGame = useCallback(() => {
    if (!engineReady || !engineRef.current || mapWarpBusyRef.current) return;
    if (!appliedSaveRef.current) {
      appliedSaveRef.current = true;
      const currentSave = playerSaveRef.current;
      engineRef.current.applyPlayerSave(currentSave, currentSave.playerHp > 0);
      if (currentSave.playerHp <= 0) {
        void handleRespawn();
      }
    }
    engineRef.current.startGameplay();
    setScreen('playing');
    setEntryPromptOpen(false);
    autoFsAttemptedRef.current = false;
    void requestLandscapeFullscreenAuto();
  }, [engineReady, requestLandscapeFullscreenAuto, handleRespawn]);

  // HUD Callbacks
  const handleJoystickMove = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystickInput(x, y);
  }, []);
  const handlePunch = useCallback(() => engineRef.current?.triggerAttack(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleSlide = useCallback(() => engineRef.current?.triggerSlide(), []);
  const handleToggleTransform = useCallback(() => engineRef.current?.triggerTransform(), []);
  const handleSkillTrigger = useCallback((slot: SkillSlot) => engineRef.current?.triggerSkill(slot), []);
  const handleUseQuickPotion = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const ok = engine.useInventoryItem('hp_potion') || engine.useInventoryItem('divine_elixir');
    if (ok) flushPlayerProgress(true);
  }, [flushPlayerProgress]);
  const handleCameraPresetChange = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  }, []);
  const handleZoomStep = useCallback((delta: number) => engineRef.current?.adjustZoomMultiplier(delta), []);
  const handleSetZoom = useCallback((mult: number) => engineRef.current?.setZoomMultiplier(mult), []);
  const handleAtmosphereChange = useCallback((mode: AtmosphereMode) => {
    setAtmosphere(mode);
    engineRef.current?.setAtmosphere(mode);
  }, []);
  const handleToggleArmor = useCallback(() => {
    const next = !armorEquippedRef.current;
    engineRef.current?.setArmorEquipped(next);
    flushPlayerProgress(true);
  }, [flushPlayerProgress]);
  const handleEquipArmorSet = useCallback(
    (tier: ArmorSetTier): { ok: boolean; message: string } => {
      const res = engineRef.current?.equipArmorSet(tier) ?? {
        ok: false,
        message: 'ยังไม่พร้อมสวมใส่',
      };
      if (res.ok) {
        flushPlayerProgress(true);
      }
      return res;
    },
    [flushPlayerProgress],
  );
  const handleEquipGearPiece = useCallback(
    (piece: GearPieceSlot, tier: GearSlotTier): { ok: boolean; message: string } => {
      const res = engineRef.current?.equipGearPiece(piece, tier) ?? {
        ok: false,
        message: 'ยังไม่พร้อมสวมใส่',
      };
      if (res.ok) {
        flushPlayerProgress(true);
      }
      return res;
    },
    [flushPlayerProgress],
  );
  const handleWeaponModeChange = useCallback((mode: WeaponMode) => {
    engineRef.current?.setWeaponMode(mode);
    flushPlayerProgress(true);
  }, [flushPlayerProgress]);
  const handleUseItem = useCallback((itemId: BagItemId) => {
    const ok = engineRef.current?.useInventoryItem(itemId) ?? false;
    if (ok) {
      flushPlayerProgress(true);
    }
    return ok;
  }, [flushPlayerProgress]);
  const handleBuyShopItem = useCallback((itemId: 'hp_potion' | 'divine_elixir') => {
    const ok = engineRef.current?.buyShopItem(itemId, 1) ?? false;
    if (ok) flushPlayerProgress(true);
    return ok;
  }, [flushPlayerProgress]);
  const handleSellInventoryItem = useCallback(
    (itemId: BagItemId, sellAll = false) => {
      const ok = engineRef.current?.sellInventoryItem(itemId, sellAll) ?? false;
      if (ok) flushPlayerProgress(true);
      return ok;
    },
    [flushPlayerProgress],
  );
  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (engineRef.current) {
        engineRef.current.sound.muted = next;
      }
      return next;
    });
  }, []);
  const handleResetPosition = useCallback(() => engineRef.current?.resetCharacterPosition(), []);
  const handleDismissEntryPrompt = useCallback(() => setEntryPromptOpen(false), []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#07090e]">
      {/* Live 3D Three.js Viewport */}
      <div
        ref={canvasHostRef}
        className="h-full w-full"
        aria-label="พื้นที่เล่นเกม 3D Aetherknight"
      />

      {/* Home & Map Preload Overlay (No Login Required) */}
      {screen === 'home' && (
        <HomeScreen
          mapData={mapData}
          mapSource={mapSource}
          preloadPct={preloadPct}
          preloadLabel={preloadLabel}
          isReady={engineReady}
          playerSave={playerSave}
          onUpdateKnightName={handleUpdateKnightName}
          onStartGame={handleStartGame}
        />
      )}

      {/* Active In-Game HUD + Map Loading Overlay */}
      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          playerName={playerSave.displayName}
          cameraPreset={cameraPreset}
          atmosphere={atmosphere}
          armorEquipped={hud.armorEquipped}
          muted={muted}
          isFullscreen={isFullscreen}
          entryPromptOpen={entryPromptOpen}
          portalTransition={portalTransition}
          settings={settings}
          onSettingsChange={setSettings}
          onEnterLandscapeFullscreen={enterLandscapeFullscreen}
          onDismissEntryPrompt={handleDismissEntryPrompt}
          onUsePortal={(portal) => {
            void handlePortalWarp(portal);
          }}
          onJoystickMove={handleJoystickMove}
          onPunch={handlePunch}
          onJump={handleJump}
          onSlide={handleSlide}
          onToggleTransform={handleToggleTransform}
          onSkillTrigger={handleSkillTrigger}
          onUseQuickPotion={handleUseQuickPotion}
          onCameraPresetChange={handleCameraPresetChange}
          onZoomStep={handleZoomStep}
          onSetZoom={handleSetZoom}
          onToggleFullscreen={toggleFullscreen}
          onAtmosphereChange={handleAtmosphereChange}
          onToggleArmor={handleToggleArmor}
          onWeaponModeChange={handleWeaponModeChange}
          onUseItem={handleUseItem}
          onEquipArmorSet={handleEquipArmorSet}
          onEquipGearPiece={handleEquipGearPiece}
          onBuyShopItem={handleBuyShopItem}
          onSellInventoryItem={handleSellInventoryItem}
          onToggleMute={handleToggleMute}
          onResetPosition={handleResetPosition}
          onRespawn={handleRespawn}
          onReturnHome={handleReturnHome}
        />
      )}

      {/* Mobile Portrait Blocker: Forces Landscape Orientation when in Gameplay */}
      {screen === 'playing' && portraitBlocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="บังคับหมุนหน้าจอเป็นแนวนอน"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06080e]/95 px-6 text-center text-amber-50"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="knight-panel flex max-w-sm flex-col items-center rounded-2xl p-6">
            <div className="mb-3 flex items-center gap-2 text-amber-300">
              <Smartphone className="h-8 w-8 rotate-90" aria-hidden="true" />
              <RotateCw className="h-6 w-6 animate-spin" style={{ animationDuration: '4s' }} aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-black tracking-wide text-amber-200">
              กรุณาหมุนหน้าจอเป็นแนวนอน
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-amber-100/80">
              เกม Aetherknight รองรับการแสดงผลแบบแนวนอนเต็มจอเพื่อความสมจริงของระบบต่อสู้และการผจญภัย
            </p>
            <button
              type="button"
              onClick={() => void requestLandscapeFullscreenAuto()}
              className="knight-btn mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-200/80 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 px-5 py-2.5 text-xs font-extrabold text-stone-950 shadow-lg"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              <span>เข้าสู่โหมดแนวนอนเต็มจอ</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
