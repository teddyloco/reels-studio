#!/bin/bash
# Build ffmpeg + ffprobe bản LGPL (kèm libass để in phụ đề), liên kết tĩnh.
#   build-ffmpeg.sh <thư mục cài>           macOS arm64, mã hoá H.264 bằng VideoToolbox
#   build-ffmpeg.sh <thư mục cài> windows   chạy trên Linux, build chéo Windows x64, mã hoá bằng Media Foundation
# Không bật --enable-gpl / --enable-nonfree. Hai hệ điều hành dùng cùng mã nguồn các thư viện.
set -euo pipefail
PREFIX="$1"
TARGET="${2:-macos}"
WORK="$(mktemp -d)"
export PKG_CONFIG_PATH="$PREFIX/lib/pkgconfig"
export PKG_CONFIG_LIBDIR="$PREFIX/lib/pkgconfig"
if [[ $TARGET == windows ]]; then
  HOST=x86_64-w64-mingw32
  JOBS="$(nproc)"
  cat > "$WORK/cross.ini" <<INI
[binaries]
c = '$HOST-gcc-posix'
cpp = '$HOST-g++-posix'
ar = '$HOST-ar'
strip = '$HOST-strip'
windres = '$HOST-windres'
pkg-config = 'pkg-config'
[host_machine]
system = 'windows'
cpu_family = 'x86_64'
cpu = 'x86_64'
endian = 'little'
INI
  MESON_CROSS=(--cross-file "$WORK/cross.ini")
  ASS_HOST=(--host=$HOST CC=$HOST-gcc-posix)
  FF_TARGET=(--arch=x86_64 --target-os=mingw32 --cross-prefix=$HOST- --cc=$HOST-gcc-posix --cxx=$HOST-g++-posix
    --pkg-config=pkg-config --extra-ldflags=-static --extra-libs=-lstdc++ --enable-mediafoundation)
else
  export MACOSX_DEPLOYMENT_TARGET=14.0
  JOBS="$(sysctl -n hw.ncpu)"
  MESON_CROSS=()
  ASS_HOST=()
  FF_TARGET=(--extra-libs=-lc++ --enable-videotoolbox --enable-audiotoolbox)
fi
mkdir -p "$PREFIX/licenses"
rm -f "$PREFIX/licenses/SOURCES.txt"

# Giữ lại mã nguồn đúng phiên bản đã build để phát kèm bản cài (nghĩa vụ LGPL).
mkdir -p "$PREFIX/sources"
# Tải, kiểm SHA-256 rồi mới giải nén: fetch <url> <sha256>.
fetch() { local f="$PREFIX/sources/$(basename "$1")"; curl -fsSL --retry 3 "$1" -o "$f" && echo "$2  $f" | shasum -a 256 -c - >/dev/null && tar -xf "$f" -C "$WORK" && echo "$1" >> "$PREFIX/licenses/SOURCES.txt"; }
meson_build() { (cd "$WORK/$1" && shift && meson setup build --prefix="$PREFIX" --libdir=lib --buildtype=release --default-library=static ${MESON_CROSS[@]+"${MESON_CROSS[@]}"} "$@" && ninja -C build install); }

# FreeType lấy bản đóng gói lại của Ubuntu (+dfsg: chỉ bỏ JavaScript rút gọn trong docs).
fetch https://archive.ubuntu.com/ubuntu/pool/main/f/freetype/freetype_2.13.3+dfsg.orig.tar.xz 686ec73cbf6783b245dd068a09ce807b729ac0f8a46dd70f7867923c32fdf4de
meson_build freetype-2.13.3 -Dpng=disabled -Dharfbuzz=disabled -Dbrotli=disabled -Dbzip2=disabled
fetch https://github.com/fribidi/fribidi/releases/download/v1.0.16/fribidi-1.0.16.tar.xz 1b1cde5b235d40479e91be2f0e88a309e3214c8ab470ec8a2744d82a5a9ea05c
meson_build fribidi-1.0.16 -Ddocs=false -Dbin=false -Dtests=false
fetch https://github.com/harfbuzz/harfbuzz/releases/download/10.1.0/harfbuzz-10.1.0.tar.xz 6ce3520f2d089a33cef0fc48321334b8e0b72141f6a763719aaaecd2779ecb82
meson_build harfbuzz-10.1.0 -Dtests=disabled -Ddocs=disabled -Dglib=disabled -Dgobject=disabled -Dicu=disabled -Dcairo=disabled -Dfreetype=enabled
fetch https://github.com/libass/libass/releases/download/0.17.3/libass-0.17.3.tar.xz eae425da50f0015c21f7b3a9c7262a910f0218af469e22e2931462fed3c50959
(cd "$WORK/libass-0.17.3" && ./configure --prefix="$PREFIX" ${ASS_HOST[@]+"${ASS_HOST[@]}"} --disable-shared --enable-static --disable-fontconfig && make -j"$JOBS" && make install)

fetch https://ffmpeg.org/releases/ffmpeg-7.1.1.tar.xz 733984395e0dbbe5c046abda2dc49a5544e7e0e1e2366bba849222ae9e3a03b1
(cd "$WORK/ffmpeg-7.1.1" && ./configure --prefix="$PREFIX" \
  --pkg-config-flags=--static --extra-cflags="-I$PREFIX/include" --extra-ldflags="-L$PREFIX/lib" ${FF_TARGET[@]+"${FF_TARGET[@]}"} \
  --disable-shared --enable-static --disable-doc --disable-ffplay --disable-debug --disable-autodetect \
  --enable-zlib --enable-libass --enable-libfreetype --enable-libharfbuzz --enable-libfribidi \
  && make -j"$JOBS" && make install)

# Ghi lại cấu hình để kiểm giấy phép, và giữ kèm bản gói.
if [[ $TARGET == windows ]]; then
  # Không chạy được .exe trên Linux: kiểm cấu hình đã ghi.
  cp "$WORK/ffmpeg-7.1.1/ffbuild/config.log" "$PREFIX/licenses/ffmpeg-build.txt" 2>/dev/null || true
  head -1 "$WORK/ffmpeg-7.1.1/ffbuild/config.log" > "$PREFIX/licenses/ffmpeg-build.txt"
else
  "$PREFIX/bin/ffmpeg" -hide_banner -version > "$PREFIX/licenses/ffmpeg-build.txt"
fi
if grep -Eq -- '--enable-(gpl|nonfree)' "$PREFIX/licenses/ffmpeg-build.txt"; then echo "ffmpeg không phải bản LGPL"; exit 1; fi
cp "$WORK/ffmpeg-7.1.1/COPYING.LGPLv2.1" "$PREFIX/licenses/ffmpeg-LGPL.txt"
cp "$WORK/libass-0.17.3/COPYING" "$PREFIX/licenses/libass.txt"
cp "$WORK/freetype-2.13.3/LICENSE.TXT" "$PREFIX/licenses/freetype.txt"
cp "$WORK/fribidi-1.0.16/COPYING" "$PREFIX/licenses/fribidi.txt"
cp "$WORK/harfbuzz-10.1.0/COPYING" "$PREFIX/licenses/harfbuzz.txt"
rm -rf "$WORK"
