// 플러스 멤버십과 초대의 값은 이 파일 한 곳에서만 정한다.
// 원칙: 광고는 넣지 않는다. 성경과 찬송가 원문 읽기는 언제까지나 무료다.
export const PLUS = {
  // false: 모든 기능이 무료로 열려 있고 결제·잠금·기간 계산이 전혀 없다.
  // true로 바꾸기 전에 필요한 것: 결제 연결, 서버의 구독·초대 확인(verifyInvite), 약관·환불 안내.
  //   그때도 성경·찬송·찾기·위기 안내는 잠그지 않는다. 잠글 기능은 이 파일에 목록으로 적고 화면은 그 목록만 본다.
  PAYWALL_ENABLED: false,
  MONTH: 2990,
  YEAR: 29000,
  INVITE_DAYS: 3,
};
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;
export const appUrl = () => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}`;

// 초대 확인 자리. 기기 안에서는 친구가 정말 설치했는지 알 수 없으므로 지금은 언제나 null이다.
// 나중에: 서버(예: Firebase)가 초대 코드와 새 설치를 확인한 뒤 { days: PLUS.INVITE_DAYS * 확인된 인원 }을 돌려준다.
export async function verifyInvite() { return null; }
