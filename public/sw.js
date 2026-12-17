/* nova PWA service worker（不缓存接口数据，仅用于可安装性） */
self.addEventListener('install', function (event) {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
