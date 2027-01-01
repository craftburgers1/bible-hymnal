package com.cockpitstudio.biblebyme;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.Toast;

/** 웹의 [홈 화면 기도 카드 켜기]가 여는 화면. 설정을 저장하고, 권한이 없으면 까닭을 설명하고 묻는다. */
public class PrayerBridgeActivity extends Activity {
    private static final String NOTIFY = "android.permission.POST_NOTIFICATIONS";
    private boolean guiding, asking;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri u = getIntent().getData();
        if (u == null || !"biblebyme".equals(u.getScheme()) || !"overlay".equals(u.getHost())) {
            finish();
            return;
        }
        if (state == null) PrayerConfig.save(this, u); // 화면이 다시 만들어진 때에는 이미 저장했다
        PrayerNotify.channels(this);
        if (!PrayerConfig.isOn(this)) {
            PrayerScheduler.sync(this); // 꺼졌으므로 알람이 모두 지워진다
            say("홈 화면 기도 카드를 껐어요");
            finish();
        } else if (Settings.canDrawOverlays(this)) {
            turnOn();
        } else {
            guide();
        }
    }

    private void guide() {
        setContentView(R.layout.prayer_guide);
        guiding = true;
        findViewById(R.id.prayer_allow).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                } catch (RuntimeException e) { // 이 권한이 없는 휴대폰도 있다
                    turnOn();
                }
            }
        });
        findViewById(R.id.prayer_plain).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                turnOn();
            }
        });
    }

    @Override
    protected void onResume() { // 설정에서 허용하고 돌아왔다
        super.onResume();
        if (guiding && Settings.canDrawOverlays(this)) turnOn();
    }

    private void turnOn() {
        guiding = false;
        if (asking) return;
        PrayerScheduler.sync(this);
        // 카드를 띄울 수 없을 때 대신 보내는 알림에도 권한이 필요하다(안드로이드 13부터)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(NOTIFY) != PackageManager.PERMISSION_GRANTED) {
            asking = true;
            requestPermissions(new String[] {NOTIFY}, 1);
        } else {
            done();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        done();
    }

    private void done() {
        boolean plain = Build.VERSION.SDK_INT < 33 || checkSelfPermission(NOTIFY) == PackageManager.PERMISSION_GRANTED;
        say(Settings.canDrawOverlays(this) ? "홈 화면 기도 카드가 켜졌어요" : plain ? "기도 시간에 일반 알림으로 보내드릴게요" : "알림이 막혀 있어 기도를 보내드릴 수 없어요. 휴대폰 설정에서 알림을 허용해 주세요");
        finish();
    }

    private void say(String s) {
        Toast.makeText(getApplicationContext(), s, Toast.LENGTH_LONG).show();
    }
}
