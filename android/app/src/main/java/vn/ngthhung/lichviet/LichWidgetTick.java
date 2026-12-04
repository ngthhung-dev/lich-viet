package vn.ngthhung.lichviet;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Nhận báo thức sau nửa đêm, đổi giờ/múi giờ, khởi động máy: vẽ lại widget. */
public class LichWidgetTick extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        LichWidget.updateAll(ctx);
    }
}
