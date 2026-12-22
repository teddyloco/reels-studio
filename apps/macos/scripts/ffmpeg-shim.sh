#!/bin/bash
# Đứng tên "ffmpeg" trong app: engine gọi libx264 (không có trong bản LGPL), đổi sang VideoToolbox rồi chạy
# ffmpeg thật. Dùng exec để giữ nguyên PID (huỷ việc diệt đúng tiến trình).
args=()
x264=0
for a in "$@"; do [[ "$a" == "libx264" ]] && x264=1; done
if [[ $x264 == 0 ]]; then exec "$(dirname "$0")/ffmpeg-lgpl" "$@"; fi
while [[ $# -gt 0 ]]; do
  case "$1" in
    libx264) args+=(h264_videotoolbox -allow_sw 1) ;;
    -preset|-tune) shift ;;
    -crf)
      shift
      # CRF không có ở VideoToolbox: quy ra bitrate, CRF càng thấp càng nét.
      if (( $1 <= 17 )); then args+=(-b:v 14M); elif (( $1 <= 20 )); then args+=(-b:v 10M); else args+=(-b:v 6M); fi ;;
    *) args+=("$1") ;;
  esac
  shift
done
exec "$(dirname "$0")/ffmpeg-lgpl" "${args[@]}"
