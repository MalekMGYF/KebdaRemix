import { useCallback, useEffect, useState } from 'react';
import { OFFLINE_ASSETS, OFFLINE_CACHE_NAME } from '../config/assets';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface OfflinePrecacheManifest {
  version?: string;
  coreUrls?: string[];
  musicUrls?: string[];
}

export interface OfflineBundleStatus {
  checking: boolean;
  downloading: boolean;
  cachedCount: number;
  totalCount: number;
  percent: number;
  allCached: boolean;
  cairoFontLoaded: boolean;
  errorMessage: string | null;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

async function resolveTargetOfflineUrls(): Promise<string[]> {
  const urlSet = new Set<string>([
    './',
    './index.html',
    './manifest.webmanifest',
    './pwa-192x192.png',
    './pwa-512x512.png',
    './pwa-maskable-512x512.png',
    './apple-touch-icon.png',
  ]);

  for (const asset of OFFLINE_ASSETS) {
    urlSet.add(asset.local);
  }

  try {
    const res = await fetch('./offline-precache.json', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as OfflinePrecacheManifest;
      json.coreUrls?.forEach((u) => urlSet.add(u));
      json.musicUrls?.forEach((u) => urlSet.add(u));
    }
  } catch {
    // Fallback gracefully to static local asset list
  }

  // Also capture loaded Cairo font files and bundle scripts/styles when running
  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    for (const entry of resources) {
      try {
        const parsed = new URL(entry.name);
        if (
          parsed.origin === window.location.origin &&
          /\.(woff2?|css|js|glb|mp3|png|svg|webmanifest)(\?|$)/i.test(parsed.pathname)
        ) {
          urlSet.add(parsed.pathname + parsed.search);
        }
      } catch {
        // ignore invalid URLs
      }
    }
  }

  return Array.from(urlSet);
}

export function useOfflineBundleStatus() {
  const [status, setStatus] = useState<OfflineBundleStatus>({
    checking: true,
    downloading: false,
    cachedCount: 0,
    totalCount: OFFLINE_ASSETS.length + 7,
    percent: 0,
    allCached: false,
    cairoFontLoaded: false,
    errorMessage: null,
  });

  const refreshStatus = useCallback(async () => {
    const fontLoaded =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.check('700 16px Cairo', 'ملك الكبدة') ||
          document.fonts.check('400 16px Cairo', 'ملك الكبدة')
        : true;

    if (typeof caches === 'undefined') {
      setStatus((prev) => ({
        ...prev,
        checking: false,
        cairoFontLoaded: fontLoaded,
      }));
      return;
    }

    try {
      const urls = await resolveTargetOfflineUrls();
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      let hitCount = 0;
      for (const u of urls) {
        const match =
          (await cache.match(u)) || (await cache.match(u, { ignoreSearch: true }));
        if (match) hitCount += 1;
      }
      const total = Math.max(1, urls.length);
      setStatus({
        checking: false,
        downloading: false,
        cachedCount: hitCount,
        totalCount: total,
        percent: Math.round((hitCount / total) * 100),
        allCached: hitCount >= total,
        cairoFontLoaded: fontLoaded,
        errorMessage: null,
      });
    } catch {
      setStatus((prev) => ({
        ...prev,
        checking: false,
        cairoFontLoaded: fontLoaded,
      }));
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const downloadFullOfflinePackage = useCallback(async () => {
    if (typeof caches === 'undefined') return;
    setStatus((prev) => ({ ...prev, downloading: true, errorMessage: null }));

    try {
      // Ensure Cairo fonts are explicitly loaded into FontFaceSet
      if (typeof document !== 'undefined' && 'fonts' in document) {
        await Promise.allSettled([
          document.fonts.load('400 16px Cairo', 'ملك الكبدة'),
          document.fonts.load('500 16px Cairo', 'ملك الكبدة'),
          document.fonts.load('700 16px Cairo', 'ملك الكبدة'),
          document.fonts.load('900 24px Cairo', 'ملك الكبدة'),
        ]);
      }

      const urls = await resolveTargetOfflineUrls();
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const total = Math.max(1, urls.length);
      let completed = 0;
      let stored = 0;

      for (const url of urls) {
        try {
          const existing =
            (await cache.match(url)) || (await cache.match(url, { ignoreSearch: true }));
          if (existing) {
            stored += 1;
          } else {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) {
              const ct = (res.headers.get('content-type') || '').toLowerCase();
              const expectsHtml = url === './' || url.endsWith('.html');
              if (expectsHtml || !ct.includes('text/html')) {
                await cache.put(url, res.clone());
                stored += 1;
              }
            }
          }
        } catch {
          // Continue caching remaining items even if one remote/optional item fails
        }
        completed += 1;
        setStatus((prev) => ({
          ...prev,
          downloading: true,
          cachedCount: stored,
          totalCount: total,
          percent: Math.round((completed / total) * 100),
          cairoFontLoaded: true,
        }));
      }

      const fontLoaded =
        typeof document !== 'undefined' && 'fonts' in document
          ? document.fonts.check('700 16px Cairo', 'ملك الكبدة') ||
            document.fonts.check('400 16px Cairo', 'ملك الكبدة')
          : true;

      setStatus({
        checking: false,
        downloading: false,
        cachedCount: stored,
        totalCount: total,
        percent: Math.round((stored / total) * 100),
        allCached: stored >= total,
        cairoFontLoaded: fontLoaded,
        errorMessage:
          stored === 0
            ? 'تعذّر حفظ الملفات أوفلاين — تأكد من الاتصال بالإنترنت أول مرة.'
            : null,
      });
    } catch {
      setStatus((prev) => ({
        ...prev,
        downloading: false,
        errorMessage: 'حدث خطأ أثناء تنزيل ملفات الأوفلاين.',
      }));
    }
  }, []);

  return {
    ...status,
    refreshStatus,
    downloadFullOfflinePackage,
  };
}
