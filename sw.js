// tools/build_app.py 가 만드는 파일. 직접 고치지 말 것.
const V = "bh-f7e8bcfb9c", DATA = "bh-data", SHELL = ["./", "manifest.webmanifest", "terms.html", "css/page.css", "css/app.css", "js/app.js", "js/ask.js", "js/auth.js", "js/card.js", "js/daily.js", "js/data.js", "js/firebase-config.js", "js/growth.js", "js/habit.js", "js/member.js", "js/opening.js", "js/plans.js", "js/plus.js", "js/pulip-worker.js", "js/pulip.js", "js/push.js", "js/stage.js", "js/store.js", "js/testimony.js", "js/theme.js", "js/tts.js", "js/ui.js", "js/views.js", "js/worship.js", "fonts/bh-serif.woff2", "icons/icon.svg", "icons/icon-192.png", "assets/prayer_chime.ogg", "assets/push-evening.jpg", "assets/push-morning.jpg", "assets/push-noon.jpg", "icons/stage-bg.webp", "icons/stage-glass-bg.webp", "icons/stage-glass-pray.webp", "icons/stage-night-bg.webp", "icons/stage-night-hill.webp", "icons/stage-night-pray.webp", "icons/stage-olive.webp", "icons/stage-pray.webp", "data/books.json", "data/hymns.json", "data/topics.json", "data/curated.json", "data/glossary.json", "data/devotional.json", "data/wisdom.json", "data/quiz.json", "data/testimonies.json"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
// 말씀 알림. 서버가 보낸 내용이 비었거나 깨졌어도 알림은 띄운다(안 띄우면 브라우저가 구독을 끊는다)
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json() || {}; } catch { /* 기본 문구를 쓴다 */ }
  const icon = new URL("icons/icon-192.png", self.registration.scope).href, slot = ["m", "d", "n"].includes(d.slot) ? d.slot : "day";
  const image = /^https:\/\/biblebyme\.com\/assets\/push-(morning|noon|evening)\.(jpg|png)$/.test(d.image) ? d.image : undefined;
  const actions = (Array.isArray(d.actions) ? d.actions : []).filter((a) => ["amen", "close"].includes(a?.action) && typeof a.title === "string" && a.title.length <= 20).slice(0, 2).map(({ action, title }) => ({ action, title }));
  // sound는 비표준 힌트다. 웹 Notification 표준에는 사용자 지정 소리가 없어 안드로이드 크롬은 시스템 알림음을 울린다.
  // 앱 안 종소리는 js/push.js의 playChime이 담당한다
  const sound = d.sound === "prayer_chime" ? d.sound : undefined;
  e.waitUntil(self.registration.showNotification(String(d.title || "성경곁에"), { body: String(d.body || "오늘의 말씀이 도착했어요."), icon, badge: icon, lang: "ko", tag: `bh-word-${slot}`, renotify: true, vibrate: [200, 100, 200], ...(image && { image }), ...(actions.length && { actions }), ...(sound && { sound }), data: { url: d.url, slot } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "close") return;
  const { url: open, slot } = e.notification.data || {}, amen = e.action === "amen" && ["m", "d", "n"].includes(slot);
  const scope = self.registration.scope, to = new URL(amen ? `./#/pray/${slot}?amen=1` : open || "./#/today", scope).href, url = to.startsWith(scope) ? to : scope;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => c.url.startsWith(scope));
    if (w) try { return await (await w.navigate(url) || w).focus(); } catch { /* 옮길 수 없는 창이면 새로 연다 */ }
    return self.clients.openWindow(url);
  })());
});
// 본문 데이터(DATA)는 버전이 바뀌어도 남긴다. 본문은 변하지 않기 때문이다.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("bh-") && k !== V && k !== DATA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (/\/data\/(bible|xref|search)\//.test(u.pathname)) {
    e.respondWith(caches.open(DATA).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  if (/\/(auth-kakao|privacy|account-delete)(\.html)?$/.test(u.pathname)) return; // 앱 화면이 아닌 쪽은 그대로 연다
  // 읽어주기 파일(9.6MB)은 미리 담지 않는다. js/pulip-worker.js가 따로 저장한 것이 있으면 꺼내 준다.
  if (/\/vendor\//.test(u.pathname)) { e.respondWith(caches.match(e.request.url).then((hit) => hit || fetch(e.request))); return; }
  e.respondWith(caches.open(V).then(async (c) => (await c.match(/\/terms(\.html)?$/.test(u.pathname) ? "terms.html" : e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
