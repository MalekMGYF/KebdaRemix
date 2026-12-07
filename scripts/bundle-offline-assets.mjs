import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'src', 'config', 'offline-assets.json');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const DOWNLOAD_TIMEOUT_MS = 12000;
const MAX_RETRIES = 2;

async function fileExistsNonEmpty(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

async function downloadFile(url, destPath) {
  let lastErr = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length === 0) {
        throw new Error('Empty payload');
      }
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      await fs.writeFile(destPath, bytes);
      return bytes.length;
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr ?? new Error(`Failed to fetch ${url}`);
}

async function main() {
  if (process.env.SKIP_OFFLINE_ASSET_BUNDLE === '1') {
    console.log('[bundle-offline-assets] Skipped via SKIP_OFFLINE_ASSET_BUNDLE=1');
    return;
  }

  const raw = await fs.readFile(MANIFEST_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  const manifest = Array.isArray(parsed) ? [...parsed] : [];
  if (!manifest.some((entry) => entry && entry.id === 'menu_groove')) {
    manifest.push({
      id: 'menu_groove',
      kind: 'music',
      local: './assets/audio/Market-Menu-Groove.mp3',
      remote:
        'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/Market%20Menu%20Groove.mp3',
    });
  }
  if (manifest.length === 0) {
    console.log('[bundle-offline-assets] Empty asset manifest.');
    return;
  }

  let cachedCount = 0;
  let downloadedCount = 0;
  let failedCount = 0;
  let totalBytes = 0;

  for (const entry of manifest) {
    const relLocal = String(entry.local || '').replace(/^\.\//, '');
    if (!relLocal) continue;
    const destPath = path.join(PUBLIC_DIR, relLocal);

    if (await fileExistsNonEmpty(destPath)) {
      const stat = await fs.stat(destPath);
      cachedCount += 1;
      totalBytes += stat.size;
      continue;
    }

    try {
      const size = await downloadFile(entry.remote, destPath);
      downloadedCount += 1;
      totalBytes += size;
      console.log(`[bundle-offline-assets] Bundled ${entry.id} -> public/${relLocal} (${(size / 1024).toFixed(1)} KB)`);
    } catch (err) {
      failedCount += 1;
      console.warn(`[bundle-offline-assets] WARN: Could not fetch ${entry.id} (${err?.message || err}). Runtime will use procedural fallback / cache.`);
    }
  }

  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `[bundle-offline-assets] Done: ${cachedCount} cached, ${downloadedCount} downloaded, ${failedCount} unavailable (${totalMb} MB local in public/assets).`,
  );

  // Strict CI mode: fail only when explicitly requested via REQUIRE_OFFLINE_ASSETS=1
  if (failedCount > 0 && process.env.REQUIRE_OFFLINE_ASSETS === '1') {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.warn('[bundle-offline-assets] Non-fatal error:', err?.message || err);
});
