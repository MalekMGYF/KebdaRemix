export type AppOrientationMode = 'landscape' | 'portrait';

interface CapacitorScreenOrientationPlugin {
  lock?: (opts: { orientation: string }) => Promise<void>;
  unlock?: () => Promise<void>;
}

interface CapacitorGlobal {
  Plugins?: {
    ScreenOrientation?: CapacitorScreenOrientationPlugin;
  };
}

interface WebScreenOrientation {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
}

function getCapacitorScreenOrientation(): CapacitorScreenOrientationPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const plugin = cap?.Plugins?.ScreenOrientation;
  return plugin && (typeof plugin.lock === 'function' || typeof plugin.unlock === 'function')
    ? plugin
    : null;
}

function getWebScreenOrientation(): WebScreenOrientation | null {
  if (typeof window === 'undefined' || typeof window.screen === 'undefined') return null;
  const orient = window.screen.orientation as unknown as WebScreenOrientation | undefined;
  return orient ?? null;
}

/**
 * Best-effort fullscreen request (typically succeeds when called inside a direct tap/click gesture).
 */
export async function requestFullscreenSafe(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    if (document.fullscreenElement) return true;
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen();
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Fullscreen may be disallowed in iframes or outside user gesture
  }
  return false;
}

/**
 * Locks screen orientation using native Capacitor ScreenOrientation plugin first,
 * falling back cleanly to the Web Screen Orientation API (with optional fullscreen assist).
 */
export async function lockScreenOrientation(
  mode: AppOrientationMode,
  options?: { requestFullscreen?: boolean },
): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  // 1. Native Capacitor APK plugin (works reliably on Android phones & tablets!)
  const capPlugin = getCapacitorScreenOrientation();
  if (capPlugin?.lock) {
    try {
      await capPlugin.lock({ orientation: mode });
      return true;
    } catch {
      // Fall through to Web API
    }
  }

  // 2. Web browsers often require fullscreen before screen.orientation.lock() succeeds
  if (options?.requestFullscreen) {
    await requestFullscreenSafe();
  }

  // 3. Standard Web Screen Orientation API
  const webOrient = getWebScreenOrientation();
  if (webOrient && typeof webOrient.lock === 'function') {
    try {
      const target = mode === 'landscape' ? 'landscape' : 'portrait';
      await webOrient.lock(target);
      return true;
    } catch {
      // Silently ignored on desktop/iframe or when OS auto-rotate blocks web lock
    }
  }

  return false;
}

/**
 * Unlocks screen orientation cleanly on both Capacitor APK and Web browsers.
 */
export async function unlockScreenOrientation(): Promise<void> {
  if (typeof window === 'undefined') return;

  const capPlugin = getCapacitorScreenOrientation();
  if (capPlugin?.unlock) {
    try {
      await capPlugin.unlock();
    } catch {
      // ignore
    }
  }

  const webOrient = getWebScreenOrientation();
  if (webOrient && typeof webOrient.unlock === 'function') {
    try {
      webOrient.unlock();
    } catch {
      // ignore
    }
  }
}

export function isViewportPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}
