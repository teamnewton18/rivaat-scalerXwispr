package com.rivaat.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new RivaatJsBridge(), "RivaatAndroid");
        }

        forwardDeepLinkQuery(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        forwardDeepLinkQuery(intent);
    }

    private void forwardDeepLinkQuery(Intent intent) {
        if (intent == null || this.bridge == null || this.bridge.getWebView() == null) return;
        Uri data = intent.getData();
        if (data == null) return;

        String query = data.getEncodedQuery();
        if (query == null || query.isEmpty()) return;

        if ("https".equalsIgnoreCase(data.getScheme()) || "rivaat".equalsIgnoreCase(data.getScheme())) {
            final String targetUrl = "https://localhost/?" + query;
            this.bridge.getWebView().post(() -> this.bridge.getWebView().loadUrl(targetUrl));
        }
    }

    public class RivaatJsBridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                if (bridge == null || bridge.getWebView() == null) return;
                WebView webView = bridge.getWebView();
                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) return;
                String jobName = "Rivaat_Invoice";
                printManager.print(
                    jobName,
                    webView.createPrintDocumentAdapter(jobName),
                    new PrintAttributes.Builder().build()
                );
            });
        }
    }
}
