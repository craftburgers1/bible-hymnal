// 간증 나눔. 명간증은 data/testimonies.json, 성도 글과 숫자는 서버에서 읽는다. 글·아멘·공유·신고는 서버 함수만 쓴다.
import { S, save } from "./store.js";
import { getJSON } from "./data.js";
import { appUrl } from "./plus.js";
import { head, backBtn } from "./views.js";
import * as M from "./member.js";
import { $, $$, esc, icon, toast, openSheet, dismiss, copyText, calm } from "./ui.js";

export const CATS = ["치유·위로", "기도 응답", "회복·새 출발", "해외 이야기"];
const ALL = "전체", PEOPLE = "성도 나눔", CHIPS = [ALL, ...CATS, PEOPLE];
const isOwn = (id) => /^c-\d+$/.test(id);
export const monthNow = (ms = Date.now()) => new Date(ms + 9 * 36e5).toISOString().slice(0, 7); // 한국 달

// 이번 달 성도 글 가운데 점수가 가장 높은 글(같으면 최신). 없으면 점수가 가장 높은 명간증, 그것도 없으면 첫 번째
// shortcut: 불러온 최신 50편 안에서 고른다. 한 달에 50편이 넘으면 달로 거르는 조회와 색인을 더할 것
export function bestOf(own, posts, stats, month) {
  const top = (l, f) => l.reduce((a, b) => (!a || f(b) > f(a) || (f(b) === f(a) && b.createdAt > a.createdAt) ? b : a), null);
  return top(posts.filter((t) => t.month === month), (t) => t.score) || top(own, (t) => stats?.[t.id]?.score || 0);
}
export function pick(cat, own, posts, best) {
  if (cat === ALL) return [...posts, ...own].filter((t) => t !== best);
  return cat === PEOPLE ? posts : [...posts, ...own].filter((t) => t.category === cat);
}

// ── 서버에서 읽기 ── votes는 내 아멘·공유·내 글 표시. 서버가 알려 준 것만 담는다
const st = { own: [], posts: [], stats: null, votes: {}, known: false, cat: ALL, at: 0, state: "", uid: "" };
const auth = () => import("./auth.js");
let relogin = () => {};
export const init = (f) => { relogin = f; };
const dec = (d) => ({ id: d.name.split("/").pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, v.stringValue ?? v.booleanValue ?? Number(v.integerValue ?? v.doubleValue)])) });
const posts = () => st.posts.filter((t) => !S.blocks.includes(t.authorKey));
const numbers = (t) => (isOwn(t.id) ? st.stats && (st.stats[t.id] || { amenCount: 0, shareCount: 0 }) : t);

async function loadVotes(ids) {
  const a = await auth(), uid = await a.uid(), ask = ids.filter((id) => !st.votes[id]);
  if (!ask.length) return;
  const path = (id) => `${a.DOCS}/${isOwn(id) ? "testimonyStats" : "testimonies"}/${id}/votes/${uid}`;
  const r = await a.store("POST", ":batchGet", { documents: ask.map(path) });
  for (const x of r) { const n = (x.found?.name || x.missing).split("/"); st.votes[n.at(-3)] = x.found ? dec(x.found) : {}; }
}
let loading;
const load = () => loading ||= (async () => {
  const a = await auth(), uid = await a.uid();
  if (uid !== st.uid) Object.assign(st, { uid, votes: {}, known: false, at: 0 }); // 다른 계정으로 바꿔 로그인했다
  if (st.state === "ok" && Date.now() - st.at < 6e4) return;
  const [p, s] = await Promise.allSettled([
    a.store("POST", ":runQuery", { structuredQuery: { from: [{ collectionId: "testimonies" }], where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "approved" } } }, orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit: 50 } }),
    a.store("GET", "/testimonyStats?pageSize=100"),
  ]);
  if (p.status === "fulfilled") st.posts = p.value.filter((x) => x.document).map((x) => dec(x.document)).filter((t) => t.title && t.body);
  if (s.status === "fulfilled") st.stats = Object.fromEntries((s.value.documents || []).map(dec).map((x) => [x.id, x]));
  if (p.status === "rejected") throw p.reason;
  await loadVotes([...st.posts, ...st.own].map((t) => t.id)).then(() => { st.known = true; }, () => {});
  st.at = Date.now(); st.state = "ok";
})().catch((e) => { st.state = "fail"; console.warn("간증을 불러오지 못함:", e.message); }).finally(() => { loading = null; paint(); });

// ── 화면 ──
const when = (ms) => new Date(ms).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
const best = () => bestOf(st.own, posts(), st.stats, monthNow());
const tags = (t, top) => `<p class="tgs">${top ? '<b class="tg-m">이달의 간증</b>' : ""}<b>${isOwn(t.id) ? esc(t.badge) : PEOPLE}</b>${st.votes[t.id]?.mine ? '<b class="tg-me">내가 나눈 간증</b>' : ""}<span>${esc(t.category)}</span></p>`;
function acts(t) {
  const n = numbers(t), on = !!st.votes[t.id]?.amen;
  return `<div class="tacts"><button class="lbtn" data-a="t-amen" data-id="${esc(t.id)}" aria-pressed="${on}">${icon("pray")}<span>아멘</span> <b data-n="amenCount">${n ? n.amenCount : ""}</b></button><button class="lbtn" data-a="t-share" data-id="${esc(t.id)}">${icon("share")}<span>공유</span> <b data-n="shareCount">${n ? n.shareCount : ""}</b></button></div>`;
}
const card = (t, top, pinned) => `<article class="card tcard ${pinned ? "month" : ""}"><a href="#/testimony/${esc(t.id)}">${pinned ? `<small class="eyebrow">${icon("hope")}이달의 간증</small>` : ""}${tags(t, top && !pinned)}<h2>${esc(t.title)}</h2><p class="tex">${esc(t.body.slice(0, 180))}</p>${isOwn(t.id) ? "" : `<small class="tby">${esc(t.nickname)} · ${when(t.createdAt)}</small>`}</a>${acts(t)}</article>`;
function listHTML() {
  const top = best(), l = pick(st.cat, st.own, posts(), top);
  return `${top ? card(top, true, true) : ""}
  <div class="chips scroll" role="group" aria-label="간증 종류">${CHIPS.map((c) => `<button class="chip" data-a="t-cat" data-c="${c}" aria-pressed="${c === st.cat}">${c}</button>`).join("")}</div>
  ${st.state === "fail" ? '<p class="fine tnote">성도들이 나눈 간증을 지금은 불러오지 못했어요. <button class="lk" data-a="t-retry">다시 불러오기</button></p>' : st.state ? "" : '<p class="fine tnote" role="status">성도들이 나눈 간증을 불러오는 중…</p>'}
  ${l.map((t) => card(t, t === top)).join("") || (st.state === "ok" ? '<div class="empty"><p>아직 나눈 간증이 없어요.</p><p>첫 이야기를 들려주세요.</p><button class="btn" data-a="t-write">간증 쓰기</button></div>' : "")}
  ${S.blocks.length ? `<p class="fine tnote">숨긴 작성자 ${S.blocks.length}명 <button class="lk" data-a="t-unblock">모두 다시 보기</button></p>` : ""}`;
}
export async function listView() {
  st.own = await getJSON("data/testimonies.json");
  load();
  return head("간증", `<button class="btn twrite" data-a="t-write">${icon("pen")}간증 쓰기</button>`) + `<p class="sub tsub">삶 속에서 만난 은혜를 함께 나눠요</p><div id="tml">${listHTML()}</div>`;
}
let detail = null;
function detailHTML(t) {
  if (t === undefined) return '<div class="empty"><p>간증을 불러오지 못했어요.</p><p>인터넷 연결을 확인하고 다시 눌러 주세요.</p><button class="btn" data-a="retry">다시 시도</button></div>';
  if (!t || S.blocks.includes(t.authorKey)) return `<div class="empty"><p>${t ? "숨긴 작성자의 간증이에요" : "찾을 수 없는 간증이에요"}</p><a class="btn" href="#/testimonies">간증 목록 보기</a></div>`;
  const own = isOwn(t.id), mine = st.votes[t.id]?.mine;
  return `<article class="card tfull">${tags(t, best()?.id === t.id)}<h2>${esc(t.title)}</h2>${own ? "" : `<small class="tby">${esc(t.nickname)} · ${when(t.createdAt)}</small>`}
  <div class="tbody">${t.body.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>${own ? `<p class="fine">출처 · ${esc(t.source)}<br>알려진 사실을 바탕으로 새로 쓴 요약이에요.</p>` : ""}${acts(t)}</article>
  ${own ? "" : mine ? '<p class="fine tnote"><a href="account-delete.html">내가 나눈 글을 내리는 방법</a></p>' : st.known || st.votes[t.id] ? `<div class="two"><button class="btn ghost" data-a="t-report" data-id="${esc(t.id)}">신고하기</button><button class="btn ghost" data-a="t-block" data-id="${esc(t.id)}">이 작성자 숨기기</button></div>` : ""}
  <a class="btn soft wide" href="#/testimonies">다른 간증 보기</a>`;
}
export async function detailView(id = "") {
  st.own = await getJSON("data/testimonies.json");
  detail = st.own.find((t) => t.id === id) || st.posts.find((t) => t.id === id) || null;
  if (!detail && /^[A-Za-z0-9]{20}$/.test(id)) {
    try { detail = dec(await (await auth()).store("GET", `/testimonies/${id}`)); } catch (e) { detail = e.status === 404 || e.status === 403 ? null : undefined; } // 없거나 숨겨진 글은 규칙이 막아 403으로 온다
  }
  if (detail) { const d = detail; loadVotes([d.id]).then(() => { if (detail === d) paint(); }, () => {}); load(); }
  return head("간증", "", backBtn("#/testimonies")) + `<div id="tmd">${detailHTML(detail)}</div>`;
}
function paint() { if ($("#tml")) $("#tml").innerHTML = listHTML(); else if ($("#tmd") && detail) { detail = st.posts.find((t) => t.id === detail.id) || detail; $("#tmd").innerHTML = detailHTML(detail); } }
// 누른 단추의 자리와 초점을 지키려고 숫자와 눌림만 바꾼다
function sync(id, r) {
  const t = st.posts.find((x) => x.id === id) || (detail?.id === id && detail);
  const n = { amenCount: r.amenCount, shareCount: r.shareCount, score: r.score };
  if (isOwn(id)) (st.stats ||= {})[id] = { id, ...n }; else if (t) Object.assign(t, n);
  $$(`.tacts [data-id="${id}"]`).forEach((b) => { const k = $("[data-n]", b); k.textContent = n[k.dataset.n]; if (b.dataset.a === "t-amen") b.setAttribute("aria-pressed", !!st.votes[id]?.amen); });
}
const find = (id) => [...st.own, ...st.posts].find((t) => t.id === id) || (detail?.id === id ? detail : null);
function failed(e, msg) {
  if (e.status === 401) { toast("다시 로그인해 주세요"); return relogin(); }
  toast(e.status === 404 ? "지금은 볼 수 없는 간증이에요" : msg);
}

// ── 간증 쓰기 ── 적던 글은 이 창을 닫을 때까지 남겨 둔다
const DRAFT = "bh-draft", kept = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch { return {}; } };
const nick = () => { const n = [M.account?.name, S.name].map((x) => [...(x || "").trim()].slice(0, 12).join("")).find((x) => x.length > 1); return n || "성도"; };
function writeSheet() {
  const d = { nickname: nick(), title: "", category: "", body: "", ...kept() };
  const el = openSheet(`<h2>간증 쓰기</h2><p class="lead">하나님이 하신 일을 편하게 들려주세요.</p><form id="tw" novalidate>
  <label class="lab" for="tw-n">닉네임</label><div class="field"><input id="tw-n" name="nickname" maxlength="12" autocomplete="off" value="${esc(d.nickname)}"></div>
  <label class="lab" for="tw-t">제목</label><div class="field"><input id="tw-t" name="title" maxlength="60" autocomplete="off" placeholder="4자 이상 적어 주세요" value="${esc(d.title)}"></div>
  <p class="lab" id="tw-c">어떤 이야기인가요?</p><div class="chips" role="group" aria-labelledby="tw-c">${CATS.map((c) => `<button type="button" class="chip" data-c="${c}" aria-pressed="${c === d.category}">${c}</button>`).join("")}</div>
  <label class="lab" for="tw-b">이야기</label><textarea id="tw-b" name="body" rows="8" maxlength="1500" placeholder="30자 이상 적어 주세요">${esc(d.body)}</textarea><p class="fine cnt" id="tw-l"></p>
  <p class="fine">올린 글과 닉네임은 누구나 볼 수 있어요. 실명이 부담되시면 닉네임을 바꿔 주세요. 연락처나 다른 분의 이름은 적지 마세요. 올리기 전에 자동으로 내용을 살펴봐요.</p>
  <div id="tw-m" role="alert"></div><button class="btn wide">간증 나누기</button></form><a class="sos" href="tel:109">마음이 많이 힘드시면 109 자살예방상담전화 (24시간)</a>`, { label: "간증 쓰기" });
  const f = $("#tw", el), msg = (a, b = "") => { $("#tw-m", f).innerHTML = a ? `<p class="tmsg"><b>${esc(a)}</b>${b ? `<br>${esc(b)}` : ""}</p>` : ""; $(".tmsg", f)?.scrollIntoView({ block: "nearest" }); };
  const keep = () => { for (const k of ["nickname", "title", "body"]) d[k] = f.elements[k].value; try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* 이 창에서만 */ } $("#tw-l", f).textContent = `${[...d.body].length.toLocaleString()} / 1,500자`; };
  keep();
  f.addEventListener("input", keep);
  f.addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; d.category = b.dataset.c; $$("[data-c]", f).forEach((x) => x.setAttribute("aria-pressed", x === b)); keep(); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); keep();
    const n = (s) => [...s.trim()].length, bad = n(d.nickname) < 2 ? "닉네임을 2자 이상 적어 주세요." : n(d.title) < 4 ? "제목을 4자 이상 적어 주세요." : !d.category ? "어떤 이야기인지 골라 주세요." : n(d.body) < 30 ? "이야기를 30자 이상 적어 주세요." : "";
    if (bad) return msg(bad);
    const b = $(".btn.wide", f);
    b.disabled = true; b.textContent = "올리는 중…"; msg("");
    try {
      const r = await (await auth()).call("submitTestimony", { title: d.title, category: d.category, body: d.body, nickname: d.nickname });
      sessionStorage.removeItem(DRAFT);
      st.posts = [r.testimony, ...st.posts]; st.votes[r.id] = { mine: true }; st.cat = ALL;
      if (f.isConnected) dismiss();
      toast("간증을 나눠 주셔서 감사해요");
      if ($("#tml")) { paint(); $("#main").scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); } else location.hash = "#/testimonies";
    } catch (x) {
      if (x.status === 401) { msg("다시 로그인해 주세요.", "적으신 글은 남겨 두었어요."); return relogin(); }
      if (x.status === 400 || x.status === 422) msg("따뜻하고 안전한 나눔을 위해 표현을 조금 다듬어 주세요.", x.reason);
      else if (x.status === 429) msg(x.reason || "잠시 후 다시 나눠 주세요.");
      else msg("지금은 나눔을 받을 수 없어요. 잠시 후 다시 시도해 주세요.");
    } finally { b.disabled = false; b.textContent = "간증 나누기"; }
  });
}

// ── 누르기 ──
const WHY = [["ad", "광고·스팸"], ["abuse", "욕설·비하"], ["privacy", "개인정보 노출"], ["cult", "이단·부적절한 포교"], ["other", "기타"]];
const blockDoc = async (method, key, body) => { const a = await auth(); return a.store(method, `/users/${await a.uid()}/blocks/${key}`, body); };
export const actions = {
  "t-write": writeSheet,
  "t-cat": (d) => { st.cat = d.c; paint(); const c = $('#tml .chip[aria-pressed="true"]'); c.scrollIntoView({ block: "nearest", inline: "center" }); c.focus({ preventScroll: true }); },
  "t-retry": () => { st.state = ""; paint(); load(); },
  "t-amen": async (d, el) => {
    if (el.getAttribute("aria-busy") === "true") return;
    el.setAttribute("aria-busy", "true");
    try {
      await loadVotes([d.id]); // 이미 아멘했는지 모르는 채로 누르면 거꾸로 취소될 수 있다
      const was = !!st.votes[d.id].amen;
      if (String(was) !== el.getAttribute("aria-pressed")) return paint();
      const r = await (await auth()).call("toggleAmenTestimony", { id: d.id });
      st.votes[d.id].amen = r.amened; sync(d.id, r);
    } catch (e) { failed(e, "아멘을 전하지 못했어요. 잠시 후 다시 눌러 주세요"); } finally { el.removeAttribute("aria-busy"); }
  },
  "t-share": async (d) => {
    const t = find(d.id), url = `${appUrl()}?testimony=${d.id}`, copy = () => copyText(url, "링크를 복사했어요");
    if (!navigator.share) { if (!await copy()) return; }
    else try { await navigator.share({ title: t.title, text: `${t.title}\n‘성경곁에’에서 함께 읽어요.`, url }); } catch (e) { if (e.name === "AbortError" || !await copy()) return; } // 공유를 그만둔 것은 세지 않는다
    try { sync(d.id, await (await auth()).call("recordShareTestimony", { id: d.id })); } catch { /* 공유는 되었다. 숫자만 다음에 맞춘다 */ }
  },
  "t-report": (d) => openSheet(`<h2>어떤 점이 불편하셨나요?</h2><div class="list">${WHY.map(([k, t]) => `<button class="row" data-a="t-report-yes" data-id="${esc(d.id)}" data-k="${k}"><span class="grow"><strong>${t}</strong></span>${icon("right")}</button>`).join("")}</div><button class="btn soft wide" data-a="close">그만두기</button>`, { label: "신고하기" }),
  "t-report-yes": async (d) => {
    try { await (await auth()).call("reportTestimony", { id: d.id, reason: d.k }); toast("신고해 주셔서 감사해요. 확인 후 조치할게요."); } catch (e) { failed(e, "신고를 전하지 못했어요. 잠시 후 다시 눌러 주세요"); }
    dismiss();
  },
  "t-block": (d) => openSheet(`<h2>이 작성자를 숨길까요?</h2><p>이 기기에서 이 작성자의 간증이 모두 보이지 않아요. 간증 목록 맨 아래에서 다시 볼 수 있어요.</p><div class="two"><button class="btn" data-a="close">그만두기</button><button class="btn ghost" data-a="t-block-yes" data-id="${esc(d.id)}">숨기기</button></div>`, { label: "작성자 숨기기" }),
  "t-block-yes": (d) => {
    const k = find(d.id)?.authorKey;
    if (k && !S.blocks.includes(k)) { S.blocks.push(k); save(); blockDoc("PATCH", k, { fields: { at: { integerValue: String(Date.now()) } } }).catch(() => {}); }
    toast("이 작성자의 간증을 숨겼어요");
    dismiss(); paint();
  },
  "t-unblock": () => { const l = S.blocks; S.blocks = []; save(); paint(); toast("숨긴 작성자를 모두 다시 보여 드려요"); l.forEach((k) => blockDoc("DELETE", k).catch(() => {})); },
};

// ── 공유 링크 ── 로그인하고 돌아올 때까지 한 시간만 기억한다
const OPEN = "bh-open";
export const openLater = (id) => { try { localStorage.setItem(OPEN, JSON.stringify({ id: String(id).replace(/[^A-Za-z0-9-]/g, "").slice(0, 40) || "none", at: Date.now() })); } catch { /* 오늘 화면으로 연다 */ } };
export function takeOpen() {
  try { const o = JSON.parse(localStorage.getItem(OPEN)); localStorage.removeItem(OPEN); return o && Date.now() - o.at < 36e5 ? `#/testimony/${o.id}` : ""; } catch { return ""; }
}
