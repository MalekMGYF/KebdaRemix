#!/usr/bin/env node
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const manifestPath = path.join(projectRoot, 'src', 'config', 'offline-assets.json');
const publicDir = path.join(projectRoot, 'public');
const forceDownload = process.argv.includes('--force');

const MAX_RETRIES = 3;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fileAlreadyValid(targetPath) {
  try {
    const info = await stat(targetPath);
    return info.isFile() && info.size > 256;
  } catch {
    return false;
  }
}

async function downloadWithRetry(entry, index, total) {
  const relLocal = entry.local.replace(/^\.\//, '');
  const targetPath = path.join(publicDir, relLocal);

  await mkdir(path.dirname(targetPath), { recursive: true });

  if (!forceDownload && (await fileAlreadyValid(targetPath))) {
    console.log(`[${index + 1}/${total}] Cached  ${relLocal}`);
    return { id: entry.id, ok: true, skipped: true };
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(entry.remote, {
        headers: { 'User-Agent': 'KebdaMaster-OfflineBundler/1.0' },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength < 128) {
        throw new Error(`Unexpectedly small payload (${buffer.byteLength} bytes)`);
      }
      await writeFile(targetPath, buffer);
      const kb = (buffer.byteLength / 1024).toFixed(1);
      console.log(`[${index + 1}/${total}] Saved   ${relLocal} (${kb} KB)`);
      return { id: entry.id, ok: true, skipped: false };
    } catch (err) {
      lastErr = err;
      console.warn(
        `[${index + 1}/${total}] Retry ${attempt}/${MAX_RETRIES} for ${entry.id}: ${err?.message || err}`,
      );
      if (attempt < MAX_RETRIES) {
        await sleep(750 * attempt);
      }
    }
  }

  throw new Error(`Failed to download ${entry.id} (${entry.remote}): ${lastErr?.message || lastErr}`);
}

async function main() {
  const raw = await readFile(manifestPath, 'utf8');
  const assets = JSON.parse(raw);

  if (!Array.isArray(assets) || assets.length === 0) {
    throw new Error('offline-assets.json is empty or invalid');
  }

  console.log(`Bundling ${assets.length} offline assets into public/assets/...`);
  let downloaded = 0;
  let skipped = 0;

  for (let i = 0; i < assets.length; i += 1) {
    const res = await downloadWithRetry(assets[i], i, assets.length);
    if (res.skipped) skipped += 1;
    else downloaded += 1;
  }

  console.log(`Offline asset bundling complete! (${downloaded} downloaded, ${skipped} cached)`);
}

main().catch((err) => {
  console.error('Offline asset bundling failed:', err);
  process.exit(1);
});
