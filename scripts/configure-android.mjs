import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const mainActivityPath = path.join(
  root,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'kebdamaster',
  'game',
  'MainActivity.java',
);
const appGradlePath = path.join(root, 'android', 'app', 'build.gradle');

// 1. Allow programmatic landscape/portrait rotation via Capacitor ScreenOrientation (NEVER hardcode portrait!)
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (manifest.includes('android:screenOrientation=')) {
    manifest = manifest.replace(
      /android:screenOrientation="[^"]*"/g,
      'android:screenOrientation="fullUser"',
    );
  } else {
    manifest = manifest.replace(
      /(<activity\b[^>]*android:name="[^"]*MainActivity"[^>]*)(>)/,
      '$1\n            android:screenOrientation="fullUser"$2',
    );
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Configured fullUser screenOrientation in AndroidManifest.xml');
}

// 2. Enable immersive edge-to-edge fullscreen + inject real notch/cutout safe-area CSS vars into WebView
if (fs.existsSync(mainActivityPath)) {
  const fullscreenMainActivity = `package com.kebdamaster.game;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.DisplayCutoutCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastSafeTopDp = 38;
    private int lastSafeBottomDp = 22;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        getWindow().setStatusBarColor(Color.parseColor("#1a110b"));
        getWindow().setNavigationBarColor(Color.parseColor("#1a110b"));
        hideSystemBars();
        setupSafeAreaBridge();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
            pushSafeAreaToWebView();
        }
    }

    private void setupSafeAreaBridge() {
        View rootView = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
            float density = getResources().getDisplayMetrics().density;
            if (density <= 0f) density = 1f;

            int topPx = 0;
            int bottomPx = 0;

            DisplayCutoutCompat cutout = windowInsets.getDisplayCutout();
            if (cutout != null) {
                topPx = Math.max(topPx, cutout.getSafeInsetTop());
                bottomPx = Math.max(bottomPx, cutout.getSafeInsetBottom());
            }

            Insets sysBars = windowInsets.getInsetsIgnoringVisibility(
                WindowInsetsCompat.Type.systemBars()
            );
            topPx = Math.max(topPx, sysBars.top);
            bottomPx = Math.max(bottomPx, sysBars.bottom);

            lastSafeTopDp = Math.max(36, Math.round(topPx / density) + 8);
            lastSafeBottomDp = Math.max(20, Math.round(bottomPx / density) + 6);
            pushSafeAreaToWebView();

            return windowInsets;
        });
        ViewCompat.requestApplyInsets(rootView);
    }

    private void pushSafeAreaToWebView() {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String js = "document.documentElement.style.setProperty('--android-safe-top','"
            + lastSafeTopDp + "px');"
            + "document.documentElement.style.setProperty('--android-safe-bottom','"
            + lastSafeBottomDp + "px');";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        View decorView = getWindow().getDecorView();
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), decorView);
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, fullscreenMainActivity, 'utf8');
  console.log('Configured immersive fullscreen + display-cutout safe-area bridge in MainActivity.java');
}

// 3. Increment versionCode when running in GitHub Actions so updates install smoothly over old builds
const runNumber = Number.parseInt(process.env.GITHUB_RUN_NUMBER || '', 10);
if (Number.isFinite(runNumber) && runNumber > 0 && fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "1.0.${runNumber}"`);
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Updated Android versionCode=${runNumber}, versionName=1.0.${runNumber}`);
}
