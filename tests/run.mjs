// node tests/run.mjs — 데이터 무결성과 핵심 로직 점검
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
const J = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url)));
const { D, parseRef, cho, readRef, findHymns, hymnsFor } = await import("../js/data.js");
for (const n of ["books", "hymns", "topics", "curated", "glossary"]) D[n] = J(`${n}.json`);
const { sanitize, streak, addDays, dayKey } = await import("../js/store.js");
const { ask } = await import("../js/ask.js");
const { PLANS, getPlan } = await import("../js/plans.js");

// 본문: 66권 1,189장이 모두 있고, 해시가 생성 당시와 같다(원문 변형 감지)
let n = 0; const lines = [];
D.books.forEach((b, i) => b.v.forEach((cnt, c) => {
  const o = J(`bible/${i + 1}/${c + 1}.json`);
  assert.equal(o.v.length, cnt); n += cnt;
  assert.ok(existsSync(new URL(`../data/xref/${i + 1}/${c + 1}.json`, import.meta.url)), `xref ${i + 1}/${c + 1}`);
  lines.push([i + 1, c + 1, `${i + 1}.${c + 1}.${o.v.join("|")}`]);
  assert.deepEqual(J(`search/${i + 1}.json`)[c], o.v);
}));
const man = J("manifest.json");
assert.equal(n, 31101); assert.equal(lines.length, 1189);
assert.equal(createHash("sha256").update(lines.map((x) => x[2]).join("\n")).digest("hex"), man.sha256);

// 성구 해석
const one = (q) => { const r = parseRef(q)[0]; return r && `${r.b}.${r.c}.${r.v}${r.to ? "-" + r.to : ""}`; };
for (const [q, w] of [["롬 8:28", "45.8.28"], ["요3:16", "43.3.16"], ["ㅊㅅㄱ", "1.1.0"], ["ㅊㄳ", undefined], ["ㄹㅁㅅ 8:28", "45.8.28"], ["시편 23편", "19.23.0"], ["시편 23편 1절", "19.23.1"], ["요 3장 16절", "43.3.16"], ["마 5:3-10", "40.5.3-10"], ["요일 4:8", "62.4.8"], ["창", "1.1.0"], ["계시록 22", "66.22.0"], ["롬 99", undefined], ["롬 8:99", undefined], ["롬 8:0", "45.8.0"], ["빌 4 13", "50.4.13"], ["", undefined], ["지친 하루", undefined], ["<b>", undefined]]) assert.equal(one(q), w, q);
assert.equal(cho("창세기"), "ㅊㅅㄱ");

// 찬송
assert.equal(findHymns("369")[0].t, "죄짐 맡은 우리 구주");
assert.equal(findHymns("ㅈㅈㅁㅇ")[0].n, 369);
assert.deepEqual(findHymns("354"), []); assert.equal(findHymns("382장")[0].t, "너 근심 걱정 말아라"); // 1935년판 번호로는 찾지 않는다
assert.equal(new Set(D.hymns.map((h) => h.n)).size, D.hymns.length);
assert.deepEqual(findHymns("ㅊㅅㄱ"), []); assert.ok(findHymns("ㅁㅇ").some((h) => h.t.includes("맡은"))); assert.equal(findHymns("ㅈㅈㅁ")[0].n, 369); assert.ok(findHymns("ㄷㅂㄱㅂㄱ").some((h) => h.n === 338));
assert.ok(findHymns("돌베개 베고").some((h) => h.n === 338));
for (const h of D.hymns) { assert.ok(h.by && h.life && h.r.length && h.th.length, h.t); h.r.forEach((r) => assert.ok(readRef(r).b, r)); }
// 모든 장에 추천이 나온다
D.books.forEach((b, i) => b.v.forEach((_, c) => assert.ok(hymnsFor(i + 1, c + 1, J(`bible/${i + 1}/${c + 1}.json`).v)[0]?.h)));
assert.ok(hymnsFor(19, 23, J("bible/19/23.json").v).some((x) => x.h.n === 390));

// 마음 묻기: 위기 표현이 언제나 먼저다
const k = async (q) => { const r = await ask(q); return r.topic?.id || r.kind; };
for (const [q, w] of [["오늘 마음이 불안해", "anxiety"], ["내일이 너무 불안해", "anxiety"], ["회사 일이 너무 많아요", "work"], ["지친 하루 끝", "tired"], ["엄마가 돌아가셨어요", "grief"], ["요즘 너무 외로워요", "lonely"], ["월세 낼 돈이 없어요", "money"], ["아들이 말을 안 들어요", "children"], ["죽고 싶어요", "crisis"], ["너무 힘들어서 살기 싫어", "crisis"], ["남편이 때려요", "crisis"], ["ㅁㄴㅇㄹ", "none"], ["수술을 앞두고 있어요", "sick"]]) assert.equal(await k(q), w, q);
for (const t of D.topics) assert.equal(await k(t.q), t.id, t.q);

// 계획
for (const p of PLANS) { const d = p.make(); assert.equal(d.length, p.len, p.id); assert.ok(d.every((x) => x.length)); d.flat().forEach((r) => { const q = readRef(r); assert.ok(D.books[q.b - 1].v[q.c - 1], r); }); }
assert.equal(new Set(PLANS.find((p) => p.id === "year365").make().flat()).size, 1189);
assert.equal(getPlan("topic:anxiety").make().length, 7); assert.equal(getPlan("topic:x"), undefined);

// 말씀 카드: 긁은 넓이 계산과 열림 시간
globalThis.addEventListener ??= () => {}; // ui.js가 브라우저 전역을 쓴다
const { scratchMap, wordStep, T: TM } = await import("../js/stage.js");
{ const s = scratchMap(330, 500, 34); assert.ok(s(40, 60, 290, 60) < 0.2); let r = 0; for (let y = 30; y < 500; y += 50) r = s(20, y, 310, y); assert.ok(r > 0.9); const z = scratchMap(330, 500, 34); assert.equal(z(99, 99, 99, 99), z(99, 99, 99, 99)); }
for (const t of D.topics) { const n = D.curated.text[t.d[0]].split(" ").length; assert.ok(350 + (n - 1) * wordStep(n) + TM.word + 450 <= 3100, t.id); }

// 스트릭과 백업 정화
const T = new Date(2027, 0, 2), days = Object.fromEntries([1, 2, 3].map((i) => [dayKey(addDays(T, -i)), 1]));
assert.equal(streak(days, T), 3); days[dayKey(T)] = 1; assert.equal(streak(days, T), 4); assert.equal(streak({}, T), 0);
const bad = sanitize({ set: { theme: '"><img>', fs: "x" }, hl: { "1.1.1": '"onx', "1.1.2": "y", "<b>": "y" }, memo: { "1.1.1": "x" }, plans: { "<i>": { start: "2027-01-01" }, john21: { start: "2027-01-01", done: { 1: "2027-01-01", x: 1 } } } });
assert.equal(bad.set.theme, "auto"); assert.equal(bad.set.fs, 19); assert.deepEqual(bad.hl, { "1.1.2": "y" }); assert.deepEqual(bad.memo, {}); assert.deepEqual(Object.keys(bad.plans), ["john21"]); assert.deepEqual(bad.plans.john21.done, { 1: "2027-01-01" });
console.log("모두 통과:", n, "절 ·", D.hymns.length, "곡 ·", D.topics.length, "주제");
