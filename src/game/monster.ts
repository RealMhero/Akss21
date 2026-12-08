import * as THREE from 'three';
import { buildMonsterRig, type BuiltMonsterRig } from './monsterRigBuilder';
import {
  MONSTER_TIER_STATS,
  type MonsterKind,
  type MonsterTierStats,
} from './progression';
import { groundHeightAt, PLAYABLE_RADIUS } from './terrain';
import type { ProceduralTexturePack } from './textures';
import type { WorldCollider } from './world';

export type { MonsterKind };
export type MonsterAIState = 'patrol' | 'chase' | 'windup' | 'attack' | 'hitstun' | 'dead';

export interface MonsterAttackEvent {
  origin: THREE.Vector3;
  atk: number;
  level: number;
  attackMult: number;
  isBossSlam?: boolean;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

const _toPlayer = new THREE.Vector3();
const _toHome = new THREE.Vector3();

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const levelLabelTexCache = new Map<string, THREE.CanvasTexture>();

function getSharedLevelLabelTexture(name: string, level: number, isBoss: boolean): THREE.CanvasTexture {
  const key = `${isBoss ? 'boss' : 'mob'}_${name}_${level}`;
  const cached = levelLabelTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 64);

  ctx.fillStyle = isBoss ? 'rgba(69, 10, 10, 0.92)' : 'rgba(15, 18, 28, 0.88)';
  ctx.strokeStyle = isBoss ? '#fbbf24' : level >= 20 ? '#c084fc' : level >= 10 ? '#f87171' : '#fcd34d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 304, 48, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isBoss ? '#fde68a' : '#fef3c7';
  ctx.fillText(isBoss ? `BOSS ${name} Lv.${level}` : `${name} Lv.${level}`, 160, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  levelLabelTexCache.set(key, tex);
  return tex;
}

function buildMonsterCrescentGeo(
  innerR: number,
  outerR: number,
  arcSpan: number,
  arcSegs = 36,
  radSegs = 5,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const angle = Math.PI * 0.5 - arcSpan * 0.5 + u * arcSpan;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.48);
    const rOut = innerR + (outerR - innerR) * (0.14 + 0.86 * belly);

    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const r = THREE.MathUtils.lerp(innerR, rOut, v);
      const camber = Math.sin(u * Math.PI) * 0.07 * (v - 0.5);
      positions.push(cosA * r, sinA * r, camber);
      uvs.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createMonsterSwipeShaderMaterial(
  coreHex: [number, number, number],
  edgeHex: [number, number, number],
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex[0], coreHex[1], coreHex[2]) },
      uEdgeColor: { value: new THREE.Color(edgeHex[0], edgeHex[1], edgeHex[2]) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.002) discard;

        float head = mix(-0.14, 1.38, uProgress);
        float behind = head - vUv.x;
        float leadMask = smoothstep(-0.05, 0.11, behind);
        float tailMask = 1.0 - smoothstep(0.06, 0.68, behind);
        float sweepMask = leadMask * tailMask;

        float endFade = pow(clamp(sin(vUv.x * 3.14159265), 0.0, 1.0), 0.42);
        float outerFeather = smoothstep(1.0, 0.60, vUv.y);
        float innerFeather = smoothstep(0.0, 0.52, vUv.y);
        float radialProfile = pow(clamp(outerFeather * innerFeather * 2.35, 0.0, 1.0), 1.45);

        float claw1 = exp(-pow((vUv.y - 0.50) * 8.2, 2.0));
        float claw2 = exp(-pow((vUv.y - 0.67) * 8.6, 2.0));
        float claw3 = exp(-pow((vUv.y - 0.82) * 9.5, 2.0));
        float clawBands = claw1 * 0.65 + claw2 * 0.92 + claw3 * 0.80;

        float smoke1 = 0.5 + 0.5 * sin(vUv.y * 19.0 - vUv.x * 8.0 + uTime * 15.0);
        float wisp = mix(0.65, 1.15, smoke1);

        float alpha = clamp(
          sweepMask * endFade * (radialProfile * 0.48 + radialProfile * clawBands * 0.85) * wisp * uOpacity * 1.25,
          0.0,
          1.0
        );
        vec3 col = mix(uEdgeColor, uCoreColor, clamp(clawBands * 0.72 + leadMask * (1.0 - tailMask) * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col * (0.85 + clawBands * 0.5), alpha);
      }
    `,
  });
}

export class DemonMonster {
  public readonly kind: MonsterKind;
  public readonly stats: MonsterTierStats;
  public readonly level: number;
  public readonly name: string;
  public readonly atk: number;
  public readonly def: number;
  public readonly xpReward: number;
  public readonly isBoss: boolean;
  public readonly hitReach: number;

  public readonly group: THREE.Group;
  public readonly homePos: THREE.Vector3;
  public readonly position: THREE.Vector3;
  public yaw = 0;

  public maxHp: number;
  public hp: number;
  public state: MonsterAIState = 'patrol';
  public autoRespawn = true;

  private rig: BuiltMonsterRig;
  private basePelvisY: number;
  private swipeArcMesh: THREE.Mesh;
  private swipeMat: THREE.ShaderMaterial;
  private attackLight: THREE.PointLight;
  private attackLightIntensity = 0;
  private hpBarGroup: THREE.Group;
  private hpBarFill: THREE.Mesh;
  private targetLockRing: THREE.Mesh;
  private isLocked = false;

  private gaitPhase = Math.random() * Math.PI * 2;
  private animTime = Math.random() * 10;
  private patrolAngle = Math.random() * Math.PI * 2;
  private patrolTimer = 1.5 + Math.random() * 2;
  private stateTimer = 0;
  private attackCooldown = 0;
  private attackSwingHand: 'left' | 'right' = 'right';
  private attackCount = 0;
  private bossSlamMode = false;
  private attackHitFired = false;
  private hitFlash = 0;
  private knockbackVel = new THREE.Vector3();
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(
    spawnX: number,
    spawnZ: number,
    textures: ProceduralTexturePack,
    kind: MonsterKind = 'lv3_leopard',
    initialGroundY?: number,
  ) {
    this.kind = kind;
    this.stats = MONSTER_TIER_STATS[kind];
    this.level = this.stats.level;
    this.name = this.stats.name;
    this.atk = this.stats.atk;
    this.def = this.stats.def;
    this.xpReward = this.stats.xpReward;
    this.maxHp = this.stats.maxHp;
    this.hp = this.stats.maxHp;
    this.isBoss = this.stats.isBoss;
    this.hitReach = this.stats.hitReach;
    this.autoRespawn = !this.isBoss;

    this.group = new THREE.Group();
    this.group.name = `${kind}_Lv${this.level}`;

    const gy = initialGroundY ?? groundHeightAt(spawnX, spawnZ);
    this.homePos = new THREE.Vector3(spawnX, gy, spawnZ);
    this.position = new THREE.Vector3(spawnX, gy, spawnZ);
    this.yaw = this.isBoss ? 0 : Math.random() * Math.PI * 2;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    this.rig = buildMonsterRig(this.stats, textures, track);
    this.basePelvisY = this.rig.pelvis.position.y;
    this.group.add(this.rig.scaleRoot);

    // Contact shadow disc
    const shadowSize = this.stats.bodyRadius * 2.4;
    const shadowGeo = track(new THREE.PlaneGeometry(shadowSize, shadowSize));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: this.isBoss ? 0.68 : 0.5,
      }),
    );
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.03;
    this.group.add(shadow);

    // Volumetric Swipe Crescent & Dynamic Attack PointLight
    this.swipeMat = track(
      createMonsterSwipeShaderMaterial(this.rig.swipeCoreColor, this.rig.swipeEdgeColor),
    );
    const swipeScale = this.isBoss ? 2.0 : 1.0;
    const swipeGeo = track(buildMonsterCrescentGeo(0.62 * swipeScale, 1.38 * swipeScale, Math.PI * 0.96, 36, 5));
    this.swipeArcMesh = new THREE.Mesh(swipeGeo, this.swipeMat);
    this.swipeArcMesh.position.set(0, this.stats.hpBarHeight * 0.48, 0.48 * this.stats.scale);
    this.swipeArcMesh.rotation.set(Math.PI * 0.48, -0.34, 0.14);
    this.swipeArcMesh.visible = false;
    this.swipeArcMesh.frustumCulled = false;
    this.group.add(this.swipeArcMesh);

    this.attackLight = new THREE.PointLight(
      this.rig.attackLightHex,
      0,
      this.isBoss ? 11.5 : 5.6,
      2,
    );
    this.attackLight.castShadow = false;
    this.attackLight.position.set(0, this.stats.hpBarHeight * 0.55, 0.9);
    this.group.add(this.attackLight);

    // Floating Overhead HP Bar + Level Crest Badge (shown only when locked & within range)
    this.hpBarGroup = new THREE.Group();
    this.hpBarGroup.position.set(0, this.stats.hpBarHeight, 0);
    this.hpBarGroup.visible = false;
    this.group.add(this.hpBarGroup);

    const barWidth = this.isBoss ? 2.45 : 1.15;
    const barHeight = this.isBoss ? 0.2 : 0.125;
    const barBgMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }));
    const barFillMat = track(
      new THREE.MeshBasicMaterial({
        color: this.stats.accentHex,
        side: THREE.DoubleSide,
      }),
    );
    const lvTex = getSharedLevelLabelTexture(this.name, this.level, this.isBoss);
    const lvMat = track(
      new THREE.MeshBasicMaterial({
        map: lvTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const barBg = new THREE.Mesh(track(new THREE.PlaneGeometry(barWidth, barHeight)), barBgMat);
    this.hpBarFill = new THREE.Mesh(track(new THREE.PlaneGeometry(barWidth - 0.08, barHeight * 0.68)), barFillMat);
    this.hpBarFill.position.z = 0.005;

    const lvBadge = new THREE.Mesh(
      track(new THREE.PlaneGeometry(this.isBoss ? 1.85 : 1.15, this.isBoss ? 0.38 : 0.24)),
      lvMat,
    );
    lvBadge.position.set(0, this.isBoss ? 0.34 : 0.23, 0.005);
    this.hpBarGroup.add(barBg, this.hpBarFill, lvBadge);

    // Ground Lock-On Reticle Ring
    const lockRingInner = this.stats.bodyRadius * 0.95;
    const lockRingOuter = this.stats.bodyRadius * 1.22;
    const lockRingGeo = track(new THREE.RingGeometry(lockRingInner, lockRingOuter, 28));
    const lockRingMat = track(
      new THREE.MeshBasicMaterial({
        color: this.stats.accentHex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.targetLockRing = new THREE.Mesh(lockRingGeo, lockRingMat);
    this.targetLockRing.rotation.x = -Math.PI * 0.5;
    this.targetLockRing.position.set(0, 0.06, 0);
    this.targetLockRing.visible = false;
    this.group.add(this.targetLockRing);
  }

  public setLocked(locked: boolean): void {
    this.isLocked = locked && this.state !== 'dead';
    if (!this.isLocked) {
      this.hpBarGroup.visible = false;
      this.targetLockRing.visible = false;
    } else {
      this.targetLockRing.visible = true;
    }
  }

  public getHeadWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.rig.head.getWorldPosition(out);
    out.y += 0.1 * this.stats.scale;
    return out;
  }

  public forceRespawn(x: number, z: number, groundY?: number): void {
    const gy = groundY ?? groundHeightAt(x, z);
    this.homePos.set(x, gy, z);
    this.position.set(x, gy, z);
    this.hp = this.maxHp;
    this.state = 'patrol';
    this.stateTimer = 0;
    this.attackCooldown = 0.5;
    this.hitFlash = 0;
    this.knockbackVel.set(0, 0, 0);
    this.group.position.copy(this.position);
    this.group.rotation.set(0, this.yaw, 0);
    this.group.scale.setScalar(1);
    this.group.visible = true;
    this.rig.pelvis.position.y = this.basePelvisY;
    this.rig.waist.rotation.set(0, 0, 0);
    this.rig.chest.rotation.set(0, 0, 0);
    this.rig.head.rotation.set(0, 0, 0);
    this.rig.leftShoulder.rotation.set(0, 0, 0);
    this.rig.rightShoulder.rotation.set(0, 0, 0);
    this.rig.leftElbow.rotation.set(0, 0, 0);
    this.rig.rightElbow.rotation.set(0, 0, 0);
    this.rig.leftHip.rotation.set(0, 0, 0);
    this.rig.rightHip.rotation.set(0, 0, 0);
    this.rig.leftKnee.rotation.set(0, 0, 0);
    this.rig.rightKnee.rotation.set(0, 0, 0);
    this.isLocked = false;
    this.hpBarGroup.visible = false;
    this.targetLockRing.visible = false;
  }

  public takeDamage(amount: number, attackerPos: THREE.Vector3): boolean {
    if (this.state === 'dead') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 1.0;

    _toPlayer.copy(this.position).sub(attackerPos);
    _toPlayer.y = 0;
    if (_toPlayer.lengthSq() > 0.001) {
      _toPlayer.normalize();
      this.knockbackVel.copy(_toPlayer).multiplyScalar(this.isBoss ? 2.2 : 6.5);
    }

    if (this.hp <= 0) {
      this.state = 'dead';
      this.stateTimer = 0;
      this.isLocked = false;
      this.hpBarGroup.visible = false;
      this.targetLockRing.visible = false;
      this.swipeMat.uniforms.uOpacity.value = 0;
      this.swipeArcMesh.visible = false;
      return true;
    }

    if (this.state !== 'attack' && (!this.isBoss || Math.random() < 0.32)) {
      this.state = 'hitstun';
      this.stateTimer = this.isBoss ? 0.14 : 0.24;
    }
    return false;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    colliders: WorldCollider[],
    onMonsterAttackHit: (ev: MonsterAttackEvent) => void,
    getSurfaceHeight: (x: number, z: number, currentFootY?: number) => number = (x, z) => groundHeightAt(x, z),
    playerAlive = true,
    hpDisplayRange = 6.0,
    playableRadius = PLAYABLE_RADIUS,
  ): void {
    this.animTime += dt;
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    if (this.rig.bossCoreMat) {
      this.rig.bossCoreMat.emissiveIntensity = 1.85 + Math.sin(this.animTime * 4.5) * 0.55;
    }

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 4.5);
      this.rig.skinMat.emissive.setRGB(this.hitFlash * 0.85, this.hitFlash * 0.25, 0.05 * this.hitFlash);
    }

    if (this.knockbackVel.lengthSq() > 0.01) {
      this.position.x += this.knockbackVel.x * dt;
      this.position.z += this.knockbackVel.z * dt;
      this.knockbackVel.multiplyScalar(Math.max(0, 1 - dt * 9));
    }

    if (this.state === 'dead') {
      this.stateTimer += dt;
      const t = this.stateTimer;

      this.attackLightIntensity = THREE.MathUtils.damp(this.attackLightIntensity, 0, 14, dt);
      this.attackLight.intensity = this.attackLightIntensity;
      (this.rig.leftClawGlow.material as THREE.SpriteMaterial).opacity = 0;
      (this.rig.rightClawGlow.material as THREE.SpriteMaterial).opacity = 0;
      this.swipeMat.uniforms.uOpacity.value = 0;
      this.swipeArcMesh.visible = false;

      const fall = smoothstep01(0.25, 1.45, t);
      const groundAt = getSurfaceHeight(this.position.x, this.position.z, this.position.y);
      this.position.y = THREE.MathUtils.damp(this.position.y, groundAt, 16, dt);
      this.group.position.set(this.position.x, this.position.y + 0.18 * fall * this.stats.scale, this.position.z);
      this.group.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.45, fall);
      this.group.rotation.z = THREE.MathUtils.lerp(0, 0.22, fall);

      const fadeStart = this.isBoss ? 3.5 : 2.4;
      const shrink = t > fadeStart ? Math.max(0, 1 - (t - fadeStart) * 1.3) : 1;
      this.group.scale.setScalar(shrink);
      this.group.visible = shrink > 0.01;

      if (this.autoRespawn && t >= 12.0) {
        this.forceRespawn(this.homePos.x, this.homePos.z, getSurfaceHeight(this.homePos.x, this.homePos.z));
      }
      return;
    }

    _toPlayer.copy(playerPos).sub(this.position);
    const distToPlayer = Math.hypot(_toPlayer.x, _toPlayer.z);
    const distFromHome = Math.hypot(this.position.x - this.homePos.x, this.position.z - this.homePos.z);

    // Overhead level & HP bar visible only when locked AND within range (6m sword / 10m bow)
    const showHp = this.isLocked && distToPlayer <= hpDisplayRange;
    this.hpBarGroup.visible = showHp;
    if (showHp) {
      const ratio = THREE.MathUtils.clamp(this.hp / this.maxHp, 0.01, 1);
      const fillWidth = (this.isBoss ? 2.45 : 1.15) - 0.08;
      this.hpBarFill.scale.x = ratio;
      this.hpBarFill.position.x = -(1 - ratio) * (fillWidth * 0.5);
      this.hpBarGroup.lookAt(cameraPos);
    }
    this.targetLockRing.visible = this.isLocked;
    if (this.isLocked) {
      this.targetLockRing.rotation.z = this.animTime * 1.6;
      const pulse = 1 + Math.sin(this.animTime * 5.2) * 0.05;
      this.targetLockRing.scale.setScalar(pulse);
    }

    let moveSpeed = 0;
    let desiredYaw = this.yaw;

    const windupDur = this.isBoss ? (this.bossSlamMode ? 0.72 : 0.55) : 0.45;
    const attackDur = this.isBoss ? 0.62 : 0.5;

    if (this.state === 'hitstun') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = distToPlayer < this.stats.aggroRange + 2 ? 'chase' : 'patrol';
      }
    } else if (this.state === 'windup') {
      this.stateTimer += dt;
      desiredYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
      if (this.stateTimer >= windupDur) {
        this.state = 'attack';
        this.stateTimer = 0;
        this.attackHitFired = false;
        this.attackCount++;
        this.attackSwingHand = this.isBoss ? 'right' : this.attackSwingHand === 'right' ? 'left' : 'right';
      }
    } else if (this.state === 'attack') {
      this.stateTimer += dt;
      desiredYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
      if (this.stateTimer < 0.24 && distToPlayer > this.stats.bodyRadius + 0.85) {
        moveSpeed = this.isBoss ? 4.4 : 3.0;
      }
      if (this.stateTimer >= 0.2 && !this.attackHitFired) {
        this.attackHitFired = true;
        const reach = this.bossSlamMode ? this.stats.hitReach + 1.3 : this.stats.hitReach;
        if (distToPlayer < reach) {
          onMonsterAttackHit({
            origin: this.position.clone(),
            atk: this.atk,
            level: this.level,
            attackMult: this.bossSlamMode ? 1.45 : 1.0,
            isBossSlam: this.bossSlamMode,
          });
        }
      }
      if (this.stateTimer >= attackDur) {
        this.state = playerAlive ? 'chase' : 'patrol';
        this.stateTimer = 0;
        this.attackCooldown = this.isBoss ? 1.25 : 1.05;
      }
    } else if (playerAlive && distToPlayer < this.stats.aggroRange && distFromHome < this.stats.leashRange) {
      this.state = 'chase';
      desiredYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
      if (distToPlayer <= this.stats.attackRange && this.attackCooldown <= 0) {
        this.state = 'windup';
        this.stateTimer = 0;
        this.bossSlamMode = this.isBoss && this.attackCount % 3 === 2;
      } else if (distToPlayer > (this.isBoss ? 3.2 : 1.75)) {
        moveSpeed = this.stats.moveSpeed;
      }
    } else {
      this.state = 'patrol';
      this.patrolTimer -= dt;
      if (this.patrolTimer <= 0) {
        this.patrolTimer = 2.4 + Math.random() * 2.5;
        this.patrolAngle += (Math.random() - 0.5) * 2.2;
      }
      if (distFromHome > (this.isBoss ? 9.5 : 7.5)) {
        _toHome.copy(this.homePos).sub(this.position);
        desiredYaw = Math.atan2(_toHome.x, _toHome.z);
      } else {
        desiredYaw = this.patrolAngle;
      }
      moveSpeed = this.isBoss ? 1.9 : 1.65;
    }

    this.yaw += shortestAngleDiff(this.yaw, desiredYaw) * Math.min(1, dt * 8);
    if (moveSpeed > 0.05) {
      this.position.x += Math.sin(this.yaw) * moveSpeed * dt;
      this.position.z += Math.cos(this.yaw) * moveSpeed * dt;
    }

    const mRadius = this.stats.bodyRadius;
    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      const dx = this.position.x - col.x;
      const dz = this.position.z - col.z;
      const d = Math.hypot(dx, dz);
      const minD = col.radius + mRadius;
      if (d < minD && d > 0.001) {
        this.position.x += (dx / d) * (minD - d);
        this.position.z += (dz / d) * (minD - d);
      }
    }

    const pdx = this.position.x - playerPos.x;
    const pdz = this.position.z - playerPos.z;
    const pDist = Math.hypot(pdx, pdz);
    const minPlayerDist = mRadius + 0.72;
    if (pDist < minPlayerDist && pDist > 0.001) {
      const push = minPlayerDist - pDist;
      this.position.x += (pdx / pDist) * push * 0.6;
      this.position.z += (pdz / pDist) * push * 0.6;
    }

    const rDist = Math.hypot(this.position.x, this.position.z);
    const maxR = Math.max(18, playableRadius - 3.5);
    if (rDist > maxR) {
      const s = maxR / rDist;
      this.position.x *= s;
      this.position.z *= s;
    }

    const targetGroundY = getSurfaceHeight(this.position.x, this.position.z, this.position.y);
    this.position.y = THREE.MathUtils.damp(this.position.y, targetGroundY, targetGroundY > this.position.y ? 22 : 16, dt);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    // Anatomy-matched Animation
    const isMoving = moveSpeed > 0.1;
    const isChasing = this.state === 'chase';
    if (isMoving) {
      this.gaitPhase += dt * (isChasing ? (this.isBoss ? 6.8 : 9.5) : 4.6);
    }

    const s = Math.sin(this.gaitPhase);
    const c = Math.cos(this.gaitPhase);
    const cat = this.rig.category;

    let swipeOpacity = 0;
    let swipeProgress = 0;
    let targetAttackLight = 0;
    let leftGlowAlpha = 0;
    let rightGlowAlpha = 0;

    let chestPitch = isChasing ? 0.22 : 0.06;
    let chestYaw = isMoving ? -s * 0.12 : 0;

    if (cat === 'quadruped') {
      const amp = isMoving ? (isChasing ? 0.68 : 0.38) : 0;
      this.rig.leftShoulder.rotation.x = THREE.MathUtils.damp(this.rig.leftShoulder.rotation.x, s * amp, 12, dt);
      this.rig.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rig.rightShoulder.rotation.x, -s * amp, 12, dt);
      this.rig.leftHip.rotation.x = THREE.MathUtils.damp(this.rig.leftHip.rotation.x, -s * amp, 12, dt);
      this.rig.rightHip.rotation.x = THREE.MathUtils.damp(this.rig.rightHip.rotation.x, s * amp, 12, dt);
      this.rig.pelvis.position.y = THREE.MathUtils.damp(
        this.rig.pelvis.position.y,
        this.basePelvisY + (isMoving ? Math.abs(c) * 0.07 : Math.sin(this.animTime * 2.5) * 0.015),
        14,
        dt,
      );
      this.rig.tail1.rotation.y = Math.sin(this.animTime * 3.2) * 0.35;
    } else if (cat === 'spider') {
      for (let i = 0; i < this.rig.spiderLegs.length; i++) {
        const leg = this.rig.spiderLegs[i];
        const side = i < 4 ? -1 : 1;
        const phase = (i % 2 === 0 ? 1 : -1) * side;
        leg.rotation.z = (isMoving ? Math.sin(this.gaitPhase * 1.4 + i) * 0.24 : Math.sin(this.animTime * 2 + i) * 0.04) * phase;
      }
      this.rig.pelvis.position.y = THREE.MathUtils.damp(
        this.rig.pelvis.position.y,
        this.basePelvisY + (isMoving ? Math.abs(s) * 0.05 : Math.sin(this.animTime * 2.4) * 0.02),
        14,
        dt,
      );
    } else if (cat === 'worm') {
      for (let i = 0; i < this.rig.wormSegments.length; i++) {
        const seg = this.rig.wormSegments[i];
        seg.rotation.z = Math.sin(this.animTime * 3.2 - i * 0.55) * 0.14;
        seg.rotation.x = 0.08 + Math.cos(this.animTime * 2.6 - i * 0.45) * 0.1;
      }
    } else if (cat === 'flyer') {
      const hover = Math.sin(this.animTime * 4.2) * 0.16;
      this.rig.pelvis.position.y = THREE.MathUtils.damp(this.rig.pelvis.position.y, this.basePelvisY + hover, 10, dt);
      const wingRate = isChasing || this.state === 'windup' ? 11 : 6.2;
      const flap = Math.sin(this.animTime * wingRate) * 0.62;
      this.rig.leftWing.rotation.y = 0.25 + flap;
      this.rig.rightWing.rotation.y = -0.25 - flap;
    } else {
      // Biped
      const legAmp = isMoving ? (isChasing ? 0.68 : 0.36) : 0;
      const kneeAmp = isMoving ? (isChasing ? 1.05 : 0.55) : 0.1;
      this.rig.leftHip.rotation.x = THREE.MathUtils.damp(this.rig.leftHip.rotation.x, -s * legAmp, 12, dt);
      this.rig.rightHip.rotation.x = THREE.MathUtils.damp(this.rig.rightHip.rotation.x, s * legAmp, 12, dt);
      this.rig.leftKnee.rotation.x = THREE.MathUtils.damp(this.rig.leftKnee.rotation.x, Math.max(0, c) * kneeAmp + 0.08, 12, dt);
      this.rig.rightKnee.rotation.x = THREE.MathUtils.damp(this.rig.rightKnee.rotation.x, Math.max(0, -c) * kneeAmp + 0.08, 12, dt);
      const bob = isMoving ? Math.abs(s) * (isChasing ? 0.065 : 0.025) : Math.sin(this.animTime * 2.2) * 0.012;
      this.rig.pelvis.position.y = THREE.MathUtils.damp(this.rig.pelvis.position.y, this.basePelvisY + bob, 14, dt);

      const lSh = isMoving ? s * 0.48 : -0.15;
      const rSh = isMoving ? -s * 0.48 : -0.15;
      this.rig.leftShoulder.rotation.x = THREE.MathUtils.damp(this.rig.leftShoulder.rotation.x, lSh, 14, dt);
      this.rig.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rig.rightShoulder.rotation.x, rSh, 14, dt);
    }

    if (this.state === 'windup') {
      const k = THREE.MathUtils.clamp(this.stateTimer / windupDur, 0, 1);
      chestPitch = -0.26 * k;
      targetAttackLight = (this.isBoss ? 4.5 : 2.2) * k;
      leftGlowAlpha = 0.65 * k;
      rightGlowAlpha = 0.65 * k;
      if (cat === 'biped' || cat === 'flyer') {
        this.rig.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rig.rightShoulder.rotation.x, -1.75 * k, 16, dt);
        this.rig.leftShoulder.rotation.x = THREE.MathUtils.damp(this.rig.leftShoulder.rotation.x, -1.45 * k, 16, dt);
      }
    } else if (this.state === 'attack') {
      const p = THREE.MathUtils.clamp(this.stateTimer / attackDur, 0, 1);
      const strike = Math.sin(Math.min(p * 1.4, 1) * Math.PI);
      const isRight = this.attackSwingHand === 'right';
      chestPitch = 0.45 * strike;
      chestYaw = (isRight ? 0.55 : -0.55) * strike;
      if (cat === 'biped' || cat === 'flyer') {
        this.rig.rightShoulder.rotation.x = THREE.MathUtils.damp(this.rig.rightShoulder.rotation.x, -1.4 + 1.9 * p, 18, dt);
        this.rig.leftShoulder.rotation.x = THREE.MathUtils.damp(this.rig.leftShoulder.rotation.x, -1.1 + 1.5 * p, 18, dt);
      }
      if (p < 0.78) {
        const localT = p / 0.78;
        const arc = Math.sin(localT * Math.PI);
        swipeOpacity = arc * 0.92;
        swipeProgress = localT;
        targetAttackLight = arc * (this.isBoss ? 8.2 : 4.8);
        leftGlowAlpha = arc * 0.7;
        rightGlowAlpha = arc * 0.7;
        this.swipeArcMesh.scale.set(isRight ? 1 : -1, 1, 1);
        this.swipeArcMesh.position.set(0, this.stats.hpBarHeight * 0.48, 0.48 * this.stats.scale);
        this.swipeArcMesh.rotation.set(Math.PI * 0.48, isRight ? -0.36 : 0.36, isRight ? -0.14 : 0.14);
      }
    } else if (this.state === 'hitstun') {
      chestPitch = -0.32;
    }

    this.rig.chest.rotation.x = THREE.MathUtils.damp(this.rig.chest.rotation.x, chestPitch, 14, dt);
    this.rig.chest.rotation.y = THREE.MathUtils.damp(this.rig.chest.rotation.y, chestYaw, 14, dt);
    this.rig.head.rotation.x = THREE.MathUtils.damp(this.rig.head.rotation.x, -chestPitch * 0.55, 12, dt);

    this.swipeMat.uniforms.uOpacity.value = swipeOpacity;
    this.swipeMat.uniforms.uProgress.value = swipeProgress;
    this.swipeMat.uniforms.uTime.value = this.animTime;
    this.swipeArcMesh.visible = swipeOpacity > 0.005;

    this.attackLightIntensity = THREE.MathUtils.damp(
      this.attackLightIntensity,
      targetAttackLight,
      targetAttackLight > this.attackLightIntensity ? 22 : 12,
      dt,
    );
    this.attackLight.intensity = this.attackLightIntensity;

    const lGlowMat = this.rig.leftClawGlow.material as THREE.SpriteMaterial;
    const rGlowMat = this.rig.rightClawGlow.material as THREE.SpriteMaterial;
    lGlowMat.opacity = THREE.MathUtils.damp(lGlowMat.opacity, leftGlowAlpha, 16, dt);
    rGlowMat.opacity = THREE.MathUtils.damp(rGlowMat.opacity, rightGlowAlpha, 16, dt);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
  }
}
