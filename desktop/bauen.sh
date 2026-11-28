#!/bin/bash
# Rendernail als Desktop-App bauen: macOS (Apple-Chip) und Windows (64 Bit).
# Ergebnis: desktop/dist/Rendernail-Mac-AppleChip.zip und desktop/dist/Rendernail-Windows.zip
#
# Braucht: node/npx, python3, zip, curl. Läuft unter Linux, macOS und auf GitHub
# (Workflow „Rendernail-Apps bauen“). Electron und der Packer werden von npx geholt.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; R="$(dirname "$D")"
WEB="$D/app/web"; KI="$D/ki-cache"; OUT="$D/dist"; BAU="$D/build"
ELECTRON=45.2.3; PACKER=@electron/packager@20.3.0; VERSION=2.0.0

echo "1/4 Web-Teil einlegen"
rm -rf "$WEB" && cp -r "$R/games/rendernail" "$WEB"
python3 - "$WEB/index.html" <<'PY'
import sys, re
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
s = s.replace('<title>Rendernail — AGG Games</title>', '<title>Rendernail</title>')
s = re.sub(r'<link rel="icon" href="\.\./\.\./[^"]*">\n?', '', s)
s = s.replace('<a href="../../" target="_top" class="agg-link">AGG Games</a>', '')
# Untertitel-KI liegt in der App (ai/), dann braucht sie kein Internet
if 'window.RN_AI' not in s:
    i = s.index('<script src=')
    s = s[:i] + "<script>window.RN_AI='ai/'</script>\n" + s[i:]
open(p, 'w', encoding='utf-8').write(s)
PY

echo "2/4 Untertitel-KI mitliefern (wird zwischengespeichert)"
laden(){ [ -s "$2" ] && return 0; mkdir -p "$(dirname "$2")"; curl -fsSL --retry 3 -o "$2.tmp" "$1"; mv "$2.tmp" "$2"; }
T=https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist
laden "$T/transformers.min.js" "$KI/transformers.min.js"
for f in ort-wasm-simd-threaded.jsep.mjs ort-wasm-simd-threaded.jsep.wasm; do laden "$T/$f" "$KI/ort/$f"; done
H=https://huggingface.co/onnx-community/whisper-base/resolve/main
for f in config.json generation_config.json preprocessor_config.json tokenizer.json tokenizer_config.json \
         onnx/encoder_model_quantized.onnx onnx/decoder_model_merged_quantized.onnx; do
  laden "$H/$f" "$KI/models/onnx-community/whisper-base/$f"
done
mkdir -p "$WEB/ai" && cp -r "$KI/." "$WEB/ai/"

echo "3/4 Packen"
cd "$D" && rm -rf "$BAU" && mkdir -p "$OUT"
npx --yes "$PACKER" app Rendernail --platform=darwin --arch=arm64 --electron-version=$ELECTRON \
  --icon=Rendernail.icns --app-bundle-id=net.agggames.rendernail --app-version=$VERSION --build-version=$VERSION \
  --extend-info=Info.extend.plist --app-copyright="AGG Games" --out="$BAU" --overwrite --asar 2>&1 | grep -v WARNING | tail -1
npx --yes "$PACKER" app Rendernail --platform=win32 --arch=x64 --electron-version=$ELECTRON \
  --icon=Rendernail.ico --app-version=$VERSION --build-version=$VERSION --app-copyright="AGG Games" \
  --win32metadata.CompanyName="AGG Games" --win32metadata.FileDescription="Rendernail" \
  --win32metadata.ProductName="Rendernail" --win32metadata.OriginalFilename="Rendernail.exe" \
  --out="$BAU" --overwrite --asar 2>&1 | grep -v WARNING | tail -1

echo "4/4 Zippen"
# -y: Verknüpfungen im Mac-Paket bleiben Verknüpfungen (sonst startet die App nicht)
(cd "$BAU/Rendernail-darwin-arm64" && rm -f "$OUT/Rendernail-Mac-AppleChip.zip" && zip -qry "$OUT/Rendernail-Mac-AppleChip.zip" Rendernail.app)
(cd "$BAU" && rm -rf Rendernail && mv Rendernail-win32-x64 Rendernail && rm -f "$OUT/Rendernail-Windows.zip" && zip -qry "$OUT/Rendernail-Windows.zip" Rendernail)
rm -rf "$BAU" "$WEB"
ls -la "$OUT"
