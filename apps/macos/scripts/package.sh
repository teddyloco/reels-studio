#!/bin/bash
# Build Release rồi đóng .dmg kèm Node arm64, ffmpeg LGPL, Python + Playwright + Chromium headless.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
MAC="$ROOT/apps/macos"
FFPREFIX="${FFPREFIX:-$MAC/vendor/ffmpeg}"
WORK="$(mktemp -d)"
NODE=node-v22.14.0-darwin-arm64
PY=cpython-3.12.9+20250212-aarch64-apple-darwin-install_only_stripped.tar.gz

cd "$MAC"
xcodegen generate
xcodebuild build -project ReelsStudio.xcodeproj -scheme ReelsStudio -configuration Release \
  -destination 'platform=macOS,arch=arm64' -derivedDataPath build/release -quiet
APP="$WORK/stage/Reels Studio.app"
mkdir -p "$WORK/stage"
ditto "build/release/Build/Products/Release/Reels Studio.app" "$APP"
RES="$APP/Contents/Resources"
RT="$RES/runtime"
mkdir -p "$RT/bin" "$RT/chromium" "$RES/engine-root" "$RES/licenses"

curl -fsSL --retry 3 "https://nodejs.org/dist/v22.14.0/$NODE.tar.gz" | tar -xz -C "$WORK"
cp "$WORK/$NODE/bin/node" "$RT/bin/"
cp "$WORK/$NODE/LICENSE" "$RES/licenses/node.txt"

curl -fsSL --retry 3 "https://github.com/astral-sh/python-build-standalone/releases/download/20250212/$PY" | tar -xz -C "$RT"
"$RT/python/bin/python3" -m pip install --no-warn-script-location --no-compile playwright==1.49.1
PLAYWRIGHT_BROWSERS_PATH="$WORK/browsers" "$RT/python/bin/python3" -m playwright install --only-shell chromium
ditto "$WORK"/browsers/chromium_headless_shell-*/chrome-mac "$RT/chromium"

cp "$FFPREFIX/bin/ffmpeg" "$RT/bin/ffmpeg-lgpl"
cp "$FFPREFIX/bin/ffprobe" "$RT/bin/ffprobe"
cp "$MAC/scripts/ffmpeg-shim.sh" "$RT/bin/ffmpeg"
cp "$FFPREFIX"/licenses/* "$RES/licenses/"

(cd "$ROOT" && git ls-files -z bin engine scripts skills package.json LICENSE NOTICE | xargs -0 -I{} rsync -R {} "$RES/engine-root/")
find "$RT" -name __pycache__ -type d -prune -exec rm -rf {} +

cp "$MAC/README.md" "$RES/HUONG-DAN.md"
codesign --force --deep --sign - "$APP"
codesign --verify "$APP"

cp "$MAC/README.md" "$WORK/stage/Hướng dẫn cài.md"
ln -s /Applications "$WORK/stage/Applications"
mkdir -p "$ROOT/dist/sources"
cp "$FFPREFIX"/sources/* "$ROOT/dist/sources/"
cp "$MAC/scripts/build-ffmpeg.sh" "$ROOT/dist/sources/build-ffmpeg.sh"
"$MAC/scripts/scan-secrets.sh" "$WORK/stage"
hdiutil create -volname "Reels Studio" -srcfolder "$WORK/stage" -ov -format UDZO "$ROOT/dist/Reels-Studio-macos-arm64.dmg"
rm -rf "$WORK"
