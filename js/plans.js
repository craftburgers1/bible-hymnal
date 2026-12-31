import { D } from "./data.js";
const range = (a, n) => Array.from({ length: n }, (_, i) => `${a}${i + 1}`);
const split = (list, days) => Array.from({ length: days }, (_, i) => list.slice(Math.round(i * list.length / days), Math.round((i + 1) * list.length / days)));
const all = (from, to) => D.books.slice(from, to).flatMap((b) => b.v.map((_, i) => `${b.a}${i + 1}`));

export const PLANS = [
  { id: "psalm7", name: "7일 시편의 위로", len: 7, desc: "하루 한 편, 가장 사랑받은 시편 일곱", make: () => [23, 27, 34, 46, 91, 103, 121].map((n) => [`시${n}`]) },
  { id: "john21", name: "21일 요한복음", len: 21, desc: "하루 한 장으로 예수님을 만나는 3주", make: () => range("요", 21).map((x) => [x]) },
  { id: "walk40", name: "40일 예수님과 걷기", len: 40, desc: "누가복음 24장과 사도행전 16장까지, 하루 한 장", make: () => [...range("눅", 24), ...range("행", 16)].map((x) => [x]) },
  { id: "prov31", name: "31일 잠언", len: 31, desc: "날짜와 같은 장을 읽는 한 달", make: () => range("잠", 31).map((x) => [x]) },
  { id: "nt90", name: "90일 신약 통독", len: 90, desc: "하루 두세 장씩 신약 27권", make: () => split(all(39, 66), 90) },
  { id: "year365", name: "1년 성경 통독", len: 365, desc: "하루 서너 장씩 성경 66권", make: () => split(all(0, 66), 365) },
];
export const STAGES = [
  ["알아차리기", "지금 마음에서 가장 큰 자리를 차지한 것은 무엇인가요?"],
  ["듣기", "이 말씀에서 눈길이 멈춘 낱말은 무엇인가요?"],
  ["내려놓기", "오늘 하루만큼은 맡겨 두고 싶은 것이 있나요?"],
  ["붙들기", "이 말씀을 한 문장으로 줄이면 어떻게 될까요?"],
  ["감사 찾기", "그래도 고마운 것 한 가지를 적어 보세요."],
  ["한 걸음", "오늘 할 수 있는 아주 작은 행동은 무엇인가요?"],
  ["흘려보내기", "이 위로를 전해 주고 싶은 사람이 있나요?"],
];
export function getPlan(id) {
  if (id.startsWith("topic:")) {
    const t = D.topics.find((x) => x.id === id.slice(6));
    return t && { id, name: `7일 묵상 · ${t.label}`, len: 7, desc: t.m, topic: t, make: () => t.d.map((r) => [r]) };
  }
  return PLANS.find((p) => p.id === id);
}
export const nextDay = (plan, rec) => { for (let i = 1; i <= plan.len; i++) if (!rec?.done[i]) return i; return 0; };
