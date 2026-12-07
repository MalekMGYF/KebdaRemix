export const STORY_MODE_UNLOCK_DAY = 50;
export const STORY_UNLOCKED_STORAGE_KEY = 'kebda_story_unlocked_v1';
export const STORY_UNLOCK_CELEBRATION_TEXT = 'مبروك! وصلت اليوم 50 وفتحت ستوري مود 🎉';

export interface StoryUnlockCheckInput {
  classicDay: number;
  hasLocalStorySave: boolean;
  hasCloudStorySave: boolean;
  permanentlyUnlocked: boolean;
}

export function readStoryPermanentlyUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORY_UNLOCKED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markStoryPermanentlyUnlocked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORY_UNLOCKED_STORAGE_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
}

export function isStoryModeUnlocked(input: StoryUnlockCheckInput): boolean {
  return (
    input.permanentlyUnlocked ||
    input.classicDay >= STORY_MODE_UNLOCK_DAY ||
    input.hasLocalStorySave ||
    input.hasCloudStorySave
  );
}

export function didJustUnlockStoryMode(prevClassicDay: number, nextClassicDay: number): boolean {
  return prevClassicDay < STORY_MODE_UNLOCK_DAY && nextClassicDay >= STORY_MODE_UNLOCK_DAY;
}

export function getStoryModeLockedBadgeText(classicDay: number): string {
  const clampedDay = Math.max(1, Math.min(STORY_MODE_UNLOCK_DAY, Math.floor(classicDay || 1)));
  return `مقفول — أوصل لليوم 50 (${clampedDay}/50) 🔒`;
}
