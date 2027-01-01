package com.cockpitstudio.biblebyme;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.json.JSONArray;
import org.json.JSONObject;

/** 그날 그때의 기도문. 고르는 법과 이름을 넣는 법은 앱의 js/daily.js(prayerOf, fillName)와 같아야 한다. */
final class PrayerText {
    private static final Pattern SEAT = Pattern.compile("\\{([^}]+)\\}");
    private static final String[][] ME = {{"를", "저를"}, {"의", "제"}, {"에게", "저에게"}, {"가", "제가"}, {"와", "저와"}, {"도", "저도"}, {"에게도", "저에게도"}};

    private PrayerText() {}

    /** 로컬 날짜의 일련번호: Date.UTC(연, 월, 일) / 86400000 */
    static int dayNo(Calendar local) {
        Calendar u = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        u.clear();
        u.set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH));
        return (int) (u.getTimeInMillis() / 86400000L);
    }

    static String fill(String text, String name) {
        Matcher m = SEAT.matcher(text);
        StringBuffer out = new StringBuffer();
        while (m.find()) m.appendReplacement(out, Matcher.quoteReplacement(word(m.group(1), name)));
        return m.appendTail(out).toString();
    }

    private static String word(String josa, String name) {
        if (name == null || name.isEmpty()) {
            for (String[] p : ME) if (p[0].equals(josa)) return p[1];
            return "";
        }
        int c = name.charAt(name.length() - 1) - 0xAC00;
        boolean end = c >= 0 && c < 11172 && c % 28 > 0; // 받침
        if ("를".equals(josa)) return name + (end ? "을" : "를");
        if ("가".equals(josa)) return name + (end ? "이" : "가");
        if ("와".equals(josa)) return name + (end ? "과" : "와");
        return name + josa;
    }

    static String cleanName(String s) {
        if (s == null) return "";
        String t = s.replaceAll("\\s+", " ").replaceAll("[\\p{Cntrl}\\p{Cf}]", "").trim();
        return t.codePointCount(0, t.length()) > 12 ? t.substring(0, t.offsetByCodePoints(0, 12)).trim() : t;
    }

    static String title(String slot) {
        return "d".equals(slot) ? "점심 기도" : "n".equals(slot) ? "저녁 기도" : "아침 기도";
    }

    static int background(String slot) {
        return "d".equals(slot) ? R.drawable.prayer_bg_noon : "n".equals(slot) ? R.drawable.prayer_bg_evening : R.drawable.prayer_bg_morning;
    }

    static String today(Context c, String slot) {
        String name = PrayerConfig.name(c);
        try (InputStream in = c.getResources().openRawResource(R.raw.devotional)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            JSONArray l = new JSONObject(b.toString("UTF-8")).getJSONArray(slot);
            int i = dayNo(Calendar.getInstance()) % l.length();
            return fill(l.getJSONObject(i < 0 ? i + l.length() : i).getString("p"), name);
        } catch (Exception e) {
            return fill("오늘도 {를} 지켜 주시고 함께해 주세요.", name); // 파일을 읽지 못해도 카드는 뜬다
        }
    }
}
