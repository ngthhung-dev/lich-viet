package vn.ngthhung.lichviet;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LichWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
