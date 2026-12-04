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
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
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
 * Widget màn hình chính (cỡ lớn): ngày dương/âm, ngày lễ, ngày nhớ và ghi chú sắp tới.
 * Ngày tháng tự tính trên máy; danh sách việc do app gửi qua plugin LichWidget (lưu trong SharedPreferences).
 */
public class LichWidget extends AppWidgetProvider {
    static final String PREFS = "lich_widget";
    static final String KEY = "payload";
    private static final String[] WEEKDAYS = {"Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"};
    private static final String[] WD_SHORT = {"CN", "T2", "T3", "T4", "T5", "T6", "T7"};
    private static final int ROWS = 8;
    private static final int[] ROW_IDS = {R.id.w_row1, R.id.w_row2, R.id.w_row3, R.id.w_row4, R.id.w_row5, R.id.w_row6, R.id.w_row7, R.id.w_row8};
    private static final int[] WHEN_IDS = {R.id.w_when1, R.id.w_when2, R.id.w_when3, R.id.w_when4, R.id.w_when5, R.id.w_when6, R.id.w_when7, R.id.w_when8};
    private static final int[] DOT_IDS = {R.id.w_dot1, R.id.w_dot2, R.id.w_dot3, R.id.w_dot4, R.id.w_dot5, R.id.w_dot6, R.id.w_dot7, R.id.w_dot8};
    private static final int[] LABEL_IDS = {R.id.w_label1, R.id.w_label2, R.id.w_label3, R.id.w_label4, R.id.w_label5, R.id.w_label6, R.id.w_label7, R.id.w_label8};
    private static final int[] TIME_IDS = {R.id.w_time1, R.id.w_time2, R.id.w_time3, R.id.w_time4, R.id.w_time5, R.id.w_time6, R.id.w_time7, R.id.w_time8};

    /** Cỡ nhỏ chỉ hiện ngày; lớp con ghi đè. */
    protected boolean large() { return true; }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, large(), mgr.getAppWidgetOptions(id)));
        scheduleMidnight(ctx);
    }

    /** Người dùng kéo đổi khung widget: vẽ lại nền theo kích thước mới. */
    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        mgr.updateAppWidget(id, build(ctx, large(), opts));
    }

    /** Vẽ lại mọi widget (gọi khi app gửi dữ liệu mới hoặc qua ngày). */
    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichWidget.class))) mgr.updateAppWidget(id, build(ctx, true, mgr.getAppWidgetOptions(id)));
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichWidgetSmall.class))) mgr.updateAppWidget(id, build(ctx, false, mgr.getAppWidgetOptions(id)));
        scheduleMidnight(ctx);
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
        RemoteViews v = new RemoteViews(ctx.getPackageName(), large ? R.layout.widget_large : R.layout.widget_small);
        Calendar now = Calendar.getInstance();
        int d = now.get(Calendar.DAY_OF_MONTH), m = now.get(Calendar.MONTH) + 1, y = now.get(Calendar.YEAR);
        int[] l = LunarCalc.solarToLunar(d, m, y);
        String lunar = l[0] + "/" + l[1] + (l[3] == 1 ? " nhuận" : "") + " " + LunarCalc.yearCanChi(l[2]);

        JSONObject payload = null;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String s = sp.getString(KEY, null);
            if (s != null) payload = new JSONObject(s);
        } catch (Exception ignored) { }
        Style st = Style.of(ctx, payload);

        v.setTextViewText(R.id.w_day, String.valueOf(d));
        v.setTextViewText(R.id.w_weekday, WEEKDAYS[now.get(Calendar.DAY_OF_WEEK) - 1]);
        v.setTextViewText(R.id.w_month, "Tháng " + m + ", " + y);
        v.setTextViewText(R.id.w_lunar, "Âm lịch " + lunar);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.w_root, pi);

        // Kích thước khung (dp) theo hướng dọc màn hình.
        float wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        float hDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        if (wDp < 40) wDp = large ? 300 : 150;
        if (hDp < 40) hDp = large ? 220 : 150;
        float dens = Math.min(2f, ctx.getResources().getDisplayMetrics().density);

        // Phần chữ ngày hôm nay
        text(v, R.id.w_weekday, st.headText, 1f, large ? 15 : 14, st.scale);
        text(v, R.id.w_day, st.headText, 1f, large ? 40 : 44, st.scale);
        text(v, R.id.w_month, st.headText, 0.93f, 12, st.scale);
        text(v, R.id.w_lunar, st.headText, 1f, 12, st.scale);

        if (!large) {
            v.setImageViewBitmap(R.id.w_head_img, gradient(wDp, hDp, dens, st.head1, st.head2, true));
            return v;
        }

        float headDp = 20 + 70 * st.scale;
        v.setImageViewBitmap(R.id.w_head_img, gradient(wDp, headDp, dens, st.head1, st.head2, false));
        v.setInt(R.id.w_bg_img, "setColorFilter", st.bg | 0xFF000000);
        v.setInt(R.id.w_bg_img, "setImageAlpha", Color.alpha(st.bg));
        text(v, R.id.w_canchi, st.headText, 0.8f, 12, st.scale);
        text(v, R.id.w_hol, st.hol, 1f, 13, st.scale);
        text(v, R.id.w_sec, st.muted, 1f, 11, st.scale);
        text(v, R.id.w_empty, st.muted, 1f, 12, st.scale);

        v.setTextViewText(R.id.w_canchi, "Ngày " + LunarCalc.dayCanChi(d, m, y));
        String today = String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
        String nowHm = String.format(Locale.US, "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE));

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
        v.setTextViewText(R.id.w_hol, hol);
        v.setViewVisibility(R.id.w_hol, hol.isEmpty() ? View.GONE : View.VISIBLE);

        // Việc sắp tới: từ hôm nay trở đi, việc lặp chỉ lấy lần gần nhất chưa qua giờ.
        int max = Math.min(ROWS, st.rows);
        v.setViewVisibility(R.id.w_sec, max > 0 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.w_list, max > 0 ? View.VISIBLE : View.GONE);
        List<JSONObject> rows = new ArrayList<>();
        if (payload != null) {
            JSONArray items = payload.optJSONArray("items");
            Set<String> seen = new HashSet<>();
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
        }
        v.setViewVisibility(R.id.w_empty, rows.isEmpty() ? View.VISIBLE : View.GONE);
        for (int i = 0; i < ROWS; i++) {
            if (i >= rows.size()) { v.setViewVisibility(ROW_IDS[i], View.GONE); continue; }
            JSONObject it = rows.get(i);
            v.setViewVisibility(ROW_IDS[i], View.VISIBLE);
            String date = it.optString("date");
            v.setTextViewText(WHEN_IDS[i], whenLabel(date, today, now));
            text(v, WHEN_IDS[i], date.equals(today) ? st.accent : st.muted, 1f, 12, st.scale);
            if (Build.VERSION.SDK_INT >= 31) v.setViewLayoutWidth(WHEN_IDS[i], 62 * st.scale, TypedValue.COMPLEX_UNIT_DIP);
            String kind = it.optString("kind");
            text(v, DOT_IDS[i], "event".equals(kind) ? st.event : "holiday".equals(kind) ? st.hol : st.note, 1f, 10, st.scale);
            v.setTextViewText(LABEL_IDS[i], it.optString("label"));
            text(v, LABEL_IDS[i], st.text, 1f, 14, st.scale);
            String extra = it.optString("time", "");
            if (extra.isEmpty() && it.has("lunar")) extra = it.optString("lunar") + " âm";
            v.setTextViewText(TIME_IDS[i], extra);
            text(v, TIME_IDS[i], st.muted, 1f, 12, st.scale);
        }
        return v;
    }

    /** Màu (nhân thêm độ đậm) và cỡ chữ (sp, nhân tỉ lệ) cho một TextView. */
    private static void text(RemoteViews v, int id, int color, float alphaMul, float sp, float scale) {
        int a = Math.round(Color.alpha(color) * alphaMul);
        v.setTextColor(id, (color & 0xFFFFFF) | (a << 24));
        v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp * scale);
    }

    /** Ảnh nền chuyển màu bo góc 18dp; vẽ theo kích thước khung để góc không bị méo khi giãn. */
    private static Bitmap gradient(float wDp, float hDp, float dens, int c1, int c2, boolean allCorners) {
        int w = Math.max(8, Math.round(wDp * dens)), h = Math.max(8, Math.round(hDp * dens));
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new LinearGradient(0, 0, w, allCorners ? h : h * 0.4f, c1, c2, Shader.TileMode.CLAMP));
        float r = 18 * dens;
        cv.drawRoundRect(new RectF(0, 0, w, h), r, r, p);
        if (!allCorners) {
            // Chỉ bo hai góc trên: tô lại nửa dưới thành góc vuông (dùng chế độ SRC để không cộng dồn độ đậm).
            p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC));
            cv.drawRect(0, h / 2f, w, h, p);
        }
        return b;
    }

    /** Màu và kích thước widget do app gửi (theo chế độ Sáng / Tối); thiếu thì dùng màu mặc định. */
    static final class Style {
        int bg, head1, head2, headText, text, muted, accent, event, hol, note;
        float scale = 1f;
        int rows = 5;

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
            JSONObject o = payload != null ? payload.optJSONObject("style") : null;
            if (o == null) return s;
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
            }
            s.scale = (float) Math.max(0.8, Math.min(1.5, o.optDouble("scale", 1)));
            s.rows = Math.max(0, Math.min(ROWS, o.optInt("rows", 5)));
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

    private static String whenLabel(String date, String today, Calendar now) {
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
