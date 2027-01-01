// tools/build_app.py 가 만드는 파일. 직접 고치지 말 것.
const V = "bh-__VERSION__", DATA = "bh-data", SHELL = __SHELL__;
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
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
  if (u.pathname.endsWith("/auth-kakao.html")) return; // 카카오에서 돌아오는 주소는 그대로 연다
  // 읽어주기 파일(9.6MB)은 미리 담지 않는다. js/pulip-worker.js가 따로 저장한 것이 있으면 꺼내 준다.
  if (/\/vendor\//.test(u.pathname)) { e.respondWith(caches.match(e.request.url).then((hit) => hit || fetch(e.request))); return; }
  e.respondWith(caches.open(V).then(async (c) => (await c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
