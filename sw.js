const CACHE_NAME = 'secretnote-v3';
const APP_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function isSupabaseRequest(url) {
  return url.hostname === 'supabase.co' || url.hostname.endsWith('.supabase.co');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Supabase 요청(*.supabase.co)은 절대 캐시하지 않고 그대로 네트워크로 보냄
  if (isSupabaseRequest(url)) {
    event.respondWith(fetch(req));
    return;
  }

  // GET 요청 외에는 캐시하지 않음
  if (req.method !== 'GET') {
    return;
  }

  // 동일 출처 앱 파일만 캐시 처리
  if (url.origin !== self.location.origin) {
    return;
  }

  // 문서 내비게이션은 네트워크 우선, 오프라인 시 캐시된 index.html 반환
  if (req.mode === 'navigate') {
    // cache: 'no-store' → 브라우저 HTTP 캐시(GitHub 10분)를 건너뛰고 항상 최신 앱을 받음
    event.respondWith(
      fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // 정적 앱 자산은 캐시 우선 + 백그라운드 갱신(오프라인 지원)
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
