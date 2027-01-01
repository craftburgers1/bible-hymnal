// 로그인 스위치와 설정 자리. 값을 채우고 AUTH_ENABLED를 true로 바꾼 뒤 python3 tools/build_app.py를 돌리면 켜진다(README의 "로그인 켜는 방법").
// 여기 적는 값은 모두 브라우저에 공개되는 값이다. 카카오 Client Secret 같은 비밀 값은 절대 적지 않는다.
export const AUTH_ENABLED = false;
export const FIREBASE = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",
};
export const GOOGLE_CLIENT_ID = ""; // 웹 클라이언트 ID (….apps.googleusercontent.com)
export const KAKAO_REST_KEY = ""; // 카카오 앱의 REST API 키
export const FUNCTIONS_REGION = "asia-northeast3";
export const authReady = () => !!(AUTH_ENABLED && FIREBASE.apiKey && FIREBASE.projectId && GOOGLE_CLIENT_ID && KAKAO_REST_KEY);
