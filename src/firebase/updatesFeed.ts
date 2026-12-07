import { collection, getDocs, limit, query, Timestamp, where } from 'firebase/firestore';
import {
  BUILTIN_LATEST_UPDATE,
  GITHUB_REPO,
  LAST_SEEN_UPDATE_ID_KEY,
  UPDATES_CACHE_STORAGE_KEY,
  type UpdateFeedItem,
} from '../config/updates';
import { db, isOfflineLikeError } from './firebaseClient';

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseApi {
  id?: number | string;
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  created_at?: string;
  draft?: boolean;
  assets?: GitHubReleaseAsset[];
}

interface GitHubCommitApi {
  sha?: string;
  html_url?: string;
  commit?: {
    message?: string;
    author?: {
      date?: string;
    };
  };
}

export function isConfiguredGitHubRepo(repo: string): boolean {
  const clean = repo.trim();
  if (!clean || clean === 'owner/repo') return false;
  return /^[a-zA-Z0-9_.\-]+\/[a-zA-Z0-9_.\-]+$/.test(clean);
}

export function parsePatchNoteLines(rawBody: string | null | undefined): string[] {
  if (!rawBody || typeof rawBody !== 'string') return [];
  return rawBody
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]+\s*/, '').replace(/^#+\s*/, ''))
    .filter((line) => line.length > 0 && !line.startsWith('---'))
    .slice(0, 12);
}

export function pickReleaseDownloadUrl(release: GitHubReleaseApi): string | undefined {
  if (Array.isArray(release.assets)) {
    const apk = release.assets.find(
      (a) =>
        typeof a.browser_download_url === 'string' &&
        a.browser_download_url.startsWith('https://') &&
        (a.name?.toLowerCase().endsWith('.apk') || a.name?.toLowerCase().endsWith('.zip')),
    );
    if (apk?.browser_download_url) return apk.browser_download_url;
  }
  if (typeof release.html_url === 'string' && release.html_url.startsWith('https://')) {
    return release.html_url;
  }
  return undefined;
}

export function mapGitHubReleaseToUpdateItem(rel: GitHubReleaseApi): UpdateFeedItem {
  const iso = rel.published_at || rel.created_at || new Date().toISOString();
  const ms = Date.parse(iso);
  const tag = (rel.tag_name || '').trim() || 'إصدار جديد';
  const title = (rel.name || '').trim() || `تحديث ${tag}`;
  const notes = parsePatchNoteLines(rel.body);
  const url = pickReleaseDownloadUrl(rel);

  return {
    id: `gh-rel-${rel.id ?? tag}`,
    source: 'github_release',
    versionTag: tag,
    title,
    publishedAtIso: iso,
    publishedAtMs: Number.isFinite(ms) ? ms : Date.now(),
    notes: notes.length > 0 ? notes : ['تحسينات عامة وإصلاحات للأداء.'],
    actionUrl: url,
    actionLabel: url?.toLowerCase().endsWith('.apk') ? 'تحميل APK / التحديث ↗' : 'فتح صفحة التحديث / التحميل ↗',
  };
}

export function mapGitHubCommitToUpdateItem(commit: GitHubCommitApi): UpdateFeedItem {
  const fullSha = (commit.sha || '').trim();
  const shortSha = fullSha.slice(0, 7) || 'commit';
  const iso = commit.commit?.author?.date || new Date().toISOString();
  const ms = Date.parse(iso);
  const lines = parsePatchNoteLines(commit.commit?.message);
  const title = lines[0] || `تحديث ${shortSha}`;
  const notes = lines.length > 1 ? lines.slice(1) : [title];
  const url =
    typeof commit.html_url === 'string' && commit.html_url.startsWith('https://')
      ? commit.html_url
      : undefined;

  return {
    id: `gh-commit-${fullSha || shortSha}`,
    source: 'github_commit',
    versionTag: shortSha,
    title,
    publishedAtIso: iso,
    publishedAtMs: Number.isFinite(ms) ? ms : Date.now(),
    notes,
    actionUrl: url,
    actionLabel: 'عرض التحديث على GitHub ↗',
  };
}

export function formatArabicRelativeTime(
  isoOrMs: string | number,
  nowMs = Date.now(),
): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return '';

  const diffMs = Math.max(0, nowMs - ms);
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);

  if (diffMin < 1) return 'الآن';
  if (diffMin === 1) return 'منذ دقيقة';
  if (diffMin === 2) return 'منذ دقيقتين';
  if (diffMin <= 10) return `منذ ${diffMin} دقائق`;
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;

  if (diffHours === 1) return 'منذ ساعة';
  if (diffHours === 2) return 'منذ ساعتين';
  if (diffHours <= 5) return `منذ ${diffHours} ساعات`;

  const targetDate = new Date(ms);
  const nowDate = new Date(nowMs);
  if (targetDate.toDateString() === nowDate.toDateString()) {
    return 'اليوم';
  }
  const yesterday = new Date(nowMs - 86_400_000);
  if (targetDate.toDateString() === yesterday.toDateString()) {
    return 'أمس';
  }

  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays >= 2 && diffDays <= 10) {
    return `منذ ${diffDays} أيام`;
  }

  try {
    return targetDate.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return targetDate.toISOString().slice(0, 10);
  }
}

export function loadCachedUpdatesFeed(): UpdateFeedItem[] {
  if (typeof window === 'undefined') return [BUILTIN_LATEST_UPDATE];
  try {
    const raw = window.localStorage.getItem(UPDATES_CACHE_STORAGE_KEY);
    if (!raw) return [BUILTIN_LATEST_UPDATE];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return [BUILTIN_LATEST_UPDATE];
    const clean = parsed.filter(
      (item): item is UpdateFeedItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as UpdateFeedItem).id === 'string' &&
        typeof (item as UpdateFeedItem).title === 'string',
    );
    return clean.length > 0 ? clean : [BUILTIN_LATEST_UPDATE];
  } catch {
    return [BUILTIN_LATEST_UPDATE];
  }
}

export function saveCachedUpdatesFeed(items: UpdateFeedItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UPDATES_CACHE_STORAGE_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}

export function readLastSeenUpdateId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SEEN_UPDATE_ID_KEY);
  } catch {
    return null;
  }
}

export function markUpdateAsSeen(latestId: string): void {
  if (typeof window === 'undefined' || !latestId) return;
  try {
    window.localStorage.setItem(LAST_SEEN_UPDATE_ID_KEY, latestId);
  } catch {
    // ignore
  }
}

export function hasUnreadUpdate(items: UpdateFeedItem[]): boolean {
  if (items.length === 0) return false;
  const lastSeen = readLastSeenUpdateId();
  return lastSeen !== items[0].id;
}

export async function fetchGitHubUpdates(
  repo: string,
  fetchImpl: typeof fetch = fetch,
): Promise<UpdateFeedItem[]> {
  if (!isConfiguredGitHubRepo(repo)) return [];
  const baseUrl = `https://api.github.com/repos/${repo.trim()}`;
  const reqInit: RequestInit = {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  };

  const [relResult, commitResult] = await Promise.allSettled([
    fetchImpl(`${baseUrl}/releases?per_page=5`, reqInit),
    fetchImpl(`${baseUrl}/commits?per_page=8`, reqInit),
  ]);

  const items: UpdateFeedItem[] = [];

  if (relResult.status === 'fulfilled' && relResult.value.ok) {
    try {
      const json = (await relResult.value.json()) as GitHubReleaseApi[];
      if (Array.isArray(json)) {
        const published = json.filter((r) => !r.draft);
        items.push(...published.map(mapGitHubReleaseToUpdateItem));
      }
    } catch {
      // ignore malformed release response
    }
  }

  if (commitResult.status === 'fulfilled' && commitResult.value.ok) {
    try {
      const json = (await commitResult.value.json()) as GitHubCommitApi[];
      if (Array.isArray(json)) {
        items.push(...json.map(mapGitHubCommitToUpdateItem));
      }
    } catch {
      // ignore malformed commit response
    }
  }

  return items;
}

async function fetchFirestoreAnnouncements(): Promise<UpdateFeedItem[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('active', '==', true),
      limit(15),
    );
    const snap = await getDocs(q);
    const list: UpdateFeedItem[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const rawPub = data.publishedAt;
      let ms = Date.now();
      let iso = new Date().toISOString();
      if (rawPub instanceof Timestamp) {
        ms = rawPub.toMillis();
        iso = rawPub.toDate().toISOString();
      } else if (typeof rawPub === 'string') {
        const parsed = Date.parse(rawPub);
        if (Number.isFinite(parsed)) {
          ms = parsed;
          iso = rawPub;
        }
      }
      const url =
        typeof data.url === 'string' && data.url.startsWith('https://') ? data.url : undefined;
      const notes = parsePatchNoteLines(typeof data.body === 'string' ? data.body : '');
      list.push({
        id: `fs-ann-${docSnap.id}`,
        source: 'firestore_announcement',
        versionTag: (typeof data.version === 'string' && data.version.trim()) || 'إعلان',
        title: typeof data.title === 'string' ? data.title : 'إعلان من المطور',
        publishedAtIso: iso,
        publishedAtMs: ms,
        notes: notes.length > 0 ? notes : [typeof data.body === 'string' ? data.body : ''],
        actionUrl: url,
        actionLabel: 'فتح صفحة التحديث / التحميل ↗',
      });
    });
    return list;
  } catch (error) {
    if (isOfflineLikeError(error)) return [];
    return [];
  }
}

export function mergeAndSortUpdateItems(items: UpdateFeedItem[]): UpdateFeedItem[] {
  const byId = new Map<string, UpdateFeedItem>();
  for (const item of items) {
    if (!item || !item.id) continue;
    byId.set(item.id, item);
  }
  const merged = Array.from(byId.values());
  merged.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
  return merged.slice(0, 20);
}

export async function refreshUpdatesFeed(): Promise<{
  items: UpdateFeedItem[];
  fromNetwork: boolean;
}> {
  const cached = loadCachedUpdatesFeed();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { items: cached, fromNetwork: false };
  }

  const [ghItems, fsItems] = await Promise.all([
    fetchGitHubUpdates(GITHUB_REPO),
    fetchFirestoreAnnouncements(),
  ]);

  const live = [...fsItems, ...ghItems];
  if (live.length === 0) {
    return { items: cached, fromNetwork: false };
  }

  const merged = mergeAndSortUpdateItems([...live, BUILTIN_LATEST_UPDATE]);
  saveCachedUpdatesFeed(merged);
  return { items: merged, fromNetwork: true };
}
