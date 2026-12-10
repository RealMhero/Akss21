import * as THREE from 'three';
import type { ProceduralTexturePack } from '../textures';
import {
  buildCircleLightningRibbon,
  buildCrescentRibbonGeo,
  buildLightningRibbon,
  createAuraVeilShaderMaterial,
  createBladeAuraShaderMaterial,
  createGripLightningRingMaterial,
  createHeaterShieldShape,
  createLatheLimb,
  createSlashShaderMaterial,
  createThrustConeShaderMaterial,
  createTransformBeamShaderMaterial,
  createVolumetricFeatherGeo,
  sculptHeadGeometry,
} from './geometry';
import type {
  BareSlotMeshes,
  CharacterBuildResult,
  CircleLightningSlot,
  Kings2Ornaments,
  LightningRibbonSlot,
  SlotMeshes,
} from './types';

export function buildCharacterRig(
  group: THREE.Group,
  textures: ProceduralTexturePack,
): CharacterBuildResult {
  const disposables: Array<{ dispose: () => void }> = [];
  const armorMeshes: THREE.Object3D[] = [];
  const bareMeshes: THREE.Object3D[] = [];
  const slotMeshes: SlotMeshes = {
    helm: [],
    armor: [],
    arms: [],
    boots: [],
    ring: [],
    neck: [],
    sword: [],
    bow: [],
  };
  const bareSlotMeshes: BareSlotMeshes = {
    helm: [],
    armor: [],
    arms: [],
    boots: [],
  };
  const kings2Ornaments: Kings2Ornaments = {
    helm: [],
    armor: [],
    arms: [],
    boots: [],
  };
  const seraphicMeshes: THREE.Object3D[] = [];
  const baseSwordMeshes: THREE.Object3D[] = [];
  const seraphicSwordMeshes: THREE.Object3D[] = [];
  const baseBowMeshes: THREE.Object3D[] = [];
  const seraphicBowMeshes: THREE.Object3D[] = [];
  const lightningRibbons: LightningRibbonSlot[] = [];
  const circleLightningRibbons: CircleLightningSlot[] = [];

  const featherWindUniforms = {
    uTime: { value: 0 },
    uWingFlow: { value: 1 },
  };

  // Skin, Hair & Redesigned Normal-Form Starter Outfit Materials
  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.skinDetail,
    color: 0xf4ccb0,
    roughness: 0.62,
    metalness: 0.02,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0xdca583,
    roughness: 0.66,
    metalness: 0.03,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.faceMap,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    map: textures.hairMap,
    color: 0x5c4230,
    roughness: 0.84,
    metalness: 0.04,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    map: textures.shortsFabric,
    color: 0x263244,
    roughness: 0.84,
    metalness: 0.06,
  });
  const starterTunicMat = new THREE.MeshStandardMaterial({
    map: textures.capeCloth,
    color: 0x2a3b52,
    roughness: 0.82,
    metalness: 0.05,
  });
  const starterTrimMat = new THREE.MeshStandardMaterial({
    color: 0xc29b54,
    roughness: 0.48,
    metalness: 0.45,
  });
  const starterTrouserMat = new THREE.MeshStandardMaterial({
    map: textures.shortsFabric,
    color: 0x1e2430,
    roughness: 0.86,
    metalness: 0.04,
  });
  const starterBootMat = new THREE.MeshStandardMaterial({
    color: 0x4b3120,
    roughness: 0.72,
    metalness: 0.08,
  });

  // Knight Armor & Weapon PBR Materials (Independent Per-Slot Clones)
  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.armorSteel,
    bumpMap: textures.armorBump,
    bumpScale: 0.08,
    color: 0xc2cbd4,
    roughness: 0.28,
    metalness: 0.82,
  });
  const helmTrimMat = steelMat.clone();
  helmTrimMat.side = THREE.DoubleSide;
  const darkSteelMat = new THREE.MeshStandardMaterial({
    map: textures.armorSteel,
    color: 0x6f7782,
    roughness: 0.36,
    metalness: 0.78,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb88b4a,
    roughness: 0.32,
    metalness: 0.84,
  });
  const chainmailMat = new THREE.MeshStandardMaterial({
    map: textures.chainmail,
    bumpMap: textures.chainmailBump,
    bumpScale: 0.14,
    color: 0x9aa2ad,
    roughness: 0.45,
    metalness: 0.72,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x633e26,
    roughness: 0.76,
    metalness: 0.06,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    map: textures.capeCloth,
    color: 0x827364,
    roughness: 0.88,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const shieldWoodMat = new THREE.MeshStandardMaterial({
    map: textures.shieldWood,
    color: 0x9e714c,
    roughness: 0.78,
    metalness: 0.05,
  });
  const shieldFaceMat = new THREE.MeshStandardMaterial({
    map: textures.shieldFiligree,
    color: 0x9099a4,
    roughness: 0.34,
    metalness: 0.76,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3eb,
    roughness: 0.16,
    metalness: 0.94,
  });

  // Independent per-slot materials so each piece tier renders independently
  const helmSteelMat = steelMat.clone();
  const helmBronzeMat = bronzeMat.clone();
  const armorSteelMat = steelMat.clone();
  const armorDarkMat = darkSteelMat.clone();
  const armorChainMat = chainmailMat.clone();
  const armorBronzeMat = bronzeMat.clone();
  const armorCapeMat = capeMat.clone();
  const armsSteelMat = steelMat.clone();
  const armsDarkMat = darkSteelMat.clone();
  const armsChainMat = chainmailMat.clone();
  const armsBronzeMat = bronzeMat.clone();
  const bootsSteelMat = steelMat.clone();
  const bootsDarkMat = darkSteelMat.clone();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.24,
    metalness: 0.88,
  });
  const neckMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.82,
  });
  const swordBladeMat = bladeMat.clone();
  const swordGuardMat = bronzeMat.clone();
  const shieldBodyMat = shieldFaceMat.clone();
  const bowStaveMat = shieldWoodMat.clone();
  const bowTrimMat = bronzeMat.clone();

  const slashTrailMat = createSlashShaderMaterial();
  const bashTrailMat = createThrustConeShaderMaterial();

  disposables.push(
    skinMat,
    jointMat,
    faceMat,
    hairMat,
    shortsMat,
    starterTunicMat,
    starterTrimMat,
    starterTrouserMat,
    starterBootMat,
    steelMat,
    helmTrimMat,
    darkSteelMat,
    bronzeMat,
    chainmailMat,
    leatherMat,
    capeMat,
    shieldWoodMat,
    shieldFaceMat,
    bladeMat,
    helmSteelMat,
    helmBronzeMat,
    armorSteelMat,
    armorDarkMat,
    armorChainMat,
    armorBronzeMat,
    armorCapeMat,
    armsSteelMat,
    armsDarkMat,
    armsChainMat,
    armsBronzeMat,
    bootsSteelMat,
    bootsDarkMat,
    ringMat,
    neckMat,
    swordBladeMat,
    swordGuardMat,
    shieldBodyMat,
    bowStaveMat,
    bowTrimMat,
    slashTrailMat,
    bashTrailMat,
  );

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const asArmor = <T extends THREE.Object3D>(obj: T): T => {
    armorMeshes.push(obj);
    return obj;
  };
  const asSlotArmor = <T extends THREE.Object3D>(
    slot: keyof SlotMeshes,
    obj: T,
  ): T => {
    armorMeshes.push(obj);
    slotMeshes[slot].push(obj);
    return obj;
  };
  const asBare = <T extends THREE.Object3D>(obj: T): T => {
    bareMeshes.push(obj);
    return obj;
  };
  const asBareSlot = <T extends THREE.Object3D>(
    slot: keyof BareSlotMeshes,
    obj: T,
  ): T => {
    bareMeshes.push(obj);
    bareSlotMeshes[slot].push(obj);
    return obj;
  };
  const asKings2Orn = <T extends THREE.Object3D>(
    slot: keyof Kings2Ornaments,
    obj: T,
  ): T => {
    kings2Ornaments[slot].push(obj);
    return obj;
  };

  // Contact shadow grounding disc at feet
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.3, 1.3));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  disposables.push(shadowMat);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.03;
  group.add(contactShadow);

  // =========================================================================
  // PELVIS & WAIST BELT / TASSETS / TABARD
  // =========================================================================
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.95, 0);
  group.add(pelvis);

  const pelvisGeo = trackGeo(
    createLatheLimb(
      [
        [0.01, -0.09],
        [0.145, -0.05],
        [0.162, 0.02],
        [0.155, 0.11],
        [0.142, 0.15],
        [0.01, 0.15],
      ],
      20,
    ),
  );
  pelvisGeo.scale(1.1, 1, 0.78);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  const beltGroup = asSlotArmor('armor', new THREE.Group());
  pelvis.add(beltGroup);

  const mailSkirtGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.214, 0.24, 20, 1, true));
  mailSkirtGeo.scale(1.14, 1, 0.84);
  const mailSkirt = new THREE.Mesh(mailSkirtGeo, armorChainMat);
  mailSkirt.position.y = 0.02;
  mailSkirt.castShadow = true;
  beltGroup.add(mailSkirt);

  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.162, 0.166, 0.072, 20));
  beltGeo.scale(1.11, 1, 0.81);
  const beltMesh = new THREE.Mesh(beltGeo, leatherMat);
  beltMesh.position.y = 0.115;
  beltMesh.castShadow = true;
  beltGroup.add(beltMesh);

  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.068, 0.028)), armorSteelMat);
  buckle.position.set(0, 0.115, 0.132);
  beltGroup.add(buckle);

  const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.085, 0.075)), leatherMat);
  pouch.position.set(0.185, 0.07, 0.04);
  pouch.rotation.z = -0.18;
  beltGroup.add(pouch);

  const daggerGroup = new THREE.Group();
  daggerGroup.position.set(-0.18, 0.05, -0.05);
  daggerGroup.rotation.set(0.35, 0.15, 0.28);
  const scabbard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.24, 6)), leatherMat);
  scabbard.rotation.x = Math.PI;
  scabbard.position.y = -0.1;
  const daggerGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.014, 0.02)), armorBronzeMat);
  daggerGuard.position.y = 0.02;
  const daggerGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.07, 8)), leatherMat);
  daggerGrip.position.y = 0.06;
  daggerGroup.add(scabbard, daggerGuard, daggerGrip);
  beltGroup.add(daggerGroup);

  const tabardGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.34, 0.018));
  const frontTabard = new THREE.Mesh(tabardGeo, armorCapeMat);
  frontTabard.position.set(0, -0.05, 0.142);
  frontTabard.rotation.x = -0.08;
  frontTabard.castShadow = true;
  beltGroup.add(frontTabard);

  const backTabard = new THREE.Mesh(tabardGeo, armorCapeMat);
  backTabard.position.set(0, -0.05, -0.142);
  backTabard.rotation.x = 0.08;
  beltGroup.add(backTabard);

  // Normal-form starter belt + sash over trousers (when chest armor is unequipped)
  const starterBeltGroup = asBareSlot('armor', new THREE.Group());
  pelvis.add(starterBeltGroup);
  const sBeltLeather = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.160, 0.164, 0.058, 18)),
    starterBootMat,
  );
  sBeltLeather.scale.set(1.11, 1, 0.81);
  sBeltLeather.position.y = 0.112;
  const sBeltBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.048, 0.024)), starterTrimMat);
  sBeltBuckle.position.set(0, 0.112, 0.130);
  const sTabard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.24, 0.016)), starterTunicMat);
  sTabard.position.set(0, -0.01, 0.138);
  sTabard.rotation.x = -0.06;
  starterBeltGroup.add(sBeltLeather, sBeltBuckle, sTabard);

  const buildTasset = (side: -1 | 1) => {
    const tGroup = asSlotArmor('armor', new THREE.Group());
    tGroup.position.set(side * 0.188, 0.095, 0.01);
    pelvis.add(tGroup);
    for (let tier = 0; tier < 3; tier++) {
      const plateGeo = trackGeo(
        new THREE.CylinderGeometry(0.095 + tier * 0.008, 0.105 + tier * 0.008, 0.078, 8, 1, false, -0.65, 1.3),
      );
      const plate = new THREE.Mesh(plateGeo, armorSteelMat);
      plate.rotation.y = side * Math.PI * 0.5;
      plate.position.set(side * 0.005 * tier, -0.045 - tier * 0.068, 0);
      plate.rotation.z = side * -0.12;
      plate.castShadow = true;
      tGroup.add(plate);
    }
    return tGroup;
  };
  const leftTasset = buildTasset(-1);
  const rightTasset = buildTasset(1);

  // =========================================================================
  // WAIST & CHEST (STARTER TUNIC + SCULPTED STEEL BREASTPLATE + FLOWING CAPE)
  // =========================================================================
  const waist = new THREE.Group();
  waist.position.set(0, 0.14, 0);
  pelvis.add(waist);

  const abdomenGeo = trackGeo(
    createLatheLimb(
      [
        [0.138, 0.0],
        [0.135, 0.07],
        [0.146, 0.15],
        [0.158, 0.21],
      ],
      20,
    ),
  );
  abdomenGeo.scale(1.08, 1, 0.76);
  const abdomenMesh = new THREE.Mesh(abdomenGeo, skinMat);
  abdomenMesh.castShadow = true;
  waist.add(abdomenMesh);

  // Redesigned starter tunic abdomen (replaces shirtless bare skin)
  const starterWaistTunicGeo = trackGeo(
    createLatheLimb(
      [
        [0.146, -0.01],
        [0.144, 0.07],
        [0.154, 0.15],
        [0.166, 0.215],
      ],
      20,
    ),
  );
  starterWaistTunicGeo.scale(1.09, 1, 0.78);
  const starterWaistTunic = asBareSlot('armor', new THREE.Mesh(starterWaistTunicGeo, starterTunicMat));
  starterWaistTunic.castShadow = true;
  waist.add(starterWaistTunic);

  const fauldGeo = trackGeo(
    createLatheLimb(
      [
        [0.152, -0.01],
        [0.154, 0.08],
        [0.164, 0.19],
      ],
      18,
    ),
  );
  fauldGeo.scale(1.12, 1, 0.82);
  const fauldMesh = asSlotArmor('armor', new THREE.Mesh(fauldGeo, armorDarkMat));
  fauldMesh.castShadow = true;
  waist.add(fauldMesh);

  const chest = new THREE.Group();
  chest.position.set(0, 0.2, 0);
  waist.add(chest);

  const chestGeo = trackGeo(
    createLatheLimb(
      [
        [0.154, 0.0],
        [0.175, 0.09],
        [0.194, 0.18],
        [0.178, 0.25],
        [0.088, 0.29],
        [0.058, 0.30],
      ],
      22,
    ),
  );
  chestGeo.scale(1.14, 1, 0.74);
  const chestMesh = new THREE.Mesh(chestGeo, skinMat);
  chestMesh.castShadow = true;
  chest.add(chestMesh);

  // Redesigned starter adventurer knight tunic + cross strap + collar
  const starterChestGroup = asBareSlot('armor', new THREE.Group());
  chest.add(starterChestGroup);
  const starterChestGeo = trackGeo(
    createLatheLimb(
      [
        [0.161, -0.01],
        [0.183, 0.09],
        [0.201, 0.18],
        [0.184, 0.25],
        [0.092, 0.295],
      ],
      22,
    ),
  );
  starterChestGeo.scale(1.14, 1, 0.77);
  const starterChestMesh = new THREE.Mesh(starterChestGeo, starterTunicMat);
  starterChestMesh.castShadow = true;
  const starterCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.082, 0.102, 0.048, 16)),
    starterTrimMat,
  );
  starterCollar.position.set(0, 0.285, 0.004);
  const starterCrossStrap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.044, 0.34, 0.28)),
    starterBootMat,
  );
  starterCrossStrap.position.set(0, 0.145, 0.0);
  starterCrossStrap.rotation.z = 0.56;
  const starterCrestGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), starterTrimMat);
  starterCrestGem.scale.set(0.9, 1.2, 0.6);
  starterCrestGem.position.set(0, 0.185, 0.156);
  starterChestGroup.add(starterChestMesh, starterCollar, starterCrossStrap, starterCrestGem);

  const trapGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.135, 0.09, 14));
  trapGeo.scale(1.25, 1, 0.78);
  const trapMesh = new THREE.Mesh(trapGeo, skinMat);
  trapMesh.position.set(0, 0.285, -0.01);
  chest.add(trapMesh);

  // Sculpted 3D Necklace / Pendant Slot (visible in normal form when neck !== 'none')
  const neckJewelryGroup = asSlotArmor('neck', new THREE.Group());
  neckJewelryGroup.position.set(0, 0.275, 0.025);
  chest.add(neckJewelryGroup);
  const neckChain = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.098, 0.008, 8, 22)), neckMat);
  neckChain.rotation.x = Math.PI * 0.44;
  neckChain.position.set(0, 0.012, -0.01);
  const neckPendant = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.026, 0)), neckMat);
  neckPendant.scale.set(0.82, 1.35, 0.55);
  neckPendant.position.set(0, -0.036, 0.118);
  neckJewelryGroup.add(neckChain, neckPendant);

  const cuirassGroup = asSlotArmor('armor', new THREE.Group());
  chest.add(cuirassGroup);

  const chainTorsoGeo = trackGeo(
    createLatheLimb(
      [
        [0.16, -0.01],
        [0.184, 0.10],
        [0.201, 0.19],
        [0.182, 0.26],
        [0.082, 0.315],
      ],
      20,
    ),
  );
  chainTorsoGeo.scale(1.16, 1, 0.78);
  const chainTorso = new THREE.Mesh(chainTorsoGeo, armorChainMat);
  cuirassGroup.add(chainTorso);

  const plateChestGeo = trackGeo(
    createLatheLimb(
      [
        [0.168, -0.015],
        [0.192, 0.085],
        [0.212, 0.185],
        [0.19, 0.245],
        [0.092, 0.285],
      ],
      20,
    ),
  );
  plateChestGeo.scale(1.15, 1, 0.84);
  const plateChest = new THREE.Mesh(plateChestGeo, armorSteelMat);
  plateChest.castShadow = true;
  plateChest.receiveShadow = true;
  cuirassGroup.add(plateChest);

  const keelGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.23, 0.04));
  const keel = new THREE.Mesh(keelGeo, armorSteelMat);
  keel.position.set(0, 0.12, 0.162);
  keel.rotation.x = -0.15;
  cuirassGroup.add(keel);

  const gorget = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.086, 0.105, 0.055, 16)), armorSteelMat);
  gorget.position.set(0, 0.295, 0.005);
  cuirassGroup.add(gorget);

  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.09, 0.18)), leatherMat);
    strap.position.set(side * 0.118, 0.255, 0.01);
    strap.rotation.z = side * -0.18;
    cuirassGroup.add(strap);

    const sBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.032, 0.018)), armorBronzeMat);
    sBuckle.position.set(side * 0.118, 0.225, 0.105);
    cuirassGroup.add(sBuckle);
  }

  // Kings II Armor Ornament (Golden Lion Breastplate Emblem + Collar Trim)
  const k2ArmorLionGroup = asKings2Orn('armor', new THREE.Group());
  k2ArmorLionGroup.position.set(0, 0.165, 0.184);
  cuirassGroup.add(k2ArmorLionGroup);
  const k2LionCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.030, 10, 8)), armorBronzeMat);
  k2LionCore.scale.set(1.0, 1.08, 0.58);
  k2ArmorLionGroup.add(k2LionCore);
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const k2Wing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.068 - f * 0.012, 0.015, 0.012)),
        armorBronzeMat,
      );
      k2Wing.position.set(side * (0.052 + f * 0.004), 0.012 - f * 0.016, -0.006);
      k2Wing.rotation.z = side * (0.32 - f * 0.16);
      k2ArmorLionGroup.add(k2Wing);
    }
  }

  const capeCowl = asSlotArmor(
    'armor',
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.122, 0.036, 10, 20, Math.PI * 1.48)), armorCapeMat),
  );
  capeCowl.position.set(0, 0.278, -0.032);
  capeCowl.rotation.set(Math.PI * 0.44, 0, Math.PI * 0.76);
  chest.add(capeCowl);

  const capeUpper = asSlotArmor('armor', new THREE.Group());
  capeUpper.position.set(0, 0.272, -0.184);
  chest.add(capeUpper);
  const capeUpMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.42, 0.34, 4, 2)), armorCapeMat);
  capeUpMesh.position.set(0, -0.17, -0.01);
  capeUpMesh.castShadow = true;
  capeUpper.add(capeUpMesh);

  const capeMid = new THREE.Group();
  capeMid.position.set(0, -0.34, -0.01);
  capeUpper.add(capeMid);
  const capeMidMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.50, 0.36, 4, 2)), armorCapeMat);
  capeMidMesh.position.set(0, -0.18, 0);
  capeMidMesh.castShadow = true;
  capeMid.add(capeMidMesh);

  const capeLower = new THREE.Group();
  capeLower.position.set(0, -0.36, 0);
  capeMid.add(capeLower);
  const capeLowMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.58, 0.34, 4, 2)), armorCapeMat);
  capeLowMesh.position.set(0, -0.17, 0);
  capeLowMesh.castShadow = true;
  capeLower.add(capeLowMesh);

  // =========================================================================
  // NECK, SCULPTED HEAD / FACIAL CONTOURS & OPEN-FACE KNIGHT HELMET
  // =========================================================================
  const neck = new THREE.Group();
  neck.position.set(0, 0.305, 0.005);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.068, 0.11, 16)), skinMat);
  neckMesh.position.y = 0.045;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.092, 0.01);
  neck.add(head);

  const craniumGeo = trackGeo(new THREE.SphereGeometry(0.112, 44, 34));
  craniumGeo.rotateY(-Math.PI / 2);
  craniumGeo.scale(0.88, 1.08, 0.96);
  sculptHeadGeometry(craniumGeo);
  const craniumMesh = new THREE.Mesh(craniumGeo, faceMat);
  craniumMesh.position.y = 0.105;
  craniumMesh.castShadow = true;
  head.add(craniumMesh);

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.26, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.22, metalness: 0.05 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.12, metalness: 0.08 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x442f21, roughness: 0.78 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xc8806a, roughness: 0.54 });
  disposables.push(scleraMat, irisMat, pupilMat, glintMat, browMat, lipMat);

  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.0155, 16, 12));
  scleraGeo.scale(1.22, 0.72, 0.65);
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.0086, 14, 10));
  irisGeo.scale(1.0, 1.0, 0.45);
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.0046, 10, 8));
  pupilGeo.scale(1.0, 1.0, 0.45);
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.0021, 6, 6));
  const lidGeo = trackGeo(new THREE.TorusGeometry(0.0155, 0.0024, 6, 14, Math.PI * 0.92));
  lidGeo.scale(1.24, 0.74, 0.70);
  const browGeo = trackGeo(new THREE.CapsuleGeometry(0.0034, 0.025, 4, 8));
  browGeo.rotateZ(Math.PI * 0.5);

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.031, 0.116, 0.089);
    eyeGroup.rotation.y = side * 0.16;
    head.add(eyeGroup);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.0072);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.0094);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(-0.0026, 0.0028, 0.0112);

    const upperLid = new THREE.Mesh(lidGeo, browMat);
    upperLid.position.set(0, 0.0012, 0.0016);
    upperLid.rotation.set(-0.14, 0, 0.06);
    eyeGroup.add(sclera, iris, pupil, glint, upperLid);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.032, 0.135, 0.095);
    brow.rotation.set(0.08, side * 0.18, side * -0.13);
    head.add(brow);
  }

  const upperLipGeo = trackGeo(new THREE.CapsuleGeometry(0.0038, 0.020, 4, 10));
  upperLipGeo.rotateZ(Math.PI * 0.5);
  upperLipGeo.scale(1.0, 0.78, 0.72);
  const upperLip = new THREE.Mesh(upperLipGeo, lipMat);
  upperLip.position.set(0, 0.0595, 0.1005);
  head.add(upperLip);

  const lowerLipGeo = trackGeo(new THREE.CapsuleGeometry(0.0042, 0.015, 4, 10));
  lowerLipGeo.rotateZ(Math.PI * 0.5);
  lowerLipGeo.scale(1.0, 0.82, 0.75);
  const lowerLip = new THREE.Mesh(lowerLipGeo, lipMat);
  lowerLip.position.set(0, 0.0515, 0.0992);
  head.add(lowerLip);

  const earGeo = trackGeo(new THREE.SphereGeometry(0.021, 12, 10));
  earGeo.scale(0.42, 1.12, 0.68);
  for (const side of [-1, 1]) {
    const ear = asBareSlot('helm', new THREE.Mesh(earGeo, skinMat));
    ear.position.set(side * 0.092, 0.098, -0.006);
    head.add(ear);
  }

  const hairCapGeo = trackGeo(new THREE.SphereGeometry(0.116, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
  hairCapGeo.scale(0.9, 1.07, 0.99);
  const hairCap = asBareSlot('helm', new THREE.Mesh(hairCapGeo, hairMat));
  hairCap.position.set(0, 0.112, -0.008);
  hairCap.rotation.x = -0.22;
  head.add(hairCap);

  const tuftGeo = trackGeo(new THREE.CapsuleGeometry(0.020, 0.088, 6, 10));
  tuftGeo.rotateZ(Math.PI * 0.5);
  tuftGeo.scale(1.0, 0.78, 1.15);
  const tuft = asBareSlot('helm', new THREE.Mesh(tuftGeo, hairMat));
  tuft.position.set(0.004, 0.194, 0.058);
  tuft.rotation.set(0.26, 0.08, -0.06);
  head.add(tuft);

  const lockGeo = trackGeo(new THREE.CapsuleGeometry(0.0095, 0.036, 4, 8));
  for (let li = 0; li < 5; li++) {
    const lock = asBareSlot('helm', new THREE.Mesh(lockGeo, hairMat));
    const lx = -0.044 + li * 0.022;
    const archY = 0.156 - Math.abs(lx) * 0.14;
    const archZ = 0.092 - Math.abs(lx) * 0.28;
    lock.position.set(lx, archY, archZ);
    lock.rotation.set(0.32, lx * 1.4, (li - 2) * -0.14);
    head.add(lock);
  }
  const sideburnGeo = trackGeo(new THREE.CapsuleGeometry(0.0095, 0.044, 4, 8));
  sideburnGeo.scale(0.75, 1.0, 1.25);
  for (const side of [-1, 1]) {
    const sb = asBareSlot('helm', new THREE.Mesh(sideburnGeo, hairMat));
    sb.position.set(side * 0.079, 0.106, 0.036);
    sb.rotation.set(0.12, side * 0.26, side * 0.08);
    head.add(sb);
  }

  const helmetGroup = asSlotArmor('helm', new THREE.Group());
  head.add(helmetGroup);

  const helmDomeGeo = trackGeo(
    new THREE.SphereGeometry(0.126, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
  );
  helmDomeGeo.scale(0.92, 1.12, 1.04);
  const helmDome = new THREE.Mesh(helmDomeGeo, helmTrimMat);
  helmDome.position.set(0, 0.116, -0.005);
  helmDome.rotation.x = -0.20;
  helmDome.castShadow = true;
  helmetGroup.add(helmDome);

  const crestGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.018, 8, 22, Math.PI * 0.92));
  const crest = new THREE.Mesh(crestGeo, helmSteelMat);
  crest.rotation.y = Math.PI * 0.5;
  crest.rotation.z = -0.08;
  crest.position.set(0, 0.135, -0.008);
  crest.castShadow = true;
  helmetGroup.add(crest);

  const browArch = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.129, 0.132, 0.026, 22, 1, true, -0.92, 1.84)),
    helmTrimMat,
  );
  browArch.scale.set(0.93, 1.0, 1.04);
  browArch.position.set(0, 0.160, 0.004);
  browArch.rotation.x = 0.14;
  helmetGroup.add(browArch);

  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.114, 0.100, 0.096, 14, 1, true, side > 0 ? 0.84 : -1.69, 0.85)),
      helmTrimMat,
    );
    cheek.scale.set(0.94, 1.0, 1.02);
    cheek.position.set(side * 0.004, 0.072, 0.002);
    cheek.rotation.x = -0.10;
    cheek.castShadow = true;
    helmetGroup.add(cheek);
  }
  const helmNeckGuard = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.114, 0.130, 0.105, 18, 1, true, Math.PI * 0.54, Math.PI * 0.92)),
    helmTrimMat,
  );
  helmNeckGuard.position.set(0, 0.055, -0.016);
  helmetGroup.add(helmNeckGuard);

  // Kings II Helm Crown Fins + Forehead Jewel
  for (const side of [-1, 1]) {
    const k2HelmWing = asKings2Orn(
      'helm',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.14, 0.042)), helmBronzeMat),
    );
    k2HelmWing.position.set(side * 0.118, 0.185, -0.015);
    k2HelmWing.rotation.set(-0.28, side * -0.22, side * -0.34);
    helmetGroup.add(k2HelmWing);
  }
  const k2HelmJewel = asKings2Orn(
    'helm',
    new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.020, 0)), helmBronzeMat),
  );
  k2HelmJewel.scale.set(0.85, 1.3, 0.6);
  k2HelmJewel.position.set(0, 0.165, 0.128);
  helmetGroup.add(k2HelmJewel);

  // =========================================================================
  // ARTICULATED ARMS + PAULDRONS + VAMBRACES + GAUNTLETS
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.232, 0.238, 0);
    chest.add(shoulder);

    const deltoidGeo = trackGeo(new THREE.SphereGeometry(0.068, 16, 14));
    deltoidGeo.scale(1.0, 1.12, 0.98);
    const deltoid = new THREE.Mesh(deltoidGeo, skinMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    // Starter tunic rolled shoulder & short sleeve (shown when arms armor unequipped)
    const starterSleeveGroup = asBareSlot('arms', new THREE.Group());
    shoulder.add(starterSleeveGroup);
    const sSleeveShoulder = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 14, 12)), starterTunicMat);
    const sSleeveUpper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.061, 0.056, 0.15, 14)), starterTunicMat);
    sSleeveUpper.position.y = -0.095;
    const sSleeveCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.060, 0.060, 0.022, 14)), starterTrimMat);
    sSleeveCuff.position.y = -0.165;
    starterSleeveGroup.add(sSleeveShoulder, sSleeveUpper, sSleeveCuff);

    const pauldronGroup = asSlotArmor('arms', new THREE.Group());
    shoulder.add(pauldronGroup);

    const mailShoulder = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.074, 14, 12)), armsChainMat);
    pauldronGroup.add(mailShoulder);

    for (let tier = 0; tier < 3; tier++) {
      const pRadius = 0.092 - tier * 0.008;
      const pGeo = trackGeo(
        new THREE.SphereGeometry(pRadius, 14, 10, 0, Math.PI, 0, Math.PI * 0.58),
      );
      const pPlate = new THREE.Mesh(pGeo, armsSteelMat);
      pPlate.rotation.z = side * (-0.35 - tier * 0.18);
      pPlate.rotation.y = side === 1 ? 0 : Math.PI;
      pPlate.position.set(side * (0.012 + tier * 0.005), 0.015 - tier * 0.042, 0);
      pPlate.castShadow = true;
      pauldronGroup.add(pPlate);
    }

    // Kings II Pauldron Gold Wing Fin + Shoulder Crest
    const k2PauldronFin = asKings2Orn(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.13, 0.048)), armsBronzeMat),
    );
    k2PauldronFin.position.set(side * 0.065, 0.082, 0);
    k2PauldronFin.rotation.z = side * -0.42;
    pauldronGroup.add(k2PauldronFin);

    const k2PauldronGem = asKings2Orn(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.020, 0)), armsBronzeMat),
    );
    k2PauldronGem.position.set(side * 0.094, -0.024, 0.018);
    pauldronGroup.add(k2PauldronGem);

    const upperArmGeo = trackGeo(
      createLatheLimb(
        [
          [0.046, -0.275],
          [0.053, -0.18],
          [0.058, -0.10],
          [0.056, 0.0],
        ],
        16,
      ),
    );
    const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const rerebrace = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.054, 0.14, 14)), armsDarkMat),
    );
    rerebrace.position.y = -0.165;
    rerebrace.castShadow = true;
    shoulder.add(rerebrace);

    const upperStrap = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.022, 14)), leatherMat),
    );
    upperStrap.position.y = -0.205;
    shoulder.add(upperStrap);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.275, 0);
    shoulder.add(elbow);

    const elbowBridge = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 14, 12)), jointMat);
    elbow.add(elbowBridge);

    const mailElbow = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 12, 10)), armsChainMat),
    );
    elbow.add(mailElbow);

    const couter = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.054, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), armsSteelMat),
    );
    couter.rotation.x = -Math.PI * 0.55;
    couter.position.z = -0.018;
    couter.castShadow = true;
    elbow.add(couter);

    const forearmGeo = trackGeo(
      createLatheLimb(
        [
          [0.034, -0.25],
          [0.040, -0.16],
          [0.048, -0.07],
          [0.045, 0.0],
        ],
        16,
      ),
    );
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const starterBracer = asBareSlot(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.040, 0.11, 12)), starterBootMat),
    );
    starterBracer.position.y = -0.19;
    elbow.add(starterBracer);

    const vambrace = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.053, 0.042, 0.21, 14)), armsSteelMat),
    );
    vambrace.position.y = -0.135;
    vambrace.castShadow = true;
    elbow.add(vambrace);

    const k2VamWing = asKings2Orn(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.12, 0.042)), armsBronzeMat),
    );
    k2VamWing.position.set(side * 0.046, -0.135, 0.005);
    elbow.add(k2VamWing);

    for (const sy of [-0.075, -0.185]) {
      const vStrap = asSlotArmor(
        'arms',
        new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.053, 0.02, 14)), leatherMat),
      );
      vStrap.position.y = sy;
      elbow.add(vStrap);
    }

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.255, 0);
    elbow.add(wrist);

    const wristBall = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.033, 12, 10)), jointMat);
    wrist.add(wristBall);

    const palm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.082, 0.076)), skinMat);
    palm.position.set(0, -0.045, 0.004);
    palm.castShadow = true;
    wrist.add(palm);

    const gauntletCuff = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.086, 0.084)), leatherMat),
    );
    gauntletCuff.position.set(0, -0.044, 0.004);
    wrist.add(gauntletCuff);

    const knucklePlate = asSlotArmor(
      'arms',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.068, 0.084)), armsSteelMat),
    );
    knucklePlate.position.set(side * 0.018, -0.044, 0.004);
    wrist.add(knucklePlate);

    const fingers = new THREE.Group();
    fingers.position.set(0, -0.082, 0.004);
    wrist.add(fingers);

    const fingerGeo = trackGeo(new THREE.CapsuleGeometry(0.009, 0.052, 4, 6));
    for (let f = 0; f < 4; f++) {
      const lenScale = f === 1 ? 1.08 : f === 3 ? 0.85 : 1.0;
      const zOff = (f - 1.5) * 0.0175;
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      finger.scale.set(1, lenScale, 1);
      finger.position.set(0, -0.03 * lenScale, zOff);
      fingers.add(finger);

      const armorFinger = asSlotArmor('arms', new THREE.Mesh(fingerGeo, armsDarkMat));
      armorFinger.scale.set(1.18, lenScale * 0.95, 1.18);
      armorFinger.position.set(side * 0.003, -0.028 * lenScale, zOff);
      fingers.add(armorFinger);
    }

    // Sculpted 3D Ring on right hand (ring finger)
    if (side === 1) {
      const ringGroup = asSlotArmor('ring', new THREE.Group());
      ringGroup.position.set(0.003, -0.022, (2 - 1.5) * 0.0175);
      const ringBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0135, 0.004, 6, 14)), ringMat);
      ringBand.rotation.x = Math.PI * 0.5;
      const ringGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.0085, 0)), ringMat);
      ringGem.position.set(0.013, 0, 0);
      ringGroup.add(ringBand, ringGem);
      fingers.add(ringGroup);
    }

    const thumb = new THREE.Group();
    thumb.position.set(side * -0.012, -0.032, 0.038);
    wrist.add(thumb);
    const thumbGeo = trackGeo(new THREE.CapsuleGeometry(0.01, 0.038, 4, 6));
    const thumbMesh = new THREE.Mesh(thumbGeo, skinMat);
    thumbMesh.position.set(0, -0.022, 0.012);
    thumbMesh.rotation.x = 0.35;
    thumb.add(thumbMesh);

    const armorThumb = asSlotArmor('arms', new THREE.Mesh(thumbGeo, leatherMat));
    armorThumb.scale.setScalar(1.15);
    armorThumb.position.copy(thumbMesh.position);
    armorThumb.rotation.copy(thumbMesh.rotation);
    thumb.add(armorThumb);

    return { shoulder, elbow, wrist, fingers, thumb };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // WEAPONS: BROADSWORD & HEATER SHIELD
  // =========================================================================
  const swordGroup = asSlotArmor('sword', new THREE.Group());
  swordGroup.position.set(-0.006, -0.058, 0.012);
  swordGroup.rotation.set(Math.PI * 0.46, 0, 0);
  rightArm.wrist.add(swordGroup);

  const swordGrip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.21, 10)), leatherMat);
  swordGroup.add(swordGrip);

  const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.028, 0)), swordGuardMat);
  pommel.position.y = -0.118;
  swordGroup.add(pommel);

  const crossguard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.026, 0.21)), swordGuardMat);
  crossguard.position.y = 0.11;
  swordGroup.add(crossguard);
  for (const qz of [-0.105, 0.105]) {
    const quillon = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.016, 0.045, 6)), swordGuardMat);
    quillon.position.set(0, 0.12, qz);
    quillon.rotation.x = qz > 0 ? 0.65 : -0.65;
    swordGroup.add(quillon);
  }

  const bladeMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.011, 0.72, 0.056)), swordBladeMat);
  bladeMain.position.y = 0.485;
  bladeMain.castShadow = true;
  swordGroup.add(bladeMain);

  const fuller = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.56, 0.014)), darkSteelMat);
  fuller.position.y = 0.42;
  swordGroup.add(fuller);

  const bladeTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.16, 4)), swordBladeMat);
  bladeTip.scale.set(0.32, 1, 1.0);
  bladeTip.position.y = 0.92;
  bladeTip.castShadow = true;
  swordGroup.add(bladeTip);

  const slashCrescentGeo = trackGeo(buildCrescentRibbonGeo(0.56, 1.44, Math.PI * 1.18, 64, 8));
  const spinCrescentGeo = trackGeo(buildCrescentRibbonGeo(0.68, 1.62, Math.PI * 1.88, 84, 8));
  const slashTrailMesh = new THREE.Mesh(slashCrescentGeo, slashTrailMat);
  slashTrailMesh.position.set(0, 1.28, 0.35);
  slashTrailMesh.rotation.x = Math.PI * 0.5;
  slashTrailMesh.frustumCulled = false;
  group.add(slashTrailMesh);

  const leftSlashTrailMat = createSlashShaderMaterial();
  disposables.push(leftSlashTrailMat);
  const leftSlashTrailMesh = new THREE.Mesh(slashCrescentGeo, leftSlashTrailMat);
  leftSlashTrailMesh.position.set(0, 1.28, 0.35);
  leftSlashTrailMesh.rotation.x = Math.PI * 0.5;
  leftSlashTrailMesh.visible = false;
  leftSlashTrailMesh.frustumCulled = false;
  group.add(leftSlashTrailMesh);

  const slashLight = new THREE.PointLight(0x74f2ff, 0, 10.5, 2);
  slashLight.castShadow = false;
  slashLight.position.set(0, 1.35, 0.9);
  group.add(slashLight);

  const shieldGroup = asSlotArmor('sword', new THREE.Group());
  shieldGroup.position.set(-0.072, -0.175, 0.025);
  shieldGroup.rotation.set(0.12, -Math.PI * 0.48, 0.08);
  leftArm.elbow.add(shieldGroup);

  const shieldShape = createHeaterShieldShape(0.50, 0.74);
  const shieldBackGeo = trackGeo(
    new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  const shieldWoodBody = new THREE.Mesh(shieldBackGeo, shieldWoodMat);
  shieldWoodBody.castShadow = true;
  shieldWoodBody.receiveShadow = true;
  shieldGroup.add(shieldWoodBody);

  const shieldFrontGeo = trackGeo(
    new THREE.ExtrudeGeometry(createHeaterShieldShape(0.45, 0.68), {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  const shieldFrontFace = new THREE.Mesh(shieldFrontGeo, shieldBodyMat);
  shieldFrontFace.position.z = 0.022;
  shieldFrontFace.castShadow = true;
  shieldGroup.add(shieldFrontFace);

  const bronzeRimGeo = trackGeo(
    new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  const shieldRim = new THREE.Mesh(bronzeRimGeo, swordGuardMat);
  shieldRim.position.z = 0.01;
  shieldRim.scale.set(1.03, 1.02, 1);
  shieldGroup.add(shieldRim);

  const crossVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.56, 0.024)), swordGuardMat);
  crossVert.position.set(0, -0.02, 0.042);
  const crossHoriz = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.068, 0.024)), swordGuardMat);
  crossHoriz.position.set(0, 0.14, 0.042);
  const bossCenter = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 12, 10)), swordGuardMat);
  bossCenter.scale.set(1, 1, 0.55);
  bossCenter.position.set(0, 0.14, 0.052);
  shieldGroup.add(crossVert, crossHoriz, bossCenter);

  for (const sy of [-0.08, 0.12]) {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.038, 0.014)), darkSteelMat);
    band.position.set(0, sy, -0.012);
    const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.044, 0.036)), leatherMat);
    strap.position.set(0, sy, -0.024);
    shieldGroup.add(band, strap);
  }

  const bashGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.72, 1.68, 36, 8, true));
  bashGeo.rotateX(Math.PI * 0.5);
  const bashTrailMesh = new THREE.Mesh(bashGeo, bashTrailMat);
  bashTrailMesh.position.set(0.14, 1.24, 1.15);
  bashTrailMesh.frustumCulled = false;
  group.add(bashTrailMesh);

  // =========================================================================
  // KNIGHTLY RECURVE BOW + STRING + NOCKED ARROW + QUIVER
  // =========================================================================
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0.012, -0.048, 0.004);
  bowGroup.rotation.set(Math.PI * 0.5, 0, 0);
  leftArm.wrist.add(bowGroup);
  slotMeshes.bow.push(bowGroup);

  const asBaseBow = <T extends THREE.Object3D>(obj: T): T => {
    baseBowMeshes.push(obj);
    return obj;
  };

  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.68, -0.25),
    new THREE.Vector3(0, -0.52, -0.105),
    new THREE.Vector3(0, -0.25, -0.01),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.25, -0.01),
    new THREE.Vector3(0, 0.52, -0.105),
    new THREE.Vector3(0, 0.68, -0.25),
  ]);
  const bowStaveGeo = trackGeo(new THREE.TubeGeometry(bowCurve, 32, 0.018, 10, false));
  const bowStave = asBaseBow(new THREE.Mesh(bowStaveGeo, bowStaveMat));
  bowStave.castShadow = true;
  bowGroup.add(bowStave);

  const bowGrip = asBaseBow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 12)), leatherMat));
  bowGrip.position.set(0, 0, 0);
  bowGroup.add(bowGrip);

  for (const dir of [-1, 1]) {
    const collar = asBaseBow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.023, 0.024, 0.06, 10)), bowTrimMat));
    collar.position.set(0, dir * 0.24, -0.01);
    collar.rotation.x = dir * 0.24;
    const tipCap = asBaseBow(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.075, 8)), bowTrimMat));
    tipCap.position.set(0, dir * 0.70, -0.265);
    tipCap.rotation.x = dir > 0 ? -0.45 : Math.PI + 0.45;
    const tipGem = asBaseBow(
      new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.016, 0)),
        new THREE.MeshStandardMaterial({
          color: 0x7ef9ff,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.5,
          roughness: 0.18,
        }),
      ),
    );
    disposables.push(tipGem.material);
    tipGem.position.set(0, dir * 0.64, -0.215);
    bowGroup.add(collar, tipCap, tipGem);
  }

  const bowStringMat = new THREE.MeshStandardMaterial({
    color: 0xe2f8ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  disposables.push(bowStringMat);
  const strSegGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 1.0, 6));
  const bowStringTop = new THREE.Mesh(strSegGeo, bowStringMat);
  const bowStringBottom = new THREE.Mesh(strSegGeo, bowStringMat);
  bowGroup.add(bowStringTop, bowStringBottom);

  const nockedArrow = new THREE.Group();
  nockedArrow.position.set(0.024, 0.02, -0.25);
  const nShaft = asBaseBow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.01, 0.76, 8)), bowStaveMat));
  nShaft.rotation.x = Math.PI * 0.5;
  nShaft.position.z = 0.38;
  const nHeadMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.15,
    metalness: 0.85,
    roughness: 0.2,
  });
  disposables.push(nHeadMat);
  const nHead = asBaseBow(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.028, 0.11, 4)), nHeadMat));
  nHead.scale.set(1.1, 1, 0.45);
  nHead.rotation.x = Math.PI * 0.5;
  nHead.position.z = 0.78;
  nockedArrow.add(nShaft, nHead);
  bowGroup.add(nockedArrow);

  const quiverGroup = new THREE.Group();
  quiverGroup.position.set(-0.115, 0.17, -0.205);
  quiverGroup.rotation.set(0.18, 0, -0.36);
  chest.add(quiverGroup);
  slotMeshes.bow.push(quiverGroup);

  const quiverBody = asBaseBow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.044, 0.44, 12)), leatherMat));
  quiverBody.castShadow = true;
  const quiverRim = asBaseBow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.058, 0.045, 12)), bowTrimMat));
  quiverRim.position.y = 0.20;
  quiverGroup.add(quiverBody, quiverRim);

  const featherMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  disposables.push(featherMat);
  for (let qa = 0; qa < 5; qa++) {
    const ang = (qa / 5) * Math.PI * 2;
    const rOff = qa === 0 ? 0 : 0.024;
    const qShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 6)), shieldWoodMat);
    qShaft.position.set(Math.cos(ang) * rOff, 0.27 + (qa % 2) * 0.025, Math.sin(ang) * rOff);
    const qFletch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.075, 0.004)), featherMat);
    qFletch.position.copy(qShaft.position);
    qFletch.position.y += 0.08;
    qFletch.rotation.y = ang;
    quiverGroup.add(qShaft, qFletch);
  }

  // =========================================================================
  // ARTICULATED LEGS
  // =========================================================================
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.104, -0.04, 0);
    pelvis.add(hip);

    const hipBridge = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.078, 14, 12)), shortsMat);
    hip.add(hipBridge);

    const cuffGeo = trackGeo(
      createLatheLimb(
        [
          [0.078, -0.145],
          [0.082, -0.08],
          [0.085, 0.0],
          [0.075, 0.04],
        ],
        16,
      ),
    );
    cuffGeo.scale(0.95, 1, 1.05);
    const cuff = new THREE.Mesh(cuffGeo, shortsMat);
    cuff.castShadow = true;
    hip.add(cuff);

    const thighGeo = trackGeo(
      createLatheLimb(
        [
          [0.058, -0.415],
          [0.068, -0.30],
          [0.078, -0.16],
          [0.077, -0.10],
        ],
        16,
      ),
    );
    thighGeo.scale(0.94, 1, 1.06);
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.castShadow = true;
    hip.add(thigh);

    // Tailored dark knight trousers over upper/lower leg
    const trouserThighGeo = trackGeo(
      createLatheLimb(
        [
          [0.065, -0.415],
          [0.074, -0.30],
          [0.083, -0.16],
          [0.082, -0.05],
        ],
        16,
      ),
    );
    trouserThighGeo.scale(0.95, 1, 1.07);
    const trouserThigh = asBareSlot('boots', new THREE.Mesh(trouserThighGeo, starterTrouserMat));
    trouserThigh.castShadow = true;
    hip.add(trouserThigh);

    const cuisse = asSlotArmor(
      'boots',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.084, 0.066, 0.30, 14)), bootsSteelMat),
    );
    cuisse.scale.set(0.96, 1, 1.08);
    cuisse.position.y = -0.225;
    cuisse.castShadow = true;
    hip.add(cuisse);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.058, 14, 12)), jointMat);
    kneeCap.scale.set(0.95, 1.04, 1.05);
    knee.add(kneeCap);

    const trouserKnee = asBareSlot('boots', new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.061, 12, 10)), starterTrouserMat));
    trouserKnee.scale.set(0.96, 1.05, 1.06);
    knee.add(trouserKnee);

    const poleyn = asSlotArmor('boots', new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.072, 1)), bootsSteelMat));
    poleyn.scale.set(0.95, 1.15, 0.85);
    poleyn.position.set(0, 0, 0.024);
    poleyn.castShadow = true;
    knee.add(poleyn);

    const shinGeo = trackGeo(
      createLatheLimb(
        [
          [0.038, -0.405],
          [0.045, -0.29],
          [0.060, -0.16],
          [0.056, -0.05],
          [0.052, 0.0],
        ],
        16,
      ),
    );
    shinGeo.scale(0.92, 1, 1.08);
    const shin = new THREE.Mesh(shinGeo, skinMat);
    shin.castShadow = true;
    knee.add(shin);

    const starterBootShaft = asBareSlot(
      'boots',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.046, 0.36, 12)), starterBootMat),
    );
    starterBootShaft.scale.set(0.95, 1, 1.1);
    starterBootShaft.position.y = -0.22;
    starterBootShaft.castShadow = true;
    knee.add(starterBootShaft);

    const greave = asSlotArmor(
      'boots',
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.044, 0.35, 14)), bootsSteelMat),
    );
    greave.scale.set(0.94, 1, 1.12);
    greave.position.y = -0.205;
    greave.castShadow = true;
    knee.add(greave);

    const k2ShinWing = asKings2Orn(
      'boots',
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.14, 0.018)), bootsDarkMat),
    );
    k2ShinWing.position.set(0, -0.14, 0.066);
    knee.add(k2ShinWing);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.405, 0);
    knee.add(ankle);

    const ankleBall = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 12, 10)), jointMat);
    ankle.add(ankleBall);

    // Redesigned leather adventurer boots (replaces barefoot skin boxes)
    const starterFootGroup = asBareSlot('boots', new THREE.Group());
    ankle.add(starterFootGroup);
    const starterFootSole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.052, 0.205)), starterBootMat);
    starterFootSole.position.set(0, -0.044, 0.054);
    starterFootSole.castShadow = true;
    const starterFootToe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 10, 8)), starterBootMat);
    starterFootToe.scale.set(1.0, 0.56, 1.22);
    starterFootToe.position.set(0, -0.050, 0.148);
    const starterFootCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.050, 0.052, 0.06, 12)), starterTrimMat);
    starterFootCuff.position.y = -0.008;
    starterFootGroup.add(starterFootSole, starterFootToe, starterFootCuff);

    const sabatonGroup = asSlotArmor('boots', new THREE.Group());
    ankle.add(sabatonGroup);

    const ankleCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.095, 12)), bootsDarkMat);
    ankleCuff.position.y = -0.005;
    sabatonGroup.add(ankleCuff);

    const bootBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.098, 0.058, 0.21)), bootsSteelMat);
    bootBody.position.set(0, -0.044, 0.056);
    bootBody.castShadow = true;
    sabatonGroup.add(bootBody);

    const bootToe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.049, 10, 8)), bootsSteelMat);
    bootToe.scale.set(1.0, 0.58, 1.25);
    bootToe.position.set(0, -0.05, 0.155);
    sabatonGroup.add(bootToe);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // SERAPHIC WINGED KNIGHT ARMOR + ARTICULATED WINGS + LIGHTNING SWORD + AURA
  // =========================================================================
  const seraphSilverMat = new THREE.MeshPhysicalMaterial({
    map: textures.armorSteel,
    bumpMap: textures.armorBump,
    bumpScale: 0.05,
    color: 0xe6edf6,
    roughness: 0.2,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
  });
  const seraphHelmMat = seraphSilverMat.clone();
  seraphHelmMat.side = THREE.DoubleSide;
  const seraphDarkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x5c6675,
    roughness: 0.36,
    metalness: 0.78,
  });
  const seraphGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe9bf5e,
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.36,
  });
  const seraphGemMat = new THREE.MeshStandardMaterial({
    color: 0x93e5ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.9,
    roughness: 0.14,
    metalness: 0.2,
  });
  const seraphFeatherMat = new THREE.MeshStandardMaterial({
    map: textures.featherVane,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    color: 0xf8fbff,
    emissive: 0xdbeafe,
    emissiveIntensity: 0.18,
    roughness: 0.5,
    metalness: 0.06,
  });
  seraphFeatherMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = featherWindUniforms.uTime;
    shader.uniforms.uWingFlow = featherWindUniforms.uWingFlow;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWingFlow;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float fTip = pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.6);
         float fPhase = uTime * 3.9 + position.y * 5.0 + position.x * 13.0;
         transformed.z += sin(fPhase) * 0.032 * fTip * uWingFlow;
         transformed.x += cos(fPhase * 0.75) * 0.011 * fTip * uWingFlow;`,
      );
  };
  const seraphTabardMat = new THREE.MeshStandardMaterial({
    map: textures.seraphicTabard,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const seraphStrapMat = new THREE.MeshStandardMaterial({
    color: 0x5a3822,
    roughness: 0.74,
    metalness: 0.06,
  });
  disposables.push(
    seraphSilverMat,
    seraphHelmMat,
    seraphDarkSteelMat,
    seraphGoldMat,
    seraphGemMat,
    seraphFeatherMat,
    seraphTabardMat,
    seraphStrapMat,
  );

  const asSeraph = <T extends THREE.Object3D>(obj: T): T => {
    seraphicMeshes.push(obj);
    return obj;
  };

  // 1. Pelvis Seraphic
  const sPelvisGroup = asSeraph(new THREE.Group());
  pelvis.add(sPelvisGroup);

  const sMailSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.162, 0.218, 0.26, 20, 1, true)),
    chainmailMat,
  );
  sMailSkirt.scale.set(1.14, 1, 0.84);
  sMailSkirt.position.y = 0.02;
  sPelvisGroup.add(sMailSkirt);

  const sBeltUpper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.166, 0.17, 0.052, 20)),
    seraphStrapMat,
  );
  sBeltUpper.scale.set(1.12, 1, 0.82);
  sBeltUpper.position.y = 0.125;
  sPelvisGroup.add(sBeltUpper);

  const sBeltCross = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.172, 0.176, 0.044, 20)),
    seraphStrapMat,
  );
  sBeltCross.scale.set(1.13, 1, 0.83);
  sBeltCross.position.y = 0.088;
  sBeltCross.rotation.z = -0.14;
  sPelvisGroup.add(sBeltCross);

  const sBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.066, 0.028)), seraphGoldMat);
  sBuckle.position.set(0, 0.115, 0.138);
  sPelvisGroup.add(sBuckle);

  const sTabardGeo = trackGeo(new THREE.PlaneGeometry(0.18, 0.42, 2, 3));
  const sFrontTabard = new THREE.Mesh(sTabardGeo, seraphTabardMat);
  sFrontTabard.position.set(0, -0.075, 0.148);
  sFrontTabard.rotation.x = -0.09;
  sFrontTabard.castShadow = true;
  sPelvisGroup.add(sFrontTabard);

  const sBackTabard = new THREE.Mesh(sTabardGeo, seraphTabardMat);
  sBackTabard.position.set(0, -0.075, -0.148);
  sBackTabard.rotation.x = 0.09;
  sPelvisGroup.add(sBackTabard);

  const buildSeraphTasset = (targetParent: THREE.Group, side: -1 | 1) => {
    const tg = asSeraph(new THREE.Group());
    targetParent.add(tg);
    for (let tier = 0; tier < 4; tier++) {
      const rTop = 0.096 + tier * 0.009;
      const rBot = 0.106 + tier * 0.009;
      const plate = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rTop, rBot, 0.066, 10, 1, false, -0.68, 1.36)),
        seraphSilverMat,
      );
      plate.rotation.y = side * Math.PI * 0.5;
      plate.position.set(side * 0.005 * tier, -0.036 - tier * 0.058, 0);
      plate.rotation.z = side * -0.12;
      plate.castShadow = true;
      tg.add(plate);

      const goldEdge = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rBot - 0.001, rBot + 0.002, 0.012, 10, 1, false, -0.68, 1.36)),
        seraphGoldMat,
      );
      goldEdge.rotation.y = plate.rotation.y;
      goldEdge.position.set(side * 0.005 * tier, -0.064 - tier * 0.058, 0);
      goldEdge.rotation.z = plate.rotation.z;
      tg.add(goldEdge);
    }
  };
  buildSeraphTasset(leftTasset, -1);
  buildSeraphTasset(rightTasset, 1);

  // 2. Waist Seraphic
  const sWaistGroup = asSeraph(new THREE.Group());
  waist.add(sWaistGroup);
  for (let row = 0; row < 3; row++) {
    const wPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.154 + row * 0.005, 0.15 + row * 0.004, 0.064, 18)),
      seraphSilverMat,
    );
    wPlate.scale.set(1.12, 1, 0.84);
    wPlate.position.y = 0.03 + row * 0.06;
    wPlate.castShadow = true;
    sWaistGroup.add(wPlate);

    const wTrim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.156 + row * 0.005, 0.156 + row * 0.005, 0.012, 18)),
      seraphGoldMat,
    );
    wTrim.scale.set(1.13, 1, 0.85);
    wTrim.position.y = 0.005 + row * 0.06;
    sWaistGroup.add(wTrim);
  }

  // 3. Chest Seraphic
  const sChestGroup = asSeraph(new THREE.Group());
  chest.add(sChestGroup);

  const sBreastplate = new THREE.Mesh(
    trackGeo(
      createLatheLimb(
        [
          [0.168, -0.015],
          [0.194, 0.085],
          [0.214, 0.185],
          [0.192, 0.248],
          [0.094, 0.29],
        ],
        22,
      ),
    ),
    seraphSilverMat,
  );
  sBreastplate.scale.set(1.16, 1, 0.85);
  sBreastplate.castShadow = true;
  sChestGroup.add(sBreastplate);

  const sGoldCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.092, 0.114, 0.058, 18)),
    seraphSilverMat,
  );
  sGoldCollar.position.set(0, 0.298, 0.005);
  sChestGroup.add(sGoldCollar);

  const sCollarRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.104, 0.01, 8, 22)),
    seraphGoldMat,
  );
  sCollarRim.rotation.x = Math.PI * 0.45;
  sCollarRim.position.set(0, 0.275, 0.02);
  sChestGroup.add(sCollarRim);

  const sChestKeel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.21, 0.036)), seraphGoldMat);
  sChestKeel.position.set(0, 0.105, 0.166);
  sChestKeel.rotation.x = -0.16;
  sChestGroup.add(sChestKeel);

  const lionGroup = new THREE.Group();
  lionGroup.position.set(0, 0.165, 0.182);
  sChestGroup.add(lionGroup);

  const lionHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 12, 10)), seraphGoldMat);
  lionHead.scale.set(1.0, 1.08, 0.65);
  lionGroup.add(lionHead);
  for (let m = 0; m < 8; m++) {
    const a = (m / 8) * Math.PI * 2;
    const tuftL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.012, 0.026, 5)), seraphGoldMat);
    tuftL.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, -0.004);
    tuftL.rotation.z = a - Math.PI * 0.5;
    lionGroup.add(tuftL);
  }
  for (const side of [-1, 1]) {
    for (let f = 0; f < 3; f++) {
      const chestWing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.072 - f * 0.012, 0.016, 0.012)),
        seraphGoldMat,
      );
      chestWing.position.set(side * (0.058 + f * 0.004), 0.014 - f * 0.018, -0.008);
      chestWing.rotation.z = side * (0.34 - f * 0.18);
      chestWing.rotation.y = side * -0.22;
      lionGroup.add(chestWing);
    }
    const fStrap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.088, 0.18)), seraphStrapMat);
    fStrap.position.set(side * 0.122, 0.256, 0.01);
    fStrap.rotation.z = side * -0.18;
    sChestGroup.add(fStrap);

    const sGoldBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.03, 0.016)), seraphGoldMat);
    sGoldBuckle.position.set(side * 0.122, 0.226, 0.106);
    sChestGroup.add(sGoldBuckle);

    const xCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.24, 0.016)), seraphStrapMat);
    xCross.position.set(side * 0.06, 0.15, -0.175);
    xCross.rotation.z = side * 0.62;
    sChestGroup.add(xCross);
  }

  const backPlateOct = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.026, 8)),
    seraphSilverMat,
  );
  backPlateOct.rotation.x = Math.PI * 0.5;
  backPlateOct.position.set(0, 0.16, -0.178);
  sChestGroup.add(backPlateOct);

  // 4. Sculpted Seraph Wings
  const featherGeoInner = trackGeo(createVolumetricFeatherGeo(0.145, 0.45, 0.016, 0.055));
  const featherGeoInnerCovert = trackGeo(createVolumetricFeatherGeo(0.135, 0.27, 0.020, 0.035));
  const featherGeoMid = trackGeo(createVolumetricFeatherGeo(0.16, 0.65, 0.017, 0.075));
  const featherGeoMidCovert = trackGeo(createVolumetricFeatherGeo(0.145, 0.36, 0.021, 0.045));
  const featherGeoTip = trackGeo(createVolumetricFeatherGeo(0.16, 0.84, 0.016, 0.095));
  const featherGeoTipCovert = trackGeo(createVolumetricFeatherGeo(0.14, 0.46, 0.019, 0.055));

  const buildSeraphWing = (side: -1 | 1) => {
    const wingRoot = asSeraph(new THREE.Group());
    wingRoot.position.set(side * 0.125, 0.215, -0.184);
    chest.add(wingRoot);

    const hingeMount = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.032, 0.13, 6, 10)),
      seraphGoldMat,
    );
    hingeMount.rotation.z = side * -0.25;
    hingeMount.position.set(side * 0.024, -0.02, -0.012);
    wingRoot.add(hingeMount);

    const hingeGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.020, 0)), seraphGemMat);
    hingeGem.scale.set(0.85, 1.3, 0.72);
    hingeGem.position.set(side * 0.026, -0.01, -0.042);
    wingRoot.add(hingeGem);

    const innerSpar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.030, 0.38, 10)),
      seraphGoldMat,
    );
    innerSpar.rotation.z = side * -1.18;
    innerSpar.position.set(side * 0.18, 0.10, -0.015);
    wingRoot.add(innerSpar);

    const innerBolster = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.036, 0.28, 6, 10)),
      seraphSilverMat,
    );
    innerBolster.rotation.z = side * -1.18;
    innerBolster.scale.set(1.0, 1.0, 1.35);
    innerBolster.position.set(side * 0.17, 0.092, -0.028);
    wingRoot.add(innerBolster);

    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      const px = side * (0.045 + u * 0.28);
      const py = 0.018 + u * 0.145;
      const rotZ = side * (0.26 + u * 0.46);

      const primary = new THREE.Mesh(featherGeoInner, seraphFeatherMat);
      primary.position.set(px, py, -0.028 - (i % 2) * 0.012);
      primary.rotation.z = rotZ;
      primary.rotation.y = side * -0.15;
      primary.scale.setScalar(0.92 + u * 0.24);
      primary.castShadow = true;
      wingRoot.add(primary);

      for (const zLayer of [0.022, -0.048]) {
        const covert = new THREE.Mesh(featherGeoInnerCovert, seraphFeatherMat);
        covert.position.set(px, py + 0.018, zLayer - (i % 2) * 0.008);
        covert.rotation.z = rotZ * 0.94;
        covert.rotation.y = side * (zLayer > 0 ? -0.22 : -0.08);
        covert.rotation.x = zLayer > 0 ? 0.14 : -0.14;
        covert.scale.setScalar(0.95 + u * 0.18);
        wingRoot.add(covert);
      }
    }

    const wingMid = new THREE.Group();
    wingMid.position.set(side * 0.34, 0.165, -0.025);
    wingRoot.add(wingMid);

    const midSpar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.024, 0.39, 10)),
      seraphSilverMat,
    );
    midSpar.rotation.z = side * -1.26;
    midSpar.position.set(side * 0.18, 0.095, 0);
    wingMid.add(midSpar);

    const midBolster = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.032, 0.30, 6, 10)),
      seraphSilverMat,
    );
    midBolster.rotation.z = side * -1.26;
    midBolster.scale.set(1.0, 1.0, 1.32);
    midBolster.position.set(side * 0.18, 0.088, -0.014);
    wingMid.add(midBolster);

    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const px = side * (0.025 + u * 0.32);
      const py = 0.012 + u * 0.15;
      const rotZ = side * (0.46 + u * 0.44);

      const primary = new THREE.Mesh(featherGeoMid, seraphFeatherMat);
      primary.position.set(px, py, -0.012 - (i % 2) * 0.010);
      primary.rotation.z = rotZ;
      primary.rotation.y = side * -0.12;
      primary.scale.set(0.96 + u * 0.22, 0.88 + u * 0.32, 1.12);
      primary.castShadow = true;
      wingMid.add(primary);

      for (const zLayer of [0.026, -0.044]) {
        const covert = new THREE.Mesh(featherGeoMidCovert, seraphFeatherMat);
        covert.position.set(px, py + 0.02, zLayer - (i % 2) * 0.008);
        covert.rotation.z = rotZ * 0.92;
        covert.rotation.y = side * (zLayer > 0 ? -0.18 : -0.06);
        covert.rotation.x = zLayer > 0 ? 0.12 : -0.12;
        covert.scale.set(0.98 + u * 0.16, 0.92 + u * 0.22, 1.15);
        wingMid.add(covert);
      }
    }

    const wingTip = new THREE.Group();
    wingTip.position.set(side * 0.35, 0.165, -0.015);
    wingMid.add(wingTip);

    const tipSpar = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.018, 0.32, 8)),
      seraphGoldMat,
    );
    tipSpar.rotation.z = side * -1.38;
    tipSpar.position.set(side * 0.14, 0.055, 0);
    wingTip.add(tipSpar);

    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const px = side * (0.035 + u * 0.25);
      const py = 0.018 + u * 0.12;
      const rotZ = side * (0.70 + u * 0.82);

      const primary = new THREE.Mesh(featherGeoTip, seraphFeatherMat);
      primary.position.set(px, py, -0.010 - (i % 2) * 0.010);
      primary.rotation.z = rotZ;
      primary.rotation.y = side * -0.08;
      primary.scale.set(0.98, 0.94 + (1 - Math.abs(u - 0.45)) * 0.28, 1.12);
      primary.castShadow = true;
      wingTip.add(primary);

      if (i < 7) {
        for (const zLayer of [0.022, -0.038]) {
          const covert = new THREE.Mesh(featherGeoTipCovert, seraphFeatherMat);
          covert.position.set(px, py + 0.014, zLayer);
          covert.rotation.z = rotZ * 0.92;
          covert.rotation.y = side * (zLayer > 0 ? -0.14 : -0.04);
          covert.rotation.x = zLayer > 0 ? 0.10 : -0.10;
          covert.scale.set(0.98, 0.94 + u * 0.14, 1.15);
          wingTip.add(covert);
        }
      }
    }

    return { wingRoot, wingMid, wingTip };
  };
  const leftWing = buildSeraphWing(-1);
  const rightWing = buildSeraphWing(1);

  // 5. Head: Winged Paladin Closed Helmet
  const sHelmGroup = asSeraph(new THREE.Group());
  head.add(sHelmGroup);

  const sHelmDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.13, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.64)),
    seraphHelmMat,
  );
  sHelmDome.scale.set(0.94, 1.14, 1.05);
  sHelmDome.position.set(0, 0.118, -0.005);
  sHelmDome.rotation.x = -0.18;
  sHelmDome.castShadow = true;
  sHelmGroup.add(sHelmDome);

  const sVisorBack = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.112, 0.104, 0.115, 16, 1, false, -0.82, 1.64)),
    seraphDarkSteelMat,
  );
  sVisorBack.position.set(0, 0.082, 0.006);
  sHelmGroup.add(sVisorBack);

  for (const side of [-1, 1]) {
    const faceGuard = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.122, 0.108, 0.112, 14, 1, true, side > 0 ? 0.22 : -1.48, 1.26)),
      seraphHelmMat,
    );
    faceGuard.scale.set(0.95, 1, 1.04);
    faceGuard.position.set(side * 0.006, 0.072, 0.01);
    faceGuard.castShadow = true;
    sHelmGroup.add(faceGuard);
  }

  const sVisorBrow = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.133, 0.135, 0.026, 20, 1, true, -0.92, 1.84)),
    seraphGoldMat,
  );
  sVisorBrow.scale.set(0.94, 1, 1.06);
  sVisorBrow.position.set(0, 0.145, 0.01);
  sVisorBrow.rotation.x = 0.22;
  sHelmGroup.add(sVisorBrow);

  const sHelmCrest = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.124, 0.019, 8, 22, Math.PI * 0.94)),
    seraphGoldMat,
  );
  sHelmCrest.rotation.y = Math.PI * 0.5;
  sHelmCrest.rotation.z = -0.06;
  sHelmCrest.position.set(0, 0.14, -0.006);
  sHelmGroup.add(sHelmCrest);

  const sHelmGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), seraphGemMat);
  sHelmGem.scale.set(0.85, 1.35, 0.6);
  sHelmGem.position.set(0, 0.152, 0.132);
  sHelmGroup.add(sHelmGem);

  const sHelmNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.116, 0.136, 0.105, 18, 1, true, Math.PI * 0.5, Math.PI)),
    seraphHelmMat,
  );
  sHelmNeck.position.set(0, 0.048, -0.018);
  sHelmGroup.add(sHelmNeck);

  for (const side of [-1, 1]) {
    const helmEarWing = new THREE.Group();
    helmEarWing.position.set(side * 0.112, 0.145, -0.01);
    helmEarWing.rotation.set(-0.22, side * -0.22, side * -0.26);
    sHelmGroup.add(helmEarWing);

    const earGoldBase = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.055, 6)), seraphGoldMat);
    earGoldBase.rotation.z = side * -0.35;
    helmEarWing.add(earGoldBase);

    for (let f = 0; f < 4; f++) {
      const wFeather = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.01, 0.16 - f * 0.024, 0.032)),
        seraphSilverMat,
      );
      wFeather.position.set(side * (0.014 + f * 0.006), 0.068 - f * 0.014, -0.022 - f * 0.022);
      wFeather.rotation.x = -0.36 - f * 0.16;
      wFeather.rotation.z = side * -0.22;
      helmEarWing.add(wFeather);
    }
  }

  // 6. Seraph Arms
  const attachSeraphArm = (
    arm: { shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group; fingers: THREE.Group },
    side: -1 | 1,
  ) => {
    const sPauldron = asSeraph(new THREE.Group());
    arm.shoulder.add(sPauldron);

    const mailS = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.076, 14, 12)), chainmailMat);
    sPauldron.add(mailS);

    for (let tier = 0; tier < 3; tier++) {
      const pr = 0.098 - tier * 0.009;
      const pPlate = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(pr, 14, 10, 0, Math.PI, 0, Math.PI * 0.58)),
        seraphSilverMat,
      );
      pPlate.rotation.z = side * (-0.34 - tier * 0.18);
      pPlate.rotation.y = side === 1 ? 0 : Math.PI;
      pPlate.position.set(side * (0.014 + tier * 0.005), 0.018 - tier * 0.042, 0);
      pPlate.castShadow = true;
      sPauldron.add(pPlate);

      const pGoldRim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(pr * 0.98, 0.007, 6, 16, Math.PI)),
        seraphGoldMat,
      );
      pGoldRim.rotation.copy(pPlate.rotation);
      pGoldRim.position.set(side * (0.016 + tier * 0.005), -0.002 - tier * 0.042, 0);
      sPauldron.add(pGoldRim);
    }

    const sideGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), seraphGemMat);
    sideGem.position.set(side * 0.098, -0.028, 0.018);
    sPauldron.add(sideGem);
    const sideGemRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.006, 6, 14)), seraphGoldMat);
    sideGemRing.rotation.y = Math.PI * 0.5;
    sideGemRing.position.copy(sideGem.position);
    sPauldron.add(sideGemRing);

    for (let f = 0; f < 4; f++) {
      const pwFeather = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.014, 0.14 - f * 0.018, 0.036)),
        seraphSilverMat,
      );
      pwFeather.position.set(side * (0.04 + f * 0.018), 0.092 - f * 0.016, -0.01 - f * 0.014);
      pwFeather.rotation.z = side * (-0.36 - f * 0.18);
      pwFeather.rotation.x = -0.18 - f * 0.1;
      pwFeather.castShadow = true;
      sPauldron.add(pwFeather);
    }

    const sRerebrace = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.064, 0.056, 0.14, 14)),
      seraphSilverMat,
    );
    sRerebrace.position.y = -0.165;
    sPauldron.add(sRerebrace);

    const sRereGold = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.014, 14)),
      seraphGoldMat,
    );
    sRereGold.position.y = -0.105;
    sPauldron.add(sRereGold);

    const sElbowGroup = asSeraph(new THREE.Group());
    arm.elbow.add(sElbowGroup);

    const sCouter = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.056, 1)), seraphSilverMat);
    sCouter.scale.set(0.85, 1.15, 0.9);
    sCouter.position.z = -0.022;
    sElbowGroup.add(sCouter);

    const sVambrace = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.056, 0.044, 0.21, 14)),
      seraphSilverMat,
    );
    sVambrace.position.y = -0.135;
    sVambrace.castShadow = true;
    sElbowGroup.add(sVambrace);

    const sVamWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.12, 0.042)), seraphGoldMat);
    sVamWing.position.set(side * 0.048, -0.135, 0.005);
    sElbowGroup.add(sVamWing);

    const sWristGroup = asSeraph(new THREE.Group());
    arm.wrist.add(sWristGroup);
    const sCuff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.086, 0.086)), seraphStrapMat);
    sCuff.position.set(0, -0.044, 0.004);
    const sKnuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.068, 0.086)), seraphSilverMat);
    sKnuckle.position.set(side * 0.02, -0.044, 0.004);
    const sCuffGold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.016, 0.09)), seraphGoldMat);
    sCuffGold.position.set(0, -0.008, 0.004);
    sWristGroup.add(sCuff, sKnuckle, sCuffGold);

    const fingerGeoS = trackGeo(new THREE.CapsuleGeometry(0.009, 0.05, 4, 6));
    for (let f = 0; f < 4; f++) {
      const sFinger = asSeraph(new THREE.Mesh(fingerGeoS, seraphSilverMat));
      const lenScale = f === 1 ? 1.08 : f === 3 ? 0.85 : 1.0;
      sFinger.scale.set(1.2, lenScale * 0.95, 1.2);
      sFinger.position.set(side * 0.003, -0.028 * lenScale, (f - 1.5) * 0.0175);
      arm.fingers.add(sFinger);
    }
  };
  attachSeraphArm(leftArm, -1);
  attachSeraphArm(rightArm, 1);

  // 7. Seraph Legs
  const attachSeraphLeg = (leg: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group }) => {
    const sCuisseGroup = asSeraph(new THREE.Group());
    leg.hip.add(sCuisseGroup);

    const sCuisse = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.086, 0.068, 0.30, 14)),
      seraphSilverMat,
    );
    sCuisse.scale.set(0.97, 1, 1.09);
    sCuisse.position.y = -0.225;
    sCuisse.castShadow = true;
    sCuisseGroup.add(sCuisse);

    for (const ty of [-0.10, -0.35]) {
      const cTrim = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(ty > -0.2 ? 0.087 : 0.071, ty > -0.2 ? 0.087 : 0.071, 0.016, 14)),
        seraphGoldMat,
      );
      cTrim.scale.set(0.98, 1, 1.1);
      cTrim.position.y = ty;
      sCuisseGroup.add(cTrim);
    }

    const sKneeGroup = asSeraph(new THREE.Group());
    leg.knee.add(sKneeGroup);

    const sPoleyn = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.076, 1)), seraphSilverMat);
    sPoleyn.scale.set(0.95, 1.18, 0.88);
    sPoleyn.position.set(0, 0, 0.026);
    sPoleyn.castShadow = true;
    sKneeGroup.add(sPoleyn);

    const sPoleynRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.056, 0.008, 6, 14)), seraphGoldMat);
    sPoleynRim.position.set(0, 0.004, 0.042);
    sKneeGroup.add(sPoleynRim);

    const sGreave = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.067, 0.046, 0.35, 14)),
      seraphSilverMat,
    );
    sGreave.scale.set(0.95, 1, 1.13);
    sGreave.position.y = -0.205;
    sGreave.castShadow = true;
    sKneeGroup.add(sGreave);

    const sShinWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.14, 0.018)), seraphGoldMat);
    sShinWing.position.set(0, -0.14, 0.068);
    sKneeGroup.add(sShinWing);

    for (const sy of [-0.14, -0.29]) {
      const strap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.063, 0.058, 0.018, 14)),
        seraphStrapMat,
      );
      strap.scale.set(0.96, 1, 1.14);
      strap.position.y = sy;
      sKneeGroup.add(strap);
    }

    const sAnkleGroup = asSeraph(new THREE.Group());
    leg.ankle.add(sAnkleGroup);

    const sBootBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.102, 0.06, 0.216)), seraphSilverMat);
    sBootBody.position.set(0, -0.044, 0.056);
    sBootBody.castShadow = true;
    const sBootToe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.051, 10, 8)), seraphSilverMat);
    sBootToe.scale.set(1.0, 0.58, 1.28);
    sBootToe.position.set(0, -0.05, 0.158);
    const sBootTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.106, 0.014, 0.11)), seraphGoldMat);
    sBootTrim.position.set(0, -0.018, 0.04);
    sAnkleGroup.add(sBootBody, sBootToe, sBootTrim);
  };
  attachSeraphLeg(leftLeg);
  attachSeraphLeg(rightLeg);

  // 8. Dual-Wielded Radiant Gold-Winged Greatswords + Lightning Ribbons
  for (const child of swordGroup.children) {
    baseSwordMeshes.push(child);
  }

  const bladeAuraMat = createBladeAuraShaderMaterial();
  disposables.push(bladeAuraMat);

  const seraphSwordGripGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.019, 0.22, 10));
  const seraphSwordPomGeo = trackGeo(new THREE.OctahedronGeometry(0.03, 0));
  const seraphSwordPomGemGeo = trackGeo(new THREE.OctahedronGeometry(0.016, 0));
  const seraphSwordGuardCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
  const seraphSwordGuardGemGeo = trackGeo(new THREE.OctahedronGeometry(0.022, 0));
  const seraphSwordWingGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.034, 0.145));
  const seraphSwordTipWingGeo = trackGeo(new THREE.ConeGeometry(0.02, 0.082, 6));
  const seraphSwordBladeGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.78, 0.068));
  const seraphSwordRuneGeo = trackGeo(new THREE.BoxGeometry(0.017, 0.62, 0.018));
  const seraphSwordPointGeo = trackGeo(new THREE.ConeGeometry(0.039, 0.19, 4));
  const seraphBladeAuraPlaneGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.94, 1, 8));

  const buildSeraphLightningSword = (phaseShift: number): THREE.Group => {
    const grp = new THREE.Group();

    const ssGrip = new THREE.Mesh(seraphSwordGripGeo, seraphStrapMat);
    const ssPommel = new THREE.Mesh(seraphSwordPomGeo, seraphGoldMat);
    ssPommel.position.y = -0.125;
    const ssPomGem = new THREE.Mesh(seraphSwordPomGemGeo, seraphGemMat);
    ssPomGem.position.set(0, -0.125, 0.018);

    const ssGuardCore = new THREE.Mesh(seraphSwordGuardCoreGeo, seraphGoldMat);
    ssGuardCore.scale.set(0.95, 0.9, 1.35);
    ssGuardCore.position.y = 0.115;
    for (const gx of [-0.022, 0.022]) {
      const ssGuardGem = new THREE.Mesh(seraphSwordGuardGemGeo, seraphGemMat);
      ssGuardGem.position.set(gx, 0.115, 0);
      grp.add(ssGuardGem);
    }

    for (const qz of [-1, 1]) {
      const wingGuard = new THREE.Mesh(seraphSwordWingGeo, seraphGoldMat);
      wingGuard.position.set(0, 0.132, qz * 0.088);
      wingGuard.rotation.x = qz * -0.34;
      const wingTip = new THREE.Mesh(seraphSwordTipWingGeo, seraphGoldMat);
      wingTip.position.set(0, 0.165, qz * 0.162);
      wingTip.rotation.x = qz * 0.72;
      grp.add(wingGuard, wingTip);
    }

    const ssBlade = new THREE.Mesh(seraphSwordBladeGeo, seraphSilverMat);
    ssBlade.position.y = 0.515;
    ssBlade.castShadow = true;
    const ssGoldRune = new THREE.Mesh(seraphSwordRuneGeo, seraphGoldMat);
    ssGoldRune.position.y = 0.455;
    const ssTip = new THREE.Mesh(seraphSwordPointGeo, seraphSilverMat);
    ssTip.scale.set(0.32, 1, 1.0);
    ssTip.position.y = 0.99;
    ssTip.castShadow = true;
    grp.add(ssGrip, ssPommel, ssPomGem, ssGuardCore, ssBlade, ssGoldRune, ssTip);

    const bladeAuraMesh = new THREE.Mesh(seraphBladeAuraPlaneGeo, bladeAuraMat);
    bladeAuraMesh.position.y = 0.58;
    bladeAuraMesh.rotation.y = Math.PI * 0.5;
    const bladeAuraMesh2 = new THREE.Mesh(seraphBladeAuraPlaneGeo, bladeAuraMat);
    bladeAuraMesh2.position.y = 0.58;
    grp.add(bladeAuraMesh, bladeAuraMesh2);

    const ribbonConfigs = [
      { color: 0xffffff, width: 0.014, phase: 0.0 + phaseShift, speed: 4.8, radius: 0.048, isWhite: true },
      { color: 0x38bdf8, width: 0.020, phase: 2.1 + phaseShift, speed: -5.4, radius: 0.062, isWhite: false },
      { color: 0x7dd3fc, width: 0.016, phase: 4.2 + phaseShift, speed: 6.2, radius: 0.056, isWhite: false },
    ];
    for (const cfg of ribbonConfigs) {
      const { slot, mat } = buildLightningRibbon(
        26,
        cfg.color,
        cfg.width,
        cfg.phase,
        cfg.speed,
        cfg.radius,
        cfg.isWhite,
      );
      disposables.push(slot.geo, mat);
      lightningRibbons.push(slot);
      grp.add(slot.mesh);
    }

    return grp;
  };

  const sSwordGroup = buildSeraphLightningSword(0);
  swordGroup.add(sSwordGroup);
  seraphicSwordMeshes.push(sSwordGroup);

  const leftSwordGroup = new THREE.Group();
  leftSwordGroup.position.set(0.006, -0.058, 0.012);
  leftSwordGroup.rotation.set(Math.PI * 0.46, 0, 0);
  leftArm.wrist.add(leftSwordGroup);
  const leftSeraphSword = buildSeraphLightningSword(1.75);
  leftSwordGroup.add(leftSeraphSword);

  // 8B. DIVINE GOD BOW + CIRCULAR LIGHTNING GRIP AURA
  const seraphBowGroup = new THREE.Group();
  bowGroup.add(seraphBowGroup);
  seraphicBowMeshes.push(seraphBowGroup);

  const divineBowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.86, -0.24),
    new THREE.Vector3(0, -0.78, -0.34),
    new THREE.Vector3(0, -0.66, -0.25),
    new THREE.Vector3(0, -0.45, -0.04),
    new THREE.Vector3(0, -0.22, 0.045),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.22, 0.045),
    new THREE.Vector3(0, 0.45, -0.04),
    new THREE.Vector3(0, 0.66, -0.25),
    new THREE.Vector3(0, 0.78, -0.34),
    new THREE.Vector3(0, 0.86, -0.24),
  ]);
  const divineStave = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(divineBowCurve, 48, 0.021, 12, false)),
    seraphGoldMat,
  );
  divineStave.castShadow = true;
  seraphBowGroup.add(divineStave);

  const divineGrip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.027, 0.027, 0.20, 14)),
    seraphSilverMat,
  );
  seraphBowGroup.add(divineGrip);

  for (const gy of [-0.095, 0.095]) {
    const gripCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 14)),
      seraphGoldMat,
    );
    gripCollar.position.y = gy;
    seraphBowGroup.add(gripCollar);
  }

  const bowGuardArch = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.145, 0.014, 10, 24, Math.PI * 1.08)),
    seraphGoldMat,
  );
  bowGuardArch.rotation.y = Math.PI * 0.5;
  bowGuardArch.rotation.x = Math.PI * 0.5 - Math.PI * 0.54;
  bowGuardArch.position.set(0, 0, 0.025);
  seraphBowGroup.add(bowGuardArch);

  const bowGuardPlate = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.128, 0.011, 8, 22, Math.PI * 0.96)),
    seraphSilverMat,
  );
  bowGuardPlate.rotation.y = Math.PI * 0.5;
  bowGuardPlate.rotation.x = Math.PI * 0.5 - Math.PI * 0.48;
  bowGuardPlate.position.set(0, 0, 0.02);
  seraphBowGroup.add(bowGuardPlate);

  const bowCenterGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.028, 0)), seraphGemMat);
  bowCenterGem.scale.set(0.75, 1.35, 0.85);
  bowCenterGem.position.set(0, 0, 0.168);
  seraphBowGroup.add(bowCenterGem);

  for (const sideX of [-0.03, 0.03]) {
    const sideGripGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.016, 0)), seraphGemMat);
    sideGripGem.scale.set(0.55, 1.15, 0.95);
    sideGripGem.position.set(sideX, 0, 0.02);
    seraphBowGroup.add(sideGripGem);
  }

  const divineWingBladeShape = new THREE.Shape();
  divineWingBladeShape.moveTo(0, 0);
  divineWingBladeShape.quadraticCurveTo(0.065, 0.16, 0.048, 0.36);
  divineWingBladeShape.quadraticCurveTo(0.025, 0.54, -0.055, 0.68);
  divineWingBladeShape.lineTo(-0.022, 0.46);
  divineWingBladeShape.quadraticCurveTo(0.005, 0.24, -0.018, 0.04);
  divineWingBladeShape.closePath();

  const divineWingBladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(divineWingBladeShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  divineWingBladeGeo.rotateY(-Math.PI * 0.5);
  divineWingBladeGeo.translate(0.009, 0, 0);

  const dFeatherGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.22, 0.042));
  for (const dir of [-1, 1]) {
    const wingBlade = new THREE.Mesh(divineWingBladeGeo, seraphSilverMat);
    wingBlade.position.set(0, dir * 0.12, 0.032);
    wingBlade.scale.set(1, dir, 1);
    wingBlade.rotation.x = dir * 0.34;
    wingBlade.castShadow = true;
    seraphBowGroup.add(wingBlade);

    const crownRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.036, 0.008, 8, 16)), seraphGoldMat);
    crownRing.rotation.y = Math.PI * 0.5;
    crownRing.position.set(0, dir * 0.26, 0.042);
    seraphBowGroup.add(crownRing);

    const midJewel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), seraphGemMat);
    midJewel.scale.set(0.65, 1.25, 0.85);
    midJewel.position.set(0, dir * 0.26, 0.052);
    seraphBowGroup.add(midJewel);

    const tipHornGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.02, 0)), seraphGemMat);
    tipHornGem.position.set(0, dir * 0.72, -0.295);
    seraphBowGroup.add(tipHornGem);

    const nockRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.026, 0.006, 6, 14)), seraphGoldMat);
    nockRing.rotation.y = Math.PI * 0.5;
    nockRing.position.set(0, dir * 0.66, -0.25);
    seraphBowGroup.add(nockRing);

    for (let f = 0; f < 4; f++) {
      const featherMesh = new THREE.Mesh(dFeatherGeo, f % 2 === 0 ? seraphGoldMat : seraphSilverMat);
      const fy = dir * (0.24 + f * 0.13);
      const fz = 0.015 - f * 0.068;
      featherMesh.position.set(0, fy, fz);
      featherMesh.rotation.x = dir * (0.62 + f * 0.14);
      featherMesh.scale.set(1, 0.82 + f * 0.14, 1);
      featherMesh.castShadow = true;
      seraphBowGroup.add(featherMesh);
    }
  }

  const divineArrowGroup = new THREE.Group();
  nockedArrow.add(divineArrowGroup);
  seraphicBowMeshes.push(divineArrowGroup);

  const dArrowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    metalness: 0.78,
    roughness: 0.16,
  });
  disposables.push(dArrowMat);

  const dShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.011, 0.82, 10)), dArrowMat);
  dShaft.rotation.x = Math.PI * 0.5;
  dShaft.position.z = 0.41;
  const dHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.15, 4)), seraphGemMat);
  dHead.scale.set(1.18, 1, 0.42);
  dHead.rotation.x = Math.PI * 0.5;
  dHead.position.z = 0.84;
  const dHeadGuard = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), seraphGoldMat);
  dHeadGuard.scale.set(1.25, 0.65, 1.15);
  dHeadGuard.position.z = 0.75;
  divineArrowGroup.add(dShaft, dHead, dHeadGuard);

  for (let af = 0; af < 3; af++) {
    const ang = (af / 3) * Math.PI * 2;
    const dFletch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.004, 0.042, 0.14)), dArrowMat);
    dFletch.rotation.z = ang;
    dFletch.position.set(Math.sin(-ang) * 0.02, Math.cos(ang) * 0.02, 0.08);
    divineArrowGroup.add(dFletch);
  }

  const seraphQuiverGroup = new THREE.Group();
  quiverGroup.add(seraphQuiverGroup);
  seraphicBowMeshes.push(seraphQuiverGroup);

  const sQuiverBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.046, 0.45, 12)), seraphSilverMat);
  sQuiverBody.castShadow = true;
  const sQuiverRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.052, 12)), seraphGoldMat);
  sQuiverRim.position.y = 0.20;
  const sQuiverGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), seraphGemMat);
  sQuiverGem.position.set(0, 0.06, -0.056);
  seraphQuiverGroup.add(sQuiverBody, sQuiverRim, sQuiverGem);

  const bowGripAuraGroup = new THREE.Group();
  bowGripAuraGroup.position.set(0, 0, 0);
  bowGroup.add(bowGripAuraGroup);

  const gripRingMat = createGripLightningRingMaterial();
  disposables.push(gripRingMat);
  const bowGripRingMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.68, 0.68)), gripRingMat);
  bowGripRingMesh.position.set(0, 0, 0.018);
  bowGripRingMesh.frustumCulled = false;
  bowGripAuraGroup.add(bowGripRingMesh);

  const gripCircleConfigs = [
    { color: 0xffffff, width: 0.014, phase: 0.0, speed: 5.4, radius: 0.195, isWhite: true, rotX: 0.04, rotY: 0.0 },
    { color: 0x38bdf8, width: 0.022, phase: 1.9, speed: -4.8, radius: 0.215, isWhite: false, rotX: 0.28, rotY: 0.24 },
    { color: 0x7dd3fc, width: 0.017, phase: 3.8, speed: 6.2, radius: 0.205, isWhite: false, rotX: -0.24, rotY: -0.22 },
  ];
  for (const gcfg of gripCircleConfigs) {
    const { slot, mat } = buildCircleLightningRibbon(
      48,
      gcfg.color,
      gcfg.width,
      gcfg.phase,
      gcfg.speed,
      gcfg.radius,
      gcfg.isWhite,
    );
    slot.mesh.rotation.set(gcfg.rotX, gcfg.rotY, 0);
    disposables.push(slot.geo, mat);
    circleLightningRibbons.push(slot);
    bowGripAuraGroup.add(slot.mesh);
  }

  // 9. Fantasy Aura & Transformation Light Effects
  const auraGroup = new THREE.Group();
  group.add(auraGroup);

  const auraVeilMat = createAuraVeilShaderMaterial();
  disposables.push(auraVeilMat);
  const auraVeilGeo = trackGeo(new THREE.CylinderGeometry(0.72, 0.94, 2.25, 28, 6, true));
  const auraVeilMesh = new THREE.Mesh(auraVeilGeo, auraVeilMat);
  auraVeilMesh.position.y = 1.25;
  auraVeilMesh.frustumCulled = false;
  auraGroup.add(auraVeilMesh);

  const auraRuneMat = new THREE.MeshBasicMaterial({
    map: textures.magicRuneRing,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(auraRuneMat);
  const auraRuneGeo = trackGeo(new THREE.PlaneGeometry(2.8, 2.8));
  auraRuneGeo.rotateX(-Math.PI / 2);
  const auraRuneMesh = new THREE.Mesh(auraRuneGeo, auraRuneMat);
  auraRuneMesh.position.y = 0.08;
  auraRuneMesh.frustumCulled = false;
  auraGroup.add(auraRuneMesh);

  const beamMat = createTransformBeamShaderMaterial();
  disposables.push(beamMat);
  const transformBeamMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 1.35, 9.5, 24, 1, true)),
    beamMat,
  );
  transformBeamMesh.position.y = 4.5;
  transformBeamMesh.visible = false;
  transformBeamMesh.frustumCulled = false;
  auraGroup.add(transformBeamMesh);

  const moteCount = 44;
  const auraParticlePositions = new Float32Array(moteCount * 3);
  const auraParticlePhases = new Float32Array(moteCount);
  const auraParticleRadii = new Float32Array(moteCount);
  const auraParticleSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    auraParticlePhases[i] = (i / moteCount) * Math.PI * 2 + Math.random() * 0.5;
    auraParticleRadii[i] = 0.55 + (i % 5) * 0.16;
    auraParticleSpeeds[i] = 0.55 + (i % 4) * 0.22;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(auraParticlePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: textures.sparkSprite,
    color: 0xbae6fd,
    size: 0.24,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  disposables.push(moteMat);
  const auraParticles = new THREE.Points(moteGeo, moteMat);
  auraParticles.frustumCulled = false;
  auraGroup.add(auraParticles);

  const auraLight = new THREE.PointLight(0x7dd3fc, 0, 7.5, 2);
  auraLight.castShadow = false;
  auraLight.position.set(0, 1.45, 0.25);
  auraGroup.add(auraLight);

  return {
    rig: {
      root: group,
      pelvis,
      waist,
      chest,
      neck,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      leftWrist: leftArm.wrist,
      leftFingers: leftArm.fingers,
      leftThumb: leftArm.thumb,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      rightWrist: rightArm.wrist,
      rightFingers: rightArm.fingers,
      rightThumb: rightArm.thumb,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: leftLeg.ankle,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: rightLeg.ankle,
      leftTasset,
      rightTasset,
      capeUpper,
      capeMid,
      capeLower,
      swordGroup,
      leftSwordGroup,
      shieldGroup,
      bowGroup,
      bowGripAuraGroup,
      bowGripRingMesh,
      quiverGroup,
      nockedArrow,
      bowStringTop,
      bowStringBottom,
      slashTrailMesh,
      leftSlashTrailMesh,
      bashTrailMesh,
      slashLight,
      leftWingRoot: leftWing.wingRoot,
      leftWingMid: leftWing.wingMid,
      leftWingTip: leftWing.wingTip,
      rightWingRoot: rightWing.wingRoot,
      rightWingMid: rightWing.wingMid,
      rightWingTip: rightWing.wingTip,
      auraGroup,
      auraVeilMesh,
      auraRuneMesh,
      transformBeamMesh,
      auraParticles,
      auraLight,
    },
    armorMeshes,
    bareMeshes,
    slotMeshes,
    bareSlotMeshes,
    kings2Ornaments,
    seraphicMeshes,
    baseSwordMeshes,
    seraphicSwordMeshes,
    baseBowMeshes,
    seraphicBowMeshes,
    lightningRibbons,
    circleLightningRibbons,
    bladeAuraMat,
    gripRingMat,
    bowStringMat,
    armorMaterials: {
      steelMat,
      helmTrimMat,
      darkSteelMat,
      bronzeMat,
      chainmailMat,
      capeMat,
      shieldFaceMat,
      bladeMat,
      helmSteelMat,
      helmBronzeMat,
      armorSteelMat,
      armorDarkMat,
      armorChainMat,
      armorBronzeMat,
      armorCapeMat,
      armsSteelMat,
      armsDarkMat,
      armsChainMat,
      armsBronzeMat,
      bootsSteelMat,
      bootsDarkMat,
      ringMat,
      neckMat,
      swordBladeMat,
      swordGuardMat,
      shieldBodyMat,
      bowStaveMat,
      bowTrimMat,
    },
    featherWindUniforms,
    auraParticlePhases,
    auraParticleRadii,
    auraParticleSpeeds,
    auraParticlePositions,
    slashCrescentGeo,
    spinCrescentGeo,
    disposables,
  };
}
