import { defineConfig, type Plugin } from 'vite';

// Precaches the whole build so the app opens without a connection.
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...Object.keys(bundle)];
      const version = Object.keys(bundle).join('|');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const CACHE = 'sagmal:' + ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sagmal:') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true })
    .then((hit) => hit || fetch(e.request)));
});
` });
    },
  };
}

export default defineConfig({ base: './', build: { modulePreload: { polyfill: false } }, plugins: [offline()] });
