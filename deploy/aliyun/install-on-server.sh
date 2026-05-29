#!/bin/bash
# 在阿里云 Ubuntu 服务器上执行（需 root 或 sudo）
set -e
APP_DIR="/var/www/meeting-scribe"

echo "==> Install Node.js 20 if missing..."
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "==> Install nginx if missing..."
if ! command -v nginx >/dev/null 2>&1; then
  apt-get update
  apt-get install -y nginx
fi

echo "==> Setup app at $APP_DIR"
mkdir -p "$APP_DIR"
if [ -f "./web/index.html" ]; then
  cp -r . "$APP_DIR/"
elif [ -d "./meeting-scribe/web" ]; then
  cp -r ./meeting-scribe/* "$APP_DIR/"
else
  echo "Put project files (web/, server/) in $(pwd) first"
  exit 1
fi

echo "==> systemd service (port 5175)"
cp "$APP_DIR/deploy/aliyun/meeting-scribe.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable meeting-scribe
systemctl restart meeting-scribe

echo "==> nginx"
if [ -f "$APP_DIR/deploy/aliyun/nginx.conf" ]; then
  cp "$APP_DIR/deploy/aliyun/nginx.conf" /etc/nginx/sites-available/meeting-scribe
  ln -sf /etc/nginx/sites-available/meeting-scribe /etc/nginx/sites-enabled/meeting-scribe
  # 若与 job-hunter 冲突，可改为只合并 location，见 nginx-location-only.conf
  if [ -L /etc/nginx/sites-enabled/job-hunter ]; then
    echo "[提示] 检测到 job-hunter 站点，请确认 nginx 中已包含 /meeting-scribe/ 代理，避免覆盖求职助手配置。"
  else
    rm -f /etc/nginx/sites-enabled/default
  fi
  nginx -t && systemctl reload nginx
fi

echo "==> Done."
echo "    http://YOUR_SERVER_IP/meeting-scribe/"
systemctl status meeting-scribe --no-pager
