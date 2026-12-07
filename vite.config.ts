import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function collectDistFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  const entries = fs.readdirSync(dir, {withFileTypes: true});
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectDistFiles(full, rootDir, out);
    } else if (entry.isFile()) {
      const rel = `./${path.relative(rootDir, full).replace(/\\/g, '/')}`;
      out.push(rel);
    }
  }
  return out;
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds, and emits a complete dist/offline-precache.json manifest
      // listing every bundled JS chunk, CSS file, Cairo .woff/.woff2 font, icon, GLB, and SFX.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          if (fs.existsSync(distDir)) {
            const allFiles = collectDistFiles(distDir, distDir);
            const musicUrls: string[] = [];
            const coreUrls: string[] = ['./'];
            for (const rel of allFiles) {
              if (
                rel === './sw.js' ||
                rel === './offline-precache.json' ||
                rel.startsWith('./assets/aistudio/') ||
                rel.endsWith('.map')
              ) {
                continue;
              }
              if (rel.includes('/audio/music/')) {
                musicUrls.push(rel);
              } else {
                coreUrls.push(rel);
              }
            }
            const priorityScore = (u: string): number => {
              if (u === './' || u === './index.html') return 0;
              if (u.endsWith('.js') || u.endsWith('.css')) return 1;
              if (u.endsWith('.woff2') || u.endsWith('.woff')) return 2;
              if (u.endsWith('.webmanifest') || u.endsWith('.png') || u.endsWith('.svg')) return 3;
              if (u.endsWith('.glb')) return 4;
              return 5;
            };
            coreUrls.sort((a, b) => priorityScore(a) - priorityScore(b) || a.localeCompare(b));
            fs.writeFileSync(
              path.join(distDir, 'offline-precache.json'),
              JSON.stringify(
                {
                  version: 'kebda-master-offline-v3',
                  coreUrls,
                  musicUrls,
                },
                null,
                2,
              ),
            );
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
