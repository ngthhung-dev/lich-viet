package vn.ngthhung.lichviet;

import android.Manifest;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** App gửi danh sách việc sắp tới cho widget; ghim widget ra màn hình chính từ trong app. */
@CapacitorPlugin(name = "LichWidget", permissions = {
    @Permission(strings = {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, alias = "location")
})
public class LichWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.length() > 200000) {
            call.reject("Dữ liệu widget không hợp lệ");
            return;
        }
        getContext().getSharedPreferences(LichWidget.PREFS, Context.MODE_PRIVATE)
            .edit().putString(LichWidget.KEY, json).apply();
        LichWidget.updateAll(getContext());
        call.resolve();
    }

    /** Launcher có cho app tự ghim widget không (Android 8+). */
    @PluginMethod
    public void canPin(PluginCall call) {
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AppWidgetManager m = AppWidgetManager.getInstance(getContext());
            ok = m != null && m.isRequestPinAppWidgetSupported();
        }
        JSObject r = new JSObject();
        r.put("supported", ok);
        call.resolve(r);
    }

    /** Hiện hộp thoại "Thêm vào màn hình chính" của launcher cho widget Lịch Việt. */
    @PluginMethod
    public void pin(PluginCall call) {
        JSObject r = new JSObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            r.put("requested", false);
            call.resolve(r);
            return;
        }
        Context ctx = getContext();
        boolean ok;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            ok = m != null && m.isRequestPinAppWidgetSupported()
                && m.requestPinAppWidget(new ComponentName(ctx, "clock".equals(call.getString("kind")) ? LichClockWidget.class : LichWidget.class), null, null);
        } catch (Exception e) {
            ok = false;
        }
        r.put("requested", ok);
        call.resolve(r);
    }

    /** Số widget Lịch / Đồng hồ đang đặt trên màn hình chính (để Cài đặt xem trước đúng widget đang dùng). */
    @PluginMethod
    public void installed(PluginCall call) {
        Context ctx = getContext();
        JSObject r = new JSObject();
        int list = 0, clock = 0;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(ctx);
            if (m != null) {
                list = m.getAppWidgetIds(new ComponentName(ctx, LichWidget.class)).length;
                clock = m.getAppWidgetIds(new ComponentName(ctx, LichClockWidget.class)).length;
            }
        } catch (Exception ignored) { }
        r.put("list", list);
        r.put("clock", clock);
        call.resolve(r);
    }

    /** Mở trang quyền của app (Xiaomi: màn hình quyền MIUI/HyperOS có mục "Lối tắt màn hình chính"). */
    @PluginMethod
    public void openPermissions(PluginCall call) {
        Context ctx = getContext();
        Intent xiaomi = new Intent("miui.intent.action.APP_PERM_EDITOR")
            .putExtra("extra_pkgname", ctx.getPackageName())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(xiaomi);
        } catch (Exception e) {
            Intent std = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { ctx.startActivity(std); } catch (Exception ignored) { }
        }
        call.resolve();
    }

    /** Widget được bấm: báo app trang cần mở (giữ lại tới khi app kịp nghe, lúc app vừa khởi động). */
    void openRoute(String route) {
        JSObject r = new JSObject();
        r.put("route", route);
        notifyListeners("open", r, true);
    }

    /** Mở cài đặt Vị trí của máy (khi Vị trí đang tắt). */
    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            getContext().startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) { }
        call.resolve();
    }

    /** Lấy lại thời tiết ngay (app đang mở, ví dụ vừa bật Vị trí). */
    @PluginMethod
    public void refreshWeather(PluginCall call) {
        Weather.refresh(getContext(), true, true, null);
        call.resolve();
    }

    /** Thời tiết trên widget: đã có quyền vị trí chưa, dữ liệu đang hiện (nếu có). */
    @PluginMethod
    public void weatherStatus(PluginCall call) {
        call.resolve(weatherJson());
    }

    /** Xin quyền vị trí (chính xác, để ra đúng phường / xã) cho thời tiết; đã có thì lấy thời tiết mới luôn. */
    @PluginMethod
    public void requestLocation(PluginCall call) {
        if (Weather.hasPrecise(getContext())) {
            Weather.refresh(getContext(), true, true, null);
            call.resolve(weatherJson());
            return;
        }
        requestPermissionForAlias("location", call, "locationResult");
    }

    @PermissionCallback
    private void locationResult(PluginCall call) {
        if (Weather.hasPermission(getContext())) Weather.refresh(getContext(), true, true, null);
        call.resolve(weatherJson());
    }

    private JSObject weatherJson() {
        JSObject r = new JSObject();
        r.put("granted", Weather.hasPermission(getContext()));
        r.put("precise", Weather.hasPrecise(getContext()));
        r.put("locOn", Weather.locationOn(getContext()));
        r.put("src", Weather.source(getContext()));
        r.put("locErr", getContext().getSharedPreferences(Weather.PREFS, Context.MODE_PRIVATE).getString("locErr", ""));
        r.put("widget", Weather.wanted(getContext()));
        Weather.Now w = Weather.current(getContext());
        if (w != null) {
            r.put("temp", w.temp);
            r.put("label", Weather.label(w.code));
            r.put("place", w.place);
        }
        return r;
    }
}
