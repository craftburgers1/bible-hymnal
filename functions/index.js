// 로그인과 초대를 확인하는 서버. 고치면 다시 배포해야 반영된다(README의 "로그인").
// 비밀값은 Secret Manager 이름으로만 쓴다. 이 파일에 값을 적지 않는다.
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { OAuth2Client, GoogleAuth } from "google-auth-library";
import { randomBytes } from "node:crypto";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { setVapidDetails, sendNotification } from "web-push";
import { subId, readSub, kst, isDue, payloadOf } from "./push.js";
import * as TM from "./testimony.js";

initializeApp();
const KAKAO_CLIENT_SECRET = defineSecret("KAKAO_CLIENT_SECRET");
const KAKAO_REST_KEY = defineString("KAKAO_REST_KEY");
const GOOGLE_CLIENT_ID = defineString("GOOGLE_CLIENT_ID");
const APP_ORIGIN = defineString("APP_ORIGIN", { default: "https://biblebyme.com" });
const KAKAO_REDIRECT_URI = defineString("KAKAO_REDIRECT_URI", { default: "https://biblebyme.com/auth-kakao.html" });

// 보상 일수. js/plus.js와 같아야 하며 시험(tests/run.mjs)이 확인한다.
const INVITE_DAYS = 3, INVITEE_BONUS_DAYS = 3;
const CODE = /^[A-HJKMNP-Z2-9]{6,8}$/;
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const opts = { region: "asia-northeast3", maxInstances: 5 };
const fail = (status, message) => Object.assign(new Error(message), { status });
const db = () => getFirestore();

// 앱을 여는 주소들. 마지막은 옛 주소를 쓰는 분들이 옮겨 올 때까지만 둔다
const ORIGINS = ["https://biblebyme.com", "https://www.biblebyme.com", "https://craftburgers1.github.io"];
const serve = (o, fn) => onRequest({ ...opts, ...o }, async (req, res) => {
  const from = req.headers.origin;
  res.set("Access-Control-Allow-Origin", ORIGINS.includes(from) ? from : APP_ORIGIN.value()).set("Vary", "Origin");
  if (req.method === "OPTIONS") return void res.set("Access-Control-Allow-Headers", "Content-Type, Authorization").set("Access-Control-Allow-Methods", "POST").status(204).send("");
  if (req.method !== "POST") return void res.status(405).json({ error: "method" });
  try { res.json(await fn(req)); } catch (e) {
    if (!e.status) console.error(e.message); // 토큰이나 개인정보는 기록하지 않는다
    res.status(e.status || 500).json({ error: e.status ? e.message : "server", ...(e.reason && { reason: e.reason }) });
  }
});
const userOf = async (req) => {
  const t = /^Bearer (.+)$/.exec(req.headers.authorization || "")?.[1];
  if (!t) throw fail(401, "login");
  try { return (await getAuth().verifyIdToken(t, true)).uid; } catch { throw fail(401, "login"); }
};

async function google({ idToken, nonce }) {
  if (typeof idToken !== "string" || typeof nonce !== "string" || !nonce) throw fail(400, "token");
  let t;
  try { t = (await new OAuth2Client().verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID.value() })).getPayload(); } catch { throw fail(401, "token"); }
  if (t.nonce !== nonce) throw fail(401, "token");
  return { uid: `google_${t.sub}`, name: t.name || "", email: t.email_verified ? t.email : "" };
}
async function kakao({ code, redirectUri }) {
  if (typeof code !== "string" || redirectUri !== KAKAO_REDIRECT_URI.value()) throw fail(400, "token");
  const r = await fetch("https://kauth.kakao.com/oauth/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", client_id: KAKAO_REST_KEY.value(), client_secret: KAKAO_CLIENT_SECRET.value(), redirect_uri: redirectUri, code }) });
  if (!r.ok) throw fail(401, "token");
  const { access_token } = await r.json();
  const m = await fetch("https://kapi.kakao.com/v2/user/me", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!m.ok) throw fail(401, "token");
  const u = await m.json(), a = u.kakao_account || {};
  if (!u.id) throw fail(401, "token");
  return { uid: `kakao_${u.id}`, name: a.profile?.nickname || "", email: a.is_email_valid && a.is_email_verified ? a.email : "" };
}

// 증표 확인 → 계정 만들기/찾기 → 커스텀 토큰
export const snsAuth = serve({ secrets: [KAKAO_CLIENT_SECRET] }, async ({ body }) => {
  const u = body?.provider === "google" ? await google(body) : body?.provider === "kakao" ? await kakao(body) : null;
  if (!u) throw fail(400, "provider");
  const auth = getAuth(), set = { displayName: u.name || null };
  // 같은 이메일로 두 로그인을 쓰면 Firebase가 이메일 중복을 막으므로, 그때는 이메일 없이 만든다
  const put = async (d) => { try { await auth.updateUser(u.uid, d); } catch (e) { if (e.code !== "auth/user-not-found") throw e; await auth.createUser({ uid: u.uid, ...d }); } };
  try { await put(u.email ? { ...set, email: u.email } : set); } catch (e) { if (e.code !== "auth/email-already-exists") throw e; await put(set); }
  return { token: await auth.createCustomToken(u.uid) };
});

// 내 초대 코드를 등록하고, 초대받아 처음 로그인했다면 두 사람에게 한 번만 보너스를 준다.
export const claimInvite = serve({}, async (req) => {
  const uid = await userOf(req), { code, ref } = req.body || {}, me = db().doc(`users/${uid}`);
  await db().runTransaction(async (tx) => {
    const mine = (await tx.get(me)).data(), now = Date.now();
    let own = mine?.code;
    if (!own) { // 이미 누가 쓰는 코드면 새로 만든다
      own = CODE.test(code) ? code : "";
      for (let i = 0; i < 5 && (!own || (await tx.get(db().doc(`invites/${own}`))).exists); i++) own = Array.from({ length: 7 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join("");
    }
    // 초대는 처음 로그인할 때만 인정한다. 나중에 코드를 넣어 보너스를 받는 일을 막는다
    const from = !mine && CODE.test(ref) && ref !== own ? (await tx.get(db().doc(`invites/${ref}`))).data()?.uid : null;
    if (mine) return;
    tx.create(db().doc(`invites/${own}`), { uid });
    tx.create(me, { code: own, createdAt: now });
    if (!from || from === uid) return;
    tx.create(me.collection("events").doc("invited"), { at: now, days: INVITEE_BONUS_DAYS, kind: "invited" });
    tx.create(db().doc(`users/${from}/events/${uid}`), { at: now, days: INVITE_DAYS, kind: "invite", who: uid });
  });
  const [u, ev] = await Promise.all([me.get(), me.collection("events").get()]), list = ev.docs.map((d) => d.data());
  return { code: u.data().code, events: list.map(({ at, days }) => ({ at, days })), invites: list.filter((e) => e.kind === "invite").length };
});

// 계정 삭제: 내 기록, 내 코드, 나를 초대한 사람 쪽에 남은 내 식별값, 로그인 계정
export const deleteAccount = serve({}, async (req) => {
  const uid = await userOf(req), me = db().doc(`users/${uid}`), code = (await me.get()).data()?.code;
  const invited = await db().collectionGroup("events").where("who", "==", uid).get();
  for (const d of invited.docs) { await d.ref.parent.doc().set({ ...d.data(), who: null }); await d.ref.delete(); }
  await db().recursiveDelete(me);
  if (code) await db().doc(`invites/${code}`).delete();
  await getAuth().deleteUser(uid);
  return { ok: true };
});

// ── 말씀 알림 ── 구독 주소·키·토큰은 어디에도 기록하지 않는다
const VAPID_PRIVATE_KEY = defineSecret("VAPID_PRIVATE_KEY");
const VAPID_PUBLIC_KEY = "BIk3EcSdUCD1L8aoW3UFdAyXxkIaZf-0IuA37Qe8UuoBuyIynYXvdidgy_d3lHx7n4aMB7W7LUD7FhQ1GdOavOs"; // js/push.js와 같아야 한다
const VAPID_SUBJECT = "https://biblebyme.com/";
const subs = () => db().collection("pushSubs");

export const savePushToken = serve({}, async (req) => {
  const sub = readSub(req.body);
  if (!sub) throw fail(400, "subscription");
  const uid = await userOf(req).catch(() => null), ref = subs().doc(subId(sub.endpoint)), now = Date.now();
  await ref.set({ ...sub, tz: "Asia/Seoul", uid, updatedAt: now, ...(!(await ref.get()).exists && { createdAt: now }) }, { merge: true });
  return { ok: true };
});
export const removePushToken = serve({}, async ({ body }) => {
  if (typeof body?.endpoint !== "string" || !body.endpoint || body.endpoint.length > 2048) throw fail(400, "endpoint");
  await subs().doc(subId(body.endpoint)).delete();
  return { ok: true };
});

// 30분마다 깨어나, 지금이 고른 시각인 기기에만 하루 한 번씩 보낸다.
export const sendDailyWordPush = onSchedule({ schedule: "*/30 * * * *", timeZone: "Asia/Seoul", region: opts.region, secrets: [VAPID_PRIVATE_KEY], maxInstances: 3, timeoutSeconds: 120 }, async (event) => {
  const at = kst(event.scheduleTime), n = { sent: 0, gone: 0, failed: 0 };
  setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.value());
  // shortcut: 모든 구독을 한 번에 읽는다. 구독이 수만 건이 되면 시각별 조회로 바꿀 것
  const jobs = (await subs().get()).docs.flatMap((doc) => ["m", "d", "n"].filter((k) => isDue(doc.data(), k, at)).map((k) => ({ doc, k })));
  const send = async ({ doc, k }) => {
    const { endpoint, keys } = doc.data();
    try {
      await sendNotification({ endpoint, keys }, JSON.stringify(payloadOf(k, at, doc.data().name || "")), { TTL: 3600, urgency: "high", timeout: 10000 });
      n.sent++;
      await doc.ref.update({ [`lastSent.${k}`]: at.today }); // 그사이 지운 구독을 되살리지 않도록 set이 아니라 update
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { n.gone++; await doc.ref.delete().catch(() => {}); } else n.failed++;
    }
  };
  for (let i = 0; i < jobs.length; i += 50) await Promise.all(jobs.slice(i, i + 50).map(send));
  console.log(`말씀 알림 ${at.today} ${at.hhmm}`, n);
});

// ── 간증 나눔 ── 검사와 계산은 testimony.js. 글 내용, 키, 회원 번호는 기록하지 않는다
const GEMINI_MODEL = "gemini-2.5-flash";
const refuse = (error, reason) => Object.assign(fail(400, error), { reason });
// 비밀값이 아직 없을 때 secrets에 묶으면 배포가 실패하므로, 실행할 때 찾아본다. 없으면 null이고 규칙 검사만 한다
let gemini = { until: 0, key: null };
async function geminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (gemini.until > Date.now()) return gemini.key;
  let key = null;
  try {
    const { data } = await new GoogleAuth({ scopes: "https://www.googleapis.com/auth/cloud-platform" }).request({ url: "https://secretmanager.googleapis.com/v1/projects/bible-hymnal-app/secrets/GEMINI_API_KEY/versions/latest:access", timeout: 5000 });
    key = Buffer.from(data.payload.data, "base64").toString("utf8").trim() || null;
  } catch { /* 없거나 읽을 권한이 없다 */ }
  gemini = { until: Date.now() + 10 * 60 * 1000, key };
  return key;
}
async function aiCheck(t) { // null이면 AI가 보지 못한 것이다
  const key = await geminiKey();
  if (!key) return null;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(TM.aiRequest(t)), signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return TM.readVerdict(await r.json());
  } catch (e) { console.warn("간증 AI 검수를 못 해 규칙 검사만 적용:", e.name === "Error" ? e.message : e.name); return null; } // 주소에 키가 있으므로 오류 전체를 남기지 않는다
}
let salt;
async function authorSalt() {
  if (salt) return salt;
  const ref = db().doc("testimonyMeta/author");
  salt = await db().runTransaction(async (tx) => {
    const old = (await tx.get(ref)).data()?.salt;
    if (old) return old;
    const made = randomBytes(32).toString("hex");
    tx.create(ref, { salt: made });
    return made;
  });
  return salt;
}

export const submitTestimony = serve({}, async (req) => {
  const uid = await userOf(req), { value, reason } = TM.readTestimony(req.body);
  if (!value) throw refuse("invalid", reason);
  const why = TM.filterText(value.nickname, value.title, value.body);
  if (why) throw refuse("filtered", why);
  const now = Date.now(), rate = db().doc(`testimonyRate/${uid}`);
  await db().runTransaction(async (tx) => { // 규칙을 통과한 시도만 센다. AI를 부르는 횟수도 이것으로 묶인다
    const at = ((await tx.get(rate)).data()?.at || []).filter((x) => now - x < TM.RATE.ms);
    if (at.length >= TM.RATE.max) throw Object.assign(fail(429, "rate"), { reason: "글을 이어서 여러 번 올리셨어요. 10분쯤 뒤에 다시 나눠 주세요." });
    tx.set(rate, { at: [...at, now] });
  });
  const ai = await aiCheck(value);
  if (ai && !ai.allow) throw refuse("filtered", ai.reason);
  const authorKey = TM.authorKeyOf(uid, await authorSalt()), ref = db().collection("testimonies").doc();
  const t = { ...value, authorKey, status: "approved", amenCount: 0, shareCount: 0, score: 0, reportCount: 0, moderation: ai ? "rule+ai" : "rule", month: TM.monthOf(now), createdAt: now };
  // 내 글이라는 표시는 본인만 읽는 투표 문서에 둔다
  await db().batch().create(ref, t).create(ref.collection("votes").doc(uid), { mine: true }).commit();
  return { ok: true, id: ref.id, authorKey, testimony: { id: ref.id, ...t } };
});

// 아멘과 공유가 함께 쓰는 자리. change(내 기록)이 { vote, amen, share, out }을 돌려준다
async function vote(req, change) {
  const uid = await userOf(req), id = req.body?.id, own = TM.isCurated(id);
  if (typeof id !== "string" || (!own && !TM.isPost(id))) throw fail(400, "id");
  const ref = db().doc(`${own ? "testimonyStats" : "testimonies"}/${id}`), mine = ref.collection("votes").doc(uid);
  return db().runTransaction(async (tx) => {
    const [d, v] = await Promise.all([tx.get(ref), tx.get(mine)]), t = d.data() || {};
    if (!own && t.status !== "approved") throw fail(404, "gone");
    const c = change(v.data() || {}), amenCount = Math.max(0, (t.amenCount || 0) + (c.amen || 0)), shareCount = (t.shareCount || 0) + (c.share || 0), score = TM.scoreOf(amenCount, shareCount);
    if (c.vote) { tx.set(mine, c.vote, { merge: true }); tx.set(ref, { amenCount, shareCount, score }, { merge: true }); }
    return { ok: true, ...c.out, amenCount, shareCount, score };
  });
}
export const toggleAmenTestimony = serve({}, (req) => vote(req, (v) => ({ vote: { amen: !v.amen }, amen: v.amen ? -1 : 1, out: { amened: !v.amen } })));
export const recordShareTestimony = serve({}, (req) => vote(req, (v) => v.shared ? { out: { counted: false } } : { vote: { shared: true }, share: 1, out: { counted: true } }));

export const reportTestimony = serve({}, async (req) => {
  const uid = await userOf(req), { id, reason } = req.body || {};
  if (typeof id !== "string" || !TM.isPost(id)) throw fail(400, "id");
  if (!TM.REASONS.includes(reason)) throw fail(400, "reason");
  const ref = db().doc(`testimonies/${id}`), mine = db().doc(`testimonyReports/${id}_${uid}`);
  return db().runTransaction(async (tx) => {
    const [t, r] = await Promise.all([tx.get(ref), tx.get(mine)]);
    if (r.exists) return { ok: true, already: true };
    if (t.data()?.status !== "approved") throw fail(404, "gone");
    const reportCount = (t.data().reportCount || 0) + 1;
    tx.create(mine, { id, uid, reason, at: Date.now() });
    tx.update(ref, { reportCount, ...(reportCount >= TM.HIDE_AT && { status: "hidden" }) });
    return { ok: true };
  });
});
