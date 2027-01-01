// node tests/run.mjs — 데이터 무결성과 핵심 로직 점검
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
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

// ── 매일 돌아오는 자리 ──
const Y = await import("../js/daily.js");
const { PLUS, granted, inviteUrl } = await import("../js/plus.js");
const dev = J("devotional.json"), wis = J("wisdom.json"), quiz = J("quiz.json");
const bibleText = (r) => { const q = readRef(r), v = J(`bible/${q.b}/${q.c}.json`).v.slice(q.v - 1, q.to || q.v); assert.ok(v.length && v.every(Boolean), r); return v.join(" "); };
const day = (i) => new Date(2027, 0, 1 + i), uniq = (a) => new Set(a).size === a.length;
// 본문은 원문 그대로, 묵상·기도는 모두 다르고 이름 자리는 기도마다 하나
for (const k of ["m", "d", "n"]) {
  assert.ok(dev[k].length >= 90);
  for (const x of dev[k]) { assert.equal(x.t, bibleText(x.r), x.r); assert.equal(x.p.match(/\{[^}]+\}/g)?.length, 1, x.r); for (const n of ["", "민수", "영훈", "Amy"]) { const t = Y.fillName(x.p, n); assert.ok(!/[{}]|undefined/.test(t) && t.includes(n), t); } }
  assert.ok(uniq(Array.from({ length: 90 }, (_, i) => Y.prayerOf(dev, k, day(i)).r)));
}
const allDev = [...dev.m, ...dev.d, ...dev.n];
for (const f of ["r", "a", "p"]) assert.ok(uniq(allDev.map((x) => x[f])), f);
assert.equal(Y.fillName("{를} {가} {와} {의} {에게}", "영훈"), "영훈을 영훈이 영훈과 영훈의 영훈에게"); assert.equal(Y.fillName("{를} {의}", "민수"), "민수를 민수의"); assert.equal(Y.fillName("{를} {의} {가}"), "저를 제 제가");
// 시간대와 카운트다운
const T8 = (h, m = 0, s = 0) => new Date(2027, 0, 31, h, m, s);
assert.deepEqual([5, 6, 11, 12, 20, 21, 23].map((h) => Y.slotNow(T8(h))?.k), [undefined, "m", "m", "d", "d", "n", "n"]);
{ const x = Y.nextSlot(T8(14, 49, 21)); assert.equal(x.slot.k, "n"); assert.equal(Y.hms(x.at - T8(14, 49, 21)), "06:10:39"); const z = Y.nextSlot(T8(21)); assert.equal(z.slot.k, "m"); assert.equal(Y.hms(z.at - T8(21)), "09:00:00"); }
// 잠언은 날짜=장, 시편은 150편 순환
assert.equal(wis.prov.length, 31); assert.equal(wis.psalm.length, 150);
wis.prov.forEach((l, i) => l.forEach((x) => { assert.equal(readRef(x.r).b, 20); assert.equal(readRef(x.r).c, i + 1); assert.equal(x.t, bibleText(x.r)); }));
wis.psalm.forEach((x, i) => { assert.equal(readRef(x.r).c, i + 1); assert.equal(x.t, bibleText(x.r)); });
for (let i = 0; i < 400; i++) assert.equal(readRef(Y.proverbOf(wis, day(i)).r).c, day(i).getDate());
assert.ok(uniq(Array.from({ length: 150 }, (_, i) => Y.psalmOf(wis, day(i)).r)));
// 퀴즈: 근거 낱말이 실제 본문에 있고, 보기 넷이 모두 다르며, 한 달 안에 같은 문제가 없다
assert.ok(quiz.length >= 200 && quiz.length <= 300 && uniq(quiz.map((q) => q.q)));
for (const q of quiz) { assert.equal(q.t, bibleText(q.r), q.r); assert.ok(q.t.includes(q.k), `${q.q} → ${q.k}`); assert.equal(new Set([q.a, ...q.w]).size, 4, q.q); assert.ok([1, 2, 3].includes(q.lv)); }
for (let i = 0; i < 400; i++) { const l = Y.quizOf(quiz, day(i)); assert.deepEqual(l, Y.quizOf(quiz, new Date(2027, 0, 1 + i, 23, 59))); assert.equal(l.length, 5); assert.ok(l.every((q) => q.o.length === 4 && q.o.includes(q.a))); }
assert.ok(uniq(Array.from({ length: 30 }, (_, i) => Y.quizOf(quiz, day(i)).map((q) => q.q)).flat()));
{ const spot = [0, 0, 0, 0]; for (let i = 0; i < 200; i++) Y.quizOf(quiz, day(i)).forEach((q) => spot[q.o.indexOf(q.a)]++); assert.ok(Math.min(...spot) > 150, String(spot)); }
// 문양: 하루 한 조각, 열두 조각이면 다음 문양
const qd = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [dayKey(day(i)), 1]));
assert.deepEqual([0, 1, 12, 13, 48, 49].map((n) => { const p = Y.puzzle(qd(n)); return [p.art, p.got]; }), [[0, 0], [0, 1], [0, 12], [1, 1], [3, 12], [0, 1]]);
assert.deepEqual([...Y.CELLS].sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i));
// 연속과 배지
assert.equal(Y.bestStreak({ "2027-02-27": 1, "2027-02-28": 1, "2027-03-01": 1, "2027-03-05": 1 }), 3); assert.equal(Y.bestStreak({}), 0);
assert.equal(Y.BADGES.length, 12);
const got = (S) => Y.badgeState(S).filter((b) => b.on).map((b) => b.id), zero = sanitize(null);
assert.deepEqual(got(zero), []);
assert.deepEqual(got({ ...zero, pray: { "2027-01-01": "mdn", "2027-01-02": "mdn", "2027-01-03": "mdn", "2027-01-04": "m" }, days: qd(4), quiz: qd(5), read: { "40.1": "2027-01-01" } }), ["pray1", "st3", "pray10", "quiz1", "quiz5", "nt"]);
assert.deepEqual(got({ ...zero, psalm: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [dayKey(day(i)), 1])) }), []); // 같은 시편 서른 번은 서른 편이 아니다
assert.equal(Y.badgeState({ ...zero, read: Object.fromEntries(D.books.flatMap((b, i) => b.v.map((_, c) => [`${i + 1}.${c + 1}`, "2027-01-01"]))) }).find((b) => b.id === "bible").on, true);
{ const m = Y.monthCells({ ...zero, days: qd(5) }, 2027, 0); assert.equal(m.sum, 5); assert.equal(m.days.length, 31); assert.equal(m.lead, 5); assert.equal(Y.monthCells(zero, 2028, 1).days.length, 29); }
// 캘린더 파일
{ const c = Y.prayerICS("https://example.com/", T8(9)); assert.equal(c.match(/BEGIN:VEVENT/g).length, 3); assert.equal(c.match(/RRULE:FREQ=DAILY/g).length, 3); assert.equal(c.match(/BEGIN:VALARM/g).length, 3); for (const h of ["06", "12", "21"]) assert.ok(c.includes(`DTSTART:20270131T${h}0000\r\n`)); assert.ok(c.split("\r\n").every((l) => Buffer.byteLength(l) <= 75) && !/[^\r]\n/.test(c)); }
// 유료화는 꺼져 있고, 서버가 주지 않은 보너스는 없다
assert.deepEqual(PLUS, { PAYWALL_ENABLED: false, MONTH: 2990, YEAR: 29000, TRIAL_DAYS: 3, INVITE_DAYS: 3, INVITEE_BONUS_DAYS: 3, STREAK_BONUS: { 7: 1, 30: 3 } }); assert.deepEqual(granted, { events: [], invites: 0 });
// ── 체험 기간·초대·자람 ──
{
  const G = await import("../js/growth.js"), FC = await import("../js/firebase-config.js"), D1 = 864e5, t0 = Date.UTC(2027, 0, 1), St = (o) => ({ ...sanitize(null), trial: { start: t0 }, ...o });
  // 게이지: 3일에서 줄고, 끝나면 0. 보너스는 남은 날 뒤에 붙고, 끝난 뒤에 받으면 그때부터 다시 센다
  assert.deepEqual([0, 1, 3, 9].map((d) => { const t = G.trialOf(St(), t0 + d * D1, []); return [t.left / D1, t.on]; }), [[3, true], [2, true], [0, false], [0, false]]);
  assert.equal(G.trialOf(St(), t0 + 1.5 * D1, []).ratio, 0.5); assert.equal(G.trialOf(St(), t0 - D1, []).ratio, 1);
  assert.equal(G.trialOf(St({ bonus: { 7: t0 + D1 } }), t0 + D1, []).left, 3 * D1); assert.equal(G.trialOf(St(), t0 + D1, [{ at: t0 + D1, days: 3 }]).left, 5 * D1); assert.equal(G.trialOf(St({ bonus: { 30: t0 + 10 * D1 } }), t0 + 10 * D1, []).left, 3 * D1);
  assert.deepEqual([3 * D1, 2 * D1 + 5 * 36e5, 36e5 * 5 + 6e4 * 7, 6e4 * 9].map(G.leftText), ["3일 남음", "2일 5시간 남음", "5시간 7분 남음", "9분 남음"]); assert.ok(!/^0|NaN|-/.test(G.leftText(500)));
  // 연속 보너스는 7일·30일에 한 번씩만
  assert.deepEqual([6, 7, 8, 30].map((n) => G.dueBonus({}, n).map(Number)), [[], [7], [7], [7, 30]]); assert.deepEqual(G.dueBonus({ 7: t0 }, 9), []); assert.deepEqual(G.dueBonus({ 7: t0 }, 30).map(Number), [30]); assert.deepEqual(G.dueBonus({ 7: t0, 30: t0 }, 60), []);
  // 레벨 경계와 배경 잠금
  assert.deepEqual([0, 49, 50, 199, 200, 499, 500, 1199, 1200, 9999].map((p) => G.levelOf(p).name), ["씨앗", "씨앗", "새싹", "새싹", "꽃", "꽃", "열매", "열매", "큰나무", "큰나무"]);
  assert.deepEqual([G.levelOf(125).ratio, G.levelOf(125).left, G.levelOf(1200).ratio], [0.5, 75, 1]);
  assert.equal(G.pointsOf(St()), 0); assert.equal(G.pointsOf(St({ days: qd(2), pray: { "2027-01-01": "mdn" }, prov: { "2027-01-01": 1 }, heard: { "2027-01-01": 1 } })), 20 + 15 + 5 + 5); assert.equal(G.pointsOf(St(), 2), 60);
  assert.deepEqual(G.THEMES.map((t) => [t.id, t.lv]), [["dawn", 0], ["night", 1], ["glass", 2]]);
  assert.deepEqual([["glass", 1], ["glass", 2], ["night", 0], ["x", 4]].map(([id, l]) => G.themeOf(id, l).id), ["dawn", "glass", "dawn", "dawn"]);
  for (const t of G.THEMES) for (const k of ["bg", "olive", "pray"]) assert.ok(readdirSync(new URL("../icons", import.meta.url)).includes(`stage-${t[k]}.webp`));
  // 초대 코드와 링크
  for (let i = 0; i < 500; i++) assert.match(G.newCode(), /^[A-HJKMNP-Z2-9]{6,8}$/);
  globalThis.location = new URL("https://a.b/c/index.html?ref=X"); assert.equal(inviteUrl("ABC2345"), "https://a.b/c/?ref=ABC2345"); delete globalThis.location; assert.equal(G.refOf("?ref=abc2345", "ZZZ9999"), "ABC2345");
  for (const [q, mine] of [["?ref=ABC2345", "ABC2345"], ["?ref=AB0123I", ""], ["?ref=<b>", ""], ["?ref=", ""], ["", ""], ["?ref=ABCDEFGHJ", ""]]) assert.ok(!G.refOf(q, mine), q);
  // 저장본 정화
  const s = sanitize({ set: { bg: "x" }, trial: { start: "1" }, bonus: { 7: t0, 8: t0, 30: Date.now() + 9e9 }, heard: { "2027-01-01": 1, x: 1 }, code: "ABC2345", ref: "ABC2345" });
  assert.deepEqual([s.set.bg, s.trial, s.bonus, s.heard, s.code, s.ref], ["dawn", null, { 7: t0 }, { "2027-01-01": 1 }, "ABC2345", ""]);
  assert.deepEqual(sanitize(null).trial, null); assert.equal(sanitize({ ref: "abc<" }).ref, "");
  // 게이지는 "말씀 동행"으로 부르고, 받은 초대 코드 값은 화면에 내지 않는다
  { const { S, replaceAll } = await import("../js/store.js"), { gauge } = await import("../js/member.js"); for (const [start, word] of [[Date.now(), "말씀 동행"], [1, "모두 열려 있어요"]]) { replaceAll({ trial: { start }, ref: "ABC2345" }); const h = gauge(); assert.ok(S.ref && h.includes(word) && h.includes("확인 대기") && h.includes(`말씀 나누기 +${PLUS.INVITE_DAYS}일`) && !/체험|ABC2345/.test(h)); } replaceAll(null); }
  // 로그인 설정이 모두 차 있고, CSP는 세 주소만 열며, 서버의 보상 값은 앱과 같으며, 비밀값과 선캐시 규칙을 지킨다
  const f = readFileSync(new URL("../functions/index.js", import.meta.url), "utf8"), html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.equal(FC.authReady(), true);
  assert.equal(html.match(/connect-src[^;]*/)[0], `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://${FC.FUNCTIONS_REGION}-${FC.FIREBASE.projectId}.cloudfunctions.net`);
  const back = readFileSync(new URL("../auth-kakao.html", import.meta.url), "utf8"); assert.ok(back.includes('location.replace("./" + location.search)') && f.includes('/bible-hymnal/auth-kakao.html"') && !f.includes("APP_URL")); assert.ok(!sw.match(/SHELL = (\[.*?\])/)[1].includes("auth-kakao") && sw.includes('endsWith("/auth-kakao.html")) return')); assert.ok(!/functions\/|firestore/.test(sw));
  assert.ok(f.includes(`INVITE_DAYS = ${PLUS.INVITE_DAYS}, INVITEE_BONUS_DAYS = ${PLUS.INVITEE_BONUS_DAYS}`) && f.includes(`CODE = ${G.CODE}`) && f.includes('defineSecret("KAKAO_CLIENT_SECRET")') && !/KAKAO_CLIENT_SECRET\s*[:=]\s*["'`]/.test(f));
}
// 새 기록도 모양이 맞는 것만
{ const s = sanitize({ pray: { "2027-01-01": "mn", "2027-01-02": "mm", "2027-01-03": "<b>" }, quiz: { "2027-01-01": 1, x: 1 }, prov: { "2027-01-01": 32, "2027-01-02": 2 }, psalm: { "2027-01-01": 150 }, recent: ["40.3", "<i>", 5], qz: { d: "2027-01-01", i: 9 }, name: " 가나다라마바사아자차카타파하 " });
  assert.deepEqual([s.pray, s.quiz, s.prov, s.psalm, s.recent, s.qz, s.name], [{ "2027-01-01": "mn" }, { "2027-01-01": 1 }, { "2027-01-02": 2 }, { "2027-01-01": 150 }, ["40.3"], null, "가나다라마바사아자차카타"]); }

// 읽어주기: 나눈 토막을 이으면 원문 그대로이고, 어느 토막도 15초를 넘길 만큼 길지 않다
const V = await import("../js/tts.js");
D.books.forEach((b, i) => J(`search/${i + 1}.json`).flat().filter(Boolean).forEach((t) => { const p = V.splitText(t); assert.equal(p.join(" "), t.trim().split(/\s+/).join(" ")); assert.ok(p.every((x) => x.length <= 24 && /[가-힣]/.test(x)), t); }));
const verse = (b, c, v) => V.splitText(J(`search/${b}.json`)[c - 1][v - 1]);
assert.deepEqual(verse(19, 23, 1), ["여호와는 나의 목자시니", "내가 부족함이 없으리로다"]);
assert.deepEqual(verse(43, 3, 16), ["하나님이 세상을 이처럼 사랑하사", "독생자를 주셨으니", "이는 저를 믿는 자마다 멸망치 않고", "영생을 얻게 하려 하심이니라"]);
assert.deepEqual(verse(1, 1, 5), ["빛을 낮이라 칭하시고", "어두움을 밤이라 칭하시니라", "저녁이 되며", "아침이 되니", "이는 첫째 날이니라"]);
assert.deepEqual(verse(1, 1, 2), ["땅이 혼돈하고 공허하며", "흑암이 깊음 위에 있고", "하나님의 신은 수면에 운행하시니라"]);
assert.deepEqual(verse(10, 11, 16), ["요압이 그 성을 살펴", "용사들의 있는줄을 아는 그곳에 우리아를 두니"]);
assert.deepEqual(["밤이라 칭하시니라", "죽임을 당하였도다", "오리라 하시거늘", "함께해 주세요.", "공허하며", "하나님이 가라사대", "주시고,", "여호와의 천사", "목자들이 밖에서", "그 성을 살펴"].map(V.restAfter), [0.8, 0.8, 0.8, 0.8, 0.52, 0.52, 0.52, 0.38, 0.38, 0.38]);
assert.ok(!readdirSync(new URL("../js", import.meta.url)).some((f) => /\(\?<[=!]/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), "utf8")))); // 사파리 16.3 이하는 뒤돌아보기 정규식이 있으면 앱이 열리지 않는다
assert.deepEqual(V.splitText("떡과, 물과, 기름을 주시고, 쉬게 하셨어요. 아멘."), ["떡과, 물과,", "기름을 주시고,", "쉬게 하셨어요.", "아멘."]);
assert.deepEqual(V.splitText("감사합니다. 오늘도 함께해 주세요! 아멘"), ["감사합니다.", "오늘도 함께해 주세요!", "아멘"]); assert.deepEqual(V.splitText("  "), []);
assert.equal(V.spoken("시편 119편 105절, 3장 10절, 70명, 5000명, 1,000"), "시편 백십구편 백오절, 삼장 십절, 70명, 오천명, 1,000");
assert.equal(V.sayRef("빌립보서 4:6-7"), "빌립보서 4장 6절에서 7절");
// ── 풀잎TTS ── 파일이 공식 배포본 그대로인지, 모든 절이 발음으로 바뀌는지, 실제로 소리가 나는지
const PU = await import("../js/pulip.js"), G2P = createRequire(import.meta.url)("../vendor/pulip/korean-g2p.js"), raw = PU.FILES.map((f) => { const gz = readFileSync(new URL(`../vendor/${f.url}`, import.meta.url)), b = gunzipSync(gz); assert.equal(gz.length, f.size); assert.equal(createHash("sha256").update(b).digest("hex"), f.sha); return b; });
let spokenN = 0;
const speakable = (t) => V.splitText(V.spoken(t)).forEach((x) => { const { ids, stress } = G2P.phonemize(x); assert.ok(ids.length > 2 && ids.length === stress.length && ids.every((n) => n >= 3 && n !== 4 && n <= 141 || n === 1 || n === 2), x); });
D.books.forEach((b, i) => J(`search/${i + 1}.json`).forEach((ch) => ch.forEach((t) => { spokenN++; if (t) speakable(t); }))); // 빈 절은 앞 절에 합쳐진 번호
assert.equal(spokenN, 31101);
for (const f of ["devotional", "quiz"]) JSON.stringify(J(`${f}.json`)).match(/"[^"]*[가-힣][^"]*"/g).forEach((x) => speakable(x.slice(1, -1)));
assert.ok(!readdirSync(new URL("../vendor", import.meta.url), { recursive: true }).some((f) => /\.(webp|png|jpe?g|svg|gif)$/i.test(f))); // 캐릭터 그림은 쓸 수 없다
assert.ok(!PU.CACHE.startsWith("bh-") && !/vendor/.test(readFileSync(new URL("../sw.js", import.meta.url), "utf8").match(/SHELL = (\[.*?\])/)[1]));
{
  const ort = await import("../vendor/ort/ort.wasm.min.mjs"), { ids, stress } = G2P.phonemize("여호와는 나의 목자시니");
  Object.assign(ort.env.wasm, { numThreads: 1, wasmPaths: new URL("../vendor/ort/", import.meta.url).href, wasmBinary: raw[1] });
  const s = await ort.InferenceSession.create(raw[0], { executionProviders: ["wasm"] }), I = (a, d = [1, a.length]) => new ort.Tensor("int64", BigInt64Array.from(a, BigInt), d), F = (v) => new ort.Tensor("float32", Float32Array.of(v), [1]);
  for (const v of [0, 1, 2]) { const { data } = (await s.run({ tokens: I(ids), stress: I(stress), voice: I([v], [1]), speed: F(1), pitch_shift: F(0), pitch_range: F(1) })).audio; assert.ok(data.length > 24000 && data.length < 96000 && data.some((x) => Math.abs(x) > 0.1)); }
}
{ const s = sanitize({ set: { engine: "x", tone: 7, toneV: 1 } }).set; assert.deepEqual([s.engine, s.tone], ["pulip", 2]); assert.equal(sanitize({ set: { engine: "device" } }).set.engine, "device"); }
// 목소리: toneV 없는 옛 저장본만 한 번 바람(2)으로 옮기고, 그 뒤 고른 값은 그대로 둔다
{ const t = (set) => { const s = sanitize(set && { set }).set; assert.equal(s.toneV, 1); return s.tone; }; assert.equal(t(null), 2); for (const tone of [0, 1, 2]) { assert.equal(t({ tone }), 2); assert.equal(t({ tone, toneV: 1 }), tone); assert.equal(t(sanitize({ set: { tone, toneV: 1 } }).set), tone); } assert.deepEqual([sanitize(null).set.rate, sanitize({ set: { rate: 1, rateV: 2, tone: 1 } }).set.rate], [0.85, 1]); }
{ const { S, replaceAll } = await import("../js/store.js"); replaceAll({ set: { tone: 1, rate: 1.15, rateV: 2 } }); assert.deepEqual([S.set.tone, S.set.toneV, S.set.rate], [2, 1, 1.15]); replaceAll({ set: { tone: 1, toneV: 1 } }); assert.equal(S.set.tone, 1); }
assert.equal(V.sayRef("빌립보서 4:6-7 "), "빌립보서 4장 6절에서 7절"); assert.equal(V.sayRef("시편 23:1"), "시편 23편 1절");
assert.deepEqual(V.koVoices([{ lang: "ko-KR" }, { lang: "ko_KR" }, { lang: "en-US" }, { lang: "kok-IN" }, { lang: "ko" }]).length, 3);
{ const g = (set) => { const s = sanitize({ set }).set; return [s.rate, s.voice, s.next]; }; assert.deepEqual(g({ rate: 1.2, voice: "x", next: false }), [1.15, "x", false]); assert.deepEqual(g({ rate: 9, voice: 3, next: "y" }), [0.85, "", true]); assert.deepEqual(g({}), [0.85, "", true]); }
// 속도: 옛 저장본(rateV 없음)만 한 번 옮기고, 새 저장본에서 고른 값은 그대로 둔다
{ const r = (set) => { const s = sanitize({ set }).set; assert.equal(s.rateV, 2); return s.rate; }; assert.deepEqual([0.8, 1, 1.2, 0.7].map((rate) => r({ rate })), [0.85, 0.85, 1.15, 0.85]); for (const rate of V.RATES) { assert.equal(r({ rate, rateV: 2 }), rate); assert.equal(r(sanitize({ set: { rate, rateV: 2 } }).set), rate); } assert.equal(r({ rate: 1.2, rateV: 2 }), 0.85); assert.equal(r(sanitize({ set: { rate: 1 } }).set), 0.85); }
assert.deepEqual(V.RATES.map((x) => V.rateText(x)), ["0.7배", "0.85배", "1.0배", "1.15배"]);
console.log("매일:", dev.m.length, "일 × 3 기도 ·", quiz.length, "문항 ·", Y.BADGES.length, "배지 ·", Y.ARTS.length, "문양 ×", Y.PIECES, "조각");
console.log("모두 통과:", n, "절 ·", D.hymns.length, "곡 ·", D.topics.length, "주제");
