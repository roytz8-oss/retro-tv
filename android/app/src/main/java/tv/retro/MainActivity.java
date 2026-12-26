package tv.retro;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Shows the site full screen and turns remote-control keys into window.tvKey(name). */
public class MainActivity extends Activity {
    private WebView web;
    private String site;
    private volatile boolean playerMode;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        site = getString(R.string.site_url);
        final String host = Uri.parse(site).getHost();

        web = new WebView(this);
        web.setBackgroundColor(0xFF0E2A38);
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "TV");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                // Keep children inside the app: only our own site may replace the page.
                return r.isForMainFrame() && (host == null || !host.equals(r.getUrl().getHost()));
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    v.loadDataWithBaseURL(null, "<body dir=rtl style='background:#0E2A38;color:#F4F0E4;"
                            + "font:48px sans-serif;padding:80px'>אין חיבור לאינטרנט. בודק שוב מיד.",
                            "text/html", "utf-8", null);
                    v.postDelayed(() -> v.loadUrl(site), 5000);
                }
            }
        });
        setContentView(web);
        web.loadUrl(site);
    }

    private static String nameOf(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return "ok";
            case KeyEvent.KEYCODE_BACK: return "back";
            default: return null;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String name = nameOf(e.getKeyCode());
        if (name == null || (playerMode && !"back".equals(name))) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_DOWN) {
            web.evaluateJavascript("window.tvKey?tvKey('" + name + "'):false", handled -> {
                if ("back".equals(name) && !"true".equals(handled)) finish();
            });
        }
        return true;
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private class Bridge {
        @JavascriptInterface
        public void setPlayerMode(boolean on) {
            playerMode = on;
        }
    }
}
