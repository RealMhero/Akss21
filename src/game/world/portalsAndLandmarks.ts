import * as THREE from 'three';
import type { LandmarkDef, PortalDef, WorldMapData } from '../mapData';
import { groundHeightAt } from '../terrain';
import type { ProceduralTexturePack } from '../textures';
import type {
  PortalRuntime,
  TrackDisposableFn,
  WalkablePlatform,
  WorldCollider,
} from './types';

export interface PortalsAndLandmarksController {
  portals: PortalRuntime[];
  update: (dt: number, sceneryClock: number) => void;
}

function localToWorldXZ(
  originX: number,
  originZ: number,
  rotY: number,
  lx: number,
  lz: number,
): [number, number] {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [originX + lx * cos + lz * sin, originZ - lx * sin + lz * cos];
}

function createFloatingLabelTexture(
  title: string,
  accentHex: string,
  subtitle?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = subtitle ? 124 : 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(14, 10, 484, canvas.height - 20, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(title, 256, subtitle ? 44 : 49);

  if (subtitle) {
    ctx.font = 'bold 21px sans-serif';
    ctx.fillStyle = accentHex;
    ctx.fillText(subtitle, 256, 86);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildPortalsAndLandmarks(
  scene: THREE.Scene,
  textures: ProceduralTexturePack,
  mapData: WorldMapData,
  colliders: WorldCollider[],
  platforms: WalkablePlatform[],
  track: TrackDisposableFn,
): PortalsAndLandmarksController {
  const biome = mapData.biome;

  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.castleStoneColor,
      bumpMap: textures.castleStoneBump,
      bumpScale: 0.28,
      color: biome === 'demon_cave' ? 0x452d31 : biome === 'ghost_wasteland' ? 0x524c66 : 0xaab4b0,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );

  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.barkColor,
      color: 0x6f4a2e,
      roughness: 0.88,
    }),
  );

  const plasterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xece3d0,
      roughness: 0.82,
    }),
  );

  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b3a2e,
      roughness: 0.72,
    }),
  );

  const windowGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }),
  );

  const darkRockMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stoneRockColor,
      bumpMap: textures.stoneRockBump,
      bumpScale: 0.58,
      color: 0x4a3d42,
      roughness: 0.92,
      metalness: 0.06,
    }),
  );

  const mountainCliffMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.stoneRockColor,
      bumpMap: textures.stoneRockBump,
      bumpScale: 0.62,
      color: 0x595257,
      roughness: 0.93,
      metalness: 0.04,
    }),
  );

  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262933,
      roughness: 0.45,
      metalness: 0.78,
    }),
  );

  const lanternGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );

  for (const lm of mapData.landmarks) {
    buildSingleLandmark(
      scene,
      lm,
      biome,
      colliders,
      platforms,
      track,
      {
        stoneMat,
        woodMat,
        plasterMat,
        roofMat,
        windowGlowMat,
        darkRockMat,
        mountainCliffMat,
        ironMat,
        lanternGlowMat,
      },
    );
  }

  if (biome === 'demon_cave') {
    const caveCeilingMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.stoneRockColor,
        color: 0x1e1318,
        roughness: 0.95,
        side: THREE.BackSide,
      }),
    );
    const domeGeo = track(new THREE.SphereGeometry(96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48));
    const dome = new THREE.Mesh(domeGeo, caveCeilingMat);
    dome.position.y = -4;
    scene.add(dome);
  }

  const portalSpinners: Array<{ ring: THREE.Mesh; disc: THREE.Mesh; baseHex: number }> = [];
  const portals: PortalRuntime[] = [];

  for (const pDef of mapData.portals) {
    const pRuntime = buildPortalGate(scene, pDef, biome, colliders, track, stoneMat, portalSpinners);
    portals.push(pRuntime);
  }

  return {
    portals,
    update: (dt: number, sceneryClock: number) => {
      for (let i = 0; i < portalSpinners.length; i++) {
        const sp = portalSpinners[i];
        sp.ring.rotation.z = sceneryClock * 1.45;
        const pulse = 0.88 + Math.sin(sceneryClock * 3.4 + i) * 0.14;
        sp.disc.scale.setScalar(pulse);
        (sp.disc.material as THREE.MeshBasicMaterial).opacity = 0.68 + Math.sin(sceneryClock * 4.2 + i) * 0.2;
        if (dt > 0) {
          sp.ring.rotation.y = Math.sin(sceneryClock * 1.1 + i) * 0.08;
        }
      }
    },
  };
}

function buildSingleLandmark(
  scene: THREE.Scene,
  lm: LandmarkDef,
  biome: WorldMapData['biome'],
  colliders: WorldCollider[],
  platforms: WalkablePlatform[],
  track: TrackDisposableFn,
  mats: {
    stoneMat: THREE.MeshStandardMaterial;
    woodMat: THREE.MeshStandardMaterial;
    plasterMat: THREE.MeshStandardMaterial;
    roofMat: THREE.MeshStandardMaterial;
    windowGlowMat: THREE.MeshStandardMaterial;
    darkRockMat: THREE.MeshStandardMaterial;
    mountainCliffMat: THREE.MeshStandardMaterial;
    ironMat: THREE.MeshStandardMaterial;
    lanternGlowMat: THREE.MeshStandardMaterial;
  },
): void {
  const gy = groundHeightAt(lm.x, lm.z, biome);
  const g = new THREE.Group();
  g.position.set(lm.x, gy, lm.z);
  g.rotation.y = lm.rotY;
  scene.add(g);

  if (lm.kind === 'village_house') {
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.5, 5.8)), mats.stoneMat);
    plinth.position.y = 0.25;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 3.8, 5.2)), mats.plasterMat);
    body.position.y = 2.4;
    body.castShadow = true;
    body.receiveShadow = true;

    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(5.1, 2.8, 4)), mats.roofMat);
    roof.position.y = 5.65;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;

    const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 2.2, 0.25)), mats.woodMat);
    door.position.set(0, 1.55, 2.65);

    const winL = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.95, 0.22)), mats.windowGlowMat);
    winL.position.set(-1.75, 2.55, 2.64);
    const winR = winL.clone();
    winR.position.x = 1.75;

    const chimney = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 2.4, 0.85)), mats.stoneMat);
    chimney.position.set(1.9, 5.8, -1.2);

    g.add(plinth, body, roof, door, winL, winR, chimney);
    colliders.push({ x: lm.x, z: lm.z, radius: 4.1 });
    return;
  }

  if (lm.kind === 'village_fountain') {
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(4.6, 5.1, 0.65, 20)), mats.stoneMat);
    base.position.y = 0.32;
    base.receiveShadow = true;
    const waterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.15,
      }),
    );
    const water = new THREE.Mesh(track(new THREE.CylinderGeometry(4.0, 4.0, 0.15, 20)), waterMat);
    water.position.y = 0.62;
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 1.15, 3.2, 12)), mats.stoneMat);
    spire.position.y = 1.8;
    const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.68, 0)), waterMat);
    orb.position.y = 3.95;
    g.add(base, water, spire, orb);
    platforms.push({ kind: 'cylinder', x: lm.x, z: lm.z, radius: 4.6, topY: gy + 0.65 });
    colliders.push({ x: lm.x, z: lm.z, radius: 1.35 });
    return;
  }

  if (lm.kind === 'corner_cave') {
    // 1. Towering Mountain Cliffside Mass backing & flanking the recessed Cave Mouth
    const cliffCrags: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; colRad: number }> = [
      // Massive central mountain peak behind the cave
      { x: 0, y: 8.5, z: -10.5, sx: 11.5, sy: 12.0, sz: 8.5, ry: 0.25, colRad: 7.5 },
      { x: -6.8, y: 6.5, z: -8.2, sx: 7.5, sy: 9.2, sz: 7.2, ry: 0.85, colRad: 5.5 },
      { x: 6.8, y: 6.8, z: -8.0, sx: 7.8, sy: 9.5, sz: 7.2, ry: -0.65, colRad: 5.5 },
      // Jagged high spire crown
      { x: -2.4, y: 14.5, z: -12.5, sx: 5.5, sy: 9.0, sz: 5.2, ry: 0.4, colRad: 0 },
      { x: 3.1, y: 13.8, z: -12.0, sx: 5.0, sy: 8.2, sz: 4.8, ry: -0.5, colRad: 0 },
      // Flanking cliff walls framing the open entrance corridor (leaving |x| < 3.6 clear!)
      { x: -6.4, y: 3.2, z: -2.6, sx: 4.6, sy: 5.8, sz: 5.2, ry: 0.4, colRad: 3.6 },
      { x: 6.4, y: 3.2, z: -2.6, sx: 4.6, sy: 5.8, sz: 5.2, ry: -0.4, colRad: 3.6 },
      { x: -8.8, y: 2.4, z: 2.2, sx: 4.0, sy: 4.2, sz: 4.4, ry: 1.1, colRad: 3.2 },
      { x: 8.8, y: 2.4, z: 2.2, sx: 4.0, sy: 4.2, sz: 4.4, ry: -1.1, colRad: 3.2 },
    ];

    const cragGeo = track(new THREE.DodecahedronGeometry(1.0, 1));
    for (let i = 0; i < cliffCrags.length; i++) {
      const c = cliffCrags[i];
      const mesh = new THREE.Mesh(cragGeo, i < 5 ? mats.mountainCliffMat : mats.darkRockMat);
      mesh.position.set(c.x, c.y, c.z);
      mesh.scale.set(c.sx, c.sy, c.sz);
      mesh.rotation.set(0.08, c.ry, 0.05);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
      if (c.colRad > 0) {
        const [wx, wz] = localToWorldXZ(lm.x, lm.z, lm.rotY, c.x, c.z);
        colliders.push({ x: wx, z: wz, radius: c.colRad });
      }
    }

    // 2. Sculpted Rocky Cave Mouth Arch, Side Ribs, & Hanging Stalactites
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(track(new THREE.CylinderGeometry(1.25, 1.85, 5.4, 7)), mats.darkRockMat);
      jamb.position.set(side * 3.7, 2.6, 0.6);
      jamb.rotation.z = side * 0.14;
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      g.add(jamb);
      const [wx, wz] = localToWorldXZ(lm.x, lm.z, lm.rotY, side * 3.85, 0.6);
      colliders.push({ x: wx, z: wz, radius: 1.45 });
    }

    const browRock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(2.6, 1)), mats.darkRockMat);
    browRock.position.set(0, 6.2, 0.1);
    browRock.scale.set(2.4, 0.95, 1.75);
    browRock.castShadow = true;
    g.add(browRock);

    const stalactiteGeo = track(new THREE.ConeGeometry(0.32, 1.35, 6));
    for (const sx of [-2.2, -1.1, 0.0, 1.2, 2.3]) {
      const fang = new THREE.Mesh(stalactiteGeo, mats.darkRockMat);
      fang.rotation.x = Math.PI;
      fang.position.set(sx, 4.95 - Math.abs(sx) * 0.14, 1.25);
      fang.scale.setScalar(0.8 + (Math.abs(sx) < 0.5 ? 0.3 : 0));
      g.add(fang);
    }

    // 3. Recessed Deep Dark Cavern Interior Tunnel
    const darkAbyssMat = track(new THREE.MeshBasicMaterial({ color: 0x060205, side: THREE.DoubleSide }));
    const tunnelBack = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 5.6, 1.4)), darkAbyssMat);
    tunnelBack.position.set(0, 2.7, -3.4);
    const tunnelRoof = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.8, 4.8)), darkAbyssMat);
    tunnelRoof.position.set(0, 5.35, -1.5);
    const tunnelLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 5.4, 4.8)), darkAbyssMat);
    tunnelLeft.position.set(-3.35, 2.7, -1.5);
    const tunnelRight = tunnelLeft.clone();
    tunnelRight.position.x = 3.35;
    g.add(tunnelBack, tunnelRoof, tunnelLeft, tunnelRight);

    // 4. Glowing Crimson Magma Crystals & Clear Entrance Stone Walkway + Flanking Braziers
    const emberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf87171,
        emissive: 0xef4444,
        emissiveIntensity: 2.1,
        roughness: 0.25,
      }),
    );
    const brazierFlameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 2.4,
        roughness: 0.2,
      }),
    );

    const crystalOffsets: Array<[number, number, number, number]> = [
      [-3.1, 4.1, 1.5, 0.9],
      [3.1, 4.1, 1.5, 0.9],
      [-4.2, 1.8, 2.1, 1.15],
      [4.2, 1.8, 2.1, 1.15],
    ];
    for (const [cx, cy, cz, sc] of crystalOffsets) {
      const crys = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.58, 0)), emberMat);
      crys.scale.set(0.6 * sc, 1.65 * sc, 0.6 * sc);
      crys.position.set(cx, cy, cz);
      crys.rotation.z = cx < 0 ? 0.25 : -0.25;
      g.add(crys);
    }

    // Stone entrance threshold & paving slabs guiding player straight into the cave portal
    const slabMat = mats.stoneMat;
    for (let s = 0; s < 5; s++) {
      const slabZ = 2.0 + s * 3.1;
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(5.2 - s * 0.15, 0.18, 2.2)), slabMat);
      slab.position.set(0, 0.06, slabZ);
      slab.receiveShadow = true;
      g.add(slab);
    }

    // 3 Pairs of Towering Glowing Torch Braziers flanking the Cave Road
    for (const zOff of [4.2, 9.6, 15.0]) {
      for (const side of [-1, 1]) {
        const bx = side * 3.85;
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.48, 2.6, 6)), mats.stoneMat);
        post.position.set(bx, 1.3, zOff);
        post.castShadow = true;
        const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.28, 0.42, 8)), mats.ironMat);
        bowl.position.set(bx, 2.75, zOff);
        const flame = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 0)), brazierFlameMat);
        flame.scale.set(0.8, 1.55, 0.8);
        flame.position.set(bx, 3.25, zOff);
        g.add(post, bowl, flame);

        const [wx, wz] = localToWorldXZ(lm.x, lm.z, lm.rotY, bx, zOff);
        colliders.push({ x: wx, z: wz, radius: 0.65 });
      }
    }

    // Cave Entrance Overhead Guide Signpost at the start of the lit walkway
    const signBannerTex = track(
      createFloatingLabelTexture('ทางเข้าถ้ำปีศาจ', '#f87171', 'มอนสเตอร์ Lv.18–31'),
    );
    const signSprite = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: signBannerTex,
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    signSprite.position.set(0, 7.6, 2.8);
    signSprite.scale.set(6.4, 1.55, 1);
    g.add(signSprite);

    const caveMouthLight = new THREE.PointLight(0xf97316, 4.5, 22, 1.6);
    caveMouthLight.position.set(0, 4.2, 4.5);
    g.add(caveMouthLight);
    return;
  }

  if (lm.kind === 'corner_graveyard') {
    // Deep Forest Graveyard stone gatehouse, wrought-iron arch, paved walkway & spectral lanterns
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 5.2, 1.15)), mats.stoneMat);
      pillar.position.set(side * 3.6, 2.6, -0.4);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.95, 1.25, 4)), mats.ironMat);
      cap.position.set(side * 3.6, 5.8, -0.4);
      cap.rotation.y = Math.PI / 4;
      const lantern = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.38, 0)), mats.lanternGlowMat);
      lantern.position.set(side * 3.6, 3.7, 0.45);
      g.add(pillar, cap, lantern);
      const [wx, wz] = localToWorldXZ(lm.x, lm.z, lm.rotY, side * 3.6, -0.4);
      colliders.push({ x: wx, z: wz, radius: 0.9 });
    }
    const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 0.65, 0.7)), mats.ironMat);
    lintel.position.set(0, 5.0, -0.4);
    g.add(lintel);

    // Graveyard approach stone slabs & flanking spectral lantern posts
    for (let s = 0; s < 4; s++) {
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.16, 2.1)), mats.stoneMat);
      slab.position.set(0, 0.05, 2.0 + s * 3.0);
      slab.receiveShadow = true;
      g.add(slab);
    }
    for (const zOff of [4.8, 10.2]) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.24, 2.8, 6)), mats.ironMat);
        post.position.set(side * 3.2, 1.4, zOff);
        const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.32, 0)), mats.lanternGlowMat);
        orb.position.set(side * 3.2, 3.05, zOff);
        g.add(post, orb);
        const [wx, wz] = localToWorldXZ(lm.x, lm.z, lm.rotY, side * 3.2, zOff);
        colliders.push({ x: wx, z: wz, radius: 0.45 });
      }
    }

    const graveOffsets: Array<[number, number, number]> = [
      [-5.6, 1.8, 0.14],
      [-5.2, -3.4, -0.18],
      [5.5, 1.6, -0.12],
      [5.1, -3.2, 0.2],
      [-2.2, -4.8, 0.08],
      [2.4, -4.6, -0.1],
    ];
    for (const [gx, gz, tilt] of graveOffsets) {
      const stone = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.65, 0.32)), mats.stoneMat);
      stone.position.set(gx, 0.8, gz);
      stone.rotation.z = tilt;
      stone.castShadow = true;
      g.add(stone);
    }

    const graveSignTex = track(
      createFloatingLabelTexture('สุสานป่าลึก (ป่าร้างวิญญาณ)', '#c084fc', 'มอนสเตอร์ Lv.36–50'),
    );
    const graveSign = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: graveSignTex,
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    graveSign.position.set(0, 7.2, 1.6);
    graveSign.scale.set(6.4, 1.55, 1);
    g.add(graveSign);
    return;
  }

  if (lm.kind === 'cave_pillar') {
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 2.2, 16, 8)), mats.darkRockMat);
    pillar.position.y = 7.5;
    pillar.castShadow = true;
    const veinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf87171,
        emissive: 0xdc2626,
        emissiveIntensity: 1.5,
      }),
    );
    const vein = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.65, 0)), veinMat);
    vein.scale.set(0.6, 1.9, 0.6);
    vein.position.set(1.2, 2.2, 0);
    g.add(pillar, vein);
    colliders.push({ x: lm.x, z: lm.z, radius: 2.0 });
    return;
  }

  // ghost_crypt
  const obelisk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 1.0, 4.6, 4)), mats.stoneMat);
  obelisk.position.y = 2.3;
  obelisk.castShadow = true;
  const wisp = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.4, 0)), mats.lanternGlowMat);
  wisp.position.set(0, 5.1, 0);
  const tomb = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.7, 0.36)), mats.stoneMat);
  tomb.position.set(1.9, 0.8, 0.9);
  tomb.rotation.z = -0.12;
  g.add(obelisk, wisp, tomb);
  colliders.push({ x: lm.x, z: lm.z, radius: 1.1 });
}

function buildPortalGate(
  scene: THREE.Scene,
  pDef: PortalDef,
  biome: WorldMapData['biome'],
  colliders: WorldCollider[],
  track: TrackDisposableFn,
  stoneMat: THREE.MeshStandardMaterial,
  portalSpinners: Array<{ ring: THREE.Mesh; disc: THREE.Mesh; baseHex: number }>,
): PortalRuntime {
  const gy = groundHeightAt(pDef.x, pDef.z, biome);
  const rotY = pDef.rotY ?? 0;
  const group = new THREE.Group();
  group.position.set(pDef.x, gy, pDef.z);
  group.rotation.y = rotY;
  scene.add(group);

  const colorNum = Number.parseInt(pDef.colorHex.replace('#', ''), 16) || 0x38bdf8;

  const dais = new THREE.Mesh(track(new THREE.CylinderGeometry(2.7, 3.0, 0.25, 20)), stoneMat);
  dais.position.y = 0.12;
  dais.receiveShadow = true;
  group.add(dais);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 4.2, 0.65)), stoneMat);
    pillar.position.set(side * 2.1, 2.1, 0);
    pillar.castShadow = true;
    group.add(pillar);
    const [wx, wz] = localToWorldXZ(pDef.x, pDef.z, rotY, side * 2.1, 0);
    colliders.push({ x: wx, z: wz, radius: 0.5 });
  }

  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color: colorNum,
      emissive: colorNum,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    }),
  );
  const portalRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.75, 0.14, 10, 32)), ringMat);
  portalRing.position.y = 2.25;
  group.add(portalRing);

  const discMat = track(
    new THREE.MeshBasicMaterial({
      color: colorNum,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const portalDisc = new THREE.Mesh(track(new THREE.CircleGeometry(1.58, 28)), discMat);
  portalDisc.position.y = 2.25;
  group.add(portalDisc);

  const light = new THREE.PointLight(colorNum, 3.8, 13, 2);
  light.position.set(0, 2.4, 0.6);
  group.add(light);

  const labelTex = track(createFloatingLabelTexture(`ประตูวาป: ${pDef.label}`, pDef.colorHex));
  const labelMat = track(
    new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 4.95, 0);
  labelSprite.scale.set(4.8, 0.9, 1);
  group.add(labelSprite);

  portalSpinners.push({ ring: portalRing, disc: portalDisc, baseHex: colorNum });

  return {
    def: pDef,
    position: new THREE.Vector3(pDef.x, gy, pDef.z),
    group,
  };
}
