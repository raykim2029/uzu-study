// 우주 방랑자: 한 번 열면 인터넷 없이도 열리게 저장해 두고, 인터넷이 되면 새 버전을 받아 다음에 열 때 바꿔요.
const C = 'swg-v10.11.1', FC = 'swg-film'; // FC: 더빙 극장의 애니메이션. 한 번 받으면 다음 버전에서도 다시 받지 않아요
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== FC).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if(e.request.method !== 'GET' || u.origin !== location.origin) return; // 학교 자료, 공유 서버는 그대로 인터넷으로
  if(u.searchParams.has('ck') || e.request.cache === 'no-store') return; // 새 버전 확인은 저장본 말고 인터넷에서
  if(u.pathname.includes('/film/')){ e.respondWith(caches.open(FC).then(async c => { const hit = await c.match(e.request); if(hit) return hit; const r = await fetch(e.request); if(r.status === 200) c.put(e.request, r.clone()).catch(() => {}); return r; })); return; }
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(e.request, {ignoreSearch:true});
    const net = fetch(e.request).then(r => { if(r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
// 친구 채팅과 게임 초대 알림을 누르면 앱 창을 앞으로 가져와요
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
