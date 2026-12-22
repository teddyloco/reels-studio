# Giải nén .zip, chạy Reels Studio.cmd, gọi /api/info và tạo 1 video MP4 1080x1920.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot/../..").Path
$dir = "$env:RUNNER_TEMP/clean"
Expand-Archive "$repo/dist/Reels-Studio-windows-x64.zip" $dir
# Chỉ để công cụ của Windows trong PATH: không dùng Node, ffmpeg, Python của runner.
$env:Path = "$env:WINDIR\System32;$env:WINDIR"
$env:REELS_STUDIO_TOKEN = [guid]::NewGuid().ToString('N')
$env:REELS_LIBRARY = "$dir/thu vien"
$app = Start-Process "$env:WINDIR\System32\cmd.exe" -ArgumentList '/c', "`"`"$dir\Reels Studio\Reels Studio.cmd`" --no-browser`"" -PassThru -RedirectStandardOutput "$dir/out.log" -RedirectStandardError "$dir/err.log"
$base = 'http://127.0.0.1:7717'
$auth = @{ Authorization = "Bearer $env:REELS_STUDIO_TOKEN" }
try {
  $info = $null
  foreach ($i in 1..90) {
    try { $info = Invoke-RestMethod "$base/api/info" -Headers $auth; break } catch { Start-Sleep 1 }
  }
  if (-not $info.ok) { throw "/api/info không trả lời" }
  "/api/info OK, version $($info.version)"
  $body = @{ action = 'template-render'; template = 'elevated-editorial'; title = 'Cách pha cà phê phin tại nhà'; points = @('Tráng phin bằng nước nóng'); duration = 6 } | ConvertTo-Json
  $job = Invoke-RestMethod "$base/api/jobs" -Method Post -Headers $auth -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
  foreach ($i in 1..600) {
    $state = (Invoke-RestMethod "$base/api/jobs/$($job.job_id)" -Headers $auth).job
    if ($state.status -in 'done', 'error') { break }
    Start-Sleep 1
  }
  if ($state.status -ne 'done') { throw "Job $($state.status): $($state.error) $($state.stderr_tail)" }
  $size = & "$dir/Reels Studio/runtime/bin/ffprobe.exe" -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$env:REELS_LIBRARY/$($state.output_file)"
  if (("$size".Trim().TrimEnd(',')) -ne '1080,1920') { throw "Sai kích thước: $size" }
  "MP4 $size OK"
} finally {
  Get-Content "$dir/err.log" -ErrorAction SilentlyContinue | Select-Object -Last 30
  taskkill /T /F /PID $app.Id | Out-Null
}
