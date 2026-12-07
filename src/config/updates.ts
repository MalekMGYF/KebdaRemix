/**
 * GitHub repository slug (`"owner/repo"`) used by the Updates & Patch Notes Notification Bell (🔔).
 * Replace `"owner/repo"` with your exact GitHub username and repository name (for example: `"malek/kebda-master"`).
 */
export const GITHUB_REPO = 'owner/repo';

export const UPDATES_CACHE_STORAGE_KEY = 'kebda_updates_cache_v1';
export const LAST_SEEN_UPDATE_ID_KEY = 'lastSeenUpdateId';

export interface UpdateFeedItem {
  id: string;
  source: 'github_release' | 'github_commit' | 'firestore_announcement' | 'builtin';
  versionTag: string;
  title: string;
  publishedAtIso: string;
  publishedAtMs: number;
  notes: string[];
  actionUrl?: string;
  actionLabel?: string;
}

export const BUILTIN_LATEST_UPDATE: UpdateFeedItem = {
  id: 'builtin-v2.0-cloud',
  source: 'builtin',
  versionTag: 'v2.0',
  title: 'الحفظ السحابي بـ Google ومركز التحديثات 🔔',
  publishedAtIso: '2026-12-07T00:00:00.000Z',
  publishedAtMs: Date.parse('2026-12-07T00:00:00.000Z'),
  notes: [
    'تسجيل الدخول بحساب Google لحفظ تقدمك في Classic Mode وستوري مود على السحابة تلقائياً.',
    'الوضع الأوفلاين واللعب كضيف شغالين بالكامل من غير إنترنت مع حفظ فوري على جهازك.',
    'جرس التحديثات والأخبار لمتابعة آخر الإصدارات والإعلانات مباشرة.',
  ],
};
