#!/bin/bash
# Báo lỗi nếu bản cài chứa chuỗi giống khoá. Dùng chung cho .dmg và .zip (đã mở ra thư mục).
set -uo pipefail
# Đứng trước khoá không được là ký tự base64, để dữ liệu nhúng dạng base64 không bị báo nhầm.
PATTERN='(^|[^A-Za-z0-9+/_-])(sk-(proj-|ant-)?[A-Za-z0-9_-]{32,}|AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|AKIA[0-9A-Z]{16}|xox[abp]-[0-9]{10,}-[A-Za-z0-9-]{10,})($|[^A-Za-z0-9+/_-])|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----'
[[ -d "${1:-}" ]] || { echo "Không thấy thư mục cần quét: ${1:-}" >&2; exit 1; }
# Bỏ bộ test và khoá mẫu của Python đi kèm.
# grep: 0 = có kết quả, 1 = không có, lớn hơn = lỗi đọc. Lỗi thì dừng, không coi là sạch.
found=$(grep -rIlE -e "$PATTERN" "$1")
(( $? <= 1 )) || { echo "Quét lỗi: grep không đọc hết được $1" >&2; exit 1; }
hits=$(printf '%s\n' "$found" | grep -vE '/python/(lib|Lib)/(python3\.[0-9]+/)?(test|idlelib)/')
envs=$(find "$1" -name '.env' -o -name '.env.*' -type f) || { echo "Quét lỗi: find không đọc hết được $1" >&2; exit 1; }
if [[ -n "$hits$envs" ]]; then
  echo "Phát hiện chuỗi giống khoá trong:"; echo "$hits"; echo "$envs"; exit 1
fi
echo "Không thấy khoá trong $1"
