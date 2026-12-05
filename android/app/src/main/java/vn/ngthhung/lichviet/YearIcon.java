package vn.ngthhung.lichviet;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import java.util.Calendar;

/**
 * Icon app ghi số năm: bật lối vào (activity-alias .YNNNN) của năm hiện tại, tắt các năm khác.
 * Gọi khi app xuống nền và khi widget vẽ lại sau nửa đêm, nên qua năm mới icon tự đổi.
 */
final class YearIcon {
    static final int FIRST = 2026, LAST = 2045;

    private YearIcon() {}

    static void apply(Context ctx) {
        try {
            int y = Calendar.getInstance().get(Calendar.YEAR);
            // Bản debug: giả lập năm khác để thử (shared_prefs/lich_debug.xml, khóa "year").
            if ((ctx.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) y = ctx.getSharedPreferences("lich_debug", Context.MODE_PRIVATE).getInt("year", y);
            y = Math.min(LAST, Math.max(FIRST, y));
            PackageManager pm = ctx.getPackageManager();
            String pkg = ctx.getPackageName();
            ComponentName want = new ComponentName(pkg, pkg + ".Y" + y);
            if (pm.getComponentEnabledSetting(want) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return;
            // Bật năm mới trước rồi mới tắt năm cũ, để app không lúc nào mất lối vào.
            pm.setComponentEnabledSetting(want, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (int i = FIRST; i <= LAST; i++) {
                if (i == y) continue;
                ComponentName c = new ComponentName(pkg, pkg + ".Y" + i);
                int st = pm.getComponentEnabledSetting(c);
                boolean on = st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                        || (st == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && i == FIRST);
                if (on) pm.setComponentEnabledSetting(c, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
        } catch (RuntimeException e) {
            // Không đổi được icon thì giữ icon cũ, không ảnh hưởng app.
        }
    }
}
