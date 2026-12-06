package vn.ngthhung.lichviet;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LichWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        // App đang mở: được lấy vị trí mới cho thời tiết trên widget (app nền thì Android không cho).
        // Chờ một chút: lúc app vừa mở, Android có thể chưa coi app là đang hiện và từ chối vị trí.
        getWindow().getDecorView().postDelayed(() -> {
            if (hasWindowFocus() || !isFinishing()) Weather.refresh(this, true, false, null);
        }, 2000);
    }

    @Override
    public void onStop() {
        super.onStop();
        // Đổi icon theo năm lúc app xuống nền (đổi khi đang mở có thể làm launcher đóng app).
        YearIcon.apply(this);
    }
}
