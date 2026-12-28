#!/usr/bin/env bash
# Cài Thần Thú GO chạy 24/7 trên VPS Ubuntu (AWS, Azure, VPS Việt Nam…), máy x64 hay ARM đều được.
# deploy/day-len-vps.ps1 gọi file này, cả lần đầu lẫn mỗi lần cập nhật. Dữ liệu người chơi trên VPS luôn được giữ nguyên.
#   bash vps-setup.sh <gói .tar.gz> [tên miền]
set -euo pipefail
[ "$(id -u)" = 0 ] || exec sudo bash "$0" "$@"

BUNDLE="${1:?Thiếu file gói game .tar.gz}"; DOMAIN="${2:-}"
APP=/opt/thanthugo; ENV_FILE=/etc/thanthugo.env; BACKUP=/var/backups/thanthugo; CADDYFILE=/etc/caddy/Caddyfile
PORT=30001 # chỉ mở trong máy; người chơi vào qua Caddy ở cổng 80/443
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a LC_ALL=C.UTF-8

die() { echo "LỖI: $*" >&2; exit 1; }
# VPS mới bật thường tự cập nhật ngầm và giữ khóa apt vài phút, nên thử lại thay vì dừng
again() { local i; for i in 1 2 3 4 5 6 7 8; do "$@" && return 0; echo "  chưa được, thử lại sau 20 giây ($i/8)…"; sleep 20; done; die "không chạy được: $*"; }

command -v apt-get >/dev/null || die "script này dành cho Ubuntu hoặc Debian."
tar -tzf "$BUNDLE" ./boot.js ./web/index.html >/dev/null || die "gói game bị hỏng hoặc thiếu file, hãy đẩy lên lại."
[ -z "$DOMAIN" ] || [[ "$DOMAIN" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || die "tên miền không đúng dạng: $DOMAIN"

echo "=== 1/6. Cài Node.js và Caddy ==="
again apt-get update -qq
again apt-get install -y -qq curl ca-certificates gnupg
NODE_V="$(node -v 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/' || true)"
if [ "${NODE_V:-0}" -lt 22 ]; then
  node_repo() { curl -fsSL https://deb.nodesource.com/setup_26.x | bash - >/dev/null; } # Node 26: hỗ trợ dài hạn tới 04/2029
  again node_repo
  again apt-get install -y -qq nodejs
fi
if ! command -v caddy >/dev/null; then
  caddy_repo() {
    curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg &&
      curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list &&
      chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list && apt-get update -qq
  }
  again caddy_repo
  again apt-get install -y -qq caddy
fi

echo "=== 2/6. Mật khẩu admin ==="
if [ ! -s "$ENV_FILE" ]; then
  [ -t 0 ] || die "lần cài đầu phải gõ mật khẩu admin, hãy chạy trong cửa sổ lệnh."
  PW_OK='^[A-Za-z0-9_@%+=:,.!?*#~^-]{10,64}$'
  while :; do
    read -rsp "Đặt mật khẩu admin (10-64 ký tự: chữ không dấu, số, ký hiệu; lúc gõ không hiện ra): " PW; echo
    if [[ ! $PW =~ $PW_OK ]]; then echo "Chưa hợp lệ, thử mật khẩu khác nhé."; continue; fi
    read -rsp "Gõ lại lần nữa: " PW2; echo
    [ "$PW" != "$PW2" ] || break
    echo "Hai lần không giống nhau, gõ lại từ đầu nhé."
  done
  # chỉ root đọc được file này
  (umask 077; printf "PORT=%s\nHOST=127.0.0.1\nTZ=Asia/Ho_Chi_Minh\nADMIN_PASS='%s'\n" "$PORT" "$PW" > "$ENV_FILE")
else
  echo "Giữ mật khẩu cũ (đổi bằng: sudo nano $ENV_FILE rồi sudo systemctl restart thanthugo)."
fi

echo "=== 3/6. Chép game vào $APP ==="
id thanthugo >/dev/null 2>&1 || useradd --system --home-dir "$APP" --shell /usr/sbin/nologin thanthugo
mkdir -p "$APP"
install -d -m 2750 -o root -g "$(id -gn "${SUDO_USER:-root}")" "$BACKUP" # tài khoản đăng nhập VPS tải bản sao lưu về được
cat > /usr/local/sbin/thanthugo-backup <<EOF
#!/bin/sh
# Sao lưu dữ liệu người chơi, giữ 14 bản gần nhất; moi-nhat.tar.gz luôn là bản mới nhất
set -e
umask 027
cd $APP
F=$BACKUP/\$(date +%Y-%m-%d_%H%M%S).tar.gz
tar -czf "\$F.tmp" data save.json || [ \$? -eq 1 ] # mã 1: có file đổi trong lúc nén, gói vẫn dùng được
mv "\$F.tmp" "\$F"
ln -sfn "\$(basename "\$F")" $BACKUP/moi-nhat.tar.gz
ls -1 $BACKUP/20*.tar.gz | sort -r | tail -n +15 | xargs -r rm -f --
EOF
chmod 755 /usr/local/sbin/thanthugo-backup
systemctl stop thanthugo 2>/dev/null || true # dừng để server ghi nốt dữ liệu đang chơi
if [ -d "$APP/data" ] && [ -f "$APP/save.json" ]; then /usr/local/sbin/thanthugo-backup; fi
KEEP=(--exclude=./data)
if [ -f "$APP/save.json" ]; then KEEP+=(--exclude=./save.json); fi
tar -xzf "$BUNDLE" -C "$APP" --no-same-owner "${KEEP[@]}"
chown -R thanthugo:thanthugo "$APP"

if [ ! -f "$APP/data/accounts.json" ] && [ -t 0 ]; then
  echo "Chuyển người chơi từ Render sang: mở <link game trên Render>/health. Nếu thấy cloudSave là gist thì TẠM DỪNG game trên Render,"
  echo "rồi dán 2 mã TTG_GIST_ID và TTG_GITHUB_TOKEN đang đặt ở Render vào đây. Không cần chuyển thì bấm Enter."
  read -rp "TTG_GIST_ID: " TTG_GIST_ID || TTG_GIST_ID=""
  if [ -n "$TTG_GIST_ID" ]; then
    read -rsp "TTG_GITHUB_TOKEN (lúc gõ không hiện ra): " TTG_GITHUB_TOKEN; echo
    export TTG_GIST_ID TTG_GITHUB_TOKEN # chỉ dùng cho lần kéo này, không lưu lại trên VPS
    (cd "$APP" && runuser -u thanthugo -- node -e '
      const S = require("./world_store");
      S.pullAllFromCloud().then(r => {
        const n = Object.keys(S.readJson("accounts.json", { users: {} }).users || {}).length;
        console.log("Kéo về " + (r.restored || 0) + " file, " + n + " tài khoản. Số tài khoản phải khớp registeredUsers ở /health của Render.");
        process.exit(r.ok && n ? 0 : 1);
      });') || die "chưa kéo được dữ liệu từ Gist nên chưa mở server. Kiểm tra 2 mã rồi chạy lại lệnh đẩy."
    unset TTG_GIST_ID TTG_GITHUB_TOKEN
  fi
fi

echo "=== 4/6. Tự chạy khi bật máy, tự sao lưu mỗi ngày ==="
cat > /etc/systemd/system/thanthugo.service <<EOF
[Unit]
Description=Than Thu GO
Wants=network-online.target
After=network-online.target

[Service]
User=thanthugo
WorkingDirectory=$APP
EnvironmentFile=$ENV_FILE
ExecStart=$(command -v node) boot.js
Restart=always
RestartSec=3
TimeoutStopSec=30
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=full

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/thanthugo-backup.service <<EOF
[Unit]
Description=Sao luu du lieu Than Thu GO

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/thanthugo-backup
EOF
cat > /etc/systemd/system/thanthugo-backup.timer <<EOF
[Unit]
Description=Sao luu du lieu Than Thu GO luc 4 gio sang gio Viet Nam

[Timer]
OnCalendar=*-*-* 21:00:00 UTC
Persistent=true

[Install]
WantedBy=timers.target
EOF
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=200M\n' > /etc/systemd/journald.conf.d/thanthugo.conf # game ghi log từng gói, chặn để khỏi đầy ổ đĩa
systemctl restart systemd-journald
systemctl daemon-reload
systemctl enable -q thanthugo thanthugo-backup.timer
systemctl restart thanthugo
systemctl start thanthugo-backup.timer

echo "=== 5/6. Mở link game qua Caddy (có tên miền thì tự có HTTPS) ==="
if [ -n "$DOMAIN" ] || ! grep -qs thanthugo "$CADDYFILE"; then # cập nhật mà không ghi tên miền thì giữ cấu hình cũ
  if [ -f "$CADDYFILE" ] && ! grep -q thanthugo "$CADDYFILE"; then cp "$CADDYFILE" "$CADDYFILE.truoc-thanthugo"; fi
  cat > "$CADDYFILE" <<EOF
# thanthugo
${DOMAIN:-:80} {
	reverse_proxy 127.0.0.1:$PORT {
		stream_close_delay 5m
	}
}
EOF
fi
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow 80/tcp; ufw allow 443/tcp; fi
systemctl enable -q caddy
systemctl reload-or-restart caddy

echo "=== 6/6. Kiểm tra ==="
ok() { local i; for i in $(seq 45); do curl -fsS -m 5 "$@" 2>/dev/null && return 0; sleep 1; done; return 1; }
ok "http://127.0.0.1:$PORT/health" || { journalctl -u thanthugo -n 30 --no-pager; die "server chưa chạy được, lý do nằm ở các dòng phía trên."; }
echo
SITE="$(grep -m1 ' {$' "$CADDYFILE" | sed 's/ {$//')"
IP="$(curl -4 -fsS -m 10 https://checkip.amazonaws.com || hostname -I | awk '{print $1}')"
if [ "$SITE" = ":80" ]; then
  LINK="http://$IP"
  ok -o /dev/null http://127.0.0.1/health || die "Caddy chưa chạy, xem: sudo journalctl -u caddy -n 30"
else
  LINK="https://$SITE"
  ok -o /dev/null --resolve "$SITE:443:127.0.0.1" "$LINK/health" ||
    echo "CHÚ Ý: HTTPS chưa lên. Kiểm tra $SITE đã trỏ về $IP chưa, và nhà cung cấp VPS đã mở cổng 80, 443 chưa. Caddy sẽ tự thử lại."
fi
rm -f "$BUNDLE"
echo "XONG. Link game: $LINK    Trang quản lý: $LINK/admin"
echo "Sao lưu mỗi ngày ở $BACKUP    Xem log: sudo journalctl -u thanthugo -n 50"
