// 첫 화면이 번쩍이지 않도록 스타일 적용 전에 테마부터 정한다.
(function () {
  var t = "auto";
  try { t = JSON.parse(localStorage.getItem("bh1") || "{}").set.theme || t; } catch (e) { /* 첫 방문 */ }
  if (t === "auto") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = t;
})();
