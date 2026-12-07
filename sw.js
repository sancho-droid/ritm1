const CACHE = 'ritm-v1226-oneoff-task-move';
const FILES = ['./', './index.html', './css/app.css?v=20261205-13', './js/app.js?v=20261206-12', './js/storage.js?v=20261202-2', './js/storage/readiness-gate.js?v=20261206-1', './js/storage/lifecycle-controller.js?v=20261206-1', './js/tasks/task-save-controller.js?v=20261206-1', './js/tasks/task-move-controller.js?v=20261206-3', './js/storage/indexed-db.js?v=20261202-1', './js/storage/state-normalizer.js?v=20261202-4', './js/tasks/task-domain.js?v=20261206-2', './js/tasks/task-completion.js?v=20261202-1', './js/tasks/task-card.js?v=20261203-1', './js/tasks/task-action-menu.js?v=20261202-1', './js/tasks/task-order.js?v=20261202-1', './js/tasks/task-time.js?v=20261202-1', './js/tasks/task-deletion.js?v=20261202-1', './js/tasks/task-drag.js?v=20261204-5', './js/ui/gesture-arbiter.js?v=20261203-1', './js/calendar/date-utils.js?v=20261202-2', './js/calendar/calendar-ui.js?v=20261205-1', './js/calendar/move-calendar-ui.js?v=20261202-1', './js/ui/mobile-keyboard.js?v=20261202-3', './js/ui/time-input.js?v=20261202-1', './js/ui/task-form-time.js?v=20261202-1', './js/ui/task-form-controller.js?v=20261202-1', './js/ui/task-form-submit.js?v=20261206-1', './js/ui/day-swipe-controller.js?v=20261206-2', './js/timeline/timeline-model.js?v=20261202-2', './js/timeline/timeline-geometry.js?v=20261204-1', './js/timeline/current-time-bead.js?v=20261204-5', './js/timeline/timeline-render-index.js?v=20261202-1', './js/screens/secondary-screens.js?v=20261202-1', './js/screens/secondary-screen-data.js', './js/screens/family-screen.js?v=20261202-1', './js/screens/day-screen.js?v=20261203-2', './js/screens/free-gap.js?v=20261202-1', './js/screens/quick-add-preview.js?v=20261202-1', './js/screens/quick-add-controller.js?v=20261202-1', './js/screens/screen-router.js?v=20261202-1', './js/ui/modal-controller.js?v=20261202-1', './js/ui/task-form-ui.js?v=20261202-1', './js/ui/task-visuals.js?v=20261202-1', './manifest.webmanifest', './time-engine.js?v=20261202-3', './quick-add-parser.js?v=20261128-3', './state-write-queue.js?v=20261128-3', './icons/icon-192.svg', './icons/icon-512.svg'];

self.addEventListener('install', event => {
  // Новая версия кеша принудительно загружает актуальный HTML при каждом релизе.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('ritm-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Для переходов и обновления страницы сначала берём свежую версию с сервера.
  // Если интернета нет, открываем сохранённую копию приложения.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (error) {
        return (await caches.match('./index.html')) || (await caches.match('./'));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const fresh = await fetch(request);
      if (fresh.ok) (await caches.open(CACHE)).put(request, fresh.clone());
      return fresh;
    } catch (error) {
      return Response.error();
    }
  })());
});
