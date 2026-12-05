package com.supremacywarroom.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final long MAX_APK_SIZE = 200L * 1024 * 1024;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void install(PluginCall call) {
        String version = call.getString("version", "");
        String expectedHash = call.getString("sha256", "");
        if (!version.matches("\\d+\\.\\d+\\.\\d+") || !expectedHash.matches("[a-fA-F0-9]{64}")) {
            call.reject("Invalid update metadata.");
            return;
        }
        executor.execute(() -> {
            try {
                File apk = new File(getContext().getCacheDir(), "supremacy-update.apk");
                if (!apk.isFile() || !hash(apk).equalsIgnoreCase(expectedHash)) {
                    download(version, expectedHash, apk);
                }
                PackageInfo archive = getContext().getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
                PackageInfo installed = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                if (archive == null || !getContext().getPackageName().equals(archive.packageName) ||
                    !version.equals(archive.versionName) ||
                    PackageInfoCompat.getLongVersionCode(archive) <= PackageInfoCompat.getLongVersionCode(installed)) {
                    throw new IllegalStateException("Downloaded APK is not a newer version of this app.");
                }
                JSObject result = new JSObject();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
                    result.put("needsPermission", true);
                } else {
                    Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                    Intent intent = new Intent(Intent.ACTION_VIEW);
                    intent.setDataAndType(uri, "application/vnd.android.package-archive");
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    getActivity().runOnUiThread(() -> {
                        try {
                            getActivity().startActivity(intent);
                            JSObject started = new JSObject();
                            started.put("needsPermission", false);
                            call.resolve(started);
                        } catch (Exception error) {
                            call.reject("Could not open the Android package installer.", error);
                        }
                    });
                    return;
                }
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not download or start installing the update.", error);
            }
        });
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.resolve();
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not open Android installation settings.", error);
        }
    }

    private void download(String version, String expectedHash, File apk) throws Exception {
        String address = "https://github.com/nox122342-blip/Supremacy-War-Room/releases/download/v" +
            version + "/Supremacy-War-Room-Release.apk";
        File temporary = new File(getContext().getCacheDir(), "supremacy-update.tmp");
        try {
            for (int redirects = 0; redirects < 6; redirects++) {
                URL url = new URL(address);
                String host = url.getHost().toLowerCase(Locale.ROOT);
                if (!"https".equals(url.getProtocol()) || !("github.com".equals(host) ||
                    "release-assets.githubusercontent.com".equals(host) || "objects.githubusercontent.com".equals(host))) {
                    throw new IllegalStateException("Update download redirected to an untrusted host.");
                }
                HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                try {
                    int status = connection.getResponseCode();
                    if (status >= 300 && status < 400) {
                        String location = connection.getHeaderField("Location");
                        if (location == null) throw new IllegalStateException("Update redirect has no destination.");
                        address = new URL(url, location).toString();
                        continue;
                    }
                    if (status != 200) throw new IllegalStateException("Update download returned HTTP " + status);
                    long total = 0;
                    try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(temporary)) {
                        byte[] buffer = new byte[65536];
                        int count;
                        while ((count = input.read(buffer)) != -1) {
                            total += count;
                            if (total > MAX_APK_SIZE) throw new IllegalStateException("Update APK is too large.");
                            output.write(buffer, 0, count);
                        }
                    }
                    if (!hash(temporary).equalsIgnoreCase(expectedHash)) throw new IllegalStateException("Update checksum does not match.");
                    if (apk.exists() && !apk.delete()) throw new IllegalStateException("Could not replace the previous update.");
                    if (!temporary.renameTo(apk)) throw new IllegalStateException("Could not save the update.");
                    return;
                } finally {
                    connection.disconnect();
                }
            }
            throw new IllegalStateException("Too many update redirects.");
        } finally {
            if (temporary.exists() && !temporary.delete()) {
                android.util.Log.w("AppUpdater", "Could not delete temporary update file.");
            }
        }
    }

    private String hash(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[65536];
            int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        StringBuilder result = new StringBuilder();
        for (byte value : digest.digest()) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdown();
        super.handleOnDestroy();
    }
}
