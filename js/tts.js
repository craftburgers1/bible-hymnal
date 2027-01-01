// 읽어주기. 기기에 들어 있는 한국어 음성(Web Speech API)만 쓴다. 서버도 내려받는 것도 없다.
// 화면에 있는 글을 그대로 읽으므로 성경 본문은 바뀌지 않는다. 한 번에 한 곳만 읽는다.
import { S, save } from "./store.js";
import { $, $$, icon, toast } from "./ui.js";

export const RATES = [0.8, 1, 1.2];
export const NO_VOICE = "이 기기 브라우저에서는 음성 읽기를 지원하지 않아요";
const synth = globalThis.speechSynthesis;

// 크롬은 긴 말을 15초쯤에서 멈춘다. 문장 끝, 없으면 낱말 사이에서 나눠 차례로 읽는다.
export function splitText(text, max = 70) {
  const out = [];
  let cur = "";
  for (const w of text.trim().split(/\s+/).filter(Boolean)) {
    if (cur && cur.length + 1 + w.length > max) { out.push(cur); cur = ""; }
    cur = cur ? `${cur} ${w}` : w;
    if (/[.?!…]["'”’)]*$/.test(w)) { out.push(cur); cur = ""; }
  }
  if (cur) out.push(cur);
  return out;
}
// "시편 23:1-3"은 시각이나 비율로 읽히기 쉬워 말로 풀어 읽는다.
export const sayRef = (s) => s.trim().replace(/^(.+) (\d+):(\d+)(?:-(\d+))?$/, (_, n, c, v, to) => `${n} ${c}${n === "시편" ? "편" : "장"} ${v}절${to ? `에서 ${to}절` : ""}`);

// ── 음성 ──
export const koVoices = (list = synth?.getVoices() || []) => list.filter((v) => /^ko\b/i.test(v.lang.replace("_", "-")));
const voice = () => { const l = koVoices(); return l.find((v) => v.voiceURI === S.set.voice) || l.find((v) => v.localService) || l[0]; };
// 처음에는 음성 목록이 늦게 오는 브라우저가 있다.
export async function ready() {
  if (!synth || !globalThis.SpeechSynthesisUtterance) return false;
  if (!synth.getVoices().length) await new Promise((ok) => { synth.addEventListener?.("voiceschanged", ok, { once: true }); setTimeout(ok, 1200); });
  return !!voice();
}
synth?.getVoices();

// ── 재생 ── 일시정지는 멈춘 토막을 기억했다가 다시 읽는다. 안드로이드의 pause()는 정지가 되어 버리기 때문이다.
const HOOKS = {}; // 화면별로 더 할 일: { items, onItem, onEnd, onStop }
export const hook = (id, h) => { HOOKS[id] = h; };
let now = null, turn = 0, timer = 0, utter, lock;

function halt() { turn++; clearTimeout(timer); synth?.cancel(); }
function awake(on) { // 읽는 동안 화면이 꺼지면 소리도 멎는 휴대폰이 많다
  if (on && !lock) { const p = lock = navigator.wakeLock?.request("screen").catch(() => null); p?.then((l) => { if (lock !== p) l?.release(); else l?.addEventListener("release", () => { if (lock === p) lock = null; }); }); }
  else if (!on && lock) { const p = lock; lock = null; p.then((l) => l?.release()); }
}
async function speak() {
  const s = now, my = ++turn;
  if (s?.state !== "play") return;
  const it = s.items[s.i];
  if (!it) {
    const more = await HOOKS[s.id]?.onEnd?.();
    if (now !== s) return;
    if (!more?.length) return stop();
    Object.assign(s, { items: more, i: 0, p: 0 });
    return speak();
  }
  if (!s.p) HOOKS[s.id]?.onItem?.(it);
  const u = utter = new SpeechSynthesisUtterance(it.parts[s.p]); // 변수에 잡아 두지 않으면 도중에 사라져 끝난 줄을 모른다
  u.voice = voice(); u.lang = "ko-KR"; u.rate = S.set.rate;
  u.onend = () => { if (my !== turn) return; if (++s.p >= it.parts.length) { s.i++; s.p = 0; } speak(); };
  u.onerror = (e) => { if (my !== turn) return; stop(); if (!/interrupted|canceled/.test(e.error)) toast("음성을 재생하지 못했어요. 잠시 뒤 다시 눌러 주세요"); };
  synth.speak(u);
}
function again() { halt(); timer = setTimeout(speak, 80); } // cancel 직후의 speak를 삼키는 브라우저가 있다
export const packItems = (list) => list.map((x) => ({ ...x, parts: splitText(x.text) })).filter((x) => x.parts.length);

function start(id, items) {
  const busy = synth.speaking || synth.pending;
  stop();
  if (!items.length) return;
  now = { id, items, i: 0, p: 0, state: "play" };
  awake(true); paint();
  if (busy) again(); else speak(); // 아이폰은 첫 소리가 누른 그 순간에 나야 한다
}
export function stop() {
  if (!now) return;
  const { id } = now;
  now = null;
  halt(); awake(false);
  HOOKS[id]?.onStop?.();
  paint();
}
function pause() { if (now?.state !== "play") return; now.state = "pause"; halt(); awake(false); paint(); }
function resume() { now.state = "play"; awake(true); paint(); speak(); }
export const playing = (id) => now?.id === id;
export function setRate(r) { S.set.rate = r; save(); if (now?.state === "play") again(); paint(); }
export const nextRate = () => setRate(RATES[(RATES.indexOf(S.set.rate) + 1) % RATES.length]);
export function setVoice(uri) { S.set.voice = uri; save(); if (now?.state === "play") again(); }

// ── 단추 ── data-l은 읽는 곳의 이름, data-r은 읽을 글이 있는 자리
export const listenBtn = (id, where, label = "듣기") => `<div class="lsn" data-l="${id}" data-r="${where}" data-t="${label}"><button class="lbtn" data-a="listen">${icon("sound")}<span>${label}</span></button><button class="lbtn lx" data-a="unlisten" aria-label="읽기 정지" hidden>${icon("stop")}</button></div>`;
const collect = (where) => $$(where).map((e) => {
  if (e.matches(".ref,.s-ref")) return { text: sayRef(e.textContent) };
  return { text: e.matches(".opts button") ? `${[...e.parentNode.children].indexOf(e) + 1}번, ${e.textContent}.` : e.textContent };
});
export async function listen(btn) {
  const box = btn.closest(".lsn"), id = box.dataset.l;
  if (now?.id === id) return now.state === "play" ? pause() : resume();
  if (!voice() && !(await ready())) return toast(NO_VOICE);
  if (box.isConnected) start(id, packItems(HOOKS[id]?.items?.() || collect(box.dataset.r)));
}
// 읽는 도중 이어질 글이 생겼을 때(말씀 카드를 뒤집었을 때) 한 번만 덧붙인다
export function follow(id, where) { if (now?.id === id && !now.more) { now.more = true; now.items.push(...packItems(collect(where))); } }

// 화면을 다시 그린 뒤에도 불러 단추와 하이라이트를 지금 상태에 맞춘다.
export function paint() {
  for (const b of $$(".lsn")) {
    const st = now?.id === b.dataset.l ? now.state : "", [main, x] = b.children, t = st === "play" ? "일시정지" : st ? "계속" : b.dataset.t;
    main.innerHTML = `${icon(st === "play" ? "pause" : st ? "play" : "sound")}<span>${t}</span>`;
    main.setAttribute("aria-label", t);
    x.hidden = !st; b.classList.toggle("on", !!st);
  }
  for (const r of $$(".rate")) { r.textContent = `${S.set.rate.toFixed(1)}배`; r.setAttribute("aria-label", `읽는 속도 ${S.set.rate.toFixed(1)}배, 누르면 바뀌어요`); }
}
export function sync() {
  if (!now) return;
  if (!$(`.lsn[data-l="${now.id}"]`)) return stop();
  paint();
  const it = now.items[now.i];
  if (it) HOOKS[now.id]?.onItem?.(it, true);
}
// 앱을 벗어나면 소리를 멈춘다. 잠시 다른 앱에 다녀온 것이면 '계속'으로 이어 들을 수 있다.
globalThis.addEventListener?.("pagehide", stop);
globalThis.document?.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
