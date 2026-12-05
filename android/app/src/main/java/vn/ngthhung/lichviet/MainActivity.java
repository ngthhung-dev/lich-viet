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
    public void onStop() {
        super.onStop();
        // Đổi icon theo năm lúc app xuống nền (đổi khi đang mở có thể làm launcher đóng app).
        YearIcon.apply(this);
    }
}
