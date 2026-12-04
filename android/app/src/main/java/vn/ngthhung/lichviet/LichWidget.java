package vn.ngthhung.lichviet;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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
    private static final int ROWS = 5;
    private static final int[] ROW_IDS = {R.id.w_row1, R.id.w_row2, R.id.w_row3, R.id.w_row4, R.id.w_row5};
    private static final int[] WHEN_IDS = {R.id.w_when1, R.id.w_when2, R.id.w_when3, R.id.w_when4, R.id.w_when5};
    private static final int[] DOT_IDS = {R.id.w_dot1, R.id.w_dot2, R.id.w_dot3, R.id.w_dot4, R.id.w_dot5};
    private static final int[] LABEL_IDS = {R.id.w_label1, R.id.w_label2, R.id.w_label3, R.id.w_label4, R.id.w_label5};
    private static final int[] TIME_IDS = {R.id.w_time1, R.id.w_time2, R.id.w_time3, R.id.w_time4, R.id.w_time5};

    /** Cỡ nhỏ chỉ hiện ngày; lớp con ghi đè. */
    protected boolean large() { return true; }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx, large()));
        scheduleMidnight(ctx);
    }

    /** Vẽ lại mọi widget (gọi khi app gửi dữ liệu mới hoặc qua ngày). */
    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichWidget.class))) mgr.updateAppWidget(id, build(ctx, true));
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, LichWidgetSmall.class))) mgr.updateAppWidget(id, build(ctx, false));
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

    static RemoteViews build(Context ctx, boolean large) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), large ? R.layout.widget_large : R.layout.widget_small);
        Calendar now = Calendar.getInstance();
        int d = now.get(Calendar.DAY_OF_MONTH), m = now.get(Calendar.MONTH) + 1, y = now.get(Calendar.YEAR);
        int[] l = LunarCalc.solarToLunar(d, m, y);
        String lunar = l[0] + "/" + l[1] + (l[3] == 1 ? " nhuận" : "") + " " + LunarCalc.yearCanChi(l[2]);

        v.setTextViewText(R.id.w_day, String.valueOf(d));
        v.setTextViewText(R.id.w_weekday, WEEKDAYS[now.get(Calendar.DAY_OF_WEEK) - 1]);
        v.setTextViewText(R.id.w_month, "Tháng " + m + ", " + y);
        v.setTextViewText(R.id.w_lunar, "Âm lịch " + lunar);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.w_root, pi);

        if (!large) return v;

        v.setTextViewText(R.id.w_canchi, "Ngày " + LunarCalc.dayCanChi(d, m, y));
        String today = String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
        String nowHm = String.format(Locale.US, "%02d:%02d", now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE));
        JSONObject payload = null;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String s = sp.getString(KEY, null);
            if (s != null) payload = new JSONObject(s);
        } catch (Exception ignored) { }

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
        List<JSONObject> rows = new ArrayList<>();
        if (payload != null) {
            JSONArray items = payload.optJSONArray("items");
            Set<String> seen = new HashSet<>();
            for (int i = 0; items != null && i < items.length() && rows.size() < ROWS; i++) {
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
            v.setTextViewText(WHEN_IDS[i], whenLabel(it.optString("date"), today, now));
            String kind = it.optString("kind");
            int color = ctx.getResources().getColor(
                "event".equals(kind) ? R.color.w_event : "holiday".equals(kind) ? R.color.w_hol : R.color.w_note, null);
            v.setTextColor(DOT_IDS[i], color);
            v.setTextViewText(LABEL_IDS[i], it.optString("label"));
            String extra = it.optString("time", "");
            if (extra.isEmpty() && it.has("lunar")) extra = it.optString("lunar") + " âm";
            v.setTextViewText(TIME_IDS[i], extra);
        }
        return v;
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
