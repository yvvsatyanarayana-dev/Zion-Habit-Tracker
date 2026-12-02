package com.satyanarayana.zion;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "ZionOtaUpdater")
public class ZionOtaUpdaterPlugin extends Plugin {

    public static final String PREFS_NAME = "zion_ota_prefs";
    public static final String KEY_OTA_VERSION = "ota_version";
    public static final String KEY_OTA_PATH = "ota_path";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void getOtaVersion(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String version = prefs.getString(KEY_OTA_VERSION, "");
        String path = prefs.getString(KEY_OTA_PATH, "");
        boolean valid = !path.isEmpty() && new File(path, "index.html").exists();

        JSObject ret = new JSObject();
        ret.put("version", valid ? version : "");
        ret.put("path", valid ? path : "");
        ret.put("active", valid);
        call.resolve(ret);
    }

    @PluginMethod
    public void resetOta(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().remove(KEY_OTA_VERSION).remove(KEY_OTA_PATH).apply();
        call.resolve();
    }

    @PluginMethod
    public void applyOtaUpdate(PluginCall call) {
        String downloadUrl = call.getString("url", "");
        String targetVersion = call.getString("version", "");

        if (downloadUrl == null || downloadUrl.trim().isEmpty()) {
            call.reject("Missing OTA bundle URL");
            return;
        }

        executor.execute(() -> {
            File tempZip = new File(getContext().getCacheDir(), "zion_ota_bundle.zip");
            File stagingDir = new File(getContext().getFilesDir(), "zion_ota_staging");
            File activeDir = new File(getContext().getFilesDir(), "zion_ota_dist");

            try {
                emitProgress(5, "Connecting to release server...", targetVersion);
                downloadWithRedirects(downloadUrl, tempZip, targetVersion);

                emitProgress(82, "Extracting update bundle...", targetVersion);
                deleteRecursive(stagingDir);
                if (!stagingDir.mkdirs() && !stagingDir.exists()) {
                    throw new RuntimeException("Could not create OTA staging directory");
                }
                unzipSafe(tempZip, stagingDir);

                File distRoot = findIndexHtmlParent(stagingDir, 0);
                if (distRoot == null || !new File(distRoot, "index.html").exists()) {
                    throw new RuntimeException("OTA archive does not contain a built web bundle (index.html)");
                }

                emitProgress(94, "Activating new version...", targetVersion);
                deleteRecursive(activeDir);
                if (!distRoot.renameTo(activeDir)) {
                    copyRecursive(distRoot, activeDir);
                }
                deleteRecursive(stagingDir);
                if (tempZip.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempZip.delete();
                }

                String finalPath = activeDir.getAbsolutePath();
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                        .putString(KEY_OTA_VERSION, targetVersion != null ? targetVersion : "")
                        .putString(KEY_OTA_PATH, finalPath)
                        .apply();

                emitProgress(100, "Update ready!", targetVersion);

                mainHandler.post(() -> {
                    try {
                        getBridge().setServerBasePath(finalPath);
                    } catch (Exception e) {
                        e.printStackTrace();
                    }
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("version", targetVersion);
                    ret.put("path", finalPath);
                    call.resolve(ret);
                });
            } catch (Exception e) {
                if (tempZip.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tempZip.delete();
                }
                deleteRecursive(stagingDir);
                call.reject("Android OTA update failed: " + e.getMessage());
            }
        });
    }

    private void emitProgress(int percent, String message, String version) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("message", message);
        data.put("version", version != null ? version : "");
        notifyListeners("otaProgress", data);
    }

    private void downloadWithRedirects(String urlStr, File destFile, String version) throws Exception {
        String currentUrl = urlStr;
        for (int redirectCount = 0; redirectCount < 6; redirectCount++) {
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Zion-Android-OTA-Updater");

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new RuntimeException("Redirect missing Location header");
                }
                currentUrl = location;
                continue;
            }

            if (code != HttpURLConnection.HTTP_OK) {
                conn.disconnect();
                throw new RuntimeException("HTTP " + code);
            }

            long total = conn.getContentLengthLong();
            long downloaded = 0;
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 FileOutputStream out = new FileOutputStream(destFile)) {
                byte[] buffer = new byte[8192];
                int len;
                int lastPct = 5;
                while ((len = in.read(buffer)) != -1) {
                    out.write(buffer, 0, len);
                    downloaded += len;
                    if (total > 0) {
                        int pct = 10 + (int) ((downloaded * 70L) / total);
                        if (pct >= lastPct + 5) {
                            lastPct = pct;
                            emitProgress(pct, "Downloading update...", version);
                        }
                    }
                }
            } finally {
                conn.disconnect();
            }
            return;
        }
        throw new RuntimeException("Too many HTTP redirects");
    }

    private void unzipSafe(File zipFile, File targetDir) throws Exception {
        String canonicalTarget = targetDir.getCanonicalPath() + File.separator;
        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            byte[] buffer = new byte[8192];
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(targetDir, entry.getName());
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalTarget)) {
                    throw new SecurityException("Blocked unsafe zip entry: " + entry.getName());
                }
                if (entry.isDirectory()) {
                    if (!outFile.exists() && !outFile.mkdirs()) {
                        throw new RuntimeException("Failed to create dir: " + outFile);
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new RuntimeException("Failed to create parent dir: " + parent);
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int count;
                        while ((count = zis.read(buffer)) != -1) {
                            fos.write(buffer, 0, count);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private File findIndexHtmlParent(File dir, int depth) {
        if (depth > 3 || dir == null || !dir.isDirectory()) return null;
        File directDist = new File(dir, "dist");
        if (new File(directDist, "index.html").exists()) {
            return directDist;
        }
        if (new File(dir, "index.html").exists()) {
            return dir;
        }
        File[] children = dir.listFiles();
        if (children != null) {
            for (File child : children) {
                if (child.isDirectory()) {
                    File found = findIndexHtmlParent(child, depth + 1);
                    if (found != null) return found;
                }
            }
        }
        return null;
    }

    private void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    private void copyRecursive(File src, File dst) throws Exception {
        if (src.isDirectory()) {
            if (!dst.exists() && !dst.mkdirs()) {
                throw new RuntimeException("Failed to create directory: " + dst);
            }
            File[] children = src.listFiles();
            if (children != null) {
                for (File child : children) {
                    copyRecursive(child, new File(dst, child.getName()));
                }
            }
        } else {
            try (InputStream in = new FileInputStream(src);
                 FileOutputStream out = new FileOutputStream(dst)) {
                byte[] buf = new byte[8192];
                int len;
                while ((len = in.read(buf)) > 0) {
                    out.write(buf, 0, len);
                }
            }
        }
    }
}
