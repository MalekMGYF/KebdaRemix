import * as THREE from 'three';
import {
  computeWetPatchVisibility,
  HOSE_LOCAL_POS,
  HOSE_PATCH_SPECS,
} from './morningHoseLogic';
import { disposeObject3D } from './storyScenes';
import { BusinessTier } from './storyTypes';

const DRY_PATCH_COLOR = new THREE.Color(0xb89c76);
const WET_PATCH_COLOR = new THREE.Color(0x231b14);
const _scratchColor = new THREE.Color();
const _camPos = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _nozzleOrigin = new THREE.Vector3();
const _streamDir = new THREE.Vector3();

const DROPLET_POOL_SIZE = 28;

export interface HoseSprayFrameResult {
  streamHitLocalX: number | null;
  streamHitLocalZ: number | null;
  streamHitWorldX: number | null;
  streamHitWorldZ: number | null;
  rayOriginX: number;
  rayOriginZ: number;
  rayDirX: number;
  rayDirZ: number;
}

/**
 * 3D Morning Water Hose Rig ("رش المية الصبح 💧"):
 * - Coiled low-poly green garden hose resting beside the front edge of the active venue
 * - 6 dusty ground patches directly in front of the venue that turn dark & glossy wet
 *   under the stream and fade cleanly away by 13:00
 * - Zero-allocation pooled low-poly water droplet stream arcing from first-person nozzle
 */
export class MorningHoseRig {
  public readonly root = new THREE.Group();
  public readonly dockGroup = new THREE.Group();
  public readonly raycastTargets: THREE.Object3D[] = [];

  private readonly coilGroup = new THREE.Group();
  private readonly dockedNozzleGroup = new THREE.Group();
  private readonly pickupGlowRing: THREE.Mesh;
  private readonly pickupGlowMat: THREE.MeshBasicMaterial;
  private readonly coilHitbox: THREE.Mesh;

  private readonly patchGroups: THREE.Group[] = [];
  private readonly patchMats: THREE.MeshStandardMaterial[] = [];

  private readonly droplets: THREE.Mesh[] = [];
  private readonly dropletActive = new Uint8Array(DROPLET_POOL_SIZE);
  private readonly dropletAge = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletLife = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletX = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletY = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletZ = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletVx = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletVy = new Float32Array(DROPLET_POOL_SIZE);
  private readonly dropletVz = new Float32Array(DROPLET_POOL_SIZE);
  private dropletCursor = 0;
  private spawnAccum = 0;

  private readonly splashRing: THREE.Mesh;
  private readonly splashRingMat: THREE.MeshBasicMaterial;

  private anchorX = 0;
  private anchorZ = 0;
  private groundY = 0.124;
  private highlighted = false;

  constructor() {
    this.root.name = 'morning_hose_rig';
    this.root.add(this.dockGroup);

    // 1. Coiled Green Garden Hose beside the front corner of the active venue
    this.coilGroup.position.set(HOSE_LOCAL_POS.x, 0, HOSE_LOCAL_POS.z);

    const rubberGreenMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.44,
      metalness: 0.08,
      flatShading: true,
    });
    const darkGreenStripeMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.5,
      flatShading: true,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.3,
      metalness: 0.82,
      flatShading: true,
    });
    const nozzleTipMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.25,
      flatShading: true,
    });

    const ringSpecs: readonly [number, number, number, THREE.Material][] = [
      [0.2, 0.028, 0.028, rubberGreenMat],
      [0.165, 0.026, 0.068, darkGreenStripeMat],
      [0.13, 0.025, 0.104, rubberGreenMat],
    ];
    for (const [rad, tube, yOff, mat] of ringSpecs) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 6, 16), mat);
      loop.rotation.x = Math.PI / 2;
      loop.position.y = yOff;
      this.coilGroup.add(loop);
    }

    // Short tail trailing back cleanly toward the curb/shop base
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 6), darkGreenStripeMat);
    tail.rotation.x = Math.PI / 2;
    tail.rotation.z = 0.28;
    tail.position.set(0.08, 0.022, -0.26);
    this.coilGroup.add(tail);

    // Detachable Brass Nozzle docked neatly atop the coil
    const brassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.13, 8), brassMat);
    brassBody.rotation.z = Math.PI / 2;
    brassBody.position.set(0.04, 0.13, 0.08);
    const blueTip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.065, 8), nozzleTipMat);
    blueTip.rotation.z = -Math.PI / 2;
    blueTip.position.set(0.13, 0.13, 0.08);
    this.dockedNozzleGroup.add(brassBody, blueTip);
    this.coilGroup.add(this.dockedNozzleGroup);

    // Glowing cyan/emerald interact halo on pavement around coil
    this.pickupGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.pickupGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.33, 20), this.pickupGlowMat);
    this.pickupGlowRing.rotation.x = -Math.PI / 2;
    this.pickupGlowRing.position.y = 0.008;
    this.coilGroup.add(this.pickupGlowRing);

    // Non-overlapping tap & crosshair hitbox (strictly at pavement level beside venue corner)
    this.coilHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.58, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.coilHitbox.position.y = 0.28;
    this.coilHitbox.userData.morningHoseTargetId = 'morning_hose_coil';
    this.coilGroup.add(this.coilHitbox);
    this.raycastTargets.push(this.coilHitbox);

    this.dockGroup.add(this.coilGroup);

    // 2. 6 Dusty/Wet Ground Patches spread across the pavement in front of the venue
    for (let i = 0; i < HOSE_PATCH_SPECS.length; i += 1) {
      const spec = HOSE_PATCH_SPECS[i];
      const mat = new THREE.MeshStandardMaterial({
        color: DRY_PATCH_COLOR.getHex(),
        roughness: 0.95,
        metalness: 0.02,
        transparent: true,
        opacity: 0.74,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });

      const patchGroup = new THREE.Group();
      patchGroup.position.set(spec.x, 0.005, spec.z);

      const mainDisc = new THREE.Mesh(new THREE.CircleGeometry(spec.radius, 12), mat);
      mainDisc.rotation.x = -Math.PI / 2;
      mainDisc.scale.set(1.18, 0.86, 1);
      mainDisc.rotation.z = (i % 3) * 0.52;

      const sideLobe = new THREE.Mesh(new THREE.CircleGeometry(spec.radius * 0.62, 10), mat);
      sideLobe.rotation.x = -Math.PI / 2;
      sideLobe.position.set(spec.radius * 0.36 * (i % 2 === 0 ? 1 : -1), 0.001, spec.radius * 0.2);

      patchGroup.add(mainDisc, sideLobe);
      this.dockGroup.add(patchGroup);
      this.patchGroups.push(patchGroup);
      this.patchMats.push(mat);
    }

    // 3. Pooled Water Droplet Stream (zero per-frame allocations!)
    const dropletGeo = new THREE.SphereGeometry(0.027, 5, 4);
    const dropletMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.86,
    });
    for (let i = 0; i < DROPLET_POOL_SIZE; i += 1) {
      const m = new THREE.Mesh(dropletGeo, dropletMat);
      m.visible = false;
      this.root.add(m);
      this.droplets.push(m);
    }

    // Water splash ring on the ground wherever stream hits
    this.splashRingMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.splashRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.19, 14), this.splashRingMat);
    this.splashRing.rotation.x = -Math.PI / 2;
    this.splashRing.visible = false;
    this.root.add(this.splashRing);
  }

  public setHighlighted(highlighted: boolean): void {
    this.highlighted = highlighted;
  }

  public setEnabled(enabled: boolean): void {
    this.root.visible = enabled;
    if (!enabled) {
      this.clearDroplets();
    }
  }

  public clearDroplets(): void {
    for (let i = 0; i < DROPLET_POOL_SIZE; i += 1) {
      this.dropletActive[i] = 0;
      this.droplets[i].visible = false;
    }
    this.splashRing.visible = false;
  }

  public syncAnchor(anchorX: number, anchorZ: number, businessTier: BusinessTier): void {
    this.anchorX = anchorX;
    this.anchorZ = anchorZ;
    this.groundY = businessTier === 3 ? 0.143 : 0.125;
    this.dockGroup.position.set(anchorX, this.groundY, anchorZ);
  }

  public syncVisualState(params: {
    featureEnabled: boolean;
    holdingHose: boolean;
    doneToday: boolean;
    completedAtHour: number;
    timeOfDayHours: number;
    patchWetness: readonly number[];
    elapsed: number;
  }): void {
    if (!params.featureEnabled) {
      this.setEnabled(false);
      return;
    }
    this.root.visible = true;

    // Docked hose coil visibility & glow
    const canPickUp = !params.doneToday && !params.holdingHose;
    this.coilGroup.visible = true;
    this.dockedNozzleGroup.visible = !params.holdingHose;
    this.pickupGlowRing.visible = canPickUp;
    if (canPickUp) {
      const pulse = 1 + Math.sin(params.elapsed * 4.5) * 0.09;
      this.pickupGlowRing.scale.set(pulse, pulse, 1);
      this.pickupGlowMat.color.setHex(this.highlighted ? 0xfacc15 : 0x38bdf8);
      this.pickupGlowMat.opacity = this.highlighted ? 0.95 : 0.65 + Math.sin(params.elapsed * 4.5) * 0.18;
    }
    this.coilHitbox.visible = canPickUp || params.holdingHose;

    // Ground patches: dry dust -> dark glossy wet -> fades smoothly out by 13:00
    const vis = computeWetPatchVisibility({
      toggleEnabled: params.featureEnabled,
      doneToday: params.doneToday,
      completedAtHour: params.completedAtHour,
      timeOfDayHours: params.timeOfDayHours,
    });

    for (let i = 0; i < this.patchGroups.length; i += 1) {
      const g = this.patchGroups[i];
      const mat = this.patchMats[i];
      if (!vis.visible || vis.opacity <= 0.01) {
        g.visible = false;
        continue;
      }
      g.visible = true;
      const wet = Math.max(0, Math.min(1, params.patchWetness[i] ?? 0));
      _scratchColor.copy(DRY_PATCH_COLOR).lerp(WET_PATCH_COLOR, wet);
      mat.color.copy(_scratchColor);
      mat.roughness = 0.95 - wet * 0.8;
      mat.metalness = 0.02 + wet * 0.24;
      const baseAlpha = 0.68 + wet * 0.18;
      mat.opacity = baseAlpha * vis.opacity;
    }
  }

  public updateSpray(
    dt: number,
    elapsed: number,
    spraying: boolean,
    camera: THREE.PerspectiveCamera,
  ): HoseSprayFrameResult {
    camera.getWorldPosition(_camPos);
    camera.getWorldDirection(_camForward);
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

    // First-person nozzle muzzle origin slightly down-right of camera view
    _nozzleOrigin
      .copy(_camPos)
      .addScaledVector(_camForward, 0.62)
      .addScaledVector(_camRight, 0.23)
      .addScaledVector(_camUp, -0.19);

    // Slight downward natural water arc relative to camera look vector
    _streamDir.copy(_camForward).normalize();

    let streamHitWorldX: number | null = null;
    let streamHitWorldZ: number | null = null;
    let streamHitLocalX: number | null = null;
    let streamHitLocalZ: number | null = null;

    if (spraying && this.root.visible) {
      // Intersect aim ray with ground plane y = this.groundY (with slight gravity drop bias)
      const aimSlopeY = Math.min(-0.08, _streamDir.y - 0.14);
      const tHit = (_nozzleOrigin.y - this.groundY) / Math.max(0.08, -aimSlopeY);
      if (tHit > 0.3 && tHit < 8.5) {
        streamHitWorldX = _nozzleOrigin.x + _streamDir.x * tHit;
        streamHitWorldZ = _nozzleOrigin.z + _streamDir.z * tHit;
        streamHitLocalX = streamHitWorldX - this.anchorX;
        streamHitLocalZ = streamHitWorldZ - this.anchorZ;

        this.splashRing.visible = true;
        this.splashRing.position.set(streamHitWorldX, this.groundY + 0.015, streamHitWorldZ);
        const sPulse = 0.85 + Math.sin(elapsed * 24) * 0.25;
        this.splashRing.scale.set(sPulse, sPulse, 1);
        this.splashRingMat.opacity = 0.55 + Math.sin(elapsed * 20) * 0.2;
      } else {
        this.splashRing.visible = false;
      }

      // Emit pooled water droplets smoothly at ~45/sec
      this.spawnAccum += dt * 48;
      while (this.spawnAccum >= 1) {
        this.spawnAccum -= 1;
        const idx = this.dropletCursor;
        this.dropletCursor = (this.dropletCursor + 1) % DROPLET_POOL_SIZE;
        const speed = 7.4 + (idx % 3) * 0.55;
        const jitterX = (((idx * 37) % 11) - 5) * 0.055;
        const jitterY = (((idx * 53) % 9) - 4) * 0.04;
        const jitterZ = (((idx * 71) % 11) - 5) * 0.055;

        this.dropletActive[idx] = 1;
        this.dropletAge[idx] = 0;
        this.dropletLife[idx] = 0.58 + (idx % 4) * 0.06;
        this.dropletX[idx] = _nozzleOrigin.x;
        this.dropletY[idx] = _nozzleOrigin.y;
        this.dropletZ[idx] = _nozzleOrigin.z;
        this.dropletVx[idx] = _streamDir.x * speed + jitterX;
        this.dropletVy[idx] = _streamDir.y * speed + 0.45 + jitterY;
        this.dropletVz[idx] = _streamDir.z * speed + jitterZ;
      }
    } else {
      this.spawnAccum = 0;
      this.splashRing.visible = false;
    }

    // Advance active pooled droplets
    for (let i = 0; i < DROPLET_POOL_SIZE; i += 1) {
      if (!this.dropletActive[i]) continue;
      this.dropletAge[i] += dt;
      if (this.dropletAge[i] >= this.dropletLife[i] || this.dropletY[i] <= this.groundY) {
        this.dropletActive[i] = 0;
        this.droplets[i].visible = false;
        continue;
      }
      this.dropletVy[i] -= 8.4 * dt;
      this.dropletX[i] += this.dropletVx[i] * dt;
      this.dropletY[i] += this.dropletVy[i] * dt;
      this.dropletZ[i] += this.dropletVz[i] * dt;

      const mesh = this.droplets[i];
      mesh.visible = true;
      mesh.position.set(this.dropletX[i], this.dropletY[i], this.dropletZ[i]);
      const scale = 1.0 - (this.dropletAge[i] / this.dropletLife[i]) * 0.45;
      mesh.scale.setScalar(scale);
    }

    return {
      streamHitLocalX,
      streamHitLocalZ,
      streamHitWorldX,
      streamHitWorldZ,
      rayOriginX: _camPos.x,
      rayOriginZ: _camPos.z,
      rayDirX: _streamDir.x,
      rayDirZ: _streamDir.z,
    };
  }

  public dispose(): void {
    disposeObject3D(this.root);
  }
}
