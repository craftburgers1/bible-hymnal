// tools/build_app.py 가 만드는 파일. 직접 고치지 말 것.
const V = "bh-c207a7e89e", DATA = "bh-data", SHELL = ["./", "manifest.webmanifest", "css/app.css", "js/app.js", "js/ask.js", "js/card.js", "js/daily.js", "js/data.js", "js/habit.js", "js/plans.js", "js/plus.js", "js/stage.js", "js/store.js", "js/theme.js", "js/tts.js", "js/ui.js", "js/views.js", "js/worship.js", "fonts/bh-serif.woff2", "icons/icon.svg", "icons/icon-192.png", "data/books.json", "data/hymns.json", "data/topics.json", "data/curated.json", "data/glossary.json", "data/devotional.json", "data/wisdom.json", "data/quiz.json"];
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
  e.respondWith(caches.open(V).then(async (c) => (await c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
