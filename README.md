# 성경곁에 - 매일 읽어주는 성경

마음을 말하면, 말씀이 옵니다. 개역한글 성경(1961)과 옛 찬송가를 한 흐름으로 읽는 무료 웹앱입니다.

**열기: https://biblebyme.com/**

[서비스 이용약관](https://biblebyme.com/terms.html) · [개인정보 처리방침](https://biblebyme.com/privacy.html) · [계정·기록 삭제 안내](https://biblebyme.com/account-delete.html)

광고와 추적이 없습니다. 처음 열 때 약관에 동의하고 구글이나 카카오로 로그인하면, 다음부터는 바로 열립니다. 원문은 모두 무료이고, 읽은 기록은 사용하는 기기에만 저장됩니다.

## 할 수 있는 일

- **하루 세 때 기도**: 아침 6시, 낮 12시, 밤 9시. 90일 동안 날마다 다른 말씀·묵상·기도문, 이름 넣기(선택), 캘린더(.ics) 내보내기
- **오늘의 걸음**: 다음 기도까지 남은 시간, 연속 일수, 잠언·시편·퀴즈 체크, 월간 달력, 배지 12종
- **성경 퀴즈**: 232문항에서 날마다 다섯 문제, 마치면 금빛 문양 한 조각
- **열두 마음**: 지금 마음을 한 번 누르면 말씀 카드
- **찾기**: `롬 8:28`, `요3:16`, 초성 `ㅊㅅㄱ`, "마음이 불안해"를 한 입력창에서
- **읽기**: 형광펜, 책갈피, 묵상 메모, 이어 읽기, 낱말 풀이, 관련 구절
- **듣기**: 성경 장(절마다 금빛으로 짚어 가며, 다음 장까지), 기도, 잠언·시편, 말씀 카드, 퀴즈를 읽어 주기. 절을 누르면 그 절만, 또는 그 절부터. 기본은 기기 안에서 도는 [풀잎TTS](https://github.com/heavyrain39/PulipTTS) 신경망 음성(처음 들을 때 한 번 9.6MB 내려받기), 예비는 휴대폰 기본 음성
- **찬송**: 장 번호·제목·가사·초성 검색, 읽는 장과 통하는 찬송 추천
- **묻기**: 27가지 마음에 금빛 베일을 긁어 여는 말씀 카드로 답하고, 뒷면의 묵상·찬송·7일 묵상으로 이어 가기
- **걷기**: 7·21·31·40·90·365일 계획, 통독표, 연속 읽기
- **자람**: 씨앗·새싹·꽃·열매·큰나무 다섯 레벨. 자라면 말씀 카드 배경(감람산 밤하늘, 스테인드글라스)이 열림
- **말씀 알림**: 아침·점심·저녁(기본 6시·12시·21시, 30분 단위로 바꿈)에 앱이 꺼져 있어도 그때의 기도를 큰 그림 카드 알림으로. [아멘]을 누르면 기도 화면이 열리며 아멘으로 기록
- **함께 걷기**: 3일 말씀 동행 게이지, 초대 링크. 동행이 끝나도 잠기는 기능은 없음
- **나누기**: 말씀 카드와 배경화면 이미지
- **예배 모드**: 큰 글씨, 화면 켜짐 유지, 성경↔찬송 전환
- 설치형 웹앱(PWA), 전체 저장 후 오프라인 읽기

## 구조

빌드 도구 없는 정적 사이트입니다. 저장소 루트가 그대로 배포됩니다.

| 경로 | 역할 |
|---|---|
| `js/app.js` | 화면 전환과 동작 |
| `js/views.js` | 화면 |
| `js/data.js` | 데이터 로딩, 성구 해석, 초성 검색, 말씀↔찬송 연결 |
| `js/daily.js` | 날짜로 정해지는 기도·잠언·시편·퀴즈, 배지, 캘린더 파일 계산 |
| `js/habit.js` | 기도, 퀴즈, 문양, 배지, 달력 화면 |
| `js/plus.js` | 체험·초대·연속 보너스 일수와 `PAYWALL_ENABLED`(지금은 꺼짐) |
| `js/growth.js` | 체험 기간, 점수와 레벨, 카드 배경, 초대 코드 계산 |
| `js/member.js` | 체험 게이지, 초대 창, 레벨 카드, 로그인 창 화면 |
| `js/firebase-config.js` | 로그인 스위치 `AUTH_ENABLED`와 공개 설정값 |
| `js/push.js` | 말씀 알림의 상태, 구독, 설정 도우미 화면 |
| `android-native/` | 안드로이드 앱의 홈 화면 기도 카드 소스. 설정은 웹이 `biblebyme://overlay?…`로 건넴 |
| `js/opening.js` | 앱을 켤 때 한 번 펼쳐지는 말씀 화면. 링크·알림·로그인 복귀로 열 때는 띄우지 않음 |
| `js/testimony.js`, `data/testimonies.json` | 간증 나눔 화면, 명간증 28편(공개된 사실로 새로 쓴 요약) |
| `functions/testimony.js` | 간증의 규칙 검사·AI 검수 요청·점수 계산. `GEMINI_API_KEY`가 없으면 규칙 검사만 하고 `moderation: "rule"`로 남긴다 |
| `js/auth.js` | 구글·카카오 로그인. 로그인할 때만 불러옴 |
| `CNAME` | 앱 주소 `biblebyme.com` |
| `terms.html` | 서비스 이용약관. 고치면 시행일과 `js/member.js`의 `TERMS`를 함께 바꿀 것 |
| `privacy.html`, `account-delete.html` | 개인정보 처리방침과 삭제 안내. 모으는 정보가 바뀌면 함께 고칠 것 |
| `auth-kakao.html` | 카카오에서 돌아오는 주소 |
| `functions/`, `firestore.rules` | 로그인·초대 확인 서버와 DB 규칙 |
| `js/tts.js` | 읽어주기의 공통 재생부. 글을 짧게 나눠 차례로 읽고, 풀잎TTS와 Web Speech API를 함께 다룸 |
| `js/pulip.js`, `js/pulip-worker.js` | 풀잎TTS 내려받기·검증·저장(`pulip-1.0.0` 캐시)과 워커 합성 |
| `vendor/pulip/`, `vendor/ort/` | 풀잎TTS v1.0.0 모델·발음 변환기, ONNX Runtime Web 1.20.1. 선캐시에 넣지 않음. 파일을 바꾸면 `js/pulip.js`의 크기·SHA-256·`CACHE`도 바꿀 것 |
| `js/ask.js` | 마음 묻기. `setProvider()`로 실제 AI를 연결할 수 있음 |
| `js/stage.js` | 묻기의 말씀 카드 무대(긁기·기울기·빛·펼침) |
| `data/bible/{권}/{장}.json` | 장별 본문 (지연 로딩) |
| `tools/` | 데이터·글꼴·서비스워커 생성기와 원고 |

파일을 고친 뒤에는 서비스워커 버전을 갱신하고 점검합니다.

```sh
python3 tools/build_app.py   # sw.js 갱신
node tests/run.mjs           # 본문 해시와 핵심 로직 점검
```

실제 AI를 붙일 때 API 키를 이 저장소에 넣으면 누구나 볼 수 있습니다. 반드시 별도 서버를 거치세요.

## 로그인

켜져 있습니다. 이 앱만의 Firebase 프로젝트(서울, Firestore와 Functions)를 쓰고, 공개해도 되는 설정값은 `js/firebase-config.js`에 있습니다. 끄려면 `AUTH_ENABLED`를 `false`로 바꾸고 `python3 tools/build_app.py`를 돌립니다. 그러면 CSP도 다시 닫힙니다.

| 로그인 | 돌아오는 주소(콘솔에 똑같이 등록) |
|---|---|
| Google | `https://biblebyme.com/` |
| 카카오 | `https://biblebyme.com/auth-kakao.html` (받은 값을 `bh-auth-return`에 한 번 쓸 값으로 맡기고 앱을 엶. 다른 창으로 돌아와도 앱이 이어받음. 선캐시와 서비스워커에서 제외) |

- 서버를 고치면 다시 배포합니다: `cd functions && npm install`, `firebase deploy --only functions:bible-hymnal,firestore --project <프로젝트 ID>`
- `functions/.env`(커밋되지 않음): `KAKAO_REST_KEY`, `GOOGLE_CLIENT_ID`. 앱 주소가 바뀌면 `APP_ORIGIN`, `KAKAO_REDIRECT_URI`와 두 콘솔의 등록 주소도 바꿉니다.
- 카카오 비밀값은 저장소에 적지 않고 Secret Manager에 넣습니다: `firebase functions:secrets:set KAKAO_CLIENT_SECRET`
- 함수의 서비스 계정에는 "서비스 계정 토큰 생성자" 역할이 필요합니다.
- 알려진 한계: 계정을 지우고 다시 가입하면 초대 보너스를 또 받을 수 있습니다.

## 말씀 알림

브라우저 표준 Web Push(VAPID)를 씁니다. `js/push.js`가 구독해 `savePushToken`으로 저장하고, `sendDailyWordPush`가 30분마다 깨어나 그 시각을 고른 기기에 보냅니다. 내용은 앱의 하루 세 때 기도와 같은 기도문이고, 이름을 적었으면 이름을 넣습니다. 배경 그림과 앱 안 종소리는 `assets/`에 있으며 `tools/build_push_art.py`, `tools/build_chime.py`로 다시 만듭니다. 웹 알림의 소리는 바꿀 수 없어 휴대폰의 알림음이 울립니다. `functions/devotional.json`은 `tools/build_app.py`가 만드는 복사본입니다.

- 비공개키는 저장소에 적지 않습니다: `firebase functions:secrets:set VAPID_PRIVATE_KEY`
- 공개키는 `js/push.js`와 `functions/index.js`에 같은 값으로 둡니다. 키를 바꾸면 모든 기기가 다시 구독해야 합니다.
- 아이폰은 홈 화면에 추가한 앱에서만 알림이 옵니다(iOS 16.4부터).

## 출처와 저작권

성경전서 개역한글판(1961), 대한성서공회. 자세한 근거와 한계는 [data/LICENSES.md](data/LICENSES.md)에 있습니다.
