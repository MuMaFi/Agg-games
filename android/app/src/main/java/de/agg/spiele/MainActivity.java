package de.agg.spiele;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import android.widget.FrameLayout;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Hülle um die Spiele. Sie liegen als Beiwerk in der Anwendung und werden
 * unter einer eigenen Herkunft ausgeliefert statt über file:// — anders
 * verweigert der WebView ES-Module und die Importkarte, und genau die
 * brauchen die 3D-Spiele.
 *
 * Welche Seite zuerst kommt, legt die Variante fest (BuildConfig.START):
 * „alle“ startet in der Übersicht, „pocketcraft“ gleich im Spiel.
 */
public class MainActivity extends Activity {

  private static final String HERKUNFT = "https://spiele.agg.local/";
  private static final String START = HERKUNFT + BuildConfig.START;

  private static final int DATEI_WAEHLEN = 1;
  private static final int DATEI_SICHERN = 2;
  private static final int DATEI_ABLEGEN = 3;
  private static final int MIKROFON = 4;

  private static final Map<String, String> TYPEN = new HashMap<>();
  static {
    TYPEN.put("html", "text/html");
    TYPEN.put("js",   "text/javascript");
    TYPEN.put("mjs",  "text/javascript");
    TYPEN.put("css",  "text/css");
    TYPEN.put("json", "application/json");
    TYPEN.put("webmanifest", "application/manifest+json");
    TYPEN.put("png",  "image/png");
    TYPEN.put("jpg",  "image/jpeg");
    TYPEN.put("jpeg", "image/jpeg");
    TYPEN.put("gif",  "image/gif");
    TYPEN.put("svg",  "image/svg+xml");
    TYPEN.put("ico",  "image/x-icon");
    TYPEN.put("webp", "image/webp");
    TYPEN.put("woff2","font/woff2");
    TYPEN.put("woff", "font/woff");
    TYPEN.put("ttf",  "font/ttf");
    TYPEN.put("otf",  "font/otf");
    TYPEN.put("glb",  "model/gltf-binary");
    TYPEN.put("gltf", "model/gltf+json");
    TYPEN.put("bin",  "application/octet-stream");
    TYPEN.put("mp3",  "audio/mpeg");
    TYPEN.put("ogg",  "audio/ogg");
    TYPEN.put("wav",  "audio/wav");
    TYPEN.put("txt",  "text/plain");
    TYPEN.put("mp4",  "video/mp4");
    TYPEN.put("webm", "video/webm");
    TYPEN.put("wasm", "application/wasm");
  }

  private WebView netz;
  /** wartet auf die Datei, die jemand zum Einlesen aussucht */
  private ValueCallback<Uri[]> dateiRueckruf;
  /** wartet darauf, dass jemand einen Ort zum Sichern aussucht */
  private String zuSichern;
  /** Dateien, die die Seite gerade Stück für Stück herüberreicht (Bilder, Videos) */
  private final Map<String, FileOutputStream> offen = new ConcurrentHashMap<>();
  private final Map<String, File> zwischen = new ConcurrentHashMap<>();
  /** ältere Android-Fassungen: fertige Datei wartet, bis ein Ort gewählt ist */
  private File abzulegen;
  /** Seite möchte das Mikrofon, Android fragt gerade nach */
  private PermissionRequest wartendeErlaubnis;
  /** Vollbild eines Elements (z. B. Vorschau im Video-Editor) */
  private View vollbildAnsicht;
  private WebChromeClient.CustomViewCallback vollbildRueckruf;
  private WebChromeClient chrom;

  @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
  @Override protected void onCreate(Bundle zustand) {
    super.onCreate(zustand);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    vollbild();

    netz = new WebView(this);
    WebSettings e = netz.getSettings();
    e.setJavaScriptEnabled(true);
    e.setDomStorageEnabled(true);
    e.setMediaPlaybackRequiresUserGesture(false);
    e.setAllowFileAccess(false);
    e.setAllowContentAccess(false);
    e.setCacheMode(WebSettings.LOAD_DEFAULT);
    e.setTextZoom(100);
    // Die Seiten erkennen daran, dass sie in der App laufen — und ob es
    // die App mit nur einem Spiel ist (dann ohne Knopf zur Übersicht).
    e.setUserAgentString(e.getUserAgentString()
        + (BuildConfig.EINZELN ? " AGGApp/einzeln" : " AGGApp/alle"));
    netz.setLayerType(View.LAYER_TYPE_HARDWARE, null);
    netz.setBackgroundColor(0xFF000000);
    WebView.setWebContentsDebuggingEnabled(false);
    netz.addJavascriptInterface(new Bruecke(), "AGGApp");

    netz.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest a) {
        return ausBeiwerk(a.getUrl().toString());
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest a) {
        // Alles außerhalb der Anwendung bleibt draußen. Angetippte Links
        // (z. B. Quellen, Hilfe) öffnen sich im Browser statt gar nicht.
        String url = a.getUrl().toString();
        if (url.startsWith(HERKUNFT)) return false;
        if (a.isForMainFrame() && (url.startsWith("https://") || url.startsWith("http://"))) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, a.getUrl())); }
          catch (ActivityNotFoundException keiner) { /* kein Browser */ }
        }
        return true;
      }
    });

    // <input type="file"> — ohne das passiert im WebView beim Antippen nichts
    chrom = new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> rueckruf,
                                                 FileChooserParams wahl) {
        if (dateiRueckruf != null) dateiRueckruf.onReceiveValue(null);
        dateiRueckruf = rueckruf;
        Intent absicht = new Intent(Intent.ACTION_GET_CONTENT);
        absicht.addCategory(Intent.CATEGORY_OPENABLE);
        absicht.setType("*/*");
        // Nur Arten wie „video/*“ eingrenzen; Endungen („.png“) kennt die Auswahl nicht
        String[] arten = wahl == null ? null : wahl.getAcceptTypes();
        List<String> mime = new ArrayList<>();
        boolean nurArten = arten != null && arten.length > 0;
        if (arten != null) for (String a : arten) for (String t : a.split(",")) {
          t = t.trim();
          if (t.isEmpty()) continue;
          if (t.contains("/")) mime.add(t); else nurArten = false;
        }
        if (nurArten && !mime.isEmpty()) absicht.putExtra(Intent.EXTRA_MIME_TYPES, mime.toArray(new String[0]));
        if (wahl != null && wahl.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE)
          absicht.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
          startActivityForResult(absicht, DATEI_WAEHLEN);
        } catch (ActivityNotFoundException keine) {
          dateiRueckruf = null;
          return false;
        }
        return true;
      }

      // Mikrofon (Sprachaufnahme): nur wenn die App es im Manifest anmeldet
      @Override public void onPermissionRequest(PermissionRequest anfrage) {
        runOnUiThread(() -> {
          if (!Arrays.asList(anfrage.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
            anfrage.deny();
            return;
          }
          if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            anfrage.grant(new String[]{ PermissionRequest.RESOURCE_AUDIO_CAPTURE });
          } else {
            if (wartendeErlaubnis != null) wartendeErlaubnis.deny();
            wartendeErlaubnis = anfrage;
            requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, MIKROFON);
          }
        });
      }

      // Vollbild für ein Element der Seite
      @Override public void onShowCustomView(View ansicht, CustomViewCallback rueckruf) {
        if (vollbildAnsicht != null) { rueckruf.onCustomViewHidden(); return; }
        vollbildAnsicht = ansicht;
        vollbildRueckruf = rueckruf;
        ((ViewGroup) getWindow().getDecorView()).addView(ansicht, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        netz.setVisibility(View.INVISIBLE);
        vollbild();
      }
      @Override public void onHideCustomView() {
        if (vollbildAnsicht == null) return;
        ((ViewGroup) getWindow().getDecorView()).removeView(vollbildAnsicht);
        vollbildAnsicht = null;
        netz.setVisibility(View.VISIBLE);
        if (vollbildRueckruf != null) vollbildRueckruf.onCustomViewHidden();
        vollbildRueckruf = null;
      }
    };
    netz.setWebChromeClient(chrom);

    setContentView(netz);
    netz.loadUrl(START);
  }

  /** Was die Seiten von der App wollen dürfen — nur das hier. */
  private class Bruecke {
    /** Sicherungsdatei ablegen: die App fragt, wohin (kein Recht nötig). */
    @JavascriptInterface public void dateiSichern(String name, String inhalt) {
      runOnUiThread(() -> {
        zuSichern = inhalt;
        Intent absicht = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        absicht.addCategory(Intent.CATEGORY_OPENABLE);
        absicht.setType("application/json");
        absicht.putExtra(Intent.EXTRA_TITLE, name);
        try {
          startActivityForResult(absicht, DATEI_SICHERN);
        } catch (ActivityNotFoundException keine) {
          zuSichern = null;
          Toast.makeText(MainActivity.this, "Hier gibt es keinen Ort zum Sichern.", Toast.LENGTH_LONG).show();
        }
      });
    }

    /* Beliebige Dateien (Bilder, Videos) speichern. Die Seite reicht sie in
       Stücken (Base64) herüber, weil eine Brücke keine großen Blöcke mag:
       speichernStart → speichernTeil … → speichernEnde. Ab Android 10 landet
       die Datei ohne Nachfrage in „Download/<App-Name>“, davor fragt die App,
       wohin. */
    @JavascriptInterface public String speichernStart(String name, String typ) {
      try {
        File ordner = new File(getCacheDir(), "speichern");
        if (!ordner.isDirectory() && !ordner.mkdirs()) return "";
        String id = UUID.randomUUID().toString();
        File f = new File(ordner, id);
        offen.put(id, new FileOutputStream(f));
        zwischen.put(id, f);
        namen.put(id, sauber(name));
        typen.put(id, typ == null ? "" : typ);
        return id;
      } catch (IOException f) {
        return "";
      }
    }
    @JavascriptInterface public boolean speichernTeil(String id, String stueck) {
      FileOutputStream aus = offen.get(id);
      if (aus == null) return false;
      try {
        aus.write(Base64.decode(stueck, Base64.DEFAULT));
        return true;
      } catch (IOException | IllegalArgumentException f) {
        speichernAbbruch(id);
        return false;
      }
    }
    @JavascriptInterface public String speichernEnde(String id) {
      FileOutputStream aus = offen.remove(id);
      File f = zwischen.remove(id);
      String name = namen.remove(id), typ = typen.remove(id);
      if (aus == null || f == null) return "";
      try { aus.close(); } catch (IOException x) { f.delete(); return ""; }
      if (typ == null || typ.isEmpty()) typ = typVon(name);
      if (Build.VERSION.SDK_INT >= 29) {
        boolean ok = inDownloads(f, name, typ);
        f.delete();
        String ordner = Environment.DIRECTORY_DOWNLOADS + "/" + appName();
        runOnUiThread(() -> Toast.makeText(MainActivity.this,
            ok ? "Gespeichert in " + ordner : "Speichern ging nicht.", Toast.LENGTH_SHORT).show());
        return ok ? "ok" : "";
      }
      final String n = name, t = typ;
      runOnUiThread(() -> {
        if (abzulegen != null) abzulegen.delete();
        abzulegen = f;
        Intent absicht = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        absicht.addCategory(Intent.CATEGORY_OPENABLE);
        absicht.setType(t);
        absicht.putExtra(Intent.EXTRA_TITLE, n);
        try {
          startActivityForResult(absicht, DATEI_ABLEGEN);
        } catch (ActivityNotFoundException keine) {
          abzulegen = null;
          f.delete();
          Toast.makeText(MainActivity.this, "Hier gibt es keinen Ort zum Speichern.", Toast.LENGTH_LONG).show();
        }
      });
      return "frage";
    }
    @JavascriptInterface public void speichernAbbruch(String id) {
      FileOutputStream aus = offen.remove(id);
      File f = zwischen.remove(id);
      namen.remove(id);
      typen.remove(id);
      try { if (aus != null) aus.close(); } catch (IOException x) { /* egal */ }
      if (f != null) f.delete();
    }
  }

  private final Map<String, String> namen = new ConcurrentHashMap<>();
  private final Map<String, String> typen = new ConcurrentHashMap<>();

  private String appName() {
    return getApplicationInfo().loadLabel(getPackageManager()).toString();
  }

  private static String sauber(String name) {
    String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
    return n.isEmpty() ? "Datei" : n;
  }

  private static String typVon(String name) {
    String t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(endung(name));
    return t == null ? "application/octet-stream" : t;
  }

  /** Ab Android 10: Datei in den Download-Ordner legen, ohne Speicherrecht. */
  private boolean inDownloads(File f, String name, String typ) {
    ContentResolver cr = getContentResolver();
    ContentValues w = new ContentValues();
    w.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
    w.put(MediaStore.MediaColumns.MIME_TYPE, typ);
    w.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + appName());
    w.put(MediaStore.MediaColumns.IS_PENDING, 1);
    Uri ort;
    try {
      ort = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, w);
    } catch (RuntimeException x) {
      return false;
    }
    if (ort == null) return false;
    try (InputStream ein = new FileInputStream(f); OutputStream aus = cr.openOutputStream(ort)) {
      if (aus == null) throw new IOException("kein Strom");
      kopieren(ein, aus);
    } catch (IOException | RuntimeException x) {
      try { cr.delete(ort, null, null); } catch (RuntimeException y) { /* egal */ }
      return false;
    }
    w.clear();
    w.put(MediaStore.MediaColumns.IS_PENDING, 0);
    try { cr.update(ort, w, null, null); } catch (RuntimeException x) { /* sichtbar wird sie trotzdem */ }
    return true;
  }

  private static void kopieren(InputStream ein, OutputStream aus) throws IOException {
    byte[] puffer = new byte[1 << 16];
    int n;
    while ((n = ein.read(puffer)) > 0) aus.write(puffer, 0, n);
  }

  @Override public void onRequestPermissionsResult(int anfrage, String[] rechte, int[] ergebnisse) {
    super.onRequestPermissionsResult(anfrage, rechte, ergebnisse);
    if (anfrage != MIKROFON || wartendeErlaubnis == null) return;
    boolean ja = ergebnisse.length > 0 && ergebnisse[0] == PackageManager.PERMISSION_GRANTED;
    if (ja) wartendeErlaubnis.grant(new String[]{ PermissionRequest.RESOURCE_AUDIO_CAPTURE });
    else wartendeErlaubnis.deny();
    wartendeErlaubnis = null;
  }

  @Override protected void onActivityResult(int anfrage, int ergebnis, Intent daten) {
    super.onActivityResult(anfrage, ergebnis, daten);
    Uri ort = (ergebnis == RESULT_OK && daten != null) ? daten.getData() : null;
    if (anfrage == DATEI_WAEHLEN) {
      Uri[] gewaehlt = null;
      ClipData mehrere = (ergebnis == RESULT_OK && daten != null) ? daten.getClipData() : null;
      if (mehrere != null && mehrere.getItemCount() > 0) {
        gewaehlt = new Uri[mehrere.getItemCount()];
        for (int i = 0; i < gewaehlt.length; i++) gewaehlt[i] = mehrere.getItemAt(i).getUri();
      } else if (ort != null) {
        gewaehlt = new Uri[]{ ort };
      }
      if (dateiRueckruf != null) dateiRueckruf.onReceiveValue(gewaehlt);
      dateiRueckruf = null;
    } else if (anfrage == DATEI_ABLEGEN) {
      File f = abzulegen;
      abzulegen = null;
      if (f == null) return;
      if (ort != null) {
        try (InputStream ein = new FileInputStream(f); OutputStream aus = getContentResolver().openOutputStream(ort)) {
          if (aus == null) throw new IOException("kein Strom");
          kopieren(ein, aus);
          Toast.makeText(this, "Gespeichert.", Toast.LENGTH_SHORT).show();
        } catch (IOException x) {
          Toast.makeText(this, "Speichern ging nicht: " + x.getMessage(), Toast.LENGTH_LONG).show();
        }
      }
      f.delete();
    } else if (anfrage == DATEI_SICHERN) {
      String inhalt = zuSichern;
      zuSichern = null;
      if (ort == null || inhalt == null) return;
      try (OutputStream aus = getContentResolver().openOutputStream(ort)) {
        if (aus == null) throw new IOException("kein Strom");
        aus.write(inhalt.getBytes(StandardCharsets.UTF_8));
        Toast.makeText(this, "Welt gesichert.", Toast.LENGTH_SHORT).show();
      } catch (IOException f) {
        Toast.makeText(this, "Sichern ging nicht: " + f.getMessage(), Toast.LENGTH_LONG).show();
      }
    }
  }

  /** Liefert eine Datei aus assets/ unter der eigenen Herkunft aus. */
  private WebResourceResponse ausBeiwerk(String url) {
    if (!url.startsWith(HERKUNFT)) return null;
    String pfad = url.substring(HERKUNFT.length());
    int frage = pfad.indexOf('?');
    if (frage >= 0) pfad = pfad.substring(0, frage);
    int raute = pfad.indexOf('#');
    if (raute >= 0) pfad = pfad.substring(0, raute);
    if (pfad.isEmpty() || pfad.endsWith("/")) pfad += "index.html";
    if (pfad.contains("..")) return null;          // nichts außerhalb von assets/

    try {
      InputStream strom = getAssets().open(pfad);
      String typ = TYPEN.get(endung(pfad));
      if (typ == null) typ = "application/octet-stream";
      Map<String, String> kopf = new HashMap<>();
      kopf.put("Access-Control-Allow-Origin", "*");
      kopf.put("Cache-Control", "no-cache");
      WebResourceResponse antwort = new WebResourceResponse(
          typ, typ.startsWith("text/") || typ.contains("json") ? "utf-8" : null, strom);
      antwort.setResponseHeaders(kopf);
      return antwort;
    } catch (IOException nichtDa) {
      return null;
    }
  }

  private static String endung(String pfad) {
    int punkt = pfad.lastIndexOf('.');
    return punkt < 0 ? "" : pfad.substring(punkt + 1).toLowerCase();
  }

  private void vollbild() {
    View w = getWindow().getDecorView();
    w.setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
      | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
      | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_FULLSCREEN
      | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }

  @Override public void onWindowFocusChanged(boolean hat) {
    super.onWindowFocusChanged(hat);
    if (hat) vollbild();
  }

  /** Zurück fragt erst das Spiel (Pocketcraft öffnet dann die Pause, statt
      dass die App zugeht), dann den Verlauf; erst danach geht die App in
      den Hintergrund. */
  @Override public boolean onKeyDown(int taste, KeyEvent e) {
    if (taste == KeyEvent.KEYCODE_BACK && vollbildAnsicht != null && chrom != null) {
      chrom.onHideCustomView();
      return true;
    }
    if (taste == KeyEvent.KEYCODE_BACK && netz != null) {
      netz.evaluateJavascript(
          "(function(){try{return !!(window.androidZurueck&&window.androidZurueck());}catch(f){return false;}})()",
          erledigt -> {
            if ("true".equals(erledigt)) return;
            if (netz.canGoBack()) netz.goBack();
            else moveTaskToBack(true);
          });
      return true;
    }
    return super.onKeyDown(taste, e);
  }

  @Override protected void onPause() {
    super.onPause();
    if (netz != null) {
      // Das Spiel hält an und sichert, bevor die App aus dem Blick gerät
      netz.evaluateJavascript("window.androidPause&&window.androidPause()", null);
      netz.onPause();
    }
  }
  @Override protected void onResume() { super.onResume(); if (netz != null) netz.onResume(); vollbild(); }
  @Override protected void onDestroy(){ if (netz != null) netz.destroy(); super.onDestroy(); }
}
