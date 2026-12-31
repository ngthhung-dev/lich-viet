package vn.ngthhung.lichviet;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LichWidgetPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        route(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        route(intent);
    }

    /** Mở từ widget (lichviet://open/...): báo app chuyển tới trang tương ứng. */
    private void route(Intent intent) {
        Uri u = intent != null ? intent.getData() : null;
        if (u == null || !"lichviet".equals(u.getScheme()) || !"open".equals(u.getHost())) return;
        String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
        if (!path.matches("day(/\\d{4}-\\d{2}-\\d{2})?|events|notes")) return;
        PluginHandle h = getBridge() != null ? getBridge().getPlugin("LichWidget") : null;
        if (h != null && h.getInstance() instanceof LichWidgetPlugin) ((LichWidgetPlugin) h.getInstance()).openRoute(path);
        intent.setData(null); // quay lại app (xoay màn hình, ...) không chuyển trang lần nữa
    }

    @Override
    public void onResume() {
        super.onResume();
        // App đang mở: được lấy vị trí mới cho thời tiết trên widget (app nền thì Android không cho).
        // Chờ một chút: lúc app vừa mở, Android có thể chưa coi app là đang hiện và từ chối vị trí.
        getWindow().getDecorView().postDelayed(() -> {
            if (hasWindowFocus() || !isFinishing()) Weather.refresh(this, true, false, null);
        }, 2000);
    }

    @Override
    public void onStop() {
        super.onStop();
        // Đổi icon theo năm lúc app xuống nền (đổi khi đang mở có thể làm launcher đóng app).
        YearIcon.apply(this);
    }
}
