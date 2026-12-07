import * as THREE from 'three';
import {
  clampPitch,
  computeHeadBob,
  findBestInteractivePoint,
  resolveAABBCollision,
} from './storyPhysics';
import { AABB, InteractivePoint } from './storyTypes';

export interface VirtualJoystickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  sprinting: boolean;
  sprintLocked: boolean;
  deflection: number;
}

export interface FirstPersonControllerOptions {
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  onFootstep?: (sprinting: boolean) => void;
  onInteractKey?: () => void;
  onJoystickChange?: (state: VirtualJoystickVisualState) => void;
  onTapScreen?: (clientX: number, clientY: number) => void;
}

export const FPS_EYE_HEIGHT = 1.75;
export const PUBG_JOYSTICK_RADIUS = 56;
export const PUBG_AUTO_SPRINT_THRESHOLD = 0.85;
export const PUBG_SPRINT_LOCK_Y_OFFSET = -68;
export const SPRINT_SPEED_MULTIPLIER = 1.65;

const WALK_SPEED = 4.25;
const TOUCH_LOOK_SENSITIVITY = 0.0046;
const MOUSE_LOOK_SENSITIVITY = 0.0038;
const KEY_TURN_SPEED = 2.0;

// Reusable scratch vectors (zero per-frame GC allocation)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function isInsideHudControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('[data-story-hud-control="true"], [data-modal-root="true"], button, a, input, select, textarea'),
  );
}

function isInsideJoystickPad(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('[data-story-joystick-pad="true"]'));
}

/**
 * Computes PUBG-style analog joystick walk/sprint parameters cleanly for unit testing & live loop:
 * - Deadzone < 0.15 => idle
 * - 15%..80% deflection => smooth analog walking speed
 * - Forward push > 85% (or sprintLocked) => Auto-Sprint at 1.65x speed
 */
export function evaluateAnalogJoystickMotion(
  vecX: number,
  vecY: number,
  sprintLocked: boolean,
): {
  moveRight: number;
  moveForward: number;
  speedFactor: number;
  autoSprint: boolean;
} {
  if (sprintLocked) {
    return {
      moveRight: vecX * 0.45,
      moveForward: 1,
      speedFactor: 1,
      autoSprint: true,
    };
  }
  const moveRight = vecX;
  const moveForward = -vecY;
  const mag = Math.hypot(moveRight, moveForward);
  if (mag < 0.15) {
    return { moveRight: 0, moveForward: 0, speedFactor: 0, autoSprint: false };
  }
  const autoSprint = moveForward > PUBG_AUTO_SPRINT_THRESHOLD;
  // Smooth analog ramp across 15%..80% deflection
  const normalizedWalk = Math.min(1, (mag - 0.12) / 0.68);
  return {
    moveRight,
    moveForward,
    speedFactor: autoSprint ? 1 : Math.max(0.22, normalizedWalk),
    autoSprint,
  };
}

/**
 * Bug-Free Multi-Touch Mobile + Desktop First-Person Controller.
 * - Tall natural 1.75m adult standing eye height
 * - PUBG-style 136px Virtual Analog Joystick (Bottom-Left) with Auto-Sprint (>85% push forward)
 *   and drag-past-rim Sprint Lock (no separate Sprint button clutter!)
 * - Strict pointerId isolation between left joystick & right camera look
 * - Direct Finger Tap-to-Interact (< 12px move & < 240ms) firing screen raycast everywhere
 */
export class FirstPersonController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly onFootstep?: (sprinting: boolean) => void;
  private readonly onInteractKey?: () => void;
  private readonly onJoystickChange?: (state: VirtualJoystickVisualState) => void;
  private readonly onTapScreen?: (clientX: number, clientY: number) => void;

  public readonly position = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public pitch = 0;
  public isMoving = false;
  public isSprinting = false;

  private colliders: AABB[] = [];
  private dynamicColliders: readonly AABB[] = [];
  private readonly combinedColliders: AABB[] = [];
  private bounds: AABB | undefined = undefined;
  private locked = false;
  private rotated90 = false;
  private speedMultiplier = 1.0;
  private sprintDisabled = false;

  // Multi-touch pointer isolation
  private joystickPointerId: number | null = null;
  private joystickOriginX = 0;
  private joystickOriginY = 0;
  private joystickDownTime = 0;
  private joystickMovedDist = 0;
  private joystickVecX = 0;
  private joystickVecY = 0;
  private sprintLocked = false;

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookDownX = 0;
  private lookDownY = 0;
  private lookDownTime = 0;
  private lookMovedDist = 0;

  // Desktop keyboard state
  private readonly keys = new Set<string>();

  // Head-bob & footstep rhythm synced to travel distance
  private bobPhase = 0;
  private lastFootstepHalfCycle = 0;

  // Cutscene camera smooth look-at target, gentle breathing & dramatic micro-shake
  private cutsceneLookTarget: THREE.Vector3 | null = null;
  private cutsceneBreathPhase = 0;
  private shakeTimer = 0;
  private shakeDuration = 0.001;
  private shakeIntensity = 0;

  constructor(options: FirstPersonControllerOptions) {
    this.camera = options.camera;
    this.camera.rotation.order = 'YXZ';
    this.domElement = options.domElement;
    this.onFootstep = options.onFootstep;
    this.onInteractKey = options.onInteractKey;
    this.onJoystickChange = options.onJoystickChange;
    this.onTapScreen = options.onTapScreen;

    window.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public setCollisionWorld(colliders: AABB[], bounds?: AABB): void {
    this.colliders = colliders;
    this.bounds = bounds;
  }

  public setDynamicColliders(colliders: readonly AABB[]): void {
    this.dynamicColliders = colliders;
  }

  public teleport(x: number, z: number, yawRad: number, pitchRad = 0): void {
    this.position.set(x, 0, z);
    this.yaw = yawRad;
    this.pitch = clampPitch(pitchRad);
    this.syncCameraTransform(0);
  }

  public setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.clearInputs();
    }
  }

  public setRotated90(rotated: boolean): void {
    if (this.rotated90 !== rotated) {
      this.rotated90 = rotated;
      this.clearInputs();
    }
  }

  private screenToStage(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.domElement.getBoundingClientRect();
    if (!this.rotated90) {
      return { x: clientX - rect.left, y: clientY - rect.top };
    }
    return {
      x: clientY - rect.top,
      y: rect.right - clientX,
    };
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Math.max(0.45, Math.min(1.6, mult));
  }

  public setSprintDisabled(disabled: boolean): void {
    this.sprintDisabled = disabled;
    if (disabled) {
      this.sprintLocked = false;
      this.isSprinting = false;
    }
  }

  public setCutsceneLookAt(target: [number, number, number] | null): void {
    if (!target) {
      this.cutsceneLookTarget = null;
      return;
    }
    if (!this.cutsceneLookTarget) {
      this.cutsceneLookTarget = new THREE.Vector3(target[0], target[1], target[2]);
    } else {
      this.cutsceneLookTarget.set(target[0], target[1], target[2]);
    }
  }

  public triggerCameraShake(intensity = 0.045, durationSec = 0.35): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(0.05, durationSec);
    this.shakeTimer = Math.max(this.shakeTimer, durationSec);
  }

  public clearInputs(): void {
    this.keys.clear();
    this.joystickPointerId = null;
    this.joystickVecX = 0;
    this.joystickVecY = 0;
    this.sprintLocked = false;
    this.lookPointerId = null;
    this.emitJoystickState(false, 0, 0, false, false, 0);
  }

  private emitJoystickState(
    active: boolean,
    knobX: number,
    knobY: number,
    sprinting: boolean,
    sprintLocked: boolean,
    deflection: number,
  ): void {
    this.onJoystickChange?.({
      active,
      originX: this.joystickOriginX,
      originY: this.joystickOriginY,
      knobX,
      knobY,
      sprinting,
      sprintLocked,
      deflection,
    });
  }

  public findActiveInteractable(points: readonly InteractivePoint[]): InteractivePoint | null {
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    return findBestInteractivePoint(
      { x: this.position.x, y: FPS_EYE_HEIGHT, z: this.position.z },
      fx,
      fz,
      points,
    );
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.locked) return;
    const hitJoystickPad = isInsideJoystickPad(e.target);
    if (!hitJoystickPad && isInsideHudControl(e.target)) return;

    const targetIsCanvasOrPad =
      hitJoystickPad || e.target === this.domElement || this.domElement.contains(e.target as Node);
    if (!targetIsCanvasOrPad) return;

    const stagePos = this.screenToStage(e.clientX, e.clientY);
    const stageW = Math.max(1, this.domElement.clientWidth || this.domElement.getBoundingClientRect().width);
    const relX = stagePos.x / stageW;

    // Bottom-Left PUBG Joystick Pad (works with BOTH touch & mouse!) OR left 42% touch zone
    if ((hitJoystickPad || (e.pointerType !== 'mouse' && relX < 0.42)) && this.joystickPointerId === null) {
      this.joystickPointerId = e.pointerId;
      // Anchor origin to the center of the resting pad if tapped directly on it, or floating finger origin otherwise
      if (hitJoystickPad && e.target instanceof Element) {
        const padEl = e.target.closest('[data-story-joystick-pad="true"]');
        const padRect = padEl?.getBoundingClientRect();
        if (padRect) {
          const padCenter = this.screenToStage(
            padRect.left + padRect.width / 2,
            padRect.top + padRect.height / 2,
          );
          this.joystickOriginX = padCenter.x;
          this.joystickOriginY = padCenter.y;
        } else {
          this.joystickOriginX = stagePos.x;
          this.joystickOriginY = stagePos.y;
        }
      } else {
        this.joystickOriginX = stagePos.x;
        this.joystickOriginY = stagePos.y;
      }
      this.joystickDownTime = performance.now();
      this.joystickMovedDist = 0;
      this.sprintLocked = false;
      this.updateJoystickFromPoint(stagePos.x, stagePos.y);
      return;
    }

    // Right 58% (or mouse drag anywhere outside joystick pad) -> Camera Look + Direct Tap-to-Interact
    if ((relX >= 0.42 || e.pointerType === 'mouse') && this.lookPointerId === null) {
      this.lookPointerId = e.pointerId;
      this.lookLastX = stagePos.x;
      this.lookLastY = stagePos.y;
      this.lookDownX = stagePos.x;
      this.lookDownY = stagePos.y;
      this.lookDownTime = performance.now();
      this.lookMovedDist = 0;
    }
  };

  private updateJoystickFromPoint(clientX: number, clientY: number): void {
    const rawDx = clientX - this.joystickOriginX;
    const rawDy = clientY - this.joystickOriginY;
    const dist = Math.hypot(rawDx, rawDy);
    this.joystickMovedDist = Math.max(this.joystickMovedDist, dist);

    const clampedDist = Math.min(dist, PUBG_JOYSTICK_RADIUS);
    const angle = Math.atan2(rawDy, rawDx);
    const knobX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const knobY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

    this.joystickVecX = knobX / PUBG_JOYSTICK_RADIUS;
    this.joystickVecY = knobY / PUBG_JOYSTICK_RADIUS;

    // PUBG Auto-Sprint Lock when dragged slightly past top rim (disabled while carrying heavy crates!)
    if (!this.sprintDisabled && rawDy <= PUBG_SPRINT_LOCK_Y_OFFSET && Math.abs(rawDx) < 42) {
      this.sprintLocked = true;
    } else if (this.sprintDisabled || rawDy > -34) {
      this.sprintLocked = false;
    }

    const analog = evaluateAnalogJoystickMotion(this.joystickVecX, this.joystickVecY, this.sprintLocked);
    const deflection = Math.min(1, clampedDist / PUBG_JOYSTICK_RADIUS);
    this.emitJoystickState(
      true,
      knobX,
      knobY,
      !this.sprintDisabled && analog.autoSprint,
      !this.sprintDisabled && this.sprintLocked,
      deflection,
    );
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.locked) return;
    const stagePos = this.screenToStage(e.clientX, e.clientY);

    if (this.joystickPointerId !== null && e.pointerId === this.joystickPointerId) {
      this.updateJoystickFromPoint(stagePos.x, stagePos.y);
      return;
    }

    if (this.lookPointerId !== null && e.pointerId === this.lookPointerId) {
      const dx = stagePos.x - this.lookLastX;
      const dy = stagePos.y - this.lookLastY;
      this.lookLastX = stagePos.x;
      this.lookLastY = stagePos.y;
      this.lookMovedDist += Math.hypot(dx, dy);

      const sens = e.pointerType === 'mouse' ? MOUSE_LOOK_SENSITIVITY : TOUCH_LOOK_SENSITIVITY;
      this.yaw -= dx * sens;
      this.pitch = clampPitch(this.pitch - dy * sens);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const stagePos = this.screenToStage(e.clientX, e.clientY);
    if (this.joystickPointerId !== null && e.pointerId === this.joystickPointerId) {
      const elapsedMs = performance.now() - this.joystickDownTime;
      const wasShortTap = elapsedMs < 240 && this.joystickMovedDist < 12;
      this.joystickPointerId = null;
      this.joystickVecX = 0;
      this.joystickVecY = 0;
      // Keep sprint-lock active only while holding; release cleanly stops movement unless we unlock
      this.sprintLocked = false;
      this.emitJoystickState(false, 0, 0, false, false, 0);
      if (wasShortTap && !this.locked) {
        this.onTapScreen?.(stagePos.x, stagePos.y);
      }
    }
    if (this.lookPointerId !== null && e.pointerId === this.lookPointerId) {
      const elapsedMs = performance.now() - this.lookDownTime;
      const tapX = this.lookDownX;
      const tapY = this.lookDownY;
      const wasTap = !this.locked && elapsedMs < 240 && this.lookMovedDist < 12;
      this.lookPointerId = null;
      if (wasTap) {
        this.onTapScreen?.(tapX, tapY);
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    this.keys.add(code);

    if (!this.locked && (code === 'KeyE' || code === 'Space')) {
      if (e.repeat) return;
      e.preventDefault();
      this.onInteractKey?.();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  public update(dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));

    if (this.locked) {
      // Smoothly lerp camera yaw & pitch to look at speaking NPC's face during cutscenes
      if (this.cutsceneLookTarget) {
        _lookTarget.copy(this.cutsceneLookTarget);
        const eyeY = this.position.y + FPS_EYE_HEIGHT;
        _lookDir.set(
          _lookTarget.x - this.position.x,
          _lookTarget.y - eyeY,
          _lookTarget.z - this.position.z,
        );
        const horizDist = Math.hypot(_lookDir.x, _lookDir.z);
        if (horizDist > 0.001) {
          const targetYaw = Math.atan2(-_lookDir.x, -_lookDir.z);
          const targetPitch = clampPitch(Math.atan2(_lookDir.y, horizDist));
          let yawDiff = targetYaw - this.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          const dampAlpha = 1 - Math.exp(-5.8 * safeDt);
          this.yaw += yawDiff * dampAlpha;
          this.pitch = clampPitch(this.pitch + (targetPitch - this.pitch) * dampAlpha);
        }
      }
      if (this.cutsceneLookTarget) {
        this.cutsceneBreathPhase += safeDt;
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
        if (this.shakeTimer <= 0) this.shakeIntensity = 0;
      }
      this.syncCameraTransform(0);
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    }

    // Optional keyboard Q/Left/Right turning for desktop testing convenience
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) {
      this.yaw += KEY_TURN_SPEED * safeDt;
    }
    if (this.keys.has('ArrowRight')) {
      this.yaw -= KEY_TURN_SPEED * safeDt;
    }

    // PUBG-Style Virtual Analog Joystick + WASD / Arrow Up/Down
    const analog = evaluateAnalogJoystickMotion(this.joystickVecX, this.joystickVecY, this.sprintLocked);
    let moveRight = analog.moveRight;
    let moveForward = analog.moveForward;
    let usingKeyboardMove = false;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      moveForward += 1;
      usingKeyboardMove = true;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      moveForward -= 1;
      usingKeyboardMove = true;
    }
    if (this.keys.has('KeyD')) {
      moveRight += 1;
      usingKeyboardMove = true;
    }
    if (this.keys.has('KeyA')) {
      moveRight -= 1;
      usingKeyboardMove = true;
    }

    const mag = Math.hypot(moveRight, moveForward);
    const activeSprint =
      !this.sprintDisabled &&
      (analog.autoSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    let moveIntensity = 0;

    if (mag > 0.06) {
      const clampedMag = usingKeyboardMove ? Math.min(1, mag) : analog.speedFactor;
      const normRight = moveRight / mag;
      const normForward = moveForward / mag;

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      const speed =
        WALK_SPEED * (activeSprint ? SPRINT_SPEED_MULTIPLIER : 1) * this.speedMultiplier * clampedMag;
      const stepX = (_forward.x * normForward + _right.x * normRight) * speed * safeDt;
      const stepZ = (_forward.z * normForward + _right.z * normRight) * speed * safeDt;

      const allColliders = this.combinedColliders;
      allColliders.length = 0;
      for (let i = 0; i < this.colliders.length; i += 1) {
        allColliders.push(this.colliders[i]);
      }
      for (let i = 0; i < this.dynamicColliders.length; i += 1) {
        allColliders.push(this.dynamicColliders[i]);
      }

      const resolved = resolveAABBCollision(
        this.position.x,
        this.position.z,
        this.position.x + stepX,
        this.position.z + stepZ,
        allColliders,
        this.bounds,
      );

      const movedDist = Math.hypot(resolved.x - this.position.x, resolved.z - this.position.z);
      this.position.x = resolved.x;
      this.position.z = resolved.z;

      if (movedDist > 0.001) {
        moveIntensity = clampedMag;
        this.bobPhase += movedDist * (activeSprint ? 2.35 : 2.85);
        const halfCycle = Math.floor(this.bobPhase / Math.PI);
        if (halfCycle !== this.lastFootstepHalfCycle) {
          this.lastFootstepHalfCycle = halfCycle;
          this.onFootstep?.(activeSprint);
        }
      }
    }

    this.isMoving = moveIntensity > 0.05;
    this.isSprinting = this.isMoving && activeSprint;
    this.syncCameraTransform(moveIntensity);
  }

  private syncCameraTransform(moveIntensity: number): void {
    const bob = computeHeadBob(this.bobPhase, moveIntensity);
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    // Subtle cinematic breathing during cutscenes only
    const breathY = this.cutsceneLookTarget ? Math.sin(this.cutsceneBreathPhase * 1.55) * 0.014 : 0;
    const breathRoll = this.cutsceneLookTarget ? Math.sin(this.cutsceneBreathPhase * 0.9) * 0.005 : 0;

    // Decaying dramatic micro-shake (door knock, breaker trip, fireworks)
    let shakeX = 0;
    let shakeY = 0;
    let shakeRoll = 0;
    if (this.shakeTimer > 0 && this.shakeIntensity > 0) {
      const decay = this.shakeTimer / this.shakeDuration;
      const amp = this.shakeIntensity * decay;
      const t = this.shakeTimer * 58;
      shakeX = Math.sin(t * 1.3) * amp;
      shakeY = Math.cos(t * 1.7) * amp * 0.85;
      shakeRoll = Math.sin(t * 1.1) * amp * 0.45;
    }

    this.camera.position.set(
      this.position.x + cosY * (bob.xOffset + shakeX),
      this.position.y + FPS_EYE_HEIGHT + bob.yOffset + breathY + shakeY,
      this.position.z - sinY * (bob.xOffset + shakeX),
    );
    this.camera.rotation.set(this.pitch, this.yaw, breathRoll + shakeRoll, 'YXZ');
  }

  public dispose(): void {
    this.clearInputs();
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
