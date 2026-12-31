// 기록은 이 기기의 localStorage에만 저장한다. 서버 전송 없음.
const KEY = "bh1";
const DEFAULTS = {
  set: { theme: "auto", fs: 19, lh: 1.95, serif: true, gloss: true, hfs: 20, hlh: 1.8, align: "center" },
  last: null, hl: {}, bm: {}, memo: {}, read: {}, days: {}, fav: [], plans: {}, seen: false,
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
  return out;
}

function load() {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return sanitize(null); }
}
export const S = load();
let onFail = () => {};
export const onSaveFail = (f) => { onFail = f; };
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { onFail(); return false; }
}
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
