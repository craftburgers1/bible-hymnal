// 기록은 이 기기의 localStorage에만 저장한다. 말씀 알림을 켠 때의 시각(push)과 기도문에 넣을 이름(name), 초대 코드만 서버로 간다.
import { THEMES, CODE } from "./growth.js";
const KEY = "bh1";
const DEFAULTS = {
  set: { theme: "auto", fs: 19, lh: 1.95, serif: true, gloss: true, hfs: 20, hlh: 1.8, align: "center", rate: 0.85, rateV: 2, voice: "", next: true, engine: "pulip", tone: 2, toneV: 1, bg: "dawn" },
  last: null, hl: {}, bm: {}, memo: {}, read: {}, days: {}, fav: [], plans: {}, seen: false,
  // 습관: 날짜별 기도(m·d·n), 마친 퀴즈, 읽은 잠언 장·시편 편, 최근 읽은 장, 풀던 문제, 기도문에 넣을 이름
  pray: {}, quiz: {}, prov: {}, psalm: {}, recent: [], qz: null, name: "", asked: false,
  // 자람과 초대: 체험을 시작한 때, 연속 보너스를 받은 때, 끝까지 들은 날, 내 초대 코드, 나를 초대한 코드
  trial: null, bonus: {}, heard: {}, code: "", ref: "",
  // 간증 나눔에서 숨긴 작성자(서버가 지은 표시)
  blocks: [],
  opening: true, // 앱을 켤 때 말씀 화면
  sound: true, // 앱 안에서 울리는 기도 종소리
  // 말씀 알림: 때마다의 시각과 켬·끔, 배너를 숨겨 둘 때까지, 서버에 마지막으로 저장한 날, 첫 안내를 보았는지
  push: { times: { m: "06:00", d: "12:00", n: "21:00" }, enabled: { m: true, d: true, n: true }, hide: 0, synced: "", intro: 0 },
};
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

// 저장소·백업 파일에서 온 값은 모양이 맞는 것만 받아들인다.
export function sanitize(raw) {
  const out = structuredClone(DEFAULTS);
  if (!isObj(raw)) return out;
  const pick = (o, keyRe, ok) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => keyRe.test(k) && ok(v)));
  const V = /^\d{1,2}\.\d{1,3}\.\d{1,3}$/, D = /^\d{4}-\d\d-\d\d$/, num = Number.isFinite, day = (v) => D.test(v);
  if (isObj(raw.set)) for (const k in out.set) if (typeof raw.set[k] === typeof out.set[k]) out.set[k] = raw.set[k];
  if (!["auto", "light", "dark"].includes(out.set.theme)) out.set.theme = "auto";
  // 2027-01-01 이전 저장본(rateV 없음)의 속도를 더 차분한 새 단계로 한 번 옮긴다
  if (raw.set?.rateV !== 2) out.set.rate = { 0.8: 0.85, 1: 0.85, 1.2: 1.15 }[raw.set?.rate];
  out.set.rateV = 2;
  if (![0.7, 0.85, 1, 1.15].includes(out.set.rate)) out.set.rate = 0.85;
  if (!["pulip", "device"].includes(out.set.engine)) out.set.engine = "pulip";
  // 기본 목소리를 바람으로 바꾸기 전 저장본(toneV 없음)은 한 번 바람으로 옮긴다
  if (raw.set?.toneV !== 1 || ![0, 1, 2].includes(out.set.tone)) out.set.tone = 2;
  out.set.toneV = 1;
  if (!THEMES.some((t) => t.id === out.set.bg)) out.set.bg = "dawn";
  out.set.voice = out.set.voice.slice(0, 200);
  if (!["left", "center"].includes(out.set.align)) out.set.align = "center";
  if (isObj(raw.last) && num(raw.last.b) && num(raw.last.c)) out.last = { b: raw.last.b, c: raw.last.c, v: num(raw.last.v) ? raw.last.v : 1 };
  out.hl = pick(raw.hl, V, (v) => "ygpb".includes(v) && v.length === 1);
  out.bm = pick(raw.bm, V, num);
  out.memo = pick(raw.memo, V, (v) => isObj(v) && typeof v.t === "string" && num(v.ts));
  out.read = pick(raw.read, /^\d{1,2}\.\d{1,3}$/, day);
  out.days = pick(raw.days, D, (v) => v === 1);
  out.fav = Array.isArray(raw.fav) ? raw.fav.filter(num) : [];
  for (const [k, p] of Object.entries(isObj(raw.plans) ? raw.plans : {}))
    if (/^[a-z0-9:]+$/.test(k) && isObj(p) && day(p.start)) out.plans[k] = { start: p.start, done: pick(p.done, /^\d{1,3}$/, day) };
  out.seen = raw.seen === true;
  const nth = (max) => (v) => Number.isInteger(v) && v >= 1 && v <= max;
  out.pray = pick(raw.pray, D, (v) => typeof v === "string" && /^[mdn]{1,3}$/.test(v) && new Set(v).size === v.length);
  out.quiz = pick(raw.quiz, D, (v) => v === 1);
  out.prov = pick(raw.prov, D, nth(31));
  out.psalm = pick(raw.psalm, D, nth(150));
  out.recent = Array.isArray(raw.recent) ? raw.recent.filter((x) => typeof x === "string" && /^\d{1,2}\.\d{1,3}$/.test(x)).slice(0, 5) : [];
  if (isObj(raw.qz) && day(raw.qz.d) && nth(4)(raw.qz.i)) out.qz = { d: raw.qz.d, i: raw.qz.i };
  if (typeof raw.name === "string") out.name = raw.name.trim().slice(0, 12);
  out.asked = raw.asked === true;
  const past = (v) => num(v) && v > 0 && v < Date.now() + 864e5; // 시계를 앞당겨 둔 기록은 받지 않는다
  if (isObj(raw.trial) && past(raw.trial.start)) out.trial = { start: raw.trial.start };
  out.bonus = pick(raw.bonus, /^(7|30)$/, past);
  out.heard = pick(raw.heard, D, (v) => v === 1);
  if (CODE.test(raw.code)) out.code = raw.code;
  if (CODE.test(raw.ref) && raw.ref !== out.code) out.ref = raw.ref;
  if (Array.isArray(raw.blocks)) out.blocks = [...new Set(raw.blocks.filter((x) => typeof x === "string" && /^[0-9a-f]{32}$/.test(x)))].slice(-300);
  if (typeof raw.opening === "boolean") out.opening = raw.opening;
  if (typeof raw.sound === "boolean") out.sound = raw.sound;
  if (isObj(raw.push)) {
    for (const k of ["m", "d", "n"]) {
      if (/^([01]\d|2[0-3]):(00|30)$/.test(raw.push.times?.[k])) out.push.times[k] = raw.push.times[k];
      if (typeof raw.push.enabled?.[k] === "boolean") out.push.enabled[k] = raw.push.enabled[k];
    }
    if (num(raw.push.hide) && raw.push.hide < Date.now() + 4 * 864e5) out.push.hide = raw.push.hide;
    if (raw.push.intro === 1) out.push.intro = 1;
    if (day(raw.push.synced)) out.push.synced = raw.push.synced;
  }
  return out;
}

let moved = false; // 옛 저장본의 속도나 목소리를 옮겼으면 바로 남긴다
function load() {
  try { const raw = JSON.parse(localStorage.getItem(KEY)); moved = isObj(raw?.set) && (raw.set.rateV !== 2 || raw.set.toneV !== 1); return sanitize(raw); } catch { return sanitize(null); }
}
export const S = load();
let onFail = () => {};
export const onSaveFail = (f) => { onFail = f; };
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { onFail(); return false; }
}
if (moved) save();
export function replaceAll(raw) { Object.assign(S, sanitize(raw)); return save(); }

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

// 오늘 아직 안 읽었어도 어제까지 이어졌으면 끊긴 것으로 보지 않는다.
export function streak(days, now = new Date()) {
  let n = 0, d = days[dayKey(now)] ? now : addDays(now, -1);
  while (days[dayKey(d)]) { n++; d = addDays(d, -1); }
  return n;
}
export function markDay() { S.days[dayKey()] = 1; }
export function markRecent(k) { S.recent = [k, ...S.recent.filter((x) => x !== k)].slice(0, 5); }
