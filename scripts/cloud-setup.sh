#!/usr/bin/env bash
# Cài công cụ dựng video trên máy Linux dùng một lần: Claude Code cloud (Projects), runner Colab / Google Cloud.
# Claude cloud: dán vào ô "Setup script" của environment:
#   curl -fsSL https://raw.githubusercontent.com/teddyloco/reels-studio/main/scripts/cloud-setup.sh | bash
# Thêm giọng đọc VieNeu (cần mạng tới huggingface.co, *.hf.co): đặt biến REELS_WITH_TTS=1.
set -euo pipefail

SUDO=""
[ "$(id -u)" = 0 ] || SUDO="sudo"
export DEBIAN_FRONTEND=noninteractive

# Runner cố định cài sẵn gói hệ thống và không có sudo: đủ đồ thì bỏ qua apt.
if ! { command -v ffmpeg && command -v rsvg-convert && python3 -m pip --version && fc-list | grep NotoSans-; } >/dev/null 2>&1; then
  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq --no-install-recommends \
    ffmpeg librsvg2-bin fontconfig fonts-dejavu-core fonts-noto-core fonts-noto-color-emoji \
    libgl1-mesa-dri libegl1 libgles2 python3-pip >/dev/null
fi

# motion-render gọi `python3` trong PATH nên cài thẳng vào python hệ thống, không dùng venv.
export PIP_BREAK_SYSTEM_PACKAGES=1 PIP_DISABLE_PIP_VERSION_CHECK=1
python3 -c 'import pytest, PIL, numpy, playwright' 2>/dev/null || python3 -m pip install -q pytest pillow numpy playwright

# Claude cloud có sẵn Chrome (CDN của Playwright không nằm trong danh sách mạng mặc định); máy chưa có Chrome thì tải Chromium.
if ! [ -x /usr/bin/google-chrome ]; then
  python3 -m playwright install --with-deps chromium >/dev/null
fi

if [ "${REELS_WITH_TTS:-0}" = 1 ] && ! python3 -c 'import vieneu' 2>/dev/null; then
  python3 -m pip install -q "vieneu==3.8.3" "onnxruntime==1.23.2"
fi

ffmpeg -version | head -n 1
python3 -c 'import playwright, PIL, numpy; print("python: playwright, pillow, numpy OK")'
