# 안드로이드 앱의 홈 화면 기도 카드 (1.1.0)

TWA 프로젝트에 그대로 복사해 넣는 소스입니다. 새 Gradle 의존성은 없습니다(프레임워크 API와 `org.json`만 씀).

## 넣는 법

1. `app/src/main/java`, `app/src/main/res`를 TWA 프로젝트의 같은 자리에 복사합니다. `Application.java`는 기존 파일을 바꿉니다.
2. `AndroidManifest.native.xml`의 `<uses-permission>`은 기존 `<application>` 앞에, `<activity>`와 `<receiver>`는 `<application>` 안에 넣습니다. 이 파일 자체는 복사하지 않습니다.
3. `versionCode 2`, `versionName "1.1.0"`으로 올립니다.

`res`의 기도문·종소리·그림은 `data/`와 `assets/`의 복사본입니다. `python3 tools/build_app.py`가 다시 복사하고 `tests/run.mjs`가 같은지 확인합니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `PrayerBridgeActivity` | 웹의 [홈 화면 기도 카드 켜기]가 여는 `biblebyme://overlay?…`. 설정을 저장하고 권한을 안내 |
| `PrayerConfig` | 시각·켬·끔·이름·소리. 기기의 SharedPreferences(`prayer_card_v1`)에만 저장 |
| `PrayerText` | 그날의 기도문 고르기와 이름 넣기. `js/daily.js`와 같은 규칙 |
| `PrayerScheduler`, `PrayerAlarmReceiver`, `PrayerBootReceiver` | 때마다 다음 한 번 예약, 울리면 다음 날 예약, 부팅·업데이트·시각 변경 뒤 다시 예약 |
| `PrayerOverlayActivity` | 기도 카드 |
| `PrayerNotify`, `PrayerDismissReceiver` | 알림 채널과 일반 알림, 알림의 [닫기] |
| `Application` | 채널을 만들고, 켜져 있으면 다시 예약 |

## 알아 둘 것

- **켠 사람에게만 보냅니다.** 웹에서 [켜기]를 누르기 전에는 아무것도 예약하지 않습니다(`PrayerConfig.isOn`의 `configured`). 업데이트만으로 알림이 늘지 않게 하려는 것입니다. 끄기는 `biblebyme://overlay?on=0`입니다.
- **정확한 알람**: 안드로이드 12부터 사용자가 [알람 및 리마인더]를 허용하지 않았으면 `setAndAllowWhileIdle`로 예약하며, 절전 중에는 늦게 울릴 수 있습니다. 안드로이드 14부터는 새로 설치한 앱에 기본으로 허용되지 않습니다.
- **카드가 막혔을 때**: 시스템이 배경 실행을 막아도 앱에는 오류가 오지 않습니다. 그래서 2초 뒤에 카드가 정말 떴는지 보고, 아니면 일반 알림을 보냅니다.
- 카드는 60초 뒤에 닫히고, 그때는 소리 없는 알림을 남깁니다.
- 채널의 소리는 만든 뒤에 바꿀 수 없습니다. 소리를 바꾸려면 `prayer_chime_v2`로 새로 만드세요.
- 채널의 소리는 리소스 이름(`/raw/prayer_chime`)으로 가리킵니다. 리소스 이름을 줄이는 최적화(`collapseResourceNames`)를 켜면 소리가 나지 않습니다.
- `biblebyme://overlay`는 다른 앱이나 웹도 열 수 있어, 모양이 맞는 값만 저장합니다.
- 서버 통신, 광고, 분석, 로그가 없습니다.
