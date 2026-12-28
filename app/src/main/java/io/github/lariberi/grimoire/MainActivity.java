package io.github.lariberi.grimoire;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.integration.android.IntentIntegrator;
import com.google.zxing.integration.android.IntentResult;

import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

public final class MainActivity extends Activity {
    private static final int TRANSFER_LIMIT = 256 * 1024;
    private static final int QR_PART_LIMIT = 1000;
    private static final int PICK_IMAGE = 4211;
    private WebView web;
    private ValueCallback<Uri[]> imagePicker;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(31, 23, 41));
        getWindow().setNavigationBarColor(Color.rgb(31, 23, 41));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(31, 23, 41));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);
        web.getSettings().setBlockNetworkLoads(true);
        web.addJavascriptInterface(this, "AndroidApp");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(
                    WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (imagePicker != null) imagePicker.onReceiveValue(null);
                imagePicker = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*");
                try {
                    startActivityForResult(pick, PICK_IMAGE);
                } catch (android.content.ActivityNotFoundException error) {
                    imagePicker = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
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

    @JavascriptInterface public String packTransfer(String json) {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > TRANSFER_LIMIT) return "";
        ByteArrayOutputStream result = new ByteArrayOutputStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(result)) {
            gzip.write(bytes);
        } catch (IOException error) {
            return "";
        }
        return Base64.encodeToString(result.toByteArray(), Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    @JavascriptInterface public String unpackTransfer(String encoded) {
        if (encoded.length() > TRANSFER_LIMIT * 2) return "";
        try {
            byte[] compressed = Base64.decode(encoded, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
            ByteArrayOutputStream result = new ByteArrayOutputStream();
            try (GZIPInputStream gzip = new GZIPInputStream(new ByteArrayInputStream(compressed))) {
                byte[] chunk = new byte[4096];
                int count;
                while ((count = gzip.read(chunk)) != -1) {
                    if (result.size() + count > TRANSFER_LIMIT) return "";
                    result.write(chunk, 0, count);
                }
            }
            return new String(result.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException | IllegalArgumentException error) {
            return "";
        }
    }

    @JavascriptInterface public String qrImage(String part) {
        if (part.length() > QR_PART_LIMIT) return "";
        try {
            BitMatrix matrix = new QRCodeWriter().encode(part, BarcodeFormat.QR_CODE, 600, 600);
            int width = matrix.getWidth();
            int height = matrix.getHeight();
            int[] pixels = new int[width * height];
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    pixels[y * width + x] = matrix.get(x, y) ? Color.BLACK : Color.WHITE;
                }
            }
            Bitmap bitmap = Bitmap.createBitmap(pixels, width, height, Bitmap.Config.ARGB_8888);
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, png);
            bitmap.recycle();
            return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP);
        } catch (WriterException error) {
            return "";
        }
    }

    @JavascriptInterface public void scanTransfer() {
        runOnUiThread(() -> new IntentIntegrator(this)
            .setDesiredBarcodeFormats(IntentIntegrator.QR_CODE)
            .setPrompt("Наведите камеру на QR-код Гримуара")
            .setOrientationLocked(false)
            .setBeepEnabled(false)
            .initiateScan());
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_IMAGE) {
            Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
            if (imagePicker != null) {
                ValueCallback<Uri[]> callback = imagePicker;
                imagePicker = null;
                callback.onReceiveValue(uri == null ? null : new Uri[] {uri});
            }
            return;
        }
        IntentResult result = IntentIntegrator.parseActivityResult(requestCode, resultCode, data);
        if (result == null) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        String text = result.getContents();
        if (text != null) {
            String safeText = text.length() <= QR_PART_LIMIT ? text : "";
            web.evaluateJavascript("window.receiveTransferPart(" + JSONObject.quote(safeText) + ")", null);
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack()", result -> {
            if (!"true".equals(result)) super.onBackPressed();
        });
    }
}
