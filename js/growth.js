// 자람과 체험 기간의 계산. 점수·레벨·배경의 기준표는 여기 한 곳에만 있고 화면과 시험이 함께 본다. 화면도 네트워크도 모른다.
import { PLUS } from "./plus.js";

// ── 레벨 ──
export const POINTS = { day: 10, pray: 5, wise: 5, heard: 5, invite: 30 };
export const HOW = [
  ["말씀과 함께한 날", `하루 ${POINTS.day}점`], ["하루 세 때 기도의 아멘", `한 번에 ${POINTS.pray}점`], ["오늘의 잠언·시편 아멘", `한 번에 ${POINTS.wise}점`],
  ["한 장이나 한 편을 끝까지 듣기", `하루 한 번 ${POINTS.heard}점`], ["친구가 로그인으로 시작", `한 명에 ${POINTS.invite}점`],
];
export const LEVELS = [
  { name: "씨앗", icon: "seed", at: 0 }, { name: "새싹", icon: "sprout", at: 50 }, { name: "꽃", icon: "flower", at: 200 },
  { name: "열매", icon: "fruit", at: 500 }, { name: "큰나무", icon: "tree", at: 1200 },
];
const size = (o) => Object.keys(o).length;
// invites는 서버가 확인한 인원만 넣는다. 확인 전에는 0이다.
export const pointsOf = (S, invites = 0) => size(S.days) * POINTS.day + Object.values(S.pray).reduce((a, v) => a + v.length, 0) * POINTS.pray + (size(S.prov) + size(S.psalm)) * POINTS.wise + size(S.heard) * POINTS.heard + invites * POINTS.invite;
export function levelOf(points) {
  const i = LEVELS.findLastIndex((l) => points >= l.at), next = LEVELS[i + 1] || null;
  return { i, ...LEVELS[i], points, next, left: next ? next.at - points : 0, ratio: next ? (points - LEVELS[i].at) / (next.at - LEVELS[i].at) : 1 };
}

// ── 말씀 카드 배경 ── lv는 열리는 레벨의 차례. 첫 번째가 기본이고 누구나 쓴다.
export const THEMES = [
  { id: "dawn", name: "여명의 기도", lv: 0, bg: "bg", olive: "olive", pray: "pray" },
  { id: "night", name: "감람산 밤하늘", lv: 1, bg: "night-bg", olive: "night-hill", pray: "night-pray" },
  { id: "glass", name: "스테인드글라스", lv: 2, bg: "glass-bg", olive: "olive", pray: "glass-pray" },
];
export const artUrl = (n) => new URL(`../icons/stage-${n}.webp`, import.meta.url).href;
// 잠긴 배경이 저장돼 있어도(백업을 불러온 경우 등) 열릴 때까지는 기본 배경을 쓴다
export const themeOf = (id, level) => THEMES.find((t) => t.id === id && t.lv <= level) || THEMES[0];

// ── 체험 기간 ── 보탠 날은 받은 때부터 센다. 이미 끝난 뒤에 받았으면 그때부터 새로 이어진다.
const DAY = 864e5;
// events: 서버가 확인해 준 [{ at, days }]. 이 기기의 연속 보너스는 S.bonus = { 7: 받은 때, 30: 받은 때 }
export function trialOf(S, now = Date.now(), events = []) {
  if (!S.trial) return { left: 0, ratio: 0, total: 0, on: false };
  let from = S.trial.start, end = from + PLUS.TRIAL_DAYS * DAY, total = PLUS.TRIAL_DAYS;
  for (const e of [...Object.entries(S.bonus).map(([n, at]) => ({ at, days: PLUS.STREAK_BONUS[n] || 0 })), ...events].sort((a, b) => a.at - b.at)) {
    if (e.at > end) from = end = e.at;
    end += e.days * DAY; total += e.days;
  }
  const left = Math.min(Math.max(0, end - now), end - from);
  return { left, ratio: left / (end - from), total, on: left > 0 };
}
export function leftText(ms) {
  if (ms <= 0) return "";
  const min = Math.ceil(ms / 6e4);
  if (min < 1440) return `${[min >= 60 && `${Math.floor(min / 60)}시간`, min % 60 && `${min % 60}분`].filter(Boolean).join(" ")} 남음`;
  const h = Math.ceil(ms / 36e5);
  return `${Math.floor(h / 24)}일${h % 24 ? ` ${h % 24}시간` : ""} 남음`;
}
// 이번에 처음 채운 연속 일수. 한 번 받은 것은 S.bonus에 남아 다시 나오지 않는다.
export const dueBonus = (bonus, streak) => Object.keys(PLUS.STREAK_BONUS).map(Number).filter((n) => streak >= n && !bonus[n]);

// ── 초대 코드 ── 0·O·1·I·L은 헷갈려서 뺐다
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE = /^[A-HJKMNP-Z2-9]{6,8}$/;
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(7))].map((n) => ABC[n % ABC.length]).join("");
export function refOf(search, mine = "") {
  const c = (new URLSearchParams(search).get("ref") || "").trim().toUpperCase();
  return CODE.test(c) && c !== mine ? c : "";
}
