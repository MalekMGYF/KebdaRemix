import { AABB, InteractivePoint, Vec3Tuple } from './storyTypes';

export const FPS_MAX_PITCH_RAD = (55 * Math.PI) / 180;
export const FPS_PLAYER_RADIUS = 0.32;
export const DEFAULT_INTERACT_RADIUS = 2.6;

export function clampPitch(pitchRad: number): number {
  if (pitchRad > FPS_MAX_PITCH_RAD) return FPS_MAX_PITCH_RAD;
  if (pitchRad < -FPS_MAX_PITCH_RAD) return -FPS_MAX_PITCH_RAD;
  return pitchRad;
}

function overlapsCircleAABB(x: number, z: number, radius: number, box: AABB): boolean {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * Clean sliding AABB collision resolution on the XZ plane.
 * Tests X and Z axes independently so the player glides smoothly along walls
 * and furniture without snagging or clipping through geometry.
 */
export function resolveAABBCollision(
  currentX: number,
  currentZ: number,
  targetX: number,
  targetZ: number,
  colliders: readonly AABB[],
  bounds?: AABB,
  radius = FPS_PLAYER_RADIUS,
): { x: number; z: number; collidedX: boolean; collidedZ: boolean } {
  let nextX = targetX;
  let nextZ = currentZ;
  let collidedX = false;
  let collidedZ = false;

  if (bounds) {
    const clampedX = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, nextX));
    if (clampedX !== nextX) {
      nextX = clampedX;
      collidedX = true;
    }
  }

  for (let i = 0; i < colliders.length; i += 1) {
    const box = colliders[i];
    if (overlapsCircleAABB(nextX, nextZ, radius, box)) {
      if (targetX > currentX) {
        nextX = Math.min(currentX, box.minX - radius);
      } else if (targetX < currentX) {
        nextX = Math.max(currentX, box.maxX + radius);
      } else {
        nextX = currentX;
      }
      collidedX = true;
    }
  }

  nextZ = targetZ;
  if (bounds) {
    const clampedZ = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, nextZ));
    if (clampedZ !== nextZ) {
      nextZ = clampedZ;
      collidedZ = true;
    }
  }

  for (let i = 0; i < colliders.length; i += 1) {
    const box = colliders[i];
    if (overlapsCircleAABB(nextX, nextZ, radius, box)) {
      if (targetZ > currentZ) {
        nextZ = Math.min(currentZ, box.minZ - radius);
      } else if (targetZ < currentZ) {
        nextZ = Math.max(currentZ, box.maxZ + radius);
      } else {
        nextZ = currentZ;
      }
      collidedZ = true;
    }
  }

  // Final safety push-out in case a corner overlap still occurred
  for (let i = 0; i < colliders.length; i += 1) {
    const box = colliders[i];
    if (overlapsCircleAABB(nextX, nextZ, radius, box)) {
      const closestX = Math.max(box.minX, Math.min(nextX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.0001) {
        const push = radius - dist + 0.002;
        nextX += (dx / dist) * push;
        nextZ += (dz / dist) * push;
      } else {
        nextX = currentX;
        nextZ = currentZ;
      }
    }
  }

  return { x: nextX, z: nextZ, collidedX, collidedZ };
}

/**
 * Selects the best interactive object within range (default 2.6m) that the player
 * is reasonably facing (based on horizontal camera forward vector).
 */
export function findBestInteractivePoint(
  playerPos: Vec3Tuple,
  forwardX: number,
  forwardZ: number,
  points: readonly InteractivePoint[],
): InteractivePoint | null {
  const fLen = Math.hypot(forwardX, forwardZ);
  const fx = fLen > 0.0001 ? forwardX / fLen : 0;
  const fz = fLen > 0.0001 ? forwardZ / fLen : -1;

  let best: InteractivePoint | null = null;
  let bestScore = -Infinity;

  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt.enabled || pt.completed) continue;

    const dx = pt.position.x - playerPos.x;
    const dz = pt.position.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    const maxRadius = pt.radius ?? DEFAULT_INTERACT_RADIUS;
    if (dist > maxRadius) continue;

    let dot = 1;
    if (dist > 0.25) {
      dot = (dx / dist) * fx + (dz / dist) * fz;
    }

    const minDot = pt.minFacingDot ?? 0.22;
    if (dot < minDot) continue;

    // Favor closer objects centered in front of the camera
    const score = dot * 2.2 - dist * 0.75;
    if (score > bestScore) {
      bestScore = score;
      best = pt;
    }
  }

  return best;
}

/**
 * Computes gentle sinusoidal head-bob offset synced with travel distance.
 */
export function computeHeadBob(phaseRad: number, moveIntensity: number): { yOffset: number; xOffset: number } {
  const clamped = Math.max(0, Math.min(1, moveIntensity));
  return {
    yOffset: Math.sin(phaseRad * 2) * 0.036 * clamped,
    xOffset: Math.cos(phaseRad) * 0.018 * clamped,
  };
}
