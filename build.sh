#!/bin/sh
# Builds store-ready zips: dist/labelveil-chrome.zip (Chrome, Edge, Brave, Opera) and
# dist/labelveil-firefox.zip (Firefox desktop + Firefox for Android).
set -e
cd "$(dirname "$0")"
rm -rf dist && mkdir -p dist/ff
FILES="manifest.json defaults.js content.js content.css background.js popup.html popup.js options.html options.js ui.css icons LICENSE"
[ -f lib/ExtPay.js ] && FILES="$FILES lib"
zip -qr dist/labelveil-chrome.zip $FILES
cp -r $FILES dist/ff/
python3 - <<'PY'
import json, os
m = json.load(open("dist/ff/manifest.json"))
scripts = ["defaults.js"] + (["lib/ExtPay.js"] if os.path.exists("lib/ExtPay.js") else []) + ["background.js"]
m["background"] = {"scripts": scripts}
m["browser_specific_settings"] = {"gecko": {"id": "labelveil@labelveil.app", "strict_min_version": "128.0",
    "data_collection_permissions": {"required": ["none"]}}, "gecko_android": {"strict_min_version": "128.0"}}
json.dump(m, open("dist/ff/manifest.json", "w"), indent=2)
PY
(cd dist/ff && zip -qr ../labelveil-firefox.zip .)
rm -rf dist/ff
echo "Built: dist/labelveil-chrome.zip dist/labelveil-firefox.zip"
