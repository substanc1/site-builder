#!/bin/bash
# Собирает «Сборщик сайтов.app» и DMG. Нужны Command Line Tools и закрытый ключ BUILD_KEY.
set -euo pipefail
cd "$(dirname "$0")"
VERSION="${VERSION:-$(cat VERSION)}"
export BUILD_KEY="${BUILD_KEY:-$(cat .build-key 2>/dev/null || true)}"
[ -n "$BUILD_KEY" ] || { echo "Нет ключа сборки BUILD_KEY"; exit 1; }
REPO="${GITHUB_REPOSITORY:-$(git remote get-url origin | sed -E 's#^.*github.com[:/]##; s#\.git$##')}" # отсюда программа берёт обновления
BASE="${UPDATE_BASE:-https://github.com/$REPO}"
NAME="Сборщик сайтов"
APP="build/$NAME.app"
rm -rf ./build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" build/tmp/icon.iconset
swiftc native/sign.swift -o build/tmp/sign
[ "$(build/tmp/sign pub)" = "$(cat native/public.key)" ] || { echo "Ключ сборки не от этой программы"; exit 1; }
compile() { swiftc -O -swift-version 5 -target "$1-apple-macos13.0" native/main.swift native/eyes.swift native/shelf.swift -o "build/tmp/$1"; }
compile arm64 & PID=$!
compile x86_64
wait $PID
lipo -create build/tmp/arm64 build/tmp/x86_64 -output "$APP/Contents/MacOS/SiteBuilder"
strip -S "$APP/Contents/MacOS/SiteBuilder"
swiftc native/icon.swift -o build/tmp/icon
build/tmp/icon build/tmp/icon.iconset
iconutil -c icns build/tmp/icon.iconset -o "$APP/Contents/Resources/AppIcon.icns"
cp -R editor "$APP/Contents/Resources/"
cp native/extract.js native/record.js native/opened.js "$APP/Contents/Resources/"
# Макеты-примеры лежат в репозитории зашифрованными, ключ тот же.
mkdir -p "$APP/Contents/Resources/examples"
if [ -f examples.bin ]; then /usr/bin/openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -pass env:BUILD_KEY -in examples.bin | tar -xzf - -C "$APP/Contents/Resources/examples"; fi
[ "$(ls "$APP/Contents/Resources/examples" | grep -c '\.card$')" -ge 5 ] || { echo "Нет макетов-примеров"; exit 1; }
cat > "$APP/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>SiteBuilder</string>
<key>CFBundleIdentifier</key><string>${BUNDLE_ID:-app.sitebuilder.mac}</string>
<key>CFBundleName</key><string>$NAME</string>
<key>CFBundleDisplayName</key><string>$NAME</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VERSION</string>
<key>CFBundleVersion</key><string>$VERSION</string>
<key>CFBundleDevelopmentRegion</key><string>ru</string>
<key>UpdateBase</key><string>$BASE</string>
<key>UpdateKey</key><string>$(cat native/public.key)</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsArbitraryLoadsInWebContent</key><true/></dict>
<key>UTExportedTypeDeclarations</key><array><dict>
<key>UTTypeIdentifier</key><string>app.sitebuilder.project</string>
<key>UTTypeDescription</key><string>Проект сайта</string>
<key>UTTypeConformsTo</key><array><string>public.json</string></array>
<key>UTTypeTagSpecification</key><dict><key>public.filename-extension</key><array><string>sitebuilder</string></array></dict>
</dict></array>
<key>CFBundleDocumentTypes</key><array><dict>
<key>CFBundleTypeName</key><string>Проект сайта</string>
<key>CFBundleTypeRole</key><string>Editor</string>
<key>LSHandlerRank</key><string>Owner</string>
<key>LSItemContentTypes</key><array><string>app.sitebuilder.project</string></array>
</dict></array>
</dict></plist>
P
xattr -cr "$APP"
codesign --force --sign - "$APP"
codesign --verify --strict "$APP"
if [ "${1:-}" != "app" ]; then
  mkdir build/tmp/dmg
  cp -R "$APP" build/tmp/dmg/
  ln -s /Applications build/tmp/dmg/Applications
  # Архив и описание для автообновления.
  ditto -c -k --norsrc --keepParent "$APP" build/SiteBuilder.zip
  python3 - "$VERSION" "$BASE/releases/download/v$VERSION/SiteBuilder.zip" <<'P'
import hashlib, json, subprocess, sys
sha = hashlib.sha256(open("build/SiteBuilder.zip", "rb").read()).hexdigest()
sig = subprocess.check_output(["build/tmp/sign", "text", sys.argv[1] + " " + sha], text=True).strip()
json.dump({"version": sys.argv[1], "url": sys.argv[2], "sha256": sha, "sig": sig, "notes": open("NOTES.txt", encoding="utf-8").read().strip()}, open("build/latest.json", "w", encoding="utf-8"), ensure_ascii=False)
P
  hdiutil create -quiet -volname "$NAME" -srcfolder build/tmp/dmg -ov -format UDZO "build/SiteBuilder-$VERSION.dmg"
fi
rm -rf ./build/tmp
echo "Готово: build"
