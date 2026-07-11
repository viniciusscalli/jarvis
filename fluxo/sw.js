/* ── FLUXO — service worker (app shell) ──────────────── */
'use strict';

const CACHE = 'fluxo-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css', './css/layout.css', './css/components.css', './css/views.css',
  './js/config.js', './js/utils.js', './js/supabase.js', './js/store.js',
  './js/recurrence.js', './js/ui.js', './js/router.js', './js/auth.js',
  './js/pomodoro.js', './js/app.js',
  './js/views/tasks.js', './js/views/calendar.js', './js/views/matrix.js',
  './js/views/pomodoro.js', './js/views/habits.js', './js/views/settings.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* cache-first só para assets locais (app shell); Supabase e CDNs vão direto à rede */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then(hit =>
      hit || fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
    )
  );
});
