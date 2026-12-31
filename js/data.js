// 데이터 로딩, 성구 해석, 초성 검색, 말씀↔찬송 연결
const cache = new Map();
export function getJSON(path) {
  if (!cache.has(path)) cache.set(path, fetch(path).then((r) => {
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return r.json();
  }).catch((e) => { cache.delete(path); throw e; }));
  return cache.get(path);
}
export const D = { books: [], hymns: [], topics: [], curated: { daily: [], text: {} }, glossary: {} };
export async function loadCore() {
  const names = ["books", "hymns", "topics", "curated", "glossary"];
  (await Promise.all(names.map((n) => getJSON(`data/${n}.json`)))).forEach((v, i) => { D[names[i]] = v; });
}
export async function chapter(b, c) {
  try { return await getJSON(`data/bible/${b}/${c}.json`); } catch (e) {
    // 전체 저장을 해 둔 오프라인 상태라면 권별 묶음에서 꺼낸다.
    const book = await getJSON(`data/search/${b}.json`).catch(() => { throw e; });
    return { b, c, v: book[c - 1] };
  }
}
export const xref = (b, c) => getJSON(`data/xref/${b}/${c}.json`).catch(() => ({}));

// ── 초성 ──
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
// 두벌식 자판은 'ㄱㅅ'을 연달아 치면 'ㄳ'으로 합쳐 넣는다.
const PAIR = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };
export const splitJamo = (s) => s.replace(/[ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ]/g, (c) => PAIR[c]);
export const cho = (s) => [...s].map((c) => {
  const i = c.charCodeAt(0) - 0xac00;
  return i >= 0 && i < 11172 ? CHO[Math.floor(i / 588)] : c;
}).join("");
export const isCho = (s) => /^[ㄱ-ㅎ\s]+$/.test(s);
export function textMatch(hay, q, whole = false) {
  const nq = splitJamo(q).replace(/\s/g, "");
  if (!nq) return false;
  if (!isCho(nq)) return hay.replace(/\s/g, "").includes(nq);
  // 초성은 낱말 첫소리에서 시작해야 한다. whole이면 낱말 끝에서 끝나야 한다(긴 가사에서 우연히 걸리는 것을 막음).
  const words = cho(hay).split(/\s+/).filter(Boolean);
  return words.some((_, i) => {
    if (!whole) return words.slice(i).join("").startsWith(nq);
    let t = "";
    return words.slice(i).some((w) => (t += w) === nq);
  });
}

// ── 성구 해석: "롬 8:28", "요3:16", "시편 23편", "ㅊㅅㄱ 1" ──
export function parseRef(input, books = D.books) {
  const s = splitJamo(input.trim().replace(/\s+/g, " "));
  const m = s.match(/^([가-힣ㄱ-ㅎ ]+?)\s*(?:(\d+)\s*(?:[:장편.,\s]\s*(\d+))?\s*(?:[-~]\s*(\d+))?\s*[장편절]?)?$/);
  if (!m) return [];
  const name = m[1].replace(/ /g, ""), c = m[2] ? +m[2] : 1, v = m[3] ? +m[3] : 0;
  const all = books.map((x, i) => ({ ...x, b: i + 1 }));
  let hit;
  if (isCho(name)) hit = all.filter((x) => cho(x.n).startsWith(name) || cho(x.a) === name);
  else {
    hit = all.filter((x) => x.a === name || x.n === name);
    if (!hit.length) hit = all.filter((x) => x.n.startsWith(name) || (name.length > 1 && x.n.includes(name)));
  }
  return hit.filter((x) => c >= 1 && c <= x.v.length && v <= x.v[c - 1])
    .map((x) => ({ b: x.b, c, v, to: m[4] && v && +m[4] > v ? Math.min(+m[4], x.v[c - 1]) : 0 }));
}
export function readRef(r) { // 데이터에 적힌 "빌4:6-7" 꼴
  const m = r.match(/^([가-힣]+)(\d+)(?::(\d+)(?:-(\d+))?)?$/);
  return { b: D.books.findIndex((x) => x.a === m[1]) + 1, c: +m[2], v: +m[3] || 0, to: +m[4] || 0 };
}
const unit = (b) => (b === 19 ? "편" : "장");
export const chName = (b, c) => `${D.books[b - 1].n} ${c}${unit(b)}`;
export function refName(r) {
  const { b, c, v, to } = typeof r === "string" ? readRef(r) : r;
  return v ? `${D.books[b - 1].n} ${c}:${v}${to ? `-${to}` : ""}` : chName(b, c);
}
export const refHash = (r) => { const { b, c, v } = typeof r === "string" ? readRef(r) : r; return `#/bible/${b}/${c}${v ? `/${v}` : ""}`; };
export async function refText(r) {
  if (typeof r === "string" && D.curated.text[r]) return D.curated.text[r];
  const { b, c, v, to } = typeof r === "string" ? readRef(r) : r;
  const ch = await chapter(b, c), from = ch.m?.[v] || v; // 앞 절에 합쳐진 절이면 본문이 있는 절부터
  return ch.v.slice(from - 1, to || v).filter(Boolean).join(" ");
}

// ── 찬송 검색 ──
export function findHymns(q, hymns = D.hymns) {
  q = q.trim();
  if (!q) return hymns;
  const n = q.match(/^(\d+)\s*장?$/);
  if (n) return hymns.filter((h) => h.n === +n[1]);
  const title = hymns.filter((h) => textMatch(h.t, q) || textMatch(h.m, q));
  // 세 글자 이하 초성은 가사 어디에나 우연히 있으므로 제목에서만 찾는다.
  const body = isCho(splitJamo(q)) && splitJamo(q).replace(/\s/g, "").length < 4 ? [] : hymns.filter((h) => !title.includes(h) && [...h.v, h.c || []].some((v) => textMatch(v.join(" "), q, true)));
  return [...title, ...body];
}

// ── 말씀 → 찬송 연결 ──
// 1) 찬송에 직접 달린 성구  2) 상황 큐레이션에 함께 묶인 성구  3) 본문 낱말로 읽어 낸 주제
const THEMES = [
  ["십자가", /십자가|못 ?박|어린 ?양/g, 3], ["부활", /부활|다시 살|무덤/g, 3], ["성탄", /구유|강보|베들레헴/g, 4],
  ["성령", /성령|성신/g, 2], ["감사", /감사/g, 2.5], ["찬양", /찬송|찬양|송축|노래/g, 2], ["회개", /회개|자복|죄악/g, 2],
  ["기도", /기도|간구|부르짖/g, 2], ["위로", /위로|눈물|애통|슬픔/g, 2.5], ["불안", /염려|두려워|놀라지|광풍/g, 1.6],
  ["인도", /인도하|목자/g, 2.5], ["말씀", /율법|계명|법도|율례/g, 1.5], ["소망", /소망|바라는|바랄/g, 2.5],
  ["천국", /천국|생명수|새 예루살렘|하나님의 나라/g, 2.5], ["구원", /구원|영생|구속/g, 1.5], ["용기", /담대|강하게|싸움|대적/g, 1.8],
  ["교회", /교회|성전|지체/g, 1.5], ["사랑", /사랑/g, 1.5], ["믿음", /믿음|믿는/g, 1.5], ["헌신", /제물|드리라|섬기/g, 1.2],
  ["전도", /전파|복음/g, 2], ["보호", /방패|피난처|산성|날개/g, 3], ["평안", /평안|평강|화평/g, 2], ["기쁨", /기뻐|즐거/g, 1.8],
  ["은혜", /은혜/g, 1.8], ["아침", /새벽|아침/g, 1.2], ["저녁", /밤에|저녁/g, 1.2], ["추수", /추수|곡식|이삭/g, 2],
];
export function chapterThemes(verses) {
  const t = verses.join(" ");
  return THEMES.map(([k, re, w]) => [k, Math.log1p((t.match(re) || []).length) * w]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
}
export function hymnsFor(b, c, verses, { hymns = D.hymns, topics = D.topics } = {}) {
  const same = (r) => { const x = readRef(r); return x.b === b && x.c === c; };
  const themes = chapterThemes(verses), score = new Map();
  const add = (h, s, why) => { const o = score.get(h) || { s: 0, why }; o.s += s; score.set(h, o); };
  for (const h of hymns) {
    const direct = h.r.find(same);
    if (direct) add(h, 100, `${refName(direct)}과 짝지은 찬송`);
  }
  for (const t of topics) if (t.d.some(same)) t.h.forEach((id, i) => add(hymns.find((h) => h.id === id), 12 - i, `‘${t.label}’에 함께 묶은 찬송`));
  for (const h of hymns) {
    const hit = themes.filter(([k]) => h.th.includes(k));
    if (hit.length) add(h, hit.reduce((a, x) => a + x[1], 0), `이 장의 주제: ${hit.map((x) => x[0]).join("·")}`);
  }
  if (!score.size) add(hymns[(b * 7 + c) % hymns.length], 0, "오늘 함께 부를 찬송");
  return [...score].sort((x, y) => y[1].s - x[1].s || x[0].id - y[0].id).slice(0, 3).map(([h, o]) => ({ h, why: o.why }));
}

// ── 본문 검색 ──
export async function searchBible(q, onBatch, alive) {
  const queue = D.books.map((_, i) => i + 1);
  let failed = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length && alive()) {
      const b = queue.shift();
      try {
        const found = [];
        (await getJSON(`data/search/${b}.json`)).forEach((vs, c) => vs.forEach((t, v) => { if (t.includes(q)) found.push({ b, c: c + 1, v: v + 1, t }); }));
        if (alive()) onBatch(found, b);
      } catch { failed++; }
    }
  }));
  return failed;
}
