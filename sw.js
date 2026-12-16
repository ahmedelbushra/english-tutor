// Service worker: fast repeat visits and offline use.
// - App files (html/js/css/json): network first (always the newest version, skipping the browser's HTTP cache), cached copy when offline.
// - Audio clips, icons and fonts: cache-first (they never change for the same file name).
const VERSION = 'v13';
const SHELL = `shell-${VERSION}`, MEDIA = 'media-v1';
const CORE = ['./', './index.html', './css/app.css', './js/app.js', './js/util.js', './js/content.js', './js/tts.js', './js/exercises.js', './js/young.js',
  './js/generator.js', './js/students.js', './js/api.js', './js/config.js', './js/student/player.js', './content/courses.json', './audio/index.json', './manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isMedia = /\/audio\/[0-9a-f]{12}\.mp3$/.test(url.pathname) || url.pathname.includes('/icons/') || url.hostname.includes('fonts.gstatic.com');
  if (isMedia) {
    e.respondWith(caches.open(MEDIA).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin && !url.hostname.includes('fonts.googleapis.com') && !url.hostname.includes('cdnjs.cloudflare.com')) return;
  e.respondWith(caches.open(SHELL).then(async (c) => {
    const same = url.origin === location.origin;
    try {
      const res = await fetch(same ? new Request(req, { cache: 'no-cache' }) : req);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw new Error('offline');
    }
  }));
});
