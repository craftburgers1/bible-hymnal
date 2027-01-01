export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.800V4.800C17 4.5 14 5 12 6.500zM12 6.500V20"/>',
  note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  people: '<circle cx="9" cy="8" r="3.300"/><path d="M2.800 19.500c.300-3.700 2.800-5.900 6.200-5.900s5.900 2.200 6.200 5.900M15.600 4.900a3.300 3.300 0 0 1 0 6.200M17.600 14c2.100.700 3.400 2.600 3.600 5.500"/>',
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
  moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>', flame: '<path d="M12 21.500c-4 0-6.500-2.800-6.500-6.300 0-2.700 1.400-4.400 2.700-6 .4 1.200 1.100 2 2 2.400C10 8 11.400 5 14 2.800c-.2 3 1 4.600 2.400 6.500 1.300 1.700 2.100 3.300 2.100 5.700 0 3.700-2.500 6.500-6.500 6.500z"/><path d="M12 21.500c-1.900 0-3-1.300-3-3 0-1.900 1.600-2.900 2.700-4.700 1.600 1.600 3.300 2.800 3.300 4.800 0 1.700-1.100 2.900-3 2.900z"/>',
  rise: '<path d="M3.500 18h17M6.500 18a5.500 5.500 0 0 1 11 0M12 5v3.500M5 9.500l2 2M19 9.500l-2 2"/>',
  pray: '<path d="M12 3.500V18M12 3.500c-1.400 0-2 1-2.100 2.700L9.500 12 5.500 16.500l4 4L12 18M12 3.500c1.400 0 2 1 2.100 2.700l.4 5.800 4 4.500-4 4L12 18"/>',
  quiz: '<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.200.9-1.200 1.800M12 16.600v.1"/>',
  scroll: '<path d="M7.500 5h11v12a3 3 0 0 1-3 3h-9a2 2 0 0 0 2-2V6.500a1.500 1.500 0 0 0-3 0V9h3M11.500 9.500h4M11.500 13h4"/>',
  sound: '<path d="M5 9.500v5h3.300L13 18.500v-13L8.300 9.500zM16 9a4 4 0 0 1 0 6M18.400 6.500a8 8 0 0 1 0 11"/>',
  pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="M8.500 5.500v13L19 12z"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4M12 5V3.500"/>',
  cal: '<rect x="4" y="5.500" width="16" height="14" rx="3"/><path d="M4 10h16M8.500 3.500V7M15.500 3.500V7"/>',
  gear: '<path d="M10.3 5.6L10.5 3.2L13.5 3.2L13.7 5.6L15.3 6.3L17.1 4.7L19.3 6.9L17.7 8.7L18.4 10.3L20.8 10.5L20.8 13.5L18.4 13.7L17.7 15.3L19.3 17.1L17.1 19.3L15.3 17.7L13.7 18.4L13.5 20.8L10.5 20.8L10.3 18.4L8.7 17.7L6.9 19.3L4.7 17.1L6.3 15.3L5.6 13.7L3.2 13.5L3.2 10.5L5.6 10.3L6.3 8.7L4.7 6.9L6.9 4.7L8.7 6.3z"/><circle cx="12" cy="12" r="2.9"/>',
  seed: '<path d="M15.600 4.700c2 4.200.3 8.600-4.800 10.300-3-4.500-1.400-9 4.800-10.300zM10.800 15c1-3.200 2.200-5.600 3.600-7.500M4.500 19h15"/>',
  flower: '<path d="M12 7.300c-2.100-2.300-1.400-4.900 0-4.900s2.100 2.600 0 4.900z" transform="rotate(0 12 9)"/><path d="M12 7.300c-2.100-2.300-1.400-4.900 0-4.900s2.100 2.600 0 4.900z" transform="rotate(72 12 9)"/><path d="M12 7.300c-2.100-2.300-1.400-4.900 0-4.900s2.100 2.600 0 4.900z" transform="rotate(144 12 9)"/><path d="M12 7.300c-2.100-2.300-1.400-4.900 0-4.900s2.100 2.600 0 4.900z" transform="rotate(216 12 9)"/><path d="M12 7.300c-2.100-2.300-1.400-4.900 0-4.900s2.100 2.600 0 4.900z" transform="rotate(288 12 9)"/><circle cx="12" cy="9" r="1.700"/><path d="M12 15v6.500M12 19.500c-2.500 0-4-1-4.600-3M12 18.500c2 0 3.300-.8 3.900-2.400"/>',
  fruit: '<circle cx="8.300" cy="10.500" r="2.300"/><circle cx="12.900" cy="10.500" r="2.300"/><circle cx="17.200" cy="11.200" r="2.100"/><circle cx="10.600" cy="14.500" r="2.300"/><circle cx="15" cy="14.700" r="2.200"/><circle cx="12.800" cy="18.600" r="2.300"/><path d="M12.500 8.200c0-2 .8-3.800 2.500-5M13 5.800C10.500 3.200 7.500 3 5.300 4.600c1.700 2.400 4.700 3 7.700 1.200z"/>',
  tree: '<path d="M12 21v-8M12 16.800l3.200-2.800M12 3c-2.700 0-4.400 1.700-4.500 3.700C5.300 7 4 8.700 4 10.700 4 13 5.800 14.500 8 14.500h8c2.200 0 4-1.500 4-3.800 0-2-1.300-3.700-3.500-4C16.400 4.700 14.700 3 12 3zM8 21h8"/>',
  lock: '<rect x="6" y="11" width="12" height="9" rx="2.500"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
  user: '<circle cx="12" cy="8.500" r="3.800"/><path d="M5 20c.6-4 3.300-6 7-6s6.400 2 7 6"/>',
  gift: '<path d="M4.500 11v8.500h15V11M3.500 8h17v3h-17zM12 8v11.500M12 8C7.500 8 6.500 3.500 9 3.500c2 0 3 2.500 3 4.500zM12 8c4.500 0 5.500-4.500 3-4.500-2 0-3 2.500-3 4.500z"/>',
  // 열두 마음. 표정 대신 마음의 모양을 선으로
  anger: '<path d="M13.500 3 6 13.500h5L10.500 21 18 10.500h-5z"/>',
  anxiety: '<path d="M3 8c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 13c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 18c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',
  fear: '<path d="M3 12c2.800-4.700 5.800-7 9-7s6.200 2.300 9 7c-2.800 4.700-5.800 7-9 7s-6.200-2.300-9-7z"/><circle cx="12" cy="12" r="3"/>',
  sad: '<path d="M12 3.500c4 5 6 8.200 6 11a6 6 0 0 1-12 0c0-2.800 2-6 6-11zM9 15a3 3 0 0 0 2.500 2.800"/>',
  lonely: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="2.500 3.200"/><circle cx="12" cy="12" r="2"/>',
  tired: '<path d="M5 10h11v4.500a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11.500h1.300a2.400 2.400 0 0 1 0 4.800H16M8.500 4c-1 1.200 1 1.800 0 3M12.500 4c-1 1.200 1 1.800 0 3"/>',
  guilt: '<path d="M12 20C5 15.500 3.500 12 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 3-1.500 6.500-8.500 11zM12 7l-2 4 3.500 2.200L12 17"/>',
  peace: '<path d="M4.500 19.500C8 13 12 8.500 19.500 4.500M9.500 13.500c-3.500.3-5-1.300-5-4.500 3.300 0 5 1.300 5 4.500zM13.500 9.500C10.500 8.500 10 6.500 11 4c2.600 1.300 3.600 3 2.500 5.500zM11.500 12c1.300-2.800 3.500-3.300 6.500-2-1.500 3-3.700 3.600-6.500 2z"/>',
  sprout: '<path d="M12 20.500v-8M12 12.500c0-4-2.800-6.500-7.500-6.500 0 4.300 2.800 6.500 7.500 6.500zM12 15c0-3.300 2.500-5.300 7.500-5.300 0 3.600-3 5.300-7.500 5.300z"/>',
  hope: '<path d="m12 3 2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/>',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

let toastT;
export function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), Math.max(2600, msg.length * 85));
}

// ── 시트 / 전체 화면 창 ── 뒤로가기로 닫히고, 닫으면 원래 자리로 초점이 돌아간다.
let current = null;
export function openSheet(html, { full = false, label = "", onClose, cls = "" } = {}) {
  closeSheet(true);
  const back = document.activeElement, o = $("#overlay");
  o.innerHTML = `<div class="scrim" data-a="close"></div><section class="sheet ${full ? "full" : ""} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${full ? "" : '<div class="grab"></div>'}<div class="sheet-in">${html}</div></section>`;
  o.classList.add("on");
  document.body.classList.add("locked");
  for (const id of ["#main", "#tabs"]) $(id).inert = true;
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
  for (const id of ["#main", "#tabs"]) $(id).inert = false;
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
export async function copyText(t, done = "복사했어요") {
  try { await navigator.clipboard.writeText(t); toast(done); return true; } catch { toast("복사하지 못했어요. 길게 눌러 복사해 주세요"); return false; }
}
