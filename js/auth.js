// 구글·카카오 로그인. 로그인 창을 열거나 로그인에서 돌아올 때만 불러온다. 외부 SDK 없이 Firebase의 공개 REST 주소만 쓴다.
// 흐름: 로그인 화면으로 이동 → 돌아온 증표를 서버(functions의 snsAuth)가 확인 → 커스텀 토큰 → Firebase 로그인.
import { FIREBASE, GOOGLE_CLIENT_ID, KAKAO_REST_KEY, FUNCTIONS_REGION } from "./firebase-config.js";
import { appUrl, granted } from "./plus.js";
import { CODE } from "./growth.js";

const KEY = "bh-auth", GO = "bh-auth-go", FN = `https://${FUNCTIONS_REGION}-${FIREBASE.projectId}.cloudfunctions.net`;
const ID = "https://identitytoolkit.googleapis.com/v1/accounts";
const kakaoBack = () => `${appUrl()}auth-kakao.html`; // 카카오에 등록한 주소. 받은 값을 앱으로 넘긴다
const rand = () => [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, "0")).join("");
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export function logout() { localStorage.removeItem(KEY); idToken = null; granted.events = []; granted.invites = 0; }

async function post(url, body, token) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error?.message || j.error || `HTTP ${r.status}`), { status: r.status, reason: j.reason });
  return j;
}

export function start(provider) {
  const s = rand(), n = rand(), back = { response_type: "code", redirect_uri: appUrl(), state: s };
  localStorage.setItem(GO, JSON.stringify({ s, n, p: provider, at: Date.now() }));
  if (provider === "kakao") try { sessionStorage.setItem(GO, "1"); } catch { /* 안내 문구에만 쓴다 */ }
  location.assign(provider === "google"
    ? `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ ...back, client_id: GOOGLE_CLIENT_ID, response_type: "id_token", scope: "openid email profile", nonce: n, prompt: "select_account" })}`
    : `https://kauth.kakao.com/oauth/authorize?${new URLSearchParams({ ...back, client_id: KAKAO_REST_KEY, redirect_uri: kakaoBack() })}`);
}
export const startedHere = () => { try { return !!sessionStorage.getItem(GO); } catch { return true; } }; // 로그인을 누른 바로 그 창인지
// 로그인 화면에서 돌아온 주소를 마무리한다. 우리가 시작한 로그인(state)이 아니면 받지 않는다.
export async function finish(search, hash) {
  const go = read(GO), q = new URLSearchParams(search), h = new URLSearchParams(hash.replace(/^#/, ""));
  localStorage.removeItem(GO);
  if (q.get("error") || h.get("error")) throw new Error("cancel");
  if (!go || Date.now() - go.at > 6e5 || (q.get("state") || h.get("state")) !== go.s) throw new Error("state");
  const { token } = await post(`${FN}/snsAuth`, go.p === "google" ? { provider: "google", idToken: h.get("id_token"), nonce: go.n } : { provider: "kakao", code: q.get("code"), redirectUri: kakaoBack() });
  const a = await post(`${ID}:signInWithCustomToken?key=${FIREBASE.apiKey}`, { token, returnSecureToken: true });
  localStorage.setItem(KEY, JSON.stringify({ r: a.refreshToken }));
  idToken = { t: a.idToken, until: Date.now() + (a.expiresIn - 60) * 1000 };
}

const DEAD = /USER_NOT_FOUND|USER_DISABLED|TOKEN_EXPIRED|INVALID_ID_TOKEN|INVALID_REFRESH_TOKEN/; // 만료되었거나 지워진 계정
let idToken = null;
async function token() {
  if (idToken?.until > Date.now()) return idToken.t;
  const r = read(KEY)?.r;
  if (!r) return null;
  const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: r }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (!DEAD.test(j.error?.message)) throw new Error(`HTTP ${res.status}`); // API 키나 서버 문제로는 로그아웃시키지 않는다
    logout(); return null;
  }
  localStorage.setItem(KEY, JSON.stringify({ r: j.refresh_token }));
  idToken = { t: j.id_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  return idToken.t;
}
// 서버가 확인한 계정만 돌려준다. 로그인 전이면 null
export async function profile() {
  const t = await token();
  if (!t) { logout(); return null; }
  let u;
  try { u = (await post(`${ID}:lookup?key=${FIREBASE.apiKey}`, { idToken: t })).users?.[0]; } catch (e) { if (!DEAD.test(e.message)) throw e; }
  if (!u) logout(); // 지워졌거나 만료된 계정
  return u ? { name: u.displayName || "", email: u.email || "", via: u.localId.startsWith("kakao_") ? "카카오" : "Google" } : null;
}
// 초대를 확인받고, 서버에 쌓인 보너스를 받아 온다. 돌려주는 값은 서버가 정한 내 초대 코드
export async function sync({ code, ref }) {
  const t = await token();
  if (!t) return null;
  const r = await post(`${FN}/claimInvite`, { code, ref }, t);
  granted.events = (Array.isArray(r.events) ? r.events : []).filter((e) => Number.isFinite(e.at) && Number.isFinite(e.days));
  granted.invites = Number.isInteger(r.invites) ? r.invites : 0;
  return CODE.test(r.code) ? r.code : code;
}
// ── 간증 나눔 ── 서버 함수 부르기와 Firestore 읽기(REST)
const needToken = async () => { const t = await token(); if (!t) throw Object.assign(new Error("login"), { status: 401 }); return t; };
export const call = async (fn, body) => post(`${FN}/${fn}`, body, await needToken());
export const uid = async () => JSON.parse(atob((await needToken()).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub; // 내 문서의 경로에만 쓴다. 믿을지는 서버가 정한다
export const DOCS = `projects/${FIREBASE.projectId}/databases/(default)/documents`;
export async function store(method, path, body) {
  const r = await fetch(`https://firestore.googleapis.com/v1/${DOCS}${path}`, { method, headers: { Authorization: `Bearer ${await needToken()}`, ...(body && { "Content-Type": "application/json" }) }, body: body && JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return r.json();
}
export async function deleteAccount() { await post(`${FN}/deleteAccount`, {}, await token()); logout(); }
