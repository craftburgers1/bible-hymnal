// 묻기의 응답: 어두운 무대 한가운데 말씀 카드 한 장. 금빛 베일을 긁거나 누르면 말씀이 드러난다.
import { $, esc, icon, calm, toast, copyText } from "./ui.js";
import { drawAnswer, saveImage, shareImage } from "./card.js";
import { listenBtn, follow, stop } from "./tts.js";
import { level, stageTheme } from "./member.js";
import { artUrl, THEMES } from "./growth.js";

const EASE = "cubic-bezier(.22,1,.36,1)", OPEN_AT = 0.4;
export const T = { gather: 800, rise: 900, melt: 800, word: 700 };

// 긁은 넓이를 성긴 칸으로 센다. 픽셀을 읽지 않아 느린 기기에서도 부담이 없다.
export function scratchMap(w, h, r, nx = 10, ny = 14) {
  const hit = new Set();
  return (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 2)) || 1;
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++)
        if (Math.hypot((i + 0.5) * w / nx - x, (j + 0.5) * h / ny - y) < r) hit.add(i * ny + j);
    }
    return hit.size / (nx * ny);
  };
}
export const wordStep = (n) => Math.min(70, 1500 / n);

const FACE = ".s-front .scr,.s-front .s-ref", BACK = ".s-back .a,.s-back .medit p,.s-back .pray p";
let live = null; // 떠 있는 무대의 뒷정리
export const stageOpen = () => !!live;
export function closeStage() {
  if (!live) return;
  const end = live;
  live = null;
  end();
}

export function openStage({ text, ref, back, opened, more = "뒷면 · 묵상과 찬송", onOpen, onBack }) {
  closeStage();
  const still = calm(), ac = new AbortController(), on = (el, ev, f, o) => el.addEventListener(ev, f, { signal: ac.signal, ...o });
  const st = document.createElement("section");
  st.id = "stage"; st.tabIndex = -1;
  st.setAttribute("role", "dialog"); st.setAttribute("aria-modal", "true"); st.setAttribute("aria-label", "말씀 카드");
  st.innerHTML = `<div class="s-top"><button class="ic" id="sback" aria-label="오늘 화면으로 돌아가기">${icon("left")}</button>${listenBtn("stage", FACE)}</div>
  <div class="s-mid"><i class="s-pray"></i><div class="s-glow">${"<i></i>".repeat(8)}</div><p class="s-wait" aria-hidden="true">마음에 맞는 말씀을 고르는 중…</p>
    <div class="s-tilt"><div class="s-flip">
      <article class="s-front" tabindex="-1" aria-label="${esc(ref)}"><i class="s-orn"></i><div class="s-box"><p class="scr">${esc(text)}</p></div><p class="s-ref">${esc(ref)}</p><i class="s-shine"></i><canvas class="s-foil" aria-hidden="true"></canvas></article>
      <div class="s-back" tabindex="-1" aria-label="묵상과 찬송"><div class="s-scroll">${back}</div></div>
    </div></div></div>
  <div class="s-ctl"><button class="s-link" id="sctl">바로 보기</button><p class="s-hint" aria-hidden="true">금빛을 손끝으로 문질러 보세요</p></div>
  <div class="s-foot"><button class="btn" id="ssave">${icon("card")}저장</button><button class="btn" id="sshare">${icon("share")}공유</button></div>`;
  const q = (s) => $(s, st), tilt = q(".s-tilt"), flip = q(".s-flip"), front = q(".s-front"), backEl = q(".s-back"), scr = q(".scr"), foil = q(".s-foil"), ctl = q("#sctl"), foot = q(".s-foot");
  const art = stageTheme(); // 고른 배경. 기본 배경은 app.css에 있는 그대로 쓴다
  if (art !== THEMES[0]) { st.style.backgroundImage = `url(${artUrl(art.olive)}),url(${artUrl(art.bg)})`; $(".s-pray", st).style.backgroundImage = `url(${artUrl(art.pray)})`; }
  const paint = () => drawAnswer(text, ref, { art, lv: level() });
  document.body.append(st);
  for (const id of ["#main", "#tabs"]) $(id).inert = true;
  const meta = $('meta[name="theme-color"]'), tint = meta.content;
  meta.content = "#2a2119";

  const anims = new Set(), timers = [];
  const play = (el, frames, o) => { const a = el.animate(frames, { easing: EASE, fill: "both", ...o }); anims.add(a); return a; };
  let state = "veil", raf = 0, blob, cx, scratch, ratio = 0, last = null, at = null;
  live = () => {
    stop();
    ac.abort(); cancelAnimationFrame(raf); timers.forEach(clearTimeout); anims.forEach((a) => a.cancel());
    st.remove(); meta.content = tint;
    for (const id of ["#main", "#tabs"]) $(id).inert = false;
  };

  // 말씀이 길면 카드에 맞을 때까지 글자를 줄인다
  const words = text.split(" ").map((w) => Object.assign(document.createElement("span"), { className: "rw", textContent: w }));
  const fit = () => { const box = q(".s-box"); for (let f = 27; f >= 12; f -= 0.5) { scr.style.fontSize = `${f}px`; if (scr.scrollHeight <= box.clientHeight) break; } };
  fit();
  document.fonts?.ready.then(() => { if (st.isConnected) fit(); });
  on(window, "resize", fit);

  function settle() { // 다 열린 상태
    state = "open";
    anims.forEach((a) => a.cancel()); anims.clear(); cancelAnimationFrame(raf);
    foil.remove(); scr.textContent = text; st.className = "open";
    front.removeAttribute("aria-hidden"); foot.inert = false;
    ctl.textContent = more; ctl.hidden = false;
    blob ||= paint();
    blob.catch(() => {});
    onOpen();
    front.focus({ preventScroll: true });
  }
  function openCard() {
    if (state !== "veil") return;
    state = "opening";
    const w = foil.clientWidth, h = foil.clientHeight, c = at || { x: w / 2, y: h / 2 }, far = Math.hypot(w, h), t0 = performance.now();
    navigator.vibrate?.(12);
    st.classList.add("opening"); ctl.hidden = true;
    // 손이 닿은 자리에서부터 금빛이 녹아 사라진다
    const melt = (now) => {
      const p = Math.min(1, (now - t0) / T.melt), r = 30 + far * 1.25 * p * p;
      const g = cx.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r);
      g.addColorStop(0, "#000"); g.addColorStop(1, "#0000"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      if (p < 1) raf = requestAnimationFrame(melt);
    };
    raf = requestAnimationFrame(melt);
    play(foil, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: T.melt + 80 });
    play(q(".s-shine"), [{ opacity: 0, backgroundPosition: "130% 0" }, { opacity: 1, offset: 0.3 }, { opacity: 0, backgroundPosition: "-60% 0" }], { duration: 1500, delay: 250, easing: "ease-in-out" });
    const step = wordStep(words.length), first = 350, seen = ratio > 0.05;
    words.forEach((el, i) => play(el, [seen ? { opacity: 0.55, filter: "blur(1.2px)", transform: "none" } : { opacity: 0, filter: "blur(9px)", transform: "translateY(9px)" }, { opacity: 1, filter: "blur(0)", transform: "none" }], { delay: first + i * step, duration: T.word }));
    const end = first + (words.length - 1) * step + T.word;
    play(q(".s-ref"), [{ opacity: 0 }, { opacity: 1 }], { delay: end - 300, duration: 500 });
    play(foot, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { delay: end, duration: 450 });
    timers.push(setTimeout(settle, end + 450));
  }
  let angle = 0;
  function turn(dir) { // dir: 쓸어 넘긴 쪽(-1 왼쪽, 1 오른쪽). 단추로는 넘어간 길을 되돌아온다
    const b = st.classList.toggle("flipped");
    angle += 180 * (dir || (b ? 1 : -1)); flip.style.setProperty("--turn", `${angle}deg`);
    front.inert = !b ? false : true; backEl.inert = !b;
    ctl.textContent = b ? "앞면 · 말씀 보기" : more;
    q(".lsn").dataset.r = b ? BACK : FACE;
    if (b) follow("stage", BACK); // 말씀을 듣다가 뒤집으면 묵상까지 이어 읽는다
    (b ? backEl : front).focus({ preventScroll: true });
  }
  const act = () => (state === "veil" ? openCard() : state === "opening" ? (timers.forEach(clearTimeout), settle()) : turn());

  // ── 쓸어 넘겨 뒤집기 ── 베일이 다 걷힌 뒤에만. 세로로 스크롤하면 브라우저가 pointercancel을 보내 그만둔다.
  let sw = null, swiped = false;
  const sideways = (dx, dy, min) => Math.abs(dx) > min && Math.abs(dx) > Math.abs(dy) * 1.5;
  const drop = () => { sw = null; st.classList.remove("drag"); flip.style.removeProperty("--drag"); };
  on(tilt, "pointerdown", (e) => { swiped = false; if (state === "open" && e.isPrimary && !e.button) sw = { x: e.clientX, y: e.clientY }; else if (sw) drop(); });
  on(tilt, "pointermove", (e) => {
    if (!sw || !e.isPrimary) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!swiped) {
      if (Math.abs(dy) > 12 && !sideways(dx, dy, 0)) return drop(); // 세로로 움직이기 시작했으면 끝까지 스크롤로 본다
      if (!sideways(dx, dy, 12)) return;
      swiped = true; tilt.setPointerCapture(e.pointerId); st.classList.add("drag"); getSelection().removeAllRanges();
    }
    flip.style.setProperty("--drag", `${Math.max(-55, Math.min(55, dx * 0.3)).toFixed(1)}deg`);
  });
  on(tilt, "pointerup", (e) => { if (!sw || !e.isPrimary) return; const dx = e.clientX - sw.x, go = swiped && sideways(dx, e.clientY - sw.y, 56); drop(); if (go) turn(Math.sign(dx)); });
  on(tilt, "pointercancel", drop);
  on(tilt, "click", (e) => { if (swiped) { swiped = false; e.preventDefault(); e.stopPropagation(); } }, { capture: true }); // 쓸다 놓은 자리의 링크나 카드가 눌리지 않게

  backEl.inert = true; foot.inert = true;
  on(q("#sback"), "click", onBack);
  on(ctl, "click", (e) => { e.stopPropagation(); act(); });
  on(document, "keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); onBack(); }
    // 단추에 초점이 있으면 그 단추가 스스로 처리한다
    else if ((e.key === "Enter" || e.key === " ") && !e.repeat && !e.target.closest?.("#stage button, #stage a") && state !== "open") { e.preventDefault(); act(); }
  });
  // 베일을 연 그 손짓의 click이 곧바로 '건너뛰기'로 이어지지 않게 한다
  let opening = false;
  on(front, "pointerdown", () => { opening = state === "veil"; }, { capture: true });
  on(front, "click", () => { if (!opening && !String(getSelection())) act(); });
  const name = `말씀카드_${ref.replace(/[: ]/g, "_")}.png`, words1 = `${text}\n${ref} (개역한글)`;
  on(q("#ssave"), "click", async () => { try { await saveImage(await blob, name); } catch { blob = paint(); toast("이미지를 만들지 못했어요. 다시 눌러 주세요"); } });
  on(q("#sshare"), "click", async () => {
    try { if (!(await shareImage(await blob, name, words1))) toast("공유를 지원하지 않는 브라우저라 이미지로 저장했어요"); } catch (e) {
      copyText(words1, e.name === "AbortError" ? "공유를 닫아 말씀을 복사해 두었어요" : "공유하지 못해 말씀을 복사해 두었어요");
    }
  });
  st.focus({ preventScroll: true });

  if (opened || still) { settle(); return; }

  // ── 베일 ──
  scr.replaceChildren(...words.flatMap((w, i) => (i ? [" ", w] : [w])));
  front.setAttribute("aria-hidden", "true");
  st.className = "veil";
  cx = paintFoil(foil);
  cx.globalCompositeOperation = "destination-out"; cx.lineCap = "round"; // 여기서부터는 지우기만 한다
  scratch = scratchMap(foil.clientWidth, foil.clientHeight, 34);
  q(".s-glow").querySelectorAll("i").forEach((d, i) => {
    const a = i * Math.PI / 4 + 0.3, r = 150 + (i % 3) * 30;
    play(d, [{ opacity: 0, transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r * 1.3}px)` }, { opacity: 0.9, offset: 0.4 }, { opacity: 0, transform: "none" }], { duration: T.gather + 250, delay: i * 25, easing: "ease-in" });
  });
  play(q(".s-wait"), [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: T.gather + 200, easing: "linear" });
  play(tilt, [{ opacity: 0, translate: "0 46px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], { delay: T.gather, duration: T.rise });
  play(q(".s-ctl"), [{ opacity: 0 }, { opacity: 1 }], { delay: T.gather + 700, duration: 500 });

  on(foil, "pointerdown", (e) => { if (state !== "veil") return; foil.setPointerCapture(e.pointerId); last = at = { x: e.offsetX, y: e.offsetY }; });
  on(foil, "pointermove", (e) => {
    if (!last || state !== "veil") return;
    const x = e.offsetX, y = e.offsetY;
    for (const [lw, a] of [[70, 0.25], [54, 0.45], [38, 1]]) { cx.lineWidth = lw; cx.strokeStyle = `rgba(0,0,0,${a})`; cx.beginPath(); cx.moveTo(last.x, last.y); cx.lineTo(x, y); cx.stroke(); }
    ratio = scratch(last.x, last.y, x, y); last = at = { x, y };
    if (ratio >= OPEN_AT) openCard();
  });
  on(foil, "pointerup", () => { if (last) { last = null; openCard(); } });
  on(foil, "pointercancel", () => { last = null; });

  // ── 기울기 ── 손끝을 따라 조금만. 권한을 묻는 기기(iOS)에서는 자이로를 쓰지 않는다.
  const lean = (x, y) => { tilt.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`); tilt.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`); st.style.setProperty("--lx", `${50 + x * 40}%`); st.style.setProperty("--ly", `${40 + y * 40}%`); };
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  on(st, "pointermove", (e) => { if (!st.classList.contains("flipped")) lean(clamp(e.clientX / innerWidth * 2 - 1), clamp(e.clientY / innerHeight * 2 - 1)); });
  on(st, "pointerup", () => lean(0, 0)); on(st, "pointerleave", () => lean(0, 0));
  let base = null;
  if (window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) on(window, "deviceorientation", (e) => {
    if (e.beta === null || last || st.classList.contains("flipped")) return;
    base ||= { b: e.beta, g: e.gamma };
    lean(clamp((e.gamma - base.g) / 25), clamp((e.beta - base.b) / 25));
  });
}

// 금박 뒷면: 결이 있는 금빛, 가운데서 번지는 빛살, 눌러 찍은 격자
function paintFoil(cv) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1), x = cv.getContext("2d");
  cv.width = w * d; cv.height = h * d; x.scale(d, d);
  const g = x.createLinearGradient(0, 0, w, h);
  [[0, "#8d6f40"], [0.2, "#d3b483"], [0.38, "#f0dfb8"], [0.52, "#c39f66"], [0.7, "#e6cf9f"], [0.86, "#a98650"], [1, "#d3b483"]].forEach(([p, c]) => g.addColorStop(p, c));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const px = w / 2, py = h * 0.44;
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; x.strokeStyle = i % 2 ? "#fff6dd2e" : "#5b421c1c"; x.lineWidth = 1; x.beginPath(); x.moveTo(px + Math.cos(a) * 46, py + Math.sin(a) * 46); x.lineTo(px + Math.cos(a) * h, py + Math.sin(a) * h); x.stroke(); }
  for (const [o, c] of [[0, "#5b421c24"], [0.9, "#fff6dd30"]]) { // 어두운 선 옆에 밝은 선을 붙여 눌린 자국처럼
    x.strokeStyle = c; x.lineWidth = 0.9;
    for (let j = 0; j * 13 < h + 26; j++) for (let i = 0; i * 26 < w + 26; i++) { x.beginPath(); x.arc(i * 26 + (j % 2) * 13 + o, j * 13 + o, 13, Math.PI, 0); x.stroke(); }
  }
  const halo = x.createRadialGradient(px, py, 0, px, py, 96);
  halo.addColorStop(0, "#fffaeae6"); halo.addColorStop(0.4, "#fbeecb99"); halo.addColorStop(1, "#fbeecb00"); x.fillStyle = halo; x.fillRect(0, 0, w, h);
  x.fillStyle = "#8d6a35"; x.fillRect(px - 1.5, py - 34, 3, 74); x.fillRect(px - 20, py - 15, 40, 3);
  x.strokeStyle = "#7a5b2c88"; x.lineWidth = 1; x.beginPath(); x.roundRect(11.5, 11.5, w - 23, h - 23, 14); x.stroke();
  x.strokeStyle = "#fff6dd99"; x.beginPath(); x.roundRect(12.5, 12.5, w - 23, h - 23, 14); x.stroke();
  return x;
}
