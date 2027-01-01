package com.cockpitstudio.biblebyme;

/** bubblewrap이 만든 Application의 교체본. */
public class Application extends android.app.Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try {
            PrayerNotify.channels(this);
            // shortcut: 늦게 오기로 한 알람이 아직 안 온 사이에 앱을 열면 오늘 것은 내일로 넘어간다. 문제가 되면 마지막으로 울린 날을 적어 견줄 것
            PrayerScheduler.sync(this);
        } catch (RuntimeException e) { /* 기도 카드 때문에 앱이 안 열려서는 안 된다 */ }
    }
}
