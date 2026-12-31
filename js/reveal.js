// 말씀이 스르르 펼쳐지는 등장 연출.
// 최종 화면을 먼저 다 깔아 두고 투명도·흐림·위치만 움직인다. 그래서 줄바꿈과 높이가 변하지 않는다.
import { $, calm } from "./ui.js";

const EASE = "cubic-bezier(.22,1,.36,1)";
export const WAIT = 400, WORD = 700;
// 시간표(ms). words: 첫 구절의 낱말 수, rest: 그 뒤에 차례로 올라올 덩어리 수
export function schedule(words, rest) {
  const step = Math.min(60, 1400 / Math.max(1, words)), first = WAIT + 450;
  const textEnd = first + step * (words - 1) + WORD, gap = Math.min(60, 400 / Math.max(1, rest)), restAt = textEnd - 150;
  return { step, first, textEnd, gap, restAt, end: restAt + gap * Math.max(0, rest - 1) + 400 };
}

let stop = null;
export const finishReveal = () => stop?.();

export function reveal(box) {
  finishReveal();
  const art = box && $(".answer", box), scr = art && $(".verse .scr", art);
  if (!scr || calm() || !art.animate) return;
  const verse = scr.closest(".verse"), text = scr.textContent, anims = [];
  const words = text.split(" ").map((w) => Object.assign(document.createElement("span"), { className: "rw", textContent: w }));
  scr.replaceChildren(...words.flatMap((w, i) => (i ? [" ", w] : [w])));

  const after = (el) => { const l = []; while ((el = el.nextElementSibling)) l.push(el); return l; };
  const rest = [...after(verse), ...after(art)], t = schedule(words.length, rest.length);
  const show = (el, delay, duration, y = 8, blur = 6) => anims.push(el.animate(
    [{ opacity: 0, filter: `blur(${blur}px)`, transform: `translateY(${y}px)` }, { opacity: 1, filter: "blur(0)", transform: "none" }],
    { delay, duration, easing: EASE, fill: "backwards" }));
  show($(".q", art), WAIT, 450);
  show($(".a", art), WAIT + 120, 500);
  show(verse, WAIT + 300, 500, 8, 0);
  words.forEach((w, i) => show(w, t.first + i * t.step, WORD, 9, 9));
  show($(".vfoot", verse), t.textEnd - 300, 500, 0, 0);
  rest.forEach((el, i) => show(el, t.restAt + i * t.gap, 400, 12, 4));

  const wait = document.createElement("p"), hint = document.createElement("p");
  wait.className = "rwait"; wait.innerHTML = "<i></i><i></i><i></i>마음에 맞는 말씀을 고르는 중…";
  hint.className = "rhint"; hint.textContent = "탭하면 바로 보기";
  wait.ariaHidden = hint.ariaHidden = "true";
  art.prepend(wait); document.body.append(hint);
  anims.push(wait.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: WAIT + 80, fill: "both" }));

  // 화면낭독기에는 다 나온 뒤 한 번만 알린다.
  box.setAttribute("aria-busy", "true");
  // 연출 중의 탭은 아직 안 보이는 단추를 누르지 않고 '바로 보기'로만 쓴다.
  const tap = (e) => { e.preventDefault(); e.stopPropagation(); finishReveal(); };
  const key = (e) => {
    const el = e.target;
    if ((e.key === "Enter" || e.key === " ") && !e.repeat && (el === document.body || el.id === "main" || box.contains(el) || el.matches('[data-a="demo"][aria-pressed="true"]'))) tap(e);
  };
  box.addEventListener("click", tap, true);
  document.addEventListener("keydown", key, true);
  const timer = setTimeout(finishReveal, t.end);
  stop = () => {
    stop = null;
    clearTimeout(timer);
    anims.forEach((a) => a.cancel());
    scr.textContent = text;
    wait.remove(); hint.remove();
    box.removeEventListener("click", tap, true);
    document.removeEventListener("keydown", key, true);
    box.removeAttribute("aria-busy");
  };
}
