// 플러스 멤버십과 초대의 값은 이 파일 한 곳에서만 정한다.
// 원칙: 광고는 넣지 않는다. 성경과 찬송가 원문 읽기·듣기·찾기·묻기·위기 안내는 언제까지나 무료다. 앱은 약관에 동의하고 로그인해야 열린다(js/app.js의 시작 화면).
export const PLUS = {
  // false: 체험 기간이 끝나도 아무것도 잠그지 않는다. 게이지는 안내일 뿐이다.
  // true로 바꾸기 전에 필요한 것: 결제 연결, 서버의 구독·초대 확인(js/auth.js), 약관·환불 안내.
  //   그때도 위의 원문 기능은 잠그지 않는다. 잠글 기능은 이 파일에 목록으로 적고 화면은 그 목록만 본다.
  PAYWALL_ENABLED: false,
  MONTH: 2990,
  YEAR: 29000,
  TRIAL_DAYS: 3, // 처음 여는 누구나
  INVITE_DAYS: 3, // 초대한 사람. 친구가 로그인으로 시작한 것을 서버가 확인하면
  INVITEE_BONUS_DAYS: 3, // 초대받은 친구. 위와 같은 확인 뒤에. functions/index.js의 값과 같아야 한다
  STREAK_BONUS: { 7: 1, 30: 3 }, // 이어 온 날 → 더 드리는 날. 각각 한 번만
};
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
export const appUrl = () => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}`;
export const inviteUrl = (code) => `${appUrl()}?ref=${code}`;

// 서버가 확인해 준 것만 담는다. js/auth.js가 로그인 뒤 채우고, 그 전에는 비어 있다. 기기 안에서 지어내지 않는다.
export const granted = { events: [], invites: 0 };
