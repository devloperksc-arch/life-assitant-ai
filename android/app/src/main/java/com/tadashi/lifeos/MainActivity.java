package com.tadashi.lifeos;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_AUDIO_PERMISSION_CODE = 4201;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TadashiSecureStoragePlugin.class);
        registerPlugin(TadashiEncryptedDbPlugin.class);
        super.onCreate(savedInstanceState);

        // Configure WebView to bridge audio capture permission requests cleanly when granted
        if (this.bridge != null && this.bridge.getWebView() != null) {
            final WebChromeClient existingClient = this.bridge.getWebView().getWebChromeClient();
            this.bridge.getWebView().setWebChromeClient(new WebChromeClient() {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        boolean hasAudio = ContextCompat.checkSelfPermission(
                                MainActivity.this,
                                Manifest.permission.RECORD_AUDIO
                        ) == PackageManager.PERMISSION_GRANTED;

                        if (!hasAudio) {
                            ActivityCompat.requestPermissions(
                                    MainActivity.this,
                                    new String[]{Manifest.permission.RECORD_AUDIO},
                                    REQUEST_AUDIO_PERMISSION_CODE
                            );
                        }
                        if (hasAudio) {
                            request.grant(request.getResources());
                        } else {
                            request.deny();
                        }
                    });
                }

                @Override
                public void onProgressChanged(android.webkit.WebView view, int newProgress) {
                    if (existingClient != null) {
                        existingClient.onProgressChanged(view, newProgress);
                    }
                }
            });
        }
    }
}
