package vn.ngthhung.lichviet;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.AlarmClock;
import android.util.TypedValue;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Widget "Đồng hồ, thời tiết và lịch": đồng hồ chạy (TextClock, hệ thống tự cập nhật nên không tốn pin),
 * ngày dương + âm, thời tiết, ngày lễ hôm nay và việc sắp tới gom theo ngày (tiêu đề ngày + đếm ngược, icon theo loại).
 * Dùng chung dữ liệu, màu và số dòng với widget Lịch Việt kia (LichWidget).
 */
public class LichClockWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, id, mgr.getAppWidgetOptions(id)));
        LichWidget.scheduleMidnight(ctx);
        Weather.refresh(ctx, false, false, null);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        mgr.updateAppWidget(id, build(ctx, id, opts));
    }

    static RemoteViews build(Context ctx, int widgetId, Bundle opts) {
        String pkg = ctx.getPackageName();
        Calendar now = Calendar.getInstance();
        int d = now.get(Calendar.DAY_OF_MONTH), m = now.get(Calendar.MONTH) + 1, y = now.get(Calendar.YEAR);
        int[] l = LunarCalc.solarToLunar(d, m, y);

        JSONObject payload = null;
        try {
            String s = ctx.getSharedPreferences(LichWidget.PREFS, Context.MODE_PRIVATE).getString(LichWidget.KEY, null);
            if (s != null) payload = new JSONObject(s);
        } catch (Exception ignored) { }
        LichWidget.Style st = LichWidget.Style.of(ctx, payload);
        float wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        if (wDp < 40) wDp = 300;
        float den = ctx.getResources().getDisplayMetrics().density;

        // Ẩn danh sách: dùng bản khung cao vừa nội dung (không chừa vùng trống phía dưới).
        RemoteViews v = new RemoteViews(pkg, st.ckShows("list") ? R.layout.widget_clock : R.layout.widget_clock_short);
        v.setInt(R.id.w_bg_img, "setColorFilter", st.bg | 0xFF000000);
        v.setInt(R.id.w_bg_img, "setImageAlpha", Color.alpha(st.bg));
        v.setOnClickPendingIntent(R.id.w_card, LichWidget.openPi(ctx, "day"));

        // Phần đầu: nền chuyển màu theo theme (màu Phần đầu ở Cài đặt → Màu sắc → Widget), bo góc trên như widget Lịch.
        float leftDp = (st.ckShows("clock") ? 46 * 1.2f : 0) + (st.ckShows("date") ? 4 + 19 : 0) + (st.ckShows("lunar") ? 17 : 0);
        float headDp = 28 + Math.max(leftDp, st.ckShows("weather") ? 16 + 38 + 16 + 16 : 0) * st.scale;
        v.setImageViewBitmap(R.id.w_ck_head_img, LichWidget.gradient(wDp, headDp, Math.min(2f, den), st.head1, st.head2, true, false));

        // Đồng hồ + ngày dương / âm
        LichWidget.text(v, R.id.w_ck_clock, st.clock, 1f, 46, st.scale);
        v.setTextViewText(R.id.w_ck_date, LichWidget.WEEKDAYS[now.get(Calendar.DAY_OF_WEEK) - 1] + ", " + p2(d) + "/" + p2(m) + "/" + y);
        LichWidget.text(v, R.id.w_ck_date, st.my, 1f, 14, st.scale);
        v.setTextViewText(R.id.w_ck_lunar, p2(l[0]) + "/" + p2(l[1]) + (l[3] == 1 ? " nhuận" : "") + " Năm " + LunarCalc.yearCanChi(l[2]));
        LichWidget.text(v, R.id.w_ck_lunar, st.lunar, 1f, 12.5f, st.scale); // vàng như số ngày âm của widget Lịch
        v.setOnClickPendingIntent(R.id.w_ck_date_col, LichWidget.openPi(ctx, "day"));
        v.setOnClickPendingIntent(R.id.w_ck_clock, clockPi(ctx));
        // Ẩn / hiện theo Cài đặt → Bố trí widget → Widget Đồng hồ.
        boolean leftOn = st.ckShows("clock") || st.ckShows("date") || st.ckShows("lunar");
        LichWidget.show(v, R.id.w_ck_clock, st.ckShows("clock"));
        LichWidget.show(v, R.id.w_ck_date, st.ckShows("date"));
        LichWidget.show(v, R.id.w_ck_lunar, st.ckShows("lunar"));
        LichWidget.show(v, R.id.w_ck_date_col, leftOn);

        // Thời tiết
        Weather.Now wx = st.ckShows("weather") ? Weather.current(ctx) : null;
        LichWidget.show(v, R.id.w_ck_headbox, leftOn || wx != null);
        LichWidget.show(v, R.id.w_ck_wx, wx != null);
        v.removeAllViews(R.id.w_fx); // khung cũ được dùng lại: không xóa thì hạt mưa cộng dồn mỗi lần cập nhật
        if (wx != null) {
            v.setImageViewResource(R.id.w_ck_ico, Weather.icon(Weather.kind(wx.code), wx.day));
            v.setTextViewText(R.id.w_ck_temp, Math.round(wx.temp) + "°");
            LichWidget.text(v, R.id.w_ck_temp, st.wxTemp, 1f, 26, st.scale);
            String lb = Weather.label(wx.code);
            v.setTextViewText(R.id.w_ck_label, lb);
            LichWidget.text(v, R.id.w_ck_label, st.wxLabel, 0.85f, 12, st.scale);
            String place = Weather.shortPlace(wx.place);
            v.setTextViewText(R.id.w_ck_place, place);
            LichWidget.text(v, R.id.w_ck_place, st.wx, 0.85f, 12, st.scale);
            LichWidget.show(v, R.id.w_ck_place_row, !place.isEmpty());
            LichWidget.tint(v, R.id.w_ck_pin, st.wx);
            boolean hl = !Double.isNaN(wx.hi) && !Double.isNaN(wx.lo);
            v.setTextViewText(R.id.w_ck_hl, hl ? "↓" + Math.round(wx.lo) + "°  ↑" + Math.round(wx.hi) + "°" : "");
            LichWidget.text(v, R.id.w_ck_hl, st.wxHL, 0.85f, 12, st.scale);
            LichWidget.show(v, R.id.w_ck_hl, hl);
            if (Build.VERSION.SDK_INT >= 31) {
                v.setViewLayoutWidth(R.id.w_ck_ico, 36 * st.scale, TypedValue.COMPLEX_UNIT_DIP);
                v.setViewLayoutHeight(R.id.w_ck_ico, 38 * st.scale, TypedValue.COMPLEX_UNIT_DIP);
            }
            // Mưa / tuyết: hạt rơi trên nền phần đầu như widget Lịch.
            int fx = Weather.effect(wx.code);
            if (fx != 0) v.addView(R.id.w_fx, new RemoteViews(pkg, fx));
            v.setContentDescription(R.id.w_ck_wx, (place.isEmpty() ? "" : place + " · ") + lb + " " + Math.round(wx.temp) + " độ");
            v.setOnClickPendingIntent(R.id.w_ck_wx, LichWidget.weatherPi(ctx, wx));
        }

        String today = String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
        String nowHm = String.format(Locale.US, "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE));

        // Ngày lễ hôm nay
        String hol = "";
        JSONObject hols = payload != null ? payload.optJSONObject("holidays") : null;
        JSONArray names = hols != null ? hols.optJSONArray(today) : null;
        for (int i = 0; names != null && i < names.length(); i++) hol += (i > 0 ? " · " : "") + names.optString(i);
        v.setTextViewText(R.id.w_ck_hol, hol);
        LichWidget.text(v, R.id.w_ck_hol, st.holLine, 1f, 13, st.scale);
        LichWidget.show(v, R.id.w_ck_hol, !hol.isEmpty() && st.ckShows("hol"));
        boolean listOn = st.ckShows("list");

        // Việc sắp tới: như widget kia (từ hôm nay, việc lặp chỉ lần gần nhất chưa qua giờ), đúng số dòng đã chọn.
        List<JSONObject> rows = new ArrayList<>();
        JSONArray items = payload != null ? payload.optJSONArray("items") : null;
        Set<String> seen = new HashSet<>();
        int max = listOn ? Math.max(1, st.rows) : 0;
        for (int i = 0; items != null && i < items.length() && rows.size() < max; i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            String date = it.optString("date");
            if (date.compareTo(today) < 0) continue;
            String time = it.optString("time", "");
            if (it.optBoolean("rep") && date.equals(today) && !time.isEmpty() && time.compareTo(nowHm) < 0) continue;
            String id = it.optString("id", "");
            if (!id.isEmpty() && !seen.add(id)) continue;
            rows.add(it);
        }

        List<RemoteViews> built = new ArrayList<>();
        List<String> routes = new ArrayList<>();
        String lastDate = null;
        for (JSONObject it : rows) {
            String date = it.optString("date");
            if (!date.equals(lastDate)) {
                lastDate = date;
                RemoteViews h = new RemoteViews(pkg, R.layout.widget_clock_day);
                h.setTextViewText(R.id.w_ck_day, dayTitle(date, now, st.ckShows("count")));
                LichWidget.text(h, R.id.w_ck_day, date.equals(today) ? st.accent : st.title, 1f, 11.5f, st.scale);
                built.add(h);
                routes.add("day/" + date);
            }
            String kind = it.optString("kind");
            RemoteViews r = new RemoteViews(pkg, R.layout.widget_clock_row);
            int color = "event".equals(kind) ? st.event : "holiday".equals(kind) ? st.hol : st.note;
            LichWidget.kindIcon(r, kind, !it.optString("time", "").isEmpty(), color, st.scale);
            LichWidget.show(r, R.id.w_dot, st.ckShows("icon"));
            String label = it.optString("label");
            r.setTextViewText(R.id.w_label, label);
            LichWidget.text(r, R.id.w_label, st.textOf(kind), 1f, 14, st.scale);
            String extra = it.optString("time", "");
            if (extra.isEmpty() && it.has("lunar")) extra = it.optString("lunar") + " âm";
            r.setTextViewText(R.id.w_time, extra);
            LichWidget.text(r, R.id.w_time, st.time, 1f, 12, st.scale);
            if (!st.ckShows("time")) extra = "";
            LichWidget.show(r, R.id.w_time, !extra.isEmpty());
            // Bề rộng cho nội dung: trừ lề 2 bên, icon loại việc và giờ.
            float avail = (wDp - 32 - (st.ckShows("icon") ? 14 * st.scale + 8 : 0)) * den;
            if (!extra.isEmpty()) avail -= LichWidget.textWidth(ctx, extra, 12 * st.scale, false) + 8 * den;
            LichWidget.ticker(ctx, r, R.id.w_label, R.id.w_label_mq, false, label, 14 * st.scale, st.textOf(kind), avail);
            built.add(r);
            routes.add("event".equals(kind) ? "events" : "holiday".equals(kind) ? "day/" + date : "notes");
        }
        if (built.isEmpty() && listOn) {
            RemoteViews e = new RemoteViews(pkg, R.layout.widget_part_empty);
            LichWidget.text(e, R.id.w_empty, st.muted, 1f, 12, st.scale);
            built.add(e);
            routes.add("notes");
        }

        if (!listOn) {
            LichWidget.show(v, R.id.w_ck_list, false);
            LichWidget.show(v, R.id.w_ck_items, false);
        } else if (Build.VERSION.SDK_INT >= 31) {
            // Launcher dùng lại khung cũ khi cập nhật: phải bật lại rõ ràng (đã tắt danh sách rồi bật lại vẫn ẩn).
            LichWidget.show(v, R.id.w_ck_list, true);
            LichWidget.show(v, R.id.w_ck_items, false);
            // Android 12+: danh sách cuộn được trong khung; bấm dòng mở đúng trang.
            RemoteViews.RemoteCollectionItems.Builder b = new RemoteViews.RemoteCollectionItems.Builder()
                .setHasStableIds(true).setViewTypeCount(4);
            for (int k = 0; k < built.size(); k++) {
                RemoteViews r = built.get(k);
                int target = k < routes.size() ? rootId(r) : 0;
                if (target != 0) r.setOnClickFillInIntent(target, new Intent().setData(Uri.parse(LichWidget.ROUTE + routes.get(k))));
                b.addItem(k, r);
            }
            b.addItem(built.size(), new RemoteViews(pkg, R.layout.widget_part_space));
            v.setRemoteAdapter(R.id.w_ck_list, b.build());
            Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            v.setPendingIntentTemplate(R.id.w_ck_list, PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
        } else {
            LichWidget.show(v, R.id.w_ck_list, false);
            LichWidget.show(v, R.id.w_ck_items, true);
            v.removeAllViews(R.id.w_ck_items);
            for (int k = 0; k < built.size(); k++) {
                RemoteViews r = built.get(k);
                int target = rootId(r);
                if (target != 0) r.setOnClickPendingIntent(target, LichWidget.openPi(ctx, routes.get(k)));
                v.addView(R.id.w_ck_items, r);
            }
        }
        return v;
    }

    /** Phần bấm được của một mục danh sách (tiêu đề ngày, dòng việc, dòng trống). */
    private static int rootId(RemoteViews r) {
        int layout = r.getLayoutId();
        if (layout == R.layout.widget_clock_day) return R.id.w_ck_day;
        if (layout == R.layout.widget_clock_row) return R.id.w_row;
        if (layout == R.layout.widget_part_empty) return R.id.w_empty;
        return 0;
    }

    /** "Hôm nay", "Ngày mai", "T6 11/12 · còn 3 ngày". */
    /** Số nhỏ hơn 10 thêm số 0 phía trước (8 -> 08). */
    private static String p2(int n) { return n < 10 ? "0" + n : String.valueOf(n); }

    private static String dayTitle(String date, Calendar now, boolean count) {
        try {
            String[] p = date.split("-");
            int y = Integer.parseInt(p[0]), m = Integer.parseInt(p[1]), d = Integer.parseInt(p[2]);
            long diff = LunarCalc.jdFromDate(d, m, y)
                - LunarCalc.jdFromDate(now.get(Calendar.DAY_OF_MONTH), now.get(Calendar.MONTH) + 1, now.get(Calendar.YEAR));
            if (diff == 0) return "Hôm nay";
            if (diff == 1) return "Ngày mai";
            Calendar c = Calendar.getInstance();
            c.set(y, m - 1, d);
            return LichWidget.WD_SHORT[c.get(Calendar.DAY_OF_WEEK) - 1] + " " + p2(d) + "/" + p2(m) + (y != now.get(Calendar.YEAR) ? "/" + y : "")
                + (count ? " · còn " + diff + " ngày" : "");
        } catch (Exception e) {
            return date;
        }
    }

    /** Bấm đồng hồ: mở ứng dụng Đồng hồ của máy (danh sách báo thức). */
    /** App Đồng hồ của các hãng (Xiaomi/HyperOS dùng com.android.deskclock, không nhận ACTION_SHOW_ALARMS từ app khác). */
    private static final String[] CLOCK_APPS = {
        "com.android.deskclock", "com.google.android.deskclock", "com.sec.android.app.clockpackage",
        "com.coloros.alarmclock", "com.oplus.alarmclock", "com.android.BBKClock", "com.vivo.alarmclock",
        "com.huawei.deskclock", "com.hihonor.deskclock", "com.oneplus.deskclock", "com.asus.deskclock",
        "com.transsion.deskclock", "com.motorola.deskclock",
    };

    private static PendingIntent clockPi(Context ctx) {
        android.content.pm.PackageManager pm = ctx.getPackageManager();
        Intent i = null;
        for (String p : CLOCK_APPS) {
            i = pm.getLaunchIntentForPackage(p);
            if (i != null) break;
        }
        if (i == null) {
            Intent a = new Intent(AlarmClock.ACTION_SHOW_ALARMS);
            if (a.resolveActivity(pm) != null) i = a;
        }
        if (i == null) i = new Intent(ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, 3, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
