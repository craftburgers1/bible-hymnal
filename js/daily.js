// 날마다 바뀌는 것들의 계산. 화면도 네트워크도 모른다. 같은 날짜면 언제나 같은 답이 나온다.
import { addDays, dayKey, streak } from "./store.js";

export const dayNo = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
const at = (list, n) => list[((n % list.length) + list.length) % list.length];

// ── 하루 세 때 ──
export const SLOTS = [
  { k: "m", h: 6, name: "아침 기도", short: "아침", icon: "rise", sub: "하루의 첫마디를 드려요" },
  { k: "d", h: 12, name: "낮의 기도", short: "낮", icon: "sun", sub: "잠시 멈추고 숨을 골라요" },
  { k: "n", h: 21, name: "밤 기도", short: "밤", icon: "moon", sub: "하루를 내려놓아요" },
];
export const SLOT = (k) => SLOTS.find((s) => s.k === k);
export const slotNow = (d = new Date()) => SLOTS.findLast((s) => d.getHours() >= s.h) || null; // 새벽 6시 전에는 없다
export function nextSlot(d = new Date()) {
  const s = SLOTS.find((x) => d.getHours() < x.h), day = s ? d : addDays(d, 1), slot = s || SLOTS[0];
  return { slot, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), slot.h) };
}
export function hms(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}
export const prayerOf = (data, k, d = new Date()) => at(data[k], dayNo(d));

// 주소를 화면 이름과 나머지로 나눈다. #/pray/m?amen=1 은 알림의 [아멘]으로 들어온 것이다
export function readHash(hash) {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  const [name = "today", ...a] = path.split("/").map(decodeURIComponent).filter((x, i) => x || i), p = name || "today";
  return { p, a, amen: p === "pray" && !!SLOT(a[0]) && new URLSearchParams(query).get("amen") === "1" };
}

// 기도문의 {를} {의} {에게} 자리. 이름이 없으면 '저'로 자연스럽게 읽힌다.
const ME = { 를: "저를", 의: "제", 에게: "저에게", 가: "제가", 와: "저와", 도: "저도", 에게도: "저에게도" };
export function fillName(text, name = "") {
  return text.replace(/\{([^}]+)\}/g, (_, j) => {
    if (!name) return ME[j];
    const c = name.charCodeAt(name.length - 1) - 0xac00, end = c >= 0 && c < 11172 && c % 28 > 0; // 받침
    return name + ({ 를: end ? "을" : "를", 가: end ? "이" : "가", 와: end ? "과" : "와" }[j] || j);
  });
}
export const cleanName = (s) => String(s).replace(/\s+/g, " ").trim().slice(0, 12);

// ── 오늘의 잠언·시편 ── 잠언은 날짜가 곧 장, 구절은 달마다 번갈아. 시편은 150편을 차례로 돈다.
export const proverbOf = (w, d = new Date()) => at(w.prov[d.getDate() - 1], d.getFullYear() * 12 + d.getMonth());
export const psalmOf = (w, d = new Date()) => at(w.psalm, dayNo(d));

// ── 퀴즈 ── 쉬움 1, 보통 3, 어려움 1. 37칸씩 건너뛰어 같은 책의 문제가 몰리지 않게 한다.
export function quizOf(all, d = new Date()) {
  const n = dayNo(d), lv = (l) => all.filter((q) => q.lv === l);
  const list = [at(lv(1), n * 37), ...[0, 1, 2].map((i) => at(lv(2), (n * 3 + i) * 37)), at(lv(3), n * 37)];
  return list.map((q, i) => { const o = [...q.w]; o.splice((n * 5 + i * 3) % 4, 0, q.a); return { ...q, o }; });
}
export const midnight = (d = new Date()) => addDays(d, 1);

// ── 금빛 문양 ── 퀴즈를 마친 하루에 한 조각. 열두 조각이면 한 점이 완성되고 다음 문양으로 넘어간다.
export const ARTS = ["십자가", "비둘기", "별", "감람 가지"], PIECES = 12;
export const CELLS = [7, 4, 1, 10, 5, 8, 3, 6, 0, 11, 2, 9];
export function puzzle(quiz) {
  const n = Object.keys(quiz).length, set = n ? Math.floor((n - 1) / PIECES) : 0;
  return { n, set, art: set % ARTS.length, got: n - set * PIECES };
}

// ── 기록 계산 ── 모두 이 기기에 남은 실제 기록에서만 센다.
export const prayers = (S) => Object.values(S.pray).reduce((a, v) => a + v.length, 0);
export function bestStreak(days) {
  let best = 0, run = 0, prev = 0;
  for (const k of Object.keys(days).sort()) { const n = Date.parse(k) / 864e5; run = n === prev + 1 ? run + 1 : 1; prev = n; best = Math.max(best, run); }
  return best;
}
export function weekPrayers(S, now = new Date()) { // 일요일부터 오늘까지
  let n = 0;
  for (let i = now.getDay(); i >= 0; i--) n += (S.pray[dayKey(addDays(now, -i))] || "").length;
  return n;
}
export const BADGES = [
  ["pray1", "첫 기도", "하루 세 때 기도를 한 번 드려요", "pray", 1, prayers],
  ["st3", "3일 연속", "사흘을 이어 걸어요", "flame", 3, (S) => bestStreak(S.days)],
  ["st7", "7일 연속", "이레를 이어 걸어요", "flame", 7, (S) => bestStreak(S.days)],
  ["st30", "30일 연속", "한 달을 이어 걸어요", "flame", 30, (S) => bestStreak(S.days)],
  ["pray10", "기도 10회", "기도를 열 번 드려요", "pray", 10, prayers],
  ["pray50", "기도 50회", "기도를 쉰 번 드려요", "pray", 50, prayers],
  ["quiz1", "첫 퀴즈", "오늘의 퀴즈 다섯 문제를 마쳐요", "quiz", 1, (S) => Object.keys(S.quiz).length],
  ["quiz5", "퀴즈 5회", "퀴즈를 다섯 날 마쳐요", "quiz", 5, (S) => Object.keys(S.quiz).length],
  ["prov30", "잠언 30일", "오늘의 잠언을 서른 날 읽어요", "scroll", 30, (S) => Object.keys(S.prov).length],
  ["psalm30", "시편 30편", "오늘의 시편을 서로 다른 서른 편 읽어요", "note", 30, (S) => new Set(Object.values(S.psalm)).size],
  ["nt", "신약 통독 시작", "신약을 한 장 끝까지 읽어요", "book", 1, (S) => Object.keys(S.read).filter((k) => parseInt(k, 10) > 39).length],
  ["bible", "성경 1독", "1,189장을 모두 읽어요", "path", 1189, (S) => Object.keys(S.read).length],
].map(([id, name, how, icon, goal, count]) => ({ id, name, how, icon, goal, count }));
export const badgeState = (S) => BADGES.map((b) => { const n = b.count(S); return { ...b, n: Math.min(n, b.goal), on: n >= b.goal }; });

export function monthCells(S, y, m) { // m은 0부터
  const first = new Date(y, m, 1), len = new Date(y, m + 1, 0).getDate();
  const days = Array.from({ length: len }, (_, i) => { const k = dayKey(new Date(y, m, i + 1)); return { d: i + 1, k, on: !!S.days[k], pray: S.pray[k] || "", quiz: !!S.quiz[k] }; });
  return { lead: first.getDay(), days, sum: days.filter((x) => x.on).length };
}
export { streak };

// ── 캘린더 파일 ── 시간대를 적지 않은 시각은 받는 기기의 현지 시각으로 읽힌다.
export function prayerICS(url, now = new Date()) {
  const day = dayKey(now).replace(/-/g, ""), stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const ev = SLOTS.map((s) => ["BEGIN:VEVENT", `UID:bh-pray-${s.k}@bible-hymnal`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${String(s.h).padStart(2, "0")}0000`, "DURATION:PT10M", "RRULE:FREQ=DAILY", `SUMMARY:${s.name}`, `DESCRIPTION:${s.sub}`, `URL:${url}#/pray/${s.k}`, "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${s.name} 시간이에요`, "TRIGGER:PT0S", "END:VALARM", "END:VEVENT"]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//bible-hymnal//prayer//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:하루 세 때 기도", ...ev.flat(), "END:VCALENDAR", ""].join("\r\n");
}
