import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ArmorSetTier, EquippedGearMap } from '../progression';
import type { CharacterRig } from './types';

export type ArmorVisualSlot = 'helm' | 'armor' | 'arms' | 'boots';
export type GlbArmorModelKey = 'hero' | 'starter' | 'kings1' | 'kings2';

const MODEL_PATHS = {
  hero: '/models/hero-v2.glb',
  starter: '/models/ammorlv1-v1.glb',
  kings1: '/models/armorrlv20-v2.glb',
} as const;

const SLOTS: ArmorVisualSlot[] = ['helm', 'armor', 'arms', 'boots'];

interface JointDef {
  name: string;
  parent: number;
  pos: [number, number, number];
}

// 17-bone skeleton matching CharacterRig hierarchy aligned to fitted Hero A-pose
const JOINT_DEFS: JointDef[] = [
  /* 0  */ { name: 'pelvis', parent: -1, pos: [0, 0.95, 0] },
  /* 1  */ { name: 'waist', parent: 0, pos: [0, 0.14, 0] },
  /* 2  */ { name: 'chest', parent: 1, pos: [0, 0.2, 0] },
  /* 3  */ { name: 'neck', parent: 2, pos: [0, 0.28, 0] },
  /* 4  */ { name: 'head', parent: 3, pos: [0, 0.11, 0.01] },
  /* 5  */ { name: 'leftShoulder', parent: 2, pos: [-0.19, 0.2, -0.01] },
  /* 6  */ { name: 'leftElbow', parent: 5, pos: [-0.07, -0.295, -0.035] },
  /* 7  */ { name: 'leftWrist', parent: 6, pos: [0.018, -0.245, 0.075] },
  /* 8  */ { name: 'rightShoulder', parent: 2, pos: [0.19, 0.2, -0.01] },
  /* 9  */ { name: 'rightElbow', parent: 8, pos: [0.07, -0.295, -0.035] },
  /* 10 */ { name: 'rightWrist', parent: 9, pos: [-0.018, -0.245, 0.075] },
  /* 11 */ { name: 'leftHip', parent: 0, pos: [-0.105, -0.04, 0] },
  /* 12 */ { name: 'leftKnee', parent: 11, pos: [-0.04, -0.42, -0.02] },
  /* 13 */ { name: 'leftAnkle', parent: 12, pos: [-0.065, -0.42, 0.045] },
  /* 14 */ { name: 'rightHip', parent: 0, pos: [0.105, -0.04, 0] },
  /* 15 */ { name: 'rightKnee', parent: 14, pos: [0.04, -0.42, -0.02] },
  /* 16 */ { name: 'rightAnkle', parent: 15, pos: [0.065, -0.42, 0.045] },
];

const BONE_PELVIS = 0;
const BONE_WAIST = 1;
const BONE_CHEST = 2;
const BONE_NECK = 3;
const BONE_HEAD = 4;
const BONE_L_SHOULDER = 5;
const BONE_L_ELBOW = 6;
const BONE_L_WRIST = 7;
const BONE_R_SHOULDER = 8;
const BONE_R_ELBOW = 9;
const BONE_R_WRIST = 10;
const BONE_L_HIP = 11;
const BONE_L_KNEE = 12;
const BONE_L_ANKLE = 13;
const BONE_R_HIP = 14;
const BONE_R_KNEE = 15;
const BONE_R_ANKLE = 16;

// Subtle angle offset aligning GLB A-pose arm/leg axes onto vertical rig axes without inward clipping
const _qLeftShoulderOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.085));
const _qRightShoulderOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.085));
const _qLeftHipOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.105));
const _qRightHipOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.105));

interface SplitPartTemplate {
  geometry: THREE.BufferGeometry;
}

interface ModelTemplateSet {
  parts: Record<ArmorVisualSlot, SplitPartTemplate>;
  baseMaterial: THREE.MeshStandardMaterial;
}

interface LoadedGlbTemplates {
  hero: ModelTemplateSet;
  starter: ModelTemplateSet;
  kings1: ModelTemplateSet;
  kings2: ModelTemplateSet;
}

let cachedTemplates: LoadedGlbTemplates | null = null;
let loadPromise: Promise<LoadedGlbTemplates> | null = null;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function findLargestConnectedMask(
  coords: Float32Array | THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  indices: THREE.BufferAttribute,
  excludedVerts?: Uint8Array | null,
): Uint8Array {
  const isAttr = 'count' in coords;
  const vCount = isAttr ? coords.count : coords.length / 3;
  const parent = new Int32Array(vCount).fill(-1);

  const find = (a: number): number => {
    while (parent[a] >= 0) {
      if (parent[parent[a]] >= 0) {
        parent[a] = parent[parent[a]];
      }
      a = parent[a];
    }
    return a;
  };

  const union = (a: number, b: number): void => {
    let ra = find(a);
    let rb = find(b);
    if (ra === rb) return;
    if (parent[ra] > parent[rb]) {
      const tmp = ra;
      ra = rb;
      rb = tmp;
    }
    parent[ra] += parent[rb];
    parent[rb] = ra;
  };

  // Quantize vertex coordinates (2mm grid) to weld split UV/normal seams
  const posKeyToVert = new Map<string, number>();
  for (let i = 0; i < vCount; i++) {
    if (excludedVerts && excludedVerts[i]) continue;
    const vx = isAttr ? coords.getX(i) : coords[i * 3];
    const vy = isAttr ? coords.getY(i) : coords[i * 3 + 1];
    const vz = isAttr ? coords.getZ(i) : coords[i * 3 + 2];
    const qx = Math.round(vx * 500);
    const qy = Math.round(vy * 500);
    const qz = Math.round(vz * 500);
    const key = `${qx},${qy},${qz}`;
    const prev = posKeyToVert.get(key);
    if (prev === undefined) {
      posKeyToVert.set(key, i);
    } else {
      union(prev, i);
    }
  }

  const idxArr = indices.array;
  for (let i = 0; i < idxArr.length; i += 3) {
    const a = idxArr[i];
    const b = idxArr[i + 1];
    const c = idxArr[i + 2];
    if (excludedVerts && (excludedVerts[a] || excludedVerts[b] || excludedVerts[c])) continue;
    union(a, b);
    union(a, c);
  }

  const rootCounts = new Map<number, number>();
  for (let i = 0; i < vCount; i++) {
    if (excludedVerts && excludedVerts[i]) continue;
    const r = find(i);
    rootCounts.set(r, (rootCounts.get(r) ?? 0) + 1);
  }

  let bestRoot = 0;
  let bestCount = -1;
  for (const [r, c] of rootCounts) {
    if (c > bestCount) {
      bestCount = c;
      bestRoot = r;
    }
  }

  const mask = new Uint8Array(vCount);
  for (let i = 0; i < vCount; i++) {
    if ((!excludedVerts || !excludedVerts[i]) && find(i) === bestRoot) {
      mask[i] = 1;
    }
  }
  return mask;
}

function classifySlot(
  cx: number,
  cy: number,
  cz: number,
  kind: 'hero' | 'starter' | 'kings1',
): ArmorVisualSlot {
  // 1. Head & Helmet above shoulder collar
  if ((cy >= 1.545 && Math.abs(cx) < 0.165) || cy >= 1.615) {
    return 'helm';
  }

  // 2. Arms, Pauldrons, Forearms & Gauntlets (exclude back cloak behind torso)
  const zCutArm = Math.abs(cx) >= 0.21 ? -0.22 : -0.15;
  if (cy >= 0.74 && cy < 1.615 && cz >= zCutArm) {
    let cutX = 0.165;
    if (cy < 1.05) {
      cutX = kind === 'hero' ? (cy < 0.86 ? 0.215 : 0.205) : 0.195;
    } else if (cy < 1.3) {
      cutX = 0.17;
    }
    if (Math.abs(cx) >= cutX) {
      return 'arms';
    }
  }

  // 3. Boots, Greaves, Knee Guards & Cuisses (keep central hip skirt flap in armor)
  if (
    cy < 0.76 &&
    cz >= -0.18 &&
    Math.abs(cx) < 0.34 &&
    !(cy >= 0.64 && Math.abs(cx) < 0.075)
  ) {
    return 'boots';
  }

  // 4. Chest, Waist, Belt, Tassets & Upper Mantle
  return 'armor';
}

function shouldPruneVertex(
  x: number,
  y: number,
  z: number,
  kind: 'hero' | 'starter' | 'kings1',
): boolean {
  if (kind === 'starter') {
    // Prune built-in left-hand sword + crossguard and right-side hanging belt scabbard
    if (
      (y < 0.845 && x < -0.37 && z > 0.03) ||
      (y < 0.925 && x < -0.445 && z > -0.05) ||
      (y < 0.77 && x < -0.34) ||
      (x > 0.295 && y >= 0.22 && y < 0.7)
    ) {
      return true;
    }
  } else if (kind === 'kings1') {
    // 1. Built-in left-hand forward sword & crossguard
    if (
      (y < 0.87 && x < -0.34 && z > 0.02) ||
      (y < 0.94 && x < -0.435 && z > -0.06) ||
      (y < 0.77 && x < -0.32)
    ) {
      return true;
    }
    // 2. Built-in right-hand kite shield outside the right arm/gauntlet
    if (
      (y >= 1.25 && y <= 1.44 && x > 0.385) ||
      (y >= 0.45 &&
        y < 1.25 &&
        x > 0.415 &&
        !(y > 1.05 && x < 0.445 && z > -0.1 && z < 0.1)) ||
      (y < 0.81 && x > 0.29)
    ) {
      return true;
    }
    // 3. Trailing ankle-length cape curtain & low center front tabard between shins
    if (
      (y < 0.74 && z < -0.155) ||
      (y < 0.92 && z < -0.21) ||
      (y < 1.1 && z < -0.26) ||
      (y < 0.92 && Math.abs(x) > 0.34 && z < -0.04) ||
      (y < 0.64 && Math.abs(x) < 0.095)
    ) {
      return true;
    }
  }
  return false;
}

function fitToHeroProportions(
  x: number,
  y: number,
  z: number,
  kind: 'hero' | 'starter' | 'kings1',
): [number, number, number] {
  if (kind === 'hero') return [x, y, z];

  if (kind === 'starter') {
    const cx = x - 0.008;
    const headProtect = smoothstep(1.53, 1.63, y);
    const scaleX = 0.81 + 0.19 * headProtect;
    const fx = cx * scaleX;
    const fz = z * (0.9 + 0.1 * headProtect) + 0.015 * (1 - headProtect);
    return [fx, y, fz];
  }

  // kings1: fit limb span & torso Z depth cleanly onto Hero landmarks while keeping helmet proportions proud
  const cx = x - 0.006;
  const headProtect = smoothstep(1.53, 1.63, y);
  const legMix = 1 - smoothstep(0.65, 0.95, y);
  const scaleX = (0.8 + 0.04 * legMix) * (1 - headProtect) + headProtect;
  const fx = cx * scaleX;
  const torsoBand = smoothstep(0.55, 0.9, y) * (1 - smoothstep(1.5, 1.64, y));
  const fz = z * (0.86 + 0.14 * headProtect) - 0.055 * torsoBand;
  return [fx, y, fz];
}

function computeSlotSkinWeightsForVertex(
  x: number,
  y: number,
  z: number,
  slot: ArmorVisualSlot,
  idxOut: Uint16Array,
  wtOut: Float32Array,
  vOffset: number,
): void {
  const bIdx = [0, 0, 0, 0];
  const bWt = [0, 0, 0, 0];
  let count = 0;

  const addBone = (bone: number, weight: number) => {
    if (weight <= 0.0005) return;
    for (let k = 0; k < count; k++) {
      if (bIdx[k] === bone) {
        bWt[k] += weight;
        return;
      }
    }
    if (count < 4) {
      bIdx[count] = bone;
      bWt[count] = weight;
      count++;
    } else {
      let minI = 0;
      for (let k = 1; k < 4; k++) {
        if (bWt[k] < bWt[minI]) minI = k;
      }
      if (weight > bWt[minI]) {
        bIdx[minI] = bone;
        bWt[minI] = weight;
      }
    }
  };

  const absX = Math.abs(x);
  const isRight = x >= 0;

  if (slot === 'helm') {
    const headW = smoothstep(1.57, 1.65, y);
    const neckW = (1 - headW) * smoothstep(1.51, 1.57, y);
    const chestW = Math.max(0, 1 - headW - neckW);
    addBone(BONE_HEAD, headW);
    addBone(BONE_NECK, neckW);
    addBone(BONE_CHEST, chestW);
  } else if (slot === 'arms') {
    const shBone = isRight ? BONE_R_SHOULDER : BONE_L_SHOULDER;
    const elBone = isRight ? BONE_R_ELBOW : BONE_L_ELBOW;
    const wrBone = isRight ? BONE_R_WRIST : BONE_L_WRIST;

    // Smooth chest-to-shoulder blend at inner shoulder seam (y >= 1.26); below 1.26, 100% pure arm bones
    const shAttach = 1 - smoothstep(1.26, 1.38, y) * (1 - smoothstep(0.15, 0.23, absX));
    const chestW = 1 - shAttach;
    const shToEl = smoothstep(1.27, 1.11, y);
    const elToWr = smoothstep(1.05, 0.91, y);

    addBone(BONE_CHEST, chestW);
    addBone(shBone, shAttach * (1 - shToEl));
    addBone(elBone, shAttach * shToEl * (1 - elToWr));
    addBone(wrBone, shAttach * elToWr);
  } else if (slot === 'boots') {
    // Center groin & upper thigh cuff blend smoothly to pelvis so left/right legs never stretch across X=0
    const centerAnchor = smoothstep(0.6, 0.72, y) * (1 - smoothstep(0.03, 0.11, absX));
    const topAnchor = smoothstep(0.66, 0.8, y) * 0.45;
    const pelvisW = Math.min(1, Math.max(centerAnchor, topAnchor));
    const legShare = 1 - pelvisW;

    const rightLegFrac = smoothstep(-0.04, 0.04, x);
    const leftLegFrac = 1 - rightLegFrac;
    const kneeBend = smoothstep(0.57, 0.41, y);
    const ankleBend = smoothstep(0.15, 0.05, y);

    addBone(BONE_PELVIS, pelvisW);
    if (leftLegFrac > 0.001) {
      addBone(BONE_L_HIP, legShare * leftLegFrac * (1 - kneeBend));
      addBone(BONE_L_KNEE, legShare * leftLegFrac * kneeBend * (1 - ankleBend));
      addBone(BONE_L_ANKLE, legShare * leftLegFrac * ankleBend);
    }
    if (rightLegFrac > 0.001) {
      addBone(BONE_R_HIP, legShare * rightLegFrac * (1 - kneeBend));
      addBone(BONE_R_KNEE, legShare * rightLegFrac * kneeBend * (1 - ankleBend));
      addBone(BONE_R_ANKLE, legShare * rightLegFrac * ankleBend);
    }
  } else {
    // armor: smooth spine chain + matching shoulder seam blend + gentle lateral tasset follow
    const wWaist = smoothstep(0.89, 1.05, y);
    const wChest = smoothstep(1.07, 1.25, y);
    const wNeck = smoothstep(1.5, 1.59, y) * (1 - smoothstep(0.11, 0.16, absX));

    const shAttach =
      smoothstep(1.26, 1.38, y) * smoothstep(0.15, 0.23, absX) * smoothstep(-0.18, -0.05, z);
    const shBone = isRight ? BONE_R_SHOULDER : BONE_L_SHOULDER;

    const sideClear = smoothstep(0.05, 0.15, absX);
    const hipFollow =
      (1 - smoothstep(0.68, 0.9, y)) * sideClear * smoothstep(-0.16, -0.04, z) * 0.3;
    const hipBone = isRight ? BONE_R_HIP : BONE_L_HIP;

    const core = Math.max(0, 1 - shAttach - hipFollow);
    addBone(shBone, shAttach);
    addBone(hipBone, hipFollow);
    addBone(BONE_PELVIS, core * (1 - wWaist));
    addBone(BONE_WAIST, core * wWaist * (1 - wChest));
    addBone(BONE_CHEST, core * wChest * (1 - wNeck));
    addBone(BONE_NECK, core * wNeck);
  }

  let total = 0;
  for (let k = 0; k < count; k++) total += bWt[k];
  if (total <= 0.0001) {
    bIdx[0] = BONE_PELVIS;
    bWt[0] = 1;
    count = 1;
    total = 1;
  }

  const base = vOffset * 4;
  for (let k = 0; k < 4; k++) {
    idxOut[base + k] = k < count ? bIdx[k] : 0;
    wtOut[base + k] = k < count ? bWt[k] / total : 0;
  }
}

function buildModelTemplateSet(
  gltfScene: THREE.Object3D,
  kind: 'hero' | 'starter' | 'kings1',
): ModelTemplateSet {
  let srcMesh: THREE.Mesh | null = null;
  gltfScene.traverse((obj) => {
    if (!srcMesh && obj instanceof THREE.Mesh && obj.geometry) {
      srcMesh = obj;
    }
  });
  if (!srcMesh) {
    throw new Error(`No mesh found in GLB template for ${kind}`);
  }

  const mesh = srcMesh as THREE.Mesh;
  const geom = mesh.geometry as THREE.BufferGeometry;
  const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uvAttr = geom.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const idxAttr = geom.getIndex();
  if (!posAttr || !idxAttr) {
    throw new Error(`Unsupported unindexed GLB geometry in ${kind}`);
  }

  const preConnectedMask =
    kind === 'starter' ? findLargestConnectedMask(posAttr, idxAttr) : null;

  // Compute exact transformed, aligned, pruned & Hero-fitted coordinates (~1.85m grounded at y=0, facing +Z)
  const vCount = posAttr.count;
  const alignedPos = new Float32Array(vCount * 3);
  const alignedNorm = new Float32Array(vCount * 3);
  const prunedVert = new Uint8Array(vCount);

  const scale = kind === 'starter' ? 1.85 / 1.032 : 1.85 / 1.903;
  const rotY = kind === 'starter' ? 0.307 : kind === 'kings1' ? 0.4 : 0;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const offX = kind === 'starter' ? 0.004 : kind === 'kings1' ? -0.1754 : 0;
  const offY = kind === 'starter' ? 0.521 : kind === 'kings1' ? 0.951 : 0.952;
  const offZ = kind === 'starter' ? 0.0155 : kind === 'kings1' ? -0.033 : 0;

  for (let i = 0; i < vCount; i++) {
    const rx = posAttr.getX(i) + offX;
    const ry = posAttr.getY(i) + offY;
    const rz = posAttr.getZ(i) + offZ;

    const rawX = (rx * cosR + rz * sinR) * scale;
    const rawY = ry * scale;
    const rawZ = (-rx * sinR + rz * cosR) * scale;

    if (preConnectedMask && preConnectedMask[i] === 0) {
      prunedVert[i] = 1;
    } else if (shouldPruneVertex(rawX, rawY, rawZ, kind)) {
      prunedVert[i] = 1;
    }

    const [fx, fy, fz] = fitToHeroProportions(rawX, rawY, rawZ, kind);
    alignedPos[i * 3] = fx;
    alignedPos[i * 3 + 1] = fy;
    alignedPos[i * 3 + 2] = fz;

    if (normAttr) {
      const nx0 = normAttr.getX(i);
      const ny0 = normAttr.getY(i);
      const nz0 = normAttr.getZ(i);
      const nx = nx0 * cosR + nz0 * sinR;
      const ny = ny0;
      const nz = -nx0 * sinR + nz0 * cosR;
      const len = Math.hypot(nx, ny, nz) || 1;
      alignedNorm[i * 3] = nx / len;
      alignedNorm[i * 3 + 1] = ny / len;
      alignedNorm[i * 3 + 2] = nz / len;
    } else {
      alignedNorm[i * 3 + 1] = 1;
    }
  }

  // Remove any tiny disconnected triangle shards created when trimming built-in weapons/shields/capes
  if (kind !== 'hero') {
    const postMask = findLargestConnectedMask(alignedPos, idxAttr, prunedVert);
    for (let i = 0; i < vCount; i++) {
      if (postMask[i] === 0) prunedVert[i] = 1;
    }
  }

  // Partition triangles into the 4 anatomical gear slots
  const slotTris: Record<ArmorVisualSlot, number[]> = {
    helm: [],
    armor: [],
    arms: [],
    boots: [],
  };

  const triIndices = idxAttr.array;
  for (let t = 0; t < triIndices.length; t += 3) {
    const a = triIndices[t];
    const b = triIndices[t + 1];
    const c = triIndices[t + 2];
    if (prunedVert[a] || prunedVert[b] || prunedVert[c]) continue;

    const cx = (alignedPos[a * 3] + alignedPos[b * 3] + alignedPos[c * 3]) / 3;
    const cy = (alignedPos[a * 3 + 1] + alignedPos[b * 3 + 1] + alignedPos[c * 3 + 1]) / 3;
    const cz = (alignedPos[a * 3 + 2] + alignedPos[b * 3 + 2] + alignedPos[c * 3 + 2]) / 3;
    const slot = classifySlot(cx, cy, cz, kind);
    slotTris[slot].push(a, b, c);
  }

  // Compact vertices per slot & compute smooth per-slot 17-bone skinning attributes
  const parts = {} as Record<ArmorVisualSlot, SplitPartTemplate>;
  const vertRemap = new Int32Array(vCount);

  for (const slot of SLOTS) {
    vertRemap.fill(-1);
    const tris = slotTris[slot];
    const usedVerts: number[] = [];
    const newIndices = new Uint32Array(tris.length);

    for (let k = 0; k < tris.length; k++) {
      const origV = tris[k];
      let mapped = vertRemap[origV];
      if (mapped < 0) {
        mapped = usedVerts.length;
        vertRemap[origV] = mapped;
        usedVerts.push(origV);
      }
      newIndices[k] = mapped;
    }

    const uCount = usedVerts.length;
    const posBuf = new Float32Array(uCount * 3);
    const normBuf = new Float32Array(uCount * 3);
    const uvBuf = uvAttr ? new Float32Array(uCount * 2) : null;
    const skinIdxBuf = new Uint16Array(uCount * 4);
    const skinWtBuf = new Float32Array(uCount * 4);

    for (let u = 0; u < uCount; u++) {
      const ov = usedVerts[u];
      const px = alignedPos[ov * 3];
      const py = alignedPos[ov * 3 + 1];
      const pz = alignedPos[ov * 3 + 2];
      posBuf[u * 3] = px;
      posBuf[u * 3 + 1] = py;
      posBuf[u * 3 + 2] = pz;

      normBuf[u * 3] = alignedNorm[ov * 3];
      normBuf[u * 3 + 1] = alignedNorm[ov * 3 + 1];
      normBuf[u * 3 + 2] = alignedNorm[ov * 3 + 2];

      if (uvBuf && uvAttr) {
        uvBuf[u * 2] = uvAttr.getX(ov);
        uvBuf[u * 2 + 1] = uvAttr.getY(ov);
      }

      computeSlotSkinWeightsForVertex(px, py, pz, slot, skinIdxBuf, skinWtBuf, u);
    }

    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute('position', new THREE.BufferAttribute(posBuf, 3));
    partGeo.setAttribute('normal', new THREE.BufferAttribute(normBuf, 3));
    if (uvBuf) {
      partGeo.setAttribute('uv', new THREE.BufferAttribute(uvBuf, 2));
    }
    partGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdxBuf, 4));
    partGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWtBuf, 4));
    partGeo.setIndex(new THREE.BufferAttribute(newIndices, 1));
    partGeo.computeBoundingSphere();

    parts[slot] = { geometry: partGeo };
  }

  // Preserve original textured PBR appearance cleanly inside game HDR lighting
  const rawMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
    | THREE.MeshStandardMaterial
    | undefined;
  if (rawMat?.map) {
    rawMat.map.colorSpace = THREE.SRGBColorSpace;
    rawMat.map.needsUpdate = true;
  }

  const baseMaterial = new THREE.MeshStandardMaterial({
    map: rawMat?.map ?? null,
    normalMap: rawMat?.normalMap ?? null,
    roughnessMap: rawMat?.roughnessMap ?? null,
    metalnessMap: rawMat?.metalnessMap ?? null,
    color: rawMat?.color ? rawMat.color.clone() : new THREE.Color(0xffffff),
    roughness:
      kind === 'hero'
        ? THREE.MathUtils.clamp(rawMat?.roughness ?? 0.65, 0.42, 0.88)
        : THREE.MathUtils.clamp(rawMat?.roughness ?? 0.42, 0.25, 0.78),
    metalness:
      kind === 'hero'
        ? Math.min(rawMat?.metalness ?? 0.15, 0.35)
        : THREE.MathUtils.clamp(rawMat?.metalness ?? 0.68, 0.2, 0.85),
    envMapIntensity: kind === 'hero' ? 0.85 : kind === 'starter' ? 1.05 : 1.25,
    side: THREE.DoubleSide,
  });

  // Dispose raw unmodified source geometry to avoid holding duplicate large buffers
  geom.dispose();

  return { parts, baseMaterial };
}

async function loadTemplatesInternal(
  onProgress?: (pct: number, label: string) => void,
): Promise<LoadedGlbTemplates> {
  const loader = new GLTFLoader();
  const loadOne = (url: string) =>
    new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => reject(err),
      );
    });

  onProgress?.(73, 'กำลังโหลดโมเดลตัวละครและชุดเกราะ 3D...');
  const [heroScene, lv1Scene, lv20Scene] = await Promise.all([
    loadOne(MODEL_PATHS.hero),
    loadOne(MODEL_PATHS.starter),
    loadOne(MODEL_PATHS.kings1),
  ]);

  onProgress?.(76, 'กำลังประกอบชิ้นส่วนชุดเกราะให้พอดีกับตัวละคร...');
  const hero = buildModelTemplateSet(heroScene, 'hero');
  const starter = buildModelTemplateSet(lv1Scene, 'starter');
  const kings1 = buildModelTemplateSet(lv20Scene, 'kings1');

  const kings2Mat = kings1.baseMaterial.clone();
  kings2Mat.emissive.setHex(0x0c4a6e);
  kings2Mat.emissiveIntensity = 0.28;
  kings2Mat.envMapIntensity = 1.4;
  const kings2: ModelTemplateSet = {
    parts: kings1.parts,
    baseMaterial: kings2Mat,
  };

  cachedTemplates = { hero, starter, kings1, kings2 };
  return cachedTemplates;
}

export function areCharacterGlbAssetsReady(): boolean {
  return cachedTemplates !== null;
}

export async function preloadCharacterGlbAssets(
  onProgress?: (pct: number, label: string) => void,
): Promise<void> {
  if (cachedTemplates) return;
  if (!loadPromise) {
    loadPromise = loadTemplatesInternal(onProgress).catch((err) => {
      loadPromise = null;
      throw err;
    });
  }
  await loadPromise;
}

export interface GlbCharacterAttachment {
  applyAppearance: (
    equippedGear: EquippedGearMap,
    armorEquipped: boolean,
    transformed: boolean,
  ) => void;
  syncBonesFromRig: (rig: CharacterRig) => void;
  dispose: () => void;
}

export function createGlbCharacterAttachment(
  rootGroup: THREE.Group,
  _rig: CharacterRig,
  onAttached?: () => void,
): GlbCharacterAttachment {
  const container = new THREE.Group();
  container.name = 'HeroGlbVisualRig';
  rootGroup.add(container);

  let disposed = false;
  let built = false;
  let skeleton: THREE.Skeleton | null = null;
  let bones: THREE.Bone[] = [];
  const ownedMaterials: THREE.Material[] = [];
  let slotMeshes: Record<GlbArmorModelKey, Record<ArmorVisualSlot, THREE.SkinnedMesh>> | null = null;

  let lastGear: EquippedGearMap | null = null;
  let lastArmorEquipped = true;
  let lastTransformed = false;

  const buildInstanceFromTemplates = (templates: LoadedGlbTemplates) => {
    if (disposed || built) return;
    built = true;

    bones = JOINT_DEFS.map((def) => {
      const bone = new THREE.Bone();
      bone.name = `glb_${def.name}`;
      bone.position.set(def.pos[0], def.pos[1], def.pos[2]);
      return bone;
    });

    for (let i = 0; i < JOINT_DEFS.length; i++) {
      const parentIdx = JOINT_DEFS[i].parent;
      if (parentIdx < 0) {
        container.add(bones[i]);
      } else {
        bones[parentIdx].add(bones[i]);
      }
    }

    container.updateMatrixWorld(true);
    skeleton = new THREE.Skeleton(bones);
    skeleton.calculateInverses();

    const meshTable = {} as Record<GlbArmorModelKey, Record<ArmorVisualSlot, THREE.SkinnedMesh>>;
    const keys: GlbArmorModelKey[] = ['hero', 'starter', 'kings1', 'kings2'];

    for (const key of keys) {
      const tpl = templates[key];
      const mat = tpl.baseMaterial.clone();
      ownedMaterials.push(mat);

      const perSlot = {} as Record<ArmorVisualSlot, THREE.SkinnedMesh>;
      for (const slot of SLOTS) {
        const sm = new THREE.SkinnedMesh(tpl.parts[slot].geometry, mat);
        sm.name = `glb_${key}_${slot}`;
        sm.castShadow = true;
        sm.receiveShadow = true;
        sm.frustumCulled = false;
        sm.visible = key === 'hero';
        sm.bind(skeleton, new THREE.Matrix4());
        container.add(sm);
        perSlot[slot] = sm;
      }
      meshTable[key] = perSlot;
    }

    slotMeshes = meshTable;
    if (lastGear) {
      applyVisibility(lastGear, lastArmorEquipped, lastTransformed);
    }
    onAttached?.();
  };

  const applyVisibility = (
    equippedGear: EquippedGearMap,
    armorEquipped: boolean,
    transformed: boolean,
  ) => {
    lastGear = { ...equippedGear };
    lastArmorEquipped = armorEquipped;
    lastTransformed = transformed;

    const table = slotMeshes;
    if (!table) return;

    const keys: GlbArmorModelKey[] = ['hero', 'starter', 'kings1', 'kings2'];
    for (const slot of SLOTS) {
      let activeKey: GlbArmorModelKey = 'hero';
      if (transformed) {
        const piece = equippedGear[slot];
        activeKey = piece === 'none' ? 'kings2' : (piece as ArmorSetTier);
      } else if (armorEquipped && equippedGear[slot] !== 'none') {
        activeKey = equippedGear[slot] as ArmorSetTier;
      }

      for (const k of keys) {
        table[k][slot].visible = k === activeKey;
      }
    }
  };

  if (cachedTemplates) {
    buildInstanceFromTemplates(cachedTemplates);
  } else {
    void preloadCharacterGlbAssets().then(() => {
      if (!disposed && cachedTemplates) {
        buildInstanceFromTemplates(cachedTemplates);
      }
    });
  }

  return {
    applyAppearance: applyVisibility,
    syncBonesFromRig: (rig: CharacterRig) => {
      if (!built || bones.length === 0) return;

      bones[BONE_PELVIS].position.copy(rig.pelvis.position);
      bones[BONE_PELVIS].quaternion.copy(rig.pelvis.quaternion);
      bones[BONE_WAIST].quaternion.copy(rig.waist.quaternion);
      bones[BONE_CHEST].quaternion.copy(rig.chest.quaternion);
      bones[BONE_NECK].quaternion.copy(rig.neck.quaternion);
      bones[BONE_HEAD].quaternion.copy(rig.head.quaternion);

      bones[BONE_L_SHOULDER].quaternion.copy(rig.leftShoulder.quaternion).multiply(_qLeftShoulderOffset);
      bones[BONE_L_ELBOW].quaternion.copy(rig.leftElbow.quaternion);
      bones[BONE_L_WRIST].quaternion.copy(rig.leftWrist.quaternion);

      bones[BONE_R_SHOULDER].quaternion.copy(rig.rightShoulder.quaternion).multiply(_qRightShoulderOffset);
      bones[BONE_R_ELBOW].quaternion.copy(rig.rightElbow.quaternion);
      bones[BONE_R_WRIST].quaternion.copy(rig.rightWrist.quaternion);

      bones[BONE_L_HIP].quaternion.copy(rig.leftHip.quaternion).multiply(_qLeftHipOffset);
      bones[BONE_L_KNEE].quaternion.copy(rig.leftKnee.quaternion);
      bones[BONE_L_ANKLE].quaternion.copy(rig.leftAnkle.quaternion);

      bones[BONE_R_HIP].quaternion.copy(rig.rightHip.quaternion).multiply(_qRightHipOffset);
      bones[BONE_R_KNEE].quaternion.copy(rig.rightKnee.quaternion);
      bones[BONE_R_ANKLE].quaternion.copy(rig.rightAnkle.quaternion);
    },
    dispose: () => {
      disposed = true;
      skeleton?.dispose();
      for (const m of ownedMaterials) {
        m.dispose();
      }
      ownedMaterials.length = 0;
      rootGroup.remove(container);
    },
  };
}
