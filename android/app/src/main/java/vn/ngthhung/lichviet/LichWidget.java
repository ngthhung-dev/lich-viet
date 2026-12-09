package vn.ngthhung.lichviet;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;
import android.graphics.Shader;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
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
 * Widget màn hình chính (cỡ lớn): ngày dương/âm, ngày lễ, ngày nhớ và nhắc nhở sắp tới.
 * Ngày tháng tự tính trên máy; danh sách việc do app gửi qua plugin LichWidget (lưu trong SharedPreferences).
 */
public class LichWidget extends AppWidgetProvider {
    static final String PREFS = "lich_widget";
    static final String KEY = "payload";
    static final String[] WEEKDAYS = {"Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"};
    static final String[] WD_SHORT = {"CN", "T2", "T3", "T4", "T5", "T6", "T7"};
    static final int ROWS = 20;

    /** Cỡ nhỏ chỉ hiện ngày; lớp con ghi đè. */
    protected boolean large() { return true; }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, large(), mgr.getAppWidgetOptions(id)));
        scheduleMidnight(ctx);
        Weather.refresh(ctx, false, false, null);
    }

    /** Người dùng kéo đổi khung widget: vẽ lại nền theo kích thước mới. */
    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        mgr.updateAppWidget(id, build(ctx, large(), opts));
    }

    /** Vẽ lại mọi widget (gọi khi app gửi dữ liệu mới hoặc qua ngày). */
    static void updateAll(Context ctx) {
        YearIcon.apply(ctx);
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichWidget.class))) mgr.updateAppWidget(id, build(ctx, true, mgr.getAppWidgetOptions(id)));
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichClockWidget.class))) mgr.updateAppWidget(id, LichClockWidget.build(ctx, id, mgr.getAppWidgetOptions(id)));
        scheduleMidnight(ctx);
        Weather.refresh(ctx, false, false, null);
    }

    /** Hẹn vẽ lại ngay sau nửa đêm để đổi sang ngày mới. */
    static void scheduleMidnight(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_MONTH, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 30);
        Intent i = new Intent(ctx, LichWidgetTick.class);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.setAndAllowWhileIdle(AlarmManager.RTC, c.getTimeInMillis(), pi);
    }

    static RemoteViews build(Context ctx, boolean large, Bundle opts) {
        String pkg = ctx.getPackageName();
        Calendar now = Calendar.getInstance();
        int d = now.get(Calendar.DAY_OF_MONTH), m = now.get(Calendar.MONTH) + 1, y = now.get(Calendar.YEAR);
        int[] l = LunarCalc.solarToLunar(d, m, y);
        String lunar = l[0] + "/" + l[1] + (l[3] == 1 ? " nhuận" : "") + " " + LunarCalc.yearCanChi(l[2]);
        String weekday = WEEKDAYS[now.get(Calendar.DAY_OF_WEEK) - 1];

        JSONObject payload = null;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String s = sp.getString(KEY, null);
            if (s != null) payload = new JSONObject(s);
        } catch (Exception ignored) { }
        Style st = Style.of(ctx, payload);

        // Kích thước khung (dp) theo hướng dọc màn hình.
        float wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        float hDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        if (wDp < 40) wDp = large ? 300 : 150;
        if (hDp < 40) hDp = large ? 220 : 150;
        float dens = Math.min(2f, ctx.getResources().getDisplayMetrics().density);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // Ẩn danh sách sắp tới: dùng bản khung cao vừa nội dung (không chừa vùng trống phía dưới).
        RemoteViews v = new RemoteViews(pkg, st.shows("list") ? R.layout.widget_large : R.layout.widget_large_short);
        v.setOnClickPendingIntent(R.id.w_card, pi);
        v.setInt(R.id.w_bg_img, "setColorFilter", st.bg | 0xFF000000);
        v.setInt(R.id.w_bg_img, "setImageAlpha", Color.alpha(st.bg));
        v.removeAllViews(R.id.w_parts);

        String today = String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
        String nowHm = String.format(Locale.US, "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE));
        int pad = st.compact ? 1 : 3;

        // Ngày lễ hôm nay
        String hol = "";
        if (payload != null) {
            JSONArray names = payload.optJSONObject("holidays") != null ? payload.optJSONObject("holidays").optJSONArray(today) : null;
            if (names != null) {
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < names.length(); i++) { if (i > 0) sb.append(" · "); sb.append(names.optString(i)); }
                hol = sb.toString();
            }
        }

        // Các phần sẽ hiện, theo thứ tự đã chọn (để biết phần đầu nằm ở trên / dưới cùng mà bo góc).
        List<String> parts = new ArrayList<>();
        for (String p : st.order) {
            if (!st.shows(p)) continue;
            if (p.equals("hol") && hol.isEmpty()) continue;
            if (p.equals("list") && st.rows == 0) continue;
            parts.add(p);
        }

        for (int pi2 = 0; pi2 < parts.size(); pi2++) {
            String part = parts.get(pi2);
            if (part.equals("head")) {
                // Giống widget Windows: trái dương lịch (thứ · Hôm nay, số ngày lớn, tháng năm), thời tiết,
                // phải âm lịch (số ngày âm vàng, tháng âm, năm can chi, can chi tháng, can chi ngày).
                boolean top = st.dayPos.equals("top"), right = st.dayPos.equals("right");
                RemoteViews hv = new RemoteViews(pkg, top ? R.layout.widget_part_head_top : right ? R.layout.widget_part_head_r : R.layout.widget_part_head);
                hv.setTextViewText(R.id.w_weekday, weekday + " · Hôm nay");
                hv.setTextViewText(R.id.w_day, String.valueOf(d));
                hv.setTextViewText(R.id.w_month, "Tháng " + m + " Năm " + y);
                hv.setTextViewText(R.id.w_lnum, String.valueOf(l[0]));
                hv.setTextViewText(R.id.w_lmonth, "Tháng " + LunarCalc.MONTHS[l[1] - 1] + (l[3] == 1 ? " nhuận" : ""));
                hv.setTextViewText(R.id.w_lyear, "Năm " + LunarCalc.yearCanChi(l[2]));
                text(hv, R.id.w_weekday, st.wd, 1f, 12.5f, st.scale);
                text(hv, R.id.w_day, st.day, 1f, 46, st.scale);
                text(hv, R.id.w_month, st.my, 1f, 13, st.scale);
                text(hv, R.id.w_lnum, st.lunar, 1f, top ? 22 : 36, st.scale);
                text(hv, R.id.w_lmonth, st.lunarSub, 1f, 13, st.scale);
                text(hv, R.id.w_lyear, st.lunarSub, 1f, 12, st.scale);
                // Số ngày dương lớn căn giữa dòng ngắn hơn trong hai dòng kề nó (như widget Windows).
                if (!top) {
                    List<Float> ws = new ArrayList<>();
                    if (st.shows("weekday")) ws.add(textWidth(ctx, weekday + " · Hôm nay", 12.5f * st.scale, true));
                    if (st.shows("month")) ws.add(textWidth(ctx, "Tháng " + m + " Năm " + y, 13 * st.scale, true));
                    if (!ws.isEmpty()) {
                        float off = Math.max(0, (java.util.Collections.min(ws) - textWidth(ctx, String.valueOf(d), 46 * st.scale, true)) / 2);
                        int o = Math.round(off);
                        hv.setViewPadding(R.id.w_day, right ? 0 : o, 0, right ? o : 0, 0);
                    }
                }
                boolean solar = st.shows("weekday") || st.shows("day") || st.shows("month");
                boolean lunarOn = st.shows("lunar");
                show(hv, R.id.w_weekday, st.shows("weekday"));
                show(hv, R.id.w_day, st.shows("day"));
                show(hv, R.id.w_month, st.shows("month"));
                for (int id : new int[]{R.id.w_lnum, R.id.w_lmonth, R.id.w_lyear}) show(hv, id, lunarOn);
                show(hv, R.id.w_date_col, solar);
                show(hv, R.id.w_lunar_col, lunarOn);
                // Thời tiết giữa dương lịch và âm lịch (như widget Windows); mưa / tuyết thì có hạt rơi trên nền.
                Weather.Now wx = st.shows("weather") ? Weather.current(ctx) : null;
                show(hv, R.id.w_wx, wx != null);
                if (wx != null) {
                    String kind = Weather.kind(wx.code);
                    hv.setImageViewResource(R.id.w_wx_ico, Weather.icon(kind, wx.day));
                    hv.setTextViewText(R.id.w_wx_temp, Math.round(wx.temp) + "°");
                    String lb = Weather.label(wx.code);
                    hv.setTextViewText(R.id.w_wx_label, lb);
                    String place = Weather.shortPlace(wx.place);
                    hv.setTextViewText(R.id.w_wx_place, place);
                    show(hv, R.id.w_wx_place_row, !place.isEmpty());
                    tint(hv, R.id.w_wx_pin, st.wx);
                    boolean hl = !Double.isNaN(wx.hi) && !Double.isNaN(wx.lo);
                    hv.setTextViewText(R.id.w_wx_hl, hl ? "↓" + Math.round(wx.lo) + "°  ↑" + Math.round(wx.hi) + "°" : "");
                    show(hv, R.id.w_wx_hl, hl);
                    hv.setContentDescription(R.id.w_wx, (place.isEmpty() ? "" : place + " · ") + lb + " " + Math.round(wx.temp) + " độ"
                        + (hl ? ", cao nhất " + Math.round(wx.hi) + ", thấp nhất " + Math.round(wx.lo) : ""));
                    text(hv, R.id.w_wx_temp, st.wxTemp, 1f, top ? 16 : 19, st.scale);
                    text(hv, R.id.w_wx_label, st.wxLabel, 1f, top ? 12 : 10.5f, st.scale);
                    text(hv, R.id.w_wx_hl, st.wxHL, 1f, top ? 12 : 10.5f, st.scale);
                    text(hv, R.id.w_wx_place, st.wx, 1f, top ? 12 : 10.5f, st.scale);
                    float icoDp = (top ? 28 : 34) * st.scale;
                    if (Build.VERSION.SDK_INT >= 31) {
                        hv.setViewLayoutWidth(R.id.w_wx_ico, icoDp, TypedValue.COMPLEX_UNIT_DIP);
                        hv.setViewLayoutHeight(R.id.w_wx_ico, icoDp * 1.1f, TypedValue.COMPLEX_UNIT_DIP);
                    }
                    int fx = Weather.effect(wx.code);
                    if (fx != 0) hv.addView(R.id.w_fx, new RemoteViews(pkg, fx));
                }
                int vp = st.compact ? 8 : 12;
                float den = ctx.getResources().getDisplayMetrics().density;
                int px14 = Math.round((st.compact ? 12 : 14) * den), pxv = Math.round(vp * den);
                hv.setViewPadding(R.id.w_head_box, px14, pxv, px14, pxv);
                float headDp = headHeightDp(st, top, wx != null);
                hv.setImageViewBitmap(R.id.w_head_img, gradient(wDp, headDp, dens, st.head1, st.head2, pi2 == 0, pi2 == parts.size() - 1));
                // Bấm ngày dương / âm (và phần trống của phần đầu): mở trang Lịch hôm nay; bấm thời tiết: app thời tiết của máy.
                PendingIntent dayPi = openPi(ctx, "day");
                hv.setOnClickPendingIntent(R.id.w_head_box, dayPi);
                hv.setOnClickPendingIntent(R.id.w_date_col, dayPi);
                hv.setOnClickPendingIntent(R.id.w_lunar_col, dayPi);
                if (wx != null) hv.setOnClickPendingIntent(R.id.w_wx, weatherPi(ctx, wx));
                v.addView(R.id.w_parts, hv);
            } else if (part.equals("hol")) {
                RemoteViews hv = new RemoteViews(pkg, R.layout.widget_part_hol);
                hv.setTextViewText(R.id.w_hol, hol);
                text(hv, R.id.w_hol, st.holLine, 1f, 13, st.scale);
                ticker(ctx, hv, R.id.w_hol, R.id.w_hol_mq, true, hol, 13 * st.scale, st.holLine,
                    (wDp - 28) * ctx.getResources().getDisplayMetrics().density);
                PendingIntent dayPi = openPi(ctx, "day");
                hv.setOnClickPendingIntent(R.id.w_hol, dayPi);
                hv.setOnClickPendingIntent(R.id.w_hol_mq, dayPi);
                v.addView(R.id.w_parts, hv);
            } else {
                addList(ctx, v, st, payload, today, nowHm, now, pad, wDp);
            }
        }
        return v;
    }

    /** Địa chỉ trang trong app khi bấm widget: lichviet://open/day[/YYYY-MM-DD] | events | notes (MainActivity chuyển cho app). */
    static final String ROUTE = "lichviet://open/";

    static PendingIntent openPi(Context ctx, String route) {
        Intent i = new Intent(ctx, MainActivity.class).setData(Uri.parse(ROUTE + route))
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** App thời tiết có sẵn của máy (Xiaomi, Samsung, Oppo, vivo, Huawei, ...); không có thì tìm "thời tiết <nơi>" trên trình duyệt. */
    private static final String[] WEATHER_APPS = {
        "com.miui.weather2", "com.sec.android.daemonapp", "com.coloros.weather2", "com.oplus.weather", "com.vivo.weather",
        "com.huawei.android.totemweather", "com.hihonor.android.totemweather", "net.oneplus.weather", "com.asus.weathertime",
        "com.transsion.weather", "com.motorola.weather", "com.google.android.apps.weather",
    };

    static PendingIntent weatherPi(Context ctx, Weather.Now wx) {
        Intent i = null;
        for (String p : WEATHER_APPS) {
            i = ctx.getPackageManager().getLaunchIntentForPackage(p);
            if (i != null) break;
        }
        if (i == null) {
            String q = ("thời tiết " + (wx.place == null ? "" : wx.place)).trim();
            i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(q)));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Tiêu đề + các dòng việc sắp tới: từ hôm nay trở đi, việc lặp chỉ lấy lần gần nhất chưa qua giờ. */
    private static void addList(Context ctx, RemoteViews v, Style st, JSONObject payload, String today, String nowHm, Calendar now, int padDp, float wDp) {
        String pkg = ctx.getPackageName();
        if (st.shows("title")) {
            RemoteViews t = new RemoteViews(pkg, R.layout.widget_part_title);
            text(t, R.id.w_sec, st.title, 1f, 11, st.scale);
            v.addView(R.id.w_parts, t);
        }
        // Android 12+: danh sách cuộn được trong khung widget (như widget Windows khi khung cố định): đúng số dòng người dùng chọn.
        boolean scroll = Build.VERSION.SDK_INT >= 31;
        List<JSONObject> rows = new ArrayList<>();
        if (payload != null) {
            JSONArray items = payload.optJSONArray("items");
            Set<String> seen = new HashSet<>();
            for (int i = 0; items != null && i < items.length() && rows.size() < Math.min(ROWS, st.rows); i++) {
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
        }
        if (rows.isEmpty()) {
            RemoteViews e = new RemoteViews(pkg, R.layout.widget_part_empty);
            text(e, R.id.w_empty, st.muted, 1f, 12, st.scale);
            v.addView(R.id.w_parts, e);
        }
        float density = ctx.getResources().getDisplayMetrics().density;
        int px14 = Math.round(14 * density), pv = Math.round(padDp * density);
        List<RemoteViews> built = new ArrayList<>();
        List<String> routes = new ArrayList<>();
        for (JSONObject it : rows) {
            // Widget hẹp: tách 2 dòng để nội dung có đủ chỗ (chữ chạy không bị bó trong 1–2 chữ).
            boolean narrow = wDp < 230;
            RemoteViews r = new RemoteViews(pkg, narrow ? R.layout.widget_part_row2 : R.layout.widget_part_row);
            r.setViewPadding(R.id.w_row, px14, pv, px14, pv);
            String date = it.optString("date");
            r.setTextViewText(R.id.w_when, whenLabel(date, today, now));
            text(r, R.id.w_when, date.equals(today) ? st.accent : st.when, 1f, 12, st.scale);
            if (Build.VERSION.SDK_INT >= 31 && !narrow) r.setViewLayoutWidth(R.id.w_when, 62 * st.scale, TypedValue.COMPLEX_UNIT_DIP);
            show(r, R.id.w_when, st.shows("when"));
            String kind = it.optString("kind");
            kindIcon(r, kind, !it.optString("time", "").isEmpty(), "event".equals(kind) ? st.event : "holiday".equals(kind) ? st.hol : st.note, st.scale);
            show(r, R.id.w_dot, st.shows("icon"));
            r.setTextViewText(R.id.w_label, it.optString("label"));
            text(r, R.id.w_label, st.textOf(kind), 1f, 14, st.scale);
            String extra = it.optString("time", "");
            if (extra.isEmpty() && it.has("lunar")) extra = it.optString("lunar") + " âm";
            r.setTextViewText(R.id.w_time, extra);
            text(r, R.id.w_time, st.time, 1f, 12, st.scale);
            show(r, R.id.w_time, st.shows("time") && !extra.isEmpty());
            // Bề rộng còn lại cho nội dung (px), trừ lề, cột ngày, chấm và giờ.
            float avail = (wDp - 28) * density;
            if (!narrow) {
            if (st.shows("when")) avail -= 62 * st.scale * density;
            if (st.shows("icon")) avail -= (14 * st.scale + 6) * density;
            if (st.shows("time") && !extra.isEmpty()) avail -= textWidth(ctx, extra, 12 * st.scale, false) + 6 * density;
            }
            ticker(ctx, r, R.id.w_label, R.id.w_label_mq, false, it.optString("label"), 14 * st.scale, st.textOf(kind), avail);
            // Bấm dòng: ngày nhớ -> trang Ngày quan trọng; ngày lễ -> trang Lịch tại ngày đó; còn lại -> trang Nhắc nhở.
            String route = "event".equals(kind) ? "events" : "holiday".equals(kind) ? "day/" + date : "notes";
            routes.add(route);
            if (!scroll) r.setOnClickPendingIntent(R.id.w_row, openPi(ctx, route));
            built.add(r);
        }
        if (scroll && !built.isEmpty()) {
            RemoteViews lv = new RemoteViews(pkg, R.layout.widget_part_list);
            RemoteViews.RemoteCollectionItems.Builder b = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(3);
            long n = 0;
            for (int k = 0; k < built.size(); k++) {
                RemoteViews r = built.get(k);
                r.setOnClickFillInIntent(R.id.w_row, new Intent().setData(Uri.parse(ROUTE + routes.get(k))));
                b.addItem(n++, r);
            }
            b.addItem(n, new RemoteViews(pkg, R.layout.widget_part_space));
            RemoteViews.RemoteCollectionItems items = b.build();
            // Bấm một dòng thì mở app tới trang của dòng đó (mẫu intent phải cho phép điền thêm địa chỉ trang).
            Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            v.addView(R.id.w_parts, lv);
            // Adapter phải gắn ở RemoteViews gốc (gắn trong view lồng sẽ báo "chỉ dùng cho AppWidget").
            v.setRemoteAdapter(R.id.w_list, items);
            v.setPendingIntentTemplate(R.id.w_list, PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
            return;
        }
        for (RemoteViews r : built) v.addView(R.id.w_parts, r);
        v.addView(R.id.w_parts, new RemoteViews(pkg, R.layout.widget_part_space));
    }

    /** Bề rộng (px) của chữ ở cỡ sp. */
    static float textWidth(Context ctx, String s, float sp, boolean bold) {
        android.text.TextPaint p = new android.text.TextPaint(Paint.ANTI_ALIAS_FLAG);
        p.setTextSize(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, ctx.getResources().getDisplayMetrics()));
        if (bold) p.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        return p.measureText(s);
    }

    /** Các mức thời gian một vòng chữ chạy (giây), khớp res/anim/w_mq_*.xml và layout widget_mq_*. */
    private static final int[] MQ_SEC = {3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 21, 24, 28, 32, 37, 43, 50};
    private static final int[] MQ_N = {R.layout.widget_mq_n0, R.layout.widget_mq_n1, R.layout.widget_mq_n2, R.layout.widget_mq_n3, R.layout.widget_mq_n4, R.layout.widget_mq_n5, R.layout.widget_mq_n6, R.layout.widget_mq_n7, R.layout.widget_mq_n8, R.layout.widget_mq_n9, R.layout.widget_mq_n10, R.layout.widget_mq_n11, R.layout.widget_mq_n12, R.layout.widget_mq_n13, R.layout.widget_mq_n14, R.layout.widget_mq_n15, R.layout.widget_mq_n16, R.layout.widget_mq_n17, R.layout.widget_mq_n18};
    private static final int[] MQ_B = {R.layout.widget_mq_b0, R.layout.widget_mq_b1, R.layout.widget_mq_b2, R.layout.widget_mq_b3, R.layout.widget_mq_b4, R.layout.widget_mq_b5, R.layout.widget_mq_b6, R.layout.widget_mq_b7, R.layout.widget_mq_b8, R.layout.widget_mq_b9, R.layout.widget_mq_b10, R.layout.widget_mq_b11, R.layout.widget_mq_b12, R.layout.widget_mq_b13, R.layout.widget_mq_b14, R.layout.widget_mq_b15, R.layout.widget_mq_b16, R.layout.widget_mq_b17, R.layout.widget_mq_b18};

    /**
     * Chữ chạy cho dòng dài hơn khung, giống widget Windows: trôi mượt ~28dp/giây, đứng 1 giây đầu vòng, lặp mãi.
     * Widget Android không cho marquee; dùng layoutAnimation lặp vô hạn trượt khung w_mq_box sang trái đúng
     * -100% bề rộng của nó (= chữ + khoảng cách), nên vòng sau nối liền vòng trước. Hệ thống tự vẽ từng khung hình.
     * Tốc độ chọn theo mức thời gian gần nhất. Cần Android 12+ (đặt bề rộng từ xa); máy cũ giữ dấu "…".
     */
    static void ticker(Context ctx, RemoteViews v, int textId, int boxId, boolean bold, String s, float sp, int color, float availPx) {
        if (Build.VERSION.SDK_INT < 31) return;
        // Dòng trong danh sách cuộn được dùng lại cho dòng khác: xoá chữ chạy cũ và trả về chữ tĩnh trước,
        // nếu không chữ chạy của dòng trước chồng lên (addView cộng dồn, ô chữ tĩnh còn bị ẩn).
        v.removeAllViews(boxId);
        show(v, boxId, false);
        show(v, textId, true);
        s = java.text.Normalizer.normalize(s == null ? "" : s, java.text.Normalizer.Form.NFC);
        float dens = ctx.getResources().getDisplayMetrics().density;
        availPx -= 2 * dens;
        if (availPx <= 0 || textWidth(ctx, s, sp, bold) <= availPx) return;
        String gap = "   ";
        float period = textWidth(ctx, s + gap, sp, bold);
        float full = textWidth(ctx, s + gap + s, sp, bold) + 4 * dens;
        float sec = period / dens / 28f;
        int k = 0;
        for (int i = 1; i < MQ_SEC.length; i++) if (Math.abs(MQ_SEC[i] - sec) < Math.abs(MQ_SEC[k] - sec)) k = i;
        RemoteViews t = new RemoteViews(ctx.getPackageName(), bold ? MQ_B[k] : MQ_N[k]);
        t.setTextViewText(R.id.w_tick, s + gap + s);
        text(t, R.id.w_tick, color, 1f, sp, 1f);
        t.setViewLayoutWidth(R.id.w_mq_box, period, TypedValue.COMPLEX_UNIT_PX);
        t.setViewLayoutWidth(R.id.w_tick, full, TypedValue.COMPLEX_UNIT_PX);
        v.addView(boxId, t);
        show(v, textId, false);
        show(v, boxId, true);
    }

    /** Icon theo loại như widget Windows: ngày nhớ = sao, ngày lễ = cờ, nhắc nhở có giờ = chuông, ghi chú = tờ giấy. */
    /** Tô màu ảnh trắng (icon) kèm độ trong suốt của màu. */
    static void tint(RemoteViews r, int id, int color) {
        r.setInt(id, "setColorFilter", color | 0xFF000000);
        r.setInt(id, "setImageAlpha", Color.alpha(color));
    }

    static void kindIcon(RemoteViews r, String kind, boolean timed, int color, float scale) {
        r.setImageViewResource(R.id.w_dot, "event".equals(kind) ? R.drawable.wi_star : "holiday".equals(kind) ? R.drawable.wi_flag
            : timed ? R.drawable.wi_bell : R.drawable.wi_note);
        tint(r, R.id.w_dot, color);
        if (Build.VERSION.SDK_INT >= 31) {
            r.setViewLayoutWidth(R.id.w_dot, 14 * scale, TypedValue.COMPLEX_UNIT_DIP);
            r.setViewLayoutHeight(R.id.w_dot, 14 * scale, TypedValue.COMPLEX_UNIT_DIP);
        }
    }

    static void show(RemoteViews v, int id, boolean on) {
        v.setViewVisibility(id, on ? View.VISIBLE : View.GONE);
    }

    /** Ước lượng chiều cao phần đầu (dp) để vẽ ảnh nền đúng tỉ lệ. */
    private static float headHeightDp(Style st, boolean top, boolean wx) {
        float solar = (st.shows("weekday") ? 18 : 0) + (st.shows("day") ? 52 : 0) + (st.shows("month") ? 18 : 0);
        if (wx) solar = top ? solar + 38 : Math.max(solar, 14 + 38 + 15 + 15);
        float lunar = st.shows("lunar") ? (top ? 30 : 36 + 23 + 17) : 0;
        float pad = st.compact ? 16 : 24;
        return pad + (top ? solar + (lunar > 0 ? 7 + lunar : 0) : Math.max(solar, lunar)) * st.scale;
    }

    /** Màu (nhân thêm độ đậm) và cỡ chữ (sp, nhân tỉ lệ) cho một TextView. */
    static void text(RemoteViews v, int id, int color, float alphaMul, float sp, float scale) {
        int a = Math.round(Color.alpha(color) * alphaMul);
        v.setTextColor(id, (color & 0xFFFFFF) | (a << 24));
        v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp * scale);
    }

    /** Ảnh nền chuyển màu bo góc 18dp (trên / dưới tùy vị trí); vẽ theo kích thước khung để góc không bị méo khi giãn. */
    static Bitmap gradient(float wDp, float hDp, float dens, int c1, int c2, boolean roundTop, boolean roundBottom) {
        int w = Math.max(8, Math.round(wDp * dens)), h = Math.max(8, Math.round(hDp * dens));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean all = roundTop && roundBottom;
        p.setShader(new LinearGradient(0, 0, w, all ? h : h * 0.4f, c1, c2, Shader.TileMode.CLAMP));
        float r = 18 * dens;
        cv.drawRoundRect(new RectF(0, 0, w, h), r, r, p);
        // Tô lại thành góc vuông ở phía không bo (chế độ SRC để không cộng dồn độ đậm).
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC));
        if (!roundTop) cv.drawRect(0, 0, w, h / 2f, p);
        if (!roundBottom) cv.drawRect(0, h / 2f, w, h, p);
        return b;
    }

    /** Màu và kích thước widget do app gửi (theo chế độ Sáng / Tối); thiếu thì dùng màu mặc định. */
    static final class Style {
        int bg, head1, head2, headText, text, muted, accent, event, hol, note;
        /** Giờ, ngày âm, chữ thời tiết, tiêu đề (Sắp tới / ngày), dòng ngày lễ hôm nay: app gửi sẵn (mặc định theo màu khác). */
        int clock, lunar, wx, title, holLine;
        /** Màu riêng từng phần tử (mặc định theo màu chung: chữ phần đầu, chữ thời tiết, chữ chính, chữ phụ). */
        int wd, day, my, lunarSub, wxTemp, wxLabel, wxHL, when, time, textEvent, textHol, textNote;
        float scale = 1f;
        int rows = 5;
        String[] order = {"head", "hol", "list"};
        Set<String> hide = new HashSet<>();
        String dayPos = "left";
        boolean compact;

        boolean shows(String k) { return !hide.contains(k); }
        /** Màu tên mục theo loại (ngày nhớ / ngày lễ / nhắc nhở). */
        int textOf(String kind) { return "event".equals(kind) ? textEvent : "holiday".equals(kind) ? textHol : textNote; }
        /** Màu theo màu khác khi app bản cũ chưa gửi. */
        void fill() {
            clock = wd = day = my = lunarSub = wx = headText;
            wxTemp = wxLabel = wxHL = wx;
            title = when = time = muted;
            textEvent = textHol = textNote = text;
            holLine = hol;
        }
        /** Widget Đồng hồ: thành phần ẩn (clock, date, lunar, weather, hol, list, count, icon, time). */
        Set<String> ckHide = new HashSet<>();
        boolean ckShows(String k) { return !ckHide.contains(k); }

        static Style of(Context ctx, JSONObject payload) {
            Resources r = ctx.getResources();
            Style s = new Style();
            s.bg = r.getColor(R.color.w_bg, null);
            s.head1 = r.getColor(R.color.w_head1, null);
            s.head2 = r.getColor(R.color.w_head2, null);
            s.headText = Color.WHITE;
            s.text = r.getColor(R.color.w_text, null);
            s.muted = r.getColor(R.color.w_muted, null);
            s.accent = r.getColor(R.color.w_accent, null);
            s.event = r.getColor(R.color.w_event, null);
            s.hol = r.getColor(R.color.w_hol, null);
            s.note = r.getColor(R.color.w_note, null);
            s.lunar = 0xFFFCD34D;
            JSONObject o = payload != null ? payload.optJSONObject("style") : null;
            if (o == null) { s.fill(); return s; }
            String theme = o.optString("theme", "auto");
            boolean night = "dark".equals(theme) || (!"light".equals(theme)
                && (r.getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
            JSONObject c = o.optJSONObject(night ? "dark" : "light");
            if (c != null) {
                s.bg = col(c, "bg", s.bg);
                s.head1 = col(c, "head1", s.head1);
                s.head2 = col(c, "head2", s.head2);
                s.headText = col(c, "headText", s.headText);
                s.text = col(c, "text", s.text);
                s.muted = col(c, "muted", s.muted);
                s.accent = col(c, "accent", s.accent);
                s.event = col(c, "event", s.event);
                s.hol = col(c, "hol", s.hol);
                s.note = col(c, "note", s.note);
                s.fill();
                s.clock = col(c, "clock", s.clock);
                s.lunar = col(c, "lunar", s.lunar);
                s.wx = col(c, "wx", s.wx);
                s.title = col(c, "title", s.title);
                s.holLine = col(c, "holLine", s.holLine);
                s.wd = col(c, "wd", s.wd);
                s.day = col(c, "day", s.day);
                s.my = col(c, "my", s.my);
                s.lunarSub = col(c, "lunarSub", s.lunarSub);
                s.wxTemp = col(c, "wxTemp", s.wx);
                s.wxLabel = col(c, "wxLabel", s.wx);
                s.wxHL = col(c, "wxHL", s.wx);
                s.when = col(c, "when", s.when);
                s.time = col(c, "time", s.time);
                s.textEvent = col(c, "textEvent", s.textEvent);
                s.textHol = col(c, "textHol", s.textHol);
                s.textNote = col(c, "textNote", s.textNote);
            } else s.fill();
            s.scale = (float) Math.max(0.8, Math.min(1.5, o.optDouble("scale", 1)));
            s.rows = Math.max(0, Math.min(ROWS, o.optInt("rows", 5)));
            JSONObject lay = o.optJSONObject("layout");
            if (lay != null) {
                JSONArray ord = lay.optJSONArray("order");
                if (ord != null && ord.length() == 3) s.order = new String[]{ord.optString(0), ord.optString(1), ord.optString(2)};
                JSONArray hd = lay.optJSONArray("hide");
                for (int i = 0; hd != null && i < hd.length(); i++) s.hide.add(hd.optString(i));
                s.dayPos = lay.optString("dayPos", "left");
                s.compact = lay.optBoolean("compact", false);
            }
            JSONObject ck = o.optJSONObject("clockLayout");
            JSONArray ch = ck != null ? ck.optJSONArray("hide") : null;
            for (int i = 0; ch != null && i < ch.length(); i++) s.ckHide.add(ch.optString(i));
            return s;
        }

        /** '#rrggbbaa' -> ARGB của Android. */
        static int col(JSONObject c, String k, int def) {
            String v = c.optString(k, "");
            if (!v.matches("#[0-9a-fA-F]{8}")) return def;
            long n = Long.parseLong(v.substring(1), 16);
            return (int) (((n & 0xFF) << 24) | (n >>> 8));
        }
    }

    static String whenLabel(String date, String today, Calendar now) {
        try {
            String[] p = date.split("-");
            int y = Integer.parseInt(p[0]), m = Integer.parseInt(p[1]), d = Integer.parseInt(p[2]);
            long diff = LunarCalc.jdFromDate(d, m, y)
                - LunarCalc.jdFromDate(now.get(Calendar.DAY_OF_MONTH), now.get(Calendar.MONTH) + 1, now.get(Calendar.YEAR));
            if (diff == 0) return "Hôm nay";
            if (diff == 1) return "Ngày mai";
            Calendar c = Calendar.getInstance();
            c.set(y, m - 1, d);
            return WD_SHORT[c.get(Calendar.DAY_OF_WEEK) - 1] + " " + d + "/" + m;
        } catch (Exception e) {
            return date;
        }
    }
}
