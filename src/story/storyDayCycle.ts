export const STORY_DAY_START_HOUR = 8; // 08:00 ص
export const STORY_DAY_END_HOUR = 23; // 11:00 م
export const STORY_DAY_SPAN_HOURS = STORY_DAY_END_HOUR - STORY_DAY_START_HOUR; // 15 hours
export const STORY_DAY_DURATION_SECONDS = 420; // 7 real-time minutes
export const STORY_LAST_CALL_HOUR = 22.5; // 10:30 م (customers stop spawning)
export const STORY_NIGHT_FAST_TRAVEL_HOUR = 19.0; // 07:00 م (Tuk-Tuk home button appears)

export type DayPhase = 'morning' | 'noon' | 'sunset' | 'night';

export interface DayLightingSample {
  phase: DayPhase;
  skyHex: number;
  fogHex: number;
  sunHex: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  lampEmissiveIntensity: number;
  isNight: boolean;
}

export function advanceStoryClock(currentHour: number, deltaSeconds: number): number {
  if (deltaSeconds <= 0) return currentHour;
  const hoursPerSecond = STORY_DAY_SPAN_HOURS / STORY_DAY_DURATION_SECONDS;
  return Math.min(STORY_DAY_END_HOUR, currentHour + deltaSeconds * hoursPerSecond);
}

export function formatStoryTimeArabic(hourFloat: number): string {
  const clamped = Math.max(0, Math.min(23.99, hourFloat));
  const totalMinutes = Math.floor(clamped * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const isPm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const hh = String(h12).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `${hh}:${mm} ${isPm ? 'م' : 'ص'}`;
}

export function getDayPhase(hour: number): DayPhase {
  if (hour < 11.5) return 'morning';
  if (hour < 16.5) return 'noon';
  if (hour < 19.0) return 'sunset';
  return 'night';
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (hexA >> 16) & 0xff;
  const ag = (hexA >> 8) & 0xff;
  const ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff;
  const bg = (hexB >> 8) & 0xff;
  const bb = hexB & 0xff;
  const r = Math.round(lerpNum(ar, br, clamped));
  const g = Math.round(lerpNum(ag, bg, clamped));
  const b = Math.round(lerpNum(ab, bb, clamped));
  return (r << 16) | (g << 8) | b;
}

interface LightingKeyframe {
  hour: number;
  skyHex: number;
  fogHex: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  lampEmissive: number;
}

const KEYFRAMES: readonly LightingKeyframe[] = [
  {
    // 06:30 - Warm Golden Sunrise (Ch2 wake-up)
    hour: 6.5,
    skyHex: 0xf6c98e,
    fogHex: 0xf2c896,
    sunHex: 0xffc675,
    sunIntensity: 1.45,
    hemiSkyHex: 0xffe4bd,
    hemiGroundHex: 0x7c5a41,
    hemiIntensity: 0.78,
    lampEmissive: 0.12,
  },
  {
    // 08:00 - Morning
    hour: 8.0,
    skyHex: 0xf4d8aa,
    fogHex: 0xecd5ae,
    sunHex: 0xffd592,
    sunIntensity: 1.65,
    hemiSkyHex: 0xfff0d4,
    hemiGroundHex: 0x8a694c,
    hemiIntensity: 0.85,
    lampEmissive: 0,
  },
  {
    // 11:30 - Noon starts
    hour: 11.5,
    skyHex: 0x9cd4f5,
    fogHex: 0xcbe4f2,
    sunHex: 0xfff7e2,
    sunIntensity: 2.05,
    hemiSkyHex: 0xdff2ff,
    hemiGroundHex: 0x9a7d5c,
    hemiIntensity: 0.95,
    lampEmissive: 0,
  },
  {
    // 16:00 - Late Noon
    hour: 16.0,
    skyHex: 0xb7d9ec,
    fogHex: 0xd9e1e2,
    sunHex: 0xffe8ba,
    sunIntensity: 1.85,
    hemiSkyHex: 0xe6eff5,
    hemiGroundHex: 0x8c6d50,
    hemiIntensity: 0.88,
    lampEmissive: 0,
  },
  {
    // 17:45 - Rich Cairo Sunset
    hour: 17.75,
    skyHex: 0xe98a4a,
    fogHex: 0xe09562,
    sunHex: 0xff8c42,
    sunIntensity: 1.35,
    hemiSkyHex: 0xffba82,
    hemiGroundHex: 0x5c3c29,
    hemiIntensity: 0.7,
    lampEmissive: 0.55,
  },
  {
    // 19:15 - Dusk to Deep Navy Night
    hour: 19.25,
    skyHex: 0x182544,
    fogHex: 0x1c2947,
    sunHex: 0x7b96d4,
    sunIntensity: 0.42,
    hemiSkyHex: 0x3b4d7a,
    hemiGroundHex: 0x221914,
    hemiIntensity: 0.52,
    lampEmissive: 1.6,
  },
  {
    // 23:00 - Late Night
    hour: 23.0,
    skyHex: 0x0e162b,
    fogHex: 0x131d36,
    sunHex: 0x6a84c2,
    sunIntensity: 0.34,
    hemiSkyHex: 0x2e3e66,
    hemiGroundHex: 0x19130f,
    hemiIntensity: 0.48,
    lampEmissive: 1.85,
  },
];

export function sampleDayLighting(hour: number): DayLightingSample {
  const clamped = Math.max(6.5, Math.min(23.0, hour));
  let prev = KEYFRAMES[0];
  let next = KEYFRAMES[KEYFRAMES.length - 1];

  for (let i = 0; i < KEYFRAMES.length - 1; i += 1) {
    if (clamped >= KEYFRAMES[i].hour && clamped <= KEYFRAMES[i + 1].hour) {
      prev = KEYFRAMES[i];
      next = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.hour - prev.hour);
  const t = Math.max(0, Math.min(1, (clamped - prev.hour) / span));

  // Sun arc across Cairo sky from East (+X) to West (-X)
  const sunProgress = Math.max(0, Math.min(1, (clamped - 6.5) / 13.0));
  const sunAngle = sunProgress * Math.PI;
  const sunX = Math.cos(sunAngle) * 55;
  const sunY = Math.max(10, Math.sin(sunAngle) * 58);
  const sunZ = -22 + Math.sin(sunAngle * 0.8) * 14;

  const phase = getDayPhase(clamped);
  return {
    phase,
    skyHex: lerpHexColor(prev.skyHex, next.skyHex, t),
    fogHex: lerpHexColor(prev.fogHex, next.fogHex, t),
    sunHex: lerpHexColor(prev.sunHex, next.sunHex, t),
    sunIntensity: lerpNum(prev.sunIntensity, next.sunIntensity, t),
    sunPosition: [sunX, sunY, sunZ],
    hemiSkyHex: lerpHexColor(prev.hemiSkyHex, next.hemiSkyHex, t),
    hemiGroundHex: lerpHexColor(prev.hemiGroundHex, next.hemiGroundHex, t),
    hemiIntensity: lerpNum(prev.hemiIntensity, next.hemiIntensity, t),
    lampEmissiveIntensity: lerpNum(prev.lampEmissive, next.lampEmissive, t),
    isNight: clamped >= 19.0,
  };
}
