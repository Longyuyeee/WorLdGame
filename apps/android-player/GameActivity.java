package games.worldstudio.player;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import org.json.JSONTokener;

public final class GameActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String ENTRY = ORIGIN + "/index.html";
    private WebView player;
    private ValueCallback<Uri[]> filePicker;
    private String pendingBlob;
    private OutputStream backupStream;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        player = new WebView(this);
        player.setBackgroundColor(0xff171923);
        player.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(player);
        WebSettings settings = player.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        player.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePicker != null) filePicker.onReceiveValue(null);
                filePicker = callback;
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 1); }
                catch (android.content.ActivityNotFoundException e) { filePicker = null; callback.onReceiveValue(null); }
                return true;
            }
        });
        player.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String scheme = request.getUrl().getScheme();
                if ("data".equals(scheme) || "blob".equals(scheme)) return null;
                if (ENTRY.equals(request.getUrl().toString())) {
                    try { return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html")); }
                    catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (request.isForMainFrame() && (ORIGIN + "/export-save").equals(uri.buildUpon().clearQuery().fragment(null).build().toString())) {
                    chooseSaveDestination(uri.getQueryParameter("file"), uri.getQueryParameter("name"));
                }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (ENTRY.equals(url)) view.evaluateJavascript(
                    "document.addEventListener('click',async function(event){const a=event.target.closest?.('a[download]');" +
                    "if(a&&a.download.endsWith('.worldsave')&&a.href.startsWith('blob:'+location.origin+'/')){" +
                    "event.preventDefault();if(window.__worldBackupBusy)return;window.__worldBackupBusy=true;" +
                    "try{const blob=await(await fetch(a.href)).blob();if(blob.size>96*1024*1024)throw Error();" +
                    "window.__worldBackupBytes=new Uint8Array(await blob.arrayBuffer());" +
                    "location.href='/export-save?file='+encodeURIComponent(a.href)+'&name='+encodeURIComponent(a.download);" +
                    "}catch{window.__worldBackupBusy=false;alert('无法读取备份，请重新生成。');}}},true);", null);
            }
        });
        player.loadUrl(ENTRY);
    }

    private void chooseSaveDestination(String blob, String name) {
        if (pendingBlob != null || blob == null || !blob.startsWith("blob:" + ORIGIN + "/") ||
            name == null || !name.endsWith(".worldsave")) return;
        pendingBlob = blob;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE, new File(name).getName());
        try { startActivityForResult(intent, 2); }
        catch (android.content.ActivityNotFoundException error) { finishBackup(false); }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == 1 && filePicker != null) {
            filePicker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            filePicker = null;
        }
        if (request == 2 && pendingBlob != null) {
            if (uri == null) { clearBackup(); return; }
            try {
                backupStream = getContentResolver().openOutputStream(uri, "wt");
                if (backupStream == null) throw new IOException();
                // The page already holds the blob. Transfer bounded chunks to the user-picked document.
                player.evaluateJavascript("window.__worldBackupBytes?.length", value -> {
                    try { int length = Integer.parseInt(value); if (length <= 0 || length > 96*1024*1024) finishBackup(false); else copyChunk(0, length); }
                    catch (NumberFormatException error) { finishBackup(false); }
                });
            } catch (IOException | RuntimeException e) { finishBackup(false); }
        }
    }

    private void copyChunk(int offset, int length) {
        if (backupStream == null) return;
        int next = Math.min(length, offset + 49152);
        String script = "btoa(String.fromCharCode(...window.__worldBackupBytes.subarray(" + offset + "," + next + ")))";
        player.evaluateJavascript(script, result -> {
            if (backupStream == null) return;
            try {
                String encoded = (String)new JSONTokener(result).nextValue();
                byte[] bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT);
                if (bytes.length != next - offset) throw new IOException();
                backupStream.write(bytes);
                if (next == length) finishBackup(true); else copyChunk(next, length);
            } catch (Exception error) { finishBackup(false); }
        });
    }

    private void finishBackup(boolean ok) {
        if (backupStream != null) try { backupStream.close(); } catch (IOException e) { ok = false; }
        backupStream = null;
        clearBackup();
        Toast.makeText(this, ok ? "存档备份已写入所选文件" : "写入备份失败，请重新选择文件", Toast.LENGTH_LONG).show();
    }

    private void clearBackup() {
        pendingBlob = null;
        player.evaluateJavascript("delete window.__worldBackupBytes; delete window.__worldBackupBusy", null);
    }

    @Override public void onBackPressed() {
        new AlertDialog.Builder(this).setMessage("退出游戏？请先在游戏内保存进度。")
            .setNegativeButton("继续游戏", null).setPositiveButton("退出", (d,w) -> finish()).show();
    }
    @Override protected void onPause() { super.onPause(); player.onPause(); player.pauseTimers(); }
    @Override protected void onResume() { super.onResume(); player.resumeTimers(); player.onResume(); }
    @Override protected void onDestroy() {
        if (filePicker != null) filePicker.onReceiveValue(null);
        if (backupStream != null) try { backupStream.close(); } catch (IOException ignored) { }
        backupStream = null;
        player.destroy();
        super.onDestroy();
    }
}
