import { doc, getDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import {
  ACTIVE_MAP_ID,
  getFallbackWorldMap,
  MAP_ID_PATTERN,
  MAP_LIMITS,
  MAP_SCENE_IMAGES,
  type PlayerSaveData,
  sanitizeWorldMapData,
  type WorldMapData,
} from '../game/mapData';
import { DEFAULT_INVENTORY } from '../game/inventory';
import {
  ARMOR_SET_DEFS,
  type ArmorSetTier,
  createInitialPieceCounts,
  DEFAULT_EQUIPPED_GEAR,
  type EquippedGearMap,
  GEAR_PIECE_ORDER,
  type GearPieceCounts,
  getDominantArmorTier,
  isValidArmorSetTier,
  isValidGearSlotTier,
  MAX_PLAYER_LEVEL,
} from '../game/progression';
import { db, testConnection } from './client';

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
    onProgress?.(36, `กำลังดึงข้อมูลแผนที่ "${fallbackMap.name}" จากแคช...`);
    return {
      mapData: fallbackMap,
      source: cached ? 'cache' : 'local',
      fromServer: false,
    };
  }

  try {
    onProgress?.(24, `กำลังดึงไฟล์แผนที่ "${fallbackMap.name}" จาก Firebase...`);
    const snap = await getDoc(doc(db, 'worldMaps', validId));
    if (snap.exists()) {
      const parsed = sanitizeWorldMapData(snap.data());
      if (parsed && parsed.version >= fallbackMap.version) {
        writeCachedMap(parsed);
        onProgress?.(44, `ดึงข้อมูลแผนที่ "${parsed.name}" จาก Firebase สำเร็จ`);
        return { mapData: parsed, source: 'firebase', fromServer: true };
      }
    }
    onProgress?.(44, `เตรียมไฟล์แผนที่ "${fallbackMap.name}" เรียบร้อย`);
    return {
      mapData: fallbackMap,
      source: cached ? 'cache' : 'local',
      fromServer: false,
    };
  } catch (error) {
    console.warn(`Map "${validId}" fallback used due to Firestore read issue:`, error);
    onProgress?.(44, `เตรียมข้อมูลแผนที่ "${fallbackMap.name}" เรียบร้อย`);
    return {
      mapData: fallbackMap,
      source: cached ? 'cache' : 'local',
      fromServer: false,
    };
  }
}

export async function loadWorldMapForPortal(
  mapId: string,
  onProgress?: (pct: number, statusLabel: string) => void,
): Promise<MapPreloadResult> {
  return preloadWorldMap(mapId, onProgress);
}

export function subscribeToWorldMap(
  mapId: string,
  onMapUpdate: (mapData: WorldMapData, source: MapLoadSource) => void,
): Unsubscribe {
  const validId =
    MAP_ID_PATTERN.test(mapId) && mapId.length <= MAP_LIMITS.maxIdLength
      ? mapId
      : ACTIVE_MAP_ID;
  return onSnapshot(
    doc(db, 'worldMaps', validId),
    (snap) => {
      if (!snap.exists()) return;
      const parsed = sanitizeWorldMapData(snap.data());
      if (parsed && parsed.version >= getFallbackWorldMap(validId).version) {
        writeCachedMap(parsed);
        onMapUpdate(parsed, 'firebase');
      }
    },
    (error) => {
      console.warn(`WorldMap listener fallback for "${validId}":`, error);
    },
  );
}

export const LOCAL_PLAYER_ID = 'local_knight_v1';
export const DEFAULT_KNIGHT_NAME = 'อัศวินแห่งเอเธอร์';

function sanitizeDisplayName(name: string | null | undefined): string {
  const raw = (name || DEFAULT_KNIGHT_NAME).trim();
  return raw.slice(0, 48) || DEFAULT_KNIGHT_NAME;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeYaw(yaw: number): number {
  if (!Number.isFinite(yaw)) return Math.PI;
  let wrapped = (yaw + Math.PI) % (Math.PI * 2);
  if (wrapped < 0) wrapped += Math.PI * 2;
  return round2(wrapped - Math.PI);
}

function clampCoord(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return round2(Math.min(max, Math.max(min, n)));
}

function sanitizePieceCounts(
  raw: unknown,
  legacyCounts: Record<ArmorSetTier, number>,
): GearPieceCounts {
  const out = createInitialPieceCounts(1);
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const tiers: ArmorSetTier[] = ['starter', 'kings1', 'kings2'];
  for (const tier of tiers) {
    const tierRaw = src[tier] && typeof src[tier] === 'object' ? (src[tier] as Record<string, unknown>) : null;
    for (const piece of GEAR_PIECE_ORDER) {
      const val = tierRaw?.[piece];
      const minWeapon = tier === 'starter' && (piece === 'sword' || piece === 'bow') ? 1 : 0;
      if (typeof val === 'number' && Number.isFinite(val)) {
        out[tier][piece] = Math.min(999, Math.max(minWeapon, Math.round(val)));
      } else {
        out[tier][piece] = Math.min(999, Math.max(minWeapon, legacyCounts[tier]));
      }
    }
  }
  return out;
}

function sanitizeEquippedGear(
  raw: unknown,
  pieceCounts: GearPieceCounts,
  level: number,
  legacySet: ArmorSetTier,
): EquippedGearMap {
  const out: EquippedGearMap = { ...DEFAULT_EQUIPPED_GEAR };
  if (raw && typeof raw === 'object') {
    const src = raw as Record<string, unknown>;
    for (const piece of GEAR_PIECE_ORDER) {
      const candidate = src[piece];
      if (!isValidGearSlotTier(candidate)) continue;
      if (candidate === 'none') {
        out[piece] = piece === 'sword' || piece === 'bow' ? 'starter' : 'none';
      } else if (
        (pieceCounts[candidate]?.[piece] ?? 0) > 0 &&
        level >= ARMOR_SET_DEFS[candidate].requiredLevel
      ) {
        out[piece] = candidate;
      }
    }
    return out;
  }

  if (legacySet !== 'starter' && level >= ARMOR_SET_DEFS[legacySet].requiredLevel) {
    for (const piece of GEAR_PIECE_ORDER) {
      if ((pieceCounts[legacySet]?.[piece] ?? 0) > 0) {
        out[piece] = legacySet;
      }
    }
  }
  return out;
}

function parsePlayerSaveDoc(userId: string, raw: Record<string, unknown>, fallbackName: string): PlayerSaveData {
  const rawMapId =
    typeof raw.lastMapId === 'string' && MAP_ID_PATTERN.test(raw.lastMapId)
      ? raw.lastMapId.slice(0, MAP_LIMITS.maxIdLength)
      : ACTIVE_MAP_ID;
  const fallbackMap = getFallbackWorldMap(rawMapId);
  const maxCoord = Math.max(20, fallbackMap.playableRadius - 3);
  const rawHp = typeof raw.playerHp === 'number' ? raw.playerHp : Number(raw.playerHp);
  const parsedHp = Number.isFinite(rawHp) ? Math.min(100000, Math.max(0, Math.round(rawHp))) : 120;

  const level = Math.min(MAX_PLAYER_LEVEL, Math.max(1, Math.round(Number(raw.level) || 1)));
  const starterSets = Math.min(
    999,
    Math.max(1, Math.round(typeof raw.starterSets === 'number' ? raw.starterSets : DEFAULT_INVENTORY.starterSets)),
  );
  const kings1Sets = Math.min(
    999,
    Math.max(0, Math.round(typeof raw.kings1Sets === 'number' ? raw.kings1Sets : 0)),
  );
  const kings2Sets = Math.min(
    999,
    Math.max(0, Math.round(typeof raw.kings2Sets === 'number' ? raw.kings2Sets : 0)),
  );
  const pieceCounts = sanitizePieceCounts(raw.pieceCounts, {
    starter: starterSets,
    kings1: kings1Sets,
    kings2: kings2Sets,
  });
  const candidateSet = isValidArmorSetTier(raw.equippedSet) ? raw.equippedSet : 'starter';
  const ownsCandidate =
    candidateSet === 'kings2'
      ? kings2Sets > 0 && level >= ARMOR_SET_DEFS.kings2.requiredLevel
      : candidateSet === 'kings1'
        ? kings1Sets > 0 && level >= ARMOR_SET_DEFS.kings1.requiredLevel
        : true;
  const legacyEquippedSet = ownsCandidate ? candidateSet : 'starter';
  const equippedGear = sanitizeEquippedGear(raw.equippedGear, pieceCounts, level, legacyEquippedSet);
  const equippedSet = getDominantArmorTier(equippedGear);

  return {
    userId,
    displayName:
      typeof raw.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName.trim().slice(0, 48)
        : fallbackName,
    level,
    exp: Math.min(10000000, Math.max(0, Math.round(Number(raw.exp) || 0))),
    monstersSlain: Math.min(10000000, Math.max(0, Math.round(Number(raw.monstersSlain) || 0))),
    bossesSlain: Math.min(10000000, Math.max(0, Math.round(Number(raw.bossesSlain) || 0))),
    manaHits: Math.min(10000000, Math.max(0, Math.round(Number(raw.manaHits) || 0))),
    highestDamage: Math.min(10000000, Math.max(0, Math.round(Number(raw.highestDamage) || 0))),
    gold: Math.min(10000000, Math.max(0, Math.round(typeof raw.gold === 'number' ? raw.gold : DEFAULT_INVENTORY.gold))),
    hpPotions: Math.min(999, Math.max(0, Math.round(typeof raw.hpPotions === 'number' ? raw.hpPotions : DEFAULT_INVENTORY.hpPotions))),
    divineElixirs: Math.min(999, Math.max(0, Math.round(typeof raw.divineElixirs === 'number' ? raw.divineElixirs : DEFAULT_INVENTORY.divineElixirs))),
    manaShards: Math.min(9999, Math.max(0, Math.round(typeof raw.manaShards === 'number' ? raw.manaShards : 0))),
    beastTrophies: Math.min(9999, Math.max(0, Math.round(typeof raw.beastTrophies === 'number' ? raw.beastTrophies : 0))),
    bossCores: Math.min(999, Math.max(0, Math.round(typeof raw.bossCores === 'number' ? raw.bossCores : 0))),
    starterSets,
    kings1Sets,
    kings2Sets,
    pieceCounts,
    equippedSet,
    equippedGear,
    armorEquipped: typeof raw.armorEquipped === 'boolean' ? raw.armorEquipped : true,
    weaponMode: raw.weaponMode === 'bow' ? 'bow' : 'sword',
    lastMapId: fallbackMap.mapId,
    lastPosX: clampCoord(raw.lastPosX, fallbackMap.playerSpawn.x, -maxCoord, maxCoord),
    lastPosZ: clampCoord(raw.lastPosZ, fallbackMap.playerSpawn.z, -maxCoord, maxCoord),
    lastYaw: Number.isFinite(Number(raw.lastYaw))
      ? normalizeYaw(Number(raw.lastYaw))
      : round2(fallbackMap.playerSpawn.yaw),
    playerHp: parsedHp,
  };
}

const PLAYER_SAVE_BACKUP_PREFIX = 'aetherknight_player_save_v1_';

interface LocalPlayerSaveBackup {
  save: PlayerSaveData;
  dirty: boolean;
  updatedAtMs: number;
}

function readLocalPlayerSaveBackup(uid: string): LocalPlayerSaveBackup | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${PLAYER_SAVE_BACKUP_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalPlayerSaveBackup>;
    if (!parsed || typeof parsed !== 'object' || !parsed.save || typeof parsed.save !== 'object') {
      return null;
    }
    const sanitized = parsePlayerSaveDoc(
      uid,
      parsed.save as unknown as Record<string, unknown>,
      sanitizeDisplayName((parsed.save as { displayName?: string }).displayName),
    );
    return {
      save: sanitized,
      dirty: Boolean(parsed.dirty),
      updatedAtMs: typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs) ? parsed.updatedAtMs : 0,
    };
  } catch {
    return null;
  }
}

function writeLocalPlayerSaveBackup(uid: string, save: PlayerSaveData, dirty: boolean, updatedAtMs = Date.now()): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const record: LocalPlayerSaveBackup = {
      save,
      dirty,
      updatedAtMs,
    };
    window.localStorage.setItem(`${PLAYER_SAVE_BACKUP_PREFIX}${uid}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function sanitizeLocalPlayerSave(save: PlayerSaveData): PlayerSaveData {
  const cleanLastMapId = MAP_ID_PATTERN.test(save.lastMapId)
    ? save.lastMapId.slice(0, MAP_LIMITS.maxIdLength)
    : ACTIVE_MAP_ID;
  const targetMap = getFallbackWorldMap(cleanLastMapId);
  const maxCoord = Math.max(20, targetMap.playableRadius - 2);
  const cleanName = sanitizeDisplayName(save.displayName);

  const safeInt = (val: unknown, fallback: number, min: number, max: number): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  const level = safeInt(save.level, 1, 1, MAX_PLAYER_LEVEL);
  const starterSets = safeInt(save.starterSets, 1, 1, 999);
  const kings1Sets = safeInt(save.kings1Sets, 0, 0, 999);
  const kings2Sets = safeInt(save.kings2Sets, 0, 0, 999);
  const pieceCounts = sanitizePieceCounts(save.pieceCounts, {
    starter: starterSets,
    kings1: kings1Sets,
    kings2: kings2Sets,
  });
  const candidateSet = isValidArmorSetTier(save.equippedSet) ? save.equippedSet : 'starter';
  const legacySet =
    candidateSet === 'kings2' && kings2Sets > 0 && level >= ARMOR_SET_DEFS.kings2.requiredLevel
      ? 'kings2'
      : candidateSet === 'kings1' && kings1Sets > 0 && level >= ARMOR_SET_DEFS.kings1.requiredLevel
        ? 'kings1'
        : 'starter';
  const equippedGear = sanitizeEquippedGear(save.equippedGear, pieceCounts, level, legacySet);
  const equippedSet = getDominantArmorTier(equippedGear);

  return {
    userId: LOCAL_PLAYER_ID,
    displayName: cleanName,
    level,
    exp: safeInt(save.exp, 0, 0, 10000000),
    monstersSlain: safeInt(save.monstersSlain, 0, 0, 10000000),
    bossesSlain: safeInt(save.bossesSlain, 0, 0, 10000000),
    manaHits: safeInt(save.manaHits, 0, 0, 10000000),
    highestDamage: safeInt(save.highestDamage, 0, 0, 10000000),
    gold: safeInt(save.gold, 0, 0, 10000000),
    hpPotions: safeInt(save.hpPotions, 0, 0, 999),
    divineElixirs: safeInt(save.divineElixirs, 0, 0, 999),
    manaShards: safeInt(save.manaShards, 0, 0, 9999),
    beastTrophies: safeInt(save.beastTrophies, 0, 0, 9999),
    bossCores: safeInt(save.bossCores, 0, 0, 999),
    starterSets,
    kings1Sets,
    kings2Sets,
    pieceCounts,
    equippedSet,
    equippedGear,
    armorEquipped: Boolean(save.armorEquipped ?? true),
    weaponMode: save.weaponMode === 'bow' ? 'bow' : 'sword',
    lastMapId: targetMap.mapId,
    lastPosX: clampCoord(save.lastPosX, targetMap.playerSpawn.x, -maxCoord, maxCoord),
    lastPosZ: clampCoord(save.lastPosZ, targetMap.playerSpawn.z, -maxCoord, maxCoord),
    lastYaw: normalizeYaw(save.lastYaw),
    playerHp: safeInt(save.playerHp, 100, 0, 100000),
  };
}

export function loadOrCreateLocalPlayerSave(): PlayerSaveData {
  const existing = readLocalPlayerSaveBackup(LOCAL_PLAYER_ID);
  if (existing?.save) {
    return existing.save;
  }
  const starterMap = getFallbackWorldMap(ACTIVE_MAP_ID);
  const initial: PlayerSaveData = {
    userId: LOCAL_PLAYER_ID,
    displayName: DEFAULT_KNIGHT_NAME,
    level: 1,
    exp: 0,
    monstersSlain: 0,
    bossesSlain: 0,
    manaHits: 0,
    highestDamage: 0,
    gold: DEFAULT_INVENTORY.gold,
    hpPotions: DEFAULT_INVENTORY.hpPotions,
    divineElixirs: DEFAULT_INVENTORY.divineElixirs,
    manaShards: 0,
    beastTrophies: 0,
    bossCores: 0,
    starterSets: DEFAULT_INVENTORY.starterSets,
    kings1Sets: 0,
    kings2Sets: 0,
    pieceCounts: createInitialPieceCounts(1),
    equippedSet: 'starter',
    equippedGear: { ...DEFAULT_EQUIPPED_GEAR },
    armorEquipped: true,
    weaponMode: 'sword',
    lastMapId: starterMap.mapId,
    lastPosX: starterMap.playerSpawn.x,
    lastPosZ: starterMap.playerSpawn.z,
    lastYaw: normalizeYaw(starterMap.playerSpawn.yaw),
    playerHp: 120,
  };
  writeLocalPlayerSaveBackup(LOCAL_PLAYER_ID, initial, false);
  return initial;
}

export function saveLocalPlayerProgress(save: PlayerSaveData): PlayerSaveData {
  const strictSave = sanitizeLocalPlayerSave(save);
  writeLocalPlayerSaveBackup(LOCAL_PLAYER_ID, strictSave, false, Date.now());
  return strictSave;
}

const PRELOAD_IMAGE_URLS = [
  '/src/assets/images/aetherknight_hero_bg_1796748597484.jpg',
  '/src/assets/images/aetherknight_logo_1796748595418.jpg',
  MAP_SCENE_IMAGES.village,
  MAP_SCENE_IMAGES.heaven_forest,
  MAP_SCENE_IMAGES.demon_cave,
  MAP_SCENE_IMAGES.ghost_wasteland,
  '/ui/player-frame.webp',
  '/ui/boss-frame.webp',
  '/ui/btn-attack.webp',
  '/ui/btn-jump.webp',
  '/ui/btn-slide.webp',
  '/ui/gear-btn.webp',
  '/ui/menu-bag.webp',
  '/ui/menu-knight.webp',
  '/ui/menu-skills.webp',
  '/ui/menu-quests.webp',
  '/ui/menu-shop.webp',
  '/ui/menu-rank.webp',
  '/ui/bag-window.webp',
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
  '/ui/sets/starter_helm.webp',
  '/ui/sets/starter_armor.webp',
  '/ui/sets/starter_arms.webp',
  '/ui/sets/starter_boots.webp',
  '/ui/sets/starter_ring.webp',
  '/ui/sets/starter_neck.webp',
  '/ui/sets/starter_sword.webp',
  '/ui/sets/starter_bow.webp',
  '/ui/sets/kings1_helm.webp',
  '/ui/sets/kings1_armor.webp',
  '/ui/sets/kings1_arms.webp',
  '/ui/sets/kings1_boots.webp',
  '/ui/sets/kings1_ring.webp',
  '/ui/sets/kings1_neck.webp',
  '/ui/sets/kings1_sword.webp',
  '/ui/sets/kings1_bow.webp',
  '/ui/sets/kings2_helm.webp',
  '/ui/sets/kings2_armor.webp',
  '/ui/sets/kings2_arms.webp',
  '/ui/sets/kings2_boots.webp',
  '/ui/sets/kings2_ring.webp',
  '/ui/sets/kings2_neck.webp',
  '/ui/sets/kings2_sword.webp',
  '/ui/sets/kings2_bow.webp',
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
  onProgress?.(46, 'กำลังดึงไฟล์กราฟิกฉากแผนที่และไอคอนสกิล...');
  await Promise.all(
    PRELOAD_IMAGE_URLS.map(async (url) => {
      await decodeImageUrl(url);
      done++;
      const pct = 46 + Math.round((done / total) * 26);
      onProgress?.(pct, 'กำลังดึงไฟล์กราฟิกฉากแผนที่และไอคอนสกิล...');
    }),
  );
}
