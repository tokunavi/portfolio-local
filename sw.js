// 投資ノート Service Worker
// キャッシュ戦略: このサイトのファイルはネットワーク優先・失敗時は控え。ほかのサイトへの通信は素通し

// 🔴 GitHub Pages では同じドメイン（<アカウント>.github.io）にほかのアプリ（例：給与のローカル版）も載り、
//    控え（Cache Storage）はドメインで共有される。消すのは自分の接頭辞の控えだけにする。
const CACHE_PREFIX = 'portfolio-local-';
const CACHE_NAME = CACHE_PREFIX + 'v2';

// 控えに入れるのは、このサイト自身のファイルだけ。
// ほかのサイト（スナップショットを読む api.github.com など）への通信には触れない＝資産データを控えに残さない。
function shouldSkip(url) {
  try {
    return new URL(url).origin !== self.location.origin;
  } catch {
    return true;
  }
}

// インストール: 基本的な静的アセットをキャッシュ
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(['./', './index.html']).catch(() => {})
    )
  );
});

// アクティベート: 古いキャッシュを削除
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// フェッチ: ネットワーク優先、失敗時はキャッシュ（API は常にネットワーク）
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (shouldSkip(request.url)) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        // 成功したらキャッシュに保存（同一オリジンのリソースのみ）
        if (response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        // ネットワーク失敗 → キャッシュから返す、なければ index.html
        caches.match(request).then(cached => cached || caches.match('./index.html'))
      )
  );
});
