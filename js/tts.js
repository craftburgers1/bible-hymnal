// 읽어주기. 기본은 기기 안에서 도는 풀잎TTS(pulip.js), 예비는 기기에 든 한국어 음성(Web Speech API)이다. 서버로 보내는 것은 없다.
// 화면에 있는 글을 그대로 읽으므로 성경 본문은 바뀌지 않는다. 한 번에 한 곳만 읽는다.
import { S, save } from "./store.js";
import { $, $$, icon, toast } from "./ui.js";
import * as P from "./pulip.js";

export const RATES = [0.7, 0.85, 1, 1.15];
export const rateText = (r = S.set.rate) => `${Number.isInteger(r) ? r.toFixed(1) : r}배`;
export const NO_VOICE = "이 기기 브라우저에서는 음성 읽기를 지원하지 않아요";
const synth = globalThis.speechSynthesis;

// 글을 숨 쉬는 마디로 나눠 차례로 읽는다. 음성 모델은 띄어쓰기를 쉬지 않고 이어 읽으므로 마디 사이에 쉼을 넣어야 알아듣기 쉽다.
// 개역한글에는 문장부호가 거의 없어 어절 끝의 어미를 보고 끊는다. 그래도 길면 가운데에 가까운 조사 뒤에서 나눈다. 글자는 바꾸지 않는다.
const END = /[.?!…]["'”’)」\]]*$/, COMMA = /[,;:]["'”’)」\]]*$/;
// 말을 잇는 어미와, 끝소리만 같은 말("천사, 열매, 여리고, 앞에서"). 뒤돌아보기 정규식은 오래된 사파리에서 앱 전체를 멈추므로 쓰지 않는다.
const LINK = /[가-힣](고|며|니|면|매|되|사|라|[으이거자하]나|서|여|[이니리자시]요|는데|[은한인]데|즉|므로|기에|지만|듯이|같이|처럼|밖에|후에|때에|중에|거든|라도|든지|도록|고자)$|(^|\s)가라사대$/;
const NOUN = /(여리고|창고|경고|과고|충고|어머니|할머니|주머니|사면|지면|수면|자매|열매|새매|천사|제사|용사|군사|바사|학사|감사|아사|후사|수사|여기사|가지사|모압사|나라|올라|사라|스라|브라|에서|께서|로서|게서)$|(^|\s)하나$/;
const FINAL = /([니지찌더리노로]라|[찌지]어다|[도로]다|[니나]이다|소서|거늘)$/; // 말을 맺는 어미
const isLink = (x) => FINAL.test(x) || (LINK.test(x) && !NOUN.test(x));
const QUOTE = /^(칭?하(?!나(?!이)|늘|물|란|갈|루|만|솔)|함이|할찌|있|계시)/; // "있으라 하시매", "밤이라 칭하시니라", "하고 있는"은 한마디로 붙여 읽는다
// 마디 뒤의 쉼(초). 마디 끝이 무엇으로 끝났는지로 정한다.
export const restAfter = (part) => (END.test(part) || FINAL.test(part) ? 0.8 : COMMA.test(part) || isLink(part) ? 0.52 : 0.38);
// 긴 마디를 나누기 좋은 자리일수록 작은 값. 꾸미는 말(-의, -는)이나 목적어 뒤는 피한다.
const SEAM = [[/(것|자|들|님|희)[은는]$|^이는$/, 0], [/(께서|에서|에게|으로|까지|부터|대로|에|[^트]도)$|[펴켜쳐]$/, 1], [/[와과로]$/, 3], [/(의|는|은|한|할|된|될|신|던|온|그|저|이|각|모든|큰|곧|너희|우리|내|네)$/, 20], [/[을를]$/, 12], [/가$/, 5]];
const adnominal = (w) => /[가-힣]$/.test(w) && [4, 8].includes((w.charCodeAt(w.length - 1) - 0xac00) % 28); // "멘, 아는, 미칠"처럼 ㄴ·ㄹ 받침으로 뒷말을 꾸미는 꼴
const len = (l) => l.join(" ").length;
function halve(ws, max) {
  if (len(ws) <= max) return [ws.join(" ")];
  let at = 0, best = Infinity;
  for (let i = 1; i < ws.length; i++) {
    const l = len(ws.slice(0, i)), r = len(ws.slice(i)), w = ws[i - 1];
    const cost = Math.abs(l - r) / 2 + (isLink(w) ? 0 : SEAM.find(([re]) => re.test(w))?.[1] ?? (adnominal(w) ? 20 : 9)) + (Math.min(l, r) < 6 ? 30 : 0) + (QUOTE.test(ws[i]) || /^(함께|같은|한|예수)$|^(그리스도|때|것|줄)/.test(ws[i]) ? 12 : 0);
    if (cost < best) { best = cost; at = i; }
  }
  return at ? [...halve(ws.slice(0, at), max), ...halve(ws.slice(at), max)] : [ws.join(" ")];
}
export function splitText(text, max = 24) {
  const ws = text.trim().split(/\s+/).filter(Boolean), out = [];
  let cur = [];
  ws.forEach((w, i) => {
    cur.push(w);
    const last = i === ws.length - 1, comma = COMMA.test(w), ending = comma || (isLink(w) && !QUOTE.test(ws[i + 1]));
    if (!last && !END.test(w) && !ending) return;
    // "공허하며", "되니라"처럼 짧은 말은 앞 마디에 붙인다. 앞이 없거나 자리가 없으면 뒷말과 잇는다("떡과, 물과,").
    if (len(cur) < (comma ? 7 : 6) && !END.test(w)) {
      const prev = out.at(-1);
      if (prev && !(END.test(prev) || FINAL.test(prev)) && !/^(보라|어찌하여)$|(처럼|같이)$/.test(w) && !/(되|가라사대)$/.test(prev) && (last || (!comma && prev.length + 1 + len(cur) <= max))) cur.unshift(...out.pop().split(" "));
      else if (!last) return;
    }
    out.push(...halve(cur, max)); cur = [];
  });
  return out;
}
// 숫자를 한자어로: 119 → 백십구. "3장"을 "세 장", "119편"을 "1열아홉 편"으로 읽는 일을 막는다.
const sino = (n) => [...String(+n)].map((d, i, a) => { const u = a.length - 1 - i; return d === "0" ? "" : (d === "1" && u ? "" : "영일이삼사오육칠팔구"[d]) + ["", "십", "백", "천"][u]; }).join("") || "영";
export const spoken = (t) => t.replace(/\d{1,4}(?=\s*[장편절])/g, (n) => sino(n)).replace(/[\d.,:]+/g, (n) => (/^\d{3,4}$/.test(n) ? sino(n) : n));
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
let finish; // 한 화면이나 한 장을 끝까지 읽었을 때 부를 일
export const onFinish = (f) => { finish = f; };
let now = null, turn = 0, timer = 0, utter, lock;
let ctx, src, plain = false; // plain: 풀잎TTS를 못 쓸 때 이번 방문 동안만 기기 음성으로
const neural = () => S.set.engine === "pulip" && !plain;

function halt() {
  turn++; clearTimeout(timer);
  if (src) { src.onended = null; src.stop(); src = null; }
  P.drop();
  if (now && !now.neural) synth?.cancel();
}
// 브라우저는 누른 그 순간에만 소리를 열어 준다. 아이폰은 무음 스위치가 켜져 있어도 들리게 재생용으로 알린다.
function unlock() {
  if (!ctx) { ctx = new AudioContext(); ctx.onstatechange = () => { if (ctx.state === "interrupted") pause(); }; }
  session("playback"); ctx.resume().catch(() => {});
}
const session = (type) => { if (navigator.audioSession) try { navigator.audioSession.type = type; } catch { /* 모르는 값이면 그대로 둔다 */ } };
function awake(on) { // 읽는 동안 화면이 꺼지면 소리도 멎는 휴대폰이 많다
  if (on && !lock) { const p = lock = navigator.wakeLock?.request("screen").catch(() => null); p?.then((l) => { if (lock !== p) l?.release(); else l?.addEventListener("release", () => { if (lock === p) lock = null; }); }); }
  else if (!on && lock) { const p = lock; lock = null; p.then((l) => l?.release()); }
}
async function speak() {
  const s = now, my = ++turn;
  if (s?.state !== "play") return;
  const it = s.items[s.i];
  if (!it) {
    if (!s.once) finish?.(s.id);
    const more = s.once ? null : await HOOKS[s.id]?.onEnd?.();
    if (now !== s) return;
    if (!more?.length) return stop();
    Object.assign(s, { items: more, i: 0, p: 0, far: false });
    return speak();
  }
  if (!s.p) HOOKS[s.id]?.onItem?.(it);
  const next = () => { if (my !== turn) return; src = null; s.rest = restAfter(it.parts[s.p]); if (++s.p >= it.parts.length) { s.i++; s.p = 0; s.rest = 0.95; } speak(); };
  if (s.neural) return voiceOf(s, it, my, next);
  const u = utter = new SpeechSynthesisUtterance(it.parts[s.p]); // 변수에 잡아 두지 않으면 도중에 사라져 끝난 줄을 모른다
  u.voice = voice(); u.lang = "ko-KR"; u.rate = S.set.rate;
  u.onend = next;
  u.onerror = (e) => { if (my !== turn) return; stop(); if (!/interrupted|canceled/.test(e.error)) toast("음성을 재생하지 못했어요. 잠시 뒤 다시 눌러 주세요"); };
  synth.speak(u);
}
async function voiceOf(s, it, my, next) {
  const late = setTimeout(() => { if (my === turn) { s.wait = true; paint(); } }, 150);
  let pcm;
  try {
    await fetchVoice();
    if (my !== turn) return;
    const job = P.take(it.parts[s.p], S.set.tone, S.set.rate);
    ahead(s);
    pcm = await job;
  } catch (e) {
    if (my !== turn) return;
    const { id, items, i, once } = s;
    stop();
    if (e.message === "cancel") return;
    console.warn("풀잎TTS:", e.message);
    offer(FAILED(), { id, items: items.slice(i), once });
    return;
  } finally {
    clearTimeout(late);
    if (s.wait) { s.wait = false; paint(); }
  }
  if (my !== turn) return;
  if (!pcm.length) return next();
  const buf = ctx.createBuffer(1, pcm.length, 24000);
  buf.copyToChannel(pcm, 0);
  src = ctx.createBufferSource();
  src.buffer = buf; src.connect(ctx.destination); src.onended = next;
  src.start(ctx.currentTime + (s.rest || 0.02)); // 절 사이 0.95초(다음 장 첫 절도), 절 안은 마디 끝에 따라 0.38~0.8초(restAfter). 막 누른 첫 소리만 바로
  s.rest = 0;
}
// 읽는 동안 다음 세 마디를 미리 만든다. 장의 끝이면 다음 장 첫 절까지.
function ahead(s) {
  const say = (t) => P.make(t, S.set.tone, S.set.rate);
  let { i, p } = s;
  for (let n = 0; n < 3; n++) {
    if (++p >= s.items[i].parts.length) { i++; p = 0; }
    if (!s.items[i]) {
      if (!s.far && !s.once) { s.far = true; HOOKS[s.id]?.ahead?.()?.then((t) => { if (t && now === s && s.far) say(splitText(spoken(t))[0]); }).catch(() => {}); }
      return;
    }
    say(s.items[i].parts[p]);
  }
}
function again() { halt(); timer = setTimeout(speak, 80); } // cancel 직후의 speak를 삼키는 브라우저가 있다
export const packItems = (list) => list.map((x) => ({ ...x, parts: splitText(spoken(x.text)) })).filter((x) => x.parts.length);

function start(id, items, once) {
  const busy = synth?.speaking || synth?.pending;
  stop();
  if (!items.length) return;
  now = { id, items, i: 0, p: 0, state: "play", once, neural: neural() };
  awake(true); paint();
  if (busy && !now.neural) again(); else speak(); // 아이폰은 첫 소리가 누른 그 순간에 나야 한다
}
// 한 곳을 읽는다. once면 거기서 끝나고 다음 장으로 넘어가지 않는다.
export async function play(id, items, once = false) {
  if (neural()) {
    if (!P.supported()) return offer("이 기기에서는 자연스러운 음성을 쓸 수 없어요. 휴대폰 기본 음성으로 읽을까요?", { id, items, once }, false);
    unlock();
  } else if (!voice() && !(await ready())) return toast(NO_VOICE);
  start(id, items, once);
}
export function stop() {
  if (ask) closeAsk();
  if (!now) return;
  const { id } = now;
  halt(); now = null; awake(false);
  ctx?.suspend(); session("auto");
  HOOKS[id]?.onStop?.();
  paint();
}
function pause() {
  if (now?.state !== "play") return;
  now.state = "pause"; awake(false);
  if (now.neural) ctx.suspend(); else halt(); // 풀잎TTS는 멈춘 그 자리에서, 기기 음성은 멈춘 토막의 처음에서 잇는다
  paint();
}
function resume() {
  now.state = "play"; awake(true); paint();
  if (now.neural) unlock();
  if (!src) speak();
}
export const playing = (id) => (id ? now?.id === id : !!now);
export function setRate(r) { S.set.rate = r; save(); change(); paint(); }
export const nextRate = () => setRate(RATES[(RATES.indexOf(S.set.rate) + 1) % RATES.length]);
export function setVoice(uri) { S.set.voice = uri; save(); change(); }
export function setTone(n) { S.set.tone = n; save(); change(); }
export function setEngine(e) { // 읽는 중이었으면 읽던 절부터 새 엔진으로 잇는다
  const s = now;
  stop(); S.set.engine = e; plain = false; save();
  if (s?.state === "play") play(s.id, s.items.slice(s.i), s.once);
}
function change() { if (now?.state === "play") again(); else if (now) halt(); } // 읽던 토막부터 새 속도·목소리로

// ── 음성 파일 ── 내려받는 동안 진행률을, 못 받으면 기본 음성으로 읽을지 묻는 쪽지를 띄운다. 설정 창이 열려 있으면 그 안에 보인다.
export const MB = `${(P.TOTAL / 1e6).toFixed(1)}MB`;
const FAILED = () => navigator.onLine === false ? "인터넷에 연결되지 않아 음성을 받지 못했어요. 휴대폰 기본 음성으로 읽을까요?" : "음성을 준비하지 못했어요. 휴대폰 기본 음성으로 읽을까요?";
let part = -1, ask = null; // part: 받은 비율(-1이면 받는 중이 아님), ask: 대답을 기다리는 읽을거리
export const loadingPart = () => part;
export function fetchVoice() {
  return P.load((n) => { part = n; paintLoad(); }).finally(() => { if (part >= 0) { part = -1; paintLoad(); } });
}
export const cancelLoad = () => { P.unload(); toast("내려받기를 멈췄어요"); };
const note = () => $("#vnote") || document.body.appendChild(Object.assign(document.createElement("section"), { id: "vnote", ariaLabel: "음성 준비" }));
function paintLoad() {
  const inSheet = $("#vfile");
  if (inSheet) { inSheet.dispatchEvent(new Event("paint")); if (!ask) $("#vnote")?.remove(); return; }
  if (part < 0) return void (ask || $("#vnote")?.remove());
  const n = note(), pc = Math.floor(part * 100);
  if (!$("progress", n)) n.innerHTML = `<p>자연스러운 음성을 준비하고 있어요 <b></b></p><progress max="100" aria-label="음성 내려받기"></progress><p class="fine">처음 한 번만 ${MB}를 받아요. 다음부터는 인터넷 없이도 들려요.</p><div class="two"><span></span><button class="btn soft" data-a="voice-cancel">취소</button></div>`;
  $("progress", n).value = pc; $("b", n).textContent = part < 1 ? `${pc}%` : "여는 중";
}
function offer(msg, what, retry = true) {
  ask = what;
  const n = note();
  n.innerHTML = `<p role="alert">${msg}</p><div class="two">${retry ? '<button class="btn soft" data-a="voice-retry">다시 시도</button>' : '<button class="btn soft" data-a="voice-no">닫기</button>'}<button class="btn" data-a="voice-plain">기본 음성으로 읽기</button></div>${retry ? '<button class="ic" data-a="voice-no" aria-label="닫기">' + icon("x") + "</button>" : ""}`;
}
export function closeAsk() { ask = null; $("#vnote")?.remove(); }
export function answer(usePlain) {
  const q = ask;
  closeAsk();
  if (usePlain) { if (P.supported()) plain = true; else { S.set.engine = "device"; save(); } }
  if (q) play(q.id, q.items, q.once);
}

// ── 단추 ── data-l은 읽는 곳의 이름, data-r은 읽을 글이 있는 자리
export const listenBtn = (id, where, label = "듣기") => `<div class="lsn" data-l="${id}" data-r="${where}" data-t="${label}"><button class="lbtn" data-a="listen">${icon("sound")}<span>${label}</span></button><button class="lbtn lx" data-a="unlisten" aria-label="읽기 정지" hidden>${icon("stop")}</button></div>`;
const collect = (where) => $$(where).map((e) => {
  if (e.matches(".ref,.s-ref")) return { text: sayRef(e.textContent) };
  return { text: e.matches(".opts button") ? `${[...e.parentNode.children].indexOf(e) + 1}번, ${e.textContent}.` : e.textContent };
});
export function listen(btn) {
  const box = btn.closest(".lsn"), id = box.dataset.l;
  if (now?.id === id) return now.state === "play" ? pause() : resume();
  play(id, packItems(HOOKS[id]?.items?.() || collect(box.dataset.r)));
}
// 읽는 도중 이어질 글이 생겼을 때(말씀 카드를 뒤집었을 때) 한 번만 덧붙인다
export function follow(id, where) { if (now?.id === id && !now.more) { now.more = true; now.items.push(...packItems(collect(where))); } }

// 화면을 다시 그린 뒤에도 불러 단추와 하이라이트를 지금 상태에 맞춘다.
export function paint() {
  for (const b of $$(".lsn")) {
    const st = now?.id === b.dataset.l ? now.state : "", [main, x] = b.children, t = st === "play" ? (now.wait ? "준비 중" : "일시정지") : st ? "계속" : b.dataset.t;
    main.innerHTML = `${icon(st === "play" ? "pause" : st ? "play" : "sound")}<span>${t}</span>`;
    main.setAttribute("aria-label", t);
    x.hidden = !st; b.classList.toggle("on", !!st); b.classList.toggle("wait", st === "play" && !!now.wait);
  }
  for (const r of $$(".rate")) { r.textContent = rateText(); r.setAttribute("aria-label", `읽는 속도 ${rateText()}, 누르면 바뀌어요`); }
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
