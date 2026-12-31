package vn.ngthhung.lichviet;

import android.app.Activity;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Tải APK bản mới từ GitHub Releases rồi cài đè ngay trong app.
 * Android 12+ cho app tự cập nhật chính nó mà không hỏi lại (tùy hãng); máy khác hiện hộp thoại "Cập nhật" của hệ thống.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    // Chỉ cho tải từ đúng trang Releases của repo này.
    static final String ALLOWED_PREFIX = "https://github.com/ngthhung-dev/lich-viet/releases/download/";
    static final String PREFS = "app_update";

    private static AppUpdatePlugin instance;
    private PluginCall current;
    private File apk;
    private Intent waitingConfirm;
    private boolean resumed;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnResume() {
        resumed = true;
        // Tải xong lúc app đang ở nền: Android không cho hiện hộp thoại cài, chờ quay lại app.
        Intent c = waitingConfirm;
        waitingConfirm = null;
        if (c != null) confirm(c);
        try {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(AppUpdateReceiver.NOTIFY_ID);
        } catch (Exception ignored) { }
    }

    @Override
    protected void handleOnPause() {
        resumed = false;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
    }

    /** { url, size }: tải (báo tiến độ qua sự kiện "progress") rồi cài. Lỗi có mã: PERMISSION | DOWNLOAD | CANCELLED | CONFLICT | INSTALL. */
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(ALLOWED_PREFIX) || !url.toLowerCase().endsWith(".apk")) {
            call.reject("Đường dẫn bản cập nhật không hợp lệ", "DOWNLOAD");
            return;
        }
        if (current != null) {
            call.reject("Đang cập nhật rồi", "DOWNLOAD");
            return;
        }
        current = call;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            // Lần đầu: người dùng phải tự bật "Cho phép từ nguồn này" cho Lịch Việt.
            try {
                startActivityForResult(call, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())), "unknownSourcesResult");
            } catch (Exception e) {
                fail("Không mở được trang cấp quyền cài ứng dụng", "PERMISSION");
            }
            return;
        }
        start();
    }

    @ActivityCallback
    private void unknownSourcesResult(PluginCall call, ActivityResult result) {
        if (current == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            fail("Chưa cho phép Lịch Việt cài ứng dụng", "PERMISSION");
            return;
        }
        start();
    }

    private void start() {
        final String url = current.getString("url", "");
        final long size = current.getLong("size", 0L);
        final boolean classic = Boolean.TRUE.equals(current.getBoolean("classic", false));
        new Thread(() -> {
            try {
                apk = download(url, size);
            } catch (Exception e) {
                fail("Tải bản mới không được, kiểm tra mạng rồi thử lại", "DOWNLOAD");
                return;
            }
            PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
            if (p == null || !getContext().getPackageName().equals(p.packageName)) {
                apk.delete();
                fail("File tải về không đúng, hãy thử lại", "DOWNLOAD");
                return;
            }
            if (classic) { openInstaller(); return; }
            try {
                installSession(apk);
            } catch (Exception e) {
                openInstaller();
            }
        }, "app-update").start();
    }

    private File download(String url, long size) throws IOException {
        File dir = new File(getContext().getCacheDir(), "update");
        String name = url.substring(url.lastIndexOf('/') + 1).replaceAll("[^A-Za-z0-9._-]", "_");
        File file = new File(dir, name);
        if (size > 0 && file.length() == size) return file; // đã tải ở lần bấm trước
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        File part = new File(dir, name + ".part");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", "LichViet-App");
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            long total = c.getContentLength() > 0 ? c.getContentLength() : size;
            long got = 0;
            int shown = -1;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    got += n;
                    int pct = total > 0 ? (int) Math.min(100, got * 100 / total) : 0;
                    if (pct != shown) {
                        shown = pct;
                        JSObject o = new JSObject();
                        o.put("progress", pct / 100.0);
                        notifyListeners("progress", o);
                    }
                }
            }
            if ((total > 0 && got != total) || (size > 0 && got != size)) throw new IOException("Tải chưa đủ");
        } finally {
            c.disconnect();
        }
        if (!part.renameTo(file)) throw new IOException("Không lưu được file");
        return file;
    }

    private void installSession(File file) throws IOException {
        Context ctx = getContext();
        PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(ctx.getPackageName());
        sp.setSize(file.length());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = pi.createSession(sp);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(file); OutputStream out = s.openWrite("base.apk", 0, file.length())) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            markStarted();
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE; // hệ thống điền kết quả vào intent
            Intent back = new Intent(ctx, AppUpdateReceiver.class).setAction(AppUpdateReceiver.ACTION_STATUS);
            s.commit(PendingIntent.getBroadcast(ctx, id, back, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            try { pi.abandonSession(id); } catch (Exception ignored) { }
            throw e;
        }
    }

    /** Dự phòng: mở trình cài đặt quen thuộc của máy với file đã tải. */
    private void openInstaller() {
        try {
            Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            markStarted();
            confirm(i);
            PluginCall c = current;
            current = null;
            if (c != null) c.resolve();
        } catch (Exception e) {
            fail("Không mở được trình cài đặt của máy", "INSTALL");
        }
    }

    private void confirm(Intent i) {
        Activity a = getActivity();
        if (a == null) { waitingConfirm = i; return; }
        a.runOnUiThread(() -> {
            if (!resumed) { waitingConfirm = i; return; }
            try {
                a.startActivity(i);
            } catch (Exception e) {
                fail("Không mở được trình cài đặt của máy", "INSTALL");
            }
        });
    }

    /** Đánh dấu bản cập nhật do app tự cài, để báo "đã cập nhật xong" sau khi thay bản mới. */
    private void markStarted() {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("started", System.currentTimeMillis()).commit();
    }

    private void fail(String msg, String code) {
        PluginCall c = current;
        current = null;
        if (c != null) c.reject(msg, code);
    }

    /** Kết quả từ hệ thống (qua AppUpdateReceiver). Cài thành công thì app bị thay ngay nên thường không về tới đây. */
    static void onStatus(int status, Intent confirm) {
        AppUpdatePlugin p = instance;
        if (p == null) return;
        switch (status) {
            case PackageInstaller.STATUS_PENDING_USER_ACTION:
                if (confirm != null) p.confirm(confirm);
                break;
            case PackageInstaller.STATUS_SUCCESS:
                break;
            case PackageInstaller.STATUS_FAILURE_ABORTED:
                p.fail("Chưa cài: bạn đã hủy hoặc máy không cho cài", "CANCELLED");
                break;
            case PackageInstaller.STATUS_FAILURE_CONFLICT:
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE:
                p.fail("Bản mới không cài đè được lên bản đang dùng", "CONFLICT");
                break;
            case PackageInstaller.STATUS_FAILURE_STORAGE:
                p.fail("Máy không đủ bộ nhớ trống để cài", "INSTALL");
                break;
            default:
                p.openInstaller();
        }
    }
}
