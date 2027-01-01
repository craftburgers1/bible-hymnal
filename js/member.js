// 체험 기간, 초대, 자람(레벨), 카드 배경, 로그인 창의 화면. 계산은 growth.js, 값은 plus.js에 있다.
// 지급했다거나 로그인했다는 표시는 서버가 확인해 준 것(plus.js의 granted, auth.js의 profile)으로만 그린다.
import { S, save } from "./store.js";
import { pointsOf, levelOf, trialOf, leftText, themeOf, artUrl, newCode, LEVELS, THEMES, HOW } from "./growth.js";
import { PLUS, won, granted } from "./plus.js";
import { $, esc, icon, openSheet } from "./ui.js";

export const level = () => levelOf(pointsOf(S, granted.invites));
export const stageTheme = () => themeOf(S.set.bg, level().i);
export const trial = (now) => trialOf(S, now, granted.events);
export function myCode() { if (!S.code) { S.code = newCode(); save(); } return S.code; }

// ── 체험 게이지 ──
const FREE = "모두 열려 있어요";
const medal = (l, on = true) => `<i class="medal ${on ? "on" : ""}">${icon(l.icon)}</i>`;
const refNote = () => S.ref ? `<p class="refn">${icon("gift")}<span>친구의 초대로 오셨어요. 로그인하면 ${PLUS.INVITEE_BONUS_DAYS}일이 함께 열려요. <small>확인 대기</small></span></p>` : "";
export function gauge() {
  const t = trial();
  return `<section class="card tg" aria-label="말씀 동행"><div class="tgt"><p><small>${t.on ? "말씀 동행" : "지금은"}</small><strong ${t.on ? "data-trial" : ""}>${t.on ? leftText(t.left) : FREE}</strong></p><button class="lbtn" data-a="invite-sheet">${icon("gift")}말씀 나누기 +${PLUS.INVITE_DAYS}일</button></div>
  <span class="prog" role="progressbar" aria-label="남은 말씀 동행" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(t.ratio * 100)}"><i data-trialbar style="width:${(t.ratio * 100).toFixed(1)}%"></i></span>
  <p class="fine">${t.on ? "원문과 기능은 지금 모두 열려 있어요." : "원문과 기능을 지금처럼 그대로 쓰실 수 있어요."}</p>${refNote()}</section>`;
}
export function tickTrial() { // 1초 시계가 부른다
  const el = $("[data-trial]");
  if (!el) return;
  const t = trial(), s = t.on ? leftText(t.left) : FREE;
  if (el.textContent !== s) { el.textContent = s; $("[data-trialbar]").style.width = `${(t.ratio * 100).toFixed(1)}%`; }
}

// ── 초대 ──
export const INVITE_TEXT = "함께 말씀 읽고 기도해요. ‘성경곁에’는 광고 없이 매일 읽어주는 성경·찬송 앱이에요.";
export const loggedIn = () => { try { return !!localStorage.getItem("bh-auth"); } catch { return false; } };
export function inviteSheet() {
  const both = PLUS.TRIAL_DAYS + PLUS.INVITEE_BONUS_DAYS;
  openSheet(`<h2>친구와 함께 걷기</h2><p class="lead">말씀 안에서 함께 걸을 친구를 초대해 보세요.</p>
  <button class="btn wide" data-a="invite">${icon("share")}카톡·문자로 초대하기</button><button class="btn soft wide" data-a="invite-copy">${icon("copy")}링크 복사</button>
  <p class="fine">버튼을 눌러 보내면 초대 링크가 자동으로 들어가요.</p>
  <p class="fine">친구가 링크로 들어와 로그인하면, 두 분 모두 ${PLUS.INVITE_DAYS}일씩 더 열려요.</p>${refNote()}
  <h3>어떻게 늘어나나요?</h3><ul class="pts"><li><span>처음 시작</span><b>${PLUS.TRIAL_DAYS}일</b></li><li><span>초대받은 친구 (${PLUS.TRIAL_DAYS}일 + 보너스 ${PLUS.INVITEE_BONUS_DAYS}일)</span><b>모두 ${both}일</b></li><li><span>초대한 나, 친구 한 명마다</span><b>+${PLUS.INVITE_DAYS}일</b></li>${Object.entries(PLUS.STREAK_BONUS).map(([n, d]) => `<li><span>${n}일 이어 걷기${S.bonus[n] ? " · 받았어요" : " · 한 번만"}</span><b>+${d}일</b></li>`).join("")}</ul>
  ${granted.invites ? `<p class="fine">지금까지 ${granted.invites}명이 함께 시작했어요.</p>` : ""}
  <section class="pbox"><h3>${icon("hope")}말씀 동행이 끝나면요?</h3><p>${PLUS.PAYWALL_ENABLED ? `월 ${won(PLUS.MONTH)} 또는 연 ${won(PLUS.YEAR)}으로 이어 갈 수 있어요.` : "지금은 잠기는 것 없이 모두 열려 있고, 결제도 받지 않아요."} 성경과 찬송가 원문은 언제까지나 무료이고, 광고는 넣지 않아요.</p>${PLUS.PAYWALL_ENABLED ? "" : `<p class="fine">나중에 구독을 시작한다면 월 ${won(PLUS.MONTH)}, 연 ${won(PLUS.YEAR)}을 생각하고 있어요. 그 전에 앱에서 먼저 알려 드릴게요.</p>`}</section>`, { label: "친구 초대" });
}

// ── 자람 ──
export const openedAt = (t) => `${LEVELS[t.lv].name} 레벨에서 열림`;
export const themePicker = () => {
  const l = level().i, cur = stageTheme().id;
  return `<div class="bgs" role="group" aria-label="말씀 카드 배경">${THEMES.map((t) => { const on = t.lv <= l; return `<button data-a="bg" data-id="${t.id}" aria-pressed="${t.id === cur}" ${on ? "" : 'aria-disabled="true"'}><i style="background-image:url(${artUrl(t.pray)}),url(${artUrl(t.bg)})">${on ? "" : icon("lock")}</i><strong>${t.name}</strong><small>${on ? (t.id === cur ? "쓰는 중" : "고르기") : openedAt(t)}</small></button>`; }).join("")}</div>`;
};
export function levelCard() {
  const l = level();
  return `<section class="card lv"><div class="lvt">${medal(l)}<div class="grow"><small class="eyebrow">나의 자람</small><strong>${l.name}</strong><p>${l.next ? `${l.next.name}까지 ${l.left}점` : "깊이 뿌리내린 큰나무예요"}</p></div><small>${l.points.toLocaleString()}점</small></div>
  <span class="prog" role="progressbar" aria-label="다음 레벨까지" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(l.ratio * 100)}"><i style="width:${(l.ratio * 100).toFixed(1)}%"></i></span>
  <ol class="lvs">${LEVELS.map((x, i) => `<li class="${i <= l.i ? "on" : ""}"${i === l.i ? ' aria-current="step"' : ""}>${medal(x, i <= l.i)}<span>${x.name}</span></li>`).join("")}</ol>
  <details><summary>어떻게 자라나요?</summary><ul class="pts">${HOW.map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join("")}</ul><p class="fine">${LEVELS.map((x) => `${x.name} ${x.at}점`).join(" · ")}. 이 기기에 남은 기록으로만 세고, 친구 초대는 서버에서 확인된 뒤에 더해요. ${Object.entries(PLUS.STREAK_BONUS).map(([n, d]) => `${n}일을 이어 걸으면 말씀 동행이 ${d}일`).join(", ")} 더 열려요(한 번씩).</p></details>
  <h3>말씀 카드 배경</h3>${themePicker()}<a class="btn soft wide" href="#/ask/thanks">${icon("card")}말씀 카드로 보기</a></section>`;
}

// ── 로그인 ── 누르기 전에는 아무것도 내려받거나 밖으로 보내지 않는다.
const G = '<svg viewBox="0 0 256 262" aria-hidden="true"><path fill="#4285f4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"/><path fill="#34a853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"/><path fill="#fbbc05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"/><path fill="#eb4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"/></svg>';
const K = '<svg viewBox="2.250 3.375 19.500 17.700" aria-hidden="true"><path d="M12 18.750c-.591 0-1.1697-.0413-1.7317-.1209-.5626.3965-3.813 2.6797-4.1198 2.7225 0 0-.1258.0489-.2328-.0141s-.0876-.2282-.0876-.2282c.0322-.2198.8426-3.0183.992-3.5333-2.7452-1.36-4.5701-3.7686-4.5701-6.5135C2.25 6.8168 6.6152 3.375 12 3.375s9.75 3.4418 9.75 7.6875c0 4.2457-4.3652 7.6875-9.75 7.6875z"/></svg>';
const KEEP = `<h3>지우는 일은 두 가지로 나뉘어요</h3><dl class="gloss"><dt>이 기기의 기록 지우기</dt><dd>읽은 장, 메모, 형광펜, 기도 기록, 말씀 동행과 레벨을 이 기기에서 지워요. 계정은 그대로예요.</dd><dt>계정 삭제</dt><dd>서버의 이름·이메일과 초대 기록을 지워요. 이 기기의 기록은 그대로 남아요.</dd></dl><button class="btn ghost wide" data-a="wipe">이 기기의 기록 지우기</button>`;
const oauth = () => `<div class="oauth"><button class="g" data-a="login" data-p="google">${G}<span>Google로 계속하기</span></button><button class="k" data-a="login" data-p="kakao">${K}<span>카카오로 계속하기</span></button></div>`;
// 서버에 확인한 계정. null 로그인 전, undefined 확인 중, false 확인하지 못함, { name, email, via } 확인된 계정
export let account = loggedIn() ? undefined : null;
export const setAccount = (a) => { account = a; };
export function loginRow(a = account) {
  const [t, s] = a ? [`내 계정 · ${a.via} 로그인 중`, [a.name, a.email].filter(Boolean).join(" · ") || "계정 관리 · 로그아웃 · 삭제"]
    : a === undefined ? ["로그인 확인하는 중…", "잠시만 기다려 주세요"] : a === false ? ["로그인을 확인하지 못했어요", "눌러서 다시 확인하기"] : ["로그인", "약관에 동의하고 시작해 주세요"];
  return `<button class="row" data-a="login-sheet"><span class="grow"><strong>${esc(t)}</strong><small>${esc(s)}</small></span>${icon("user")}</button>`;
}
export const loginHTML = (user) => user ? `<h2>내 계정</h2><div class="code"><span><small>${esc(user.via)} 계정</small><b class="who">${esc(user.name || user.email || "이름 없음")}</b>${user.name && user.email ? `<small>${esc(user.email)}</small>` : ""}</span><button class="lbtn" data-a="logout">로그아웃</button></div>
  <p class="fine">기록은 지금처럼 이 기기에 저장돼요. 서버에는 이름·이메일과 초대 확인에 필요한 것만 있어요.</p>${KEEP}<button class="btn ghost wide" data-a="account-delete">계정 삭제</button>`
  : user === false ? `<h2>내 계정</h2><p class="lead">지금은 로그인을 확인하지 못했어요. 인터넷에 연결되면 다시 확인할게요. 그동안 앱은 그대로 쓰실 수 있어요.</p><button class="btn wide" data-a="login-check">다시 확인하기</button><button class="btn ghost wide" data-a="logout">로그아웃</button>${KEEP}`
  : user === undefined ? '<h2>내 계정</h2><p class="lead" role="status">로그인을 확인하는 중…</p>'
  : `<h2>로그인</h2><p class="lead">구글이나 카카오로 시작해 주세요.</p>${oauth()}`;

// ── 시작 화면 ── 약관에 동의하고 로그인해야 앱이 열린다. 필수 두 가지가 모두 있어야 시작할 수 있다.
export const TERMS = "2027-01-02"; // 약관의 시행일. 약관을 바꾸면 함께 바꾼다. 다음 로그인 때 다시 동의를 받는다
const AGREE = "bh-agree", ITEMS = [["terms", "필수", "서비스 이용약관 동의", "terms.html"], ["privacy", "필수", "개인정보처리방침 동의", "privacy.html"], ["push", "선택", "아침·점심·저녁 말씀 알림 받기"]];
export const readAgree = (raw) => { let a; try { a = JSON.parse(raw); } catch { /* 처음 */ } return Object.fromEntries(ITEMS.map(([k]) => [k, a?.v === TERMS && a[k] === true])); };
export const canStart = (a = agree) => a.terms && a.privacy;
export const agree = readAgree((() => { try { return localStorage.getItem(AGREE); } catch { return null; } })());
export function setAgree(k, on) {
  for (const [x] of ITEMS) if (k === "all" || k === x) agree[x] = on;
  try { localStorage.setItem(AGREE, JSON.stringify({ v: TERMS, at: Date.now(), ...agree })); } catch { /* 이 창에서만 기억한다 */ }
}
export const gateHTML = (busy) => `<div class="gate-in"><img src="icons/icon.svg" alt="" width="72" height="72"><h1 tabindex="-1">성경곁에</h1><p class="sub">광고 없이 매일 읽어주는 성경과 찬송가</p><p class="lead">말씀 동행과 초대·기록을 안전하게 이어 드려요</p>${refNote()}
  ${busy ? '<p class="wait" role="status">로그인을 마무리하는 중…</p>' : `<div class="agree card" role="group" aria-label="약관 동의"><label class="all"><input type="checkbox" data-agree="all"><span>전체 동의</span></label>
  ${ITEMS.map(([k, n, t, url]) => `<div><label><input type="checkbox" data-agree="${k}"><span><b>[${n}]</b> ${t}</span></label>${url ? `<a href="${url}" target="_blank" rel="noopener" aria-label="${t.replace(" 동의", "")} 보기">보기</a>` : ""}</div>`).join("")}</div>
  <p class="need" role="status"></p>${oauth()}`}
  <p class="fine">한 번 로그인하면 다음부터는 바로 열려요. 만 14세부터 가입할 수 있고, 읽은 기록은 이 기기에 저장돼요.</p><a class="sos" href="tel:109">마음이 많이 힘드시면 109 자살예방상담전화 (24시간)</a></div>`;
