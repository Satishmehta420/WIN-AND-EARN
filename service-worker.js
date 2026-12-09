const CACHE_NAME = "win-and-earn-pwa-v1";
const APP_FILES = ["./", "./index.html", "./admin.html", "./user-manifest.json", "./admin-manifest.json", "./icons/user-icon-192.png", "./icons/user-icon-512.png", "./icons/admin-icon-192.png", "./icons/admin-icon-512.png"];
self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).then(response => { const copy=response.clone(); caches.open(CACHE_NAME).then(cache=>cache.put(req,copy)); return response; }).catch(async () => { const cached=await caches.match(req); if(cached) return cached; const path=url.pathname; return caches.match(path.endsWith("admin.html") ? "./admin.html" : "./index.html"); }));
    return;
  }
  event.respondWith(caches.match(req).then(cached => { const fresh=fetch(req).then(response => { if(response && response.ok) caches.open(CACHE_NAME).then(cache=>cache.put(req,response.clone())); return response; }).catch(()=>cached); return cached || fresh; }));
});
