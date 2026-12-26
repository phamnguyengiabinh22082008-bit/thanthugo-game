#!/usr/bin/env bash
# Script cài tự động Thần Thú GO 24/7 trên Oracle Cloud Always Free (Ubuntu 22.04 / 24.04 ARM hoặc x64)
set -e

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_PASS="${ADMIN_PASS:-}"
PORT="${PORT:-30001}"

echo "=== 1. Cài Node.js 20 + PM2 + Cloudflared ==="
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs curl
fi
if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi
if ! command -v cloudflared >/dev/null 2>&1; then
  ARCH="$(dpkg --print-architecture)"
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb" -o /tmp/cloudflared.deb
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

echo "=== 2. Mở cổng firewall Ubuntu (cổng ${PORT}) ==="
sudo iptables -C INPUT -p tcp --dport "${PORT}" -j ACCEPT 2>/dev/null || \
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport "${PORT}" -j ACCEPT || true
if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save || true
fi

echo "=== 3. Khởi chạy server Thần Thú GO 24/7 bằng PM2 ==="
cd "${APP_DIR}"
pm2 delete thanthugo >/dev/null 2>&1 || true
PORT="${PORT}" HOST="0.0.0.0" ADMIN_PASS="${ADMIN_PASS}" \
  pm2 start boot.js --name thanthugo --max-memory-restart 512M

echo "=== 4. Bật Cloudflare Tunnel tạo link web HTTPS miễn phí ==="
pm2 delete thanthugo-tunnel >/dev/null 2>&1 || true
pm2 start cloudflared --name thanthugo-tunnel -- tunnel --no-autoupdate --url "http://127.0.0.1:${PORT}"

pm2 save
STARTUP_CMD="$(pm2 startup systemd -u "$USER" --hp "$HOME" 2>/dev/null | grep 'sudo ' | tail -n 1 || true)"
if [ -n "$STARTUP_CMD" ]; then
  eval "$STARTUP_CMD" || true
  pm2 save
fi

echo "=== 5. Đợi lấy link HTTPS miễn phí (8 giây)... ==="
sleep 8
echo ""
echo "================ TRẠNG THÁI SERVER ================"
curl -s "http://127.0.0.1:${PORT}/health" || true
echo ""
echo "================ LINK WEB HTTPS ==================="
grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$HOME/.pm2/logs/thanthugo-tunnel-error.log" "$HOME/.pm2/logs/thanthugo-tunnel-out.log" 2>/dev/null | tail -n 1 || true
echo "==================================================="
echo "Mẹo: Gắn domain riêng cố định miễn phí bằng Cloudflare Zero Trust Tunnel bất cứ lúc nào."
