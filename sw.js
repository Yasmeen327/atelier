// Keeps the app's own files on the phone so it opens offline.
// The natural-voice engine files (voice-worker.js, ort-wasm-simd.wasm, piper_phonemize.*) are large,
// so they are saved the first time they are used rather than at install.
// The book text and progress are stored by the app itself (IndexedDB), never here.
const SHELL = 'atelier-shell-v2';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'core.js', 'manifest.webmanifest', 'pdf.min.mjs', 'pdf.worker.min.mjs',
  'lora.woff2', 'lora-italic.woff2', 'nunito.woff2', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  // Each file is cached on its own, so one missing file never blocks the rest.
  e.waitUntil(caches.open(SHELL).then(c => Promise.allSettled(FILES.map(f => c.add(new Request(f, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('atelier-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Network first, so an updated app shows up when online; the saved copy is used offline.
  e.respondWith(caches.open(SHELL).then(async cache => {
    try { const r = await fetch(e.request); if (r.ok) cache.put(e.request, r.clone()); return r; }
    catch (err) { return (await cache.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? cache.match('index.html') : Response.error()); }
  }));
});
