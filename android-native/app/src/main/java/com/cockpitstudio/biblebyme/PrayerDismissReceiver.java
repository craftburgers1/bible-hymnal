package com.cockpitstudio.biblebyme;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 기도 알림의 [닫기]. */
public class PrayerDismissReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        PrayerNotify.cancel(c, intent.getStringExtra(PrayerScheduler.EXTRA_SLOT));
    }
}
