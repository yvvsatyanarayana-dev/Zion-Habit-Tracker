package com.satyanarayana.zion;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ZionWidgetPlugin.class);
        registerPlugin(ZionOtaUpdaterPlugin.class);
        super.onCreate(savedInstanceState);

        // Apply active OTA web bundle if available (no .apk reinstall needed)
        try {
            SharedPreferences prefs = getSharedPreferences(ZionOtaUpdaterPlugin.PREFS_NAME, Context.MODE_PRIVATE);
            String otaPath = prefs.getString(ZionOtaUpdaterPlugin.KEY_OTA_PATH, "");
            if (otaPath != null && !otaPath.isEmpty() && new File(otaPath, "index.html").exists()) {
                getBridge().setServerBasePath(otaPath);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
