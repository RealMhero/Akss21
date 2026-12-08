import * as THREE from 'three';
import type { GuardSpawnDef } from './mapData';
import { groundHeightAt } from './terrain';
import type { ProceduralTexturePack } from './textures';
import type { WorldCollider } from './world';

const guardLabelTexCache = new Map<string, THREE.CanvasTexture>();

function getGuardLabelTexture(label: string): THREE.CanvasTexture {
  const cached = guardLabelTexCache.get(label);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(12, 24, 44, 0.88)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 14);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText(label, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  guardLabelTexCache.set(label, tex);
  return tex;
}

export class VillageGuard {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  private readonly homeX: number;
  private readonly homeZ: number;
  private readonly patrolRadius: number;
  private patrolAngle: number;
  private patrolSpeed: number;
  private yaw = 0;

  private pelvis = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private head = new THREE.Group();
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(def: GuardSpawnDef, textures: ProceduralTexturePack, seedIndex: number) {
    this.homeX = def.x;
    this.homeZ = def.z;
    this.patrolRadius = def.patrolRadius;
    this.patrolAngle = (seedIndex * 1.67) % (Math.PI * 2);
    this.patrolSpeed = (seedIndex % 2 === 0 ? 1 : -1) * (0.28 + (seedIndex % 3) * 0.05);

    const startX = this.homeX + Math.cos(this.patrolAngle) * this.patrolRadius;
    const startZ = this.homeZ + Math.sin(this.patrolAngle) * this.patrolRadius;
    const startY = groundHeightAt(startX, startZ, 'village');
    this.position.set(startX, startY, startZ);
    this.group.position.copy(this.position);

    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.disposables.push(d);
      return d;
    };

    const steelMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.armorSteel,
        color: 0xcbd5e1,
        roughness: 0.34,
        metalness: 0.82,
      }),
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.32,
        metalness: 0.85,
      }),
    );
    const tunicMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.78,
      }),
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe8be9e,
        roughness: 0.68,
      }),
    );
    const woodMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.barkColor,
        color: 0x6b4423,
        roughness: 0.86,
      }),
    );
    const plumeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.65,
      }),
    );

    const shadowGeo = track(new THREE.PlaneGeometry(1.15, 1.15));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      }),
    );
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.03;
    this.group.add(shadow);

    this.pelvis.position.y = 0.92;
    this.group.add(this.pelvis);

    // Torso Cuirass & Royal Blue Surcoat
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.19, 0.54, 10)), steelMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    const surcoat = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.38, 0.25)), tunicMat);
    surcoat.position.set(0, 0.14, 0);
    const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 10)), goldMat);
    belt.position.y = 0.04;
    this.pelvis.add(torso, surcoat, belt);

    // Pauldrons
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), steelMat);
      pauldron.position.set(side * 0.26, 0.5, 0);
      this.pelvis.add(pauldron);
    }

    // Head & Plumed Guard Helmet
    this.head.position.set(0, 0.62, 0);
    this.pelvis.add(this.head);
    const face = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 12, 10)), skinMat);
    face.position.y = 0.09;
    const helm = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      steelMat,
    );
    helm.position.y = 0.115;
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.17, 0.04, 12)), goldMat);
    brim.position.y = 0.12;
    const plume = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.22, 7)), plumeMat);
    plume.rotation.x = -0.35;
    plume.position.set(0, 0.31, -0.04);
    this.head.add(face, helm, brim, plume);

    // Left Arm + Royal Kite Shield
    this.leftArm.position.set(-0.27, 0.48, 0);
    this.pelvis.add(this.leftArm);
    const lArmMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 8)), steelMat);
    lArmMesh.position.y = -0.22;
    const shield = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.56, 0.42)), tunicMat);
    shield.position.set(-0.07, -0.26, 0.1);
    const shieldTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.38, 0.24)), goldMat);
    shieldTrim.position.set(-0.075, -0.26, 0.1);
    this.leftArm.add(lArmMesh, shield, shieldTrim);

    // Right Arm + Guard Halberd Spear
    this.rightArm.position.set(0.27, 0.48, 0);
    this.pelvis.add(this.rightArm);
    const rArmMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 8)), steelMat);
    rArmMesh.position.y = -0.22;
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.026, 2.05, 8)), woodMat);
    shaft.position.set(0.04, 0.18, 0.22);
    shaft.rotation.x = 0.18;
    const spearHead = new THREE.Mesh(track(new THREE.ConeGeometry(0.075, 0.34, 4)), steelMat);
    spearHead.position.set(0.04, 1.26, 0.42);
    spearHead.rotation.x = 0.18;
    this.rightArm.add(rArmMesh, shaft, spearHead);

    // Armored Legs
    const legGeo = track(new THREE.CylinderGeometry(0.075, 0.058, 0.72, 8));
    this.leftLeg.position.set(-0.11, -0.02, 0);
    const lLegMesh = new THREE.Mesh(legGeo, steelMat);
    lLegMesh.position.y = -0.36;
    this.leftLeg.add(lLegMesh);

    this.rightLeg.position.set(0.11, -0.02, 0);
    const rLegMesh = new THREE.Mesh(legGeo, steelMat);
    rLegMesh.position.y = -0.36;
    this.rightLeg.add(rLegMesh);
    this.pelvis.add(this.leftLeg, this.rightLeg);

    // Overhead Guard Tag
    const tagMat = track(
      new THREE.SpriteMaterial({
        map: getGuardLabelTexture(def.name || 'ทหารยาม'),
        transparent: true,
        depthWrite: false,
      }),
    );
    const tag = new THREE.Sprite(tagMat);
    tag.position.set(0, 2.32, 0);
    tag.scale.set(1.65, 0.42, 1);
    this.group.add(tag);
  }

  public update(
    dt: number,
    colliders: WorldCollider[],
    getSurfaceHeight: (x: number, z: number, currentFootY?: number) => number,
  ): void {
    this.patrolAngle += this.patrolSpeed * dt;
    const targetX = this.homeX + Math.cos(this.patrolAngle) * this.patrolRadius;
    const targetZ = this.homeZ + Math.sin(this.patrolAngle) * this.patrolRadius;

    const dx = targetX - this.position.x;
    const dz = targetZ - this.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.002) {
      const moveSpeed = 2.05;
      const step = Math.min(dist, moveSpeed * dt);
      this.position.x += (dx / dist) * step;
      this.position.z += (dz / dist) * step;
      this.yaw = Math.atan2(dx, dz);
    }

    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      const cx = this.position.x - col.x;
      const cz = this.position.z - col.z;
      const cDist = Math.hypot(cx, cz);
      const minD = col.radius + 0.45;
      if (cDist < minD && cDist > 0.001) {
        const push = minD - cDist;
        this.position.x += (cx / cDist) * push;
        this.position.z += (cz / cDist) * push;
      }
    }

    this.position.y = getSurfaceHeight(this.position.x, this.position.z, this.position.y);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    const walkCycle = this.patrolAngle * 9.5;
    const swing = Math.sin(walkCycle) * 0.42;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.45 - 0.15;
    this.rightArm.rotation.x = swing * 0.25;
    this.pelvis.position.y = 0.92 + Math.abs(Math.cos(walkCycle)) * 0.035;
  }

  public dispose(): void {
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
