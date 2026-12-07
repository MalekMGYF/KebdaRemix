import {createRoot} from 'react-dom/client';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Eagerly warm local Cairo font faces so 3D canvas textures and DOM never fall back to system fonts
if (typeof document !== 'undefined' && 'fonts' in document) {
  const sampleText = 'ملك الكبدة 0123456789';
  void Promise.allSettled([
    document.fonts.load('400 16px Cairo', sampleText),
    document.fonts.load('500 16px Cairo', sampleText),
    document.fonts.load('600 16px Cairo', sampleText),
    document.fonts.load('700 16px Cairo', sampleText),
    document.fonts.load('800 16px Cairo', sampleText),
    document.fonts.load('900 24px Cairo', sampleText),
  ]);
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((registration) => {
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch(() => {
        // Offline SW registration optional in embedded/local WebViews
      });
  });
}
