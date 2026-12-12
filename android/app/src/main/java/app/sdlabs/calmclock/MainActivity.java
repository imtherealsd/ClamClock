package app.sdlabs.calmclock;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.Interpolator;
import android.view.animation.PathInterpolator;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.Keep;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends BridgeActivity {

    private OnBackPressedCallback calmBackCallback;
    private final AtomicBoolean webUiReady = new AtomicBoolean(false);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean splashExitDispatched = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        final SplashScreen splashScreen = SplashScreen.installSplashScreen(this);
        final long launchStartMs = SystemClock.elapsedRealtime();
        final boolean animatorsEnabled = areSystemAnimatorsEnabled();
        final long maxSplashMs = animatorsEnabled ? 360L : 200L;

        splashScreen.setKeepOnScreenCondition(() -> {
            long elapsed = SystemClock.elapsedRealtime() - launchStartMs;
            if (elapsed >= maxSplashMs) {
                return false;
            }
            return !webUiReady.get();
        });

        splashScreen.setOnExitAnimationListener(splashViewProvider -> {
            if (splashExitDispatched) {
                splashViewProvider.remove();
                return;
            }
            splashExitDispatched = true;

            final View splashView = splashViewProvider.getView();
            View iconView = null;
            try {
                iconView = splashViewProvider.getIconView();
            } catch (Exception ignored) {
                // Some devices omit a separable icon child view during exit
            }

            final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.evaluateJavascript(
                    "if(typeof window.__calmClockOnSplashExit==='function'){window.__calmClockOnSplashExit();}",
                    null
                );
            }

            if (!animatorsEnabled || splashView == null) {
                splashViewProvider.remove();
                return;
            }

            final Interpolator easeOut = new PathInterpolator(0.22f, 1f, 0.36f, 1f);
            if (iconView != null) {
                iconView.animate()
                    .scaleX(1.04f)
                    .scaleY(1.04f)
                    .alpha(0f)
                    .setDuration(220L)
                    .setInterpolator(easeOut)
                    .start();
            }
            splashView.animate()
                .alpha(0f)
                .setDuration(240L)
                .setInterpolator(easeOut)
                .setListener(new AnimatorListenerAdapter() {
                    private boolean removed = false;

                    @Override
                    public void onAnimationEnd(Animator animation) {
                        finishSplash();
                    }

                    @Override
                    public void onAnimationCancel(Animator animation) {
                        finishSplash();
                    }

                    private void finishSplash() {
                        if (!removed) {
                            removed = true;
                            splashViewProvider.remove();
                        }
                    }
                })
                .start();
        });

        super.onCreate(savedInstanceState);

        // Always start with Light Sanctuary bar contrast on the default Light splash; JS syncs dark theme if saved
        applySystemBarAppearance(false);

        mainHandler.postDelayed(this::invalidateContentForSplash, maxSplashMs + 16L);

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new CalmNativeBridge(), "CalmNative");
        }

        calmBackCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) {
                    triggerDefaultBack();
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){return window.__calmClockHandleBack ? Boolean(window.__calmClockHandleBack()) : false;})()",
                    result -> {
                        if ("true".equals(result)) {
                            return;
                        }
                        if (webView.canGoBack()) {
                            webView.goBack();
                        } else {
                            triggerDefaultBack();
                        }
                    }
                );
            }
        };
        getOnBackPressedDispatcher().addCallback(this, calmBackCallback);
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private boolean areSystemAnimatorsEnabled() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return ValueAnimator.areAnimatorsEnabled();
        }
        return Settings.Global.getFloat(getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f;
    }

    private void invalidateContentForSplash() {
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.invalidate();
        }
    }

    private void triggerDefaultBack() {
        if (calmBackCallback != null) {
            calmBackCallback.setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
            calmBackCallback.setEnabled(true);
        }
    }

    private void applySystemBarAppearance(boolean isDark) {
        Window window = getWindow();
        if (window == null) return;
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    @Keep
    public final class CalmNativeBridge {

        @Keep
        @JavascriptInterface
        public void notifyAppReady() {
            webUiReady.set(true);
            runOnUiThread(MainActivity.this::invalidateContentForSplash);
        }

        @Keep
        @JavascriptInterface
        public void setKeepScreenOn(final boolean keepOn) {
            runOnUiThread(() -> {
                Window window = getWindow();
                if (window == null) return;
                if (keepOn) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @Keep
        @JavascriptInterface
        public void setSystemBarTheme(final boolean isDark) {
            runOnUiThread(() -> applySystemBarAppearance(isDark));
        }
    }
}
