package com.minmini.crm;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.text.TextUtils;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * A thin Android shell around the live Minmini CRM web app.
 *
 * The app always loads {@code R.string.app_url}, so every deploy of the web app is
 * picked up without reinstalling: on every launch, after returning from the background,
 * and (as a prompt) while the app stays open.
 */
public class MainActivity extends Activity {

    private static final int FILE_CHOOSER_REQUEST = 1001;
    /** After this long in the background, a newer web version is loaded automatically on return. */
    private static final long AUTO_UPDATE_AFTER_BACKGROUND_MS = 15 * 60 * 1000L;
    /** While the app is open, check for a newer web version this often and offer to update. */
    private static final long FOREGROUND_UPDATE_CHECK_MS = 30 * 60 * 1000L;
    private static final long EXIT_CONFIRM_WINDOW_MS = 2000L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private FrameLayout root;
    private FrameLayout content;
    private WebView webView;
    private ProgressBar progressBar;
    private View splashView;
    private View offlineView;
    private View updateBanner;

    private String appUrl;
    private String appHost;
    private String bridgeScript;

    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraImageUri;

    private boolean mainFrameFailed;
    private boolean darkTheme;
    private boolean splashVisible = true;
    private long lastBackPressAt;
    private long pausedAt;
    private OnBackInvokedCallback backCallback;

    private final Runnable foregroundUpdateCheck = new Runnable() {
        @Override
        public void run() {
            checkForUpdate(false);
            mainHandler.postDelayed(this, FOREGROUND_UPDATE_CHECK_MS);
        }
    };

    // ───────────────────────────── Lifecycle ─────────────────────────────

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        appUrl = getString(R.string.app_url);
        appHost = Uri.parse(appUrl).getHost();
        bridgeScript = readAsset("bridge.js");

        buildLayout();
        setupWindow();
        setupWebView();
        registerBackHandler();
        loadApp();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        if (mainFrameFailed) {
            loadApp();
        } else if (pausedAt > 0 && SystemClock.elapsedRealtime() - pausedAt >= AUTO_UPDATE_AFTER_BACKGROUND_MS) {
            checkForUpdate(true);
        }
        mainHandler.removeCallbacks(foregroundUpdateCheck);
        mainHandler.postDelayed(foregroundUpdateCheck, FOREGROUND_UPDATE_CHECK_MS);
    }

    @Override
    protected void onPause() {
        pausedAt = SystemClock.elapsedRealtime();
        mainHandler.removeCallbacks(foregroundUpdateCheck);
        webView.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        }
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(new WebViewClient());
            webView.destroy();
        }
        super.onDestroy();
    }

    // ───────────────────────────── Layout ─────────────────────────────

    private void buildLayout() {
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.app_background_light));

        content = new FrameLayout(this);
        root.addView(content, matchParent());

        webView = new WebView(this);
        webView.setBackgroundColor(getColor(R.color.app_background_light));
        content.addView(webView, matchParent());

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setIndeterminate(false);
        progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(getColor(R.color.accent)));
        progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.TRANSPARENT));
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP);
        content.addView(progressBar, progressParams);

        offlineView = buildOfflineView();
        offlineView.setVisibility(View.GONE);
        content.addView(offlineView, matchParent());

        updateBanner = buildUpdateBanner();
        updateBanner.setVisibility(View.GONE);
        FrameLayout.LayoutParams bannerParams = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        bannerParams.setMargins(dp(12), 0, dp(12), dp(12));
        content.addView(updateBanner, bannerParams);

        // Covers the page until it has loaded, continuing the system splash screen.
        FrameLayout splash = new FrameLayout(this);
        splash.setBackgroundColor(getColor(R.color.splash_background));
        splash.setClickable(true);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.splash_logo);
        splash.addView(logo, new FrameLayout.LayoutParams(dp(140), dp(140), Gravity.CENTER));
        splashView = splash;
        root.addView(splashView, matchParent());

        setContentView(root);
    }

    private View buildOfflineView() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(32), dp(32), dp(32), dp(32));
        box.setBackgroundColor(getColor(R.color.app_background_light));
        box.setClickable(true);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.splash_logo);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(dp(72), dp(72));
        logoParams.bottomMargin = dp(20);
        box.addView(logo, logoParams);

        TextView title = new TextView(this);
        title.setText(R.string.offline_title);
        title.setTextColor(Color.parseColor("#0F172A"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView message = new TextView(this);
        message.setText(R.string.offline_message);
        message.setTextColor(Color.parseColor("#64748B"));
        message.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        message.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams messageParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        messageParams.topMargin = dp(8);
        messageParams.bottomMargin = dp(24);
        box.addView(message, messageParams);

        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setAllCaps(false);
        retry.setTextColor(Color.WHITE);
        retry.setBackgroundTintList(android.content.res.ColorStateList.valueOf(getColor(R.color.accent)));
        retry.setOnClickListener(v -> loadApp());
        box.addView(retry, new LinearLayout.LayoutParams(dp(160), ViewGroup.LayoutParams.WRAP_CONTENT));
        return box;
    }

    private View buildUpdateBanner() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), dp(6), dp(6), dp(6));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
        bg.setColor(Color.parseColor("#0F172A"));
        bg.setCornerRadius(dp(14));
        bar.setBackground(bg);
        bar.setElevation(dp(6));

        TextView text = new TextView(this);
        text.setText(R.string.update_available);
        text.setTextColor(Color.WHITE);
        text.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        bar.addView(text, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        Button update = new Button(this, null, android.R.attr.borderlessButtonStyle);
        update.setText(R.string.update_now);
        update.setAllCaps(false);
        update.setTextColor(Color.parseColor("#60A5FA"));
        update.setOnClickListener(v -> reloadLatest());
        bar.addView(update);
        return bar;
    }

    private void hideSplash() {
        if (!splashVisible) return;
        splashVisible = false;
        splashView.animate().alpha(0f).setDuration(220).withEndAction(() -> splashView.setVisibility(View.GONE)).start();
        applySystemBarAppearance();
    }

    // ───────────────────────────── Window / system bars ─────────────────────────────

    private void setupWindow() {
        Window window = getWindow();
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        window.setNavigationBarContrastEnforced(false);

        if (Build.VERSION.SDK_INT >= 30) {
            // Draw edge to edge and pad the content by the system bars and the keyboard,
            // so nothing sits under the status bar and inputs stay visible while typing.
            window.setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                content.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                return WindowInsets.CONSUMED;
            });
        }
        applySystemBarAppearance();
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarAppearance() {
        int background = getColor(darkTheme ? R.color.app_background_dark : R.color.app_background_light);
        root.setBackgroundColor(background);
        webView.setBackgroundColor(background);
        // Light icons over the black splash and the dark theme, dark icons over the light theme.
        boolean lightBars = !darkTheme && !splashVisible;
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(lightBars ? mask : 0, mask);
            }
        } else {
            window.setStatusBarColor(splashVisible ? Color.BLACK : background);
            window.setNavigationBarColor(splashVisible ? Color.BLACK : background);
            int flags = window.getDecorView().getSystemUiVisibility();
            int lightFlags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            window.getDecorView().setSystemUiVisibility(lightBars ? (flags | lightFlags) : (flags & ~lightFlags));
        }
    }

    // ───────────────────────────── WebView ─────────────────────────────

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWebView() {
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // login token and preferences live in localStorage
        s.setSupportMultipleWindows(true);      // window.open / target=_blank go through onCreateWindow
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        // The web layout uses fixed text sizes; scaling text alone with the system font size breaks it.
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " MinminiCRMApp/" + versionName());

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, true);

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.addJavascriptInterface(new Bridge(), "MinminiAndroid");
        webView.setWebViewClient(new AppWebViewClient());
        webView.setWebChromeClient(new AppChromeClient());
        webView.setDownloadListener(this::onDownloadStart);
    }

    /** Loads the live web app, always revalidating the page so the newest deploy is used. */
    private void loadApp() {
        String url = webView.getUrl();
        if (url == null || !isAppUrl(Uri.parse(url))) url = appUrl;
        mainFrameFailed = false;
        offlineView.setVisibility(View.GONE);
        webView.loadUrl(url, Collections.singletonMap("Cache-Control", "no-cache"));
    }

    private void reloadLatest() {
        updateBanner.setVisibility(View.GONE);
        loadApp();
    }

    private void checkForUpdate(boolean reloadNow) {
        if (mainFrameFailed || splashVisible) return;
        webView.evaluateJavascript("window.__minminiCheckForUpdate && window.__minminiCheckForUpdate(" + reloadNow + ")", null);
    }

    private boolean isAppUrl(Uri uri) {
        String scheme = uri.getScheme();
        return ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme))
                && appHost != null && appHost.equalsIgnoreCase(uri.getHost());
    }

    private class AppWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isAppUrl(uri)) return false;
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (scheme.equals("blob") || scheme.equals("data") || scheme.equals("about") || scheme.equals("javascript")) {
                return false;
            }
            // WhatsApp (wa.me), bills, certificates, tel:, mailto: … open in the right app.
            openExternal(uri);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            progressBar.setVisibility(View.VISIBLE);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (bridgeScript != null) view.evaluateJavascript(bridgeScript, null);
            if (url != null && isAppUrl(Uri.parse(url))) view.clearHistory();
            if (!mainFrameFailed) {
                offlineView.setVisibility(View.GONE);
                mainHandler.postDelayed(MainActivity.this::hideSplash, 150);
            }
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) showOffline();
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame() && response.getStatusCode() >= 500) showOffline();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
            // The page's renderer crashed or was killed for memory: start fresh instead of crashing the app.
            recreate();
            return true;
        }
    }

    private void showOffline() {
        mainFrameFailed = true;
        offlineView.setVisibility(View.VISIBLE);
        progressBar.setVisibility(View.GONE);
        hideSplash();
    }

    private class AppChromeClient extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            progressBar.setProgress(newProgress);
            progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
        }

        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
            // window.open() / target="_blank": capture the URL with a throwaway WebView,
            // then open it in this window (our own pages) or in the matching app (everything else).
            WebView popup = new WebView(MainActivity.this);
            popup.setWebViewClient(new WebViewClient() {
                private boolean handled;

                private void handle(WebView v, Uri uri) {
                    if (handled || uri == null || "about".equalsIgnoreCase(uri.getScheme())) return;
                    handled = true;
                    if (isAppUrl(uri)) webView.loadUrl(uri.toString());
                    else openExternal(uri);
                    v.stopLoading();
                    mainHandler.post(v::destroy);
                }

                @Override
                public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                    handle(v, request.getUrl());
                    return true;
                }

                @Override
                public void onPageStarted(WebView v, String url, Bitmap favicon) {
                    if (url != null) handle(v, Uri.parse(url));
                }
            });
            WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
            transport.setWebView(popup);
            resultMsg.sendToTarget();
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            try {
                startActivityForResult(buildFileChooserIntent(params), FILE_CHOOSER_REQUEST);
                return true;
            } catch (ActivityNotFoundException e) {
                filePathCallback = null;
                discardCameraImage();
                return false;
            }
        }
    }

    // ───────────────────────────── File uploads ─────────────────────────────

    private Intent buildFileChooserIntent(WebChromeClient.FileChooserParams params) {
        Set<String> mimeTypes = new LinkedHashSet<>();
        boolean anyType = false;
        boolean wantsImage = false;
        for (String raw : params.getAcceptTypes()) {
            if (raw == null) continue;
            for (String part : raw.split(",")) {
                String t = part.trim().toLowerCase(Locale.ROOT);
                if (t.isEmpty()) continue;
                if (t.startsWith(".")) {
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(t.substring(1));
                    if (mime == null && t.equals(".csv")) mime = "text/csv";
                    if (mime != null) mimeTypes.add(mime); else anyType = true;
                } else {
                    mimeTypes.add(t);
                }
                if (t.startsWith("image/")) wantsImage = true;
            }
        }
        // CSV files are often reported with other MIME types; accept the common ones too.
        if (mimeTypes.contains("text/csv")) {
            mimeTypes.add("text/comma-separated-values");
            mimeTypes.add("application/csv");
            mimeTypes.add("text/plain");
        }

        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
        if (anyType || mimeTypes.isEmpty()) {
            pick.setType("*/*");
        } else if (mimeTypes.size() == 1) {
            pick.setType(mimeTypes.iterator().next());
        } else {
            pick.setType("*/*");
            pick.putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes.toArray(new String[0]));
        }

        Intent chooser = Intent.createChooser(pick, getString(R.string.choose_file));
        cameraImageUri = null;
        if (wantsImage) {
            // Offer "take a photo" next to the file picker for image uploads.
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, "minmini_" + System.currentTimeMillis() + ".jpg");
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Minmini CRM");
            try {
                cameraImageUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            } catch (Exception ignored) {
                cameraImageUri = null;
            }
            if (cameraImageUri != null) {
                Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraImageUri);
                camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
            }
        }
        return chooser;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER_REQUEST || filePathCallback == null) return;

        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            List<Uri> picked = new ArrayList<>();
            if (data != null && data.getClipData() != null) {
                ClipData clip = data.getClipData();
                for (int i = 0; i < clip.getItemCount(); i++) picked.add(clip.getItemAt(i).getUri());
            } else if (data != null && data.getData() != null) {
                picked.add(data.getData());
            }
            if (!picked.isEmpty()) {
                result = picked.toArray(new Uri[0]);
                discardCameraImage();
            } else if (cameraImageUri != null) {
                result = new Uri[]{cameraImageUri};   // photo taken with the camera
                cameraImageUri = null;
            }
        } else {
            discardCameraImage();
        }
        filePathCallback.onReceiveValue(result);
        filePathCallback = null;
    }

    private void discardCameraImage() {
        if (cameraImageUri == null) return;
        try {
            getContentResolver().delete(cameraImageUri, null, null);
        } catch (Exception ignored) {
            // nothing was written
        }
        cameraImageUri = null;
    }

    // ───────────────────────────── Downloads ─────────────────────────────

    private void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
        if (url.startsWith("blob:") || url.startsWith("data:")) {
            // Normally caught by bridge.js with the real file name; this is the fallback.
            webView.evaluateJavascript("window.__minminiSaveUrl && window.__minminiSaveUrl("
                    + org.json.JSONObject.quote(url) + ", '', false)", null);
            return;
        }
        String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setMimeType(mimeType);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) request.addRequestHeader("Cookie", cookie);
            request.addRequestHeader("User-Agent", userAgent);
            request.setTitle(fileName);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
            Toast.makeText(this, getString(R.string.download_started, fileName), Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            openExternal(Uri.parse(url));
        }
    }

    /** Saves bytes to the public Downloads folder (no storage permission needed on Android 10+). */
    private Uri saveToDownloads(byte[] bytes, String fileName, String mimeType) throws IOException {
        ContentResolver resolver = getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
        values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("Could not create " + fileName);
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IOException("Could not write " + fileName);
            out.write(bytes);
        } catch (IOException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        values.clear();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver.update(uri, values, null, null);
        return uri;
    }

    private void openFile(Uri uri, String mimeType) {
        Intent view = new Intent(Intent.ACTION_VIEW);
        view.setDataAndType(uri, mimeType);
        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_app_to_open, Toast.LENGTH_LONG).show();
        }
    }

    private static String cleanFileName(String name, String mimeType) {
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (clean.isEmpty() || clean.equals(".") || clean.equals("..")) clean = "download_" + System.currentTimeMillis();
        if (clean.length() > 120) clean = clean.substring(clean.length() - 120);
        if (!clean.contains(".") && mimeType != null) {
            String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType);
            if (ext != null) clean = clean + "." + ext;
        }
        return clean;
    }

    private static String resolveMimeType(String fileName, String mimeType) {
        if (!TextUtils.isEmpty(mimeType) && !mimeType.equals("application/octet-stream")) return mimeType;
        int dot = fileName.lastIndexOf('.');
        if (dot >= 0) {
            String guessed = MimeTypeMap.getSingleton().getMimeTypeFromExtension(fileName.substring(dot + 1).toLowerCase(Locale.ROOT));
            if (guessed != null) return guessed;
        }
        return "application/octet-stream";
    }

    // ───────────────────────────── External links ─────────────────────────────

    private void openExternal(Uri uri) {
        try {
            Intent intent;
            if ("intent".equalsIgnoreCase(uri.getScheme())) {
                intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.setComponent(null);
                intent.setSelector(null);
            } else {
                intent = new Intent(Intent.ACTION_VIEW, uri);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_SHORT).show();
        }
    }

    // ───────────────────────────── Back button ─────────────────────────────

    private void registerBackHandler() {
        if (Build.VERSION.SDK_INT >= 33) {
            backCallback = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
    }

    // Only reached on Android 12 and older; Android 13+ uses the OnBackInvokedCallback above.
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    /**
     * Back closes the menu / dialog / open lead first, then returns to the previous screen
     * (handled by the web app), and only then asks for a second press to leave the app.
     */
    private void handleBack() {
        if (offlineView.getVisibility() == View.VISIBLE || splashVisible) {
            confirmExit();
            return;
        }
        webView.evaluateJavascript(
                "(function(){try{return !!(window.__minminiHandleBack&&window.__minminiHandleBack());}catch(e){return false;}})()",
                value -> {
                    if ("true".equals(value)) return;
                    if (webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    confirmExit();
                });
    }

    private void confirmExit() {
        long now = SystemClock.elapsedRealtime();
        if (now - lastBackPressAt < EXIT_CONFIRM_WINDOW_MS) {
            moveTaskToBack(true);
            lastBackPressAt = 0;
        } else {
            lastBackPressAt = now;
            Toast.makeText(this, R.string.press_back_again, Toast.LENGTH_SHORT).show();
        }
    }

    // ───────────────────────────── JavaScript bridge ─────────────────────────────

    /** Called from bridge.js. Runs on a background thread; UI work is posted to the main thread. */
    private class Bridge {
        @JavascriptInterface
        public void saveBase64(String base64, String name, String mimeType, boolean openAfter) {
            String type = resolveMimeType(cleanFileName(name, mimeType), mimeType);
            String fileName = cleanFileName(name, type);
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                Uri uri = saveToDownloads(bytes, fileName, type);
                mainHandler.post(() -> {
                    if (openAfter) {
                        openFile(uri, type);
                    } else {
                        showDownloadComplete(uri, fileName, type);
                    }
                });
            } catch (Exception e) {
                mainHandler.post(() -> Toast.makeText(MainActivity.this, R.string.download_failed, Toast.LENGTH_SHORT).show());
            }
        }

        @JavascriptInterface
        public void saveFailed() {
            mainHandler.post(() -> Toast.makeText(MainActivity.this, R.string.download_failed, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public void copyText(String text) {
            mainHandler.post(() -> {
                ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("Minmini CRM", text));
                // Android 13+ shows its own "copied" confirmation.
                if (Build.VERSION.SDK_INT < 33) Toast.makeText(MainActivity.this, R.string.copied, Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface
        public void setDarkTheme(boolean dark) {
            mainHandler.post(() -> {
                darkTheme = dark;
                applySystemBarAppearance();
            });
        }

        @JavascriptInterface
        public void updateAvailable(boolean reloadNow) {
            mainHandler.post(() -> {
                if (reloadNow) reloadLatest();
                else updateBanner.setVisibility(View.VISIBLE);
            });
        }
    }

    private void showDownloadComplete(Uri uri, String fileName, String mimeType) {
        if (isFinishing() || isDestroyed()) return;
        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(R.string.download_saved_title)
                .setMessage(getString(R.string.download_saved_message, fileName))
                .setPositiveButton(R.string.open, (d, w) -> openFile(uri, mimeType))
                .setNegativeButton(R.string.ok, null)
                .create();
        dialog.show();
    }

    // ───────────────────────────── Helpers ─────────────────────────────

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) {
            return null;
        }
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "1";
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    private static FrameLayout.LayoutParams matchParent() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }
}
