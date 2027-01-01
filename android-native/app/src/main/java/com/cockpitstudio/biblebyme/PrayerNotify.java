package com.cockpitstudio.biblebyme;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

/** 알림 채널과 일반 기도 알림. 카드를 띄울 수 없을 때 쓴다. */
final class PrayerNotify {
    // 채널의 소리는 만든 뒤에 바꿀 수 없다. 소리를 바꾸려면 새 이름(_v2)으로 만든다
    private static final String CHIME = "prayer_chime_v1", SILENT = "prayer_silent_v1";
    private static final long[] BUZZ = {0, 200, 100, 200};

    private PrayerNotify() {}

    private static NotificationManager manager(Context c) {
        return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    // 숫자 id로 적으면 앱이 업데이트되어 번호가 밀렸을 때 채널의 소리가 사라지므로 이름으로 적는다
    private static Uri chime(Context c) {
        return Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/raw/prayer_chime");
    }

    private static AudioAttributes audio() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    }

    static void channels(Context c) {
        NotificationManager m = manager(c);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || m == null) return;
        NotificationChannel a = new NotificationChannel(CHIME, "성경곁에 기도 알림", NotificationManager.IMPORTANCE_HIGH);
        a.setDescription("아침·점심·저녁 기도. 은은한 종소리가 울려요");
        a.setSound(chime(c), audio());
        a.enableVibration(true);
        a.setVibrationPattern(BUZZ);
        a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationChannel b = new NotificationChannel(SILENT, "성경곁에 기도 알림 (소리 없음)", NotificationManager.IMPORTANCE_HIGH);
        b.setDescription("아침·점심·저녁 기도를 소리 없이 보여 드려요");
        b.setSound(null, null);
        b.enableVibration(false);
        b.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        m.createNotificationChannel(a);
        m.createNotificationChannel(b);
    }

    /** 그때의 기도 화면을 아멘으로 여는 주소. 브라우저가 아니라 이 앱이 연다. */
    static Intent amen(Context c, String slot) {
        return new Intent(Intent.ACTION_VIEW, Uri.parse("https://biblebyme.com/#/pray/" + slot + "?amen=1")).setPackage(c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static int id(String slot) {
        return 7200 + PrayerConfig.index(slot);
    }

    @SuppressWarnings("deprecation") // 안드로이드 7은 채널이 없어 알림마다 소리와 중요도를 정한다
    static void show(Context c, String slot, boolean alert) {
        NotificationManager m = manager(c);
        if (m == null) return;
        channels(c);
        boolean loud = alert && PrayerConfig.sound(c);
        String title = PrayerText.title(slot) + " · 성경곁에", text = PrayerText.today(c, slot);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(c, id(slot), amen(c, slot), flags);
        PendingIntent amen = PendingIntent.getActivity(c, id(slot), PrayerOverlayActivity.amenIntent(c, slot), flags);
        PendingIntent close = PendingIntent.getBroadcast(c, id(slot), new Intent(c, PrayerDismissReceiver.class).putExtra(PrayerScheduler.EXTRA_SLOT, slot), flags);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            b = new Notification.Builder(c, loud ? CHIME : SILENT);
        } else {
            b = new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH);
            if (loud) b.setSound(chime(c), audio()).setVibrate(BUZZ);
        }
        b.setSmallIcon(R.drawable.ic_notification_icon)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigPictureStyle().bigPicture(BitmapFactory.decodeResource(c.getResources(), PrayerText.background(slot))).setBigContentTitle(title).setSummaryText(text))
                .setContentIntent(open)
                .addAction(new Notification.Action.Builder(null, "🙏 아멘", amen).build())
                .addAction(new Notification.Action.Builder(null, "닫기", close).build())
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PUBLIC);
        try {
            m.notify(id(slot), b.build()); // 알림 권한이 없으면 시스템이 조용히 버린다
        } catch (RuntimeException e) { /* 알림을 못 보내도 다음 알람은 이미 예약되어 있다 */ }
    }

    /** 단추를 누르면 setAutoCancel이 듣지 않으므로 직접 지운다. */
    static void cancel(Context c, String slot) {
        NotificationManager m = manager(c);
        if (m != null) m.cancel(id(slot));
    }
}
