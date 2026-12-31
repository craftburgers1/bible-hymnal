export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.800V4.800C17 4.5 14 5 12 6.500zM12 6.500V20"/>',
  note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  chat: '<path d="M4 5.500h16v11H11l-4.5 3.500v-3.500H4z"/><path d="M8.5 9.500h7M8.5 12.500h4"/>',
  path: '<path d="M6 21c0-5 12-4 12-9.500S7 8 7 3"/><circle cx="18" cy="5" r="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  type: '<path d="M4 18 9 6l5 12M5.7 14h6.600M15.5 18l2.7-6.500L21 18M16.4 16h3.7"/>',
  stage: '<path d="M4 5h16v11H4zM12 16v4M8 20h8"/>',
  mark: '<path d="M7 4h10v16l-5-3.800L7 20z"/>', pen: '<path d="m5 19 1-4L16.5 4.500l3 3L9 18z"/>',
  card: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="m5 16 4.5-4 3.5 3 2.5-2 4 3.5"/><circle cx="15.5" cy="9.5" r="1.3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.500l4 4M6 12v7h12v-7"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m14.5 5-7 7 7 7"/>', right: '<path d="m9.5 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>', check: '<path d="m5 12.5 4.5 4.500L19 7.5"/>',
  heart: '<path d="M12 20C5 15.5 3.5 12 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 3-1.5 6.5-8.5 11z"/>',
  moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>', flame: '<path d="M12 21c-4 0-6-2.7-6-6 0-4 4-6 4.5-11C14 6 18 10 18 15c0 3.3-2 6-6 6z"/>',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

let toastT;
export function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600);
}

// ── 시트 / 전체 화면 창 ── 뒤로가기로 닫히고, 닫으면 원래 자리로 초점이 돌아간다.
let current = null;
export function openSheet(html, { full = false, label = "", onClose, cls = "" } = {}) {
  closeSheet(true);
  const back = document.activeElement, o = $("#overlay");
  o.innerHTML = `<div class="scrim" data-a="close"></div><section class="sheet ${full ? "full" : ""} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${full ? "" : '<div class="grab"></div>'}<div class="sheet-in">${html}</div></section>`;
  o.classList.add("on");
  document.body.classList.add("locked");
  for (const id of ["#main", "#tabs", "#pill"]) $(id).inert = true;
  current = { back, onClose };
  if (!history.state?.sheet) history.pushState({ sheet: 1 }, "");
  const el = $(".sheet", o);
  el.focus({ preventScroll: true });
  if (!full) dragToClose(el);
  return el;
}
export function closeSheet(instant) {
  if (!current) return false;
  const { back, onClose } = current;
  current = null;
  const o = $("#overlay");
  document.body.classList.remove("locked");
  for (const id of ["#main", "#tabs", "#pill"]) $(id).inert = false;
  onClose?.();
  o.classList.remove("on");
  if (instant || calm()) o.innerHTML = "";
  else { const old = [...o.children]; o.classList.add("off"); setTimeout(() => { old.forEach((n) => n.remove()); o.classList.remove("off"); }, 240); }
  if (back?.isConnected) back.focus({ preventScroll: true });
  return true;
}
export const sheetOpen = () => !!current;
// 사용자가 닫을 때. 창을 열며 쌓은 방문 기록을 함께 걷어낸다.
export function dismiss() { if (history.state?.sheet) history.back(); else closeSheet(); }
addEventListener("popstate", () => { if (current && !history.state?.sheet) closeSheet(); });

function dragToClose(el) {
  let y0 = null, dy = 0;
  const g = $(".grab", el);
  g.addEventListener("pointerdown", (e) => { y0 = e.clientY; g.setPointerCapture(e.pointerId); el.style.transition = "none"; });
  g.addEventListener("pointermove", (e) => { if (y0 !== null) { dy = Math.max(-20, e.clientY - y0); el.style.transform = `translateY(${dy}px)`; } });
  const end = () => { if (y0 === null) return; y0 = null; el.style.transition = ""; el.style.transform = ""; if (dy > 90) dismiss(); dy = 0; };
  g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
}

// ── 탄성 오버스크롤 ── iOS는 기본 동작이 이미 고무줄이라 건드리지 않는다.
export function rubberBand(scroller, content) {
  if (CSS.supports("-webkit-touch-callout", "none") || !matchMedia("(pointer: coarse)").matches) return;
  let y0 = 0, pull = 0, on = false;
  scroller.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; pull = 0; on = false; content.style.transition = "none"; }, { passive: true });
  scroller.addEventListener("touchmove", (e) => {
    if (e.touches.length > 1 || calm()) return;
    const y = e.touches[0].clientY, d = y - y0;
    const top = scroller.scrollTop <= 0 && d > 0, bottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1 && d < 0;
    if (!top && !bottom) { if (on) content.style.transform = ""; on = false; y0 = y; return; }
    if (!on && Math.abs(d) < 6) return;
    on = true;
    if (e.cancelable) e.preventDefault();
    const h = scroller.clientHeight; // UIScrollView와 같은 감쇠식
    pull = Math.sign(d) * (1 - 1 / (Math.abs(d) * 0.55 / h + 1)) * h;
    content.style.transform = `translate3d(0,${pull}px,0)`;
  }, { passive: false });
  const end = () => { content.style.transition = "transform .55s cubic-bezier(.22,1,.36,1)"; content.style.transform = ""; on = false; };
  scroller.addEventListener("touchend", end); scroller.addEventListener("touchcancel", end);
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast("복사했어요"); } catch { toast("복사하지 못했어요. 길게 눌러 복사해 주세요"); }
}
