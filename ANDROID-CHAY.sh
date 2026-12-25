#!/data/data/com.termux/files/usr/bin/bash
# E5: Chạy Thần Thú GO offline trên Termux / Android (giữ chung bộ file với Windows)
set -e
if ! command -v node >/dev/null 2>&1; then
  echo "Chưa có Node.js. Cài bằng: pkg update && pkg install -y nodejs"
  exit 1
fi
echo "Node: $(node -v)"
export PORT="${PORT:-30001}"
echo "Mở trình duyệt điện thoại: http://127.0.0.1:$PORT"
echo "Trang quản lý/mod: http://127.0.0.1:$PORT/admin"
exec node server.js
