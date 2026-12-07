import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILTIN_LATEST_UPDATE,
  GITHUB_REPO,
  LAST_SEEN_UPDATE_ID_KEY,
} from '../config/updates';
import { DEFAULT_COMMUNITY_TOGGLES } from '../game/community';
import { createDefaultProgress } from '../game/storage';
import { createNewStorySave } from '../story/storySave';
import {
  didJustUnlockStoryMode,
  getStoryModeLockedBadgeText,
  isStoryModeUnlocked,
  STORY_UNLOCK_CELEBRATION_TEXT,
} from '../story/storyUnlock';
import {
  compareCloudAndLocalSaves,
  sanitizeClassicProgressForCloud,
  sanitizeCommunityTogglesForCloud,
  sanitizeStorySaveForCloud,
} from './cloudSave';
import {
  executeGoogleSignInFlow,
  formatFirebaseAuthError,
  parseNativeGoogleAuthError,
} from './googleAuthBridge';
import {
  fetchGitHubUpdates,
  formatArabicRelativeTime,
  hasUnreadUpdate,
  isConfiguredGitHubRepo,
  mapGitHubCommitToUpdateItem,
  mapGitHubReleaseToUpdateItem,
  markUpdateAsSeen,
  mergeAndSortUpdateItems,
  parsePatchNoteLines,
} from './updatesFeed';

test('cloud sanitization clamps arrays, strings, and numeric bounds to match Firestore rules', () => {
  const dirtyClassic = createDefaultProgress();
  dirtyClassic.cartName = 'اسم طويل جداً جداً جداً يتخطى الحد الأقصى المسموح به في القواعد';
  dirtyClassic.totalMoney = -250;
  dirtyClassic.highestUnlockedDay = 999;
  dirtyClassic.claimedAchievements = Array.from({ length: 65 }, (_, i) => `ach_${i}`);

  const cleanClassic = sanitizeClassicProgressForCloud(dirtyClassic);
  assert.ok(cleanClassic.cartName.length <= 26);
  assert.equal(cleanClassic.totalMoney, 0);
  assert.equal(cleanClassic.highestUnlockedDay, 100);
  assert.ok(cleanClassic.claimedAchievements.length <= 40);

  const dirtyStory = createNewStorySave('اسم طويل جداً للاعب في ستوري مود');
  dirtyStory.cash = -100;
  dirtyStory.walletTransactions = Array.from({ length: 70 }, (_, i) => ({
    id: `tx_${i}`,
    label: 'بيع',
    amount: 20,
    timeLabel: '10:00 ص',
    day: 1,
  }));

  const cleanStory = sanitizeStorySaveForCloud(dirtyStory);
  assert.ok(cleanStory !== null);
  assert.ok(cleanStory.playerName.length <= 20);
  assert.equal(cleanStory.cash, 0);
  assert.ok(cleanStory.walletTransactions.length <= 40);

  const toggles = sanitizeCommunityTogglesForCloud(DEFAULT_COMMUNITY_TOGGLES);
  assert.deepEqual(Object.keys(toggles).sort(), Object.keys(DEFAULT_COMMUNITY_TOGGLES).sort());
});

test('compareCloudAndLocalSaves detects cloud_newer, local_newer, and in_sync accurately', () => {
  const localClassic = createDefaultProgress();
  const cloudClassic = createDefaultProgress();
  cloudClassic.highestUnlockedDay = 6;
  cloudClassic.totalMoney = 4200;

  assert.equal(
    compareCloudAndLocalSaves(
      { classic: localClassic, story: null, updatedAtMs: 1000 },
      {
        classic: cloudClassic,
        story: createNewStorySave('مالك'),
        communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
        clientUpdatedAt: 9000,
      },
    ),
    'cloud_newer',
  );

  assert.equal(
    compareCloudAndLocalSaves(
      { classic: cloudClassic, story: null, updatedAtMs: 15000 },
      {
        classic: localClassic,
        story: null,
        communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
        clientUpdatedAt: 2000,
      },
    ),
    'local_newer',
  );

  assert.equal(
    compareCloudAndLocalSaves(
      { classic: cloudClassic, story: null, updatedAtMs: 9000 },
      {
        classic: cloudClassic,
        story: null,
        communityToggles: { ...DEFAULT_COMMUNITY_TOGGLES },
        clientUpdatedAt: 9000,
      },
    ),
    'in_sync',
  );
});

test('updates feed parses GitHub releases, commits, and APK assets and tracks unread badge', () => {
  assert.equal(typeof GITHUB_REPO, 'string');
  assert.equal(isConfiguredGitHubRepo('owner/repo'), false);
  assert.equal(isConfiguredGitHubRepo('malekqotb/kebda-master'), true);

  const notes = parsePatchNoteLines('# Release\n- Added Cloud Save\n* Added Bell UI\n---');
  assert.deepEqual(notes, ['Release', 'Added Cloud Save', 'Added Bell UI']);

  const relItem = mapGitHubReleaseToUpdateItem({
    id: 42,
    tag_name: 'v2.1.0',
    name: 'تحديث الحفظ السحابي',
    body: '- مزامنة فورية مع Google\n- إصلاحات أداء',
    published_at: '2026-12-07T01:00:00Z',
    html_url: 'https://github.com/test/repo/releases/tag/v2.1.0',
    assets: [
      {
        name: 'kebda-master-v2.1.0.apk',
        browser_download_url: 'https://github.com/test/repo/releases/download/v2.1.0/kebda.apk',
      },
    ],
  });
  assert.equal(relItem.versionTag, 'v2.1.0');
  assert.equal(
    relItem.actionUrl,
    'https://github.com/test/repo/releases/download/v2.1.0/kebda.apk',
  );

  const commitItem = mapGitHubCommitToUpdateItem({
    sha: 'abcdef123456',
    html_url: 'https://github.com/test/repo/commit/abcdef1',
    commit: {
      message: 'feat: polish market lighting\nimproved shadows',
      author: { date: '2026-12-06T12:00:00Z' },
    },
  });
  assert.equal(commitItem.versionTag, 'abcdef1');
  assert.equal(commitItem.title, 'feat: polish market lighting');

  const merged = mergeAndSortUpdateItems([commitItem, relItem, BUILTIN_LATEST_UPDATE]);
  assert.equal(merged[0].id, relItem.id);

  // Mock localStorage to verify unread badge clearing
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  };
  try {
    assert.equal(hasUnreadUpdate(merged), true);
    markUpdateAsSeen(merged[0].id);
    assert.equal(store.get(LAST_SEEN_UPDATE_ID_KEY), merged[0].id);
    assert.equal(hasUnreadUpdate(merged), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('fetchGitHubUpdates polls both releases and commits with cache no-store and formats Arabic relative times', async () => {
  const calledUrls: Array<{ url: string; cache?: RequestCache }> = [];
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calledUrls.push({ url, cache: init?.cache });
    if (url.includes('/releases')) {
      return new Response(
        JSON.stringify([
          {
            id: 90,
            tag_name: 'v2.2.0',
            name: 'تحديث اليوم 50',
            body: '- فتح ستوري مود عند اليوم 50',
            published_at: '2026-12-07T02:00:00Z',
            html_url: 'https://github.com/malekqotb/kebda-master/releases/tag/v2.2.0',
          },
        ]),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify([
        {
          sha: '998877665544332211',
          html_url: 'https://github.com/malekqotb/kebda-master/commit/9988776',
          commit: {
            message: 'fix: push instant notification support',
            author: { date: '2026-12-07T02:45:00Z' },
          },
        },
      ]),
      { status: 200 },
    );
  }) as typeof fetch;

  const items = await fetchGitHubUpdates('malekqotb/kebda-master', mockFetch);
  assert.equal(calledUrls.length, 2);
  assert.ok(calledUrls.some((c) => c.url.endsWith('/releases?per_page=5') && c.cache === 'no-store'));
  assert.ok(calledUrls.some((c) => c.url.endsWith('/commits?per_page=8') && c.cache === 'no-store'));

  const sorted = mergeAndSortUpdateItems(items);
  assert.equal(sorted.length, 2);
  assert.equal(sorted[0].source, 'github_commit');
  assert.equal(sorted[0].versionTag, '9988776');
  assert.equal(sorted[1].source, 'github_release');

  const now = Date.parse('2026-12-07T14:00:00Z');
  assert.equal(formatArabicRelativeTime(now - 20_000, now), 'الآن');
  assert.equal(formatArabicRelativeTime(now - 5 * 60_000, now), 'منذ 5 دقائق');
  assert.equal(formatArabicRelativeTime(now - 2 * 3_600_000, now), 'منذ ساعتين');
  assert.equal(formatArabicRelativeTime(now - 8 * 3_600_000, now), 'اليوم');
});

test('Story Mode Day 50 progression gate locks <50, preserves existing Story saves, and triggers unlock celebration at Day 50', () => {
  assert.equal(
    isStoryModeUnlocked({
      classicDay: 12,
      hasLocalStorySave: false,
      hasCloudStorySave: false,
      permanentlyUnlocked: false,
    }),
    false,
  );
  assert.equal(getStoryModeLockedBadgeText(12), 'مقفول — أوصل لليوم 50 (12/50) 🔒');

  assert.equal(
    isStoryModeUnlocked({
      classicDay: 50,
      hasLocalStorySave: false,
      hasCloudStorySave: false,
      permanentlyUnlocked: false,
    }),
    true,
  );

  // Existing localStorage or Firestore Story save keeps Story Mode unlocked
  assert.equal(
    isStoryModeUnlocked({
      classicDay: 1,
      hasLocalStorySave: true,
      hasCloudStorySave: false,
      permanentlyUnlocked: false,
    }),
    true,
  );
  assert.equal(
    isStoryModeUnlocked({
      classicDay: 1,
      hasLocalStorySave: false,
      hasCloudStorySave: true,
      permanentlyUnlocked: false,
    }),
    true,
  );

  assert.equal(didJustUnlockStoryMode(49, 50), true);
  assert.equal(didJustUnlockStoryMode(50, 51), false);
  assert.equal(STORY_UNLOCK_CELEBRATION_TEXT, 'مبروك! وصلت اليوم 50 وفتحت ستوري مود 🎉');
});

test('NativeGoogleAuth APK sign-in bridge exchanges idToken via credential and parses Play Services / Firebase errors', async () => {
  let exchangedToken: string | null = null;
  let popupCalled = false;
  let successCalled = false;

  const nativeOk = await executeGoogleSignInFlow({
    isOnline: true,
    isNative: true,
    webClientId: 'web-client-123.apps.googleusercontent.com',
    nativePlugin: {
      signIn: async ({ webClientId }) => {
        assert.equal(webClientId, 'web-client-123.apps.googleusercontent.com');
        return { idToken: 'google-id-token-abc' };
      },
    },
    signInWithNativeIdToken: async (idToken) => {
      exchangedToken = idToken;
      return { uid: 'u_native' };
    },
    signInWithPopup: async () => {
      popupCalled = true;
      return { uid: 'u_popup' };
    },
    signInWithRedirect: async () => {},
    onSuccess: () => {
      successCalled = true;
    },
  });

  assert.equal(exchangedToken, 'google-id-token-abc');
  assert.equal(popupCalled, false, 'APK runtime must use NativeGoogleAuth instead of WebView popup');
  assert.equal(successCalled, true);
  assert.deepEqual(nativeOk.user, { uid: 'u_native' });

  // STATUS:10 DEVELOPER_ERROR extracts SHA-1 and package name clearly
  const shaRes = await executeGoogleSignInFlow({
    isOnline: true,
    isNative: true,
    webClientId: 'web-client-123',
    nativePlugin: {
      signIn: async () => {
        const err = new Error('STATUS:10|SHA1:AA:BB:CC:11:22|PKG:com.kebdamaster.game') as Error & {
          code: string;
        };
        err.code = '10';
        throw err;
      },
    },
    signInWithNativeIdToken: async () => ({ uid: 'never' }),
    signInWithPopup: async () => ({ uid: 'never' }),
    signInWithRedirect: async () => {},
  });
  assert.equal(shaRes.user, null);
  assert.ok(shaRes.errorMessage?.includes('AA:BB:CC:11:22'));
  assert.ok(shaRes.errorMessage?.includes('com.kebdamaster.game'));

  // Cancel & Network codes produce clean Arabic messages
  assert.equal(
    parseNativeGoogleAuthError(Object.assign(new Error('STATUS:12501'), { code: '12501' })).message,
    'تم إلغاء تسجيل الدخول.',
  );
  assert.equal(
    parseNativeGoogleAuthError(Object.assign(new Error('STATUS:7'), { code: '7' })).message,
    'تعذر الاتصال بالإنترنت، يمكنك المتابعة كضيف أوفلاين.',
  );

  // Firebase web domain error surfaces code cleanly
  assert.ok(
    formatFirebaseAuthError(Object.assign(new Error('blocked'), { code: 'auth/unauthorized-domain' })).includes(
      'auth/unauthorized-domain',
    ),
  );
});

