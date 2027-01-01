// 말씀 알림의 계산과 검사. 네트워크도 DB도 모른다. tests/run.mjs가 그대로 불러 시험한다.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// 둘 다 tools/build_app.py가 data/에서 만든다: 하루 세 때의 말씀, 책 이름 줄임말 → 온이름
const [DEV, BOOKS] = ["devotional", "books"].map((n) => JSON.parse(readFileSync(new URL(`./${n}.json`, import.meta.url), "utf8")));
const SLOT = { m: ["아침", "좋은 아침이에요"], d: ["점심", "잠시 멈추고 숨을 골라요"], n: ["저녁", "하루를 내려놓아요"] };
const KEYS = Object.keys(SLOT), TIME = /^([01]\d|2[0-3]):(00|30)$/, B64 = /^[A-Za-z0-9_-]+={0,2}$/;
// 브라우저 회사의 알림 서버만 받는다. 아무 주소나 받으면 이 서버가 남의 주소를 두드리는 데 쓰일 수 있다
const HOST = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

export const subId = (endpoint) => createHash("sha256").update(endpoint).digest("hex");
const pushUrl = (s) => { try { const u = new URL(s); return u.protocol === "https:" && !u.port && !u.username && !u.password && HOST.test(u.hostname); } catch { return false; } };
const b64 = (s, min, max) => typeof s === "string" && s.length >= min && s.length <= max && B64.test(s);
// 모양이 맞으면 저장할 값만 골라 돌려주고, 아니면 null
export function readSub(body) {
  const { endpoint, keys } = body?.subscription || {}, { times, enabled } = body || {};
  if (typeof endpoint !== "string" || endpoint.length > 2048 || !pushUrl(endpoint)) return null;
  if (!b64(keys?.p256dh, 80, 100) || !b64(keys?.auth, 16, 40)) return null;
  if (!KEYS.every((k) => typeof times?.[k] === "string" && TIME.test(times[k]) && typeof enabled?.[k] === "boolean")) return null;
  const only = (o) => Object.fromEntries(KEYS.map((k) => [k, o[k]]));
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, times: only(times), enabled: only(enabled) };
}
// 예약된 시각을 한국 시각의 30분 칸에 맞춘다. 몇 분 늦게 깨어나도 그 칸을 놓치지 않는다
export function kst(when) {
  const ms = Date.parse(when), t = new Date(Math.floor((Number.isFinite(ms) ? ms : Date.now()) / 18e5) * 18e5 + 9 * 36e5).toISOString();
  return { today: t.slice(0, 10), hhmm: t.slice(11, 16) };
}
export const isDue = (s, k, { today, hhmm }) => s.enabled?.[k] === true && s.times?.[k] === hhmm && s.lastSent?.[k] !== today;
// 앱의 prayerOf(js/daily.js)와 같은 규칙이라 알림을 눌러 연 화면에 같은 절이 나온다
export const wordOf = (k, today) => { const l = DEV[k], n = Date.parse(today) / 864e5; return l[((n % l.length) + l.length) % l.length]; };
export const clip = (t, max = 90) => t.length <= max ? t : `${t.slice(0, max).replace(/\s+\S*$/, "")}…`;
export const refOf = (r) => r.replace(/^[^\d]+/, (a) => `${BOOKS[a]} `);
export function payloadOf(k, { today }) {
  const w = wordOf(k, today), [name, hi] = SLOT[k];
  return { title: `${name} 말씀 · ${hi}`, body: `${clip(w.t)} · ${refOf(w.r)}`, url: `./#/pray/${k}`, slot: k };
}
