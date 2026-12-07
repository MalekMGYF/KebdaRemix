import { DEFAULT_COMMUNITY_TOGGLES } from './community';
import { CommunityContributorId, CommunityFeatureToggles } from './types';

export type GraphicsQuality = 'high' | 'medium' | 'low';
export type OrientationPreference = 'auto' | 'portrait' | 'landscape';

export interface PerformanceSettings {
  graphicsQuality: GraphicsQuality;
  reduceParticles: boolean;
  reduceStreetTraffic: boolean;
  disableShadows: boolean;
}

export interface GameSettings extends PerformanceSettings {
  sfxVolume: number; // 0..1
  ambienceVolume: number; // 0..1
  radioVolume: number; // 0..1
  customMusicVolume: number; // 0..1
  landscapeMode: boolean;
  orientationPreference: OrientationPreference;
  ignoreFpsWarning: boolean;
  communityToggles: CommunityFeatureToggles;
}

export const SETTINGS_STORAGE_KEY = 'kebda_king_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  sfxVolume: 0.85,
  ambienceVolume: 0.45,
  radioVolume: 0.55,
  customMusicVolume: 0.65,
  graphicsQuality: 'high',
  reduceParticles: false,
  reduceStreetTraffic: false,
  disableShadows: false,
  landscapeMode: false,
  orientationPreference: 'auto',
  ignoreFpsWarning: false,
  communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
};

export function createUltraFastPreset(current: GameSettings): GameSettings {
  return {
    ...current,
    graphicsQuality: 'low',
    reduceParticles: true,
    reduceStreetTraffic: true,
    disableShadows: true,
  };
}

export function isUltraFastPresetActive(settings: GameSettings): boolean {
  return (
    settings.graphicsQuality === 'low' &&
    settings.reduceParticles &&
    settings.reduceStreetTraffic &&
    settings.disableShadows
  );
}

function clamp01(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function parseGraphicsQuality(raw: unknown): GraphicsQuality {
  if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  return DEFAULT_SETTINGS.graphicsQuality;
}

export function parseOrientationPreference(
  rawPref: unknown,
  legacyLandscape?: unknown,
): OrientationPreference {
  if (rawPref === 'auto' || rawPref === 'portrait' || rawPref === 'landscape') {
    return rawPref;
  }
  return legacyLandscape === true ? 'landscape' : 'auto';
}

export interface OrientationStageLayout {
  isLandscapeLayout: boolean;
  isRotated90: boolean;
  stageWidth: number;
  stageHeight: number;
}

export function resolveEffectiveLandscape(
  pref: OrientationPreference,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  if (pref === 'landscape') return true;
  if (pref === 'portrait') return false;
  return viewportWidth > viewportHeight;
}

export function resolveOrientationStage(
  pref: OrientationPreference,
  viewportWidth: number,
  viewportHeight: number,
): OrientationStageLayout {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const isLandscapeLayout = resolveEffectiveLandscape(pref, safeW, safeH);
  const isRotated90 = pref === 'landscape' && safeH > safeW;
  return {
    isLandscapeLayout,
    isRotated90,
    stageWidth: isRotated90 ? safeH : safeW,
    stageHeight: isRotated90 ? safeW : safeH,
  };
}

export function resolveStoryIsPortrait(
  pref: OrientationPreference,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  return !resolveOrientationStage(pref, viewportWidth, viewportHeight).isLandscapeLayout;
}

export function parseCommunityToggles(raw: unknown): CommunityFeatureToggles {
  const result: CommunityFeatureToggles = { ...DEFAULT_COMMUNITY_TOGGLES };
  if (!raw || typeof raw !== 'object') return result;
  const obj = raw as Partial<Record<CommunityContributorId, unknown>>;
  (Object.keys(DEFAULT_COMMUNITY_TOGGLES) as CommunityContributorId[]).forEach((key) => {
    if (typeof obj[key] === 'boolean') {
      result[key] = obj[key] as boolean;
    }
  });
  return result;
}

export interface RendererPerformanceProfile {
  pixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  cameraFar: number;
  fogNear: number;
  fogFar: number;
  maxPedestrians: number;
  maxTukTuks: number;
  maxTextureAnisotropy: number;
  envIntensity: number;
}

export function getRendererPerformanceProfile(
  quality: GraphicsQuality,
  devicePixelRatio = 1,
  options?: { isSoftwareGl?: boolean; disableShadows?: boolean; reduceStreetTraffic?: boolean },
): RendererPerformanceProfile {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const isSoftwareGl = Boolean(options?.isSoftwareGl);
  const disableShadows = Boolean(options?.disableShadows);
  const reduceTraffic = Boolean(options?.reduceStreetTraffic);

  if (quality === 'low') {
    return {
      pixelRatio: Math.min(safeDpr, 0.85),
      antialias: false,
      shadowsEnabled: false,
      shadowMapSize: 512,
      cameraFar: 95,
      fogNear: 34,
      fogFar: 92,
      maxPedestrians: reduceTraffic ? 4 : 6,
      maxTukTuks: reduceTraffic ? 2 : 3,
      maxTextureAnisotropy: 1,
      envIntensity: 0.2,
    };
  }

  if (quality === 'medium') {
    return {
      pixelRatio: Math.min(safeDpr, 1.15),
      antialias: true,
      shadowsEnabled: false,
      shadowMapSize: 512,
      cameraFar: 95,
      fogNear: 38,
      fogFar: 92,
      maxPedestrians: reduceTraffic ? 6 : 9,
      maxTukTuks: reduceTraffic ? 2 : 3,
      maxTextureAnisotropy: isSoftwareGl ? 1 : 2,
      envIntensity: 0.26,
    };
  }

  // High quality: capped DPR 1.5, 512x512 shadows, 130m draw distance, 12 pedestrians, 4 Tuk-Tuks
  return {
    pixelRatio: isSoftwareGl ? Math.min(safeDpr, 1.0) : Math.min(safeDpr, 1.5),
    antialias: true,
    shadowsEnabled: !isSoftwareGl && !disableShadows,
    shadowMapSize: 512,
    cameraFar: 130,
    fogNear: 52,
    fogFar: 126,
    maxPedestrians: reduceTraffic ? 8 : 12,
    maxTukTuks: reduceTraffic ? 3 : 4,
    maxTextureAnisotropy: isSoftwareGl ? 1 : 4,
    envIntensity: 0.34,
  };
}

function detectMobileOrTabletDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS.graphicsQuality;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const touchCapable = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
  return coarsePointer || touchCapable || isMobileUa ? 'medium' : DEFAULT_SETTINGS.graphicsQuality;
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_SETTINGS,
      communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
    };
  }
  const initialDefaultQuality = detectMobileOrTabletDefaultQuality();
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    const standaloneIgnoreFps = window.localStorage.getItem('ignoreFpsWarning') === 'true';
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        graphicsQuality: initialDefaultQuality,
        ignoreFpsWarning: standaloneIgnoreFps,
        communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
      };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const orientationPreference = parseOrientationPreference(
      parsed.orientationPreference,
      parsed.landscapeMode,
    );
    return {
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      ambienceVolume: clamp01(parsed.ambienceVolume, DEFAULT_SETTINGS.ambienceVolume),
      radioVolume: clamp01(parsed.radioVolume, DEFAULT_SETTINGS.radioVolume),
      customMusicVolume: clamp01(parsed.customMusicVolume, DEFAULT_SETTINGS.customMusicVolume),
      graphicsQuality: parseGraphicsQuality(parsed.graphicsQuality),
      reduceParticles: Boolean(parsed.reduceParticles),
      reduceStreetTraffic: Boolean(parsed.reduceStreetTraffic),
      disableShadows: Boolean(parsed.disableShadows),
      landscapeMode: orientationPreference === 'landscape',
      orientationPreference,
      ignoreFpsWarning: Boolean(parsed.ignoreFpsWarning) || standaloneIgnoreFps,
      communityToggles: parseCommunityToggles(parsed.communityToggles),
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
    };
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    if (settings.ignoreFpsWarning) {
      window.localStorage.setItem('ignoreFpsWarning', 'true');
    } else {
      window.localStorage.removeItem('ignoreFpsWarning');
    }
  } catch {
    // ignore storage quota errors
  }
}
