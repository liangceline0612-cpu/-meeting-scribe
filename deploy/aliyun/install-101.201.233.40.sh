#!/bin/bash
# 一键安装 — 与 AI 求职助手同一台服务器 101.201.233.40
set -e
APP_DIR="/var/www/meeting-scribe"

echo "=========================================="
echo "  AI课代表 — 一键安装（阿里云）"
echo "  服务器: 101.201.233.40"
echo "  访问路径: /meeting-scribe/"
echo "=========================================="

echo "==> Install Node.js 20 if missing..."
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
node -v

echo "==> Install nginx if missing..."
if ! command -v nginx >/dev/null 2>&1; then
  apt-get update
  apt-get install -y nginx unzip
fi

echo "==> Setup app at $APP_DIR"
mkdir -p "$APP_DIR"
if [ -f "/root/meeting-scribe/dist-web/index.html" ]; then
  cp -r /root/meeting-scribe/* "$APP_DIR/"
elif [ -f "./dist-web/index.html" ]; then
  cp -r . "$APP_DIR/"
elif [ -f "/root/meeting-scribe/web/index.html" ]; then
  cp -r /root/meeting-scribe/* "$APP_DIR/"
else
  echo "[错误] 未找到 dist-web/index.html，请先 npm run build:web 并打包上传"
  exit 1
fi

echo "==> Install server dependencies (ws for STT proxy)"
if [ -f "$APP_DIR/server/package.json" ]; then
  cd "$APP_DIR/server"
  npm install --omit=dev
fi

echo "==> systemd service"
cp "$APP_DIR/deploy/aliyun/meeting-scribe.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable meeting-scribe
systemctl restart meeting-scribe

echo "==> nginx（合并求职助手 + 课代表）"
cp "$APP_DIR/deploy/aliyun/nginx.conf" /etc/nginx/sites-available/meeting-scribe
ln -sf /etc/nginx/sites-available/meeting-scribe /etc/nginx/sites-enabled/meeting-scribe
rm -f /etc/nginx/sites-enabled/job-hunter
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo ""
echo "=========================================="
echo "  安装完成！"
echo "  AI课代表: http://101.201.233.40/meeting-scribe/"
echo "  求职助手: http://101.201.233.40/"
echo "  域名解析后:"
echo "    http://lxling.top/meeting-scribe/"
echo "    http://lxling.top/"
echo "=========================================="
systemctl status meeting-scribe --no-pager
