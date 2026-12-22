# Đóng gói bản Windows: Node + Python + Playwright + Chromium headless + ffmpeg LGPL + engine.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = (Resolve-Path "$PSScriptRoot/../..").Path
$work = "$env:RUNNER_TEMP/win-work"
$out = "$repo/dist/Reels Studio"
New-Item -ItemType Directory -Force $work, "$out/runtime/bin", "$out/runtime/chromium", "$out/engine-root", "$out/licenses" | Out-Null

function Get-File($url, $name) { Invoke-WebRequest $url -OutFile "$work/$name" }

Get-File 'https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip' node.zip
Expand-Archive "$work/node.zip" $work
Copy-Item "$work/node-v22.14.0-win-x64/node.exe" "$out/runtime/bin/"
Copy-Item "$work/node-v22.14.0-win-x64/LICENSE" "$out/licenses/node.txt"

Get-File 'https://github.com/astral-sh/python-build-standalone/releases/download/20250212/cpython-3.12.9+20250212-x86_64-pc-windows-msvc-install_only_stripped.tar.gz' python.tar.gz
tar -xzf "$work/python.tar.gz" -C "$out/runtime"
& "$out/runtime/python/python.exe" -m pip install --no-warn-script-location --no-compile playwright==1.49.1
if ($LASTEXITCODE) { throw 'pip failed' }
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
