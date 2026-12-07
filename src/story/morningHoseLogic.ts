import { STORY_NIGHT_FAST_TRAVEL_HOUR } from './storyDayCycle';
import { StorySaveData } from './storyTypes';

export const HOSE_LOCAL_POS = { x: 2.18, z: 1.08 } as const;

export const HOSE_SPRAY_COMPLETE_SECONDS = 6.0;
export const MORNING_HOSE_HINT_START_HOUR = 8.0;
export const MORNING_HOSE_HINT_END_HOUR = 11.5;
export const MORNING_HOSE_DRY_START_HOUR = 11.75;
export const MORNING_HOSE_DRY_END_HOUR = 13.0;

export const HOSE_BLESSING_ATTRACTION_BONUS = 0.15;
export const HOSE_BLESSING_PAYOUT_MULTIPLIER = 1.15;

export interface HoseGroundPatchSpec {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/**
 * 6 dusty ground patches spread cleanly across the pavement directly in front of
 * the active venue (Uncle Ahmed's cart, Tier 1 cart, Tier 2 shop, or Tier 3 restaurant).
 * Strictly separated from the customer queue waiting mat (x ∈ [-0.60, 0.60], z ∈ [0.87, 2.43])
 * and from the coiled hose dock (+1.72, +0.92).
 */
export const HOSE_PATCH_SPECS: readonly HoseGroundPatchSpec[] = [
  { x: -1.35, z: 1.08, radius: 0.44 },
  { x: -1.02, z: 1.92, radius: 0.48 },
  { x: -0.28, z: 2.82, radius: 0.48 },
  { x: 0.48, z: 2.78, radius: 0.46 },
  { x: 1.06, z: 1.96, radius: 0.47 },
  { x: 1.32, z: 1.24, radius: 0.43 },
] as const;

export const HOSE_SPLASH_PEDESTRIAN_LINES: readonly string[] = [
  'يا عم غرقتني! ما تحاسب! 💦',
  'يا سيدي على الطراوة يا معلم!',
  'بهدلت الجلابية يا أسطى!',
] as const;

export function createInitialHosePatches(doneToday = false): number[] {
  return HOSE_PATCH_SPECS.map(() => (doneToday ? 1 : 0));
}

export function isMorningHoseFeatureAvailable(params: {
  toggleEnabled: boolean;
  scene: StorySaveData['scene'];
  chapter: number;
  chapter2Slept: boolean;
}): boolean {
  if (!params.toggleEnabled) return false;
  if (params.scene !== 'city') return false;
  return params.chapter >= 3 || params.chapter2Slept;
}

export function isMorningHoseCleanedToday(save: StorySaveData): boolean {
  return save.morningHoseCleanedDay === save.day;
}

export function isMorningHoseBlessingActive(
  save: StorySaveData,
  toggleEnabled = true,
): boolean {
  if (!toggleEnabled) return false;
  if (save.morningHoseBuffDay !== save.day) return false;
  return save.timeOfDayHours < STORY_NIGHT_FAST_TRAVEL_HOUR;
}

export function shouldShowMorningHoseHint(params: {
  toggleEnabled: boolean;
  save: StorySaveData;
  distToCart: number;
  holdingHose: boolean;
}): boolean {
  if (
    !isMorningHoseFeatureAvailable({
      toggleEnabled: params.toggleEnabled,
      scene: params.save.scene,
      chapter: params.save.chapter,
      chapter2Slept: params.save.chapter2Slept,
    })
  ) {
    return false;
  }
  if (params.holdingHose) return false;
  if (isMorningHoseCleanedToday(params.save)) return false;
  if (params.distToCart > 8.5) return false;
  return (
    params.save.timeOfDayHours >= MORNING_HOSE_HINT_START_HOUR &&
    params.save.timeOfDayHours <= MORNING_HOSE_HINT_END_HOUR
  );
}

/**
 * Computes visibility & opacity of the ground patches:
 * - Before finishing, dusty patches stay visible (`opacity = 1`).
 * - Once completed, wet patches stay glossy and naturally fade/dry out completely
 *   by 13:00 (`1:00 م`), or within 1 hour if sprayed later in the afternoon.
 */
export function computeWetPatchVisibility(params: {
  toggleEnabled: boolean;
  doneToday: boolean;
  completedAtHour: number;
  timeOfDayHours: number;
}): { visible: boolean; opacity: number } {
  if (!params.toggleEnabled) return { visible: false, opacity: 0 };
  if (!params.doneToday) return { visible: true, opacity: 1 };

  const dryEnd =
    params.completedAtHour <= MORNING_HOSE_DRY_START_HOUR
      ? MORNING_HOSE_DRY_END_HOUR
      : Math.max(MORNING_HOSE_DRY_END_HOUR, params.completedAtHour + 1.0);
  const dryStart = dryEnd === MORNING_HOSE_DRY_END_HOUR ? MORNING_HOSE_DRY_START_HOUR : dryEnd - 1.0;

  if (params.timeOfDayHours >= dryEnd) {
    return { visible: false, opacity: 0 };
  }
  if (params.timeOfDayHours <= dryStart) {
    return { visible: true, opacity: 1 };
  }
  const t = (dryEnd - params.timeOfDayHours) / Math.max(0.05, dryEnd - dryStart);
  return { visible: true, opacity: Math.max(0, Math.min(1, t)) };
}

/**
 * Advances wetness on the 6 ground patches when the water stream hits the pavement
 * in front of the active venue. Calibrated so ~6.0 seconds of active ground spraying
 * completes 0% -> 100% smoothly.
 */
export function advanceHoseSprayPatches(
  patches: readonly number[],
  dtSeconds: number,
  hitLocalX: number | null,
  hitLocalZ: number | null,
): { patches: number[]; progress01: number; completedNow: boolean } {
  const dt = Math.max(0, dtSeconds);
  const count = HOSE_PATCH_SPECS.length;
  const current = Array.from({ length: count }, (_, i) =>
    Math.max(0, Math.min(1, patches[i] ?? 0)),
  );
  const prevTotal = current.reduce((sum, v) => sum + v, 0);
  const prevProgress = prevTotal / count;

  if (dt <= 0 || hitLocalX === null || hitLocalZ === null || prevProgress >= 1) {
    return {
      patches: current,
      progress01: prevProgress,
      completedNow: false,
    };
  }

  // Check if stream hit lies within the front pavement cleaning zone around the patches
  const inFrontZone =
    hitLocalX >= -2.9 && hitLocalX <= 3.1 && hitLocalZ >= 0.3 && hitLocalZ <= 4.1;
  if (!inFrontZone) {
    return {
      patches: current,
      progress01: prevProgress,
      completedNow: false,
    };
  }

  // Target total wetness gain per second across the 6 patches so 6.0s of spraying reaches 100%
  const targetTotalGainPerSec = count / HOSE_SPRAY_COMPLETE_SECONDS;
  const weights = new Array<number>(count).fill(0);
  let weightSum = 0;

  for (let i = 0; i < count; i += 1) {
    if (current[i] >= 1) continue;
    const spec = HOSE_PATCH_SPECS[i];
    const dist = Math.hypot(hitLocalX - spec.x, hitLocalZ - spec.z);
    // Aimed patch gets highest weight; adjacent uncleaned patches still receive realistic splash
    const proximity = Math.max(0.18, Math.exp(-(dist * dist) / 1.45));
    weights[i] = proximity;
    weightSum += proximity;
  }

  if (weightSum > 0) {
    let remainingBudget = targetTotalGainPerSec * dt;
    while (remainingBudget > 1e-6) {
      let stepWeightSum = 0;
      for (let i = 0; i < count; i += 1) {
        if (current[i] < 1 && weights[i] > 0) {
          stepWeightSum += weights[i];
        }
      }
      if (stepWeightSum <= 0) break;
      let spent = 0;
      for (let i = 0; i < count; i += 1) {
        if (current[i] < 1 && weights[i] > 0) {
          const share = remainingBudget * (weights[i] / stepWeightSum);
          const room = 1 - current[i];
          const applied = Math.min(room, share);
          current[i] += applied;
          spent += applied;
        }
      }
      if (spent <= 1e-6) break;
      remainingBudget -= spent;
    }
  }

  const nextProgress = Math.min(
    1,
    current.reduce((sum, v) => sum + v, 0) / count,
  );
  const completedNow = prevProgress < 1 && nextProgress >= 0.995;

  if (completedNow) {
    for (let i = 0; i < count; i += 1) current[i] = 1;
    return { patches: current, progress01: 1, completedNow: true };
  }

  return {
    patches: current,
    progress01: nextProgress,
    completedNow: false,
  };
}

export function pickHoseSplashPedestrianLine(rng: () => number = Math.random): string {
  const idx = Math.floor(rng() * HOSE_SPLASH_PEDESTRIAN_LINES.length);
  return HOSE_SPLASH_PEDESTRIAN_LINES[idx] ?? HOSE_SPLASH_PEDESTRIAN_LINES[0];
}
