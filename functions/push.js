// 말씀 알림의 계산과 검사. 네트워크도 DB도 모른다. tests/run.mjs가 그대로 불러 시험한다.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// 둘 다 tools/build_app.py가 data/에서 만든다: 하루 세 때의 말씀, 책 이름 줄임말 → 온이름
const [DEV, BOOKS] = ["devotional", "books"].map((n) => JSON.parse(readFileSync(new URL(`./${n}.json`, import.meta.url), "utf8")));
const SLOT = { m: ["아침", "morning"], d: ["점심", "noon"], n: ["저녁", "evening"] }; // 부르는 이름, 배경 그림
const ASSETS = "https://biblebyme.com/assets";
const KEYS = Object.keys(SLOT), TIME = /^([01]\d|2[0-3]):(00|30)$/, B64 = /^[A-Za-z0-9_-]+={0,2}$/;
// 브라우저 회사의 알림 서버만 받는다. 아무 주소나 받으면 이 서버가 남의 주소를 두드리는 데 쓰일 수 있다
const HOST = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

export const subId = (endpoint) => createHash("sha256").update(endpoint).digest("hex");
const pushUrl = (s) => { try { const u = new URL(s); return u.protocol === "https:" && !u.port && !u.username && !u.password && HOST.test(u.hostname); } catch { return false; } };
const b64 = (s, min, max) => typeof s === "string" && s.length >= min && s.length <= max && B64.test(s);
// 기도문에 넣을 이름. 없어도 되고, 글자가 아니면 빈 값으로 둔다
const cleanName = (s) => typeof s === "string" ? [...s.replace(/\s+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, "").trim()].slice(0, 12).join("").trim() : "";
// 모양이 맞으면 저장할 값만 골라 돌려주고, 아니면 null
export function readSub(body) {
  const { endpoint, keys } = body?.subscription || {}, { times, enabled, name } = body || {};
  if (typeof endpoint !== "string" || endpoint.length > 2048 || !pushUrl(endpoint)) return null;
  if (!b64(keys?.p256dh, 80, 100) || !b64(keys?.auth, 16, 40)) return null;
  if (!KEYS.every((k) => typeof times?.[k] === "string" && TIME.test(times[k]) && typeof enabled?.[k] === "boolean")) return null;
  const only = (o) => Object.fromEntries(KEYS.map((k) => [k, o[k]]));
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, times: only(times), enabled: only(enabled), name: cleanName(name) };
}
// 예약된 시각을 한국 시각의 30분 칸에 맞춘다. 몇 분 늦게 깨어나도 그 칸을 놓치지 않는다
export function kst(when) {
  const ms = Date.parse(when), t = new Date(Math.floor((Number.isFinite(ms) ? ms : Date.now()) / 18e5) * 18e5 + 9 * 36e5).toISOString();
  return { today: t.slice(0, 10), hhmm: t.slice(11, 16) };
}
export const isDue = (s, k, { today, hhmm }) => s.enabled?.[k] === true && s.times?.[k] === hhmm && s.lastSent?.[k] !== today;
// 앱의 prayerOf(js/daily.js)와 같은 규칙이라 알림을 눌러 연 화면에 같은 절이 나온다
export const wordOf = (k, today) => { const l = DEV[k], n = Date.parse(today) / 864e5; return l[((n % l.length) + l.length) % l.length]; };
export const refOf = (r) => r.replace(/^[^\d]+/, (a) => `${BOOKS[a]} `);
// 기도문의 {를} {의} {에게} 자리에 이름을 넣는다. 앱의 fillName(js/daily.js)과 같은 규칙이어야 한다(tests가 견준다)
const ME = { 를: "저를", 의: "제", 에게: "저에게", 가: "제가", 와: "저와", 도: "저도", 에게도: "저에게도" };
export function fillPrayer(text, name = "") {
  return text.replace(/\{([^}]+)\}/g, (_, j) => {
    if (!name) return ME[j];
    const c = name.charCodeAt(name.length - 1) - 0xac00, end = c >= 0 && c < 11172 && c % 28 > 0; // 받침
    return name + ({ 를: end ? "을" : "를", 가: end ? "이" : "가", 와: end ? "과" : "와" }[j] || j);
  });
}
export function payloadOf(k, { today }, name = "") {
  const [when, art] = SLOT[k];
  return {
    title: `${when} 기도 · 성경곁에`, body: fillPrayer(wordOf(k, today).p, name), image: `${ASSETS}/push-${art}.jpg`,
    actions: [{ action: "amen", title: "🙏 아멘" }, { action: "close", title: "닫기" }], sound: "prayer_chime", url: `./#/pray/${k}`, slot: k,
  };
}
