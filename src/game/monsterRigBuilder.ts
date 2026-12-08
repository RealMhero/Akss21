import * as THREE from 'three';
import type { MonsterArchetype, MonsterTierStats } from './progression';
import type { ProceduralTexturePack } from './textures';

export type RigCategory = 'biped' | 'quadruped' | 'spider' | 'worm' | 'flyer';

export interface BuiltMonsterRig {
  category: RigCategory;
  scaleRoot: THREE.Group;
  pelvis: THREE.Group;
  waist: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  tail1: THREE.Group;
  tail2: THREE.Group;
  tail3: THREE.Group;
  spiderLegs: THREE.Group[];
  wormSegments: THREE.Group[];
  leftClawGlow: THREE.Sprite;
  rightClawGlow: THREE.Sprite;
  skinMat: THREE.MeshStandardMaterial;
  bossCoreMat: THREE.MeshStandardMaterial | null;
  swipeCoreColor: [number, number, number];
  swipeEdgeColor: [number, number, number];
  attackLightHex: number;
}

function createLatheLimb(profile: Array<[number, number]>, segments = 10): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function getColorsForArchetype(arch: MonsterArchetype): {
  skin: number;
  accent: number;
  eye: number;
  swipeCore: [number, number, number];
  swipeEdge: [number, number, number];
  lightHex: number;
} {
  switch (arch) {
    case 'leopard':
      return { skin: 0xd99b38, accent: 0x3f2a14, eye: 0xfef08a, swipeCore: [1.4, 1.1, 0.45], swipeEdge: [0.9, 0.45, 0.1], lightHex: 0xf59e0b };
    case 'bear':
      return { skin: 0x6b4428, accent: 0x3b2314, eye: 0xfbbf24, swipeCore: [1.3, 0.85, 0.35], swipeEdge: [0.75, 0.28, 0.08], lightHex: 0xd97706 };
    case 'stag':
      return { skin: 0x5c2b3b, accent: 0x1e131e, eye: 0xd8b4fe, swipeCore: [1.2, 0.55, 1.5], swipeEdge: [0.65, 0.15, 0.95], lightHex: 0xc084fc };
    case 'treant':
      return { skin: 0x4b3828, accent: 0x22c55e, eye: 0x4ade80, swipeCore: [0.65, 1.55, 0.55], swipeEdge: [0.15, 0.85, 0.25], lightHex: 0x4ade80 };
    case 'bat':
      return { skin: 0x4a2033, accent: 0x7f1d1d, eye: 0xfb7185, swipeCore: [1.45, 0.35, 0.55], swipeEdge: [0.85, 0.08, 0.22], lightHex: 0xf43f5e };
    case 'spider':
      return { skin: 0x261c33, accent: 0x9333ea, eye: 0xef4444, swipeCore: [1.2, 0.45, 1.45], swipeEdge: [0.6, 0.1, 0.9], lightHex: 0xa855f7 };
    case 'worm':
      return { skin: 0x585c34, accent: 0x84cc16, eye: 0xd9f99d, swipeCore: [1.1, 1.5, 0.35], swipeEdge: [0.45, 0.8, 0.1], lightHex: 0x84cc16 };
    case 'bone_fiend':
      return { skin: 0xd6cfc2, accent: 0xf97316, eye: 0xff5a1f, swipeCore: [1.85, 0.65, 0.22], swipeEdge: [1.1, 0.15, 0.05], lightHex: 0xf97316 };
    case 'skeleton':
      return { skin: 0xd8d3c8, accent: 0x475569, eye: 0x38bdf8, swipeCore: [0.85, 1.25, 1.55], swipeEdge: [0.25, 0.55, 0.95], lightHex: 0x94a3b8 };
    case 'shaman':
      return { skin: 0x3b1f4a, accent: 0xd946ef, eye: 0xf0abfc, swipeCore: [1.45, 0.45, 1.65], swipeEdge: [0.7, 0.1, 0.95], lightHex: 0xc026d3 };
    case 'spirit':
      return { skin: 0x164e63, accent: 0x2dd4bf, eye: 0x99f6e4, swipeCore: [0.45, 1.55, 1.45], swipeEdge: [0.1, 0.85, 0.95], lightHex: 0x2dd4bf };
    case 'giant':
      return { skin: 0x6b1d24, accent: 0x1e293b, eye: 0xfef08a, swipeCore: [1.95, 0.48, 0.2], swipeEdge: [1.2, 0.05, 0.1], lightHex: 0xef4444 };
  }
}

export function buildMonsterRig(
  stats: MonsterTierStats,
  textures: ProceduralTexturePack,
  track: <T extends { dispose: () => void }>(item: T) => T,
): BuiltMonsterRig {
  const arch = stats.archetype;
  const palette = getColorsForArchetype(arch);

  const scaleRoot = new THREE.Group();
  scaleRoot.scale.setScalar(stats.scale);

  const pelvis = new THREE.Group();
  const waist = new THREE.Group();
  const chest = new THREE.Group();
  const head = new THREE.Group();
  const leftShoulder = new THREE.Group();
  const leftElbow = new THREE.Group();
  const rightShoulder = new THREE.Group();
  const rightElbow = new THREE.Group();
  const leftHip = new THREE.Group();
  const leftKnee = new THREE.Group();
  const rightHip = new THREE.Group();
  const rightKnee = new THREE.Group();
  const leftWing = new THREE.Group();
  const rightWing = new THREE.Group();
  const tail1 = new THREE.Group();
  const tail2 = new THREE.Group();
  const tail3 = new THREE.Group();
  const spiderLegs: THREE.Group[] = [];
  const wormSegments: THREE.Group[] = [];

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      map: arch === 'leopard' || arch === 'bear' || arch === 'stag'
        ? textures.gryphonFur
        : arch === 'bone_fiend' || arch === 'skeleton'
          ? textures.bossSkullFace
          : stats.isBoss
            ? textures.bossSkin
            : textures.demonSkin,
      color: palette.skin,
      roughness: arch === 'spirit' ? 0.38 : 0.66,
      metalness: stats.isBoss ? 0.18 : 0.06,
      transparent: arch === 'spirit',
      opacity: arch === 'spirit' ? 0.88 : 1.0,
    }),
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.accent,
      roughness: 0.48,
      metalness: 0.35,
    }),
  );

  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.eye,
      emissive: palette.eye,
      emissiveIntensity: 2.1,
      roughness: 0.2,
    }),
  );

  const clawMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.32,
      metalness: 0.45,
    }),
  );

  const boneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe7dfd1,
      roughness: 0.48,
      metalness: 0.12,
    }),
  );

  let bossCoreMat: THREE.MeshStandardMaterial | null = null;
  if (stats.isBoss || arch === 'treant' || arch === 'shaman' || arch === 'spirit') {
    bossCoreMat = track(
      new THREE.MeshStandardMaterial({
        color: palette.eye,
        emissive: palette.lightHex,
        emissiveIntensity: 2.0,
        roughness: 0.25,
      }),
    );
  }

  const addEyes = (targetHead: THREE.Group, xSpread: number, yPos: number, zPos: number, size = 0.028) => {
    const eyeGeo = track(new THREE.SphereGeometry(size, 8, 6));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * xSpread, yPos, zPos);
      targetHead.add(eye);
    }
  };

  let category: RigCategory = 'biped';

  if (arch === 'leopard' || arch === 'bear' || arch === 'stag') {
    category = 'quadruped';
    pelvis.position.set(0, 0.78, 0);
    scaleRoot.add(pelvis);

    const bodyLen = arch === 'leopard' ? 0.92 : arch === 'bear' ? 0.98 : 0.88;
    const bodyRad = arch === 'bear' ? 0.28 : arch === 'leopard' ? 0.19 : 0.21;
    const torsoGeo = track(new THREE.CapsuleGeometry(bodyRad, bodyLen * 0.55, 6, 12));
    torsoGeo.rotateX(Math.PI / 2);
    const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
    torsoMesh.castShadow = true;
    pelvis.add(torsoMesh);

    if (arch === 'leopard') {
      // Dark leopard spots along back
      const spotGeo = track(new THREE.SphereGeometry(0.045, 6, 5));
      spotGeo.scale(1.1, 0.35, 1.1);
      for (let i = 0; i < 8; i++) {
        const spot = new THREE.Mesh(spotGeo, accentMat);
        const side = i % 2 === 0 ? -1 : 1;
        spot.position.set(side * (0.08 + (i % 3) * 0.03), 0.17, -0.25 + i * 0.08);
        pelvis.add(spot);
      }
    }

    pelvis.add(waist);
    waist.position.set(0, 0.04, 0.24);
    waist.add(chest);
    chest.position.set(0, 0.05, 0.16);

    // Neck + Quadruped Head
    head.position.set(0, arch === 'stag' ? 0.24 : 0.12, arch === 'stag' ? 0.16 : 0.14);
    chest.add(head);

    const skull = new THREE.Mesh(
      track(new THREE.BoxGeometry(arch === 'bear' ? 0.28 : 0.20, arch === 'bear' ? 0.24 : 0.18, 0.26)),
      skinMat,
    );
    skull.position.set(0, 0.05, 0.10);
    skull.castShadow = true;
    const snout = new THREE.Mesh(
      track(new THREE.BoxGeometry(arch === 'bear' ? 0.16 : 0.12, 0.11, 0.16)),
      arch === 'bear' ? accentMat : skinMat,
    );
    snout.position.set(0, 0.01, 0.25);
    head.add(skull, snout);
    addEyes(head, arch === 'bear' ? 0.085 : 0.065, 0.09, 0.22, 0.026);

    if (arch === 'leopard') {
      const earGeo = track(new THREE.ConeGeometry(0.045, 0.10, 5));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, accentMat);
        ear.position.set(side * 0.075, 0.17, 0.04);
        ear.rotation.z = side * -0.28;
        head.add(ear);
      }
    } else if (arch === 'bear') {
      const earGeo = track(new THREE.SphereGeometry(0.055, 8, 6));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.position.set(side * 0.11, 0.18, 0.04);
        head.add(ear);
      }
    } else if (arch === 'stag') {
      // Towering branching demon antlers
      for (const side of [-1, 1]) {
        const mainAntler = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.032, 0.56, 6)), boneMat);
        mainAntler.position.set(side * 0.13, 0.34, 0.0);
        mainAntler.rotation.z = side * -0.42;
        mainAntler.rotation.x = -0.22;
        const fork1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.02, 0.28, 5)), boneMat);
        fork1.position.set(side * 0.21, 0.44, 0.08);
        fork1.rotation.z = side * -0.15;
        fork1.rotation.x = 0.45;
        const fork2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.018, 0.24, 5)), boneMat);
        fork2.position.set(side * 0.24, 0.52, -0.06);
        fork2.rotation.z = side * -0.65;
        head.add(mainAntler, fork1, fork2);
      }
    }

    // 4 Articulated Legs (front = shoulders, rear = hips)
    const legR = arch === 'bear' ? 0.078 : 0.052;
    const legH = 0.72;
    const legGeo = track(new THREE.CylinderGeometry(legR, legR * 0.72, legH, 8));
    const pawGeo = track(new THREE.BoxGeometry(legR * 2.1, 0.08, legR * 2.5));

    leftShoulder.position.set(-0.16, -0.04, 0.05);
    chest.add(leftShoulder);
    const fl = new THREE.Mesh(legGeo, skinMat);
    fl.position.y = -legH * 0.5;
    const flPaw = new THREE.Mesh(pawGeo, clawMat);
    flPaw.position.set(0, -legH, 0.03);
    leftShoulder.add(fl, flPaw, leftElbow);

    rightShoulder.position.set(0.16, -0.04, 0.05);
    chest.add(rightShoulder);
    const fr = new THREE.Mesh(legGeo, skinMat);
    fr.position.y = -legH * 0.5;
    const frPaw = new THREE.Mesh(pawGeo, clawMat);
    frPaw.position.set(0, -legH, 0.03);
    rightShoulder.add(fr, frPaw, rightElbow);

    leftHip.position.set(-0.15, -0.02, -0.32);
    pelvis.add(leftHip);
    const bl = new THREE.Mesh(legGeo, skinMat);
    bl.position.y = -legH * 0.5;
    const blPaw = new THREE.Mesh(pawGeo, clawMat);
    blPaw.position.set(0, -legH, 0.03);
    leftHip.add(bl, blPaw, leftKnee);

    rightHip.position.set(0.15, -0.02, -0.32);
    pelvis.add(rightHip);
    const br = new THREE.Mesh(legGeo, skinMat);
    br.position.y = -legH * 0.5;
    const brPaw = new THREE.Mesh(pawGeo, clawMat);
    brPaw.position.set(0, -legH, 0.03);
    rightHip.add(br, brPaw, rightKnee);

    // Tail
    tail1.position.set(0, 0.06, -0.44);
    pelvis.add(tail1);
    const tailLen = arch === 'leopard' ? 0.58 : 0.18;
    const tMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.042, tailLen, 6)), skinMat);
    tMesh.rotation.x = Math.PI * 0.35;
    tMesh.position.set(0, -0.08, -tailLen * 0.4);
    tail1.add(tMesh, tail2);
    tail2.add(tail3);
  } else if (arch === 'bat') {
    category = 'flyer';
    pelvis.position.set(0, 1.38, 0);
    scaleRoot.add(pelvis);
    pelvis.add(waist);
    waist.add(chest);

    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 12, 10)), skinMat);
    body.scale.set(0.95, 1.25, 0.85);
    body.castShadow = true;
    chest.add(body);

    head.position.set(0, 0.30, 0.05);
    chest.add(head);
    const batHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), skinMat);
    head.add(batHead);
    addEyes(head, 0.055, 0.03, 0.12, 0.026);
    const earGeo = track(new THREE.ConeGeometry(0.055, 0.24, 5));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, accentMat);
      ear.position.set(side * 0.1, 0.17, 0);
      ear.rotation.z = side * -0.32;
      head.add(ear);
    }

    const wingMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.demonWing,
        color: 0x7f1d1d,
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0);
    wShape.lineTo(0.55, 0.38);
    wShape.lineTo(1.12, 0.15);
    wShape.quadraticCurveTo(0.84, -0.18, 0.62, -0.44);
    wShape.quadraticCurveTo(0.42, -0.22, 0.25, -0.42);
    wShape.closePath();
    const wGeo = track(new THREE.ShapeGeometry(wShape, 6));

    leftWing.position.set(-0.14, 0.12, -0.05);
    const lw = new THREE.Mesh(wGeo, wingMat);
    lw.scale.x = -1;
    leftWing.add(lw);
    rightWing.position.set(0.14, 0.12, -0.05);
    const rw = new THREE.Mesh(wGeo, wingMat);
    rightWing.add(rw);
    chest.add(leftWing, rightWing);

    // Claw feet & arms placeholders
    chest.add(leftShoulder, rightShoulder);
    leftShoulder.add(leftElbow);
    rightShoulder.add(rightElbow);
    pelvis.add(leftHip, rightHip, tail1);
    leftHip.add(leftKnee);
    rightHip.add(rightKnee);
    tail1.add(tail2);
    tail2.add(tail3);
  } else if (arch === 'spider') {
    category = 'spider';
    pelvis.position.set(0, 0.56, 0);
    scaleRoot.add(pelvis);
    pelvis.add(waist);
    waist.add(chest);

    const thorax = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 12, 10)), skinMat);
    thorax.scale.set(1.05, 0.75, 1.15);
    thorax.castShadow = true;
    const abdomen = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 12, 10)), accentMat);
    abdomen.scale.set(1.0, 0.88, 1.32);
    abdomen.position.set(0, 0.14, -0.52);
    abdomen.castShadow = true;
    chest.add(thorax, abdomen);

    head.position.set(0, 0.04, 0.26);
    chest.add(head);
    addEyes(head, 0.075, 0.05, 0.05, 0.025);
    addEyes(head, 0.032, 0.08, 0.07, 0.02);
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(track(new THREE.ConeGeometry(0.032, 0.18, 5)), clawMat);
      fang.rotation.x = Math.PI * 0.75;
      fang.position.set(side * 0.075, -0.06, 0.12);
      head.add(fang);
    }

    // 8 Articulated Arachnid Legs (4 per side)
    const upperLegGeo = track(new THREE.CylinderGeometry(0.036, 0.028, 0.48, 6));
    const lowerLegGeo = track(new THREE.CylinderGeometry(0.028, 0.014, 0.62, 6));
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      const idx = i % 4;
      const legRoot = new THREE.Group();
      legRoot.position.set(side * 0.22, -0.04, 0.18 - idx * 0.14);
      legRoot.rotation.y = side * (0.65 - idx * 0.42);
      chest.add(legRoot);

      const upper = new THREE.Mesh(upperLegGeo, skinMat);
      upper.rotation.z = side * 0.75;
      upper.position.set(side * 0.19, 0.16, 0);
      const lower = new THREE.Mesh(lowerLegGeo, clawMat);
      lower.rotation.z = side * -0.35;
      lower.position.set(side * 0.44, -0.08, 0);
      legRoot.add(upper, lower);
      spiderLegs.push(legRoot);
    }

    chest.add(leftShoulder, rightShoulder);
    leftShoulder.add(leftElbow);
    rightShoulder.add(rightElbow);
    pelvis.add(leftHip, rightHip, tail1);
    leftHip.add(leftKnee);
    rightHip.add(rightKnee);
    tail1.add(tail2);
    tail2.add(tail3);
  } else if (arch === 'worm') {
    category = 'worm';
    pelvis.position.set(0, 0.15, 0);
    scaleRoot.add(pelvis);

    // Towering 5-segment armored giant cavern worm
    let parentGrp: THREE.Group = pelvis;
    for (let s = 0; s < 5; s++) {
      const segGrp = new THREE.Group();
      segGrp.position.set(0, s === 0 ? 0.15 : 0.34, s === 0 ? 0 : 0.04);
      parentGrp.add(segGrp);
      const rad = 0.34 - s * 0.035;
      const segMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(rad * 0.94, rad, 0.38, 12)), skinMat);
      segMesh.castShadow = true;
      const ridge = new THREE.Mesh(track(new THREE.TorusGeometry(rad * 1.02, 0.035, 6, 12)), accentMat);
      ridge.rotation.x = Math.PI / 2;
      ridge.position.y = 0.12;
      segGrp.add(segMesh, ridge);
      wormSegments.push(segGrp);
      parentGrp = segGrp;
    }

    parentGrp.add(waist);
    waist.add(chest);
    head.position.set(0, 0.25, 0.08);
    chest.add(head);

    const maw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.20, 0.26, 12, 1, true)), accentMat);
    maw.rotation.x = Math.PI * 0.38;
    maw.position.set(0, 0.06, 0.12);
    head.add(maw);
    const toothGeo = track(new THREE.ConeGeometry(0.025, 0.12, 5));
    for (let t = 0; t < 8; t++) {
      const a = (t / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, boneMat);
      tooth.position.set(Math.cos(a) * 0.17, 0.06 + Math.sin(a) * 0.17, 0.22);
      tooth.rotation.x = Math.PI * 0.45;
      head.add(tooth);
    }

    chest.add(leftShoulder, rightShoulder);
    leftShoulder.add(leftElbow);
    rightShoulder.add(rightElbow);
    pelvis.add(leftHip, rightHip, tail1);
    leftHip.add(leftKnee);
    rightHip.add(rightKnee);
    tail1.add(tail2);
    tail2.add(tail3);
  } else {
    // 'biped' & hovering 'spirit' (treant, bone_fiend, skeleton, shaman, spirit, giant)
    category = arch === 'spirit' ? 'flyer' : 'biped';
    pelvis.position.set(0, arch === 'spirit' ? 1.15 : 0.94, 0);
    scaleRoot.add(pelvis);

    const torsoWidth = arch === 'giant' ? 1.32 : arch === 'treant' ? 1.24 : arch === 'skeleton' ? 0.85 : 1.08;
    const pelvisMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16 * torsoWidth, 0.14 * torsoWidth, 0.22, 10)),
      skinMat,
    );
    pelvis.add(pelvisMesh);

    waist.position.set(0, 0.14, 0);
    pelvis.add(waist);
    const abMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.15 * torsoWidth, 0.14 * torsoWidth, 0.22, 10)),
      arch === 'skeleton' || arch === 'bone_fiend' ? boneMat : skinMat,
    );
    abMesh.position.y = 0.10;
    waist.add(abMesh);

    chest.position.set(0, 0.22, 0);
    waist.add(chest);
    const chestGeo = track(
      createLatheLimb([
        [0.16 * torsoWidth, 0.0],
        [0.21 * torsoWidth, 0.12],
        [0.23 * torsoWidth, 0.22],
        [0.18 * torsoWidth, 0.30],
        [0.09, 0.34],
      ], 12),
    );
    const chestMesh = new THREE.Mesh(chestGeo, skinMat);
    chestMesh.castShadow = true;
    chest.add(chestMesh);

    if (bossCoreMat) {
      const coreOrb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.095, 0)), bossCoreMat);
      coreOrb.position.set(0, 0.15, 0.16 * torsoWidth);
      chest.add(coreOrb);
    }

    if (arch === 'bone_fiend' || arch === 'skeleton') {
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(track(new THREE.TorusGeometry(0.16 * torsoWidth, 0.016, 6, 12, Math.PI * 0.9)), boneMat);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = -Math.PI * 0.45;
        rib.position.set(0, 0.08 + r * 0.07, 0.02);
        chest.add(rib);
      }
    }

    if (arch === 'treant') {
      // Branch crown and moss leaves on chest
      const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 }));
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2;
        const branch = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.048, 0.42, 6)), skinMat);
        branch.position.set(Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.16);
        branch.rotation.z = -Math.cos(a) * 0.55;
        branch.rotation.x = Math.sin(a) * 0.4;
        const leaf = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.14, 0)), leafMat);
        leaf.position.set(Math.cos(a) * 0.32, 0.58, Math.sin(a) * 0.22);
        chest.add(branch, leaf);
      }
    }

    // Head
    head.position.set(0, 0.38, 0.02);
    chest.add(head);
    const skull = new THREE.Mesh(
      track(new THREE.SphereGeometry(arch === 'giant' ? 0.15 : 0.125, 12, 10)),
      arch === 'bone_fiend' || arch === 'skeleton' ? boneMat : skinMat,
    );
    skull.position.y = 0.11;
    skull.castShadow = true;
    head.add(skull);
    addEyes(head, 0.05, 0.12, 0.115, 0.024);

    if (arch === 'shaman') {
      const hood = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, 0.32, 8)), accentMat);
      hood.position.set(0, 0.20, -0.02);
      head.add(hood);
    } else if (arch === 'giant' || arch === 'bone_fiend') {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.036, 0.34, 6)), boneMat);
        horn.position.set(side * 0.13, 0.26, 0);
        horn.rotation.z = side * -0.52;
        head.add(horn);
      }
    }

    // Arms
    const armRadius = arch === 'giant' ? 0.085 : arch === 'skeleton' ? 0.035 : 0.056;
    const armMat = arch === 'bone_fiend' || arch === 'skeleton' ? boneMat : skinMat;
    const buildBipedArm = (side: -1 | 1, shoulder: THREE.Group, elbow: THREE.Group) => {
      shoulder.position.set(side * (0.24 * torsoWidth), 0.25, 0);
      chest.add(shoulder);
      const pauldron = new THREE.Mesh(track(new THREE.SphereGeometry(armRadius * 1.45, 8, 6)), accentMat);
      const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(armRadius, armRadius * 0.85, 0.28, 8)), armMat);
      upper.position.y = -0.14;
      shoulder.add(pauldron, upper);

      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);
      const lower = new THREE.Mesh(track(new THREE.CylinderGeometry(armRadius * 0.85, armRadius * 0.7, 0.26, 8)), armMat);
      lower.position.y = -0.13;
      elbow.add(lower);

      if (side === 1 && (arch === 'giant' || arch === 'bone_fiend' || arch === 'skeleton' || arch === 'shaman')) {
        const staffOrSword = new THREE.Group();
        staffOrSword.position.set(0, -0.26, 0.04);
        staffOrSword.rotation.x = Math.PI * 0.44;
        elbow.add(staffOrSword);
        const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.024, 0.82, 6)), accentMat);
        shaft.position.y = 0.36;
        staffOrSword.add(shaft);
        if (arch === 'shaman') {
          const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.08, 0)), eyeMat);
          orb.position.y = 0.82;
          staffOrSword.add(orb);
        } else {
          const blade = new THREE.Mesh(track(new THREE.ConeGeometry(0.068, 0.65, 4)), accentMat);
          blade.scale.set(0.35, 1, 1.3);
          blade.position.y = 0.68;
          staffOrSword.add(blade);
        }
      }
    };

    buildBipedArm(-1, leftShoulder, leftElbow);
    buildBipedArm(1, rightShoulder, rightElbow);

    // Legs (or spectral wisp tail for 'spirit')
    if (arch === 'spirit') {
      const wispTail = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.92, 10)), skinMat);
      wispTail.rotation.x = Math.PI;
      wispTail.position.y = -0.38;
      pelvis.add(wispTail, leftHip, rightHip);
      leftHip.add(leftKnee);
      rightHip.add(rightKnee);
    } else {
      const legMat = arch === 'bone_fiend' || arch === 'skeleton' ? boneMat : skinMat;
      const legR = arch === 'giant' ? 0.095 : arch === 'skeleton' ? 0.038 : 0.068;
      const buildBipedLeg = (side: -1 | 1, hip: THREE.Group, knee: THREE.Group) => {
        hip.position.set(side * (0.12 * torsoWidth), -0.04, 0);
        pelvis.add(hip);
        const thigh = new THREE.Mesh(track(new THREE.CylinderGeometry(legR, legR * 0.84, 0.42, 8)), legMat);
        thigh.position.y = -0.21;
        hip.add(thigh);
        knee.position.set(0, -0.42, 0);
        hip.add(knee);
        const shin = new THREE.Mesh(track(new THREE.CylinderGeometry(legR * 0.84, legR * 0.68, 0.42, 8)), legMat);
        shin.position.y = -0.21;
        const foot = new THREE.Mesh(track(new THREE.BoxGeometry(legR * 1.8, 0.07, 0.20)), clawMat);
        foot.position.set(0, -0.44, 0.04);
        knee.add(shin, foot);
      };
      buildBipedLeg(-1, leftHip, leftKnee);
      buildBipedLeg(1, rightHip, rightKnee);
    }

    chest.add(leftWing, rightWing);
    pelvis.add(tail1);
    tail1.add(tail2);
    tail2.add(tail3);
  }

  // Claw / attack glow sprites
  const makeClawGlow = () => {
    const mat = track(
      new THREE.SpriteMaterial({
        map: textures.sparkSprite,
        color: palette.lightHex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const sp = new THREE.Sprite(mat);
    sp.position.set(0, -0.28, 0.05);
    sp.scale.setScalar(stats.isBoss ? 0.85 : 0.56);
    return sp;
  };
  const leftClawGlow = makeClawGlow();
  const rightClawGlow = makeClawGlow();
  leftElbow.add(leftClawGlow);
  rightElbow.add(rightClawGlow);

  return {
    category,
    scaleRoot,
    pelvis,
    waist,
    chest,
    head,
    leftShoulder,
    leftElbow,
    rightShoulder,
    rightElbow,
    leftHip,
    leftKnee,
    rightHip,
    rightKnee,
    leftWing,
    rightWing,
    tail1,
    tail2,
    tail3,
    spiderLegs,
    wormSegments,
    leftClawGlow,
    rightClawGlow,
    skinMat,
    bossCoreMat,
    swipeCoreColor: palette.swipeCore,
    swipeEdgeColor: palette.swipeEdge,
    attackLightHex: palette.lightHex,
  };
}
