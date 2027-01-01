// 매일 돌아오는 자리의 화면: 세 때 기도, 오늘의 걸음, 잠언·시편, 퀴즈와 문양, 배지, 출석 달력, 플러스 안내
import { S, save, dayKey, streak, markDay } from "./store.js";
import { getJSON, refName, refHash, readRef } from "./data.js";
import { SLOTS, SLOT, slotNow, nextSlot, hms, prayerOf, fillName, proverbOf, psalmOf, quizOf, midnight, puzzle, ARTS, PIECES, CELLS, weekPrayers, badgeState, monthCells } from "./daily.js";
import { PLUS, won } from "./plus.js";
import { $, $$, esc, icon, toast, calm } from "./ui.js";
import { head, backBtn } from "./views.js";

const KINDS = {
  prov: { name: "오늘의 잠언", icon: "scroll", of: proverbOf, unit: "장", note: (c) => `오늘 날짜와 같은 ${c}장에서 골랐어요` },
  psalm: { name: "오늘의 시편", icon: "note", of: psalmOf, unit: "편", note: () => "시편 150편을 하루 한 편씩 차례로 만나요" },
};
const todayKey = () => dayKey();
const prayed = (k, d = todayKey()) => (S.pray[d] || "").includes(k);

// 기록을 남기고, 그 일로 새로 얻은 배지가 있으면 알려 준다.
export function gain(fn) {
  const had = new Set(badgeState(S).filter((b) => b.on).map((b) => b.id));
  fn();
  const ok = save(), won = badgeState(S).filter((b) => b.on && !had.has(b.id));
  return { ok, badge: won.length ? `새 배지를 받았어요 · ${won.map((b) => b.name).join(", ")}` : "" };
}

// ── 1초마다 가는 시계 ── data-cd가 붙은 자리만 고쳐 쓴다.
export function startClock(onTurn) {
  let slot = slotNow()?.k, day = todayKey();
  setInterval(() => {
    const now = new Date();
    for (const e of $$("[data-cd]")) e.textContent = hms((e.dataset.cd === "pray" ? nextSlot(now).at : midnight(now)) - now);
    if (slotNow(now)?.k !== slot || todayKey() !== day) { slot = slotNow(now)?.k; day = todayKey(); onTurn(); }
  }, 1000);
}
const cd = (kind) => `<b class="cd" data-cd="${kind}">${hms((kind === "pray" ? nextSlot().at : midnight()) - new Date())}</b>`;

// ── 오늘 탭 맨 위: 이어 온 날, 다음 기도까지, 오늘의 걸음 ──
export function loopCard() {
  const n = streak(S.days), cur = slotNow(), nx = nextSlot(), k = todayKey();
  const cta = cur && !prayed(cur.k) ? cur : SLOTS.find((s) => !prayed(s.k)) || null;
  const items = [
    ...SLOTS.map((s) => [`#/pray/${s.k}`, s.short + " 기도", s.icon, prayed(s.k)]),
    ["#/prov", "오늘의 잠언", "scroll", !!S.prov[k]], ["#/psalm", "오늘의 시편", "note", !!S.psalm[k]], ["#/quiz", "오늘의 퀴즈", "quiz", !!S.quiz[k]],
  ];
  const done = items.filter((x) => x[3]).length;
  return `<section class="card loop"><div class="ltop"><a class="strk ${n ? "on" : ""}" href="#/me">${icon("flame")}<span><b>${n}</b>일 연속</span></a><p class="next"><small>${nx.slot.name}까지</small>${cd("pray")}</p></div>
  ${cta ? `<a class="btn wide" href="#/pray/${cta.k}">${icon(cta.icon)}${cta === cur ? `지금, ${cta.name}` : `${cta.name} 드리기`}</a>` : '<p class="alldone">오늘의 세 번 기도를 모두 드렸어요</p>'}
  <h2 class="lh">오늘의 걸음 <small>${done}/${items.length}</small></h2>
  <ul class="steps">${items.map(([h, t, i, on]) => `<li><a href="${h}" class="${on ? "on" : ""}">${icon(on ? "check" : i)}<span>${t}</span><em class="vh">${on ? "마침" : "아직"}</em></a></li>`).join("")}</ul></section>`;
}

// ── 기분 한 번 누르기 ──
const MOODS = [["분노", "anger", "anger"], ["불안", "anxiety", "anxiety"], ["두려움", "fear", "fear"], ["슬픔", "sad", "grief"], ["외로움", "lonely", "lonely"], ["지침", "tired", "tired"], ["죄책감", "guilt", "guilt"], ["감사", "heart", "thanks"], ["기쁨", "sun", "joy"], ["평안", "peace", "peace"], ["새출발", "sprout", "newstart"], ["희망", "hope", "waiting"]];
export const moodGrid = () => `<div class="moods" role="group" aria-label="지금 마음 고르기">${MOODS.map(([n, i, t]) => `<a href="#/ask/${t}" data-mood="1"><i>${icon(i)}</i>${n}</a>`).join("")}</div>`;

// ── 기도 ──
export async function prayView(k) {
  const s = SLOT(k);
  if (!s) return head("기도", "", backBtn("#/today")) + '<div class="empty"><p>찾을 수 없는 기도예요.</p></div>';
  const p = prayerOf(await getJSON("data/devotional.json"), k), on = prayed(k);
  return head(s.name, "", backBtn("#/today")) + `
  <nav class="seg wide slots" aria-label="기도 시간">${SLOTS.map((x) => `<a href="#/pray/${x.k}" ${x.k === k ? 'aria-current="page"' : ""}>${prayed(x.k) ? icon("check") : ""}${x.short} ${x.h > 12 ? x.h - 12 : x.h}시</a>`).join("")}</nav>
  <section class="card day pslot"><small class="eyebrow">${icon(s.icon)}${s.sub}</small><p class="scr big">${esc(p.t)}</p><a class="ref" href="${refHash(p.r)}">${refName(p.r)} ${icon("right")}</a></section>
  <section class="card"><small class="eyebrow">묵상</small><p class="med">${esc(p.a)}</p></section>
  ${!S.name && !S.asked ? nameForm("기도문에 이름을 넣어 드릴까요?") : ""}
  <section class="card prayer"><small class="eyebrow">기도</small><p class="scr" id="ptext">${esc(fillName(p.p, S.name))} 예수님의 이름으로 기도합니다.</p>
  ${on ? doneHTML() : `<button class="btn wide amen" data-a="amen" data-k="${k}">아멘</button>`}</section>
  <p class="fine src">성경 본문은 개역한글판(1961) 그대로예요.<br>묵상과 기도문은 AI의 도움으로 쓴 참고용 글이에요.</p>`;
}
function doneHTML() {
  const left = SLOTS.filter((s) => !prayed(s.k)), rest = left.find((s) => s.h > new Date().getHours()) || left[0], w = weekPrayers(S), n = streak(S.days);
  return `<div class="pdone" role="status" tabindex="-1"><i>${icon("check")}</i><strong>오늘 한 걸음 걸었어요</strong><p>이번 주 ${w}번째 기도 · ${n}일 연속</p>${rest ? `<small>${rest.h > new Date().getHours() ? "다음은" : "지난 때의"} ${rest.name}${rest.h > new Date().getHours() ? "예요" : "도 드릴 수 있어요"}</small>` : "<small>오늘의 세 번 기도를 모두 드렸어요</small>"}</div>`;
}
export function amen(k, btn) {
  const d = todayKey(), { ok, badge } = gain(() => { if (!prayed(k)) S.pray[d] = (S.pray[d] || "") + k; markDay(); });
  if (ok && badge) toast(badge);
  btn.insertAdjacentHTML("afterend", doneHTML());
  btn.remove();
  $(".prayer").classList.add("glow");
  $(".slots [aria-current]")?.insertAdjacentHTML("afterbegin", icon("check"));
  const done = $(".pdone");
  done.focus({ preventScroll: true });
  done.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); // 아래쪽 알림에 가리지 않게
}
const nameForm = (title) => `<form class="card namef" data-f="name"><h2>${title}</h2><p class="fine">이 기기에만 저장되고 밖으로 나가지 않아요. 비워 두어도 괜찮아요.</p><label class="field"><input name="n" maxlength="12" autocomplete="off" aria-label="이름" placeholder="이름이나 애칭" value="${esc(S.name)}"></label><div class="two"><button class="btn">넣기</button><button type="button" class="btn soft" data-a="name-skip">${S.name ? "이름 지우기" : "이름 없이 기도하기"}</button></div></form>`;
export const nameSheet = () => nameForm(S.name ? "기도문에 들어가는 이름" : "기도문에 이름을 넣을까요?");
// "하나님이 함께하십니다, ○○님"
export function bless(name) {
  const b = document.createElement("div");
  b.id = "bless"; b.setAttribute("role", "status");
  b.innerHTML = `<p>하나님이 함께하십니다<br><b>${esc(name)}님</b></p>`;
  document.body.append(b);
  const off = () => b.remove();
  b.onclick = off;
  setTimeout(off, calm() ? 1800 : 2600);
}

// ── 오늘의 잠언·시편 ──
export async function wiseView(kind) {
  const K = KINDS[kind], x = K.of(await getJSON("data/wisdom.json")), q = readRef(x.r), log = S[kind], on = !!log[todayKey()], kinds = new Set(Object.values(log)).size;
  return head(K.name, "", backBtn("#/today")) + `
  <section class="card day wise"><small class="eyebrow">${icon(K.icon)}${K.note(q.c)}</small><p class="scr big">${esc(x.t)}</p><a class="ref" href="${refHash(x.r)}">${refName(x.r)} ${icon("right")}</a>
  ${on ? `<p class="pdone" role="status"><i>${icon("check")}</i><strong>오늘 말씀을 마음에 담았어요</strong></p>` : `<button class="btn wide amen" data-a="wise" data-kind="${kind}" data-c="${q.c}">아멘</button>`}
  <div class="two"><button class="btn soft" data-a="copy" data-r="${x.r}">${icon("copy")}복사</button><button class="btn soft" data-a="card" data-r="${x.r}">${icon("card")}말씀 카드</button></div></section>
  <a class="card go" href="#/bible/${q.b}/${q.c}"><span class="grow"><small class="eyebrow">이어서</small><strong>${refName({ b: q.b, c: q.c })} 전체 읽기</strong></span>${icon("right")}</a>
  <section class="card"><div class="rowhead"><strong>${kind === "prov" ? "만난 잠언" : "만난 시편"}</strong><small>${kinds}/${kind === "prov" ? 31 : 150}${K.unit} · ${Object.keys(log).length}일</small></div><span class="prog"><i style="width:${kinds / (kind === "prov" ? 31 : 150) * 100}%"></i></span></section>
  <p class="fine src">성경전서 개역한글판(1961) · 대한성서공회</p>`;
}
export function wiseDone(kind, c) { const r = gain(() => { S[kind][todayKey()] = +c; markDay(); }); if (r.badge) toast(r.badge); }

// ── 퀴즈 ──
let run = null; // 지금 풀고 있는 다섯 문제
export async function quizView() {
  const d = todayKey(), done = !!S.quiz[d];
  const list = quizOf(await getJSON("data/quiz.json"));
  if (S.qz?.d !== d) S.qz = null;
  run = { d, list, i: done ? 5 : S.qz?.i || 0 };
  const bar = `<ol class="qbar" aria-label="${run.i}/5">${list.map((_, i) => `<li class="${i < run.i ? "on" : i === run.i ? "now" : ""}"></li>`).join("")}</ol>`;
  const body = done
    ? `<section class="card qend"><h2>오늘의 다섯 문제를 마쳤어요</h2><p>금빛 조각 하나를 얻었어요.</p><p class="next"><small>다음 도전</small>${cd("quiz")}</p></section>
      <details class="card qlog"><summary>오늘 만난 말씀 다시 보기</summary>${list.map((q) => `<div><strong>${esc(q.q)}</strong><p class="qa">${esc(q.a)}</p><p class="scr">${esc(q.t)}</p><a class="ref" href="${refHash(q.r)}">${refName(q.r)} ${icon("right")}</a></div>`).join("")}</details>`
    : question(list[run.i]);
  return head("오늘의 퀴즈", "", backBtn("#/today")) + bar + body + puzzleHTML() + `<p class="fine src">정답마다 개역한글판 근거 구절을 확인했어요.<br>문제와 보기는 AI의 도움으로 쓴 참고용 글이에요.</p>`;
}
const question = (q) => `<section class="card quiz"><div class="rowhead"><small class="eyebrow">${q.c} · ${["쉬움", "보통", "어려움"][q.lv - 1]}</small><button class="mini" data-a="say" hidden>${icon("sound")}읽어주기</button></div><h2>${esc(q.q)}</h2><div class="opts">${q.o.map((o, i) => `<button data-a="pick" data-i="${i}">${esc(o)}</button>`).join("")}</div><div id="qr" aria-live="polite"></div></section>`;
export function pickOption(i, btn) {
  const q = run?.list[run.i], box = $("#qr");
  if (!q || !box) return;
  if (q.o[i] !== q.a) {
    btn.disabled = true; btn.classList.add("no");
    box.innerHTML = '<p class="qmsg">다시 한번 골라 보세요. 천천히 해도 괜찮아요.</p>';
    return;
  }
  hush();
  $$(".opts button").forEach((b) => { b.disabled = true; });
  btn.classList.add("yes");
  run.i++;
  $$(".qbar li").forEach((l, n) => { l.className = n < run.i ? "on" : ""; });
  const last = run.i === run.list.length;
  const { badge } = gain(() => { if (last) { S.quiz[run.d] = 1; S.qz = null; markDay(); } else S.qz = { d: run.d, i: run.i }; });
  if (badge) toast(badge);
  box.innerHTML = `<p class="qmsg ok">맞았어요</p><p class="scr">${esc(q.t)}</p><a class="ref" href="${refHash(q.r)}">${refName(q.r)} ${icon("right")}</a><button class="btn wide" data-a="qnext">${last ? "금빛 조각 보기" : "다음 문제"}</button>`;
  $("button", box).focus({ preventScroll: true });
  box.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
}
// 한국어 음성이 있는 기기에서만 읽어 주기 단추가 보인다.
const voice = () => globalThis.speechSynthesis?.getVoices().find((v) => v.lang.replace("_", "-").startsWith("ko"));
export const showVoice = () => { const b = $('[data-a="say"]'); if (b) b.hidden = !voice(); };
globalThis.speechSynthesis?.addEventListener?.("voiceschanged", showVoice);
export const hush = () => globalThis.speechSynthesis?.cancel();
export function say() {
  const q = run?.list[run.i], v = voice();
  if (!q || !v) return;
  hush();
  const u = new SpeechSynthesisUtterance(`${q.q} ${q.o.map((o, i) => `${i + 1}번, ${o}.`).join(" ")}`);
  u.voice = v; u.lang = "ko-KR"; u.rate = 0.95;
  speechSynthesis.speak(u);
}

// ── 금빛 문양 ── 300×400 칸에 금선으로 그린 네 점. 열두 칸으로 나눠 하루 한 칸씩 드러난다.
const turn = (n, f) => Array.from({ length: n }, (_, i) => f(i * 2 * Math.PI / n, i)).join("");
const pt = (a, r, x = 150, y = 200) => `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
const ring = (r) => `<circle cx="150" cy="200" r="${r}"/>`;
const FRAME = '<rect x="10" y="10" width="280" height="380" rx="20"/><rect x="18" y="18" width="264" height="364" rx="14"/>' + [[30, 30, 1, 1], [270, 30, -1, 1], [30, 370, 1, -1], [270, 370, -1, -1]].map(([x, y, a, b]) => `<path d="M${x} ${y + 44 * b}C${x} ${y + 14 * b} ${x + 14 * a} ${y} ${x + 44 * a} ${y}M${x + 8 * a} ${y + 30 * b}c${12 * a} ${-2 * b} ${20 * a} ${-10 * b} ${22 * a} ${-22 * b}"/><circle cx="${x + 8 * a}" cy="${y + 8 * b}" r="3"/>`).join("");
const leaf = (x, y, a, s) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0C14-16 38-18 58 0 38 18 14 16 0 0zM4 0h44"/>`;
const ART = [
  ring(112) + ring(104) + turn(48, (a, i) => `<path d="M${pt(a, 116)}L${pt(a, i % 2 ? 126 : 138)}"/>`) + '<path d="M138 108h24v60h48v24h-48v104h-24V192H90v-24h48z"/><path d="M150 116v172M98 180h104"/>' + turn(4, (a) => `<circle cx="${pt(a + 0.785, 78).replace(" ", '" cy="')}" r="6"/><circle cx="${pt(a + 0.785, 78).replace(" ", '" cy="')}" r="12"/>`) + '<path d="M60 352c30-14 60-14 90 0 30-14 60-14 90 0"/>',
  turn(36, (a, i) => `<path d="M${pt(a, 122, 150, 190)}L${pt(a, i % 2 ? 130 : 142, 150, 190)}"/>`) + '<path d="M236 158c-8-14-26-16-36-4-8 10-10 22-22 30-20-34-54-58-98-66 2 30 14 54 34 72-22-2-40-8-56-18 8 34 34 62 76 68l-34 30c44 10 84-4 102-40 12-22 8-44 16-58z"/><path d="M178 184c-14 10-32 14-64 6M96 134c18 12 36 28 50 48M84 196c18 10 36 14 56 14"/><circle cx="216" cy="160" r="3"/>' + '<path d="M232 166c12 14 14 32 6 52"/>' + leaf(238, 184, 20, 0.5) + leaf(240, 200, 150, 0.5) + leaf(238, 216, 70, 0.5) + '<path d="M60 340c30-16 60-16 90 0s60 16 90 0M60 352c30-16 60-16 90 0s60 16 90 0"/>',
  ring(120) + ring(112) + ring(34) + ring(26) + turn(8, (a) => `<path d="M${pt(a, 34)}L${pt(a - 0.39, 58)}L${pt(a, 108)}L${pt(a + 0.39, 58)}zM${pt(a, 34)}L${pt(a, 108)}"/>`) + turn(8, (a) => `<circle cx="${pt(a + 0.39, 88).replace(" ", '" cy="')}" r="5"/>`) + turn(24, (a) => `<path d="M${pt(a, 124)}L${pt(a, 134)}"/>`) + '<path d="M120 48h60M132 56h36M120 352h60M132 344h36"/>',
  '<path d="M150 356C146 290 158 210 150 60"/>' + [0, 1, 2, 3, 4].map((i) => leaf(151, 316 - i * 50, -36, 1.35 - i * 0.14) + leaf(150, 296 - i * 50, 216, 1.35 - i * 0.14)).join("") + leaf(150, 66, -90, 0.7) + [[122, 346], [180, 344]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join("") + '<path d="M70 366c26-12 52-12 80 0 28-12 54-12 80 0"/>',
];
export function puzzleHTML() {
  const { n, set, art, got } = puzzle(S.quiz), cell = (c) => `x="${(c % 3) * 100}" y="${Math.floor(c / 3) * 100}" width="100" height="100"`;
  const fresh = S.quiz[todayKey()] ? CELLS[got - 1] : -1;
  return `<section class="card pz"><div class="rowhead"><h2>금빛 문양 · ${ARTS[art]}</h2><small>${got}/${PIECES}조각</small></div>
  <svg viewBox="0 0 300 400" role="img" aria-label="${ARTS[art]} 문양, ${PIECES}조각 가운데 ${got}조각"><defs><clipPath id="pc">${CELLS.slice(0, got).map((c) => `<rect ${cell(c)}/>`).join("")}</clipPath></defs>
  <rect class="pbg" width="300" height="400" rx="26"/><g class="pgrid">${Array.from({ length: 12 }, (_, c) => `<rect ${cell(c)}/>`).join("")}</g><g class="pline dim">${FRAME}${ART[art]}</g><g clip-path="url(#pc)"><rect class="plit" width="300" height="400" rx="26"/><g class="pline">${FRAME}${ART[art]}</g></g>${fresh >= 0 ? `<rect class="pnew" ${cell(fresh)}/>` : ""}</svg>
  <p class="fine">${n === 0 ? "퀴즈를 마친 날마다 한 조각씩 드러나요." : got === PIECES ? "한 점이 완성되었어요. 다음 퀴즈부터 새 문양이 시작돼요." : `${PIECES - got}조각이 더 모이면 완성돼요.`}${set ? ` 완성한 문양 ${got === PIECES ? set + 1 : set}점.` : ""}</p></section>`;
}

// ── 배지 ──
const medal = (b) => `<i class="medal ${b.on ? "on" : ""}">${icon(b.icon)}${b.goal > 1 && b.goal < 100 ? `<em>${b.goal}</em>` : ""}</i>`;
export function badgesView() {
  const all = badgeState(S), on = all.filter((b) => b.on), off = all.filter((b) => !b.on);
  return head("배지", "", backBtn("#/me")) + `<h2 class="sec">받은 배지 <small>${on.length}/${all.length}</small></h2>
  ${on.length ? `<div class="card medals">${on.map((b) => `<div>${medal(b)}<strong>${b.name}</strong></div>`).join("")}</div>` : '<div class="card"><p class="fine">첫 기도를 드리면 첫 배지가 여기에 놓여요.</p></div>'}
  ${off.length ? `<h2 class="sec">걸어가며 받을 배지</h2><div class="card list">${off.map((b) => `<div class="row">${medal(b)}<span class="grow"><strong>${b.name}</strong><small>${b.how}</small><span class="prog"><i style="width:${b.n / b.goal * 100}%"></i></span></span><small>${b.n.toLocaleString()}/${b.goal.toLocaleString()}</small></div>`).join("")}</div>` : ""}
  <p class="fine src">이 기기에 남은 기록으로만 세요.</p>`;
}
export const badgeRow = () => { const a = badgeState(S), on = a.filter((b) => b.on); return `<a class="card go bdg" href="#/badges"><span class="grow"><small class="eyebrow">배지</small><strong>${on.length ? `${on.length}개를 받았어요` : "첫 배지를 기다려요"}</strong></span><span class="mrow">${(on.length ? on.slice(-3) : a.slice(0, 3)).map(medal).join("")}</span>${icon("right")}</a>`; };

// ── 출석 달력 ──
let shown = 0, chosen = ""; // 몇 달 전을 보고 있는지, 눌러 본 날
export const moveMonth = (n) => { shown = Math.min(0, shown + n); chosen = ""; };
export const chooseDay = (k) => { chosen = chosen === k ? "" : k; };
export const resetMonth = () => { shown = 0; chosen = ""; };
export function calendar() {
  const now = new Date(), f = new Date(now.getFullYear(), now.getMonth() + shown, 1), m = monthCells(S, f.getFullYear(), f.getMonth()), t = todayKey();
  const read = {}; for (const d of Object.values(S.read)) read[d] = (read[d] || 0) + 1;
  const what = (x) => [...SLOTS.filter((s) => x.pray.includes(s.k)).map((s) => s.name), S.prov[x.k] && "잠언", S.psalm[x.k] && "시편", x.quiz && "퀴즈", x.on && read[x.k] && `성경 ${read[x.k]}장`].filter(Boolean).join(" · ") || (x.on ? "말씀과 함께한 날" : "쉬어 간 날");
  const pick = m.days.find((x) => x.k === chosen);
  return `<section class="card calc"><div class="rowhead"><button class="ic" data-a="cal" data-n="-1" aria-label="이전 달">${icon("left")}</button><h2>${f.getFullYear()}년 ${f.getMonth() + 1}월</h2><button class="ic" data-a="cal" data-n="1" aria-label="다음 달" ${shown ? "" : "disabled"}>${icon("right")}</button></div>
  <div class="cgrid">${[..."일월화수목금토"].map((w) => `<span>${w}</span>`).join("")}${"<span></span>".repeat(m.lead)}${m.days.map((x) => `<button data-a="cal-day" data-k="${x.k}" class="${x.on ? "on" : ""}${x.pray.length === 3 ? " full" : ""}${x.k === t ? " now" : ""}" ${x.k > t ? "disabled" : ""} aria-label="${x.d}일, ${x.k > t ? "아직 오지 않은 날" : what(x)}"${x.k === chosen ? ' aria-pressed="true"' : ""}>${x.d}</button>`).join("")}</div>
  <p class="csum" aria-live="polite">${pick ? `${pick.d}일 · ${what(pick)}` : `${shown ? `${f.getMonth() + 1}월에는` : "이번 달"} <b>${m.sum}일</b> 함께했어요`}</p></section>`;
}

// ── 플러스와 초대 ── 지금은 모든 기능이 열려 있다. 초대 성공이나 결제를 흉내 내지 않는다.
export const plusHTML = () => `<h2>${PLUS.PAYWALL_ENABLED ? "플러스 멤버십" : "지금은 모두 무료예요"}</h2>
  <p class="lead">광고는 앞으로도 넣지 않아요. 성경과 찬송가 원문 읽기는 영구 무료예요.</p>
  <section class="pbox"><h3>${icon("gift")}친구 초대</h3><p>친구 한 명이 시작할 때마다 플러스를 <b>${PLUS.INVITE_DAYS}일</b> 더 쓸 수 있게 준비하고 있어요.</p><p class="fine">초대 링크로 친구가 설치하면 서버에서 확인한 뒤 반영해요. 이 확인 기능은 준비 중이라, 지금 보낸 초대는 아직 날짜로 쌓이지 않아요.</p><div class="two"><button class="btn" data-a="invite">${icon("share")}링크 보내기</button><button class="btn soft" data-a="invite-copy">${icon("copy")}링크 복사</button></div></section>
  <section class="pbox"><h3>${icon("hope")}구독</h3><p class="price"><b>월 ${won(PLUS.MONTH)}</b><span>또는 연 ${won(PLUS.YEAR)}</span></p><p class="fine">초대 대신 고를 수 있는 길이에요. 아직 결제를 받지 않고, 잠긴 기능도 없어요. 시작하기 전에 앱에서 먼저 알려 드릴게요.</p><button class="btn soft wide" disabled>구독 준비 중</button></section>`;
