// 로그인과 초대를 확인하는 서버. 고치면 다시 배포해야 반영된다(README의 "로그인").
// 비밀값은 Secret Manager 이름으로만 쓴다. 이 파일에 값을 적지 않는다.
import { onRequest } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { OAuth2Client } from "google-auth-library";

initializeApp();
const KAKAO_CLIENT_SECRET = defineSecret("KAKAO_CLIENT_SECRET");
const KAKAO_REST_KEY = defineString("KAKAO_REST_KEY");
const GOOGLE_CLIENT_ID = defineString("GOOGLE_CLIENT_ID");
const APP_ORIGIN = defineString("APP_ORIGIN", { default: "https://craftburgers1.github.io" });
const KAKAO_REDIRECT_URI = defineString("KAKAO_REDIRECT_URI", { default: "https://craftburgers1.github.io/bible-hymnal/auth-kakao.html" });

// 보상 일수. js/plus.js와 같아야 하며 시험(tests/run.mjs)이 확인한다.
const INVITE_DAYS = 3, INVITEE_BONUS_DAYS = 3;
const CODE = /^[A-HJKMNP-Z2-9]{6,8}$/;
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const opts = { region: "asia-northeast3", maxInstances: 5 };
const fail = (status, message) => Object.assign(new Error(message), { status });
const db = () => getFirestore();

const serve = (o, fn) => onRequest({ ...opts, ...o }, async (req, res) => {
  res.set("Access-Control-Allow-Origin", APP_ORIGIN.value()).set("Vary", "Origin");
  if (req.method === "OPTIONS") return void res.set("Access-Control-Allow-Headers", "Content-Type, Authorization").set("Access-Control-Allow-Methods", "POST").status(204).send("");
  if (req.method !== "POST") return void res.status(405).json({ error: "method" });
  try { res.json(await fn(req)); } catch (e) {
    if (!e.status) console.error(e.message); // 토큰이나 개인정보는 기록하지 않는다
    res.status(e.status || 500).json({ error: e.status ? e.message : "server" });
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
