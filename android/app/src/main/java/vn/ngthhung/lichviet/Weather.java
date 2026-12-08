package vn.ngthhung.lichviet;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Thời tiết cho widget: vị trí (quyền vị trí gần đúng của máy, không có thì đoán theo IP) rồi hỏi Open-Meteo.
 * Kết quả lưu trong SharedPreferences "lich_weather"; widget đọc ra để vẽ. Cập nhật 30 phút một lần
 * (báo thức không chính xác, gửi vào LichWidgetTick), khi vẽ lại widget và khi mở app.
 * Ẩn mục Thời tiết (hoặc cả phần đầu) trong bố trí widget thì không gọi mạng nữa.
 */
final class Weather {
    static final String PREFS = "lich_weather";
    static final String ACTION = "vn.ngthhung.lichviet.WEATHER";
    private static final long REFRESH_MS = 30 * 60_000L;
    private static final long RETRY_MS = 10 * 60_000L;
    private static final long LOCATE_MS = 3 * 3600_000L;
    /** Dữ liệu cũ quá 3 giờ thì widget không hiện. */
    static final long FRESH_MS = 3 * 3600_000L;

    private static final AtomicBoolean busy = new AtomicBoolean(false);

    private Weather() { }

    /** Dữ liệu đang lưu (null nếu chưa có hoặc đã quá cũ). */
    static final class Now {
        double temp;
        int code;
        boolean day;
        /** Cao nhất / thấp nhất trong ngày (NaN nếu chưa có). */
        double hi = Double.NaN, lo = Double.NaN;
        String place;
    }

    static Now current(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long at = sp.getLong("at", 0);
        if (at == 0 || System.currentTimeMillis() - at > FRESH_MS) return null;
        Now n = new Now();
        n.temp = Double.longBitsToDouble(sp.getLong("temp", 0));
        n.code = sp.getInt("code", 3);
        n.day = sp.getBoolean("day", true);
        n.place = sp.getString("place", "");
        if (sp.contains("hi") && sp.contains("lo")) {
            n.hi = Double.longBitsToDouble(sp.getLong("hi", 0));
            n.lo = Double.longBitsToDouble(sp.getLong("lo", 0));
        }
        return n;
    }

    /** Widget có đang đặt trên màn hình chính và có hiện thời tiết không. */
    static boolean wanted(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return false;
        // Widget "Đồng hồ & lịch" luôn hiện thời tiết.
        if (mgr.getAppWidgetIds(new ComponentName(ctx, LichClockWidget.class)).length > 0) return true;
        if (mgr.getAppWidgetIds(new ComponentName(ctx, LichWidget.class)).length == 0) return false;
        try {
            String s = ctx.getSharedPreferences(LichWidget.PREFS, Context.MODE_PRIVATE).getString(LichWidget.KEY, null);
            if (s == null) return true;
            JSONObject st = new JSONObject(s).optJSONObject("style");
            JSONObject lay = st != null ? st.optJSONObject("layout") : null;
            JSONArray hide = lay != null ? lay.optJSONArray("hide") : null;
            for (int i = 0; hide != null && i < hide.length(); i++) {
                String k = hide.optString(i);
                if (k.equals("weather") || k.equals("head")) return false;
            }
        } catch (Exception ignored) { }
        return true;
    }

    /** Có quyền vị trí chính xác (Android 12+ người dùng có thể chỉ cho vị trí gần đúng ~2 km). */
    static boolean hasPrecise(Context ctx) {
        return ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** Vị trí (định vị) của máy đang bật không. */
    static boolean locationOn(Context ctx) {
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return false;
        if (Build.VERSION.SDK_INT >= 28) return lm.isLocationEnabled();
        try { return lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) || lm.isProviderEnabled(LocationManager.GPS_PROVIDER); } catch (Exception e) { return false; }
    }

    /** Nguồn vị trí đang dùng: "device" (định vị của máy), "ip" (đoán theo mạng) hoặc "" (chưa có). */
    static String source(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("src", "");
    }

    static boolean hasPermission(Context ctx) {
        return ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /**
     * Cập nhật nếu dữ liệu đã cũ (gọi thoải mái: tự bỏ qua khi còn mới, đang chạy, hoặc widget không cần).
     * foreground = app đang mở: được lấy vị trí mới (Android không cho app nền hỏi vị trí).
     * done chạy trên luồng nền sau khi xong (kể cả khi bỏ qua).
     */
    static void refresh(Context ctx, boolean foreground, boolean force, Runnable done) {
        Context app = ctx.getApplicationContext();
        if (!wanted(app)) { cancel(app); if (done != null) done.run(); return; }
        schedule(app);
        SharedPreferences sp = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        // Dữ liệu bản cũ chưa có cao / thấp trong ngày thì cũng lấy lại.
        boolean stale = (now - sp.getLong("at", 0) > REFRESH_MS - 60_000L || !sp.contains("hi")) && now - sp.getLong("tried", 0) > RETRY_MS;
        // App đang mở + có quyền: định vị lại khi vị trí cũ quá 15 phút hoặc mới chỉ đoán theo IP.
        boolean relocate = foreground && hasPermission(app)
            && (now - sp.getLong("locAt", 0) > 15 * 60_000L || !"device".equals(sp.getString("src", "")) || sp.getInt("placeV", 0) < 3);
        if (!(force || stale || relocate) || !busy.compareAndSet(false, true)) { if (done != null) done.run(); return; }
        new Thread(() -> {
            try {
                fetch(app, foreground);
                LichWidget.updateAll(app);
            } catch (Exception e) {
                android.util.Log.w("LichWeather", "Không lấy được thời tiết: " + e);
            } finally {
                busy.set(false);
                if (done != null) done.run();
            }
        }, "lich-weather").start();
    }

    private static void fetch(Context ctx, boolean foreground) throws Exception {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        sp.edit().putLong("tried", now).apply();
        double lat = Double.longBitsToDouble(sp.getLong("lat", 0)), lon = Double.longBitsToDouble(sp.getLong("lon", 0));
        String place = sp.getString("place", "");
        String src = sp.getString("src", "");
        long locAt = sp.getLong("locAt", 0);
        boolean have = locAt > 0;

        Location fix = hasPermission(ctx) ? deviceLocation(ctx, foreground) : null;
        // Lý do chưa có vị trí của máy (thẻ Widget trong app hiện cho người dùng biết).
        sp.edit().putString("locErr", !hasPermission(ctx) ? "noperm" : !locationOn(ctx) ? "off" : fix == null ? (foreground ? "nofix" : "bg") : "").apply();
        // Đi quá ~300 m (hoặc chưa có tên nơi) thì hỏi lại tên phường / xã.
        // placeV < 3: tên nơi lưu từ bản cũ (theo tỉnh / thành, hoặc Geocoder của máy), hỏi lại để ra phường / xã.
        if (fix != null && (!have || !"device".equals(src) || place.isEmpty() || sp.getInt("placeV", 0) < 3
                || distanceKm(lat, lon, fix.getLatitude(), fix.getLongitude()) > 0.3)) {
            lat = fix.getLatitude();
            lon = fix.getLongitude();
            place = placeName(ctx, lat, lon);
            src = "device";
            locAt = now;
            have = true;
        } else if (fix != null) {
            locAt = now;
        } else if (!have || (!"device".equals(src) && now - locAt > LOCATE_MS) || ("device".equals(src) && !hasPermission(ctx))) {
            // Không có quyền vị trí: đoán theo địa chỉ IP (độ chính xác cỡ thành phố).
            JSONObject j = new JSONObject(get("https://ipwho.is/?fields=success,latitude,longitude,city"));
            if (j.optBoolean("success", true) && j.has("latitude")) {
                lat = j.getDouble("latitude");
                lon = j.getDouble("longitude");
                place = j.optString("city", "");
                src = "ip";
                locAt = now;
                have = true;
            }
        }
        if (!have) return;
        sp.edit().putLong("lat", Double.doubleToLongBits(lat)).putLong("lon", Double.doubleToLongBits(lon))
            .putString("place", place).putString("src", src).putLong("locAt", locAt).putInt("placeV", 3).apply();

        String url = String.format(Locale.US,
            "https://api.open-meteo.com/v1/forecast?latitude=%.3f&longitude=%.3f&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto", lat, lon);
        JSONObject j = new JSONObject(get(url));
        JSONObject c = j.getJSONObject("current");
        SharedPreferences.Editor ed = sp.edit();
        JSONObject d = j.optJSONObject("daily");
        JSONArray hi = d != null ? d.optJSONArray("temperature_2m_max") : null, lo = d != null ? d.optJSONArray("temperature_2m_min") : null;
        if (hi != null && lo != null && hi.length() > 0 && lo.length() > 0 && !hi.isNull(0) && !lo.isNull(0)) {
            ed.putLong("hi", Double.doubleToLongBits(hi.getDouble(0))).putLong("lo", Double.doubleToLongBits(lo.getDouble(0)));
        } else {
            ed.remove("hi").remove("lo");
        }
        ed.putLong("temp", Double.doubleToLongBits(c.getDouble("temperature_2m")))
            .putInt("code", c.getInt("weather_code")).putBoolean("day", c.optInt("is_day", 1) == 1)
            .putLong("at", System.currentTimeMillis()).apply();
    }

    /** Vị trí của máy: lấy mới (app đang mở, Android 11+) hoặc vị trí gần nhất máy đã biết (nếu còn mới, đủ chính xác). */
    @SuppressWarnings("MissingPermission")
    private static Location deviceLocation(Context ctx, boolean foreground) {
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return null;
        Location best = null;
        try {
            for (String p : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
        } catch (Exception ignored) { }
        boolean old = best == null || System.currentTimeMillis() - best.getTime() > 10 * 60_000L
            || (best.hasAccuracy() && best.getAccuracy() > 500);
        if (foreground && old && Build.VERSION.SDK_INT >= 30) {
            // Thử lần lượt: bộ định vị gộp (GPS + Wi-Fi + trạm, cần quyền chính xác), mạng, GPS; nguồn nào ra vị trí trước thì dùng.
            // (Một số máy như Xiaomi: nguồn gộp / mạng có khi không trả về gì -> không được dừng ở nguồn đầu tiên.)
            List<String> provs = new java.util.ArrayList<>();
            if (Build.VERSION.SDK_INT >= 31 && hasPrecise(ctx)) provs.add(LocationManager.FUSED_PROVIDER);
            provs.add(LocationManager.NETWORK_PROVIDER);
            provs.add(LocationManager.GPS_PROVIDER);
            for (String prov : provs) {
                boolean on;
                try { on = lm.isProviderEnabled(prov); } catch (Exception e) { on = false; }
                if (!on) continue;
                CountDownLatch latch = new CountDownLatch(1);
                AtomicReference<Location> got = new AtomicReference<>();
                try {
                    lm.getCurrentLocation(prov, null, Runnable::run, (l) -> { got.set(l); latch.countDown(); });
                    latch.await(LocationManager.GPS_PROVIDER.equals(prov) ? 20 : 10, TimeUnit.SECONDS);
                } catch (Exception ignored) { }
                if (got.get() != null) { best = got.get(); break; }
            }
        }
        return best;
    }

    /** Tên nơi gần nhất theo tọa độ, tiếng Việt: phường / xã, rồi quận / huyện, cuối cùng tỉnh / thành. */
    @SuppressWarnings("deprecation")
    private static String placeName(Context ctx, double lat, double lon) {
        // Cùng nguồn với bản Windows (bigdatacloud, dữ liệu phường / xã sau sáp nhập); lỗi mạng thì dùng Geocoder của máy.
        try {
            JSONObject j = new JSONObject(get(String.format(Locale.US,
                "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=%.5f&longitude=%.5f&localityLanguage=vi", lat, lon)));
            JSONObject info = j.optJSONObject("localityInfo");
            JSONArray adm = info != null ? info.optJSONArray("administrative") : null;
            String best = "";
            int lvl = 4;
            for (int i = 0; adm != null && i < adm.length(); i++) {
                JSONObject a = adm.optJSONObject(i);
                if (a == null) continue;
                String n = a.optString("name", "");
                int l = a.optInt("adminLevel", 0);
                if (!n.isEmpty() && l > lvl) { lvl = l; best = n; }
            }
            if (best.isEmpty()) best = j.optString("locality", "");
            if (best.isEmpty()) best = j.optString("city", "");
            if (!best.isEmpty()) return best;
        } catch (Exception ignored) { }
        return geocoderName(ctx, lat, lon);
    }

    @SuppressWarnings("deprecation")
    private static String geocoderName(Context ctx, double lat, double lon) {
        try {
            if (!Geocoder.isPresent()) return "";
            List<Address> a = new Geocoder(ctx, new Locale("vi", "VN")).getFromLocation(lat, lon, 1);
            if (a == null || a.isEmpty()) return "";
            Address x = a.get(0);
            String s = x.getSubLocality();
            if (s == null || s.isEmpty()) s = x.getLocality();
            if (s == null || s.isEmpty()) s = x.getSubAdminArea();
            if (s == null || s.isEmpty()) s = x.getAdminArea();
            return s == null ? "" : s;
        } catch (Exception e) {
            return "";
        }
    }

    private static double distanceKm(double a1, double o1, double a2, double o2) {
        float[] r = new float[1];
        Location.distanceBetween(a1, o1, a2, o2, r);
        return r[0] / 1000.0;
    }

    private static String get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(8000);
        c.setRequestProperty("Accept", "application/json");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] b = new byte[4096];
                int n;
                while ((n = in.read(b)) > 0 && out.size() < 200_000) out.write(b, 0, n);
                return out.toString("UTF-8");
            }
        } finally {
            c.disconnect();
        }
    }

    private static PendingIntent alarmIntent(Context ctx) {
        Intent i = new Intent(ctx, LichWidgetTick.class).setAction(ACTION);
        return PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Hẹn lần cập nhật kế tiếp (không chính xác, để máy gộp với việc khác cho đỡ tốn pin). */
    private static void schedule(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + REFRESH_MS, alarmIntent(ctx));
    }

    private static void cancel(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(alarmIntent(ctx));
    }

    // ---- Hình và chữ cho widget ----

    /** Tên nơi gọn cho cột hẹp: bỏ chữ chỉ cấp hành chính ("Phường Hoàn Kiếm" -> "Hoàn Kiếm"; "Quận 1" giữ nguyên). Khớp src/widget.ts. */
    static String shortPlace(String s) {
        if (s == null) return "";
        return s.trim().replaceFirst("(?i)^(Thành phố|TP\\.?|Tỉnh|Phường|Xã|Thị trấn|Thị xã|Quận|Huyện|Đặc khu)\\s+(?!\\d+$)", "")
            .replaceFirst("(?i)\\s+(City|Ward|Commune|District)$", "");
    }

    static String kind(int code) {
        if (code <= 1) return code == 0 ? "clear" : "partly";
        if (code == 2) return "partly";
        if (code == 3) return "cloudy";
        if (code == 45 || code == 48) return "fog";
        if (code >= 51 && code <= 57) return "drizzle";
        if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
        if ((code >= 71 && code <= 77) || code == 85 || code == 86) return "snow";
        if (code >= 95) return "storm";
        return "cloudy";
    }

    static int icon(String kind, boolean day) {
        switch (kind) {
            case "clear": return day ? R.drawable.wx_clear_day : R.drawable.wx_clear_night;
            case "partly": return day ? R.drawable.wx_partly_day : R.drawable.wx_partly_night;
            case "fog": return R.drawable.wx_fog;
            case "drizzle": return R.drawable.wx_drizzle;
            case "rain": return R.drawable.wx_rain;
            case "storm": return R.drawable.wx_storm;
            case "snow": return R.drawable.wx_snow;
            default: return R.drawable.wx_cloudy;
        }
    }

    /**
     * Cấp độ mưa (giống src/weather.ts rainLevel): 1 = nhẹ (mưa phùn, mưa nhỏ, mưa rào nhẹ),
     * 2 = vừa, 3 = to / nặng hạt / dông, 0 = không mưa.
     */
    static int rainLevel(int code) {
        if (code >= 95) return 3;
        if ((code >= 51 && code <= 54) || code == 56 || code == 61 || code == 62 || code == 80) return 1;
        if (code == 65 || code == 67 || code == 82) return 3;
        String k = kind(code);
        return k.equals("rain") || k.equals("drizzle") ? 2 : 0;
    }

    /** Lớp hạt rơi trên nền (0 = không có): mưa nhẹ rơi chậm, thưa; mưa to, dông rơi nhanh. */
    static int effect(int code) {
        if (kind(code).equals("snow")) return R.layout.widget_fx_snow;
        switch (rainLevel(code)) {
            case 1: return R.layout.widget_fx_drizzle;
            case 2: return R.layout.widget_fx_rain_mid;
            case 3: return R.layout.widget_fx_rain;
            default: return 0;
        }
    }

    static String label(int code) {
        switch (code) {
            case 0: return "Trời quang";
            case 1: return "Ít mây";
            case 2: return "Có mây";
            case 3: return "Nhiều mây";
            case 45: case 48: return "Sương mù";
            case 51: case 53: return "Mưa phùn";
            case 55: return "Mưa phùn dày";
            case 56: case 57: return "Mưa phùn lạnh";
            case 61: return "Mưa nhỏ";
            case 63: return "Mưa";
            case 65: return "Mưa to";
            case 66: return "Mưa lạnh";
            case 67: return "Mưa lạnh to";
            case 71: return "Tuyết nhẹ";
            case 73: return "Tuyết";
            case 75: return "Tuyết dày";
            case 77: return "Mưa tuyết";
            case 80: return "Mưa rào nhẹ";
            case 81: return "Mưa rào";
            case 82: return "Mưa rào to";
            case 85: return "Tuyết rơi";
            case 86: return "Tuyết rơi dày";
            case 95: return "Dông";
            case 96: case 99: return "Dông, mưa đá";
            default: return "Có mây";
        }
    }
}
