# Rendernail als Desktop-App (macOS und Windows)

Eine schlanke Electron-Hülle um `games/rendernail`. Die Seite läuft über ein
eigenes Protokoll (`app://rendernail`), damit Speichern, Worker, Mikrofon und
die Untertitel-KI wie im Browser funktionieren. Die KI (Whisper) wird
mitgeliefert, Untertitel gehen also auch offline.

| Datei | Wozu |
|---|---|
| `app/main.js` | Fenster, Protokoll, Rechte (Mikrofon), Speicherwächter (unter 4 GB) |
| `app/preload.js` | kleine Brücke zur Seite (`window.rnNative`) |
| `bauen.sh` | baut beide Apps nach `dist/` |
| `Rendernail.icns` / `.ico` | Symbole für Mac und Windows |
| `Info.extend.plist` | Mac: Texte für die Mikrofon- und Kamera-Abfrage |

## Bauen

    bash desktop/bauen.sh

Ergebnis in `desktop/dist/`:

- `Rendernail-Mac-AppleChip.zip` (Macs mit M1 oder neuer)
- `Rendernail-Windows.zip` (Windows 10/11, 64 Bit)

Auf GitHub baut der Workflow **Rendernail-Apps bauen** beide Apps und das
Android-APK bei jeder Änderung an Rendernail neu und legt sie im Release
`rendernail-app` ab. Die Download-Links auf der Rendernail-Seite zeigen
immer dorthin.

## Installieren

Die Apps sind nicht bei Apple oder Microsoft registriert (das kostet Geld).

- **Mac:** App in „Programme“ ziehen, dann einmal im Terminal
  `xattr -cr /Applications/Rendernail.app` ausführen. Sonst meldet macOS,
  die App sei beschädigt.
- **Windows:** ZIP entpacken, `Rendernail.exe` starten. Bei „Der Computer
  wurde durch Windows geschützt“ auf „Weitere Informationen“ und
  „Trotzdem ausführen“ klicken.
