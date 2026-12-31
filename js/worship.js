// 예배 모드: 큰 글씨, 화면 켜짐 유지, 성경↔찬송 한 번에 전환. 두 쪽의 위치를 각각 기억한다.
import { D, chapter, chName, parseRef, findHymns, hymnsFor } from "./data.js";
import { lyrics } from "./views.js";
import { $, esc, icon, openSheet, toast } from "./ui.js";

let lock = null, open = false;
async function wake() {
  if (!open || document.visibilityState !== "visible") return;
  const s = $("#wk");
  try {
    if (!navigator.wakeLock) throw new Error("no");
    lock = await navigator.wakeLock.request("screen");
    if (!open) { lock.release(); return; }
    if (s) s.textContent = "화면 켜짐 유지 중";
  } catch { if (s) s.textContent = "이 기기에서는 화면이 꺼질 수 있어요"; }
}
document.addEventListener("visibilitychange", wake);

const mem = { mode: "b", b: 43, c: 1, h: null, fs: 30, y: { b: 0, h: 0 } };
export async function openWorship(at) {
  Object.assign(mem, at, { y: { b: 0, h: 0 } });
  mem.mode = at.h ? "h" : "b";
  mem.h ??= hymnsFor(mem.b, mem.c, (await chapter(mem.b, mem.c)).v)[0].h.id;
  open = true;
  const el = openSheet(`<div class="wtop"><div class="seg"><button data-m="b">성경</button><button data-m="h">찬송</button></div><small id="wk"></small><button class="ic" data-a="close" aria-label="예배 모드 끝내기">${icon("x")}</button></div>
  <div class="wbody" tabindex="0"></div>
  <div class="wbot"><button class="ic" data-n="-1" aria-label="이전">${icon("left")}</button><form><input autocomplete="off" enterkeyhint="go" aria-label="성경 구절이나 찬송 장으로 이동"></form><button class="ic" data-z="-3" aria-label="글자 작게">가<sub>-</sub></button><button class="ic" data-z="3" aria-label="글자 크게">가<sup>+</sup></button><button class="ic" data-n="1" aria-label="다음">${icon("right")}</button></div>`,
  { full: true, cls: "worship", label: "예배 모드", onClose: () => { open = false; lock?.release().catch(() => {}); lock = null; } });
  const body = $(".wbody", el), inp = $("input", el), sorted = [...D.hymns].sort((a, b) => a.n - b.n);
  async function show(v) {
    el.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === mem.mode));
    inp.placeholder = mem.mode === "b" ? "롬 8:28" : "369 또는 ㅈㅈㅁㅇ";
    body.style.setProperty("--fs", `${mem.fs}px`);
    if (mem.mode === "b") {
      const ch = await chapter(mem.b, mem.c);
      body.innerHTML = `<h2>${chName(mem.b, mem.c)}</h2>${ch.v.map((t, i) => t && `<p data-v="${i + 1}"><sup>${i + 1}</sup>${esc(t)}</p>`).join("")}`;
    } else {
      const h = D.hymns.find((x) => x.id === mem.h);
      body.innerHTML = `<h2><small>${h.n}장</small> ${esc(h.t)}</h2><div class="lyrics">${lyrics(h)}</div>`;
    }
    body.scrollTop = mem.y[mem.mode];
    if (v) { const p = $(`[data-v="${v}"]`, body); if (p) { p.classList.add("focus"); p.scrollIntoView({ block: "center" }); } }
  }
  const go = (v) => show(v).catch(() => toast("본문을 불러오지 못했어요. 인터넷 연결을 확인해 주세요"));
  body.addEventListener("scroll", () => { mem.y[mem.mode] = body.scrollTop; }, { passive: true });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.m) { mem.mode = b.dataset.m; go(); }
    if (b.dataset.z) { mem.fs = Math.min(60, Math.max(20, mem.fs + +b.dataset.z)); body.style.setProperty("--fs", `${mem.fs}px`); }
    if (b.dataset.n) {
      const d = +b.dataset.n;
      if (mem.mode === "h") mem.h = (sorted[sorted.findIndex((h) => h.id === mem.h) + d] || { id: mem.h }).id;
      else {
        const n = D.books[mem.b - 1].v.length, c = mem.c + d;
        if (c >= 1 && c <= n) mem.c = c;
        else if (D.books[mem.b - 1 + d]) { mem.b += d; mem.c = d > 0 ? 1 : D.books[mem.b - 1].v.length; }
      }
      mem.y[mem.mode] = 0; go();
    }
  });
  $("form", el).addEventListener("submit", (e) => {
    e.preventDefault();
    const q = inp.value.trim(), r = parseRef(q)[0], h = findHymns(q)[0];
    // 숫자만 쓰면 찬송 장, 성구 모양이면 성경. 나머지는 지금 보는 쪽을 먼저 찾는다.
    if (q && r && (mem.mode === "b" || /\d/.test(q) || !h)) { Object.assign(mem, { mode: "b", b: r.b, c: r.c }); mem.y.b = 0; go(r.v); }
    else if (q && h) { mem.mode = "h"; mem.h = h.id; mem.y.h = 0; go(); }
    else { toast("찾지 못했어요. 예: 롬 8:28, 369"); return; }
    inp.value = ""; inp.blur();
  });
  go(); wake();
}
