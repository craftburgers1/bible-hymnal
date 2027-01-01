// 로그인 스위치와 설정 자리. 고친 뒤에는 python3 tools/build_app.py를 돌린다(README의 "로그인").
// 여기 적는 값은 모두 브라우저에 공개되는 값이다. 카카오 Client Secret 같은 비밀 값은 절대 적지 않는다.
export const AUTH_ENABLED = true;
export const FIREBASE = {
  apiKey: "AIzaSyCpNC7xl9kOemFJTw8x2kIj62k30F0QZ00",
  authDomain: "bible-hymnal-app.firebaseapp.com",
  projectId: "bible-hymnal-app",
  appId: "1:357221886761:web:410dcf24dcb9b698896538",
};
export const GOOGLE_CLIENT_ID = "357221886761-gqnck8dr7tl1tnkou73gaaj22pdo6dbh.apps.googleusercontent.com"; // 웹 클라이언트 ID (….apps.googleusercontent.com)
export const KAKAO_REST_KEY = "b3f46d8b947849738cd20ed5fb49d573"; // 카카오 앱의 REST API 키
export const FUNCTIONS_REGION = "asia-northeast3";
export const authReady = () => !!(AUTH_ENABLED && FIREBASE.apiKey && FIREBASE.projectId && GOOGLE_CLIENT_ID && KAKAO_REST_KEY);
