import * as THREE from 'three';
import type { MapBiome } from './mapData';
import type { QualityLevel } from './settings';
import type { ProceduralTexturePack } from './textures';

export const PLAYABLE_RADIUS = 84;
export const TERRAIN_SIZE = 340;

/**
 * Deterministic multi-octave terrain height function.
 * Keeps the central spawning clearing gentle while raising hills toward the perimeter.
 */
export function groundHeightAt(x: number, z: number, biome: MapBiome = 'heaven_forest'): number {
  const dist = Math.hypot(x, z);

  if (biome === 'village') {
    const wave = Math.sin(x * 0.03) * Math.cos(z * 0.03) * 0.65;
    const flatCenter = THREE.MathUtils.smoothstep(dist, 24, 52);
    let h = wave * flatCenter;
    if (dist > 64) {
      const rim = (dist - 64) / 22;
      h += Math.min(rim * rim * 11, 20);
    }
    return h;
  }

  if (biome === 'demon_cave') {
    const rough = Math.sin(x * 0.065) * Math.cos(z * 0.065) * 0.55 + Math.sin((x - z) * 0.14) * 0.16;
    const centerBlend = THREE.MathUtils.smoothstep(dist, 12, 36);
    let h = rough * (0.2 + 0.8 * centerBlend);
    if (dist > 62) {
      const rim = (dist - 62) / 18;
      h += Math.min(rim * rim * 16, 26);
    }
    return h;
  }

  // Broad rolling hills for heaven_forest & ghost_wasteland
  const wave1 = Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.45;
  const wave2 = Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.068 - 0.5) * 0.48;
  const wave3 = Math.cos((x + z) * 0.14) * 0.14;

  const clearingBlend = THREE.MathUtils.smoothstep(dist, 8, 34);
  let h = (wave1 + wave2 + wave3) * (0.22 + 0.78 * clearingBlend);

  if (biome === 'heaven_forest') {
    const shrineDist = Math.hypot(x, z + 34);
    if (shrineDist < 12) {
      h += THREE.MathUtils.smoothstep(12 - shrineDist, 0, 8) * 0.75;
    }

    // Smoothly grade the Demon Cave terrace (-56, -56) and its SE approach road so stone pavers sit flush without floating
    const caveDist = Math.hypot(x + 56, z + 56);
    if (caveDist < 18) {
      const shelfFlatten = 1 - THREE.MathUtils.smoothstep(caveDist, 7, 18);
      h = THREE.MathUtils.lerp(h, 0.72, shelfFlatten * 0.92);
    }
    const caveU = (x + 56 + (z + 56)) * 0.7071;
    const caveV = Math.abs(x + 56 - (z + 56)) * 0.7071;
    if (caveU >= -6 && caveU <= 23 && caveV < 11) {
      const roadBlendV = 1 - THREE.MathUtils.smoothstep(caveV, 4.2, 11);
      const roadBlendU =
        caveU < 0
          ? 1 - THREE.MathUtils.smoothstep(-caveU, 1, 6)
          : 1 - THREE.MathUtils.smoothstep(caveU, 13, 23);
      const roadTarget = THREE.MathUtils.lerp(0.72, h, THREE.MathUtils.smoothstep(caveU, 8, 23));
      h = THREE.MathUtils.lerp(h, roadTarget, roadBlendV * roadBlendU * 0.9);
    }

    // Smoothly grade the Graveyard entrance (54, -54) and its SW approach corridor
    const graveDist = Math.hypot(x - 54, z + 54);
    if (graveDist < 15) {
      const graveFlatten = 1 - THREE.MathUtils.smoothstep(graveDist, 6, 15);
      h = THREE.MathUtils.lerp(h, 0.45, graveFlatten * 0.88);
    }

    // Mountain ridge rising directly behind the cave mouth toward NW (-X, -Z)
    const nwDiag = (-x - z) * 0.7071; // distance along NW diagonal from (0,0)
    const nwPerp = Math.abs(x - z) * 0.7071;
    if (nwDiag > 82 && nwPerp < 28) {
      const ridgeRise = Math.min(1, (nwDiag - 82) / 22);
      const flankFalloff = 1 - THREE.MathUtils.smoothstep(nwPerp, 10, 28);
      h += ridgeRise * ridgeRise * 16.5 * flankFalloff;
    }
  }

  if (dist > PLAYABLE_RADIUS - 2) {
    const rim = (dist - (PLAYABLE_RADIUS - 2)) / 24;
    const ridgeNoise = 0.7 + 0.3 * Math.sin(Math.atan2(z, x) * 7 + dist * 0.06);
    h += Math.min(rim * rim * 14, 24) * ridgeNoise;
  }

  return h;
}

export function createTerrainMesh(
  textures: ProceduralTexturePack,
  biome: MapBiome = 'heaven_forest',
  playableRadius = PLAYABLE_RADIUS,
): THREE.Mesh {
  const segments = 84;
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tempCol = new THREE.Color();

  const meadowColor = new THREE.Color(
    biome === 'village'
      ? '#74be5e'
      : biome === 'demon_cave'
        ? '#261b22'
        : biome === 'ghost_wasteland'
          ? '#3b3949'
          : '#7ec267',
  );
  const sunlitGrass = new THREE.Color(
    biome === 'village'
      ? '#95d46e'
      : biome === 'demon_cave'
        ? '#452229'
        : biome === 'ghost_wasteland'
          ? '#4e4866'
          : '#9bd672',
  );
  const forestMoss = new THREE.Color(
    biome === 'village'
      ? '#4b8247'
      : biome === 'demon_cave'
        ? '#1a1218'
        : biome === 'ghost_wasteland'
          ? '#262433'
          : '#4f844d',
  );
  const pathStone = new THREE.Color(
    biome === 'village'
      ? '#b3a792'
      : biome === 'demon_cave'
        ? '#5b2322'
        : biome === 'ghost_wasteland'
          ? '#524e5e'
          : '#97917e',
  );
  const ridgeRock = new THREE.Color(
    biome === 'demon_cave'
      ? '#161116'
      : biome === 'ghost_wasteland'
        ? '#23202d'
        : '#616d67',
  );

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z, biome);
    pos.setY(i, y);

    const dist = Math.hypot(x, z);
    tempCol.copy(meadowColor);

    const sunPatch = Math.sin(x * 0.09) * Math.cos(z * 0.09);
    if (sunPatch > 0) {
      tempCol.lerp(sunlitGrass, sunPatch * 0.45);
    }

    const outerFactor = THREE.MathUtils.smoothstep(dist, 30, playableRadius);
    tempCol.lerp(forestMoss, outerFactor * 0.65);

    if (biome === 'village') {
      // Cobblestone town plaza & paths toward houses/portal
      if (dist < 16) {
        const plazaAlpha = 1 - THREE.MathUtils.smoothstep(dist, 10, 16);
        tempCol.lerp(pathStone, plazaAlpha * 0.85);
      }
      if (z < 18 && z > -36 && Math.abs(x) < 3.6) {
        const roadAlpha = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 1.6, 3.6);
        tempCol.lerp(pathStone, roadAlpha * 0.82);
      }
    } else if (biome === 'heaven_forest') {
      const pathCurveX = Math.sin(z * 0.12) * 3.5;
      const distToNorthPath = z < 44 && z > -42 ? Math.abs(x - pathCurveX) : 999;
      if (distToNorthPath < 3.0) {
        const pathAlpha = 1 - THREE.MathUtils.smoothstep(distToNorthPath, 1.0, 3.0);
        tempCol.lerp(pathStone, pathAlpha * 0.68);
      }
      // Clear stone trail branching NW toward the Mountain Cave (-56, -56)
      if (x < -4 && z < -14 && x > -59 && z > -59) {
        const t = THREE.MathUtils.clamp((-x - 6) / 50, 0, 1);
        const lineZ = -24 - t * 32;
        const distCaveTrail = Math.abs(z - lineZ);
        if (distCaveTrail < 3.4) {
          const trailAlpha = 1 - THREE.MathUtils.smoothstep(distCaveTrail, 1.2, 3.4);
          tempCol.lerp(pathStone, trailAlpha * 0.78);
        }
      }
      // Clear stone trail branching NE toward the Deep Forest Graveyard (54, -54)
      if (x > 4 && z < -14 && x < 57 && z > -57) {
        const t = THREE.MathUtils.clamp((x - 6) / 48, 0, 1);
        const lineZ = -24 - t * 30;
        const distGraveTrail = Math.abs(z - lineZ);
        if (distGraveTrail < 3.2) {
          const trailAlpha = 1 - THREE.MathUtils.smoothstep(distGraveTrail, 1.1, 3.2);
          tempCol.lerp(pathStone, trailAlpha * 0.72);
        }
      }
    } else if (biome === 'demon_cave') {
      const fissure = Math.abs(Math.sin(x * 0.16 + z * 0.11));
      if (fissure < 0.14) {
        tempCol.lerp(pathStone, (1 - fissure / 0.14) * 0.55);
      }
    } else if (biome === 'ghost_wasteland') {
      if (Math.abs(x) < 2.8 && z < 40 && z > -38) {
        const roadAlpha = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 1.2, 2.8);
        tempCol.lerp(pathStone, roadAlpha * 0.55);
      }
    }

    if (dist > playableRadius + 2) {
      const rockAlpha = THREE.MathUtils.smoothstep(dist, playableRadius + 2, playableRadius + 24);
      tempCol.lerp(ridgeRock, rockAlpha * 0.82);
    }

    colors[i * 3] = tempCol.r;
    colors[i * 3 + 1] = tempCol.g;
    colors[i * 3 + 2] = tempCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const useStoneBase = biome === 'demon_cave';
  const mat = new THREE.MeshStandardMaterial({
    map: useStoneBase ? textures.stoneRockColor : textures.grassColor,
    bumpMap: useStoneBase ? textures.stoneRockBump : textures.grassBump,
    bumpScale: biome === 'demon_cave' ? 0.52 : 0.36,
    roughnessMap: useStoneBase ? textures.stoneRockRoughness : textures.grassRoughness,
    roughness: biome === 'demon_cave' ? 0.9 : 0.86,
    metalness: biome === 'demon_cave' ? 0.08 : 0.02,
    vertexColors: true,
  });

  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.name = `Terrain_${biome}`;
  return terrain;
}

export interface GrassFieldHandle {
  mesh: THREE.InstancedMesh;
  flowersMesh: THREE.InstancedMesh;
  setQuality: (quality: QualityLevel) => void;
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    monsterPos: THREE.Vector3 | null,
    slashPulse: number,
    freezeScenery?: boolean,
  ) => void;
}

export function createInstancedGrassField(
  isMobile = false,
  biome: MapBiome = 'heaven_forest',
): GrassFieldHandle {
  const bladePositions: number[] = [];
  const bladeNormals: number[] = [];
  const bladeColors: number[] = [];
  const bladeIndices: number[] = [];

  const bladeConfigs = [
    { angle: 0.12, lean: 0.18, h: 0.68, w: 0.105, ox: 0.0, oz: 0.0 },
    { angle: 1.32, lean: 0.22, h: 0.56, w: 0.094, ox: 0.065, oz: 0.035 },
    { angle: 2.55, lean: 0.19, h: 0.74, w: 0.10, ox: -0.055, oz: 0.048 },
    { angle: 3.78, lean: 0.21, h: 0.50, w: 0.088, ox: -0.03, oz: -0.055 },
    { angle: 5.02, lean: 0.17, h: 0.61, w: 0.096, ox: 0.048, oz: -0.04 },
  ];

  let vOffset = 0;
  for (const b of bladeConfigs) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const segs = 2;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = t * b.h;
      const halfW = b.w * Math.pow(1 - t, 0.72) * 0.5;
      const curve = t * t * b.lean;

      const r = THREE.MathUtils.lerp(0.18, 0.76, t);
      const g = THREE.MathUtils.lerp(0.36, 1.0, t);
      const bl = THREE.MathUtils.lerp(0.14, 0.42, t);

      const lx = -halfW;
      const rx = halfW;

      const wxL = b.ox + lx * cos - curve * sin;
      const wzL = b.oz + lx * sin + curve * cos;
      const wxR = b.ox + rx * cos - curve * sin;
      const wzR = b.oz + rx * sin + curve * cos;

      bladePositions.push(wxL, y, wzL, wxR, y, wzR);
      bladeNormals.push(-sin, 0.55, cos, -sin, 0.55, cos);
      bladeColors.push(r, g, bl, r, g, bl);

      if (s < segs) {
        const i0 = vOffset + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        bladeIndices.push(i0, i1, i2, i1, i3, i2);
      }
    }
    vOffset += (segs + 1) * 2;
  }

  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladePositions, 3));
  tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bladeNormals, 3));
  tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors, 3));
  tuftGeo.setIndex(bladeIndices);
  tuftGeo.computeVertexNormals();

  const uWindTime = { value: 0 };
  const uPlayerPos = { value: new THREE.Vector3(0, 0, 12) };
  const uMonsterPos = { value: new THREE.Vector3(999, 0, 999) };
  const uSlashPulse = { value: 0 };

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.66,
    metalness: 0.04,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uWindTime;
    shader.uniforms.uPlayerPos = uPlayerPos;
    shader.uniforms.uMonsterPos = uMonsterPos;
    shader.uniforms.uSlashPulse = uSlashPulse;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform vec3 uPlayerPos;
        uniform vec3 uMonsterPos;
        uniform float uSlashPulse;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 instPos = instanceMatrix[3].xyz;
        float tipMask = clamp(position.y / 0.72, 0.0, 1.0);
        float tipBend = tipMask * tipMask;

        float swayX = sin(uWindTime * 2.2 + instPos.x * 0.22 + instPos.z * 0.17) * 0.16
                    + cos(uWindTime * 3.8 + instPos.x * 0.45 + instPos.z * 0.31) * 0.06;
        float swayZ = cos(uWindTime * 1.9 + instPos.z * 0.25 - instPos.x * 0.15) * 0.10;

        vec2 toInstP = instPos.xz - uPlayerPos.xz;
        float distP = length(toInstP);
        float distFade = 1.0 - smoothstep(38.0, 54.0, distP);
        if (distFade <= 0.001) {
          transformed = vec3(0.0);
        } else {
          float partRadius = 1.65 + uSlashPulse * 1.55;
          float partStrength = smoothstep(partRadius, 0.18, distP) * (0.74 + uSlashPulse * 0.58);
          vec2 dirP = distP > 0.001 ? toInstP / distP : vec2(1.0, 0.0);

          vec2 toInstM = instPos.xz - uMonsterPos.xz;
          float distM = length(toInstM);
          float partM = smoothstep(1.55, 0.2, distM) * 0.65;
          vec2 dirM = distM > 0.001 ? toInstM / distM : vec2(0.0, 1.0);

          vec3 worldPush = vec3(
            swayX + dirP.x * partStrength + dirM.x * partM,
            0.0,
            swayZ + dirP.y * partStrength + dirM.y * partM
          );

          vec3 axX = instanceMatrix[0].xyz;
          vec3 axZ = instanceMatrix[2].xyz;
          float localPushX = dot(worldPush, axX) / max(dot(axX, axX), 0.0001);
          float localPushZ = dot(worldPush, axZ) / max(dot(axZ, axZ), 0.0001);

          transformed.x += localPushX * tipBend;
          transformed.z += localPushZ * tipBend;
          float squash = clamp(partStrength + partM, 0.0, 1.0);
          transformed.y *= (1.0 - squash * 0.45 * tipMask) * distFade;
        }`,
      );
  };

  // No green grass inside demon_cave; sparser cursed grass in ghost_wasteland; clear village cobbles
  const baseCount =
    biome === 'demon_cave'
      ? 0
      : biome === 'ghost_wasteland'
        ? (isMobile ? 4200 : 7500)
        : biome === 'village'
          ? (isMobile ? 6500 : 11000)
          : (isMobile ? 10500 : 18000);

  const mesh = new THREE.InstancedMesh(tuftGeo, grassMat, Math.max(1, baseCount));
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;
  let attempts = 0;

  while (placed < baseCount && attempts < baseCount * 3) {
    attempts++;
    const r = Math.sqrt(Math.random()) * (PLAYABLE_RADIUS + 8);
    const theta = Math.random() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    if (biome === 'village') {
      if (Math.hypot(x, z) < 15.5) continue;
      if (z < 18 && z > -36 && Math.abs(x) < 3.4) continue;
    } else if (biome === 'heaven_forest') {
      if (Math.hypot(x, z + 34) < 5.6) continue;
      if (Math.hypot(x + 56, z + 56) < 11.5 || Math.hypot(x - 54, z + 54) < 8.5) continue;
      const pathCurveX = Math.sin(z * 0.12) * 3.5;
      if (z < 10 && z > -38 && Math.abs(x - pathCurveX) < 1.35 && Math.random() < 0.72) {
        continue;
      }
      if (x < -4 && z < -14 && x > -58 && z > -58) {
        const t = THREE.MathUtils.clamp((-x - 6) / 50, 0, 1);
        if (Math.abs(z - (-24 - t * 32)) < 2.4 && Math.random() < 0.85) continue;
      }
      if (x > 4 && z < -14 && x < 56 && z > -56) {
        const t = THREE.MathUtils.clamp((x - 6) / 48, 0, 1);
        if (Math.abs(z - (-24 - t * 30)) < 2.2 && Math.random() < 0.82) continue;
      }
    }

    const y = groundHeightAt(x, z, biome);
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const scaleXZ = 0.88 + Math.random() * 0.62;
    const scaleY = (biome === 'ghost_wasteland' ? 0.58 : 0.74) + Math.random() * 0.8;
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);

    if (biome === 'ghost_wasteland') {
      tint.setHSL(0.72 + (Math.random() - 0.5) * 0.08, 0.16 + Math.random() * 0.14, 0.22 + Math.random() * 0.14);
    } else {
      const hueShift = 0.27 + (Math.random() - 0.5) * 0.075;
      const sat = 0.48 + Math.random() * 0.24;
      const light = 0.36 + Math.random() * 0.21;
      tint.setHSL(hueShift, sat, light);
    }
    mesh.setColorAt(placed, tint);
    placed++;
  }

  mesh.count = placed;
  mesh.visible = placed > 0;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  const flowerGeo = new THREE.OctahedronGeometry(0.11, 0);
  flowerGeo.scale(1.2, 0.55, 1.2);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    emissive: biome === 'demon_cave' ? 0xef4444 : biome === 'ghost_wasteland' ? 0x9333ea : 0x224438,
    emissiveIntensity: biome === 'demon_cave' || biome === 'ghost_wasteland' ? 1.15 : 0.45,
  });

  const flowerCount =
    biome === 'demon_cave'
      ? (isMobile ? 90 : 140)
      : biome === 'ghost_wasteland'
        ? (isMobile ? 140 : 220)
        : (isMobile ? 280 : 460);

  const flowersMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette =
    biome === 'demon_cave'
      ? [new THREE.Color('#ef4444'), new THREE.Color('#f97316'), new THREE.Color('#fb7185')]
      : biome === 'ghost_wasteland'
        ? [new THREE.Color('#c084fc'), new THREE.Color('#5eead4'), new THREE.Color('#a78bfa')]
        : [
            new THREE.Color('#fef08a'),
            new THREE.Color('#a5f3fc'),
            new THREE.Color('#fbcfe8'),
            new THREE.Color('#ffffff'),
            new THREE.Color('#c4b5fd'),
          ];

  for (let i = 0; i < flowerCount; i++) {
    const r = (biome === 'village' ? 16 : 3) + Math.sqrt(Math.random()) * (PLAYABLE_RADIUS - 18);
    const theta = Math.random() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const y = groundHeightAt(x, z, biome);
    dummy.position.set(x, y + 0.26 + Math.random() * 0.16, z);
    dummy.rotation.set(Math.random() * 0.3, Math.random() * Math.PI * 2, Math.random() * 0.3);
    dummy.scale.setScalar(0.75 + Math.random() * 0.65);
    dummy.updateMatrix();
    flowersMesh.setMatrixAt(i, dummy.matrix);
    flowersMesh.setColorAt(i, flowerPalette[i % flowerPalette.length]);
  }
  flowersMesh.instanceMatrix.needsUpdate = true;
  if (flowersMesh.instanceColor) flowersMesh.instanceColor.needsUpdate = true;
  flowersMesh.computeBoundingSphere();

  let windClock = 0;

  return {
    mesh,
    flowersMesh,
    setQuality: (quality: QualityLevel) => {
      if (quality === 'low') {
        mesh.visible = false;
        mesh.count = 0;
        flowersMesh.visible = false;
        flowersMesh.count = 0;
      } else if (quality === 'medium') {
        mesh.visible = placed > 0;
        mesh.count = Math.min(placed, isMobile ? 4200 : 7200);
        flowersMesh.visible = true;
        flowersMesh.count = Math.min(flowerCount, isMobile ? 140 : 240);
      } else {
        mesh.visible = placed > 0;
        mesh.count = placed;
        flowersMesh.visible = true;
        flowersMesh.count = flowerCount;
      }
    },
    update: (
      dt: number,
      playerPos: THREE.Vector3,
      monsterPos: THREE.Vector3 | null,
      slashPulse: number,
      freezeScenery = false,
    ) => {
      if (!mesh.visible && !flowersMesh.visible) return;
      if (!freezeScenery) {
        windClock += dt;
      }
      uWindTime.value = windClock;
      uPlayerPos.value.copy(playerPos);
      if (monsterPos) {
        uMonsterPos.value.copy(monsterPos);
      } else {
        uMonsterPos.value.set(999, 0, 999);
      }
      uSlashPulse.value = slashPulse;
    },
  };
}
