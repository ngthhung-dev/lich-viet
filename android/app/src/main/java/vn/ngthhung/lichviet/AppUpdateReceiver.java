package vn.ngthhung.lichviet;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import java.io.File;

/** Kết quả cài bản mới; và sau khi app đã được thay bằng bản mới thì báo xong, bấm để mở lại. */
public class AppUpdateReceiver extends BroadcastReceiver {
    static final String ACTION_STATUS = "vn.ngthhung.lichviet.UPDATE_STATUS";
    static final int NOTIFY_ID = 2000000001;
    private static final String CHANNEL = "app_update";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ACTION_STATUS.equals(intent.getAction())) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            Intent confirm = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                : (Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT);
            AppUpdatePlugin.onStatus(status, confirm);
        } else if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) {
            replaced(ctx);
        }
    }

    private void replaced(Context ctx) {
        File[] old = new File(ctx.getCacheDir(), "update").listFiles();
        if (old != null) for (File f : old) f.delete();
        SharedPreferences sp = ctx.getSharedPreferences(AppUpdatePlugin.PREFS, Context.MODE_PRIVATE);
        long started = sp.getLong("started", 0);
        sp.edit().remove("started").apply();
        // Chỉ báo khi chính app vừa cài (không báo khi cài từ nơi khác).
        if (started == 0 || Math.abs(System.currentTimeMillis() - started) > 30 * 60000L) return;
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open == null) return;
        String version = "";
        try { version = " " + ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName; } catch (Exception ignored) { }
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Cập nhật ứng dụng", NotificationManager.IMPORTANCE_HIGH));
            }
            Notification n = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_lich)
                .setContentTitle("Đã cập nhật Lịch Việt" + version)
                .setContentText("Bấm để mở lại ứng dụng.")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(ctx, NOTIFY_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .build();
            nm.notify(NOTIFY_ID, n);
        } catch (Exception ignored) { }
        // Máy nào cho phép thì tự mở lại luôn (Android 10+ thường chặn, khi đó dùng thông báo ở trên).
        try { ctx.startActivity(open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
    }
}
