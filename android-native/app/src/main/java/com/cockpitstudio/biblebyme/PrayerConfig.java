package com.cockpitstudio.biblebyme;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

/** 기도 카드 설정. 이 기기의 SharedPreferences에만 두고 어디로도 보내지 않는다. */
final class PrayerConfig {
    static final String[] SLOTS = {"m", "d", "n"};
    private static final String[] TIMES = {"06:00", "12:00", "21:00"};
    private static final String TIME = "([01]\\d|2[0-3]):(00|30)";

    private PrayerConfig() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("prayer_card_v1", Context.MODE_PRIVATE);
    }

    static int index(String slot) {
        for (int i = 0; i < SLOTS.length; i++) if (SLOTS[i].equals(slot)) return i;
        return -1;
    }

    /** 사용자가 웹의 [홈 화면 기도 카드 켜기]를 누른 적이 있고, 끄지 않았을 때만 참이다. */
    static boolean isOn(Context c) {
        return prefs(c).getBoolean("configured", false) && prefs(c).getBoolean("enabled", true);
    }

    static boolean slotOn(Context c, String slot) {
        return prefs(c).getBoolean("e" + slot, true);
    }

    static String time(Context c, String slot) {
        int i = Math.max(0, index(slot));
        String t = prefs(c).getString(SLOTS[i], TIMES[i]);
        return t != null && t.matches(TIME) ? t : TIMES[i];
    }

    static String name(Context c) {
        return prefs(c).getString("name", "");
    }

    static boolean sound(Context c) {
        return prefs(c).getBoolean("sound", true);
    }

    /** biblebyme://overlay?m=06:00&d=12:00&n=21:00&em=1&ed=1&en=1&sound=1&name=… 다른 앱도 보낼 수 있는 값이라 모양이 맞는 것만 받는다. */
    static void save(Context c, Uri u) {
        SharedPreferences.Editor e = prefs(c).edit();
        e.putBoolean("configured", true);
        e.putBoolean("enabled", !"0".equals(u.getQueryParameter("on")));
        if (u.getQueryParameter("m") != null) {
            for (String s : SLOTS) {
                String t = u.getQueryParameter(s);
                if (t != null && t.matches(TIME)) e.putString(s, t);
                e.putBoolean("e" + s, !"0".equals(u.getQueryParameter("e" + s)));
            }
            e.putBoolean("sound", !"0".equals(u.getQueryParameter("sound")));
            e.putString("name", PrayerText.cleanName(u.getQueryParameter("name")));
        }
        e.apply();
    }
}
