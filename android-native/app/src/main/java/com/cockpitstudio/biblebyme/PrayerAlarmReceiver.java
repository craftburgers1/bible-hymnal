package com.cockpitstudio.biblebyme;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;

/** 기도 시각. 카드를 띄우고, 띄울 수 없으면 일반 알림을 보낸다. */
public class PrayerAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        final Context c = context.getApplicationContext();
        final String slot = intent.getStringExtra(PrayerScheduler.EXTRA_SLOT);
        if (PrayerConfig.index(slot) < 0) return;
        PrayerScheduler.schedule(c, slot); // 다음 날 것부터. 아래에서 무슨 일이 나도 알람은 이어진다
        if (!PrayerConfig.isOn(c) || !PrayerConfig.slotOn(c, slot)) return;
        if (!Settings.canDrawOverlays(c)) {
            PrayerNotify.show(c, slot, true);
            return;
        }
        final long asked = SystemClock.elapsedRealtime();
        try {
            c.startActivity(PrayerOverlayActivity.intent(c, slot));
        } catch (RuntimeException e) {
            PrayerNotify.show(c, slot, true);
            return;
        }
        // 시스템이 배경에서 띄우는 것을 막으면 아무 오류도 오지 않는다. 정말 떴는지 보고, 아니면 알림으로 보낸다
        final PendingResult wait = goAsync();
        new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
            @Override
            public void run() {
                try {
                    if (PrayerOverlayActivity.shownAt < asked) PrayerNotify.show(c, slot, true);
                } finally {
                    wait.finish();
                }
            }
        }, 2000);
    }
}
