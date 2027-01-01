import { S, save, onSaveFail, replaceAll, markDay, markRecent, dayKey } from "./store.js";
import { D, loadCore, chapter, xref, parseRef, refName, refHash, refText, readRef, chName, findHymns, hymnsFor, isCho, splitJamo, searchBible } from "./data.js";
import { ask, match } from "./ask.js";
import * as V from "./views.js";
import { getPlan } from "./plans.js";
import { openCard } from "./card.js";
import { openWorship } from "./worship.js";
import { openStage, closeStage } from "./stage.js";
import * as H from "./habit.js";
import { cleanName, prayerICS, readHash, SLOT } from "./daily.js";
import { appUrl, inviteUrl } from "./plus.js";
import * as M from "./member.js";
import { THEMES, LEVELS, refOf } from "./growth.js";
import { authReady } from "./firebase-config.js";
import * as N from "./push.js";
import * as TM from "./testimony.js";
import * as O from "./opening.js";
import * as T from "./tts.js";
import * as P from "./pulip.js";
import { $, $$, esc, icon, toast, openSheet, closeSheet, dismiss, rubberBand, copyText, calm } from "./ui.js";

const ENTRY = { search: location.search, hash: location.hash }; // 열릴 때의 주소. arrive()가 정리하기 전에 적어 둔다
const main = $("#main"), view = $("#view");
const TABS = [["today", "오늘", "sun"], ["bible", "성경", "book"], ["hymns", "찬송", "note"], ["testimonies", "간증", "people"], ["ask", "묻기", "chat"], ["me", "나의 길", "path"]];
const TAB_OF = { hymn: "hymns", testimony: "testimonies", plan: "me", table: "me", notes: "me", badges: "me", pray: "today", prov: "today", psalm: "today", quiz: "today" };
let lastPath = null; // 바로 앞 화면의 주소. 기도 화면에 새로 들어왔는지 가린다
let booting = false, here = { b: 0, c: 0, h: 0 }, seq = 0;

// ── 테마 ──
function applyTheme() {
  const t = S.set.theme === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : S.set.theme;
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').content = t === "dark" ? "#1e1c18" : "#faf7f2";
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
const isDark = () => document.documentElement.dataset.theme === "dark";

// ── 화면 전환 ──
async function route({ keep = false, reading = false } = {}) {
  if (gated()) return showGate();
  if (!keep && !reading) T.stop(); // 화면을 옮기면 읽던 소리도 멈춘다
  if (!S.trial) { S.trial = { start: Date.now() }; save(); } // 처음 연 때, 또는 이 기능이 생긴 뒤 처음 연 때부터
  if (!D.books.length) return booting ? undefined : boot(); // 데이터가 오기 전에 탭을 눌러도 boot가 끝나며 그 화면을 연다
  const my = ++seq, y = main.scrollTop;
  const { p, a, amen } = readHash(location.hash);
  let out, ok = true, h = { b: 0, c: 0, h: 0 }, target = 0;
  try {
    if (p === "ask" && V.TOPIC(a[0])) { if (!keep) await showCard(V.TOPIC(a[0]), my); return; }
    if (p === "bible" && !a[0]) out = V.bibleHome();
    else if (p === "bible") {
      let [b, c, v] = a.map(Number);
      if (!D.books[b - 1]?.v[c - 1]) { const l = S.last; [b, c, v] = l && D.books[l.b - 1]?.v[l.c - 1] ? [l.b, l.c, l.v] : [43, 1, 0]; history.replaceState(null, "", `#/bible/${b}/${c}${v > 1 ? `/${v}` : ""}`); }
      out = await V.bible(b, c); h = { b, c, h: 0 }; target = v > 1 || a[2] ? v : 0;
      if (my === seq && !keep) { S.last = { b, c, v: target || 1 }; markRecent(`${b}.${c}`); save(); }
    } else if (p === "hymns") out = V.hymns();
    else if (p === "hymn") { out = V.hymn(+a[0]); h.h = V.HYMN(+a[0]) ? +a[0] : 0; }
    else if (p === "testimonies") out = await TM.listView();
    else if (p === "testimony") out = await TM.detailView(a[0]);
    else if (p === "ask") out = a[0] ? V.askMissing() : V.askView();
    else if (p === "me") { if (!keep) H.resetMonth(); out = V.me(); }
    else if (p === "pray") out = await H.prayView(a[0]);
    else if (p === "prov" || p === "psalm") out = await H.wiseView(p);
    else if (p === "quiz") out = await H.quizView();
    else if (p === "badges") out = H.badgesView();
    else if (p === "plan") out = await V.plan(a[0] || "");
    else if (p === "table") out = V.table();
    else if (p === "notes") out = await V.notes(a[0]);
    else out = await V.today();
  } catch (e) {
    console.warn("화면을 불러오지 못함:", e.message);
    ok = false;
    out = `<div class="empty"><p>말씀을 불러오지 못했어요.</p><p>인터넷 연결을 확인하고 다시 눌러 주세요.</p><button class="btn" data-a="retry">다시 시도</button></div>`;
  }
  if (my !== seq) return;
  here = h;
  closeStage();
  view.innerHTML = out;
  T.sync();
  const tab = TAB_OF[p] || (TABS.some((t) => t[0] === p) ? p : "today");
  $$("#tabs a").forEach((x) => (x.dataset.t === tab ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
  if (keep) main.scrollTop = y;
  else {
    if (!calm()) { view.classList.remove("in"); void view.offsetWidth; view.classList.add("in"); }
    main.scrollTop = 0;
    const el = target && $(`#v${target}`);
    if (el) { main.scrollTop = el.offsetTop - 90; if (target > 1) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1800); } }
  }
  const path = [p, ...a].join("/"), moved = lastPath !== null && lastPath !== path;
  lastPath = path;
  if (p === "pray" && SLOT(a[0]) && ok) {
    if (moved || amen) N.playChime(); // 앱을 켜자마자가 아니라, 화면을 옮겨 들어왔거나 알림의 [아멘]을 눌렀을 때
    if (amen) { // 새로고침해도 되풀이되지 않게 주소부터 정리한다. 이미 드린 기도면 단추가 없어 마친 모습만 보인다
      history.replaceState(history.state, "", `#/pray/${a[0]}`);
      const btn = $(`[data-a="amen"][data-k="${a[0]}"]`);
      if (btn) H.amen(a[0], btn);
    }
  }
}
// ── 말씀 카드 무대 ── 어디서 열었든 카드 바로 아래에 '오늘'을 깔아 두어, 뒤로가기 한 번이면 홈이다.
function goAsk(id, also = [], mood = false) {
  const st = { card: 1, also, mood }, url = `#/ask/${id}`;
  if (history.state?.card) history.replaceState(st, "", url);
  else { history.replaceState(null, "", "#/today"); history.pushState(st, "", url); }
  route();
}
async function showCard(t, my) {
  if (!history.state?.card) return goAsk(t.id); // 주소로 바로 들어온 경우
  const { also, open, mood } = history.state, r = t.d[0], text = await refText(r), back = await V.backHTML(t, also, mood);
  if (my !== seq) return;
  // 뒷면의 찬송·성경에 다녀와도 다시 긁지 않도록 열린 사실을 방문 기록에 남긴다
  openStage({ text, ref: refName(r), back, opened: open, more: mood ? "이 마음 더 보기" : undefined, onOpen: () => history.replaceState({ ...history.state, open: 1 }, ""), onBack: () => history.back() });
}
const refresh = () => route({ keep: true });
addEventListener("hashchange", () => { closeSheet(true); route(); });

// 읽던 절 기억
let sT;
main.addEventListener("scroll", () => {
  clearTimeout(sT);
  if (here.b) sT = setTimeout(() => {
    const top = main.getBoundingClientRect().top + 80, v = $$(".v").find((e) => e.getBoundingClientRect().bottom > top);
    if (here.b && v) { S.last = { b: here.b, c: here.c, v: +v.dataset.v }; save(); }
  }, 300);
}, { passive: true });

// ── 절 시트 ──
const HL = { y: "노랑", g: "초록", p: "분홍", b: "파랑" };
async function verseSheet(b, c, v) {
  const id = `${b}.${c}.${v}`, ch = await chapter(b, c), t = ch.v[v - 1], r = `${D.books[b - 1].a}${c}:${v}`;
  const words = Object.keys(D.glossary).filter((w) => t.includes(w)).sort((x, y) => y.length - x.length).filter((w, i, l) => !l.slice(0, i).some((x) => x.includes(w)));
  const el = openSheet(`<h2>${refName(r)}</h2><p class="scr">${esc(t)}</p>
  <div class="hls" role="group" aria-label="형광펜">${Object.entries(HL).map(([k, n]) => `<button class="dot hl-${k}" data-a="hl" data-id="${id}" data-c="${k}" aria-pressed="${S.hl[id] === k}" aria-label="${n} 형광펜"></button>`).join("")}<button class="dot none" data-a="hl" data-id="${id}" data-c="" aria-label="형광펜 지우기">${icon("x")}</button></div>
  <div class="two say"><button class="btn soft" data-a="say-verse" data-v="${v}" data-one="1">${icon("sound")}이 절 듣기</button><button class="btn soft" data-a="say-verse" data-v="${v}">${icon("play")}이 절부터 듣기</button></div>
  <div class="acts"><button data-a="bm" data-id="${id}" aria-pressed="${!!S.bm[id]}">${icon("mark")}책갈피</button><button data-a="memo" data-r="${r}">${icon("pen")}메모</button><button data-a="card" data-r="${r}">${icon("card")}카드</button><button data-a="copy" data-r="${r}">${icon("copy")}복사</button><button data-a="share" data-r="${r}">${icon("share")}공유</button></div>
  ${S.memo[id] ? `<div class="medit"><small>내 묵상</small><p class="memo">${esc(S.memo[id].t)}</p></div>` : ""}
  ${words.length ? `<h3>낱말 풀이</h3><dl class="gloss">${words.map((w) => `<dt>${w}</dt><dd>${esc(D.glossary[w])}</dd>`).join("")}</dl>` : ""}
  <h3>앞뒤 흐름</h3><div class="ctx">${[v - 1, v, v + 1].filter((n) => ch.v[n - 1]).map((n) => `<p${n === v ? ' class="me"' : ""}><sup>${n}</sup>${esc(ch.v[n - 1])}</p>`).join("")}</div>
  <h3>관련 구절</h3><div id="xr" class="list"><p class="fine">찾는 중…</p></div>
  <h3>이 장의 찬송</h3><div class="list">${hymnsFor(b, c, ch.v).slice(0, 2).map((x) => V.hymnRow(x.h, x.why)).join("")}</div>`, { label: refName(r) });
  const refs = (await xref(b, c))[v] || [];
  const rows = await Promise.all(refs.map(async (x) => { const q = readRef(x), s = await refText(x).catch(() => ""); return s && `<a class="row" href="${refHash(q)}"><span class="grow"><strong>${refName(q)}</strong><small class="clip">${esc(s)}</small></span>${icon("right")}</a>`; }));
  const box = $("#xr", el);
  if (box) box.innerHTML = rows.join("") || '<p class="fine">이 절에 연결된 구절이 없어요.</p>';
}
function memoSheet(r) {
  const q = readRef(r), id = `${q.b}.${q.c}.${q.v}`;
  const el = openSheet(`<h2>묵상 메모</h2><p class="fine">${refName(q)}</p><textarea id="mt" rows="7" maxlength="5000" aria-label="묵상 내용" placeholder="마음에 남은 것을 편하게 적어 보세요. 이 기기에만 저장돼요."></textarea><div class="two"><button class="btn" id="ms">저장</button>${S.memo[id] ? '<button class="btn ghost" id="md">지우기</button>' : `<button class="btn soft" data-a="close">취소</button>`}</div>`, { label: "묵상 메모" });
  const ta = $("#mt", el);
  ta.value = S.memo[id]?.t || "";
  ta.focus();
  $("#ms", el).onclick = () => { const t = ta.value.trim(); if (t) S.memo[id] = { t, ts: Date.now() }; else delete S.memo[id]; const g = H.gain(markDay); if (g.ok) toast(g.badge || "저장했어요"); dismiss(); refresh(); };
  if ($("#md", el)) $("#md", el).onclick = () => { delete S.memo[id]; save(); toast("메모를 지웠어요"); dismiss(); refresh(); };
}

// ── 권·장·절 고르기 ──
function picker(b0 = here.b || 1, step = "b") {
  let b = b0, c = here.c;
  if (step === "c" && D.books[b - 1].v.length === 1) { c = 1; step = "v"; }
  const el = openSheet('<div id="pk"></div>', { label: "성경 고르기", cls: "tall" }), box = $("#pk", el);
  const draw = () => {
    const bk = D.books[b - 1], grid = (n, cur) => `<div class="grid6">${Array.from({ length: n }, (_, i) => `<button data-n="${i + 1}" ${i + 1 === cur ? 'aria-current="true"' : ""} class="${step === "c" && S.read[`${b}.${i + 1}`] ? "rd" : ""}">${i + 1}</button>`).join("")}</div>`;
    const books = (f, t) => `<div class="grid3">${D.books.slice(f, t).map((x, i) => `<button data-n="${f + i + 1}" ${f + i + 1 === b0 ? 'aria-current="true"' : ""}>${x.n}</button>`).join("")}</div>`;
    box.innerHTML = `<div class="crumb"><button data-s="b" aria-pressed="${step === "b"}">${step === "b" ? "성경" : bk.n}</button>${step !== "b" ? `<button data-s="c" aria-pressed="${step === "c"}">${step === "v" ? `${c}장` : "장"}</button>` : ""}${step === "v" ? '<button aria-pressed="true">절</button>' : ""}</div>
    ${step === "b" ? `<button class="field fake" data-a="search">${icon("search")}<span>롬 8:28 또는 ㅊㅅㄱ</span></button><h3>구약</h3>${books(0, 39)}<h3>신약</h3>${books(39, 66)}` : step === "c" ? grid(bk.v.length, b === here.b ? here.c : 0) : `<button class="btn soft wide" data-n="0">${chName(b, c)} 처음부터</button>${grid(bk.v[c - 1])}`}`;
    el.scrollTop = 0;
  };
  box.onclick = (e) => {
    const t = e.target.closest("button");
    if (!t || t.dataset.a) return;
    if (t.dataset.s) { step = t.dataset.s; return draw(); }
    if (!t.dataset.n) return;
    const n = +t.dataset.n;
    if (step === "b") { b = n; step = "c"; if (D.books[b - 1].v.length === 1) { c = 1; step = "v"; } draw(); }
    else if (step === "c") { c = n; step = "v"; draw(); }
    else go(`#/bible/${b}/${c}${n ? `/${n}` : ""}`);
  };
  draw();
}
// 창 안에서 다른 화면으로 갈 때: 창이 쌓은 방문 기록 자리를 새 주소로 바꾼다.
function go(hash) {
  if (history.state?.sheet) { history.replaceState(null, "", hash); closeSheet(true); route(); } else if (location.hash === hash) route(); else location.hash = hash;
}

// ── 통합 찾기 ──
function searchSheet(q0 = "") {
  T.stop();
  let run = 0;
  const el = openSheet(`<div class="stop"><label class="field">${icon("search")}<input id="sq" type="search" autocomplete="off" enterkeyhint="search" maxlength="60" aria-label="찾기" placeholder="롬 8:28 · ㅊㅅㄱ · 지친 하루 끝"></label><button class="ic" data-a="close" aria-label="닫기">${icon("x")}</button></div><div id="sr"></div>`, { full: true, label: "찾기" });
  const inp = $("#sq", el), box = $("#sr", el);
  const row = (h, t, s, i = "right") => `<a class="row" href="${h}"><span class="grow"><strong>${t}</strong>${s ? `<small class="clip">${esc(s)}</small>` : ""}</span>${icon(i)}</a>`;
  const sec = (t, x) => (x ? `<h3>${t}</h3><div class="card list">${x}</div>` : "");
  const live = () => {
    run++;
    const q = inp.value.trim();
    if (!q) { box.innerHTML = `<div class="tips"><p>이렇게 찾아보세요</p><div class="chips">${["롬 8:28", "요3:16", "ㅊㅅㄱ", "시편 23편", "죄짐 맡은", "ㅈㅈㅁㅇ", "마음이 불안해", "사랑은 오래 참고"].map((x) => `<button class="chip" data-q="${x}">${x}</button>`).join("")}</div></div>`; return; }
    const refs = parseRef(q).slice(0, 8), hy = /^\D{0,1}$/.test(q) ? [] : findHymns(q).slice(0, 6), tp = match(q).slice(0, 2);
    box.innerHTML = sec("성경으로 바로 가기", refs.map((r, i) => `<a class="row" href="${refHash(r)}"><span class="grow"><strong>${refName(r)}</strong><small class="one" data-pv="${i}">&nbsp;</small></span>${icon("right")}</a>`).join("")) + sec("이런 마음이라면", tp.map((x) => row(`#/ask/${x.t.id}`, esc(x.t.label), x.t.a)).join("")) + sec("찬송", hy.map((h) => V.hymnRow(h)).join(""))
      + (!isCho(splitJamo(q)) && q.length > 1 && !/\d/.test(q) ? `<button class="btn soft wide" id="full">성경 본문에서 “${esc(q)}” 찾기</button><div id="fr"></div>` : "") || '<div class="empty"><p>찾은 것이 없어요.</p></div>';
    if (/^\d+\s*장?$/.test(q) && !hy.length) box.innerHTML = `<div class="empty"><p>${parseInt(q, 10)}장은 아직 실려 있지 않아요.</p></div>`;
    const my = run;
    refs.forEach(async (r, i) => {
      const t = await refText({ ...r, v: r.v || 1 }).catch(() => ""), el = my === run && $(`[data-pv="${i}"]`, box);
      if (el) el.textContent = t; // 못 불러오면 이름만 남긴다
    });
  };
  const full = async () => {
    const q = inp.value.trim(), my = ++run, hits = [], fr = $("#fr", box);
    $("#full", box).hidden = true;
    fr.innerHTML = '<p class="fine">66권을 살펴보는 중…</p>';
    let books = 0, pending = false, ended = false;
    const show = (last) => {
      pending = false;
      if (my !== run || (ended && !last)) return;
      hits.sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v);
      fr.innerHTML = `<p class="fine" role="status">${last ? "" : `${books}/66권 · `}${hits.length.toLocaleString()}절${hits.length > 100 ? " 가운데 앞에서부터 100절" : ""}</p><div class="card list">${hits.slice(0, 100).map((h) => `<a class="row" href="${refHash(h)}"><span class="grow"><strong>${refName({ b: h.b, c: h.c, v: h.v })}</strong><small>${esc(h.t).split(esc(q)).join(`<mark>${esc(q)}</mark>`)}</small></span></a>`).join("")}</div>`;
    };
    const failed = await searchBible(q, (f) => { hits.push(...f); books++; if (!pending) { pending = true; setTimeout(() => show(false), 120); } }, () => my === run && document.contains(fr));
    if (my !== run) return;
    ended = true;
    show(true);
    if (failed) fr.insertAdjacentHTML("afterbegin", `<p class="fine">인터넷 연결이 끊겨 ${failed}권은 살펴보지 못했어요.</p>`);
  };
  box.onclick = (e) => { const b = e.target.closest("button"); if (b?.dataset.q) { inp.value = b.dataset.q; live(); } if (b?.id === "full") full(); };
  inp.oninput = live;
  inp.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); const r = parseRef(inp.value)[0]; if (r) go(refHash(r)); else $("#full", box)?.click(); inp.blur(); } };
  inp.value = q0; live(); inp.focus();
  if (q0) $("#full", box)?.click();
}

let fromTop = true; // 장의 처음부터 듣고 있는지
// 한 장이나 한 편을 끝까지 들으면 하루 한 번 기록한다
T.onFinish((id) => {
  if (!/^(bible|pray|prov|psalm|stage)$/.test(id) || (id === "bible" && !fromTop) || S.heard[dayKey()]) return;
  const r = H.gain(() => { S.heard[dayKey()] = 1; markDay(); });
  if (r.ok) toast(r.badge || "오늘 말씀을 끝까지 들었어요");
});
// ── 듣기 ── 성경은 절마다 금빛으로 짚어 가며 읽고, 탭 막대 위에 작은 재생 막대를 띄운다.
T.hook("bible", {
  items: verses,
  onItem(x, quiet) {
    let bar = $("#player");
    if (!bar) {
      bar = Object.assign(document.createElement("section"), { id: "player", ariaLabel: "읽어주기" });
      bar.innerHTML = `<p><b></b><small></small></p><button class="lbtn rate" data-a="rate"></button><button class="lbtn" data-a="settings" aria-label="목소리와 설정">${icon("gear")}</button>${T.listenBtn("bible", "")}`;
      document.body.append(bar); document.body.classList.add("reading");
      T.paint();
    }
    const { n } = D.books[here.b - 1];
    $("b", bar).textContent = n; $("small", bar).textContent = `${chName(here.b, here.c).slice(n.length + 1)} ${x.no}절`;
    $$(".v.now").forEach((e) => e.classList.remove("now"));
    const v = $(`#v${x.v}`, view);
    if (!v) return;
    v.classList.add("now");
    const r = v.getBoundingClientRect(), low = bar.getBoundingClientRect().top - 16;
    if (!quiet && (r.top < 70 || r.bottom > low)) main.scrollBy({ top: r.top - Math.max(80, (low - r.height) / 3), behavior: calm() ? "auto" : "smooth" });
  },
  async ahead() { const to = nextChapter(); return to && (await chapter(...to)).v.find(Boolean); },
  async onEnd() {
    const to = nextChapter();
    if (!to) return null;
    const [b, c] = to;
    history.replaceState(null, "", `#/bible/${b}/${c}`); // 여러 장을 들어도 뒤로가기 한 번이면 처음 자리로
    await route({ reading: true }); fromTop = true;
    return here.b === b && here.c === c ? T.packItems(verses()) : null;
  },
  onStop() { $("#player")?.remove(); document.body.classList.remove("reading"); $$(".v.now").forEach((e) => e.classList.remove("now")); },
});
function nextChapter() {
  const { b, c } = here;
  return !S.set.next ? null : c < D.books[b - 1].v.length ? [b, c + 1] : b < 66 ? [b + 1, 1] : null;
}
function verses() { return $$(".scripture .v", view).map((e) => ({ v: +e.dataset.v, no: $("sup", e).textContent, text: $(".t", e).textContent })); }
// ── 설정 ── 목소리·글자·화면을 한곳에서. 읽는 중에 열면 바꾼 것이 바로 들리고, 닫아도 계속 읽는다.
function settingsSheet() {
  const s = S.set, hy = !!here.h, live = T.playing();
  const seg = (k, list, wide = "") => `<div class="seg ${wide}" role="group">${list.map(([v, l]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(s[k]) === String(v)}">${l}</button>`).join("")}</div>`;
  const row = (l, x) => `<div class="row"><span class="grow">${l}</span>${x}</div>`, rng = (k, l, a, b, st) => `<label class="rng"><span>${l}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`;
  const el = openSheet(`<h2>설정</h2><h3>읽어주는 목소리</h3><div id="vo"></div>
  ${live ? '<p class="fine">고르면 지금 읽는 소리가 바로 바뀌어요.</p>' : T.listenBtn("preview", ".sheet .preview", "들어 보기")}
  ${row("속도", seg("rate", T.RATES.map((r) => [r, T.rateText(r)])))}${row("다음 장 이어 듣기", seg("next", [[true, "켜기"], [false, "끄기"]]))}<div class="row" id="vfile" hidden></div>
  ${seg("engine", [["pulip", "자연스러운 음성<small>풀잎TTS</small>"], ["device", "휴대폰 기본 음성<small>내려받기 없음</small>"]], "wide two-line")}<p class="fine" id="vn"></p>
  <h3>글자</h3><p class="scr preview">여호와는 나의 목자시니 <br>내가 부족함이 없으리로다</p>
  ${hy ? rng("hfs", "가사 크기", 16, 40, 1) + rng("hlh", "줄 간격", 1.4, 2.6, 0.1) + row("정렬", seg("align", [["left", "왼쪽"], ["center", "가운데"]])) : rng("fs", "본문 크기", 15, 36, 1) + rng("lh", "줄 간격", 1.5, 2.6, 0.05)}
  ${row("글꼴", seg("serif", [[true, "명조"], [false, "고딕"]]))}${hy ? "" : row("낱말 풀이 밑줄", seg("gloss", [[true, "보기"], [false, "숨기기"]]))}
  <h3>화면</h3>${seg("theme", [["auto", "자동"], ["light", "종이"], ["dark", "에스프레소"]], "wide")}
  <h3>말씀 카드 배경</h3>${M.themePicker()}
  <h3>알림</h3><div class="list">${N.row()}</div>
  <h3>함께</h3><div class="list"><button class="row" data-a="invite-sheet"><span class="grow"><strong>친구 초대하기</strong><small>말씀 나누기</small></span>${icon("gift")}</button>${M.loginRow()}</div>`, { label: "설정", onClose: () => { if (T.playing("preview")) T.stop(); if (location.hash === "#/me") refresh(); } });
  const vo = $("#vo", el), vn = $("#vn", el), box = $("#vfile", el), pv = $(".preview", el);
  const voices = async () => {
    const own = s.engine === "pulip";
    box.hidden = !own;
    if (own) {
      vo.innerHTML = seg("tone", P.TONES.map((n, i) => [i, n]), "wide");
      vn.textContent = P.supported() ? "컴퓨터가 만든 가상의 목소리예요. 이 기기 안에서 소리를 만들고, 읽는 글은 밖으로 나가지 않아요." : "이 기기에서는 자연스러운 음성을 쓸 수 없어요. 휴대폰 기본 음성을 골라 주세요.";
      return file();
    }
    vo.innerHTML = ""; vn.textContent = "휴대폰에 들어 있는 한국어 음성으로 읽어요. 무음 모드라면 소리가 나지 않을 수 있어요.";
    const ok = await T.ready(), l = T.koVoices();
    if (!el.isConnected || s.engine !== "device") return;
    if (!ok) vn.textContent = `${T.NO_VOICE}. 휴대폰 설정에서 한국어 음성을 내려받거나 크롬·사파리로 열어 보세요.`;
    else if (l.length > 1) vo.innerHTML = `<label class="row"><span class="grow">목소리</span><select id="vs">${l.map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voice ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>`;
  };
  const file = async () => {
    const n = T.loadingPart(), pc = Math.floor(n * 100);
    if (n >= 0) {
      if (!$("progress", box)) box.innerHTML = `<span class="grow"><strong></strong><progress max="100" aria-label="음성 내려받기"></progress></span><button class="lbtn" data-a="voice-cancel">취소</button>`;
      $("strong", box).textContent = n < 1 ? `내려받는 중 ${pc}%` : "여는 중"; $("progress", box).value = pc;
      return;
    }
    const size = await P.stored();
    if (T.loadingPart() >= 0 || !box.isConnected) return;
    box.innerHTML = size ? `<span class="grow"><strong>음성 파일</strong><small>${T.MB} 저장됨 · 인터넷 없이도 들려요</small></span><button class="lbtn" data-a="voice-del">음성 파일 삭제</button>` : `<span class="grow"><strong>음성 파일</strong><small>처음 한 번만 ${T.MB}</small></span><button class="lbtn" data-a="voice-get" ${P.supported() ? "" : "disabled"}>음성 내려받기</button>`;
  };
  const type = () => {
    const [f, l] = hy ? [s.hfs, s.hlh] : [s.fs, s.lh], a = $(hy ? ".lyrics" : ".scripture", view);
    Object.assign(pv.style, { fontSize: `${f}px`, lineHeight: l, textAlign: hy ? s.align : "" }); pv.classList.toggle("sans", !s.serif);
    a?.style.setProperty("--fs", `${f}px`); a?.style.setProperty("--lh", l);
  };
  box.addEventListener("paint", file);
  voices(); type();
  el.addEventListener("input", (e) => { if (e.target.type === "range") { s[e.target.dataset.k] = +e.target.value; type(); } });
  el.addEventListener("change", (e) => { if (e.target.id === "vs") T.setVoice(e.target.value); else save(); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]");
    if (!b) return;
    const { k, v } = b.dataset;
    if (k === "rate") T.setRate(+v); else if (k === "tone") T.setTone(+v); else if (k === "engine") { T.setEngine(v); voices(); }
    else { s[k] = typeof s[k] === "boolean" ? v === "true" : v; save(); if (k === "theme") applyTheme(); else { type(); refresh(); } }
    $$("button", b.parentNode).forEach((x) => x.setAttribute("aria-pressed", x === b));
  });
}
const repaintFile = () => $("#vfile")?.dispatchEvent(new Event("paint"));

// ── 묻기 ──
let askNo = 0;
async function doAsk(q, box) {
  q = q.trim();
  if (!q || !box) return;
  const my = ++askNo;
  let html;
  try {
    const r = await ask(q);
    if (my !== askNo || !box.isConnected) return; // 그사이 다시 물었거나 다른 화면으로 갔다
    if (r.kind === "answer") return goAsk(r.topic.id, r.also?.map((t) => t.id));
    html = r.kind === "crisis" ? V.crisisHTML(r.why) : V.noneHTML(q, r.near);
  } catch { html = '<p class="a">답을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; }
  box.innerHTML = html;
  box.scrollIntoView({ block: "start" });
}

// 되돌릴 수 없는 일은 한 번 더 묻는다
function sure(title, text, yes, fn) {
  const el = openSheet(`<h2>${title}</h2><p>${text}</p><div class="two"><button class="btn" data-a="close">그만두기</button><button class="btn ghost" id="yes">${yes}</button></div>`, { label: title });
  $("#yes", el).onclick = fn;
}

// ── 말씀 알림 ──
async function pushSheet() {
  await N.check();
  openSheet(N.sheetHTML(), { label: "아침·점심·저녁 말씀 알림", onClose: () => { if (/^#?$|^#\/(today|me)/.test(location.hash)) refresh(); } });
}
function introSheet() {
  N.introSeen(); // 어떻게 닫든 다시 열지 않는다
  openSheet(N.introHTML(), { label: "말씀 알림 안내", onClose: () => { N.introLater(); refresh(); } });
}
// 첫 안내에서 눌렀으면 그 자리를 결과에 맞는 설정 창으로 바꾼다
function repaintPush() { if ($("#intro")) $("#overlay .sheet-in").innerHTML = N.sheetHTML(); else N.repaint($("#overlay")); }
function pushChanged() { save(); repaintPush(); N.sync().catch(() => toast("바꾼 시각을 저장하지 못했어요. 다음에 열 때 다시 보낼게요")); }

// ── 로그인 ──
async function loginSheet() {
  openSheet(`<div id="acct">${M.loginHTML(M.account)}</div>`, { label: "내 계정" });
  if (M.account === false || M.account === undefined) await checkLogin();
}
async function checkLogin() {
  await resume(true);
  if (M.account === false) toast("아직 확인하지 못했어요. 인터넷 연결을 확인해 주세요");
}
// ── 시작 화면 ── 로그인하기 전에는 본문을 그리지 않고 이 화면만 둔다. 여닫는 일은 setAccount와 settle이 부른다
let gate = null, gateBusy;
const gated = () => authReady() && !M.loggedIn();
function paintAgree() {
  const a = { ...M.agree, all: Object.values(M.agree).every(Boolean) };
  $$("[data-agree]", gate).forEach((e) => { e.checked = a[e.dataset.agree]; });
  $$(".oauth button", gate).forEach((e) => e.setAttribute("aria-disabled", !M.canStart()));
  if (M.canStart() && $(".need", gate)) { $(".need", gate).textContent = ""; $(".agree", gate).classList.remove("miss"); }
}
function showGate() {
  const busy = M.account === undefined;
  if (gate && gateBusy === busy) return;
  if (!gate) {
    T.stop(); T.closeAsk(); closeSheet(true); closeStage(); O.close(true);
    gate = document.createElement("div"); gate.id = "gate";
    document.body.append(gate); document.body.classList.add("gated");
  }
  gateBusy = busy;
  gate.innerHTML = M.gateHTML(busy);
  paintAgree();
  $("h1", gate).focus({ preventScroll: true });
}
function passGate() {
  gate.remove(); gate = null;
  document.body.classList.remove("gated");
  history.replaceState(null, "", TM.takeOpen() || "#/today"); // 공유받은 간증으로 들어왔으면 그 글부터
  if (M.agree.push) { S.push.intro = 0; save(); } else { N.introSeen(); N.later(); } // 알림을 고른 분에게만 곧바로 안내한다
  if (D.books.length) enter(); else route();
}
const syncGate = () => { if (gated()) showGate(); else if (gate) passGate(); };
// 확인한 결과를 기억하고, 열려 있는 로그인 줄과 창만 다시 그린다
function setAccount(a) {
  M.setAccount(a);
  if ($("#acct")) $("#acct").innerHTML = M.loginHTML(a);
  $$('.row[data-a="login-sheet"]').forEach((e) => { e.outerHTML = M.loginRow(); });
  syncGate();
}
// 카카오에서 돌아온 값은 auth-kakao.html이 맡겨 둔다. 꺼내는 즉시 지우고, 5분이 지난 것은 빈 값으로 넘겨 거절되게 한다
const RETURN = "bh-auth-return";
function takeReturn() {
  try {
    const r = JSON.parse(localStorage.getItem(RETURN));
    localStorage.removeItem(RETURN);
    return r && [Date.now() - r.at < 3e5 ? String(r.q) : "", ""];
  } catch { return null; }
}
// 로그인 상태를 서버와 맞춘다. 앱을 열 때, 그리고 다른 창에서 로그인하고 이 창으로 돌아왔을 때 부른다.
let settling;
const resume = (check, back) => settling ||= settle(check, back).finally(() => { settling = null; });
async function settle(check, back) {
  if (!authReady() || (document.hidden && !back)) return; // 뒤에 가려진 창이 먼저 꺼내 쓰면 보고 있는 창의 로그인이 끊긴다
  const kept = takeReturn(); back ||= kept;
  if (!back && !check && M.loggedIn() === !!M.account) return; // 바뀐 것이 없으면 로그인 코드를 부르지 않는다
  let auth;
  if (back) setAccount(undefined);
  try {
    auth = await import("./auth.js");
    if (back) { await auth.finish(...back); toast(kept && !auth.startedHere() ? "로그인했어요. 쓰시던 앱으로 돌아가셔도 이어져요" : "로그인했어요"); }
  } catch (e) { if (back) toast(e.message === "cancel" ? "로그인을 그만두었어요" : "로그인하지 못했어요. 잠시 뒤 다시 해 주세요"); }
  if (!auth) return setAccount(M.loggedIn() ? false : null);
  if (!M.loggedIn()) { auth.logout(); setAccount(null); return refresh(); }
  syncGate(); // 서버가 로그인을 받아 주었거나 다른 창에서 로그인했다
  try { setAccount(await auth.profile()); } catch { return setAccount(false); }
  if (!M.account) return refresh();
  try { // 서버가 확인한 보너스만 받아 온다
    const code = await auth.sync({ code: M.myCode(), ref: S.ref });
    if (code) { S.code = code; S.ref = ""; save(); } // 초대 확인은 서버가 끝냈다
    await refresh();
  } catch { /* 보너스는 다음에 열 때 다시 받는다. 로그인은 되어 있다 */ }
}
document.addEventListener("visibilitychange", () => resume());
addEventListener("pageshow", () => resume());
addEventListener("storage", (e) => { if (e.key === "bh-auth" || e.key === RETURN) resume(); });
// 초대 링크(?ref=)나 로그인 화면에서 돌아온 주소를 처리하고, 주소창은 깨끗이 되돌린다
function arrive() {
  const { search, hash, pathname } = location, q = new URLSearchParams(search), back = authReady() && (q.has("state") || /^#.*\bstate=/.test(hash));
  if (q.has("ref")) { const ref = refOf(search, S.code); if (ref && !S.ref) { S.ref = ref; save(); } q.delete("ref"); }
  const t = q.get("testimony");
  if (t !== null) { q.delete("testimony"); TM.openLater(t); }
  if (back) for (const k of ["code", "state", "error", "error_description"]) q.delete(k);
  const clean = `${pathname}${String(q) ? `?${q}` : ""}${back && !hash.startsWith("#/") ? "#/me" : t !== null && !gated() ? TM.takeOpen() || hash : hash}`;
  if (clean !== pathname + search + hash) history.replaceState(history.state, "", clean);
  resume(false, back && [search, hash]);
}

function markRead(k, on = true) { if (on) { S.read[k] = dayKey(); markDay(); } else delete S.read[k]; }

// ── 누르기 ──
const A = {
  close: dismiss, search: (d) => searchSheet(d.q || ""), settings: settingsSheet, picker: (d) => (d.b ? picker(+d.b, "c") : picker()), retry: () => route(),
  theme: () => { S.set.theme = isDark() ? "light" : "dark"; save(); applyTheme(); },
  seen: () => { S.seen = true; save(); route(); },
  worship: () => { T.stop(); const l = S.last || { b: 43, c: 1 }; openWorship(here.h ? { b: l.b, c: l.c, h: here.h } : { b: here.b || l.b, c: here.c || l.c, h: null }).catch(() => toast("본문을 불러오지 못했어요")); },
  card: (d) => openCard(d.r, { wall: !!d.wall, dark: isDark() }).catch(() => toast("본문을 불러오지 못했어요")),
  memo: (d) => memoSheet(d.r),
  hl: (d) => { if (d.c) S.hl[d.id] = d.c; else delete S.hl[d.id]; save(); dismiss(); refresh(); },
  bm: (d) => { if (S.bm[d.id]) delete S.bm[d.id]; else S.bm[d.id] = Date.now(); if (save()) toast(S.bm[d.id] ? "책갈피에 넣었어요" : "책갈피를 뺐어요"); dismiss(); refresh(); },
  copy: async (d) => copyText(`${await refText(d.r)}\n${refName(d.r)} (개역한글)`),
  share: async (d) => {
    const text = `${await refText(d.r)}\n${refName(d.r)} (개역한글)`, url = `${location.origin}${location.pathname}${refHash(d.r)}`;
    if (!navigator.share) return copyText(`${text}\n${url}`);
    try { await navigator.share({ text, url }); } catch (e) { if (e.name !== "AbortError") copyText(`${text}\n${url}`); }
  },
  fav: (d) => { const id = +d.id, i = S.fav.indexOf(id); if (i < 0) S.fav.push(id); else S.fav.splice(i, 1); save(); refresh(); },
  "theme-h": (d, el) => { const on = el.getAttribute("aria-pressed") !== "true"; $$("#hth button").forEach((b) => b.setAttribute("aria-pressed", b === el && on)); drawHymns(); },
  read: (d) => { const on = !S.read[d.k], r = H.gain(() => markRead(d.k, on)); if (r.ok) toast(r.badge || (on ? "한 장을 더 걸었어요" : "읽음 표시를 지웠어요")); refresh(); },
  amen: (d, el) => H.amen(d.k, el),
  wise: (d) => { H.wiseDone(d.kind, d.c); refresh(); },
  pick: (d, el) => H.pickOption(+d.i, el), qnext: () => route(),
  listen: (d, el) => { fromTop = true; T.listen(el); }, unlisten: T.stop, rate: T.nextRate,
  "say-verse": (d) => { const l = verses(), i = l.findIndex((x) => x.v === +d.v); if (i < 0) return; fromTop = !d.one && i === 0; T.play("bible", T.packItems(d.one ? [l[i]] : l.slice(i)), !!d.one); dismiss(); },
  "voice-get": () => T.fetchVoice().then(repaintFile, (e) => { repaintFile(); if (e.message !== "cancel") toast("음성을 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요"); }),
  "voice-cancel": T.cancelLoad, "voice-retry": () => T.answer(false), "voice-plain": () => T.answer(true), "voice-no": T.closeAsk,
  "voice-del": async () => { T.stop(); await P.remove(); repaintFile(); toast("음성 파일을 지웠어요"); },
  "auto-next": (d, el) => { S.set.next = !S.set.next; save(); el.setAttribute("aria-pressed", S.set.next); },
  cal: (d) => { H.moveMonth(+d.n); refresh(); }, "cal-day": (d) => { H.chooseDay(d.k); refresh(); },
  name: () => openSheet(H.nameSheet(), { label: "기도문에 들어가는 이름" }),
  "name-skip": () => { S.name = ""; S.asked = true; save(); N.sync().catch(() => {}); dismiss(); refresh(); },
  ics: () => { saveFile(new Blob([prayerICS(appUrl())], { type: "text/calendar;charset=utf-8" }), "prayer-times.ics"); toast("캘린더 파일을 만들었어요. 열면 기도 시간이 들어가요"); },
  "push-sheet": pushSheet,
  "push-later": () => { N.later(); refresh(); },
  "push-on": async (d, el) => {
    el.disabled = true;
    try { if (await N.turnOn() === "on") toast("말씀 알림을 켰어요"); } catch { toast("알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요"); }
    repaintPush();
  },
  "push-off": async (d, el) => {
    el.disabled = true;
    try { await N.turnOff(); toast("말씀 알림을 껐어요"); } catch { toast("알림을 끄지 못했어요. 잠시 뒤 다시 해 주세요"); }
    repaintPush();
  },
  "push-test": () => N.test().catch(() => toast("시험 알림을 보내지 못했어요")),
  "push-check": async () => { toast(await N.check() === "denied" ? "아직 알림이 막혀 있어요" : "이제 알림을 받을 수 있어요"); repaintPush(); },
  "opening-amen": () => {
    O.close();
    if (!/^#?$|^#\/today$/.test(location.hash)) { history.replaceState(null, "", "#/today"); route(); }
  },
  "opening-toggle": (d, el) => { S.opening = !S.opening; save(); el.setAttribute("aria-checked", S.opening); },
  "sound-toggle": (d, el) => { S.sound = !S.sound; save(); el.setAttribute("aria-checked", S.sound); N.playChime(); },
  "native-card": (d) => {
    if (!/Android/.test(navigator.userAgent)) return toast("안드로이드 앱에서 열 수 있어요");
    try { location.href = d.off ? "biblebyme://overlay?on=0" : N.nativeCardUrl({ times: S.push.times, enabled: S.push.enabled, name: S.name, sound: S.sound }); } catch { toast("안드로이드 앱에서 열 수 있어요"); }
  },
  "push-slot": (d, el) => { const on = S.push.enabled[d.k] = !S.push.enabled[d.k]; el.setAttribute("aria-checked", on); pushChanged(); },
  "invite-sheet": M.inviteSheet,
  invite: async () => {
    if (!navigator.share) return A["invite-copy"]();
    try { await navigator.share({ title: "성경곁에", text: M.INVITE_TEXT, url: inviteUrl(M.myCode()) }); } catch (e) { if (e.name !== "AbortError") A["invite-copy"](); }
  },
  "invite-copy": () => copyText(inviteUrl(M.myCode()), "초대 링크를 복사했어요"),
  "code-copy": () => copyText(M.myCode(), "초대 코드를 복사했어요"),
  bg: (d) => {
    const t = THEMES.find((x) => x.id === d.id);
    if (t.lv > M.level().i) return toast(`${t.name}, ${LEVELS[t.lv].name} 레벨에서 열려요`);
    S.set.bg = t.id; save();
    $$(".bgs").forEach((e) => { e.outerHTML = M.themePicker(); });
    $(`.sheet .bgs [data-id="${t.id}"], .bgs [data-id="${t.id}"]`)?.focus({ preventScroll: true });
  },
  "login-sheet": loginSheet,
  "login-check": checkLogin,
  login: async (d) => {
    if (!authReady()) return toast("로그인 준비 중이에요");
    if (!M.canStart()) { $(".need", gate).textContent = "필수 약관에 동의해 주세요"; $(".agree", gate).classList.add("miss"); return $('[data-agree]:not([data-agree="all"]):not(:checked)', gate).focus(); }
    if (!navigator.onLine) return toast("인터넷에 연결한 뒤 다시 눌러 주세요");
    try { (await import("./auth.js")).start(d.p); } catch { toast("로그인 화면을 열지 못했어요. 인터넷 연결을 확인해 주세요"); }
  },
  logout: async () => { (await import("./auth.js")).logout(); setAccount(null); toast("로그아웃했어요"); dismiss(); refresh(); },
  "account-delete": () => sure("계정을 삭제할까요?", "서버의 이름·이메일과 초대 기록이 지워지고 되돌릴 수 없어요. 이 기기의 기록은 남아요. 나눈 간증도 남으니, 내리고 싶으시면 계정을 삭제하기 전에 삭제 안내를 먼저 봐 주세요.", "계정 삭제", async () => {
    try { await (await import("./auth.js")).deleteAccount(); setAccount(null); toast("계정을 삭제했어요"); } catch { toast("계정을 삭제하지 못했어요. 잠시 뒤 다시 해 주세요"); }
    dismiss(); refresh();
  }),
  wipe: () => sure("이 기기의 기록을 지울까요?", "읽은 장, 메모, 형광펜, 기도 기록, 말씀 동행과 레벨이 모두 지워지고 되돌릴 수 없어요. 말씀 알림도 꺼져요. 필요하면 먼저 백업 파일을 만들어 두세요.", "모두 지우기", async () => { await N.turnOff().catch(() => {}); replaceAll(null); localStorage.removeItem("bh1"); sessionStorage.removeItem("bh-draft"); location.replace(appUrl()); }),
  "table-b": (d) => {
    const b = +d.b, bk = D.books[b - 1];
    const el = openSheet(`<h2>${bk.n}</h2><p class="fine">읽은 장을 눌러 표시하세요.</p><div class="grid6">${bk.v.map((_, i) => `<button data-k="${b}.${i + 1}" aria-pressed="${!!S.read[`${b}.${i + 1}`]}">${i + 1}</button>`).join("")}</div><a class="btn soft wide" href="#/bible/${b}/1">${bk.n} 읽기</a>`, { label: `${bk.n} 통독표`, onClose: refresh });
    // 지난 기록을 옮겨 적는 자리이므로 연속 읽기에는 넣지 않는다.
    el.addEventListener("click", (e) => { const x = e.target.closest("[data-k]"); if (!x) return; const on = !S.read[x.dataset.k]; if (on) S.read[x.dataset.k] = dayKey(); else delete S.read[x.dataset.k]; x.setAttribute("aria-pressed", on); save(); });
  },
  "plan-start": (d) => { S.plans[d.id] = { start: dayKey(), done: {} }; if (save()) toast("시작했어요. 하루에 하나씩, 천천히요"); route(); },
  "plan-restart": (d) => { S.plans[d.id] = { start: dayKey(), done: {} }; save(); route(); },
  "plan-done": (d) => {
    const p = getPlan(d.id), n = +d.d;
    const r = H.gain(() => {
      S.plans[d.id].done[n] = dayKey(); markDay();
      if (!p.topic) p.make()[n - 1].forEach((x) => { const q = readRef(x); markRead(`${q.b}.${q.c}`); });
    });
    if (r.ok) toast(r.badge || (n === p.len ? "완주를 축하해요" : `${n}일째를 마쳤어요`));
    route();
  },
  "plan-undo": (d) => { delete S.plans[d.id].done[d.d]; save(); refresh(); },
  "plan-quit": (d) => { const el = openSheet('<h2>이 계획을 그만둘까요?</h2><p>완료 표시가 지워져요. 읽은 장 기록과 메모는 남아요.</p><div class="two"><button class="btn" data-a="close">계속 걷기</button><button class="btn ghost" id="qq">그만두기</button></div>', { label: "계획 그만두기" }); $("#qq", el).onclick = () => { delete S.plans[d.id]; save(); go("#/me"); }; },
  export: () => { saveFile(new Blob([JSON.stringify(S)], { type: "application/json" }), `말씀기록_${dayKey()}.json`); toast("백업 파일을 만들었어요"); },
  offline: async (d, el) => {
    if (!("caches" in window)) return toast("이 브라우저에서는 저장할 수 없어요");
    const s = $("#off"), all = D.books.map((_, i) => `data/search/${i + 1}.json`);
    let n = 0;
    el.disabled = true;
    try {
      const c = await caches.open("bh-data");
      await Promise.all(Array.from({ length: 6 }, async () => { while (all.length) { const u = all.shift(); if (!(await c.match(u))) await c.add(u); if (s.isConnected) s.textContent = `${++n}/66권 저장 중`; } }));
      s.textContent = "저장 끝. 이제 인터넷 없이도 읽을 수 있어요"; navigator.storage?.persist?.();
    } catch { s.textContent = "끝까지 저장하지 못했어요. 다시 눌러 주세요"; }
    el.disabled = false;
  },
};
Object.assign(A, TM.actions);
TM.init(() => resume(true));
function saveFile(blob, name) { const u = URL.createObjectURL(blob); Object.assign(document.createElement("a"), { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
function drawHymns() { $("#hlist").innerHTML = V.hymnList($("#hq").value, $('#hth [aria-pressed="true"]')?.dataset.t || ""); }

document.addEventListener("click", (e) => {
  const link = e.target.closest('#overlay a[href^="#"]');
  if (link) { e.preventDefault(); return go(link.getAttribute("href")); }
  const card = e.target.closest('a[href^="#/ask/"]');
  if (card && V.TOPIC(card.hash.slice(6))) { e.preventDefault(); return goAsk(card.hash.slice(6), [], !!card.dataset.mood); }
  const same = e.target.closest('a[href^="#"]');
  if (same && same.getAttribute("href") === location.hash) { e.preventDefault(); main.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); return; }
  const act = e.target.closest("[data-a]");
  if (act) return void A[act.dataset.a]?.(act.dataset, act);
  const w = e.target.closest(".gl");
  if (w) return void openSheet(`<h2>${w.dataset.w}</h2><p class="lead">${esc(D.glossary[w.dataset.w])}</p><button class="btn soft wide" data-a="verse" data-v="${w.closest(".v").dataset.v}">이 절 자세히 보기</button><p class="fine">읽기를 돕는 낱말 풀이예요. 성경 본문은 그대로예요.</p>`, { label: "낱말 풀이" });
  const v = e.target.closest(".scripture .v");
  if (v && !String(getSelection())) verseSheet(here.b, here.c, +v.dataset.v).catch(() => toast("불러오지 못했어요"));
});
A.verse = (d) => verseSheet(here.b, here.c, +d.v);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#opening")) return A["opening-amen"]();
  if (e.key === "Escape" && !$("#stage")) dismiss();
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".v")) { e.preventDefault(); verseSheet(here.b, here.c, +e.target.dataset.v); }
  const sh = $(".sheet");
  if (e.key === "Tab" && sh) { // 창 밖으로 초점이 새지 않게
    const f = $$("a[href],button:not([disabled]),input,select,textarea,[tabindex='0']", sh).filter((x) => x.offsetParent), a = document.activeElement;
    if (!f.length) return;
    if (e.shiftKey ? a === f[0] || a === sh : a === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); }
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.dataset.f === "name") {
    e.preventDefault();
    S.name = cleanName(e.target.n.value); S.asked = true;
    save(); N.sync().catch(() => {}); document.activeElement?.blur(); dismiss(); refresh();
    if (S.name) H.bless(S.name);
    return;
  }
  if (e.target.dataset.f !== "ask") return;
  e.preventDefault();
  e.target.q.blur();
  doAsk(e.target.q.value, $("#ans") || $("#demo"));
});
document.addEventListener("input", (e) => { if (e.target.id === "hq") drawHymns(); });
document.addEventListener("change", async (e) => {
  if (e.target.dataset.agree) { M.setAgree(e.target.dataset.agree, e.target.checked); return paintAgree(); }
  if (e.target.dataset.push) { S.push.times[e.target.dataset.push] = e.target.value; return pushChanged(); }
  if (e.target.id !== "imp" || !e.target.files[0]) return;
  try {
    const raw = JSON.parse(await e.target.files[0].text());
    if (!raw?.set || !raw?.read) throw new Error("형식");
    const el = openSheet('<h2>백업 기록으로 바꿀까요?</h2><p>지금 이 기기의 책갈피, 메모, 읽은 기록이 백업 파일의 내용으로 바뀌어요.</p><div class="two"><button class="btn" id="iy">바꾸기</button><button class="btn soft" data-a="close">취소</button></div>', { label: "백업 불러오기" });
    $("#iy", el).onclick = () => { if (replaceAll(raw)) toast("기록을 불러왔어요"); N.sync().catch(() => {}); applyTheme(); go("#/me"); };
  } catch { toast("이 앱에서 만든 백업 파일이 아니에요"); }
  e.target.value = "";
});

// ── 시작 ──
async function boot() {
  booting = true;
  try { await loadCore(); } catch {
    booting = false;
    O.close();
    view.innerHTML = '<div class="empty"><p>앱을 불러오지 못했어요.</p><p>인터넷 연결을 확인해 주세요.</p><button class="btn" data-a="retry">다시 시도</button></div>';
    return;
  }
  await enter();
}
async function enter() {
  const card = /^#\/(ask|testimony)\//.test(location.hash); // 말씀 카드나 공유받은 간증으로 바로 들어온 날은 첫 안내를 다음으로 미룬다
  O.fill();
  await route();
  N.start().then(() => O.done).then(() => { if ($("#stage") || $(".sheet")) return; if (N.wantIntro() && !card) introSheet(); else if (/^#?$|^#\/(today|me)/.test(location.hash)) refresh(); });
}
$("#tabs").innerHTML = TABS.map(([id, l, i]) => `<a href="#/${id}" data-t="${id}">${icon(i)}<span>${l}</span></a>`).join("");
if (history.state?.sheet) history.replaceState(null, "");
onSaveFail(() => toast("저장 공간이 부족해 기록하지 못했어요"));
applyTheme();
rubberBand(main, view);
arrive();
H.startClock(() => { if (!$("#stage") && !$(".sheet") && document.activeElement?.tagName !== "INPUT" && /^#?$|^#\/(today|pray|prov|psalm|quiz|me)/.test(location.hash)) refresh(); });
if (O.shouldOpening({ gated: gated(), setting: S.opening, seen: O.seen(), ...ENTRY })) { $('meta[name="theme-color"]').content = "#1c1611"; O.open(applyTheme); }
route();
if ("serviceWorker" in navigator && location.protocol !== "file:") addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
