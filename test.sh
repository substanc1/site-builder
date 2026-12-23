#!/bin/bash
# Запускает проверочную копию программы. Настоящие проекты и настройки не трогает.
set -euo pipefail
cd "$(dirname "$0")"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
APP="$T/Test.app"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$T/out"
swiftc -D SELFTEST -Onone -swift-version 5 native/main.swift -o "$APP/Contents/MacOS/SiteBuilder"
cp -R editor native/extract.js "$APP/Contents/Resources/"
plutil -create xml1 "$APP/Contents/Info.plist"
plutil -insert CFBundleExecutable -string SiteBuilder "$APP/Contents/Info.plist"
plutil -insert CFBundleIdentifier -string test.sitebuilder.smoke "$APP/Contents/Info.plist"
plutil -insert CFBundleShortVersionString -string 0 "$APP/Contents/Info.plist"
codesign -f -s - "$APP" 2>/dev/null
"$APP/Contents/MacOS/SiteBuilder" "$PWD/tests/smoke.js" "$T/out" 2>/dev/null & PID=$!
for _ in $(seq 90); do kill -0 $PID 2>/dev/null || break; sleep 1; done
kill -0 $PID 2>/dev/null && { kill $PID; echo "Проверка зависла"; exit 1; }
cat "$T/out/log.txt"; echo
grep -qx OK "$T/out/log.txt"
unzip -l "$T/out/proverka.zip" > "$T/list"
for f in PROMPT.md TZ.md index.html style.css layout.json project.sitebuilder assets/svg/ reference/desktop/page.png reference/tablet/page.png reference/phone/menu-open.png; do grep -q "$f" "$T/list" || { echo "В ZIP нет $f"; exit 1; }; done
echo "Проверка пройдена"
