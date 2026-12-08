import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ACTIVE_MAP_ID,
  ADMIN_EMAIL,
  ALL_DEFAULT_MAPS,
  getFallbackWorldMap,
  MAP_ID_PATTERN,
  MAP_LIMITS,
  type PlayerSaveData,
  sanitizeWorldMapData,
  type WorldMapData,
} from '../game/mapData';
import { MAX_PLAYER_LEVEL } from '../game/progression';
import { auth, db, handleFirestoreError, OperationType, testConnection } from './client';

export type MapLoadSource = 'firebase' | 'cache' | 'local';

export interface MapPreloadResult {
  mapData: WorldMapData;
  source: MapLoadSource;
  fromServer: boolean;
}

const MAP_CACHE_PREFIX = 'aetherknight_world_map_v3_';

function readCachedMap(mapId: string): WorldMapData | null {
  try {
    const raw = window.localStorage.getItem(`${MAP_CACHE_PREFIX}${mapId}`);
    if (!raw) return null;
    const parsed = sanitizeWorldMapData(JSON.parse(raw));
    if (!parsed || parsed.version < getFallbackWorldMap(mapId).version) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedMap(mapData: WorldMapData): void {
  try {
    window.localStorage.setItem(`${MAP_CACHE_PREFIX}${mapData.mapId}`, JSON.stringify(mapData));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export async function preloadWorldMap(
  mapId: string = ACTIVE_MAP_ID,
  onProgress?: (pct: number, statusLabel: string) => void,
): Promise<MapPreloadResult> {
  const validId =
    MAP_ID_PATTERN.test(mapId) && mapId.length <= MAP_LIMITS.maxIdLength
      ? mapId
      : ACTIVE_MAP_ID;
  const cached = readCachedMap(validId);
  const fallbackMap = cached ?? getFallbackWorldMap(validId);

  onProgress?.(12, `กำลังเชื่อมต่อฐานข้อมูลแผนที่ ${fallbackMap.name} บน Firebase...`);
  const reachable = await testConnection();

  if (!reachable) {
    onProgress?.(36, 'ใช้ข้อมูลแผนที่จากแคชความเร็วสูง...');
    return {
      mapData: fallbackMap,
      source: cached ? 'cache' : 'local',
      fromServer: false,
    };
  }

  const mapPath = `worldMaps/${validId}`;
  try {
    onProgress?.(24, `กำลังดาวน์โหลดแผนที่ "${fallbackMap.name}" จาก Firebase...`);
    const snap = await getDoc(doc(db, 'worldMaps', validId));
    if (snap.exists()) {
      const parsed = sanitizeWorldMapData(snap.data());
      if (parsed && parsed.version >= fallbackMap.version) {
        writeCachedMap(parsed);
        onProgress?.(44, `โหลดแผนที่ "${parsed.name}" จาก Firebase สำเร็จ`);
        return { mapData: parsed, source: 'firebase', fromServer: true };
      }
    }
    onProgress?.(44, `เตรียมแผนที่ "${fallbackMap.name}" เสร็จสมบูรณ์`);
    return {
      mapData: fallbackMap,
      source: cached ? 'cache' : 'local',
      fromServer: false,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('network')) {
      onProgress?.(44, 'โหลดแผนที่จากแคชในเครื่องเรียบร้อย');
      return {
        mapData: fallbackMap,
        source: cached ? 'cache' : 'local',
        fromServer: false,
      };
    }
    handleFirestoreError(error, OperationType.GET, mapPath);
  }
}

export async function loadWorldMapForPortal(mapId: string): Promise<MapPreloadResult> {
  return preloadWorldMap(mapId);
}

export function isVerifiedAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

function buildStrictMapPayload(sanitized: WorldMapData, uid: string) {
  return {
    mapId: sanitized.mapId.slice(0, MAP_LIMITS.maxIdLength),
    name: sanitized.name.slice(0, MAP_LIMITS.maxNameLength),
    biome: sanitized.biome,
    version: sanitized.version,
    playableRadius: sanitized.playableRadius,
    terrainSize: sanitized.terrainSize,
    playerSpawn: {
      x: sanitized.playerSpawn.x,
      z: sanitized.playerSpawn.z,
      yaw: sanitized.playerSpawn.yaw,
    },
    bossSpawn: {
      x: sanitized.bossSpawn.x,
      z: sanitized.bossSpawn.z,
      name: sanitized.bossSpawn.name.slice(0, 64),
      level: sanitized.bossSpawn.level,
    },
    shrineCenter: {
      x: sanitized.shrineCenter.x,
      z: sanitized.shrineCenter.z,
    },
    castlePos: {
      x: sanitized.castlePos.x,
      y: sanitized.castlePos.y,
      z: sanitized.castlePos.z,
    },
    portals: sanitized.portals.slice(0, MAP_LIMITS.maxPortals),
    guardSpawns: sanitized.guardSpawns.slice(0, MAP_LIMITS.maxGuards),
    landmarks: sanitized.landmarks.slice(0, MAP_LIMITS.maxLandmarks),
    monsterSpawns: sanitized.monsterSpawns.slice(0, MAP_LIMITS.maxMonsterSpawns),
    crystalCoords: sanitized.crystalCoords.slice(0, MAP_LIMITS.maxCrystals),
    treeCoords: sanitized.treeCoords.slice(0, MAP_LIMITS.maxTrees),
    rockCoords: sanitized.rockCoords.slice(0, MAP_LIMITS.maxRocks),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
}

export async function publishWorldMapToFirebase(mapData: WorldMapData): Promise<WorldMapData> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
    throw new Error('เฉพาะผู้ดูแลระบบที่ยืนยันอีเมลแล้วเท่านั้นที่สามารถอัปเดตแผนที่บน Firebase ได้');
  }

  const sanitized = sanitizeWorldMapData(mapData) ?? getFallbackWorldMap(ACTIVE_MAP_ID);
  const mapPath = `worldMaps/${sanitized.mapId}`;
  const payload = buildStrictMapPayload(sanitized, user.uid);

  try {
    await setDoc(doc(db, 'worldMaps', sanitized.mapId), payload);
    writeCachedMap(sanitized);
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, mapPath);
  }
}

export async function publishAllWorldMapsToFirebase(): Promise<WorldMapData[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
    throw new Error('เฉพาะผู้ดูแลระบบที่ยืนยันอีเมลแล้วเท่านั้นที่สามารถซิงค์แผนที่ทั้ง 4 แมพขึ้น Firebase ได้');
  }

  const results: WorldMapData[] = [];
  for (const mapDef of ALL_DEFAULT_MAPS) {
    const published = await publishWorldMapToFirebase(mapDef);
    results.push(published);
  }
  return results;
}

export async function loadPlayerSave(userId: string): Promise<PlayerSaveData | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== userId || !MAP_ID_PATTERN.test(userId)) {
    return null;
  }

  const savePath = `playerSaves/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'playerSaves', userId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      userId,
      level: Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.round(Number(raw.level) || 1))),
      exp: Math.min(10000000, Math.max(0, Math.round(Number(raw.exp) || 0))),
      monstersSlain: Math.min(10000000, Math.max(0, Math.round(Number(raw.monstersSlain) || 0))),
      manaHits: Math.min(10000000, Math.max(0, Math.round(Number(raw.manaHits) || 0))),
      lastMapId:
        typeof raw.lastMapId === 'string' && MAP_ID_PATTERN.test(raw.lastMapId)
          ? raw.lastMapId.slice(0, MAP_LIMITS.maxIdLength)
          : ACTIVE_MAP_ID,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

export async function savePlayerProgress(save: PlayerSaveData): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== save.userId || !MAP_ID_PATTERN.test(save.userId)) {
    return;
  }

  const savePath = `playerSaves/${save.userId}`;
  const cleanLastMapId = MAP_ID_PATTERN.test(save.lastMapId)
    ? save.lastMapId.slice(0, MAP_LIMITS.maxIdLength)
    : ACTIVE_MAP_ID;

  const payload = {
    userId: user.uid,
    level: Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.round(save.level))),
    exp: Math.min(10000000, Math.max(0, Math.round(save.exp))),
    monstersSlain: Math.min(10000000, Math.max(0, Math.round(save.monstersSlain))),
    manaHits: Math.min(10000000, Math.max(0, Math.round(save.manaHits))),
    lastMapId: cleanLastMapId,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'playerSaves', user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }
}

const PRELOAD_IMAGE_URLS = [
  '/src/assets/images/aetherknight_hero_bg_1796748597484.jpg',
  '/src/assets/images/aetherknight_logo_1796748595418.jpg',
  '/ui/player-frame.webp',
  '/ui/boss-frame.webp',
  '/ui/btn-attack.webp',
  '/ui/btn-jump.webp',
  '/ui/btn-slide.webp',
  '/ui/gear-btn.webp',
  '/ui/joystick-base.webp',
  '/ui/joystick-knob.webp',
  '/ui/skills-rack.webp',
  '/ui/scroll-tab.webp',
  '/ui/modal-top.webp',
  '/ui/modal-mid.webp',
  '/ui/modal-bot.webp',
  '/ui/skills/normal_sword_1.webp',
  '/ui/skills/normal_sword_2.webp',
  '/ui/skills/normal_sword_3.webp',
  '/ui/skills/normal_sword_4.webp',
  '/ui/skills/normal_bow_1.webp',
  '/ui/skills/normal_bow_2.webp',
  '/ui/skills/normal_bow_3.webp',
  '/ui/skills/normal_bow_4.webp',
  '/ui/skills/seraph_sword_1.webp',
  '/ui/skills/seraph_sword_2.webp',
  '/ui/skills/seraph_sword_3.webp',
  '/ui/skills/seraph_sword_4.webp',
  '/ui/skills/seraph_bow_1.webp',
  '/ui/skills/seraph_bow_2.webp',
  '/ui/skills/seraph_bow_3.webp',
  '/ui/skills/seraph_bow_4.webp',
];

function decodeImageUrl(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

export async function preloadUiAndMediaAssets(
  onProgress?: (pct: number, label: string) => void,
): Promise<void> {
  let done = 0;
  const total = PRELOAD_IMAGE_URLS.length;
  onProgress?.(46, 'กำลังโหลดกราฟิก UI และไอคอนสกิลล่วงหน้า...');
  await Promise.all(
    PRELOAD_IMAGE_URLS.map(async (url) => {
      await decodeImageUrl(url);
      done++;
      const pct = 46 + Math.round((done / total) * 26);
      onProgress?.(pct, 'กำลังโหลดกราฟิก UI และไอคอนสกิลล่วงหน้า...');
    }),
  );
}
