import * as THREE from 'three';
import { ARMOR_SET_DEFS, type ArmorSetTier, type GearPieceSlot } from './progression';
import { PIECE_SLOT_LABEL_TH } from './inventory';

export type WorldDropKind = 'gold' | 'hp_potion' | 'beast_trophy' | 'boss_core' | 'gear_piece';

export interface WorldDrop {
  id: string;
  mapId: string;
  kind: WorldDropKind;
  amount: number;
  gearTier?: ArmorSetTier;
  gearPiece?: GearPieceSlot;
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

interface DropNode {
  drop: WorldDrop;
  group: THREE.Group;
  visualRoot: THREE.Object3D;
  ring: THREE.Mesh;
  beam: THREE.Mesh | null;
  label: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  labelMat: THREE.SpriteMaterial;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial | null;
  iconMat: THREE.SpriteMaterial | null;
  baseVisualY: number;
  isChest: boolean;
  phase: number;
  lastPickupAttemptMs: number;
}

const _camPosScratch = new THREE.Vector3();

function getDropVisualSpec(drop: WorldDrop): { color: number; text: string } {
  if (drop.kind === 'gear_piece' && drop.gearTier && drop.gearPiece) {
    const def = ARMOR_SET_DEFS[drop.gearTier];
    const color = drop.gearTier === 'kings2' ? 0x38bdf8 : drop.gearTier === 'kings1' ? 0xfbbf24 : 0xf59e0b;
    return {
      color,
      text: `${PIECE_SLOT_LABEL_TH[drop.gearPiece]} Lv.${def.requiredLevel}`,
    };
  }
  if (drop.kind === 'boss_core') {
    return { color: 0xf97316, text: 'แก่นวิญญาณบอส' };
  }
  if (drop.kind === 'hp_potion') {
    return { color: 0xf43f5e, text: `น้ำยา HP x${drop.amount}` };
  }
  if (drop.kind === 'beast_trophy') {
    return { color: 0xfb923c, text: `เขี้ยวอสูร x${drop.amount}` };
  }
  return { color: 0xfacc15, text: `${drop.amount} ทอง` };
}

function createDropLabelTexture(text: string, hexColor: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 54;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 280, 54);

  const cssColor = `#${hexColor.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
  ctx.strokeStyle = cssColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, 268, 42, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text.slice(0, 22), 140, 27);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createItemDropIconTexture(kind: Exclude<WorldDropKind, 'gear_piece'>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Soft outer aura backing matching the item's rarity glow
  const haloColor =
    kind === 'boss_core'
      ? 'rgba(249, 115, 22, 0.48)'
      : kind === 'hp_potion'
        ? 'rgba(244, 63, 94, 0.42)'
        : kind === 'beast_trophy'
          ? 'rgba(251, 146, 60, 0.36)'
          : 'rgba(250, 204, 21, 0.48)';
  const halo = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  halo.addColorStop(0, haloColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);

  if (kind === 'gold') {
    const drawCoin = (cx: number, cy: number, r: number) => {
      const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.45, '#facc15');
      grad.addColorStop(0.88, '#d97706');
      grad.addColorStop(1, '#78350f');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
      ctx.stroke();

      // 4-point crest star inside coin
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.42);
      ctx.lineTo(cx + r * 0.14, cy - r * 0.14);
      ctx.lineTo(cx + r * 0.42, cy);
      ctx.lineTo(cx + r * 0.14, cy + r * 0.14);
      ctx.lineTo(cx, cy + r * 0.42);
      ctx.lineTo(cx - r * 0.14, cy + r * 0.14);
      ctx.lineTo(cx - r * 0.42, cy);
      ctx.lineTo(cx - r * 0.14, cy - r * 0.14);
      ctx.closePath();
      ctx.fill();
    };
    drawCoin(46, 76, 22);
    drawCoin(82, 74, 22);
    drawCoin(64, 52, 24);
  } else if (kind === 'hp_potion') {
    // Cork stopper
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(50, 16, 28, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Ruby flask body (matches BagItemIcon.tsx)
    const flaskGrad = ctx.createRadialGradient(64, 78, 6, 64, 74, 40);
    flaskGrad.addColorStop(0, '#fecaca');
    flaskGrad.addColorStop(0.42, '#ef4444');
    flaskGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = flaskGrad;
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(52, 30);
    ctx.lineTo(76, 30);
    ctx.lineTo(76, 44);
    ctx.lineTo(96, 68);
    ctx.bezierCurveTo(102, 78, 98, 98, 86, 108);
    ctx.bezierCurveTo(76, 114, 52, 114, 42, 108);
    ctx.bezierCurveTo(30, 98, 26, 78, 32, 68);
    ctx.lineTo(52, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Liquid wave highlight & glass shine
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.88)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 74);
    ctx.quadraticCurveTo(56, 66, 76, 64);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(49, 82, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'beast_trophy') {
    // Curved ivory Beast Fang + golden cuff (matches BagItemIcon.tsx)
    ctx.save();
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(32, 34);
    ctx.quadraticCurveTo(68, 22, 96, 46);
    ctx.quadraticCurveTo(78, 66, 90, 106);
    ctx.quadraticCurveTo(48, 98, 32, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Root collar
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(27, 28);
    ctx.lineTo(50, 26);
    ctx.lineTo(42, 46);
    ctx.lineTo(25, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bone grain line
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.75)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(56, 48);
    ctx.quadraticCurveTo(60, 70, 74, 92);
    ctx.stroke();
    ctx.restore();
  } else {
    // boss_core (matches BagItemIcon.tsx)
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    const pts = [
      [64, 12],
      [84, 34],
      [112, 44],
      [96, 72],
      [104, 104],
      [74, 98],
      [64, 118],
      [54, 98],
      [24, 104],
      [32, 72],
      [16, 44],
      [44, 34],
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const coreGrad = ctx.createRadialGradient(64, 64, 4, 64, 64, 30);
    coreGrad.addColorStop(0, '#fef08a');
    coreGrad.addColorStop(0.5, '#f97316');
    coreGrad.addColorStop(1, '#7c2d12');
    ctx.fillStyle = coreGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(64, 43);
    ctx.lineTo(72, 64);
    ctx.lineTo(64, 85);
    ctx.lineTo(56, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGoldSparkleSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 252, 220, 1)');
  g.addColorStop(0.28, 'rgba(253, 224, 71, 0.85)');
  g.addColorStop(0.65, 'rgba(245, 158, 11, 0.25)');
  g.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const MAX_DROP_SPARKLES = 144;

export class WorldDropManager {
  private scene: THREE.Scene;
  private nodes = new Map<string, DropNode>();
  private ringGeo: THREE.RingGeometry;
  private beamGeo: THREE.CylinderGeometry;
  private chestBaseGeo: THREE.BoxGeometry;
  private chestLidGeo: THREE.CylinderGeometry;
  private chestBandGeo: THREE.BoxGeometry;
  private chestLockGeo: THREE.BoxGeometry;
  private chestSeamGeo: THREE.BoxGeometry;
  private itemIconTextures = new Map<Exclude<WorldDropKind, 'gear_piece'>, THREE.CanvasTexture>();
  private chestWoodMats = new Map<ArmorSetTier, THREE.MeshStandardMaterial>();
  private chestTrimMats = new Map<ArmorSetTier, THREE.MeshStandardMaterial>();
  private chestGlowMats = new Map<ArmorSetTier, THREE.MeshBasicMaterial>();
  private sparkleTex: THREE.CanvasTexture;
  private sparkleGeo: THREE.BufferGeometry;
  private sparkleMat: THREE.ShaderMaterial;
  private sparklePoints: THREE.Points;
  private sparklePos = new Float32Array(MAX_DROP_SPARKLES * 3);
  private sparkleParams = new Float32Array(MAX_DROP_SPARKLES * 3);
  private rayHits: THREE.Intersection[] = [];
  private sparkleClock = 0;
  private sparklesDirty = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.ringGeo = new THREE.RingGeometry(0.32, 0.5, 24);
    this.beamGeo = new THREE.CylinderGeometry(0.18, 0.34, 1.35, 14, 1, true);
    this.beamGeo.translate(0, 0.675, 0);

    // Shared 3D Treasure Chest Geometries (for gear/equipment drops)
    this.chestBaseGeo = new THREE.BoxGeometry(0.56, 0.26, 0.38);
    this.chestLidGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.56, 12, 1, false, 0, Math.PI);
    this.chestLidGeo.rotateZ(Math.PI * 0.5);
    this.chestLidGeo.rotateY(Math.PI * 0.5);
    this.chestBandGeo = new THREE.BoxGeometry(0.055, 0.42, 0.41);
    this.chestLockGeo = new THREE.BoxGeometry(0.1, 0.12, 0.04);
    this.chestSeamGeo = new THREE.BoxGeometry(0.52, 0.045, 0.34);

    const iconKinds: Array<Exclude<WorldDropKind, 'gear_piece'>> = [
      'gold',
      'hp_potion',
      'beast_trophy',
      'boss_core',
    ];
    for (const k of iconKinds) {
      this.itemIconTextures.set(k, createItemDropIconTexture(k));
    }

    const tierConfigs: Record<ArmorSetTier, { wood: number; trim: number; glow: number }> = {
      starter: { wood: 0x5c3317, trim: 0xd97706, glow: 0xfef08a },
      kings1: { wood: 0x4c1d18, trim: 0xfacc15, glow: 0xfde047 },
      kings2: { wood: 0x16243d, trim: 0x38bdf8, glow: 0xbae6fd },
    };
    (['starter', 'kings1', 'kings2'] as const).forEach((tier) => {
      const cfg = tierConfigs[tier];
      this.chestWoodMats.set(
        tier,
        new THREE.MeshStandardMaterial({
          color: cfg.wood,
          roughness: 0.52,
          metalness: 0.2,
        }),
      );
      this.chestTrimMats.set(
        tier,
        new THREE.MeshStandardMaterial({
          color: cfg.trim,
          emissive: cfg.trim,
          emissiveIntensity: 0.32,
          roughness: 0.24,
          metalness: 0.85,
        }),
      );
      this.chestGlowMats.set(
        tier,
        new THREE.MeshBasicMaterial({
          color: cfg.glow,
          transparent: true,
          opacity: 0.9,
        }),
      );
    });

    this.sparkleTex = createGoldSparkleSpriteTexture();
    this.sparkleGeo = new THREE.BufferGeometry();
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(this.sparklePos, 3));
    this.sparkleGeo.setAttribute('aParam', new THREE.BufferAttribute(this.sparkleParams, 3));
    this.sparkleGeo.setDrawRange(0, 0);
    this.sparkleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMap: { value: this.sparkleTex },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aParam;
        uniform float uTime;
        varying float vAlpha;
        void main() {
          float life = fract(aParam.x + uTime * aParam.y);
          float ang = aParam.z + uTime * 0.95;
          vec3 pos = position + vec3(cos(ang) * 0.09, life * 1.05, sin(ang) * 0.09);
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          vAlpha = sin(life * 3.14159265) * 0.78;
          gl_PointSize = clamp(96.0 / max(1.2, -mvPos.z), 4.0, 20.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(tex.rgb, a);
        }
      `,
    });
    this.sparklePoints = new THREE.Points(this.sparkleGeo, this.sparkleMat);
    this.sparklePoints.frustumCulled = false;
    this.sparklePoints.visible = false;
    this.scene.add(this.sparklePoints);
  }

  private buildTreasureChest(tier: ArmorSetTier, dropId: string): THREE.Group {
    const chest = new THREE.Group();
    const woodMat = this.chestWoodMats.get(tier)!;
    const trimMat = this.chestTrimMats.get(tier)!;
    const glowMat = this.chestGlowMats.get(tier)!;

    const base = new THREE.Mesh(this.chestBaseGeo, woodMat);
    base.position.y = 0.13;
    base.userData.dropId = dropId;

    const seamGlow = new THREE.Mesh(this.chestSeamGeo, glowMat);
    seamGlow.position.y = 0.27;
    seamGlow.userData.dropId = dropId;

    const lid = new THREE.Mesh(this.chestLidGeo, woodMat);
    lid.position.y = 0.285;
    lid.userData.dropId = dropId;

    const bandLeft = new THREE.Mesh(this.chestBandGeo, trimMat);
    bandLeft.position.set(-0.18, 0.21, 0);
    bandLeft.userData.dropId = dropId;

    const bandRight = new THREE.Mesh(this.chestBandGeo, trimMat);
    bandRight.position.set(0.18, 0.21, 0);
    bandRight.userData.dropId = dropId;

    const lock = new THREE.Mesh(this.chestLockGeo, trimMat);
    lock.position.set(0, 0.25, 0.2);
    lock.userData.dropId = dropId;

    chest.add(base, seamGlow, lid, bandLeft, bandRight, lock);
    return chest;
  }

  private rebuildSparkleBuffers(): void {
    let cursor = 0;
    for (const node of this.nodes.values()) {
      const particleCount =
        node.drop.kind === 'gear_piece' || node.drop.kind === 'boss_core'
          ? 8
          : node.drop.kind === 'gold'
            ? 5
            : 3;
      for (let k = 0; k < particleCount && cursor < MAX_DROP_SPARKLES; k++) {
        const ang = (k / particleCount) * Math.PI * 2 + node.phase;
        const rad = node.isChest ? 0.22 + (k % 2) * 0.14 : 0.14 + (k % 2) * 0.1;
        this.sparklePos[cursor * 3] = node.drop.x + Math.cos(ang) * rad;
        this.sparklePos[cursor * 3 + 1] = node.drop.y + 0.12;
        this.sparklePos[cursor * 3 + 2] = node.drop.z + Math.sin(ang) * rad;
        this.sparkleParams[cursor * 3] = k / particleCount;
        this.sparkleParams[cursor * 3 + 1] = 0.34 + (k % 3) * 0.08;
        this.sparkleParams[cursor * 3 + 2] = ang;
        cursor++;
      }
    }
    this.sparkleGeo.setDrawRange(0, cursor);
    this.sparklePoints.visible = cursor > 0;
    if (cursor > 0) {
      (this.sparkleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkleGeo.attributes.aParam as THREE.BufferAttribute).needsUpdate = true;
    }
    this.sparklesDirty = false;
  }

  public syncDrops(drops: WorldDrop[]): void {
    const active = new Set<string>();
    for (let i = 0; i < drops.length; i++) {
      active.add(drops[i].id);
      this.spawnOrUpdateDrop(drops[i]);
    }
    for (const id of Array.from(this.nodes.keys())) {
      if (!active.has(id)) {
        this.removeDrop(id);
      }
    }
    if (this.sparklesDirty) {
      this.rebuildSparkleBuffers();
    }
  }

  public spawnOrUpdateDrop(drop: WorldDrop): void {
    if (this.nodes.has(drop.id)) return;
    const spec = getDropVisualSpec(drop);

    const group = new THREE.Group();
    group.position.set(drop.x, drop.y, drop.z);
    group.userData.dropId = drop.id;

    const ringMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.04;
    ring.userData.dropId = drop.id;

    const isChest = drop.kind === 'gear_piece';
    let visualRoot: THREE.Object3D;
    let baseVisualY = 0.02;
    let iconMat: THREE.SpriteMaterial | null = null;
    let beam: THREE.Mesh | null = null;
    let beamMat: THREE.MeshBasicMaterial | null = null;

    if (drop.kind === 'gear_piece') {
      const tier: ArmorSetTier = drop.gearTier ?? 'starter';
      visualRoot = this.buildTreasureChest(tier, drop.id);
      baseVisualY = 0.02;

      beamMat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      beam = new THREE.Mesh(this.beamGeo, beamMat);
      beam.userData.dropId = drop.id;
      group.add(beam);
    } else {
      const iconTex = this.itemIconTextures.get(drop.kind) ?? this.itemIconTextures.get('gold')!;
      iconMat = new THREE.SpriteMaterial({
        map: iconTex,
        transparent: true,
        depthWrite: false,
      });
      const iconSprite = new THREE.Sprite(iconMat);
      iconSprite.position.set(0, 0.45, 0);
      iconSprite.scale.set(0.62, 0.62, 1);
      iconSprite.userData.dropId = drop.id;
      visualRoot = iconSprite;
      baseVisualY = 0.45;

      if (drop.kind === 'boss_core' || drop.kind === 'gold') {
        beamMat = new THREE.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: drop.kind === 'boss_core' ? 0.26 : 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        beam = new THREE.Mesh(this.beamGeo, beamMat);
        beam.scale.set(0.75, 0.8, 0.75);
        beam.userData.dropId = drop.id;
        group.add(beam);
      }
    }

    const labelTex = createDropLabelTexture(spec.text, spec.color);
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
    });
    const label = new THREE.Sprite(labelMat);
    label.position.set(0, isChest ? 1.04 : 0.96, 0);
    label.scale.set(1.22, 0.24, 1);

    group.add(visualRoot, ring, label);
    this.scene.add(group);

    this.nodes.set(drop.id, {
      drop,
      group,
      visualRoot,
      ring,
      beam,
      label,
      labelTex,
      labelMat,
      ringMat,
      beamMat,
      iconMat,
      baseVisualY,
      isChest,
      phase: Math.random() * Math.PI * 2,
      lastPickupAttemptMs: 0,
    });
    this.sparklesDirty = true;
  }

  public removeDrop(dropId: string): WorldDrop | null {
    const node = this.nodes.get(dropId);
    if (!node) return null;
    this.scene.remove(node.group);
    node.labelTex.dispose();
    node.labelMat.dispose();
    node.ringMat.dispose();
    node.beamMat?.dispose();
    node.iconMat?.dispose();
    this.nodes.delete(dropId);
    this.sparklesDirty = true;
    return node.drop;
  }

  public tryPickDropRay(raycaster: THREE.Raycaster, playerPos: THREE.Vector3): string | null {
    let bestId: string | null = null;
    let bestDist = Infinity;

    for (const node of this.nodes.values()) {
      const dx = node.drop.x - playerPos.x;
      const dz = node.drop.z - playerPos.z;
      if (dx * dx + dz * dz > 42.25) continue;
      this.rayHits.length = 0;
      raycaster.intersectObject(node.group, true, this.rayHits);
      if (this.rayHits.length > 0 && this.rayHits[0].distance < bestDist) {
        bestDist = this.rayHits[0].distance;
        bestId = node.drop.id;
      }
    }
    return bestId;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    isPlayerDead: boolean,
    onAutoPickup: (dropId: string) => void,
  ): void {
    const now = performance.now();
    _camPosScratch.copy(cameraPos);
    if (this.sparklesDirty) {
      this.rebuildSparkleBuffers();
    }
    if (this.sparklePoints.visible) {
      this.sparkleClock += dt;
      this.sparkleMat.uniforms.uTime.value = this.sparkleClock;
    }

    for (const node of this.nodes.values()) {
      node.phase += dt * 2.6;
      if (node.isChest) {
        node.visualRoot.rotation.y += dt * 0.75;
        node.visualRoot.position.y = node.baseVisualY + Math.sin(node.phase) * 0.04;
      } else {
        node.visualRoot.position.y = node.baseVisualY + Math.sin(node.phase) * 0.08;
      }
      const pulse = 0.92 + Math.sin(node.phase * 1.4) * 0.14;
      node.ring.scale.setScalar(pulse);
      if (node.beam && node.beamMat) {
        node.beamMat.opacity = (node.isChest ? 0.22 : 0.18) + Math.sin(node.phase * 1.6) * 0.06;
      }

      if (!isPlayerDead && now - node.lastPickupAttemptMs > 650) {
        const dx = node.drop.x - playerPos.x;
        const dz = node.drop.z - playerPos.z;
        if (dx * dx + dz * dz <= 4.0) {
          node.lastPickupAttemptMs = now;
          onAutoPickup(node.drop.id);
        }
      }
    }
  }

  public clear(): void {
    for (const id of Array.from(this.nodes.keys())) {
      this.removeDrop(id);
    }
    this.rebuildSparkleBuffers();
  }

  public dispose(): void {
    this.clear();
    this.scene.remove(this.sparklePoints);
    this.sparkleGeo.dispose();
    this.sparkleMat.dispose();
    this.sparkleTex.dispose();
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.chestBaseGeo.dispose();
    this.chestLidGeo.dispose();
    this.chestBandGeo.dispose();
    this.chestLockGeo.dispose();
    this.chestSeamGeo.dispose();
    for (const tex of this.itemIconTextures.values()) tex.dispose();
    this.itemIconTextures.clear();
    for (const m of this.chestWoodMats.values()) m.dispose();
    this.chestWoodMats.clear();
    for (const m of this.chestTrimMats.values()) m.dispose();
    this.chestTrimMats.clear();
    for (const m of this.chestGlowMats.values()) m.dispose();
    this.chestGlowMats.clear();
  }
}
