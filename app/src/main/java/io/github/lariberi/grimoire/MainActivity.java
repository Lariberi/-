package io.github.lariberi.grimoire;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private WebView web;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(31, 23, 41));
        getWindow().setNavigationBarColor(Color.rgb(31, 23, 41));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(31, 23, 41));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.addJavascriptInterface(this, "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @JavascriptInterface public void share(String title, String body) {
        runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_SUBJECT, title)
                .putExtra(Intent.EXTRA_TEXT, body);
            startActivity(Intent.createChooser(send, "Поделиться"));
        });
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack()", result -> {
            if (!"true".equals(result)) super.onBackPressed();
        });
    }
}
