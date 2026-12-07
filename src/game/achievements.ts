import { PlayerProgress } from './types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  reward: number;
  target: number;
  icon: string;
  getCurrent: (progress: PlayerProgress) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_customer',
    title: 'أول زبون',
    description: 'قدّم 10 ساندوتشات للزباين',
    reward: 100,
    target: 10,
    icon: '🥙',
    getCurrent: (p) => p.stats.totalSandwichesServed,
  },
  {
    id: 'kebda_king',
    title: 'ملك الكبدة',
    description: 'قدّم 50 ساندوتش كبدة إسكندراني',
    reward: 250,
    target: 50,
    icon: '👑',
    getCurrent: (p) => p.stats.totalKebdaServed,
  },
  {
    id: 'fever_master',
    title: 'شغل نار',
    description: 'فعّل وضع "الشغل نار 🔥" 3 مرات',
    reward: 200,
    target: 3,
    icon: '🔥',
    getCurrent: (p) => p.stats.feverTriggers,
  },
  {
    id: 'light_hand',
    title: 'إيدك خفيفة',
    description: 'صبّ 10 كوبايات عصير قصب مظبوطة',
    reward: 200,
    target: 10,
    icon: '🧃',
    getCurrent: (p) => p.stats.perfectSugarcanePours,
  },
  {
    id: 'tiktok_trend',
    title: 'تريند تيك توك',
    description: 'ارضي 3 فود بلوجرز في الشارع',
    reward: 300,
    target: 3,
    icon: '📸',
    getCurrent: (p) => p.stats.bloggersSatisfied,
  },
  {
    id: 'zero_burns',
    title: 'من غير ولا حرقة',
    description: 'خلّص يوم كامل من غير ما تحرق ولا صاج',
    reward: 150,
    target: 1,
    icon: '✨',
    getCurrent: (p) => p.stats.zeroBurnDaysCompleted,
  },
  {
    id: 'night_owl',
    title: 'سهران في الشارع',
    description: 'كمّل شيفت ليلي كامل بنجاح',
    reward: 300,
    target: 1,
    icon: '🌙',
    getCurrent: (p) => p.stats.nightShiftsCompleted,
  },
  {
    id: 'businessman',
    title: 'رجل أعمال',
    description: 'اشتري ترقية المطعم الكبير والعصري',
    reward: 1000,
    target: 1,
    icon: '🏢',
    getCurrent: (p) => (p.venueTier >= 3 ? 1 : 0),
  },
];

export function isAchievementCompleted(def: AchievementDef, progress: PlayerProgress): boolean {
  return def.getCurrent(progress) >= def.target;
}

export function getUnclaimedAchievements(progress: PlayerProgress): AchievementDef[] {
  return ACHIEVEMENTS.filter(
    (a) => isAchievementCompleted(a, progress) && !progress.claimedAchievements.includes(a.id),
  );
}

export function findNewlyCompletedAchievements(
  before: PlayerProgress,
  after: PlayerProgress,
): AchievementDef[] {
  return ACHIEVEMENTS.filter(
    (a) =>
      !isAchievementCompleted(a, before) &&
      isAchievementCompleted(a, after) &&
      !after.claimedAchievements.includes(a.id),
  );
}

export function claimAchievementReward(
  progress: PlayerProgress,
  achievementId: string,
): { ok: boolean; progress: PlayerProgress; reward: number } {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def) return { ok: false, progress, reward: 0 };
  if (!isAchievementCompleted(def, progress)) return { ok: false, progress, reward: 0 };
  if (progress.claimedAchievements.includes(achievementId)) {
    return { ok: false, progress, reward: 0 };
  }
  return {
    ok: true,
    reward: def.reward,
    progress: {
      ...progress,
      totalMoney: progress.totalMoney + def.reward,
      claimedAchievements: [...progress.claimedAchievements, achievementId],
    },
  };
}

export interface StreetRankInfo {
  title: string;
  badge: string;
  accentHex: string;
}

export function getEgyptianStreetRank(sandwichesServed: number): StreetRankInfo {
  if (sandwichesServed >= 50) {
    return { title: 'أسطورة الكبدة 👑', badge: '👑', accentHex: '#fde047' };
  }
  if (sandwichesServed >= 25) {
    return { title: 'معلم الشارع', badge: '🔥', accentHex: '#fb923c' };
  }
  if (sandwichesServed >= 10) {
    return { title: 'صنايعي شاطر', badge: '⭐', accentHex: '#38bdf8' };
  }
  return { title: 'صبي كبدة', badge: '🥙', accentHex: '#a3e635' };
}
