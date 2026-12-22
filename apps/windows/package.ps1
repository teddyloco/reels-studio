# Đóng gói bản Windows: Node + Python + Playwright + Chromium headless + ffmpeg LGPL + engine.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = (Resolve-Path "$PSScriptRoot/../..").Path
$work = "$env:RUNNER_TEMP/win-work"
$out = "$repo/dist/Reels Studio"
New-Item -ItemType Directory -Force $work, "$out/runtime/bin", "$out/runtime/chromium", "$out/engine-root", "$out/licenses" | Out-Null

function Get-File($url, $name, $sha256) {
  Invoke-WebRequest $url -OutFile "$work/$name"
  if ((Get-FileHash "$work/$name" -Algorithm SHA256).Hash -ne $sha256) { throw "Sai SHA-256: $url" }
}

Get-File 'https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip' node.zip '55b639295920b219bb2acbcfa00f90393a2789095b7323f79475c9f34795f217'
Expand-Archive "$work/node.zip" $work
Copy-Item "$work/node-v22.14.0-win-x64/node.exe" "$out/runtime/bin/"
Copy-Item "$work/node-v22.14.0-win-x64/LICENSE" "$out/licenses/node.txt"

Get-File 'https://github.com/astral-sh/python-build-standalone/releases/download/20250212/cpython-3.12.9+20250212-x86_64-pc-windows-msvc-install_only_stripped.tar.gz' python.tar.gz '34c63bb7aaf214b4902a7949606c88185afc9ecc5717066b54b8c26b8d1a32e6'
tar -xzf "$work/python.tar.gz" -C "$out/runtime"
& "$out/runtime/python/python.exe" -m pip install --no-warn-script-location --no-compile --require-hashes --only-binary=:all: -r "$repo/apps/requirements-playwright.txt"
if ($LASTEXITCODE) { throw 'pip failed' }
# Chromium do playwright tự tải: phiên bản cố định theo playwright, chưa ghim được SHA-256 của tệp.
$env:PLAYWRIGHT_BROWSERS_PATH = "$work/browsers"
& "$out/runtime/python/python.exe" -m playwright install --only-shell chromium
if ($LASTEXITCODE) { throw 'playwright install failed' }
Copy-Item "$work/browsers/chromium_headless_shell-*/chrome-win/*" "$out/runtime/chromium/" -Recurse

# ffmpeg + ffprobe tự build từ mã nguồn (scripts/build-ffmpeg.sh ... windows), đưa sang qua FFPREFIX.
$ff = $env:FFPREFIX
if (-not $ff) { throw 'Đặt FFPREFIX tới thư mục ffmpeg đã build' }
Copy-Item "$ff/bin/ffmpeg.exe" "$out/runtime/bin/ffmpeg-lgpl.exe"
Copy-Item "$ff/bin/ffprobe.exe" "$out/runtime/bin/"
Copy-Item "$ff/licenses/*" "$out/licenses/"
$version = & "$out/runtime/bin/ffmpeg-lgpl.exe" -hide_banner -version
if ($version -match '--enable-(gpl|nonfree)') { throw 'ffmpeg không phải bản LGPL' }
New-Item -ItemType Directory -Force "$repo/dist/sources" | Out-Null
Copy-Item "$ff/sources/*" "$repo/dist/sources/"
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /optimize "/out:$(Join-Path (Resolve-Path "$out/runtime/bin") 'ffmpeg.exe')" (Join-Path $PSScriptRoot 'ffmpeg-shim.cs')
if ($LASTEXITCODE) { throw 'csc failed' }

foreach ($item in 'bin', 'engine', 'scripts', 'skills', 'package.json', 'LICENSE', 'NOTICE') {
  Copy-Item "$repo/$item" "$out/engine-root/" -Recurse
}
Copy-Item "$PSScriptRoot/launcher.mjs", "$PSScriptRoot/Reels Studio.cmd" $out
Copy-Item "$repo/apps/macos/README.md" "$out/HUONG-DAN.md"

Compress-Archive -Path $out -DestinationPath "$repo/dist/Reels-Studio-windows-x64.zip"
