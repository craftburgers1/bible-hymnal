package com.cockpitstudio.biblebyme;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.TextView;

import java.util.Calendar;

/** 다른 앱이나 홈 화면 위에 뜨는 기도 카드. */
public class PrayerOverlayActivity extends Activity {
    static volatile long shownAt = -1; // 마지막으로 뜬 때. 리시버가 정말 떴는지 확인한다
    private static final String AMEN = "amen";
    private final Handler timer = new Handler(Looper.getMainLooper());
    private final Runnable timeout = new Runnable() {
        @Override
        public void run() {
            PrayerNotify.show(PrayerOverlayActivity.this, slot, false); // 못 보고 지나갔을 수 있으니 알림으로 남긴다
            finish();
        }
    };
    private String slot = "m";
    private MediaPlayer player;

    /** 알림의 [아멘]. 단추는 알림을 지우지 않으므로, 카드를 보이지 않고 여기서 지운 뒤 기도 화면을 연다. */
    static Intent amenIntent(Context c, String slot) {
        return intent(c, slot).setAction(AMEN);
    }

    static Intent intent(Context c, String slot) {
        return new Intent(c, PrayerOverlayActivity.class).putExtra(PrayerScheduler.EXTRA_SLOT, slot).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        slot = slotOf(getIntent());
        if (AMEN.equals(getIntent().getAction())) {
            PrayerNotify.cancel(this, slot);
            open();
            return;
        }
        shownAt = SystemClock.elapsedRealtime();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        setContentView(R.layout.prayer_overlay);
        findViewById(R.id.prayer_card).setClipToOutline(true);
        View.OnClickListener close = new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        };
        findViewById(R.id.prayer_close).setOnClickListener(close);
        findViewById(R.id.prayer_outside).setOnClickListener(close);
        findViewById(R.id.prayer_amen).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                amen();
            }
        });
        bind();
        if (state == null) chime(); // 화면을 돌려 다시 만들어진 때에는 울리지 않는다
    }

    @Override
    protected void onNewIntent(Intent intent) { // 앞의 카드가 떠 있는 채로 다음 때가 되었다
        super.onNewIntent(intent);
        shownAt = SystemClock.elapsedRealtime();
        setIntent(intent);
        slot = slotOf(intent);
        if (AMEN.equals(intent.getAction())) {
            PrayerNotify.cancel(this, slot);
            open();
            return;
        }
        bind();
        chime();
    }

    private static String slotOf(Intent i) {
        String s = i.getStringExtra(PrayerScheduler.EXTRA_SLOT);
        if (PrayerConfig.index(s) >= 0) return s;
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return h >= 18 ? "n" : h >= 11 ? "d" : "m";
    }

    private void bind() {
        PrayerNotify.cancel(this, slot);
        boolean dark = "n".equals(slot);
        int ink = dark ? 0xFFFFF6E4 : 0xFF33261A;
        ((ImageView) findViewById(R.id.prayer_bg)).setImageResource(PrayerText.background(slot));
        findViewById(R.id.prayer_scrim).setBackgroundColor(dark ? 0x66140F14 : 0x66FFFAF0); // 글자가 읽히게
        TextView title = (TextView) findViewById(R.id.prayer_title), text = (TextView) findViewById(R.id.prayer_text);
        title.setText(PrayerText.title(slot));
        text.setText(PrayerText.today(this, slot));
        for (TextView t : new TextView[] {title, text, (TextView) findViewById(R.id.prayer_app), (TextView) findViewById(R.id.prayer_close)}) t.setTextColor(ink);
        timer.removeCallbacks(timeout);
        timer.postDelayed(timeout, 60000);
    }

    private void amen() {
        KeyguardManager k = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && k != null && k.isKeyguardLocked()) {
            k.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() { // 잠금을 푼 뒤에 연다
                @Override
                public void onDismissSucceeded() {
                    open();
                }
            });
        } else {
            open();
        }
    }

    private void open() {
        try {
            startActivity(PrayerNotify.amen(this, slot));
        } catch (RuntimeException e) { // 주소를 열 화면을 못 찾으면 앱이라도 연다
            Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (i != null) startActivity(i);
        }
        finish();
    }

    private void chime() {
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (!PrayerConfig.sound(this) || am == null || am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL) return;
            hush();
            AudioAttributes a = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            player = MediaPlayer.create(this, R.raw.prayer_chime, a, am.generateAudioSessionId());
            if (player == null) return;
            player.setVolume(.6f, .6f);
            player.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                @Override
                public void onCompletion(MediaPlayer p) {
                    hush();
                }
            });
            player.start();
        } catch (RuntimeException e) { /* 소리 때문에 카드가 안 떠서는 안 된다 */ }
    }

    private void hush() {
        if (player != null) player.release();
        player = null;
    }

    @Override
    protected void onDestroy() {
        timer.removeCallbacks(timeout);
        hush();
        super.onDestroy();
    }
}
