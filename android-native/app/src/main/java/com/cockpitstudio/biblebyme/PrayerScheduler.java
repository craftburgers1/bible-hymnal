package com.cockpitstudio.biblebyme;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;

/** 때마다 다음 한 번만 예약한다. 알람이 울리면 리시버가 다음 날 것을 다시 예약한다. */
final class PrayerScheduler {
    static final String EXTRA_SLOT = "slot";

    private PrayerScheduler() {}

    /** 켜진 때는 (다시) 예약하고, 꺼진 때는 지운다. 여러 번 불러도 알람은 때마다 하나다. */
    static void sync(Context c) {
        for (String s : PrayerConfig.SLOTS) schedule(c, s);
    }

    static void schedule(Context c, String slot) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarm(c, slot);
        if (!PrayerConfig.isOn(c) || !PrayerConfig.slotOn(c, slot)) {
            am.cancel(pi);
            return;
        }
        long at = next(PrayerConfig.time(c, slot), Calendar.getInstance()).getTimeInMillis();
        // 안드로이드 12부터는 정확한 알람이 허락되지 않았을 수 있다. 그때는 조금 늦을 수 있는 알람으로 보낸다
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
        try {
            if (exact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                return;
            }
        } catch (SecurityException e) { /* 확인한 직후에 권한이 거두어졌다 */ }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static Calendar next(String hhmm, Calendar now) {
        Calendar t = (Calendar) now.clone();
        t.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hhmm.substring(0, 2)));
        t.set(Calendar.MINUTE, Integer.parseInt(hhmm.substring(3)));
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (!t.after(now)) t.add(Calendar.DAY_OF_MONTH, 1);
        return t;
    }

    private static PendingIntent alarm(Context c, String slot) {
        Intent i = new Intent(c, PrayerAlarmReceiver.class).putExtra(EXTRA_SLOT, slot);
        return PendingIntent.getBroadcast(c, 7100 + PrayerConfig.index(slot), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
