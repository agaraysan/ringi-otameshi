// アプリとして入れたときの裏方（12/16 画面の鍵・知らせ・件数）
// ・申請や名簿などのデータは、ここでは一切ためない（パソコンの中に残さない）。画面のファイルもためない（いつも新しい版を読む）
// ・つながらないときに画面を開いたら、「つながっていません」の1枚だけを返す（この1枚だけは、入れたときにためておく）
// ・知らせを押したら、開いている画面を前に出して、その画面（承認待ち・院内メール・お知らせ）へ移る
// ・外のサービス（Web プッシュの配達）は使わない
const OFF = 'ringi-offline-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(OFF).then(c => c.add('offline.html')).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== OFF).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 画面を開くとき（ページの移動）だけを見る。データのやり取り（申請・名簿・添付）には手を出さない
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match('offline.html')));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const to = (e.notification.data && e.notification.data.go) || '';
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs.find(x => x.url.startsWith(self.registration.scope)) || cs[0];
    if (c) { await c.focus(); c.postMessage({ ringi: 'go', go: to }); }
    else await self.clients.openWindow('./');
  })());
});
