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
  assert.equal(html.match(/connect-src[^;]*/)[0], `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://${FC.FUNCTIONS_REGION}-${FC.FIREBASE.projectId}.cloudfunctions.net https://firestore.googleapis.com`);
  const back = readFileSync(new URL("../auth-kakao.html", import.meta.url), "utf8"); { // 돌아온 값을 맡기고 #/me로 연다. 저장소가 막혀 있으면 주소로 넘긴다
    const run = (search, blocked) => { const kept = {}; let to; new Function("location", "localStorage", back.match(/<script>([^]*)<\/script>/)[1])({ search, replace: (u) => { to = u; } }, { setItem: (k, v) => { if (blocked) throw 1; kept[k] = JSON.parse(v); } }); return [to, kept["bh-auth-return"]?.q]; };
    assert.deepEqual([run("?code=a&state=b"), run("?code=a&state=b", true), run("")], [["./#/me", "?code=a&state=b"], ["./?code=a&state=b", undefined], ["./#/me", undefined]]);
    const { loginRow, setAccount } = await import("../js/member.js"); // 로그인 줄은 서버가 확인한 계정만 "로그인 중"으로 쓴다
    for (const [a, t, s] of [[null, "<strong>로그인</strong>", "약관에 동의하고 시작해 주세요"], [false, "확인하지 못했어요", "다시 확인"], [{ via: "카카오", name: "<b>", email: "a@b.c" }, "내 계정 · 카카오 로그인 중", "&#60;b&#62; · a@b.c"], [{ via: "Google", name: "", email: "" }, "내 계정 · Google 로그인 중", "계정 관리 · 로그아웃 · 삭제"]]) { const h = loginRow(a); assert.ok(h.includes(t) && h.includes(s) && (a ? true : !h.includes("로그인 중")), h); }
    setAccount(undefined); assert.ok(loginRow().includes("로그인 확인하는 중…")); setAccount(null); assert.ok(loginRow().includes("약관에 동의하고"));
  }
  assert.ok( f.includes('"https://biblebyme.com/auth-kakao.html"') && !f.includes("APP_URL")); assert.ok(!sw.match(/SHELL = (\[.*?\])/)[1].includes("auth-kakao") && sw.includes(String.raw`/\/(auth-kakao|privacy|account-delete)(\.html)?$/.test(u.pathname)) return`)); assert.ok(!/functions\/|firestore/.test(sw));
  assert.ok(f.includes(`INVITE_DAYS = ${PLUS.INVITE_DAYS}, INVITEE_BONUS_DAYS = ${PLUS.INVITEE_BONUS_DAYS}`) && f.includes(`CODE = ${G.CODE}`) && f.includes('defineSecret("KAKAO_CLIENT_SECRET")') && !/KAKAO_CLIENT_SECRET\s*[:=]\s*["'`]/.test(f));
}
// ── 이름과 주소 ──
{
  const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), T = "성경곁에 - 매일 읽어주는 성경", m = JSON.parse(rd("manifest.webmanifest")), html = rd("index.html"), f = rd("functions/index.js");
  assert.deepEqual([m.name, m.short_name, m.id, m.start_url, m.scope], [T, "성경곁에", "/", "/", "/"]); assert.ok(m.shortcuts.every((s) => s.url.startsWith("/#/")) && m.icons.every((i) => i.src.startsWith("/icons/")));
  assert.ok(html.includes(`<title>${T}</title>`) && html.includes('og:url" content="https://biblebyme.com/"') && html.includes('og:image" content="https://biblebyme.com/icons/og.png"') && html.includes('apple-mobile-web-app-title" content="성경곁에"')); assert.equal(rd("CNAME"), "biblebyme.com\n");
  const pages = ["terms.html", "privacy.html", "account-delete.html"], ui = ["index.html", "manifest.webmanifest", "auth-kakao.html", "sw.js", ...pages, ...readdirSync(new URL("../js", import.meta.url)).map((n) => `js/${n}`)];
  for (const p of [...ui, "README.md", "functions/push.js", "functions/index.js", "tools/build_app.py"]) assert.ok(!rd(p).includes("말씀과" + " 찬송"), p); for (const p of ui) assert.ok(!/craftburgers/i.test(rd(p)), p);
  for (const p of pages) assert.ok(rd(p).includes("topmaner2@gmail.com") && !/<script|https?:\/\/(?!biblebyme\.com)/.test(rd(p)), p);
  globalThis.location = new URL("https://biblebyme.com/?x=1#/me"); assert.equal(inviteUrl("ABC2345"), "https://biblebyme.com/?ref=ABC2345"); delete globalThis.location;
  for (const o of ["https://biblebyme.com", "https://www.biblebyme.com"]) assert.ok(f.includes(`"${o}"`)); assert.ok(f.includes("ORIGINS.includes(from) ? from : APP_ORIGIN.value()") && f.includes('VAPID_SUBJECT = "https://biblebyme.com/"'));
}
// ── 시작 화면 ──
{
  const M = await import("../js/member.js"), rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), T = rd("terms.html"), sw = rd("sw.js"), { PLUS } = await import("../js/plus.js");
  // 필수 두 가지가 모두 있어야 시작한다. 알림은 선택이고, 약관이 바뀌면 다시 받는다
  assert.deepEqual([[1, 1, 0], [1, 1, 1], [1, 0, 1], [0, 1, 1], [0, 0, 0]].map(([t, p, n]) => M.canStart({ terms: !!t, privacy: !!p, push: !!n })), [true, true, false, false, false]);
  const no = { terms: false, privacy: false, push: false }; for (const x of [null, "{", "[]", '{"v":"2020-01-01","terms":true,"privacy":true}', `{"v":"${M.TERMS}","terms":1}`]) assert.deepEqual(M.readAgree(x), no);
  assert.deepEqual(M.readAgree(JSON.stringify({ v: M.TERMS, terms: true, privacy: true })), { terms: true, privacy: true, push: false });
  const g = M.gateHTML(false); for (const t of ["성경곁에", "전체 동의", "[필수]</b> 서비스 이용약관 동의", "[필수]</b> 개인정보처리방침 동의", "[선택]</b> 아침·점심·저녁 말씀 알림 받기", 'href="terms.html"', 'href="privacy.html"', 'data-p="google"', 'data-p="kakao"', "tel:109"]) assert.ok(g.includes(t), t);
  assert.ok(!M.gateHTML(true).includes("data-p=")); const [y, m, d] = M.TERMS.split("-").map(Number); assert.ok(T.includes(`시행일 ${y}년 ${m}월 ${d}일`));
  for (const t of [PLUS.MONTH, PLUS.YEAR].map((n) => `${n.toLocaleString("ko-KR")}원`)) assert.ok(T.includes(t)); assert.ok(T.includes(`말씀 동행 ${PLUS.TRIAL_DAYS}일`) && T.includes(`모두 ${PLUS.INVITE_DAYS}일씩`));
  const shell = JSON.parse(sw.match(/SHELL = (\[.*?\])/)[1]); assert.ok(shell.includes("terms.html") && shell.includes("css/page.css") && !shell.includes("privacy.html"));
  for (const p of ["js/member.js", "js/views.js", "js/app.js", "privacy.html", "account-delete.html", "README.md"]) assert.ok(!/로그인 \(선택\)|로그인하지 않아도|로그인 없이|하지 않아도 모두/.test(rd(p)), p);
}
// ── 간증 나눔 ──
{
  const F = await import("../functions/testimony.js"), C = await import("../js/testimony.js"), rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), own = JSON.parse(rd("data/testimonies.json")), idx = rd("functions/index.js");
  // 명간증: 28편, id와 인물이 겹치지 않고, 종류마다 네 편 이상, 제 필터를 스스로 통과한다
  assert.ok(own.length >= 25 && own.length <= 30 && new Set(own.map((t) => t.id)).size === own.length && new Set(own.map((t) => t.person)).size === own.length); assert.deepEqual(C.CATS, F.CATS);
  for (const t of own) { assert.ok(F.isCurated(t.id) && F.CATS.includes(t.category) && /^(해외|국내) · ./.test(t.badge) && t.title && t.source.length > 10 && t.body.length >= 400 && t.body.length <= 900, t.id); assert.equal(F.filterText(t.title, t.body), null, t.id); }
  for (const c of F.CATS) assert.ok(own.filter((t) => t.category === c).length >= (c === "해외 이야기" ? 12 : 4), c);
  // 막을 글과 통과할 글. 아픈 경험을 적은 회복 간증은 막지 않는다
  for (const t of ["연락 주세요 010-1234-5678", "01012345678", "공일공 일이삼사", "test@naver.com", "bit.ly/abc", "https://a.b", "t.me/abc", "오픈채팅으로 오세요", "국민은행 123456-78-123456", "900101-1234567", "씨발", "시.발 놈", "ㅅㅂ 진짜", "개새끼야", "조건만남 해요", "토토사이트 추천", "주식 리딩방 오세요", "코인 투자 하실 분", "당일대출 가능합니다", "쿠폰 코드 드려요", "회원 모집합니다", "제품 판매합니다", "신천지 말씀이 참 진리입니다", "성경공부 신청하세요", "개종하세요", "ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ", "좋아요 ".repeat(9)]) assert.ok(F.filterText(t), t);
  for (const t of ["도박 중독에서 벗어나게 하신 하나님께 감사드려요. 토토에 빠져 집을 잃을 뻔했습니다", "주식으로 큰돈을 잃고 기도원에 올라가 사흘을 울었어요", "친구의 전도로 부흥회에 갔다가 은혜를 받았습니다", "구역 성경공부에 초대받아 갔어요", "신천지에서 빠져나와 다시 교회로 돌아왔습니다", "2026-12-25 성탄절에 세례를 받았어요", "요한복음 3:16, 시편 23편 1-6절", "ㅠㅠㅠㅠㅠㅠㅠㅠㅠ 감사합니다!!!!!!!!!", "신앙의 시발점이 되었습니다", "잠을 자지 못하고 앞을 보지 못했어요", "대출이 막혀 막막할 때 상담해 주신 목사님", "1,500,000원이 필요했는데"]) assert.equal(F.filterText(t), null, t);
  // 길이의 경계
  const ok = { title: "가나다라", category: F.CATS[0], body: "가".repeat(10) + "나다라마바사아자차카".repeat(2), nickname: "성도" }, L = (n) => "가나다라마".repeat(400).slice(0, n);
  assert.deepEqual(F.readTestimony(ok).value, ok); assert.equal(F.readTestimony({ ...ok, nickname: " 은\u200b혜 " }).value.nickname, "은혜");
  for (const [k, n, y] of [["title", 3, 0], ["title", 4, 1], ["title", 60, 1], ["title", 61, 0], ["body", 29, 0], ["body", 30, 1], ["body", 1500, 1], ["body", 1501, 0], ["nickname", 1, 0], ["nickname", 2, 1], ["nickname", 12, 1], ["nickname", 13, 0]]) assert.equal(!!F.readTestimony({ ...ok, [k]: L(n) }).value, !!y, k + n);
  for (const b of [null, {}, { ...ok, category: "성도 나눔" }, { ...ok, nickname: "a@b" }, { ...ok, nickname: "나01012" }, { ...ok, title: 1234 }]) assert.ok(F.readTestimony(b).reason);
  // 점수, 한국 달, 되짚을 수 없는 작성자 표시, AI 답 읽기
  assert.equal(F.scoreOf(3, 2), 7); assert.equal(F.monthOf(Date.UTC(2026, 11, 31, 15)), "2027-01"); assert.equal(C.monthNow(Date.UTC(2026, 11, 31, 14, 59)), "2026-12");
  assert.match(F.authorKeyOf("kakao_1", "s"), /^[0-9a-f]{32}$/); assert.notEqual(F.authorKeyOf("kakao_1", "s"), F.authorKeyOf("kakao_1", "t"));
  const say = (x) => ({ candidates: [{ content: { parts: [{ text: x }] } }] }); assert.deepEqual(F.readVerdict(say('{"allow":true}')), { allow: true, reason: "" }); assert.equal(F.readVerdict(say('{"allow":false,"reason":"광고예요"}')).reason, "광고예요"); for (const x of [{}, say("예"), say('{"allow":"yes"}')]) assert.throws(() => F.readVerdict(x));
  // 이달의 간증: 이번 달 최고점, 같으면 최신, 없으면 명간증 점수, 그것도 없으면 첫 편
  const P = (id, score, createdAt, month = "2027-01") => ({ id, score, createdAt, month, category: F.CATS[0] }), ps = [P("a", 3, 1), P("b", 3, 2), P("c", 9, 3, "2026-12")];
  assert.equal(C.bestOf(own, ps, {}, "2027-01").id, "b"); assert.equal(C.bestOf(own, [], { "c-05": { score: 4 } }, "2027-01").id, "c-05"); assert.equal(C.bestOf(own, [], null, "2027-01").id, own[0].id);
  assert.deepEqual(C.pick("전체", own, ps, ps[1]).slice(0, 3).map((t) => t.id), ["a", "c", own[0].id]); assert.equal(C.pick("성도 나눔", own, ps).length, 3); assert.ok(C.pick(F.CATS[0], own, ps).every((t) => t.category === F.CATS[0]));
  // 규칙과 색인, 함수 이름, 없는 비밀값을 묶지 않는지, 숨긴 작성자 저장
  const rule = (n) => rd("firestore.rules").split(`match /${n}/`)[1].split("match /")[0]; assert.ok(rule("testimonies").includes('resource.data.status == "approved"') && rule("testimonies").includes("write: if false") && rule("testimonyStats").includes("write: if false")); for (const n of ["testimonyReports", "testimonyRate", "testimonyMeta", "pushSubs"]) assert.ok(rule(n).includes("read, write: if false"), n);
  const ix = JSON.parse(rd("firestore.indexes.json")); assert.deepEqual(ix.indexes[0].fields.map((f) => `${f.fieldPath} ${f.order}`), ["status ASCENDING", "createdAt DESCENDING"]); assert.equal(ix.fieldOverrides.length, 1);
  for (const n of ["submitTestimony", "toggleAmenTestimony", "recordShareTestimony", "reportTestimony", "snsAuth", "claimInvite", "deleteAccount", "savePushToken", "removePushToken", "sendDailyWordPush"]) assert.ok(idx.includes(`export const ${n} = `), n);
  assert.ok(!/defineSecret\("GEMINI/.test(idx) && !/AIza/.test(idx)); assert.deepEqual(sanitize({ blocks: ["a".repeat(32), "a".repeat(32), "kakao_1", 3] }).blocks, ["a".repeat(32)]); assert.ok(JSON.parse(rd("sw.js").match(/SHELL = (\[.*?\])/)[1]).includes("data/testimonies.json"));
}
// ── 앱 켤 때 말씀 화면 ──
{
  const O = await import("../js/opening.js"), rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), app = rd("js/app.js"), js = rd("js/opening.js"), css = rd("css/app.css");
  assert.deepEqual([null, {}, { opening: false }, { opening: "x" }, { opening: 0 }].map((x) => sanitize(x).opening), [true, true, false, true, true]);
  const yes = { gated: false, setting: true, seen: false, search: "", hash: "" }, go = (o) => O.shouldOpening({ ...yes, ...o });
  for (const o of [{}, { hash: "#/today" }, { hash: "#/testimonies" }, { hash: "#/me" }, { search: "?utm=1" }]) assert.equal(go(o), true, JSON.stringify(o));
  for (const o of [{ gated: true }, { setting: false }, { seen: true }, { search: "?testimony=c-04" }, { search: "?ref=K7M2Q9X" }, { search: "?state=a" }, { search: "?code=a" }, { search: "?error=access_denied" }, { hash: "#/pray/m" }, { hash: "#/pray/m?amen=1" }, { hash: "#/testimony/c-04" }, { hash: "#/ask" }, { hash: "#/bible" }, { hash: "#/hymns" }, { hash: "#/ask/thanks" }, { hash: "#state=a&id_token=b" }]) assert.equal(go(o), false, JSON.stringify(o));
  // 270절 모두 글자와 띄어쓰기가 원문 그대로이고, 1.2초 안에 펼쳐진다
  for (const k of ["m", "d", "n"]) for (const x of dev[k]) { const h = O.verseHTML(x.t); assert.equal(h.replace(/<[^>]*>/g, ""), x.t); assert.ok(Math.max(...[...h.matchAll(/delay:([\d.]+)s/g)].map((m) => +m[1])) + .5 <= 1.2); }
  const h = O.openingHTML(dev.m[0].t, "요한복음 1:5"); for (const t of ['role="dialog"', 'aria-modal="true"', "요한복음 1:5", 'data-a="opening-amen"', "🙏</span> 아멘</button>"]) assert.ok(h.includes(t), t);
  assert.ok(/@media\(prefers-reduced-motion:reduce\)\{\*,\*:before,\*:after\{animation:none!important/.test(css) && /@keyframes op-w\{from\{/.test(css) && js.includes("now || calm()")); // 움직임을 줄인 설정이면 처음부터 다 보인다
  assert.ok(!/playChime|Audio|\.play\(|prayer_chime|push\.js/.test(js)); assert.ok(app.includes("if (moved || amen) N.playChime();") && /export function playChime\(\) \{\n  if \(!S\.sound\) return;/.test(rd("js/push.js"))); // 앱을 켤 때는 언제나 무음이다. 기도 화면의 종소리는 그대로
  assert.match(rd("js/views.js"), /role="switch" aria-checked="\$\{S\.opening\}" aria-label="앱 켤 때 말씀 화면" data-a="opening-toggle"/); assert.equal(app.match(/O\.open\(/g).length, 1); assert.ok(app.includes("closeStage(); O.close(true);") && JSON.parse(rd("sw.js").match(/SHELL = (\[.*?\])/)[1]).includes("js/opening.js"));
}
// ── 말씀 알림 ──
{
  const N = await import("../js/push.js"), F = await import("../functions/push.js"), rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), idx = rd("functions/index.js");
  // 기본 시각은 하루 세 때 기도와 같고, 30분 단위만 받는다
  const P = sanitize(null).push; assert.deepEqual(P, { times: { m: "06:00", d: "12:00", n: "21:00" }, enabled: { m: true, d: true, n: true }, hide: 0, synced: "", intro: 0 }); for (const s of Y.SLOTS) assert.equal(+P.times[s.k].slice(0, 2), s.h);
  assert.deepEqual([N.TIMES.length, N.TIMES[0], N.TIMES[1], N.TIMES[47]], [48, "00:00", "00:30", "23:30"]);
  assert.deepEqual(sanitize({ push: { times: { m: "06:15", d: "13:30", n: 9 }, enabled: { m: false, d: "x" }, hide: 9e15, synced: "<b>" } }).push, { times: { m: "06:00", d: "13:30", n: "21:00" }, enabled: { m: false, d: true, n: true }, hide: 0, synced: "", intro: 0 });
  // 상태와 문구
  const st = (o) => N.stateOf({ ios: false, standalone: false, supported: true, permission: "default", subscribed: false, ...o });
  assert.deepEqual([st({}), st({ permission: "denied" }), st({ permission: "granted" }), st({ permission: "granted", subscribed: true }), st({ supported: false }), st({ ios: true, supported: false }), st({ ios: true, standalone: true })], ["default", "denied", "off", "on", "unsupported", "ios", "default"]);
  assert.deepEqual([["iPhone", 5], ["Macintosh", 5], ["Macintosh", 0], ["Android SamsungBrowser/25", 5], ["Android Chrome", 5]].map((a) => N.device(...a)), ["ios", "ios", "chrome", "samsung", "chrome"]);
  assert.equal(N.summary("on", P), "아침 6:00 · 점심 12:00 · 저녁 21:00"); assert.equal(N.summary("off", P), "꺼짐"); assert.equal(N.summary("on", { ...P, enabled: { m: false, d: false, n: false } }), "꺼짐");
  assert.deepEqual(["default", "on", "denied", "unsupported", undefined].map((s) => N.showBanner(s, P, 5)), [true, false, false, false, false]); assert.deepEqual([9, 10].map((t) => N.showBanner("default", { ...P, hide: 10 }, t)), [false, true]);
  for (const [s, t, a] of [["default", "위쪽 창에서 [허용]을 눌러 주세요.", "push-on"], ["denied", "주소창 왼쪽의 자물쇠", "push-check"], ["ios", "[공유 → 홈 화면에 추가]를 해야", "ics"], ["on", "오늘부터 아침·점심·저녁 말씀이 도착해요.", "push-test"], ["unsupported", "이 브라우저에서는 알림을 보낼 수 없어요.", "ics"]]) { const h = N.statusHTML(s, P, "chrome"); assert.ok(h.includes(t) && h.includes(`data-a="${a}"`), s); }
  // 첫 실행 안내: 묻기 전이고 처음일 때만. 권한은 단추를 누른 그 자리에서 바로 묻는다
  assert.deepEqual(["default", "on", "off", "denied", "ios", "unsupported", undefined].map((s) => N.showIntro(s, P)), [true, false, false, false, false, false, false]); assert.equal(N.showIntro("default", { ...P, intro: 1 }), false);
  assert.deepEqual([1, 0, true, "1", 2].map((intro) => sanitize({ push: { intro } }).push.intro), [1, 0, 0, 0, 0]);
  for (const t of ["아침 · 점심 · 저녁, 말씀을 전해드릴까요?", "하루 세 번(기본 06·12·21시) 짧은 기도를 보내드려요. 시간은 언제든 바꿀 수 있어요.", 'data-a="push-on"', "말씀 알림 받기", "나중에"]) assert.ok(N.introHTML().includes(t), t);
  assert.match(rd("js/push.js"), /async function turnOn\(\) \{\n  await Notification\.requestPermission\(\)/); assert.equal(rd("js/push.js").match(/requestPermission\(/g).length, 1);
  assert.ok(idx.includes('import { setVapidDetails, sendNotification } from "web-push";') && !idx.includes("webpush")); // web-push 4는 default export가 없다
  // 서버: 받은 값 검사
  const ok = { subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }, times: P.times, enabled: P.enabled }, mod = (f) => { const b = structuredClone(ok); f(b); return F.readSub(b); };
  assert.deepEqual(F.readSub({ ...ok, extra: 1 }), { ...ok.subscription, times: P.times, enabled: P.enabled, name: "" });
  for (const [n, want] of [[" 민수 ", "민수"], ["김\n  영훈", "김 영훈"], ["민\u0007\u200b수", "민수"], ["가".repeat(20), "가".repeat(12)], [5, ""], [null, ""], [{}, ""], ["\u202e", ""]]) assert.equal(F.readSub({ ...ok, name: n }).name, want);
  for (const h of ["web.push.apple.com", "updates.push.services.mozilla.com", "wns2-par02p.notify.windows.com"]) assert.ok(mod((b) => { b.subscription.endpoint = `https://${h}/x`; }), h);
  for (const e of ["http://fcm.googleapis.com/x", "https://evil.com/x", "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com@evil.com/x", "https://fcm.googleapis.com:99/x", "https://localhost/x", `https://fcm.googleapis.com/${"a".repeat(2048)}`, 1]) assert.equal(mod((b) => { b.subscription.endpoint = e; }), null);
  for (const f of [(b) => { b.times.m = "06:15"; }, (b) => { b.times.n = "24:00"; }, (b) => { delete b.times.d; }, (b) => { b.enabled.m = 1; }, (b) => { b.subscription.keys.auth = "a b"; }, (b) => { b.subscription.keys = null; }]) assert.equal(mod(f), null);
  assert.equal(F.readSub(null), null); assert.equal(F.readSub([]), null); assert.match(F.subId("x"), /^[0-9a-f]{64}$/);
  // 서버: 한국 시각, 늦게 깨어나도 같은 칸, 하루 한 번, 앱과 같은 절
  assert.deepEqual(F.kst("2026-12-31T21:00:00Z"), { today: "2027-01-01", hhmm: "06:00" }); assert.deepEqual(F.kst("2027-01-01T03:04:59Z"), { today: "2027-01-01", hhmm: "12:00" }); assert.deepEqual(F.kst("2027-01-01T15:30:00Z"), { today: "2027-01-02", hhmm: "00:30" });
  const at = { today: "2027-01-01", hhmm: "06:00" }; assert.deepEqual([F.isDue(ok, "m", at), F.isDue(ok, "d", at), F.isDue({ ...ok, lastSent: { m: "2027-01-01" } }, "m", at), F.isDue({ ...ok, lastSent: { m: "2026-12-31" } }, "m", at), F.isDue({ ...ok, enabled: { m: false } }, "m", at)], [true, false, false, true, false]);
  for (let i = 0; i < 200; i++) for (const k of ["m", "d", "n"]) { const w = Y.prayerOf(dev, k, day(i)), p = F.payloadOf(k, { today: dayKey(day(i)) }, ["", "민수", "영훈", "Amy"][i % 4]); assert.deepEqual(F.wordOf(k, dayKey(day(i))), w); assert.equal(p.url, `./#/pray/${k}`); assert.equal(p.slot, k); assert.equal(p.image, `https://biblebyme.com/assets/push-${{ m: "morning", d: "noon", n: "evening" }[k]}.jpg`); assert.deepEqual(p.actions.map((a) => `${a.action} ${a.title}`), ["amen 🙏 아멘", "close 닫기"]); assert.equal(p.sound, "prayer_chime"); assert.equal(p.body, Y.fillName(w.p, ["", "민수", "영훈", "Amy"][i % 4])); assert.ok(!/undefined|[{}]/.test(p.body) && p.body.length <= 120 && Buffer.byteLength(JSON.stringify(p)) < 3000, p.body); }
  assert.equal(F.refOf("애3:22-23"), "예레미야애가 3:22-23"); assert.deepEqual(["m", "d", "n"].map((k) => F.payloadOf(k, at).title), ["아침 기도 · 성경곁에", "점심 기도 · 성경곁에", "저녁 기도 · 성경곁에"]);
  assert.equal(F.fillPrayer("{를} {의} {가}"), "저를 제 제가"); assert.equal(F.fillPrayer("{를} {의} {가}", "영훈"), "영훈을 영훈의 영훈이"); assert.equal(F.fillPrayer("{를} {에게} {와} {도}", "민수"), "민수를 민수에게 민수와 민수도"); assert.equal(F.fillPrayer("{가}", "Amy"), "Amy가"); assert.ok(idx.includes('payloadOf(k, at, doc.data().name || "")')); assert.equal(rd("functions/devotional.json"), rd("data/devotional.json"));
  // 서비스워커를 그대로 돌려 본다: 허락한 그림과 단추만 쓰고, [아멘]은 기도 화면으로, [닫기]는 아무 창도 열지 않는다
  {
    const on = {}, shown = [], went = [], scope = "https://biblebyme.com/", self = { addEventListener: (t, f) => { on[t] = f; }, registration: { scope, showNotification: async (...a) => { shown.push(a); } }, clients: { matchAll: async () => tabs, openWindow: async (u) => { went.push(`새 창 ${u}`); } } };
    let tabs = []; new Function("self", "caches", "location", rd("sw.js"))(self, {}, { origin: "https://biblebyme.com" });
    const fire = async (t, e) => { let w; on[t]({ ...e, waitUntil: (p) => { w = p; } }); await w; }, push = async (d) => { await fire("push", { data: { json: () => JSON.parse(JSON.stringify(d)) } }); return shown.at(-1); };
    const sent = F.payloadOf("n", at, "민수"), [title, o] = await push(sent);
    assert.deepEqual([title, o.body, o.image, o.actions, o.sound, o.tag, o.renotify, o.vibrate, o.lang, o.data], [sent.title, sent.body, sent.image, sent.actions, "prayer_chime", "bh-word-n", true, [200, 100, 200], "ko", { url: "./#/pray/n", slot: "n" }]); assert.ok(!("requireInteraction" in o));
    for (const image of ["https://evil.com/assets/push-noon.jpg", "https://biblebyme.com/assets/push-noon.jpg?x", "http://biblebyme.com/assets/push-noon.jpg", "https://biblebyme.com/icons/og.png", 5]) assert.ok(!("image" in (await push({ image }))[1]), image);
    const bad = (await push({ actions: [{ action: "open", title: "x" }, { action: "amen", title: "가".repeat(21) }, null, { action: "close", title: "닫기", icon: "x" }] }))[1]; assert.deepEqual(bad.actions, [{ action: "close", title: "닫기" }]); assert.ok(!("actions" in (await push({ title: "t", actions: "x" }))[1]) && !("sound" in (await push({}))[1]));
    const click = (action, data = o.data) => fire("notificationclick", { action, notification: { close: () => went.push("닫음"), data } });
    await click("close"); assert.deepEqual(went.splice(0), ["닫음"]); await click("amen"); assert.deepEqual(went.splice(0), ["닫음", `새 창 ${scope}#/pray/n?amen=1`]); await click(""); assert.deepEqual(went.splice(0), ["닫음", `새 창 ${scope}#/pray/n`]); await click("", { url: "https://evil.com/" }); assert.deepEqual(went.splice(0), ["닫음", `새 창 ${scope}`]); await click("amen", { slot: "day" }); assert.deepEqual(went.splice(0), ["닫음", `새 창 ${scope}#/today`]);
    tabs = [{ url: `${scope}#/today`, navigate: async (u) => { went.push(`옮김 ${u}`); }, focus: async () => { went.push("앞으로"); } }]; await click("amen"); assert.deepEqual(went.splice(0), ["닫음", `옮김 ${scope}#/pray/n?amen=1`, "앞으로"]);
    const shell = JSON.parse(rd("sw.js").match(/SHELL = (\[.*?\])/)[1]); for (const [f, max] of [["prayer_chime.ogg", 1e5], ["push-morning.jpg", 1e5], ["push-noon.jpg", 1e5], ["push-evening.jpg", 1e5]]) { const b = readFileSync(new URL(`../assets/${f}`, import.meta.url)); assert.ok(shell.includes(`assets/${f}`) && b.length > 1e4 && b.length <= max, f); assert.equal(b.subarray(0, 4).toString("latin1"), f.endsWith("ogg") ? "OggS" : "\xff\xd8\xff\xe0"); }
  }
  // 종소리 설정과 시험 알림, 알림의 [아멘]으로 들어온 주소
  assert.deepEqual([null, {}, { sound: false }, { sound: "x" }, { sound: 0 }].map((x) => sanitize(x).sound), [true, true, false, true, true]); assert.match(N.sheetHTML(), /role="switch" aria-checked="true" aria-label="알림 종소리" data-a="sound-toggle"/); assert.equal(typeof N.playChime, "function");
  { const t = rd("js/push.js").split("export async function test()")[1].split("\n}")[0]; for (const x of ["playChime()", "image: at(", 'action: "amen"', 'action: "close"', "fillName(p.p, S.name)", "renotify: true", "slot: k"]) assert.ok(t.includes(x), x); assert.ok(rd("js/push.js").includes("times, enabled, name: S.name }")); }
  assert.deepEqual(["#/pray/m?amen=1", "#/pray/m", "#/pray/x?amen=1", "#/today?amen=1", "#/pray/n?amen=2", "", "#/bible/43/1"].map((h) => { const r = Y.readHash(h); return [r.p, r.a.join("/"), r.amen].join(" "); }), ["pray m true", "pray m false", "pray x false", "today  false", "pray n false", "today  false", "bible 43/1 false"]);
  // 안드로이드 앱의 홈 화면 기도 카드: 건네는 주소, 설정 창, 소스와 복사본
  {
    const o = { times: P.times, enabled: P.enabled, name: "", sound: true }, U = "biblebyme://overlay?";
    assert.equal(N.nativeCardUrl(o), `${U}m=06:00&d=12:00&n=21:00&em=1&ed=1&en=1&sound=1`); assert.equal(N.nativeCardUrl({ times: { m: "07:30", d: "12:00", n: "22:00" }, enabled: { m: true, d: false, n: true }, name: "민수&on=0", sound: false }), `${U}m=07:30&d=12:00&n=22:00&em=1&ed=0&en=1&sound=0&name=%EB%AF%BC%EC%88%98%26on%3D0`); assert.equal(new URL(N.nativeCardUrl({ ...o, name: "김 영훈" })).searchParams.get("name"), "김 영훈");
    for (const t of ["홈 화면 기도 카드 (안드로이드 앱)", "다른 앱 위에 아침·점심·저녁 기도 카드를 띄워요.", 'class="btn soft wide" data-a="native-card">홈 화면 기도 카드 켜기', "안드로이드 앱에서만 열려요. 권한을 허용하지 않아도 일반 알림으로 안전하게 보내드려요."]) assert.ok(N.sheetHTML().includes(t), t); assert.ok(rd("js/app.js").includes('"native-card": '));
    const A = "android-native/app/src/main/", J = (n) => rd(`${A}java/com/cockpitstudio/biblebyme/${n}.java`), mf = rd(`${A}AndroidManifest.native.xml`), raw = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
    for (const t of ["SYSTEM_ALERT_WINDOW", "SCHEDULE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED", "permission.VIBRATE", "PrayerOverlayActivity", "PrayerBridgeActivity", "PrayerAlarmReceiver", "PrayerDismissReceiver", "PrayerBootReceiver", 'android:scheme="biblebyme"', 'android:host="overlay"', "BOOT_COMPLETED", "MY_PACKAGE_REPLACED", "TIME_SET", "TIMEZONE_CHANGED"]) assert.ok(mf.includes(t), t); assert.ok(!mf.includes("permission.POST_NOTIFICATIONS"));
    for (const [n, ...l] of [["PrayerNotify", "prayer_chime_v1", "prayer_silent_v1", "?amen=1", "setPackage(c.getPackageName())"], ["PrayerAlarmReceiver", "canDrawOverlays", "goAsync"], ["PrayerScheduler", "canScheduleExactAlarms", "setExactAndAllowWhileIdle", "setAndAllowWhileIdle"], ["PrayerBootReceiver", "BOOT_COMPLETED"], ["PrayerBridgeActivity", "ACTION_MANAGE_OVERLAY_PERMISSION"], ["PrayerConfig", "prayer_card_v1", '"configured", false'], ["PrayerOverlayActivity", "RINGER_MODE_NORMAL"], ["PrayerText", "0xAC00"], ["Application", "PrayerScheduler.sync"]]) for (const t of l) assert.ok(J(n).includes(t), `${n} ${t}`);
    for (const n of ["PrayerConfig", "PrayerText", "PrayerScheduler", "PrayerAlarmReceiver", "PrayerNotify", "PrayerOverlayActivity", "PrayerBridgeActivity", "PrayerBootReceiver", "PrayerDismissReceiver", "Application"]) assert.ok(!/\bLog\.|http:\/\/|System\.out/.test(J(n)), n);
    for (const [a, b] of [["data/devotional.json", "raw/devotional.json"], ["assets/prayer_chime.ogg", "raw/prayer_chime.ogg"], ...["morning", "noon", "evening"].map((n) => [`assets/push-${n}.jpg`, `drawable-nodpi/prayer_bg_${n}.jpg`])]) assert.ok(raw(a).equals(raw(`${A}res/${b}`)), b);
  }
  // 비공개키는 이름만, 공개키는 양쪽이 같게, 구독은 아무도 직접 못 읽게
  assert.ok(idx.includes('defineSecret("VAPID_PRIVATE_KEY")') && !/VAPID_PRIVATE_KEY\s*[:=]\s*["'`]/.test(idx) && idx.includes(`"${N.VAPID_PUBLIC_KEY}"`)); assert.equal(Buffer.from(N.VAPID_PUBLIC_KEY, "base64url").length, 65);
  assert.ok(idx.includes('{ TTL: 3600, urgency: "high", timeout: 10000 }')); assert.match(rd("sw.js"), /renotify: true, vibrate: \[200, 100, 200\]/); assert.ok(!rd("sw.js").includes("requireInteraction"));
  for (const t of ["js/push.js", "functions/index.js", "functions/push.js"]) assert.ok(!(rd(t).match(/["'`][A-Za-z0-9_-]{43}["'`]/)), t); // 비공개키 길이의 문자열이 없다
  assert.ok(!/console\.\w+\([^)]*(endpoint|keys|token)/i.test(idx)); assert.match(rd("firestore.rules"), /match \/pushSubs\/\{id\} \{ allow read, write: if false; \}/);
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
