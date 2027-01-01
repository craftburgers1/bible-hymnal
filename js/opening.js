// 앱을 켤 때 한 번 펼쳐지는 말씀 화면. 앱은 뒤에서 그대로 준비되고, [아멘]을 누르면 걷힌다.
import { S } from "./store.js";
import { getJSON, refName } from "./data.js";
import { prayerOf, slotNow } from "./daily.js";
import { playChime } from "./push.js";
import { $, esc, calm } from "./ui.js";

const SEEN = "bh-opening";
export const seen = () => { try { return sessionStorage.getItem(SEEN) === "1"; } catch { return false; } };
// 어딘가로 바로 가려고 연 때(공유·초대 링크, 알림, 홈 화면 바로가기, 로그인 복귀)와 시작 화면이 먼저인 때에는 띄우지 않는다
export function shouldOpening({ gated, setting, seen, search = "", hash = "" }) {
  const q = new URLSearchParams(search);
  return !gated && setting && !seen && !["testimony", "ref", "state", "code", "error"].some((k) => q.has(k)) && !/^#\/(pray|testimony|ask|bible|hymns?)(?![a-z])/.test(hash) && !/^#.*\b(state|id_token|error)=/.test(hash);
}
// 낱말을 차례로 띄운다. 낱말 수와 상관없이 1.2초 안에 모두 펼쳐진다. 본문 글자와 띄어쓰기는 그대로다
export function verseHTML(t) {
  const w = t.split(" "), step = .5 / Math.max(1, w.length - 1);
  return w.map((x, i) => `<span style="animation-delay:${(.15 + i * step).toFixed(3)}s">${esc(x)}</span>`).join(" ");
}
export const openingHTML = (verse, ref) => `<div class="op-in" role="dialog" aria-modal="true" aria-label="오늘의 말씀" aria-describedby="op-v"><div class="op-c" id="op-v"><p class="op-t ${verse.length > 90 ? "long" : ""}">${verseHTML(verse)}</p><p class="op-r">${esc(ref)}</p></div><button class="op-b" data-a="opening-amen"><span aria-hidden="true">🙏</span> 아멘</button></div>`;

let el = null, finish = () => {};
export let done = Promise.resolve(); // 걷힌 뒤에 이어 할 일(알림 안내 등)이 기다린다
export function open(onClose) {
  try { sessionStorage.setItem(SEEN, "1"); } catch { /* 새로고침하면 다시 나올 수 있다 */ }
  done = new Promise((r) => { finish = () => { onClose(); r(); }; });
  el = document.createElement("div");
  el.id = "opening";
  el.innerHTML = openingHTML("", ""); // 말씀을 읽어 오는 동안에도 단추는 바로 듣는다
  document.body.append(el);
  for (const s of ["#main", "#tabs"]) $(s).inert = true;
  $(".op-b", el).focus({ preventScroll: true, focusVisible: false });
  playChime();
}
export async function fill() {
  if (!el) return;
  try {
    const v = prayerOf(await getJSON("data/devotional.json"), slotNow()?.k || "m");
    if (el) { el.innerHTML = openingHTML(v.t, refName(v.r)); $(".op-b", el).focus({ preventScroll: true, focusVisible: false }); }
  } catch { close(); } // 말씀이 없으면 빈 화면을 세워 두지 않는다
}
export function close(now = false) {
  if (!el) return;
  const x = el;
  el = null;
  for (const s of ["#main", "#tabs"]) $(s).inert = false;
  x.classList.add("bye"); x.inert = true;
  if (now || calm()) x.remove(); else setTimeout(() => x.remove(), 300);
  finish();
}
