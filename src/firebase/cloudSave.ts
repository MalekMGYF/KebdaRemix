import { type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_CART_RATING, DEFAULT_COMMUNITY_TOGGLES, DEFAULT_CUSTOMER_REVIEWS } from '../game/community';
import { DEFAULT_CART_NAME, MAX_DAYS, STARTER_ITEMS } from '../game/storage';
import { CartThemeId, CommunityFeatureToggles, CustomerReview, MenuItemId, PlayerProgress, VenueTier } from '../game/types';
import { sanitizeStoryPlayerName } from '../story/storySave';
import { StorySaveData } from '../story/storyTypes';
import {
  db,
  handleFirestoreError,
  isOfflineLikeError,
  isPermissionDeniedError,
  OperationType,
} from './firebaseClient';

export const LOCAL_PROGRESS_UPDATED_AT_KEY = 'kebda_local_updated_at_v1';

export interface CloudSavePayload {
  classic: PlayerProgress;
  story: StorySaveData | null;
  communityToggles: CommunityFeatureToggles;
  clientUpdatedAt: number;
}

export interface RemoteCloudSnapshot {
  hasProfile: boolean;
  hasSaveDoc: boolean;
  profileSummary: {
    lastUpdatedAtMs: number;
    classicMoney: number;
    classicDay: number;
    storyChapter: number;
    storyCash: number;
  } | null;
  savePayload: CloudSavePayload | null;
}

export type SaveComparisonResult = 'cloud_newer' | 'local_newer' | 'in_sync';

export function readLocalUpdatedAtMs(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = Number(window.localStorage.getItem(LOCAL_PROGRESS_UPDATED_AT_KEY) ?? '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

export function touchLocalUpdatedAtMs(ts = Date.now()): number {
  const clean = Math.max(0, Math.floor(ts));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_PROGRESS_UPDATED_AT_KEY, String(clean));
    } catch {
      // ignore
    }
  }
  return clean;
}

function clampString(val: unknown, fallback: string, maxLen: number): string {
  const s = typeof val === 'string' ? val.trim() : '';
  if (!s) return fallback.slice(0, maxLen);
  return s.slice(0, maxLen);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeClassicProgressForCloud(progress: PlayerProgress): PlayerProgress {
  const validThemes: CartThemeId[] = ['classic', 'ramadan', 'neon'];
  const unlockedItems = Array.from(
    new Set<MenuItemId>([
      ...STARTER_ITEMS,
      ...(Array.isArray(progress.unlockedItems) ? progress.unlockedItems : []),
    ]),
  ).slice(0, 16) as MenuItemId[];

  const unlockedThemes = Array.from(
    new Set<CartThemeId>([
      'classic',
      ...(Array.isArray(progress.unlockedThemes)
        ? progress.unlockedThemes.filter((t): t is CartThemeId => validThemes.includes(t))
        : []),
    ]),
  ).slice(0, 6);

  const equippedTheme: CartThemeId = unlockedThemes.includes(progress.equippedTheme)
    ? progress.equippedTheme
    : 'classic';

  const dayStars: Record<number, 1 | 2 | 3> = {};
  if (progress.dayStars && typeof progress.dayStars === 'object') {
    for (const [k, v] of Object.entries(progress.dayStars).slice(0, 100)) {
      const dayNum = Number(k);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= MAX_DAYS && (v === 1 || v === 2 || v === 3)) {
        dayStars[dayNum] = v;
      }
    }
  }

  const recentReviews: CustomerReview[] = Array.isArray(progress.recentReviews)
    ? progress.recentReviews
        .filter((r) => Boolean(r) && typeof r.id === 'string' && typeof r.text === 'string')
        .slice(0, 12)
        .map((r) => ({
          id: clampString(r.id, 'rev', 48),
          stars: (r.stars >= 1 && r.stars <= 5 ? Math.round(r.stars) : 5) as 1 | 2 | 3 | 4 | 5,
          text: clampString(r.text, 'ممتاز', 160),
          author: clampString(r.author, 'زبون', 40),
          day: clampInt(r.day, 1, MAX_DAYS, 1),
        }))
    : DEFAULT_CUSTOMER_REVIEWS.map((r) => ({ ...r }));

  const highest = clampInt(progress.highestUnlockedDay, 1, MAX_DAYS, 1);
  const current = clampInt(progress.currentDay, 1, highest, highest);

  return {
    totalMoney: clampInt(progress.totalMoney, 0, 999999999, 0),
    currentDay: current,
    highestUnlockedDay: highest,
    dayStars,
    venueTier: clampInt(progress.venueTier, 0, 3, 0) as VenueTier,
    unlockedItems,
    tutorialCompleted: Boolean(progress.tutorialCompleted),
    refillHintCompleted: Boolean(progress.refillHintCompleted),
    cartName: clampString(progress.cartName, DEFAULT_CART_NAME, 26),
    drinksCoolerUnlocked: Boolean(progress.drinksCoolerUnlocked),
    hawawshiUnlocked: Boolean(progress.hawawshiUnlocked),
    mintTeaUnlocked: Boolean(progress.mintTeaUnlocked),
    coffeeUnlocked: Boolean(progress.coffeeUnlocked),
    assistantHired: Boolean(progress.assistantHired),
    silentHustlerUnlocked: Boolean(progress.silentHustlerUnlocked),
    cartRating:
      typeof progress.cartRating === 'number' && Number.isFinite(progress.cartRating)
        ? Math.max(1.0, Math.min(5.0, Math.round(progress.cartRating * 10) / 10))
        : DEFAULT_CART_RATING,
    recentReviews,
    unlockedThemes,
    equippedTheme,
    endlessHighScore: clampInt(progress.endlessHighScore, 0, 9999999, 0),
    endlessBestEarnings: clampInt(progress.endlessBestEarnings, 0, 999999999, 0),
    stats: {
      totalSandwichesServed: clampInt(progress.stats?.totalSandwichesServed, 0, 99999999, 0),
      totalKebdaServed: clampInt(progress.stats?.totalKebdaServed, 0, 99999999, 0),
      feverTriggers: clampInt(progress.stats?.feverTriggers, 0, 99999999, 0),
      perfectSugarcanePours: clampInt(progress.stats?.perfectSugarcanePours, 0, 99999999, 0),
      bloggersSatisfied: clampInt(progress.stats?.bloggersSatisfied, 0, 99999999, 0),
      zeroBurnDaysCompleted: clampInt(progress.stats?.zeroBurnDaysCompleted, 0, 99999999, 0),
      nightShiftsCompleted: clampInt(progress.stats?.nightShiftsCompleted, 0, 99999999, 0),
    },
    claimedAchievements: Array.isArray(progress.claimedAchievements)
      ? progress.claimedAchievements
          .filter((a): a is string => typeof a === 'string' && a.length > 0)
          .slice(0, 40)
          .map((a) => a.slice(0, 64))
      : [],
  };
}

export function sanitizeStorySaveForCloud(story: StorySaveData | null): StorySaveData | null {
  if (!story) return null;
  return {
    version: 1,
    playerName: sanitizeStoryPlayerName(story.playerName),
    chapter: clampInt(story.chapter, 1, 7, 1) as StorySaveData['chapter'],
    day: clampInt(story.day, 1, 99999, 1),
    cash: clampInt(story.cash, 0, 999999999, 0),
    totalCashEarned: clampInt(story.totalCashEarned, 0, 999999999, 0),
    totalSandwichesServed: clampInt(story.totalSandwichesServed, 0, 99999999, 0),
    housingTier: clampInt(story.housingTier, 0, 3, 0) as StorySaveData['housingTier'],
    businessTier: clampInt(story.businessTier, 0, 3, 0) as StorySaveData['businessTier'],
    scene: clampString(story.scene, 'apartment', 30) as StorySaveData['scene'],
    timeOfDayHours:
      typeof story.timeOfDayHours === 'number' && Number.isFinite(story.timeOfDayHours)
        ? Math.max(6.5, Math.min(23.5, Math.round(story.timeOfDayHours * 100) / 100))
        : 8.0,
    chapter1: {
      clothesCollected: Boolean(story.chapter1?.clothesCollected),
      foodCollected: Boolean(story.chapter1?.foodCollected),
      evictionCutsceneDone: Boolean(story.chapter1?.evictionCutsceneDone),
    },
    chapter2Slept: Boolean(story.chapter2Slept),
    chapter3MetUncleAhmed: Boolean(story.chapter3MetUncleAhmed),
    chapter4CutsceneDone: Boolean(story.chapter4CutsceneDone),
    chapter4ChallengeActive: Boolean(story.chapter4ChallengeActive),
    chapter4ChallengeServed: clampInt(story.chapter4ChallengeServed, 0, 999, 0),
    chapter4ChallengeFailed: Boolean(story.chapter4ChallengeFailed),
    chapter4ChallengeDone: Boolean(story.chapter4ChallengeDone),
    chapter5CutsceneDone: Boolean(story.chapter5CutsceneDone),
    chapter5CompletedDay: clampInt(story.chapter5CompletedDay, 0, 99999, 0),
    chapter6OutageDone: Boolean(story.chapter6OutageDone),
    chapter6OutageNightActive: Boolean(story.chapter6OutageNightActive),
    chapter7FinaleDone: Boolean(story.chapter7FinaleDone),
    sandboxUnlocked: Boolean(story.sandboxUnlocked),
    unlockedIngredients: Array.from(
      new Set(['kebda', ...(Array.isArray(story.unlockedIngredients) ? story.unlockedIngredients : [])]),
    ).slice(0, 16) as StorySaveData['unlockedIngredients'],
    equipment: {
      grillSpeedLevel: clampInt(story.equipment?.grillSpeedLevel, 0, 3, 0) as 0 | 1 | 2 | 3,
      extraGrillSlots: Boolean(story.equipment?.extraGrillSlots),
      fastPrep: Boolean(story.equipment?.fastPrep),
      azizaStick: Boolean(story.equipment?.azizaStick),
      muteCaller: Boolean(story.equipment?.muteCaller),
      deliveryPhone: Boolean(story.equipment?.deliveryPhone),
      drinksFridge: Boolean(story.equipment?.drinksFridge),
      brightLights: Boolean(story.equipment?.brightLights),
    },
    todayEarnings: clampInt(story.todayEarnings, 0, 999999999, 0),
    todayOrders: clampInt(story.todayOrders, 0, 99999, 0),
    meatStock: clampInt(story.meatStock, 0, 500, 20),
    breadStock: clampInt(story.breadStock, 0, 500, 20),
    extrasStock: clampInt(story.extrasStock, 0, 500, 20),
    energy: clampInt(story.energy, 0, 100, 100),
    hunger: clampInt(story.hunger, 0, 100, 100),
    morningBuffActive: Boolean(story.morningBuffActive),
    starRating:
      typeof story.starRating === 'number' && Number.isFinite(story.starRating)
        ? Math.max(1, Math.min(5, Math.round(story.starRating * 10) / 10))
        : 4.5,
    ordersSinceClean: clampInt(story.ordersSinceClean, 0, 999, 0),
    phoneMessages: Array.isArray(story.phoneMessages) ? story.phoneMessages.slice(0, 30) : [],
    phoneChats: story.phoneChats && typeof story.phoneChats === 'object' ? story.phoneChats : ({} as StorySaveData['phoneChats']),
    walletTransactions: Array.isArray(story.walletTransactions) ? story.walletTransactions.slice(-40) : [],
    phoneWallpaper: story.phoneWallpaper ?? 'cairo_night',
    phoneSilentMode: Boolean(story.phoneSilentMode),
    butcherChatDiscountDay: clampInt(story.butcherChatDiscountDay, 0, 99999, 0),
    milestoneCallsDone: Array.isArray(story.milestoneCallsDone) ? story.milestoneCallsDone.slice(0, 30) : [],
    activeGpsTarget: story.activeGpsTarget ?? null,
    dailyContracts: Array.isArray(story.dailyContracts) ? story.dailyContracts.slice(0, 10) : [],
    reviews: Array.isArray(story.reviews) ? story.reviews.slice(0, 20) : [],
    butcherFlashSaleDay: clampInt(story.butcherFlashSaleDay, 0, 99999, 0),
    dailyEventDoneDay: clampInt(story.dailyEventDoneDay, 0, 99999, 0),
    spiceBonusPct: clampInt(story.spiceBonusPct, 0, 40, 0),
    spiceBonusDay: clampInt(story.spiceBonusDay, 0, 99999, 0),
    coldDrinksStock: clampInt(story.coldDrinksStock, 0, 60, 0),
    morningHoseCleanedDay: clampInt(story.morningHoseCleanedDay, 0, 99999, 0),
    morningHoseBuffDay: clampInt(story.morningHoseBuffDay, 0, 99999, 0),
    morningHoseCompletedAtHour:
      typeof story.morningHoseCompletedAtHour === 'number' && Number.isFinite(story.morningHoseCompletedAtHour)
        ? Math.max(0, Math.min(23.9, story.morningHoseCompletedAtHour))
        : 0,
    updatedAt: clampInt(story.updatedAt, 0, 9999999999999, Date.now()),
  };
}

export function sanitizeCommunityTogglesForCloud(
  toggles: CommunityFeatureToggles,
): CommunityFeatureToggles {
  return {
    farida: toggles?.farida ?? DEFAULT_COMMUNITY_TOGGLES.farida,
    adam: toggles?.adam ?? DEFAULT_COMMUNITY_TOGGLES.adam,
    yassin: toggles?.yassin ?? DEFAULT_COMMUNITY_TOGGLES.yassin,
    soska: toggles?.soska ?? DEFAULT_COMMUNITY_TOGGLES.soska,
    yahia: toggles?.yahia ?? DEFAULT_COMMUNITY_TOGGLES.yahia,
    adam3omar: toggles?.adam3omar ?? DEFAULT_COMMUNITY_TOGGLES.adam3omar,
    jana: toggles?.jana ?? DEFAULT_COMMUNITY_TOGGLES.jana,
    adam878443: toggles?.adam878443 ?? DEFAULT_COMMUNITY_TOGGLES.adam878443,
  };
}

export function computeSaveProgressScore(
  classic: PlayerProgress,
  story: StorySaveData | null,
): number {
  const classicScore =
    classic.highestUnlockedDay * 10000 +
    classic.venueTier * 5000 +
    classic.unlockedItems.length * 400 +
    classic.totalMoney +
    (classic.tutorialCompleted ? 500 : 0);
  const storyScore = story
    ? story.chapter * 15000 +
      story.businessTier * 10000 +
      story.housingTier * 10000 +
      story.day * 500 +
      story.cash
    : 0;
  return classicScore + storyScore;
}

export function compareCloudAndLocalSaves(
  local: { classic: PlayerProgress; story: StorySaveData | null; updatedAtMs: number },
  cloud: CloudSavePayload,
): SaveComparisonResult {
  const localScore = computeSaveProgressScore(local.classic, local.story);
  const cloudScore = computeSaveProgressScore(cloud.classic, cloud.story);

  const sameCore =
    local.classic.highestUnlockedDay === cloud.classic.highestUnlockedDay &&
    local.classic.totalMoney === cloud.classic.totalMoney &&
    local.classic.venueTier === cloud.classic.venueTier &&
    local.classic.unlockedItems.length === cloud.classic.unlockedItems.length &&
    (local.story?.chapter ?? 0) === (cloud.story?.chapter ?? 0) &&
    (local.story?.cash ?? 0) === (cloud.story?.cash ?? 0) &&
    (local.story?.day ?? 0) === (cloud.story?.day ?? 0);

  if (sameCore) {
    return 'in_sync';
  }

  // If local is fresh default with essentially no progress while cloud has real progress -> cloud_newer
  if (localScore <= 2200 && cloudScore > localScore) {
    return 'cloud_newer';
  }

  // Prefer newer timestamp if meaningfully ahead (>= 3s), or higher progress if timestamps are close
  if (cloud.clientUpdatedAt > local.updatedAtMs + 3000 && cloudScore >= localScore * 0.8) {
    return 'cloud_newer';
  }
  if (cloudScore > localScore && local.updatedAtMs <= cloud.clientUpdatedAt) {
    return 'cloud_newer';
  }
  return 'local_newer';
}

export async function fetchCloudSaveSnapshot(uid: string): Promise<RemoteCloudSnapshot | null> {
  if (!uid) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const userPath = `users/${uid}`;
  const savePath = `users/${uid}/gameData/save`;

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    if (isOfflineLikeError(error)) return null;
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
    return null;
  }

  let saveSnap;
  try {
    saveSnap = await getDoc(doc(db, 'users', uid, 'gameData', 'save'));
  } catch (error) {
    if (isOfflineLikeError(error)) return null;
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, savePath);
    }
    return null;
  }

  const profileData = profileSnap.exists() ? profileSnap.data() : null;
  const saveData = saveSnap.exists() ? saveSnap.data() : null;

  return {
    hasProfile: profileSnap.exists(),
    hasSaveDoc: saveSnap.exists(),
    profileSummary: profileData
      ? {
          lastUpdatedAtMs: Number(profileData.lastUpdatedAtMs ?? 0),
          classicMoney: Number(profileData.classicMoney ?? 0),
          classicDay: Number(profileData.classicDay ?? 1),
          storyChapter: Number(profileData.storyChapter ?? 0),
          storyCash: Number(profileData.storyCash ?? 0),
        }
      : null,
    savePayload:
      saveData && saveData.classic
        ? {
            classic: sanitizeClassicProgressForCloud(saveData.classic as PlayerProgress),
            story: saveData.story ? sanitizeStorySaveForCloud(saveData.story as StorySaveData) : null,
            communityToggles: sanitizeCommunityTogglesForCloud(
              (saveData.communityToggles ?? DEFAULT_COMMUNITY_TOGGLES) as CommunityFeatureToggles,
            ),
            clientUpdatedAt: Number(saveData.clientUpdatedAt ?? 0),
          }
        : null,
  };
}

const knownDocExistence = new Map<string, { profile: boolean; save: boolean }>();
const lastSyncedSignature = new Map<string, string>();

export function markCloudDocExistence(uid: string, profile: boolean, save: boolean): void {
  knownDocExistence.set(uid, { profile, save });
}

export async function pushCloudSave(
  user: Pick<User, 'uid' | 'displayName' | 'photoURL' | 'emailVerified'>,
  payload: CloudSavePayload,
): Promise<boolean> {
  if (!user.uid || !user.emailVerified) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const cleanClassic = sanitizeClassicProgressForCloud(payload.classic);
  const cleanStory = sanitizeStorySaveForCloud(payload.story);
  const cleanToggles = sanitizeCommunityTogglesForCloud(payload.communityToggles);
  const clientUpdatedAt = Math.max(0, Math.floor(payload.clientUpdatedAt || Date.now()));

  const sig = JSON.stringify({
    classic: cleanClassic,
    story: cleanStory,
    communityToggles: cleanToggles,
  });
  if (lastSyncedSignature.get(user.uid) === sig) {
    return true;
  }

  let existence = knownDocExistence.get(user.uid);
  const userDocRef = doc(db, 'users', user.uid);
  const saveDocRef = doc(db, 'users', user.uid, 'gameData', 'save');

  if (!existence) {
    try {
      const [uSnap, sSnap] = await Promise.all([getDoc(userDocRef), getDoc(saveDocRef)]);
      existence = { profile: uSnap.exists(), save: sSnap.exists() };
      knownDocExistence.set(user.uid, existence);
    } catch (error) {
      if (isOfflineLikeError(error)) return false;
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
      return false;
    }
  }

  const displayName = clampString(user.displayName, 'معلم كبدة', 80);
  const photoURL =
    typeof user.photoURL === 'string' && user.photoURL.startsWith('https://')
      ? user.photoURL.slice(0, 512)
      : '';

  const summaryFields = {
    displayName,
    photoURL,
    lastUpdatedAtMs: clientUpdatedAt,
    classicMoney: cleanClassic.totalMoney,
    classicDay: cleanClassic.highestUnlockedDay,
    storyChapter: cleanStory ? cleanStory.chapter : 0,
    storyCash: cleanStory ? cleanStory.cash : 0,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!existence.profile) {
      await setDoc(userDocRef, {
        uid: user.uid,
        ...summaryFields,
        createdAt: serverTimestamp(),
      });
      existence.profile = true;
    } else {
      await updateDoc(userDocRef, summaryFields);
    }
  } catch (error) {
    if (isOfflineLikeError(error)) return false;
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(
        error,
        existence.profile ? OperationType.UPDATE : OperationType.CREATE,
        `users/${user.uid}`,
      );
    }
    return false;
  }

  const saveFields = {
    clientUpdatedAt,
    classic: cleanClassic,
    story: cleanStory,
    communityToggles: cleanToggles,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!existence.save) {
      await setDoc(saveDocRef, {
        ownerId: user.uid,
        version: 1,
        ...saveFields,
        createdAt: serverTimestamp(),
      });
      existence.save = true;
    } else {
      await updateDoc(saveDocRef, saveFields);
    }
    lastSyncedSignature.set(user.uid, sig);
    return true;
  } catch (error) {
    if (isOfflineLikeError(error)) return false;
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(
        error,
        existence.save ? OperationType.UPDATE : OperationType.CREATE,
        `users/${user.uid}/gameData/save`,
      );
    }
    return false;
  }
}
