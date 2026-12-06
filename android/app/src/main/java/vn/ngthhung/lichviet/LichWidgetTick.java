package vn.ngthhung.lichviet;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Nhận báo thức sau nửa đêm, đổi giờ/múi giờ, khởi động máy: vẽ lại widget. Báo thức thời tiết: lấy thời tiết mới. */
public class LichWidgetTick extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (Weather.ACTION.equals(intent.getAction())) {
            PendingResult pr = goAsync();
            Weather.refresh(ctx, false, false, pr::finish);
            return;
        }
        LichWidget.updateAll(ctx);
    }
}
