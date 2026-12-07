import {
  OFFLINE_ASSETS,
  OFFLINE_ASSET_BY_ID,
  OFFLINE_CACHE_NAME,
  OfflineAssetEntry,
  OfflineAssetId,
} from '../config/assets';

export interface AssetPreloadProgress {
  loaded: number;
  total: number;
  percent: number;
  currentId: OfflineAssetId | null;
}

function isValidBinaryResponse(res: Response): boolean {
  if (!res.ok) return false;
  const ct = (res.headers?.get?.('content-type') || '').toLowerCase();
  // Reject Vite / SPA HTML fallback pages when local bundled files are absent in dev
  if (ct.includes('text/html')) return false;
  return true;
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response | null> {
  if (typeof fetch !== 'function') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;
  try {
    const res = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      signal: controller?.signal,
    });
    return res;
  } catch {
    return null;
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}

async function readFromCacheApi(key: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const match = await cache.match(key);
    if (match && isValidBinaryResponse(match)) {
      const buf = await match.arrayBuffer();
      if (buf.byteLength > 0) return buf;
    }
  } catch {
    // Cache API unavailable (e.g. opaque file:// origin)
  }
  return null;
}

async function writeToCacheApi(key: string, response: Response): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    await cache.put(key, response.clone());
  } catch {
    // Ignore quota or opaque-origin cache errors
  }
}

function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.onLine === 'boolean') return navigator.onLine;
  return true;
}

function guessMimeType(entry: OfflineAssetEntry): string {
  if (entry.kind === 'model') return 'model/gltf-binary';
  return 'audio/mpeg';
}

/**
 * Unified Offline-First Asset Preloader.
 * Resolution order for every asset:
 * 1) In-memory ArrayBuffer / Blob URL cache (zero latency across all days)
 * 2) Local bundled path (`./assets/...` packaged inside Android APK / Vite dist)
 * 3) Browser Cache API (`kebda-master-offline-v1`)
 * 4) Remote Supabase URL (ONLY when navigator.onLine is true) -> cached into Cache API
 * Never blocks or hangs when offline; gracefully returns null so procedural fallbacks work.
 */
class AssetPreloader {
  private readonly bufferCache = new Map<OfflineAssetId, ArrayBuffer>();
  private readonly blobUrlCache = new Map<OfflineAssetId, string>();
  private readonly inflight = new Map<OfflineAssetId, Promise<ArrayBuffer | null>>();
  private preloadPromise: Promise<void> | null = null;

  public getCachedBuffer(id: OfflineAssetId): ArrayBuffer | null {
    return this.bufferCache.get(id) ?? null;
  }

  public getCachedBlobUrl(id: OfflineAssetId): string | null {
    return this.blobUrlCache.get(id) ?? null;
  }

  public resetCache(): void {
    this.bufferCache.clear();
    this.blobUrlCache.clear();
    this.inflight.clear();
    this.preloadPromise = null;
  }

  public async loadArrayBuffer(id: OfflineAssetId): Promise<ArrayBuffer | null> {
    const cached = this.bufferCache.get(id);
    if (cached) return cached;

    const existing = this.inflight.get(id);
    if (existing) return existing;

    const entry = OFFLINE_ASSET_BY_ID[id];
    if (!entry) return null;

    const task = this.fetchEntryBuffer(entry)
      .then((buf) => {
        if (buf && buf.byteLength > 0) {
          this.bufferCache.set(id, buf);
        }
        return buf;
      })
      .finally(() => {
        this.inflight.delete(id);
      });

    this.inflight.set(id, task);
    return task;
  }

  private async fetchEntryBuffer(entry: OfflineAssetEntry): Promise<ArrayBuffer | null> {
    // 1. Always try local bundled asset FIRST (100% offline APK / local build)
    const localRes = await fetchWithTimeout(entry.local, 4500);
    if (localRes && isValidBinaryResponse(localRes)) {
      try {
        const buf = await localRes.arrayBuffer();
        if (buf.byteLength > 0) return buf;
      } catch {
        // fall through
      }
    }

    // 2. Check Cache API for previously cached local or remote asset
    const cachedLocalBuf = await readFromCacheApi(entry.local);
    if (cachedLocalBuf) return cachedLocalBuf;

    const cachedBuf = await readFromCacheApi(entry.remote);
    if (cachedBuf) return cachedBuf;

    // 3. Offline guardrail: NEVER wait on remote network when offline
    if (!isBrowserOnline()) return null;

    // 4. Online remote fallback + store into Cache API for future offline sessions
    const remoteRes = await fetchWithTimeout(entry.remote, 7000);
    if (remoteRes && isValidBinaryResponse(remoteRes)) {
      await writeToCacheApi(entry.remote, remoteRes);
      try {
        const buf = await remoteRes.arrayBuffer();
        if (buf.byteLength > 0) return buf;
      } catch {
        return null;
      }
    }
    return null;
  }

  /**
   * Resolves an asset to a fast in-memory Blob URL (creating it once from the cached ArrayBuffer).
   * Returns null if completely unavailable offline.
   */
  public async resolveBlobUrl(id: OfflineAssetId): Promise<string | null> {
    const existing = this.blobUrlCache.get(id);
    if (existing) return existing;
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    const buf = await this.loadArrayBuffer(id);
    if (!buf) return null;
    const entry = OFFLINE_ASSET_BY_ID[id];
    const blob = new Blob([buf], { type: guessMimeType(entry) });
    const blobUrl = URL.createObjectURL(blob);
    this.blobUrlCache.set(id, blobUrl);
    return blobUrl;
  }

  /**
   * Returns the best URL for an <audio> element: cached Blob URL if already fetched,
   * otherwise local path or remote fallback (if online).
   */
  public getImmediateMediaUrl(id: OfflineAssetId): string {
    const blobUrl = this.blobUrlCache.get(id);
    if (blobUrl) return blobUrl;
    const entry = OFFLINE_ASSET_BY_ID[id];
    if (!entry) return '';
    // Prefer local bundled asset path FIRST (remote URL is only a last-resort fallback via fetchEntryBuffer)
    return entry.local;
  }

  /**
   * Preloads priority startup assets (3D models, SFX, voice blips) with real 0 -> 100% progress,
   * while warming heavy music tracks in the background so startup stays snappy and never stalls offline.
   */
  public preloadStartupAssets(
    onProgress?: (progress: AssetPreloadProgress) => void,
  ): Promise<void> {
    const priorityAssets = OFFLINE_ASSETS.filter((a) => a.kind !== 'music');
    const musicAssets = OFFLINE_ASSETS.filter((a) => a.kind === 'music');

    if (this.preloadPromise) {
      onProgress?.({
        loaded: priorityAssets.length,
        total: priorityAssets.length,
        percent: 100,
        currentId: null,
      });
      return this.preloadPromise;
    }

    const total = priorityAssets.length;
    let loaded = 0;

    onProgress?.({ loaded: 0, total, percent: 0, currentId: null });

    this.preloadPromise = (async () => {
      // Concurrency-capped worker pool (4 parallel fetches) to prevent mobile stalls
      const queue = [...priorityAssets];
      const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
        while (queue.length > 0) {
          const item = queue.shift();
          if (!item) break;
          try {
            await this.loadArrayBuffer(item.id);
          } catch {
            // Silent fallback
          }
          loaded += 1;
          onProgress?.({
            loaded,
            total,
            percent: Math.min(100, Math.round((loaded / Math.max(1, total)) * 100)),
            currentId: item.id,
          });
        }
      });

      // Never let startup hang longer than 5.5s even on a flaky mobile network
      await Promise.race([
        Promise.all(workers),
        new Promise<void>((resolve) => {
          if (typeof window !== 'undefined') {
            window.setTimeout(resolve, 5500);
          } else {
            resolve();
          }
        }),
      ]);

      onProgress?.({ loaded: total, total, percent: 100, currentId: null });

      // Warm radio music tracks passively in background (resolved to local/Cache API)
      void (async () => {
        for (const track of musicAssets) {
          try {
            await this.resolveBlobUrl(track.id);
          } catch {
            // ignore
          }
        }
      })();
    })();

    return this.preloadPromise;
  }
}

export const assetPreloader = new AssetPreloader();
