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
const nativeGoogleAuthPluginPath = path.join(
  root,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'kebdamaster',
  'game',
  'NativeGoogleAuthPlugin.java',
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

// 2. Add Google Play Services Auth dependency for native APK Google Sign-In
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  if (!gradle.includes('com.google.android.gms:play-services-auth')) {
    gradle = gradle.replace(
      /dependencies\s*\{/,
      `dependencies {\n    implementation 'com.google.android.gms:play-services-auth:21.3.0'`,
    );
    fs.writeFileSync(appGradlePath, gradle, 'utf8');
    console.log('Added play-services-auth dependency to android/app/build.gradle');
  }
}

// 3. Create NativeGoogleAuthPlugin.java for seamless 1-tap native Google Sign-In inside Capacitor APK
if (fs.existsSync(path.dirname(mainActivityPath))) {
  const nativeGoogleAuthJava = `package com.kebdamaster.game;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import java.security.MessageDigest;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String webClientId = call.getString("webClientId", "");
        if (webClientId == null || webClientId.trim().isEmpty()) {
            call.reject("Missing webClientId", "MISSING_CLIENT_ID");
            return;
        }
        try {
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(webClientId.trim())
                .requestEmail()
                .build();
            GoogleSignInClient client = GoogleSignIn.getClient(getActivity(), gso);
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleGoogleSignInResult");
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "NATIVE_LAUNCH_ERROR";
            call.reject(msg, "NATIVE_LAUNCH_ERROR");
        }
    }

    @ActivityCallback
    private void handleGoogleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result != null ? result.getData() : null;
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            String idToken = account != null ? account.getIdToken() : null;
            if (idToken == null || idToken.isEmpty()) {
                call.reject("NO_ID_TOKEN", "NO_ID_TOKEN");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("idToken", idToken);
            ret.put("email", account.getEmail() != null ? account.getEmail() : "");
            ret.put("displayName", account.getDisplayName() != null ? account.getDisplayName() : "");
            ret.put("photoUrl", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
            call.resolve(ret);
        } catch (ApiException e) {
            int statusCode = e.getStatusCode();
            String pkg = getContext().getPackageName();
            String sha1 = getAppSha1();
            String detail = "STATUS:" + statusCode + "|SHA1:" + sha1 + "|PKG:" + pkg;
            call.reject(detail, String.valueOf(statusCode));
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "UNKNOWN_ERROR";
            call.reject(msg, "UNKNOWN_ERROR");
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        try {
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build();
            GoogleSignInClient client = GoogleSignIn.getClient(getActivity(), gso);
            client.signOut().addOnCompleteListener(task -> call.resolve());
        } catch (Exception ignored) {
            call.resolve();
        }
    }

    private String getAppSha1() {
        try {
            PackageManager pm = getContext().getPackageManager();
            String pkg = getContext().getPackageName();
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo signingInfo = info.signingInfo;
                if (signingInfo != null) {
                    sigs = signingInfo.hasMultipleSigners()
                        ? signingInfo.getApkContentsSigners()
                        : signingInfo.getSigningCertificateHistory();
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                sigs = info.signatures;
            }
            if (sigs == null || sigs.length == 0) return "UNKNOWN";
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(sigs[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(":");
                sb.append(String.format("%02X", digest[i]));
            }
            return sb.toString();
        } catch (Exception ignored) {
            return "UNKNOWN";
        }
    }
}
`;
  fs.writeFileSync(nativeGoogleAuthPluginPath, nativeGoogleAuthJava, 'utf8');
  console.log('Created NativeGoogleAuthPlugin.java for native APK Google Sign-In');
}

// 4. Enable immersive edge-to-edge fullscreen + register NativeGoogleAuthPlugin + inject safe-area CSS vars into WebView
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
        registerPlugin(NativeGoogleAuthPlugin.class);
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
  console.log('Configured immersive fullscreen, NativeGoogleAuthPlugin & safe-area bridge in MainActivity.java');
}

// 5. Increment versionCode when running in GitHub Actions so updates install smoothly over old builds
const runNumber = Number.parseInt(process.env.GITHUB_RUN_NUMBER || '', 10);
if (Number.isFinite(runNumber) && runNumber > 0 && fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "1.0.${runNumber}"`);
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Updated Android versionCode=${runNumber}, versionName=1.0.${runNumber}`);
}
