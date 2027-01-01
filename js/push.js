// 아침·점심·저녁 말씀 알림. 브라우저 표준 Web Push만 쓴다. 보내는 일은 서버(functions의 sendDailyWordPush)가 한다.
// 구독 주소는 서버 저장에만 쓰고 화면이나 콘솔에 내지 않는다. 로그인 정보는 함께 보내지 않는다.
import { S, save, dayKey } from "./store.js";
import { FIREBASE, FUNCTIONS_REGION } from "./firebase-config.js";
import { icon } from "./ui.js";
import { getJSON } from "./data.js";
import { slotNow, prayerOf, fillName } from "./daily.js";

export const VAPID_PUBLIC_KEY = "BIk3EcSdUCD1L8aoW3UFdAyXxkIaZf-0IuA37Qe8UuoBuyIynYXvdidgy_d3lHx7n4aMB7W7LUD7FhQ1GdOavOs";
const API = `https://${FUNCTIONS_REGION}-${FIREBASE.projectId}.cloudfunctions.net`;
export const WHEN = { m: "아침", d: "점심", n: "저녁" };
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const LATER = 3 * 864e5; // [나중에]를 누르면 배너를 숨기는 동안

// ── 상태 ── unsupported 미지원, ios 홈 화면에 추가 전, default 묻기 전, denied 거부, on 켜짐, off 허용했지만 끔
export const stateOf = ({ ios, standalone, supported, permission, subscribed }) =>
  ios && !standalone ? "ios" : !supported ? "unsupported" : permission === "denied" ? "denied" : permission !== "granted" ? "default" : subscribed ? "on" : "off";
export const device = (ua = navigator.userAgent, touch = navigator.maxTouchPoints) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? "ios" : /SamsungBrowser/.test(ua) ? "samsung" : "chrome";
const short = (t) => t.replace(/^0/, "");
const chosen = (p) => Object.keys(WHEN).filter((k) => p.enabled[k]);
export const summary = (st, p) => st === "on" && chosen(p).length ? chosen(p).map((k) => `${WHEN[k]} ${short(p.times[k])}`).join(" · ") : "꺼짐";
export const showBanner = (st, p, now = Date.now()) => ["default", "ios", "off"].includes(st) && !(now < p.hide);
export const showIntro = (st, p) => st === "default" && !p.intro; // 아직 묻기 전이고 처음일 때만

let state, queue = Promise.resolve();
export const status = () => summary(state, S.push);
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
const subOf = async () => (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription();
export async function check() {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let subscribed = false;
  if (supported && Notification.permission === "granted") try { subscribed = !!(await subOf()); } catch { /* 구독을 읽지 못하면 꺼진 것으로 본다 */ }
  return state = stateOf({ ios: device() === "ios", standalone: navigator.standalone === true || matchMedia("(display-mode: standalone)").matches, supported, permission: supported && Notification.permission, subscribed });
}

// ── 서버 ──
async function post(name, body) {
  const r = await fetch(`${API}/${name}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok || !(await r.json()).ok) throw new Error(`HTTP ${r.status}`);
}
// 지금 고른 시각을 서버에 저장한다. 잇달아 바꿔도 마지막 것이 남도록 차례로 보낸다
export function sync() {
  return queue = queue.catch(() => {}).then(async () => {
    const sub = await subOf();
    if (!sub) return;
    S.push.synced = ""; save();
    const { endpoint, keys } = sub.toJSON(), { times, enabled } = S.push;
    await post("savePushToken", { subscription: { endpoint, keys }, times, enabled, name: S.name });
    S.push.synced = dayKey(); save();
  });
}
// 켜 둔 기기는 하루 한 번 다시 저장한다. 브라우저가 구독 주소를 바꾸거나 지난번 저장이 실패했을 때를 위해서다
export async function start() { if (await check() === "on" && S.push.synced !== dayKey()) sync().catch(() => {}); }

export async function turnOn() {
  await Notification.requestPermission(); // 아이폰은 누른 즉시 물어야 하므로 이 앞에서 기다리지 않는다
  if (Notification.permission !== "granted") return check();
  const reg = await within(navigator.serviceWorker.ready, 15000);
  const key = Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  try { await sync(); } catch (e) { await sub.unsubscribe().catch(() => {}); await check(); throw e; } // 서버가 모르면 켜진 것이 아니다
  return check();
}
export async function turnOff() {
  const sub = await subOf();
  if (sub) {
    await queue.catch(() => {});
    await post("removePushToken", { endpoint: sub.endpoint }).catch(() => {}); // 못 지워도 구독을 해지하면 서버가 다음 발송 때 정리한다
    await sub.unsubscribe();
  }
  S.push.synced = ""; later();
  return check();
}
export function later() { S.push.hide = Date.now() + LATER; save(); }
const ART = { m: "morning", d: "noon", n: "evening" };
// 앱 안에서 울리는 종소리. 막혀 있거나 이 형식을 모르는 브라우저면 조용히 지나간다
export function playChime() {
  if (!S.sound) return;
  try { const a = new Audio(new URL("assets/prayer_chime.ogg", location.href)); a.volume = .5; a.play().catch(() => {}); } catch { /* 소리 없이 */ }
}
export async function test() {
  playChime(); // 누른 바로 그때 울려야 브라우저가 막지 않는다
  const reg = await within(navigator.serviceWorker.ready, 15000), at = (p) => new URL(p, reg.scope).href;
  const k = slotNow()?.k || "m", p = prayerOf(await getJSON("data/devotional.json"), k); // 새벽에는 곧 올 아침 것으로
  // 서버가 보내는 알림(functions/push.js의 payloadOf)과 같은 모양
  await reg.showNotification(`${WHEN[k]} 기도 · 성경곁에`, { body: fillName(p.p, S.name), image: at(`assets/push-${ART[k]}.jpg`), actions: [{ action: "amen", title: "🙏 아멘" }, { action: "close", title: "닫기" }], renotify: true, vibrate: [200, 100, 200], icon: at("icons/icon-192.png"), badge: at("icons/icon-192.png"), lang: "ko", tag: "bh-word-test", data: { url: `./#/pray/${k}`, slot: k } });
}

// 안드로이드 앱(android-native/)의 홈 화면 기도 카드에 지금 설정을 건네는 주소
export const nativeCardUrl = ({ times, enabled, name, sound }) => `biblebyme://overlay?${[...Object.keys(WHEN).map((k) => `${k}=${times[k]}`), ...Object.keys(WHEN).map((k) => `e${k}=${+enabled[k]}`), `sound=${+sound}`, ...(name ? [`name=${encodeURIComponent(name)}`] : [])].join("&")}`;

// ── 화면 ──
export const banner = () => showBanner(state, S.push) ? `<section class="card pbn">${icon("bell")}<div class="grow"><h2>아침·점심·저녁 말씀 알림 받아보실래요?</h2><div class="two"><button class="btn" data-a="push-sheet">알림 켜기</button><button class="btn soft" data-a="push-later">나중에</button></div></div></section>` : "";
// 첫 실행 때 한 번만 여는 안내. 휴대폰의 권한 창은 이 단추를 눌렀을 때만 뜬다
export const wantIntro = () => showIntro(state, S.push);
export const introSeen = () => { S.push.intro = 1; save(); };
export const introHTML = () => `<div id="intro"><h2>아침 · 점심 · 저녁, 말씀을 전해드릴까요?</h2><p class="lead">하루 세 번(기본 06·12·21시) 짧은 기도를 보내드려요. 시간은 언제든 바꿀 수 있어요.</p><button class="btn wide" data-a="push-on">${icon("bell")}말씀 알림 받기</button><button class="btn soft wide" data-a="close">나중에</button></div>`;
export const introLater = () => { if (state === "default") later(); }; // 고르지 않고 닫았으면 오늘의 배너도 사흘 쉰다
export const row = () => `<button class="row" data-a="push-sheet"><span class="grow"><strong>아침·점심·저녁 말씀 알림</strong><small>${status()}</small></span>${icon("bell")}</button>`;

const ICS = `<button class="btn soft wide" data-a="ics">${icon("cal")}휴대폰 캘린더로 알림 받기 (.ics)</button>`;
const GUIDE = {
  chrome: ["안드로이드 크롬", ["주소창 왼쪽의 자물쇠(설정) 표시를 눌러요.", "[권한]이나 [사이트 설정]에서 [알림]을 눌러요.", "[허용]으로 바꾸고 이 화면으로 돌아와요."]],
  samsung: ["삼성인터넷", ["오른쪽 아래 메뉴(줄 세 개)에서 [설정]을 눌러요.", "[사이트 및 다운로드] → [사이트 알림]을 눌러요.", "이 앱의 주소를 찾아 알림을 켜고 돌아와요."]],
  ios: ["아이폰", ["아이폰의 [설정] 앱을 열고 [알림]을 눌러요.", "목록에서 [성경곁에]을 눌러요.", "[알림 허용]을 켜고 이 앱으로 돌아와요."]],
};
const guide = (k) => `<h3>${GUIDE[k][0]}</h3><ol class="how">${GUIDE[k][1].map((x) => `<li>${x}</li>`).join("")}</ol>`;
export function statusHTML(st, p, dev) {
  const names = chosen(p).map((k) => WHEN[k]).join("·"), ask = `<button class="btn wide" data-a="push-on">${icon("bell")}말씀 알림 받기</button>`;
  if (st === "on") return `<p class="pst" role="status">${names ? `오늘부터 ${names} 말씀이 도착해요.` : "지금은 모두 꺼 두셨어요. 받고 싶은 때를 켜 주세요."}</p><button class="btn soft wide" data-a="push-test">시험 알림 보내기</button><button class="btn ghost wide" data-a="push-off">알림 끄기</button>`;
  if (st === "default") return `<p class="pst">버튼을 누른 뒤 위쪽 창에서 [허용]을 눌러 주세요.</p>${ask}`;
  if (st === "off") return `<p class="pst">지금은 알림이 꺼져 있어요. 버튼을 누르면 다시 보내 드려요.</p>${ask}`;
  if (st === "denied") return `<p class="pst">알림이 막혀 있어요. 아래 순서대로 다시 허용해 주세요.</p>${guide(dev)}<details><summary>다른 휴대폰이나 브라우저를 쓰신다면</summary>${Object.keys(GUIDE).filter((k) => k !== dev).map(guide).join("")}<p class="fine">홈 화면에 추가한 앱이면 휴대폰 [설정] → [애플리케이션] → [성경곁에] → [알림]에서 켜 주세요.</p></details><button class="btn wide" data-a="push-check">다시 확인하기</button>${ICS}`;
  if (st === "ios") return `<p class="pst">아이폰은 먼저 [공유 → 홈 화면에 추가]를 해야 알림이 와요.</p><p class="fine">추가한 뒤 홈 화면의 ‘성경곁에’을 열고 이 화면으로 다시 들어와 주세요.</p>${ICS}`;
  return `<p class="pst">이 브라우저에서는 알림을 보낼 수 없어요.</p>${ICS}`;
}
export const sheetHTML = () => `<h2>아침·점심·저녁 말씀 알림</h2><p class="lead">하루 세 번, 짧은 기도를 보내 드려요.</p>
  <div class="slots3">${Object.entries(WHEN).map(([k, n]) => `<div class="row"><span class="grow">${n}</span><select data-push="${k}" aria-label="${n} 알림 시각">${TIMES.map((t) => `<option value="${t}"${t === S.push.times[k] ? " selected" : ""}>${short(t)}</option>`).join("")}</select><button class="swt" role="switch" aria-checked="${S.push.enabled[k]}" aria-label="${n} 알림" data-a="push-slot" data-k="${k}"></button></div>`).join("")}<div class="row"><span class="grow">알림 종소리</span><button class="swt" role="switch" aria-checked="${S.sound}" aria-label="알림 종소리" data-a="sound-toggle"></button></div></div>
  <p class="fine">웹 알림 자체의 소리는 휴대폰의 시스템 알림음을 따라요. 앱 안에서 기도 화면을 열거나 시험 알림을 보낼 때는 이 은은한 종소리가 울려요.</p>
  <h3>홈 화면 기도 카드 (안드로이드 앱)</h3><p>다른 앱 위에 아침·점심·저녁 기도 카드를 띄워요.</p><button class="btn soft wide" data-a="native-card">홈 화면 기도 카드 켜기</button><button class="btn ghost wide" data-a="native-card" data-off="1">기도 카드 끄기</button><p class="fine">안드로이드 앱에서만 열려요. 권한을 허용하지 않아도 일반 알림으로 안전하게 보내드려요. 시각이나 이름을 바꾸셨으면 [켜기]를 한 번 더 눌러 주세요.</p>
  <div id="pst">${statusHTML(state, S.push, device())}</div><p class="fine">한국 시각으로 보내 드려요. 알림을 켜면 이 기기의 알림 주소, 고른 시각, 기도문에 넣을 이름(적으신 경우)만 서버에 저장하고, 끄면 지워요.</p>`;
export const repaint = (root) => { const box = root.querySelector("#pst"); if (box) box.innerHTML = statusHTML(state, S.push, device()); };
