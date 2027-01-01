import { S, dayKey, addDays, streak } from "./store.js";
import { dayNo } from "./daily.js";
import { listenBtn, rateText } from "./tts.js";
import { TONES } from "./pulip.js";
import { loopCard, moodGrid, calendar, badgeRow } from "./habit.js";
import { D, chapter, chName, refName, refHash, refText, readRef, findHymns, hymnsFor } from "./data.js";
import { PLANS, STAGES, getPlan, nextDay } from "./plans.js";
import { esc, icon } from "./ui.js";
import { gauge, levelCard, loginRow } from "./member.js";
import { banner, row as pushRow } from "./push.js";

export const HYMN_NOTE = "가사는 저작권이 끝난 1935년판 『신편찬송가』를 오늘날 맞춤법으로 옮긴 것이라, 지금 교회에서 부르는 가사와 조금 다를 수 있어요.";
export const TOPIC = (id) => D.topics.find((t) => t.id === id);
export const HYMN = (id) => D.hymns.find((h) => h.id === id);
export const todayRef = () => D.curated.daily[dayNo() % D.curated.daily.length];

export const head = (title, right = "", left = "") => `<header class="bar"><div class="bar-l">${left}<h1>${title}</h1></div><div class="bar-r">${right}<button class="ic" data-a="settings" aria-label="설정">${icon("gear")}</button></div></header>`;
const searchBtn = `<button class="ic" data-a="search" aria-label="성경·찬송 찾기">${icon("search")}</button>`;
export const backBtn = (h) => `<a class="ic" href="${h}" aria-label="돌아가기">${icon("left")}</a>`;

export const hymnRow = (h, why = "") => `<a class="row hymn" href="#/hymn/${h.id}"><b class="no">${h.n}</b><span class="grow"><strong>${esc(h.t)}</strong><small>${esc(why || h.v[0][0] + " " + (h.v[0][1] || ""))}</small></span>${icon("right")}</a>`;
export async function verseCard(r, card = true) {
  return `<div class="verse"><p class="scr">${esc(await refText(r))}</p><div class="vfoot"><a class="ref" href="${refHash(r)}">${refName(r)} ${icon("right")}</a>${card ? `<button class="mini" data-a="card" data-r="${r}" aria-label="${refName(r)} 말씀 카드 만들기">${icon("card")}카드</button>` : ""}</div></div>`;
}

const sample = async (t) => `<article class="answer"><p class="q">“${esc(t.q)}”</p><p class="a">${esc(t.a)}</p>${await verseCard(t.d[0])}${hymnRow(HYMN(t.h[0]))}</article>`;
// 말씀 카드의 뒷면
export async function backHTML(t, also = [], mood = false) {
  const plan = `topic:${t.id}`, near = also.map(TOPIC).filter(Boolean);
  return `<p class="a">${esc(t.a)}</p><div class="medit"><small>한 줄 묵상</small><p>${esc(t.m)}</p></div>
  <h3>더 읽을 말씀</h3>${(await Promise.all(t.d.slice(1, 3).map((r) => verseCard(r, false)))).join("")}
  <h3>함께 부를 찬송</h3><div class="list">${t.h.slice(0, 2).map((id) => hymnRow(HYMN(id))).join("")}</div>
  <div class="pray"><small>짧은 기도</small><p>${esc(t.p)}</p></div>
  <a class="btn wide" href="#/plan/${plan}">${S.plans[plan] ? "7일 묵상 이어 가기" : "이 마음으로 7일 묵상 시작"}</a>
  ${near.length ? `<h3>혹시 이런 마음도 있나요?</h3><div class="chips">${near.map((n) => `<a class="chip" href="#/ask/${n.id}">${esc(n.label)}</a>`).join("")}</div>` : ""}
  ${mood ? '<a class="btn soft wide" href="#/ask">다른 마음 이야기하기</a>' : ""}
  <p class="fine">성경전서 개역한글판(1961) · 대한성서공회<br>미리 준비해 둔 안내예요. 목회 상담이나 의료·법률 상담을 대신하지 않아요.</p>`;
}
export function crisisHTML(why) {
  const life = why === "life";
  return `<article class="answer crisis"><h2>${life ? "지금 많이 힘드시군요. 말해 주셔서 고마워요." : "그건 참고 견뎌야 할 일이 아니에요."}</h2>
  <p class="a">${life ? "지금은 말씀 한 구절보다 사람의 목소리가 먼저예요. 혼자 있지 말고, 지금 바로 전화해 주세요. 가까운 사람에게 “나 지금 힘들어, 곁에 있어 줘”라고 말해도 괜찮아요." : "당신 잘못이 아니에요. 안전한 곳으로 먼저 피하고, 도움을 받으세요."}</p>
  ${life ? '<a class="btn wide" href="tel:109">109 자살예방상담전화 (24시간)</a>' : '<a class="btn wide" href="tel:1366">1366 여성긴급전화 (24시간)</a>'}
  <div class="two">${life ? '<a class="btn soft" href="tel:119">119 응급</a>' : ""}<a class="btn soft" href="tel:112">112 경찰</a></div>
  <p class="fine">한국 기준 전화번호예요. 다른 나라에 계시면 그곳의 긴급 번호로 연락해 주세요.</p></article>`;
}

// ── 오늘 ──
export async function today() {
  const h = new Date().getHours(), n = streak(S.days), t = D.topics[0], r = todayRef();
  const hi = h < 5 ? "고요한 밤이에요" : h < 11 ? "좋은 아침이에요" : h < 17 ? "평안한 오후예요" : h < 21 ? "수고한 저녁이에요" : "하루 끝, 쉬어 가요";
  const date = new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  const chips = ["anxiety", "tired", "sleep", "lonely", "money", "thanks"].map((id) => `<a class="chip" href="#/ask/${id}">${esc(TOPIC(id).q)}</a>`).join("");
  const askCard = S.seen
    ? `<section class="card askcard"><h2>오늘 마음은 어떠세요?</h2>${moodGrid()}${askForm()}<div class="chips scroll">${chips}</div><div id="demo" aria-live="polite"></div></section>`
    : `<section class="card hero"><h2>마음을 말하면,<br>말씀이 옵니다</h2><p class="sub">눌러 보세요. 말씀 카드로 답해 드려요.</p>${moodGrid()}<div class="chips scroll">${chips}</div><div id="demo" aria-live="polite">${await sample(t)}</div>${askForm()}<button class="btn wide" data-a="seen">시작하기</button><p class="fine">광고 없음 · 원문 모두 무료 · 기록은 이 기기에 저장</p></section>`;
  const active = Object.keys(S.plans).map((id) => ({ p: getPlan(id), rec: S.plans[id] })).filter((x) => x.p && nextDay(x.p, x.rec));
  const l = S.last;
  return head(`<small>${date}</small>${hi}`, `${searchBtn}<button class="ic" data-a="theme" aria-label="밝기 바꾸기">${icon("moon")}</button>`) + `
  ${gauge()}${loopCard()}${banner()}${askCard}
  <section class="card day"><small class="eyebrow">오늘의 말씀</small><p class="scr big">${esc(await refText(r))}</p><a class="ref" href="${refHash(r)}">${refName(r)} ${icon("right")}</a><div class="two"><button class="btn" data-a="card" data-r="${r}">${icon("card")}카드로 나누기</button><button class="btn soft" data-a="card" data-r="${r}" data-wall="1">배경화면 저장</button></div></section>
  <a class="card go" href="${l ? `#/bible/${l.b}/${l.c}/${l.v}` : "#/bible/43/1"}"><span class="grow"><small class="eyebrow">${l ? "이어 읽기" : "처음이라면"}</small><strong>${l ? refName({ ...l }) : "요한복음 1장부터"}</strong></span>${icon("right")}</a>
  <section class="card"><div class="rowhead"><h2>${n ? "걷고 있는 길" : "오늘 첫걸음을 떼어 볼까요"}</h2></div>${week()}
  ${active.length ? active.slice(0, 2).map(({ p, rec }) => planRow(p, rec)).join("") : `<a class="row" href="#/plan/psalm7"><span class="grow"><strong>7일 시편의 위로</strong><small>짧게 시작하는 첫 챌린지</small></span>${icon("right")}</a>`}</section>
  <section><h2 class="sec">오늘의 찬송</h2><div class="card list">${hymnRow(D.hymns[dayNo() % D.hymns.length])}</div></section>`;
}
const askForm = () => `<form class="ask" data-f="ask"><input name="q" autocomplete="off" enterkeyhint="send" maxlength="200" aria-label="마음이나 고민 적기" placeholder="예: 내일 면접이라 떨려요"><button class="ic fill" aria-label="물어보기">${icon("send")}</button></form>`;
function week() {
  const now = new Date();
  return `<ol class="week">${Array.from({ length: 7 }, (_, i) => { const d = addDays(now, i - 6), on = S.days[dayKey(d)]; return `<li class="${on ? "on" : ""}${i === 6 ? " now" : ""}"><span>${"일월화수목금토"[d.getDay()]}</span><i>${on ? icon("check") : d.getDate()}</i><em class="vh">${on ? "읽음" : "안 읽음"}</em></li>`; }).join("")}</ol>`;
}
function planRow(p, rec) {
  const done = Object.keys(rec?.done || {}).length, nx = nextDay(p, rec);
  return `<a class="row" href="#/plan/${p.id}"><span class="grow"><strong>${esc(p.name)}</strong><small>${rec ? (nx ? `${nx}일째 차례 · ${done}/${p.len}일 완료` : "완주했어요") : esc(p.desc)}</small>${rec ? `<span class="prog"><i style="width:${done / p.len * 100}%"></i></span>` : ""}</span>${icon("right")}</a>`;
}

// ── 성경 ──
export function bibleHome() {
  const l = S.last, books = (f, t) => `<div class="grid3">${D.books.slice(f, t).map((x, i) => `<button data-a="picker" data-b="${f + i + 1}">${x.n}</button>`).join("")}</div>`;
  const go = l ? `#/bible/${l.b}/${l.c}/${l.v}` : "#/bible/43/1", rec = S.recent.map((k) => k.split(".").map(Number)).filter(([b, c]) => D.books[b - 1]?.v[c - 1]);
  return head("성경", searchBtn) + `
  <a class="card go cont" href="${go}"><span class="grow"><small class="eyebrow">${l ? "이어서 읽기" : "처음이라면"}</small><strong>${l ? chName(l.b, l.c) : "요한복음 1장부터"}</strong>${l && l.v > 1 ? `<small> ${l.v}절부터</small>` : ""}</span>${icon("right")}</a>
  ${rec.length ? `<h2 class="sec">최근 읽은 곳</h2><div class="chips recent">${rec.map(([b, c]) => `<a class="chip" href="#/bible/${b}/${c}">${chName(b, c)}</a>`).join("")}</div>` : ""}
  <h2 class="sec">구약</h2>${books(0, 39)}<h2 class="sec">신약</h2>${books(39, 66)}<p class="fine src">성경전서 개역한글판(1961) · 대한성서공회</p>`;
}
let glossRe;
export function gloss(t, seen) { // 밑줄은 한 장에서 낱말마다 처음 한 번만
  if (!S.set.gloss) return esc(t);
  glossRe ||= new RegExp(Object.keys(D.glossary).filter((w) => w !== "여호와").sort((a, b) => b.length - a.length).join("|"), "g");
  let out = "", i = 0;
  for (const m of t.matchAll(glossRe)) { if (seen.has(m[0])) continue; seen.add(m[0]); out += esc(t.slice(i, m.index)) + `<span class="gl" data-w="${m[0]}">${m[0]}</span>`; i = m.index + m[0].length; }
  return out + esc(t.slice(i));
}
export async function bible(b, c) {
  const ch = await chapter(b, c), rec = hymnsFor(b, c, ch.v), key = `${b}.${c}`;
  const pv = c > 1 ? [b, c - 1] : b > 1 ? [b - 1, D.books[b - 2].v.length] : null;
  const nx = c < D.books[b - 1].v.length ? [b, c + 1] : b < 66 ? [b + 1, 1] : null;
  const seen = new Set(), into = {}; // 앞 절에 합쳐진 절 번호
  for (const [v, to] of Object.entries(ch.m || {})) (into[to] ||= []).push(+v);
  const vs = ch.v.map((t, i) => {
    const v = i + 1, id = `${key}.${v}`;
    if (!t) return `<span id="v${v}"></span>`;
    const no = into[v] ? `${v}-${Math.max(...into[v])}` : v;
    return `<p class="v${S.hl[id] ? ` hl-${S.hl[id]}` : ""}" id="v${v}" data-v="${v}" role="button" tabindex="0"><sup>${no}</sup><span class="t">${gloss(t, seen)}</span>${S.bm[id] ? `<i class="flag" aria-label="책갈피">${icon("mark")}</i>` : ""}${S.memo[id] ? `<i class="flag" aria-label="메모 있음">${icon("pen")}</i>` : ""}</p>`;
  }).join("");
  return head(`<button class="pick" data-a="picker" aria-label="${chName(b, c)}, 다른 곳 고르기">${chName(b, c)} ${icon("down")}</button>`, `${searchBtn}<button class="ic" data-a="worship" aria-label="예배 모드">${icon("stage")}</button>`) + `
  <a class="tune" href="#/hymn/${rec[0].h.id}">${icon("note")}<span>이 장과 통하는 찬송 · <b>${esc(rec[0].h.t)}</b></span>${icon("right")}</a>
  <div class="lrow">${listenBtn("bible", "", "이 장 듣기")}<button class="lbtn lt" data-a="auto-next" aria-pressed="${S.set.next}">${icon("check")}다음 장 이어 듣기</button></div>
  <article class="scripture ${S.set.serif ? "serif" : ""}" style="--fs:${S.set.fs}px;--lh:${S.set.lh}">${vs}</article>
  <button class="btn wide ${S.read[key] ? "done" : ""}" data-a="read" data-k="${key}">${S.read[key] ? `${icon("check")}읽은 장이에요` : "이 장을 다 읽었어요"}</button>
  <nav class="two pn">${pv ? `<a class="btn soft" href="#/bible/${pv[0]}/${pv[1]}">${icon("left")}${chName(...pv)}</a>` : "<span></span>"}${nx ? `<a class="btn soft" href="#/bible/${nx[0]}/${nx[1]}">${chName(...nx)}${icon("right")}</a>` : "<span></span>"}</nav>
  <section id="linked"><h2 class="sec">이 말씀과 함께 부를 찬송</h2><div class="card list">${rec.map((x) => hymnRow(x.h, x.why)).join("")}</div></section>
  <p class="fine src">성경전서 개역한글판(1961) · 대한성서공회</p>`;
}

// ── 찬송 ──
const TH = ["찬양", "감사", "위로", "기도", "십자가", "부활", "성탄", "회개", "믿음", "소망", "사랑", "평안", "아침", "저녁"];
export function hymnList(q, th) {
  let l = th === "즐겨찾기" ? D.hymns.filter((h) => S.fav.includes(h.id)) : th ? D.hymns.filter((h) => h.th.includes(th)) : D.hymns;
  l = [...findHymns(q, l)];
  if (!q) l.sort((a, b) => a.n - b.n);
  if (l.length) return `<p class="fine cnt">${l.length}곡</p><div class="card list">${l.map((h) => hymnRow(h)).join("")}</div>`;
  if (/^\d+\s*장?$/.test(q.trim())) return `<div class="empty"><p>${parseInt(q, 10)}장은 아직 실려 있지 않아요.</p></div>`;
  return `<div class="empty"><p>${th === "즐겨찾기" && !q ? "마음에 드는 찬송에서 하트를 눌러 보세요." : "찾는 찬송이 없어요. 제목의 첫소리만 써도 돼요. 예: ㅈㅈㅁㅇ"}</p></div>`;
}
export const hymns = () => head("찬송", `<button class="ic" data-a="worship" aria-label="예배 모드">${icon("stage")}</button>`) + `
  <p class="fine hnote">저작권이 끝난 것을 확인한 ${D.hymns.length}곡만 실려 있어요.</p>
  <label class="field">${icon("search")}<input id="hq" type="search" autocomplete="off" placeholder="장 번호, 제목, 가사, 초성 ㅈㅈㅁㅇ" aria-label="찬송 찾기"></label>
  <div class="chips scroll" id="hth">${["즐겨찾기", ...TH].map((t) => `<button class="chip" data-a="theme-h" data-t="${t}" aria-pressed="false">${t}</button>`).join("")}</div>
  <div id="hlist">${hymnList("", "")}</div><p class="fine src">큰 숫자는 지금 쓰는 새찬송가의 장 번호예요. ${HYMN_NOTE}</p>`;

const line = (l) => (l.endsWith(" *2") ? `${esc(l.slice(0, -3))} <em class="rep">두 번</em>` : esc(l));
export const lyrics = (h) => h.v.map((v, i) => `<section class="st"><b>${i + 1}</b><p>${v.map(line).join("<br>")}</p>${h.c ? `<p class="cho"><small>후렴</small>${h.c.map(line).join("<br>")}</p>` : ""}</section>`).join("");
export function hymn(id) {
  const h = HYMN(id);
  if (!h) return head("찬송", "", backBtn("#/hymns")) + '<div class="empty"><p>이 찬송은 찾을 수 없어요.</p></div>';
  const sorted = [...D.hymns].sort((a, b) => a.n - b.n), i = sorted.indexOf(h), pv = sorted[i - 1], nx = sorted[i + 1];
  return head(`<small>새찬송가 ${h.n}장</small>`, `<button class="ic ${S.fav.includes(id) ? "on" : ""}" data-a="fav" data-id="${id}" aria-pressed="${S.fav.includes(id)}" aria-label="즐겨찾기">${icon("heart")}</button><button class="ic" data-a="worship" aria-label="예배 모드">${icon("stage")}</button>`, backBtn("#/hymns")) + `
  <h2 class="htitle">${esc(h.t)}</h2>${h.m !== h.t ? `<p class="aka">오늘날 제목 · ${esc(h.m)}</p>` : ""}
  <article class="lyrics ${S.set.serif ? "serif" : ""}" style="--fs:${S.set.hfs}px;--lh:${S.set.hlh};text-align:${S.set.align}">${lyrics(h)}</article>
  <section><h2 class="sec">이 찬송의 말씀</h2><div class="card list">${h.r.map((r) => `<a class="row" href="${refHash(r)}"><span class="grow"><strong>${refName(r)}</strong><small class="clip">${esc(D.curated.text[r])}</small></span>${icon("right")}</a>`).join("")}</div></section>
  <nav class="two pn">${pv ? `<a class="btn soft" href="#/hymn/${pv.id}">${icon("left")}${pv.n}장</a>` : "<span></span>"}${nx ? `<a class="btn soft" href="#/hymn/${nx.id}">${nx.n}장${icon("right")}</a>` : "<span></span>"}</nav>
  <p class="fine src">원작 ${esc(h.by)} (${esc(h.life)})<br>『신편찬송가』(1935) ${h.id}장 · 저작권 만료<br>${HYMN_NOTE}</p>`;
}

// ── 묻기 ──
export const askView = () => head("묻기") + `
  <section class="card hero"><h2>어떤 마음이든 괜찮아요</h2><p class="sub">적은 내용은 저장하거나 보내지 않아요.</p>${askForm()}<div id="ans" aria-live="polite"></div></section>
  <h2 class="sec">이런 마음인가요?</h2><div class="chips">${D.topics.map((t) => `<a class="chip" href="#/ask/${t.id}">${esc(t.label)}</a>`).join("")}</div>`;
export const askMissing = () => head("묻기", "", backBtn("#/ask")) + '<div class="empty"><p>찾을 수 없는 주제예요.</p></div>';
export const noneHTML = (q, near) => `<article class="answer"><p class="a">딱 맞는 답을 찾지 못했어요. 조금 다르게 적어 보거나, 가까운 마음을 골라 주세요.</p><div class="chips">${near.map((t) => `<a class="chip" href="#/ask/${t.id}">${esc(t.label)}</a>`).join("")}</div><button class="btn soft wide" data-a="search" data-q="${esc(q)}">성경 본문에서 찾아보기</button></article>`;

// ── 나의 길 ──
export function me() {
  const n = streak(S.days), readN = Object.keys(S.read).length, total = 1189;
  const mine = Object.keys(S.plans).map((id) => [getPlan(id), S.plans[id]]).filter(([p]) => p);
  return head("나의 길", searchBtn) + `
  <section class="card"><div class="stats"><div><b>${n}</b><small>일 연속</small></div><div><b>${Object.keys(S.days).length}</b><small>일 함께함</small></div><div><b>${(readN / total * 100).toFixed(readN && readN < 119 ? 1 : 0)}</b><small>% 통독</small></div></div></section>
  ${gauge()}${levelCard()}${calendar()}${badgeRow()}
  ${mine.length ? `<h2 class="sec">걷고 있는 길</h2><div class="card list">${mine.map(([p, r]) => planRow(p, r)).join("")}</div>` : ""}
  <h2 class="sec">챌린지와 읽기 계획</h2><div class="card list">${PLANS.filter((p) => !S.plans[p.id]).map((p) => planRow(p)).join("") || '<p class="empty">모든 계획을 시작하셨어요.</p>'}</div>
  <h2 class="sec">내 기록</h2><div class="card list">
    ${[["통독표", `${readN}/${total}장`, "#/table"], ["책갈피", `${Object.keys(S.bm).length}개`, "#/notes/bm"], ["형광펜", `${Object.keys(S.hl).length}개`, "#/notes/hl"], ["묵상 메모", `${Object.keys(S.memo).length}개`, "#/notes/memo"]].map(([a, x, u]) => `<a class="row" href="${u}"><span class="grow"><strong>${a}</strong></span><small>${x}</small>${icon("right")}</a>`).join("")}</div>
  <h2 class="sec">기도와 함께</h2><div class="card list">
    ${pushRow()}
    <button class="row" data-a="ics"><span class="grow"><strong>휴대폰 캘린더에 기도 시간 넣기</strong><small>아침 6시 · 낮 12시 · 밤 9시, 매일 알림</small></span>${icon("cal")}</button>
    <button class="row" data-a="name"><span class="grow"><strong>기도문에 들어가는 이름</strong><small>${S.name ? `${esc(S.name)} · ` : ""}기도문과 말씀 알림에 들어가요</small></span>${icon("pen")}</button>
    <button class="row" data-a="invite-sheet"><span class="grow"><strong>친구와 함께 걷기</strong><small>말씀 나누기</small></span>${icon("gift")}</button></div>
  <h2 class="sec">설정</h2><div class="card list">
    ${loginRow()}
    <button class="row" data-a="settings"><span class="grow"><strong>목소리 · 글자 · 화면 설정</strong><small>${S.set.engine === "pulip" ? `${TONES[S.set.tone]} 목소리` : "휴대폰 기본 음성"} · 속도 ${rateText()} · 글자 ${S.set.fs}</small></span>${icon("gear")}</button>
    <div class="row"><span class="grow"><strong>앱 켤 때 말씀 화면</strong><small>켤 때마다 오늘의 말씀으로 시작해요</small></span><button class="swt" role="switch" aria-checked="${S.opening}" aria-label="앱 켤 때 말씀 화면" data-a="opening-toggle"></button></div>
    <button class="row" data-a="offline"><span class="grow"><strong>성경 전체를 이 기기에 저장</strong><small id="off">인터넷 없이도 읽기 · 저장 공간 약 4.5MB (내려받기 약 1.3MB)</small></span>${icon("down")}</button>
    <button class="row" data-a="export"><span class="grow"><strong>내 기록 백업 파일 만들기</strong><small>기기를 바꾸거나 브라우저를 비우기 전에</small></span>${icon("share")}</button>
    <label class="row"><span class="grow"><strong>백업 파일 불러오기</strong><small>지금 기록을 백업 내용으로 바꿔요</small></span><input id="imp" class="vh" type="file" accept="application/json,.json">${icon("down")}</label></div>
  <h2 class="sec">출처와 저작권</h2><div class="card about"><p><b>약속</b> 성경과 찬송가 원문 읽기는 영구 무료입니다. 광고는 넣지 않습니다.</p><p><b>성경</b> 성경전서 개역한글판(1961), 대한성서공회. 저작재산권 보호기간이 2011년 12월 31일 끝났습니다. 본문은 바꾸지 않았습니다.</p><p><b>찬송</b> 『신편찬송가』(1935) 가운데 원작자의 저작권 만료를 확인한 ${D.hymns.length}곡. 원문 출처는 위키문헌입니다.</p><p><b>읽어주는 목소리</b> 풀잎TTS(PulipTTS, Apache-2.0)와 ONNX Runtime Web(MIT). 컴퓨터가 만든 가상의 목소리이며, 읽는 글은 기기 밖으로 나가지 않습니다.</p><p><b>관련 구절</b> OpenBible.info (CC BY 4.0). 성구 표기를 개역한글판에 맞추고 상위 6개만 담았습니다.</p><p><b>새로 쓴 글</b> 묵상, 기도문, 퀴즈 문제는 AI의 도움으로 쓴 참고용 글이며 아직 목회자의 감수를 받지 않았습니다.</p><p><b>개인정보</b> 광고와 추적이 없습니다. 읽기·기도·메모 기록은 이 기기에만 저장됩니다. 서버에는 계정 확인과 초대 보너스에 필요한 회원 식별 번호, 이름, 이메일만 둡니다. 말씀 알림을 켜면 그 기기의 알림 주소·고른 시각·기도문에 넣을 이름(선택)만 서버에 두고, 끄면 지웁니다.</p>
  <p class="pl"><a href="terms.html">이용약관</a><a href="privacy.html">개인정보 처리방침</a><a href="account-delete.html">계정·기록 삭제 안내</a></p></div>`;
}
export async function plan(id) {
  const p = getPlan(id), back = backBtn("#/me");
  if (!p) return head("읽기 계획", "", back) + '<div class="empty"><p>찾을 수 없는 계획이에요.</p></div>';
  const rec = S.plans[id], days = p.make(), nx = nextDay(p, rec), done = Object.keys(rec?.done || {}).length;
  let now = "";
  if (rec && nx) {
    const refs = days[nx - 1];
    now = `<section class="card day"><small class="eyebrow">${nx}일째${p.topic ? ` · ${STAGES[nx - 1][0]}` : ""}</small>${p.topic ? `<p class="scr big">${esc(await refText(refs[0]))}</p><a class="ref" href="${refHash(refs[0])}">${refName(refs[0])} ${icon("right")}</a><p class="ques">${STAGES[nx - 1][1]}</p><button class="btn soft wide" data-a="memo" data-r="${refs[0]}">${icon("pen")}묵상 적기</button>` : `<div class="list">${refs.map((r) => `<a class="row" href="${refHash(r)}"><span class="grow"><strong>${refName(r)}</strong></span>${S.read[`${readRef(r).b}.${readRef(r).c}`] ? icon("check") : icon("right")}</a>`).join("")}</div>`}<button class="btn wide" data-a="plan-done" data-id="${id}" data-d="${nx}">${nx}일째 마쳤어요</button></section>`;
  } else if (rec) now = `<section class="card day done-card"><h2>${p.len}일을 완주했어요</h2><p>끝까지 걸어오신 걸음을 축하해요.</p><button class="btn wide" data-a="plan-restart" data-id="${id}">처음부터 다시</button></section>`;
  return head(esc(p.name), "", back) + `<p class="lead">${esc(p.desc)}</p>
  ${rec ? `<span class="prog big"><i style="width:${done / p.len * 100}%"></i></span>${now}` : `<button class="btn wide" data-a="plan-start" data-id="${id}">${p.len}일 시작하기</button>`}
  <h2 class="sec">전체 일정</h2><ol class="card list days">${days.map((r, i) => `<li class="row ${rec?.done[i + 1] ? "ok" : ""}"><b class="no">${i + 1}</b><span class="grow">${refName(r[0])}${r.length > 1 ? ` – ${refName(r.at(-1))}` : ""}</span>${rec?.done[i + 1] ? `<button class="mini" data-a="plan-undo" data-id="${id}" data-d="${i + 1}" aria-label="${i + 1}일째 완료 취소">${icon("check")}</button>` : ""}</li>`).join("")}</ol>
  ${rec ? `<button class="btn ghost wide" data-a="plan-quit" data-id="${id}">이 계획 그만두기</button>` : ""}`;
}
export function table() {
  const cell = (x, i) => { const b = i + 1, n = x.v.filter((_, c) => S.read[`${b}.${c + 1}`]).length; return `<button class="bk ${n === x.v.length ? "full" : ""}" data-a="table-b" data-b="${b}" style="--p:${n / x.v.length * 100}%"><strong>${x.a}</strong><small>${n}/${x.v.length}</small><span class="vh">${x.n}</span></button>`; };
  return head("통독표", "", backBtn("#/me")) + `<h2 class="sec">구약</h2><div class="grid5">${D.books.slice(0, 39).map(cell).join("")}</div><h2 class="sec">신약</h2><div class="grid5">${D.books.slice(39).map((x, i) => cell(x, i + 39)).join("")}</div>`;
}
export async function notes(kind) {
  const name = { bm: "책갈피", hl: "형광펜", memo: "묵상 메모" }[kind] || "내 기록", src = S[kind] || {};
  const keys = Object.keys(src).sort((a, b) => kind === "hl" ? cmp(a, b) : (src[b].ts || src[b]) - (src[a].ts || src[a]));
  const rows = await Promise.all(keys.map(async (k) => {
    const [b, c, v] = k.split(".").map(Number);
    if (!D.books[b - 1]?.v[c - 1]) return "";
    const t = await refText({ b, c, v }).catch(() => "인터넷에 연결되면 본문이 보여요.");
    return `<a class="row" href="#/bible/${b}/${c}/${v}"><span class="grow"><strong>${refName({ b, c, v })}</strong>${kind === "memo" ? `<span class="memo">${esc(src[k].t)}</span>` : ""}<small class="clip ${kind === "hl" ? `hl-${src[k]}` : ""}">${esc(t)}</small></span>${icon("right")}</a>`;
  }));
  return head(name, "", backBtn("#/me")) + (rows.join("") ? `<div class="card list">${rows.join("")}</div>` : '<div class="empty"><p>아직 비어 있어요. 성경에서 절을 누르면 남길 수 있어요.</p></div>');
}
const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
