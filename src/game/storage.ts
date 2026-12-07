import { DEFAULT_CART_RATING, DEFAULT_CUSTOMER_REVIEWS } from './community';
import { CartThemeId, CustomerReview, MenuItemId, PlayerProgress, PlayerStats, VenueTier } from './types';

export const PROGRESS_STORAGE_KEY = 'kebda_master_progress_v2';
export const MAX_DAYS = 100;
export const STARTER_ITEMS: MenuItemId[] = ['kebda', 'sogoq', 'kofta', 'kalawi'];
export const DEFAULT_CART_NAME = 'كبدة المعلم';

export const TUTORIAL_STORAGE_KEY = 'tutorialCompleted';

export function createDefaultStats(): PlayerStats {
  return {
    totalSandwichesServed: 0,
    totalKebdaServed: 0,
    feverTriggers: 0,
    perfectSugarcanePours: 0,
    bloggersSatisfied: 0,
    zeroBurnDaysCompleted: 0,
    nightShiftsCompleted: 0,
  };
}

export function createDefaultProgress(): PlayerProgress {
  return {
    totalMoney: 0,
    currentDay: 1,
    highestUnlockedDay: 1,
    dayStars: {},
    venueTier: 0,
    unlockedItems: [...STARTER_ITEMS],
    tutorialCompleted: false,
    refillHintCompleted: false,
    cartName: DEFAULT_CART_NAME,
    drinksCoolerUnlocked: false,
    hawawshiUnlocked: false,
    mintTeaUnlocked: false,
    coffeeUnlocked: false,
    assistantHired: false,
    silentHustlerUnlocked: false,
    cartRating: DEFAULT_CART_RATING,
    recentReviews: DEFAULT_CUSTOMER_REVIEWS.map((r) => ({ ...r })),
    unlockedThemes: ['classic'],
    equippedTheme: 'classic',
    endlessHighScore: 0,
    endlessBestEarnings: 0,
    stats: createDefaultStats(),
    claimedAchievements: [],
  };
}

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    const standaloneTut = window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true';
    if (!raw) {
      const def = createDefaultProgress();
      def.tutorialCompleted = standaloneTut;
      return def;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const unlocked = Array.isArray(parsed.unlockedItems)
      ? Array.from(new Set([...STARTER_ITEMS, ...parsed.unlockedItems]))
      : [...STARTER_ITEMS];
    const highest = Math.max(1, Math.min(MAX_DAYS, Number(parsed.highestUnlockedDay) || 1));
    const current = Math.max(1, Math.min(highest, Number(parsed.currentDay) || highest));
    const tier = ([0, 1, 2, 3].includes(Number(parsed.venueTier))
      ? Number(parsed.venueTier)
      : 0) as VenueTier;

    const explicitTutorialFlag =
      typeof parsed.tutorialCompleted === 'boolean' ? parsed.tutorialCompleted : null;

    const validThemes: CartThemeId[] = ['classic', 'ramadan', 'neon'];
    const unlockedThemes = Array.isArray(parsed.unlockedThemes)
      ? (Array.from(
          new Set([
            'classic',
            ...parsed.unlockedThemes.filter((t): t is CartThemeId =>
              validThemes.includes(t as CartThemeId),
            ),
          ]),
        ) as CartThemeId[])
      : (['classic'] as CartThemeId[]);

    const equippedTheme: CartThemeId =
      parsed.equippedTheme && unlockedThemes.includes(parsed.equippedTheme)
        ? parsed.equippedTheme
        : 'classic';

    const rawStats = (parsed.stats ?? {}) as Partial<PlayerStats>;
    const stats: PlayerStats = {
      totalSandwichesServed: Math.max(0, Math.round(Number(rawStats.totalSandwichesServed) || 0)),
      totalKebdaServed: Math.max(0, Math.round(Number(rawStats.totalKebdaServed) || 0)),
      feverTriggers: Math.max(0, Math.round(Number(rawStats.feverTriggers) || 0)),
      perfectSugarcanePours: Math.max(0, Math.round(Number(rawStats.perfectSugarcanePours) || 0)),
      bloggersSatisfied: Math.max(0, Math.round(Number(rawStats.bloggersSatisfied) || 0)),
      zeroBurnDaysCompleted: Math.max(0, Math.round(Number(rawStats.zeroBurnDaysCompleted) || 0)),
      nightShiftsCompleted: Math.max(0, Math.round(Number(rawStats.nightShiftsCompleted) || 0)),
    };

    const cartName =
      typeof parsed.cartName === 'string' && parsed.cartName.trim().length > 0
        ? parsed.cartName.trim().slice(0, 24)
        : DEFAULT_CART_NAME;

    return {
      totalMoney: Math.max(0, Math.round(Number(parsed.totalMoney) || 0)),
      currentDay: current,
      highestUnlockedDay: highest,
      dayStars: parsed.dayStars && typeof parsed.dayStars === 'object' ? parsed.dayStars : {},
      venueTier: tier,
      unlockedItems: unlocked as MenuItemId[],
      tutorialCompleted:
        explicitTutorialFlag !== null ? explicitTutorialFlag : standaloneTut || highest > 1,
      refillHintCompleted:
        typeof parsed.refillHintCompleted === 'boolean'
          ? parsed.refillHintCompleted
          : highest > 1,
      cartName,
      drinksCoolerUnlocked: Boolean(parsed.drinksCoolerUnlocked),
      hawawshiUnlocked: Boolean(parsed.hawawshiUnlocked),
      mintTeaUnlocked: Boolean(parsed.mintTeaUnlocked),
      coffeeUnlocked: Boolean(parsed.coffeeUnlocked),
      assistantHired: Boolean(parsed.assistantHired),
      silentHustlerUnlocked: Boolean(parsed.silentHustlerUnlocked),
      cartRating:
        typeof parsed.cartRating === 'number' && Number.isFinite(parsed.cartRating)
          ? Math.max(1.0, Math.min(5.0, Math.round(parsed.cartRating * 10) / 10))
          : DEFAULT_CART_RATING,
      recentReviews:
        Array.isArray(parsed.recentReviews) && parsed.recentReviews.length > 0
          ? parsed.recentReviews
              .filter(
                (r): r is CustomerReview =>
                  Boolean(r) &&
                  typeof r.id === 'string' &&
                  typeof r.text === 'string' &&
                  typeof r.stars === 'number',
              )
              .slice(0, 12)
          : DEFAULT_CUSTOMER_REVIEWS.map((r) => ({ ...r })),
      unlockedThemes,
      equippedTheme,
      endlessHighScore: Math.max(0, Math.round(Number(parsed.endlessHighScore) || 0)),
      endlessBestEarnings: Math.max(0, Math.round(Number(parsed.endlessBestEarnings) || 0)),
      stats,
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements.filter((a): a is string => typeof a === 'string')
        : [],
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    window.localStorage.setItem('kebda_local_updated_at_v1', String(Date.now()));
    if (progress.tutorialCompleted) {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}
