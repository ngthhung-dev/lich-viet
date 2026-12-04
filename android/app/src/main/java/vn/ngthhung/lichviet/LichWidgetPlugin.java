package vn.ngthhung.lichviet;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** App gửi danh sách việc sắp tới cho widget. */
@CapacitorPlugin(name = "LichWidget")
public class LichWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.length() > 200000) {
            call.reject("Dữ liệu widget không hợp lệ");
            return;
        }
        getContext().getSharedPreferences(LichWidget.PREFS, android.content.Context.MODE_PRIVATE)
            .edit().putString(LichWidget.KEY, json).apply();
        LichWidget.updateAll(getContext());
        call.resolve();
    }
}
